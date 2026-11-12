import { config } from "@/lib/config";
import { procesarMensaje } from "@/lib/bot/motor";
import type { Adjunto } from "@/lib/bot/tipos";
import { mismoTexto } from "@/lib/seguridad";

/**
 * Simula un mensaje de WhatsApp. Usa exactamente el mismo motor que el bot real,
 * así se puede probar todo sin configurar WhatsApp.
 */
/**
 * El simulador puede escribir como Norma, así que desde afuera de esta compu
 * (túnel o hosting) solo se usa con la clave SIMULADOR_CLAVE: /probar?clave=...
 */
function autorizado(request: Request, form: FormData) {
  const clave = process.env.SIMULADOR_CLAVE;
  if (clave) return mismoTexto(String(form.get("clave") ?? ""), clave);
  const h = request.headers;
  // Next agrega x-forwarded-* incluso en local; el túnel de Cloudflare agrega cf-connecting-ip
  // y un hosting cambia el host, así que miramos esos dos.
  const remoto = h.has("cf-connecting-ip");
  const host = (h.get("host") ?? "").split(":")[0];
  return !remoto && (host === "localhost" || host === "127.0.0.1");
}

export async function POST(request: Request) {
  const form = await request.formData();
  if (!autorizado(request, form)) {
    return Response.json(
      { respuestas: ["🔒 Para usar el simulador desde afuera hace falta la clave: abrí /probar?clave=TU_CLAVE"] },
      { status: 403 },
    );
  }
  const quien = form.get("quien") === "cliente" ? "cliente" : "norma";
  const de = quien === "norma" ? config.administradores[0] : "5490000000000";

  const adjunto = async (campo: string): Promise<Adjunto | undefined> => {
    const f = form.get(campo);
    if (!(f instanceof File) || f.size === 0) return undefined;
    if (f.size > 16 * 1024 * 1024) throw new Error("Archivo demasiado grande");
    return { buffer: Buffer.from(await f.arrayBuffer()), mime: f.type || "application/octet-stream" };
  };

  try {
    const r = await procesarMensaje({
      de,
      texto: (form.get("texto") as string | null) ?? undefined,
      foto: await adjunto("foto"),
      audio: await adjunto("audio"),
      sinIA: form.get("sinIA") === "1",
    });
    // Sin id de mensaje nunca es "repetido", pero por las dudas.
    if (!r) return Response.json({ respuestas: ["(mensaje repetido, no respondo)"] });
    return Response.json({ respuestas: [r.texto], botones: r.botones, lista: r.lista });
  } catch (e) {
    return Response.json({ respuestas: [`Error: ${(e as Error).message}`] }, { status: 400 });
  }
}
