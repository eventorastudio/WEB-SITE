import { createFlightScene } from './santa-rig.js?v=1';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let scenePromise;
let flight;

function clearFlight() {
  if (!flight) return;
  cancelAnimationFrame(flight.frame);
  flight.layer.remove();
  flight = undefined;
}

async function launchFlight() {
  if (reducedMotion.matches || flight) return;
  const layer = document.createElement('div');
  layer.className = 'christmas-flight';
  layer.setAttribute('aria-hidden', 'true');
  const sleigh = document.createElement('div');
  sleigh.className = 'christmas-flight__sleigh';
  const pose = document.createElement('div');
  pose.className = 'christmas-flight__pose';
  const canvas = document.createElement('canvas');

  const currentFlight = { layer, frame: 0 };
  flight = currentFlight;
  let scene;
  try {
    scenePromise ??= createFlightScene();
    scene = await scenePromise;
  } catch {
    scenePromise = undefined;
    if (flight === currentFlight) clearFlight();
    return;
  }
  if (flight !== currentFlight) return;

  const context = canvas.getContext('2d');
  if (!context) {
    clearFlight();
    return;
  }

  canvas.width = scene.width;
  canvas.height = scene.height;
  pose.append(canvas);
  sleigh.append(pose);
  layer.append(sleigh);
  document.body.append(layer);
  const crossing = sleigh.getAnimations().find(animation => animation.animationName === 'christmas-flight-crossing');
  if (!crossing) {
    clearFlight();
    return;
  }
  const { delay, duration } = crossing.effect.getTiming();
  const draw = () => {
    const elapsed = Math.max(0, (crossing.currentTime ?? 0) - delay);
    scene.draw(context, elapsed / 1000, Math.min(1, elapsed / duration));
    currentFlight.frame = requestAnimationFrame(draw);
  };
  sleigh.addEventListener('animationend', event => {
    if (event.target === sleigh && flight === currentFlight) clearFlight();
  });
  draw();
}

reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) clearFlight();
});
window.addEventListener('pagehide', clearFlight);
window.addEventListener('pageshow', event => {
  if (event.persisted) launchFlight();
});
launchFlight();
