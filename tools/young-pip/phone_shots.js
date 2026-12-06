// Phone screenshots of the packed viewer (play/young-pip-viewer.html), opened as a plain file with the network switched off, the way
// it opens from a phone's Downloads. Pixel 7a size: 412 x 915 CSS pixels at deviceScaleFactor 2.
// usage: node tools/young-pip/phone_shots.js [outdir]      (default docs/pip/young/phone)
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const root = path.resolve(__dirname, '../..'), out = process.argv[2] || path.join(root, 'docs/pip/young/phone');
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, offline: true });
  const pg = await ctx.newPage(); const errs = []; let net = 0;
  pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  pg.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) net++; });
  await pg.goto('file://' + path.join(root, 'play/young-pip-viewer.html'));
  await pg.waitForFunction(() => window.READY, null, { timeout: 120000 }); await pg.waitForTimeout(800);
  const shot = async (name, fn, wait = 600) => { await pg.evaluate(fn); await pg.waitForTimeout(wait); await pg.screenshot({ path: path.join(out, name + '.png') }); };
  const click = sel => pg.click(sel);
  // eyes open in the stills (he blinks on his own every few seconds)
  await pg.evaluate(() => { for (const k in PIP.pips) PIP.pips[k].userData.forceFace = 'neutral'; });
  await shot('1-after-whole', () => { PIP.cam.yaw = 0; });
  await click('#set [data-v=before]'); await shot('2-before-whole', () => {});
  await click('#zoom [data-v=head]'); await shot('3-before-head', () => { PIP.setZoom('head'); PIP.cam.yaw = .55; });
  await click('#set [data-v=after]'); await shot('4-after-head', () => {});
  await shot('5-after-head-side', () => { PIP.cam.yaw = 1.5708; });
  await shot('6-after-head-back', () => { PIP.cam.yaw = 2.6; });
  await click('#zoom [data-v=body]'); await pg.evaluate(() => { PIP.setZoom('body'); PIP.cam.yaw = .5; });
  await pg.evaluate(() => { for (const k in PIP.pips) PIP.pips[k].userData.forceFace = null; });
  await click('#face'); await click('#face');
  await click('[data-m=attack]'); await pg.waitForFunction(() => PIP.pips.after.userData.actT > .2, null, { timeout: 20000 }); await pg.screenshot({ path: path.join(out, '7-after-attack-face.png') });
  // a drag with a finger turns him
  await pg.mouse.move(200, 500); await pg.mouse.down(); await pg.mouse.move(80, 500, { steps: 8 }); await pg.mouse.up();
  await pg.waitForTimeout(1500); await pg.screenshot({ path: path.join(out, '8-after-dragged.png') });
  const info = await pg.evaluate(() => ({ before: PIP.pips.before.userData.tris, after: PIP.pips.after.userData.tris, yaw: +PIP.cam.yaw.toFixed(2) }));
  console.log(JSON.stringify({ info, errors: errs, networkRequests: net }));
  await b.close();
})();
