// walk_test.cjs: plays play/home-valley.html with real touches on a phone-sized screen and checks, pass or fail, that
// the party walks the way it should. (Fights, step 2, are tested by fight_test.cjs; here they are switched off.) The game is stepped 1/30 s at a time (the test browser draws slowly).
//   node tools/world/walk_test.cjs [page]      -> docs/world/home-valley/test-results.json
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../..');
const PAGE = path.resolve(process.argv[2] || path.join(ROOT, 'play/home-valley.html'));
const OUT = path.join(ROOT, 'docs/world/home-valley/test-results.json');
const W = 412, H = 915;

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { history.replaceState = () => { throw new Error('no'); }; history.pushState = () => { throw new Error('no'); }; });
  await page.goto('file://' + PAGE + '?fixed=1&fights=0');   // walking alone: since step 2, ?fights=0 keeps every beast peaceful
  await page.waitForFunction(() => window.__world, null, { timeout: 300000 });
  await page.evaluate(() => {
    const G = window.__world; G.hold(true);
    G.track = { minGap: 1e9, maxLag: 0, poofs: 0, frames: 0 };
    const poof0 = G.party.onPoof; G.party.onPoof = (p) => { G.track.poofs++; };
    // each frame: the closest any two heroes came, and how far a follower fell behind her place on the trail
    G.step = (n) => { for (let i = 0; i < n; i++) { G.advance(1 / 30); const M = G.party.members; G.track.frames++;
      for (let a = 0; a < M.length; a++) for (let c = a + 1; c < M.length; c++) G.track.minGap = Math.min(G.track.minGap, Math.hypot(M[a].pos.x - M[c].pos.x, M[a].pos.z - M[c].pos.z));
      M.forEach((m, k) => { if (!k) return; const T = G.party.trailPoint(1.7 * k); G.track.maxLag = Math.max(G.track.maxLag, Math.hypot(T.x - m.pos.x, T.z - m.pos.z)); }); } };
    G.info = () => { const M = G.party.members, k = M[0]; return { speed: +k.hero.state.speed.toFixed(2), yaw: +k.hero.state.yaw.toFixed(3), camYaw: +G.S.camYaw.toFixed(3),
      gaps: M.slice(1).map((m) => +Math.hypot(m.pos.x - k.pos.x, m.pos.z - k.pos.z).toFixed(2)), pos: [+k.pos.x.toFixed(1), +k.pos.z.toFixed(1)], ...G.track }; };
  });
  const cdp = await ctx.newCDPSession(page);
  // pointer moves are delivered with the next drawn frame, so give the page a moment after each touch
  const touch = async (type, pts) => { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }); await page.waitForTimeout(60); };
  const step = (n) => page.evaluate((n) => window.__world.step(n), n);
  const info = () => page.evaluate(() => window.__world.info());
  const ox = 100, oy = H - 220, R = 52;
  async function hold(dx, dy, secs) { await touch('touchStart', [{ x: ox, y: oy, id: 1 }]); await touch('touchMove', [{ x: ox + dx * R, y: oy + dy * R, id: 1 }]); await step(Math.round(secs * 30)); }
  async function release() { await touch('touchEnd', []); }
  const results = [], check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail)); };

  // 1. full push forward: Kore runs, the others keep their places behind her
  await hold(0, -1, 4); let i1 = await info();
  check('full push runs at about 3.2 m/s', Math.abs(i1.speed - 3.2) < 0.15, { speed: i1.speed });
  check('Io and Pip follow in a line while running (about 1.7 m and 3.4 m behind)', i1.gaps[0] > 1.2 && i1.gaps[0] < 2.6 && i1.gaps[1] > 2.6 && i1.gaps[1] < 4.6, { gaps: i1.gaps });
  // 2. hold the stick to the right: Kore turns and the camera swings round behind her by itself
  const y0 = (await info()).camYaw; await touch('touchMove', [{ x: ox + R, y: oy, id: 1 }]); await step(90); let i2 = await info();
  check('the camera swings behind Kore by itself', Math.abs(i2.camYaw - y0) > 0.5, { camYawBefore: y0, camYawAfter: i2.camYaw, koreYaw: i2.yaw });
  // 3. let go: they stop in a line, not inside each other
  await release(); await step(75); let i3 = await info();
  check('when Kore stops, Io and Pip stop behind her, apart', i3.gaps[0] > 1.2 && i3.gaps[1] > 2.4 && i3.speed < 0.05, { gaps: i3.gaps, speed: i3.speed });
  // 4. run straight back through them
  await hold(0, 1, 3); await release(); await step(60); let i4 = await info();
  check('turning back through the line: nobody overlaps (0.7 m or more apart, every frame)', i4.minGap >= 0.7, { minGap: +i4.minGap.toFixed(2) });
  // 5. a gentle push walks
  await hold(0, -0.4, 2.5); let i5 = await info(); await release(); await step(30);
  check('a gentle push walks (0.6 to 1.2 m/s)', i5.speed >= 0.6 && i5.speed <= 1.2, { speed: i5.speed });
  // 6. drag on the right side: the camera turns
  const y6 = (await info()).camYaw;
  await touch('touchStart', [{ x: 320, y: 400, id: 2 }]); for (let k = 1; k <= 10; k++) { await touch('touchMove', [{ x: 320 - k * 15, y: 400, id: 2 }]); await step(1); } await touch('touchEnd', []); await step(2);
  const i6 = await info();
  check('a drag on the right half turns the camera', Math.abs(i6.camYaw - y6) > 0.5, { before: y6, after: i6.camYaw });
  // 7. half a minute of wandering: changing direction every 1.5 s
  const dirs = [[0, -1], [0.7, -0.7], [1, 0], [0.4, -1], [-1, -0.2], [-0.6, -0.8], [0, -1], [0.9, 0.4], [0, 1], [-0.8, -0.6], [0.3, -1], [1, -0.3], [-1, 0], [0, -1], [0.6, -0.8], [-0.5, -1], [0, -1], [1, 0.2], [-0.2, -1], [0, -1]];
  await touch('touchStart', [{ x: ox, y: oy, id: 1 }]);
  for (const [dx, dy] of dirs) { await touch('touchMove', [{ x: ox + dx * R, y: oy + dy * R, id: 1 }]); await step(45); }
  await release(); await step(60); const i7 = await info();
  check('30 s of wandering: nobody overlaps', i7.minGap >= 0.7, { minGap: +i7.minGap.toFixed(2), metresFromStart: i7.pos });
  check('30 s of wandering: nobody gets left behind (puffs back onto the trail at most twice)', i7.poofs <= 2, { poofs: i7.poofs, worstLagMetres: +i7.maxLag.toFixed(1) });
  // 8. beside a beast: the button glows, and a tap shows its name
  const beast = await page.evaluate(() => { const G = window.__world, k = G.party.lead.pos; let best = null, bd = 1e9;
    for (const c of G.creatures.list) { if (c.S.fly) continue; const d = Math.hypot(c.x - k.x, c.z - k.z); if (d < bd) { bd = d; best = c; } }
    G.party.place(best.x - 2.5, best.z - 2.5, Math.atan2(2.5, 2.5)); G.step(12); return { name: best.S.name, cursed: best.cursed }; });
  const ready = await page.evaluate(() => window.__world.controls.button.classList.contains('ready'));
  await page.evaluate(() => window.__world.controls.press()); await step(3);
  const near = await page.evaluate(() => { const G = window.__world, k = G.party.lead.pos; return G.creatures.list.filter((c) => c.active && Math.hypot(c.x - k.x, c.z - k.z) < 4.5).map((c) => c.S.name); });
  const label = await page.evaluate(() => document.querySelector('#name').textContent);
  check('beside a beast the button glows, and a tap names the nearest', ready && near.includes(label), { walkedTo: beast.name, cursed: beast.cursed, beastsWithin4m: near, ready, label });
  // 9. the beasts are peaceful: none of them is chasing or attacking after all this
  const states = await page.evaluate(() => { const s = {}; for (const c of window.__world.creatures.list) s[c.state] = (s[c.state] || 0) + 1; return s; });
  check('the beasts are peaceful (none chasing, winding up or attacking)', !states.chase && !states.windup && !states.attack && !states.alert, { states });
  // 10. saves: nothing in the browser's storage under Eleven Altars' names
  const keys = await page.evaluate(() => Object.keys(localStorage));
  check("no Eleven Altars save names in the browser's storage", !keys.some((k) => k.startsWith('eleven-altars')), { keys });
  check('no errors on the page (history.replaceState made to throw, opened from disk)', errors.length === 0, { errors });
  const out = { page: path.relative(ROOT, PAGE), when: new Date().toISOString(), passed: results.filter((r) => r.pass).length, of: results.length, results };
  fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  console.log(out.passed + ' of ' + out.of + ' passed');
  await b.close();
})();
