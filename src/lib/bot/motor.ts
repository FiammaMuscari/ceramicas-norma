import "server-only";
import { almacen } from "../almacen";
import { config, esAdministrador } from "../config";
import {
  agregarPieza,
  buscarPieza,
  deshacer,
  guardarFoto,
  listarPiezas,
  modificarPieza,
  sacarPieza,
  type Pieza,
} from "../inventario";
import { formatoPrecio } from "../precio";
import { iaDisponible, interpretarConIA } from "./ia";
import { interpretarConReglas, leerTituloYPrecio, normalizar } from "./reglas";
import type { Borrador, Conversacion, Intencion, MensajeEntrante } from "./tipos";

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

// Un mensaje a la vez: si Norma manda foto y audio seguidos, se procesan en orden.
let cola: Promise<unknown> = Promise.resolve();

export function procesarMensaje(m: MensajeEntrante): Promise<string[]> {
  const r = cola.then(() => procesar(m));
  cola = r.catch(() => {});
  return r;
}

async function procesar(m: MensajeEntrante): Promise<string[]> {
  if (!esAdministrador(m.de)) return [mensajeParaClientes()];

  const clave = m.de.replace(/\D/g, "").slice(-10);
  const conv = await leerConversacion(clave);
  if (Date.now() - new Date(conv.actualizado).getTime() > VENCE_BORRADOR_MS) {
    delete conv.borrador;
    delete conv.pendiente;
    delete conv.pendienteFoto;
  }

  let respuestas: string[];
  try {
    respuestas = await responder(m, conv);
  } catch (e) {
    console.error("[bot] error:", e);
    respuestas = ["Uy, algo falló de mi lado 😕 ¿Me lo mandás de nuevo en un ratito?"];
  }
  conv.actualizado = new Date().toISOString();
  await guardarConversacion(clave, conv);
  // Un solo mensaje por respuesta: es más fácil de leer y gasta la mitad de la cuota de WhatsApp.
  return [respuestas.join("\n\n")];
}

// ---------- Lógica ----------

function intencionVacia(accion: Intencion["accion"], extra: Partial<Intencion> = {}): Intencion {
  return {
    accion,
    pieza: null,
    titulo: null,
    precio: null,
    transcripcion: null,
    titulo_sugerido: null,
    seguridad: "alta",
    ...extra,
  };
}

async function responder(m: MensajeEntrante, conv: ConversacionGuardada): Promise<string[]> {
  const texto = m.texto?.trim() || undefined;
  const salida: string[] = [];

  // 1. Guardar la foto (enderezada y optimizada) antes que nada.
  let fotoId: string | undefined;
  if (m.foto) {
    try {
      fotoId = await guardarFoto(m.foto.buffer);
    } catch {
      return ["No pude abrir esa foto 😕 ¿Me la mandás de nuevo?"];
    }
  }

  // 2. Lo simple se resuelve con reglas, sin gastar IA.
  const usarIA = !m.sinIA && iaDisponible();
  let int: Intencion | null = null;
  if (texto && !m.audio && !m.foto) {
    int = interpretarConReglas(texto);
    // Pieza completa sin publicar = está revisándola (antes o después de decir "no").
    const confirmando =
      conv.pendiente?.accion === "agregar" || (!!conv.borrador && queFalta(conv.borrador) === null);
    if (!int && conv.borrador && (!conv.pendiente || confirmando))
      int = respuestaAlBorrador(texto, conv.borrador, confirmando, usarIA);
  }

  // 3. Lo demás lo interpreta la IA.
  let iaFallo = false;
  if (!int && usarIA) {
    const piezas = await listarPiezas();
    int = await interpretarConIA({ piezas, conversacion: conv }, texto, m.audio, m.foto);
    if (!int) iaFallo = true;
  }

  // 4. Respaldo si no hay IA.
  if (!int) {
    if (m.foto) {
      const { titulo, precio } = texto ? leerTituloYPrecio(texto) : { titulo: null, precio: null };
      int = intencionVacia("agregar", { titulo, precio });
    } else if (m.audio) {
      return ["🎤 No pude entender el audio 😕 ¿Me lo repetís?\n\nSi podés, hablá cerca del celular, o escribilo."];
    } else {
      int = intencionVacia("no_entendi");
    }
  }
  if (m.audio && iaFallo && m.foto) {
    salida.push("🎤 No pude escuchar el audio, pero guardé la foto.");
  }

  // Solo los audios tienen transcripción (la IA a veces repite el texto escrito).
  if (!m.audio) int.transcripcion = null;
  // Un precio escuchado que no es redondo ($ 6.850) suele ser un audio mal entendido: preguntar antes.
  if (m.audio && int.precio && int.precio % 500 !== 0) int.seguridad = "baja";
  // Si el bot estaba esperando la foto de una pieza nueva, la foto es para esa pieza,
  // salvo que Norma diga explícitamente a qué número va ("foto de la 3").
  if (fotoId && conv.borrador && !conv.borrador.foto && !/\d/.test(texto ?? "")) int.accion = "agregar";
  // Una foto siempre es para una pieza nueva, salvo que diga que es para una existente.
  if (fotoId && int.accion !== "cambiar_foto") int.accion = "agregar";
  // Mientras carga una pieza nueva, lo que dice (nombre, precio, "es la número 3") es para ESA pieza.
  // Solo se toca una pieza existente si lo dice claro: "cambiá la 2", "la 2 ahora sale…".
  if (conv.borrador && (int.accion === "cambiar_precio" || int.accion === "cambiar_titulo")) {
    const dicho = normalizar(`${texto ?? ""} ${int.transcripcion ?? ""}`);
    const existe = int.pieza !== null && (await buscarPieza(int.pieza)) !== undefined;
    const pideCambiarOtra = existe && /\b(cambi\w*|ahora|modific\w*)\b/.test(dicho);
    if (!pideCambiarOtra) {
      int.accion = "agregar";
      int.pieza = null;
    }
  }
  console.log("[bot] entendí:", JSON.stringify({ ...int, transcripcion: int.transcripcion?.slice(0, 120) }));

  if (int.transcripcion) salida.push(`🎤 Escuché: «${int.transcripcion}»`);

  // Si había una pregunta de sí/no y contesta otra cosa, la pregunta queda sin efecto.
  if (conv.pendiente && int.accion !== "si" && int.accion !== "no") {
    delete conv.pendiente;
    delete conv.pendienteFoto;
  }

  salida.push(...(await ejecutar(int, conv, fotoId, false)));
  return salida;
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
): Promise<string[]> {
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
      return ["👍 Cuando quieras cargar una pieza nueva, mandame una foto 📷"];
    }

    case "no": {
      if (conv.pendiente?.accion === "agregar" && conv.borrador) {
        // No se borra lo que ya cargó: solo corrige lo que está mal.
        delete conv.pendiente;
        return [
          "Bueno, no la publiqué. ¿Qué cambio?\n\nDecime el nombre o el precio correcto (escrito o en audio), o mandame otra foto.\nSi querés empezar de nuevo, decime «me equivoqué».",
        ];
      }
      if (conv.pendiente) {
        delete conv.pendiente;
        delete conv.pendienteFoto;
        return ["Bueno, no cambié nada. Decímelo de nuevo, por favor."];
      }
      if (conv.borrador?.foto && !conv.borrador.titulo) {
        delete conv.borrador.tituloSugerido;
        return ["Bueno. ¿Cómo se llama la pieza?\nEscribilo o decilo en un audio."];
      }
      if (conv.ultimaPieza) {
        return [
          `¿Qué quedó mal en la pieza N° ${conv.ultimaPieza}?\n\nDecime por ejemplo «el precio es 8 mil», «se llama Plato hondo», o «me equivoqué» para borrarla.`,
        ];
      }
      return ["👍"];
    }

    case "agregar":
      return agregar(int, conv, fotoId, confirmado);

    case "vender":
    case "disponible":
    case "sacar":
    case "cambiar_precio":
    case "cambiar_titulo":
    case "cambiar_foto":
      return modificar(int, conv, fotoId, confirmado);

    case "listar":
      return [await textoLista()];

    case "deshacer": {
      if (conv.borrador) {
        delete conv.borrador;
        return ["Listo, borré la pieza que estábamos cargando. Podés empezar de nuevo cuando quieras."];
      }
      const hecho = await deshacer();
      if (!hecho) return ["No hay nada para deshacer."];
      return [`↩️ Listo, deshice lo último (${hecho}). La página ya quedó como antes.`];
    }

    case "ayuda":
      return [textoAyuda()];

    default:
      return [
        "No te entendí bien 🙏 ¿Me lo repetís?\n\nPodés mandarlo escrito o en audio, despacito.\nSi querés ver ejemplos, mandame «ayuda».",
      ];
  }
}

async function agregar(
  int: Intencion,
  conv: ConversacionGuardada,
  fotoId: string | undefined,
  confirmado: boolean,
): Promise<string[]> {
  const avisos: string[] = [];

  // Llega otra foto con una pieza a medias: arrancamos una pieza nueva para no mezclar.
  if (fotoId && conv.borrador?.foto) {
    avisos.push("La pieza anterior quedó sin terminar, así que la dejé de lado y arranco con esta foto.");
    conv.borrador = {};
  }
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

  if (falta === "foto") {
    return [...avisos, `${duda}${yaTengo}*Paso 1 de 3* 📷\nMandame una foto de la pieza.`];
  }
  if (falta === "titulo") {
    const ejemplo = b.tituloSugerido ?? "Taza verde";
    const sugerencia = b.tituloSugerido
      ? `\n\nSi querés que se llame *${b.tituloSugerido}*, respondé *SÍ*.`
      : "";
    return [
      ...avisos,
      `${duda}${yaTengo}*Paso 2 de 3* 🏷️\n¿Cómo se llama la pieza?\nPor ejemplo: «${ejemplo}»${sugerencia}`,
    ];
  }
  if (falta === "precio") {
    return [...avisos, `${duda}${yaTengo}*Paso 3 de 3* 💲\n¿Cuánto sale *${b.titulo}*?\nPor ejemplo: «8 mil»`];
  }

  // Antes de publicar, siempre le mostramos el resumen y esperamos su SÍ.
  if (!confirmado) {
    conv.pendiente = intencionVacia("agregar");
    const revisar = b.dudoso || int.seguridad === "baja" ? "⚠️ Puede que haya escuchado mal, revisalo bien.\n\n" : "";
    return [
      ...avisos,
      `${revisar}📋 ¿Está todo bien?\n\n📷 Foto ✔️\n🏷️ Nombre: *${b.titulo}*\n💲 Precio: *${formatoPrecio(b.precio!)}*\n\n` +
        "Respondé *SÍ* para publicarla en la página.\n\n¿Querés cambiar algún dato? Decime cuál, por ejemplo: «el nombre es Taza grande», «sale 9 mil» o mandame otra foto.",
    ];
  }

  const pieza = await agregarPieza(b.titulo!, b.precio!, b.foto!);
  delete conv.borrador;
  conv.ultimaPieza = pieza.numero;
  return [
    ...avisos,
    `✅ ¡Publicada! Ya está en la página:\n\n${fichaPieza(pieza)}\n\n${urlPieza(pieza)}\n\n` +
      "Si te equivocaste, decime «me equivoqué».",
  ];
}

const DESCRIPCION: Record<string, (p: Pieza, i: Intencion) => string> = {
  vender: (p) => `marcar como *vendida* la ${nombrePieza(p)}`,
  disponible: (p) => `volver a poner *a la venta* la ${nombrePieza(p)}`,
  sacar: (p) => `*sacar de la página* la ${nombrePieza(p)}`,
  cambiar_precio: (p, i) => `cambiar el precio de la ${nombrePieza(p)} a *${formatoPrecio(i.precio!)}*`,
  cambiar_titulo: (p, i) => `cambiarle el nombre a la ${nombrePieza(p)} por *${i.titulo}*`,
  cambiar_foto: (p) => `cambiar la foto de la ${nombrePieza(p)}`,
};

async function modificar(
  int: Intencion,
  conv: ConversacionGuardada,
  fotoId: string | undefined,
  confirmado: boolean,
): Promise<string[]> {
  const esCorreccion = int.accion.startsWith("cambiar_");
  const numero = int.pieza ?? (esCorreccion ? conv.ultimaPieza : undefined) ?? null;

  if (numero === null) {
    return ["¿Qué número de pieza? Por ejemplo: «vendí la 7».\n\nSi no te acordás los números, mandame «lista»."];
  }
  const pieza = await buscarPieza(numero);
  if (!pieza) return [`No encontré la pieza N° ${numero} 🤔\n\nMandame «lista» para ver cuáles hay.`];

  if (int.accion === "cambiar_precio" && !int.precio)
    return [`¿Cuál es el precio nuevo de la ${nombrePieza(pieza)}?\nPor ejemplo: «la ${numero} sale 12 mil»`];
  if (int.accion === "cambiar_titulo" && !int.titulo)
    return [`¿Cómo se llama ahora la ${nombrePieza(pieza)}?`];
  if (int.accion === "cambiar_foto" && !fotoId)
    return [`Mandame la foto nueva y escribí abajo «foto de la ${numero}» 📷`];

  // Todo cambio en la página se confirma antes, así nunca se toca algo por un audio mal entendido.
  if (!confirmado) {
    conv.pendiente = { ...int, pieza: numero };
    if (fotoId) conv.pendienteFoto = fotoId;
    const revisar = int.seguridad === "baja" ? "⚠️ No sé si entendí bien, revisalo.\n\n" : "";
    return [`${revisar}¿Querés ${DESCRIPCION[int.accion](pieza, int)}?\n\nRespondé *SÍ* o *NO*.`];
  }

  conv.ultimaPieza = numero;
  switch (int.accion) {
    case "vender": {
      if (pieza.estado === "vendida") return [`La ${nombrePieza(pieza)} ya estaba marcada como vendida 👍`];
      const p = await modificarPieza(numero, { estado: "vendida" }, `vender la ${numero}`);
      return [`✅ ¡Qué bien! Marqué como *VENDIDA* la ${nombrePieza(p!)}.\n\nSi querés sacarla de la página, decime «sacá la ${numero}».`];
    }
    case "disponible": {
      const p = await modificarPieza(numero, { estado: "disponible" }, `volver a poner la ${numero}`);
      return [`✅ La ${nombrePieza(p!)} está otra vez a la venta.`];
    }
    case "sacar": {
      await sacarPieza(numero);
      if (conv.ultimaPieza === numero) delete conv.ultimaPieza;
      return [`🗑️ Listo, saqué de la página la ${nombrePieza(pieza)}.\n\nSi fue un error, decime «me equivoqué».`];
    }
    case "cambiar_precio": {
      const p = await modificarPieza(numero, { precio: int.precio! }, `cambiar el precio de la ${numero}`);
      return [`✅ Cambié el precio:\n\n${fichaPieza(p!)}`];
    }
    case "cambiar_titulo": {
      const p = await modificarPieza(numero, { titulo: int.titulo! }, `cambiar el nombre de la ${numero}`);
      return [`✅ Cambié el nombre:\n\n${fichaPieza(p!)}`];
    }
    case "cambiar_foto": {
      const p = await modificarPieza(numero, { foto: fotoId! }, `cambiar la foto de la ${numero}`);
      return [`✅ Cambié la foto de la ${nombrePieza(p!)}.\n\n${urlPieza(p!)}`];
    }
  }
  return [];
}

// ---------- Textos ----------

function nombrePieza(p: Pieza) {
  return `pieza N° ${p.numero} (${p.titulo})`;
}

function fichaPieza(p: Pieza) {
  return `*N° ${p.numero} · ${p.titulo}*\n*${formatoPrecio(p.precio)}*${p.estado === "vendida" ? " · VENDIDA" : ""}`;
}

function urlPieza(p: Pieza) {
  return `${config.urlSitio}/#pieza-${p.numero}`;
}

async function textoLista() {
  const piezas = await listarPiezas();
  if (!piezas.length) return "Todavía no hay piezas en la página.\n\nMandame una foto con el nombre y el precio para publicar la primera 📷";
  const lineas = piezas.map(
    (p) => `*N° ${p.numero}* · ${p.titulo} · ${formatoPrecio(p.precio)}${p.estado === "vendida" ? " · _vendida_" : ""}`,
  );
  return `📋 Tenés ${piezas.length} ${piezas.length === 1 ? "pieza" : "piezas"} en la página:\n\n${lineas.join("\n")}`;
}

function textoAyuda() {
  return [
    "¡Hola Norma! 👋 Así se usa:",
    "",
    "📷 *Pieza nueva:* mandá una foto. Después te pregunto el nombre y el precio, de a uno.",
    "(Si querés, podés mandar todo junto: foto + «Jarrón azul 15 mil»)",
    "",
    "✅ *Vendiste algo:* «vendí la 7»",
    "💲 *Cambiar precio:* «la 7 sale 12 mil»",
    "🗑️ *Sacar una pieza:* «sacá la 7»",
    "📋 *Ver todo:* «lista»",
    "↩️ *Si te equivocaste:* «me equivoqué»",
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
