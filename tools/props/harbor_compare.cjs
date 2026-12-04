// The harbour from the painting's own camera, at the painting's own size (1672 x 941), with the painted stand-ins
// (before) and with the 3D props (after), and each prop drawn alone (a mask, to crop and to match its colour).
//   node tools/props/harbor_compare.cjs <out folder> [pip | demo]
// With "pip", Pip is left standing where each prop's "pip" test spot is (see tools/props/compare.py); otherwise he is hidden.
// Serves the repo through a pretend address (nothing leaves the machine) and opens the room's source page.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..'), OUT = path.resolve(process.argv[2] || 'out');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.webp': 'image/webp' };
fs.mkdirSync(OUT, { recursive: true });
// with "demo": the props in tools/props/harbor_demo.json, standing on the open stones where the painting shows none
const DEMO = process.argv[3] === 'demo';
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

async function open(b, query) {
  const ctx = await b.newContext({ viewport: { width: 1672, height: 941 }, deviceScaleFactor: 1 });
  await ctx.route('http://room.local/**', (r) => { const f = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } }); });
  const p = await ctx.newPage(); const errs = [];
  if (query === 'demo') await p.addInitScript((d) => { window.__PROPS = d; }, JSON.parse(fs.readFileSync(path.join(__dirname, 'harbor_demo.json'), 'utf8')).props);
  p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://room.local/tools/rooms/harbor-plaza.src.html?fixed=1&keep=1&' + query);
  await p.waitForFunction(() => window.__room || !document.getElementById('err').hidden, null, { timeout: 120000 });
  const err = await p.evaluate(() => document.getElementById('err').hidden ? '' : document.getElementById('err').textContent);
  if (err) throw new Error(err);
  await p.evaluate(() => { const R = window.__room; R.pause(true); R.hero.root.visible = false; R.talk.say('', 0); R.advance(4); });
  return { ctx, p, errs };
}
// the 3D canvas alone (the stick, the button and the words are page elements on top of it, and are left out)
const grab = (T, name) => T.p.evaluate(() => document.getElementById('c').toDataURL('image/png')).then((u) => fs.writeFileSync(path.join(OUT, name), Buffer.from(u.split(',')[1], 'base64')));
const snap = async (T, name) => { await T.p.evaluate(() => window.__room.advance(1 / 30)); await grab(T, name); };

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS });
  const B = await open(b, 'props=0'); await snap(B, 'before.png');
  const pipSpots = DEMO ? JSON.parse(fs.readFileSync(path.join(__dirname, 'harbor_demo.json'), 'utf8')).pip : JSON.parse(fs.readFileSync(path.join(__dirname, 'pip_spots.json'), 'utf8'));
  if (process.argv[3] === 'pip' || DEMO) for (const [k, [x, z, yaw]] of Object.entries(pipSpots)) {
    await B.p.evaluate(([x, z, yaw]) => { const R = window.__room; R.hero.root.visible = true; R.hero.place(x, z, yaw); }, [x, z, yaw]); await snap(B, `pip_before_${k}.png`);
  }
  await B.ctx.close();
  const A = await open(b, DEMO ? 'demo' : 'props=trial'); await snap(A, 'after.png');
  if (process.argv[3] === 'pip' || DEMO) for (const [k, [x, z, yaw]] of Object.entries(pipSpots)) {
    await A.p.evaluate(([x, z, yaw]) => { const R = window.__room; R.hero.root.visible = true; R.hero.place(x, z, yaw); }, [x, z, yaw]); await snap(A, `pip_after_${k}.png`);
  }
  await A.p.evaluate(() => { const R = window.__room; R.hero.root.visible = false; });
  // each prop alone on black, for its mask
  const n = await A.p.evaluate(() => window.__room.props.length);
  const info = [];
  for (let i = 0; i < n; i++) {
    const r = await A.p.evaluate((i) => {
      const R = window.__room, keep = R.scene.children.map((c) => c.visible), bg = R.set.group.children[0];
      R.scene.children.forEach((c) => { c.visible = R.props.some((P) => P.root === c) ? c === R.props[i].root : false; });
      R.scene.background = null; R.renderer.setClearColor(0x000000, 1);
      R.renderer.render(R.scene, R.camera);
      const out = { name: R.props[i].spec.name, replaces: R.props[i].spec.replaces || null, light: R.props[i].light ? R.props[i].light.toArray() : null };
      window.__restore = () => R.scene.children.forEach((c, k) => { c.visible = keep[k]; });
      return out;
    }, i);
    await grab(A, `mask_${i}.png`);
    await A.p.evaluate(() => window.__restore());
    info.push(r);
  }
  fs.writeFileSync(path.join(OUT, 'props.json'), JSON.stringify(info, null, 1));
  console.log('errors', JSON.stringify([...B.errs, ...A.errs]));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
