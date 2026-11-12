export const ACCIONES = [
  "agregar",
  "vender",
  "disponible",
  "sacar",
  "sacar_vendidas",
  "cambiar_precio",
  "cambiar_titulo",
  "cambiar_foto",
  "listar",
  "ventas",
  "deshacer",
  "si",
  "no",
  "ayuda",
  "no_entendi",
] as const;

export type Accion = (typeof ACCIONES)[number];

export type Intencion = {
  accion: Accion;
  pieza: number | null;
  /** Varias piezas a la vez: "vendí la 2, la 4 y la 5". */
  piezas?: number[] | null;
  titulo: string | null;
  precio: number | null;
  /** Lo que se escuchó del audio, para mostrárselo a Norma. */
  transcripcion: string | null;
  /** Nombre sugerido mirando la foto, por si Norma no dijo cómo se llama. */
  titulo_sugerido: string | null;
  seguridad: "alta" | "baja";
};

export type Borrador = {
  foto?: string;
  titulo?: string;
  precio?: number;
  tituloSugerido?: string;
  /** Algo se entendió con dudas: confirmar antes de publicar. */
  dudoso?: boolean;
  /**
   * Número que Norma dijo para esta pieza ("ítem 7"). No se usa: el número lo pone el bot,
   * en orden y sin repetir. Se guarda solo para avisarle cuál le tocó en realidad.
   */
  numeroPedido?: number;
};

export type Conversacion = {
  borrador?: Borrador;
  /** Acción que espera un SÍ o un NO. */
  pendiente?: Intencion;
  ultimaPieza?: number;
  /** Fotos que mandó juntas y esperan su turno para cargarse, una por vez. */
  fotosEnEspera?: { foto: string; texto?: string }[];
  /** Algo que el bot preguntó con el menú y espera respuesta (ej. el precio nuevo de la 3). */
  esperando?: { accion: "cambiar_precio" | "cambiar_titulo" | "cambiar_foto"; pieza: number };
  /** Últimos mensajes de WhatsApp ya atendidos (Meta a veces reenvía el mismo, incluso a otro servidor). */
  vistos?: string[];
  actualizado: string;
};

/** Botón de respuesta rápida: al tocarlo, el bot recibe `id` como si Norma lo hubiera escrito. */
export type Boton = { id: string; titulo: string };

export type Respuesta = {
  texto: string;
  /** Hasta 3 botones debajo del mensaje. */
  botones?: Boton[];
  /** Una lista para elegir (hasta 10 opciones), se abre con un botón. */
  lista?: { boton: string; opciones: (Boton & { descripcion?: string })[] };
};

export type Adjunto = { buffer: Buffer; mime: string };

export type MensajeEntrante = {
  /** Id del mensaje en WhatsApp, para no atender dos veces el mismo. */
  id?: string;
  de: string;
  texto?: string;
  foto?: Adjunto;
  audio?: Adjunto;
  /** Solo para pruebas locales: no llama a la IA, para no gastar cuota. */
  sinIA?: boolean;
};
