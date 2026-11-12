import { createHmac, timingSafeEqual } from "crypto";
import { after } from "next/server";
import { procesarMensaje } from "@/lib/bot/motor";
import type { Adjunto, MensajeEntrante, Respuesta } from "@/lib/bot/tipos";
import { mismoTexto } from "@/lib/seguridad";

/** Los avisos de Meta son chicos (las fotos y audios se bajan aparte): más que esto es raro. */
const MAX_AVISO = 1024 * 1024;
/** Fotos y audios de más de 16 MB no se bajan (WhatsApp tampoco los permite). */
const MAX_ARCHIVO = 16 * 1024 * 1024;

/**
 * Webhook de WhatsApp Cloud API (Meta).
 * Variables: WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, WHATSAPP_VERIFY_TOKEN.
 */
const GRAPH = `https://graph.facebook.com/${process.env.WHATSAPP_GRAPH_VERSION || "v25.0"}`;

// Meta llama a esto una vez para verificar el webhook.
export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (token && p.get("hub.mode") === "subscribe" && mismoTexto(p.get("hub.verify_token") ?? "", token)) {
    return new Response(p.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Token inválido", { status: 403 });
}

type MensajeMeta = {
  id: string;
  from: string;
  type: string;
  text?: { body: string };
  image?: { id: string; mime_type: string; caption?: string };
  audio?: { id: string; mime_type: string };
  // Lo que Norma toca en un botón o en una lista del bot.
  interactive?: { button_reply?: { id: string; title: string }; list_reply?: { id: string; title: string } };
  button?: { text: string; payload?: string };
};

const procesados = new Set<string>();

/** Verifica que el mensaje venga de Meta y no de alguien haciéndose pasar por Norma. */
function firmaValida(request: Request, crudo: string, firma: string | null) {
  const secreto = process.env.WHATSAPP_APP_SECRET;
  if (!secreto) {
    // Sin secreto solo se aceptan pruebas locales (nunca por el túnel ni en producción).
    const host = (request.headers.get("host") ?? "").split(":")[0];
    return (
      process.env.NODE_ENV !== "production" &&
      !request.headers.has("cf-connecting-ip") &&
      (host === "localhost" || host === "127.0.0.1")
    );
  }
  if (!firma) return false;
  const esperada = "sha256=" + createHmac("sha256", secreto).update(crudo).digest("hex");
  return esperada.length === firma.length && timingSafeEqual(Buffer.from(esperada), Buffer.from(firma));
}

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_AVISO) {
    return new Response("Demasiado grande", { status: 413 });
  }
  const crudo = await request.text();
  if (crudo.length > MAX_AVISO) return new Response("Demasiado grande", { status: 413 });
  if (!firmaValida(request, crudo, request.headers.get("x-hub-signature-256"))) {
    return new Response("Firma inválida", { status: 401 });
  }
  let body;
  try {
    body = JSON.parse(crudo);
  } catch {
    body = null;
  }
  const mensajes: MensajeMeta[] =
    body?.entry?.flatMap((e: { changes?: { value?: { messages?: MensajeMeta[] } }[] }) =>
      e.changes?.flatMap((c) => c.value?.messages ?? []) ?? [],
    ) ?? [];

  // Meta espera un 200 rápido; el trabajo (IA, fotos) sigue después de responder.
  after(async () => {
    for (const m of mensajes) {
      if (procesados.has(m.id)) continue; // Meta a veces reenvía el mismo mensaje
      procesados.add(m.id);
      if (procesados.size > 1000) procesados.delete(procesados.values().next().value!);
      try {
        await marcarLeido(m.id);
        const entrada = await convertir(m);
        if (!entrada) {
          await enviar(m.from, { texto: "Por ahora entiendo fotos, audios y mensajes de texto 🙂" });
          continue;
        }
        const respuesta = await procesarMensaje({ ...entrada, id: m.id });
        if (respuesta) await enviar(m.from, respuesta); // null = ya se había contestado
      } catch (e) {
        console.error("[whatsapp] error:", e);
      }
    }
  });

  return new Response("ok");
}

async function convertir(m: MensajeMeta): Promise<MensajeEntrante | null> {
  if (m.type === "text") return { de: m.from, texto: m.text?.body };
  if (m.type === "interactive") {
    const id = m.interactive?.button_reply?.id ?? m.interactive?.list_reply?.id;
    return id ? { de: m.from, texto: id } : null;
  }
  if (m.type === "button" && m.button) return { de: m.from, texto: m.button.payload || m.button.text };
  if (m.type === "image" && m.image)
    return { de: m.from, texto: m.image.caption, foto: await descargar(m.image.id, m.image.mime_type) };
  if (m.type === "audio" && m.audio) return { de: m.from, audio: await descargar(m.audio.id, m.audio.mime_type) };
  return null;
}

async function descargar(mediaId: string, mime: string): Promise<Adjunto> {
  const auth = { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` };
  const info = await fetch(`${GRAPH}/${mediaId}`, { headers: auth }).then((r) => r.json());
  if (!info?.url) throw new Error(`Meta no dio la dirección del archivo ${mediaId}: ${JSON.stringify(info).slice(0, 200)}`);
  if (Number(info.file_size ?? 0) > MAX_ARCHIVO) throw new Error(`Archivo ${mediaId} demasiado grande`);
  // El token de WhatsApp solo se manda a los servidores de Meta.
  const host = new URL(info.url).hostname;
  if (!/(^|\.)(fbsbx\.com|facebook\.com|whatsapp\.net|fbcdn\.net)$/.test(host))
    throw new Error(`Dirección de archivo inesperada: ${host}`);
  const res = await fetch(info.url, { headers: auth });
  if (!res.ok) throw new Error(`No pude descargar el archivo ${mediaId}`);
  return { buffer: Buffer.from(await res.arrayBuffer()), mime };
}

/** Corta sin romper emojis (WhatsApp limita el largo de botones y opciones). */
const corto = (s: string, max: number) => {
  const letras = Array.from(s);
  return letras.length <= max ? s : letras.slice(0, max - 1).join("") + "…";
};

/** Arma el mensaje para Meta: texto solo, con botones, o con una lista para elegir. */
function cuerpos(r: Respuesta): object[] {
  if (!r.botones?.length && !r.lista) return [{ type: "text", text: { body: r.texto, preview_url: true } }];

  // El texto de un mensaje con botones tiene un máximo de 1024 letras: si es más largo,
  // va primero el texto y después un mensaje corto con los botones.
  let texto = r.texto;
  const previos: object[] = [];
  if (texto.length > 1000) {
    const corte = texto.lastIndexOf("\n\n", 1000);
    const resto = corte > 0 ? texto.slice(corte + 2) : "👇";
    const inicio = corte > 0 ? texto.slice(0, corte) : texto;
    previos.push({ type: "text", text: { body: inicio, preview_url: true } });
    texto = resto.length > 1000 ? "👇" : resto;
  }

  const interactivo = r.lista
    ? {
        type: "list",
        body: { text: texto },
        action: {
          button: corto(r.lista.boton, 20),
          sections: [
            {
              title: "Opciones",
              rows: r.lista.opciones.slice(0, 10).map((o) => ({
                id: o.id,
                title: corto(o.titulo, 24),
                ...(o.descripcion ? { description: corto(o.descripcion, 72) } : {}),
              })),
            },
          ],
        },
      }
    : {
        type: "button",
        body: { text: texto },
        action: {
          buttons: r.botones!.slice(0, 3).map((b) => ({ type: "reply", reply: { id: b.id, title: corto(b.titulo, 20) } })),
        },
      };
  return [...previos, { type: "interactive", interactive: interactivo }];
}

async function enviar(para: string, r: Respuesta) {
  for (const cuerpo of cuerpos(r)) {
    const ok = await enviarCuerpo(para, cuerpo);
    // Si WhatsApp no acepta los botones, que al menos le llegue el texto.
    if (!ok && (cuerpo as { type: string }).type === "interactive") {
      await enviarCuerpo(para, { type: "text", text: { body: r.texto, preview_url: true } });
      return;
    }
  }
}

async function enviarCuerpo(para: string, cuerpo: object): Promise<boolean> {
  const intentar = (to: string) =>
    fetch(`${GRAPH}/${process.env.WHATSAPP_PHONE_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to, ...cuerpo }),
    });
  // Celulares de Argentina: WhatsApp los manda como "549 223 1234567", pero Meta a veces solo
  // acepta el formato viejo "54 223 15 1234567". Probamos variantes y recordamos la que funciona.
  const recordado = formatoQueAnda.get(para);
  const opciones = recordado ? [recordado] : variantesArgentina(para);
  let res: Response | undefined;
  for (const to of opciones) {
    res = await intentar(to);
    if (res.ok) {
      formatoQueAnda.set(para, to);
      return true;
    }
    const error = await res.clone().json().catch(() => null);
    if (error?.error?.code !== 131030) break; // otro error: no tiene sentido seguir probando
  }
  if (res) console.error("[whatsapp] no pude enviar:", await res.text());
  return false;
}

const formatoQueAnda = new Map<string, string>();

/** "5492231234567" → el mismo, sin el 9, y con "15" después de la característica (2, 3 o 4 dígitos). */
function variantesArgentina(numero: string): string[] {
  if (!/^549\d{10}$/.test(numero)) return [numero];
  const resto = numero.slice(3); // característica + número, 10 dígitos
  const conQuince = [3, 2, 4].map((n) => `54${resto.slice(0, n)}15${resto.slice(n)}`);
  return [numero, `54${resto}`, ...conQuince];
}

async function marcarLeido(id: string) {
  await fetch(`${GRAPH}/${process.env.WHATSAPP_PHONE_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", status: "read", message_id: id }),
  }).catch(() => {});
}
