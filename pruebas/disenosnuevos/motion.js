/* Animation-only layer for the copied Christmas homepage. */
(() => {
  const root = document.body;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(min-width: 901px) and (hover: hover) and (pointer: fine)');
  const activeAnimations = new Set();
  const observers = [];
  let pointerController;
  let pointerFrame = 0;
  let flight;
  const visual = document.querySelector('.hero-visual');
  const sleighSource = new URL('./santa-trineo-renos.webp', document.currentScript.src).href;

  const clearFlight = () => {
    flight?.remove();
    flight = undefined;
  };

  const launchFlight = async () => {
    if (reducedMotion.matches || flight) return;

    const layer = document.createElement('div');
    layer.className = 'christmas-flight';
    layer.setAttribute('aria-hidden', 'true');

    const sleigh = document.createElement('div');
    sleigh.className = 'christmas-flight__sleigh';
    const image = new Image();
    image.alt = '';
    image.src = sleighSource;
    flight = layer;

    try {
      await image.decode();
    } catch {
      if (flight === layer) clearFlight();
      return;
    }
    if (flight !== layer) return;

    sleigh.addEventListener('animationend', (event) => {
      if (event.target === sleigh) clearFlight();
    });
    sleigh.append(image);
    layer.append(sleigh);
    root.append(layer);
  };

  // No CSS hides content: it stays readable if JavaScript or animation APIs fail.
  const reveal = (element, delay = 0) => {
    if (reducedMotion.matches || typeof element.animate !== 'function') return;
    const animation = element.animate([
      { opacity: 0, translate: '0 18px' },
      { opacity: 1, translate: '0 0' }
    ], {
      duration: 740,
      delay,
      easing: 'cubic-bezier(.22, 1, .36, 1)',
      fill: 'backwards'
    });
    activeAnimations.add(animation);
    animation.finished.catch(() => {}).finally(() => activeAnimations.delete(animation));
  };

  const resetTilt = () => {
    cancelAnimationFrame(pointerFrame);
    visual?.classList.remove('is-preview-tilting');
    visual?.style.removeProperty('--preview-tilt-x');
    visual?.style.removeProperty('--preview-tilt-y');
  };

  const configureTilt = () => {
    pointerController?.abort();
    resetTilt();
    if (!visual || reducedMotion.matches || !finePointer.matches) return;
    pointerController = new AbortController();
    const { signal } = pointerController;
    visual.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      const bounds = visual.getBoundingClientRect();
      const x = Math.max(-.5, Math.min(.5, (event.clientX - bounds.left) / bounds.width - .5));
      const y = Math.max(-.5, Math.min(.5, (event.clientY - bounds.top) / bounds.height - .5));
      cancelAnimationFrame(pointerFrame);
      pointerFrame = requestAnimationFrame(() => {
        visual.classList.add('is-preview-tilting');
        visual.style.setProperty('--preview-tilt-x', `${-y * 4}deg`);
        visual.style.setProperty('--preview-tilt-y', `${x * 4}deg`);
      });
    }, { signal, passive: true });
    visual.addEventListener('pointerleave', resetTilt, { signal });
  };

  const initializeReveals = () => {
    if (reducedMotion.matches) return;
    document.querySelectorAll('.hero-copy > *').forEach((element, index) => reveal(element, 60 + index * 75));
    if (visual) reveal(visual, 170);

    if (!('IntersectionObserver' in window)) return;
    const selector = [
      '.intro-grid > *', '.section-heading', '.benefit-card',
      '.process-intro > *', '.process-list article', '.case-copy', '.case-visual',
      '.confidence-grid > div', '.confidence-list li', '.designs-bridge > .button',
      '.promotion-card', '.package-card', '.package-guidance', '.payment-note',
      '.hosting-card', '.extras-panel', '.contact-card > *'
    ].join(',');
    const observer = new IntersectionObserver((entries) => {
      let visibleIndex = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        reveal(entry.target, Math.min(visibleIndex++ * 65, 195));
      }
    }, { threshold: .08, rootMargin: '0px 0px -22px 0px' });
    document.querySelectorAll(selector).forEach((element) => observer.observe(element));
    observers.push(observer);
  };

  const hero = document.querySelector('.hero');
  if (hero && 'IntersectionObserver' in window) {
    const heroObserver = new IntersectionObserver(([entry]) => {
      root.classList.toggle('hero-in-view', entry.isIntersecting);
    });
    heroObserver.observe(hero);
  }

  const updateVisibility = () => root.classList.toggle('page-inactive', document.hidden);
  document.addEventListener('visibilitychange', updateVisibility);
  updateVisibility();
  launchFlight();
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    clearFlight();
    launchFlight();
  });
  initializeReveals();
  configureTilt();
  finePointer.addEventListener('change', configureTilt);
  reducedMotion.addEventListener('change', () => {
    configureTilt();
    if (!reducedMotion.matches) return;
    clearFlight();
    observers.forEach((observer) => observer.disconnect());
    activeAnimations.forEach((animation) => animation.cancel());
  });
})();
