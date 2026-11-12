import { Suspense } from "react";
import { config } from "@/lib/config";
import { catalogo, type PiezaPublica } from "@/lib/catalogo";
import { Tarjeta } from "@/components/Tarjeta";
import { Actualizador } from "@/components/Actualizador";
import { BotonInstalar } from "@/components/BotonInstalar";
import { BarraWhatsApp } from "@/components/BarraWhatsApp";
import { IconoWhatsApp } from "@/components/IconoWhatsApp";
import { Corazon, IconoJarra, Ramillete, Ramita, RamitaTitulo } from "@/components/Botanica";

const whatsapp = (mensaje: string) =>
  `https://wa.me/${config.telefonoNorma}?text=${encodeURIComponent(mensaje)}`;

export default function Inicio() {
  return (
    <div className="relative overflow-x-clip">
      {/* Flores y ramitas en las esquinas, como en una mesa del taller */}
      <Ramillete className="absolute -top-6 -left-10 h-44 w-44 opacity-90 sm:h-64 sm:w-64 lg:h-80 lg:w-80" />
      <Ramillete espejo className="absolute -top-4 -right-12 h-36 w-36 opacity-80 sm:h-56 sm:w-56 lg:h-72 lg:w-72" />

      <div className="relative mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-14 xl:grid xl:grid-cols-[1fr_25rem] xl:items-center xl:gap-8">
        <Encabezado />
        <ComoEncargar />
      </div>

      <main className="relative mx-auto max-w-6xl px-4 pb-32 sm:px-6">
        <div id="catalogo">
          <Suspense fallback={<CargandoPiezas />}>
            <Catalogo />
          </Suspense>
        </div>

        <PieDePagina />
      </main>

      <BarraWhatsApp
        href={whatsapp(`Hola Norma, vi tu página de cerámicas y quería hacerte una consulta.\n${config.urlSitio}`)}
        texto="Escribir a Norma"
        ocultarCon={["catalogo", "contacto"]}
      />
    </div>
  );
}

/** Pie de página: hablar con Norma (consulta o pieza a medida) y guardar la página en el celular. */
function PieDePagina() {
  return (
    <footer
      id="contacto"
      aria-labelledby="hablar-con-norma"
      className="relative mt-16 overflow-hidden rounded-[2rem] border-2 border-rosa-fuerte bg-rosa px-4 py-8 text-center sm:px-10 sm:py-12"
    >
      <Ramillete className="absolute -bottom-10 -left-10 h-36 w-36 rotate-180 opacity-70 sm:h-48 sm:w-48" />
      <Ramillete espejo className="absolute -top-8 -right-10 h-32 w-32 opacity-70 sm:h-44 sm:w-44" />
      <div className="relative">
        <IconoJarra className="mx-auto size-14" />
        <h2 id="hablar-con-norma" className="font-titulo mt-2 text-3xl font-semibold text-balance sm:text-4xl">
          Hablá con Norma
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-xl text-balance">
          ¿Una pregunta, o una pieza a medida con el color o el dibujo que te guste? Te responde ella misma.
        </p>
        <div className="mx-auto mt-6 grid max-w-md gap-3">
          <a
            href={whatsapp(`Hola Norma, vi tu página de cerámicas y quería hacerte una consulta.\n${config.urlSitio}`)}
            className="flex min-h-16 items-center justify-center gap-2 rounded-full bg-wpp px-3 py-2 text-center text-lg sm:text-xl leading-tight font-bold text-white shadow-sm hover:bg-wpp-oscuro"
          >
            <IconoWhatsApp className="size-7 shrink-0" />
            Hacer una consulta
          </a>
          <a
            href={whatsapp(`Hola Norma, vi tu página y quería encargarte una pieza a medida.\n${config.urlSitio}`)}
            className="flex min-h-16 items-center justify-center gap-2 rounded-full border-2 border-wpp bg-papel px-3 py-2 text-center text-lg sm:text-xl leading-tight font-bold text-wpp hover:bg-wpp hover:text-white"
          >
            <IconoWhatsApp className="size-7 shrink-0" />
            Encargar a medida
          </a>
        </div>
        <BotonInstalar />
      </div>
    </footer>
  );
}

function Encabezado() {
  return (
    <header className="relative z-10 text-center">
      <IconoJarra className="mx-auto size-16 sm:size-20" />
      <div className="mt-1 flex items-center justify-center gap-3">
        <Ramita linea hojas={5} className="hidden w-20 -scale-x-100 rotate-[200deg] md:block xl:hidden" />
        <h1 className="font-titulo text-[2.5rem] leading-[1.05] font-semibold text-balance sm:text-6xl lg:text-7xl xl:text-[3.9rem] xl:whitespace-nowrap">
          {config.nombreTienda}
        </h1>
        <Ramita linea hojas={5} className="hidden w-20 rotate-[-20deg] md:block xl:hidden" />
      </div>
      <p className="mt-3 text-sm font-bold tracking-[0.14em] text-tinta-suave uppercase sm:text-lg sm:tracking-[0.25em]">
        <span aria-hidden>• </span>Piezas artesanales en cerámica<span aria-hidden> •</span>
      </p>
      <p className="font-titulo mx-auto mt-4 max-w-xl text-xl text-balance italic sm:text-2xl">
        Hechas una por una, con paciencia y mucho cariño.
      </p>
      <Corazon className="mx-auto mt-3 h-5 w-6" />
    </header>
  );
}

const PASOS = [
  { n: 1, fondo: "bg-salvia", numero: "bg-salvia-oscura", texto: <>Elegí la pieza que te guste.</> },
  {
    n: 2,
    fondo: "bg-rosa",
    numero: "bg-rosa-oscura",
    texto: (
      <>
        Tocá <strong>«Pedir por WhatsApp»</strong>.
      </>
    ),
  },
  { n: 3, fondo: "bg-celeste", numero: "bg-celeste-oscura", texto: <>Norma te responde y arreglan pago y entrega.</> },
];

function ComoEncargar() {
  return (
    <section
      aria-labelledby="como-encargar"
      className="relative z-10 mx-auto mt-12 max-w-xl rounded-[2rem] border-2 border-arcilla bg-papel/80 p-4 pt-0 shadow-[0_6px_20px_rgb(58_42_36/0.06)] backdrop-blur-sm xl:mt-0"
    >
      <div className="-translate-y-1/2 text-center">
        <h2
          id="como-encargar"
          className="font-titulo inline-block rounded-[2rem] border-2 border-rosa-fuerte bg-papel px-5 py-2 text-[1.35rem] leading-tight font-semibold min-[381px]:whitespace-nowrap sm:px-7 sm:text-3xl"
        >
          Encargar es muy fácil
        </h2>
      </div>
      <ol className="-mt-3 grid gap-3">
        {PASOS.map((p) => (
          <li key={p.n} className={`flex items-center gap-3 rounded-[2rem] ${p.fondo} py-2 pr-5 pl-2 text-lg leading-snug sm:gap-4 sm:rounded-full sm:text-xl`}>
            <span
              aria-hidden
              className={`font-titulo flex size-10 shrink-0 items-center justify-center rounded-full ${p.numero} text-xl font-semibold text-white sm:size-12 sm:text-2xl`}
            >
              {p.n}
            </span>
            <span>{p.texto}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

async function Catalogo() {
  const piezas = await catalogo();
  const disponibles = piezas.filter((p) => p.estado === "disponible");
  const vendidas = piezas.filter((p) => p.estado === "vendida");

  // Para Google: qué es este sitio y qué piezas hay (con link a cada una).
  const datos = {
    "@context": "https://schema.org",
    "@type": "Store",
    name: config.nombreTienda,
    url: config.urlSitio,
    description: "Piezas de cerámica artesanal hechas a mano por Norma.",
    image: `${config.urlSitio}/compartir.png`,
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Piezas disponibles",
      itemListElement: disponibles.map((p) => ({
        "@type": "Offer",
        url: `${config.urlSitio}/pieza/${p.numero}`,
        price: p.precio,
        priceCurrency: "ARS",
        availability: "https://schema.org/InStock",
        itemOffered: { "@type": "Product", name: p.titulo, image: new URL(p.fotoGrande, config.urlSitio).href },
      })),
    },
  };

  return (
    <>
      <Actualizador />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(datos).replace(/</g, "\\u003c") }}
      />
      {piezas.length === 0 ? (
        <p className="mt-12 rounded-[2rem] border-2 border-arcilla bg-papel px-6 py-16 text-center text-2xl">
          Pronto vas a ver acá las piezas de Norma.
        </p>
      ) : (
        <>
          <Seccion
            id="a-la-venta"
            titulo="Piezas disponibles"
            detalle={
              disponibles.length
                ? `${disponibles.length === 1 ? "Hay 1 pieza esperando" : `Hay ${disponibles.length} piezas esperando`} casa nueva.`
                : "Por ahora se vendió todo. Podés encargarle una pieza a Norma."
            }
            piezas={disponibles}
            prioridad
          />
          {vendidas.length > 0 && (
            <Seccion
              id="vendidas"
              titulo="Ya vendidas"
              detalle="Si te gusta alguna, Norma puede hacerte una parecida por encargo."
              piezas={vendidas}
              desde={disponibles.length}
            />
          )}
        </>
      )}
    </>
  );
}

function TituloSeccion({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-center gap-1 sm:gap-3">
      <RamitaTitulo espejo className="hidden w-24 shrink-0 sm:block lg:w-28" />
      <h2
        id={id}
        className="font-titulo rounded-full border-2 border-rosa-fuerte bg-rosa px-6 py-1.5 text-2xl font-semibold whitespace-nowrap sm:px-8 sm:text-4xl"
      >
        {children}
      </h2>
      <RamitaTitulo className="hidden w-24 shrink-0 sm:block lg:w-28" />
    </div>
  );
}

function Seccion({
  id,
  titulo,
  detalle,
  piezas,
  prioridad = false,
  desde = 0,
}: {
  id: string;
  titulo: string;
  detalle: string;
  piezas: PiezaPublica[];
  prioridad?: boolean;
  /** Para que los colores de las tarjetas sigan alternándose entre secciones. */
  desde?: number;
}) {
  return (
    <section aria-labelledby={id} className="mt-14 sm:mt-16">
      <TituloSeccion id={id}>{titulo}</TituloSeccion>
      <p className="mt-3 mb-7 text-center text-xl text-balance text-tinta-suave">{detalle}</p>
      {piezas.length > 0 && (
        <ul className="grid gap-6 sm:grid-cols-2 sm:gap-7 lg:grid-cols-3">
          {piezas.map((p, i) => (
            <li key={p.numero}>
              <Tarjeta
                pieza={p}
                telefono={config.telefonoNorma}
                sitio={config.urlSitio}
                tono={desde + i}
                prioridad={prioridad && i < 3}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CargandoPiezas() {
  return (
    <div className="mt-14 text-center" aria-busy="true">
      <p className="font-titulo text-2xl italic">Acomodando las piezas en el estante…</p>
      <ul className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
        {["bg-salvia", "bg-rosa", "bg-celeste"].map((c) => (
          <li key={c} className={`aspect-[4/5] animate-pulse rounded-[2rem] ${c}`} />
        ))}
      </ul>
    </div>
  );
}
