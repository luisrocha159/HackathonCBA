// La página de ayuda se puede abrir tras perder el servidor. Los datos de la
// jornada y las operaciones de la API siempre pasan por el servidor local.
const cacheName = "el-valle-ayuda-v2";
const assets = ["/offline.html", "/offline.js", "/styles.css", "/assets/brand.svg"];
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(assets.map(path => new Request(path, { cache: "reload" })));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("el-valle-ayuda-") && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const navigation = request.mode === "navigate" && ["/", "/index.html", "/reference.html", "/presentation.html"].includes(url.pathname);
  if (!navigation && !assets.includes(url.pathname)) return;
  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(navigation ? "/offline.html" : url.pathname) || Response.error();
  }));
});
