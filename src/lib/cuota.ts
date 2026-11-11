import "server-only";
import { almacen } from "./almacen";

/**
 * Contadores para no pasarse nunca de lo gratuito.
 * - Twilio (prueba): 100 mensajes de WhatsApp en total.
 * - Whapi (Sandbox): 150 mensajes por día y 1.000 pedidos a la API por mes.
 */
type Uso = { usados: number; actualizado?: string };

function sumar(clave: string, n: number): Promise<number> {
  return almacen().actualizar<Uso, number>(clave, { usados: 0 }, (u) => {
    u.usados = (u.usados ?? 0) + n;
    u.actualizado = new Date().toISOString();
    return u.usados;
  });
}

async function usados(clave: string) {
  return (await almacen().leer<Uso>(clave, { usados: 0 })).usados ?? 0;
}

// ---------- Twilio ----------

const CLAVE_TWILIO = "uso-twilio";
export const LIMITE = Number(process.env.TWILIO_LIMITE_MENSAJES || 100);
const RESERVA = 5;

export const sumarUso = (n = 1) => sumar(CLAVE_TWILIO, n);
export async function quedan() {
  return Math.max(0, LIMITE - RESERVA - (await usados(CLAVE_TWILIO)));
}

// ---------- Whapi ----------

const hoy = () => new Date().toISOString().slice(0, 10);
const mes = () => new Date().toISOString().slice(0, 7);
// Con margen: 150/día → 140, 1.000/mes → 950.
const WHAPI_DIA = Number(process.env.WHAPI_LIMITE_DIA || 140);
const WHAPI_MES = Number(process.env.WHAPI_LIMITE_MES || 950);

/** Anota pedidos a la API de Whapi (y, si es un envío, también el mensaje del día). */
export async function sumarWhapi(pedidos: number, mensajes = 0) {
  await sumar(`uso-whapi-mes-${mes()}`, pedidos);
  if (mensajes) await sumar(`uso-whapi-dia-${hoy()}`, mensajes);
}

/** Cuántos mensajes y pedidos quedan hoy / este mes. */
export async function quedanWhapi() {
  const [dia, mensual] = await Promise.all([usados(`uso-whapi-dia-${hoy()}`), usados(`uso-whapi-mes-${mes()}`)]);
  return { mensajesHoy: Math.max(0, WHAPI_DIA - dia), pedidosMes: Math.max(0, WHAPI_MES - mensual) };
}
