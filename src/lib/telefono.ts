/**
 * Muestra el número como lo diría una persona: "11 1234-5678".
 * Se puede forzar con NORMA_TELEFONO_VISIBLE si el formato automático no queda bien.
 */
export function telefonoVisible(internacional: string) {
  if (process.env.NORMA_TELEFONO_VISIBLE) return process.env.NORMA_TELEFONO_VISIBLE;
  const d = internacional.replace(/\D/g, "").slice(-10);
  if (d.length !== 10) return internacional;
  const area = d.startsWith("11") ? 2 : 3;
  const resto = d.slice(area);
  const corte = resto.length - 4;
  return `${d.slice(0, area)} ${resto.slice(0, corte)}-${resto.slice(corte)}`;
}
