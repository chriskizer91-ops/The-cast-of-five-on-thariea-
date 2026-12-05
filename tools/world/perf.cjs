// perf.cjs: frames a second in the test browser at a phone's size, real time, while Kore runs (W held down), for our
// home valley page and, for comparison in the same browser, Eleven Altars' own home valley page (read only: it is only
// opened, with its phone setting). The test browser draws with the CPU (no graphics chip), so both numbers are far
// below a real phone's; what matters is ours beside theirs.
//   node tools/world/perf.cjs [ours] [theirs]   -> docs/world/home-valley/perf.json
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../..');
const OURS = path.resolve(process.argv[2] || path.join(ROOT, 'play/home-valley.html'));
const THEIRS = path.resolve(process.argv[3] || '/home/user/chriskizer91-ops/eleven-altars/play/eleven-altars.html');
const SECS = 12;

async function measure(b, file, hash, ready, dpr) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    history.replaceState = () => { throw new Error('no'); };
    window.__frames = []; const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => raf((t) => { window.__frames.push(t); f(t); });
  });
  const t0 = Date.now();
  await page.goto('file://' + file + hash);
  await page.waitForFunction(ready, null, { timeout: 300000 });
  const load = (Date.now() - t0) / 1000;
  await page.waitForTimeout(3000);                       // let it settle
  await page.keyboard.down('KeyW');
  const n0 = await page.evaluate(() => window.__frames.length), s0 = Date.now();
  await page.waitForTimeout(SECS * 1000);
  const n1 = await page.evaluate(() => window.__frames.length), s1 = Date.now();
  await page.keyboard.up('KeyW');
  const extra = await page.evaluate(() => window.__world ? window.__world.stats() : null);
  await ctx.close();
  return { loadSeconds: +load.toFixed(1), fps: +((n1 - n0) / ((s1 - s0) / 1000)).toFixed(1), stats: extra };
}
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const theirsReady = () => document.querySelector('#loading') && document.querySelector('#loading').classList.contains('gone') && document.querySelector('#hud') && !document.querySelector('#hud').classList.contains('gone');
  const runs = {};
  // 2.625: the Pixel 7a's own pixel density (both games then draw at 1.5 pixels per CSS pixel); 1: a lighter run that gives finer numbers
  for (const dpr of [2.625, 1]) {
    const ours = await measure(b, OURS, '?q=phone', () => window.__world, dpr);
    console.log('ours', dpr, JSON.stringify(ours));
    let theirs = null;
    if (fs.existsSync(THEIRS)) { theirs = await measure(b, THEIRS, '#auto-phone', theirsReady, dpr); console.log('theirs', dpr, JSON.stringify(theirs)); }
    runs['pixelDensity ' + dpr] = { ours, elevenAltars: theirs };
  }
  const out = { when: new Date().toISOString(), screen: '412 x 915 CSS pixels (a Pixel 7a upright), phone setting in both', browser: 'headless Chrome drawing with the CPU (SwiftShader), so far slower than a phone', secondsMeasured: SECS, runs };
  fs.writeFileSync(path.join(ROOT, 'docs/world/home-valley/perf.json'), JSON.stringify(out, null, 1));
  await b.close();
})();
