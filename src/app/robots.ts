import type { MetadataRoute } from "next";
import { config } from "@/lib/config";

/**
 * Google puede ver todo el catálogo, pero no el simulador ni el bot.
 * Las fotos (/api/foto) quedan permitidas: son la vista previa de los links en redes.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/whatsapp", "/api/simulador", "/probar"] },
    sitemap: `${config.urlSitio}/sitemap.xml`,
  };
}
