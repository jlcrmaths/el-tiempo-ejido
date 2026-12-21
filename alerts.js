// Lógica compartida entre la página y el service worker: avisos y llamadas a Open-Meteo.
(function (g) {
  const FORECAST = 'https://api.open-meteo.com/v1/forecast';
  const MARINE = 'https://marine-api.open-meteo.com/v1/marine';
  const METEOALARM = 'https://feeds.meteoalarm.org/api/v1/warnings/feeds-spain';
  // Servidor propio (Cloudflare Worker, carpeta servidor/): guarda las claves de AEMET y OWM y suma los votos de todos.
  // Vacío = la app funciona como antes (claves propias en el móvil y votos solo en el móvil).
  const SERVER = 'https://tiempo-ejido.mathgymdcr.workers.dev';

  // Proveedores de previsión (modelos que sirve Open-Meteo, todos gratis y sin clave).
  const MODELS = [
    { id: 'best_match', name: 'Automático (el mejor para la zona)', short: 'Automático' },
    { id: 'ecmwf_ifs025', name: 'ECMWF (Centro Europeo)', short: 'ECMWF' },
    { id: 'gfs_seamless', name: 'GFS (NOAA, EE. UU.)', short: 'GFS' },
    { id: 'icon_seamless', name: 'ICON (DWD, Alemania)', short: 'ICON' },
    { id: 'meteofrance_seamless', name: 'Météo-France (ARPEGE/AROME)', short: 'Météo-France' },
    { id: 'ukmo_seamless', name: 'UK Met Office', short: 'UK Met Office' }
  ];
  function forecastUrl(lat, lon, model) {
    const p = new URLSearchParams({
      latitude: lat, longitude: lon, timezone: 'Europe/Madrid', forecast_days: 10,
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
      hourly: 'temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,uv_index,is_day',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_sum,precipitation_probability_max,wind_gusts_10m_max,wind_direction_10m_dominant,uv_index_max'
    });
    if (model && model !== 'best_match') p.set('models', model);
    return FORECAST + '?' + p;
  }
  // Lluvia por horas de un modelo (para comparar proveedores).
  function rainUrl(lat, lon, model) {
    const p = new URLSearchParams({ latitude: lat, longitude: lon, timezone: 'Europe/Madrid', forecast_days: 2, hourly: 'precipitation', daily: 'precipitation_sum,temperature_2m_max', models: model });
    return FORECAST + '?' + p;
  }
  function localHourKey(d = new Date()) {
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}`;
  }
  // Lo que cada modelo prevé llover en la hora actual: {modelo: mm}.
  async function rainNowByModel(lat, lon) {
    const key = localHourKey(), out = {}, full = {};
    await Promise.all(MODELS.map(async m => {
      try {
        const j = await getJSON(rainUrl(lat, lon, m.id));
        const i = j.hourly.time.findIndex(t => t.slice(0, 13) === key);
        out[m.id] = i >= 0 ? (j.hourly.precipitation[i] ?? null) : null;
        full[m.id] = j;
      } catch (e) { out[m.id] = null; }
    }));
    return { now: out, full };
  }
  // Respuestas "¿llueve ahora?" guardadas en Cache Storage, que ven la página y el service worker.
  async function readVotes() {
    try { const r = await (await caches.open('cfg')).match('votes.json'); return r ? await r.json() : []; } catch (e) { return []; }
  }
  async function addVote(v) {
    const list = await readVotes();
    const hour = v.at.slice(0, 13);
    const keep = list.filter(x => x.at.slice(0, 13) !== hour || x.place !== v.place);
    keep.push(v);
    await (await caches.open('cfg')).put('votes.json', new Response(JSON.stringify(keep.slice(-500))));
    if (SERVER) {
      try {
        await fetch(SERVER + '/votos', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ client: await clientId(), at: v.at, place: v.place, rain: v.rain, preds: v.preds || {} }) });
      } catch (e) {}
    }
    return keep;
  }
  // Identificador anónimo del móvil, solo para no contar dos veces el mismo voto.
  async function clientId() {
    const c = await caches.open('cfg'), r = await c.match('id.json');
    if (r) return (await r.json()).id;
    const id = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/[^\w-]/g, '');
    await c.put('id.json', new Response(JSON.stringify({ id }))); return id;
  }
  // Aciertos sumando los votos de todos los usuarios (null si no hay servidor o no responde).
  async function sharedScores() {
    if (!SERVER) return null;
    try { const j = await getJSON(SERVER + '/votos'); return j && j.models ? j : null; } catch (e) { return null; }
  }
  // Aciertos de cada modelo: llueve si prevé 0,1 mm o más en esa hora.
  function scores(votes) {
    const sc = {};
    MODELS.forEach(m => { sc[m.id] = { hit: 0, n: 0 }; });
    votes.forEach(v => Object.entries(v.preds || {}).forEach(([id, mm]) => {
      if (mm == null || !sc[id]) return;
      sc[id].n++; if ((mm >= 0.1) === v.rain) sc[id].hit++;
    }));
    return sc;
  }
  // Calidad del aire y polvo sahariano (CAMS, vía Open-Meteo).
  function airUrl(lat, lon) {
    const p = new URLSearchParams({ latitude: lat, longitude: lon, timezone: 'Europe/Madrid', forecast_days: 3,
      current: 'european_aqi,pm10,pm2_5,dust', hourly: 'dust,european_aqi' });
    return 'https://air-quality-api.open-meteo.com/v1/air-quality?' + p;
  }
  const dustWord = d => d == null ? '–' : d >= 250 ? 'Calima intensa' : d >= 100 ? 'Calima' : d >= 50 ? 'Calima ligera' : 'Sin calima';
  const aqiWord = a => a == null ? '–' : a <= 20 ? 'Buena' : a <= 40 ? 'Razonable' : a <= 60 ? 'Regular' : a <= 80 ? 'Mala' : a <= 100 ? 'Muy mala' : 'Extremadamente mala';
  // Resumen del día en una frase (para la notificación de la mañana).
  const WORDS = { 0: 'despejado', 1: 'casi despejado', 2: 'con intervalos nubosos', 3: 'nublado', 45: 'con niebla', 48: 'con niebla' };
  function summary(f, name) {
    const d = f.daily, c = d.weather_code[0];
    const sky = WORDS[c] || (c >= 95 ? 'con tormentas' : c >= 80 ? 'con chubascos' : c >= 71 ? 'con nieve' : c >= 61 ? 'con lluvia' : c >= 51 ? 'con llovizna' : 'variable');
    const w = d.wind_direction_10m_dominant[0], wind = w >= 225 && w <= 315 ? 'Poniente' : w >= 45 && w <= 135 ? 'Levante' : null;
    const rain = (d.precipitation_probability_max[0] ?? 0) >= 40 ? `, ${d.precipitation_probability_max[0]}% de lluvia` : '';
    return `${name}: hoy ${sky}, ${Math.round(d.temperature_2m_max[0])}° de máxima y ${Math.round(d.temperature_2m_min[0])}° de mínima${rain}${wind ? `, con ${wind}` : ''}${d.wind_gusts_10m_max[0] >= 50 ? ` (rachas de ${Math.round(d.wind_gusts_10m_max[0])} km/h)` : ''}.`;
  }
  // Alarma de lluvia cercana: mira el último radar de RainViewer alrededor de un punto.
  // Pide un mosaico de 256 px centrado en el punto (zoom 7, ~1 km por píxel) y busca píxeles con lluvia.
  const DIRS = ['norte', 'nordeste', 'este', 'sudeste', 'sur', 'suroeste', 'oeste', 'noroeste'];
  async function radarAt(host, path, lat, lon) {
    const url = `${host}${path}/256/7/${lat.toFixed(4)}/${lon.toFixed(4)}/2/0_0.png`;
    const r = await fetch(url, { mode: 'cors' });
    if (!r.ok) throw new Error('radar ' + r.status);
    const bmp = await createImageBitmap(await r.blob());
    const cv = new OffscreenCanvas(bmp.width, bmp.height), cx = cv.getContext('2d');
    cx.drawImage(bmp, 0, 0);
    const { data, width, height } = cx.getImageData(0, 0, bmp.width, bmp.height);
    const kmPx = 156543.03 * Math.cos(lat * Math.PI / 180) / 128 / 1000 * (256 / width);
    // En la paleta 2 los ecos muy débiles (nubes, bruma, ecos del suelo) salen beis y semitransparentes:
    // El azul más claro (llovizna muy débil) suele ser ruido que va y viene sobre la costa.
    // Solo cuenta como lluvia el azul opaco desde el segundo tono o los colores fuertes (amarillo, naranja, rojo, rosa).
    const rain = new Uint8Array(width * height);
    for (let i = 0; i < width * height; i++) {
      const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2], a = data[i * 4 + 3];
      rain[i] = a >= 200 && ((b > r + 15 && r < 120) || (r > 200 && b < 100) || (r > 180 && b > 150 && g < 120)) ? 1 : 0;
    }
    let best = null;
    for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
      if (!rain[y * width + x]) continue;
      // Ignora puntos sueltos: hacen falta al menos 3 vecinos con lluvia.
      let nb = 0; for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) nb += rain[(y + oy) * width + x + ox];
      if (nb < 4) continue;
      const dx = x - width / 2, dy = y - height / 2, km = Math.hypot(dx, dy) * kmPx;
      if (!best || km < best.km) best = { km, dx, dy };
    }
    if (!best) return { km: null };
    const deg = (Math.atan2(best.dx, -best.dy) * 180 / Math.PI + 360) % 360;
    return { km: best.km, dir: DIRS[Math.round(deg / 45) % 8] };
  }
  async function rainNear(lat, lon) {
    const j = await getJSON('https://api.rainviewer.com/public/weather-maps.json');
    const past = (j.radar && j.radar.past) || [];
    if (!past.length) throw new Error('sin radar');
    const last = past[past.length - 1], prev = past[Math.max(0, past.length - 4)];
    const now = await radarAt(j.host, last.path, lat, lon);
    let before = { km: null };
    try { if (prev !== last) before = await radarAt(j.host, prev.path, lat, lon); } catch (e) {}
    const approaching = now.km != null && before.km != null ? before.km - now.km > 2 : now.km != null && before.km == null;
    return { ...now, approaching, time: last.time * 1000 };
  }
  function nearText(n, radius) {
    if (n.km == null) return 'No hay lluvia en el radar en unos 120 km a la redonda.';
    const km = Math.max(0, Math.round(n.km));
    if (n.km <= 1.5) return 'Está lloviendo encima según el radar.';
    return `Lluvia a ${km} km al ${n.dir}${n.approaching ? ', acercándose' : ''}${radius && n.km <= radius ? ` (dentro de tus ${radius} km)` : ''}.`;
  }
  function marineUrl(lat, lon) {
    const p = new URLSearchParams({
      latitude: lat, longitude: lon, timezone: 'Europe/Madrid', forecast_days: 3,
      current: 'wave_height,wave_direction,wave_period,sea_surface_temperature',
      hourly: 'wave_height'
    });
    return MARINE + '?' + p;
  }

  // Umbrales aproximados al plan Meteoalerta de AEMET para "Poniente y Almería capital".
  const T = {
    tmax: [38, 41, 44], tmin: [1, -2, -5],
    gust: [70, 90, 120], rain1h: [15, 30, 60], rain12h: [40, 80, 120], wave: [2.5, 4, 6]
  };
  const LEVELS = ['yellow', 'orange', 'red'];
  const LNAME = { yellow: 'Amarillo', orange: 'Naranja', red: 'Rojo' };
  function lvlUp(v, th) { let l = -1; th.forEach((t, i) => { if (v >= t) l = i; }); return l; }
  function lvlDown(v, th) { let l = -1; th.forEach((t, i) => { if (v <= t) l = i; }); return l; }

  function dayLabel(iso) {
    const d = new Date(iso.length > 10 ? iso : iso + 'T12:00');
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const dd = new Date(d); dd.setHours(0, 0, 0, 0);
    const diff = Math.round((dd - today) / 864e5);
    if (diff === 0) return 'hoy';
    if (diff === 1) return 'mañana';
    return d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' });
  }
  function hh(iso) { return iso.slice(11, 16); }

  // Calcula avisos a partir de la previsión (próximas 72 h).
  function computeAlerts(f, m, air) {
    const out = [];
    const add = (kind, lvl, title, text, when) => {
      if (lvl < 0) return;
      const ex = out.find(a => a.kind === kind);
      if (ex && LEVELS.indexOf(ex.level) >= lvl) return;
      const a = { kind, level: LEVELS[lvl], levelName: LNAME[LEVELS[lvl]], title, text, when, source: 'app' };
      if (ex) Object.assign(ex, a); else out.push(a);
    };
    if (!f || !f.daily) return out;
    const D = f.daily;
    for (let i = 0; i < Math.min(3, D.time.length); i++) {
      const when = dayLabel(D.time[i]);
      add('calor', lvlUp(D.temperature_2m_max[i], T.tmax), 'Calor', `Máxima de ${Math.round(D.temperature_2m_max[i])} °C ${when}.`, D.time[i]);
      add('frio', lvlDown(D.temperature_2m_min[i], T.tmin), 'Frío', `Mínima de ${Math.round(D.temperature_2m_min[i])} °C ${when}.`, D.time[i]);
    }
    const H = f.hourly; const now = Date.now();
    let storm = null;
    for (let i = 0; i < H.time.length; i++) {
      const t = new Date(H.time[i]).getTime();
      if (t < now - 36e5 || t > now + 72 * 36e5) continue;
      const when = `${dayLabel(H.time[i])} a las ${hh(H.time[i])}`;
      const g = H.wind_gusts_10m[i] || 0, pr = H.precipitation[i] || 0;
      add('viento', lvlUp(g, T.gust), 'Viento', `Rachas de hasta ${Math.round(g)} km/h ${when}.`, H.time[i]);
      add('lluvia', lvlUp(pr, T.rain1h), 'Lluvia intensa', `${pr.toFixed(1)} mm en una hora ${when}.`, H.time[i]);
      let s12 = 0; for (let k = i; k < Math.min(i + 12, H.time.length); k++) s12 += H.precipitation[k] || 0;
      add('lluvia12', lvlUp(s12, T.rain12h), 'Lluvia acumulada', `${Math.round(s12)} mm en 12 horas desde ${when}.`, H.time[i]);
      if (!storm && H.weather_code[i] >= 95 && H.precipitation_probability[i] >= 40) storm = { when, t: H.time[i] };
    }
    if (storm) add('tormenta', 0, 'Tormentas', `Posibles tormentas ${storm.when}.`, storm.t);
    if (m && m.hourly) {
      let mx = 0, at = null;
      m.hourly.wave_height.forEach((w, i) => { if (w != null && w > mx) { mx = w; at = m.hourly.time[i]; } });
      if (at) add('costeros', lvlUp(mx, T.wave), 'Fenómenos costeros', `Olas de hasta ${mx.toFixed(1)} m ${dayLabel(at)}.`, at);
    }
    if (air && air.hourly) {
      let mx = 0, at = null;
      air.hourly.dust.forEach((v, i) => { const t = new Date(air.hourly.time[i]).getTime(); if (v != null && v > mx && t > Date.now() - 36e5 && t < Date.now() + 48 * 36e5) { mx = v; at = air.hourly.time[i]; } });
      if (at) add('calima', mx >= 250 ? 1 : mx >= 100 ? 0 : -1, 'Calima', `Polvo en suspensión de hasta ${Math.round(mx)} µg/m³ ${dayLabel(at)}. Mala visibilidad y aire cargado.`, at);
    }
    return out.sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level));
  }

  // Avisos oficiales (AEMET a través de Meteoalarm). Devuelve null si no se pueden leer.
  async function fetchOfficial() {
    try {
      const r = await fetch(METEOALARM, { cache: 'no-store' });
      if (!r.ok) return null;
      const j = await r.json();
      const out = [];
      const now = Date.now();
      for (const w of j.warnings || []) {
        const infos = (w.alert && w.alert.info) || [];
        const info = infos.find(i => /^es/i.test(i.language || '')) || infos[0];
        if (!info) continue;
        const areas = (info.area || []).map(a => a.areaDesc || '').join(' · ');
        if (!/poniente|almer/i.test(areas)) continue;
        const exp = new Date(info.expires || info.ends || 0).getTime();
        if (exp && exp < now) continue;
        const lv = ((info.parameter || []).find(p => p.valueName === 'awareness_level') || {}).value || '';
        const level = /red|rojo/i.test(lv) ? 'red' : /orange|naranja/i.test(lv) ? 'orange' : /yellow|amarillo/i.test(lv) ? 'yellow' : null;
        if (!level) continue;
        out.push({
          kind: 'oficial-' + (w.uuid || info.event), level, levelName: LNAME[level],
          title: info.event || info.headline || 'Aviso', source: 'aemet',
          text: [info.description || info.headline || '', areas].filter(Boolean).join(' — '),
          when: info.onset || info.effective || '', until: info.expires || ''
        });
      }
      return out.sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level));
    } catch (e) { return null; }
  }

  async function getJSON(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }

  g.WX = { SERVER, sharedScores, rainNear, nearText, airUrl, dustWord, aqiWord, summary, MODELS, forecastUrl, rainUrl, rainNowByModel, readVotes, addVote, scores, localHourKey, marineUrl, computeAlerts, fetchOfficial, getJSON, dayLabel };
})(self);
