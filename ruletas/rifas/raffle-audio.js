const HARMONY = [
  [45, 57, 60, 64, 69],
  [41, 57, 60, 65, 72],
  [43, 55, 59, 62, 67],
  [40, 56, 59, 64, 71],
];
const ARPEGGIO = [1, 3, 2, 4, 3, 2, 4, 3];
const VOLUME = .57;
const frequency = note => 440 * 2 ** ((note - 69) / 12);

export function createRaffleAudio() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  const supported = typeof Audio === 'function';
  let context;
  let output;
  let music;
  let fanfare;
  let enabled = true;

  async function prepare() {
    if (!enabled || !supported) return false;
    try {
      if (!context) {
        context = new Audio();
        output = context.createGain();
        output.gain.value = VOLUME;
        output.connect(context.destination);
      }
      if (context.state !== 'running') await context.resume();
      return enabled && context.state === 'running';
    } catch {
      return false;
    }
  }

  function makeBus() {
    const bus = context.createGain();
    bus.connect(output);
    return bus;
  }

  function fade(bus) {
    if (!bus) return;
    bus.gain.setTargetAtTime(.0001, context.currentTime, .035);
    setTimeout(() => bus.disconnect(), 200);
  }

  function voice(bus, { pitch, at, duration, level, type = 'sine', bend = pitch, attack = .012 }) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(pitch, at);
    oscillator.frequency.exponentialRampToValueAtTime(bend, at + duration);
    envelope.gain.setValueAtTime(.0001, at);
    envelope.gain.exponentialRampToValueAtTime(level, at + attack);
    envelope.gain.exponentialRampToValueAtTime(.0001, at + duration);
    oscillator.connect(envelope).connect(bus);
    oscillator.start(at);
    oscillator.stop(at + duration);
  }

  function stopSpin() {
    fade(music);
    music = null;
  }

  function stopVictory() {
    fade(fanfare);
    fanfare = null;
  }

  function startSpin(duration, elapsed) {
    stopSpin();
    if (!enabled || context?.state !== 'running' || elapsed >= duration) return;
    music = makeBus();
    const beat = .218;
    const first = Math.floor(elapsed / beat);
    const now = context.currentTime;
    const origin = now + .025 - elapsed;

    for (let step = first; step * beat < duration; step += 1) {
      const chord = HARMONY[Math.floor(step / 8) % HARMONY.length];
      const at = Math.max(now + .008, origin + step * beat);
      const tension = step * beat / duration;
      voice(music, {
        pitch: frequency(chord[ARPEGGIO[step % 8]] + (tension > .7 ? 12 : 0)),
        at, duration: .31, level: .056 + tension * .032, type: 'triangle',
      });
      if (step % 4 === 0) {
        voice(music, { pitch: frequency(chord[0] - 12), at, duration: .64, level: .16 });
        voice(music, { pitch: 108, bend: 42, at, duration: .18, level: .12 });
      }
      if (step % 2 !== 0 || tension > .73) {
        voice(music, { pitch: 780, bend: 210, at, duration: .085, level: .045, type: 'triangle' });
      }
    }

    const riserAt = Math.max(elapsed, duration - 1.2);
    const risingTime = duration - riserAt;
    if (risingTime > .2) {
      voice(music, {
        pitch: 230, bend: 870, at: origin + riserAt, duration: risingTime,
        level: .08, type: 'triangle', attack: risingTime * .62,
      });
    }
  }

  function tick() {
    if (!music || !enabled || context.state !== 'running') return;
    voice(music, { pitch: 980, bend: 330, at: context.currentTime, duration: .055, level: .052, attack: .004 });
  }

  function celebrate() {
    stopVictory();
    if (!enabled || context?.state !== 'running') return;
    fanfare = makeBus();
    const now = context.currentTime + .008;
    voice(fanfare, { pitch: 138, bend: 44, at: now, duration: .38, level: .26 });

    [72, 76, 79, 84].forEach((note, step) => {
      const at = now + step * .105;
      voice(fanfare, { pitch: frequency(note), at, duration: .74, level: .12, type: 'triangle' });
      voice(fanfare, { pitch: frequency(note + 12), at, duration: .42, level: .04 });
    });
    for (const note of [48, 55, 64, 72]) {
      voice(fanfare, { pitch: frequency(note), at: now + .38, duration: 1.12, level: .095, attack: .07 });
    }
  }

  function setEnabled(value) {
    enabled = value;
    if (output) {
      const now = context.currentTime;
      output.gain.cancelScheduledValues(now);
      output.gain.setValueAtTime(enabled ? VOLUME : 0, now);
    }
    if (!enabled) {
      stopSpin();
      stopVictory();
    }
  }

  return { supported, prepare, setEnabled, startSpin, tick, stopSpin, celebrate, stopVictory };
}
