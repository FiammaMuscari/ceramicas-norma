// Genera los íconos de la app (un jarrón de cerámica) a partir de un SVG.
// Uso: node scripts/iconos.mjs
import sharp from "sharp";

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#faf6ef"/>
  <path d="M206 120h100v28c0 14 52 40 52 120 0 74-44 124-102 124s-102-50-102-124c0-80 52-106 52-120z"
        fill="#8f2f0d"/>
  <rect x="192" y="106" width="128" height="26" rx="13" fill="#6e230a"/>
  <path d="M168 270c40 18 136 18 176 0" stroke="#faf6ef" stroke-width="12" fill="none" stroke-linecap="round"/>
  <path d="M176 310c38 16 122 16 160 0" stroke="#faf6ef" stroke-width="8" fill="none" stroke-linecap="round" opacity=".7"/>
</svg>`;

const base = sharp(Buffer.from(svg));
await base.clone().resize(512, 512).png().toFile("public/icono-512.png");
await base.clone().resize(192, 192).png().toFile("public/icono-192.png");
await base.clone().resize(180, 180).png().toFile("public/apple-touch-icon.png");
await base.clone().resize(48, 48).png().toFile("src/app/icon.png");
console.log("Íconos generados");
