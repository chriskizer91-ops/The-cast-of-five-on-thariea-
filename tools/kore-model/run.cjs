// Drives the studio page in headless Chromium (WebGL through SwiftShader).
//   node run.cjs preview [ao] [bake] [clay]   quick look: three lit views (+ AO, + the detailed-model bake, + clay views)
//   node run.cjs build [chin]       full build: detailed model baked onto the game model (normals, facet tones), AO, writes assets/3d/characters/Kore.glb, then renders the
//                                   proof views from the GLB as loaded back by three.js' GLTFLoader
// Files are served straight from the repo through a request route (no server needed).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const HERE = __dirname, ROOT = path.resolve(HERE, '../..'), OUT = path.join(HERE, 'out');
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg' };
const save = (name, durl) => fs.writeFileSync(path.join(OUT, name), Buffer.from(durl.split(',')[1], 'base64'));

(async () => {
  const cmd = process.argv[2] || 'preview', chin = process.argv.includes('chin');
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 900, height: 900 } });
  await ctx.route('http://kore.local/**', async r => {
    const u = new URL(r.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: 'nf' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
  });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  await p.goto('http://kore.local/tools/kore-model/studio.html');
  await p.waitForFunction('window.READY === true', null, { timeout: 120000 }).catch(e => { console.log('page errors', errs); throw e; });
  p.setDefaultTimeout(1200000);
  if (cmd === 'preview') {
    const st = await p.evaluate(o => build(o), { ao: process.argv.includes('ao'), bake: process.argv.includes('bake'), chin });
    console.log(JSON.stringify(st));
    for (const v of ['front', 'side', 'back']) { save(`p_${v}.png`, await p.evaluate(([v]) => shot(v, 'lit'), [v])); save(`p_${v}_mask.png`, await p.evaluate(([v]) => shot(v, 'mask'), [v])); }
    if (process.argv.includes('ao')) for (const v of ['front', 'back']) save(`p_${v}_ao.png`, await p.evaluate(([v]) => shot(v, 'ao'), [v]));
    if (process.argv.includes('clay')) for (const v of ['front', 'side', 'back']) save(`p_${v}_clay.png`, await p.evaluate(([v]) => shot(v, 'clay'), [v]));
    save('p_close.png', await p.evaluate(() => persp({ yaw: 0.45, target: [0, 735, 0], dist: 900, fov: 22, lift: 40 })));
    save('atlas.png', await p.evaluate(() => atlasPNG()));
    if (st.bake) save('normal.png', await p.evaluate(() => normalPNG()));
  } else if (cmd === 'build') {
    const st = await p.evaluate(o => build(o), { ao: true, bake: true, chin, ndir: 192 });
    console.log('built', JSON.stringify(st));
    save('atlas.png', await p.evaluate(() => atlasPNG())); save('normal.png', await p.evaluate(() => normalPNG()));
    for (const v of ['front', 'back']) save(`hi_${v}_clay.png`, await p.evaluate(([v]) => shotHi(v), [v]));
    const glb = Buffer.from(await p.evaluate(() => exportGLB(0.9)), 'base64');
    const dst = path.join(ROOT, 'assets/3d/characters/Kore.glb'); fs.writeFileSync(dst, glb);
    console.log('wrote', dst, Math.round(glb.length / 1024), 'KB');
    const back = await p.evaluate(() => loadGLB('http://kore.local/assets/3d/characters/Kore.glb'));
    console.log('loaded back', JSON.stringify(back));
    fs.writeFileSync(path.join(OUT, 'stats.json'), JSON.stringify({ ...st, kb: Math.round(glb.length / 1024), glbTris: back.tris }, null, 1));
    for (const v of ['front', 'side', 'back']) for (const m of ['lit', 'mask']) save(`g_${v}_${m}.png`, await p.evaluate(([v, m]) => shot(v, m, { glb: true }), [v, m]));
    for (const v of ['front', 'side', 'back']) save(`g_${v}_viewer.png`, await p.evaluate(([v]) => shot(v, 'lit', { glb: true, light: 'viewer', bg: '#1d1626' }), [v]));
    save('g_close.png', await p.evaluate(() => persp({ glb: true, yaw: 0.5, target: [0, 735, -10], dist: 1250, fov: 18, lift: 120, w: 1000, h: 800 })));
    save('g_close_front.png', await p.evaluate(() => persp({ glb: true, yaw: 0.0, target: [0, 740, 0], dist: 1250, fov: 18, lift: 60, w: 1000, h: 800 })));
    // the old model (v1) from the same camera and light, for the old / new / art sheet
    await p.evaluate(() => loadGLB('http://kore.local/assets/3d/characters/old/Kore-v1.glb'));
    save('old_front.png', await p.evaluate(() => shot('front', 'lit', { glb: true })));
    // the character list: Kore's numbers (game triangles, detailed-model triangles, file size)
    const mf = path.join(ROOT, 'assets/3d/characters/manifest.json'), list = JSON.parse(fs.readFileSync(mf, 'utf8'));
    const e = list.find(m => m.name === 'Kore'); e.triangles = back.tris; e.dense = st.hiTris; e.kb = Math.round(glb.length / 1024);
    fs.writeFileSync(mf, JSON.stringify(list, null, 1));
    // the phone view: the character viewer at 412 x 915
    const ph = await ctx.newPage(); await ph.setViewportSize({ width: 412, height: 915 });
    ph.on('pageerror', e => errs.push(String(e)));
    await ph.goto('http://kore.local/items-viewer.html?set=characters&still&yaw=0.45&i=' + list.filter(m => m.group === 'characters').findIndex(m => m.name === 'Kore'));
    await ph.waitForFunction('document.body.dataset.ready === "1"', null, { timeout: 300000 }); await ph.waitForTimeout(500);
    await ph.screenshot({ path: path.join(OUT, 'phone.png') });
  }
  console.log('errors', JSON.stringify(errs.filter(e => !/GPU stall|swiftshader|WebGL/i.test(e)).slice(0, 8)));
  await b.close();
})();
