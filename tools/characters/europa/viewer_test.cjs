// Opens play/europa-viewer.html straight from disk on a phone-sized screen, as a downloaded file would be opened,
// with the page's address tools made to fail the way they do on Android (a content:// address: replaceState and pushState throw).
// Shows both forms and writes docs/europa/v1/Europa_viewer_phone.png.   node tools/characters/europa/viewer_test.cjs
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..'), OUT = path.join(__dirname, 'out');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { for (const k of ['replaceState', 'pushState']) history[k] = () => { throw new DOMException('content:// address', 'SecurityError'); }; });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const shots = [];
  for (const [i, yaw] of [[0, 0.4], [1, 0.4], [1, 2.6]]) {
    await p.goto('file://' + path.join(ROOT, 'play/europa-viewer.html') + `?still&yaw=${yaw}&i=${i}`);
    await p.waitForSelector('body[data-ready="1"]', { timeout: 300000 }); await p.waitForTimeout(500);
    const f = path.join(OUT, `viewer_${i}_${yaw}.png`); await p.screenshot({ path: f }); shots.push(f);
    console.log(i, await p.evaluate(() => [document.getElementById('name').textContent, document.getElementById('nums').textContent, document.getElementById('count').textContent]));
  }
  // the next button moves between the two forms without touching the address
  await p.click('#next'); await p.waitForTimeout(1500);
  console.log('after next:', await p.evaluate(() => document.getElementById('name').textContent));
  console.log('errors', JSON.stringify(errs)); await b.close();
  const dst = path.join(ROOT, 'docs/europa/v1/Europa_viewer_phone.png');
  execSync(`python3 -c "import sys,cv2,numpy as np; ims=[cv2.imread(f) for f in sys.argv[2:]]; g=np.full((ims[0].shape[0],24,3),255,np.uint8); cv2.imwrite(sys.argv[1], np.hstack([ims[0],g,ims[1],g,ims[2]]))" ${[dst, ...shots].map(x => JSON.stringify(x)).join(' ')}`);
  if (errs.length) process.exitCode = 1;
})();
