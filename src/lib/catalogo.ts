import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  ETIQUETA_CATALOGO,
  guardarMedidas,
  leerMedidas,
  listarPiezas,
  medirFoto,
  urlFoto,
  type Medidas,
  type Pieza,
} from "./inventario";

/** Lo que muestra la página de cada pieza, con las fotos ya resueltas a su dirección directa. */
export type PiezaPublica = Pieza & { fotoChica: string; fotoGrande: string; ancho: number; alto: number };

/**
 * Catálogo para la página, guardado en caché: se lee de la base una sola vez
 * y se vuelve a leer cuando Norma cambia algo por WhatsApp (ver `actualizar` en inventario.ts).
 * Por las dudas, igual se refresca solo cada 5 minutos.
 */
export async function catalogo(): Promise<PiezaPublica[]> {
  "use cache";
  cacheTag(ETIQUETA_CATALOGO);
  cacheLife({ stale: 30, revalidate: 300, expire: 3600 });
  const [piezas, medidas] = await Promise.all([listarPiezas(), leerMedidas()]);

  // Fotos viejas sin medidas: se miden una vez y se guardan.
  const faltan = piezas.filter((p) => !medidas[p.foto]);
  if (faltan.length) {
    const nuevas: Medidas = {};
    await Promise.all(
      faltan.map(async (p) => {
        const m = await medirFoto(p.foto).catch(() => null);
        if (m) nuevas[p.foto] = m;
      }),
    );
    if (Object.keys(nuevas).length) {
      Object.assign(medidas, nuevas);
      await guardarMedidas(nuevas).catch(() => {});
    }
  }

  return piezas
    .map((p) => {
      const [ancho, alto] = medidas[p.foto] ?? [700, 700];
      return {
        ...p,
        ancho,
        alto,
        // Directo al almacén de fotos (sin pasar por el servidor) cuando se puede.
        fotoChica: urlFoto(p.foto, "chica") ?? `/api/foto/${p.foto}?t=chica`,
        fotoGrande: urlFoto(p.foto, "grande") ?? `/api/foto/${p.foto}?t=grande`,
      };
    })
    .sort((a, b) => b.numero - a.numero);
}

export async function piezaPublica(numero: number) {
  return (await catalogo()).find((p) => p.numero === numero);
}
