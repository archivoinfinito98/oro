/* Buscador de oro v4.1: la app busca primero la versión nueva; sin internet usa la copia guardada.
   Los distritos se guardan al usarlos por primera vez. */
const APP = 'oro-app-v11';
const DIST = 'oro-distritos-v1';
const TILES = 'oro-tiles-v1';
const SHELL = ['./', 'index.html', 'distritos.js', 'mejores.js', 'arroyos60.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== APP && k !== TILES && k !== DIST).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function withTimeout(p, ms) {
  return new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), ms); p.then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); }); });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);

  // Mapa de calles: primero lo guardado; si no hay, internet y se guarda
  if (u.hostname === 'tile.openstreetmap.org' || u.hostname === 's3.amazonaws.com') {
    e.respondWith(
      caches.open(TILES).then(async c => {
        const hit = await c.match(req);
        if (hit) return hit;
        try { const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r; }
        catch (err) { return new Response('', { status: 504 }); }
      })
    );
    return;
  }

  // Distritos (d<id>/relieve.js, sombra.jpg, alteracion.*) y la explicación por celda: se guardan la
  // primera vez que se usan y después se sirven de la copia guardada (no cambian entre versiones)
  if (u.origin === self.location.origin && (/\/d\d+\//.test(u.pathname) || /\/explain\.js$/.test(u.pathname))) {
    e.respondWith(
      caches.open(DIST).then(async c => {
        const hit = await c.match(req, { ignoreSearch: true });
        if (hit) return hit;
        try { const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r; }
        catch (err) { return new Response('', { status: 504 }); }
      })
    );
    return;
  }

  // La app: primero internet (4 s), si no responde se usa la copia guardada
  if (u.origin === self.location.origin) {
    e.respondWith(
      caches.open(APP).then(async c => {
        try {
          const r = await withTimeout(fetch(req, { cache: 'no-cache' }), 4000);
          if (r && r.ok) { c.put(req, r.clone()); return r; }
          throw new Error('bad');
        } catch (err) {
          const hit = await c.match(req, { ignoreSearch: true });
          return hit || (await c.match('index.html')) || new Response('Sin conexión', { status: 503 });
        }
      })
    );
  }
});
