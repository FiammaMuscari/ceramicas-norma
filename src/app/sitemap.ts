import type { MetadataRoute } from "next";
import { catalogo } from "@/lib/catalogo";
import { config } from "@/lib/config";

/**
 * Lista de páginas para Google: la portada y cada pieza (con su foto).
 * Las vendidas también van: muestran el trabajo de Norma y ofrecen encargar una parecida.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const piezas = await catalogo();
  const ultima = piezas.reduce((m, p) => (p.actualizada > m ? p.actualizada : m), "");
  return [
    {
      url: config.urlSitio,
      lastModified: ultima ? new Date(ultima) : undefined,
      changeFrequency: "daily",
      priority: 1,
    },
    ...piezas.map((p) => ({
      url: `${config.urlSitio}/pieza/${p.numero}`,
      lastModified: new Date(p.actualizada),
      changeFrequency: "weekly" as const,
      priority: p.estado === "disponible" ? 0.8 : 0.4,
      images: [new URL(p.fotoGrande, config.urlSitio).href],
    })),
  ];
}
