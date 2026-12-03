// Opens play/callisto-viewer.html straight from disk on a Pixel 7a-sized screen (412 x 915), as a download would be opened:
// the witch, then the hare by tapping its chip, then ?form=hare. Writes docs/callisto/v1/Callisto_viewer_phone.png.
//   node tools/characters/callisto/viewer_test.cjs
const { chromium } = require(require.resolve('playwright', { paths: [require('path').join(__dirname, '../kit')] }));
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..'), F = 'file://' + path.join(ROOT, 'play/callisto-viewer.html'), OUT = path.join(__dirname, 'out');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const shots = [], info = async () => p.evaluate(() => [document.getElementById('name').textContent, document.getElementById('nums').textContent, location.search]);
  await p.goto(F + '?still&yaw=0.4'); await p.waitForSelector('body[data-ready="1"]', { timeout: 300000 }); await p.waitForTimeout(400);
  shots.push(path.join(OUT, 'viewer_witch.png')); await p.screenshot({ path: shots[0] }); console.log('witch', await info());
  await p.evaluate(() => { delete document.body.dataset.ready; }); await p.tap('button[data-g="hare"]');
  await p.waitForSelector('body[data-ready="1"]', { timeout: 300000 }); await p.waitForTimeout(400);
  shots.push(path.join(OUT, 'viewer_hare_tap.png')); await p.screenshot({ path: shots[1] }); console.log('tapped hare', await info());
  await p.goto(F + '?still&yaw=2.6&form=hare'); await p.waitForSelector('body[data-ready="1"]', { timeout: 300000 }); await p.waitForTimeout(400);
  shots.push(path.join(OUT, 'viewer_hare_back.png')); await p.screenshot({ path: shots[2] }); console.log('?form=hare', await info());
  console.log('errors', JSON.stringify(errs)); await b.close();
  const dst = path.join(ROOT, 'docs/callisto/v1/Callisto_viewer_phone.png');
  execSync(`python3 -c "import sys,cv2,numpy as np; ims=[cv2.imread(f) for f in sys.argv[2:]]; g=np.full((ims[0].shape[0],24,3),255,np.uint8); cv2.imwrite(sys.argv[1], np.hstack([ims[0],g,ims[1],g,ims[2]]))" ${[dst, ...shots].map(x => JSON.stringify(x)).join(' ')}`);
  if (errs.length) process.exit(1);
})();
