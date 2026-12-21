/* Buscador de oro: guarda la app y los mapas ya vistos para usarlos sin internet */
const APP = 'oro-app-v2';
const TILES = 'oro-tiles-v1';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== APP && k !== TILES).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);

  // Mapa de calles: primero lo guardado, si no hay se pide a internet y se guarda
  if (u.hostname === 'tile.openstreetmap.org') {
    e.respondWith(
      caches.open(TILES).then(async c => {
        const hit = await c.match(req);
        if (hit) return hit;
        try {
          const r = await fetch(req);
          if (r.ok) c.put(req, r.clone());
          return r;
        } catch (err) {
          return new Response('', { status: 504 });
        }
      })
    );
    return;
  }

  // La app: responde al instante con lo guardado y se actualiza por detrás
  if (u.origin === self.location.origin) {
    e.respondWith(
      caches.open(APP).then(async c => {
        const hit = await c.match(req, { ignoreSearch: true });
        const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => null);
        if (hit) return hit;
        const r = await net;
        return r || (await c.match('index.html')) || new Response('Sin conexión', { status: 503 });
      })
    );
  }
});
