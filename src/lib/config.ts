import "server-only";

const soloDigitos = (s: string) => s.replace(/\D/g, "");

export const config = {
  nombreTienda: process.env.NOMBRE_TIENDA || "Cerámicas de Norma",
  /** Número personal de Norma: los compradores le escriben acá. Formato internacional, ej. 5491112345678 */
  telefonoNorma: soloDigitos(process.env.NORMA_TELEFONO || "5491100000000"),
  /** Números que pueden cargar piezas por el bot (Norma y, si quiere, un sobrino). */
  administradores: (process.env.ADMIN_NUMEROS || process.env.NORMA_TELEFONO || "5491100000000")
    .split(",")
    .map(soloDigitos)
    .filter(Boolean),
  urlSitio: process.env.SITIO_URL || "http://localhost:3000",
};

/**
 * WhatsApp en Argentina a veces manda "549 11..." y a veces "54 11...".
 * Comparamos los últimos 10 dígitos (código de área + número).
 */
export function esAdministrador(numero: string) {
  const n = soloDigitos(numero).slice(-10);
  return config.administradores.some((a) => a.slice(-10) === n);
}
