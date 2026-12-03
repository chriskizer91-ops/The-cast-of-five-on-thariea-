const { chromium } = require('playwright'); const path = require('path');
const D = __dirname, out = path.join(D, 'out'); require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const pg = await b.newPage({ viewport: { width: 1400, height: 1900 } });
  const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  await pg.goto('file://' + D + '/page.html');
  try { await pg.waitForFunction('window.READY', null, { timeout: 60000 }); } catch (e) { console.log('not ready', errs); await b.close(); return; }
  console.log(JSON.stringify(await pg.evaluate('STATS')), JSON.stringify(await pg.evaluate('[W0, LUTS]')));
  const shots = JSON.parse(process.argv[2] || 'null') || [
    // front view: column = 363 + x; side: column = 860 - z; back: column = 1391.5 - x.  rows: 856 - y
    ['front_hood', { view: 'front', x0: -213, x1: 237, y0: 526, y1: 856 }], ['side_hood', { view: 'side', x0: -160, x1: 190, y0: 526, y1: 856}], ['back_all', { view: 'back', x0: -211.5, x1: 218.5, y0: 96, y1: 856 }],
    ['front_hood_m', { view: 'front', x0: -213, x1: 237, y0: 526, y1: 856, mode: 2, k: 1 }], ['side_hood_m', { view: 'side', x0: -160, x1: 190, y0: 526, y1: 856, mode: 2, k: 1 }], ['back_all_m', { view: 'back', x0: -211.5, x1: 218.5, y0: 96, y1: 856, mode: 2, k: 1 }],
    ['q_hood', { view: 0.6, x0: -225, x1: 225, y0: 526, y1: 856 }], ['q_back', { view: 2.5, x0: -240, x1: 240, y0: 96, y1: 856 }], ['back_tone', { view: 'back', x0: -211.5, x1: 218.5, y0: 96, y1: 856, mode: 1 }],
  ];
  for (const [nm, o] of shots) { const [W, H] = await pg.evaluate(o => shot(o), o); await pg.locator('#cv').screenshot({ path: path.join(out, nm + '.png') }); }
  if (errs.length) console.log(errs.slice(0, 6)); await b.close();
})();
