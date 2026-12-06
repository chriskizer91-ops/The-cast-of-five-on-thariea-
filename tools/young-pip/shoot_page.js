// Screenshot one page of this repo (served on http://127.0.0.1:8771) once it sets window.READY.
// usage: node tools/young-pip/shoot_page.js <path from the repo root> <out.png> [width] [height]
// Prints window.INFO / window.ERR and any page errors.
const { chromium } = require('playwright');
(async () => {
  const [path, out, w = 900, h = 600] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2 }); const errs = [];
  pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.goto('http://127.0.0.1:8771/' + path); await pg.waitForFunction(() => window.READY, null, { timeout: 120000 });
  await pg.waitForTimeout(500);
  console.log(JSON.stringify({ info: await pg.evaluate(() => window.INFO), err: await pg.evaluate(() => window.ERR), errors: errs }));
  await pg.screenshot({ path: out }); await b.close();
})();
