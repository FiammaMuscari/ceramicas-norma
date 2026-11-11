import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Dónde se guarda todo: en archivos (para probar en la compu) o en Supabase (publicado).
 * Se elige solo: si están SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY, usa Supabase.
 *
 * - "Documentos": JSON chicos (inventario, conversaciones, uso de Twilio).
 *   Se actualizan con control de versión, así dos mensajes al mismo tiempo no se pisan.
 * - "Archivos": las fotos ya optimizadas.
 */

type Almacen = {
  leer<T>(clave: string, inicial: T): Promise<T>;
  /** Lee, aplica `fn` (que modifica el documento) y guarda. Devuelve lo que devuelva `fn`. */
  actualizar<T, R>(clave: string, inicial: T, fn: (doc: T) => R | Promise<R>): Promise<R>;
  subir(ruta: string, contenido: Buffer, tipo: string): Promise<void>;
  bajar(ruta: string): Promise<Buffer | null>;
  /** URL pública directa del archivo, si el almacén la tiene. */
  urlPublica(ruta: string): string | null;
};

// ---------- Archivos locales ----------

function almacenLocal(): Almacen {
  const DIR = process.env.DATA_DIR || path.join(process.cwd(), "data");
  const colas = new Map<string, Promise<unknown>>();
  const archivoDoc = (clave: string) => path.join(DIR, `${clave}.json`);

  async function leer<T>(clave: string, inicial: T): Promise<T> {
    try {
      return JSON.parse(await fs.readFile(archivoDoc(clave), "utf8")) as T;
    } catch {
      return structuredClone(inicial);
    }
  }

  return {
    leer,
    actualizar(clave, inicial, fn) {
      const anterior = colas.get(clave) ?? Promise.resolve();
      const r = anterior.then(async () => {
        const doc = await leer(clave, inicial);
        const resultado = await fn(doc);
        await fs.mkdir(DIR, { recursive: true });
        const tmp = archivoDoc(clave) + ".tmp";
        await fs.writeFile(tmp, JSON.stringify(doc, null, 2));
        await fs.rename(tmp, archivoDoc(clave));
        return resultado;
      });
      colas.set(clave, r.catch(() => {}));
      return r;
    },
    async subir(ruta, contenido) {
      const destino = path.join(DIR, "fotos", ruta);
      await fs.mkdir(path.dirname(destino), { recursive: true });
      await fs.writeFile(destino, contenido);
    },
    async bajar(ruta) {
      try {
        return await fs.readFile(path.join(DIR, "fotos", ruta));
      } catch {
        return null;
      }
    },
    urlPublica: () => null,
  };
}

// ---------- Supabase ----------

const BUCKET = "fotos";
const TABLA = "documentos";

function almacenSupabase(url: string, clave: string): Almacen {
  const db: SupabaseClient = createClient(url, clave, { auth: { persistSession: false } });

  async function leerConVersion<T>(id: string, inicial: T): Promise<{ doc: T; version: number | null }> {
    const { data, error } = await db.from(TABLA).select("valor, version").eq("clave", id).maybeSingle();
    if (error) throw new Error(`Supabase leer ${id}: ${error.message}`);
    if (!data) return { doc: structuredClone(inicial), version: null };
    return { doc: data.valor as T, version: data.version as number };
  }

  return {
    async leer(id, inicial) {
      return (await leerConVersion(id, inicial)).doc;
    },
    async actualizar(id, inicial, fn) {
      for (let intento = 0; intento < 8; intento++) {
        const { doc, version } = await leerConVersion(id, inicial);
        const resultado = await fn(doc);
        if (version === null) {
          const { error } = await db.from(TABLA).insert({ clave: id, valor: doc, version: 1 });
          if (!error) return resultado;
          if (error.code !== "23505") throw new Error(`Supabase crear ${id}: ${error.message}`);
        } else {
          const { data, error } = await db
            .from(TABLA)
            .update({ valor: doc, version: version + 1, actualizado: new Date().toISOString() })
            .eq("clave", id)
            .eq("version", version)
            .select("clave");
          if (error) throw new Error(`Supabase guardar ${id}: ${error.message}`);
          if (data && data.length > 0) return resultado;
        }
        // Otro mensaje lo cambió al mismo tiempo: volvemos a leer y reintentamos.
        await new Promise((r) => setTimeout(r, 50 + Math.random() * 150));
      }
      throw new Error(`Supabase: no pude guardar ${id} (demasiados cambios a la vez)`);
    },
    async subir(ruta, contenido, tipo) {
      const { error } = await db.storage
        .from(BUCKET)
        .upload(ruta, contenido, { contentType: tipo, upsert: true, cacheControl: "31536000" });
      if (error) throw new Error(`Supabase subir ${ruta}: ${error.message}`);
    },
    async bajar(ruta) {
      const { data, error } = await db.storage.from(BUCKET).download(ruta);
      if (error || !data) return null;
      return Buffer.from(await data.arrayBuffer());
    },
    urlPublica(ruta) {
      return db.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl;
    },
  };
}

let instancia: Almacen | undefined;

export function almacen(): Almacen {
  if (!instancia) {
    const url = process.env.SUPABASE_URL;
    const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
    // ALMACEN=archivos fuerza la carpeta data/ (para probar en la compu sin tocar los datos publicados).
    instancia = url && clave && process.env.ALMACEN !== "archivos" ? almacenSupabase(url, clave) : almacenLocal();
  }
  return instancia;
}

export const usaSupabase = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
