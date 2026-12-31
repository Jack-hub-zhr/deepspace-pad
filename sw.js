// [deepspace-pad] Disk cache for static files.
// Render serves everything with max-age=0, so without this every visit
// revalidates hundreds of files over the network. Cache-first here makes
// the second visit load from disk. Bump CACHE when the fork updates.
// Disable with ?nosw=1 (also unregisters).
const CACHE = 'deepspace-pad-v1';
const STATIC = /\.(js|mjs|css|png|jpe?g|svg|webp|ktx2|bin|wasm|woff2?|json|glb|gltf|dat|hdr|exr)$/i;
const AUDIO = /\.(mp3|ogg|m4a|wav)$/i; // lazy radio streams: leave to the browser

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) {
    if (k.startsWith('deepspace-pad-') && k !== CACHE) await caches.delete(k);
  }
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.headers.has('range')) return;            // audio streaming passes through
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    // [lite] ?lite=1 on the page (8 GB iPads): cut the Megascans site so the
    // game falls back to its bundled/procedural surfaces — less RAM, less to
    // download. Any window in lite mode covers worker fetches too.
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
      } catch {
        return (await caches.match(req)) || Response.error();
      }
    })());
    return;
  }

  if (AUDIO.test(url.pathname) || !STATIC.test(url.pathname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreVary: true });
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone()).catch(() => {}); // quota full: keep playing, uncached
    return res;
  })());
});
