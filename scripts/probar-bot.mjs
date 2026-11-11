// Pruebas automáticas del bot, SIN IA (no gastan cuota). Uso: node scripts/probar-bot.mjs
// Ojo: escribe en data/. Borrá la carpeta data/ antes para empezar de cero.
import sharp from "sharp";

const BASE = process.argv[2] || "http://localhost:3000";
const foto = (color) =>
  sharp({ create: { width: 1600, height: 1200, channels: 3, background: color } }).jpeg().toBuffer();

let fallas = 0;
async function paso(descripcion, { texto, img, audio, quien = "norma" }, ...esperado) {
  const form = new FormData();
  form.set("quien", quien);
  form.set("sinIA", "1");
  if (texto) form.set("texto", texto);
  if (img) form.set("foto", new Blob([img], { type: "image/jpeg" }), "foto.jpg");
  if (audio) form.set("audio", new Blob([new Uint8Array(1000)], { type: "audio/ogg" }), "a.ogg");
  const { respuestas } = await (await fetch(`${BASE}/api/simulador`, { method: "POST", body: form })).json();
  const r = respuestas.join("\n");
  const faltan = esperado.filter((e) => !r.includes(e));
  const ok = faltan.length === 0 && respuestas.length === 1;
  if (!ok) fallas++;
  console.log(`${ok ? "✅" : "❌"} ${descripcion}`);
  if (!ok) {
    if (respuestas.length !== 1) console.log(`   → mandó ${respuestas.length} mensajes, se esperaba 1`);
    console.log(`   → faltó: ${faltan.join(" | ")}\n   → respuesta: ${r.replace(/\n/g, " ⏎ ")}`);
  }
}

const azul = await foto("#2a5d8f");
const marron = await foto("#8b5a2b");

await paso("Saludo muestra la ayuda", { texto: "hola" }, "Así se usa");
await paso("Pedir agregar arranca en el paso 1", { texto: "quiero agregar una pieza" }, "Paso 1 de 3", "foto");
await paso("Foto con nombre y precio pide confirmar", { img: azul, texto: "Jarrón azul 15 mil" }, "¿Publico esta pieza?", "Jarrón azul", "$ 15.000");
await paso("SÍ publica", { texto: "sí" }, "Publicada", "N° 1");
await paso("Foto sola pide el nombre (paso 2)", { img: marron }, "Paso 2 de 3", "¿Cómo se llama la pieza?");
await paso("Nombre pide el precio (paso 3)", { texto: "Plato hondo" }, "Paso 3 de 3", "¿Cuánto sale *Plato hondo*?");
await paso("Precio en palabras pide confirmar", { texto: "quince mil quinientos" }, "¿Publico esta pieza?", "$ 15.500");
await paso("NO no publica y pregunta qué cambiar", { texto: "no" }, "no la publiqué", "¿Qué cambio?");
await paso("Corrige el precio y vuelve a confirmar", { texto: "16 mil" }, "¿Publico esta pieza?", "$ 16.000");
await paso("Corrige el nombre y vuelve a confirmar", { texto: "se llama Plato hondo grande" }, "Plato hondo grande", "$ 16.000");
await paso("SÍ publica la corregida", { texto: "dale" }, "Publicada", "N° 2", "Plato hondo grande");
await paso("Cambio de precio pide confirmar", { texto: "la 2 sale 12" }, "cambiar el precio", "$ 12.000");
await paso("SÍ cambia el precio", { texto: "si" }, "Cambié el precio", "$ 12.000");
await paso("Vender pide confirmar", { texto: "vendí la 1" }, "*vendida*", "Jarrón azul");
await paso("SÍ marca vendida", { texto: "sí" }, "VENDIDA");
await paso("Pieza que no existe", { texto: "vendí la 99" }, "No encontré la pieza N° 99");
await paso("Sacar pide confirmar", { texto: "sacá la 2" }, "sacar de la página");
await paso("NO no cambia nada", { texto: "no" }, "no cambié nada");
await paso("Lista", { texto: "lista" }, "Tenés 2 piezas", "vendida");
await paso("Deshacer vuelve atrás la venta", { texto: "me equivoqué" }, "deshice", "vender la 1");
await paso("Texto sin sentido pide repetir", { texto: "asdkjh qwe" }, "¿Me lo repetís?");
await paso("Audio que no se entiende pide repetir", { audio: true }, "¿Me lo repetís?");
await paso("Cliente recibe el link y el número de Norma", { texto: "hola", quien: "cliente" }, "escribile directamente a Norma");

// La página tiene que mostrar lo que quedó.
const html = await (await fetch(BASE + "/")).text();
for (const e of ["Plato hondo grande", "$ 12.000", "Jarrón azul"]) {
  const ok = html.includes(e);
  if (!ok) fallas++;
  console.log(`${ok ? "✅" : "❌"} La página muestra «${e}»`);
}

console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodas las pruebas pasaron");
process.exit(fallas ? 1 : 0);
