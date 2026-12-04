// Renders the proofs in headless Chromium (WebGL through SwiftShader), the way tools/characters/kit/run.cjs does.
//   node render.cjs views [Name ...]   each weapon from the front (colour and outline), three-quarter, side and above -> out/<Name>_*.png
//   node render.cjs hands              each hero in the battle stance holding each of their weapons -> out/hand_<Hero>_<Name>.png
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const HERE = __dirname, ROOT = path.resolve(HERE, '../..'), OUT = path.join(HERE, 'out');
const SPEC = JSON.parse(fs.readFileSync(path.join(HERE, 'weapons.json'), 'utf8')), NINE = Object.keys(SPEC.weapons);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png' };
const HOST = 'http://weapons.local';
fs.mkdirSync(OUT, { recursive: true });
const save = (name, durl) => fs.writeFileSync(path.join(OUT, name), Buffer.from(durl.split(',')[1], 'base64'));

async function open() {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 800, height: 800 } });
  await ctx.route(HOST + '/**', async r => {
    const u = new URL(r.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: 'nf' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
  });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(`${HOST}/tools/weapons/studio.html`);
  await p.waitForFunction('window.READY === true', null, { timeout: 60000 }).catch(e => { console.log(errs); throw e; });
  p.setDefaultTimeout(600000);
  return { b, p, errs };
}

async function views(names) {
  const { b, p, errs } = await open();
  for (const name of names) {
    const info = await p.evaluate(u => loadWeapon(u), `${HOST}/assets/3d/weapons/${name}.glb`);
    const U = info.extras.upright, s = U.m_per_px, [gu, gv] = U.grip_px, [W, H] = U.size;
    const win = [(0 - gu) * s, (W - gu) * s, gv * s, (gv - H) * s];
    const base = { win, w: W, h: H };
    save(`${name}_front.png`, (await p.evaluate(o => shotWeapon(o), base)).url);
    save(`${name}_front_sil.png`, (await p.evaluate(o => shotWeapon(o), { ...base, sil: true })).url);
    save(`${name}_front_tone.png`, (await p.evaluate(o => shotWeapon(o), { ...base, tone: true })).url);
    save(`${name}_q.png`, (await p.evaluate(o => shotWeapon(o), { ...base, spin: -0.8 })).url);
    save(`${name}_side.png`, (await p.evaluate(o => shotWeapon(o), { ...base, spin: -Math.PI / 2 })).url);
    save(`${name}_side_sil.png`, (await p.evaluate(o => shotWeapon(o), { ...base, spin: -Math.PI / 2, sil: true })).url);
    save(`${name}_top.png`, (await p.evaluate(o => shotWeapon(o), { spin: -0.6, tilt: 1.15, ppm: 1 / s, margin: 0.01 })).url);
    console.log(name, info.tris, 'triangles', JSON.stringify(info.min.map(v => +v.toFixed(3))), JSON.stringify(info.max.map(v => +v.toFixed(3))));
  }
  if (errs.length) console.log('page errors', errs.slice(0, 5));
  await b.close();
}

// the battle stance: a moment of each hero's 'battle' move; the camera from their front right, a little above
const HEROES = {
  Pip: { move: 'battle', t: 0.6, hide: 'blade', cam: { yaw: -0.55, pitch: 0.12 } },
  Io: { move: 'battle', t: 0.6, cam: { yaw: -0.55, pitch: 0.12 } },
  Kore: { move: 'battle', t: 0.6, cam: { yaw: -0.55, pitch: 0.12 } },
};
async function hands(which) {
  const { b, p, errs } = await open();
  for (const hero of Object.keys(HEROES)) {
    const H = HEROES[hero], list = NINE.filter(n => SPEC.weapons[n].hero === hero && (!which.length || which.includes(n)));
    if (!list.length) continue;
    await p.evaluate(n => loadHero(n), hero);
    for (const name of list) {
      await p.evaluate(([m, t]) => poseHero(m, t), [H.move, H.t]);
      const r = await p.evaluate(([u, o]) => holdFile(u, o), [`${HOST}/assets/3d/weapons/${name}.glb`, { hideBone: H.hide }]);
      const [mn, mx] = await p.evaluate(() => heroBox());
      const tgt = [0, (mx[1] + mn[1]) / 2, 0], tall = Math.max(mx[1] - mn[1], mx[0] - mn[0]);
      save(`hand_${hero}_${name}.png`, await p.evaluate(o => shotHero(o), { ...H.cam, target: tgt, dist: tall * 3.4, fov: 22, w: 640, h: 820 }));
      const hc = r.hand; save(`handc_${hero}_${name}.png`, await p.evaluate(o => shotHero(o), { ...H.cam, target: [(hc[0] + r.tip[0]) / 2, (hc[1] + r.tip[1]) / 2, (hc[2] + r.tip[2]) / 2], dist: Math.min(tall * 2.0, Math.max(0.5, Math.hypot(r.tip[0] - hc[0], r.tip[1] - hc[1], r.tip[2] - hc[2]) * 4.5)), fov: 22, w: 640, h: 640 }));
      console.log(hero, name, 'hand', r.hand.map(v => +v.toFixed(3)), 'tip', r.tip.map(v => +v.toFixed(3)));
    }
    await p.evaluate(() => holdFile(null));
  }
  if (errs.length) console.log('page errors', errs.slice(0, 5));
  await b.close();
}

// for a weapon whose spec has "stance": { up, face } (the hero's frame), the grip's turn that makes it stand that way in the
// battle stance -> grips.json (read by build.py). Weapons without it keep the hand's natural closed-fist axes.
async function grips() {
  const { b, p, errs } = await open(); const out = {};
  for (const hero of Object.keys(HEROES)) {
    const list = NINE.filter(n => SPEC.weapons[n].hero === hero && SPEC.weapons[n].stance); if (!list.length) continue;
    await p.evaluate(n => loadHero(n), hero); await p.evaluate(([m, t]) => poseHero(m, t), [HEROES[hero].move, HEROES[hero].t]);
    for (const n of list) { const s = SPEC.weapons[n].stance; out[n] = await p.evaluate(([h, u, f]) => stanceGrip(h, u, f), [`hand_${SPEC.weapons[n].hand || 'R'}`, s.up, s.face]); console.log(n, out[n].map(v => +v.toFixed(4))); }
  }
  fs.writeFileSync(path.join(HERE, 'grips.json'), JSON.stringify(out, null, 1));
  if (errs.length) console.log('page errors', errs.slice(0, 5));
  await b.close();
}

const [cmd, ...rest] = process.argv.slice(2);
({ views: () => views(rest.length ? rest : NINE), hands: () => hands(rest), grips })[cmd]().catch(e => { console.error(e); process.exit(1); });
