import { AUDIO_CUES, AUDIO_DIRECTORY, AUDIO_THEMES } from './raffle-audio-assets.js?v=christmas-piano-3';

const PREVIEW_SECONDS = 17;
const SPIN_PHASES = new Set(['start', 'spinning', 'brake']);
const BED_PHASES = new Set(['idle', 'return']);
const PHASES = new Set([...SPIN_PHASES, ...BED_PHASES, 'settling', 'winner']);
const WINNER_WINDOW = 1.5;
const clampEnergy = value => Math.max(0, Math.min(1, value));
const gainSmoothing = (gain, to, time, speed) => {
  gain.cancelScheduledValues(time);
  gain.setTargetAtTime(to, time, speed);
};

function createWheelBuffer(context, tick) {
  const samples = context.createBuffer(1, Math.round(context.sampleRate * (tick ? .052 : .72)), context.sampleRate);
  const data = samples.getChannelData(0);
  let grain = 0;
  for (let index = 0; index < data.length; index += 1) {
    const time = index / context.sampleRate;
    const noise = Math.random() * 2 - 1;
    grain = .82 * grain + .18 * noise;
    data[index] = tick
      ? Math.min(1, time * 1250) * Math.exp(-time * 106) *
        (.66 * noise + .21 * Math.sin(time * 3015) + .10 * Math.sin(time * 9728))
      : (.76 * grain + .19 * noise) * (.60 + .40 * Math.cos(2 * Math.PI * index * 49 / data.length) ** 2);
  }
  return samples;
}

export function createRaffleAudio({ onState = () => {} } = {}) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  const supported = typeof Audio === 'function';
  const assets = new Map();
  const fadingBeds = new Set();
  let context;
  let master;
  let enabled = true;
  let volume = .72;
  let stage = null;
  let stageOffset = 0;
  let graph = null;
  let loadingStage = null;
  let phase = 'idle';
  let phaseAt = 0;
  let phaseId = 0;
  let phaseTimer = 0;
  let heardPhase = -1;
  let lastCue = '';
  let lastTick = -Infinity;
  let lastMotion = -Infinity;
  let wheelEnergy = 0;
  let wheelBuffer;
  let tickBuffer;
  let wheelVoice = null;
  let tickVoice = null;
  let phaseAudioAt = 0;
  let cue = null;
  let preview = null;
  let previewRequest = 0;
  let previewPosition = { theme: null, seconds: 0 };
  let previewFadeUntil = 0;
  let audioError = '';
  let resumeOnVisible = false;
  let suspendedForVisibility;

  function state() {
    const transportTime = graph?.theme === stage ? ambientPosition(graph) : 0;
    return {
      enabled, volume, context: context?.state ?? 'uninitialized',
      theme: stage, phase, lastCue, error: audioError, transportTime,
      ambient: graph?.theme === stage && graph.ambient ? 'playing' : 'paused',
      audible: Boolean(context?.state === 'running' && enabled && volume > 0 &&
        ((stage && (graph?.ambient || wheelVoice || cue)) || preview)),
      loaded: [...assets].map(([theme, entry]) => ({ theme, stems: [...entry.ready] })),
      preview: preview ? 'playing' : previewPosition.seconds > 0 ? 'paused' : 'stopped',
    };
  }

  function sendState() { onState(state()); }

  function setMaster() {
    if (master) gainSmoothing(master.gain, enabled ? volume * .9 : 0, context.currentTime, .045);
    sendState();
  }

  function prune() {
    const keep = new Set([stage, graph?.theme, previewPosition.theme]);
    for (const [key, entry] of assets) {
      if (keep.has(key)) continue;
      entry.abort.abort();
      assets.delete(key);
    }
  }

  function buffer(theme, stem) {
    let entry = assets.get(theme);
    if (!entry) {
      entry = { abort: new AbortController(), jobs: new Map(), ready: new Set() };
      assets.set(theme, entry);
    }
    if (!entry.jobs.has(stem)) {
      const url = new URL(`./${AUDIO_DIRECTORY}/${theme}/${stem}.mp3`, import.meta.url);
      const revision = AUDIO_THEMES[theme].revision;
      if (revision) url.searchParams.set('v', revision);
      const promise = fetch(url, { signal: entry.abort.signal })
        .then(response => {
          if (!response.ok) throw new Error(`audio-http-${response.status}`);
          return response.arrayBuffer();
        })
        .then(bytes => context.decodeAudioData(bytes))
        .then(decoded => {
          entry.ready.add(stem);
          sendState();
          return decoded;
        })
        .catch(error => {
          entry.jobs.delete(stem);
          throw error;
        });
      entry.jobs.set(stem, promise);
    }
    return entry.jobs.get(stem);
  }

  function voice(data, amount, { loop = 0, start, offset = 0, length, rate = 1, filter } = {}) {
    const source = context.createBufferSource();
    const bus = context.createGain();
    const at = start ?? context.currentTime + .012;
    source.buffer = data;
    source.playbackRate.value = rate;
    if (loop) {
      source.loop = true;
      source.loopEnd = Math.min(loop, data.duration);
      offset %= source.loopEnd;
    }
    bus.gain.value = amount;
    if (filter) source.connect(filter).connect(bus);
    else source.connect(bus);
    bus.connect(master);
    source.onended = () => {
      source.disconnect();
      filter?.disconnect();
      bus.disconnect();
    };
    source.start(at, offset, length);
    return { source, bus, start: at };
  }

  function fadeVoice(channel, delay = .27) {
    if (!channel) return;
    const now = context.currentTime;
    gainSmoothing(channel.bus.gain, 0, now, delay / 5);
    try { channel.source.stop(now + delay); } catch { /* Audio ended between events. */ }
  }

  function fadeBeforePhase(channel, delay) {
    if (!channel) return;
    fadeVoice(channel, delay);
    phaseAudioAt = Math.max(phaseAudioAt, context.currentTime + delay);
  }

  function retireBed(channel, delay) {
    if (!channel) return;
    const cleanup = channel.source.onended;
    fadingBeds.add(channel);
    channel.source.onended = () => {
      fadingBeds.delete(channel);
      cleanup();
    };
    fadeVoice(channel, delay);
  }

  function stopCue() {
    fadeBeforePhase(cue, .075);
    cue = null;
  }

  function renderWinner(elapsed) {
    if (!enabled || context?.state !== 'running' || !graph?.cues || graph.theme !== stage) return false;
    const [offset, duration] = AUDIO_CUES.winner;
    const length = Math.min(duration - elapsed, graph.cues.duration - offset - elapsed);
    if (length < .035) return false;
    stopCue();
    const channel = voice(graph.cues, .84, {
      start: Math.max(context.currentTime + .012, phaseAudioAt), offset: offset + elapsed, length,
    });
    cue = channel;
    const cleanup = channel.source.onended;
    channel.source.onended = () => {
      cleanup();
      if (cue !== channel) return;
      cue = null;
      sendState();
    };
    lastCue = 'winner';
    sendState();
    return true;
  }

  function ambientPosition(track) {
    return track.offset + (track.ambient ? Math.max(0, context.currentTime - track.ambient.start) : 0);
  }

  function pauseAmbient(track) {
    if (!track?.ambient) return;
    track.offset = ambientPosition(track) % track.loop;
    fadeBeforePhase(track.ambient, .052);
    track.ambient = null;
  }

  function playAmbient(track) {
    if (!track.ambient && enabled && context.state === 'running') {
      const start = Math.max(context.currentTime + .018, phaseAudioAt);
      track.ambient = voice(track.data, 0, { loop: track.loop, offset: track.offset, start });
    }
    if (track.ambient) gainSmoothing(track.ambient.bus.gain, .65,
      Math.max(track.ambient.start, context.currentTime), .19);
  }

  function playWheel() {
    if (!stage || !enabled || wheelVoice || context?.state !== 'running') return;
    wheelBuffer ??= createWheelBuffer(context, false);
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520 + wheelEnergy * 1060;
    filter.Q.value = .8;
    const start = Math.max(context.currentTime + .012, phaseAudioAt);
    wheelVoice = { ...voice(wheelBuffer, 0, { loop: wheelBuffer.duration, start, filter }), filter };
  }

  function stopWheel() {
    fadeBeforePhase(wheelVoice, .055);
    fadeBeforePhase(tickVoice, .028);
    wheelVoice = null;
    tickVoice = null;
  }

  function applyPhase() {
    if (!context) return;
    if (BED_PHASES.has(phase)) {
      if (stage && graph?.theme === stage) playAmbient(graph);
      return;
    }
    pauseAmbient(graph);
    for (const fading of fadingBeds) fadeBeforePhase(fading, .052);
    if (SPIN_PHASES.has(phase)) {
      playWheel();
      return;
    }
    if (phase !== 'winner' || heardPhase === phaseId) return;
    const elapsed = Math.max(0, (performance.now() - phaseAt) / 1000);
    if (elapsed <= WINNER_WINDOW && renderWinner(elapsed)) heardPhase = phaseId;
  }

  function loadingError(error) {
    if (error.name === 'AbortError') return;
    audioError = 'No se pudo cargar el audio del tema.';
    sendState();
  }

  function loadWinner(next) {
    if (next.cues || next.loadingWinner) return;
    const key = next.theme;
    next.loadingWinner = true;
    void buffer(key, 'cues').then(data => {
      if (next !== graph || stage !== key) return;
      next.cues = data;
      applyPhase();
      sendState();
    }).catch(error => {
      if (next === graph && stage === key) loadingError(error);
    }).finally(() => { next.loadingWinner = false; });
  }

  function syncStage() {
    if (!stage || !enabled || context?.state !== 'running') return Promise.resolve(false);
    if (graph?.theme === stage) {
      audioError = '';
      loadWinner(graph);
      applyPhase();
      return Promise.resolve(true);
    }
    const key = stage;
    if (loadingStage?.theme === key) return loadingStage.ready;
    audioError = '';
    const token = { theme: key };
    loadingStage = token;
    token.ready = buffer(key, 'ambient').then(data => {
      if (loadingStage !== token || stage !== key || !enabled || context.state !== 'running') return false;
      const previous = graph;
      graph = { theme: key, data, loop: Math.min(AUDIO_THEMES[key].ambient, data.duration), offset: stageOffset };
      retireBed(previous?.ambient, .63);
      loadWinner(graph);
      applyPhase();
      prune();
      sendState();
      return true;
    }).catch(error => {
      if (loadingStage === token) loadingError(error);
      return false;
    }).finally(() => {
      if (loadingStage === token) loadingStage = null;
    });
    return token.ready;
  }

  async function prepare() {
    if (!supported || !enabled) return false;
    try {
      resumeOnVisible = true;
      if (!context) {
        context = new Audio({ latencyHint: 'interactive' });
        master = context.createGain();
        master.gain.value = volume * .9;
        const compressor = context.createDynamicsCompressor();
        compressor.threshold.value = -9;
        compressor.knee.value = 15;
        compressor.ratio.value = 3;
        compressor.attack.value = .006;
        compressor.release.value = .17;
        master.connect(compressor).connect(context.destination);
        context.onstatechange = sendState;
        audioError = '';
      }
      if (context.state !== 'running') await context.resume();
      if (context.state !== 'running') return false;
      void syncStage();
      sendState();
      return true;
    } catch {
      audioError = 'Toca Sonido para activar la reproducción.';
      sendState();
      return false;
    }
  }

  function transition(next) {
    if (!PHASES.has(next)) throw new TypeError(`Unknown audio phase: ${next}`);
    if (phase === next && next !== 'start' && next !== 'winner') return;
    clearTimeout(phaseTimer);
    phase = next;
    phaseAt = performance.now();
    phaseId += 1;
    if (next === 'start') {
      wheelEnergy = 0;
      lastTick = -Infinity;
      lastMotion = -Infinity;
    }
    if (!SPIN_PHASES.has(next)) stopWheel();
    if (next !== 'winner') stopCue();
    if (next === 'return') phaseTimer = setTimeout(() => transition('idle'), 1100);
    applyPhase();
    sendState();
  }

  function enterStage(theme, gesture = true, offset = 0) {
    if (!(theme in AUDIO_THEMES)) return Promise.resolve(false);
    if (stage !== theme) {
      clearTimeout(phaseTimer);
      stage = theme;
      stageOffset = Math.max(0, offset) % AUDIO_THEMES[theme].ambient;
      loadingStage = null;
      phase = 'idle';
      lastCue = '';
      phaseId += 1;
      stopWheel();
      stopCue();
      prune();
    }
    stopPreview();
    return gesture ? prepare().then(ready => ready && syncStage()) : syncStage();
  }

  function leaveStage(retainBed = false) {
    clearTimeout(phaseTimer);
    stage = null;
    loadingStage = null;
    phase = 'idle';
    phaseId += 1;
    lastCue = '';
    stopWheel();
    stopCue();
    if (retainBed && graph) {
      if (graph.ambient) gainSmoothing(graph.ambient.bus.gain, .24, context.currentTime, .15);
    } else {
      retireBed(graph?.ambient, .32);
      graph = null;
    }
    prune();
    sendState();
  }

  function stopPreview(reset = true) {
    previewRequest += 1;
    if (preview) {
      if (!reset) previewPosition.seconds += Math.max(0, context.currentTime - preview.start);
      retireBed(preview, .20);
      previewFadeUntil = context.currentTime + .20;
      preview = null;
    }
    if (reset || previewPosition.seconds >= PREVIEW_SECONDS - .08) previewPosition = { theme: null, seconds: 0 };
    if (!stage && graph?.ambient) gainSmoothing(graph.ambient.bus.gain, .24, context.currentTime, .13);
    prune();
    sendState();
  }

  async function playPreview(theme, onEnd) {
    if (!enabled || !(theme in AUDIO_THEMES)) return false;
    stopPreview(previewPosition.theme !== theme);
    previewPosition.theme = theme;
    const request = ++previewRequest;
    try {
      if (!await prepare() || request !== previewRequest) return false;
      const decoded = await buffer(theme, 'ambient');
      if (request !== previewRequest || !enabled || context.state !== 'running') return false;
      const offset = AUDIO_THEMES[theme].preview + previewPosition.seconds;
      const remaining = PREVIEW_SECONDS - previewPosition.seconds;
      const start = Math.max(context.currentTime + .012, previewFadeUntil);
      const channel = voice(decoded, 0, { start, offset, length: remaining });
      if (!stage && graph?.ambient) gainSmoothing(graph.ambient.bus.gain, 0, context.currentTime, .065);
      channel.bus.gain.setValueAtTime(0, channel.start);
      channel.bus.gain.linearRampToValueAtTime(.77, channel.start + Math.min(.23, remaining / 2));
      channel.bus.gain.setValueAtTime(.77, channel.start + remaining - Math.min(.085, remaining / 3));
      channel.bus.gain.linearRampToValueAtTime(0, channel.start + remaining);
      const cleanup = channel.source.onended;
      channel.source.onended = () => {
        cleanup();
        if (preview !== channel) return;
        preview = null;
        stopPreview();
        onEnd?.();
      };
      preview = channel;
      sendState();
      return true;
    } catch (error) {
      if (request === previewRequest) loadingError(error);
      return false;
    }
  }

  function tick(energy) {
    if (!stage || !enabled || !SPIN_PHASES.has(phase) || context?.state !== 'running') return;
    const now = context.currentTime;
    if (now - lastTick < .067) return;
    lastTick = now;
    const speed = clampEnergy(energy);
    tickBuffer ??= createWheelBuffer(context, true);
    const channel = voice(tickBuffer, .25 + (1 - speed) * .14, {
      start: Math.max(now + .012, phaseAudioAt), rate: .86 + speed * .31,
    });
    tickVoice = channel;
    const cleanup = channel.source.onended;
    channel.source.onended = () => {
      cleanup();
      if (tickVoice === channel) tickVoice = null;
    };
  }

  function motion(energy) {
    wheelEnergy = clampEnergy(energy);
    if (!SPIN_PHASES.has(phase) || context?.state !== 'running') return;
    playWheel();
    if (!wheelVoice) return;
    const now = Math.max(context.currentTime, wheelVoice.start);
    if (now - lastMotion < .048) return;
    lastMotion = now;
    const speed = wheelEnergy;
    gainSmoothing(wheelVoice.bus.gain, speed * .52, now, .050);
    gainSmoothing(wheelVoice.filter.frequency, 440 + speed * 1160, now, .075);
    gainSmoothing(wheelVoice.source.playbackRate, .61 + speed * 1.04, now, .068);
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    if (!enabled) {
      stopPreview(false);
      stopWheel();
      stopCue();
    } else if (context?.state === 'running') void syncStage();
    setMaster();
  }

  function setVolume(value) {
    volume = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : .72;
    setMaster();
  }

  // Freezes the transport in the background. The same sources resume on foreground.
  document.addEventListener('visibilitychange', async () => {
    if (!context || !resumeOnVisible) return;
    try {
      if (document.hidden) {
        suspendedForVisibility = context.state === 'running' ? context.suspend() : null;
        await suspendedForVisibility;
      } else {
        await suspendedForVisibility;
        if (enabled) await prepare();
      }
    } catch { /* The next user gesture can re-enable audio on iOS. */ }
  });

  return { supported, prepare, enterStage, leaveStage, transition, tick, motion, playPreview,
    stopPreview, setEnabled, setVolume, state };
}
