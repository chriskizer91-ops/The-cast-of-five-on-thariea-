// fight_perf.cjs: frames a second in a fight beside frames a second walking, the same way as tools/world/perf.cjs:
// the test browser at a phone's size, real time (not stepped), counting drawn frames for 12 s. Walking: Kore runs (W
// held down). Fighting: a fight with the nearest corrupted beast, Attack pressed whenever it is ready, so heroes and
// beast are moving the whole time. The test browser draws with the CPU (no graphics chip), so both numbers are far
// below a real phone's; what matters is the one beside the other.
//   node tools/world/fight_perf.cjs [page]   -> docs/world/home-valley/step2/perf.json
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../..');
const PAGE = path.resolve(process.argv[2] || path.join(ROOT, 'play/home-valley.html'));
const SECS = 12;

async function measure(b, dpr) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    history.replaceState = () => { throw new Error('no'); };
    window.__frames = []; const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => raf((t) => { window.__frames.push(t); f(t); });
  });
  const t0 = Date.now();
  await page.goto('file://' + PAGE + '?q=phone');
  await page.waitForFunction(() => window.__world, null, { timeout: 300000 });
  const load = (Date.now() - t0) / 1000;
  await page.waitForTimeout(3000);
  const count = async (secs, during) => {
    const n0 = await page.evaluate(() => window.__frames.length), s0 = Date.now();
    while (Date.now() - s0 < secs * 1000) { if (during) await during(); await page.waitForTimeout(250); }
    const n1 = await page.evaluate(() => window.__frames.length), s1 = Date.now();
    return +((n1 - n0) / ((s1 - s0) / 1000)).toFixed(1);
  };
  // walking: Kore runs
  await page.keyboard.down('KeyW');
  const walking = await count(SECS);
  const walkStats = await page.evaluate(() => window.__world.stats());
  await page.keyboard.up('KeyW');
  // fighting: step next to the nearest corrupted beast; the touch starts the fight
  await page.evaluate(() => { const G = window.__world, k = G.party.lead.pos;
    const c = G.creatures.list.filter((c) => !c.S.fly && c.cursed && c.m7 && ['stag', 'hound', 'stoat', 'cap'].includes(c.sp)).sort((a, b) => Math.hypot(a.x - k.x, a.z - k.z) - Math.hypot(b.x - k.x, b.z - k.z))[0];
    G.party.place(c.x - 3, c.z - 3, Math.atan2(3, 3)); c.x = G.party.lead.pos.x + 0.9; c.z = G.party.lead.pos.z + 0.9; });
  await page.waitForFunction(() => window.__world.enc.mode === 'fight', null, { timeout: 120000 });
  const fighting = await count(SECS, () => page.evaluate(() => { const E = window.__world.enc; /* health topped up so the fight goes on */ if (E.ready) { E.foes.forEach((f) => { f.hp = f.max; }); E.attack(); } }));
  const fightStats = await page.evaluate(() => ({ ...window.__world.stats(), mode: window.__world.enc.mode, taps: window.__world.enc.taps }));
  await ctx.close();
  return { loadSeconds: +load.toFixed(1), walkingFps: walking, fightingFps: fighting, walkStats, fightStats };
}
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const runs = {};
  for (const dpr of [2.625, 1]) { runs['pixelDensity ' + dpr] = await measure(b, dpr); console.log(dpr, JSON.stringify(runs['pixelDensity ' + dpr])); }
  const out = { when: new Date().toISOString(), page: path.relative(ROOT, PAGE), pageMB: +(fs.statSync(PAGE).size / 1e6).toFixed(2),
    screen: '412 x 915 CSS pixels (a Pixel 7a upright), phone setting', browser: 'headless Chrome drawing with the CPU (SwiftShader), so far slower than a phone', secondsMeasured: SECS, runs };
  fs.mkdirSync(path.join(ROOT, 'docs/world/home-valley/step2'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'docs/world/home-valley/step2/perf.json'), JSON.stringify(out, null, 1));
  await b.close();
})();
