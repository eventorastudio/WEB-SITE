import { AUDIO_CUES, AUDIO_DIRECTORY, AUDIO_THEMES } from './raffle-audio-assets.js?v=christmas-piano-3';

const PREVIEW_SECONDS = 17;
const LEVELS = {
  idle: [.65, 0], start: [.76, .58], spinning: [.82, .74],
  brake: [.58, .47], winner: [.19, 0], return: [.65, 0],
};
const CUE_WINDOW = { start: .58, brake: 1.35, winner: 1.5 };
const gainSmoothing = (gain, to, time, speed) => {
  gain.cancelScheduledValues(time);
  gain.setTargetAtTime(to, time, speed);
};

export function createRaffleAudio({ onState = () => {} } = {}) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  const supported = typeof Audio === 'function';
  const assets = new Map();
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
  let cue = null;
  let preview = null;
  let previewRequest = 0;
  let previewPosition = { theme: null, seconds: 0 };
  let previewFadeUntil = 0;
  let audioError = '';
  let resumeOnVisible = false;
  let suspendedForVisibility;

  function state() {
    const transportTime = graph && context ? Math.max(0, context.currentTime - graph.origin) : 0;
    return {
      enabled, volume, context: context?.state ?? 'uninitialized',
      theme: stage, phase, lastCue, error: audioError, transportTime,
      audible: Boolean(context?.state === 'running' && enabled && volume > 0 && ((stage && graph?.theme === stage) || preview)),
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

  function release(source, bus) {
    source.onended = () => { source.disconnect(); bus.disconnect(); };
  }

  function voice(data, amount, { loop = 0, start, offset = 0, length, rate = 1 } = {}) {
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
    source.connect(bus);
    bus.connect(master);
    release(source, bus);
    source.start(at, offset, length);
    return { source, bus, start: at };
  }

  function fadeVoice(channel, delay = .27) {
    if (!channel) return;
    const now = context.currentTime;
    gainSmoothing(channel.bus.gain, 0, now, delay / 5);
    try { channel.source.stop(now + delay); } catch { /* Audio ended between events. */ }
  }

  function stopCue() {
    fadeVoice(cue, .14);
    cue = null;
  }

  function renderCue(kind, elapsed = 0, rate = 1, level = .81) {
    if (!enabled || context?.state !== 'running' || !graph?.cues || graph.theme !== stage) return false;
    const [offset, duration] = AUDIO_CUES[kind];
    const length = Math.min(duration - elapsed, graph.cues.duration - offset - elapsed);
    if (length < .035) return false;
    const channel = voice(graph.cues, level, { offset: offset + elapsed, length, rate });
    if (kind !== 'tick') {
      stopCue();
      cue = channel;
      if (kind === 'winner') {
        const cleanup = channel.source.onended;
        channel.source.onended = () => {
          cleanup();
          if (cue !== channel) return;
          cue = null;
          transition('return');
        };
      }
      lastCue = kind;
      sendState();
    }
    return true;
  }

  function applyPhase() {
    if (!graph || graph.theme !== stage || !context) return;
    const [base, movement] = LEVELS[phase];
    const now = context.currentTime;
    gainSmoothing(graph.ambient.bus.gain, base, now, phase === 'winner' ? .075 : .22);
    if (graph.motion) gainSmoothing(graph.motion.bus.gain, movement, now, .17);
    if (heardPhase === phaseId || !(phase in CUE_WINDOW)) return;
    const elapsed = Math.max(0, (performance.now() - phaseAt) / 1000);
    if (elapsed <= CUE_WINDOW[phase] && renderCue(phase, elapsed)) heardPhase = phaseId;
  }

  function loadingError(error) {
    if (error.name === 'AbortError') return;
    audioError = 'No se pudo cargar el audio del tema.';
    sendState();
  }

  function addLayers(next) {
    const key = next.theme;
    const request = stem => {
      if (next[stem] || next.pending.has(stem)) return;
      next.pending.add(stem);
      void buffer(key, stem).then(data => {
        if (next !== graph || stage !== key) return;
        if (stem === 'cues') next.cues = data;
        else {
          const start = context.currentTime + .025;
          const loop = AUDIO_THEMES[key].motion;
          next.motion = voice(data, 0, { loop, start, offset: Math.max(0, start - next.origin) });
        }
        applyPhase();
        sendState();
      }).catch(error => {
        if (next === graph && stage === key) loadingError(error);
      }).finally(() => next.pending.delete(stem));
    };
    request('motion');
    request('cues');
  }

  function syncStage() {
    if (!stage || !enabled || context?.state !== 'running') return Promise.resolve(false);
    if (graph?.theme === stage) {
      if (audioError) {
        audioError = '';
        addLayers(graph);
      }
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
      const start = context.currentTime + .025;
      const origin = start - stageOffset;
      graph = { theme: key, origin, pending: new Set(),
        ambient: voice(data, 0, { loop: AUDIO_THEMES[key].ambient, start, offset: stageOffset }) };
      fadeVoice(previous?.ambient, .63);
      fadeVoice(previous?.motion, .40);
      addLayers(graph);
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
    if (!(next in LEVELS)) throw new TypeError(`Unknown audio phase: ${next}`);
    if (phase === next && next !== 'start' && next !== 'winner') return;
    clearTimeout(phaseTimer);
    phase = next;
    phaseAt = performance.now();
    phaseId += 1;
    if (next === 'idle' || next === 'return') stopCue();
    if (next === 'winner') phaseTimer = setTimeout(() => transition('return'), AUDIO_CUES.winner[1] * 1000 + 120);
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
    stopCue();
    if (retainBed && graph) {
      gainSmoothing(graph.ambient.bus.gain, .24, context.currentTime, .15);
      if (graph.motion) gainSmoothing(graph.motion.bus.gain, 0, context.currentTime, .12);
    } else {
      fadeVoice(graph?.ambient, .32);
      fadeVoice(graph?.motion, .23);
      graph = null;
    }
    prune();
    sendState();
  }

  function stopPreview(reset = true) {
    previewRequest += 1;
    if (preview) {
      if (!reset) previewPosition.seconds += Math.max(0, context.currentTime - preview.start);
      fadeVoice(preview, .20);
      previewFadeUntil = context.currentTime + .20;
      preview = null;
    }
    if (reset || previewPosition.seconds >= PREVIEW_SECONDS - .08) previewPosition = { theme: null, seconds: 0 };
    if (!stage && graph) gainSmoothing(graph.ambient.bus.gain, .24, context.currentTime, .13);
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
      if (!stage && graph) gainSmoothing(graph.ambient.bus.gain, 0, context.currentTime, .065);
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
    if (!['start', 'spinning', 'brake'].includes(phase) || context?.state !== 'running') return;
    const now = context.currentTime;
    if (now - lastTick < .09) return;
    lastTick = now;
    const speed = Math.max(0, Math.min(1, energy));
    renderCue('tick', 0, .8 + speed * .42, .20 + (1 - speed) * .18);
  }

  function motion(energy) {
    if (phase !== 'brake' || !graph?.motion || graph.theme !== stage || context?.state !== 'running') return;
    const now = context.currentTime;
    if (now - lastMotion < .10) return;
    lastMotion = now;
    gainSmoothing(graph.motion.bus.gain, .27 + .28 * energy, now, .17);
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    if (!enabled) {
      stopPreview(false);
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
