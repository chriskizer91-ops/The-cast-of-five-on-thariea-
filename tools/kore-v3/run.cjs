// Drives the studio page in headless Chromium (WebGL through SwiftShader). Files are served straight from the repo.
//   node run.cjs views            quick look: the game model from the sheet's three angles (painted, graded on the game model) -> out/v_*.png
//   node run.cjs fit [part ...]   the fitting step: nudge each part's numbers until its outline overlap stops improving -> measure.json
//   node run.cjs build            everything: detailed + game model, occlusion, part ramps, grade, bake, GLBs, proofs
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const HERE = __dirname, ROOT = path.resolve(HERE, '../..'), OUT = path.join(HERE, 'out');
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg' };
const save = (name, durl) => fs.writeFileSync(path.join(OUT, name), Buffer.from(durl.split(',')[1], 'base64'));
const py = (s) => { const o = execSync(`python3 ${s}`, { cwd: HERE, encoding: 'utf8' }); if (o.trim()) console.log(o.trim()); };
const FULL = { x0: -240, x1: 240, y0: 0, y1: 860 };
exports.FULL = FULL;

async function open(viewport = { width: 1000, height: 1000 }) {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport });
  await ctx.route('http://kore.local/**', async r => {
    const u = new URL(r.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: 'nf' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
  });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); else if (m.type() === 'log') console.log('  page:', m.text()); });
  await p.goto('http://kore.local/tools/kore-v3/studio.html');
  await p.waitForFunction('window.READY === true', null, { timeout: 120000 }).catch(e => { console.log('page errors', errs); throw e; });
  p.setDefaultTimeout(3600000);
  await p.evaluate(() => init());
  return { b, ctx, p, errs };
}
exports.open = open;
const views3 = async (p, pre, o = {}) => { for (const v of ['front', 'side', 'back']) { save(`${pre}_${v}.png`, await p.evaluate(([v, o]) => shotPNG({ ...o, view: v }), [v, { ...FULL, k: 1, ...o }])); } };
exports.views3 = views3; exports.save = save; exports.py = py; exports.OUT = OUT; exports.ROOT = ROOT;

async function main() {
  const cmd = process.argv[2] || 'views', args = process.argv.slice(3);
  if (cmd === 'views') {
    const { b, p, errs } = await open();
    const st = await p.evaluate(o => build(o), { hi: args.includes('hi'), chin: !args.includes('nochin'), atlas: false }); console.log(JSON.stringify({ ...st, parts: undefined }));
    console.log(JSON.stringify(st.parts));
    if (args.includes('ao')) console.log('occlusion', JSON.stringify(await p.evaluate(() => occlusion(64))));
    const sc = args.includes('hi') ? 'hi' : 'lo';
    console.log('grade', JSON.stringify(await p.evaluate(sc => grade({ scene: sc }), sc)));
    await views3(p, 'v', { scene: sc, k: 2 }); await views3(p, 'vm', { scene: 'lo', mode: 2 });
    await views3(p, 'pm', { scene: 'lo', mode: 4 });
    fs.writeFileSync(path.join(OUT, 'group_ids.json'), JSON.stringify(await p.evaluate(() => groupIds())));
    for (const [nm, o] of [['q1', { yaw: 0.7, pitch: 0.1 }], ['q2', { yaw: 2.4, pitch: 0.12 }], ['q3', { yaw: -0.8, pitch: 0.05 }]]) save(`v_${nm}.png`, await p.evaluate(([o, sc]) => shotPNG({ scene: sc, persp: { ...o, target: [0, 430, 0], dist: 3600, fov: 15 }, w: 700, h: 1000 }), [o, sc]));
    console.log('errors', JSON.stringify(errs.slice(0, 5))); await b.close();
    for (const v of ['front', 'side', 'back']) fs.renameSync(path.join(OUT, `pm_${v}.png`), path.join(OUT, `partmap_${v}.png`));
    py('cmp.py v');
  }
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });

// the fitting step
async function fitCmd(which) {
  const spec = JSON.parse(fs.readFileSync(path.join(HERE, 'fitspec.json'), 'utf8')), mpath = path.join(HERE, 'measure.json');
  const meas = fs.existsSync(mpath) ? JSON.parse(fs.readFileSync(mpath, 'utf8')) : { fit: null, report: {} };
  const { b, p, errs } = await open();
  for (const part of spec.parts) {
    if (which.length && !which.includes(part.name)) continue;
    let params = part.params;
    if (part.tierParams) { params = []; for (let i = 0; i < 5; i++) for (const [k, st, lo, hi] of part.tierParams) params.push([`tiers.${i}.${k}`, st, lo, hi]); }
    const t0 = Date.now(); const r = await p.evaluate(s => fitPart(s), { zones: part.zones, params, iters: part.iters || 6 });
    console.log(part.name, 'outline', r.start, '->', r.end, r.per, r.evals, 'tries', Math.round((Date.now() - t0) / 1000) + 's');
    meas.report[part.name] = { before: r.start, after: r.end, zones: r.per };
    meas.fit = await p.evaluate(() => getP()); fs.writeFileSync(mpath, JSON.stringify(meas, null, 1));
  }
  console.log('errors', JSON.stringify(errs.filter(e => !/404/.test(e)).slice(0, 5))); await b.close();
}
if (require.main === module && process.argv[2] === 'fit') fitCmd(process.argv.slice(3)).catch(e => { console.error(e); process.exit(1); });

// close-ups beside the art: node run.cjs close [hi] [ao]
const CLOSE = [['hood', 'front', -115, 115, 585, 800], ['hoodS', 'side', -110, 120, 585, 800], ['handF', 'front', 135, 215, 320, 440], ['handS', 'side', -30, 70, 320, 440], ['handB', 'back', 135, 215, 320, 440], ['boot', 'front', 15, 135, 0, 150], ['bootS', 'side', -50, 120, 0, 150], ['bootsF', 'front', -135, 135, -6, 164], ['bootsS', 'side', -130, 130, -6, 164], ['bootsB', 'back', -135, 135, -6, 164], ['chest', 'front', -100, 100, 420, 610], ['face', 'front', -42, 42, 606, 690]];
async function closeCmd(args) {
  const { b, p, errs } = await open(); const hi = args.includes('hi');
  console.log(JSON.stringify(await p.evaluate(o => { const s = build(o); return { lo: s.lo, hi: s.hi }; }, { hi, chin: !args.includes('nochin'), atlas: false })));
  if (args.includes('ao')) console.log('occlusion', JSON.stringify(await p.evaluate(() => occlusion(64))));
  await p.evaluate(sc => grade({ scene: sc }), hi ? 'hi' : 'lo');
  for (const [nm, view, x0, x1, y0, y1] of CLOSE) save(`close_${nm}.png`, await p.evaluate(o => shotPNG(o), { scene: hi ? 'hi' : 'lo', view, x0, x1, y0, y1, k: 4 }));
  await b.close(); py('closes.py');
}
if (require.main === module && process.argv[2] === 'close') closeCmd(process.argv.slice(3)).catch(e => { console.error(e); process.exit(1); });

// everything: node run.cjs build  -> assets/3d/characters/Kore.glb, Kore-cutscene.glb, out/g_* proofs (rendered from the written files)
async function buildCmd(args) {
  const T0 = Date.now(), lap = (s) => console.log(`[${Math.round((Date.now() - T0) / 1000)}s] ${s}`);
  const CH = path.join(ROOT, 'assets/3d/characters');
  const { b, p, errs } = await open();
  const st = await p.evaluate(() => build({ hi: true, chin: true })); lap(`built: game ${st.loGame} (+${st.lo - st.loGame} cut-scene face), detailed ${st.hiGame} (+${st.hi - st.hiGame})`);
  fs.writeFileSync(path.join(OUT, 'counts.json'), JSON.stringify({ ...st, parts: st.parts }, null, 1));
  // the part map, for reading each part's colours from the art
  await views3(p, 'pm', { scene: 'lo', mode: 4 }); for (const v of ['front', 'side', 'back']) fs.renameSync(path.join(OUT, `pm_${v}.png`), path.join(OUT, `partmap_${v}.png`));
  fs.writeFileSync(path.join(OUT, 'group_ids.json'), JSON.stringify(await p.evaluate(() => groupIds())));
  py('ramps_v3.py'); await p.evaluate(() => reloadRamps()); lap('ramps');
  lap('occlusion ' + JSON.stringify(await p.evaluate(n => occlusion(n), args.includes('quick') ? 32 : 96)));
  await p.evaluate(() => grade({ scene: 'hi' })); lap('graded');
  await views3(p, 'v', { scene: 'hi', k: 2 }); await views3(p, 'vm', { scene: 'lo', mode: 2 });
  lap('bake ' + JSON.stringify(await p.evaluate(() => bake({ size: 4096 }))));
  save('atlas.png', await p.evaluate(() => atlasPNG(2048)));
  if (!fs.existsSync(path.join(CH, 'old/Kore-v3.glb'))) fs.copyFileSync(path.join(CH, 'Kore.glb'), path.join(CH, 'old/Kore-v3.glb'));   // keep the last version before writing the new one
  const files = {};
  for (const [name, chin, size] of [['Kore.glb', false, 2048], ['Kore-cutscene.glb', true, 4096]]) {
    const r = await p.evaluate(o => exportGLB(o), { chin, size, q: 0.9 });
    fs.writeFileSync(path.join(CH, name), Buffer.from(r.b64, 'base64'));
    files[name] = { tris: r.tris, verts: r.verts, bones: r.bones, kb: Math.round(fs.statSync(path.join(CH, name)).size / 1024) }; lap(name + ' ' + JSON.stringify(files[name]));
  }
  // proofs from the written files
  for (const [name, pre] of [['Kore.glb', 'g'], ['Kore-cutscene.glb', 'gc']]) {
    lap('reload ' + name + ' ' + JSON.stringify(await p.evaluate(u => loadGLB(u), `http://kore.local/assets/3d/characters/${name}`)));
    await views3(p, pre, { scene: 'glb', k: 2 });
    if (pre === 'g') {
      await views3(p, 'gm', { scene: 'glb', mode: 2 });
      for (const [nm, o] of [['q1', { yaw: 0.7, pitch: 0.1 }], ['q2', { yaw: 2.4, pitch: 0.12 }], ['q3', { yaw: -0.8, pitch: 0.05 }], ['q4', { yaw: -2.3, pitch: 0.1 }]]) save(`g_${nm}.png`, await p.evaluate(o => shotPNG({ scene: 'glb', persp: { ...o, target: [0, 430, 0], dist: 3600, fov: 15 }, w: 700, h: 1000 }), o));
      // the rig: arms raised, head turned, cape swung
      await p.evaluate(() => pose([['upperArm_L', 0, 0, 0.9], ['upperArm_R', 0, 0, -0.9], ['lowerArm_L', 0, 0, 0.5], ['head', 0, 0.5, 0], ['capeA_back', -0.12, 0, 0], ['capeB_back', -0.14, 0, 0], ['capeC_back', -0.16, 0, 0], ['capeD_back', -0.18, 0, 0], ['capeE_back', -0.2, 0, 0], ['capeE_side_L', 0, 0, 0.15], ['thigh_R', -0.5, 0, 0], ['shin_R', 0.6, 0, 0]]));
      for (const [nm, o] of [['pose1', { yaw: 0.5, pitch: 0.1 }], ['pose2', { yaw: 2.6, pitch: 0.1 }]]) save(`g_${nm}.png`, await p.evaluate(o => shotPNG({ scene: 'glb', persp: { ...o, target: [0, 430, 0], dist: 3600, fov: 15 }, w: 700, h: 1000 }), o));
    } else {
      save('gc_face.png', await p.evaluate(() => shotPNG({ scene: 'glb', persp: { yaw: 0.12, pitch: -0.05, target: [0, 650, 40], dist: 900, fov: 15 }, w: 700, h: 700 })));
      save('gc_faceF.png', await p.evaluate(() => shotPNG({ scene: 'glb', view: 'front', x0: -110, x1: 110, y0: 580, y1: 800, k: 4 })));
    }
  }
  save('g_faceF.png', await (async () => { await p.evaluate(u => loadGLB(u), 'http://kore.local/assets/3d/characters/Kore.glb'); return p.evaluate(() => shotPNG({ scene: 'glb', view: 'front', x0: -110, x1: 110, y0: 580, y1: 800, k: 4 })); })());
  { const h = await p.evaluate(() => handInfo()); const t = h.wr.map((v, i) => v + h.d[i] * 22);
    for (const [nm, yaw, pitch] of [['handP1', 0.25, 0.05], ['handP2', 1.2, 0.1], ['handP3', -0.5, 0.2]]) save(`g_${nm}.png`, await p.evaluate(([t, yaw, pitch]) => shotPNG({ scene: 'glb', persp: { yaw, pitch, target: t, dist: 520, fov: 15 }, w: 600, h: 600 }), [t, yaw, pitch])); }
  for (const [nm, yaw, pitch] of [['bootP1', 0.7, 0.25], ['bootP2', -0.6, 0.35], ['bootP3', 2.5, 0.25]]) save(`g_${nm}.png`, await p.evaluate(([yaw, pitch]) => shotPNG({ scene: 'glb', persp: { yaw, pitch, target: [60, 70, 30], dist: 900, fov: 15 }, w: 600, h: 600 }), [yaw, pitch]));
  for (const [nm, yaw, pitch] of [['hoodP1', 0.45, 0.12], ['hoodP2', -0.9, 0.25], ['hoodP3', 2.7, 0.2]]) save(`g_${nm}.png`, await p.evaluate(([yaw, pitch]) => shotPNG({ scene: 'glb', persp: { yaw, pitch, target: [0, 735, -5], dist: 1300, fov: 15 }, w: 700, h: 600 }), [yaw, pitch]));
  for (const [nm, view, x0, x1, y0, y1] of CLOSE) save(`gclose_${nm}.png`, await p.evaluate(o => shotPNG(o), { scene: 'glb', view, x0, x1, y0, y1, k: 4 }));
  fs.writeFileSync(path.join(OUT, 'files.json'), JSON.stringify(files, null, 1));
  // the viewer's list: triangles of the game file, of the detailed model, and the file size
  const mp = path.join(CH, 'manifest.json'), man = JSON.parse(fs.readFileSync(mp, 'utf8')), e = man.find(m => m.name === 'Kore');
  Object.assign(e, { triangles: files['Kore.glb'].tris, dense: st.hiGame, kb: files['Kore.glb'].kb }); fs.writeFileSync(mp, JSON.stringify(man, null, 1));
  console.log('errors', JSON.stringify(errs.filter(e => !/404/.test(e)).slice(0, 5))); await b.close();
  py('cmp.py g'); lap('done');
}
if (require.main === module && process.argv[2] === 'build') buildCmd(process.argv.slice(3)).catch(e => { console.error(e); process.exit(1); });

// the checks: node run.cjs checks -> renders of v1, v2, v3, v4 (from their files) and the model's hem lines, then checks.py
async function checksCmd() {
  const { b, p, errs } = await open();
  await p.evaluate(() => build({ hi: false, chin: false, atlas: false }));
  await views3(p, 'hem', { scene: 'lo', mode: 5 });
  for (const [nm, f] of [['v1', 'old/Kore-v1.glb'], ['v2', 'old/Kore-v2.glb'], ['v3', 'old/Kore-v3.glb'], ['v4', 'Kore.glb']]) {
    console.log(nm, JSON.stringify(await p.evaluate(u => loadGLB(u), `http://kore.local/assets/3d/characters/${f}`)));
    await views3(p, `ver_${nm}`, { scene: 'glb', k: 2 }); await views3(p, `ver_${nm}m`, { scene: 'glb', mode: 2 });
  }
  console.log('errors', JSON.stringify(errs.filter(e => !/404/.test(e)).slice(0, 5))); await b.close();
  py('checks.py');
}
if (require.main === module && process.argv[2] === 'checks') checksCmd().catch(e => { console.error(e); process.exit(1); });
