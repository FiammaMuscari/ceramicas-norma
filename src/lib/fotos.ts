import type { CSSProperties } from "react";

/**
 * Fondo para una foto grande mientras se descarga: la versión chica de la misma foto,
 * ubicada igual que la grande (object-contain). Así nunca se ve un hueco vacío.
 */
export function fondoMientrasCarga(fotoChica: string): CSSProperties {
  return {
    backgroundImage: `url("${fotoChica}")`,
    backgroundSize: "contain",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
    // Respeta el margen interno de la foto, igual que object-contain.
    backgroundOrigin: "content-box",
  };
}

const yaPedidas = new Set<string>();

/** Empieza a bajar una foto antes de mostrarla (por ejemplo, apenas se toca la tarjeta). */
export function precargarFoto(url: string) {
  if (typeof window === "undefined" || yaPedidas.has(url)) return;
  yaPedidas.add(url);
  const img = new Image();
  img.decoding = "async";
  img.src = url;
}
