# Créditos y licencias del audio de la ruleta

Las partituras, los arreglos y los efectos de Eventora para los 12 temas se encuentran en `scores.py`, `winter_score.py` y `render.py`. El arreglo de Navidad incorpora la progresión y la tablatura entregadas por Luis y se interpreta con los instrumentos indicados abajo. Los efectos adicionales se sintetizaron durante el renderizado, a partir de código y semillas reproducibles.

## FluidR3 GM2

Los MP3 incluyen interpretaciones renderizadas con el banco de instrumentos **FluidR3 GM2-2.SF2** de Frank Wen. La copia usada procede del [archivo de SoundFonts de MuseScore en OSUOSL](https://ftp.osuosl.org/pub/musescore/soundfont/). El [registro oficial de copyright de Debian](https://metadata.ftp-master.debian.org/changelogs/main/f/fluid-soundfont/fluid-soundfont_3.1-5.3_copyright) identifica la licencia del banco original como MIT. El SoundFont con sus muestras aisladas se usa localmente durante el renderizado.

SHA-256 de `FluidR3 GM2-2.SF2` usado en el render original:

```text
2ae766ab5c5deb6f7fffacd6316ec9f3699998cce821df3163e7b10a78a64066
```

Copyright © 2000–2002, 2008 Frank Wen

> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the “Software”), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in
> all copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED “AS IS”, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

## Herramientas locales

- FluidSynth 2.6.3, LGPL. [Distribución oficial](https://github.com/FluidSynth/fluidsynth/releases/tag/v2.6.3).
- FFmpeg 9.0.2, LGPL o GPL según las opciones de la compilación. [Documentación legal de FFmpeg](https://ffmpeg.org/legal.html).
- NumPy 2.5.5, BSD de tres cláusulas. [Licencia de NumPy](https://numpy.org/doc/stable/license.html).

Los binarios de estas herramientas se usan en desarrollo. El sitio sirve los MP3 renderizados y utiliza Web Audio para reproducirlos y mezclarlos.
