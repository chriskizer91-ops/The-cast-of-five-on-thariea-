// shot.cjs: opens play/home-valley.html straight from disk at a phone's size (history.replaceState made to throw, as
// a phone's Downloads does), walks the party, and takes the proof pictures and numbers.
//   node tools/world/shot.cjs [page] [out dir] [--only name,name]
// Pictures: docs/world/home-valley/{phone,sideways}-*.jpg; numbers: docs/world/home-valley/numbers.json
// The game is stepped by hand (1/30 s a frame), so the pictures don't depend on how slow the test browser is.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../..');
const args = process.argv.slice(2).filter((a, i, A) => !a.startsWith('--') && A[i - 1] !== '--only');
const PAGE = path.resolve(args[0] || path.join(ROOT, 'play/home-valley.html'));
const OUT = path.resolve(args[1] || path.join(ROOT, 'docs/world/home-valley'));
const oi = process.argv.indexOf('--only'), ONLY = oi > 0 ? process.argv[oi + 1].split(',') : null;
const LAUNCH = { executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] };
const PHONE = { portrait: { width: 412, height: 915 }, landscape: { width: 915, height: 412 } };   // a Pixel 7a's screen in CSS pixels

async function open(b, view) {
  const ctx = await b.newContext({ viewport: PHONE[view], deviceScaleFactor: 1.5, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => { history.replaceState = () => { throw new Error('no'); }; history.pushState = () => { throw new Error('no'); }; });
  const t0 = Date.now();
  await page.goto('file://' + PAGE + '?fixed=1&keep=1');
  await page.waitForFunction(() => window.__world, null, { timeout: 300000 });
  const loadS = (Date.now() - t0) / 1000;
  await page.evaluate(() => {
    const W = window.__world; W.hold(true);
    // aim a hand-placed camera so every point fits on screen, looking along `yaw` (radians) and down by `pitch`
    W.frame = (pts, yaw, pitch, margin = 1.25) => {
      const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length, a[2] + p[2] / pts.length], [0, 0, 0]);
      const d = [Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], r = [-Math.cos(yaw), 0, Math.sin(yaw)];
      const u = [r[1] * d[2] - r[2] * d[1], r[2] * d[0] - r[0] * d[2], r[0] * d[1] - r[1] * d[0]];
      const tv = Math.tan(W.camera.fov * Math.PI / 360), th = tv * W.camera.aspect;
      let dist = 2;
      for (const p of pts) { const v = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], x = v[0] * r[0] + v[1] * r[1] + v[2] * r[2], y = v[0] * u[0] + v[1] * u[1] + v[2] * u[2], z = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
        dist = Math.max(dist, Math.abs(x) * margin / th - z, Math.abs(y) * margin / tv - z); }
      W.S.shot = { p: [c[0] - d[0] * dist, c[1] - d[1] * dist, c[2] - d[2] * dist], l: c };
    };
    W.heroPts = () => W.party.members.flatMap((m) => [[m.pos.x, m.pos.y + 0.05, m.pos.z], [m.pos.x, m.pos.y + 1.7, m.pos.z]]);
    W.nearBeast = () => { const k = W.party.lead.pos; let best = null, bd = 1e9;
      for (const c of W.creatures.list) { if (c.S.fly) continue; const d = Math.hypot(c.x - k.x, c.z - k.z); if (d < bd) { bd = d; best = c; } } return best; };
  });
  return { ctx, page, errors, loadS };
}
// walk Kore: a stick direction (x right, y down; y = -1 is "away from the camera"), for n frames of 1/30 s
const walk = (page, sx, sy, m, n) => page.evaluate(([sx, sy, m, n]) => {
  const W = window.__world, st = W.controls.stick, poll = W.controls.poll;
  W.controls.poll = () => { st.x = sx; st.y = sy; st.m = m; return st; };
  W.advance(1 / 30, n); W.controls.poll = poll;
}, [sx, sy, m, n]);
const idle = (page, n) => walk(page, 0, 0, 0, n);
const tris = (page) => page.evaluate(() => { const W = window.__world; W.S.shot = null; W.S.snap = true; W.advance(1 / 30, 2); return W.stats().tris; });
const shoot = async (page, name) => { if (ONLY && !ONLY.includes(name)) return; await page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 86, timeout: 180000 }); console.log('  ', name); };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch(LAUNCH);
  const nums = { page: path.relative(ROOT, PAGE), pageMB: +(fs.statSync(PAGE).size / 1e6).toFixed(2), views: {} };
  for (const view of ['portrait', 'landscape']) {
    const { ctx, page, errors, loadS } = await open(b, view);
    console.log(view, 'loaded in', loadS.toFixed(1), 's');
    const tag = view === 'portrait' ? 'phone' : 'sideways', N = nums.views[view] = { loadSeconds: +loadS.toFixed(1), trianglesOnScreen: {} };
    // 1. the three together: a short walk from the start, then stop; seen from the front, a little to one side
    await walk(page, 0, -1, 1, 75); await idle(page, 50);
    N.trianglesOnScreen.walkingCamera = await tris(page);
    await page.evaluate(() => { const W = window.__world; W.frame(W.heroPts(), W.party.lead.hero.state.yaw + Math.PI - 0.95, 0.12, 1.15); W.advance(1 / 30, 2); });
    await shoot(page, tag + '-1-together');
    // 2. close behind Kore, running, with the camera the player gets
    await page.evaluate(() => { const W = window.__world; W.S.shot = null; W.S.camYaw = W.party.lead.hero.state.yaw; W.S.snap = true; });
    await walk(page, 0.12, -1, 1, 100);
    N.trianglesOnScreen.running = await page.evaluate(() => window.__world.stats().tris);
    await shoot(page, tag + '-2-behind-kore');
    // 3. beside a beast: walk Kore up to the nearest beast on the ground and stop beside it
    for (let i = 0; i < 60; i++) {
      const d = await page.evaluate(() => { const W = window.__world, k = W.party.lead.pos, c = W.nearBeast(); W.S.camYaw = Math.atan2(c.x - k.x, c.z - k.z); return Math.hypot(c.x - k.x, c.z - k.z); });
      if (d < 3.4) break;
      await walk(page, 0, -1, d < 8 ? 0.6 : 1, 10);
    }
    await idle(page, 30);
    N.beast = await page.evaluate(() => { const W = window.__world, c = W.nearBeast(), k = W.party.lead.pos;
      const pts = [...W.heroPts(), [c.x, c.y, c.z], [c.x, c.y + 2, c.z]], a = Math.atan2(c.x - k.x, c.z - k.z);
      W.frame(pts, a + Math.PI / 2 * (Math.random() < 2 ? 1 : -1), 0.15, 1.1); W.advance(1 / 30, 2); return c.S.name; });
    await shoot(page, tag + '-3-beside-a-beast');
    N.trianglesOnScreen.besideBeast = await tris(page);
    // 4. a wide view: the party at the foot of the Moonstair, seen from far back and high up
    await page.evaluate(() => { const W = window.__world, at = [95, -455], to = [118, -418], a = Math.atan2(to[0] - at[0], to[1] - at[1]);
      W.party.place(at[0], at[1], a); W.S.camYaw = a; W.S.snap = true; W.advance(1 / 30, 10);
      const k = W.party.lead.pos, s = Math.sin(a), c = Math.cos(a);
      W.S.shot = { p: [k.x - s * 45, k.y + 22, k.z - c * 45], l: [to[0], k.y + 7.7, to[1]] }; W.advance(1 / 30, 10); });
    await shoot(page, tag + '-4-wide-valley');
    N.trianglesOnScreen.moonstair = await tris(page);
    N.heroTriangles = await page.evaluate(() => window.__world.stats().heroTris);
    N.errors = errors;
    await ctx.close();
  }
  fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify(nums, null, 1));
  console.log(JSON.stringify(nums, null, 1));
  await b.close();
})();
