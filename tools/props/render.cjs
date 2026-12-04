// Render every prop from the front and at three-quarter, for the kit sheet.
//   node tools/props/render.cjs <out folder> [name ...]
// Serves the repo to headless Chrome through a pretend address (nothing leaves the machine) and saves
// <out>/<name>_front.png and <out>/<name>_34.png.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..'), OUT = path.resolve(process.argv[2] || 'out'), ONLY = process.argv.slice(3);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary' };
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext();
  await ctx.route('http://props.local/**', (r) => { const f = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto('http://props.local/tools/props/render.html'); await p.waitForSelector('body[data-ready="1"]');
  const list = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/3d/props/props.json'), 'utf8')).props.filter((x) => !ONLY.length || ONLY.includes(x.name));
  for (const x of list) {
    for (const [tag, yaw, elev] of [['front', 0, 0.12], ['34', 0.75, 0.38]]) {
      const r = await p.evaluate(([u, y, e]) => window.shot(u, y, e, 480, 480), ['/assets/3d/props/' + x.file, yaw, elev]);
      fs.writeFileSync(path.join(OUT, `${x.name}_${tag}.png`), Buffer.from(r.png.split(',')[1], 'base64'));
    }
    console.log(x.name);
  }
  console.log('errors', JSON.stringify(errs)); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
