import { timingSafeEqual } from "crypto";
import { after } from "next/server";
import { esAdministrador } from "@/lib/config";
import { quedanWhapi, sumarWhapi } from "@/lib/cuota";
import { procesarMensaje } from "@/lib/bot/motor";
import type { Adjunto, MensajeEntrante } from "@/lib/bot/tipos";

/**
 * Webhook de WhatsApp por Whapi.Cloud (Sandbox gratis).
 * El número del bot es un WhatsApp común vinculado por QR, así que:
 *  - SOLO se responde a Norma (ADMIN_NUMEROS). El resto de los chats de ese número se ignora.
 *  - Se ignoran grupos y los mensajes que manda el propio bot.
 * Variables: WHAPI_TOKEN, WHAPI_SECRETO (Whapi lo manda en el encabezado X-Norma-Secreto).
 */
const API = "https://gate.whapi.cloud";
const token = () => process.env.WHAPI_TOKEN ?? "";

type MensajeWhapi = {
  id: string;
  from_me: boolean;
  type: string;
  chat_id: string;
  from: string;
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

  const paraNorma = mensajes.filter(
    (m) =>
      !m.from_me &&
      !m.chat_id?.endsWith("@g.us") &&
      esAdministrador(numeroDe(m)) &&
      !procesados.has(m.id),
  );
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
          let texto = respuestas.join("\n\n");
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

async function enviar(para: string, texto: string) {
  const res = await fetch(`${API}/messages/text`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ to: para, body: texto }),
  });
  await sumarWhapi(1, 1);
  if (!res.ok) console.error("[whapi] no pude enviar:", res.status, await res.text());
}
