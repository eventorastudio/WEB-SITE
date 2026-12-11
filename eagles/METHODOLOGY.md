# Eagles Playoff Tracker — Fase 2

## Fuentes

- ESPN scoreboard vía `cloudflare/eagles-sports-proxy.js`.
- nflverse queda como fuente de auditoría y respaldo de calendarios históricos.
- La interfaz no consulta directamente ESPN en producción: usa `/api/eagles/schedule`.

## Estados separados

1. **Estadístico actual:** incluye partidos en curso como variables aleatorias con marcador, reloj y probabilidad de victoria disponible.
2. **Si terminaran ahora:** aplica el resultado actual de cada partido en vivo como resultado final hipotético.
3. **Oficial matemático:** usa únicamente partidos marcados como `completed`; los partidos en vivo no cambian la clasificación oficial.

## Desempates

El motor aplica, en orden, enfrentamiento directo, porcentaje divisional, juegos comunes, porcentaje de conferencia, fuerza de victoria, fuerza de calendario, rankings combinados de puntos anotados/permitidos, puntos netos comunes, puntos netos totales y touchdowns. Para Wild Card separa equipos de la misma división, aplica el procedimiento divisional y reinicia el desempate cuando se elimina un equipo, como establece la NFL.

Si los datos disponibles no permiten resolver un paso —por ejemplo, touchdowns o un lanzamiento de moneda— el resultado no se usa para declarar eliminación matemática concluyente.

## Viabilidad matemática

- Con 12 o menos partidos restantes se exploran exhaustivamente los tres resultados posibles por partido: visita, local y empate.
- Con más partidos se usa una búsqueda de testigos y una cota superior; encontrar un testigo demuestra supervivencia, pero no encontrarlo no demuestra eliminación.
- Por esa razón el producto solo muestra **Eliminado matemáticamente** cuando existe una prueba concluyente. En cualquier otro caso muestra **Estado matemático no verificado**.

## Simulación

La simulación corre en Web Worker con 50,000 iteraciones base, 250,000 si la probabilidad está por debajo de 5% y hasta 1,000,000 si está por debajo de 1% y el espacio restante es suficientemente pequeño. Se muestra un intervalo de Wilson al 95%.

## Limitaciones conocidas

- ESPN no siempre entrega probabilidad de victoria, posesión, touchdowns o todos los campos de situación; en ese caso el motor conserva el dato como desconocido y usa un modelo transparente solo para la probabilidad estadística.
- La NFL no publica un resultado de moneda antes de que ocurra; ese paso no debe presentarse como certeza.
- La versión 2.0 no sustituye un feed comercial de play-by-play para latencia sub-segundo.
