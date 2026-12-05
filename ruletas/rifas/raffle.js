import { buildRange, normalizeLabel, parseTickets } from './tickets.js?v=participants-1';
import { createRaffleAudio } from './raffle-audio.js?v=winner-show-1';
import { createCelebration } from './celebration.js?v=winner-show-1';
import { THEMES } from './raffle-themes.js?v=studio-1';
import { AUDIO_THEMES } from './raffle-audio-assets.js?v=christmas-piano-3';
import { activeEntries, emptySession, nextPrize, openRaffleStore, participant, recordDraw, selectedIndex, updateEventPrizes } from './session.js?v=prize-show-1';
import { installTicketImport } from './ticket-import.js?v=prize-show-1';
import { installEventEditor } from './event-editor.js?v=prize-show-1';
import { displayImage } from './event-images.js?v=budget-1';
import { downloadWinnerCard } from './winner-card.js?v=event-1';
import { createRaffleLighting, spinMotion } from './raffle-lighting.js?v=stage-lighting-2';

const FULL_TURN = Math.PI * 2;
const TOP = -Math.PI / 2;
const STICKER_POSITIONS = {
  preview: [[16, 29, -15], [84, 25, 12], [21, 75, -10], [79, 74, 14]],
  stage: [[9, 28, -13], [91, 26, 12], [10, 73, -10], [90, 74, 15]],
  winner: [[9, 13, -12], [91, 14, 11], [9, 86, -9], [91, 86, 15]],
};
const MOTE_POSITIONS = [[7, 54], [18, 17], [79, 14], [93, 47], [24, 71], [13, 89], [84, 86], [77, 67], [35, 13], [62, 89], [62, 19], [27, 90]];

const setupView = document.querySelector('#setup-view');
const raffleView = document.querySelector('#raffle-view');
const stageActions = document.querySelector('#stage-actions');
const setupForm = document.querySelector('#setup-form');
const modeChoice = setupForm.elements.namedItem('mode');
const themeChoice = setupForm.elements.namedItem('theme');
const themeFeature = document.querySelector('#theme-feature');
const previewName = document.querySelector('#preview-name');
const previewSong = document.querySelector('#preview-song');
const previewSymbol = document.querySelector('#preview-symbol');
const previewTrack = document.querySelector('#preview-track');
const previewTrackLabel = document.querySelector('#preview-track-label');
const previewTrackIcon = document.querySelector('#preview-track-icon');
const volume = document.querySelector('#audio-volume');
const volumeOutput = document.querySelector('#audio-volume-value');
const setupSound = document.querySelector('#setup-sound');
const previewFeedback = document.querySelector('#preview-feedback');
const previewScene = document.querySelector('#preview-scene');
const stageScene = document.querySelector('#stage-scene');
const winnerScene = document.querySelector('#winner-scene');
const stageThemeName = document.querySelector('#stage-theme-name');
const stageThemeSong = document.querySelector('#stage-theme-song');
const stageEmblem = document.querySelector('#stage-emblem');
const spinProgress = document.querySelector('#spin-progress-fill');
const presetField = document.querySelector('#preset-field');
const presetNumber = document.querySelector('#preset-number');
const settings = document.querySelector('#settings');
const cancelSetup = document.querySelector('#cancel-setup');
const form = document.querySelector('#ticket-form');
const input = document.querySelector('#tickets');
const feedback = document.querySelector('#ticket-feedback');
const count = document.querySelector('#ticket-count');
const apply = document.querySelector('#apply');
const example = document.querySelector('#example');
const quickButtons = document.querySelectorAll('[data-range]');
const customFill = document.querySelector('#custom-fill');
const rangeForm = document.querySelector('#range-form');
const rangeType = document.querySelector('#range-type');
const rangeStart = document.querySelector('#range-start');
const rangeEnd = document.querySelector('#range-end');
const rangePadding = document.querySelector('#range-padding');
const rangeWidth = document.querySelector('#range-width');
const rangeFeedback = document.querySelector('#range-feedback');
const exclude = document.querySelector('#exclude');
const results = document.querySelector('#results');
const emptyHistory = document.querySelector('#empty-history');
const clearHistory = document.querySelector('#clear-history');
const spin = document.querySelector('#spin');
const spinLabel = document.querySelector('#spin-label');
const drawStatus = document.querySelector('#draw-status');
const stage = document.querySelector('#stage');
const disc = document.querySelector('#disc');
const context = disc.getContext('2d');
const pointer = document.querySelector('.pointer-needle');
const wheelBody = document.querySelector('#wheel-body');
const wheelValue = document.querySelector('#wheel-value');
const dialog = document.querySelector('#winner-dialog');
const winnerNumber = document.querySelector('#winner-number');
const winnerSymbol = document.querySelector('#winner-symbol');
const confetti = document.querySelector('#confetti');
const sound = document.querySelector('#sound');
const soundLabel = document.querySelector('#sound-label');
const eventButton = document.querySelector('#edit-event');
const importButton = document.querySelector('#import-tickets');
const sessionStatus = document.querySelector('#session-status');
const importSummary = document.querySelector('#import-summary');
const importSource = document.querySelector('#import-source');
const importedList = document.querySelector('#imported-list');
const stageBrand = document.querySelector('#stage-brand');
const stageLogo = document.querySelector('#stage-logo');
const stageEventName = document.querySelector('#stage-event-name');
const stagePrize = document.querySelector('#stage-prize');
const stagePrizePhoto = document.querySelector('#stage-prize-photo');
const stagePrizeOrder = document.querySelector('#stage-prize-order');
const stagePrizeName = document.querySelector('#stage-prize-name');
const winnerFolio = document.querySelector('#winner-folio');
const winnerBrand = document.querySelector('#winner-brand');
const winnerEventName = document.querySelector('#winner-event-name');
const winnerLogo = document.querySelector('#winner-logo');
const winnerPrize = document.querySelector('#winner-prize');
const winnerPrizeName = document.querySelector('#winner-prize-name');
const winnerPrizePhoto = document.querySelector('#winner-prize-photo');
const downloadWinner = document.querySelector('#download-winner');
const cardFeedback = document.querySelector('#card-feedback');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const audio = createRaffleAudio({ onState: state => {
  sound.classList.toggle('is-playing', state.audible);
  sound.setAttribute('aria-pressed', String(audio.supported && state.enabled));
  soundLabel.textContent = !audio.supported ? 'Sin audio' : !state.enabled ? 'Sonido apagado' : state.error ? 'Reintentar audio'
    : state.context === 'running' ? 'Sonido' : 'Activar audio';
  setupSound.textContent = state.enabled ? 'Silenciar' : 'Activar sonido';
} });
const confettiShow = createCelebration(confetti, reducedMotion);
const lighting = createRaffleLighting(stage, document.querySelector('#rim-lights'), reducedMotion);

let session = emptySession();
let store = null;
let saveQueue = Promise.resolve();
let sessionConflict = false;
let committingDraw = false;
let tickets = [];
let theme = THEMES.classic;
let themeName = 'classic';
let wheelSnapshot = { labels: [], selected: -1 };
let rotation = 0;
let spinning = false;
let previewRun = 0;
let currentWinner = null;

function showSaveStatus(text, error = false) {
  sessionStatus.hidden = false;
  sessionStatus.dataset.error = String(error);
  sessionStatus.textContent = text;
}

function saveSnapshot(state = session) {
  if (!store) return Promise.resolve(true);
  const snapshot = structuredClone(state);
  const operation = saveQueue.then(async () => {
    if (sessionConflict) return false;
    try {
      await store.save(snapshot);
      showSaveStatus('Guardado en este navegador');
      return true;
    } catch (error) {
      sessionConflict = Boolean(error.conflict);
      showSaveStatus(sessionConflict ? error.message : 'No se pudo guardar. Revisa el almacenamiento del navegador e inténtalo de nuevo.', true);
      refreshControls();
      return false;
    }
  });
  saveQueue = operation;
  return operation;
}

function renderEvent() {
  const { event, winners } = session;
  stageBrand.hidden = !event.name && !event.logo;
  stageEmblem.hidden = !stageBrand.hidden;
  stageEventName.textContent = event.name;
  displayImage(stageLogo, event.logo);
  const prize = nextPrize(session);
  stagePrize.hidden = !event.prizes.length;
  stagePrizeOrder.textContent = prize
    ? `Premio ${event.prizes.filter(item => winners.some(draw => draw.prize?.id === item.id)).length + 1} de ${event.prizes.length}`
    : 'Sorteo de premios completo';
  stagePrizeName.textContent = prize?.name ?? 'Todos los premios fueron entregados';
  displayImage(stagePrizePhoto, prize?.photo);
}

function renderImportedList() {
  const { source } = session;
  importSummary.hidden = source.kind !== 'import';
  if (importSummary.hidden) return;
  importSource.textContent = source.file;
  const active = new Set(tickets.map(entry => entry.id));
  const rows = source.entries.slice(0, 12).map(entry => {
    const row = document.createElement('div');
    const code = document.createElement('strong');
    const person = document.createElement('span');
    code.textContent = entry.code;
    person.textContent = entry.name || '—';
    if (!active.has(entry.id)) row.dataset.retired = 'true';
    row.append(code, person);
    return row;
  });
  if (source.entries.length > rows.length) {
    const more = document.createElement('p');
    more.className = 'help';
    more.textContent = `Vista de ${rows.length} de ${source.entries.length} boletos.`;
    rows.push(more);
  }
  importedList.replaceChildren(...rows);
}

async function saveCard(draw, button, status) {
  button.disabled = true;
  status.hidden = false;
  status.textContent = 'Preparando tarjeta…';
  try {
    await downloadWinnerCard(draw);
    status.textContent = 'Tarjeta descargada.';
  } catch {
    status.textContent = 'No se pudo generar la tarjeta. Inténtalo de nuevo.';
  } finally {
    button.disabled = false;
  }
}

function renderHistory() {
  results.replaceChildren(...[...session.winners].reverse().map(draw => {
    const row = document.createElement('li');
    const info = document.createElement('div');
    const title = document.createElement('strong');
    const detail = document.createElement('span');
    const download = document.createElement('button');
    title.textContent = draw.winner.label;
    detail.textContent = [
      draw.prize?.name ?? `Sorteo ${draw.round}`,
      draw.winner.name ? `Boleto ${draw.winner.code}` : '',
    ].filter(Boolean).join(' · ');
    download.type = 'button';
    download.className = 'text-button history-download';
    download.setAttribute('aria-label', `Descargar tarjeta de ${draw.winner.label}`);
    download.textContent = 'Tarjeta ↓';
    download.addEventListener('click', () => saveCard(draw, download, sessionStatus));
    info.append(title, detail);
    row.append(info, download);
    return row;
  }));
}

function resetWheel() {
  tickets = activeEntries(session);
  rotation = 0;
  spinLabel.textContent = 'Girar ruleta';
  wheelValue.textContent = theme.symbol;
  wheelValue.classList.remove('ticket-value');
  stage.classList.remove('has-winner');
  lighting.reset();
  drawWheel(tickets.map(entry => entry.label));
  positionWheel();
  drawStatus.textContent = readyMessage();
  renderImportedList();
  renderEvent();
  refreshControls();
}

function renderScene(node, selected, layout) {
  const layer = document.createDocumentFragment();
  for (const [index, [x, y, angle]] of STICKER_POSITIONS[layout].entries()) {
    const sticker = document.createElement('span');
    sticker.className = 'scene-sticker';
    sticker.textContent = selected.stickers[index];
    sticker.style.setProperty('--x', `${x}%`);
    sticker.style.setProperty('--y', `${y}%`);
    sticker.style.setProperty('--angle', `${angle}deg`);
    sticker.style.setProperty('--delay', `${index * .11}s`);
    layer.append(sticker);
  }
  for (const [index, [x, y]] of MOTE_POSITIONS.entries()) {
    const mote = document.createElement('span');
    mote.className = 'scene-mote';
    mote.textContent = selected.motes[index % selected.motes.length];
    mote.style.setProperty('--x', `${x}%`);
    mote.style.setProperty('--y', `${y}%`);
    mote.style.setProperty('--size', `${.55 + index % 4 * .23}rem`);
    mote.style.setProperty('--delay', `-${index * .24}s`);
    layer.append(mote);
  }
  node.replaceChildren(layer);
}

function updatePreviewButton() {
  previewTrack.setAttribute('aria-pressed', 'false');
  previewTrackLabel.textContent = audio.state().preview === 'paused' ? 'Reanudar' : 'Escuchar';
  previewTrackIcon.textContent = '▶';
}

function stopThemePreview(reset = true) {
  previewRun += 1;
  audio.stopPreview(reset);
  updatePreviewButton();
}

function updateThemePreview() {
  stopThemePreview();
  previewFeedback.hidden = true;
  const key = themeChoice.value;
  const selected = THEMES[key];
  const score = AUDIO_THEMES[key];
  themeFeature.dataset.preview = key;
  previewName.textContent = selected.name;
  previewSymbol.textContent = selected.symbol;
  previewSong.textContent = `${score.title} · ${score.style}`;
  renderScene(previewScene, selected, 'preview');
}

function updateStageTheme() {
  document.body.dataset.theme = themeName;
  stageThemeName.textContent = theme.name;
  stageThemeSong.textContent = AUDIO_THEMES[themeName].title;
  stageEmblem.textContent = theme.symbol;
  winnerSymbol.textContent = theme.symbol;
  if (!wheelValue.classList.contains('ticket-value')) wheelValue.textContent = theme.symbol;
  renderScene(stageScene, theme, 'stage');
  renderScene(winnerScene, theme, 'winner');
  lighting.setTheme(themeName);
}

function shortLabel(label, limit) {
  const characters = [...label];
  return characters.length <= limit ? label : characters.slice(0, limit - 1).join('') + '…';
}

function drawWheel(labels, selected = -1) {
  wheelSnapshot = { labels: [...labels], selected };
  const center = disc.width / 2;
  const sectors = labels.length || 12;
  const slice = FULL_TURN / sectors;
  const sectorStart = TOP - slice / 2;

  context.clearRect(0, 0, disc.width, disc.height);
  for (let index = 0; index < sectors; index += 1) {
    const from = sectorStart + index * slice;
    const to = from + slice;
    const colorIndex = index % theme.sectors.length;
    const ink = theme.lightSectors.includes(colorIndex) ? '#15181b' : '#fff3e2';
    context.beginPath();
    context.moveTo(center, center);
    context.arc(center, center, center, from, to);
    context.closePath();
    context.fillStyle = index === selected ? theme.highlight : theme.sectors[colorIndex];
    context.globalAlpha = labels.length ? 1 : .58;
    context.fill();
    context.globalAlpha = 1;
    if (sectors <= 120) {
      context.strokeStyle = '#e7c7834a';
      context.lineWidth = 1.5;
      context.stroke();
    }
    if (sectors <= 56) {
      const label = labels[index] ?? '·';
      const angle = from + slice / 2;
      const fontSize = Math.min(49, 1050 / sectors);
      const radius = center * (label.length > 5 ? .64 : .69);
      const maxWidth = center * .57;
      context.save();
      context.translate(center + radius * Math.cos(angle), center + radius * Math.sin(angle));
      context.rotate(angle + (Math.cos(angle) < 0 ? Math.PI : 0));
      context.font = `700 ${fontSize}px ui-monospace, Consolas, monospace`;
      context.fillStyle = index === selected ? '#221d13' : labels.length ? ink : '#b8c4a9';
      context.textBaseline = 'middle';
      context.textAlign = 'center';
      let limit = Math.min([...label].length, 18);
      let display = shortLabel(label, limit);
      while (limit > 1 && context.measureText(display).width > maxWidth) {
        limit -= 1;
        display = shortLabel(label, limit);
      }
      context.fillText(display, 0, 0, maxWidth);
      context.restore();
    }
  }

  const shade = context.createRadialGradient(center, center, center * .16, center, center, center);
  shade.addColorStop(0, '#0009');
  shade.addColorStop(.45, '#0000');
  shade.addColorStop(.82, '#0000');
  shade.addColorStop(1, '#0005');
  context.fillStyle = shade;
  context.fillRect(0, 0, disc.width, disc.height);

  for (let index = 0; index < 48; index += 1) {
    const angle = index * FULL_TURN / 48;
    const radius = center * .951;
    context.beginPath();
    context.arc(center + radius * Math.cos(angle), center + radius * Math.sin(angle), index % 4 === 0 ? 4.7 : 2.3, 0, FULL_TURN);
    context.fillStyle = index % 4 === 0 ? theme.highlight : `${theme.highlight}88`;
    context.fill();
  }
}

function positionWheel() {
  disc.style.transform = `rotate(${rotation}rad)`;
}

function chosenIndex() {
  return selectedIndex(tickets, session.chosen);
}

function hasEnoughTickets() {
  return tickets.length >= 2 || (tickets.length === 1 && session.source.entries.length >= 2 && Boolean(nextPrize(session)));
}

function readyMessage() {
  if (sessionConflict) return 'Recarga para recuperar la sesión de la otra pestaña.';
  if (session.pendingEdits) return 'Hay cambios en la lista de boletos.';
  if (session.event.prizes.length && !nextPrize(session)) return 'Todos los premios fueron entregados. Agrega otro o reinicia el sorteo.';
  if (!hasEnoughTickets()) return 'Carga al menos dos boletos activos para comenzar.';
  if (session.chosen !== null && chosenIndex() < 0) return 'Revisa los boletos o la configuración para continuar.';
  return 'Todo listo para girar.';
}

function refreshControls() {
  const locked = spinning || sessionConflict;
  spin.disabled = locked || session.pendingEdits || !hasEnoughTickets()
    || (session.chosen !== null && chosenIndex() < 0)
    || (session.event.prizes.length > 0 && !nextPrize(session));
  settings.disabled = locked;
  eventButton.disabled = locked;
  importButton.disabled = locked;
  sound.disabled = committingDraw || !audio.supported;
  customFill.inert = locked;
  count.textContent = tickets.length;
  count.setAttribute('aria-label', `${tickets.length} boletos activos`);
  clearHistory.hidden = session.winners.length === 0;
  clearHistory.disabled = locked;
  emptyHistory.hidden = session.winners.length > 0;
  for (const control of [input, apply, example, exclude, ...quickButtons, ...rangeForm.elements]) control.disabled = locked;
  rangeWidth.disabled = locked || rangeType.value === 'alphabetic';
}

function loadTickets(text = input.value, errorFeedback = feedback) {
  try {
    const { labels, duplicates } = parseTickets(text);
    input.value = text;
    session.source = { kind: 'manual', file: '', entries: labels.map(label => participant(label)) };
    session.draft = text;
    session.pendingEdits = false;
    input.removeAttribute('aria-invalid');
    feedback.dataset.error = 'false';
    feedback.textContent = duplicates
      ? `${duplicates} ${duplicates === 1 ? 'repetición omitida' : 'repeticiones omitidas'}.`
      : '';
    rangeFeedback.textContent = '';
    resetWheel();
    saveSnapshot();
    return true;
  } catch (error) {
    errorFeedback.dataset.error = 'true';
    errorFeedback.textContent = error.message;
    if (errorFeedback === feedback) {
      input.setAttribute('aria-invalid', 'true');
      input.focus();
    }
    refreshControls();
    return false;
  }
}

function randomIndex(length) {
  const data = new Uint32Array(1);
  const space = 2 ** 32;
  const limit = space - space % length;
  do { crypto.getRandomValues(data); } while (data[0] >= limit);
  return data[0] % length;
}

function finishDraw(index, draw) {
  audio.transition('settling');
  wheelBody.style.removeProperty('--wheel-tilt');
  wheelBody.style.removeProperty('--wheel-sway');
  drawWheel(tickets.map(entry => entry.label), index);
  const { winner, prize } = draw;
  if (tickets.length > 56) wheelValue.textContent = shortLabel(winner.label, 16);
  lighting.winner(tickets.length);
  tickets = activeEntries(session);
  currentWinner = draw;
  renderHistory();
  renderImportedList();

  stage.classList.remove('is-spinning');
  stage.classList.add('has-winner');
  const result = prize ? `${winner.label} ganó ${prize.name}.` : `Ganador: ${winner.label}.`;
  spinLabel.textContent = 'Girar otra vez';
  winnerNumber.textContent = winner.label;
  winnerNumber.classList.toggle('is-name', Boolean(winner.name));
  winnerNumber.classList.toggle('is-long', winner.label.length > 9);
  winnerFolio.hidden = !winner.name;
  winnerFolio.textContent = winner.name ? `Boleto ${winner.code}` : '';
  winnerPrize.hidden = !prize;
  winnerPrizeName.textContent = prize?.name ?? '';
  displayImage(winnerPrizePhoto, prize?.photo);
  winnerBrand.hidden = !draw.event.name && !draw.event.logo;
  winnerEventName.textContent = draw.event.name;
  displayImage(winnerLogo, draw.event.logo);
  cardFeedback.hidden = true;
  dialog.dataset.winnerTheme = draw.theme;
  function revealWinner() {
    spinning = false;
    drawStatus.textContent = result;
    renderEvent();
    refreshControls();
    dialog.showModal();
    confettiShow.start(draw.theme, theme.confetti);
    audio.transition('winner');
  }
  if (reducedMotion.matches) revealWinner();
  else {
    pointer.animate([{ transform: 'rotate(-8deg)' }, { transform: 'rotate(2deg)', offset: .62 }, { transform: 'rotate(0)' }], { duration: 220, easing: 'ease-out' });
    setTimeout(revealWinner, 650);
  }
}

async function spinWheel() {
  if (spin.disabled) return;
  const selected = session.chosen === null ? randomIndex(tickets.length) : chosenIndex();
  void audio.prepare();
  spinning = true;
  committingDraw = true;
  refreshControls();
  drawStatus.textContent = 'Preparando el sorteo…';
  const { draw, snapshot } = recordDraw(session, tickets[selected], crypto.randomUUID(), Date.now());
  if (!await saveSnapshot(snapshot)) {
    committingDraw = false;
    spinning = false;
    drawStatus.textContent = 'El giro no comenzó porque la sesión no se pudo guardar.';
    refreshControls();
    return;
  }
  session = snapshot;
  committingDraw = false;
  const slice = FULL_TURN / tickets.length;
  const landingAngle = (FULL_TURN - selected * slice) % FULL_TURN;
  const start = rotation % FULL_TURN;
  const end = start + FULL_TURN * 9 + (landingAngle - start + FULL_TURN) % FULL_TURN;
  const startedAt = performance.now();
  const duration = reducedMotion.matches ? 0 : 6100;
  if (duration) audio.transition('start');
  let previousSector = -1;
  let lastTick = -Infinity;
  let braking = false;
  let cruising = false;
  let pointerAnimation;

  const showTicket = tickets.length > 56;
  wheelValue.classList.toggle('ticket-value', showTicket);
  wheelValue.textContent = showTicket ? shortLabel(tickets[0].label, 16) : theme.symbol;
  drawWheel(tickets.map(entry => entry.label));
  stage.classList.remove('has-winner');
  stage.classList.add('is-spinning');
  spinProgress.style.transform = 'scaleX(0)';
  drawStatus.textContent = 'Sorteo en curso…';
  spinLabel.textContent = 'Girando…';
  refreshControls();

  function frame(now) {
    const time = duration ? Math.min(1, (now - startedAt) / duration) : 1;
    const { progress, energy } = spinMotion(time);
    rotation = start + (end - start) * progress;
    positionWheel();

    if (duration) {
      spinProgress.style.transform = `scaleX(${time})`;
      const settle = Math.sin(Math.PI * time);
      const tilt = 22 + energy * 8 + Math.sin(time * 9) * settle * 2;
      const sway = Math.sin(time * 10) * energy * 8;
      wheelBody.style.setProperty('--wheel-tilt', `${tilt}deg`);
      wheelBody.style.setProperty('--wheel-sway', `${sway}deg`);
      lighting.spin({ phase: time >= .43 ? 'brake' : 'spin', progress, energy, tilt, sway }, now, time * duration);
      if (!cruising && time >= .17) {
        cruising = true;
        audio.transition('spinning');
      }
      if (!braking && time > .53) {
        braking = true;
        audio.transition('brake');
        drawStatus.textContent = 'La ruleta está frenando…';
      }
      if (time < 1) audio.motion(energy);
    }
    const sector = Math.round((FULL_TURN - rotation % FULL_TURN) / slice) % tickets.length;
    if (time < 1 && sector !== previousSector && now - lastTick >= 55) {
      previousSector = sector;
      lastTick = now;
      if (showTicket) wheelValue.textContent = shortLabel(tickets[sector].label, 16);
      pointerAnimation?.cancel();
      pointerAnimation = pointer.animate([
        { transform: `rotate(${-8 - energy * 8}deg)` },
        { transform: 'rotate(4deg)', offset: .56 },
        { transform: 'rotate(0deg)' },
      ], { duration: 124, easing: 'ease-out' });
      audio.tick(energy);
    }
    if (time < 1) {
      requestAnimationFrame(frame);
    } else {
      pointerAnimation?.cancel();
      rotation = landingAngle;
      positionWheel();
      finishDraw(selected, draw);
    }
  }
  requestAnimationFrame(frame);
}

function syncPresetField() {
  const preset = modeChoice.value === 'preset';
  presetField.hidden = !preset;
  presetNumber.disabled = !preset;
  presetNumber.required = preset;
}

function showRaffle(gesture = true) {
  previewRun += 1;
  setupView.hidden = true;
  stageActions.hidden = false;
  raffleView.hidden = false;
  void audio.enterStage(themeName, gesture);
  updatePreviewButton();
  document.querySelector('#raffle-title').focus();
}

setupForm.addEventListener('change', event => {
  if (event.target.name === 'theme') updateThemePreview();
  if (event.target.name === 'mode') syncPresetField();
});
presetNumber.addEventListener('input', () => presetNumber.setCustomValidity(''));
previewTrack.addEventListener('click', async () => {
  if (previewTrack.getAttribute('aria-pressed') === 'true') {
    stopThemePreview(false);
    return;
  }
  if (!session.sound || !Number(volume.value)) {
    previewFeedback.textContent = 'Activa el sonido y sube el volumen para escuchar.';
    previewFeedback.hidden = false;
    return;
  }
  const request = ++previewRun;
  previewFeedback.hidden = true;
  previewTrack.setAttribute('aria-pressed', 'true');
  previewTrackLabel.textContent = 'Pausar';
  previewTrackIcon.textContent = 'Ⅱ';
  const ready = await audio.playPreview(themeChoice.value, stopThemePreview);
  if (request !== previewRun) return;
  if (!ready) {
    stopThemePreview();
    previewFeedback.textContent = 'No se pudo reproducir la música.';
    previewFeedback.hidden = false;
    return;
  }
});
setupForm.addEventListener('submit', event => {
  event.preventDefault();
  const preset = modeChoice.value === 'preset' ? normalizeLabel(presetNumber.value) : null;
  if (preset === '') {
    presetNumber.setCustomValidity('Escribe un número, una letra o un nombre.');
    presetNumber.reportValidity();
    return;
  }
  themeName = themeChoice.value;
  theme = THEMES[themeName];
  session = { ...session, chosen: preset, theme: themeName, opened: true };
  updateStageTheme();
  drawWheel(wheelSnapshot.labels, wheelSnapshot.selected);
  drawStatus.textContent = readyMessage();
  refreshControls();
  saveSnapshot();
  showRaffle();
});
settings.addEventListener('click', () => {
  modeChoice.value = session.chosen === null ? 'random' : 'preset';
  themeChoice.value = themeName;
  presetNumber.value = session.chosen ?? '';
  presetNumber.setCustomValidity('');
  syncPresetField();
  updateThemePreview();
  audio.leaveStage(true);
  cancelSetup.hidden = false;
  raffleView.hidden = true;
  stageActions.hidden = true;
  setupView.hidden = false;
  document.querySelector('#setup-title').focus();
});
cancelSetup.addEventListener('click', () => showRaffle());

input.addEventListener('input', () => {
  session.pendingEdits = true;
  session.draft = input.value;
  input.removeAttribute('aria-invalid');
  feedback.dataset.error = 'false';
  feedback.textContent = 'Carga los boletos para aplicar los cambios.';
  drawStatus.textContent = 'Hay cambios en la lista de boletos.';
  refreshControls();
  saveSnapshot();
});
form.addEventListener('submit', event => {
  event.preventDefault();
  if (!spinning) loadTickets();
});
example.addEventListener('click', () => loadTickets('001-012'));
for (const button of quickButtons) {
  button.addEventListener('click', () => loadTickets(button.dataset.range));
}
rangeType.addEventListener('change', () => {
  const letters = rangeType.value === 'alphabetic';
  rangeStart.value = letters ? 'A' : '1';
  rangeEnd.value = letters ? 'Z' : '100';
  for (const field of [rangeStart, rangeEnd]) field.inputMode = letters ? 'text' : 'numeric';
  rangePadding.hidden = letters;
  rangeFeedback.textContent = '';
  refreshControls();
});
rangeForm.addEventListener('input', () => { rangeFeedback.textContent = ''; });
rangeForm.addEventListener('submit', event => {
  event.preventDefault();
  if (spinning) return;
  try {
    const text = buildRange({
      first: normalizeLabel(rangeStart.value),
      last: normalizeLabel(rangeEnd.value),
      type: rangeType.value,
      width: Number(rangeWidth.value),
    });
    if (loadTickets(text, rangeFeedback)) {
      customFill.open = false;
      customFill.querySelector('summary').focus();
    }
  } catch (error) {
    rangeFeedback.textContent = error.message;
  }
});
spin.addEventListener('click', spinWheel);
clearHistory.addEventListener('click', () => {
  if (!window.confirm('¿Reiniciar el sorteo? Se borrará el historial y todos los boletos y premios volverán a estar disponibles.')) return;
  session.winners = [];
  renderHistory();
  resetWheel();
  saveSnapshot();
  if (!spin.disabled) spin.focus();
});
dialog.addEventListener('close', () => {
  confettiShow.stop();
  audio.transition('return');
  if (spin.disabled) drawStatus.textContent = readyMessage();
  const nextControl = spin.disabled ? (tickets.length ? eventButton : input) : spin;
  nextControl.focus({ preventScroll: true });
});
function changeSound(enabled) {
  if (!enabled) stopThemePreview(false);
  audio.setEnabled(enabled);
  session.sound = enabled;
  saveSnapshot();
  if (enabled) void audio.prepare();
}
sound.addEventListener('click', () => {
  const state = audio.state();
  if (session.sound && (state.context !== 'running' || state.error)) void audio.prepare();
  else changeSound(!session.sound);
});
setupSound.addEventListener('click', () => changeSound(!session.sound));
volume.addEventListener('input', () => {
  volumeOutput.value = `${volume.value}%`;
  session.volume = Number(volume.value) / 100;
  audio.setVolume(session.volume);
});
volume.addEventListener('change', () => saveSnapshot());

exclude.addEventListener('change', () => {
  session.exclude = exclude.checked;
  saveSnapshot();
});
downloadWinner.addEventListener('click', () => {
  if (currentWinner) saveCard(currentWinner, downloadWinner, cardFeedback);
});
for (const close of document.querySelectorAll('[data-close-dialog]')) {
  close.addEventListener('click', () => close.closest('dialog').close());
}
installTicketImport((entries, file, sheet) => {
  session.source = { kind: 'import', file, sheet, entries };
  session.draft = '';
  session.pendingEdits = false;
  input.value = '';
  input.removeAttribute('aria-invalid');
  feedback.dataset.error = 'false';
  feedback.textContent = 'Lista importada.';
  resetWheel();
  saveSnapshot();
});
installEventEditor(() => session, async event => {
  const updated = updateEventPrizes(session, event);
  if (!await saveSnapshot(updated)) return false;
  session = updated;
  renderHistory();
  renderEvent();
  drawStatus.textContent = readyMessage();
  refreshControls();
  return true;
});

async function initialize() {
  try {
    const candidate = openRaffleStore();
    session = await candidate.load();
    store = candidate;
    if (session.opened) showSaveStatus('Sesión recuperada');
  } catch {
    showSaveStatus('Guardado no disponible en este navegador. La sesión actual se perderá al cerrar.', true);
  }
  themeName = THEMES[session.theme] ? session.theme : 'classic';
  theme = THEMES[themeName];
  themeChoice.value = themeName;
  modeChoice.value = session.chosen === null ? 'random' : 'preset';
  presetNumber.value = session.chosen ?? '';
  exclude.checked = session.exclude;
  input.value = session.draft;
  volume.value = String(Math.round((session.volume ?? .72) * 100));
  volumeOutput.value = `${volume.value}%`;
  audio.setEnabled(session.sound);
  audio.setVolume(Number(volume.value) / 100);
  if (!audio.supported) {
    sound.disabled = true;
    soundLabel.textContent = 'Sin audio';
    previewTrack.hidden = true;
    document.querySelector('#preview-volume').hidden = true;
  } else previewTrack.disabled = false;
  for (const swatch of document.querySelectorAll('.swatch[data-preview]')) {
    swatch.textContent = THEMES[swatch.dataset.preview].stickers[0];
  }
  syncPresetField();
  updateThemePreview();
  updateStageTheme();
  resetWheel();
  renderHistory();
  document.querySelector('#open-wheel').disabled = false;
  if (session.opened) showRaffle(false);
}

initialize();
