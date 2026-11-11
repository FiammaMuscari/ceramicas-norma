"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Mantiene la página al día sin que nadie tenga que recargar:
 * vuelve a pedir las piezas cada 30 segundos y cada vez que se vuelve a la pestaña o a la app.
 */
export function Actualizador() {
  const router = useRouter();
  useEffect(() => {
    const refrescar = () => document.visibilityState === "visible" && router.refresh();
    const id = setInterval(refrescar, 30_000);
    document.addEventListener("visibilitychange", refrescar);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", refrescar);
    };
  }, [router]);
  return null;
}
