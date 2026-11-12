import "server-only";
import { randomUUID } from "crypto";
import sharp from "sharp";
import { revalidateTag } from "next/cache";
import { almacen } from "./almacen";

export type Pieza = {
  numero: number;
  titulo: string;
  precio: number;
  foto: string;
  estado: "disponible" | "vendida";
  creada: string;
  actualizada: string;
};

/** Registro de cada venta: queda aunque después se saque la pieza de la página. */
export type Venta = { numero: number; titulo: string; precio: number; fecha: string };

type Instantanea = { descripcion: string; piezas: Pieza[]; proximoNumero: number; ventas?: Venta[] };

type Datos = {
  piezas: Pieza[];
  proximoNumero: number;
  historial: Instantanea[];
  ventas?: Venta[];
};

const CLAVE = "inventario";
const VACIO: Datos = { piezas: [], proximoNumero: 1, historial: [] };
const MAX_HISTORIAL = 20;

export const ETIQUETA_CATALOGO = "inventario";

const leer = () => almacen().leer<Datos>(CLAVE, VACIO);

/** Cambia el inventario, borra la copia en caché de la página y guarda un respaldo del día. */
async function actualizar<R>(fn: (d: Datos) => R): Promise<R> {
  let copia: Datos | undefined;
  const r = await almacen().actualizar<Datos, R>(CLAVE, VACIO, (d) => {
    const resultado = fn(d);
    copia = d;
    return resultado;
  });
  try {
    // La página se sirve desde caché; con esto el cambio se ve en la próxima visita.
    revalidateTag(ETIQUETA_CATALOGO, { expire: 0 });
  } catch {
    // Fuera de una petición (scripts) no hay caché que borrar.
  }
  if (copia) await guardarRespaldo(copia).catch((e) => console.error("[respaldo]", e));
  return r;
}

/** Una copia por día (la última del día), por si algún día hay que volver atrás más de 20 cambios. */
async function guardarRespaldo(d: Datos) {
  const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  await almacen().actualizar<Partial<Datos>, void>(`respaldo-${dia}`, {}, (doc) => {
    for (const k of Object.keys(doc)) delete (doc as Record<string, unknown>)[k];
    Object.assign(doc, structuredClone({ ...d, historial: [] }));
  });
}

function instantanea(d: Datos, descripcion: string) {
  d.historial.push({
    descripcion,
    piezas: structuredClone(d.piezas),
    proximoNumero: d.proximoNumero,
    ventas: structuredClone(d.ventas ?? []),
  });
  if (d.historial.length > MAX_HISTORIAL) d.historial.shift();
}

export async function listarPiezas(): Promise<Pieza[]> {
  return (await leer()).piezas;
}

export async function buscarPieza(numero: number) {
  return (await leer()).piezas.find((p) => p.numero === numero);
}

/**
 * Número que va a tener la próxima pieza. Los números nunca se repiten ni se corren:
 * aparecen en los links y en los mensajes de los compradores ("me interesa la N° 4").
 */
export async function proximoNumero() {
  return (await leer()).proximoNumero;
}

/**
 * Guarda una foto: la endereza según EXIF (las fotos de celular vienen giradas),
 * la achica y la convierte a WebP en dos tamaños.
 */
export async function guardarFoto(buffer: Buffer): Promise<string> {
  const id = randomUUID();
  const base = sharp(buffer, { failOn: "none" }).rotate();
  const [grande, chica] = await Promise.all([
    base
      .clone()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer(),
    base
      .clone()
      .resize({ width: 700, height: 700, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer(),
  ]);
  const { width, height } = await sharp(chica).metadata();
  await Promise.all([
    almacen().subir(`${id}-grande.webp`, grande, "image/webp"),
    almacen().subir(`${id}-chica.webp`, chica, "image/webp"),
    width && height ? guardarMedidas({ [id]: [width, height] }) : null,
  ]);
  return id;
}

/** Ancho y alto de cada foto, para que la página reserve el lugar justo y no salte al cargar. */
export type Medidas = Record<string, [number, number]>;

export function leerMedidas() {
  return almacen().leer<Medidas>("medidas-fotos", {});
}

export function guardarMedidas(nuevas: Medidas) {
  return almacen().actualizar<Medidas, void>("medidas-fotos", {}, (d) => {
    Object.assign(d, nuevas);
  });
}

/** Medidas de una foto ya guardada (para las fotos subidas antes de que existiera esto). */
export async function medirFoto(id: string): Promise<[number, number] | null> {
  const foto = await leerFoto(id, "chica");
  if (!foto) return null;
  const { width, height } = await sharp(foto).metadata();
  return width && height ? [width, height] : null;
}

const idValido = (id: string) => /^[0-9a-f-]{36}$/.test(id);

/** URL directa de la foto si está en Supabase (más rápido, sin pasar por el servidor). */
export function urlFoto(id: string, tamano: "chica" | "grande") {
  if (!idValido(id)) return null;
  return almacen().urlPublica(`${id}-${tamano}.webp`);
}

export async function leerFoto(id: string, tamano: "chica" | "grande") {
  if (!idValido(id)) return null;
  return almacen().bajar(`${id}-${tamano}.webp`);
}

export function agregarPieza(titulo: string, precio: number, foto: string) {
  return actualizar((d) => {
    instantanea(d, `agregar "${titulo}"`);
    const ahora = new Date().toISOString();
    const pieza: Pieza = {
      numero: d.proximoNumero++,
      titulo,
      precio,
      foto,
      estado: "disponible",
      creada: ahora,
      actualizada: ahora,
    };
    d.piezas.push(pieza);
    return pieza;
  });
}

export function modificarPieza(
  numero: number,
  cambios: Partial<Pick<Pieza, "titulo" | "precio" | "foto" | "estado">>,
  descripcion: string,
) {
  return actualizar((d) => {
    const p = d.piezas.find((x) => x.numero === numero);
    if (!p) return null;
    instantanea(d, descripcion);
    Object.assign(p, cambios, { actualizada: new Date().toISOString() });
    return { ...p };
  });
}

export function sacarPieza(numero: number) {
  return actualizar((d) => {
    const p = d.piezas.find((x) => x.numero === numero);
    if (!p) return null;
    instantanea(d, `sacar la ${numero}`);
    d.piezas = d.piezas.filter((x) => x.numero !== numero);
    return p;
  });
}

/** Vuelve atrás el último cambio. Devuelve qué se deshizo. */
export function deshacer() {
  return actualizar((d) => {
    const ultima = d.historial.pop();
    if (!ultima) return null;
    d.piezas = ultima.piezas;
    // El contador nunca vuelve atrás: un número que ya se usó (y quizás se compartió) no se repite.
    d.proximoNumero = Math.max(d.proximoNumero, ultima.proximoNumero);
    if (ultima.ventas) d.ventas = ultima.ventas;
    return ultima.descripcion;
  });
}

/** Ventas registradas. Las piezas vendidas antes de que existiera el registro se cuentan con su última fecha. */
export async function listarVentas(): Promise<Venta[]> {
  const d = await leer();
  const ventas = [...(d.ventas ?? [])];
  for (const p of d.piezas) {
    if (p.estado === "vendida" && !ventas.some((v) => v.numero === p.numero))
      ventas.push({ numero: p.numero, titulo: p.titulo, precio: p.precio, fecha: p.actualizada });
  }
  return ventas.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export type CambioVarias = "vender" | "disponible" | "sacar";

/**
 * Vende, vuelve a poner a la venta o saca varias piezas de una vez (un solo "me equivoqué" lo deshace todo).
 * Devuelve las piezas tocadas, como estaban antes del cambio.
 */
export function cambiarVarias(numeros: number[], cambio: CambioVarias, descripcion: string, precioVenta?: number) {
  return actualizar((d) => {
    const tocadas = d.piezas.filter((p) => numeros.includes(p.numero));
    if (!tocadas.length) return [];
    instantanea(d, descripcion);
    const ahora = new Date().toISOString();
    d.ventas ??= [];
    if (cambio === "sacar") {
      d.piezas = d.piezas.filter((p) => !numeros.includes(p.numero));
      return tocadas.map((p) => structuredClone(p));
    }
    const antes = tocadas.map((p) => structuredClone(p));
    for (const p of tocadas) {
      if (cambio === "vender" && p.estado !== "vendida") {
        p.estado = "vendida";
        d.ventas.push({ numero: p.numero, titulo: p.titulo, precio: precioVenta ?? p.precio, fecha: ahora });
      } else if (cambio === "disponible" && p.estado === "vendida") {
        p.estado = "disponible";
        // Si la venta se cayó, no cuenta.
        const i = d.ventas.findLastIndex((v) => v.numero === p.numero);
        if (i >= 0) d.ventas.splice(i, 1);
      }
      p.actualizada = ahora;
    }
    return antes;
  });
}
