import { buildRange, normalizeLabel, parseTickets, ticketKey } from './tickets.js?v=participants-1';

const FULL_TURN = Math.PI * 2;
const TOP = -Math.PI / 2;
const THEMES = {
  classic: {
    sectors: ['#345347', '#223a30', '#b99155', '#493e37', '#29463a', '#d0ad76'],
    lightSectors: [2, 5], highlight: '#f5d48d', symbol: '✦',
    confetti: ['#ffe5a5', '#efb65c', '#f6f1e0', '#80b294'],
  },
  christmas: {
    sectors: ['#92283e', '#285b43', '#a83749', '#1f4a39', '#a02435', '#e4ca93'],
    lightSectors: [5], highlight: '#fff4c8', symbol: '❄',
    confetti: ['#f4e8cc', '#e35e6e', '#6cc291', '#f0c977'],
  },
  halloween: {
    sectors: ['#e17c3d', '#503066', '#a53e24', '#2b2039', '#bd7cd6', '#78363f'],
    lightSectors: [0, 4], highlight: '#ffbd78', symbol: '☾',
    confetti: ['#ff9c50', '#ca85fc', '#fce2ab', '#8964c4'],
  },
  confetti: {
    sectors: ['#ed82a8', '#61d2bf', '#f7c164', '#9e8ee7', '#85b9f1', '#f18573'],
    lightSectors: [0, 1, 2, 3, 4, 5], highlight: '#fff0ab', symbol: '✹',
    confetti: ['#ff8caf', '#75eed4', '#ffd170', '#ad9dfc', '#85b9f1'],
  },
  casino: {
    sectors: ['#a7253b', '#19191c', '#9c2836', '#19191c', '#2d6048', '#181718'],
    lightSectors: [], highlight: '#fadd90', symbol: '♠',
    confetti: ['#ffd27b', '#c44859', '#f9ebcc', '#70ab8b'],
  },
  neon: {
    sectors: ['#4dd4db', '#60388f', '#dc70ae', '#21487a', '#777de6', '#124e69'],
    lightSectors: [0, 2, 4], highlight: '#a6ffff', symbol: '✧',
    confetti: ['#75ffff', '#f48bdb', '#a2a2ff', '#e2ffff'],
  },
  aloha: {
    sectors: ['#2d7468', '#ff937c', '#e1c776', '#2a595a', '#efad95', '#639e79'],
    lightSectors: [1, 2, 4, 5], highlight: '#ffdeaa', symbol: '✿',
    confetti: ['#ffc18e', '#eb8b73', '#5dcca9', '#f6dfa3'],
  },
  galaxy: {
    sectors: ['#573c91', '#324b9e', '#be8dee', '#22305e', '#8c5eb8', '#46713d'],
    lightSectors: [2], highlight: '#dac4ff', symbol: '✴︎',
    confetti: ['#c49cff', '#8cafff', '#f7d3ff', '#eff2ff'],
  },
  spring: {
    sectors: ['#c2db85', '#e5a5b7', '#7ebfa3', '#f0cf90', '#ad9ee0', '#a1ca7b'],
    lightSectors: [0, 1, 2, 3, 4, 5], highlight: '#fff0c6', symbol: '❀',
    confetti: ['#d9f498', '#f7adbf', '#d3c6ff', '#fff0ac'],
  },
  ice: {
    sectors: ['#21456d', '#88c3e5', '#d0e9f7', '#365f8a', '#a1ccd5', '#284163'],
    lightSectors: [1, 2, 4], highlight: '#daffff', symbol: '❆',
    confetti: ['#addaff', '#ebfdff', '#7bc1e3', '#c3c5ff'],
  },
  romance: {
    sectors: ['#782c47', '#d2879f', '#f0c7bf', '#623047', '#a6496b', '#bd827c'],
    lightSectors: [1, 2, 5], highlight: '#ffe0d9', symbol: '♥︎',
    confetti: ['#f9b1c4', '#e4799a', '#fff0e1', '#f5beb2'],
  },
  midnight: {
    sectors: ['#23242c', '#bc9f81', '#393943', '#dcc8ab', '#2b292c', '#74614d'],
    lightSectors: [1, 3], highlight: '#f9e8ca', symbol: '✦',
    confetti: ['#f8e6c6', '#d3ad83', '#fff8ec', '#a592a1'],
  },
};

const setupView = document.querySelector('#setup-view');
const raffleView = document.querySelector('#raffle-view');
const stageActions = document.querySelector('#stage-actions');
const setupForm = document.querySelector('#setup-form');
const modeChoice = setupForm.elements.namedItem('mode');
const themeChoice = setupForm.elements.namedItem('theme');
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
const pointer = document.querySelector('.pointer');
const wheelValue = document.querySelector('#wheel-value');
const dialog = document.querySelector('#winner-dialog');
const winnerNumber = document.querySelector('#winner-number');
const winnerSymbol = document.querySelector('#winner-symbol');
const confetti = document.querySelector('#confetti');
const sound = document.querySelector('#sound');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

let tickets = [];
let theme = THEMES.classic;
let themeName = 'classic';
let chosenLabel = null;
let chosenKey = null;
let wheelSnapshot = { labels: [], selected: -1 };
let rotation = 0;
let spinning = false;
let pendingEdits = false;
let drawCount = 0;
let audio = null;
let confettiFrame = 0;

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
  return tickets.findIndex(ticket => ticketKey(ticket) === chosenKey);
}

function readyMessage() {
  if (pendingEdits) return 'Hay cambios en la lista de boletos.';
  if (tickets.length < 2) return 'Carga al menos dos boletos para comenzar.';
  if (chosenKey !== null && chosenIndex() < 0) return 'Revisa los boletos o la configuración para continuar.';
  return 'Todo listo para girar.';
}

function refreshControls() {
  spin.disabled = spinning || pendingEdits || tickets.length < 2 || (chosenKey !== null && chosenIndex() < 0);
  settings.disabled = spinning;
  count.textContent = tickets.length;
  count.setAttribute('aria-label', `${tickets.length} boletos activos`);
  clearHistory.hidden = drawCount === 0;
  clearHistory.disabled = spinning;
  emptyHistory.hidden = drawCount > 0;
  for (const control of [input, apply, example, exclude, ...quickButtons, ...rangeForm.elements]) control.disabled = spinning;
  rangeWidth.disabled = spinning || rangeType.value === 'alphabetic';
}

function loadTickets(text = input.value, errorFeedback = feedback) {
  try {
    const { labels, duplicates } = parseTickets(text);
    input.value = text;
    tickets = labels;
    rotation = 0;
    pendingEdits = false;
    spinLabel.textContent = 'Girar ruleta';
    wheelValue.textContent = theme.symbol;
    wheelValue.classList.remove('ticket-value');
    stage.classList.remove('has-winner');
    input.removeAttribute('aria-invalid');
    feedback.dataset.error = 'false';
    feedback.textContent = duplicates
      ? `${duplicates} ${duplicates === 1 ? 'repetición omitida' : 'repeticiones omitidas'}.`
      : '';
    drawWheel(tickets);
    positionWheel();
    drawStatus.textContent = readyMessage();
    rangeFeedback.textContent = '';
    refreshControls();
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

function playTone(frequency, delay, duration, volume, type = 'sine') {
  if (!audio || audio.state !== 'running' || sound.getAttribute('aria-pressed') !== 'true') return;
  const at = audio.currentTime + delay;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(.001, at + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(at);
  oscillator.stop(at + duration);
}

function celebrate() {
  if (reducedMotion.matches) return;
  const paint = confetti.getContext('2d');
  const width = confetti.clientWidth;
  const height = confetti.clientHeight;
  const density = Math.min(devicePixelRatio || 1, 2);
  confetti.width = Math.round(width * density);
  confetti.height = Math.round(height * density);
  paint.scale(density, density);
  const particles = Array.from({ length: 108 }, (_, index) => {
    const side = index % 2 === 0 ? 1 : -1;
    return {
      x: width * (side === 1 ? .18 : .82),
      y: height * .62,
      vx: side * (60 + Math.random() * 430),
      vy: -170 - Math.random() * 530,
      size: 3 + Math.random() * 8,
      tilt: (Math.random() - .5) * 11,
      color: theme.confetti[index % theme.confetti.length],
    };
  });
  const startedAt = performance.now();
  function frame(now) {
    const time = (now - startedAt) / 1000;
    paint.clearRect(0, 0, width, height);
    if (time >= 2.3 || reducedMotion.matches) return;
    paint.globalAlpha = Math.min(1, (2.3 - time) * 2);
    for (const particle of particles) {
      paint.save();
      paint.translate(particle.x + particle.vx * time, particle.y + particle.vy * time + 295 * time ** 2);
      paint.rotate(particle.tilt * time);
      paint.fillStyle = particle.color;
      paint.fillRect(0, 0, particle.size, particle.size * .56);
      paint.restore();
    }
    confettiFrame = requestAnimationFrame(frame);
  }
  confettiFrame = requestAnimationFrame(frame);
}

function finishDraw(index) {
  drawWheel(tickets, index);
  const winner = tickets[index];
  if (tickets.length > 56) wheelValue.textContent = shortLabel(winner, 16);
  if (exclude.checked) tickets.splice(index, 1);
  drawCount += 1;
  const row = document.createElement('li');
  const round = document.createElement('span');
  const value = document.createElement('strong');
  round.textContent = `Sorteo ${drawCount}`;
  value.textContent = winner;
  row.append(round, value);
  results.prepend(row);

  spinning = false;
  stage.classList.remove('is-spinning');
  stage.classList.add('has-winner');
  const hasNextDraw = tickets.length >= 2 && (chosenKey === null || chosenIndex() >= 0);
  drawStatus.textContent = hasNextDraw
    ? `Ganó el boleto ${winner}.`
    : `Ganó el boleto ${winner}. ${readyMessage()}`;
  spinLabel.textContent = 'Girar otra vez';
  winnerNumber.textContent = winner;
  winnerNumber.classList.toggle('is-long', winner.length > 9);
  refreshControls();
  dialog.showModal();
  celebrate();
  [523.25, 659.25, 783.99, 1046.5].forEach((note, step) => playTone(note, step * .105, .58, .09, 'triangle'));
}

function spinWheel() {
  if (spin.disabled) return;
  const selected = chosenKey === null ? randomIndex(tickets.length) : chosenIndex();
  const slice = FULL_TURN / tickets.length;
  const landingAngle = (FULL_TURN - selected * slice) % FULL_TURN;
  const start = rotation % FULL_TURN;
  const end = start + FULL_TURN * 7 + (landingAngle - start + FULL_TURN) % FULL_TURN;
  const startedAt = performance.now();
  const duration = reducedMotion.matches ? 0 : 4900;
  let previousSector = -1;
  let lastTick = -Infinity;

  if (sound.getAttribute('aria-pressed') === 'true') audio?.resume().catch(() => {});
  spinning = true;
  const showTicket = tickets.length > 56;
  wheelValue.classList.toggle('ticket-value', showTicket);
  wheelValue.textContent = showTicket ? shortLabel(tickets[0], 16) : theme.symbol;
  drawWheel(tickets);
  stage.classList.remove('has-winner');
  stage.classList.add('is-spinning');
  drawStatus.textContent = 'Sorteo en curso…';
  spinLabel.textContent = 'Girando…';
  refreshControls();

  function frame(now) {
    const time = duration ? Math.min(1, (now - startedAt) / duration) : 1;
    const progress = 1 - (1 - time) ** 5 * (1 + time * 5);
    rotation = start + (end - start) * progress;
    positionWheel();

    const sector = Math.round((FULL_TURN - rotation % FULL_TURN) / slice) % tickets.length;
    if (time < 1 && sector !== previousSector && now - lastTick >= 55) {
      previousSector = sector;
      lastTick = now;
      if (showTicket) wheelValue.textContent = shortLabel(tickets[sector], 16);
      pointer.animate([{ transform: 'translateX(-50%) rotate(-13deg)' }, { transform: 'translateX(-50%)' }], { duration: 130 });
      playTone(440 + time * 180, 0, .045, .055, 'triangle');
    }
    if (time < 1) {
      requestAnimationFrame(frame);
    } else {
      rotation = landingAngle;
      positionWheel();
      finishDraw(selected);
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

function showRaffle() {
  setupView.hidden = true;
  stageActions.hidden = false;
  raffleView.hidden = false;
  document.querySelector('#raffle-title').focus();
}

setupForm.addEventListener('change', syncPresetField);
presetNumber.addEventListener('input', () => presetNumber.setCustomValidity(''));
setupForm.addEventListener('submit', event => {
  event.preventDefault();
  const preset = modeChoice.value === 'preset' ? normalizeLabel(presetNumber.value) : null;
  if (preset === '') {
    presetNumber.setCustomValidity('Escribe un número, una letra o un nombre.');
    presetNumber.reportValidity();
    return;
  }
  chosenLabel = preset;
  chosenKey = preset === null ? null : ticketKey(preset);
  themeName = themeChoice.value;
  theme = THEMES[themeName];
  document.body.dataset.theme = themeName;
  winnerSymbol.textContent = theme.symbol;
  if (!wheelValue.classList.contains('ticket-value')) wheelValue.textContent = theme.symbol;
  drawWheel(wheelSnapshot.labels, wheelSnapshot.selected);
  drawStatus.textContent = readyMessage();
  refreshControls();
  showRaffle();
});
settings.addEventListener('click', () => {
  modeChoice.value = chosenLabel === null ? 'random' : 'preset';
  themeChoice.value = themeName;
  presetNumber.value = chosenLabel ?? '';
  presetNumber.setCustomValidity('');
  syncPresetField();
  cancelSetup.hidden = false;
  raffleView.hidden = true;
  stageActions.hidden = true;
  setupView.hidden = false;
  document.querySelector('#setup-title').focus();
});
cancelSetup.addEventListener('click', showRaffle);

input.addEventListener('input', () => {
  pendingEdits = true;
  input.removeAttribute('aria-invalid');
  feedback.dataset.error = 'false';
  feedback.textContent = 'Carga los boletos para aplicar los cambios.';
  drawStatus.textContent = 'Hay cambios en la lista de boletos.';
  refreshControls();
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
  drawCount = 0;
  results.replaceChildren();
  refreshControls();
  input.focus();
});
dialog.addEventListener('close', () => {
  cancelAnimationFrame(confettiFrame);
  confetti.getContext('2d').clearRect(0, 0, confetti.width, confetti.height);
  const nextControl = spin.disabled ? (tickets.length >= 2 ? settings : input) : spin;
  nextControl.focus({ preventScroll: true });
});
sound.addEventListener('click', async () => {
  const enabled = sound.getAttribute('aria-pressed') === 'true';
  if (enabled) {
    sound.setAttribute('aria-pressed', 'false');
    return;
  }
  try {
    audio ??= new AudioContext();
    await audio.resume();
    sound.setAttribute('aria-pressed', 'true');
    playTone(660, 0, .16, .055);
  } catch {
    sound.setAttribute('aria-pressed', 'false');
  }
});

drawWheel([]);
syncPresetField();
refreshControls();
