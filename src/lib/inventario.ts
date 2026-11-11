import "server-only";
import { randomUUID } from "crypto";
import sharp from "sharp";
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

type Instantanea = { descripcion: string; piezas: Pieza[]; proximoNumero: number };

type Datos = {
  piezas: Pieza[];
  proximoNumero: number;
  historial: Instantanea[];
};

const CLAVE = "inventario";
const VACIO: Datos = { piezas: [], proximoNumero: 1, historial: [] };
const MAX_HISTORIAL = 20;

const leer = () => almacen().leer<Datos>(CLAVE, VACIO);
const actualizar = <R>(fn: (d: Datos) => R) => almacen().actualizar<Datos, R>(CLAVE, VACIO, fn);

function instantanea(d: Datos, descripcion: string) {
  d.historial.push({ descripcion, piezas: structuredClone(d.piezas), proximoNumero: d.proximoNumero });
  if (d.historial.length > MAX_HISTORIAL) d.historial.shift();
}

export async function listarPiezas(): Promise<Pieza[]> {
  return (await leer()).piezas;
}

export async function buscarPieza(numero: number) {
  return (await leer()).piezas.find((p) => p.numero === numero);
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
  await Promise.all([
    almacen().subir(`${id}-grande.webp`, grande, "image/webp"),
    almacen().subir(`${id}-chica.webp`, chica, "image/webp"),
  ]);
  return id;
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
    d.proximoNumero = ultima.proximoNumero;
    return ultima.descripcion;
  });
}
