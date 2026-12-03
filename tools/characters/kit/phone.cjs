// A character on a phone-sized screen (412 x 915, the Pixel 7a's width) in the model viewer.
//   node phone.cjs <name>        -> <docs>/<File>_phone.png (three turns, served like the repo)
//   node phone.cjs <name> file   also opens the one-file download play/characters-viewer.html straight from disk
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..'), NAME = process.argv[2], CDIR = path.join(__dirname, '..', NAME), OUT = path.join(CDIR, 'out');
const CFG = JSON.parse(fs.readFileSync(path.join(CDIR, 'config.json'), 'utf8')), I = CFG.viewerIndex ?? 0;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png' };
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route('http://chars.local/**', r => { const f = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  const shots = [], file = process.argv[3] === 'file';
  const pages = file ? [['file://' + path.join(ROOT, 'play/characters-viewer.html') + `?set=characters&still&yaw=0.4&i=${I}`, 'disk']]
    : [0.0, 0.6, 2.6].map((y, k) => [`http://chars.local/items-viewer.html?set=characters&still&yaw=${y}&i=${I}`, 'abc'[k]]);
  for (const [u, n] of pages) {
    await p.goto(u); await p.waitForSelector('body[data-ready="1"]', { timeout: 300000 }); await p.waitForTimeout(500);
    const f = path.join(OUT, `phone_${n}.png`); await p.screenshot({ path: f }); shots.push(f);
    console.log(n, await p.evaluate(() => [document.getElementById('name').textContent, document.getElementById('nums').textContent]));
  }
  console.log('errors', JSON.stringify(errs)); await b.close();
  if (!file) execSync(`python3 -c "import sys,cv2,numpy as np; ims=[cv2.imread(f) for f in sys.argv[2:]]; g=np.full((ims[0].shape[0],24,3),255,np.uint8); cv2.imwrite(sys.argv[1], np.hstack([ims[0],g,ims[1],g,ims[2]]))" ${[path.join(ROOT, CFG.docs, `${CFG.file}_phone.png`), ...shots].map(x => JSON.stringify(x)).join(' ')}`);
})();
