// Service worker: permite instalar la página como app y la hace más rápida.
// - Páginas: siempre van a la red (para ver las piezas al día); sin internet, muestra la última versión guardada.
// - Fotos: cada foto tiene una dirección única que nunca cambia, así que se guardan y se muestran al instante.
const PAGINAS = "norma-paginas-v2";
const FOTOS = "norma-fotos-v1";
const MAX_FOTOS = 120;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== PAGINAS && c !== FOTOS).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  ),
);

async function recortar() {
  const cache = await caches.open(FOTOS);
  const claves = await cache.keys();
  await Promise.all(claves.slice(0, Math.max(0, claves.length - MAX_FOTOS)).map((k) => cache.delete(k)));
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copia = res.clone();
          caches.open(PAGINAS).then((c) => c.put(req, copia));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match("/")).then((r) => r || Response.error())),
    );
    return;
  }

  const url = new URL(req.url);
  const esFoto = req.destination === "image" && (url.pathname.includes("/fotos/") || url.pathname.startsWith("/api/foto/"));
  if (esFoto) {
    e.respondWith(
      caches.open(FOTOS).then(async (cache) => {
        const guardada = await cache.match(req);
        if (guardada) return guardada;
        const res = await fetch(req);
        if (res.ok || res.type === "opaque") {
          cache.put(req, res.clone()).then(recortar);
        }
        return res;
      }),
    );
  }
});
