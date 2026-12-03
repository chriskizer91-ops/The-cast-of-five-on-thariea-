// The shared character driver (grown from tools/kore-v3/run.cjs). Drives kit/studio.html in headless Chromium (WebGL via SwiftShader).
//   node run.cjs <name> views [hi] [ao]   quick look: the game model from the sheet's three angles -> <name>/out/v_*.png, cmp_v.png
//   node run.cjs <name> fit [part ...]    the fitting step (needs <name>/fitspec.json) -> <name>/measure.json
//   node run.cjs <name> build [quick]     everything: detailed + game model, occlusion, ramps, grade, bake, both GLBs, proofs, manifest
//   node run.cjs <name> checks            renders for the checks (hem lines, earlier versions) then kit/checks.py
// Per character: tools/characters/<name>/config.json (file name, sheet layout, close-up boxes, turned shots, poses) and <name>.js (the builder).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const KIT = __dirname, ROOT = path.resolve(KIT, '../../..');
const NAME = process.argv[2], CMD = process.argv[3] || 'views', ARGS = process.argv.slice(4);
if (!NAME || !fs.existsSync(path.join(KIT, '..', NAME, 'config.json'))) { console.error('usage: node run.cjs <name> views|fit|build|checks'); process.exit(1); }
const CDIR = path.join(KIT, '..', NAME), OUT = path.join(CDIR, 'out'), CFG = JSON.parse(fs.readFileSync(path.join(CDIR, 'config.json'), 'utf8'));
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg' };
const save = (name, durl) => fs.writeFileSync(path.join(OUT, name), Buffer.from(durl.split(',')[1], 'base64'));
const py = (s) => { const o = execSync(`python3 ${s}`, { cwd: KIT, encoding: 'utf8', env: { ...process.env, CHAR: NAME } }); if (o.trim()) console.log(o.trim()); };
const FULL = { x0: -240, x1: 240, y0: 0, y1: 860 };
const HOST = 'http://chars.local';

async function open(viewport = { width: 1000, height: 1000 }) {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport });
  await ctx.route(HOST + '/**', async r => {
    const u = new URL(r.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: 'nf' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
  });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); else if (m.type() === 'log') console.log('  page:', m.text()); });
  await p.goto(`${HOST}/tools/characters/kit/studio.html?c=${NAME}`);
  await p.waitForFunction('window.READY === true', null, { timeout: 120000 }).catch(e => { console.log('page errors', errs); throw e; });
  p.setDefaultTimeout(3600000);
  await p.evaluate(() => init()).catch(e => { console.log('page errors', errs); throw e; });
  return { b, ctx, p, errs };
}
const views3 = async (p, pre, o = {}) => { for (const v of ['front', 'side', 'back']) save(`${pre}_${v}.png`, await p.evaluate(([v, o]) => shotPNG({ ...o, view: v }), [v, { ...FULL, k: 1, ...o }])); };
const partmap = async (p) => {
  await views3(p, 'pm', { scene: 'lo', mode: 4 }); for (const v of ['front', 'side', 'back']) fs.renameSync(path.join(OUT, `pm_${v}.png`), path.join(OUT, `partmap_${v}.png`));
  fs.writeFileSync(path.join(OUT, 'group_ids.json'), JSON.stringify(await p.evaluate(() => groupIds())));
};
const persp = (o, w = 700, h = 1000) => ({ scene: 'glb', persp: { target: CFG.turnTarget || [0, 430, 0], dist: 3600, fov: 15, ...o }, w, h });
module.exports = { open, views3, save, py, OUT, ROOT, CFG, FULL };

async function viewsCmd() {
  const { b, p, errs } = await open();
  const st = await p.evaluate(o => build(o), { hi: ARGS.includes('hi'), chin: !ARGS.includes('nochin'), atlas: false }); console.log(JSON.stringify({ ...st, parts: undefined }));
  console.log(JSON.stringify(st.parts));
  await partmap(p); py(`../${NAME}/ramps.py`); await p.evaluate(() => reloadRamps());
  if (ARGS.includes('ao')) console.log('occlusion', JSON.stringify(await p.evaluate(() => occlusion(48))));
  const sc = ARGS.includes('hi') ? 'hi' : 'lo';
  await p.evaluate(sc => grade({ scene: sc }), sc);
  await views3(p, 'v', { scene: sc, k: 2 }); await views3(p, 'vm', { scene: 'lo', mode: 2 });
  for (const [nm, o] of [['q1', { yaw: 0.7, pitch: 0.1 }], ['q2', { yaw: 2.4, pitch: 0.12 }], ['q3', { yaw: -0.8, pitch: 0.05 }]]) save(`v_${nm}.png`, await p.evaluate(o => shotPNG(o), { ...persp(o), scene: sc }));
  for (const [nm, view, x0, x1, y0, y1] of CFG.close) save(`close_${nm}.png`, await p.evaluate(o => shotPNG(o), { scene: sc, view, x0, x1, y0, y1, k: 3 }));
  console.log('errors', JSON.stringify(errs.slice(0, 5))); await b.close();
  py('cmp.py v');
}

async function fitCmd(which) {
  const spec = JSON.parse(fs.readFileSync(path.join(CDIR, 'fitspec.json'), 'utf8')), mpath = path.join(CDIR, 'measure.json');
  const meas = fs.existsSync(mpath) ? JSON.parse(fs.readFileSync(mpath, 'utf8')) : { fit: null, report: {} };
  const { b, p, errs } = await open();
  for (const part of spec.parts) {
    if (which.length && !which.includes(part.name)) continue;
    const t0 = Date.now(); const r = await p.evaluate(s => fitPart(s), { zones: part.zones, params: part.params, iters: part.iters || 6, only: part.only });
    console.log(part.name, 'outline', r.start, '->', r.end, JSON.stringify(r.vals), r.evals, 'tries', Math.round((Date.now() - t0) / 1000) + 's');
    meas.report[part.name] = { before: r.start, after: r.end, zones: r.per };
    meas.fit = await p.evaluate(() => getP()); fs.writeFileSync(mpath, JSON.stringify(meas, null, 1));
  }
  console.log('errors', JSON.stringify(errs.filter(e => !/404/.test(e)).slice(0, 5))); await b.close();
}

// everything -> assets/3d/characters/<File>.glb and <File>-cutscene.glb, <name>/out/g_* proofs (rendered from the written files)
async function buildCmd(args) {
  const T0 = Date.now(), lap = (s) => console.log(`[${Math.round((Date.now() - T0) / 1000)}s] ${s}`);
  const CH = path.join(ROOT, 'assets/3d/characters'), F = CFG.file;
  const { b, p, errs } = await open();
  const st = await p.evaluate(() => build({ hi: true, chin: true })); lap(`built: game ${st.loGame} (+${st.lo - st.loGame} cut-scene face), detailed ${st.hiGame} (+${st.hi - st.hiGame})`);
  fs.writeFileSync(path.join(OUT, 'counts.json'), JSON.stringify({ ...st, parts: st.parts }, null, 1));
  await partmap(p); py(`../${NAME}/ramps.py`); await p.evaluate(() => reloadRamps()); lap('ramps');
  lap('occlusion ' + JSON.stringify(await p.evaluate(n => occlusion(n), args.includes('quick') ? 32 : 96)));
  await p.evaluate(() => grade({ scene: 'hi' })); lap('graded');
  await views3(p, 'v', { scene: 'hi', k: 2 }); await views3(p, 'vm', { scene: 'lo', mode: 2 });
  lap('bake ' + JSON.stringify(await p.evaluate(() => bake({ size: 4096 }))));
  save('atlas.png', await p.evaluate(() => atlasPNG(2048)));
  fs.mkdirSync(path.join(CH, 'old'), { recursive: true });
  const files = {};
  const CUT = CFG.cutscene !== false;   // a character whose face is shown (Pip) needs no separate cut-scene file
  for (const [name, chin, size] of [[`${F}.glb`, false, 2048], [`${F}-cutscene.glb`, true, 4096]].filter(e => CUT || !e[1])) {
    const r = await p.evaluate(o => exportGLB(o), { chin, size, q: 0.9 });
    fs.writeFileSync(path.join(CH, name), Buffer.from(r.b64, 'base64'));
    files[name] = { tris: r.tris, verts: r.verts, bones: r.bones, kb: Math.round(fs.statSync(path.join(CH, name)).size / 1024) }; lap(name + ' ' + JSON.stringify(files[name]));
  }
  // proofs from the written files
  for (const [name, pre] of [[`${F}.glb`, 'g'], [`${F}-cutscene.glb`, 'gc']].filter(e => CUT || e[1] === 'g')) {
    lap('reload ' + name + ' ' + JSON.stringify(await p.evaluate(u => loadGLB(u), `${HOST}/assets/3d/characters/${name}`)));
    await views3(p, pre, { scene: 'glb', k: 2 });
    if (pre === 'g') {
      await views3(p, 'gm', { scene: 'glb', mode: 2 });
      for (const [nm, o] of [['q1', { yaw: 0.7, pitch: 0.1 }], ['q2', { yaw: 2.4, pitch: 0.12 }], ['q3', { yaw: -0.8, pitch: 0.05 }], ['q4', { yaw: -2.3, pitch: 0.1 }]]) save(`g_${nm}.png`, await p.evaluate(o => shotPNG(o), persp(o)));
      for (const [nm, list, o, hold] of CFG.poses) { await p.evaluate(l => { pose(l.map(([n]) => [n, 0, 0, 0])); return pose(l); }, list);
        if (hold) lap('holds ' + nm + ' ' + await p.evaluate(h => attach({ ...h, url: `${location.origin}/${h.url}` }), hold));
        save(`g_${nm}.png`, await p.evaluate(o => shotPNG(o), persp(o)));
        if (hold) { save(`g_${nm}_close.png`, await p.evaluate(o => shotPNG(o), persp({ ...o, ...(hold.shot || {}) }, 700, 700))); await p.evaluate(() => attach(null)); }
        await p.evaluate(l => pose(l.map(([n]) => [n, 0, 0, 0])), list); }
    } else {
      save('gc_face.png', await p.evaluate(o => shotPNG(o), { scene: 'glb', persp: CFG.faceTurned, w: 700, h: 700 }));
      save('gc_faceF.png', await p.evaluate(o => shotPNG(o), { scene: 'glb', view: 'front', ...CFG.faceBox, k: 4 }));
    }
  }
  await p.evaluate(u => loadGLB(u), `${HOST}/assets/3d/characters/${F}.glb`);
  save('g_faceF.png', await p.evaluate(o => shotPNG(o), { scene: 'glb', view: 'front', ...CFG.faceBox, k: 4 }));
  { const h = await p.evaluate(() => handInfo()); const t = h.wr.map((v, i) => v + h.d[i] * 22);
    for (const [nm, yaw, pitch] of [['handP1', 0.25, 0.05], ['handP2', 1.2, 0.1], ['handP3', -0.5, 0.2]]) save(`g_${nm}.png`, await p.evaluate(([t, yaw, pitch]) => shotPNG({ scene: 'glb', persp: { yaw, pitch, target: t, dist: 520, fov: 15 }, w: 600, h: 600 }), [t, yaw, pitch])); }
  for (const [nm, yaw, pitch] of [['bootP1', 0.7, 0.25], ['bootP2', -0.6, 0.35], ['bootP3', 2.5, 0.25]]) save(`g_${nm}.png`, await p.evaluate(([o, yaw, pitch]) => shotPNG({ scene: 'glb', persp: { ...o, yaw, pitch }, w: 600, h: 600 }), [CFG.bootShot, yaw, pitch]));
  for (const [nm, yaw, pitch] of [['headP1', 0.45, 0.12], ['headP2', -0.9, 0.25], ['headP3', 2.7, 0.2]]) save(`g_${nm}.png`, await p.evaluate(([o, yaw, pitch]) => shotPNG({ scene: 'glb', persp: { ...o, yaw, pitch }, w: 700, h: 600 }), [CFG.headShot, yaw, pitch]));
  if (CFG.tailShot) for (const [nm, yaw, pitch] of [['tailP1', 2.4, 0.15], ['tailP2', -2.2, 0.2], ['tailP3', -1.3, 0.1]]) save(`g_${nm}.png`, await p.evaluate(([o, yaw, pitch]) => shotPNG({ scene: 'glb', persp: { ...o, yaw, pitch }, w: 600, h: 700 }), [CFG.tailShot, yaw, pitch]));
  if (CFG.cutscene === false) for (const [nm, yaw, pitch] of [['faceP1', 0, 0.05], ['faceP2', 0.55, 0.08], ['faceP3', 1.45, 0.05]]) save(`g_${nm}.png`, await p.evaluate(([o, yaw, pitch]) => shotPNG({ scene: 'glb', persp: { ...o, yaw, pitch, dist: 700 }, w: 600, h: 600 }), [CFG.headShot, yaw, pitch]));
  for (const [nm, view, x0, x1, y0, y1] of CFG.close) save(`gclose_${nm}.png`, await p.evaluate(o => shotPNG(o), { scene: 'glb', view, x0, x1, y0, y1, k: 4 }));
  fs.writeFileSync(path.join(OUT, 'files.json'), JSON.stringify(files, null, 1));
  // the viewer's list: triangles of the game file, of the detailed model, and the file size (added at the end if new)
  const mp = path.join(CH, 'manifest.json'), man = JSON.parse(fs.readFileSync(mp, 'utf8'));
  let e = man.find(m => m.name === CFG.name); if (!e) { e = { group: 'characters', name: CFG.name, file: `${F}.glb` }; man.push(e); }
  Object.assign(e, { triangles: files[`${F}.glb`].tris, dense: st.hiGame, kb: files[`${F}.glb`].kb }); fs.writeFileSync(mp, JSON.stringify(man, null, 1));
  console.log('errors', JSON.stringify(errs.filter(e => !/404/.test(e)).slice(0, 5))); await b.close();
  py('cmp.py g'); lap('done');
}

async function checksCmd() {
  const { b, p, errs } = await open();
  await p.evaluate(() => build({ hi: false, chin: false, atlas: false }));
  await views3(p, 'hem', { scene: 'lo', mode: 5 });
  for (const [nm, f] of CFG.versions) {
    if (!fs.existsSync(path.join(ROOT, 'assets/3d/characters', f))) continue;
    console.log(nm, JSON.stringify(await p.evaluate(u => loadGLB(u), `${HOST}/assets/3d/characters/${f}`)));
    await views3(p, `ver_${nm}`, { scene: 'glb', k: 2 }); await views3(p, `ver_${nm}m`, { scene: 'glb', mode: 2 });
  }
  console.log('errors', JSON.stringify(errs.filter(e => !/404/.test(e)).slice(0, 5))); await b.close();
  py('checks.py');
}

if (require.main === module) {
  const run = { views: viewsCmd, fit: () => fitCmd(ARGS), build: () => buildCmd(ARGS), checks: checksCmd }[CMD];
  if (!run) { console.error('unknown command', CMD); process.exit(1); }
  run().catch(e => { console.error(e); process.exit(1); });
}
