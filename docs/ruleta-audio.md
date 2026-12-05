# Música y ambientación de la ruleta

Las 12 bandas sonoras incluyen melodías, progresiones, bajo y arreglos instrumentales. Las partituras editables están en `scripts/raffle-audio/scores.py` y `scripts/raffle-audio/winter_score.py`. El render usa instrumentos muestreados de FluidR3 GM2, programación de la interpretación por MIDI y síntesis de efectos en Python. La mezcla, normalización y compresión se hacen localmente. [Créditos, fuente y licencias](../scripts/raffle-audio/LICENSES.md).

## Refinamiento del tema Navidad

El tema Navidad usa «Coro de invierno», el arreglo instrumental de piano en **Do mayor, 4/4 y 96 BPM**. La progresión y las 36 notas del intermedio provienen de la tablatura entregada por Luis. El acompañamiento incluye arpa, cuerdas, violonchelo, corno y campanas tubulares. El intermedio empieza en el segundo 40.

La pista ambiental dura 62,5 s. La fanfarria conserva el piano y la instrumentación del arreglo. La muestra local y la versión de la ruleta comparten la partitura. La versión de la ruleta usa una mezcla ajustada para reproducirse en ciclo.

## Cómo escuchar en local

Desde la raíz del repositorio, inicia el servidor local.

```powershell
python -m http.server 8914 --bind 127.0.0.1
```

- [Ruleta](http://127.0.0.1:8914/ruletas/rifas/). Elige un tema y pulsa **Escuchar** para probar la muestra. Desde la ruleta puedes silenciar y recuperar el volumen seleccionado. Los estados de audio siguen el movimiento del giro.
- [Auditor musical](http://127.0.0.1:8914/scripts/raffle-audio/audit.html). Selecciona un tema y prueba ambiente, arranque, giro, frenado, ganador y retorno con los botones individuales. **Escuchar el empalme del loop** reproduce el final y el principio del ciclo. Sirve la raíz del repositorio para acceder al auditor, que el empaquetado público excluye.

## Reproducción y mezcla

| Estado | Comportamiento |
| --- | --- |
| Ambiente | El tema activo se reproduce en ciclo. El archivo se solicita al activar el sonido mediante un gesto. |
| Inicio | El motor guarda la posición exacta del ambiente y lo detiene con un fundido breve. |
| Giro | Se escucha únicamente la rodadura mecánica y el clic de cada sector detectado. |
| Desaceleración | La rodadura pierde intensidad y velocidad hasta apagarse al detenerse la rueda. |
| Ganador | Se reproduce la fanfarria del tema durante 4,38 s. El ambiente permanece en pausa mientras el resultado está abierto. |
| Retorno | Al cerrar el resultado, el ambiente reanuda su posición con un fundido breve. |

El motor comparte un `AudioContext` y un volumen maestro. Al activar el tema elegido solicita su ambiente y su archivo de fanfarria. La rodadura y los cruces se sintetizan localmente a partir de la velocidad de la rueda. La previsualización comparte su descarga al abrir la ruleta. Los cambios de tema hacen fundidos breves y liberan los recursos en memoria del tema anterior. La mezcla responde a los cambios de visibilidad y reanuda el contexto cuando el navegador lo permite.

## Revelación del ganador

La revelación usa una escena a pantalla completa y mantiene visibles el nombre, el folio, el premio y la descarga de la tarjeta. Cada tema configura sus propios gráficos y trayectorias. Navidad tiene nieve, Halloween murciélagos, Casino fichas y Galaxia órbitas. Si el dispositivo solicita movimiento reducido, la tarjeta aparece con el diseño estático del tema.

## Resultados por tema

| Tema | Instrumentos y carácter del arreglo | BPM | Ambiente (s) | LUFS-I | Pico dBTP | Salto PCM en el empalme | Tres MP3 (B) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Eventora | Piano, cuerdas, campanas y percusión orquestal | 104 | 55,38 | −19,94 | −6,48 | 0,0114 | 1 019 791 |
| Navidad | Piano en Do mayor, arpa, cuerdas y campanas tubulares | 96 | 62,50 | −19,93 | −6,01 | 0,0154 | 1 145 389 |
| Halloween | Órgano, pizzicato, campanas y efecto de theremín | 102 | 56,47 | −19,94 | −8,17 | 0,0166 | 1 017 441 |
| Fiesta | Sintetizadores, palmas, bombo y bajo electrónico | 132 | 58,18 | −19,92 | −6,60 | 0,0129 | 1 043 250 |
| Casino | Metales, saxofón, contrabajo, piano jazz y swing | 138 | 55,65 | −19,94 | −6,82 | 0,0120 | 1 005 268 |
| Neón | Bajo synthwave, arpegios, batería retro y pulsos digitales | 122 | 47,21 | −19,93 | −7,06 | 0,0006 | 894 456 |
| Aloha | Rasgueos con cuerdas de nailon, guitarra con deslizamientos, steel drums y percusión tropical | 108 | 53,33 | −19,96 | −4,62 | 0,0044 | 988 184 |
| Galaxia | Pads, arpegios espaciales, percusión cinematográfica y resonancias | 100 | 57,60 | −19,94 | −5,80 | 0,0255 | 1 053 437 |
| Primavera | Flauta, guitarra, piano, glockenspiel y aves sintetizadas | 112 | 51,43 | −19,95 | −8,91 | 0,0088 | 941 842 |
| Hielo | Celesta, arpa, campanas, cuerdas y reverberación | 92 | 54,78 | −19,95 | −6,41 | 0,0134 | 1 000 095 |
| Romance | Piano, violines, arpa y guitarra acústica en compás ternario | 86 | 58,60 | −19,95 | −6,01 | 0,0021 | 1 057 878 |
| Medianoche | Piano eléctrico, saxofón, bajo profundo y batería downtempo | 96 | 60,00 | −19,94 | −7,87 | 0,0133 | 1 090 218 |

Las mediciones corresponden al MP3 ambiental decodificado. El salto está expresado en amplitud PCM normalizada. El validador también comprueba la duración y nivel de la capa de giro, actividad de cada uno de los 48 tramos de efectos, 36 archivos diferentes y 12 melodías fuente distintas. La normalización está centrada en −20 LUFS. La revisión auditiva pendiente corresponde a la mezcla del arreglo de Navidad con los efectos de la ruleta.

### Peso antes y después

| Recurso | Antes | Ahora |
| --- | ---: | ---: |
| JavaScript del sistema sonoro, sin comprimir | 19 077 B | 21 334 B |
| MP3 solicitados al abrir la página sin interacción | 0 B | 0 B |
| Audio para una previsualización | 0 B | aprox. 0,63–0,84 MiB |
| Audio para activar un tema completo, incluida su música de muestra | 0 B | 830 884–1 044 827 B |
| Audio en el repositorio para los 12 temas | 0 B | 12 257 249 B (11,69 MiB) |

El sistema inicial generaba todo el sonido con Web Audio. El actual descarga dos MP3 por tema activo. El repositorio conserva los 36 MP3 del catálogo, incluidas las capas musicales de giro de la primera versión. Las cifras corresponden a archivos en disco sin cabeceras HTTP.

## Regeneración y pruebas

Instala Python y NumPy (`python -m pip install numpy`), además de FluidSynth y FFmpeg. Descarga y extrae el banco de instrumentos indicado en [las licencias](../scripts/raffle-audio/LICENSES.md). Los ejecutables pueden estar en `PATH` o recibir rutas con `--fluidsynth` y `--ffmpeg`.

```powershell
python -B scripts/raffle-audio/render.py --soundfont 'C:/ruta/FluidR3 GM2-2.SF2' --midi-dir 'C:/ruta/eventora-midi'
python -B scripts/raffle-audio/validate.py
npm test
```

`--midi-dir` es opcional y exporta los MIDI intermedios de la pista ambiental, la capa de giro y los efectos de cada tema. `--theme christmas` regenera únicamente ese tema y actualiza el manifiesto. Después de cambiar el banco o la versión de las herramientas, vuelve a ejecutar la validación y compara los resultados. `validate.py --json` recibe una ruta opcional para guardar un informe de todas las mediciones.

Para repetir la auditoría automatizada con el servidor local abierto, instala Playwright en el entorno de desarrollo y descarga sus motores. `EVENTORA_CHROME=chrome` usa Google Chrome instalado. Las variables `EVENTORA_CHROMIUM=0`, `EVENTORA_EDGE=0` y `EVENTORA_WEBKIT=0` permiten omitir el grupo correspondiente y repetir los demás de forma independiente.

```powershell
npm install --no-save --package-lock=false playwright
npx playwright install chromium webkit
node scripts/raffle-audio/browser-check.cjs
```

- **Pruebas del repositorio**. Pasaron 66 de 66.
- **Regeneración y empaquetado**. El manifiesto y los tres MP3 de Neón se reprodujeron byte por byte al regenerar sólo ese tema. La compilación local de hosting incluyó los 36 MP3 y excluyó el auditor, las partituras y los scripts de renderizado.
- **Chrome y Microsoft Edge**. Se comprobó la reproducción en escritorio, los controles de audio, la recuperación tras suspender la página y el flujo de sorteo. En Chromium se usaron perfiles Android y tableta. El auditor recorrió los 12 temas y verificó la previsualización, el empalme del ciclo, la pausa del ambiente durante los efectos y la reanudación desde la posición guardada al cerrar el resultado.
- **Revelación**. Se probaron las 12 escenas en escritorio y móvil, además de un perfil de 320 px con movimiento reducido. También se comprobó la presentación de premio, foto, folio y nombre largo.
- **WebKit con perfil iPhone**. Se comprobaron navegación, animación y resultado del sorteo. WebKit de Playwright en Windows carecía de `AudioContext` en esta prueba. La validación de audio en Safari real y dispositivos físicos queda pendiente.

## Archivos de la entrega

- `ruletas/rifas/raffle-audio.js` se reemplazó con el motor de reproducción y mezcla. Se retiró `ruletas/rifas/raffle-scores.js`.
- `ruletas/rifas/raffle.js`, `ruletas/rifas/index.html` y `ruletas/rifas/raffle.css` integran los estados de la animación y los controles de audio. `ruletas/rifas/celebration.js` define las partículas de los 12 temas.
- `ruletas/rifas/raffle-audio-assets.js` contiene el catálogo generado. `ruletas/rifas/audio/score-v1/` contiene los 36 MP3.
- `scripts/raffle-audio/scores.py`, `render.py` y `validate.py` contienen partituras, renderizado y validación. `audit.html`, `audit.js` y `browser-check.cjs` proporcionan la auditoría local. `LICENSES.md` contiene los créditos y las licencias.
