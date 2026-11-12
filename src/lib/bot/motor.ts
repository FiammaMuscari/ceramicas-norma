import "server-only";
import { randomUUID } from "crypto";
import { almacen } from "../almacen";
import { config, esAdministrador } from "../config";
import {
  agregarPieza,
  buscarPieza,
  cambiarVarias,
  deshacer,
  guardarFoto,
  listarPiezas,
  listarVentas,
  modificarPieza,
  proximoNumero,
  type CambioVarias,
  type Pieza,
} from "../inventario";
import { formatoPrecio, leerPrecio } from "../precio";
import { iaDisponible, interpretarConIA } from "./ia";
import { interpretarConReglas, leerNumeroPieza, leerTituloYPrecio, normalizar, separarNumeroPedido } from "./reglas";
import type { Boton, Borrador, Conversacion, Intencion, MensajeEntrante, Respuesta } from "./tipos";

// ---------- Estado de cada conversación ----------

const VENCE_BORRADOR_MS = 12 * 60 * 60 * 1000;

type ConversacionGuardada = Conversacion & { pendienteFoto?: string };

const claveConversacion = (numero: string) => `conversacion-${numero}`;

const NUEVA: ConversacionGuardada = { actualizado: "" };

async function leerConversacion(numero: string): Promise<ConversacionGuardada> {
  const c = await almacen().leer<ConversacionGuardada>(claveConversacion(numero), NUEVA);
  return c.actualizado ? c : { actualizado: new Date().toISOString() };
}

async function guardarConversacion(numero: string, c: ConversacionGuardada) {
  await almacen().actualizar<ConversacionGuardada, void>(claveConversacion(numero), NUEVA, (doc) => {
    // El documento se reemplaza entero por el estado nuevo.
    for (const k of Object.keys(doc)) delete (doc as Record<string, unknown>)[k];
    Object.assign(doc, structuredClone(c));
  });
}

/**
 * Un mensaje a la vez por número. Cuando Norma manda 4 fotos juntas, WhatsApp las entrega
 * casi al mismo tiempo y pueden llegar a servidores distintos: este turno compartido
 * (guardado en el almacén) hace que se procesen de a una, sin pisarse.
 */
async function conTurno<R>(numero: string, fn: () => Promise<R>): Promise<R> {
  type Turno = { dueno?: string; hasta?: number };
  const yo = randomUUID();
  const clave = `turno-${numero}`;
  const limite = Date.now() + 60_000;
  for (;;) {
    const tengo = await almacen().actualizar<Turno, boolean>(clave, {}, (d) => {
      if (d.dueno && d.dueno !== yo && (d.hasta ?? 0) > Date.now()) return false;
      d.dueno = yo;
      d.hasta = Date.now() + 45_000;
      return true;
    });
    if (tengo || Date.now() > limite) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  try {
    return await fn();
  } finally {
    await almacen()
      .actualizar<Turno, void>(clave, {}, (d) => {
        if (d.dueno === yo) {
          delete d.dueno;
          delete d.hasta;
        }
      })
      .catch(() => {});
  }
}

// Además, dentro del mismo servidor, en orden de llegada.
let cola: Promise<unknown> = Promise.resolve();

/** Devuelve la respuesta, o null si ese mensaje ya se había atendido (no hay que contestar de nuevo). */
export function procesarMensaje(m: MensajeEntrante): Promise<Respuesta | null> {
  const r = cola.then(() => procesar(m));
  cola = r.catch(() => {});
  return r;
}

async function procesar(m: MensajeEntrante): Promise<Respuesta | null> {
  if (!esAdministrador(m.de)) return { texto: mensajeParaClientes() };

  const clave = m.de.replace(/\D/g, "").slice(-10);
  return conTurno(clave, async () => {
    const conv = await leerConversacion(clave);
    // Meta reintenta si tardamos en contestar, y el reintento puede caer en otro servidor:
    // sin esto, un "sí" repetido podría publicar o vender dos veces.
    if (m.id) {
      if (conv.vistos?.includes(m.id)) return null;
      conv.vistos = [...(conv.vistos ?? []), m.id].slice(-30);
    }
    if (Date.now() - new Date(conv.actualizado).getTime() > VENCE_BORRADOR_MS) {
      delete conv.borrador;
      delete conv.pendiente;
      delete conv.pendienteFoto;
      delete conv.fotosEnEspera;
      delete conv.esperando;
    }

    let r: Respuesta;
    try {
      r = await responder(m, conv);
    } catch (e) {
      console.error("[bot] error:", e);
      r = { texto: "Uy, algo falló de mi lado 😕 ¿Me lo mandás de nuevo en un ratito?" };
    }
    conv.actualizado = new Date().toISOString();
    await guardarConversacion(clave, conv);
    return r;
  });
}

// ---------- Ayudas ----------

function intencionVacia(accion: Intencion["accion"], extra: Partial<Intencion> = {}): Intencion {
  return {
    accion,
    pieza: null,
    piezas: null,
    titulo: null,
    precio: null,
    transcripcion: null,
    titulo_sugerido: null,
    seguridad: "alta",
    ...extra,
  };
}

/** Pone textos antes de una respuesta (ej. «🎤 Escuché: …»), manteniendo sus botones. */
function antes(textos: string[], r: Respuesta): Respuesta {
  return textos.length ? { ...r, texto: [...textos, r.texto].join("\n\n") } : r;
}

const B = {
  si: { id: "sí", titulo: "✅ Sí" },
  no: { id: "no", titulo: "❌ No" },
  menu: { id: "menu", titulo: "📋 Menú" },
  otra: { id: "menu:agregar", titulo: "➕ Cargar otra" },
  ventas: { id: "ventas", titulo: "📊 Mis ventas" },
  equivoque: { id: "me equivoqué", titulo: "↩️ Me equivoqué" },
} satisfies Record<string, Boton>;

// ---------- Lógica ----------

async function responder(m: MensajeEntrante, conv: ConversacionGuardada): Promise<Respuesta> {
  const textoOriginal = m.texto?.trim() || undefined;
  let texto = textoOriginal;
  const avisos: string[] = [];

  // 1. Guardar la foto (enderezada y optimizada) antes que nada.
  let fotoId: string | undefined;
  if (m.foto) {
    try {
      fotoId = await guardarFoto(m.foto.buffer);
    } catch {
      return { texto: "No pude abrir esa foto 😕 ¿Me la mandás de nuevo?" };
    }
  }

  // 2. Botones y opciones del menú.
  if (texto?.startsWith("menu:") && !fotoId) return opcionDeMenu(texto.slice(5), conv);

  // 2b. Mientras carga una pieza nueva, el número que diga ("ítem 7", "es la número 7") no se usa:
  //     los números los pone el bot, en orden y sin repetir. Si ese número no es de una pieza
  //     que ya existe, se saca del texto (para que no termine en el nombre ni se confunda con
  //     otra pieza) y solo se guarda para avisarle qué número le tocó.
  let numeroPedido: number | null = null;
  const cargando =
    !!fotoId ||
    (!!conv.borrador && !conv.esperando) ||
    /\b(agreg|sub[io]|carg|public|nuevas?\b)/.test(normalizar(texto ?? ""));
  if (cargando && texto) {
    const { numero, resto } = separarNumeroPedido(texto);
    if (numero !== null && !(await buscarPieza(numero))) {
      numeroPedido = numero;
      texto = resto || undefined;
    }
  }
  // Solo dijo el número ("es la número 7"): le explicamos y seguimos donde estábamos.
  if (numeroPedido !== null && !texto && !fotoId) {
    const b = (conv.borrador ??= {});
    b.numeroPedido = numeroPedido;
    return antes([await avisoNumero(numeroPedido)], await agregar(intencionVacia("agregar"), conv, undefined, false));
  }

  // 3. Varias fotos seguidas: mientras se carga una pieza, las demás esperan su turno.
  //    (Salvo que diga que es para una pieza que ya está: "foto nueva de la 3").
  if (fotoId && conv.borrador?.foto && !conv.esperando && leerNumeroPieza(normalizar(texto ?? "")) === null) {
    // Se guarda el texto tal cual: cuando le toque, se vuelve a leer (con su número pedido, si dijo uno).
    (conv.fotosEnEspera ??= []).push({ foto: fotoId, texto: textoOriginal });
    const n = conv.fotosEnEspera.length;
    const actual = await agregar(intencionVacia("agregar"), conv, undefined, false);
    return antes(
      [
        `📷 ¡Recibí otra foto! La guardo para después (${n === 1 ? "hay 1 esperando" : `hay ${n} esperando`}).`,
        "Vamos de a una. Sigamos con la primera:",
      ],
      actual,
    );
  }

  // 4. Lo simple se resuelve con reglas, sin gastar IA.
  const usarIA = !m.sinIA && iaDisponible();
  let int: Intencion | null = null;
  if (texto && !m.audio && !m.foto) {
    int = interpretarConReglas(texto);
    // El bot preguntó un dato de una pieza desde el menú ("¿cuál es el precio nuevo de la 3?").
    if (!int || int.accion === "cambiar_precio" || int.accion === "cambiar_titulo") {
      const e = conv.esperando;
      if (e?.accion === "cambiar_precio") {
        const p = int?.precio ?? leerPrecio(texto)?.precio;
        if (p) int = intencionVacia("cambiar_precio", { pieza: e.pieza, precio: p });
      } else if (e?.accion === "cambiar_titulo") {
        const titulo = int?.titulo ?? leerTituloYPrecio(texto).titulo;
        if (titulo && !/\d/.test(texto)) int = intencionVacia("cambiar_titulo", { pieza: e.pieza, titulo });
      }
    }
    // Pieza completa sin publicar = está revisándola (antes o después de decir "no").
    const confirmando =
      conv.pendiente?.accion === "agregar" || (!!conv.borrador && queFalta(conv.borrador) === null);
    if (!int && conv.borrador && (!conv.pendiente || confirmando))
      int = respuestaAlBorrador(texto, conv.borrador, confirmando, usarIA);
  }
  if (fotoId && conv.esperando?.accion === "cambiar_foto") {
    int = intencionVacia("cambiar_foto", { pieza: conv.esperando.pieza });
  }

  // 5. Lo demás lo interpreta la IA.
  let iaFallo = false;
  if (!int && usarIA) {
    const piezas = await listarPiezas();
    int = await interpretarConIA({ piezas, conversacion: conv }, texto, m.audio, m.foto);
    if (!int) iaFallo = true;
  }

  // 6. Respaldo si no hay IA.
  if (!int) {
    if (m.foto) {
      const { titulo, precio } = texto ? leerTituloYPrecio(texto) : { titulo: null, precio: null };
      int = intencionVacia("agregar", { titulo, precio });
    } else if (m.audio) {
      return {
        texto: "🎤 No pude entender el audio 😕 ¿Me lo repetís?\n\nSi podés, hablá cerca del celular, o escribilo.",
      };
    } else {
      int = intencionVacia("no_entendi");
    }
  }
  if (m.audio && iaFallo && m.foto) avisos.push("🎤 No pude escuchar el audio, pero guardé la foto.");

  // Solo los audios tienen transcripción (la IA a veces repite el texto escrito).
  if (!m.audio) int.transcripcion = null;
  // Un precio escuchado que no es redondo ($ 6.850) suele ser un audio mal entendido: preguntar antes.
  if (m.audio && int.precio && int.precio % 500 !== 0) int.seguridad = "baja";
  // Si el bot estaba esperando la foto de una pieza nueva, la foto es para esa pieza,
  // salvo que Norma diga explícitamente a qué número va ("foto de la 3").
  if (fotoId && conv.borrador && !conv.borrador.foto && !/\d/.test(texto ?? "")) int.accion = "agregar";
  // "Foto de la 7" cuando la 7 no existe: es una pieza nueva (la IA a veces lo toma como cambio).
  if (fotoId && int.accion === "cambiar_foto" && int.pieza !== null && !(await buscarPieza(int.pieza))) {
    numeroPedido ??= int.pieza;
    int.pieza = null;
    int.accion = "agregar";
  }
  // Una foto siempre es para una pieza nueva, salvo que diga que es para una existente.
  if (fotoId && int.accion !== "cambiar_foto") int.accion = "agregar";
  // Que el número pedido no quede en el nombre ("Pieza 7 jarrón" → "Jarrón").
  if (int.accion === "agregar" && int.titulo) {
    const { numero, resto } = separarNumeroPedido(int.titulo);
    if (numero !== null) {
      numeroPedido ??= numero;
      int.titulo = resto ? resto.charAt(0).toUpperCase() + resto.slice(1) : null;
    }
  }
  // En un audio ("pieza siete, un jarrón…") el número aparece en lo que se escuchó.
  if (int.accion === "agregar" && numeroPedido === null && int.transcripcion) {
    const { numero } = separarNumeroPedido(int.transcripcion);
    if (numero !== null && !(await buscarPieza(numero))) numeroPedido = numero;
  }
  // Mientras carga una pieza nueva, lo que dice (nombre, precio, "es la número 3") es para ESA pieza.
  // Solo se toca una pieza existente si lo dice claro: "cambiá la 2", "la 2 ahora sale…".
  if (conv.borrador && (int.accion === "cambiar_precio" || int.accion === "cambiar_titulo") && !conv.esperando) {
    const dicho = normalizar(`${texto ?? ""} ${int.transcripcion ?? ""}`);
    const existe = int.pieza !== null && (await buscarPieza(int.pieza)) !== undefined;
    const pideCambiarOtra = existe && /\b(cambi\w*|ahora|modific\w*)\b/.test(dicho);
    if (!pideCambiarOtra) {
      int.accion = "agregar";
      int.pieza = null;
    }
  }
  console.log("[bot] entendí:", JSON.stringify({ ...int, transcripcion: int.transcripcion?.slice(0, 120) }));

  if (int.transcripcion) avisos.push(`🎤 Escuché: «${int.transcripcion}»`);

  // Si había una pregunta de sí/no y contesta otra cosa, la pregunta queda sin efecto.
  if (conv.pendiente && int.accion !== "si" && int.accion !== "no") {
    delete conv.pendiente;
    delete conv.pendienteFoto;
  }
  // Lo que el menú esperaba ya llegó (o cambió de tema).
  if (int.accion !== "si" && int.accion !== "no") delete conv.esperando;

  // Si al agregar dijo un número, se recuerda para avisarle en el resumen cuál le toca.
  if (numeroPedido !== null && int.accion === "agregar") (conv.borrador ??= {}).numeroPedido = numeroPedido;

  return antes(avisos, await ejecutar(int, conv, fotoId, false));
}

/** Explica que los números los pone el bot, en orden, y cuál le va a tocar a la pieza. */
async function avisoNumero(pedido: number) {
  const n = await proximoNumero();
  if (pedido === n) return `🔢 Sí, va a ser la *N° ${n}*.`;
  return `🔢 Esta pieza va a ser la *N° ${n}* (no la ${pedido}): los números los pongo yo, uno detrás del otro, así nunca se repiten.`;
}

/** Siempre en el mismo orden, una cosa por vez: 1) foto, 2) nombre, 3) precio. */
function queFalta(b: Borrador): "foto" | "titulo" | "precio" | null {
  if (!b.foto) return "foto";
  if (!b.titulo) return "titulo";
  if (!b.precio) return "precio";
  return null;
}

/**
 * Respuestas cortas a lo que el bot preguntó: "15 mil", "Taza verde".
 * Mientras confirma ("¿Publico esta pieza?"), también sirven para corregir.
 */
function respuestaAlBorrador(texto: string, b: Borrador, confirmando: boolean, usarIA: boolean): Intencion | null {
  const { titulo, precio } = leerTituloYPrecio(texto);
  const cambiaPrecio = !b.precio || confirmando;
  const cambiaNombre = !b.titulo || confirmando;
  // Si el bot preguntó el nombre y contesta algo corto sin números ("Taza verde"), es el nombre.
  if (b.foto && !b.titulo && titulo && !precio && !/\d/.test(texto) && texto.split(/\s+/).length <= 6)
    return intencionVacia("agregar", { titulo });
  // Con IA, las reglas solo contestan lo inequívoco ("15 mil"); lo demás lo entiende la IA.
  if (usarIA) {
    return cambiaPrecio && precio && !titulo ? intencionVacia("agregar", { precio }) : null;
  }
  if (cambiaPrecio && precio) return intencionVacia("agregar", { precio, titulo: cambiaNombre ? titulo : null });
  // Solo el nombre ("Plato hondo").
  if (cambiaNombre && titulo && !precio && texto.split(/\s+/).length <= 6) return intencionVacia("agregar", { titulo });
  return null;
}

async function ejecutar(
  int: Intencion,
  conv: ConversacionGuardada,
  fotoId: string | undefined,
  confirmado: boolean,
): Promise<Respuesta> {
  switch (int.accion) {
    case "si": {
      if (conv.pendiente) {
        const p = conv.pendiente;
        const foto = conv.pendienteFoto;
        delete conv.pendiente;
        delete conv.pendienteFoto;
        return ejecutar(p, conv, foto, true);
      }
      // "Sí" al nombre que sugerí mirando la foto.
      if (conv.borrador?.foto && !conv.borrador.titulo && conv.borrador.tituloSugerido) {
        return agregar(intencionVacia("agregar", { titulo: conv.borrador.tituloSugerido }), conv, undefined, false);
      }
      return { texto: "👍 ¿Qué querés hacer?", botones: [B.otra, B.menu] };
    }

    case "no": {
      if (conv.pendiente?.accion === "agregar" && conv.borrador) {
        // No se borra lo que ya cargó: solo corrige lo que está mal.
        delete conv.pendiente;
        return {
          texto:
            "Bueno, no la publiqué. ¿Qué cambio?\n\nTocá lo que está mal, o decime el dato correcto (escrito o en audio).\nSi querés empezar de nuevo, decime «me equivoqué».",
          botones: [
            { id: "menu:corregir:titulo", titulo: "🏷️ El nombre" },
            { id: "menu:corregir:precio", titulo: "💲 El precio" },
            { id: "menu:corregir:foto", titulo: "📷 La foto" },
          ],
        };
      }
      if (conv.pendiente) {
        delete conv.pendiente;
        delete conv.pendienteFoto;
        return { texto: "Bueno, no cambié nada.", botones: [B.menu] };
      }
      delete conv.esperando;
      if (conv.borrador?.foto && !conv.borrador.titulo) {
        delete conv.borrador.tituloSugerido;
        return { texto: "Bueno. ¿Cómo se llama la pieza?\nEscribilo o decilo en un audio." };
      }
      if (conv.ultimaPieza) {
        return {
          texto: `¿Qué quedó mal en la pieza N° ${conv.ultimaPieza}?\n\nTocá lo que querés cambiar, o decime «me equivoqué» para deshacer lo último.`,
          botones: botonesCambiar(conv.ultimaPieza),
        };
      }
      return { texto: "👍", botones: [B.menu] };
    }

    case "agregar":
      return agregar(int, conv, fotoId, confirmado);

    case "vender":
    case "disponible":
    case "sacar":
      return cambiarVariasPiezas(int, conv, confirmado);

    case "sacar_vendidas": {
      const vendidas = (await listarPiezas()).filter((p) => p.estado === "vendida").map((p) => p.numero);
      if (!vendidas.length) return { texto: "No tenés piezas vendidas en la página 👍", botones: [B.menu] };
      return cambiarVariasPiezas(intencionVacia("sacar", { piezas: vendidas }), conv, confirmado);
    }

    case "cambiar_precio":
    case "cambiar_titulo":
    case "cambiar_foto":
      return modificar(int, conv, fotoId, confirmado);

    case "listar":
      return textoLista();

    case "ventas":
      return { texto: await textoVentas(), botones: [B.menu] };

    case "deshacer": {
      if (conv.borrador) {
        delete conv.borrador;
        delete conv.pendiente;
        const siguiente = await siguienteFoto(conv);
        if (siguiente) return antes(["Listo, descarté esa pieza. Sigamos con la próxima foto:"], siguiente);
        return {
          texto: "Listo, borré la pieza que estábamos cargando. Podés empezar de nuevo cuando quieras.",
          botones: [B.otra, B.menu],
        };
      }
      const hecho = await deshacer();
      if (!hecho) return { texto: "No hay nada para deshacer.", botones: [B.menu] };
      return { texto: `↩️ Listo, deshice lo último (${hecho}). La página ya quedó como antes.`, botones: [B.menu] };
    }

    case "ayuda":
      return menu();

    default:
      return {
        texto:
          "No te entendí bien 🙏 ¿Me lo repetís?\n\nPodés mandarlo escrito o en audio, despacito.\nO tocá *Menú* para ver qué puedo hacer.",
        botones: [B.menu],
      };
  }
}

// ---------- Menú ----------

function menu(): Respuesta {
  return {
    texto: [
      "¡Hola Norma! 👋 ¿Qué querés hacer?",
      "",
      "Tocá *Ver opciones* y elegí.",
      "",
      "También podés mandarme directamente una foto 📷, un audio 🎤 o escribirme, como a una persona.",
    ].join("\n"),
    lista: {
      boton: "Ver opciones",
      opciones: [
        { id: "menu:agregar", titulo: "➕ Agregar piezas", descripcion: "Mandás fotos y te pregunto nombre y precio" },
        { id: "menu:vender", titulo: "💰 Vendí una pieza", descripcion: "La marco como vendida en la página" },
        { id: "menu:cambiar", titulo: "✏️ Cambiar una pieza", descripcion: "El nombre, el precio o la foto" },
        { id: "menu:sacar", titulo: "🗑️ Sacar piezas", descripcion: "Las borro de la página" },
        { id: "ventas", titulo: "📊 Mis ventas", descripcion: "Cuánto vendiste este mes y antes" },
        { id: "lista", titulo: "📋 Ver mis piezas", descripcion: "Todo lo que está en la página" },
        { id: "me equivoqué", titulo: "↩️ Me equivoqué", descripcion: "Deshace lo último que hice" },
      ],
    },
  };
}

function botonesCambiar(n: number): Boton[] {
  return [
    { id: `menu:dato:titulo:${n}`, titulo: "🏷️ El nombre" },
    { id: `menu:dato:precio:${n}`, titulo: "💲 El precio" },
    { id: `menu:dato:foto:${n}`, titulo: "📷 La foto" },
  ];
}

async function opcionDeMenu(opcion: string, conv: ConversacionGuardada): Promise<Respuesta> {
  const [que, a, b] = opcion.split(":");
  delete conv.pendiente;
  delete conv.pendienteFoto;
  delete conv.esperando;

  if (que === "agregar") return agregar(intencionVacia("agregar"), conv, undefined, false);

  if (que === "vender" || que === "sacar" || que === "cambiar") {
    if (que === "cambiar" && a) {
      const pieza = await buscarPieza(Number(a));
      if (!pieza) return { texto: `No encontré la pieza N° ${a} 🤔`, botones: [B.menu] };
      return { texto: `¿Qué querés cambiar de la ${nombrePieza(pieza)}?`, botones: botonesCambiar(pieza.numero) };
    }
    return elegirPieza(que);
  }

  // Corregir un dato de la pieza que se está cargando: se borra ese dato y el bot lo vuelve a pedir.
  if (que === "corregir" && conv.borrador) {
    if (a === "titulo") {
      delete conv.borrador.titulo;
      delete conv.borrador.tituloSugerido;
    }
    if (a === "precio") delete conv.borrador.precio;
    if (a === "foto") delete conv.borrador.foto;
    return agregar(intencionVacia("agregar"), conv, undefined, false);
  }

  if (que === "dato") {
    const pieza = await buscarPieza(Number(b));
    if (!pieza) return { texto: `No encontré la pieza N° ${b} 🤔`, botones: [B.menu] };
    if (a === "precio") {
      conv.esperando = { accion: "cambiar_precio", pieza: pieza.numero };
      return {
        texto: `Ahora sale *${formatoPrecio(pieza.precio)}*.\n\n¿Cuál es el precio nuevo de la ${nombrePieza(pieza)}?\nPor ejemplo: «12 mil»`,
      };
    }
    if (a === "titulo") {
      conv.esperando = { accion: "cambiar_titulo", pieza: pieza.numero };
      return { texto: `¿Cómo se va a llamar la pieza N° ${pieza.numero}?\nAhora se llama *${pieza.titulo}*.` };
    }
    conv.esperando = { accion: "cambiar_foto", pieza: pieza.numero };
    return { texto: `Mandame la foto nueva de la ${nombrePieza(pieza)} 📷` };
  }

  return menu();
}

const PREGUNTA_ELEGIR: Record<"vender" | "sacar" | "cambiar", { texto: string; id: (n: number) => string }> = {
  vender: {
    texto: "¿Cuál vendiste? 💰\n\nTocá *Elegir pieza*.\nSi vendiste varias, escribime los números: «vendí la 2, la 4 y la 5».",
    id: (n) => `vendí la ${n}`,
  },
  sacar: {
    texto:
      "¿Cuál querés sacar de la página? 🗑️\n\nTocá *Elegir pieza*.\nPara sacar varias, escribime los números: «sacá la 2, la 4 y la 5», o «sacá las vendidas».",
    id: (n) => `sacá la ${n}`,
  },
  cambiar: {
    texto: "¿Qué pieza querés cambiar? ✏️\n\nTocá *Elegir pieza*.",
    id: (n) => `menu:cambiar:${n}`,
  },
};

async function elegirPieza(que: "vender" | "sacar" | "cambiar"): Promise<Respuesta> {
  const todas = await listarPiezas();
  const piezas = (que === "vender" ? todas.filter((p) => p.estado === "disponible") : todas).sort(
    (a, b) => b.numero - a.numero,
  );
  if (!piezas.length) {
    return {
      texto: que === "vender" ? "No hay piezas a la venta en la página." : "Todavía no hay piezas en la página.",
      botones: [B.otra, B.menu],
    };
  }
  const p = PREGUNTA_ELEGIR[que];
  // WhatsApp muestra hasta 10 opciones: las más nuevas. Las demás, por número.
  const extra = piezas.length > 10 ? "\n\nEn la lista están las 10 más nuevas. Si no la ves, escribime el número." : "";
  return {
    texto: p.texto + extra,
    lista: {
      boton: "Elegir pieza",
      opciones: piezas.slice(0, 10).map((x) => ({
        id: p.id(x.numero),
        titulo: `N° ${x.numero} · ${x.titulo}`,
        descripcion: `${formatoPrecio(x.precio)}${x.estado === "vendida" ? " · vendida" : ""}`,
      })),
    },
  };
}

// ---------- Agregar ----------

/** Arranca la próxima foto que estaba esperando, si hay. */
async function siguienteFoto(conv: ConversacionGuardada): Promise<Respuesta | null> {
  const proxima = conv.fotosEnEspera?.shift();
  if (!conv.fotosEnEspera?.length) delete conv.fotosEnEspera;
  if (!proxima) return null;
  // Si con esa foto dijo un número ("ítem 7"), no va al nombre: solo se recuerda para avisarle.
  const pedido = proxima.texto ? separarNumeroPedido(proxima.texto) : { numero: null, resto: "" };
  const usarPedido = pedido.numero !== null && !(await buscarPieza(pedido.numero));
  const leer = usarPedido ? pedido.resto : proxima.texto;
  const { titulo, precio } = leer ? leerTituloYPrecio(leer) : { titulo: null, precio: null };
  conv.borrador = { foto: proxima.foto, ...(usarPedido ? { numeroPedido: pedido.numero! } : {}) };
  return agregar(intencionVacia("agregar", { titulo, precio }), conv, undefined, false);
}

async function agregar(
  int: Intencion,
  conv: ConversacionGuardada,
  fotoId: string | undefined,
  confirmado: boolean,
): Promise<Respuesta> {
  const b = (conv.borrador ??= {});
  // La duda se marca cuando algo se entendió mal y se limpia solo cuando Norma vuelve a decir el precio.
  if (int.seguridad === "baja") b.dudoso = true;
  else if (int.precio && !fotoId) b.dudoso = false; // lo repitió claro, por escrito o en otro audio
  if (fotoId) b.foto = fotoId;
  if (int.titulo) b.titulo = int.titulo;
  if (int.precio) b.precio = int.precio;
  if (int.titulo_sugerido && !b.titulo) b.tituloSugerido = int.titulo_sugerido;

  const falta = queFalta(b);
  // Lo que ya tenemos, para que Norma vea que no se perdió nada.
  const anotado = [
    b.foto && "📷 Foto ✔️",
    b.titulo && `🏷️ *${b.titulo}*`,
    b.precio && `💲 *${formatoPrecio(b.precio)}*`,
  ]
    .filter(Boolean)
    .join("\n");
  const yaTengo = anotado ? `Ya tengo:\n${anotado}\n\n` : "";
  const duda = b.dudoso ? "⚠️ Revisá que esté bien lo que anoté.\n\n" : "";
  const enEspera = conv.fotosEnEspera?.length ?? 0;
  const espera = enEspera ? `\n\n_(Después siguen ${enEspera === 1 ? "1 foto más" : `${enEspera} fotos más`})_` : "";

  if (falta === "foto") {
    return {
      texto: `${duda}${yaTengo}*Paso 1 de 3* 📷\nMandame una foto de la pieza.\n\n💡 Si tenés varias, mandame todas las fotos juntas y las cargamos de a una.`,
    };
  }
  if (falta === "titulo") {
    const ejemplo = b.tituloSugerido ?? "Taza verde";
    const sugerencia = b.tituloSugerido ? `\n\nSi querés que se llame *${b.tituloSugerido}*, tocá *Usar ese nombre*.` : "";
    return {
      texto: `${duda}${yaTengo}*Paso 2 de 3* 🏷️\n¿Cómo se llama la pieza?\nPor ejemplo: «${ejemplo}»${sugerencia}${espera}`,
      botones: b.tituloSugerido ? [{ id: "sí", titulo: "✅ Usar ese nombre" }] : undefined,
    };
  }
  if (falta === "precio") {
    return { texto: `${duda}${yaTengo}*Paso 3 de 3* 💲\n¿Cuánto sale *${b.titulo}*?\nPor ejemplo: «8 mil»${espera}` };
  }

  // Antes de publicar, siempre le mostramos el resumen y esperamos su SÍ.
  if (!confirmado) {
    conv.pendiente = intencionVacia("agregar");
    const revisar = b.dudoso || int.seguridad === "baja" ? "⚠️ Puede que haya escuchado mal, revisalo bien.\n\n" : "";
    // El número se ve antes de publicar; si había pedido otro, se explica por qué no.
    const n = await proximoNumero();
    const numero =
      b.numeroPedido !== undefined && b.numeroPedido !== n
        ? `🔢 Número: *N° ${n}* _(no la ${b.numeroPedido}: los números los pongo yo, uno detrás del otro, así nunca se repiten)_`
        : `🔢 Número: *N° ${n}*`;
    return {
      texto:
        `${revisar}📋 ¿Está todo bien?\n\n📷 Foto ✔️\n🏷️ Nombre: *${b.titulo}*\n💲 Precio: *${formatoPrecio(b.precio!)}*\n${numero}\n\n` +
        "Tocá *Sí, publicar* (o respondé SÍ) para ponerla en la página.\n\n¿Querés cambiar algún dato? Tocá *Cambiar algo*, o decímelo: «el nombre es Taza grande», «sale 9 mil»." +
        espera,
      botones: [
        { id: "sí", titulo: "✅ Sí, publicar" },
        { id: "no", titulo: "✏️ Cambiar algo" },
      ],
    };
  }

  const pieza = await agregarPieza(b.titulo!, b.precio!, b.foto!);
  delete conv.borrador;
  conv.ultimaPieza = pieza.numero;
  const publicada = `✅ ¡Publicada! Ya está en la página:\n\n${fichaPieza(pieza)}\n\n${urlPieza(pieza)}`;
  const siguiente = await siguienteFoto(conv);
  if (siguiente) return antes([publicada, "Ahora la próxima foto 👇"], siguiente);
  return {
    texto: `${publicada}\n\nSi te equivocaste, decime «me equivoqué».`,
    botones: [B.otra, B.equivoque, B.menu],
  };
}

// ---------- Vender, sacar, volver a poner (una o varias) ----------

const VARIAS: Record<CambioVarias, { pregunta: string; hecho: string; historial: string }> = {
  vender: { pregunta: "marcar como *vendida*", hecho: "Marqué como *VENDIDA*", historial: "vender" },
  disponible: { pregunta: "volver a poner *a la venta*", hecho: "Volví a poner a la venta", historial: "volver a poner" },
  sacar: { pregunta: "*sacar de la página*", hecho: "Saqué de la página", historial: "sacar" },
};

async function cambiarVariasPiezas(int: Intencion, conv: ConversacionGuardada, confirmado: boolean): Promise<Respuesta> {
  const cambio = int.accion as CambioVarias;
  const pedidas = int.piezas?.length ? int.piezas : int.pieza !== null ? [int.pieza] : [];
  if (!pedidas.length) {
    if (cambio === "vender" || cambio === "sacar") return elegirPieza(cambio);
    return {
      texto: "¿Qué número de pieza? Por ejemplo: «la 7 volvió».\n\nSi no te acordás los números, mandame «lista».",
      botones: [B.menu],
    };
  }

  const todas = await listarPiezas();
  const encontradas = pedidas.map((n) => todas.find((p) => p.numero === n)).filter((p): p is Pieza => !!p);
  const noEstan = pedidas.filter((n) => !todas.some((p) => p.numero === n));
  const avisoNoEstan = noEstan.length
    ? `No encontré ${noEstan.length === 1 ? `la pieza N° ${noEstan[0]}` : `las piezas N° ${listaNumeros(noEstan)}`} 🤔`
    : "";
  if (!encontradas.length) return { texto: `${avisoNoEstan}\n\nMandame «lista» para ver cuáles hay.`, botones: [B.menu] };

  // Las que ya están como se pide no se tocan.
  const yaEstaban = encontradas.filter(
    (p) => (cambio === "vender" && p.estado === "vendida") || (cambio === "disponible" && p.estado === "disponible"),
  );
  const aCambiar = encontradas.filter((p) => !yaEstaban.includes(p));
  const avisoYa = yaEstaban.length
    ? yaEstaban.length === 1
      ? `La ${nombrePieza(yaEstaban[0])} ya estaba ${cambio === "vender" ? "vendida" : "a la venta"} 👍`
      : `Las N° ${listaNumeros(yaEstaban.map((p) => p.numero))} ya estaban ${cambio === "vender" ? "vendidas" : "a la venta"} 👍`
    : "";
  const avisos = [avisoNoEstan, avisoYa].filter(Boolean);
  if (!aCambiar.length) return { texto: avisos.join("\n\n"), botones: [B.menu] };

  const precioVenta = cambio === "vender" && aCambiar.length === 1 && int.precio ? int.precio : undefined;
  const que = VARIAS[cambio];
  const detalle =
    aCambiar.length === 1
      ? `la ${nombrePieza(aCambiar[0])}`
      : `estas ${aCambiar.length} piezas:\n${aCambiar.map((p) => `• N° ${p.numero} · ${p.titulo}`).join("\n")}\n`;

  // Todo cambio en la página se confirma antes, así nunca se toca algo por un audio mal entendido.
  if (!confirmado) {
    conv.pendiente = { ...int, pieza: null, piezas: aCambiar.map((p) => p.numero), precio: precioVenta ?? null };
    const revisar = int.seguridad === "baja" ? "⚠️ No sé si entendí bien, revisalo.\n\n" : "";
    const enPrecio = precioVenta ? ` en *${formatoPrecio(precioVenta)}*` : "";
    const notaVentas =
      cambio === "sacar" && aCambiar.some((p) => p.estado === "vendida")
        ? "\n\n_(Las ventas quedan anotadas igual para tus cuentas.)_"
        : "";
    return antes(avisos, {
      texto: `${revisar}¿Querés ${que.pregunta}${enPrecio} ${detalle}?${notaVentas}`,
      botones: [B.si, B.no],
    });
  }

  const numeros = aCambiar.map((p) => p.numero);
  const hechas = await cambiarVarias(
    numeros,
    cambio,
    `${que.historial} ${numeros.length === 1 ? "la" : "las"} ${listaNumeros(numeros)}`,
    precioVenta,
  );
  if (!hechas.length)
    return { texto: "No encontré esas piezas 🤔 Mandame «lista» para ver cuáles hay.", botones: [B.menu] };
  if (cambio === "sacar") {
    if (conv.ultimaPieza && numeros.includes(conv.ultimaPieza)) delete conv.ultimaPieza;
  } else conv.ultimaPieza = numeros[numeros.length - 1];

  const cuales = hechas.length === 1 ? `la ${nombrePieza(hechas[0])}` : `${hechas.length} piezas: N° ${listaNumeros(numeros)}`;
  const emoji = cambio === "vender" ? "🎉 ¡Qué bien!" : cambio === "sacar" ? "🗑️ Listo." : "✅ Listo.";
  const despues =
    cambio === "vender"
      ? `\n\nEn la página ${hechas.length === 1 ? "queda" : "quedan"} con el sello VENDIDA, así la gente te puede encargar una parecida.\nSi preferís sacar${hechas.length === 1 ? "la" : "las"}, decime «sacá las vendidas».`
      : "\n\nSi fue un error, decime «me equivoqué».";
  return {
    texto: `${emoji} ${que.hecho} ${cuales}.${despues}`,
    botones: cambio === "vender" ? [B.ventas, B.equivoque, B.menu] : [B.equivoque, B.menu],
  };
}

// ---------- Cambiar nombre, precio o foto ----------

const DESCRIPCION: Record<string, (p: Pieza, i: Intencion) => string> = {
  cambiar_precio: (p, i) =>
    `cambiar el precio de la ${nombrePieza(p)} de ${formatoPrecio(p.precio)} a *${formatoPrecio(i.precio!)}*`,
  cambiar_titulo: (p, i) => `cambiarle el nombre a la pieza N° ${p.numero} de «${p.titulo}» a *${i.titulo}*`,
  cambiar_foto: (p) => `cambiar la foto de la ${nombrePieza(p)}`,
};

async function modificar(
  int: Intencion,
  conv: ConversacionGuardada,
  fotoId: string | undefined,
  confirmado: boolean,
): Promise<Respuesta> {
  const numero = int.pieza ?? conv.ultimaPieza ?? null;

  if (numero === null) return elegirPieza("cambiar");
  const pieza = await buscarPieza(numero);
  if (!pieza)
    return { texto: `No encontré la pieza N° ${numero} 🤔\n\nMandame «lista» para ver cuáles hay.`, botones: [B.menu] };

  if (int.accion === "cambiar_precio" && !int.precio) {
    conv.esperando = { accion: "cambiar_precio", pieza: numero };
    return { texto: `¿Cuál es el precio nuevo de la ${nombrePieza(pieza)}?\nPor ejemplo: «12 mil»` };
  }
  if (int.accion === "cambiar_titulo" && !int.titulo) {
    conv.esperando = { accion: "cambiar_titulo", pieza: numero };
    return { texto: `¿Cómo se llama ahora la ${nombrePieza(pieza)}?` };
  }
  if (int.accion === "cambiar_foto" && !fotoId) {
    conv.esperando = { accion: "cambiar_foto", pieza: numero };
    return { texto: `Mandame la foto nueva de la ${nombrePieza(pieza)} 📷` };
  }

  // Todo cambio en la página se confirma antes, así nunca se toca algo por un audio mal entendido.
  if (!confirmado) {
    conv.pendiente = { ...int, pieza: numero };
    if (fotoId) conv.pendienteFoto = fotoId;
    const revisar = int.seguridad === "baja" ? "⚠️ No sé si entendí bien, revisalo.\n\n" : "";
    return { texto: `${revisar}¿Querés ${DESCRIPCION[int.accion](pieza, int)}?`, botones: [B.si, B.no] };
  }

  conv.ultimaPieza = numero;
  const cambios =
    int.accion === "cambiar_precio"
      ? { precio: int.precio! }
      : int.accion === "cambiar_titulo"
        ? { titulo: int.titulo! }
        : { foto: fotoId! };
  const que = int.accion === "cambiar_precio" ? "el precio" : int.accion === "cambiar_titulo" ? "el nombre" : "la foto";
  const p = await modificarPieza(numero, cambios, `cambiar ${que} de la ${numero}`);
  if (!p) return { texto: `No encontré la pieza N° ${numero} 🤔`, botones: [B.menu] };
  return {
    texto: `✅ Cambié ${que}:\n\n${fichaPieza(p)}\n\n${urlPieza(p)}`,
    botones: [{ id: `menu:cambiar:${numero}`, titulo: "✏️ Cambiar otra cosa" }, B.equivoque, B.menu],
  };
}

// ---------- Textos ----------

function nombrePieza(p: Pick<Pieza, "numero" | "titulo">) {
  return `pieza N° ${p.numero} (${p.titulo})`;
}

function listaNumeros(ns: number[]) {
  return ns.length === 1 ? String(ns[0]) : `${ns.slice(0, -1).join(", ")} y ${ns[ns.length - 1]}`;
}

function fichaPieza(p: Pieza) {
  return `*N° ${p.numero} · ${p.titulo}*\n*${formatoPrecio(p.precio)}*${p.estado === "vendida" ? " · VENDIDA" : ""}`;
}

function urlPieza(p: Pieza) {
  return `${config.urlSitio}/pieza/${p.numero}`;
}

async function textoLista(): Promise<Respuesta> {
  const piezas = await listarPiezas();
  if (!piezas.length)
    return {
      texto: "Todavía no hay piezas en la página.\n\nMandame una foto para publicar la primera 📷",
      botones: [B.otra],
    };
  const disponibles = piezas.filter((p) => p.estado === "disponible");
  const vendidas = piezas.filter((p) => p.estado === "vendida");
  const linea = (p: Pieza) => `*N° ${p.numero}* · ${p.titulo} · ${formatoPrecio(p.precio)}`;
  const partes = [`📋 Tenés ${piezas.length} ${piezas.length === 1 ? "pieza" : "piezas"} en la página.`];
  if (disponibles.length) partes.push(`*A la venta (${disponibles.length}):*\n${disponibles.map(linea).join("\n")}`);
  if (vendidas.length) partes.push(`*Ya vendidas (${vendidas.length}):*\n${vendidas.map(linea).join("\n")}`);
  return { texto: partes.join("\n\n"), botones: [B.otra, B.menu] };
}

const ZONA = "America/Argentina/Buenos_Aires";
const mesDe = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit" }).format(d);
const nombreMes = (d: Date) => new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, month: "long" }).format(d);
const diaMes = (d: Date) => new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, day: "numeric", month: "numeric" }).format(d);

/** Resumen de ventas: este mes, el anterior, desde el principio, y lo que queda a la venta. */
async function textoVentas() {
  const [ventas, piezas] = await Promise.all([listarVentas(), listarPiezas()]);
  const ahora = new Date();
  // Un día del mes pasado (mitad de mes, para no caer en el borde por la zona horaria).
  const [anio, mes] = mesDe(ahora).split("-").map(Number);
  const mesPasadoFecha = new Date(Date.UTC(mes === 1 ? anio - 1 : anio, mes === 1 ? 11 : mes - 2, 15));

  const resumen = (vs: typeof ventas) => {
    const total = vs.reduce((s, v) => s + v.precio, 0);
    return vs.length ? `${vs.length} ${vs.length === 1 ? "pieza" : "piezas"} · *${formatoPrecio(total)}*` : "nada";
  };
  const deEsteMes = ventas.filter((v) => mesDe(new Date(v.fecha)) === mesDe(ahora));
  const delPasado = ventas.filter((v) => mesDe(new Date(v.fecha)) === mesDe(mesPasadoFecha));
  const disponibles = piezas.filter((p) => p.estado === "disponible");
  const enVenta = disponibles.reduce((s, p) => s + p.precio, 0);
  const quedan = disponibles.length
    ? `🏷️ Todavía a la venta: ${disponibles.length} ${disponibles.length === 1 ? "pieza" : "piezas"} (${formatoPrecio(enVenta)} en total)`
    : "🏷️ No te queda nada a la venta. ¡Hora de hornear! 🔥";

  if (!ventas.length) {
    return [
      "📊 *Tus ventas*",
      "",
      "Todavía no anotaste ninguna venta.",
      "Cuando vendas algo, decime «vendí la 3» y la sumo acá.",
      "",
      quedan,
    ].join("\n");
  }

  const mayor = ventas.reduce((a, b) => (b.precio > a.precio ? b : a));
  const ultimas = [...ventas].reverse().slice(0, 5);
  return [
    "📊 *Tus ventas*",
    "",
    `*Este mes* (${nombreMes(ahora)}): ${resumen(deEsteMes)}`,
    `*Mes pasado* (${nombreMes(mesPasadoFecha)}): ${resumen(delPasado)}`,
    `*Desde el principio:* ${resumen(ventas)}`,
    "",
    `🏆 La venta más grande: N° ${mayor.numero} · ${mayor.titulo} (${formatoPrecio(mayor.precio)})`,
    "",
    "*Últimas ventas:*",
    ...ultimas.map((v) => `• ${diaMes(new Date(v.fecha))} · N° ${v.numero} · ${v.titulo} · ${formatoPrecio(v.precio)}`),
    "",
    quedan,
  ].join("\n");
}

function mensajeParaClientes() {
  return [
    `¡Hola! 👋 Este es el número de la página de *${config.nombreTienda}*.`,
    "",
    "Para ver las piezas, entrá acá:",
    config.urlSitio,
    "",
    "Para comprar o encargar, escribile directamente a Norma:",
    `https://wa.me/${config.telefonoNorma}`,
  ].join("\n");
}
