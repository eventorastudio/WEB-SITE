const control = document.querySelector('.christmas-flight-button');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const sleighSource = new URL('./santa-trineo-renos-v2.webp', import.meta.url).href;
const AudioContextClass = window.AudioContext || window.webkitAudioContext;
let audioContext;
let bellBus;
let flight;

function stopBells() {
  if (!bellBus) return;
  const bus = bellBus;
  bellBus = undefined;
  bus.gain.setTargetAtTime(0, audioContext.currentTime, .018);
  setTimeout(() => bus.disconnect(), 110);
}

function ringBells() {
  if (audioContext?.state !== 'running' || document.hidden) return;
  const context = audioContext;
  const start = context.currentTime + .03;
  const bus = context.createGain();
  bus.gain.value = .58;
  bellBus = bus;

  const pan = context.createStereoPanner?.();
  if (pan) {
    pan.pan.setValueAtTime(-.78, start);
    pan.pan.linearRampToValueAtTime(.78, start + 4.8);
    bus.connect(pan).connect(context.destination);
  } else {
    bus.connect(context.destination);
  }

  // Paired strikes grow louder in the middle of the pass, then recede.
  const strikes = [
    [.52, 1040, .35], [.67, 1340, .27], [1.31, 1180, .49],
    [1.46, 1510, .4], [2.15, 1120, .73], [2.29, 1430, .58],
    [2.98, 1190, .58], [3.12, 1550, .43], [3.84, 1100, .36],
    [4.02, 1320, .26], [4.57, 1170, .19]
  ];
  const partials = [[1, .082, .25], [1.42, .048, .16], [2.09, .036, .1], [2.71, .022, .06]];

  for (const [offset, frequency, strength] of strikes) {
    for (const [ratio, level, decay] of partials) {
      const time = start + offset;
      const tone = context.createOscillator();
      const envelope = context.createGain();
      tone.frequency.value = frequency * ratio;
      envelope.gain.setValueAtTime(.0001, time);
      envelope.gain.exponentialRampToValueAtTime(level * strength, time + .005);
      envelope.gain.exponentialRampToValueAtTime(.0001, time + decay);
      tone.connect(envelope).connect(bus);
      tone.start(time);
      tone.stop(time + decay + .02);
    }
  }
}

function clearFlight() {
  flight?.layer.remove();
  flight = undefined;
  stopBells();
  control.textContent = 'Ver vuelo con sonido';
}

async function launchFlight(withSound = false) {
  if (reducedMotion.matches) return;
  clearFlight();

  const layer = document.createElement('div');
  layer.className = 'christmas-flight';
  layer.setAttribute('aria-hidden', 'true');
  const sleigh = document.createElement('div');
  sleigh.className = 'christmas-flight__sleigh';
  const pose = document.createElement('div');
  pose.className = 'christmas-flight__pose';
  const image = new Image();
  image.alt = '';
  image.src = sleighSource;
  flight = { layer, withSound };
  if (withSound) control.textContent = 'Detener vuelo';

  try {
    await image.decode();
  } catch {
    if (flight?.layer === layer) clearFlight();
    return;
  }
  if (flight?.layer !== layer) return;

  sleigh.addEventListener('animationstart', (event) => {
    if (event.target === sleigh && withSound) ringBells();
  });
  sleigh.addEventListener('animationend', (event) => {
    if (event.target === sleigh) clearFlight();
  });
  pose.append(image);
  sleigh.append(pose);
  layer.append(sleigh);
  document.body.append(layer);
}

if (AudioContextClass) {
  control.hidden = false;
  control.addEventListener('click', () => {
    if (flight?.withSound) {
      clearFlight();
      return;
    }
    try {
      audioContext ??= new AudioContextClass();
      audioContext.resume().catch(() => {});
      launchFlight(true);
    } catch {
      launchFlight();
    }
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopBells();
});
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) clearFlight();
});
window.addEventListener('pagehide', clearFlight);
window.addEventListener('pageshow', (event) => {
  if (event.persisted) launchFlight();
});
launchFlight();
