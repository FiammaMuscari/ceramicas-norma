import { timingSafeEqual } from "crypto";
import { after } from "next/server";
import { almacen } from "@/lib/almacen";
import { esAdministrador } from "@/lib/config";
import { quedanWhapi, sumarWhapi } from "@/lib/cuota";
import { procesarMensaje } from "@/lib/bot/motor";
import type { Adjunto, MensajeEntrante } from "@/lib/bot/tipos";

/**
 * Webhook de WhatsApp por Whapi.Cloud (Sandbox gratis).
 *
 * Funciona de dos maneras (se pueden usar las dos):
 *  1. El WhatsApp de Norma está vinculado a Whapi y ella le escribe al chat «Mensaje para mí».
 *     El bot lee ese chat y responde ahí mismo.
 *  2. El bot vive en otro número y Norma le escribe a ese número.
 *
 * Siempre: se ignoran los chats con compradores, los grupos y los mensajes que mandó el bot.
 * Variables: WHAPI_TOKEN, WHAPI_SECRETO (Whapi lo manda en el encabezado X-Norma-Secreto).
 */
const API = "https://gate.whapi.cloud";
const token = () => process.env.WHAPI_TOKEN ?? "";
/** Encabezado de cada respuesta, para distinguirla de lo que escribe Norma en «Mensaje para mí». */
const FIRMA_BOT = "🤖 *Mi página*";

type MensajeWhapi = {
  id: string;
  from_me: boolean;
  type: string;
  chat_id: string;
  from: string;
  source?: string;
  text?: { body: string };
  image?: { id: string; mime_type: string; caption?: string; link?: string };
  voice?: { id: string; mime_type: string; link?: string };
  audio?: { id: string; mime_type: string; link?: string };
};

function secretoValido(request: Request) {
  const esperado = process.env.WHAPI_SECRETO;
  const recibido = request.headers.get("x-norma-secreto");
  if (!esperado || !recibido || esperado.length !== recibido.length) return false;
  return timingSafeEqual(Buffer.from(esperado), Buffer.from(recibido));
}

const procesados = new Set<string>();

export async function POST(request: Request) {
  if (!secretoValido(request)) return new Response("No autorizado", { status: 401 });
  const body = await request.json().catch(() => null);
  const mensajes: MensajeWhapi[] = Array.isArray(body?.messages) ? body.messages : [];

  const enviados = await idsEnviados();
  const paraNorma = mensajes.filter((m) => {
    if (!m.id || procesados.has(m.id) || enviados.includes(m.id)) return false;
    if (!m.chat_id?.endsWith("@s.whatsapp.net")) return false; // grupos, canales, estados
    const numeroChat = m.chat_id.split("@")[0];
    // 1. Norma en «Mensaje para mí»: lo escribió ella (no la API) en el chat con su propio número.
    if (m.from_me) {
      const esSuChat = esAdministrador(numeroChat) && esAdministrador((m.from ?? numeroChat).split("@")[0]);
      return esSuChat && m.source !== "api" && !textoDe(m).startsWith(FIRMA_BOT);
    }
    // 2. Norma le escribe al número del bot.
    return esAdministrador(numeroDe(m));
  });
  for (const m of paraNorma) procesados.add(m.id);
  if (procesados.size > 1000) procesados.clear();

  // Respondemos enseguida y el trabajo (IA, fotos) sigue después.
  if (paraNorma.length) {
    after(async () => {
      for (const m of paraNorma) {
        try {
          const cuota = await quedanWhapi();
          if (cuota.mensajesHoy <= 0 || cuota.pedidosMes <= 3) {
            console.error("[whapi] cuota gratis agotada: no se responde", cuota);
            continue; // nunca generar costos
          }
          const entrada = await convertir(m);
          const respuestas = entrada
            ? await procesarMensaje(entrada)
            : ["Por ahora entiendo fotos, audios y mensajes de texto 🙂"];
          let texto = `${FIRMA_BOT}\n\n${respuestas.join("\n\n")}`;
          const despues = await quedanWhapi();
          if (despues.mensajesHoy <= 15) texto += `\n\n⚠️ Por hoy me quedan ${despues.mensajesHoy - 1} mensajes.`;
          await enviar(m.chat_id, texto);
        } catch (e) {
          console.error("[whapi] error:", e);
        }
      }
    });
  }
  return Response.json({ ok: true });
}

/**
 * El número real de quien escribe. En chats personales el chat_id es "549…@s.whatsapp.net";
 * a veces "from" viene como un identificador interno (@lid), así que preferimos el chat_id.
 */
function numeroDe(m: MensajeWhapi) {
  if (m.chat_id?.endsWith("@s.whatsapp.net")) return m.chat_id.split("@")[0];
  return (m.from ?? "").split("@")[0];
}

async function convertir(m: MensajeWhapi): Promise<MensajeEntrante | null> {
  const de = numeroDe(m);
  if (m.type === "text") return { de, texto: m.text?.body };
  if (m.type === "image" && m.image) {
    return { de, texto: m.image.caption, foto: await descargar(m.image.id, m.image.mime_type, m.image.link) };
  }
  const audio = m.type === "voice" ? m.voice : m.type === "audio" ? m.audio : undefined;
  if (audio) return { de, audio: await descargar(audio.id, audio.mime_type, audio.link) };
  return null;
}

async function descargar(id: string, mime: string, link?: string): Promise<Adjunto> {
  const res = link
    ? await fetch(link)
    : await fetch(`${API}/media/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token()}` } });
  if (!link) await sumarWhapi(1);
  if (!res.ok) throw new Error(`No pude descargar el archivo ${id}: ${res.status}`);
  return { buffer: Buffer.from(await res.arrayBuffer()), mime: mime.split(";")[0] === "audio/ogg" ? "audio/ogg" : mime };
}

function textoDe(m: MensajeWhapi) {
  return m.text?.body ?? m.image?.caption ?? "";
}

// IDs de los mensajes que mandó el bot, para no leerlos como si fueran de Norma
// (en «Mensaje para mí» las respuestas del bot también llegan como mensajes propios).
const CLAVE_ENVIADOS = "whapi-enviados";
type Enviados = { ids: string[] };

async function idsEnviados() {
  return (await almacen().leer<Enviados>(CLAVE_ENVIADOS, { ids: [] })).ids;
}

async function enviar(para: string, texto: string) {
  const res = await fetch(`${API}/messages/text`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ to: para, body: texto }),
  });
  await sumarWhapi(1, 1);
  if (!res.ok) {
    console.error("[whapi] no pude enviar:", res.status, await res.text());
    return;
  }
  const id = (await res.json().catch(() => null))?.message?.id;
  if (id) {
    await almacen().actualizar<Enviados, void>(CLAVE_ENVIADOS, { ids: [] }, (d) => {
      d.ids = [...d.ids, id].slice(-100);
    });
  }
}
