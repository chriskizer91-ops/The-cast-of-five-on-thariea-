// Kore on a phone-sized screen (412 x 915, the Pixel 7a's width) in the model viewer: node phone.cjs -> docs/kore/v3/Kore_phone.png
//   node phone.cjs file   also opens the one-file download play/kore-viewer.html straight from disk
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../..'), OUT = path.join(__dirname, 'out');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png' };
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route('http://kore.local/**', r => { const f = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  const shots = [];
  const pages = process.argv[2] === 'file' ? [['file://' + path.join(ROOT, 'play/kore-viewer.html') + '?set=characters&still&yaw=0.4', 'disk']] : [['http://kore.local/items-viewer.html?set=characters&still&yaw=0.0', 'a'], ['http://kore.local/items-viewer.html?set=characters&still&yaw=0.6', 'b'], ['http://kore.local/items-viewer.html?set=characters&still&yaw=2.6', 'c']];
  for (const [u, n] of pages) {
    await p.goto(u); await p.waitForSelector('body[data-ready="1"]', { timeout: 300000 }); await p.waitForTimeout(500);
    const f = path.join(OUT, `phone_${n}.png`); await p.screenshot({ path: f }); shots.push(f);
    console.log(n, await p.evaluate(() => [document.getElementById('name').textContent, document.getElementById('nums').textContent]));
  }
  console.log('errors', JSON.stringify(errs)); await b.close();
  if (process.argv[2] !== 'file') execSync(`python3 -c "import sys,cv2,numpy as np; ims=[cv2.imread(f) for f in sys.argv[2:]]; g=np.full((ims[0].shape[0],24,3),255,np.uint8); cv2.imwrite(sys.argv[1], np.hstack([ims[0],g,ims[1],g,ims[2]]))" ${[path.join(ROOT, 'docs/kore/v3/Kore_phone.png'), ...shots].map(x => JSON.stringify(x)).join(' ')}`);
})();
