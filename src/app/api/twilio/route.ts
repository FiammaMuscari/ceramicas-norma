import { createHmac, timingSafeEqual } from "crypto";
import { after } from "next/server";
import { config, esAdministrador } from "@/lib/config";
import { quedan, sumarUso } from "@/lib/cuota";
import { procesarMensaje } from "@/lib/bot/motor";
import type { Adjunto, MensajeEntrante } from "@/lib/bot/tipos";

/**
 * Webhook de WhatsApp por Twilio (sirve con el Sandbox, sin cuenta de Facebook).
 * Variables: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM.
 * En Twilio: Messaging → Try it out → WhatsApp sandbox settings →
 *   "When a message comes in": {SITIO_URL}/api/twilio (POST).
 */

const SID = () => process.env.TWILIO_ACCOUNT_SID ?? "";
const TOKEN = () => process.env.TWILIO_AUTH_TOKEN ?? "";
const DESDE = () => process.env.TWILIO_WHATSAPP_FROM || "whatsapp:+14155238886"; // número del Sandbox
const auth = () => "Basic " + Buffer.from(`${SID()}:${TOKEN()}`).toString("base64");

/** Firma de Twilio: HMAC-SHA1 de la URL pública + parámetros ordenados. */
function firmaValida(params: URLSearchParams, firma: string | null) {
  if (!TOKEN() || !firma) return false;
  const url = `${config.urlSitio.replace(/\/$/, "")}/api/twilio`;
  const datos = url + [...params.keys()].sort().map((k) => k + params.get(k)).join("");
  const esperada = createHmac("sha1", TOKEN()).update(datos).digest("base64");
  return esperada.length === firma.length && timingSafeEqual(Buffer.from(esperada), Buffer.from(firma));
}

const procesados = new Set<string>();

export async function POST(request: Request) {
  const params = new URLSearchParams(await request.text());
  if (!firmaValida(params, request.headers.get("x-twilio-signature"))) {
    return new Response("Firma inválida", { status: 401 });
  }

  const id = params.get("MessageSid") ?? "";
  const de = params.get("From") ?? "";

  // Respondemos enseguida (Twilio espera poco) y mandamos las respuestas después.
  if (id && !procesados.has(id)) {
    procesados.add(id);
    if (procesados.size > 1000) procesados.delete(procesados.values().next().value!);
    after(async () => {
      try {
        await sumarUso(1); // el mensaje que llegó
        const entrada = await convertir(params);
        const respuestas = entrada
          ? await procesarMensaje(entrada)
          : ["Por ahora entiendo fotos, audios y mensajes de texto 🙂"];
        const restantes = await quedan();
        if (restantes <= 0) {
          // Sin cuota gratis no respondemos más: nunca generar costos.
          console.error("[twilio] cuota gratis agotada: no se responde");
          return;
        }
        let texto = respuestas.join("\n\n");
        if (restantes <= 20 && esAdministrador(de)) {
          texto += `\n\n⚠️ Quedan ${restantes - 1} mensajes de prueba.`;
        }
        await enviar(de, texto);
      } catch (e) {
        console.error("[twilio] error:", e);
        if ((await quedan()) > 0)
          await enviar(de, "Uy, algo falló de mi lado 😕 ¿Me lo mandás de nuevo en un ratito?").catch(() => {});
      }
    });
  }

  return new Response("<Response></Response>", { headers: { "Content-Type": "text/xml" } });
}

async function convertir(p: URLSearchParams): Promise<MensajeEntrante | null> {
  const entrada: MensajeEntrante = { de: p.get("From") ?? "", texto: p.get("Body") || undefined };
  const cantidad = Number(p.get("NumMedia") ?? 0);
  for (let i = 0; i < cantidad; i++) {
    const tipo = p.get(`MediaContentType${i}`) ?? "";
    const url = p.get(`MediaUrl${i}`);
    if (!url) continue;
    if (tipo.startsWith("image/") && !entrada.foto) entrada.foto = await descargar(url, tipo);
    else if (tipo.startsWith("audio/") && !entrada.audio) entrada.audio = await descargar(url, tipo);
  }
  if (!entrada.texto && !entrada.foto && !entrada.audio) return null;
  return entrada;
}

async function descargar(url: string, mime: string): Promise<Adjunto> {
  const res = await fetch(url, { headers: { Authorization: auth() }, redirect: "follow" });
  if (!res.ok) throw new Error(`No pude descargar ${url}: ${res.status}`);
  return { buffer: Buffer.from(await res.arrayBuffer()), mime };
}

async function enviar(para: string, texto: string) {
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${SID()}/Messages.json`, {
    method: "POST",
    headers: { Authorization: auth(), "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ From: DESDE(), To: para, Body: texto }),
  });
  if (!res.ok) console.error("[twilio] no pude enviar:", await res.text());
  else await sumarUso(1);
}
