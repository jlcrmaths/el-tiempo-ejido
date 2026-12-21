# Servidor de la app (Cloudflare Worker, gratis)

Guarda las claves de AEMET y OpenWeatherMap (nunca llegan al móvil ni a GitHub) y suma los votos de «¿llueve de verdad?» de todos los usuarios.

1. Crea una cuenta gratis en https://dash.cloudflare.com
2. **Workers & Pages → Create → Worker** (plantilla «Hello World»). Nombre: `tiempo-ejido`. **Deploy**.
3. **Edit code**: borra lo que hay, pega el contenido de `worker.js` y pulsa **Deploy**.
4. **Storage & Databases → KV → Create**: nombre `VOTOS`.
5. En el Worker: **Settings → Bindings → Add → KV namespace**. Nombre de la variable: `VOTOS`; espacio: `VOTOS`.
6. En el Worker: **Settings → Variables and Secrets → Add**, tipo **Secret**:
   - `AEMET_KEY` = tu clave de AEMET OpenData
   - `OWM_KEY` = tu clave de OpenWeatherMap (opcional)
7. Abre `https://tiempo-ejido.<tu-subdominio>.workers.dev/estado`. Debe decir `"aemet":true` y `"votos":true`.
8. Pon esa dirección en `SERVER` al principio de `alerts.js` (sin barra final).

Límites: el plan gratis da 100.000 peticiones al día. Las imágenes se guardan 5-10 minutos en Cloudflare, así que muchos usuarios gastan muy poco de cada clave.
