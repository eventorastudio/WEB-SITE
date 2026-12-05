export function createCelebration(canvas, reducedMotion) {
  const paint = canvas.getContext('2d');
  let frame = 0;

  function stop() {
    cancelAnimationFrame(frame);
    paint.clearRect(0, 0, canvas.width, canvas.height);
  }

  function start(colors) {
    stop();
    if (reducedMotion.matches) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    paint.scale(density, density);

    const count = width < 600 ? 112 : 176;
    const particles = Array.from({ length: count }, (_, index) => {
      const side = index % 2 === 0 ? 1 : -1;
      const wave = index < count * .7 ? 0 : .36;
      const angle = (.18 + Math.random() * .34) * Math.PI;
      const speed = 440 + Math.random() * 470;
      return {
        x: width * (side === 1 ? .035 : .965),
        y: height * (.77 + wave * .24),
        vx: Math.cos(angle) * speed * side,
        vy: -Math.sin(angle) * speed,
        delay: wave + Math.random() * .19,
        size: 3 + Math.random() * 8,
        roll: (Math.random() - .5) * 11,
        phase: Math.random() * Math.PI * 2,
        star: index % 13 === 0,
        ribbon: index % 7 === 0,
        color: colors[index % colors.length],
      };
    });

    const beganAt = performance.now();
    function render(now) {
      const elapsed = (now - beganAt) / 1000;
      paint.clearRect(0, 0, width, height);
      if (elapsed >= 3.5 || reducedMotion.matches) return;

      for (const particle of particles) {
        const time = elapsed - particle.delay;
        if (time < 0) continue;
        const distance = (1 - Math.exp(-time * 1.2)) / 1.2;
        const x = particle.x + particle.vx * distance + Math.sin(time * 4 + particle.phase) * 9 * time;
        const y = particle.y + particle.vy * distance + 172 * time ** 2;
        if (x < -30 || x > width + 30 || y > height + 30) continue;

        paint.save();
        paint.translate(x, y);
        paint.rotate(particle.roll * time);
        paint.scale(.32 + .68 * Math.abs(Math.cos(particle.phase + time * 6)), 1);
        paint.globalAlpha = Math.min(1, (3.5 - elapsed) * 2.4);
        paint.fillStyle = particle.color;
        paint.strokeStyle = particle.color;
        const size = particle.size;
        if (particle.star) {
          paint.beginPath();
          paint.moveTo(-size, 0);
          paint.lineTo(-size * .28, -size * .28);
          paint.lineTo(0, -size);
          paint.lineTo(size * .28, -size * .28);
          paint.lineTo(size, 0);
          paint.lineTo(size * .28, size * .28);
          paint.lineTo(0, size);
          paint.lineTo(-size * .28, size * .28);
          paint.closePath();
          paint.fill();
        } else if (particle.ribbon) {
          paint.lineWidth = size * .4;
          paint.beginPath();
          paint.moveTo(0, -size);
          paint.bezierCurveTo(size * 2, -size * .5, -size * 2, size * .5, 0, size);
          paint.stroke();
        } else {
          paint.fillRect(-size / 2, -size / 3, size, size * .63);
        }
        paint.restore();
      }
      frame = requestAnimationFrame(render);
    }
    frame = requestAnimationFrame(render);
  }

  return { start, stop };
}
