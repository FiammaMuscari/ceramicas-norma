import { leerFoto, urlFoto } from "@/lib/inventario";

export async function GET(request: Request, ctx: RouteContext<"/api/foto/[id]">) {
  const { id } = await ctx.params;
  const tamano = new URL(request.url).searchParams.get("t") === "grande" ? "grande" : "chica";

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
