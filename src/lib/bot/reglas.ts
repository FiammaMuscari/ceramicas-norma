import { leerPrecio } from "../precio";
import type { Accion, Intencion } from "./tipos";

/**
 * Reglas simples, sin IA. Resuelven lo más común ("sí", "vendí la 12", "lista")
 * para que el bot funcione aunque la IA esté caída o sin cuota.
 */

export function normalizar(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[¡!¿?.,;:"'()*_~]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function intencion(accion: Accion, extra: Partial<Intencion> = {}): Intencion {
  return {
    accion,
    pieza: null,
    titulo: null,
    precio: null,
    transcripcion: null,
    titulo_sugerido: null,
    seguridad: "alta",
    ...extra,
  };
}

const RE_SI = /^(si+|sip|dale|ok|okey|oka?|bueno|correcto|exacto|esta bien|perfecto|claro|si si|si dale|si esta bien|👍)$/;
const RE_NO = /^(no+|nop|no no|nada|no esta bien|no gracias|cancela|cancelar)$/;

/** Número de pieza: "la 12", "pieza 12", "nro 12", "n 12", "#12". */
export function leerNumeroPieza(t: string): number | null {
  const m = t.match(/(?:\bla|\bel|pieza|numero|nro|n°|#|\bn)\s*(\d{1,4})\b/);
  if (m) return Number(m[1]);
  return null;
}

export function interpretarConReglas(texto: string): Intencion | null {
  const t = normalizar(texto);
  if (!t) return null;

  if (RE_SI.test(t)) return intencion("si");
  if (RE_NO.test(t)) return intencion("no");
  if (/(me equivoque|deshace|deshacer|volve atras|volver atras|borra lo ultimo|anula)/.test(t))
    return intencion("deshacer");
  if (/^(lista|listar|inventario|mis piezas|ver piezas)$/.test(t) || /que (tengo|hay) (publicad|en la pagina)/.test(t) || t === "que tengo")
    return intencion("listar");
  if (/^(ayuda|hola|holi|buenas|buen dia|buenos dias|buenas tardes|buenas noches|menu|como se usa|como hago)( norma)?$/.test(t))
    return intencion("ayuda");
  // "Quiero agregar una pieza", "subir una nueva", "cargar otra"
  if (/\b(agregar|agrego|subir|subo|cargar|cargo|publicar|nueva|otra)\b.*\b(pieza|cosa|producto|una|otra)\b/.test(t) && !/\d/.test(t))
    return intencion("agregar");

  const pieza = leerNumeroPieza(t);

  // Correcciones sin número: se aplican a la última pieza (o a la que se está cargando).
  const mNombre = texto.trim().match(/^(?:no[,\s]+)?(?:se llama|el nombre es|ponele de nombre|ponele)\s+(?!\d)(.+)$/i);
  if (mNombre && !/\d/.test(mNombre[1])) {
    const titulo = mNombre[1].trim().replace(/[.!]+$/, "");
    return intencion("cambiar_titulo", { pieza, titulo: titulo.charAt(0).toUpperCase() + titulo.slice(1) });
  }
  if (pieza === null) {
    const m = t.match(/^(?:no\s+)?(?:el precio es|sale|cuesta|vale|es|son)\s+(.+)$/);
    const p = m && leerPrecio(m[1]);
    if (p) return intencion("cambiar_precio", { precio: p.precio });
    return null; // sin número dejamos que decida la IA
  }

  if (/(volvio|esta disponible|disponible de nuevo|no se vendio|otra vez a la venta|la tengo de nuevo)/.test(t))
    return intencion("disponible", { pieza });
  if (/(vendi|vendida|vendido|se vendio|ya no esta)/.test(t)) return intencion("vender", { pieza });
  if (/\b(saca|saque|sacar|sacala|borra|borrar|borrala|quita|quitar|elimina|eliminar)\b/.test(t))
    return intencion("sacar", { pieza });

  const mPrecio = t.match(/\b(sale|cuesta|vale|precio|ponele|pone)\b(.*)$/);
  if (mPrecio) {
    const p = leerPrecio(mPrecio[2]);
    if (p) return intencion("cambiar_precio", { pieza, precio: p.precio });
  }
  return null;
}

/** Separa "Jarrón azul 15000" en título y precio. */
export function leerTituloYPrecio(texto: string): { titulo: string | null; precio: number | null } {
  // Muletillas al principio: "dale, 7 mil", "bueno, ponele que es un plato…"
  const original = texto
    .trim()
    .replace(/^((dale|s[ií]|bueno|ok|okey|eh+|mir[aá]|ponele( que)?|es( un| una)?|se llama)[,.\s]+)+/i, "")
    .trim();
  const p = leerPrecio(original);
  // El título es lo que está antes de la parte del precio.
  const corte = original.search(
    /(\bsale\b|\bcuesta\b|\bvale\b|\bprecio\b|\$|\b\d|\b(un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta|cuarenta|cincuenta)\b\s+(mil|lucas))/i,
  );
  let titulo = (corte >= 0 ? original.slice(0, corte) : p ? "" : original)
    .replace(/[,\-–:]+\s*$/, "")
    .replace(/\b(a|en|por|de)\s*$/i, "")
    .trim();
  if (titulo) titulo = titulo.charAt(0).toUpperCase() + titulo.slice(1);
  return { titulo: titulo || null, precio: p?.precio ?? null };
}
