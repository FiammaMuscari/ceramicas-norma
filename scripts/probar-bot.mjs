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
  if (process.env.SIMULADOR_CLAVE) form.set("clave", process.env.SIMULADOR_CLAVE);
  if (texto) form.set("texto", texto);
  if (img) form.set("foto", new Blob([img], { type: "image/jpeg" }), "foto.jpg");
  if (audio) form.set("audio", new Blob([new Uint8Array(1000)], { type: "audio/ogg" }), "a.ogg");
  const { respuestas, botones, lista } = await (await fetch(`${BASE}/api/simulador`, { method: "POST", body: form })).json();
  // Lo que ve Norma: el texto, los botones y las opciones de la lista.
  const r = [
    respuestas.join("\n"),
    ...(botones ?? []).map((b) => `[${b.titulo}]`),
    ...(lista ? [`☰ ${lista.boton}`, ...lista.opciones.map((o) => `• ${o.titulo}`)] : []),
  ].join("\n");
  // "!texto" = eso NO tiene que aparecer.
  const faltan = esperado.filter((e) => (e.startsWith("!") ? r.includes(e.slice(1)) : !r.includes(e)));
  const ok = faltan.length === 0 && respuestas.length === 1;
  if (!ok) fallas++;
  console.log(`${ok ? "✅" : "❌"} ${descripcion}`);
  if (!ok) {
    if (respuestas.length !== 1) console.log(`   → mandó ${respuestas.length} mensajes, se esperaba 1`);
    console.log(`   → faltó: ${faltan.join(" | ")}\n   → respuesta: ${r.replace(/\n/g, " ⏎ ")}`);
  }
}

const [azul, marron, verde, rojo, amarillo, lila, celeste, gris] = await Promise.all(
  ["#2a5d8f", "#8b5a2b", "#3f7d3a", "#a8322d", "#d9b43c", "#9b7fb8", "#7fb3d5", "#888888"].map(foto),
);

// --- Menú y una pieza por vez ---
await paso("Saludo muestra el menú con opciones", { texto: "hola" }, "¿Qué querés hacer?", "☰ Ver opciones", "Agregar piezas", "Mis ventas");
await paso("Agregar desde el menú arranca en el paso 1", { texto: "menu:agregar" }, "Paso 1 de 3", "foto");
await paso("Foto con nombre y precio pide confirmar con botones", { img: azul, texto: "Jarrón azul 15 mil" }, "¿Está todo bien?", "Jarrón azul", "$ 15.000", "[✅ Sí, publicar]", "[✏️ Cambiar algo]");
await paso("SÍ publica y manda el link de la pieza", { texto: "sí" }, "Publicada", "N° 1", "/pieza/1", "[➕ Cargar otra]");
await paso("Foto sola pide el nombre (paso 2)", { img: marron }, "Paso 2 de 3", "¿Cómo se llama la pieza?");
await paso("Nombre pide el precio (paso 3)", { texto: "Plato hondo" }, "Paso 3 de 3", "¿Cuánto sale *Plato hondo*?");
await paso("Precio en palabras pide confirmar", { texto: "quince mil quinientos" }, "¿Está todo bien?", "$ 15.500");
await paso("NO ofrece botones para corregir", { texto: "no" }, "no la publiqué", "¿Qué cambio?", "[💲 El precio]");
await paso("Botón «El precio» vuelve a preguntar el precio", { texto: "menu:corregir:precio" }, "Paso 3 de 3", "Plato hondo");
await paso("Precio nuevo vuelve a confirmar", { texto: "16 mil" }, "¿Está todo bien?", "$ 16.000");
await paso("Corrige el nombre y vuelve a confirmar", { texto: "se llama Plato hondo grande" }, "Plato hondo grande", "$ 16.000");
await paso("SÍ publica la corregida", { texto: "dale" }, "Publicada", "N° 2", "Plato hondo grande");
await paso("Cambio de precio pide confirmar", { texto: "la 2 sale 12" }, "cambiar el precio", "$ 16.000", "$ 12.000", "[✅ Sí]");
await paso("SÍ cambia el precio", { texto: "si" }, "Cambié el precio", "$ 12.000");

// --- Varias fotos juntas ---
await paso("Primera foto de varias pide el nombre", { img: verde }, "Paso 2 de 3");
await paso("Segunda foto queda esperando", { img: rojo }, "Recibí otra foto", "hay 1 esperando", "Paso 2 de 3");
await paso("Tercera foto (con nombre y precio) también espera", { img: amarillo, texto: "Vaso 3 mil" }, "hay 2 esperando");
await paso("Nombre de la primera", { texto: "Taza verde" }, "Paso 3 de 3", "2 fotos más");
await paso("Precio de la primera", { texto: "5 mil" }, "¿Está todo bien?", "Taza verde", "$ 5.000");
await paso("SÍ publica y sigue con la próxima foto", { texto: "sí" }, "Publicada", "N° 3", "próxima foto", "Paso 2 de 3", "1 foto más");
await paso("Nombre de la segunda", { texto: "Plato rojo" }, "Paso 3 de 3");
await paso("Precio de la segunda", { texto: "7 mil" }, "¿Está todo bien?", "$ 7.000");
await paso("SÍ publica y la tercera ya viene con nombre y precio", { texto: "sí" }, "N° 4", "¿Está todo bien?", "Vaso", "$ 3.000");
await paso("SÍ publica la última", { texto: "sí" }, "N° 5", "[➕ Cargar otra]");

// --- Vender varias y ventas ---
await paso("Vender dos juntas pide confirmar", { texto: "vendí la 1 y la 2" }, "estas 2 piezas", "Jarrón azul", "Plato hondo grande");
await paso("SÍ marca las dos vendidas", { texto: "sí" }, "VENDIDA", "2 piezas", "[📊 Mis ventas]");
await paso("Vender a otro precio", { texto: "vendí la 3 en 4 mil" }, "*vendida*", "$ 4.000");
await paso("SÍ la marca vendida", { texto: "sí" }, "VENDIDA", "Taza verde");
await paso("Resumen de ventas", { texto: "mis ventas" }, "Tus ventas", "Este mes", "3 piezas", "$ 31.000", "La venta más grande", "Jarrón azul");
await paso("Vender una ya vendida avisa", { texto: "vendí la 1" }, "ya estaba vendida");
await paso("Volver a poner a la venta pide confirmar", { texto: "la 1 volvió" }, "a la venta");
await paso("SÍ la vuelve a poner", { texto: "sí" }, "Volví a poner a la venta");
await paso("La venta que se cayó no cuenta", { texto: "cuanto vendi" }, "2 piezas", "$ 16.000");
await paso("Sacar las vendidas pide confirmar", { texto: "sacá las vendidas" }, "estas 2 piezas", "quedan anotadas");
await paso("SÍ las saca", { texto: "sí" }, "Saqué de la página", "2 piezas");
await paso("Las ventas quedan aunque se saquen", { texto: "ventas" }, "2 piezas", "$ 16.000");
await paso("Lista separa a la venta y vendidas", { texto: "lista" }, "Tenés 3 piezas", "A la venta (3)");

// --- Cambiar desde el menú ---
await paso("Menú vender muestra las piezas para elegir", { texto: "menu:vender" }, "¿Cuál vendiste?", "☰ Elegir pieza", "N° 5 · Vaso");
await paso("Elegir pieza para cambiar ofrece qué cambiar", { texto: "menu:cambiar:4" }, "¿Qué querés cambiar", "[💲 El precio]");
await paso("Botón precio pregunta el precio nuevo", { texto: "menu:dato:precio:4" }, "precio nuevo", "$ 7.000");
await paso("El precio nuevo pide confirmar", { texto: "9 mil" }, "cambiar el precio", "$ 9.000");
await paso("SÍ cambia el precio", { texto: "sí" }, "Cambié el precio", "$ 9.000");
await paso("Deshacer vuelve atrás el precio", { texto: "me equivoqué" }, "deshice", "cambiar el precio de la 4");
await paso("Pieza que no existe", { texto: "vendí la 99" }, "No encontré la pieza N° 99");
await paso("Sacar dos pide confirmar", { texto: "sacá la 4 y la 5" }, "sacar de la página", "estas 2 piezas");
await paso("NO no cambia nada", { texto: "no" }, "no cambié nada");
await paso("Texto sin sentido pide repetir", { texto: "asdkjh qwe" }, "¿Me lo repetís?", "[📋 Menú]");
await paso("Audio que no se entiende pide repetir", { audio: true }, "¿Me lo repetís?");
await paso("Cliente recibe el link y el número de Norma", { texto: "hola", quien: "cliente" }, "escribile directamente a Norma");

// --- Números: los pone el bot, en orden, aunque Norma diga otro ---
// (Hasta acá hubo 5 piezas: la próxima es la 6.)
await paso("Foto con «ítem 7» va a ser la 6 y el número no queda en el nombre", { img: lila, texto: "item 7 Cuenco lila 6 mil" }, "¿Está todo bien?", "Cuenco lila", "$ 6.000", "N° 6", "no la 7", "!Item", "!Ítem");
await paso("SÍ la publica como N° 6", { texto: "sí" }, "Publicada", "N° 6", "/pieza/6");
await paso("Foto sola para otra pieza", { img: celeste }, "Paso 2 de 3");
await paso("Decir solo «es la número 9» explica y sigue en el paso 2", { texto: "es la número 9" }, "va a ser la *N° 7*", "no la 9", "Paso 2 de 3");
await paso("Nombre", { texto: "Bowl celeste" }, "Paso 3 de 3");
await paso("Precio: el resumen muestra la N° 7", { texto: "4 mil" }, "¿Está todo bien?", "N° 7", "no la 9", "$ 4.000");
await paso("SÍ la publica como N° 7", { texto: "sí" }, "Publicada", "N° 7");
await paso("Foto sola (sin número)", { img: gris }, "Paso 2 de 3");
await paso("Segunda foto con «pieza 12» queda esperando (no busca una pieza 12)", { img: azul, texto: "pieza 12 Mate 2 mil" }, "Recibí otra foto", "hay 1 esperando", "!No encontré");
await paso("Nombre de la primera", { texto: "Taza chica" }, "Paso 3 de 3");
await paso("Precio de la primera muestra la N° 8, sin aclaración", { texto: "3 mil" }, "N° 8", "!no la");
await paso("SÍ publica y la que esperaba sale como N° 9", { texto: "sí" }, "N° 8", "Mate", "$ 2.000", "N° 9", "no la 12", "!Pieza 12");
await paso("SÍ publica la N° 9", { texto: "sí" }, "Publicada", "N° 9");
await paso("Pedir el número que justo toca no da explicaciones de más", { img: marron, texto: "pieza 10 Jarra 8 mil" }, "N° 10", "!no la");
await paso("SÍ publica la N° 10", { texto: "sí" }, "N° 10");
await paso("«Me equivoqué» saca la 10", { texto: "me equivoqué" }, "deshice");
await paso("La próxima es la 11: el 10 no se vuelve a usar", { img: verde, texto: "Jarra 8 mil" }, "N° 11", "!N° 10");
await paso("SÍ publica la N° 11", { texto: "sí" }, "Publicada", "N° 11");
await paso("Vender una no cambia los números de las demás", { texto: "vendí la 6" }, "Cuenco lila");
await paso("SÍ la marca vendida", { texto: "sí" }, "VENDIDA");
await paso("La lista sigue con los mismos números", { texto: "lista" }, "N° 7", "N° 11");

// --- La página ---
const html = await (await fetch(BASE + "/")).text();
for (const e of ["Plato rojo", "$ 7.000", "Jarrón azul", "pieza%2F4"]) {
  const ok = html.includes(e);
  if (!ok) fallas++;
  console.log(`${ok ? "✅" : "❌"} La página muestra «${e}»`);
}
const paginaPieza = await (
  await fetch(BASE + "/pieza/4", { headers: { "User-Agent": "WhatsApp/2.23.20.0" } })
).text();
for (const e of ["Plato rojo", "og:image", "t=vista", "Pedir esta pieza"]) {
  const ok = paginaPieza.includes(e);
  if (!ok) fallas++;
  console.log(`${ok ? "✅" : "❌"} /pieza/4 tiene «${e}»`);
}
const vista = paginaPieza.match(/property="og:image" content="([^"]+)"/)?.[1]?.replace(/&amp;/g, "&");
const img = vista ? await fetch(vista.replace(/^https?:\/\/[^/]+/, BASE)) : null;
const okImg = img?.headers.get("content-type") === "image/jpeg";
if (!okImg) fallas++;
console.log(`${okImg ? "✅" : "❌"} La vista previa es una foto JPEG`);
const noEsta = await (await fetch(BASE + "/pieza/2")).text();
const okNo = noEsta.includes("ya no está");
if (!okNo) fallas++;
console.log(`${okNo ? "✅" : "❌"} Una pieza sacada muestra «ya no está»`);

console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodas las pruebas pasaron");
process.exit(fallas ? 1 : 0);
