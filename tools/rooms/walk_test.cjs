// Walk Pip round the harbour plaza on a pretend Pixel 7, with real touches on the thumb stick and the button, and take
// the proof pictures. Opens the packed page straight from disk; history.replaceState/pushState throw, as on Android.
//   node tools/rooms/walk_test.cjs [play/harbor-plaza.html] [out folder]
// Game time is stepped (?fixed=1 and window.__room.advance), because headless Chrome draws slowly; the frame rate is
// measured separately at the end in real time.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const PAGE = path.resolve(process.argv[2] || 'play/harbor-plaza.html');
const OUT = path.resolve(process.argv[3] || 'docs/rooms/harbor-plaza');
fs.mkdirSync(OUT, { recursive: true });
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'];
const log = (...a) => console.log(...a);

async function open(browser, w, h, query) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.addInitScript(() => { history.replaceState = () => { throw new Error('no replaceState here'); }; history.pushState = () => { throw new Error('no pushState here'); }; });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('file://' + PAGE + '?' + query);
  await page.waitForFunction(() => window.__room || !document.getElementById('err').hidden, null, { timeout: 120000 });
  if (/fixed=1/.test(query)) await page.evaluate(() => window.__room && window.__room.pause(true));
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const errLine = () => page.evaluate(() => { const e = document.getElementById('err'); return e.hidden ? '' : e.textContent; });
  return { ctx, page, touch, errors, errLine, w, h };
}

// steer Pip toward a painting pixel on the floor with the stick, a fifth of a second at a time
async function walkTo(T, [u, v], { push = 1, secs = 25, tol = 0.25 } = {}) {
  const ox = 90, oy = T.h - 230;
  await T.touch('touchStart', ox, oy);
  let left = secs, info;
  while (left > 0) {
    info = await T.page.evaluate(([u, v]) => {
      const R = window.__room, t = R.pc.floorAt(u, v), p = R.hero.root.position;
      const a = R.toScreen(p.clone()), b = R.toScreen(t);
      return { d: Math.hypot(t.x - p.x, t.z - p.z), dx: b.x - a.x, dy: b.y - a.y, x: p.x, z: p.z };
    }, [u, v]);
    if (info.d < tol) break;
    const L = Math.hypot(info.dx, info.dy) || 1, k = 52 * Math.min(push, info.d < 0.8 ? 0.45 : push);
    await T.touch('touchMove', ox + info.dx / L * k, oy + info.dy / L * k);
    await T.page.evaluate(() => window.__room.advance(0.2));
    left -= 0.2;
  }
  await T.touch('touchEnd');
  await T.page.evaluate(() => window.__room.advance(0.6));
  return info;
}
const tapButton = async (T) => { await T.touch('touchStart', T.w - 60, T.h - 68); await T.touch('touchEnd'); await T.page.evaluate(() => window.__room.advance(0.1)); };
const shot = async (T, name) => { await T.page.waitForTimeout(350); await T.page.screenshot({ path: path.join(OUT, name) }); log('  picture', name); };
const state = (T) => T.page.evaluate(() => { const R = window.__room, p = R.hero.root.position, q = R.heroPx(); return { x: +p.x.toFixed(2), z: +p.z.toFixed(2), u: Math.round(q.u), v: Math.round(q.v), near: R.near, talking: R.talk.open(), line: R.talk.line, note: R.talk.note.classList.contains('on') ? R.talk.note.textContent : '' }; });

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS });
  const results = [];
  const check = (name, ok, extra) => { results.push({ name, ok, ...extra }); log((ok ? 'PASS ' : 'FAIL ') + name, extra ? JSON.stringify(extra) : ''); };

  // --- upright phone (Pixel 7: 412 x 915 css pixels) ---
  const T = await open(browser, 412, 915, 'fixed=1');
  await T.page.evaluate(() => window.__room.advance(0.5));
  await shot(T, 'phone-0-start.png');
  check('page loads with no error line', !(await T.errLine()), { err: await T.errLine() });

  // by the shop: up to the map shop's wares, left of the magpie
  await walkTo(T, [345, 655]);
  let s = await state(T); await shot(T, 'phone-1-by-the-shop.png'); check('reached the shop front', Math.abs(s.u - 345) < 40, s);

  // the shop door exit
  await walkTo(T, [192, 646], { tol: 0.2 }); await T.page.evaluate(() => window.__room.advance(0.3));
  s = await state(T); await shot(T, 'phone-exit-shop.png'); check('the shop door says coming later', /map shop/.test(s.note), s);

  // the compass rose, walked round: four points on its ring, then its middle
  for (const p of [[1000, 520], [1260, 462], [1000, 420], [760, 455], [1000, 456]]) await walkTo(T, p, { push: 0.75 });
  s = await state(T); await shot(T, 'phone-2-on-the-rose.png'); check('on the compass rose', Math.abs(s.u - 1000) < 40 && Math.abs(s.v - 456) < 20, s);

  // behind the foreground crate: round the mooring post and the rope, into the gap behind the crate
  await walkTo(T, [330, 760]); await walkTo(T, [175, 800]); await walkTo(T, [160, 838], { push: 0.5, tol: 0.15 });
  s = await state(T); await shot(T, 'phone-3-behind-the-crate.png');
  const hidden = await T.page.evaluate(() => {          // how much of Pip the crate hides: draw him alone, then with the set, and compare
    const R = window.__room, r = R.renderer, gl = r.getContext();
    const W = r.domElement.width, H = r.domElement.height, buf = new Uint8Array(W * H * 4), count = () => { gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf); let n = 0; for (let i = 0; i < buf.length; i += 4) if (buf[i] === 255 && buf[i + 1] === 0 && buf[i + 2] === 255) n++; return n; };
    const mats = []; R.hero.model.traverse((o) => { if (o.isMesh) { mats.push([o, o.material]); o.material = new o.material.constructor({ color: 0xff00ff }); o.material.toneMapped = false; } });
    const vis = R.scene.children.map((c) => c.visible);
    r.setClearColor(0x000000, 1); r.autoClear = true;
    R.scene.background = null;
    R.scene.children.forEach((c) => { c.visible = c === R.hero.root; }); r.render(R.scene, R.camera); const all = count();
    R.scene.children.forEach((c, i) => { c.visible = vis[i]; }); r.render(R.scene, R.camera); const seen = count();
    mats.forEach(([o, m]) => { o.material = m; });
    return { all, seen, hiddenShare: +(1 - seen / Math.max(1, all)).toFixed(2) };
  });
  check('half hidden behind the crate', hidden.hiddenShare > 0.25 && hidden.hiddenShare < 0.8, { ...s, ...hidden });
  await T.page.evaluate(() => window.__room.advance(0.05));

  // talk to the magpie
  await walkTo(T, [330, 700]); await walkTo(T, [520, 640]);
  s = await state(T); check('the magpie is near and the button is ready', s.near === 'magpie', s);
  await shot(T, 'phone-4a-near-the-magpie.png');
  await tapButton(T); await T.page.evaluate(() => window.__room.advance(2.5));
  s = await state(T); await shot(T, 'phone-4-talking-to-the-magpie.png'); check('the magpie speaks', s.talking && /Charts/.test(s.line), s);
  const lines = [s.line];
  for (let i = 0; i < 2; i++) { await tapButton(T); await T.page.evaluate(() => window.__room.advance(2.5)); s = await state(T); if (s.line && !lines.includes(s.line)) lines.push(s.line); }
  await tapButton(T); await T.page.evaluate(() => window.__room.advance(0.3)); s = await state(T);   // after the last line, one tap to close
  check('one line per tap, then the box closes', lines.length === 3 && !s.talking, { lines });

  // the blacksmith
  await walkTo(T, [1100, 640]); await walkTo(T, [1340, 598]);
  s = await state(T); check('the blacksmith is near', s.near === 'smith', s);
  await tapButton(T); await T.page.evaluate(() => window.__room.advance(2.5));
  s = await state(T); check('the blacksmith speaks', s.talking && /blades/.test(s.line), s);
  await shot(T, 'phone-6-talking-to-the-smith.png');
  for (let i = 0; i < 2; i++) { await tapButton(T); await T.page.evaluate(() => window.__room.advance(2.5)); }
  await tapButton(T);
  await T.page.evaluate(() => window.__room.advance(0.5));

  // by the stairs to the inn, and into that exit
  await walkTo(T, [1515, 580], { tol: 0.2 });
  s = await state(T); await shot(T, 'phone-5-by-the-stairs.png'); check('the stairs say coming later', /inn/.test(s.note), s);

  // the docks exit, past the bollards
  await walkTo(T, [1450, 660]); await walkTo(T, [1636, 648], { tol: 0.2 });
  s = await state(T); await shot(T, 'phone-7-docks.png'); check('the docks say coming later', /docks/.test(s.note), s);
  check('no errors upright', !T.errors.length && !(await T.errLine()), { errors: T.errors.slice(0, 5) });
  await T.ctx.close();

  // --- sideways (915 x 412) ---
  const L = await open(browser, 915, 412, 'fixed=1');
  await L.page.evaluate(() => window.__room.advance(0.5));
  await walkTo(L, [700, 560]);
  await shot(L, 'sideways.png');
  check('no errors sideways', !L.errors.length && !(await L.errLine()), { errors: L.errors.slice(0, 5) });
  await L.ctx.close();

  // --- frame rate, in real time, while walking (headless Chrome draws with the processor, so a phone is much faster) ---
  for (const [w, h, name] of [[412, 915, 'upright'], [915, 412, 'sideways']]) {
    const F = await open(browser, w, h, '');
    await F.touch('touchStart', 90, h - 160); await F.touch('touchMove', 90 + 40, h - 160 - 20);
    await F.page.waitForTimeout(6000);
    const fps = await F.page.evaluate(() => window.__room.fps);
    const cpu = await F.page.evaluate(() => { const R = window.__room, t0 = performance.now(); R.advance(1, 1 / 60); return (performance.now() - t0) / 60; });
    await F.touch('touchEnd');
    check('frame rate ' + name, fps > 0, { fps: +fps.toFixed(1), msPerFrameIncludingOneDraw: +cpu.toFixed(1) });
    await F.ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'test-results.json'), JSON.stringify(results, null, 1));
  log(results.every((r) => r.ok) ? 'ALL PASS' : 'SOME FAILED');
})().catch((e) => { console.error(e); process.exit(1); });
