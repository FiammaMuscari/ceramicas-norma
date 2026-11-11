import { Suspense } from "react";
import { connection } from "next/server";
import { config } from "@/lib/config";
import { listarPiezas } from "@/lib/inventario";
import { telefonoVisible } from "@/lib/telefono";
import { Tarjeta } from "@/components/Tarjeta";
import { Actualizador } from "@/components/Actualizador";
import { BotonInstalar } from "@/components/BotonInstalar";
import { IconoWhatsApp } from "@/components/IconoWhatsApp";

export default function Inicio() {
  const tel = config.telefonoNorma;
  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      <header className="pt-10 pb-8 text-center sm:pt-14">
        <p className="text-lg font-bold tracking-wide text-terracota uppercase">Hecho a mano</p>
        <h1 className="mt-2 text-[2.4rem] leading-tight font-bold sm:text-6xl">{config.nombreTienda}</h1>
        <Pincelada />
        <p className="mx-auto mt-4 max-w-xl text-xl text-tinta-suave">
          Piezas de cerámica únicas, hechas una por una en mi taller.
        </p>
      </header>

      <ComoComprar tel={tel} />

      <Suspense fallback={<p className="py-16 text-center text-2xl">Cargando las piezas…</p>}>
        <Catalogo />
      </Suspense>

      <footer className="mt-16 rounded-3xl border-2 border-arcilla bg-papel p-6 text-center sm:p-10">
        <p className="text-2xl font-bold">¿Tenés alguna pregunta?</p>
        <p className="mt-2 text-xl">Escribile a Norma, que te responde ella misma.</p>
        <a
          href={`https://wa.me/${tel}`}
          className="mt-5 inline-flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-wpp px-7 text-xl font-bold text-white hover:bg-wpp-oscuro"
        >
          <IconoWhatsApp className="size-8" />
          Escribir a Norma
        </a>
        <p className="mt-3 text-xl">
          o al <strong className="whitespace-nowrap">{telefonoVisible(tel)}</strong>
        </p>
        <BotonInstalar />
      </footer>
    </main>
  );
}

async function Catalogo() {
  await connection(); // siempre mostrar lo último que cargó Norma
  const piezas = await listarPiezas();
  const ordenadas = [...piezas].sort((a, b) => {
    if (a.estado !== b.estado) return a.estado === "disponible" ? -1 : 1;
    return b.numero - a.numero;
  });

  return (
    <section aria-label="Piezas" className="mt-10">
      <Actualizador />
      {ordenadas.length === 0 ? (
        <p className="rounded-3xl bg-papel py-16 text-center text-2xl">
          Pronto vas a ver acá las piezas de Norma.
        </p>
      ) : (
        <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {ordenadas.map((p) => (
            <li key={p.numero}>
              <Tarjeta pieza={p} telefono={config.telefonoNorma} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ComoComprar({ tel }: { tel: string }) {
  return (
    <section
      aria-labelledby="como-comprar"
      className="rounded-3xl border-2 border-arcilla bg-papel p-6 sm:p-8"
    >
      <h2 id="como-comprar" className="text-2xl font-bold sm:text-3xl">
        ¿Cómo comprar?
      </h2>
      <ol className="mt-4 space-y-3 text-xl">
        <Paso n={1}>Mirá las piezas y elegí la que te guste.</Paso>
        <Paso n={2}>
          Tocá el botón verde <strong>«Pedir por WhatsApp»</strong>.
        </Paso>
        <Paso n={3}>Norma te responde y arreglan el pago y la entrega.</Paso>
      </ol>
      <p className="mt-5 border-t-2 border-dashed border-arcilla pt-4 text-xl">
        <strong>Se hace por encargo:</strong> si una pieza ya se vendió, Norma puede hacerte una parecida.
        <span className="sr-only"> Teléfono de Norma: {telefonoVisible(tel)}.</span>
      </p>
    </section>
  );
}

function Paso({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-4">
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-terracota text-xl font-bold text-white"
      >
        {n}
      </span>
      <span className="pt-1">{children}</span>
    </li>
  );
}

/** Trazo de pincel bajo el título, como una firma en la base de una pieza. */
function Pincelada() {
  return (
    <svg viewBox="0 0 300 18" aria-hidden className="mx-auto mt-2 h-4 w-56 text-terracota sm:w-72">
      <path
        d="M4 12 C 60 4, 120 16, 170 9 S 260 5, 296 10"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}
