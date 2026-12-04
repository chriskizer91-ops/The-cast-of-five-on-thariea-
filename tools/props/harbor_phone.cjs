// The harbour on a pretend Pixel 7a (412 x 915), with Pip standing among the props: the painted cut-outs (as the room
// is), the 3D trial (each prop on its painted twin), and the open-stones test (tools/props/harbor_demo.json).
//   node tools/props/harbor_phone.cjs <out folder>
// Opens the room's source page through a pretend address (nothing leaves the machine); history.replaceState throws, as
// on Android.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..'), OUT = path.resolve(process.argv[2] || 'out');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.webp': 'image/webp' };
fs.mkdirSync(OUT, { recursive: true });
const SPOTS = { left: [-3.15, -3.5, 0.5], stairs: [5.6, -7.2, -0.6], open: [-0.3, -6.5, 0.2] };
const SHOTS = [['cutouts', 'props=0', ['left', 'stairs']], ['3d', 'props=trial', ['left', 'stairs']], ['open-stones', 'demo', ['open']]];
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [];
  for (const [tag, query, spots] of SHOTS) {
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
    await ctx.route('http://room.local/**', (r) => { const f = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } }); });
    const p = await ctx.newPage();
    await p.addInitScript(() => { history.replaceState = () => { throw new Error('no replaceState here'); }; });
    if (query === 'demo') await p.addInitScript((d) => { window.__PROPS = d; }, JSON.parse(fs.readFileSync(path.join(__dirname, 'harbor_demo.json'), 'utf8')).props);
    p.on('pageerror', (e) => errs.push(tag + ': ' + e)); p.on('console', (m) => { if (m.type() === 'error') errs.push(tag + ': ' + m.text()); });
    await p.goto('http://room.local/tools/rooms/harbor-plaza.src.html?fixed=1&' + query);
    await p.waitForFunction(() => window.__room || !document.getElementById('err').hidden, null, { timeout: 120000 });
    await p.evaluate(() => window.__room.pause(true));
    for (const s of spots) {
      await p.evaluate(([x, z, yaw]) => { const R = window.__room; R.hero.place(x, z, yaw); const t = R.pc.toPx(R.hero.root.position.clone().setY(0.9)); R.follow.snap(t.u, t.v); R.advance(3.5); }, SPOTS[s]);
      await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(OUT, `phone-${s}-${tag}.png`) });
      console.log(tag, s);
    }
    await ctx.close();
  }
  console.log('errors', JSON.stringify(errs));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
