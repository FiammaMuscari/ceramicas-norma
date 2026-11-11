"use client";

import { useEffect, useState } from "react";
import { IconoWhatsApp } from "./IconoWhatsApp";

/**
 * Botón de WhatsApp fijo abajo, solo cuando hace falta: aparece mientras no haya
 * otro botón de WhatsApp en pantalla, y se esconde cuando se ven las piezas
 * (cada una tiene el suyo) o el pie de página. Así nunca tapa nada sin necesidad.
 */
export function BarraWhatsApp({
  href,
  texto,
  ocultarCon,
}: {
  href: string;
  texto: string;
  /** Ids de las partes de la página que ya tienen su propio botón. */
  ocultarCon: string[];
}) {
  const [visible, setVisible] = useState(false);
  const ids = ocultarCon.join(",");

  useEffect(() => {
    const elementos = ids
      .split(",")
      .map((id) => document.getElementById(id))
      .filter((e): e is HTMLElement => !!e);
    if (!elementos.length || !("IntersectionObserver" in window)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- depende de lo que hay en pantalla
      setVisible(true);
      return;
    }
    const enPantalla = new Set<Element>();
    const observador = new IntersectionObserver(
      (cambios) => {
        for (const c of cambios) {
          if (c.isIntersecting) enPantalla.add(c.target);
          else enPantalla.delete(c.target);
        }
        setVisible(enPantalla.size === 0);
      },
      // Se esconde apenas lo que tiene botón ocupa un pedacito de pantalla.
      { rootMargin: "0px 0px -15% 0px" },
    );
    elementos.forEach((e) => observador.observe(e));
    return () => observador.disconnect();
  }, [ids]);

  return (
    <div
      aria-hidden={!visible}
      inert={!visible}
      className={`fixed inset-x-0 bottom-0 z-20 border-t-2 border-arcilla bg-crema/90 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgb(46_35_28/0.08)] backdrop-blur-md transition-transform duration-300 ${
        visible ? "translate-y-0" : "translate-y-full"
      }`}
    >
      <a
        href={href}
        className="mx-auto flex min-h-16 max-w-xl items-center justify-center gap-3 rounded-full bg-wpp px-4 text-lg leading-tight font-bold text-white hover:bg-wpp-oscuro active:scale-[0.99] sm:text-xl"
      >
        <IconoWhatsApp className="size-7 shrink-0 sm:size-8" />
        <span>{texto}</span>
      </a>
    </div>
  );
}
