import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { ETIQUETA_CATALOGO, listarPiezas, urlFoto, type Pieza } from "./inventario";

/** Lo que muestra la página de cada pieza, con las fotos ya resueltas a su dirección directa. */
export type PiezaPublica = Pieza & { fotoChica: string; fotoGrande: string };

/**
 * Catálogo para la página, guardado en caché: se lee de la base una sola vez
 * y se vuelve a leer cuando Norma cambia algo por WhatsApp (ver `actualizar` en inventario.ts).
 * Por las dudas, igual se refresca solo cada 5 minutos.
 */
export async function catalogo(): Promise<PiezaPublica[]> {
  "use cache";
  cacheTag(ETIQUETA_CATALOGO);
  cacheLife({ stale: 30, revalidate: 300, expire: 3600 });
  const piezas = await listarPiezas();
  return piezas
    .map((p) => ({
      ...p,
      // Directo al almacén de fotos (sin pasar por el servidor) cuando se puede.
      fotoChica: urlFoto(p.foto, "chica") ?? `/api/foto/${p.foto}?t=chica`,
      fotoGrande: urlFoto(p.foto, "grande") ?? `/api/foto/${p.foto}?t=grande`,
    }))
    .sort((a, b) => b.numero - a.numero);
}

export async function piezaPublica(numero: number) {
  return (await catalogo()).find((p) => p.numero === numero);
}
