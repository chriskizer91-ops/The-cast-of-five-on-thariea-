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
const CLOSE = [['hood', 'front', -115, 115, 585, 800], ['hoodS', 'side', -110, 120, 585, 800], ['handF', 'front', 135, 215, 320, 440], ['handS', 'side', -30, 70, 320, 440], ['handB', 'back', 135, 215, 320, 440], ['boot', 'front', 15, 135, 0, 150], ['bootS', 'side', -50, 120, 0, 150], ['chest', 'front', -100, 100, 420, 610], ['face', 'front', -42, 42, 606, 690]];
async function closeCmd(args) {
  const { b, p, errs } = await open(); const hi = args.includes('hi');
  console.log(JSON.stringify(await p.evaluate(o => { const s = build(o); return { lo: s.lo, hi: s.hi }; }, { hi, chin: !args.includes('nochin'), atlas: false })));
  if (args.includes('ao')) console.log('occlusion', JSON.stringify(await p.evaluate(() => occlusion(64))));
  await p.evaluate(sc => grade({ scene: sc }), hi ? 'hi' : 'lo');
  for (const [nm, view, x0, x1, y0, y1] of CLOSE) save(`close_${nm}.png`, await p.evaluate(o => shotPNG(o), { scene: hi ? 'hi' : 'lo', view, x0, x1, y0, y1, k: 4 }));
  await b.close(); py('closes.py');
}
if (require.main === module && process.argv[2] === 'close') closeCmd(process.argv.slice(3)).catch(e => { console.error(e); process.exit(1); });
