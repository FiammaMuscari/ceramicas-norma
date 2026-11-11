import sharp from "sharp";
import { leerFoto, urlFoto } from "@/lib/inventario";

export async function GET(request: Request, ctx: RouteContext<"/api/foto/[id]">) {
  const { id } = await ctx.params;
  const t = new URL(request.url).searchParams.get("t");

  // Vista previa para WhatsApp y redes: JPEG chico (no todas las apps muestran WebP).
  if (t === "vista") {
    const foto = await leerFoto(id, "grande");
    if (!foto) return new Response("No existe", { status: 404 });
    const jpeg = await sharp(foto)
      .resize({ width: 1000, height: 1000, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 78 })
      .toBuffer();
    return new Response(new Uint8Array(jpeg), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" },
    });
  }

  const tamano = t === "grande" ? "grande" : "chica";

  // Publicado: la foto está en Supabase; mandamos directo ahí (más rápido, no usa el servidor).
  const directa = urlFoto(id, tamano);
  if (directa) {
    return Response.redirect(directa, 308);
  }

  const foto = await leerFoto(id, tamano);
  if (!foto) return new Response("No existe", { status: 404 });
  return new Response(new Uint8Array(foto), {
    headers: {
      "Content-Type": "image/webp",
      // Cada foto tiene un id único: si Norma la cambia, cambia el id. Se puede guardar para siempre.
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
