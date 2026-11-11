"use client";

import { useEffect, useRef, useState } from "react";

type EventoInstalar = Event & { prompt: () => Promise<void> };

/**
 * "Agregar a mi celular": en Android usa el instalador del navegador;
 * en iPhone (que no tiene instalador) muestra los pasos con letra grande.
 */
export function BotonInstalar() {
  const [evento, setEvento] = useState<EventoInstalar | null>(null);
  const [esIphone, setEsIphone] = useState(false);
  const [instalada, setInstalada] = useState(true);
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- depende de APIs del navegador
    setInstalada(window.matchMedia("(display-mode: standalone)").matches);
    setEsIphone(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const alPedir = (e: Event) => {
      e.preventDefault();
      setEvento(e as EventoInstalar);
    };
    const alInstalar = () => setInstalada(true);
    window.addEventListener("beforeinstallprompt", alPedir);
    window.addEventListener("appinstalled", alInstalar);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => {
      window.removeEventListener("beforeinstallprompt", alPedir);
      window.removeEventListener("appinstalled", alInstalar);
    };
  }, []);

  if (instalada || (!evento && !esIphone)) return null;

  return (
    <div className="rounded-[2rem] border-2 border-salvia-fuerte bg-salvia p-6">
      <p className="text-xl">¿Querés tener esta página a mano, como una aplicación?</p>
      <button
        type="button"
        onClick={() => (evento ? evento.prompt() : dialogo.current?.showModal())}
        className="mt-3 inline-flex min-h-16 items-center justify-center gap-2 rounded-full border-2 border-tinta bg-papel px-6 text-xl font-bold hover:bg-arena"
      >
        📲 Agregar a mi celular
      </button>

      <dialog ref={dialogo} className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-[2rem] bg-papel p-6 text-left">
        <h2 className="font-titulo text-2xl font-semibold">Agregar a tu iPhone</h2>
        <ol className="mt-4 list-decimal space-y-3 pl-6 text-xl">
          <li>
            Tocá el botón <strong>Compartir</strong> (el cuadrado con una flecha para arriba ⬆️), abajo de todo.
          </li>
          <li>
            Bajá y tocá <strong>«Agregar a inicio»</strong>.
          </li>
          <li>
            Tocá <strong>«Agregar»</strong>, arriba a la derecha.
          </li>
        </ol>
        <button
          type="button"
          onClick={() => dialogo.current?.close()}
          className="mt-6 min-h-16 w-full rounded-full bg-tinta text-xl font-bold text-white"
        >
          Entendido
        </button>
      </dialog>
    </div>
  );
}
