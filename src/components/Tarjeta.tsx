"use client";

import Link from "next/link";
import { useRef } from "react";
import type { PiezaPublica } from "@/lib/catalogo";
import { enlacePedido } from "@/lib/enlaces";
import { formatoPrecio } from "@/lib/precio";
import { IconoWhatsApp } from "./IconoWhatsApp";

export function Tarjeta({
  pieza,
  telefono,
  sitio,
  prioridad = false,
}: {
  pieza: PiezaPublica;
  telefono: string;
  sitio: string;
  /** Las primeras fotos se cargan enseguida; las demás, cuando se llega a ellas. */
  prioridad?: boolean;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const vendida = pieza.estado === "vendida";
  const enlace = enlacePedido(telefono, sitio, pieza);
  const textoBoton = vendida ? "Encargar una parecida" : "Pedir por WhatsApp";

  return (
    <article
      id={`pieza-${pieza.numero}`}
      className="flex h-full scroll-mt-6 flex-col overflow-hidden rounded-3xl border-2 border-arcilla bg-papel shadow-[0_4px_14px_rgb(35_23_15/0.08)]"
    >
      <button
        type="button"
        onClick={() => dialogo.current?.showModal()}
        className="group relative block aspect-square w-full cursor-zoom-in bg-arcilla/50"
        aria-label={`Ver más grande la foto de ${pieza.titulo}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- las fotos ya se optimizan al subirlas */}
        <img
          src={pieza.fotoChica}
          alt={pieza.titulo}
          width={700}
          height={700}
          loading={prioridad ? "eager" : "lazy"}
          fetchPriority={prioridad ? "high" : "auto"}
          decoding="async"
          className={`size-full object-cover transition group-hover:scale-[1.02] ${vendida ? "opacity-55 grayscale-[45%]" : ""}`}
        />
        <span className="absolute top-3 left-3 rounded-xl bg-tinta px-3 py-1 text-lg font-bold text-white">
          N° {pieza.numero}
        </span>
        <span className="absolute right-3 bottom-3 rounded-xl bg-papel/95 px-3 py-1 text-base font-bold text-tinta shadow">
          🔍 Ampliar
        </span>
        {vendida && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="-rotate-12 rounded-xl border-4 border-terracota bg-papel/95 px-5 py-1 text-3xl font-bold tracking-widest text-terracota">
              VENDIDA
            </span>
          </span>
        )}
      </button>

      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="text-2xl leading-snug font-bold text-balance">
          <Link href={`/pieza/${pieza.numero}`} className="hover:underline">
            {pieza.titulo}
          </Link>
        </h3>
        <p className={`text-3xl font-bold ${vendida ? "text-tinta-suave line-through decoration-2" : "text-terracota"}`}>
          {formatoPrecio(pieza.precio)}
        </p>
        {vendida && <p className="text-lg text-tinta-suave">Norma puede hacerte una parecida.</p>}
        <a
          href={enlace}
          className={`mt-auto flex min-h-16 items-center justify-center gap-3 rounded-2xl px-4 py-2 text-center text-lg leading-tight font-bold sm:text-xl ${
            vendida
              ? "border-2 border-wpp bg-papel text-wpp hover:bg-arena"
              : "bg-wpp text-white hover:bg-wpp-oscuro"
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
        <div className="overflow-hidden rounded-3xl bg-papel">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={pieza.fotoGrande}
            alt={pieza.titulo}
            width={1600}
            height={1600}
            className="max-h-[62dvh] w-full bg-arcilla/40 object-contain"
          />
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-2xl font-bold">
              {pieza.titulo} <span className="block text-terracota sm:inline">{formatoPrecio(pieza.precio)}</span>
            </p>
            <div className="grid gap-3 sm:flex">
              <a
                href={enlace}
                className="flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-wpp px-5 py-2 text-center text-xl leading-tight font-bold text-white hover:bg-wpp-oscuro"
              >
                <IconoWhatsApp className="size-7 shrink-0" />
                {textoBoton}
              </a>
              <button
                type="button"
                onClick={() => dialogo.current?.close()}
                className="min-h-16 rounded-2xl border-2 border-tinta bg-papel px-6 text-xl font-bold"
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
