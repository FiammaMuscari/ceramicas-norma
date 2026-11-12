// Genera los íconos de la app (un florero rosa con una flor, en los colores de la página).
// Uso: node scripts/iconos.mjs
// El dibujo queda dentro del círculo central (80 %), así Android puede recortarlo en
// círculo o gota sin cortar la flor (ícono "maskable").
import sharp from "sharp";

const flor = (cx, cy, r) =>
  [0, 72, 144, 216, 288]
    .map(
      (g) =>
        `<ellipse cx="${cx}" cy="${cy - r * 0.95}" rx="${r * 0.62}" ry="${r}" transform="rotate(${g} ${cx} ${cy})" fill="#f2c3c6" stroke="#d98a93" stroke-width="${r * 0.12}"/>`,
    )
    .join("") + `<circle cx="${cx}" cy="${cy}" r="${r * 0.42}" fill="#c9727c"/>`;

const hoja = (x, y, giro, l) =>
  `<path d="M0 0 C ${l * 0.25} ${-l * 0.28}, ${l * 0.7} ${-l * 0.3}, ${l} 0 C ${l * 0.7} ${l * 0.3}, ${l * 0.25} ${l * 0.28}, 0 0 Z" transform="translate(${x} ${y}) rotate(${giro})" fill="#a7b89c" stroke="#6f8a62" stroke-width="7" stroke-linejoin="round"/>`;

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#eef1e7"/>
  <path d="M256 250 C 250 200, 240 170, 236 140" stroke="#6f8a62" stroke-width="12" fill="none" stroke-linecap="round"/>
  ${flor(236, 118, 44)}
  ${hoja(248, 222, -160, 74)}${hoja(244, 196, -20, 70)}
  <path d="M196 240 h120 c0 18 -8 24 -8 34 c40 20 58 58 50 100 c-8 44 -48 66 -102 66 c-54 0 -94 -22 -102 -66 c-8 -42 10 -80 50 -100 c0 -10 -8 -16 -8 -34 z"
        fill="#f2c3c6" stroke="#3a2a24" stroke-width="16" stroke-linejoin="round"/>
  <path d="M168 360 c50 22 126 22 176 0" stroke="#fffdfb" stroke-width="14" fill="none" stroke-linecap="round"/>
  <circle cx="210" cy="320" r="9" fill="#fffdfb"/><circle cx="256" cy="328" r="9" fill="#fffdfb"/><circle cx="302" cy="320" r="9" fill="#fffdfb"/>
</svg>`;

const base = sharp(Buffer.from(svg), { density: 300 });
await base.clone().resize(512, 512).png().toFile("public/icono-flor-512.png");
await base.clone().resize(192, 192).png().toFile("public/icono-flor-192.png");
await base.clone().resize(180, 180).png().toFile("public/apple-touch-icon.png");
await base.clone().resize(180, 180).png().toFile("src/app/apple-icon.png");
await base.clone().resize(64, 64).png().toFile("src/app/icon.png");
await sharp(Buffer.from(svg)).resize(256, 256).png().toFile("docs/img/icono.png");

// Imagen que aparece al compartir el link de la página (WhatsApp, Facebook, X): 1200 × 630.
const dibujo = svg.replace('<rect width="512" height="512" fill="#eef1e7"/>', "").replace(/<svg[^>]*>|<\/svg>/g, "");
const compartir = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#faf2ed"/>
  <rect x="40" y="40" width="1120" height="550" rx="48" fill="#fffdfb" stroke="#eccfc8" stroke-width="6"/>
  <circle cx="300" cy="315" r="215" fill="#eef1e7"/>
  <g transform="translate(70 75) scale(0.9)">${dibujo}</g>
  <text x="560" y="270" font-family="Georgia, 'Times New Roman', serif" font-size="78" font-weight="700" fill="#3a2a24">Cerámicas</text>
  <text x="560" y="360" font-family="Georgia, 'Times New Roman', serif" font-size="78" font-weight="700" fill="#3a2a24">de Norma</text>
  <text x="562" y="430" font-family="Georgia, serif" font-style="italic" font-size="34" fill="#5a4740">Piezas hechas a mano, una por una</text>
  <rect x="560" y="470" width="400" height="64" rx="32" fill="#146c2e"/>
  <text x="760" y="512" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" font-weight="700" fill="#ffffff">Pedí por WhatsApp</text>
</svg>`;
// En public/ y no como opengraph-image.png: ese archivo le ganaría a la foto propia de cada pieza.
await sharp(Buffer.from(compartir)).png().toFile("public/compartir.png");
console.log("Íconos e imagen para compartir generados");
