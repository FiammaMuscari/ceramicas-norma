/**
 * Fondo tranquilo: espirales pastel muy suaves, como las marcas del torno en la arcilla.
 * Queda quieto detrás de todo y no se puede tocar.
 */

/** Espiral de Arquímedes (r = paso · ángulo) como un trazo SVG. */
function espiral(cx: number, cy: number, vueltas: number, paso: number, giro = 0) {
  const puntos: string[] = [];
  const total = vueltas * Math.PI * 2;
  for (let t = 0; t <= total; t += 0.12) {
    const r = paso * t;
    const x = cx + r * Math.cos(t + giro);
    const y = cy + r * Math.sin(t + giro);
    puntos.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return `M${puntos.join(" L")}`;
}

const ESPIRALES = [
  { x: 120, y: 140, vueltas: 4.5, paso: 7, color: "var(--color-rosa-fuerte)", giro: 0 },
  { x: 880, y: 330, vueltas: 3.5, paso: 9, color: "var(--color-salvia-fuerte)", giro: 1.2 },
  { x: 260, y: 820, vueltas: 4, paso: 8, color: "var(--color-celeste-fuerte)", giro: 2.4 },
  { x: 760, y: 1080, vueltas: 3, paso: 10, color: "var(--color-lavanda-fuerte)", giro: 0.6 },
  { x: 560, y: 560, vueltas: 2.5, paso: 6, color: "var(--color-durazno-fuerte)", giro: 3.1 },
  { x: 60, y: 1250, vueltas: 3.5, paso: 8, color: "var(--color-durazno-fuerte)", giro: 1.8 },
];

export function FondoEspirales() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <svg
        viewBox="0 0 1000 1400"
        preserveAspectRatio="xMidYMid slice"
        className="size-full opacity-60"
        fill="none"
        strokeLinecap="round"
      >
        {ESPIRALES.map((e, i) => (
          <path key={i} d={espiral(e.x, e.y, e.vueltas, e.paso, e.giro)} stroke={e.color} strokeWidth={3} />
        ))}
        {/* Puntitos como de esmalte salpicado */}
        {[
          [430, 90, "rosa"],
          [940, 120, "celeste"],
          [70, 520, "salvia"],
          [960, 760, "rosa"],
          [480, 1300, "salvia"],
          [700, 860, "celeste"],
        ].map(([x, y, c], i) => (
          <circle key={i} cx={x} cy={y} r={9} fill={`var(--color-${c}-fuerte)`} />
        ))}
      </svg>
    </div>
  );
}
