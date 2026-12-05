const MAX_TICKETS = 1000;
const FULL_TURN = Math.PI * 2;
const TOP = -Math.PI / 2;
const PALETTE = [
  ['#345347', '#fff3d5'],
  ['#223a30', '#fff3d5'],
  ['#b99155', '#1b2118'],
  ['#493e37', '#fff3d5'],
  ['#29463a', '#fff3d5'],
  ['#d0ad76', '#1b2118'],
];

const form = document.querySelector('#ticket-form');
const input = document.querySelector('#tickets');
const feedback = document.querySelector('#ticket-feedback');
const count = document.querySelector('#ticket-count');
const apply = document.querySelector('#apply');
const example = document.querySelector('#example');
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
const confetti = document.querySelector('#confetti');
const sound = document.querySelector('#sound');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

let tickets = [];
let rotation = 0;
let spinning = false;
let pendingEdits = false;
let drawCount = 0;
let audio = null;
let confettiFrame = 0;

function parseTickets(text) {
  const unique = new Map();
  let duplicates = 0;
  const tokens = text.trim().replace(/\s*[-–—]\s*/g, '-').split(/[\s,;]+/).filter(Boolean);

  for (const token of tokens) {
    const match = /^(\d{1,9})(?:-(\d{1,9}))?$/.exec(token);
    if (!match) throw new Error(`Revisa «${token.slice(0, 22)}». Usa números de hasta nueve dígitos o rangos.`);

    const [, first, last = first] = match;
    const start = Number(first);
    const end = Number(last);
    const padded = /^0\d/.test(first) || /^0\d/.test(last);
    const width = padded ? Math.max(first.length, last.length) : 0;
    if (end < start) throw new Error(`El rango ${token} debe ir de menor a mayor.`);
    if (end - start >= MAX_TICKETS) throw new Error('El límite es de 1,000 boletos por lista.');

    for (let number = start; number <= end; number += 1) {
      if (unique.has(number)) {
        duplicates += 1;
        continue;
      }
      unique.set(number, String(number).padStart(width, '0'));
      if (unique.size > MAX_TICKETS) throw new Error('El límite es de 1,000 boletos por lista.');
    }
  }

  if (unique.size === 1) throw new Error('Agrega al menos dos números distintos para el sorteo.');
  return { labels: [...unique.values()], duplicates };
}

function drawWheel(labels, selected = -1) {
  const center = disc.width / 2;
  const sectors = labels.length || 12;
  const slice = FULL_TURN / sectors;
  const sectorStart = TOP - slice / 2;

  context.clearRect(0, 0, disc.width, disc.height);
  for (let index = 0; index < sectors; index += 1) {
    const from = sectorStart + index * slice;
    const to = from + slice;
    const [color, ink] = PALETTE[index % PALETTE.length];
    context.beginPath();
    context.moveTo(center, center);
    context.arc(center, center, center, from, to);
    context.closePath();
    context.fillStyle = index === selected ? '#f5d48d' : labels.length ? color : index % 2 ? '#264136' : '#1b3228';
    context.fill();
    if (sectors <= 120) {
      context.strokeStyle = '#e7c7834a';
      context.lineWidth = 1.5;
      context.stroke();
    }
    if (sectors <= 56) {
      const label = labels[index] ?? '·';
      const angle = from + slice / 2;
      const fontSize = Math.min(49, 1050 / sectors, 276 / label.length);
      const radius = center * (label.length > 5 ? .62 : .69);
      context.save();
      context.translate(center + radius * Math.cos(angle), center + radius * Math.sin(angle));
      context.rotate(angle + (Math.cos(angle) < 0 ? Math.PI : 0));
      context.font = `700 ${fontSize}px ui-monospace, Consolas, monospace`;
      context.fillStyle = index === selected ? '#221d13' : labels.length ? ink : '#b8c4a9';
      context.textBaseline = 'middle';
      context.textAlign = 'center';
      context.fillText(label, 0, 0);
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
    context.fillStyle = index % 4 === 0 ? '#f4d695' : '#f4d69688';
    context.fill();
  }
}

function positionWheel() {
  disc.style.transform = `rotate(${rotation}rad)`;
}

function refreshControls() {
  spin.disabled = spinning || pendingEdits || tickets.length < 2;
  count.textContent = tickets.length;
  count.setAttribute('aria-label', `${tickets.length} boletos activos`);
  clearHistory.hidden = drawCount === 0;
  clearHistory.disabled = spinning;
  emptyHistory.hidden = drawCount > 0;
  for (const control of [input, apply, example, exclude]) control.disabled = spinning;
}

function loadTickets() {
  try {
    const { labels, duplicates } = parseTickets(input.value);
    tickets = labels;
    rotation = 0;
    pendingEdits = false;
    spinLabel.textContent = 'Girar ruleta';
    wheelValue.textContent = '✦';
    wheelValue.classList.remove('ticket-value');
    stage.classList.remove('has-winner');
    input.removeAttribute('aria-invalid');
    feedback.dataset.error = 'false';
    feedback.textContent = duplicates
      ? `${duplicates} ${duplicates === 1 ? 'repetición omitida' : 'repeticiones omitidas'}.`
      : '';
    drawWheel(tickets);
    positionWheel();
    drawStatus.textContent = labels.length ? 'Todo listo para girar.' : 'Carga al menos dos boletos para comenzar.';
  } catch (error) {
    input.setAttribute('aria-invalid', 'true');
    feedback.dataset.error = 'true';
    feedback.textContent = error.message;
    input.focus();
  }
  refreshControls();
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
      color: ['#ffe5a5', '#efb65c', '#f6f1e0', '#80b294'][index % 4],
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
  if (tickets.length > 56) wheelValue.textContent = winner;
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
  drawStatus.textContent = tickets.length < 2
    ? `Ganó el ${winner}. Carga más boletos para volver a girar.`
    : `Ganó el boleto ${winner}.`;
  spinLabel.textContent = 'Girar otra vez';
  winnerNumber.textContent = winner;
  refreshControls();
  dialog.showModal();
  celebrate();
  [523.25, 659.25, 783.99, 1046.5].forEach((note, step) => playTone(note, step * .105, .58, .09, 'triangle'));
}

function spinWheel() {
  if (spin.disabled) return;
  const selected = randomIndex(tickets.length);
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
  wheelValue.textContent = showTicket ? tickets[0] : '✦';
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
      if (showTicket) wheelValue.textContent = tickets[sector];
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
example.addEventListener('click', () => {
  input.value = '001-012';
  loadTickets();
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
  (spin.disabled ? input : spin).focus({ preventScroll: true });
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
refreshControls();
