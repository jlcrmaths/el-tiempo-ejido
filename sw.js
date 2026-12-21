// Service worker: funciona sin conexión y revisa avisos en segundo plano (Android, app instalada).
importScripts('alerts.js');
const VERSION = '2026-12-21.11';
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
    WX.getJSON(WX.forecastUrl(cfg.lat, cfg.lon, cfg.model)),
    WX.getJSON(WX.marineUrl(36.68, -2.80)).catch(() => null)
  ]);
  const air = await WX.getJSON(WX.airUrl(cfg.lat, cfg.lon)).catch(() => null);
  const off = await WX.fetchOfficial();
  const list = off && off.length ? off : WX.computeAlerts(f, m, air);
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
// Si algún proveedor prevé lluvia ahora, pregunta si llueve de verdad (una vez cada 3 horas como mucho).
async function askRain() {
  let cfg = { lat: 36.7763, lon: -2.8142, name: 'El Ejido', id: 'ejido' };
  try { const r = await (await caches.open('cfg')).match('cfg.json'); if (r) cfg = await r.json(); } catch (e) {}
  const c = await caches.open('cfg');
  let last = 0;
  try { const r = await c.match('lastask.json'); if (r) last = (await r.json()).at || 0; } catch (e) {}
  if (Date.now() - last < 3 * 3600e3) return;
  const { now } = await WX.rainNowByModel(cfg.lat, cfg.lon);
  const wet = Object.values(now).some(v => v != null && v >= 0.1);
  if (!wet) return;
  await c.put('lastask.json', new Response(JSON.stringify({ at: Date.now() })));
  await self.registration.showNotification(`¿Está lloviendo ahora en ${cfg.name}?`, {
    body: 'Algún proveedor prevé lluvia ahora. Tu respuesta sirve para ver cuál acierta más.',
    icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'llueve',
    actions: [{ action: 'si', title: 'Sí, llueve' }, { action: 'no', title: 'No llueve' }],
    data: { preds: now, place: cfg.id || cfg.name, at: WX.localHourKey() }
  });
}
// Resumen de la mañana: Android despierta la app cuando quiere, así que se manda en la primera
// revisión a partir de la hora elegida (y nunca después de las 13:00 ni dos veces el mismo día).
async function morningSummary() {
  const c = await caches.open('cfg');
  let cfg = null;
  try { const r = await c.match('cfg.json'); if (r) cfg = await r.json(); } catch (e) {}
  if (!cfg || !cfg.morning) return;
  const now = new Date(), today = WX.localHourKey(now).slice(0, 10);
  if (now.getHours() < +cfg.morning || now.getHours() >= 13) return;
  let last = '';
  try { const r = await c.match('morning.json'); if (r) last = (await r.json()).day; } catch (e) {}
  if (last === today) return;
  const f = await WX.getJSON(WX.forecastUrl(cfg.lat, cfg.lon, cfg.model));
  await c.put('morning.json', new Response(JSON.stringify({ day: today })));
  await self.registration.showNotification('Buenos días', { body: WX.summary(f, cfg.name), icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'resumen' });
}
async function nearRain() {
  const c = await caches.open('cfg');
  let cfg = null;
  try { const r = await c.match('cfg.json'); if (r) cfg = await r.json(); } catch (e) {}
  if (!cfg || !cfg.radius) return;
  let last = 0;
  try { const r = await c.match('near.json'); if (r) last = (await r.json()).at || 0; } catch (e) {}
  if (Date.now() - last < 60 * 60e3) return;
  const n = await WX.rainNear(cfg.lat, cfg.lon);
  if (n.km == null || n.km > +cfg.radius) return;
  await c.put('near.json', new Response(JSON.stringify({ at: Date.now() })));
  await self.registration.showNotification(`Lluvia a menos de ${cfg.radius} km de ${cfg.name}`, { body: WX.nearText(n, +cfg.radius), icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'cerca' });
}
self.addEventListener('periodicsync', e => {
  if (e.tag === 'avisos') e.waitUntil(Promise.all([checkAlerts().catch(() => {}), askRain().catch(() => {}), morningSummary().catch(() => {}), nearRain().catch(() => {})]));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const d = e.notification.data;
  if (d && d.preds && (e.action === 'si' || e.action === 'no')) {
    e.waitUntil(WX.addVote({ at: d.at, place: d.place, rain: e.action === 'si', preds: d.preds }));
    return;
  }
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});
