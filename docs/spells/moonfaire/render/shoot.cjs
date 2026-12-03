const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const S = __dirname, OUT = process.argv[2], JOBS = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  for (const j of JOBS) {
    const pg = await b.newPage({ viewport: { width: 640, height: 560 } }); const errs = [];
    pg.on('pageerror', (e) => errs.push(String(e))); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await pg.goto('file://' + S + '/look.html'); await pg.waitForFunction('window.__ready', null, { timeout: 300000 });
    const t0 = Date.now();
    if (j.info) { const r = await pg.evaluate('info()'); fs.writeFileSync(path.join(S, 'info.json'), JSON.stringify(r, null, 1)); console.log('info written'); }
    else { const r = await pg.evaluate(([w, m, t, c, l]) => run(w, m, t, c, l), [j.who, j.move, j.times, j.cam, j.label]);
      fs.writeFileSync(path.join(OUT, j.file), Buffer.from(r.png.split(',')[1], 'base64')); console.log(j.file, 'dur', r.dur, 'tris', r.tris, ((Date.now() - t0) / 1000).toFixed(0) + 's'); }
    if (errs.length) console.log('errors:', errs.slice(0, 5));
    await pg.close();
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
