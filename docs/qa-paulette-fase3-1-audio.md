# Paulette — Fase 3.1: preparación de audios

Estado: preparado localmente; no publicado.

## Rutas definitivas

El checkout real de Firebase Hosting usa `.` como raíz pública y la invitación vive en `Invitaciones/paulette/`. Por eso las carpetas preparadas son:

- Local: `Invitaciones/paulette/audio/inicio/`
- URL pública: `/invitaciones/paulette/audio/inicio/inicio.mp3`
- Local: `Invitaciones/paulette/audio/invitacion/`
- URL pública: `/invitaciones/paulette/audio/invitacion/invitacion.mp3`

Cada carpeta contiene únicamente un `README.md`; no se agregó música de prueba ni un MP3 ficticio.

## Configuración

Los nombres se centralizan en `invitaciones/paulette/event-data.js`:

```js
audio: {
  intro: { src: './audio/inicio/inicio.mp3', enabled: false },
  invitation: { src: './audio/invitacion/invitacion.mp3', enabled: false }
}
```

Para activar una pista después de copiarla, cambiar solo su `enabled` a `true`. No es necesario modificar `main.js`.

## Comportamiento

- Portada: el control de portada intenta reproducir únicamente `intro`.
- Entrada: el audio de portada se pausa y reinicia a `currentTime = 0`; después se intenta iniciar `invitation` por el gesto del botón.
- Interior: el control existente permite reproducir/pausar únicamente `invitation`.
- Al cambiar de pista se pausa y reinicia la anterior.
- `pagehide` limpia ambos reproductores.
- Ambos elementos usan `preload="none"` y no reciben `src` cuando `enabled:false`.
- Si no hay MP3 habilitado, no se genera ninguna solicitud de audio, no aparece 404 y la invitación continúa funcionando.

## QA

Probado en Chromium y WebKit con ambos MP3 ausentes:

- Entrada desde portada: correcta.
- Audio de portada e interior: sin `src`, sin errores de consola ni red.
- Audio de portada no queda activo al entrar.
- Audio interior no se reproduce sin archivo habilitado.
- Cuenta regresiva, QR, Google Maps y layout no se modifican.

## Próximo paso antes de publicar

Copiar `inicio.mp3` y `invitacion.mp3` en sus carpetas correspondientes, cambiar sus flags `enabled` a `true`, probar reproducción con gesto en Safari/Chrome y después revisar el diff antes de desplegar.

