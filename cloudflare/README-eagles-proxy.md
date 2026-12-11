# Eventora Sports Proxy

`eagles-sports-proxy.js` expone `GET https://eventora-eagles-sports-proxy.luispablomoncada584.workers.dev/api/eagles/schedule?season=2026`. Intenta ESPN para marcador en vivo y, si el acceso de Cloudflare recibe `403`, usa el release oficial de nflverse para calendario y resultados finales.

## Publicación

Crear un Worker de Cloudflare con este módulo y enrutar únicamente `/api/eagles/*` hacia él. El dominio público de Eventora debe conservar el hosting estático para `/eagles/*`.

El Worker:

- valida el método, origen, temporada y forma básica de la respuesta;
- normaliza `WSH`/`WAS` y `JAC`/`JAX`;
- elimina duplicados por `event.id`;
- conserva marcadores, estado, cuarto, reloj, posesión, down, distancia y probabilidades disponibles;
- aplica un límite de 12 solicitudes por IP y ventana de 60 segundos, timeout de 9 segundos por semana y caché de respuesta de 15 segundos;
- marca explícitamente `liveCoverage: "none"` cuando usa nflverse: no convierte resultados finales en marcadores en vivo;
- nunca genera resultados ficticios si ESPN falla.

La red de Cloudflare puede recibir `403` de ESPN aunque el navegador tenga acceso CORS. En ese caso el frontend conserva la última captura y utiliza el respaldo directo ESPN verificado; el Worker no inventa ni completa resultados.
