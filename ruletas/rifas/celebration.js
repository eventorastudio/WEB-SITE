const SHOWS = {
  classic: { flow: 'rise', shapes: ['spark', 'ribbon', 'spark'], count: 92, duration: 3.8 },
  christmas: { flow: 'fall', shapes: ['snow', 'spark', 'snow'], count: 106, duration: 4.1 },
  halloween: { flow: 'cross', shapes: ['bat', 'moon', 'spark'], count: 70, duration: 3.8 },
  confetti: { flow: 'fountain', shapes: ['paper', 'ribbon', 'spark'], count: 148, duration: 3.6 },
  casino: { flow: 'fountain', shapes: ['coin', 'suit', 'spark'], count: 108, duration: 3.7 },
  neon: { flow: 'cross', shapes: ['dash', 'triangle', 'dash'], count: 111, duration: 3.1 },
  aloha: { flow: 'breeze', shapes: ['hibiscus', 'petal', 'leaf'], count: 82, duration: 4.0 },
  galaxy: { flow: 'orbit', shapes: ['spark', 'planet', 'spark'], count: 104, duration: 4.1 },
  spring: { flow: 'breeze', shapes: ['flower', 'butterfly', 'petal'], count: 92, duration: 4.1 },
  ice: { flow: 'burst', shapes: ['shard', 'snow', 'spark'], count: 118, duration: 3.6 },
  romance: { flow: 'rise', shapes: ['heart', 'petal', 'heart'], count: 89, duration: 4.0 },
  midnight: { flow: 'orbit', shapes: ['spark', 'moon', 'spark'], count: 68, duration: 4.0 },
};

const PATHS = {
  spark: 'M0 -1 Q.11 -.13 .72 0 Q.1 .12 0 1 Q-.1 .12 -.72 0 Q-.11 -.13 0 -1Z',
  bat: 'M0 .5 Q-.2 .08 -.52 .31 Q-.39 -.07 -1 -.12 L-.91 -.52 Q-.37 -.55 -.16 -.09 L-.15 -.43 L0 -.21 .15 -.43 .16 -.09 Q.37 -.55 .91 -.52 L1 -.12 Q.39 -.07 .52 .31 Q.2 .08 0 .5Z',
  moon: 'M.48 -.8 C-.04 -.23 .07 .42 .69 .55 C.05 1.11 -.86 .64 -.8 -.09 C-.78 -.69 -.19 -1.05 .48 -.8Z',
  heart: 'M0 .87 C-.48 .44 -1 .06 -.91 -.41 C-.86 -.9 -.23 -.92 0 -.42 C.23 -.92 .86 -.9 .91 -.41 C1 .06 .48 .44 0 .87Z',
  petal: 'M-.19 .96 C-.82 .55 -1 -.41 -.4 -.85 C.22 -1.28 .79 -.3 .51 .27 C.4 .52 .17 .73 -.19 .96Z',
  leaf: 'M-.78 .78 Q-1 -.69 .81 -.83 Q.77 .53 -.78 .78Z',
  triangle: 'M0 -.96 L.86 .63 -.86 .63Z',
  shard: 'M-.12 -1 L.46 -.22 .24 .93 -.38 .34Z',
  suit: 'M0 -1 L.68 0 0 1 -.68 0Z',
  paper: 'M-.72 -.61 L.74 -.5 .87 .4 -.55 .61Z',
  dash: 'M-1.65 -.1 L1.44 -.32 1.65 .1 -1.4 .29Z',
};

function drawFlower(paint, shape) {
  const petals = shape === 'hibiscus' ? 5 : 6;
  paint.beginPath();
  for (let petal = 0; petal < petals; petal += 1) {
    const angle = petal * Math.PI * 2 / petals;
    const x = Math.cos(angle) * .49;
    const y = Math.sin(angle) * .49;
    paint.moveTo(x + .43, y);
    paint.ellipse(x, y, .43, .43, 0, 0, Math.PI * 2);
  }
  paint.fill();
  paint.fillStyle = '#fff1be';
  paint.beginPath();
  paint.arc(0, 0, .22, 0, Math.PI * 2);
  paint.fill();
}

function drawParticle(paint, shape, paths) {
  if (paths[shape]) {
    if (shape === 'triangle') paint.stroke(paths[shape]);
    else paint.fill(paths[shape]);
    return;
  }
  if (shape === 'flower' || shape === 'hibiscus') {
    drawFlower(paint, shape);
    return;
  }
  paint.beginPath();
  if (shape === 'snow') {
    for (let arm = 0; arm < 6; arm += 1) {
      const angle = arm * Math.PI / 3;
      paint.moveTo(0, 0);
      paint.lineTo(Math.cos(angle), Math.sin(angle));
      for (const side of [-1, 1]) {
        paint.moveTo(Math.cos(angle) * .61, Math.sin(angle) * .61);
        paint.lineTo(Math.cos(angle) * .61 + Math.cos(angle + side * 1.04) * .31,
          Math.sin(angle) * .61 + Math.sin(angle + side * 1.04) * .31);
      }
    }
  } else if (shape === 'coin' || shape === 'planet') {
    paint.ellipse(0, 0, .83, .76, 0, 0, Math.PI * 2);
    if (shape === 'coin') {
      paint.moveTo(.61, 0);
      paint.ellipse(0, 0, .59, .52, 0, 0, Math.PI * 2);
    } else {
      paint.moveTo(1.16, 0);
      paint.ellipse(0, 0, 1.2, .34, -.35, 0, Math.PI * 2);
    }
  } else if (shape === 'butterfly') {
    paint.ellipse(-.46, -.18, .4, .64, -.52, 0, Math.PI * 2);
    paint.moveTo(.86, -.18);
    paint.ellipse(.46, -.18, .4, .64, .52, 0, Math.PI * 2);
    paint.fill();
    return;
  } else {
    paint.moveTo(-.79, -.82);
    paint.bezierCurveTo(1.22, -.68, -1.23, .32, .84, .86);
  }
  paint.stroke();
}

function motionFor(flow, width, height, side, unit, angle, variation) {
  const drift = (unit - .5) * width;
  const scale = Math.min(width, height);
  switch (flow) {
    case 'fall': return { x: width * unit, y: -.06 * height + variation * height * .58,
      vx: side * 13, vy: 30 + variation * 81, gravity: 12, sway: 20 };
    case 'cross': return { x: side > 0 ? -.075 * width : 1.075 * width, y: height * (.10 + unit * .82),
      vx: side * width * (.42 + variation * .68), vy: (variation - .5) * 65, gravity: 0, sway: 14 };
    case 'breeze': return { x: width * unit, y: height * (.95 - variation * .64),
      vx: side * (17 + 57 * variation), vy: -57 - variation * 83, gravity: 11, sway: 28 };
    case 'orbit': return { x: width / 2, y: height / 2,
      radius: scale * (.19 + unit * .30), speed: side * (.17 + variation * .64), angle };
    case 'burst': return { x: width * .5, y: height * .49, vx: Math.cos(angle) * scale * (.21 + variation),
      vy: Math.sin(angle) * scale * (.21 + variation), gravity: 80, sway: 5 };
    case 'fountain': return { x: width * (side > 0 ? .08 : .92), y: height * (.81 + unit * .16),
      vx: side * scale * (.22 + variation * .48), vy: -scale * (.47 + variation * .65), gravity: scale * .36, sway: 17 };
    default: return { x: width / 2 + drift, y: height * (1.09 - variation * .46),
      vx: side * (12 + variation * 35), vy: -57 - variation * 105, gravity: 1, sway: 14 };
  }
}

export function createCelebration(canvas, reducedMotion) {
  const paint = canvas.getContext('2d');
  let frame = 0;
  const paths = typeof Path2D === 'function'
    ? Object.fromEntries(Object.entries(PATHS).map(([shape, path]) => [shape, new Path2D(path)]))
    : {};

  function stop() {
    cancelAnimationFrame(frame);
    if (!paint) return;
    paint.setTransform(1, 0, 0, 1, 0, 0);
    paint.clearRect(0, 0, canvas.width, canvas.height);
  }

  function start(theme, colors) {
    stop();
    if (!paint || reducedMotion.matches) return;
    const show = SHOWS[theme] ?? SHOWS.classic;
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const density = Math.min(window.devicePixelRatio || 1, 1.6);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    paint.setTransform(density, 0, 0, density, 0, 0);
    const count = Math.round(show.count * (width < 570 ? .64 : 1));
    const particles = Array.from({ length: count }, (_, index) => {
      const side = index % 2 === 0 ? 1 : -1;
      const angle = Math.random() * Math.PI * 2;
      const unit = Math.random();
      const variation = Math.random();
      const shape = show.shapes[index % show.shapes.length];
      return {
        ...motionFor(show.flow, width, height, side, unit, angle, variation),
        shape, phase: angle, roll: (unit - .5) * 4.4,
        size: (2.6 + variation * 7.6) * (shape === 'bat' || shape === 'heart' ? 1.42 : 1),
        delay: (index < count * .7 ? 0 : .32) + Math.random() * .31,
        color: colors[index % colors.length],
      };
    });

    const beganAt = performance.now();
    function render(now) {
      const elapsed = (now - beganAt) / 1000;
      paint.clearRect(0, 0, width, height);
      if (elapsed >= show.duration || reducedMotion.matches) return;
      const fade = Math.min(1, (show.duration - elapsed) / .65);
      for (const particle of particles) {
        const time = elapsed - particle.delay;
        if (time < 0) continue;
        const distance = (1 - Math.exp(-time * .92)) / .92;
        let x = particle.x;
        let y = particle.y;
        if (particle.radius) {
          const angle = particle.angle + time * particle.speed;
          const radius = particle.radius * (.82 + distance * .61);
          x += Math.cos(angle) * radius;
          y += (Math.sin(angle) * .69 + Math.cos(angle) * .12) * radius;
        } else {
          x += particle.vx * distance + Math.sin(time * 3.6 + particle.phase) * particle.sway;
          y += particle.vy * distance + particle.gravity * time ** 2;
        }
        if (x < -32 || x > width + 32 || y < -32 || y > height + 32) continue;
        paint.save();
        paint.translate(x, y);
        paint.rotate(particle.phase + time * particle.roll);
        const flutter = particle.shape === 'bat' || particle.shape === 'butterfly' || particle.shape === 'coin';
        const widthScale = flutter ? .42 + .58 * Math.abs(Math.sin(time * 9 + particle.phase)) : 1;
        const glow = particle.shape === 'spark' ? .55 + .45 * Math.abs(Math.sin(time * 3.3 + particle.phase)) : 1;
        paint.scale(particle.size * widthScale, particle.size);
        paint.globalAlpha = fade * glow * Math.min(1, .4 + time * 4);
        paint.lineWidth = particle.shape === 'snow' ? .15 : .21;
        paint.lineCap = 'round';
        paint.fillStyle = particle.color;
        paint.strokeStyle = particle.color;
        drawParticle(paint, particle.shape, paths);
        paint.restore();
      }
      frame = requestAnimationFrame(render);
    }
    frame = requestAnimationFrame(render);
  }

  return { start, stop };
}
