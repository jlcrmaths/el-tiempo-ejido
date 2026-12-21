// Servidor de "El tiempo en El Ejido" (Cloudflare Worker, plan gratuito).
// Guarda las claves de AEMET y OpenWeatherMap como secretos (AEMET_KEY, OWM_KEY): nunca llegan al móvil.
// Suma los votos de "¿llueve de verdad?" de todos los usuarios en KV (enlace VOTOS).
const ORIGINS = ['https://jlcrmaths.github.io', 'http://localhost:8099'];
const MODELS = ['best_match', 'ecmwf_ifs025', 'gfs_seamless', 'icon_seamless', 'meteofrance_seamless', 'ukmo_seamless'];
const RADARS = { am: 'red/radar/regional/am', ml: 'red/radar/regional/ml', mu: 'red/radar/regional/mu', nacional: 'red/radar/nacional' };
const OWM_LAYERS = ['precipitation_new', 'clouds_new'];

function cors(req, res) {
  const o = req.headers.get('Origin');
  const h = new Headers(res.headers);
  if (ORIGINS.includes(o)) { h.set('Access-Control-Allow-Origin', o); h.set('Vary', 'Origin'); }
  h.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  h.set('Access-Control-Allow-Headers', 'Content-Type');
  return new Response(res.body, { status: res.status, headers: h });
}
const json = (o, s = 200, cache = 0) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': cache ? `public, max-age=${cache}` : 'no-store' } });

// Respuestas compartidas por todos durante unos minutos: así no se gastan las claves.
async function cached(req, ttl, make) {
  const cache = caches.default, key = new Request(new URL(req.url).toString(), { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await make();
  if (res.ok) {
    const r = new Response(res.body, res); r.headers.set('Cache-Control', `public, max-age=${ttl}`);
    await cache.put(key, r.clone()); return r;
  }
  return res;
}

async function aemetRadar(req, env, code) {
  const path = RADARS[code];
  if (!path) return json({ error: 'radar desconocido' }, 404);
  if (!env.AEMET_KEY) return json({ error: 'sin clave de AEMET en el servidor' }, 503);
  return cached(req, 300, async () => {
    const r = await fetch(`https://opendata.aemet.es/opendata/api/${path}?api_key=${encodeURIComponent(env.AEMET_KEY)}`);
    const j = await r.json().catch(() => ({}));
    if (!j.datos) return json({ error: j.descripcion || 'AEMET no da datos ahora' }, 502);
    const img = await fetch(j.datos);
    if (!img.ok) return json({ error: 'AEMET no da la imagen' }, 502);
    // AEMET la sirve con un tipo equivocado: aquí va como GIF.
    return new Response(img.body, { headers: { 'Content-Type': 'image/gif' } });
  });
}

async function owmTile(req, env, layer, z, x, y) {
  if (!OWM_LAYERS.includes(layer) || +z > 12) return new Response('', { status: 404 });
  if (!env.OWM_KEY) return new Response('', { status: 503 });
  return cached(req, 600, () => fetch(`https://tile.openweathermap.org/map/${layer}/${z}/${x}/${y}.png?appid=${encodeURIComponent(env.OWM_KEY)}`));
}

async function readScores(env) {
  const s = (await env.VOTOS.get('scores', 'json')) || { votes: 0, models: {} };
  MODELS.forEach(m => { s.models[m] = s.models[m] || { hit: 0, n: 0 }; });
  return s;
}

async function vote(req, env) {
  let v; try { v = await req.json(); } catch (e) { return json({ error: 'json' }, 400); }
  const client = String(v.client || '').slice(0, 40), place = String(v.place || '').slice(0, 30), at = String(v.at || '');
  if (!/^[\w-]{8,40}$/.test(client) || !/^[a-z0-9_-]{2,30}$/.test(place) || !/^\d{4}-\d\d-\d\dT\d\d/.test(at) || typeof v.rain !== 'boolean') return json({ error: 'voto no válido' }, 400);
  // Solo votos de la hora actual (con margen), uno por móvil, hora y pueblo.
  if (Math.abs(Date.parse(at.slice(0, 13) + ':00:00+01:00') - Date.now()) > 3 * 3600e3) return json({ error: 'fuera de hora' }, 400);
  const ip = req.headers.get('CF-Connecting-IP') || '';
  const day = new Date().toISOString().slice(0, 10);
  const ipKey = 'ip:' + day + ':' + ip, n = +(await env.VOTOS.get(ipKey) || 0);
  if (n >= 40) return json({ error: 'demasiados votos hoy' }, 429);
  const dupKey = `v:${client}:${place}:${at.slice(0, 13)}`;
  if (await env.VOTOS.get(dupKey)) return json(await readScores(env));
  const s = await readScores(env);
  for (const m of MODELS) {
    const mm = v.preds && v.preds[m];
    if (typeof mm !== 'number' || !isFinite(mm)) continue;
    s.models[m].n++; if ((mm >= 0.1) === v.rain) s.models[m].hit++;
  }
  s.votes++;
  await env.VOTOS.put('scores', JSON.stringify(s));
  await env.VOTOS.put(dupKey, '1', { expirationTtl: 2 * 86400 });
  await env.VOTOS.put(ipKey, String(n + 1), { expirationTtl: 86400 });
  return json(s);
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return cors(req, new Response(null, { status: 204 }));
    const p = new URL(req.url).pathname;
    let m, res;
    try {
      if (p === '/' || p === '/estado') res = json({ ok: true, aemet: !!env.AEMET_KEY, owm: !!env.OWM_KEY, votos: !!env.VOTOS });
      else if ((m = p.match(/^\/aemet\/radar\/(\w+)$/))) res = await aemetRadar(req, env, m[1]);
      else if ((m = p.match(/^\/owm\/(\w+)\/(\d+)\/(\d+)\/(\d+)\.png$/))) res = await owmTile(req, env, ...m.slice(1));
      else if (p === '/votos' && req.method === 'GET') res = json(await readScores(env), 200, 60);
      else if (p === '/votos' && req.method === 'POST') res = await vote(req, env);
      else res = json({ error: 'no existe' }, 404);
    } catch (e) { res = json({ error: 'fallo del servidor' }, 500); }
    return cors(req, res);
  }
};
