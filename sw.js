// Keeps the big files on the phone after the first visit; page files stay fresh when online.
const C = 'dhara-1', BIG = /\.(onnx|wasm|woff2)$/;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('dhara-') && k !== C) await caches.delete(k); await clients.claim(); })()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(C), hit = await c.match(e.request);
    if (hit && BIG.test(u.pathname)) return hit;
    try { const r = await fetch(e.request); if (r.status === 200) e.waitUntil(c.put(e.request, r.clone()).catch(() => {})); return r; }
    catch (x) { if (hit) return hit; throw x; }
  })());
});
