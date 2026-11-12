import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: process.env.NOMBRE_TIENDA || "Cerámicas de Norma",
    short_name: "Norma",
    description: "Piezas de cerámica hechas a mano por Norma.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf2ed",
    theme_color: "#faf2ed",
    lang: "es-AR",
    icons: [
      { src: "/icono-flor-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icono-flor-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icono-flor-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
