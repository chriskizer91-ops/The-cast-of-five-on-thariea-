const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
const D = __dirname, out = path.join(D, 'out');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const pg = await b.newPage({ viewport: { width: 1400, height: 1900 } }); const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.goto('file://' + D + '/page.html'); await pg.waitForFunction('window.READY', null, { timeout: 60000 });
  console.log(JSON.stringify(await pg.evaluate('bakeDemo(2, 5)')));
  const box = { x0: -200, x1: 200, y0: 340, y1: 560, k: 3 };
  for (const w of ['hi', 'lo']) for (const [nm, view] of [['back', 'back'], ['q', 2.45]]) { await pg.evaluate(([w, o]) => shotBake(w, o), [w, { ...box, view }]); await pg.locator('#cv').screenshot({ path: path.join(out, `bake_${w}_${nm}.png`) }); }
  const url = await pg.evaluate('atlasPNG()'); fs.writeFileSync(path.join(out, 'bake_atlas.png'), Buffer.from(url.split(',')[1], 'base64'));
  if (errs.length) console.log(errs.slice(0, 5)); await b.close();
})();
