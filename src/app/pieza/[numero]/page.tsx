import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { config } from "@/lib/config";
import { piezaPublica } from "@/lib/catalogo";
import { enlacePedido } from "@/lib/enlaces";
import { formatoPrecio } from "@/lib/precio";
import { Actualizador } from "@/components/Actualizador";
import { BarraWhatsApp } from "@/components/BarraWhatsApp";

/**
 * Página de una sola pieza. Es el link que va en el mensaje de WhatsApp:
 * así Norma ve la foto en su chat y sabe de qué pieza le hablan.
 */

type Params = PageProps<"/pieza/[numero]">["params"];

async function piezaDe(params: Params) {
  const { numero } = await params;
  const n = Number(numero);
  return Number.isInteger(n) && n > 0 ? piezaPublica(n) : undefined;
}

export async function generateMetadata({ params }: PageProps<"/pieza/[numero]">): Promise<Metadata> {
  const pieza = await piezaDe(params);
  if (!pieza) return { title: `Pieza no encontrada · ${config.nombreTienda}` };
  const titulo = `${pieza.titulo} · ${formatoPrecio(pieza.precio)}`;
  const descripcion =
    pieza.estado === "vendida"
      ? `Pieza N° ${pieza.numero}, ya vendida. Norma puede hacerte una parecida por encargo.`
      : `Pieza N° ${pieza.numero}, hecha a mano por Norma. Pedila por WhatsApp.`;
  const imagen = { url: `/api/foto/${pieza.foto}?t=vista`, alt: pieza.titulo };
  return {
    title: `${titulo} · ${config.nombreTienda}`,
    description: descripcion,
    openGraph: { title: titulo, description: descripcion, images: [imagen], siteName: config.nombreTienda, type: "website" },
    twitter: { card: "summary_large_image", title: titulo, description: descripcion, images: [imagen.url] },
  };
}

export default function PaginaPieza({ params }: PageProps<"/pieza/[numero]">) {
  return (
    <main className="mx-auto max-w-5xl px-4 pt-5 pb-40 sm:px-6 sm:pt-8">
      <Link
        href="/"
        className="inline-flex min-h-14 items-center gap-2 rounded-2xl border-2 border-arcilla bg-papel px-5 text-xl font-bold hover:bg-arena"
      >
        ← Todas las piezas
      </Link>
      <Suspense fallback={<div className="mt-6 aspect-square animate-pulse rounded-3xl bg-arcilla/60 sm:aspect-[2/1]" />}>
        <Detalle params={params} />
      </Suspense>
    </main>
  );
}

async function Detalle({ params }: { params: Params }) {
  const pieza = await piezaDe(params);
  if (!pieza) {
    return (
      <>
        <section className="mt-6 rounded-3xl border-2 border-arcilla bg-papel p-8 text-center">
          <h1 className="text-3xl font-bold text-balance">Esta pieza ya no está en la página</h1>
          <p className="mt-3 text-xl">Puede que Norma la haya sacado. Mirá las demás o escribile por WhatsApp.</p>
        </section>
        <BarraWhatsApp href={`https://wa.me/${config.telefonoNorma}`} texto="Escribir a Norma" />
      </>
    );
  }

  const vendida = pieza.estado === "vendida";
  const enlace = enlacePedido(config.telefonoNorma, config.urlSitio, pieza);
  return (
    <>
      <Actualizador />
      <article className="mt-5 overflow-hidden rounded-3xl border-2 border-arcilla bg-papel shadow-[0_4px_14px_rgb(35_23_15/0.08)] md:grid md:grid-cols-[3fr_2fr]">
        <div className="relative bg-arcilla/40">
          {/* eslint-disable-next-line @next/next/no-img-element -- las fotos ya se optimizan al subirlas */}
          <img
            src={pieza.fotoGrande}
            alt={pieza.titulo}
            width={1600}
            height={1600}
            fetchPriority="high"
            className={`aspect-square w-full object-contain md:h-full ${vendida ? "opacity-55 grayscale-[45%]" : ""}`}
          />
          <span className="absolute top-4 left-4 rounded-xl bg-tinta px-3 py-1 text-xl font-bold text-white">
            N° {pieza.numero}
          </span>
          {vendida && (
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="-rotate-12 rounded-xl border-4 border-terracota bg-papel/95 px-6 py-2 text-4xl font-bold tracking-widest text-terracota">
                VENDIDA
              </span>
            </span>
          )}
        </div>
        <div className="flex flex-col gap-4 p-6 sm:p-8 md:justify-center">
          <h1 className="text-3xl leading-snug font-bold text-balance sm:text-4xl">{pieza.titulo}</h1>
          <p className={`text-4xl font-bold ${vendida ? "text-tinta-suave line-through decoration-2" : "text-terracota"}`}>
            {formatoPrecio(pieza.precio)}
          </p>
          <p className="text-xl">
            {vendida
              ? "Esta pieza ya se vendió, pero Norma puede hacerte una parecida por encargo."
              : "Pieza única, hecha a mano. Tocá el botón verde y Norma te responde por WhatsApp."}
          </p>
        </div>
      </article>
      <BarraWhatsApp href={enlace} texto={vendida ? "Encargar una parecida" : "Pedir esta pieza"} />
    </>
  );
}
