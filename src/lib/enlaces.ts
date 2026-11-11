import { formatoPrecio } from "./precio";

type PiezaEnlace = { numero: number; titulo: string; precio: number; estado: "disponible" | "vendida" };

/** Dirección propia de cada pieza: al compartirla, WhatsApp muestra la foto. */
export const urlDePieza = (sitio: string, numero: number) => `${sitio}/pieza/${numero}`;

/**
 * Link de WhatsApp a Norma con el mensaje ya escrito. Lleva el link de la pieza,
 * así Norma ve la foto en su chat y sabe al toque de cuál le hablan.
 */
export function enlacePedido(telefono: string, sitio: string, p: PiezaEnlace) {
  const url = urlDePieza(sitio, p.numero);
  const mensaje =
    p.estado === "vendida"
      ? `Hola Norma, vi en tu página la pieza N° ${p.numero} (${p.titulo}) que ya se vendió. ¿Me podrías hacer una parecida?\n${url}`
      : `Hola Norma, me interesa la pieza N° ${p.numero} (${p.titulo}, ${formatoPrecio(p.precio)}) que vi en tu página.\n${url}`;
  return `https://wa.me/${telefono}?text=${encodeURIComponent(mensaje)}`;
}
