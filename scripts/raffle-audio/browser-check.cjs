// Run against the local root using Playwright 1.x, Chromium and optionally installed Chrome/Edge.
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const base = new URL(process.argv[2] ?? 'http://127.0.0.1:8914/');
const themes = ['classic', 'christmas', 'halloween', 'confetti', 'casino', 'neon',
  'aloha', 'galaxy', 'spring', 'ice', 'romance', 'midnight'];

async function pageFor(browser, options = {}) {
  const page = await browser.newPage(options);
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
  await page.addInitScript(() => {
    const Audio = window.AudioContext || window.webkitAudioContext;
    window.audioProbe = { starts: [], stops: [], ends: [], resumed: 0 };
    if (!Audio) return;
    window.AudioContext = class extends Audio {
      resume() {
        window.audioProbe.resumed += 1;
        return super.resume();
      }
      createDynamicsCompressor() {
        const compressor = super.createDynamicsCompressor();
        const monitor = this.createAnalyser();
        compressor.connect(monitor);
        window.audioProbe.monitor = monitor;
        return compressor;
      }
      createBufferSource() {
        const source = super.createBufferSource();
        const start = source.start.bind(source);
        const stop = source.stop.bind(source);
        let id;
        source.addEventListener('ended', () => window.audioProbe.ends.push(id), { once: true });
        source.start = (at, offset, length) => {
          id = window.audioProbe.starts.length;
          window.audioProbe.starts.push({ id, at, offset, length, loop: source.loop, period: source.loopEnd,
            duration: source.buffer?.duration, rate: source.playbackRate.value });
          return start(at, offset, length);
        };
        source.stop = at => {
          if (source.loop) window.audioProbe.stops.push({ id, at, period: source.loopEnd });
          return stop(at);
        };
        return source;
      }
    };
    window.audioPeak = () => {
      const monitor = window.audioProbe.monitor;
      if (!monitor) return 0;
      const samples = new Float32Array(monitor.fftSize);
      monitor.getFloatTimeDomainData(samples);
      return Math.max(...samples.map(Math.abs));
    };
  });
  return { page, errors };
}

async function audit(browser) {
  const { page, errors } = await pageFor(browser);
  const fetched = [];
  page.on('request', request => {
    const url = new URL(request.url());
    const media = /\/score-v1\/([^/]+)\/([^/]+)\.mp3$/.exec(url.pathname);
    if (media) fetched.push([media[1], url.searchParams.get('v'), media[2]]);
  });
  await page.goto(new URL('scripts/raffle-audio/audit.html', base).href, { waitUntil: 'domcontentloaded' });
  const click = phase => page.locator(`[data-phase="${phase}"]`).click();
  const countStarts = () => page.evaluate(() => window.audioProbe.starts.length);

  assert.deepEqual(fetched, []);
  for (const theme of themes) {
    await click('stop');
    const fetchStart = fetched.length;
    await page.locator('#theme').selectOption(theme);
    await click('idle');
    await page.getByText('Ambiente · 2/2 recursos', { exact: true }).waitFor();
    await page.waitForFunction(() => window.audioPeak() > .012);
    assert.equal(fetched.length - fetchStart, 2, theme);
    assert(fetched.slice(fetchStart).every(([key, version, stem]) =>
      theme === key && stem !== 'motion' && version === (theme === 'christmas' ? 'christmas-piano-3' : null)), theme);
    const count = await countStarts();
    await click('start');
    await page.getByText('Inicio · 2/2 recursos',{ exact: true }).waitFor();
    await click('spinning');
    await page.getByText('Giro · 2/2 recursos',{ exact: true }).waitFor();
    await click('brake');
    await page.getByText('Frenado · 2/2 recursos',{ exact: true }).waitFor();
    await click('winner');
    await page.getByText('Ganador · 2/2 recursos',{ exact: true }).waitFor();
    const added = await page.evaluate(index => window.audioProbe.starts.slice(index), count);
    assert(added.some(entry => entry.loop && entry.duration < 1), theme + ' RODADURA');
    assert(added.some(entry => !entry.loop && entry.duration < .06), theme + ' CRUCE');
    assert(added.some(entry => entry.offset >= 6.05 && entry.offset < 6.4 && entry.length > 3.8), theme + ' WINNER');
    assert(added.every(entry => !entry.loop || entry.period < 1), theme + ': se reinició el ambiente');
    assert.equal(added.filter(entry => entry.duration > 10).length, 1, theme + ': debe sonar solo la fanfarria');
    await click('return');
    await page.getByText('Regreso al ambiente · 2/2 recursos',{ exact: true }).waitFor();
    const continuity = await page.evaluate(index => {
      const { starts, stops } = window.audioProbe;
      const before = starts.slice(0, index).findLast(source => source.loop && source.period > 45);
      const stop = stops.find(source => source.id === before.id);
      const after = starts.slice(index).find(source => source.loop && source.period > 45);
      return Math.abs(after.offset - (before.offset + stop.at - .052 - before.at) % before.period);
    }, count);
    assert(continuity < .04, theme + ': el ambiente no retomó su posición');
    await click('preview');
    await page.getByText('Muestra en reproducción', { exact: true }).waitFor();
    await click('seam');
    await page.waitForFunction(() => {
      const value = document.querySelector('#transport').value.match(/^([\d.]+) \/ ([\d.]+)/);
      return value && Number(value[1]) > Number(value[2]) - 2 && Number(value[2]) > 45;
    });
    await page.waitForFunction(() => {
      const value = document.querySelector('#transport').value.match(/^([\d.]+) \/ ([\d.]+)/);
      return value && Number(value[1]) < 1 && Number(value[2]) > 45;
    });
    assert.deepEqual(errors, []);
    console.log(`${theme}: carga selectiva, los seis estados, muestra y cruce del loop.`);
  }
  await click('winner');
  await page.getByText('Ganador · 2/2 recursos', { exact: true }).waitFor();
  const fanfare = await page.evaluate(() => window.audioProbe.starts.findLast(source => source.offset >= 6.05 && source.offset < 6.4));
  await page.waitForFunction(id => window.audioProbe.ends.includes(id), fanfare.id, { timeout: 6500 });
  await page.waitForFunction(() => window.audioPeak() < .001, null, { timeout: 6500 });
  assert.equal(await page.locator('#status').textContent(), 'Ganador · 2/2 recursos');
  await click('return');
  await page.getByText('Regreso al ambiente · 2/2 recursos', { exact: true }).waitFor();
  await click('winner');
  await page.getByText('Ganador · 2/2 recursos', { exact: true }).waitFor();
  await page.locator('#mute').click();
  assert.equal(await page.locator('#status').textContent(), 'Ganador · 2/2 recursos');
  await page.locator('#mute').click();
  await click('return');
  const previous = await countStarts();
  await page.locator('#theme').selectOption('classic');
  await page.getByText('Ambiente · 2/2 recursos', { exact: true }).waitFor();
  const crossfade = await page.evaluate(index => {
    const next = window.audioProbe.starts.slice(index).find(source => source.loop && source.period > 50);
    const outgoing = window.audioProbe.stops.findLast(source => Math.abs(source.period - 60) < .01);
    return outgoing.at - next.at;
  }, previous);
  assert(crossfade > .4 && crossfade < .8, 'El tema anterior debe solaparse durante el fundido');
  assert.deepEqual(errors, []);
  await page.close();
}

async function app(browser, options, name) {
  const { page, errors } = await pageFor(browser, options);
  const requests = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.pathname.endsWith('.mp3')) requests.push(url);
  });
  await page.goto(new URL('ruletas/rifas/', base).href, { waitUntil: 'domcontentloaded' });
  assert.equal(requests.length, 0);
  await page.locator('[name=theme][value=christmas]').check();
  const audioAvailable = await page.evaluate(() => typeof window.audioPeak === 'function');
  if (audioAvailable) {
    await page.locator('#preview-track').click();
    await page.waitForFunction(() => window.audioPeak() > .015);
    assert.equal(requests.length, 1);
    assert(requests[0].pathname.endsWith('/christmas/ambient.mp3'));
    assert.equal(requests[0].searchParams.get('v'), 'christmas-piano-3');
    await page.locator('#preview-track').click();
    assert.equal(await page.locator('#preview-track-label').textContent(), 'Reanudar');
    await page.locator('#preview-track').click();
    await page.waitForFunction(() => window.audioPeak() > .015);
    await page.locator('#audio-volume').fill('46');
    await page.locator('#audio-volume').dispatchEvent('change');
  }
  await page.locator('#open-wheel').click();
  assert.equal(await page.locator('#stage-theme-song').textContent(), 'Coro de invierno');
  if (audioAvailable) await page.waitForFunction(() => window.audioProbe.starts.some(source => source.loop && source.period > 45));
  if (audioAvailable) assert.equal(requests.filter(url => url.pathname.endsWith('/ambient.mp3')).length, 1);
  await page.locator('#example').click();
  await page.locator('#spin').click();
  await page.getByText('La ruleta está frenando…', { exact: true }).waitFor();
  await page.locator('#winner-dialog').waitFor();
  assert.equal(await page.locator('#winner-dialog').getAttribute('data-winner-theme'), 'christmas');
  if (audioAvailable) {
    assert.equal(await page.evaluate(() => window.audioProbe.starts.filter(source => source.loop && source.period > 45).length), 1);
    assert(await page.evaluate(() => window.audioProbe.stops.some(source => source.period > 45)));
    assert(await page.evaluate(() => window.audioProbe.starts.some(source => source.offset >= 6.05 && source.offset < 6.4)));
  }
  await page.getByRole('button', { name: 'Volver a la ruleta' }).click();
  if (audioAvailable) {
    await page.waitForFunction(() => window.audioProbe.starts.filter(source => source.loop && source.period > 45).length === 2);
    await page.locator('#sound').click();
    await page.waitForFunction(() => window.audioPeak() < .001);
    await page.locator('#sound').click();
    await page.waitForFunction(() => window.audioPeak() > .01);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(220);
    const resumes = await page.evaluate(() => window.audioProbe.resumed);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForFunction(count => window.audioProbe.resumed > count, resumes);
    await page.waitForFunction(() => window.audioPeak() > .01);
    assert.equal(await page.evaluate(() => window.audioProbe.starts.filter(source => source.loop && source.period > 45).length), 2);
    await page.locator('#settings').click();
    assert.equal(await page.locator('#audio-volume').inputValue(), '46');
  }
  assert.deepEqual(errors, []);
  console.log(`${name}: ${audioAvailable ? 'reproducción y navegación verificadas' : 'este motor de prueba no expone Web Audio; navegación y sorteo verificados'}.`);
  await page.close();
}

(async () => {
  if (process.env.EVENTORA_CHROMIUM !== '0') {
    const browser = await chromium.launch({ channel: process.env.EVENTORA_CHROME || undefined });
    try {
      await audit(browser);
      await app(browser, { viewport: { width: 1440, height: 900 } }, 'Chromium/Chrome escritorio');
      await app(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
        userAgent: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36' }, 'Chromium perfil Android');
      await app(browser, { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true }, 'Chromium formato tableta');
    } finally { await browser.close(); }
  }
  if (process.env.EVENTORA_EDGE !== '0') {
    const edge = await chromium.launch({ channel: 'msedge' });
    try { await app(edge, {}, 'Microsoft Edge'); } finally { await edge.close(); }
  }
  if (process.env.EVENTORA_WEBKIT !== '0') {
    const safari = await webkit.launch();
    try {
      await app(safari, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, 'WebKit perfil iPhone');
    } finally { await safari.close(); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
