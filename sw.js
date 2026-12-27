/* Buscador de oro v6.4: la app busca primero la versión nueva; sin internet usa la copia guardada.
   El cascarón y el núcleo de Baja California se guardan al instalar; el núcleo de las otras regiones
   (r/<id>/data.js, distritos.js, mejores.js, arroyos60.js, historia.js) se guarda al usarlo por primera vez (red primero).
   Los distritos (r/<id>/d<n>/…: relieve, sombra, alteración) y explain.js: copia guardada primero. Si cambian, build.py les pone otro
   ?v=… y se bajan de nuevo; sin señal sirve la copia vieja. trabajos.js y claims.js: primero la red.
   Al actualizar la app, las regiones ya descargadas pasan a la copia nueva: no se pierden aunque no haya señal.
   Regiones en otro servidor: build.py mete aquí sus direcciones ("base" de regiones.js) en BASES; esas URLs se tratan
   igual que r/<id>/ (los scripts llegan "opacos" y también se guardan; las imágenes se piden con CORS). */
const APP = 'oro-app-v27';
const DIST = 'oro-regiones-v1';
const TILES = 'oro-tiles-v1';
const BASES = [];
const SHELL = ['./', 'index.html', 'regiones.js', 'r/bc/distritos.js', 'r/bc/mejores.js', 'r/bc/arroyos60.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png'];
const OPCIONALES = ['foto_roca.js', 'foto_roca.css', 'cobertura_total.js', 'cobertura_total.css', 'campo.js', 'campo.css', 'salida.js', 'salida.css', 'acceso.js', 'acceso.css', 'r/bc/acceso.js'];   // si no están, la instalación no falla

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL).then(() => Promise.all(OPCIONALES.map(f => c.add(f).catch(() => {}))))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(async ks => {
        const n = await caches.open(APP);
        for (const k of ks.filter(k => /^oro-app-/.test(k) && k !== APP)) {
          const v = await caches.open(k);
          for (const q of await v.keys()) if (/\/r\//.test(q.url) && !(await n.match(q))) { const x = await v.match(q); if (x) await n.put(q, x); }
        }
        return Promise.all(ks.filter(k => k !== APP && k !== TILES && k !== DIST).map(k => caches.delete(k)));
      })
      .then(() => self.clients.claim())
  );
});

function withTimeout(p, ms) {
  return new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), ms); p.then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); }); });
}
function good(r) { return !!r && (r.ok || r.type === 'opaque'); }
/* ruta "virtual" de una petición: /r/<id>/... para lo propio y para las regiones alojadas en otro servidor */
function regionPath(u) {
  if (u.origin === self.location.origin) return u.pathname;
  for (const b of BASES) if (u.href.indexOf(b) === 0) return '/r/x/' + u.href.slice(b.length);
  return null;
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

  const path = regionPath(u);
  if (path == null) return;   // Open-Meteo y demás: sin service worker (la app guarda la lluvia en localStorage)

  // Límites de claims/concesiones: cambian con cada consulta al registro, así que van primero a la red; sin señal, la copia guardada
  if (/\/r\/[^/]+\/d\d+\/(claims|trabajos)\.js$/.test(path)) {
    e.respondWith(
      caches.open(DIST).then(async c => {
        try { const r = await withTimeout(fetch(req), 6000); if (good(r)) { c.put(req, r.clone()); return r; } } catch (err) {}
        const hit = await c.match(req, { ignoreSearch: true });
        if (hit) return hit;
        try { return await fetch(req); } catch (err) { return new Response('', { status: 504 }); }
      })
    );
    return;
  }

  // Distritos (r/<región>/d<id>/relieve.js, sombra.jpg, alteracion.*, trabajos.js) y la explicación por celda: se guardan la
  // primera vez que se usan y después se sirven de la copia guardada (no cambian entre versiones)
  if (/\/r\/[^/]+\/d\d+\//.test(path) || /\/r\/[^/]+\/explain\.js$/.test(path)) {
    e.respondWith(
      caches.open(DIST).then(async c => {
        const hit = await c.match(req);
        if (hit) return hit;
        try { const r = await fetch(req); if (good(r)) { if (u.search) await c.delete(req, { ignoreSearch: true }); await c.put(req, r.clone()); } return r; }
        catch (err) { return (await c.match(req, { ignoreSearch: true })) || new Response('', { status: 504 }); }
      })
    );
    return;
  }

  // La app y el núcleo de cada región (también historia.js): primero internet (4 s), si no responde se usa la copia guardada
  e.respondWith(
    caches.open(APP).then(async c => {
      const net = fetch(req, { cache: 'no-cache' });
      try {
        const r = await withTimeout(net, 4000);
        if (good(r)) { await c.put(req, r.clone()); return r; }
        throw new Error('bad');
      } catch (err) {
        const hit = await c.match(req, { ignoreSearch: true });
        if (hit) return hit;
        if (/\/r\//.test(path)) {   // señal lenta y sin copia guardada: se espera lo que haga falta
          try { const r = await net; if (good(r)) { await c.put(req, r.clone()); return r; } } catch (e2) {}
          return new Response('', { status: 504 });
        }
        return (await c.match('index.html')) || new Response('Sin conexión', { status: 503 });
      }
    })
  );
});
