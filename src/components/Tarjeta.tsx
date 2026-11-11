"use client";

import { useRef } from "react";
import type { Pieza } from "@/lib/inventario";
import { formatoPrecio } from "@/lib/precio";
import { enlacePedido } from "@/lib/enlaces";
import { IconoWhatsApp } from "./IconoWhatsApp";

export function Tarjeta({ pieza, telefono, sitio }: { pieza: Pieza; telefono: string; sitio: string }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const vendida = pieza.estado === "vendida";
  const enlace = enlacePedido(telefono, sitio, pieza);
  const textoBoton = vendida ? "Encargar una parecida" : "Pedir por WhatsApp";
  const foto = (t: "chica" | "grande") => `/api/foto/${pieza.foto}?t=${t}`;

  return (
    <article
      id={`pieza-${pieza.numero}`}
      className="flex h-full scroll-mt-6 flex-col overflow-hidden rounded-3xl border-2 border-arcilla bg-papel shadow-[0_2px_0_#e9dccb]"
    >
      <button
        type="button"
        onClick={() => dialogo.current?.showModal()}
        className="group relative block aspect-square w-full bg-arcilla/40"
        aria-label={`Ver más grande la foto de ${pieza.titulo}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- las fotos ya se optimizan al subirlas */}
        <img
          src={foto("chica")}
          alt={pieza.titulo}
          loading="lazy"
          decoding="async"
          className={`size-full object-cover ${vendida ? "opacity-60 grayscale-[40%]" : ""}`}
        />
        <span className="absolute top-3 left-3 rounded-xl bg-tinta px-3 py-1 text-lg font-bold text-white">
          N° {pieza.numero}
        </span>
        <span className="absolute right-3 bottom-3 rounded-xl bg-papel/95 px-3 py-1 text-base font-bold text-tinta">
          🔍 Ver grande
        </span>
        {vendida && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="-rotate-12 rounded-xl border-4 border-terracota bg-papel/90 px-5 py-1 text-3xl font-bold tracking-widest text-terracota">
              VENDIDA
            </span>
          </span>
        )}
      </button>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <h2 className="text-2xl leading-snug font-bold">{pieza.titulo}</h2>
        <p className={`text-3xl font-bold ${vendida ? "text-tinta-suave line-through" : "text-terracota"}`}>
          {formatoPrecio(pieza.precio)}
        </p>
        <a
          href={enlace}
          className="mt-auto flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-wpp px-4 text-xl font-bold text-white hover:bg-wpp-oscuro"
        >
          <IconoWhatsApp className="size-7 shrink-0" />
          {textoBoton}
        </a>
      </div>

      <dialog
        ref={dialogo}
        onClick={(e) => e.target === dialogo.current && dialogo.current.close()}
        className="m-auto max-h-[100dvh] w-full max-w-4xl bg-transparent p-3"
        aria-label={pieza.titulo}
      >
        <div className="overflow-hidden rounded-3xl bg-papel">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={foto("grande")} alt={pieza.titulo} className="max-h-[70dvh] w-full object-contain" />
          <div className="flex flex-wrap items-center justify-between gap-3 p-5">
            <p className="text-2xl font-bold">
              N° {pieza.numero} · {pieza.titulo} · <span className="text-terracota">{formatoPrecio(pieza.precio)}</span>
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href={enlace}
                className="flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-wpp px-5 text-xl font-bold text-white hover:bg-wpp-oscuro"
              >
                <IconoWhatsApp className="size-7 shrink-0" />
                {textoBoton}
              </a>
              <button
                type="button"
                onClick={() => dialogo.current?.close()}
                className="min-h-14 rounded-2xl bg-tinta px-6 text-xl font-bold text-white"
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
