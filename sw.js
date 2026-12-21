// Service worker: funciona sin conexión y revisa avisos en segundo plano (Android, app instalada).
importScripts('alerts.js');
const VERSION = '2026-12-21.3';
const SHELL = 'shell-' + VERSION;
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'alerts.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('shell-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const own = u.origin === location.origin;
  const lib = /unpkg\.com|fonts\.(googleapis|gstatic)\.com/.test(u.host);
  if (!own && !lib) return; // datos del tiempo y mapas: siempre a la red
  // Archivos de la app: primero la red (así llegan los cambios) y, sin conexión, la copia guardada.
  e.respondWith(caches.open(SHELL).then(async c => {
    try {
      const r = await fetch(e.request, own ? { cache: 'no-cache' } : undefined);
      if (r.ok || r.type === 'opaque') c.put(e.request, r.clone());
      return r;
    } catch (err) {
      return (await c.match(e.request, { ignoreSearch: own })) || Response.error();
    }
  }));
});

async function checkAlerts() {
  let cfg = { lat: 36.7763, lon: -2.8142, name: 'El Ejido' };
  try { const r = await (await caches.open('cfg')).match('cfg.json'); if (r) cfg = await r.json(); } catch (e) {}
  const [f, m] = await Promise.all([
    WX.getJSON(WX.forecastUrl(cfg.lat, cfg.lon)),
    WX.getJSON(WX.marineUrl(36.68, -2.80)).catch(() => null)
  ]);
  const off = await WX.fetchOfficial();
  const list = off && off.length ? off : WX.computeAlerts(f, m);
  const c = await caches.open('cfg');
  let seen = {};
  try { const r = await c.match('seen.json'); if (r) seen = await r.json(); } catch (e) {}
  for (const a of list) {
    const key = a.kind + '|' + a.level + '|' + String(a.when).slice(0, 10);
    if (seen[key]) continue;
    seen[key] = Date.now();
    await self.registration.showNotification(`Aviso ${a.levelName.toLowerCase()}: ${a.title}`, { body: `${cfg.name}: ${a.text}`, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: key });
  }
  await c.put('seen.json', new Response(JSON.stringify(seen)));
}
self.addEventListener('message', e => {
  if (e.data === 'skip') self.skipWaiting();
  if (e.data === 'version' && e.ports[0]) e.ports[0].postMessage(VERSION);
});
self.addEventListener('periodicsync', e => { if (e.tag === 'avisos') e.waitUntil(checkAlerts().catch(() => {})); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});
