"use client";

import Link from "next/link";
import { useRef } from "react";
import type { PiezaPublica } from "@/lib/catalogo";
import { enlacePedido } from "@/lib/enlaces";
import { formatoPrecio } from "@/lib/precio";
import { TONOS } from "@/lib/tonos";
import { IconoWhatsApp } from "./IconoWhatsApp";

export function Tarjeta({
  pieza,
  telefono,
  sitio,
  tono = 0,
  prioridad = false,
}: {
  pieza: PiezaPublica;
  telefono: string;
  sitio: string;
  tono?: number;
  /** Las primeras fotos se cargan enseguida; las demás, cuando se llega a ellas. */
  prioridad?: boolean;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const vendida = pieza.estado === "vendida";
  const enlace = enlacePedido(telefono, sitio, pieza);
  const textoBoton = vendida ? "Encargar una parecida" : "Pedir por WhatsApp";
  const { fondo, borde } = TONOS[tono % TONOS.length];

  return (
    <article
      id={`pieza-${pieza.numero}`}
      className={`scroll-mt-6 rounded-[2rem] border-2 ${borde} ${fondo} p-3 shadow-[0_6px_18px_rgb(46_35_28/0.07)]`}
    >
      <button
        type="button"
        onClick={() => dialogo.current?.showModal()}
        className="group relative block w-full cursor-zoom-in overflow-hidden rounded-[1.5rem] bg-papel"
        aria-label={`Ver más grande la foto de ${pieza.titulo}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- las fotos ya se optimizan al subirlas */}
        <img
          src={pieza.fotoChica}
          alt={pieza.titulo}
          width={pieza.ancho}
          height={pieza.alto}
          loading={prioridad ? "eager" : "lazy"}
          fetchPriority={prioridad ? "high" : "auto"}
          decoding="async"
          className={`h-auto w-full transition duration-300 group-hover:scale-[1.02] ${vendida ? "opacity-60 grayscale-[40%]" : ""}`}
        />
        <span className="absolute top-3 left-3 rounded-full bg-papel/95 px-3 py-0.5 text-lg font-bold text-tinta shadow-sm">
          N° {pieza.numero}
        </span>
        <span className="absolute right-3 bottom-3 rounded-full bg-papel/95 px-3 py-1 text-base font-bold text-tinta shadow-sm">
          🔍 Ampliar
        </span>
        {vendida && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="font-titulo -rotate-12 rounded-2xl border-4 border-terracota bg-papel/95 px-5 py-1 text-3xl font-bold tracking-wider text-terracota">
              Vendida
            </span>
          </span>
        )}
      </button>

      <div className="flex flex-col gap-1 px-1 pt-4 pb-1 sm:px-2">
        <h3 className="font-titulo text-2xl leading-snug font-semibold text-balance">
          <Link href={`/pieza/${pieza.numero}`} className="hover:underline">
            {pieza.titulo}
          </Link>
        </h3>
        <p className={`text-2xl font-bold ${vendida ? "text-tinta-suave line-through decoration-2" : "text-terracota"}`}>
          {formatoPrecio(pieza.precio)}
        </p>
        {vendida && <p className="text-lg text-tinta-suave">Norma puede hacerte una parecida.</p>}
        <a
          href={enlace}
          className={`mt-3 flex min-h-16 items-center justify-center gap-2 rounded-full px-3 py-2 text-center text-lg leading-tight font-bold sm:px-4 ${
            vendida
              ? "border-2 border-wpp bg-papel text-wpp hover:bg-arena"
              : "bg-wpp text-white shadow-sm hover:bg-wpp-oscuro"
          }`}
        >
          <IconoWhatsApp className="size-7 shrink-0" />
          {textoBoton}
        </a>
      </div>

      <dialog
        ref={dialogo}
        onClick={(e) => e.target === dialogo.current && dialogo.current.close()}
        className="m-auto max-h-[100dvh] w-full max-w-4xl bg-transparent p-2 sm:p-4"
        aria-label={pieza.titulo}
      >
        <div className="overflow-hidden rounded-[2rem] bg-papel">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={pieza.fotoGrande}
            alt={pieza.titulo}
            width={pieza.ancho}
            height={pieza.alto}
            className="max-h-[62dvh] w-full bg-arena object-contain"
          />
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-titulo text-2xl font-semibold">
              {pieza.titulo}{" "}
              <span className="block font-sans font-bold text-terracota sm:inline">{formatoPrecio(pieza.precio)}</span>
            </p>
            <div className="grid gap-3 sm:flex">
              <a
                href={enlace}
                className="flex min-h-16 items-center justify-center gap-3 rounded-full bg-wpp px-6 py-2 text-center text-xl leading-tight font-bold text-white hover:bg-wpp-oscuro"
              >
                <IconoWhatsApp className="size-7 shrink-0" />
                {textoBoton}
              </a>
              <button
                type="button"
                onClick={() => dialogo.current?.close()}
                className="min-h-16 rounded-full border-2 border-tinta bg-papel px-6 text-xl font-bold"
                autoFocus
              >
                ✕ Cerrar
              </button>
            </div>
          </div>
        </div>
      </dialog>
    </article>
  );
}
