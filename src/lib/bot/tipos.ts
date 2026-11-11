export const ACCIONES = [
  "agregar",
  "vender",
  "disponible",
  "sacar",
  "cambiar_precio",
  "cambiar_titulo",
  "cambiar_foto",
  "listar",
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
};

export type Conversacion = {
  borrador?: Borrador;
  /** Acción que espera un SÍ o un NO. */
  pendiente?: Intencion;
  ultimaPieza?: number;
  actualizado: string;
};

export type Adjunto = { buffer: Buffer; mime: string };

export type MensajeEntrante = {
  de: string;
  texto?: string;
  foto?: Adjunto;
  audio?: Adjunto;
  /** Solo para pruebas locales: no llama a la IA, para no gastar cuota. */
  sinIA?: boolean;
};
