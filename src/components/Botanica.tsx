/**
 * Ilustraciones del taller: ramitas, flores, un corazón y una jarrita.
 * Todas son decorativas (aria-hidden) y se dibujan con SVG, sin imágenes que cargar.
 */

/** Hoja con forma de almendra, con la base en (0,0) y apuntando hacia la derecha. */
const HOJA = "M0 0 C 7 -7, 19 -8, 28 0 C 19 8, 7 7, 0 0 Z";

type Hoja = { x: number; y: number; giro: number; escala?: number };

/** Hojas a lo largo de un tallo curvo, alternando de lado. */
function hojasDeRamita(cantidad: number): Hoja[] {
  const hojas: Hoja[] = [];
  for (let i = 0; i < cantidad; i++) {
    const t = (i + 1) / (cantidad + 1);
    const x = 10 + t * 150;
    const y = 90 - Math.sin(t * Math.PI * 0.9) * 60 - t * 20;
    const lado = i % 2 === 0 ? -1 : 1;
    hojas.push({ x, y, giro: -35 + lado * 55 - t * 20, escala: 1 - t * 0.35 });
  }
  return hojas;
}

/**
 * Ramita de hojas. `linea` la dibuja solo con trazo (como en los títulos);
 * si no, con hojas rellenas (para las esquinas).
 */
export function Ramita({
  className,
  linea = false,
  hojas = 7,
}: {
  className?: string;
  linea?: boolean;
  hojas?: number;
}) {
  const color = linea ? "var(--color-trazo)" : "var(--color-hoja-oscura)";
  return (
    <svg viewBox="0 0 180 110" aria-hidden className={className} fill="none">
      <path
        d="M8 98 C 50 80, 90 40, 172 14"
        stroke={color}
        strokeWidth={linea ? 2.2 : 3}
        strokeLinecap="round"
      />
      {hojasDeRamita(hojas).map((h, i) => (
        <path
          key={i}
          d={HOJA}
          transform={`translate(${h.x.toFixed(1)} ${h.y.toFixed(1)}) rotate(${h.giro.toFixed(0)}) scale(${(h.escala ?? 1).toFixed(2)})`}
          fill={linea ? "none" : i % 2 ? "var(--color-hoja)" : "var(--color-hoja-oscura)"}
          stroke={linea ? color : "none"}
          strokeWidth={2}
          opacity={linea ? 1 : 0.85}
        />
      ))}
    </svg>
  );
}

/** Flor de cinco pétalos, rosa suave. */
export function Flor({ className }: { className?: string }) {
  return (
    <svg viewBox="-50 -50 100 100" aria-hidden className={className}>
      {[0, 72, 144, 216, 288].map((g) => (
        <ellipse
          key={g}
          cx="0"
          cy="-22"
          rx="15"
          ry="24"
          transform={`rotate(${g})`}
          fill="var(--color-flor)"
          stroke="var(--color-flor-oscura)"
          strokeWidth="1.5"
        />
      ))}
      <circle r="9" fill="var(--color-flor-oscura)" />
      {[20, 92, 164, 236, 308].map((g) => (
        <circle key={g} r="2.4" cx="0" cy="-15" transform={`rotate(${g})`} fill="#c9876a" />
      ))}
    </svg>
  );
}

/** Ramillete para las esquinas: dos ramitas y flores. */
export function Ramillete({ className, espejo = false }: { className?: string; espejo?: boolean }) {
  return (
    <div aria-hidden className={`pointer-events-none select-none ${className ?? ""}`}>
      <div className={`relative size-full ${espejo ? "-scale-x-100" : ""}`}>
        <Ramita className="absolute top-[30%] left-0 w-[85%] rotate-[8deg]" hojas={8} />
        <Ramita className="absolute top-0 left-[10%] w-[70%] -rotate-[25deg]" hojas={6} />
        <Flor className="absolute top-[8%] left-[2%] w-[32%]" />
        <Flor className="absolute top-[38%] left-[26%] w-[22%]" />
        <Flor className="absolute top-[2%] left-[40%] w-[18%]" />
      </div>
    </div>
  );
}

export function Corazon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 22" aria-hidden className={className} fill="none">
      <path
        d="M12 20 C 4 14, 1 10, 2 6 C 3 2, 9 1, 12 6 C 15 1, 21 2, 22 6 C 23 10, 20 14, 12 20 Z"
        stroke="var(--color-trazo)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Jarrita con un corazón y una ramita, como logo del taller. */
export function IconoJarra({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={className} fill="none" stroke="var(--color-tinta)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 18 h18 l-2 6 c8 4 10 12 8 20 c-2 8 -8 12 -15 12 c-7 0 -13 -4 -15 -12 c-2 -8 0 -16 8 -20 z" />
      <path d="M44 28 c6 -2 9 3 7 8 c-2 5 -6 6 -9 5" />
      <path d="M26 39 c-2 -3 0 -6 3 -5 c2 1 3 3 3 3 c0 0 1 -2 3 -3 c3 -1 5 2 3 5 c-2 3 -6 6 -6 6 c0 0 -4 -3 -6 -6 z" stroke="var(--color-flor-oscura)" />
      <path d="M38 14 c2 -5 6 -8 11 -9" stroke="var(--color-hoja-oscura)" />
      <path d="M44 8 c1 -3 4 -4 6 -3 c-1 3 -4 4 -6 3 z M41 11 c-3 -1 -4 -4 -3 -6 c3 1 4 4 3 6 z" stroke="var(--color-hoja-oscura)" />
    </svg>
  );
}
