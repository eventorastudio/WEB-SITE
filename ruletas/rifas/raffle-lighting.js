const TURN = Math.PI * 2;
const BULB_COUNT = 56;
const LIGHTS = {
  classic: { scene: 'marquee', colors: ['#ffe09b', '#e8ab5e', '#fff3cb'], arms: 2, stride: 6 },
  christmas: { scene: 'marquee', colors: ['#85f2ac', '#ff777e', '#ffdf97'], arms: 2, stride: 2 },
  halloween: { scene: 'spotlight', colors: ['#ffad63', '#d185ff', '#ff733e'], arms: 1, stride: 5 },
  confetti: { scene: 'spotlight', colors: ['#ff9ebd', '#83f6df', '#ffdb7e'], arms: 3, stride: 3 },
  casino: { scene: 'marquee', colors: ['#ffe18a', '#ff6278', '#fff1c6'], arms: 2, stride: 4 },
  neon: { scene: 'prism', colors: ['#66fff4', '#fd84ee', '#a389ff'], arms: 3, stride: 7 },
  aloha: { scene: 'aurora', colors: ['#8ff5d5', '#ffa982', '#ffe5a0'], arms: 2, stride: 5 },
  galaxy: { scene: 'orbit', colors: ['#bb9bff', '#85c2ff', '#f1b6ff'], arms: 3, stride: 4 },
  spring: { scene: 'aurora', colors: ['#b4f59b', '#ffb9d5', '#fff2af'], arms: 2, stride: 3 },
  ice: { scene: 'prism', colors: ['#a5efff', '#bedaff', '#effdff'], arms: 3, stride: 6 },
  romance: { scene: 'aurora', colors: ['#ffadc8', '#ffc5a2', '#ffe4ed'], arms: 1, stride: 4 },
  midnight: { scene: 'orbit', colors: ['#f3c391', '#aabafa', '#ffe3bb'], arms: 2, stride: 7 },
};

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

export function createRaffleLighting(stage, rig, canvas) {
  const context = canvas.getContext('2d');
  const center = canvas.width / 2;
  const radius = center * .965;
  const bulbs = Array.from({ length: BULB_COUNT }, (_, index) => {
    const angle = index * TURN / BULB_COUNT;
    return { angle, x: center + Math.sin(angle) * radius, y: center - Math.cos(angle) * radius };
  });
  let profile = LIGHTS.classic;
  let sprites = [];

  function sprite(color) {
    const glow = document.createElement('canvas');
    glow.width = glow.height = 34;
    const paint = glow.getContext('2d');
    const gradient = paint.createRadialGradient(17, 17, 0, 17, 17, 17);
    gradient.addColorStop(0, '#fffcf5');
    gradient.addColorStop(.12, '#fffcf5');
    gradient.addColorStop(.23, color);
    gradient.addColorStop(.4, `${color}83`);
    gradient.addColorStop(1, `${color}00`);
    paint.fillStyle = gradient;
    paint.fillRect(0, 0, 34, 34);
    return glow;
  }

  function render(rotation, energy, winner = false) {
    const orbit = rotation * .52;
    rig.style.setProperty('--light-angle', `${Math.sin(orbit) * 20 + energy * 12}deg`);
    rig.style.setProperty('--light-energy', String(winner ? .83 : .30 + energy * .52));
    if (!context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.globalAlpha = .6;
    context.fillStyle = '#1b1318';
    context.beginPath();
    for (const point of bulbs) {
      context.moveTo(point.x + 4.2, point.y);
      context.arc(point.x, point.y, 4.2, 0, TURN);
    }
    context.fill();

    for (const [index, point] of bulbs.entries()) {
      const moving = Math.pow(.5 + .5 * Math.cos(point.angle * profile.arms - orbit), 5);
      const top = Math.pow(.5 + .5 * Math.cos(point.angle), 9);
      const level = winner ? .35 + .65 * top : .18 + moving * (.28 + energy * .51);
      const color = Math.floor(index / profile.stride) % sprites.length;
      const size = 19 + level * 14;
      context.globalAlpha = level;
      context.drawImage(sprites[color], point.x - size / 2, point.y - size / 2, size, size);
    }
    context.globalAlpha = 1;
  }

  function setTheme(theme) {
    profile = LIGHTS[theme] ?? LIGHTS.classic;
    stage.dataset.lighting = profile.scene;
    profile.colors.forEach((color, index) => stage.style.setProperty(`--lamp-${index + 1}`, color));
    if (context) sprites = profile.colors.map(sprite);
  }

  return { setTheme, render };
}
