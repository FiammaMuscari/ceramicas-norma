import "server-only";
import type { Pieza } from "../inventario";
import { ACCIONES, type Adjunto, type Conversacion, type Intencion } from "./tipos";

/**
 * Interpreta lo que manda Norma (texto, audio y/o foto) y devuelve una intención en JSON.
 * Primero prueba Gemini (entiende audio e imágenes en una sola llamada);
 * si falla o no hay clave, usa Groq (Whisper para el audio + un modelo de texto).
 */

// Probados con audios en español: 3.5-flash transcribe mejor ("nueve lucas"); el lite es más rápido, de respaldo.
const GEMINI_MODELOS = [
  process.env.GEMINI_MODELO || "gemini-3.5-flash",
  process.env.GEMINI_MODELO_RESPALDO || "gemini-3.1-flash-lite",
];
// Probados en Groq: gpt-oss-120b entiende bien "nueve lucas" y responde en < 1 s.
const GROQ_MODELO = process.env.GROQ_MODELO || "openai/gpt-oss-120b";
const GROQ_WHISPER = process.env.GROQ_WHISPER || "whisper-large-v3";

export const iaDisponible = () => Boolean(process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY);

export type Contexto = {
  piezas: Pieza[];
  conversacion: Conversacion;
};

function instrucciones(ctx: Contexto) {
  const inventario = ctx.piezas.length
    ? ctx.piezas
        .map((p) => `- N° ${p.numero}: "${p.titulo}", $${p.precio}${p.estado === "vendida" ? " (vendida)" : ""}`)
        .join("\n")
    : "(vacío)";
  const b = ctx.conversacion.borrador;
  const borrador = b
    ? `Hay una pieza nueva a medio cargar: foto=${b.foto ? "sí" : "falta"}, nombre=${b.titulo ?? "falta"}, precio=${b.precio ?? "falta"}${b.tituloSugerido ? `, nombre sugerido="${b.tituloSugerido}"` : ""}.`
    : "No hay ninguna pieza a medio cargar.";
  const ultima = ctx.conversacion.ultimaPieza ? `La última pieza que tocó es la N° ${ctx.conversacion.ultimaPieza}.` : "";
  const pendiente = ctx.conversacion.pendiente
    ? `El bot le acaba de hacer una pregunta de sí o no (acción pendiente: ${ctx.conversacion.pendiente.accion}).`
    : "";
  const enEspera = ctx.conversacion.fotosEnEspera?.length
    ? `Además hay ${ctx.conversacion.fotosEnEspera.length} foto(s) más esperando para cargarse después.`
    : "";
  const e = ctx.conversacion.esperando;
  const esperando = e
    ? `El bot le acaba de preguntar ${e.accion === "cambiar_precio" ? "el precio nuevo" : e.accion === "cambiar_titulo" ? "el nombre nuevo" : "la foto nueva"} de la pieza N° ${e.pieza}: si contesta eso, la acción es ${e.accion} con pieza=${e.pieza}.`
    : "";

  return `Sos el asistente de Norma, una ceramista argentina de 70 años que maneja su catálogo de piezas mandando mensajes y audios por WhatsApp. Tu única tarea es entender qué quiere hacer y devolver un JSON. No inventes datos.

Acciones posibles:
- agregar: publicar una pieza nueva (o completar la que está a medio cargar con nombre, precio o foto).
- vender: marcar una o varias piezas como vendidas. Si dice a cuánto la vendió ("vendí la 3 en 18 mil"), ponelo en precio.
- disponible: volver a poner una pieza vendida como disponible.
- sacar: borrar una o varias piezas de la página.
- sacar_vendidas: sacar de la página todas las piezas vendidas ("borrá las vendidas").
- cambiar_precio, cambiar_titulo, cambiar_foto: corregir una pieza existente.
- listar: quiere saber qué tiene publicado.
- ventas: quiere saber cuánto vendió ("¿cuánto vendí este mes?", "mis ventas").
- deshacer: "me equivoqué", "volvé atrás".
- si / no: responde a una pregunta del bot.
- ayuda: saluda o pregunta cómo se usa.
- no_entendi: no queda claro qué quiere.

Reglas:
- MUY IMPORTANTE: si hay una pieza a medio cargar, todo lo que diga (nombre, precio, "es la número 3") es para ESA pieza nueva: acción agregar, pieza=null. Los números de pieza los pone el sistema solo; si menciona un número mientras carga una pieza nueva, ignoralo. Solo es otra acción si dice claramente vender, sacar o cambiar una pieza que ya existe ("vendí la 2", "cambiá el precio de la 2").
- Distinguí bien los tres datos:
  · titulo = QUÉ es la pieza, como iría en una etiqueta: "es un set de animales" → "Set de animales"; "subí esta taza verde" → "Taza verde". Sin artículos ("un", "una", "el"), sin verbos ("es", "subí", "sale") y sin el precio.
  · precio = cuánto sale, en pesos.
  · pieza = número de una pieza que YA está en el inventario. Nunca uses un número dicho como precio ni como parte del nombre.
  · piezas = si nombra VARIAS piezas para vender, sacar o volver a poner a la venta ("vendí la 2, la 4 y la 5"), la lista de números [2,4,5]; si es una sola, null.
- Precios en pesos argentinos, número entero. "15 mil", "quince mil", "15 lucas", "15k", "15.000" = 15000. Un número suelto chico como precio ("sale 12") significa miles: 12000.
- "la 7", "la número 7", "pieza 7" se refiere a la pieza N° 7. Si nombra la pieza ("el jarrón azul"), buscá su número en el inventario por parecido de nombre, aunque el audio esté mal transcripto ("jarra azul" = "Jarrón azul"). Si nombra una pieza, NO uses la última pieza tocada. Si hay más de una que coincide, pieza=null y seguridad="baja".
- Si corrige algo sin decir qué pieza ("no, el precio es 12 mil", "se llama taza, no tasa"), es la última pieza que tocó, o la que está a medio cargar si hay una (en ese caso la acción es agregar).
- Si manda una foto sin decir nada más, o con nombre y/o precio, es agregar. Si con la foto dice que es para una pieza existente ("nueva foto de la 3"), es cambiar_foto.
- titulo: corto (2 a 5 palabras), en español, con mayúscula inicial, sin el precio. Corregí errores de ortografía obvios.
- titulo_sugerido: solo si hay foto y Norma no dijo el nombre. Describí la pieza en 2 a 4 palabras, por ejemplo "Taza esmaltada verde". Si no hay foto, null.
- transcripcion: si hay audio, lo que dijo, textual. Si no hay audio, null.
- seguridad="baja" si el audio se entiende mal, si dudás del número de pieza o del precio, o si no estás seguro de la acción. Un precio con números sueltos o raros ("seis ocho quinientos") es dudoso.

Inventario actual:
${inventario}

${borrador}
${enEspera}
${ultima}
${pendiente}
${esperando}`.trim();
}

function normalizarIntencion(x: Record<string, unknown>): Intencion {
  const accion = ACCIONES.includes(x.accion as never) ? (x.accion as Intencion["accion"]) : "no_entendi";
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : null);
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  return {
    accion,
    pieza: num(x.pieza),
    piezas: Array.isArray(x.piezas) ? [...new Set(x.piezas.map(num).filter((n): n is number => n !== null))] : null,
    titulo: str(x.titulo),
    precio: num(x.precio),
    transcripcion: str(x.transcripcion),
    titulo_sugerido: str(x.titulo_sugerido),
    seguridad: x.seguridad === "baja" ? "baja" : "alta",
  };
}

// ---------- Gemini ----------

const ESQUEMA_GEMINI = {
  type: "OBJECT",
  properties: {
    accion: { type: "STRING", enum: [...ACCIONES] },
    pieza: { type: "INTEGER", nullable: true },
    piezas: { type: "ARRAY", items: { type: "INTEGER" }, nullable: true },
    titulo: { type: "STRING", nullable: true },
    precio: { type: "INTEGER", nullable: true },
    transcripcion: { type: "STRING", nullable: true },
    titulo_sugerido: { type: "STRING", nullable: true },
    seguridad: { type: "STRING", enum: ["alta", "baja"] },
  },
  required: ["accion", "pieza", "titulo", "precio", "transcripcion", "titulo_sugerido", "seguridad"],
};

/** Gemini no lista audio/webm; los audios del navegador se mandan como WAV y los de WhatsApp como OGG. */
function mimeAudio(mime: string) {
  const m = mime.split(";")[0].trim();
  return m === "audio/opus" ? "audio/ogg" : m;
}

async function conGemini(
  modelo: string,
  ctx: Contexto,
  texto?: string,
  audio?: Adjunto,
  foto?: Adjunto,
): Promise<Intencion> {
  const partes: unknown[] = [];
  if (foto) partes.push({ inline_data: { mime_type: foto.mime, data: foto.buffer.toString("base64") } });
  if (audio) partes.push({ inline_data: { mime_type: mimeAudio(audio.mime), data: audio.buffer.toString("base64") } });
  partes.push({
    text:
      [foto && "[Norma mandó una foto]", audio && "[Norma mandó un audio]", texto && `Mensaje de Norma: "${texto}"`]
        .filter(Boolean)
        .join("\n") || "[mensaje vacío]",
  });

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instrucciones(ctx) }] },
        contents: [{ role: "user", parts: partes }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
          responseSchema: ESQUEMA_GEMINI,
        },
      }),
      // Mejor pasar rápido al respaldo que dejar a Norma esperando.
      signal: AbortSignal.timeout(12000),
    },
  );
  if (!res.ok) throw new Error(`Gemini ${modelo} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const json = await res.json();
  const salida = json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("");
  if (!salida) throw new Error("Gemini no devolvió texto");
  return normalizarIntencion(JSON.parse(salida));
}

// ---------- Groq ----------

async function transcribirConGroq(audio: Adjunto): Promise<string> {
  const ext = mimeAudio(audio.mime).split("/")[1] || "ogg";
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(audio.buffer)], { type: mimeAudio(audio.mime) }), `audio.${ext}`);
  form.append("model", GROQ_WHISPER);
  form.append("language", "es");
  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    body: form,
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`Groq Whisper ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return ((await res.json()).text as string).trim();
}

async function conGroq(ctx: Contexto, texto?: string, audio?: Adjunto, foto?: Adjunto): Promise<Intencion> {
  const transcripcion = audio ? await transcribirConGroq(audio) : null;
  const mensaje = [
    foto && "[Norma mandó una foto]",
    transcripcion && `Audio de Norma (transcripto): "${transcripcion}"`,
    texto && `Mensaje de Norma: "${texto}"`,
  ]
    .filter(Boolean)
    .join("\n");

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: GROQ_MODELO,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            instrucciones(ctx) +
            `\n\nRespondé SOLO un objeto JSON con estas claves: accion (una de: ${ACCIONES.join(", ")}), pieza (número o null), piezas (lista de números o null), titulo (texto o null), precio (número o null), transcripcion (null), titulo_sugerido (null, no podés ver la foto), seguridad ("alta" o "baja").`,
        },
        { role: "user", content: mensaje || "[mensaje vacío]" },
      ],
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`Groq ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const json = await res.json();
  const intencion = normalizarIntencion(JSON.parse(json.choices[0].message.content));
  intencion.transcripcion = transcripcion;
  intencion.titulo_sugerido = null;
  return intencion;
}

/** Devuelve null si no hay ninguna IA configurada o si fallaron todas. */
export async function interpretarConIA(
  ctx: Contexto,
  texto?: string,
  audio?: Adjunto,
  foto?: Adjunto,
): Promise<Intencion | null> {
  type Intento = { nombre: string; correr: () => Promise<Intencion> };
  const gemini: Intento[] = process.env.GEMINI_API_KEY
    ? GEMINI_MODELOS.map((m) => ({ nombre: `Gemini ${m}`, correr: () => conGemini(m, ctx, texto, audio, foto) }))
    : [];
  const groq: Intento[] = process.env.GROQ_API_KEY
    ? [{ nombre: `Groq ${GROQ_MODELO}`, correr: () => conGroq(ctx, texto, audio, foto) }]
    : [];

  // Con foto, primero Gemini (es el único que ve la imagen y sugiere el nombre).
  // Sin foto, primero Groq: responde en ~1 s y tiene su propia cuota gratis.
  const orden = foto ? [...gemini, ...groq] : [...groq, ...gemini];
  for (const intento of orden) {
    try {
      return await intento.correr();
    } catch (e) {
      console.error(`[ia] ${intento.nombre} falló:`, (e as Error).message);
    }
  }
  return null;
}
