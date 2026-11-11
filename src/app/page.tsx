import { Suspense } from "react";
import { config } from "@/lib/config";
import { catalogo, type PiezaPublica } from "@/lib/catalogo";
import { Tarjeta } from "@/components/Tarjeta";
import { Actualizador } from "@/components/Actualizador";
import { BotonInstalar } from "@/components/BotonInstalar";
import { BarraWhatsApp } from "@/components/BarraWhatsApp";
import { FondoEspirales } from "@/components/FondoEspirales";
import { IconoWhatsApp } from "@/components/IconoWhatsApp";

const whatsapp = (mensaje: string) =>
  `https://wa.me/${config.telefonoNorma}?text=${encodeURIComponent(mensaje)}`;

export default function Inicio() {
  return (
    <>
      <FondoEspirales />

      <header className="px-4 pt-8 pb-6 text-center sm:pt-14 sm:pb-10">
        <p className="inline-block rounded-full border-2 border-rosa-fuerte bg-rosa px-4 py-1 text-lg font-bold">
          Hecho a mano · Por encargo
        </p>
        <h1 className="font-titulo mt-4 text-[2.6rem] leading-[1.1] font-semibold text-balance sm:text-7xl">
          {config.nombreTienda}
        </h1>
        <Pincelada />
        <p className="mx-auto mt-3 max-w-xl text-xl text-balance text-tinta-suave">
          Piezas únicas, hechas una por una en el taller de Norma, con paciencia y mucho cariño.
        </p>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-40 sm:px-6">
        <ComoEncargar />

        <Suspense fallback={<CargandoPiezas />}>
          <Catalogo />
        </Suspense>

        <section
          aria-labelledby="a-medida"
          className="mt-14 rounded-[2rem] border-2 border-lavanda-fuerte bg-lavanda p-6 text-center sm:p-10"
        >
          <h2 id="a-medida" className="font-titulo text-3xl font-semibold text-balance sm:text-4xl">
            ¿Buscás algo especial?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-xl text-balance">
            Norma hace piezas a pedido: el color, el tamaño o el dibujo que te guste. Contale qué te imaginás.
          </p>
          <a
            href={whatsapp(
              `Hola Norma, vi tu página y quería encargarte una pieza a medida.\n${config.urlSitio}`,
            )}
            className="mx-auto mt-6 flex min-h-16 max-w-sm items-center justify-center gap-3 rounded-full bg-wpp px-6 text-xl font-bold text-white shadow-sm hover:bg-wpp-oscuro"
          >
            <IconoWhatsApp className="size-7 shrink-0" />
            Encargar a Norma
          </a>
        </section>

        <footer className="mt-10 text-center">
          <BotonInstalar />
        </footer>
      </main>

      <BarraWhatsApp
        href={whatsapp(`Hola Norma, vi tu página de cerámicas y quería hacerte una consulta.\n${config.urlSitio}`)}
        texto="Escribir a Norma"
      />
    </>
  );
}

async function Catalogo() {
  const piezas = await catalogo();
  const disponibles = piezas.filter((p) => p.estado === "disponible");
  const vendidas = piezas.filter((p) => p.estado === "vendida");

  return (
    <>
      <Actualizador />
      {piezas.length === 0 ? (
        <p className="mt-10 rounded-[2rem] border-2 border-arcilla bg-papel px-6 py-16 text-center text-2xl">
          Pronto vas a ver acá las piezas de Norma.
        </p>
      ) : (
        <>
          <Seccion
            id="a-la-venta"
            titulo="Piezas disponibles"
            detalle={
              disponibles.length
                ? `${disponibles.length === 1 ? "Hay 1 pieza" : `Hay ${disponibles.length} piezas`} esperando casa nueva.`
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
    <section aria-labelledby={id} className="mt-12 sm:mt-16">
      <div className="mb-6 text-center">
        <h2 id={id} className="font-titulo text-3xl font-semibold sm:text-5xl">
          {titulo}
        </h2>
        <p className="mt-2 text-xl text-balance text-tinta-suave">{detalle}</p>
      </div>
      {piezas.length > 0 && (
        // Grilla tipo Pinterest: cada foto con su forma, en columnas.
        <ul className="gap-6 sm:columns-2 lg:columns-3">
          {piezas.map((p, i) => (
            <li key={p.numero} className="mb-6 break-inside-avoid">
              <Tarjeta
                pieza={p}
                telefono={config.telefonoNorma}
                sitio={config.urlSitio}
                tono={desde + i}
                prioridad={prioridad && i < 2}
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
    <div className="mt-12 text-center" aria-busy="true">
      <p className="font-titulo text-2xl">Acomodando las piezas en el estante…</p>
      <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
        {["bg-salvia", "bg-rosa", "bg-celeste"].map((c) => (
          <li key={c} className={`aspect-[3/4] animate-pulse rounded-[2rem] ${c}`} />
        ))}
      </ul>
    </div>
  );
}

const PASOS = [
  { n: 1, fondo: "bg-salvia border-salvia-fuerte", texto: <>Mirá las piezas y elegí la que te guste.</> },
  {
    n: 2,
    fondo: "bg-rosa border-rosa-fuerte",
    texto: (
      <>
        Tocá el botón verde <strong>«Pedir por WhatsApp»</strong>.
      </>
    ),
  },
  { n: 3, fondo: "bg-celeste border-celeste-fuerte", texto: <>Norma te responde y arreglan el pago y la entrega.</> },
];

function ComoEncargar() {
  return (
    <section aria-labelledby="como-encargar">
      <h2 id="como-encargar" className="font-titulo text-center text-2xl font-semibold sm:text-3xl">
        Encargar es muy fácil
      </h2>
      <ol className="mt-4 grid gap-3 md:grid-cols-3 md:gap-5">
        {PASOS.map((p) => (
          <li key={p.n} className={`flex items-center gap-4 rounded-[1.5rem] border-2 ${p.fondo} px-4 py-3 text-lg sm:text-xl`}>
            <span
              aria-hidden
              className="font-titulo flex size-11 shrink-0 items-center justify-center rounded-full bg-papel text-2xl font-semibold"
            >
              {p.n}
            </span>
            <span className="leading-snug">{p.texto}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Trazo de pincel bajo el título, como una firma en la base de una pieza. */
function Pincelada() {
  return (
    <svg viewBox="0 0 300 18" aria-hidden className="mx-auto mt-3 h-4 w-56 sm:w-72">
      <path
        d="M4 12 C 60 4, 120 16, 170 9 S 260 5, 296 10"
        fill="none"
        stroke="var(--color-rosa-fuerte)"
        strokeWidth="6"
        strokeLinecap="round"
      />
    </svg>
  );
}
