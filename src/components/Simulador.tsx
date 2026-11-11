"use client";

import { useEffect, useRef, useState } from "react";

type Opcion = { id: string; titulo: string; descripcion?: string };
type Burbuja =
  | { de: "yo"; texto?: string; foto?: string; audio?: string }
  | { de: "bot"; texto: string; botones?: Opcion[]; lista?: { boton: string; opciones: Opcion[] } };

/** Convierte lo grabado en el navegador (webm/ogg) a WAV mono 16 kHz, que entienden Gemini y Whisper. */
async function aWav(blob: Blob): Promise<Blob> {
  const ctx = new AudioContext();
  const original = await ctx.decodeAudioData(await blob.arrayBuffer());
  await ctx.close();
  const tasa = 16000;
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(original.duration * tasa)), tasa);
  const src = off.createBufferSource();
  src.buffer = original;
  src.connect(off.destination);
  src.start();
  const datos = (await off.startRendering()).getChannelData(0);

  const v = new DataView(new ArrayBuffer(44 + datos.length * 2));
  const txt = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  txt(0, "RIFF");
  v.setUint32(4, 36 + datos.length * 2, true);
  txt(8, "WAVE");
  txt(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, tasa, true);
  v.setUint32(28, tasa * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  txt(36, "data");
  v.setUint32(40, datos.length * 2, true);
  datos.forEach((s, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return new Blob([v], { type: "audio/wav" });
}

/**
 * Achica la foto en el navegador antes de subirla (máx. 2000 px, JPEG).
 * Vercel no acepta envíos de más de 4,5 MB y una foto de celular suele pesar más.
 */
async function achicarFoto(archivo: File): Promise<File> {
  if (archivo.size < 1.5 * 1024 * 1024) return archivo;
  try {
    const img = await createImageBitmap(archivo); // respeta la orientación de la foto
    const escala = Math.min(1, 2000 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * escala);
    canvas.height = Math.round(img.height * escala);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    return blob ? new File([blob], "foto.jpg", { type: "image/jpeg" }) : archivo;
  } catch {
    return archivo;
  }
}

/** *negrita*, _cursiva_ y links, como los muestra WhatsApp. */
function FormatoWhatsApp({ texto }: { texto: string }) {
  const partes = texto.split(/(\*[^*\n]+\*|_[^_\n]+_|https?:\/\/\S+)/g);
  return (
    <>
      {partes.map((p, i) => {
        if (/^\*[^*]+\*$/.test(p)) return <strong key={i}>{p.slice(1, -1)}</strong>;
        if (/^_[^_]+_$/.test(p)) return <em key={i}>{p.slice(1, -1)}</em>;
        if (/^https?:\/\//.test(p))
          return (
            <a key={i} href={p} target="vista" className="break-all text-[#0b57d0] underline">
              {p}
            </a>
          );
        return <span key={i}>{p}</span>;
      })}
    </>
  );
}

export function Simulador({ ia }: { ia: string | null }) {
  const [quien, setQuien] = useState<"norma" | "cliente">("norma");
  const [chat, setChat] = useState<Burbuja[]>([]);
  const [texto, setTexto] = useState("");
  const [foto, setFoto] = useState<File | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [grabando, setGrabando] = useState(false);
  const [vista, setVista] = useState(0);
  const [listaAbierta, setListaAbierta] = useState<number | null>(null);
  const grabador = useRef<MediaRecorder | null>(null);
  const fin = useRef<HTMLDivElement>(null);
  const inputFoto = useRef<HTMLInputElement>(null);
  const inputAudio = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fin.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat]);

  async function enviar(datos: {
    texto?: string;
    /** Lo que se ve en el chat cuando se toca un botón (el bot recibe `texto`). */
    mostrar?: string;
    foto?: File | null;
    audio?: Blob;
    audioNombre?: string;
  }) {
    if (!datos.texto && !datos.foto && !datos.audio) return;
    setListaAbierta(null);
    setChat((c) => [
      ...c,
      {
        de: "yo",
        texto: datos.mostrar ?? datos.texto,
        foto: datos.foto ? URL.createObjectURL(datos.foto) : undefined,
        audio: datos.audio ? URL.createObjectURL(datos.audio) : undefined,
      },
    ]);
    setTexto("");
    setFoto(null);
    setEnviando(true);
    const form = new FormData();
    form.set("quien", quien);
    const clave = new URLSearchParams(window.location.search).get("clave");
    if (clave) form.set("clave", clave);
    if (datos.texto) form.set("texto", datos.texto);
    if (datos.foto) form.set("foto", datos.foto);
    if (datos.audio) form.set("audio", datos.audio, datos.audioNombre ?? "audio.wav");
    try {
      const res = await fetch("/api/simulador", { method: "POST", body: form });
      const { respuestas, botones, lista } = (await res.json()) as {
        respuestas: string[];
        botones?: Opcion[];
        lista?: { boton: string; opciones: Opcion[] };
      };
      setChat((c) => [...c, ...respuestas.map((t) => ({ de: "bot" as const, texto: t, botones, lista }))]);
    } catch {
      setChat((c) => [...c, { de: "bot", texto: "⚠️ No se pudo conectar con el servidor." }]);
    } finally {
      setEnviando(false);
      setVista((v) => v + 1);
    }
  }

  async function alternarGrabacion() {
    if (grabando) {
      grabador.current?.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const trozos: Blob[] = [];
      rec.ondataavailable = (e) => trozos.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setGrabando(false);
        const wav = await aWav(new Blob(trozos, { type: rec.mimeType }));
        enviar({ audio: wav, texto: texto.trim() || undefined, foto });
      };
      grabador.current = rec;
      rec.start();
      setGrabando(true);
    } catch {
      setChat((c) => [...c, { de: "bot", texto: "⚠️ No pude usar el micrófono. Revisá los permisos del navegador." }]);
    }
  }

  return (
    <div className="mx-auto grid max-w-7xl gap-6 p-4 lg:grid-cols-[minmax(0,26rem)_1fr]">
      <section className="flex h-[calc(100dvh-2rem)] flex-col overflow-hidden rounded-3xl border-2 border-arcilla bg-[#efeae2] text-base">
        <header className="bg-[#075e54] p-4 text-white">
          <p className="text-lg font-bold">📷 Mi página (bot)</p>
          <p className="text-sm opacity-90">Simulador de WhatsApp · IA: {ia ?? "sin configurar (solo reglas)"}</p>
          <div className="mt-3 flex gap-2" role="radiogroup" aria-label="Escribir como">
            {(["norma", "cliente"] as const).map((q) => (
              <button
                key={q}
                role="radio"
                aria-checked={quien === q}
                onClick={() => setQuien(q)}
                className={`rounded-full px-4 py-1 text-sm font-bold ${quien === q ? "bg-white text-[#075e54]" : "bg-white/15"}`}
              >
                {q === "norma" ? "Soy Norma" : "Soy un cliente"}
              </button>
            ))}
          </div>
        </header>

        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {chat.length === 0 && (
            <p className="rounded-xl bg-[#fff8c5] p-3 text-sm">
              Probá: escribí «hola» para ver el menú, mandá una foto con «Jarrón azul 15 mil», grabá un audio, o escribí
              «vendí la 1 y la 2», «la 1 sale 12 mil», «mis ventas», «me equivoqué».
            </p>
          )}
          {chat.map((b, i) => (
            <div key={i} className={`max-w-[85%] ${b.de === "yo" ? "ml-auto" : ""}`}>
              <div
                className={`rounded-xl px-3 py-2 whitespace-pre-wrap shadow-sm ${
                  b.de === "yo" ? "bg-[#d9fdd3]" : "bg-white"
                }`}
              >
                {b.de === "yo" && b.foto && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={b.foto} alt="Foto enviada" className="mb-1 max-h-56 rounded-lg" />
                )}
                {b.de === "yo" && b.audio && <audio controls src={b.audio} className="mb-1 h-10 w-56" />}
                {b.texto && <FormatoWhatsApp texto={b.texto} />}
                {b.de === "bot" && b.lista && (
                  <button
                    type="button"
                    onClick={() => setListaAbierta(listaAbierta === i ? null : i)}
                    disabled={enviando}
                    className="mt-2 w-full border-t border-black/10 pt-2 font-bold text-[#027eb5]"
                  >
                    ☰ {b.lista.boton}
                  </button>
                )}
              </div>
              {b.de === "bot" && b.botones && (
                <div className="mt-1 grid gap-1">
                  {b.botones.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      disabled={enviando}
                      onClick={() => enviar({ texto: o.id, mostrar: o.titulo })}
                      className="rounded-xl bg-white px-3 py-2 font-bold text-[#027eb5] shadow-sm"
                    >
                      {o.titulo}
                    </button>
                  ))}
                </div>
              )}
              {b.de === "bot" && b.lista && listaAbierta === i && (
                <ul className="mt-1 divide-y divide-black/10 rounded-xl bg-white shadow-sm">
                  {b.lista.opciones.map((o) => (
                    <li key={o.id}>
                      <button
                        type="button"
                        disabled={enviando}
                        onClick={() => enviar({ texto: o.id, mostrar: o.titulo })}
                        className="w-full px-3 py-2 text-left"
                      >
                        <span className="block font-bold">{o.titulo}</span>
                        {o.descripcion && <span className="block text-sm text-tinta-suave">{o.descripcion}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
          {enviando && <p className="w-fit rounded-xl bg-white px-3 py-2 text-tinta-suave shadow-sm">escribiendo…</p>}
          <div ref={fin} />
        </div>

        {foto && (
          <div className="flex items-center gap-2 bg-white px-3 py-2 text-sm">
            📷 {foto.name}
            <button onClick={() => setFoto(null)} className="ml-auto font-bold text-terracota">
              Quitar
            </button>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            enviar({ texto: texto.trim() || undefined, foto });
          }}
          className="flex items-center gap-2 bg-[#f0f2f5] p-2"
        >
          <input
            ref={inputFoto}
            type="file"
            accept="image/*"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              setFoto(f ? await achicarFoto(f) : null);
            }}
          />
          <input
            ref={inputAudio}
            type="file"
            accept="audio/*,.ogg,.opus"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) enviar({ audio: f, audioNombre: f.name });
              e.target.value = "";
            }}
          />
          <button type="button" onClick={() => inputFoto.current?.click()} className="size-11 shrink-0 rounded-full bg-white text-xl" aria-label="Adjuntar foto">
            📷
          </button>
          <button type="button" onClick={() => inputAudio.current?.click()} className="size-11 shrink-0 rounded-full bg-white text-xl" aria-label="Subir archivo de audio">
            📎
          </button>
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={foto ? "Nombre y precio (opcional)" : "Mensaje"}
            className="min-w-0 flex-1 rounded-full bg-white px-4 py-2 outline-none"
            disabled={enviando}
          />
          {texto.trim() || foto ? (
            <button type="submit" disabled={enviando} className="size-11 shrink-0 rounded-full bg-[#00a884] text-xl text-white" aria-label="Enviar">
              ➤
            </button>
          ) : (
            <button
              type="button"
              onClick={alternarGrabacion}
              disabled={enviando}
              className={`size-11 shrink-0 rounded-full text-xl text-white ${grabando ? "animate-pulse bg-red-600" : "bg-[#00a884]"}`}
              aria-label={grabando ? "Terminar y enviar audio" : "Grabar audio"}
            >
              {grabando ? "■" : "🎤"}
            </button>
          )}
        </form>
      </section>

      <section className="hidden h-[calc(100dvh-2rem)] flex-col overflow-hidden rounded-3xl border-2 border-arcilla lg:flex">
        <p className="bg-papel px-4 py-2 text-sm font-bold">Página pública (se actualiza sola después de cada mensaje)</p>
        <iframe key={vista} name="vista" src="/" title="Página pública" className="flex-1 bg-crema" />
      </section>
    </div>
  );
}
