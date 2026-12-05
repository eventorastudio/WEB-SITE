const TURN = Math.PI * 2;
const SIZE = 560;
const BULB_COUNT = 56;
const BASE_POSE = { phase: 'idle', progress: 0, energy: 0, tilt: 22, sway: 0, focus: 0, selection: 0 };
const LIGHTS = {
  classic: { scene: 'marquee', colors: ['#ffdda1', '#e7ab65', '#fff2c7'], bearing: -41, power: .79, arms: 2, stride: 6, travel: 1.25, softness: .84 },
  christmas: { scene: 'marquee', colors: ['#86ebb3', '#f96f7c', '#ffe6a5'], bearing: -32, power: .84, arms: 2, stride: 2, travel: 1.52, softness: .76 },
  halloween: { scene: 'spotlight', colors: ['#ff9f5d', '#bc82ee', '#ffc084'], bearing: -46, power: .72, arms: 1, stride: 5, travel: .95, softness: .96 },
  confetti: { scene: 'spotlight', colors: ['#ff9cc7', '#91fce3', '#ffde85'], bearing: -30, power: .91, arms: 3, stride: 3, travel: 1.68, softness: .72 },
  casino: { scene: 'marquee', colors: ['#ffda88', '#ff667a', '#fff0be'], bearing: -38, power: .82, arms: 2, stride: 4, travel: 1.48, softness: .74 },
  neon: { scene: 'prism', colors: ['#71fff3', '#ef8de9', '#a78cff'], bearing: -36, power: .92, arms: 3, stride: 7, travel: 1.67, softness: .62 },
  aloha: { scene: 'aurora', colors: ['#8debd2', '#ffa982', '#ffe4a1'], bearing: -50, power: .78, arms: 2, stride: 5, travel: 1.07, softness: 1 },
  galaxy: { scene: 'orbit', colors: ['#bb9cff', '#8bc6ff', '#eaaeff'], bearing: -43, power: .83, arms: 3, stride: 4, travel: 1.46, softness: .91 },
  spring: { scene: 'aurora', colors: ['#c2f3a2', '#ffbad5', '#fff0b4'], bearing: -37, power: .76, arms: 2, stride: 3, travel: 1.11, softness: 1 },
  ice: { scene: 'prism', colors: ['#a6f3ff', '#bdd5ff', '#eaffff'], bearing: -39, power: .85, arms: 3, stride: 6, travel: 1.34, softness: .64 },
  romance: { scene: 'aurora', colors: ['#ffb4ca', '#ffc49f', '#ffe7eb'], bearing: -34, power: .70, arms: 1, stride: 4, travel: .92, softness: 1.07 },
  midnight: { scene: 'orbit', colors: ['#efbd8d', '#a9b8ec', '#ffe4bc'], bearing: -46, power: .68, arms: 2, stride: 7, travel: .99, softness: .94 },
};
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const mix = (from, to, amount) => from + (to - from) * amount;
const radians = degrees => degrees * Math.PI / 180;
const arcDistance = (first, second) => Math.atan2(Math.sin(first - second), Math.cos(first - second));
const lobe = (distance, width) => Math.exp(-.5 * (distance / width) ** 2);
const bulbs = Array.from({ length: BULB_COUNT }, (_, index) => {
  const angle = index * TURN / BULB_COUNT;
  const center = SIZE / 2;
  return { angle, x: center + Math.sin(angle) * center * .955, y: center - Math.cos(angle) * center * .955 };
});

export function spinMotion(time) {
  const accelerationEnd = .17;
  const cruiseEnd = .43;
  const brakingTime = 1 - cruiseEnd;
  const total = accelerationEnd / 2 + (cruiseEnd - accelerationEnd) + brakingTime / 2;
  const t = Math.min(1, Math.max(0, time));
  const integral = x => x ** 3 - x ** 4 / 2;
  const ease = x => x * x * (3 - 2 * x);
  if (t < accelerationEnd) {
    const part = t / accelerationEnd;
    return { progress: accelerationEnd * integral(part) / total, energy: ease(part) };
  }
  if (t < cruiseEnd) return { progress: (t - accelerationEnd / 2) / total, energy: 1 };
  const part = (t - cruiseEnd) / brakingTime;
  return {
    progress: Math.min(1, (cruiseEnd - accelerationEnd / 2 + brakingTime * (part - integral(part))) / total),
    energy: 1 - ease(part),
  };
}

function texture(size) {
  const image = document.createElement('canvas');
  image.width = image.height = size;
  return [image, image.getContext('2d')];
}

function socketPlate() {
  const [image, paint] = texture(SIZE);
  if (!paint) return image;
  for (const { x, y } of bulbs) {
    paint.beginPath();
    paint.arc(x, y, 3.4, 0, TURN);
    paint.fillStyle = '#161016c9';
    paint.fill();
    paint.strokeStyle = '#ffebc158';
    paint.lineWidth = .7;
    paint.stroke();
  }
  return image;
}

function emitter(color) {
  const [image, paint] = texture(64);
  if (!paint) return image;
  const gradient = paint.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, '#fffffff5');
  gradient.addColorStop(.11, '#fff9edec');
  gradient.addColorStop(.22, color);
  gradient.addColorStop(.34, color + 'a0');
  gradient.addColorStop(.55, color + '41');
  gradient.addColorStop(1, color + '00');
  paint.fillStyle = gradient;
  paint.fillRect(0, 0, 64, 64);
  return image;
}

export function createRaffleLighting(stage, canvas, reducedMotion) {
  const paint = canvas.getContext('2d');
  const plate = paint ? socketPlate() : null;
  let profile = LIGHTS.classic;
  let emitters = paint ? profile.colors.map(emitter) : [];
  let frame = BASE_POSE;
  let opening = BASE_POSE;
  let lastPaint = -Infinity;
  let settleFrame = 0;

  function lightingState(pose) {
    const { progress, energy, tilt, sway, focus } = pose;
    const movement = progress * TURN * profile.travel;
    const drift = Math.sin(movement * .76) * 24 * energy - sway * .64;
    const bearing = mix(profile.bearing + drift, -8, focus);
    const angle = radians(bearing);
    const fillAngle = radians(mix(63 - drift * .43, 38, focus));
    return {
      movement, bearing, angle, fillAngle,
      glass: (.27 + energy * .19 + focus * .13) * profile.power,
      ambient: .27 + profile.power * .13 + energy * .21 + focus * .08,
      tiltShift: (tilt - 22) * .50,
    };
  }

  function material(pose, lights) {
    const { angle, fillAngle, bearing, glass, ambient, tiltShift } = lights;
    const { energy, focus, selection } = pose;
    const props = {
      '--light-bearing': `${bearing.toFixed(1)}deg`,
      '--light-key-x': `${(50 + Math.sin(angle) * 39).toFixed(1)}%`,
      '--light-key-y': `${(48 - Math.cos(angle) * 40).toFixed(1)}%`,
      '--light-fill-x': `${(50 + Math.sin(fillAngle) * 35).toFixed(1)}%`,
      '--light-fill-y': `${(51 - Math.cos(fillAngle) * 38).toFixed(1)}%`,
      '--light-energy': ambient.toFixed(3),
      '--light-aura': (.31 + energy * .15 + focus * .28).toFixed(3),
      '--light-aura-scale': (1 + energy * .035 + focus * .092).toFixed(3),
      '--specular-angle': `${(bearing * .89 + 30).toFixed(1)}deg`,
      '--specular-x': `${(Math.sin(angle) * 16).toFixed(1)}%`,
      '--specular-y': `${(-18 + tiltShift - focus * 7).toFixed(1)}%`,
      '--specular-level': glass.toFixed(3),
      '--specular-softness': (profile.softness * (1 + energy * .14)).toFixed(3),
      '--light-edge': (.36 + energy * .15 + focus * .23).toFixed(3),
      '--light-focus': focus.toFixed(3),
      '--light-selection': `${selection.toFixed(1)}deg`,
    };
    for (const [name, value] of Object.entries(props)) stage.style.setProperty(name, value);
    if (stage.dataset.lightPhase !== pose.phase) stage.dataset.lightPhase = pose.phase;
  }

  function paintBulbs(pose, lights) {
    if (!paint) return;
    const ratio = canvas.width / SIZE;
    paint.setTransform(ratio, 0, 0, ratio, 0, 0);
    paint.clearRect(0, 0, SIZE, SIZE);
    paint.globalAlpha = 1;
    paint.drawImage(plate, 0, 0);
    const selection = radians(clamp(pose.selection * .88, 8, 42));
    for (const [index, point] of bulbs.entries()) {
      const key = lobe(arcDistance(point.angle, lights.angle), .34 * profile.softness);
      const fill = lobe(arcDistance(point.angle, lights.fillAngle), .52);
      const chase = lobe(arcDistance(point.angle * profile.arms, lights.movement), .60 + profile.softness * .19);
      const winner = lobe(arcDistance(point.angle, 0), selection);
      const running = .20 + profile.power * (.45 * key + .24 * fill + .47 * chase * pose.energy);
      const level = mix(running, .19 + .72 * winner + .10 * key, pose.focus);
      const size = 11.0 + level * (13 + profile.softness * 4) + 3 * pose.focus * winner;
      const variant = Math.floor(index / profile.stride) % emitters.length;
      const gold = variant === 2 ? 0 : pose.focus * winner;
      const opacity = clamp(level, .13, 1);
      const left = point.x - size / 2;
      const top = point.y - size / 2;
      paint.globalAlpha = opacity * (1 - .60 * gold);
      paint.drawImage(emitters[variant], left, top, size, size);
      if (gold > .03) {
        paint.globalAlpha = opacity * .80 * gold;
        paint.drawImage(emitters[2], left, top, size, size);
      }

      const lens = 1.45 + level * 1.3;
      paint.globalAlpha = clamp(.24 + level * .67, 0, 1);
      paint.fillStyle = profile.colors[variant];
      paint.beginPath();
      paint.arc(point.x, point.y, lens, 0, TURN);
      paint.fill();
      if (level > .41) {
        paint.globalAlpha = clamp((level - .41) * 1.62, 0, 1);
        paint.fillStyle = '#fff9ed';
        paint.beginPath();
        paint.arc(point.x - .30, point.y - .32, lens * .55, 0, TURN);
        paint.fill();
      }
    }
    paint.globalAlpha = 1;
  }

  function draw(pose, now, force = false) {
    frame = pose;
    if (!force && now - lastPaint < 1000 / 32) return;
    lastPaint = now;
    const lights = lightingState(pose);
    material(pose, lights);
    paintBulbs(pose, lights);
  }

  function cancelSettling() {
    cancelAnimationFrame(settleFrame);
    settleFrame = 0;
  }

  function reset() {
    cancelSettling();
    opening = BASE_POSE;
    draw(BASE_POSE, performance.now(), true);
  }

  function spin(pose, now, elapsed) {
    if (settleFrame) cancelSettling();
    if (frame.phase === 'idle' || frame.phase === 'winner') opening = frame;
    const changed = frame.phase !== pose.phase;
    const tail = clamp(1 - elapsed / 145, 0, 1) ** 2;
    draw({ ...pose, focus: opening.focus * tail, selection: opening.selection }, now, changed);
  }

  function winner(sectors) {
    cancelSettling();
    const start = frame;
    const selection = clamp(180 / Math.max(1, sectors), 3, 48);
    const end = { ...BASE_POSE, phase: 'winner', progress: start.progress, focus: 1, selection };
    const began = performance.now();
    if (reducedMotion.matches) {
      draw(end, began, true);
      return;
    }

    function settle(now) {
      if (reducedMotion.matches || now - began >= 510) {
        settleFrame = 0;
        draw(end, now, true);
        return;
      }
      const t = clamp((now - began) / 510, 0, 1);
      const amount = 1 - (1 - t) ** 3;
      const pose = { ...end, focus: amount, energy: mix(start.energy, 0, amount),
        sway: mix(start.sway, end.sway, amount), tilt: mix(start.tilt, end.tilt, amount) };
      draw(pose, now, frame.phase !== 'winner');
      settleFrame = requestAnimationFrame(settle);
    }

    settle(began);
  }

  function setTheme(theme) {
    profile = LIGHTS[theme] ?? LIGHTS.classic;
    stage.dataset.lighting = profile.scene;
    profile.colors.forEach((color, index) => stage.style.setProperty(`--lamp-${index + 1}`, color));
    if (paint) emitters = profile.colors.map(emitter);
    draw(frame, performance.now(), true);
  }

  if (paint && typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      if (!width) return;
      const size = clamp(Math.round(width * Math.min(window.devicePixelRatio || 1, 1.75)), 256, 880);
      if (canvas.width === size) return;
      canvas.width = canvas.height = size;
      paintBulbs(frame, lightingState(frame));
    });
    observer.observe(canvas);
  }

  return { setTheme, reset, spin, winner };
}
