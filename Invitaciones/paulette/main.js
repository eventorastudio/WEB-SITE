import { EVENT } from './event-data.js';

// El modelo Rumi no comparte la dirección visual de la invitación HUNTR/X.
// Conservamos el renderer para poder reactivarlo con un asset adecuado, pero
// la experiencia publicada usa la composición estilizada 2D como fallback.
const USE_STAGE_3D = false;

async function setupStageModel(stageTransition, options = {}) {
  const canvas = options.canvas || document.querySelector('#stage-3d-canvas');
  const stage3d = options.stage3d || document.querySelector('#stage-3d');
  const fallback = stageTransition?.querySelector('.stage-transition__fallback');
  if (!stageTransition || !stage3d || !canvas) return () => {};
  const showFallback = () => {
    stageTransition.classList.add('stage-transition--fallback');
    if (stageTransition.id === 'desktop-gate') stageTransition.classList.add('desktop-gate--fallback');
  };
  if (!USE_STAGE_3D) {
    showFallback();
    fallback?.setAttribute('data-fallback', 'art-directed-2d');
    return () => {};
  }
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !window.WebGLRenderingContext) {
    showFallback();
    return () => {};
  }

  let renderer;
  let animationFrame = 0;
  let mixer;
  let model;
  let scene;
  let camera;
  let disposed = false;
  let visible = false;
  let clock;
  let bounds;
  let baseY = 0;
  let baseX = 0;
  let baseZ = 0;
  let idleAction;

  const render = () => {
    if (disposed || !visible || !renderer) return;
    const delta = clock.getDelta();
    if (model) {
      mixer?.update(delta);
      model.rotation.set(0, 0, 0);
      model.position.set(baseX, -bounds.min.y + baseY, baseZ);
    }
    renderer.render(scene, camera);
    animationFrame = window.requestAnimationFrame(render);
  };
  const resize = () => {
    if (!renderer || !camera) return;
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const start = () => {
    visible = true;
    stageTransition.classList.add('stage-transition--visible');
    window.cancelAnimationFrame(animationFrame);
    clock.start();
    render();
  };
  const stop = () => {
    visible = false;
    window.cancelAnimationFrame(animationFrame);
    stageTransition.classList.remove('stage-transition--visible');
  };

  try {
    const [THREE, { GLTFLoader }] = await Promise.all([
      import('./assets/vendor/three/three.module.min.js?v=20261030-publish'),
      import('./assets/vendor/three/GLTFLoader.js?v=20261030-publish')
    ]);
    if (disposed) return () => {};
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    const mobilePixelRatio = window.matchMedia('(max-width: 480px)').matches ? 1.15 : 1.5;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobilePixelRatio));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(27, 1, 0.01, 100);
    scene.add(new THREE.HemisphereLight(0xffd7f4, 0x160a2d, 2.1));
    const violet = new THREE.PointLight(0xa45bff, 3.2, 5);
    violet.position.set(-1.8, 2.1, 2.2);
    scene.add(violet);
    const pink = new THREE.PointLight(0xff65c7, 2.4, 4);
    pink.position.set(1.6, 1.3, 1.8);
    scene.add(pink);
    const front = new THREE.PointLight(0xffe6f8, 1.55, 4.5);
    front.position.set(0, 1.25, 2.8);
    scene.add(front);
    const footGlow = new THREE.PointLight(0xc875ff, 1.1, 1.8);
    footGlow.position.set(0, 0.08, 0.55);
    scene.add(footGlow);
    const loader = new GLTFLoader();
    const modelUrl = new URL('./assets/models/personaje-optimized.glb', import.meta.url);
    const gltf = await loader.loadAsync(modelUrl.href);
    if (disposed) return () => {};
    model = gltf.scene;
    bounds = new THREE.Box3().setFromObject(model);
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    const compactMobile = window.matchMedia('(max-width: 480px)').matches;
    baseY = size.y * (compactMobile ? 0.36 : 0.075);
    model.position.set(-center.x, -bounds.min.y + baseY, -center.z);
    baseX = model.position.x;
    baseZ = model.position.z;
    scene.add(model);
    // Keep the enlarged mobile framing, but leave a deliberate lower safety area
    // so the boots do not visually touch the stage edge.
    const target = size.y * (compactMobile ? 0.52 : 0.5) + baseY;
    const frameFactor = compactMobile ? 1.12 : 1;
    const distance = (size.y * 0.5) / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * frameFactor;
    camera.position.set(0, target, distance);
    camera.lookAt(0, target, 0);
    if (gltf.animations?.length) {
      mixer = new THREE.AnimationMixer(model);
      const idleClip = gltf.animations.find((clip) => clip.name === 'BerryTart_River_Female_Idle') || gltf.animations[0];
      idleAction = mixer.clipAction(idleClip);
      idleAction.play();
    }
    clock = new THREE.Clock();
    resize();
    new ResizeObserver(resize).observe(stage3d);
    if (options.observe === false) {
      start();
    } else {
      const observer = new IntersectionObserver(([entry]) => entry.isIntersecting ? start() : stop(), { threshold: 0.18 });
      observer.observe(stageTransition);
      if (stageTransition.getBoundingClientRect().top < window.innerHeight) start();
    }
    window.addEventListener('pagehide', () => { disposed = true; stop(); renderer?.dispose(); }, { once: true });
    return () => { disposed = true; stop(); renderer?.dispose(); };
  } catch {
    showFallback();
    fallback?.setAttribute('data-fallback', 'webgl-error');
    return () => {};
  }
}

const PUBLIC_URL = 'https://eventorastudio.com/invitaciones/paulette/';
const isInvitationEnabled = document.documentElement.dataset.experience === 'invitation';
const audio = {
  intro: document.querySelector('#intro-audio'),
  invitation: document.querySelector('#invitation-audio')
};
let activeAudio = null;

function updateAudioControls(kind, isPlaying) {
  const labels = kind === 'intro'
    ? document.querySelectorAll('#entry-audio-label, #desktop-audio-label')
    : document.querySelectorAll('#audio-label');
  const buttons = kind === 'intro'
    ? document.querySelectorAll('#entry-audio-toggle, #desktop-audio-toggle')
    : document.querySelectorAll('#audio-toggle');
  labels.forEach((label) => { label.textContent = isPlaying ? 'MÚSICA ACTIVADA' : 'MÚSICA DESACTIVADA'; });
  buttons.forEach((button) => {
    button.setAttribute('aria-pressed', String(isPlaying));
    button.setAttribute('aria-label', isPlaying ? 'Pausar música' : 'Reproducir música');
  });
  if (kind === 'invitation') {
    const soundButton = document.querySelector('#sound-play');
    const soundIcon = document.querySelector('#sound-play-icon');
    const soundLabel = document.querySelector('#sound-play-label');
    soundButton?.setAttribute('aria-pressed', String(isPlaying));
    soundButton?.setAttribute('aria-label', isPlaying ? 'Pausar música Golden' : 'Reproducir música Golden');
    if (soundLabel) soundLabel.textContent = isPlaying ? 'Pausar música' : 'Reproducir música';
    if (soundIcon) soundIcon.textContent = isPlaying ? 'Ⅱ' : '▶';
    document.querySelector('.sound')?.classList.toggle('is-playing', isPlaying);
  }
  document.querySelector('.stage-3d')?.classList.toggle('stage-3d--music-playing', kind === 'invitation' && isPlaying);
  document.querySelector('#stage-transition')?.classList.toggle('stage-transition--music-playing', kind === 'invitation' && isPlaying);
}

function stopAudio(kind) {
  const player = audio[kind];
  if (!player) return;
  player.pause();
  player.currentTime = 0;
  updateAudioControls(kind, false);
  if (activeAudio === kind) activeAudio = null;
}

async function playAudio(kind) {
  const player = audio[kind];
  const config = EVENT.audio?.[kind];
  if (!player || !config?.enabled || !config.src) return false;
  if (activeAudio && activeAudio !== kind) stopAudio(activeAudio);
  if (!player.src) {
    const sourceUrl = new URL(config.src, import.meta.url).href;
    player.preload = 'none';
    player.src = sourceUrl;
    player.load();
    player.addEventListener('error', () => {
      // Missing MP3s are an expected preparation state; keep the invitation usable.
      updateAudioControls(kind, false);
      if (activeAudio === kind) activeAudio = null;
    }, { once: true });
  }
  try {
    await player.play();
    activeAudio = kind;
    updateAudioControls(kind, true);
    return true;
  } catch {
    updateAudioControls(kind, false);
    return false;
  }
}

function toggleAudio(kind) {
  const player = audio[kind];
  if (!player) return;
  if (activeAudio === kind && !player.paused) stopAudio(kind);
  else void playAudio(kind);
}

function stopAllAudio() {
  stopAudio('intro');
  stopAudio('invitation');
}

function setupCopyLink() {
  const button = document.querySelector('#copy-link');
  const status = document.querySelector('#copy-status');
  if (!button || !status) return;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(PUBLIC_URL);
      status.textContent = 'Enlace copiado';
    } catch {
      status.textContent = PUBLIC_URL;
    }
    window.setTimeout(() => { status.textContent = ''; }, 3200);
  });
}

function escapeCalendarText(value) {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/([,;])/g, '\\$1');
}

function formatCalendarUtc(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

function setupCalendarButton() {
  const button = document.querySelector('#add-to-calendar');
  const label = document.querySelector('#calendar-button-label');
  if (!button || !label) return;
  button.addEventListener('click', () => {
    const start = new Date(EVENT.targetUtc);
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Eventora Studio//Paulette//ES',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:paulette-20261226@eventorastudio.com',
      `DTSTAMP:${formatCalendarUtc(new Date())}`,
      `DTSTART:${formatCalendarUtc(start)}`,
      `SUMMARY:${escapeCalendarText('Cumpleaños de Paulette')}`,
      `LOCATION:${escapeCalendarText(`${EVENT.venue}, ${EVENT.address}`)}`,
      `DESCRIPTION:${escapeCalendarText(`${EVENT.title}\\n${EVENT.venue}\\n${EVENT.address}`)}`,
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');
    const file = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'paulette-26-diciembre-2026.ics';
    link.click();
    URL.revokeObjectURL(url);
    label.textContent = 'Calendario preparado';
    button.setAttribute('aria-label', 'Calendario preparado');
    window.setTimeout(() => {
      label.textContent = 'Añadir al calendario';
      button.setAttribute('aria-label', 'Añadir al calendario');
    }, 3200);
  });
}

setupCopyLink();
setupCalendarButton();

if (!isInvitationEnabled) {
  const desktopGate = document.querySelector('#desktop-gate');
  desktopGate?.removeAttribute('aria-hidden');
  document.querySelector('#desktop-audio-toggle')?.addEventListener('click', () => toggleAudio('intro'));
  void setupStageModel(desktopGate, {
    canvas: document.querySelector('#desktop-stage-3d-canvas'),
    stage3d: document.querySelector('#desktop-stage-3d'),
    observe: false
  });
} else {
  document.body.classList.add('entry-lock');
  document.querySelector('#entry-audio-toggle')?.addEventListener('click', () => toggleAudio('intro'));
  document.querySelector('#audio-toggle')?.addEventListener('click', () => toggleAudio('invitation'));
  document.querySelector('#sound-play')?.addEventListener('click', () => toggleAudio('invitation'));

  const entry = document.querySelector('#entry');
  const prelude = document.querySelector('#prelude');
  const startExperience = document.querySelector('#start-experience');
  const site = document.querySelector('#invitation');
  const enterButton = document.querySelector('#enter-button');
  const countdown = document.querySelector('#countdown');
  document.querySelector('.hero__date').textContent = EVENT.dateLabel;

  const stageTransition = document.querySelector('#stage-transition');

  startExperience?.addEventListener('click', () => {
    prelude?.classList.add('is-hidden');
    entry.classList.remove('entry--pending');
    void playAudio('intro');
    window.setTimeout(() => enterButton?.focus({ preventScroll: true }), 260);
  });

  enterButton.addEventListener('click', () => {
    stopAudio('intro');
    prelude?.classList.add('is-hidden');
    document.body.classList.remove('entry-lock');
    entry.classList.add('is-hidden');
    site.classList.add('is-visible');
    site.removeAttribute('aria-hidden');
    site.focus({ preventScroll: true });
    void playAudio('invitation');
    void setupStageModel(stageTransition);
    window.setTimeout(() => document.querySelector('#top .reveal')?.classList.add('is-revealed'), 220);
  });

  const revealObserver = new IntersectionObserver((items) => {
    items.forEach((item) => {
      if (item.isIntersecting) {
        item.target.classList.add('is-revealed');
        revealObserver.unobserve(item.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach((element) => revealObserver.observe(element));

  const target = new Date(EVENT.targetUtc).getTime();
  const units = ['days', 'hours', 'minutes', 'seconds'];
  function updateCountdown() {
    const remaining = Math.max(0, target - Date.now());
    const values = [
      Math.floor(remaining / 86400000),
      Math.floor((remaining / 3600000) % 24),
      Math.floor((remaining / 60000) % 60),
      Math.floor((remaining / 1000) % 60)
    ];
    units.forEach((unit, index) => {
      const node = countdown.querySelector(`[data-unit="${unit}"]`);
      node.textContent = String(values[index]).padStart(2, '0');
    });
    if (remaining === 0) {
      countdown.setAttribute('aria-label', 'La celebración ya comenzó');
      document.querySelector('.countdown__note')?.remove();
    }
  }
  updateCountdown();
  window.setInterval(updateCountdown, 1000);
}

window.addEventListener('pagehide', stopAllAudio, { once: true });
