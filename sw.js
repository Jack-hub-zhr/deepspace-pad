// [deepspace-pad] Disk cache for static files. Bump CACHE when the fork updates.
const CACHE = 'deepspace-pad-v2';
const STATIC = /\.(js|mjs|css|png|jpe?g|svg|webp|ktx2|bin|wasm|woff2?|json|glb|gltf|dat|hdr|exr)$/i;
const AUDIO = /\.(mp3|ogg|m4a|wav)$/i;
const STALE = /\/src\/touch-pad\.js$/i; // changed this release; everything else carries over

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  const keys = await caches.keys();
  const old = keys.filter(k => k.startsWith('deepspace-pad-') && k !== CACHE);
  const next = await caches.open(CACHE);
  for (const k of old) {
    const src = await caches.open(k);
    for (const req of await src.keys()) {
      const path = new URL(req.url).pathname;
      if (STALE.test(path) || path === '/' || path.endsWith('/index.html')) continue;
      try { const res = await src.match(req); if (res && res.ok) await next.put(req, res); } catch {}
    }
    await caches.delete(k);
  }
  await self.clients.claim();
  if (old.length) for (const c of await self.clients.matchAll({ type: 'window' })) { try { await c.navigate(c.url); } catch {} }
})()));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    // ?lite=1: cut the Megascans site; the game falls back to bundled/procedural surfaces.
    if (url.hostname === 'dp-assets.eray.top') {
      e.respondWith((async () => {
        const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        const lite = wins.some(c => { try { return new URL(c.url).searchParams.has('lite'); } catch { return false; } });
        return lite ? Response.error() : fetch(req);
      })());
    }
    return;
  }
  if (req.mode === 'navigate' || url.pathname === '/' || url.pathname.endsWith('/index.html')) {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok) (await caches.open(CACHE)).put(req, res.clone()).catch(() => {});
        return res;
      } catch { return (await caches.match(req)) || Response.error(); }
    })());
    return;
  }
  if (AUDIO.test(url.pathname) || !STATIC.test(url.pathname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreVary: true });
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone()).catch(() => {});
    return res;
  })());
});
