// fight_film.cjs: step 2's phone pictures and film. One walk through a fight, stepped by hand 1/30 s at a time (the test
// browser is too slow to film in real time), with real touches on the stick and on the Attack button:
// walk toward a corrupted Thornhound, it notices Kore and comes at her, the touch, the swirl, the sweep, the fight,
// the beast freed (calmed, thanks, wild), and walking on.
//   node tools/world/fight_film.cjs shots [page]   -> docs/world/home-valley/step2/phone-*.jpg and numbers.json (412 x 915, 2x)
//   node tools/world/fight_film.cjs film [page]    -> docs/world/home-valley/step2/fight.mp4 (15 frames a second)
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const path = require('path'), fs = require('fs'), os = require('os'), { execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../..');
const MODE = process.argv[2] === 'film' ? 'film' : 'shots';
const PAGE = path.resolve(process.argv[3] || path.join(ROOT, 'play/home-valley.html'));
const OUT = path.join(ROOT, 'docs/world/home-valley/step2');
const W = 412, H = 915, FPS = 15;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const dir = MODE === 'film' ? fs.mkdtempSync(path.join(os.tmpdir(), 'fight-')) : null;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: MODE === 'film' ? 1.5 : 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => { history.replaceState = () => { throw new Error('no'); }; history.pushState = () => { throw new Error('no'); }; });
  const t0 = Date.now();
  await page.goto('file://' + PAGE + '?fixed=1&keep=1');
  await page.waitForFunction(() => window.__world, null, { timeout: 300000 });
  const loadS = (Date.now() - t0) / 1000;
  await page.evaluate(() => {
    const G = window.__world; G.hold(true);
    // the corrupted Thornhound nearest the start, standing still, with Kore 12 m off and the camera behind her
    const k = G.party.lead.pos;
    const c = G.creatures.list.filter((c) => c.sp === 'hound' && c.cursed).sort((a, b) => Math.hypot(a.x - k.x, a.z - k.z) - Math.hypot(b.x - k.x, b.z - k.z))[0];
    G.target = c; c.state = 'wander'; c.wt = null; c.t = 99;
    const a = Math.atan2(c.x - k.x, c.z - k.z) + 0.5, x = c.x - Math.sin(a) * 12, z = c.z - Math.cos(a) * 12, yaw = Math.atan2(c.x - x, c.z - z);
    G.party.place(x, z, yaw); G.S.camYaw = yaw; G.S.snap = true; G.advance(1 / 30, 3);
    G.aim = () => { const k = G.party.lead.pos, d = Math.hypot(c.x - k.x, c.z - k.z) || 1, ux = (c.x - k.x) / d, uz = (c.z - k.z) / d, a = G.S.camYaw;
      return { sx: -ux * Math.cos(a) + uz * Math.sin(a), sy: -(ux * Math.sin(a) + uz * Math.cos(a)), d }; };
  });
  const cdp = await ctx.newCDPSession(page);
  const pts = {};
  const send = async (type) => { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: Object.values(pts) }); await page.waitForTimeout(40); };
  let n = 0;
  const frame = async () => { await page.evaluate(() => window.__world.advance(1 / 30, 2)); if (MODE === 'film') await page.screenshot({ path: path.join(dir, String(n++).padStart(4, '0') + '.png'), timeout: 180000 }); };
  const hold = async (s) => { for (let t = 0; t < s; t += 1 / FPS) await frame(); };
  const shot = async (name) => { if (MODE !== 'shots') return; await page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 86, timeout: 180000 }); console.log('  ', name); };
  const st = () => page.evaluate(() => { const E = window.__world.enc; return { mode: E.mode, ready: E.ready, swirlT: E.swirlT, introT: E.introT, d: window.__world.aim().d }; });
  const ox = 100, oy = H - 220, R = 52;
  const stick = async (sx, sy) => { const had = !!pts[1]; if (!had) { pts[1] = { x: ox, y: oy, id: 1 }; await send('touchStart'); } pts[1] = { x: ox + sx * R, y: oy + sy * R, id: 1 }; await send('touchMove'); };
  const letGo = async () => { if (!pts[1]) return; delete pts[1]; await send('touchEnd'); };
  async function tap(sel) {
    const r = await page.evaluate((s) => { const e = document.querySelector(s).getBoundingClientRect(); return { x: e.x + e.width / 2, y: e.y + e.height / 2 }; }, sel);
    pts[7] = { x: r.x, y: r.y, id: 7 }; await send('touchStart'); delete pts[7]; await send('touchEnd');
  }

  await hold(0.8);
  // walk toward the hound (the stick re-aimed as the camera swings) until the touch starts the fight
  let shot1 = false;
  for (let i = 0; i < 400; i++) {
    const a = await page.evaluate(() => window.__world.aim());
    await stick(a.sx * 0.5, a.sy * 0.5); await frame();
    const s = await st();
    if (!shot1 && s.d < 5.2) { await shot('phone-1-walking-toward-the-beast'); shot1 = true; }
    if (s.mode !== 'walk') break;
  }
  await letGo();
  // the swirl
  for (let i = 0; i < 40; i++) { const s = await st(); if (s.swirlT >= 0.5) break; await frame(); }
  await shot('phone-2-the-swirl');
  for (let i = 0; i < 80; i++) { const s = await st(); if (s.mode === 'fight') break; await frame(); }
  await hold(0.4);
  await shot('phone-3-lined-up');
  // the fight: tap Attack whenever it is ready, until the beast is freed
  let taps = 0, shot4 = false, shot5 = false, shot6 = false;
  for (let i = 0; i < 1200; i++) {
    const s = await st();
    if (s.mode === 'fight' && s.ready) { await hold(0.35); await tap('#fight .f-attack'); taps++; }
    await frame();
    const e = await page.evaluate(() => { const E = window.__world.enc, f = E.foes[0], c = f.c, M = E.heroMoves; return { last: M[M.length - 1], t: E.t, move: c.fanim && c.fanim.move, mt: c.fanim && c.fanim.t, mode: E.mode }; });
    if (!shot4 && e.last && e.last.hero === 'Pip' && e.t - e.last.t > 1.55) { await shot('phone-4-a-hero-attacking'); shot4 = true; }
    if (!shot5 && e.move === 'calmed' && e.mt > 1.85) { await shot('phone-5-the-beast-freed'); shot5 = true; }
    if (!shot6 && e.move === 'thanks' && e.mt > 1.2) { await shot('phone-6-the-beast-thanks'); shot6 = true; }
    if (e.mode === 'walk') break;
  }
  // walking on: the freed hound trots away
  await hold(0.6);
  const a = await page.evaluate(() => { const G = window.__world, c = G.target, k = G.party.lead.pos, d = Math.hypot(c.x - k.x, c.z - k.z) || 1, ux = -(c.x - k.x) / d, uz = -(c.z - k.z) / d, a = G.S.camYaw;
    return { sx: (-ux * Math.cos(a) + uz * Math.sin(a)), sy: -(ux * Math.sin(a) + uz * Math.cos(a)) }; });
  await stick(0.35, -0.6); await hold(1.6); await shot('phone-7-walking-on'); await hold(1.4); await letGo(); await hold(0.8);
  void a;
  console.log('taps', taps, 'errors', errors);
  if (MODE === 'film') {
    const outFile = path.join(OUT, 'fight.mp4');
    execSync(`ffmpeg -y -loglevel error -framerate ${FPS} -i ${dir}/%04d.png -vf "scale=412:-2" -c:v libx264 -pix_fmt yuv420p -crf 26 -movflags +faststart "${outFile}"`);
    fs.rmSync(dir, { recursive: true, force: true });
    console.log(path.relative(ROOT, outFile), n, 'frames', (n / FPS).toFixed(1), 's', (fs.statSync(outFile).size / 1e6).toFixed(2), 'MB');
  } else {
    const nums = { page: path.relative(ROOT, PAGE), pageMB: +(fs.statSync(PAGE).size / 1e6).toFixed(2), loadSeconds: +loadS.toFixed(1), taps, arena: await page.evaluate(() => { const A = window.__world.enc.arena; return { movedMetres: +A.moved.toFixed(1), groundRangeMetres: +A.range.toFixed(2), searchMs: A.ms }; }), errors };
    fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify(nums, null, 1));
    console.log(JSON.stringify(nums));
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
