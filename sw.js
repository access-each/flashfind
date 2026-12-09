/* Flash Find — service worker (offline-first).
   Update the version number below whenever you upload a new index.html,
   so installed apps pick up the new version on their next launch. */
const VERSION = 'flash-find-v62-1';
const CORE = [
  './', './index.html', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './maskable-512.png',
  './apple-touch-icon.png', './favicon-32.png'
];
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Hind+Siliguri:wght@400;500;600;700&display=swap';
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', function (e) {
  e.waitUntil((async function () {
    const c = await caches.open(VERSION);
    await c.addAll(CORE);
    /* Best effort: store the web fonts too, so they also work offline. */
    try {
      const r = await fetch(FONT_CSS);
      if (r.ok) {
        const css = await r.clone().text();
        await c.put(FONT_CSS, r);
        const urls = Array.from(new Set(css.match(/https:\/\/fonts\.gstatic\.com[^)'"\s]+/g) || []));
        await Promise.all(urls.map(function (u) {
          return fetch(u).then(function (x) { return x.ok ? c.put(u, x) : null; }).catch(function () { });
        }));
      }
    } catch (err) { }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function (e) {
  e.waitUntil((async function () {
    const keys = await caches.keys();
    await Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
    await self.clients.claim();
  })());
});

async function refresh(req, cache) {
  try {
    const r = await fetch(req, { cache: 'no-cache' });
    if (r && r.ok) await cache.put(req, r.clone());
    return r;
  } catch (err) { return null; }
}

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  /* Page loads: serve the cached app instantly (works offline), refresh it in the background. */
  if (req.mode === 'navigate') {
    e.respondWith((async function () {
      const cache = await caches.open(VERSION);
      const hit = (await cache.match('./index.html')) || (await cache.match('./'));
      if (hit) { e.waitUntil(refresh('./index.html', cache)); return hit; }
      try { return await fetch(req); } catch (err) { return new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } }); }
    })());
    return;
  }

  /* Same-origin files: cache first, update in the background. */
  if (url.origin === self.location.origin) {
    e.respondWith((async function () {
      const cache = await caches.open(VERSION);
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) { e.waitUntil(refresh(req, cache)); return hit; }
      const r = await refresh(req, cache);
      return r || new Response('', { status: 504 });
    })());
    return;
  }

  /* Google Fonts: cache first, fill the cache whenever online. */
  if (FONT_HOSTS.indexOf(url.hostname) >= 0) {
    e.respondWith((async function () {
      const cache = await caches.open(VERSION);
      const hit = await cache.match(req);
      if (hit) return hit;
      try {
        const r = await fetch(req);
        if (r && (r.ok || r.type === 'opaque')) await cache.put(req, r.clone());
        return r;
      } catch (err) { return new Response('', { status: 504 }); }
    })());
  }
});
