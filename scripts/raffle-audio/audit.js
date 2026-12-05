import { createRaffleAudio } from '../../ruletas/rifas/raffle-audio.js?v=winner-show-1';
import { AUDIO_THEMES } from '../../ruletas/rifas/raffle-audio-assets.js?v=christmas-piano-3';
import { THEMES } from '../../ruletas/rifas/raffle-themes.js?v=studio-1';

const labels = { idle: 'Ambiente', start: 'Inicio', spinning: 'Giro', brake: 'Frenado',
  settling: 'Detención', winner: 'Ganador', return: 'Regreso al ambiente' };
const select = document.querySelector('#theme');
const volume = document.querySelector('#volume');
const mute = document.querySelector('#mute');
const output = document.querySelector('#status');
const ruler = document.querySelector('#transport');
const title = document.querySelector('#composition');
const audio = createRaffleAudio({ onState: state => {
  output.value = state.error || (state.preview === 'playing' ? 'Muestra en reproducción' :
    state.theme ? `${labels[state.phase]} · ${state.loaded.find(entry => entry.theme === state.theme)?.stems.length ?? 0}/2 recursos` : 'Audio detenido');
} });
let run = 0;
let timer = 0;

for (const key of Object.keys(AUDIO_THEMES)) select.add(new Option(THEMES[key].name, key));
function updateTitle() {
  const { title: name, style, bpm } = AUDIO_THEMES[select.value];
  title.value = `${name} · ${style} · ${bpm} BPM`;
}
updateTitle();
if (!audio.supported) {
  output.value = 'Este navegador no ofrece Web Audio.';
  for (const button of document.querySelectorAll('[data-phase]')) button.disabled = true;
}

select.addEventListener('change', () => {
  run += 1;
  clearTimeout(timer);
  audio.stopPreview();
  updateTitle();
  if (audio.state().theme) void audio.enterStage(select.value);
});
volume.addEventListener('input', () => audio.setVolume(Number(volume.value) / 100));
mute.addEventListener('click', () => {
  const enabled = !audio.state().enabled;
  mute.textContent = enabled ? 'Silenciar' : 'Activar sonido';
  mute.setAttribute('aria-pressed', String(!enabled));
  audio.setEnabled(enabled);
  if (enabled) void audio.prepare();
});

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function waitForLayers(key, id) {
  for (let attempt = 0; attempt < 70 && id === run; attempt += 1) {
    if (audio.state().loaded.find(entry => entry.theme === key)?.stems.length === 2) return true;
    if (audio.state().error) return false;
    await delay(45);
  }
  return false;
}

document.querySelector('.buttons').addEventListener('click', async event => {
  const action = event.target.closest('button')?.dataset.phase;
  if (!action) return;
  const id = ++run;
  const key = select.value;
  clearTimeout(timer);
  if (action === 'stop') {
    audio.stopPreview();
    audio.leaveStage();
    return;
  }
  if (action === 'preview') {
    audio.leaveStage();
    void audio.playPreview(key);
    return;
  }
  if (action === 'seam') audio.leaveStage();
  if (!await audio.enterStage(key, true, action === 'seam' ? AUDIO_THEMES[key].ambient - 1.7 : 0) || id !== run) return;
  if (!await waitForLayers(key, id) || id !== run) return;
  if (action === 'seam') return;
  audio.transition(action);
  if (action === 'start' || action === 'spinning' || action === 'brake') {
    let counter = 0;
    const clicks = () => {
      const speed = action === 'brake' ? Math.max(.04, 1 - counter / 12)
        : action === 'start' ? Math.min(.9, .24 + counter * .12) : .9;
      audio.motion(speed);
      audio.tick(speed);
      counter += 1;
      if (counter < 12) timer = setTimeout(clicks, 100 + (1 - speed) ** 2 * 590);
    };
    clicks();
  }
});

setInterval(() => {
  const state = audio.state();
  if (!state.theme) { ruler.value = ''; return; }
  const duration = AUDIO_THEMES[state.theme].ambient;
  const status = state.ambient === 'playing' ? 'ambiente en reproducción' : 'ambiente pausado';
  ruler.value = `${(state.transportTime % duration).toFixed(1)} / ${duration.toFixed(1)} s · ${status}`;
}, 240);
