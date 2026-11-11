import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { config } from "@/lib/config";
import { piezaPublica } from "@/lib/catalogo";
import { enlacePedido } from "@/lib/enlaces";
import { formatoPrecio } from "@/lib/precio";
import { Actualizador } from "@/components/Actualizador";
import { BarraWhatsApp } from "@/components/BarraWhatsApp";
import { Ramillete } from "@/components/Botanica";
import { IconoWhatsApp } from "@/components/IconoWhatsApp";
import { TONOS } from "@/lib/tonos";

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
    <div className="relative overflow-x-clip">
      <Ramillete espejo className="absolute -top-4 -right-12 h-36 w-36 opacity-80 sm:h-56 sm:w-56" />
      <main className="relative mx-auto max-w-5xl px-4 pt-5 pb-40 sm:px-6 sm:pt-8">
        <Link
          href="/"
          className="inline-flex min-h-14 items-center gap-2 rounded-full border-2 border-arcilla bg-papel px-5 text-xl font-bold hover:bg-arena"
        >
          ← Todas las piezas
        </Link>
        <Suspense fallback={<div className="mt-6 aspect-square animate-pulse rounded-[2rem] bg-salvia sm:aspect-[2/1]" />}>
          <Detalle params={params} />
        </Suspense>
      </main>
    </div>
  );
}

async function Detalle({ params }: { params: Params }) {
  const pieza = await piezaDe(params);
  if (!pieza) {
    return (
      <>
        <section className="mt-6 rounded-[2rem] border-2 border-rosa-fuerte bg-rosa p-8 text-center">
          <h1 className="font-titulo text-3xl font-semibold text-balance">Esta pieza ya no está en la página</h1>
          <p className="mt-3 text-xl">Puede que Norma la haya sacado. Mirá las demás o escribile por WhatsApp.</p>
        </section>
        <BarraWhatsApp href={`https://wa.me/${config.telefonoNorma}`} texto="Escribir a Norma" ocultarCon={[]} />
      </>
    );
  }

  const vendida = pieza.estado === "vendida";
  const enlace = enlacePedido(config.telefonoNorma, config.urlSitio, pieza);
  const { fondo, borde } = TONOS[pieza.numero % TONOS.length];
  return (
    <>
      <Actualizador />
      <article
        className={`mt-5 rounded-[2rem] border-2 ${borde} ${fondo} p-3 shadow-[0_6px_18px_rgb(46_35_28/0.07)] md:grid md:grid-cols-[3fr_2fr] md:gap-2`}
      >
        <div className="relative overflow-hidden rounded-[1.5rem] bg-papel">
          {/* eslint-disable-next-line @next/next/no-img-element -- las fotos ya se optimizan al subirlas */}
          <img
            src={pieza.fotoGrande}
            alt={pieza.titulo}
            width={pieza.ancho}
            height={pieza.alto}
            fetchPriority="high"
            className={`h-auto max-h-[75dvh] w-full object-contain ${vendida ? "opacity-60 grayscale-[40%]" : ""}`}
          />
          <span className="absolute top-4 left-4 rounded-full bg-papel/95 px-3 py-0.5 text-xl font-bold shadow-sm">
            N° {pieza.numero}
          </span>
          {vendida && (
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="font-titulo -rotate-12 rounded-2xl border-4 border-terracota bg-papel/95 px-6 py-2 text-4xl font-bold tracking-wider text-terracota">
                Vendida
              </span>
            </span>
          )}
        </div>
        <div className="flex flex-col gap-4 p-4 sm:p-6 md:justify-center">
          <h1 className="font-titulo text-4xl leading-tight font-semibold text-balance sm:text-5xl">{pieza.titulo}</h1>
          <p className={`text-4xl font-bold ${vendida ? "text-tinta-suave line-through decoration-2" : "text-terracota"}`}>
            {formatoPrecio(pieza.precio)}
          </p>
          <p className="text-xl">
            {vendida
              ? "Esta pieza ya se vendió, pero Norma puede hacerte una parecida por encargo."
              : "Pieza única, hecha a mano. Tocá el botón verde y Norma te responde por WhatsApp."}
          </p>
          <a
            id="pedir-pieza"
            href={enlace}
            className="flex min-h-16 items-center justify-center gap-2 rounded-full bg-wpp px-3 py-2 text-center text-lg leading-tight font-bold text-white shadow-sm hover:bg-wpp-oscuro sm:gap-3 sm:px-6 sm:text-xl"
          >
            <IconoWhatsApp className="size-7 shrink-0" />
            {vendida ? "Encargar una parecida" : "Pedir por WhatsApp"}
          </a>
        </div>
      </article>
      <BarraWhatsApp
        href={enlace}
        texto={vendida ? "Encargar una parecida" : "Pedir esta pieza"}
        ocultarCon={["pedir-pieza"]}
      />
    </>
  );
}
