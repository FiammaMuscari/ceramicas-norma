import "server-only";
import { almacen } from "./almacen";

/**
 * Cuenta los mensajes de WhatsApp de la prueba de Twilio (100 gratis por 30 días),
 * para no pasarse nunca de lo gratuito. Cuenta entrantes y salientes, por las dudas.
 */
const CLAVE = "uso-twilio";
type Uso = { usados: number; actualizado?: string };
export const LIMITE = Number(process.env.TWILIO_LIMITE_MENSAJES || 100);
/** Margen para no llegar justo al borde. */
const RESERVA = 5;

export function sumarUso(n = 1): Promise<number> {
  return almacen().actualizar<Uso, number>(CLAVE, { usados: 0 }, (u) => {
    u.usados = (u.usados ?? 0) + n;
    u.actualizado = new Date().toISOString();
    return u.usados;
  });
}

export async function quedan() {
  const u = await almacen().leer<Uso>(CLAVE, { usados: 0 });
  return Math.max(0, LIMITE - RESERVA - (u.usados ?? 0));
}
