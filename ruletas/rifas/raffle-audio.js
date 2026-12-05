const VOLUME = .75;
const frequency = note => 440 * 2 ** ((note - 69) / 12);
const peakCurve = Float32Array.from({ length: 1025 }, (_, index) => {
  const sample = index / 512 - 1;
  const magnitude = Math.abs(sample);
  return Math.sign(sample) * (magnitude <= .77 ? magnitude : .77 + .14 * Math.tanh((magnitude - .77) / .14));
});

// Partials describe the oscillator waveform, pitch ratio and relative gain.
const INSTRUMENTS = {
  piano: { length: .43, parts: [['triangle', 1, 1], ['sine', 2.01, .19], ['sine', 3.02, .07]] },
  bell: { length: .54, parts: [['sine', 1, 1], ['sine', 2.01, .29], ['sine', 4.1, .12]] },
  organ: { length: .42, attack: .042, parts: [['sine', 1, 1], ['triangle', .5, .42], ['sine', 3, .22]] },
  brass: { length: .27, attack: .028, filter: 1750, parts: [['sawtooth', 1, .84], ['triangle', 2, .22]] },
  retro: { length: .25, filter: 1450, parts: [['sawtooth', 1, .75], ['square', .997, .25]] },
  pluck: { length: .23, parts: [['triangle', 1, .92], ['sine', 2.03, .38], ['sine', 3, .16]] },
  mallet: { length: .22, parts: [['sine', 1, 1], ['sine', 3.97, .16]] },
  glass: { length: .72, attack: .05, parts: [['sine', 1, .95], ['sine', 2.76, .19], ['sine', 4.08, .11]] },
  flute: { length: .27, attack: .047, parts: [['sine', 1, 1], ['sine', 2, .24], ['sine', 3, .09]] },
  velvet: { length: .45, attack: .055, filter: 1150, parts: [['triangle', 1, .9], ['sine', 2, .15]] },
  strings: { length: .66, attack: .064, filter: 1550, sustain: .62, parts: [['sawtooth', .996, .53], ['sawtooth', 1.004, .44], ['triangle', 2, .11]] },
  harpsichord: { length: .22, attack: .004, filter: 2600, parts: [['square', 1, .53], ['triangle', 2.01, .35], ['sine', 3, .15]] },
  accordion: { length: .36, attack: .035, filter: 1800, sustain: .55, parts: [['square', 1, .55], ['triangle', 1.008, .45], ['sine', 2, .19]] },
  guitar: { length: .26, attack: .007, filter: 2200, parts: [['triangle', 1, .83], ['triangle', 2.01, .32], ['sine', 5, .12]] },
  reed: { length: .29, attack: .036, filter: 2200, sustain: .48, parts: [['triangle', 1, .91], ['square', 1.003, .15], ['sine', 3, .18]] },
  sub: { length: .24, attack: .009, filter: 620, sustain: .66, parts: [['sine', 1, .86], ['triangle', 2, .32]] },
  upright: { length: .23, attack: .006, filter: 950, parts: [['triangle', 1, .84], ['sine', 2, .35], ['sine', 3, .12]] },
  analog: { length: .21, attack: .007, filter: 640, sustain: .62, parts: [['sawtooth', 1, .71], ['sine', .5, .47]] },
};

// Each measure uses eighth-note slots. Digits select chord tones, dots are rests.
// The top percussion plays closed hi-hat (h), shaker (t) or hand drum (c).
const GROOVES = {
  pulse:   { kick: 'x...x.x.', snare: '..x...x.', top: 'hthththt', bass: '0.2.01.2', chords: '..x.x..x', answer: '.1...2.3', low: 'sub' },
  jingle:  { kick: 'x...x...', snare: '..x...x.', top: 'thththtt', bass: '0.2.0.12', chords: '...x.x.x', answer: '.2.1.3..', low: 'upright' },
  haunt:   { kick: 'x..x.x',   snare: '...x..',   top: 'hchthc',   bass: '0.02.1',   chords: '..x.xx',   answer: '.2..31',   low: 'analog' },
  party:   { kick: 'x..xx.x.', snare: '..x.x..x', top: 'tcttctct', bass: '0..20120', chords: '.x.x.x.x', answer: '2..1.3.2', low: 'sub' },
  swing:   { kick: 'x...x...', snare: '..x...x.', top: 'h.hth.hh', bass: '0.1.2.3.', chords: '...x.x.x', answer: '.2.3.1.2', low: 'upright' },
  electro: { kick: 'x.x.x.x.', snare: '..x...x.', top: '.h.h.hhh', bass: '.0.20.01', chords: '.x.x.x.x', answer: '..2.1..3', low: 'analog' },
  island:  { kick: 'x..xx...', snare: '...x..x.', top: 'ctcttccc', bass: '0..20.12', chords: '.x.x.x.x', answer: '..2.1.3.', low: 'upright' },
  orbit:   { kick: 'x.x.x.x.', snare: '..x...x.', top: 'hththhht', bass: '02.001.2', chords: '.x..x..x', answer: '.2.31.2.', low: 'analog' },
  garden:  { kick: 'x..x..',   snare: '....x.',   top: 'tcthct',   bass: '0.2.1.',   chords: '.xx.xx',   answer: '..2.13',   low: 'upright' },
  ice:     { kick: 'x.x.x.',   snare: '...x..',   top: '.hthht',   bass: '.0.201',   chords: '.x.x.x',   answer: '2..1.3',   low: 'analog' },
  waltz:   { kick: 'x...x.',   snare: '..x...',   top: 'ththth',   bass: '0.2.1.',   chords: '..x.xx',   answer: '.2.1.3',   low: 'upright' },
  lofi:    { kick: 'x..xx.x.', snare: '..x...x.', top: 'hhththht', bass: '0.201.2.', chords: '.x.x.x.x', answer: '.2..1.32', low: 'sub' },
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
        const compressor = context.createDynamicsCompressor();
        compressor.threshold.value = -15;
        compressor.knee.value = 18;
        compressor.ratio.value = 4;
        compressor.attack.value = .006;
        compressor.release.value = .17;
        const limiter = context.createWaveShaper();
        limiter.curve = peakCurve;
        output.connect(compressor).connect(limiter).connect(context.destination);
        noise = context.createBuffer(1, Math.ceil(context.sampleRate * .28), context.sampleRate);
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
    const node = context.createGain();
    node.connect(output);
    return { node, sources: new Map() };
  }

  function pan(bus, position) {
    if (!context.createStereoPanner) return bus;
    const node = context.createStereoPanner();
    node.pan.value = position;
    node.connect(bus.node);
    return { node, sources: bus.sources };
  }

  function fade(bus, immediate = false) {
    if (!bus) return;
    const now = context.currentTime;
    if (immediate) bus.node.gain.setValueAtTime(0, now);
    else bus.node.gain.setTargetAtTime(.0001, now, .031);
    const stopAt = now + (immediate ? 0 : .16);
    for (const [source, endAt] of bus.sources) source.stop(Math.min(stopAt, endAt));
    setTimeout(() => bus.node.disconnect(), 175);
  }

  function scheduleSource(source, bus, at, duration) {
    const endAt = at + duration;
    bus.sources.set(source, endAt);
    source.onended = () => bus.sources.delete(source);
    source.start(at);
    source.stop(endAt);
  }

  function voice(bus, { pitch, at, duration, level, type = 'sine', bend = pitch, attack = .012, filter, sustain }) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(pitch, at);
    oscillator.frequency.exponentialRampToValueAtTime(bend, at + duration);
    envelope.gain.setValueAtTime(.0001, at);
    envelope.gain.exponentialRampToValueAtTime(level, at + attack);
    if (sustain) envelope.gain.exponentialRampToValueAtTime(level * sustain, at + duration * .63);
    envelope.gain.exponentialRampToValueAtTime(.0001, at + duration);
    if (filter) {
      const lowpass = context.createBiquadFilter();
      lowpass.frequency.value = filter;
      oscillator.connect(lowpass).connect(envelope);
    } else oscillator.connect(envelope);
    envelope.connect(bus.node);
    scheduleSource(oscillator, bus, at, duration);
  }

  function instrument(bus, name, note, at, level, duration = INSTRUMENTS[name].length) {
    const { parts, attack, filter, sustain } = INSTRUMENTS[name];
    for (const [type, ratio, partial] of parts) {
      voice(bus, { pitch: frequency(note) * ratio, at, duration, level: level * partial, type, attack, filter, sustain });
    }
  }

  function noiseHit(bus, at, pitch, level, duration) {
    const source = context.createBufferSource();
    const envelope = context.createGain();
    const filter = context.createBiquadFilter();
    source.buffer = noise;
    filter.type = 'highpass';
    filter.frequency.value = pitch;
    envelope.gain.setValueAtTime(.0001, at);
    envelope.gain.exponentialRampToValueAtTime(level, at + .004);
    envelope.gain.exponentialRampToValueAtTime(.0001, at + duration);
    source.connect(filter).connect(envelope).connect(bus.node);
    scheduleSource(source, bus, at, duration);
  }

  function kick(bus, at, level = .24) {
    voice(bus, { pitch: 132, bend: 42, at, duration: .23, level, attack: .004 });
    noiseHit(bus, at, 2150, level * .16, .032);
  }

  function snare(bus, at, level = .17) {
    voice(bus, { pitch: 237, bend: 133, at, duration: .102, level: level * .42, attack: .004 });
    noiseHit(bus, at, 1150, level, .154);
  }

  function topPercussion(bus, hit, at, strong) {
    if (hit === 'c') {
      voice(bus, { pitch: strong ? 308 : 401, bend: 190, at, duration: .14, attack: .005, level: .099, type: 'triangle' });
    } else if (hit === 't') noiseHit(bus, at, 4100, strong ? .077 : .052, .108);
    else if (hit === 'h') noiseHit(bus, at, 6400, strong ? .064 : .04, .075);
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

  function playScore(bus, score, duration, elapsed, duringDraw = false) {
    const beat = 60 / score.bpm;
    const slots = (score.beats ?? 4) * 2;
    const eighth = beat / 2;
    const first = Math.floor(elapsed / eighth);
    const now = context.currentTime;
    const origin = now + .025 - elapsed;
    const beatOffset = score.swing ? beat * (score.swing - .5) : 0;
    const groove = GROOVES[score.groove];
    const harmony = pan(bus, -.28);
    const response = pan(bus, .31);
    const treble = pan(bus, .16);

    for (let step = first; step * eighth < duration; step += 1) {
      const bar = Math.floor(step / slots);
      const slot = step % slots;
      const chord = score.chords[bar % score.chords.length];
      const at = Math.max(now + .008, origin + step * eighth + (slot % 2 ? beatOffset : 0));
      const note = score.melody[step % score.melody.length];
      const accent = slot % 4 === 0;
      const rising = duringDraw && step * eighth > duration - 1.3;
      const secondPhrase = step >= score.melody.length;

      if (note !== null) instrument(bus, score.lead, score.root + note, at, accent ? .113 : .091);

      if (groove.bass[slot] !== '.') {
        const bass = chord[Number(groove.bass[slot])];
        instrument(bus, groove.low, score.root + bass - 12, at, accent ? .225 : .158, beat * (accent ? .93 : .58));
      }
      if (groove.chords[slot] === 'x') {
        const chordLevel = slot % 2 ? .052 : .063;
        for (const [index, interval] of chord.slice(1).entries()) {
          const offset = score.backing === 'guitar' ? index * .011 : 0;
          instrument(harmony, score.backing, score.root + interval - 12, at + offset, chordLevel, beat * 1.1);
        }
      }
      if (groove.answer[slot] !== '.') {
        const answer = chord[Number(groove.answer[slot])];
        const octave = rising || (secondPhrase && accent) ? 12 : 0;
        instrument(response, score.counter, score.root + answer + octave, at + .017, note === null ? .121 : .069);
      }
      if (groove.kick[slot] === 'x') kick(bus, at, accent ? .26 : .187);
      if (groove.snare[slot] === 'x') snare(harmony, at, slot % 2 ? .119 : .17);
      topPercussion(treble, groove.top[slot], at, accent);
      if ((rising || secondPhrase) && groove.top[slot] !== '.') {
        const fillAt = at + eighth * .52;
        if (fillAt < origin + duration) topPercussion(response, 'h', fillAt, false);
      }
    }
  }

  function startSpin(score, duration, elapsed) {
    stopSpin();
    if (!enabled || context?.state !== 'running' || elapsed >= duration) return;
    music = makeBus();
    playScore(music, score, duration, elapsed, true);
  }

  function startPreview(score, duration) {
    stopPreview();
    if (context?.state !== 'running') return;
    preview = makeBus();
    playScore(preview, score, duration, 0);
  }

  function tick() {
    if (!music || !enabled || context.state !== 'running') return;
    voice(music, { pitch: 980, bend: 330, at: context.currentTime, duration: .05, level: .033, attack: .004 });
  }

  function celebrate(score) {
    stopVictory();
    if (!enabled || context?.state !== 'running') return;
    fanfare = makeBus();
    const now = context.currentTime + .008;
    const harmony = pan(fanfare, -.25);
    const response = pan(fanfare, .27);
    kick(fanfare, now, .28);
    snare(harmony, now + .22, .16);
    snare(harmony, now + .33, .20);
    noiseHit(response, now + .49, 3600, .11, .26);

    score.ending.forEach((note, step) => {
      instrument(fanfare, score.lead, score.root + note, now + step * .12, .131);
      if (step > 0) instrument(response, score.counter, score.root + note - 12, now + step * .12 + .028, .074);
    });
    for (const note of score.chords[0]) {
      instrument(harmony, score.backing, score.root + note - 12, now + .5, .095, .98);
    }
    instrument(fanfare, GROOVES[score.groove].low, score.root - 12, now + .5, .21, .49);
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
