import { Suspense } from "react";
import { config } from "@/lib/config";
import { catalogo, type PiezaPublica } from "@/lib/catalogo";
import { Tarjeta } from "@/components/Tarjeta";
import { Actualizador } from "@/components/Actualizador";
import { BotonInstalar } from "@/components/BotonInstalar";
import { BarraWhatsApp } from "@/components/BarraWhatsApp";

const consultaGeneral = () =>
  `https://wa.me/${config.telefonoNorma}?text=${encodeURIComponent(
    `Hola Norma, vi tu página de cerámicas y quería hacerte una consulta.\n${config.urlSitio}`,
  )}`;

export default function Inicio() {
  return (
    <>
      <header className="bg-terracota px-4 pt-6 pb-10 text-center text-white sm:pt-12 sm:pb-14">
        <p className="text-lg font-bold tracking-widest uppercase opacity-90">Hecho a mano</p>
        <h1 className="mt-1 text-[2.3rem] leading-tight font-bold text-balance sm:text-6xl">{config.nombreTienda}</h1>
        <p className="mx-auto mt-2 max-w-xl text-xl text-balance">
          Piezas de cerámica únicas, hechas una por una en el taller de Norma.
        </p>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-40 sm:px-6">
        <ComoComprar />

        <Suspense fallback={<CargandoPiezas />}>
          <Catalogo />
        </Suspense>

        <footer className="mt-14 rounded-3xl border-2 border-arcilla bg-papel p-6 text-center sm:p-10">
          <p className="text-2xl font-bold">¿Tenés alguna pregunta o querés algo especial?</p>
          <p className="mt-2 text-xl">
            Escribile a Norma con el botón verde de abajo. Te responde ella misma.
          </p>
          <BotonInstalar />
        </footer>
      </main>

      <BarraWhatsApp href={consultaGeneral()} texto="Escribir a Norma" />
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
        <p className="mt-10 rounded-3xl border-2 border-arcilla bg-papel px-6 py-16 text-center text-2xl">
          Pronto vas a ver acá las piezas de Norma.
        </p>
      ) : (
        <>
          <Seccion
            id="a-la-venta"
            titulo="Piezas a la venta"
            detalle={
              disponibles.length
                ? `${disponibles.length} ${disponibles.length === 1 ? "pieza disponible" : "piezas disponibles"}`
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
}: {
  id: string;
  titulo: string;
  detalle: string;
  piezas: PiezaPublica[];
  prioridad?: boolean;
}) {
  return (
    <section aria-labelledby={id} className="mt-10 sm:mt-12">
      <div className="mb-6 border-b-2 border-arcilla pb-3">
        <h2 id={id} className="text-3xl font-bold sm:text-4xl">
          {titulo}
        </h2>
        <p className="mt-1 text-xl text-tinta-suave">{detalle}</p>
      </div>
      {piezas.length > 0 && (
        <ul className="grid gap-6 sm:grid-cols-2 sm:gap-8 lg:grid-cols-3">
          {piezas.map((p, i) => (
            <li key={p.numero}>
              <Tarjeta
                pieza={p}
                telefono={config.telefonoNorma}
                sitio={config.urlSitio}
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
    <div className="mt-12" aria-busy="true">
      <p className="text-2xl font-bold">Cargando las piezas…</p>
      <ul className="mt-6 grid gap-6 sm:grid-cols-2 sm:gap-8 lg:grid-cols-3" aria-hidden>
        {[0, 1, 2].map((i) => (
          <li key={i} className="aspect-[3/4] animate-pulse rounded-3xl bg-arcilla/60" />
        ))}
      </ul>
    </div>
  );
}

function ComoComprar() {
  return (
    <section
      aria-labelledby="como-comprar"
      className="relative -mt-6 rounded-3xl border-2 border-arcilla bg-papel p-5 shadow-[0_4px_14px_rgb(35_23_15/0.08)] sm:p-7"
    >
      <h2 id="como-comprar" className="text-2xl font-bold sm:text-3xl">
        ¿Cómo comprar?
      </h2>
      <ol className="mt-3 grid gap-3 text-lg sm:text-xl md:grid-cols-3 md:gap-6">
        <Paso n={1}>Elegí la pieza que te guste.</Paso>
        <Paso n={2}>
          Tocá el botón verde <strong>«Pedir por WhatsApp»</strong>.
        </Paso>
        <Paso n={3}>Norma te responde y arreglan pago y entrega.</Paso>
      </ol>
    </section>
  );
}

function Paso({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-terracota text-lg font-bold text-white sm:size-10 sm:text-xl"
      >
        {n}
      </span>
      <span className="pt-0.5 leading-snug sm:pt-1">{children}</span>
    </li>
  );
}
