const VOLUME = .57;
const frequency = note => 440 * 2 ** ((note - 69) / 12);

// Partials describe the oscillator waveform, pitch ratio and relative gain.
const INSTRUMENTS = {
  piano: { length: .38, parts: [['triangle', 1, 1], ['sine', 2.01, .19], ['sine', 3.02, .07]] },
  bell: { length: .54, parts: [['sine', 1, 1], ['sine', 2.01, .29], ['sine', 4.1, .12]] },
  organ: { length: .42, attack: .042, parts: [['sine', 1, 1], ['triangle', .5, .42], ['sine', 3, .22]] },
  brass: { length: .27, attack: .028, filter: 1750, parts: [['sawtooth', 1, .84], ['triangle', 2, .22]] },
  retro: { length: .25, filter: 1450, parts: [['sawtooth', 1, .75], ['square', .997, .25]] },
  pluck: { length: .23, parts: [['triangle', 1, .92], ['sine', 2.03, .38], ['sine', 3, .16]] },
  mallet: { length: .22, parts: [['sine', 1, 1], ['sine', 3.97, .16]] },
  glass: { length: .72, attack: .05, parts: [['sine', 1, .95], ['sine', 2.76, .19], ['sine', 4.08, .11]] },
  drone: { length: .98, attack: .15, filter: 900, parts: [['triangle', 1, .85], ['sine', 1.006, .27]] },
  flute: { length: .27, attack: .047, parts: [['sine', 1, 1], ['sine', 2, .24], ['sine', 3, .09]] },
  velvet: { length: .45, attack: .055, filter: 1150, parts: [['triangle', 1, .9], ['sine', 2, .15]] },
};

// Each measure uses eighth-note slots. K = low drum, S = snare, t = light percussion.
const GROOVES = {
  pulse: 'K..t..t.', jingle: 'Kt.tKttt', haunt: 'K....t',
  party: 'KttSKtS.', swing: 'Kt.tSt.t', electro: 'KtKtKtSt',
  island: 'K.tSKt.t', ambient: 'K....t..', garden: 'K.t.t.',
  ice: '....t.', waltz: 'K.t.t.', lofi: 'K.tSK.tt',
};

export function createRaffleAudio() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  const supported = typeof Audio === 'function';
  let context;
  let output;
  let noise;
  let music;
  let preview;
  let fanfare;
  let enabled = true;

  async function prepare(previewing = false) {
    if ((!enabled && !previewing) || !supported) return false;
    try {
      if (!context) {
        context = new Audio();
        output = context.createGain();
        output.gain.value = VOLUME;
        output.connect(context.destination);
        noise = context.createBuffer(1, Math.ceil(context.sampleRate * .16), context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let index = 0; index < samples.length; index += 1) samples[index] = 2 * Math.random() - 1;
      }
      if (context.state !== 'running') await context.resume();
      return (enabled || previewing) && context.state === 'running';
    } catch {
      return false;
    }
  }

  function makeBus() {
    const bus = context.createGain();
    bus.connect(output);
    return bus;
  }

  function fade(bus, immediate = false) {
    if (!bus) return;
    if (immediate) bus.gain.setValueAtTime(0, context.currentTime);
    else bus.gain.setTargetAtTime(.0001, context.currentTime, .035);
    setTimeout(() => bus.disconnect(), 200);
  }

  function voice(bus, { pitch, at, duration, level, type = 'sine', bend = pitch, attack = .012, filter }) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(pitch, at);
    oscillator.frequency.exponentialRampToValueAtTime(bend, at + duration);
    envelope.gain.setValueAtTime(.0001, at);
    envelope.gain.exponentialRampToValueAtTime(level, at + attack);
    envelope.gain.exponentialRampToValueAtTime(.0001, at + duration);
    if (filter) {
      const lowpass = context.createBiquadFilter();
      lowpass.frequency.value = filter;
      oscillator.connect(lowpass).connect(envelope);
    } else oscillator.connect(envelope);
    envelope.connect(bus);
    oscillator.start(at);
    oscillator.stop(at + duration);
  }

  function instrument(bus, name, note, at, level, duration = INSTRUMENTS[name].length) {
    const { parts, attack, filter } = INSTRUMENTS[name];
    for (const [type, ratio, partial] of parts) {
      voice(bus, { pitch: frequency(note) * ratio, at, duration, level: level * partial, type, attack, filter });
    }
  }

  function drum(bus, hit, at) {
    if (hit === 'K') {
      voice(bus, { pitch: 107, bend: 43, at, duration: .2, level: .17, attack: .006 });
    } else if (hit === 'S' || hit === 't') {
      const source = context.createBufferSource();
      const envelope = context.createGain();
      const filter = context.createBiquadFilter();
      source.buffer = noise;
      filter.type = 'highpass';
      filter.frequency.value = hit === 'S' ? 1050 : 4900;
      envelope.gain.setValueAtTime(hit === 'S' ? .115 : .044, at);
      envelope.gain.exponentialRampToValueAtTime(.0001, at + (hit === 'S' ? .135 : .06));
      source.connect(filter).connect(envelope).connect(bus);
      source.start(at);
    }
  }

  function stopSpin(immediate = false) {
    fade(music, immediate);
    music = null;
  }

  function stopVictory(immediate = false) {
    fade(fanfare, immediate);
    fanfare = null;
  }

  function stopPreview() {
    fade(preview);
    preview = null;
  }

  function playScore(bus, score, duration, elapsed) {
    const beat = 60 / score.bpm;
    const slots = (score.beats ?? 4) * 2;
    const eighth = beat / 2;
    const first = Math.floor(elapsed / eighth);
    const now = context.currentTime;
    const origin = now + .025 - elapsed;
    const beatOffset = score.swing ? beat * (score.swing - .5) : 0;

    for (let step = first; step * eighth < duration; step += 1) {
      const bar = Math.floor(step / slots);
      const slot = step % slots;
      const chord = score.chords[bar % score.chords.length];
      const at = Math.max(now + .008, origin + step * eighth + (slot % 2 ? beatOffset : 0));
      const note = score.melody[step % score.melody.length];
      if (note !== null) instrument(bus, score.lead, score.root + note, at, .102);

      if (slot === 0 || (slot === 4 && slots === 8)) {
        const bass = chord[slot === 0 ? 0 : 2];
        voice(bus, { pitch: frequency(score.root + bass - 12), at, duration: beat * 1.42, level: .15 });
      } else if (slot === 2 || slot === slots - 2 || (score.groove === 'island' && slot % 2)) {
        for (const interval of chord.slice(1, 3)) {
          instrument(bus, score.backing, score.root + interval - 12, at, .057);
        }
      }
      drum(bus, GROOVES[score.groove][slot], at);
    }
  }

  function startSpin(score, duration, elapsed) {
    stopSpin();
    if (!enabled || context?.state !== 'running' || elapsed >= duration) return;
    music = makeBus();
    playScore(music, score, duration, elapsed);
  }

  function startPreview(score, duration) {
    stopPreview();
    if (context?.state !== 'running') return;
    preview = makeBus();
    playScore(preview, score, duration, 0);
  }

  function tick() {
    if (!music || !enabled || context.state !== 'running') return;
    voice(music, { pitch: 980, bend: 330, at: context.currentTime, duration: .055, level: .052, attack: .004 });
  }

  function celebrate(score) {
    stopVictory();
    if (!enabled || context?.state !== 'running') return;
    fanfare = makeBus();
    const now = context.currentTime + .008;
    voice(fanfare, { pitch: 138, bend: 44, at: now, duration: .38, level: .26 });

    score.ending.forEach((note, step) => {
      instrument(fanfare, score.lead, score.root + note, now + step * .12, .131);
    });
    for (const note of score.chords[0]) {
      instrument(fanfare, score.backing, score.root + note - 12, now + .54, .085, .98);
    }
  }

  function setEnabled(value) {
    enabled = value;
    if (!enabled) {
      stopSpin(true);
      stopVictory(true);
    }
  }

  return { supported, prepare, setEnabled, startSpin, startPreview, tick, stopSpin, stopPreview, celebrate, stopVictory };
}
