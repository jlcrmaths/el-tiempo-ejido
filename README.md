# El tiempo en El Ejido

App web gratuita e instalable en Android (PWA) con el tiempo de El Ejido y alrededores.

- Web: https://jlcrmaths.github.io/el-tiempo-ejido/
- Servidor propio: https://tiempo-ejido.mathgymdcr.workers.dev (Cloudflare Worker, carpeta `servidor/`)
- Instalar: abrir la web en Chrome del móvil → menú ⋮ → «Instalar aplicación».
- Recibir cambios: botón **Actualizar** de la app. En cada cambio hay que subir `VERSION` en `sw.js`.

## Archivos

| Archivo | Qué hace |
|---|---|
| `index.html`, `style.css` | Página y diseño (tema claro/oscuro) |
| `app.js` | Lógica de la página: mapa, radar, proveedores, playas, ubicaciones |
| `alerts.js` | Código compartido con el service worker: previsión, avisos, alarma de lluvia y votos. Aquí está `SERVER` |
| `sw.js` | Service worker: funciona sin conexión, notificaciones, resumen diario y avisos en segundo plano |
| `servidor/worker.js` | Servidor en Cloudflare: guarda las claves de AEMET y OpenWeatherMap y suma los votos de todos |
| `servidor/LEEME.md` | Cómo montar el servidor paso a paso |

Las claves de AEMET y OpenWeatherMap están solo en Cloudflare como secretos (`AEMET_KEY`, `OWM_KEY`). Nunca deben subirse a este repositorio, que es público.

## Lo que ya está hecho

Todo lo de esta lista lo pidió el usuario o salió de ideas que aprobó.

- **Tiempo:** el de ahora, las próximas 48 horas y los 10 días siguientes, para 13 pueblos del Poniente y Almería (con Benahadux y Ugíjar) o para «Mi ubicación».
- **Editar ubicaciones:** buscar y añadir cualquier sitio, quitar los que no se quieran y volver a los de serie.
- **Mapa de radar:**
  - base gris clara u oscura;
  - temperatura de cada pueblo encima, y se elige qué pueblos se ven;
  - zoom solo con los botones + / − / ◎, sin pellizcar;
  - círculo del radio de la alarma y leyenda de colores.
- **Capas del mapa:**
  - radar RainViewer de las últimas 2 horas, que se reproduce solo;
  - radar oficial de AEMET (Almería, Málaga, Murcia o España), que sale en el sitio del mapa y se anima con las imágenes que la app va guardando;
  - lluvia y nubes de OpenWeatherMap;
  - nubes del satélite Meteosat de EUMETSAT, en infrarrojo y en color.
- **Avisos:** los oficiales de AEMET vía Meteoalarm para el Poniente. Si no los hay, la app calcula avisos por calor, frío, viento, lluvia, tormenta, costeros y calima.
- **Notificaciones:** de avisos, más un resumen diario a la hora que se elija.
- **Alarma de lluvia cercana:** radio de 3, 5, 10 o 20 km sobre el radar. Ignora los ecos débiles para no dar falsos avisos.
- **Proveedores:** Auto, ECMWF, GFS, ICON, Météo-France y UK Met. Una tabla compara qué dice cada uno.
- **¿Llueve de verdad?:** pregunta cuando algún proveedor prevé lluvia. Los votos de todos los usuarios se suman en el servidor y salen los aciertos de cada proveedor (★ el que más acierta). Cuenta un voto por móvil, hora y pueblo.
- **Aire y calima:** calidad del aire y polvo sahariano, con una gráfica de 48 horas.
- **Viento y playas:**
  - Poniente o Levante, y cuándo cambia;
  - playas por zonas (El Ejido, Roquetas, Adra) con el agua, las olas, una valoración para bañarse y aviso de UV.
- **Diseño limpio:** sin apartado de claves y con textos de una línea como mucho.
- **Widget de Android** para la app Claude: «Tiempo El Ejido», un artifact aparte.

## Lo que falta o hay que vigilar

- **Clave de AEMET:** caduca a los 3 meses de pedirla, hacia finales de marzo de 2027. Hay que pedir una nueva en AEMET OpenData y cambiar el secreto `AEMET_KEY` en Cloudflare.
- **Radares de AEMET que fallan:** el radar nacional y el regional «al» devuelven «Error al obtener los datos». Por eso se usan Almería (am), Málaga y Murcia. Conviene volver a probarlos más adelante.
- **Météo-France:** a veces no da datos para esta zona y sale «–».
- **Capas del satélite:** no se han podido comprobar a la vista desde aquí. Falta revisarlas en el móvil.
- **Avisos con la app cerrada:** Android decide cuándo despierta la app web, así que la alarma de lluvia y los avisos pueden llegar tarde.
- **Animación de AEMET:** al abrir la app por primera vez solo hay una imagen. Se anima cuando la app lleva un rato abierta.
- **Ubicaciones:** todavía no se puede cambiar el nombre de un sitio ni reordenar la lista.
- **Widget de Android:** no usa todavía el servidor ni las ubicaciones editadas.

## Proyectos de futuro

Son propuestas, todavía sin decidir con el usuario.

1. **Animación de AEMET desde el primer momento.** El servidor guardaría cada 10 minutos la imagen del radar con una tarea programada de Cloudflare (Cron), y todos verían la animación de la última hora nada más abrir la app.
2. **Avisos al momento con la app cerrada.** El servidor miraría el radar cada pocos minutos y mandaría notificaciones push a cada móvil según su ubicación y su radio. Sería más fiable que depender de Android.
3. **Mapa de votos.** Mostrar en el mapa dónde los usuarios han dicho que llueve en la última hora.
4. **Ranking por pueblos y por épocas.** Qué proveedor acierta más en cada pueblo y en cada estación del año.
5. **Widget conectado al servidor**, con los aciertos de los proveedores y la alarma de lluvia.
6. **Publicarla en Google Play** como app de Android que envuelve la web (TWA), para instalarla desde la tienda.
7. **Cambiar el nombre y el orden** de las ubicaciones.

## Fuentes de datos

- Open-Meteo: previsión, varios modelos, mar, calidad del aire y búsqueda de sitios.
- RainViewer: radar.
- AEMET OpenData: radar oficial, a través del servidor.
- Meteoalarm: avisos oficiales.
- EUMETSAT: satélite.
- OpenWeatherMap: capas de lluvia y nubes, a través del servidor.
- Mapa: © Esri y OpenStreetMap.
