"use client";

import { useEffect, useRef } from "react";
import type { PiezaPublica } from "@/lib/catalogo";
import { formatoPrecio } from "@/lib/precio";
import { IconoWhatsApp } from "./IconoWhatsApp";

/**
 * Foto ampliada. En el celular ocupa toda la pantalla, con "Cerrar" grande arriba
 * y el botón de pedir abajo. El botón "atrás" del celular también la cierra
 * (en vez de sacar a la persona de la página).
 */
export function FotoAmpliada({
  pieza,
  enlace,
  textoBoton,
  abierta,
  alCerrar,
}: {
  pieza: PiezaPublica;
  enlace: string;
  textoBoton: string;
  abierta: boolean;
  alCerrar: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialogo.current;
    if (!d || !abierta) return;
    if (!d.open) d.showModal();
    // Una entrada en el historial: "atrás" cierra la foto.
    if (history.state?.fotoAmpliada !== pieza.numero) history.pushState({ fotoAmpliada: pieza.numero }, "");
    const alVolver = () => d.open && d.close();
    const alCerrarDialogo = () => {
      if (history.state?.fotoAmpliada === pieza.numero) history.back();
      alCerrar();
    };
    window.addEventListener("popstate", alVolver);
    d.addEventListener("close", alCerrarDialogo);
    return () => {
      window.removeEventListener("popstate", alVolver);
      d.removeEventListener("close", alCerrarDialogo);
    };
  }, [abierta, pieza.numero, alCerrar]);

  return (
    <dialog
      ref={dialogo}
      onClick={(e) => e.target === dialogo.current && dialogo.current.close()}
      aria-label={`Foto de ${pieza.titulo}`}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-crema p-0 text-tinta sm:m-auto sm:h-auto sm:max-h-[92dvh] sm:max-w-3xl sm:overflow-hidden sm:rounded-[2rem]"
    >
      <div className="flex h-full flex-col sm:max-h-[92dvh]">
        <div className="flex items-center justify-between gap-3 border-b-2 border-arcilla bg-papel px-4 py-3">
          <p className="font-titulo min-w-0 text-xl leading-tight font-semibold sm:text-2xl">
            <span className="text-tinta-suave">N° {pieza.numero}</span> · {pieza.titulo}
          </p>
          <button
            type="button"
            onClick={() => dialogo.current?.close()}
            className="flex min-h-14 shrink-0 items-center gap-2 rounded-full border-2 border-tinta bg-papel px-5 text-xl font-bold hover:bg-arena"
            autoFocus
          >
            <span aria-hidden className="text-2xl leading-none">✕</span> Cerrar
          </button>
        </div>

        <div className="flex min-h-0 flex-1 items-center justify-center bg-arena p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={pieza.fotoGrande}
            alt={pieza.titulo}
            width={pieza.ancho}
            height={pieza.alto}
            className="max-h-full w-auto max-w-full rounded-[1.25rem] object-contain sm:max-h-[60dvh]"
          />
        </div>

        <div className="flex flex-col gap-3 border-t-2 border-arcilla bg-papel px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between sm:pb-4">
          <p
            className={`text-3xl font-bold ${pieza.estado === "vendida" ? "text-tinta-suave line-through decoration-2" : "text-terracota"}`}
          >
            {formatoPrecio(pieza.precio)}
            {pieza.estado === "vendida" && <span className="ml-2 text-xl no-underline">(vendida)</span>}
          </p>
          <a
            href={enlace}
            className="flex min-h-16 items-center justify-center gap-2 rounded-full bg-wpp px-3 py-2 text-center text-lg leading-tight font-bold text-white hover:bg-wpp-oscuro sm:gap-3 sm:px-6 sm:text-xl"
          >
            <IconoWhatsApp className="size-7 shrink-0" />
            {textoBoton}
          </a>
        </div>
      </div>
    </dialog>
  );
}
