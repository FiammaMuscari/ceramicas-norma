/** "$ 15.000" — formato argentino, sin centavos. */
export function formatoPrecio(n: number) {
  return "$ " + Math.round(n).toLocaleString("es-AR", { maximumFractionDigits: 0 });
}

const UNIDADES: Record<string, number> = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7,
  ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14,
  quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
  veinte: 20, veintiuno: 21, veintiun: 21, veintidos: 22, veintitres: 23,
  veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27,
  veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50,
  sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100,
  doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500,
  seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900,
};

function sinTildes(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Convierte una secuencia de palabras ("quince mil quinientos") a número. */
function palabrasANumero(palabras: string[]): number | null {
  let total = 0;
  let actual = 0;
  let alguna = false;
  for (const p of palabras) {
    if (p === "y") continue;
    if (p === "mil" || p === "lucas" || p === "luca") {
      total += (actual || 1) * 1000;
      actual = 0;
      alguna = true;
    } else if (p in UNIDADES) {
      actual += UNIDADES[p];
      alguna = true;
    } else if (/^\d+([.,]\d+)?$/.test(p)) {
      actual += Number(p.replace(",", "."));
      alguna = true;
    } else {
      return null;
    }
  }
  return alguna ? total + actual : null;
}

/**
 * Intenta leer un precio de un texto libre.
 * "15000", "15.000", "$15.000", "15 mil", "quince mil", "15 lucas", "15k", "15,5 mil".
 * Un número suelto menor a 1000 se interpreta como miles ("sale 12" → 12.000),
 * porque una pieza de cerámica no sale $12. El que llama debe avisarle a Norma.
 */
export function leerPrecio(texto: string): { precio: number; asumiMiles: boolean } | null {
  const t = sinTildes(texto).replace(/\$/g, " ");

  // 15k / 15 k
  let m = t.match(/(\d+(?:[.,]\d+)?)\s*k\b/);
  if (m) return { precio: Math.round(Number(m[1].replace(",", ".")) * 1000), asumiMiles: false };

  // 15.000 / 15000 / 1.500.000
  m = t.match(/\b(\d{1,3}(?:\.\d{3})+|\d{4,})\b(?!\s*(mil|lucas?))/);
  if (m) return { precio: Number(m[1].replace(/\./g, "")), asumiMiles: false };

  // Palabras y números mezclados con "mil"/"lucas": buscamos la secuencia más larga.
  const tokens = t.match(/[a-z]+|\d+(?:[.,]\d+)?/g) ?? [];
  let mejor: number | null = null;
  let tuvoMil = false;
  for (let i = 0; i < tokens.length; i++) {
    for (let j = tokens.length; j > i; j--) {
      const seq = tokens.slice(i, j);
      if (seq[0] === "y" || seq[seq.length - 1] === "y") continue;
      const n = palabrasANumero(seq);
      if (n !== null && (mejor === null || n > mejor)) {
        mejor = n;
        tuvoMil = seq.some((s) => s.startsWith("mil") || s.startsWith("luca"));
      }
    }
  }
  if (mejor === null || mejor <= 0) return null;
  if (!tuvoMil && mejor < 1000) return { precio: Math.round(mejor * 1000), asumiMiles: true };
  return { precio: Math.round(mejor), asumiMiles: false };
}
