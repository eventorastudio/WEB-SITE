# Música y ambientación de la ruleta

Las 12 bandas sonoras incluyen melodías, progresiones, bajo y arreglos instrumentales. Las partituras editables están en `scripts/raffle-audio/scores.py` y `scripts/raffle-audio/winter_score.py`. El render usa instrumentos muestreados de FluidR3 GM2, programación de la interpretación por MIDI y síntesis de efectos en Python. La mezcla, normalización y compresión se hacen localmente. [Créditos, fuente y licencias](../scripts/raffle-audio/LICENSES.md).

## Refinamiento del tema Navidad

El tema Navidad usa «Coro de invierno», el arreglo instrumental de piano en **Do mayor, 4/4 y 96 BPM**. La progresión y las 36 notas del intermedio provienen de la tablatura entregada por Luis. El acompañamiento incluye arpa, cuerdas, violonchelo, corno y campanas tubulares. El intermedio empieza en el segundo 40.

La capa de giro dura 12,5 s y se repite cinco veces por cada vuelta del ambiente de 62,5 s. El inicio, los cruces, el frenado y la fanfarria usan el piano y la instrumentación del arreglo. La muestra local y la versión de la ruleta comparten la partitura. La versión de la ruleta usa una mezcla ajustada para reproducirse en ciclo. Los 33 MP3 de los otros once temas se compararon por SHA-256 y coincidieron con la fase anterior.

## Cómo escuchar en local

Desde la raíz del repositorio, inicia el servidor local.

```powershell
python -m http.server 8914 --bind 127.0.0.1
```

- [Ruleta](http://127.0.0.1:8914/ruletas/rifas/). Elige un tema y pulsa **Escuchar** para probar la muestra. Desde la ruleta puedes silenciar y recuperar el volumen seleccionado. Los estados de audio siguen el movimiento del giro.
- [Auditor musical](http://127.0.0.1:8914/scripts/raffle-audio/audit.html). Selecciona un tema y prueba ambiente, arranque, giro, frenado, ganador y retorno con los botones individuales. **Probar empalme** permite escuchar el final y el principio del ciclo. Sirve la raíz del repositorio para acceder al auditor, que el empaquetado público excluye.

## Reproducción y mezcla

| Estado | Comportamiento |
| --- | --- |
| Ambiente | El tema activo se reproduce en ciclo. El archivo se solicita al activar el sonido mediante un gesto. |
| Inicio | El efecto de arranque de cada tema comparte el evento que inicia la animación. |
| Giro | Una capa de intensidad entra en fase con el ambiente. Los cruces de la rueda disparan golpes breves limitados en frecuencia. |
| Desaceleración | El motor ajusta la intensidad con la velocidad calculada en cada cuadro. El efecto de tensión se mantiene hasta que termina el giro. |
| Ganador | La fanfarria entra al revelar al ganador y atenúa la mezcla ambiental. Las 12 fanfarrias duran 4,38 s. |
| Retorno | El nivel ambiental se recupera de forma gradual. El ciclo continúa en su posición musical. |

El motor comparte un `AudioContext` y un volumen maestro. Cada tema consta de dos bucles MP3 sincronizados y un archivo con cuatro efectos temporizados. La previsualización solicita la pista ambiental del tema elegido y comparte su descarga al abrir la ruleta. Los cambios de tema hacen fundidos breves y liberan los recursos en memoria del tema anterior. La mezcla responde a los cambios de visibilidad y reanuda el contexto cuando el navegador lo permite. El archivo de organización de efectos incluye el arranque, el golpe de cruce, la desaceleración y la fanfarria.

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
| JavaScript del sistema sonoro, sin comprimir | 19 077 B | 18 499 B |
| MP3 solicitados al abrir la página sin interacción | 0 B | 0 B |
| Audio para una previsualización | 0 B | aprox. 0,63–0,84 MiB |
| Audio para activar un tema completo, incluida su música de muestra | 0 B | 894 456–1 145 389 B |
| Audio en el repositorio para los 12 temas | 0 B | 12 257 249 B (11,69 MiB) |

El sistema anterior generaba el sonido con Web Audio en el navegador. El nuevo transfiere el audio renderizado del tema activo y difiere el resto. Las cifras corresponden a archivos en disco sin cabeceras HTTP, y la precarga y liberación en memoria son independientes de la caché HTTP del navegador.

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
- **Chrome y Microsoft Edge**. Se comprobó la reproducción en escritorio, los controles de audio, la recuperación tras suspender la página y el flujo de sorteo. En Chromium también se usaron perfiles Android y tableta. El auditor automatizado recorrió los 12 temas y verificó los seis estados, la previsualización y la continuidad del ciclo. También comprobó la carga selectiva, el fundido entre temas y el retorno al ambiente tras silenciar una fanfarria.
- **WebKit con perfil iPhone**. Se comprobó navegación, animación y resultado del sorteo en la primera fase. WebKit de Playwright en Windows carecía de `AudioContext` en esta prueba. Quedan pendientes la reproducción en Safari real y las pruebas con hardware iPhone y Android.

## Archivos de la entrega

- `ruletas/rifas/raffle-audio.js` se reemplazó con el motor de reproducción y mezcla. Se retiró `ruletas/rifas/raffle-scores.js`.
- `ruletas/rifas/raffle.js`, `ruletas/rifas/index.html` y `ruletas/rifas/raffle.css` integran los estados de la animación y los controles de audio.
- `ruletas/rifas/raffle-audio-assets.js` contiene el catálogo generado. `ruletas/rifas/audio/score-v1/` contiene los 36 MP3.
- `scripts/raffle-audio/scores.py`, `render.py` y `validate.py` contienen partituras, renderizado y validación. `audit.html`, `audit.js` y `browser-check.cjs` proporcionan la auditoría local. `LICENSES.md` contiene los créditos y las licencias.
