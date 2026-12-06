// Render young Pip from many angles with the test bench (render.html). Needs the repo served on 127.0.0.1:8771
// (python3 -m http.server 8771 --bind 127.0.0.1 from the repo root).
// usage: node tools/young-pip/shoot.js <set: original|touched|any label> <outdir> <jobs.json> [dir]
//   jobs.json: [{ "name": "front", "view": {yaw, pitch, dist, ty, fov, tx, tz}, "pose": {...}, "w": 520, "h": 560, "mask": true }]
//   writes <outdir>/<set>_<name>.png (and <set>_<name>_m.png on a green background when mask is set, for outlines)
const { chromium } = require('playwright');
const fs = require('fs');
const [set, outdir, jobsPath, dir] = process.argv.slice(2);   // optional dir: a test folder (relative to render.html)
const jobs = JSON.parse(fs.readFileSync(jobsPath, 'utf8'));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = []; const pages = {};
  const getPage = async (w, h) => {
    const k = w + 'x' + h; if (pages[k]) return pages[k];
    const pg = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await pg.goto(`http://127.0.0.1:8771/tools/young-pip/render.html?set=${set}&w=${w}&h=${h}` + (dir ? '&dir=' + dir : ''));
    await pg.waitForFunction('window.READY === true', null, { timeout: 60000 });
    return (pages[k] = pg);
  };
  let tris = null;
  for (const j of jobs) {
    const pg = await getPage(j.w || 520, j.h || 560);
    await pg.evaluate(j => { R.bg(0xe3bf95); R.pose(j.pose || {}); R.wire(!!j.wire); R.view(Object.assign({ yaw: 0, pitch: 0, dist: 18, ty: 1.45, tx: 0, tz: 0, fov: 12 }, j.view || {})); }, j);
    await pg.locator('#cv').screenshot({ path: `${outdir}/${set}_${j.name}.png` });
    if (j.mask) { await pg.evaluate(() => R.bg(0x00ff00)); await pg.locator('#cv').screenshot({ path: `${outdir}/${set}_${j.name}_m.png` }); }
    if (!tris) tris = await pg.evaluate(() => R.tris());
  }
  console.log(JSON.stringify({ set, tris, errors: errs }));
  await b.close();
})();
