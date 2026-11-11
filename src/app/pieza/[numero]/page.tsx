import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { config } from "@/lib/config";
import { enlacePedido } from "@/lib/enlaces";
import { buscarPieza } from "@/lib/inventario";
import { formatoPrecio } from "@/lib/precio";
import { IconoWhatsApp } from "@/components/IconoWhatsApp";

/**
 * Página de una sola pieza. Es el link que va en el mensaje de WhatsApp:
 * así Norma ve la foto en su chat y sabe de qué pieza le hablan.
 */

async function piezaDe(params: PageProps<"/pieza/[numero]">["params"]) {
  const { numero } = await params;
  const n = Number(numero);
  return Number.isInteger(n) && n > 0 ? buscarPieza(n) : undefined;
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
    <main className="mx-auto max-w-4xl px-4 pt-6 pb-16 sm:px-6">
      <Link
        href="/"
        className="inline-flex min-h-14 items-center gap-2 rounded-2xl border-2 border-arcilla bg-papel px-5 text-xl font-bold"
      >
        ← Ver todas las piezas
      </Link>
      <Suspense fallback={<p className="py-16 text-center text-2xl">Cargando la pieza…</p>}>
        <Detalle params={params} />
      </Suspense>
    </main>
  );
}

async function Detalle({ params }: { params: PageProps<"/pieza/[numero]">["params"] }) {
  const pieza = await piezaDe(params);
  if (!pieza) {
    return (
      <section className="mt-8 rounded-3xl border-2 border-arcilla bg-papel p-8 text-center">
        <h1 className="text-3xl font-bold">Esta pieza ya no está en la página</h1>
        <p className="mt-3 text-xl">Puede que Norma la haya sacado. Mirá las demás o escribile por WhatsApp.</p>
        <a
          href={`https://wa.me/${config.telefonoNorma}`}
          className="mt-6 inline-flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-wpp px-7 text-xl font-bold text-white hover:bg-wpp-oscuro"
        >
          <IconoWhatsApp className="size-8" />
          Escribir a Norma
        </a>
      </section>
    );
  }

  const vendida = pieza.estado === "vendida";
  return (
    <article className="mt-6 overflow-hidden rounded-3xl border-2 border-arcilla bg-papel">
      <div className="relative bg-arcilla/40">
        {/* eslint-disable-next-line @next/next/no-img-element -- las fotos ya se optimizan al subirlas */}
        <img
          src={`/api/foto/${pieza.foto}?t=grande`}
          alt={pieza.titulo}
          className={`max-h-[70dvh] w-full object-contain ${vendida ? "opacity-60 grayscale-[40%]" : ""}`}
        />
        <span className="absolute top-4 left-4 rounded-xl bg-tinta px-3 py-1 text-xl font-bold text-white">
          N° {pieza.numero}
        </span>
        {vendida && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="-rotate-12 rounded-xl border-4 border-terracota bg-papel/90 px-6 py-2 text-4xl font-bold tracking-widest text-terracota">
              VENDIDA
            </span>
          </span>
        )}
      </div>
      <div className="flex flex-col gap-4 p-6 sm:p-8">
        <h1 className="text-3xl leading-snug font-bold sm:text-4xl">{pieza.titulo}</h1>
        <p className={`text-4xl font-bold ${vendida ? "text-tinta-suave line-through" : "text-terracota"}`}>
          {formatoPrecio(pieza.precio)}
        </p>
        {vendida && (
          <p className="text-xl">Esta pieza ya se vendió, pero Norma puede hacerte una parecida por encargo.</p>
        )}
        <a
          href={enlacePedido(config.telefonoNorma, config.urlSitio, pieza)}
          className="flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-wpp px-4 text-xl font-bold text-white hover:bg-wpp-oscuro"
        >
          <IconoWhatsApp className="size-8 shrink-0" />
          {vendida ? "Encargar una parecida" : "Pedir por WhatsApp"}
        </a>
      </div>
    </article>
  );
}
