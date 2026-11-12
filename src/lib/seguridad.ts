import "server-only";
import { createHash, timingSafeEqual } from "crypto";

/**
 * Compara una clave sin dar pistas por el tiempo que tarda (con === , una clave
 * "casi correcta" tarda un poquito más en rechazarse y eso se puede medir).
 */
export function mismoTexto(a: string, b: string) {
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(a), h(b));
}
