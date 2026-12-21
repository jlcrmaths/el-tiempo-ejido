let aemetTimer = null, userPaused = false; // animación del radar de AEMET
{
const BASE_PLACES = [
  { id: 'ejido', name: 'El Ejido', lat: 36.7763, lon: -2.8142 },
  { id: 'almerimar', name: 'Almerimar', lat: 36.6990, lon: -2.7960 },
  { id: 'santamaria', name: 'Santa María del Águila', lat: 36.7930, lon: -2.8070 },
  { id: 'balerma', name: 'Balerma', lat: 36.7290, lon: -2.8880 },
  { id: 'mojonera', name: 'La Mojonera', lat: 36.7870, lon: -2.7030 },
  { id: 'vicar', name: 'Vícar', lat: 36.8310, lon: -2.6420 },
  { id: 'roquetas', name: 'Roquetas de Mar', lat: 36.7640, lon: -2.6150 },
  { id: 'adra', name: 'Adra', lat: 36.7480, lon: -3.0200 },
  { id: 'dalias', name: 'Dalías', lat: 36.8210, lon: -2.8710 },
  { id: 'berja', name: 'Berja', lat: 36.8470, lon: -2.9480 },
  { id: 'almeria', name: 'Almería', lat: 36.8340, lon: -2.4640 },
  { id: 'benahadux', name: 'Benahadux', lat: 36.9260, lon: -2.4590 },
  { id: 'ugijar', name: 'Ugíjar', lat: 36.9610, lon: -3.0550 }
];
const DEFAULT_SHOWN = ['ejido', 'almerimar', 'roquetas', 'adra', 'almeria'];
// Ubicaciones editables: las de serie menos las quitadas, más las añadidas por la persona.
const buildPlaces = () => [...BASE_PLACES.filter(p => !store.get('removedPlaces', []).includes(p.id)), ...store.get('myPlaces', [])];
// Playas del Poniente por zonas (puntos en el mar, frente a cada playa).
const SEA_POINTS = [
  { id: 'balerma', zone: 'El Ejido', name: 'Balerma', lat: 36.715, lon: -2.885 },
  { id: 'guardias', zone: 'El Ejido', name: 'Guardias Viejas', lat: 36.695, lon: -2.835 },
  { id: 'almerimar', zone: 'El Ejido', name: 'Almerimar', lat: 36.685, lon: -2.795 },
  { id: 'entinas', zone: 'El Ejido', name: 'Punta Entinas', lat: 36.680, lon: -2.720 },
  { id: 'roquetas', zone: 'Roquetas de Mar', name: 'Roquetas (Urbanización)', lat: 36.745, lon: -2.600 },
  { id: 'aguadulce', zone: 'Roquetas de Mar', name: 'Aguadulce', lat: 36.805, lon: -2.565 },
  { id: 'adra', zone: 'Adra', name: 'Adra', lat: 36.735, lon: -3.020 }
];
const DEFAULT_BEACHES = ['balerma', 'guardias', 'almerimar', 'roquetas'];

const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
let PLACES = buildPlaces();
let beachSel = store.get('beaches', DEFAULT_BEACHES), seas = [];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- Iconos ---------- */
const SUN = '<circle cx="32" cy="32" r="12" fill="#ffc23d"/><g stroke="#ffc23d" stroke-width="4" stroke-linecap="round"><path d="M32 6v7M32 51v7M6 32h7M51 32h7M13.6 13.6l5 5M45.4 45.4l5 5M13.6 50.4l5-5M45.4 18.6l5-5"/></g>';
const MOON = '<path d="M40 10a20 20 0 1 0 14 34A17 17 0 0 1 40 10z" fill="#e9eefb"/>';
const CLOUD = (c = '#f4f7fb', s = '#c9d4df') => `<path d="M20 50h28a11 11 0 0 0 0-22 15 15 0 0 0-29-3A12 12 0 0 0 20 50z" fill="${c}" stroke="${s}" stroke-width="1.5"/>`;
const DROPS = '<g stroke="#2f8be0" stroke-width="3.5" stroke-linecap="round"><path d="M24 54l-3 7M34 54l-3 7M44 54l-3 7"/></g>';
const DRIZ = '<g fill="#2f8be0"><circle cx="24" cy="57" r="2.2"/><circle cx="34" cy="59" r="2.2"/><circle cx="44" cy="57" r="2.2"/></g>';
const BOLT = '<path d="M34 46l-8 12h7l-3 9 10-13h-7l4-8z" fill="#ffc23d" stroke="#e09a00" stroke-width="1"/>';
const SNOW = '<g fill="#a9d4ff"><circle cx="24" cy="57" r="3"/><circle cx="34" cy="60" r="3"/><circle cx="44" cy="57" r="3"/></g>';
const FOG = '<g stroke="#c9d4df" stroke-width="4" stroke-linecap="round"><path d="M14 52h36M20 59h30"/></g>';
const svg = inner => `<svg viewBox="0 0 64 64" aria-hidden="true">${inner}</svg>`;
function icon(code, day = 1) {
  const orb = day ? '<g transform="translate(-8 -8) scale(.8)">' + SUN + '</g>' : '<g transform="translate(-6 -6) scale(.8)">' + MOON + '</g>';
  if (code === 0) return svg(day ? SUN : MOON);
  if (code === 1 || code === 2) return svg(orb + CLOUD());
  if (code === 3) return svg('<g transform="translate(-6 -10)">' + CLOUD('#dfe6ee') + '</g>' + CLOUD());
  if (code === 45 || code === 48) return svg(CLOUD() + FOG);
  if (code >= 51 && code <= 57) return svg('<g transform="translate(0 -6)">' + CLOUD() + '</g>' + DRIZ);
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return svg((code >= 80 ? orb : '') + '<g transform="translate(0 -6)">' + CLOUD('#e3e9f0') + '</g>' + DROPS);
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return svg('<g transform="translate(0 -6)">' + CLOUD() + '</g>' + SNOW);
  if (code >= 95) return svg('<g transform="translate(0 -8)">' + CLOUD('#b9c4d0', '#8e9bab') + '</g>' + BOLT);
  return svg(CLOUD());
}
const DESC = {
  0: 'Despejado', 1: 'Casi despejado', 2: 'Intervalos nubosos', 3: 'Nublado', 45: 'Niebla', 48: 'Niebla con escarcha',
  51: 'Llovizna débil', 53: 'Llovizna', 55: 'Llovizna intensa', 56: 'Llovizna helada', 57: 'Llovizna helada intensa',
  61: 'Lluvia débil', 63: 'Lluvia', 65: 'Lluvia intensa', 66: 'Lluvia helada', 67: 'Lluvia helada intensa',
  71: 'Nieve débil', 73: 'Nieve', 75: 'Nieve intensa', 77: 'Granizo fino', 80: 'Chubascos débiles', 81: 'Chubascos',
  82: 'Chubascos fuertes', 85: 'Chubascos de nieve', 86: 'Chubascos de nieve fuertes', 95: 'Tormenta', 96: 'Tormenta con granizo', 99: 'Tormenta fuerte con granizo'
};
function sky(code, day) {
  if (code >= 95) return 'sky-storm';
  if (code >= 51) return 'sky-rain';
  if (code >= 3) return day ? 'sky-cloud-day' : 'sky-cloud-night';
  return day ? 'sky-clear-day' : 'sky-clear-night';
}
function windName(deg) {
  if (deg == null) return '';
  if (deg >= 225 && deg <= 315) return 'Poniente';
  if (deg >= 45 && deg <= 135) return 'Levante';
  return ['Norte', 'Nordeste', 'Este', 'Sudeste', 'Sur', 'Suroeste', 'Oeste', 'Noroeste'][Math.round(deg / 45) % 8];
}
const arrow = deg => `<span style="display:inline-block;transform:rotate(${deg + 180}deg)">↑</span>`;
const fmtTime = iso => iso ? iso.slice(11, 16) : '--';
const r0 = v => v == null ? '--' : Math.round(v);

/* ---------- Estado ---------- */
let place = PLACES.find(p => p.id === store.get('place', 'ejido')) || store.get('customPlace', null) || PLACES[0];
let data = null, marine = null, air = null, map, pins = {}, radarLayers = [], frames = [], frameIdx = 0, playing = null;

function fillSelect() {
  const sel = $('loc');
  const opts = PLACES.map(p => `<option value="${p.id}">${esc(p.name)}</option>`);
  if (place.id === 'gps') opts.unshift(`<option value="gps">${esc(place.name)}</option>`);
  opts.push('<option value="__edit">✎ Editar ubicaciones…</option>');
  sel.innerHTML = opts.join('');
  sel.value = place.id;
}

/* ---------- Pintado ---------- */
function renderNow(f) {
  const c = f.current, d = f.daily;
  $('hero').className = sky(c.weather_code, c.is_day);
  $('nowIcon').innerHTML = icon(c.weather_code, c.is_day);
  $('nowTemp').textContent = r0(c.temperature_2m);
  $('nowDesc').textContent = DESC[c.weather_code] || '';
  $('nowRange').textContent = `Máx. ${r0(d.temperature_2m_max[0])}° · Mín. ${r0(d.temperature_2m_min[0])}° · Lluvia ${r0(d.precipitation_probability_max[0])}%`;
  $('fFeel').textContent = r0(c.apparent_temperature) + '°';
  $('fWind').innerHTML = `${arrow(c.wind_direction_10m)} ${r0(c.wind_speed_10m)} km/h <small>${esc(windName(c.wind_direction_10m))}</small>`;
  $('fGust').textContent = r0(c.wind_gusts_10m) + ' km/h';
  $('fHum').textContent = r0(c.relative_humidity_2m) + '%';
  $('fPres').textContent = r0(c.pressure_msl) + ' hPa';
  const nowH = hourIndex(f);
  $('fUv').textContent = nowH >= 0 ? `${r0(f.hourly.uv_index[nowH])} (máx. ${r0(d.uv_index_max[0])})` : r0(d.uv_index_max[0]);
  $('fRise').textContent = fmtTime(d.sunrise[0]);
  $('fSet').textContent = fmtTime(d.sunset[0]);
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = c.is_day ? (c.weather_code >= 51 ? '#28394b' : c.weather_code >= 3 ? '#4d6378' : '#0f6fc4') : '#08142b';
}
function hourIndex(f) {
  const now = new Date(); const key = localIso(now).slice(0, 13);
  return f.hourly.time.findIndex(t => t.slice(0, 13) === key);
}
function localIso(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function renderHours(f) {
  const H = f.hourly; let start = hourIndex(f); if (start < 0) start = 0;
  const cells = [];
  for (let i = start; i < Math.min(start + 48, H.time.length); i++) {
    const t = H.time[i], h = t.slice(11, 13);
    if (h === '00' && i !== start) cells.push(`<div class="daysep">${esc(WX.dayLabel(t))}</div>`);
    const p = H.precipitation_probability[i] ?? 0;
    cells.push(`<div class="hour${i === start ? ' day0' : ''}">
      <span class="h">${i === start ? 'Ahora' : h + ':00'}</span>${icon(H.weather_code[i], H.is_day[i])}
      <span class="t">${r0(H.temperature_2m[i])}°</span>
      <span class="pb" title="Probabilidad de lluvia"><i style="height:${p}%"></i></span>
      <span class="p">${p >= 10 ? p + '%' : ''}</span>
      <span class="w">${arrow(H.wind_direction_10m[i])} ${r0(H.wind_speed_10m[i])}</span></div>`);
  }
  $('hours').innerHTML = cells.join('');
  $('hoursWrap').scrollLeft = 0;
}
function renderDays(f) {
  const D = f.daily;
  const lo = Math.min(...D.temperature_2m_min), hi = Math.max(...D.temperature_2m_max), span = Math.max(1, hi - lo);
  $('days').innerHTML = D.time.map((t, i) => {
    const a = (D.temperature_2m_min[i] - lo) / span * 100, b = (D.temperature_2m_max[i] - lo) / span * 100;
    const name = i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : new Date(t + 'T12:00').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' });
    const rain = D.precipitation_sum[i] >= 0.5 ? `${D.precipitation_sum[i].toFixed(1)} mm · ` : '';
    return `<div class="day"><span class="n">${esc(name)}</span>${icon(D.weather_code[i], 1)}
      <span class="p">${D.precipitation_probability_max[i] >= 10 ? D.precipitation_probability_max[i] + '%' : ''}</span>
      <span class="lo">${r0(D.temperature_2m_min[i])}°</span>
      <span class="bar"><i style="left:${a}%;right:${100 - b}%"></i></span>
      <span class="hi">${r0(D.temperature_2m_max[i])}°</span>
      <span class="x">${esc(DESC[D.weather_code[i]] || '')} · ${rain}rachas ${r0(D.wind_gusts_10m_max[i])} km/h ${esc(windName(D.wind_direction_10m_dominant[i]))}</span></div>`;
  }).join('');
}
const seaState = h => h < 0.1 ? 'Calma' : h < 0.5 ? 'Rizada' : h < 1.25 ? 'Marejadilla' : h < 2.5 ? 'Marejada' : h < 4 ? 'Fuerte marejada' : 'Mar gruesa';
function renderSea(list) {
  const gust = data ? data.current.wind_gusts_10m : 0, warm = data ? data.daily.temperature_2m_max[0] : 0;
  let zone = '';
  $('sea').innerHTML = SEA_POINTS.map((sp, k) => [sp, list[k]]).filter(([sp]) => beachSel.includes(sp.id)).map(([sp, m]) => {
    const name = sp.name, head = sp.zone !== zone ? `<h3 class="zone">${esc(zone = sp.zone)}</h3>` : '';
    if (!m || !m.current) return head + `<div class="beach"><h3>${esc(name)}</h3><p class="note">Sin datos del mar ahora mismo.</p></div>`;
    const c = m.current, h = c.wave_height ?? 0;
    // Próximas 12 horas: la ola más alta.
    const now = Date.now(), next = m.hourly ? m.hourly.wave_height.filter((v, i) => { const t = new Date(m.hourly.time[i]).getTime(); return v != null && t >= now - 36e5 && t <= now + 12 * 36e5; }) : [];
    const max12 = next.length ? Math.max(...next) : h;
    const beach = h >= 1.25 || gust >= 45 ? ['ko', 'Playa no recomendable'] : h >= 0.5 ? ['', 'Playa con oleaje'] : gust >= 30 ? ['', 'Playa con viento'] : warm >= 22 ? ['ok', 'Buen día de playa'] : ['ok', 'Mar tranquila para pasear'];
    const fish = gust >= 35 ? ['ko', 'Pesca: demasiado viento'] : h > 1.2 ? ['ko', 'Pesca: mar demasiado movida'] : h < 0.2 ? ['', 'Pesca: mar muy quieta'] : ['ok', 'Buena para pescar desde la orilla'];
    return head + `<div class="beach"><h3>${esc(name)}</h3>
      <div class="nums"><div><span>Agua</span><b>${r0(c.sea_surface_temperature)}°</b></div><div><span>Olas</span><b>${h.toFixed(1).replace('.', ',')} m</b></div><div><span>Máx. 12 h</span><b>${max12.toFixed(1).replace('.', ',')} m</b></div></div>
      <p class="note" style="margin-top:6px">${esc(seaState(h))} · olas del ${esc(windName(c.wave_direction))} · periodo ${r0(c.wave_period)} s</p>
      <div class="tags"><span class="tag ${beach[0]}">${esc(beach[1])}</span><span class="tag ${fish[0]}">${esc(fish[1])}</span>${data && data.daily.uv_index_max[0] >= 6 ? `<span class="tag ko">UV ${r0(data.daily.uv_index_max[0])}: protégete</span>` : ''}</div></div>`;
  }).join('') || '<p class="note">Elige alguna playa en «Playas».</p>';
}
function renderWind(f) {
  const c = f.current, H = f.hourly; let i0 = hourIndex(f); if (i0 < 0) i0 = 0;
  const kind = d => { const n = windName(d); return n === 'Poniente' ? 'p' : n === 'Levante' ? 'l' : ''; };
  const slots = [];
  for (let i = i0; i < Math.min(i0 + 24, H.time.length); i += 3) slots.push(i);
  // ¿Cambia el viento en las próximas 24 h?
  const nowName = windName(c.wind_direction_10m);
  const change = slots.map(i => ({ i, n: windName(H.wind_direction_10m[i]) })).find(x => x.n !== nowName && (x.n === 'Poniente' || x.n === 'Levante'));
  const tip = change ? `Entra ${change.n} ${WX.dayLabel(H.time[change.i]) === 'hoy' ? 'hacia las' : WX.dayLabel(H.time[change.i]) + ' hacia las'} ${H.time[change.i].slice(11, 16)}.` : `${nowName} durante las próximas 24 horas.`;
  $('wind').innerHTML = `<div class="big"><span class="arr" aria-hidden="true">${arrow(c.wind_direction_10m)}</span>${esc(nowName)}</div>
    <p>${r0(c.wind_speed_10m)} km/h, rachas de ${r0(c.wind_gusts_10m)} km/h. ${esc(tip)}</p>
    <div class="wline">${slots.map(i => `<div class="${kind(H.wind_direction_10m[i])}"><b>${H.time[i].slice(11, 13)}h</b>${esc(windName(H.wind_direction_10m[i]).slice(0, 3))}.<br>${r0(H.wind_speed_10m[i])}</div>`).join('')}</div>`;
}
function renderAir(a) {
  if (!a || !a.current) { $('air').innerHTML = '<p class="note">Sin datos de la calidad del aire ahora mismo.</p>'; return; }
  const c = a.current, now = Date.now();
  const pts = a.hourly.time.map((t, i) => ({ t, v: a.hourly.dust[i] })).filter(p => { const ms = new Date(p.t).getTime(); return p.v != null && ms >= now - 36e5 && ms <= now + 48 * 36e5; }).filter((p, i) => i % 2 === 0);
  const mx = Math.max(100, ...pts.map(p => p.v)), peak = pts.reduce((b, p) => (p.v > (b?.v ?? -1) ? p : b), null);
  $('air').innerHTML = `<div class="airtop">
      <div><span>Calidad del aire</span><b>${esc(WX.aqiWord(c.european_aqi))}</b><small>Índice europeo ${r0(c.european_aqi)} · PM10 ${r0(c.pm10)} · PM2,5 ${r0(c.pm2_5)} µg/m³</small></div>
      <div><span>Polvo sahariano ahora</span><b>${esc(WX.dustWord(c.dust))}</b><small>${r0(c.dust)} µg/m³${peak ? ` · máx. 48 h: ${r0(peak.v)} ${esc(WX.dayLabel(peak.t))} ${peak.t.slice(11, 16)}` : ''}</small></div></div>
    <div class="dust" role="img" aria-label="Polvo previsto en las próximas 48 horas">${pts.map(p => `<i style="height:${Math.max(4, p.v / mx * 100)}%" title="${esc(p.t.slice(11, 16))}: ${r0(p.v)} µg/m³"></i>`).join('')}</div>
    <div class="dustlbl"><span>Ahora</span><span>Polvo en el aire, próximas 48 h</span><span>+48 h</span></div>`;
}
let lastAlerts = [];
function renderAlerts(list, official) {
  lastAlerts = list;
  const box = $('alertList');
  if (!list.length) {
    box.innerHTML = `<div class="calm"><i></i><div><b>Sin avisos</b><br><span class="note" style="margin:0">${official ? 'AEMET no tiene avisos activos para el Poniente almeriense.' : 'No se esperan fenómenos adversos en los próximos 3 días.'}</span></div></div>`;
    return;
  }
  box.innerHTML = list.map(a => `<div class="alert ${a.level}"><span class="lvl">${esc(a.levelName)}</span>
    <div><h3>${esc(a.title)}</h3><p>${esc(a.text)}</p><p>${a.source === 'aemet' ? 'Aviso oficial de AEMET' : 'Calculado por la app'}</p></div></div>`).join('');
}

/* ---------- Mapa ---------- */
function initMap() {
  if (!window.L) { $('map').innerHTML = '<p class="err">No se pudo cargar el mapa.</p>'; return; }
  map = L.map('map', { zoomControl: false, attributionControl: true, touchZoom: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false }).setView([36.78, -2.76], 10);
  // Mapa base de OpenStreetMap (CARTO ya pide clave).
  // Mapa base gris claro (u oscuro de noche) de Esri, sin clave, con los nombres por encima del radar.
  const dark = matchMedia('(prefers-color-scheme: dark)').matches, tone = dark ? 'Dark_Gray' : 'Light_Gray';
  const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_' + tone;
  L.tileLayer(ESRI + '_Base/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'Mapa © Esri, HERE, Garmin, © OpenStreetMap · Radar RainViewer' }).addTo(map);
  map.createPane('labels'); map.getPane('labels').style.zIndex = 450; map.getPane('labels').classList.add('leaflet-labels-pane');
  L.tileLayer(ESRI + '_Reference/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, pane: 'labels' }).addTo(map);
  drawRing();
  PLACES.forEach(p => {
    const m = L.marker([p.lat, p.lon], { icon: pinIcon(p, null), riseOnHover: true });
    m.on('click', () => choose(p));
    pins[p.id] = m;
  });
  refreshPinSel();
  // Botón Centrar: vuelve a encuadrar los pueblos visibles.
  const Center = L.Control.extend({ options: { position: 'topleft' }, onAdd() {
    const b = L.DomUtil.create('button', 'leaflet-bar leaflet-control center-btn');
    b.type = 'button'; b.title = 'Centrar'; b.setAttribute('aria-label', 'Centrar el mapa'); b.textContent = '◎';
    L.DomEvent.disableClickPropagation(b); L.DomEvent.on(b, 'click', () => showPins(true));
    return b;
  } });
  L.control.zoom({ zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(map);
  new Center().addTo(map);
  showPins(true);
  map.on('zoomend', () => PLACES.forEach(p => pins[p.id].setIcon(pinIcon(p, pins[p.id]._c))));
  loadRadar();
}
/* Círculo del radio de la alarma alrededor del sitio elegido. */
let ring = null, dot = null;
function drawRing() {
  if (!map) return;
  const km = +store.get('rainRadius', '') || 5;
  if (ring) map.removeLayer(ring); if (dot) map.removeLayer(dot);
  ring = L.circle([place.lat, place.lon], { radius: km * 1000, color: '#0b3a66', weight: 2, dashArray: store.get('rainRadius', '') ? null : '6 6', fill: false, interactive: false }).addTo(map);
  dot = L.circleMarker([place.lat, place.lon], { radius: 6, color: '#fff', weight: 2, fillColor: '#0b3a66', fillOpacity: 1, interactive: false }).addTo(map);
}
/* Pueblos visibles en el mapa: los elige la persona y se recuerdan. */
let shown = store.get('shown', DEFAULT_SHOWN);
function showPins(fit) {
  if (!map) return;
  const vis = PLACES.filter(p => shown.includes(p.id) || p.id === place.id);
  PLACES.forEach(p => { const on = vis.includes(p); if (on && !map.hasLayer(pins[p.id])) pins[p.id].addTo(map); if (!on && map.hasLayer(pins[p.id])) map.removeLayer(pins[p.id]); });
  if (fit && vis.length > 1) map.fitBounds(L.latLngBounds(vis.map(p => [p.lat, p.lon])), { padding: [36, 36], maxZoom: 11 });
}
function fillPick() {
  $('pickList').innerHTML = PLACES.map(p => `<label class="chip"><input type="checkbox" id="pk-${p.id}" value="${p.id}"${shown.includes(p.id) ? ' checked' : ''}> ${esc(p.name)}</label>`).join('');
}
function pinIcon(p, c) {
  const html = `<div title="${esc(p.name)}" class="pin${p.id === place.id ? ' sel' : ''}">${c ? icon(c.weather_code, c.is_day) : ''}${c ? r0(c.temperature_2m) + '° ' : ''}${!c || map.getZoom() >= 10 || p.id === place.id ? esc(p.name) : ''}</div>`;
  return L.divIcon({ html, className: '', iconSize: null, iconAnchor: [0, 0] });
}
async function loadPins() {
  if (!map) return;
  try {
    const url = 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
      latitude: PLACES.map(p => p.lat).join(','), longitude: PLACES.map(p => p.lon).join(','),
      current: 'temperature_2m,weather_code,is_day', timezone: 'Europe/Madrid'
    });
    const arr = await WX.getJSON(url);
    (Array.isArray(arr) ? arr : [arr]).forEach((r, i) => { const p = PLACES[i]; pins[p.id].setIcon(pinIcon(p, r.current)); pins[p.id]._c = r.current; });
  } catch (e) { /* los pines se quedan sin temperatura */ }
}
function refreshPinSel() { PLACES.forEach(p => { if (pins[p.id]) { pins[p.id].setIcon(pinIcon(p, pins[p.id]._c)); pins[p.id].setZIndexOffset(p.id === place.id ? 1000 : 0); } }); showPins(false); }
async function loadRadar() {
  if (radarSrc !== 'rainviewer') return showSource();
  try {
    const j = await WX.getJSON('https://api.rainviewer.com/public/weather-maps.json');
    radarLayers.forEach(l => map.removeLayer(l));
    frames = (j.radar && j.radar.past) || [];
    radarLayers = frames.map(fr => L.tileLayer(`${j.host}${fr.path}/256/{z}/{x}/{y}/2/1_1.png`, { opacity: 0, maxNativeZoom: 7, maxZoom: 18, zIndex: 5 }));
    radarLayers.forEach(l => l.addTo(map));
    const s = $('frame'); s.max = Math.max(0, frames.length - 1);
    showFrame(frames.length - 1);
    // Se reproduce solo, salvo que el usuario lo haya pausado.
    if (!playing && !userPaused && frames.length > 1) togglePlay();
  } catch (e) { $('frameTime').textContent = 'sin radar'; }
}
/* ---------- Otras capas: OpenWeatherMap (teselas) y AEMET (imagen del radar) ---------- */
let radarSrc = store.get('radarSrc', 'rainviewer'), owmLayer = null;
const keys = () => ({ aemet: store.get('aemetKey', ''), owm: store.get('owmKey', '') });
// Con clave propia se va directo; si no, por el servidor de la app (que guarda las claves).
const owmUrl = layer => keys().owm ? `https://tile.openweathermap.org/map/${layer}/{z}/{x}/{y}.png?appid=${encodeURIComponent(keys().owm)}`
  : WX.SERVER ? `${WX.SERVER}/owm/${layer}/{z}/{x}/{y}.png` : '';
async function aemetImage(code, path) {
  if (!keys().aemet) {
    const r = await fetch(`${WX.SERVER}/aemet/radar/${code}`);
    if (!r.ok) { const j = await r.json().catch(() => ({})); return { err: j.error || 'sin datos' }; }
    return { blob: await r.blob() };
  }
  const j = await WX.getJSON('https://opendata.aemet.es/opendata/api/' + path + '?api_key=' + encodeURIComponent(keys().aemet));
  if (j.estado === 401) throw new Error('clave no válida o caducada');
  if (!j.datos) return { err: j.descripcion || 'sin datos' };
  // AEMET sirve el GIF con un tipo equivocado: lo leemos como datos y lo mostramos como imagen.
  return { blob: await (await fetch(j.datos)).blob() };
}
async function showSource() {
  if (!map) return;
  if (playing) togglePlay();
  radarLayers.forEach(l => map.removeLayer(l)); radarLayers = []; frames = [];
  if (owmLayer) { map.removeLayer(owmLayer); owmLayer = null; }
  clearInterval(aemetTimer); aemetTimer = null;
  const box = $('aemetBox'); box.hidden = true; box.textContent = '';
  const wrap = document.querySelector('.mapwrap'); if (wrap.hidden) { wrap.hidden = false; map.invalidateSize(); }
  const ctl = document.querySelector('.radar-ctl'); ctl.style.visibility = radarSrc === 'rainviewer' ? 'visible' : 'hidden'; $('legend').style.visibility = radarSrc === 'rainviewer' || radarSrc === 'owm' ? 'visible' : 'hidden';
  const note = $('srcNote');
  if (radarSrc === 'rainviewer') { note.textContent = 'Radar de las últimas 2 horas, cada 10 minutos (RainViewer).'; return loadRadar(); }
  if (radarSrc === 'owm') {
    note.textContent = 'Lluvia del modelo de OpenWeatherMap (previsión, no radar real).';
    if (!owmUrl('precipitation_new')) return needKey('OpenWeatherMap');
    owmLayer = L.tileLayer(owmUrl('precipitation_new'), { opacity: 0.85, maxZoom: 18, maxNativeZoom: 12, zIndex: 5, attribution: 'Lluvia © OpenWeatherMap' }).addTo(map);
    return;
  }
  if (radarSrc === 'sat_ir' || radarSrc === 'sat_rgb') {
    const ir = radarSrc === 'sat_ir';
    note.textContent = ir ? 'Nubes vistas por el satélite Meteosat en infrarrojo: cuanto más blancas, más altas y frías (tormentas). Se ve de día y de noche. Imagen de EUMETSAT, se actualiza cada 15 minutos.'
      : 'Imagen en color del satélite Meteosat (EUMETSAT): nubes blancas, tierra y mar. Solo se ve bien de día.';
    owmLayer = L.tileLayer.wms('https://view.eumetsat.int/geoserver/ows', { layers: ir ? 'msg_fes:ir108' : 'msg_fes:rgb_naturalenhncd', format: 'image/png', transparent: true, version: '1.3.0', opacity: ir ? 0.6 : 0.75, zIndex: 5, attribution: 'Satélite © EUMETSAT' }).addTo(map);
    return;
  }
  if (radarSrc === 'owm_clouds') {
    note.textContent = 'Nubosidad del modelo de OpenWeatherMap (previsión, no satélite).';
    if (!owmUrl('clouds_new')) return needKey('OpenWeatherMap');
    owmLayer = L.tileLayer(owmUrl('clouds_new'), { opacity: 0.9, maxZoom: 18, maxNativeZoom: 12, zIndex: 5, attribution: 'Nubes © OpenWeatherMap' }).addTo(map);
    return;
  }
  note.textContent = 'Imagen del radar oficial de AEMET, en lugar del mapa. Se renueva cada 10 minutos. Para ver los pueblos y la alarma en el mapa, elige otra capa.';
  if (!keys().aemet && !WX.SERVER) return needKey('AEMET');
  // AEMET da una imagen propia: se muestra en lugar del mapa para no ver dos radares.
  wrap.hidden = true;
  box.hidden = false; box.textContent = 'Cargando radar de AEMET…';
  // Radares regionales de AEMET: Almería (am), Málaga (ml), Murcia (mu) y el compuesto nacional.
  const R = [['am', 'Almería'], ['ml', 'Málaga'], ['mu', 'Murcia'], ['nacional', 'España']];
  const want = store.get('aemetRadar', 'am');
  const order = [R.find(r => r[0] === want) || R[0], ...R.filter(r => r[0] !== want)];
  const sel = `<label class="srcsel" for="aemetSel">Radar de <select id="aemetSel">${R.map(r => `<option value="${r[0]}"${r[0] === want ? ' selected' : ''}>${r[1]}</option>`).join('')}</select></label>`;
  let err = '';
  for (const [code, name] of order) {
    try {
      const path = code === 'nacional' ? 'red/radar/nacional' : 'red/radar/regional/' + code;
      const got = await aemetImage(code, path);
      if (!got.blob) { err = got.err; continue; }
      const b = got.blob;
      // AEMET solo da la última imagen: guardamos las que vamos viendo para hacer la animación.
      const hist = await aemetHistory(code, b);
      box.innerHTML = sel;
      const img = new Image(); img.alt = 'Radar de AEMET de ' + name; box.append(img);
      const bar = document.createElement('div'); bar.className = 'aemet-ctl'; box.append(bar);
      const cap = document.createElement('p'); cap.className = 'note';
      cap.textContent = `Radar de ${name} (AEMET).` + (code !== want ? ' El que elegiste no tiene imagen ahora mismo.' : '') + (code === 'am' || code === 'ml' ? ' El Ejido queda entre Adra y Almería, en la costa.' : '')
        + (hist.length < 3 ? ' AEMET solo da la última imagen: la app guarda las que va viendo y, con la app abierta un rato, se anima con las de la última hora y media.' : '');
      box.append(cap);
      aemetAnim(img, bar, hist);
      $('aemetSel').addEventListener('change', e => { store.set('aemetRadar', e.target.value); showSource(); });
      return;
    } catch (e) { err = /401/.test(e.message) ? 'clave no válida o caducada' : e.message; if (/clave/.test(err)) break; }
  }
  box.textContent = 'No se pudo leer el radar de AEMET (' + err + ').';
}
/* Historial del radar de AEMET (Cache 'aemet'): hasta 10 imágenes de las últimas 2 h. */
async function aemetHistory(code, blob) {
  const c = await caches.open('aemet'), now = Date.now();
  const keys = (await c.keys()).map(r => r.url).filter(u => u.includes('/aemet-' + code + '-'));
  const t = u => +u.split('-').pop();
  const buf = new Uint8Array(await blob.arrayBuffer());
  let sig = buf.length; for (let i = 0, st = Math.max(1, buf.length >> 12); i < buf.length; i += st) sig = (sig * 31 + buf[i]) >>> 0;
  let list = [];
  for (const u of keys) {
    if (now - t(u) > 2 * 3600e3) { await c.delete(u); continue; }
    const r = await c.match(u); list.push({ at: t(u), sig: r.headers.get('x-sig'), blob: await r.blob() });
  }
  list.sort((a, b) => a.at - b.at);
  if (!list.length || list[list.length - 1].sig !== String(sig)) {
    await c.put(new Request(location.origin + '/aemet-' + code + '-' + now), new Response(blob, { headers: { 'x-sig': String(sig), 'content-type': 'image/gif' } }));
    list.push({ at: now, sig: String(sig), blob });
  }
  while (list.length > 10) { const o = list.shift(); await c.delete(location.origin + '/aemet-' + code + '-' + o.at); }
  return list.map(f => ({ at: f.at, url: URL.createObjectURL(new Blob([f.blob], { type: 'image/gif' })) }));
}
function aemetAnim(img, bar, hist) {
  clearInterval(aemetTimer); aemetTimer = null;
  let i = hist.length - 1;
  const hm = ms => new Date(ms).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const show = k => { i = (k + hist.length) % hist.length; img.src = hist[i].url; if (time) time.textContent = (i === hist.length - 1 ? 'Ahora · ' : 'Vista a las ') + hm(hist[i].at); };
  let time = null;
  if (hist.length > 1) {
    bar.innerHTML = `<span class="ftime"></span><button class="playbtn" type="button" aria-label="Reproducir">▶</button>`;
    time = bar.querySelector('.ftime');
    const btn = bar.querySelector('button');
    const stop = () => { clearInterval(aemetTimer); aemetTimer = null; btn.textContent = '▶'; btn.setAttribute('aria-label', 'Reproducir'); };
    btn.onclick = () => {
      if (aemetTimer) return stop();
      btn.textContent = '❚❚'; btn.setAttribute('aria-label', 'Pausa');
      let hold = 0;
      aemetTimer = setInterval(() => { if (i === hist.length - 1 && hold++ < 2) return; hold = 0; show(i + 1); }, 700);
    };
    btn.click();
  }
  show(i);
}
function needKey(who) {
  const box = $('aemetBox'); box.hidden = false;
  box.textContent = `Para ver esta capa añade tu clave gratuita de ${who} en «Proveedores», más abajo.`;
}

/* ---------- Comparar proveedores y preguntar si llueve ---------- */
let model = store.get('model', 'best_match'), lastNow = null;
async function loadCompare() {
  const forPlace = place.id;
  try {
    const { now, full } = await WX.rainNowByModel(place.lat, place.lon);
    if (forPlace !== place.id) return;
    lastNow = now;
    await renderCompare(now, full);
    const votes = await WX.readVotes(), hour = WX.localHourKey();
    const answered = votes.some(v => v.at.slice(0, 13) === hour && v.place === place.id);
    const wet = Object.values(now).some(v => v != null && v >= 0.1);
    if (wet && !answered) showAsk(true);
  } catch (e) {}
}
async function renderCompare(now, full) {
  const shared = await WX.sharedScores();
  const sc = shared ? shared.models : WX.scores((await WX.readVotes()));
  WX.MODELS.forEach(m => { sc[m.id] = sc[m.id] || { hit: 0, n: 0 }; });
  $('votesWho').textContent = shared ? `Aciertos con los votos de todos los usuarios (${shared.votes} respuestas).` : 'Aciertos con tus respuestas en este móvil.';
  const rate = id => sc[id].n ? sc[id].hit / sc[id].n : -1;
  const best = WX.MODELS.reduce((b, m) => (sc[m.id].n >= 3 && rate(m.id) > (b ? rate(b) : -1) ? m.id : b), null);
  const mm = v => v == null ? '–' : v.toFixed(1).replace('.', ',');
  const rows = WX.MODELS.map(m => {
    const d = full[m.id]?.daily;
    const s = sc[m.id], pct = s.n ? Math.round(s.hit / s.n * 100) + '% (' + s.n + ')' : '–';
    return `<tr class="${m.id === model ? 'sel' : ''}"><td>${esc(m.short)}${m.id === best ? '<span class="best">Mejor</span>' : ''}</td>
      <td class="n">${mm(now[m.id])}</td><td class="n">${d ? mm(d.precipitation_sum[0]) : '–'}</td><td class="n">${d ? mm(d.precipitation_sum[1]) : '–'}</td>
      <td class="n">${d ? Math.round(d.temperature_2m_max[0]) + '°' : '–'}</td><td class="n">${esc(pct)}</td></tr>`;
  }).join('');
  $('compare').innerHTML = `<thead><tr><th>Proveedor</th><th>Ahora</th><th>Hoy</th><th>Mañana</th><th>Máx.</th><th>Aciertos</th></tr></thead><tbody>${rows}</tbody>`;
}
function showAsk(auto) {
  const b = $('rainAsk');
  b.innerHTML = `<h3>¿Está lloviendo ahora en ${esc(place.name)}?</h3><p>${auto ? 'Algún proveedor prevé lluvia para esta hora. ' : ''}Tu respuesta sirve para saber qué proveedor acierta más.</p>
    <div class="row"><button type="button" data-r="1">Sí, llueve</button><button type="button" data-r="0" class="alt">No llueve</button><button type="button" data-r="x" class="alt">Ahora no</button></div>`;
  b.hidden = false;
}
async function answer(r) {
  $('rainAsk').hidden = true;
  if (r === 'x') return;
  if (!lastNow) { try { lastNow = (await WX.rainNowByModel(place.lat, place.lon)).now; } catch (e) { lastNow = {}; } }
  await WX.addVote({ at: WX.localHourKey(), place: place.id, rain: r === '1', preds: lastNow });
  loadCompare();
}

function showFrame(i) {
  if (!frames.length) return;
  frameIdx = (i + frames.length) % frames.length;
  radarLayers.forEach((l, k) => l.setOpacity(k === frameIdx ? 0.72 : 0));
  $('frame').value = frameIdx;
  const d = new Date(frames[frameIdx].time * 1000);
  $('frameTime').textContent = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}
function togglePlay() {
  if (playing) { clearInterval(playing); playing = null; $('play').textContent = '▶'; $('play').setAttribute('aria-label', 'Reproducir radar'); return; }
  $('play').textContent = '❚❚'; $('play').setAttribute('aria-label', 'Pausar radar');
  // Se para un momento en la imagen más reciente antes de volver a empezar.
  let hold = 0;
  playing = setInterval(() => { if (frameIdx === frames.length - 1 && hold++ < 2) return; hold = 0; showFrame(frameIdx + 1); }, 700);
}

/* ---------- Carga ---------- */
async function load() {
  $('updated').textContent = 'Actualizando…';
  const cached = store.get('cache-' + place.id + '-' + model, null);
  if (cached && !data) { data = cached.f; marine = cached.m; seas = cached.s || []; air = cached.a || null; paint(false); }
  try {
    const [f, m, b, a] = await Promise.all([
      WX.getJSON(WX.forecastUrl(place.lat, place.lon, model)),
      WX.getJSON(WX.marineUrl(SEA_POINTS.map(p => p.lat).join(','), SEA_POINTS.map(p => p.lon).join(','))).then(r => Array.isArray(r) ? r : [r]).catch(() => []),
      null,
      WX.getJSON(WX.airUrl(place.lat, place.lon)).catch(() => null)
    ]);
    data = f; seas = m; marine = m[SEA_POINTS.findIndex(p => p.id === 'almerimar')] || null; air = a;
    store.set('cache-' + place.id + '-' + model, { f, m: marine, s: m, a, at: Date.now() });
    paint(true);
  } catch (e) {
    $('updated').textContent = data ? 'Sin conexión: mostrando los últimos datos guardados.' : 'No se pudo cargar la previsión. Revisa la conexión.';
  }
  loadPins();
  loadCompare();
  checkNear();
}
async function paint(fresh) {
  renderNow(data); renderHours(data); renderDays(data); renderSea(seas); renderWind(data); renderAir(air);
  const at = fresh ? new Date() : new Date(store.get('cache-' + place.id + '-' + model, {}).at || Date.now());
  $('updated').textContent = `${place.name} · actualizado a las ${at.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`;
  const calc = WX.computeAlerts(data, marine, air), forPlace = place.id;
  renderAlerts(calc, false);
  if (!fresh) return;
  const off = await WX.fetchOfficial();
  if (forPlace !== place.id) return;
  const shown = off && off.length ? off : calc;
  renderAlerts(shown, off !== null);
  notifyNew(shown);
}
function choose(p) {
  place = p; data = null;
  store.set('place', p.id);
  if (p.id === 'gps') store.set('customPlace', p);
  saveCfg();
  fillSelect(); refreshPinSel(); drawRing();
  if (map && p.id !== 'gps') map.panTo([p.lat, p.lon]);
  load();
  window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

/* ---------- Alarma de lluvia cercana (radar) ---------- */
async function checkNear() {
  const radius = +store.get('rainRadius', '') || 0, st = $('nearStatus');
  try {
    const p = place, n = await WX.rainNear(p.lat, p.lon);
    if (p !== place) return;
    const t = new Date(n.time).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    st.textContent = `${WX.nearText(n, radius)} Radar de las ${t}.`;
    const inside = radius && n.km != null && n.km <= radius;
    st.className = 'near-st' + (inside ? ' in' : '');
    if (inside && 'Notification' in window && Notification.permission === 'granted' && Date.now() - store.get('nearAt', 0) > 60 * 60e3) {
      store.set('nearAt', Date.now());
      const reg = await navigator.serviceWorker?.getRegistration();
      const title = `Lluvia a menos de ${radius} km de ${place.name}`, body = WX.nearText(n, radius);
      try { reg ? reg.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'cerca' }) : new Notification(title, { body }); } catch (e) {}
    }
  } catch (e) { st.textContent = 'No se pudo leer el radar ahora mismo.'; st.className = 'near-st'; }
}

/* ---------- Notificaciones ---------- */
// El service worker no ve localStorage: le dejamos la localidad en Cache Storage.
function saveCfg() {
  if (!('caches' in window)) return;
  caches.open('cfg').then(c => c.put('cfg.json', new Response(JSON.stringify({ lat: place.lat, lon: place.lon, name: place.name, id: place.id, model, morning: store.get('morning', ''), radius: store.get('rainRadius', '') })))).catch(() => {});
}
function notifState() {
  const b = $('notif');
  if (!('Notification' in window)) { b.hidden = true; return; }
  b.textContent = Notification.permission === 'granted' ? 'Notificaciones activadas' : 'Activar notificaciones';
  b.disabled = Notification.permission === 'granted';
}
async function askNotif() {
  try {
    const p = await Notification.requestPermission();
    notifState();
    if (p === 'granted') {
      const reg = await navigator.serviceWorker?.ready;
      if (reg && 'periodicSync' in reg) { try { await reg.periodicSync.register('avisos', { minInterval: 3600e3 }); } catch (e) {} }
      notifyNew(lastAlerts, true);
    }
  } catch (e) {}
}
async function notifyNew(list, force) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const seen = store.get('seenAlerts', {});
  const reg = await navigator.serviceWorker?.getRegistration();
  for (const a of list) {
    const key = a.kind + '|' + a.level + '|' + String(a.when).slice(0, 10);
    if (seen[key] && !force) continue;
    seen[key] = Date.now();
    const title = `Aviso ${a.levelName.toLowerCase()}: ${a.title}`;
    try { reg ? reg.showNotification(title, { body: a.text, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: key }) : new Notification(title, { body: a.text }); } catch (e) {}
  }
  store.set('seenAlerts', seen);
}

/* ---------- Editar ubicaciones: buscar y añadir cualquier sitio, quitar los que no quieras ---------- */
function placesChanged() {
  PLACES = buildPlaces();
  if (map) {
    Object.keys(pins).forEach(id => { if (!PLACES.some(p => p.id === id)) { map.removeLayer(pins[id]); delete pins[id]; } });
    PLACES.forEach(p => { if (!pins[p.id]) { const m = L.marker([p.lat, p.lon], { icon: pinIcon(p, null), riseOnHover: true }); m.on('click', () => choose(p)); pins[p.id] = m; } });
    loadPins();
  }
  fillSelect(); fillPick(); refreshPinSel(); renderPlaces();
  if (place.id !== 'gps' && !PLACES.some(p => p.id === place.id)) choose(PLACES[0]);
}
function renderPlaces() {
  $('plList').innerHTML = PLACES.map(p => `<li><span>${esc(p.name)}</span><button type="button" class="small alt" data-del="${esc(p.id)}"${PLACES.length < 2 ? ' disabled' : ''} aria-label="Quitar ${esc(p.name)}">Quitar</button></li>`).join('');
}
function openPlaces() { renderPlaces(); $('plResults').innerHTML = ''; $('plMsg').textContent = ''; $('places').showModal(); }
async function searchPlaces() {
  const q = $('plQuery').value.trim();
  if (q.length < 2) return;
  $('plMsg').textContent = 'Buscando…'; $('plResults').innerHTML = '';
  try {
    const j = await WX.getJSON('https://geocoding-api.open-meteo.com/v1/search?' + new URLSearchParams({ name: q, count: 8, language: 'es', format: 'json' }));
    const res = j.results || [];
    $('plMsg').textContent = res.length ? '' : 'No encuentro ese sitio. Prueba con otro nombre.';
    $('plResults').innerHTML = res.map((r, i) => `<li><span>${esc(r.name)}<small>${esc([r.admin2, r.admin1, r.country].filter(Boolean).filter((v, k, a) => a.indexOf(v) === k).join(', '))}</small></span><button type="button" class="small" data-add="${i}">Añadir</button></li>`).join('');
    $('plResults').onclick = e => {
      const b = e.target.closest('[data-add]'); if (!b) return;
      const r = res[+b.dataset.add], id = 'u' + r.id;
      const mine = store.get('myPlaces', []);
      const base = BASE_PLACES.find(p => Math.abs(p.lat - r.latitude) < 0.02 && Math.abs(p.lon - r.longitude) < 0.02);
      if (base) store.set('removedPlaces', store.get('removedPlaces', []).filter(x => x !== base.id));
      else if (!mine.some(p => p.id === id)) { mine.push({ id, name: r.name, lat: +r.latitude.toFixed(4), lon: +r.longitude.toFixed(4) }); store.set('myPlaces', mine); }
      const nid = base ? base.id : id;
      if (!shown.includes(nid)) { shown.push(nid); store.set('shown', shown); }
      b.textContent = 'Añadido'; b.disabled = true;
      placesChanged();
    };
  } catch (e) { $('plMsg').textContent = 'No se pudo buscar. Revisa la conexión.'; }
}
$('plSearch').addEventListener('submit', e => { e.preventDefault(); searchPlaces(); });
$('plList').addEventListener('click', e => {
  const b = e.target.closest('[data-del]'); if (!b || PLACES.length < 2) return;
  const id = b.dataset.del;
  if (BASE_PLACES.some(p => p.id === id)) store.set('removedPlaces', [...new Set([...store.get('removedPlaces', []), id])]);
  else store.set('myPlaces', store.get('myPlaces', []).filter(p => p.id !== id));
  placesChanged();
});
$('plReset').addEventListener('click', () => { store.set('removedPlaces', []); store.set('myPlaces', []); placesChanged(); });
$('plClose').addEventListener('click', () => $('places').close());

/* ---------- Inicio ---------- */
fillSelect();
$('loc').addEventListener('change', e => { if (e.target.value === '__edit') { e.target.value = place.id; return openPlaces(); } const p = PLACES.find(x => x.id === e.target.value); if (p) choose(p); });
$('gps').addEventListener('click', () => {
  if (!navigator.geolocation) return;
  $('gps').textContent = 'Buscando…';
  navigator.geolocation.getCurrentPosition(pos => {
    $('gps').textContent = 'Mi ubicación';
    const p = { id: 'gps', name: 'Mi ubicación', lat: +pos.coords.latitude.toFixed(4), lon: +pos.coords.longitude.toFixed(4) };
    choose(p);
    if (map) map.setView([p.lat, p.lon], 10);
  }, () => { $('gps').textContent = 'Sin permiso de ubicación'; }, { timeout: 10000 });
});
$('play').addEventListener('click', () => { userPaused = !!playing; togglePlay(); });
$('frame').addEventListener('input', e => { if (playing) togglePlay(); showFrame(+e.target.value); });
$('notif').addEventListener('click', askNotif);
$('beachList').innerHTML = SEA_POINTS.map(p => `<label class="chip"><input type="checkbox" id="bc-${p.id}" value="${p.id}"${beachSel.includes(p.id) ? ' checked' : ''}> ${esc(p.name)}</label>`).join('');
$('beachBtn').addEventListener('click', () => { const o = $('beachPick').hidden; $('beachPick').hidden = !o; $('beachBtn').setAttribute('aria-expanded', String(o)); });
$('beachList').addEventListener('change', () => { beachSel = [...$('beachList').querySelectorAll('input:checked')].map(i => i.value); store.set('beaches', beachSel); renderSea(seas); });
$('rainRadius').value = store.get('rainRadius', '');
$('rainRadius').addEventListener('change', async e => {
  store.set('rainRadius', e.target.value); saveCfg(); drawRing();
  if (e.target.value && 'Notification' in window && Notification.permission !== 'granted') await askNotif();
  try { const reg = await navigator.serviceWorker?.ready; if (reg && 'periodicSync' in reg) await reg.periodicSync.register('avisos', { minInterval: 3600e3 }); } catch (err) {}
  checkNear();
});
setInterval(() => { if (!document.hidden) checkNear(); }, 5 * 60e3);
$('morning').value = store.get('morning', '');
$('morning').addEventListener('change', async e => {
  store.set('morning', e.target.value); saveCfg();
  if (e.target.value && 'Notification' in window && Notification.permission !== 'granted') await askNotif();
  try { const reg = await navigator.serviceWorker?.ready; if (reg && 'periodicSync' in reg) await reg.periodicSync.register('avisos', { minInterval: 3600e3 }); } catch (err) {}
});
notifState();
saveCfg();
initMap();
fillPick();
$('model').innerHTML = WX.MODELS.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('');
$('model').value = model;
$('model').addEventListener('change', e => { model = e.target.value; store.set('model', model); saveCfg(); data = null; load(); });
$('radarSrc').value = radarSrc;
$('radarSrc').addEventListener('change', e => { radarSrc = e.target.value; store.set('radarSrc', radarSrc); showSource(); });
$('aemetKey').value = keys().aemet; $('owmKey').value = keys().owm;
$('saveKeys').addEventListener('click', () => {
  store.set('aemetKey', $('aemetKey').value.trim()); store.set('owmKey', $('owmKey').value.trim());
  $('keysMsg').textContent = 'Guardadas.'; if (radarSrc !== 'rainviewer') showSource();
});
$('rainAsk').addEventListener('click', e => { const r = e.target.closest('button')?.dataset.r; if (r) answer(r); });
$('askNow').addEventListener('click', () => { showAsk(false); $('alerts').scrollIntoView({ behavior: 'smooth' }); });
$('pickBtn').addEventListener('click', () => { const o = $('pick').hidden; $('pick').hidden = !o; $('pickBtn').setAttribute('aria-expanded', String(o)); });
$('pickList').addEventListener('change', e => {
  shown = [...$('pickList').querySelectorAll('input:checked')].map(i => i.value);
  store.set('shown', shown); showPins(true);
});
$('pickNone').addEventListener('click', () => { shown = []; store.set('shown', shown); fillPick(); showPins(false); });
$('pickAll').addEventListener('click', () => { shown = PLACES.map(p => p.id); store.set('shown', shown); fillPick(); showPins(true); });
load();
setInterval(() => { if (!document.hidden) { load(); loadRadar(); } }, 10 * 60e3);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { const c = store.get('cache-' + place.id + '-' + model, {}); if (!c.at || Date.now() - c.at > 10 * 60e3) { load(); loadRadar(); } }
});

let deferred;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('install').hidden = false; });
$('installBtn').addEventListener('click', async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $('install').hidden = true; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});

/* ---------- Botón Actualizar: baja la última versión de la app y recarga ---------- */
$('upd').addEventListener('click', async () => {
  const b = $('upd');
  b.disabled = true; b.textContent = 'Buscando…';
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.update();
      const w = reg.installing || reg.waiting;
      if (w) {
        await new Promise(res => {
          const go = () => { if (w.state === 'installed' || w.state === 'activated') res(); };
          w.addEventListener('statechange', go); go(); setTimeout(res, 8000);
        });
        (reg.waiting || w).postMessage('skip');
      }
    }
    if ('caches' in window) { const ks = await caches.keys(); await Promise.all(ks.filter(k => k.startsWith('shell-')).map(k => caches.delete(k))); }
    b.textContent = 'Recargando…';
  } catch (e) {}
  setTimeout(() => location.reload(), 300);
});
}
