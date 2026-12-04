// bake.cjs: plays Moon Faire Kore's moves in a hidden browser, copies them onto our Kore and writes her clip file.
//
//   node tools/anim/bake.cjs [--coven <path to a read-only Coven clone>] [--only name,name] [--strips] [--rest]
//
//   1. serves this repo at / and Coven's game/ folder at /mf/ (read only) on a local port
//   2. page A (three.js r128, Coven's own files): samples each move 20 times a second (mf_page.js)
//   3. page B (three.js 0.170, ours): retargets the samples onto Kore.glb (retarget.js)
//   4. writes assets/3d/anims/Kore.anims.json (clips.js), and with --strips the comparison strips in docs/kore/anim/
// The game never loads anything from Coven: only this tool does, at build time.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const COVEN = path.resolve(arg('--coven', '/home/user/chriskizer91-ops/coven-of-the-moon-faire'));
// which hero: --hero kore (default) or --hero io
const HEROES = {
  kore: { name: 'Kore', moves: 'kore.moves.json', glb: '/assets/3d/characters/Kore.glb', fx: 'game/fx/kore.js', mf: '/tools/anim/mf.html', proof: 'docs/kore/anim',
    source: 'Moon Faire Kore (Coven of the Moon Faire, jester_kit.js), sampled and retargeted by tools/anim/bake.cjs', opts: null },
  io: { name: 'Io', moves: 'io.moves.json', glb: '/assets/3d/characters/Io.glb', fx: 'game/fx/io.js', mf: '/tools/anim/mf_io.html', proof: 'docs/io/anim',
    source: 'Moon Faire Io (Coven of the Moon Faire, io_lod.js with io-new-moves.frag.js; the dodge from Callisto, ranger_lod.js), sampled and retargeted by tools/anim/bake.cjs',
    opts: { name: 'Io', scale: 'auto', springs: 'IO_SPRINGS', fx: 'makeIoFx', foe: [0, 0.7, 2.4], book: true, handMid: [-0.004, -0.036, 0.005], maxWrist: 1.65,
      // her body at rest (Io.glb, cloak and capes, no arms, book, hat or hair): [height, half width, front, back]
      profile: [[0.36, 0.188, 0.179, -0.158], [0.40, 0.175, 0.163, -0.151], [0.44, 0.167, 0.154, -0.145], [0.48, 0.153, 0.137, -0.13], [0.52, 0.186, 0.126, -0.112], [0.56, 0.181, 0.098, -0.102],
        [0.60, 0.154, 0.078, -0.089], [0.64, 0.155, 0.081, -0.095], [0.68, 0.145, 0.081, -0.135], [0.72, 0.144, 0.057, -0.119], [0.76, 0.127, 0.073, -0.091]] } },
  pip: { name: 'Pip', moves: 'pip.moves.json', glb: '/assets/3d/characters/Pip.glb', fx: 'game/fx/pip.js', mf: '/tools/anim/mf_pip.html', proof: 'docs/pip/anim',
    source: 'Moon Faire Callisto (Coven of the Moon Faire, ranger_lod.js: his body, his sword and his fingers) and Io (io_lod.js with io-new-moves.frag.js: the item), sampled and retargeted by tools/anim/bake.cjs',
    opts: { name: 'Pip', scale: 'auto', springs: 'PIP_SPRINGS', fx: 'makePipFx', foe: [1.15, 0.7, 0], handMid: [0.001, -0.036, 0.006], maxWrist: 1.4, head: { c: [0, 0.05, 0.02], r: 0.1 },
      // his sword (Pip.glb, the 'blade' bone's vertices): toward the tip, and across the edges; his right hand at rest: along the fingers, the back of the hand
      blade: { tip: [0.134, -0.981, 0.142], edge: [0.949, 0.168, 0.268], hand: { d: [-0.2181, -0.9755, 0.03], n: [-0.798, 0.196, 0.5699] },
        rel: [0.57923, -0.40558, -0.66446, 0.24184] },       // Callisto's sword in her right hand's frame, on guard: how he holds it when no sword of hers leads
      fingers: { w: [-0.5618, -0.1004, 0.8212] },       // his left hand's width (the curl axis; mirrored for the right)
      // his body at rest (Pip.glb: coat, capelet and belt, no arms, tail, satchel or sword): [height, half width, front, back]
      profile: [[0.24, 0.144, 0.091, -0.105], [0.28, 0.152, 0.093, -0.104], [0.32, 0.148, 0.104, -0.103], [0.36, 0.141, 0.141, -0.101], [0.40, 0.133, 0.135, -0.097], [0.44, 0.125, 0.127, -0.093],
        [0.48, 0.114, 0.115, -0.086], [0.52, 0.101, 0.113, -0.08], [0.56, 0.16, 0.106, -0.128], [0.60, 0.18, 0.102, -0.113], [0.64, 0.153, 0.10, -0.10], [0.68, 0.113, 0.097, -0.08], [0.72, 0.079, 0.054, -0.067]] } }
};
const HERO = HEROES[arg('--hero', 'kore')];
const MOVES = JSON.parse(fs.readFileSync(arg('--moves', path.join(__dirname, HERO.moves)), 'utf8'));
const ONLY = arg('--only', '') ? arg('--only').split(',') : null;
const OUT = path.join(ROOT, 'assets/3d/anims/' + HERO.name + '.anims.json');
const PROOF = path.resolve(arg('--proof', path.join(ROOT, HERO.proof)));
// Io's moves live in io_plus.js, which Coven's own make-io.mjs puts together (io_lod.js + io-new-moves.frag.js). It is made
// here into a scratch folder outside both repos and served at /mfx/; Coven's folder is never written to.
const MFX = fs.mkdtempSync(path.join(require('os').tmpdir(), 'five-mfx-'));
if (HERO.name === 'Io' || HERO.name === 'Pip') require('child_process').execFileSync(process.execPath, [path.join(ROOT, 'docs/spells/moonfaire/render/make-io.mjs'), path.join(MFX, 'io_plus.js')], { env: Object.assign({}, process.env, { MF: COVEN }), stdio: 'inherit' });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png' };

function serve() {
  return new Promise((res) => {
    const srv = http.createServer((q, r) => {
      let u = decodeURIComponent(q.url.split('?')[0]), f;
      if (u.startsWith('/mf/')) f = path.join(COVEN, 'game', u.slice(4)); else if (u.startsWith('/mfx/')) f = path.join(MFX, u.slice(5)); else f = path.join(ROOT, u);
      if (!f.startsWith(ROOT) && !f.startsWith(COVEN) && !f.startsWith(MFX)) { r.writeHead(403); return r.end(); }
      fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

// --- small quaternion helpers for closing loops ---
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qinv = (a) => [-a[0], -a[1], -a[2], a[3]];
function slerp(a, b, t) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (d < 0) { b = b.map((x) => -x); d = -d; }
  if (d > 0.9995) { const r = a.map((x, i) => x + (b[i] - x) * t), l = Math.hypot(...r); return r.map((x) => x / l); }
  const th = Math.acos(d), s = Math.sin(th), wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s; return a.map((x, i) => x * wa + b[i] * wb);
}
const lerp3 = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const sm = (x) => x * x * (3 - 2 * x);
// a loop from a longer take: the last stretch is laid over the first, so the end flows into the start
function crossfadeLoop(frames, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = frames[i + n] || frames[frames.length - 1], b = frames[i], w = sm(i / n), f = { q: {}, p: {} };
    for (const k in b.q) f.q[k] = slerp(a.q[k], b.q[k], w);
    for (const k in b.p) f.p[k] = lerp3(a.p[k], b.p[k], w);
    out.push(f);
  }
  return out;
}
// a loop whose ends nearly meet: the small difference is spread over the whole loop
function closeLoop(frames) {
  const n = frames.length - 1, first = frames[0], last = frames[n];
  return frames.map((f, i) => {
    const t = i / n, o = { q: {}, p: {} };
    for (const k in f.q) { const err = qmul(first.q[k], qinv(last.q[k])); o.q[k] = qmul(slerp([0, 0, 0, 1], err, t), f.q[k]); }
    for (const k in f.p) o.p[k] = f.p[k].map((x, j) => x + (first.p[k][j] - last.p[k][j]) * t);
    return o;
  });
}

// a move made of stretches of another (Jest Sparks: Ill Omen's flick played three times). splice: [[from, to], ...] in
// seconds of the sampled move; at each join the jump is spread over the next 'blend' seconds, like closeLoop
function spliceFrames(frames, fps, splice, blend) {
  const out = [], nb = Math.max(1, Math.round((blend || 0.15) * fps));
  for (const [a, b] of splice) {
    const seg = frames.slice(Math.round(a * fps), Math.round(b * fps) + 1);
    if (!out.length) { out.push(...seg); continue; }
    const last = out[out.length - 1], first = seg[0];
    seg.slice(1).forEach((f, i) => {
      const w = 1 - sm(Math.min(1, (i + 1) / nb)), o = { q: {}, p: {} };
      for (const k in f.q) o.q[k] = qmul(slerp([0, 0, 0, 1], qmul(last.q[k], qinv(first.q[k])), w), f.q[k]);
      for (const k in f.p) o.p[k] = f.p[k].map((x, j) => x + (last.p[k][j] - first.p[k][j]) * w);
      out.push(o);
    });
  }
  return out;
}

// keep proof pictures small for Chris's phone: down to 256 colours (Pillow), still PNG
function shrink(f) {
  require('child_process').execFileSync('python3', ['-c', 'import sys\nfrom PIL import Image\nim = Image.open(sys.argv[1]).convert("RGB")\nim.quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(sys.argv[1], optimize=True)', f]);
}

(async () => {
  const t0 = Date.now();
  const srv = await serve(), base = 'http://127.0.0.1:' + srv.address().port;
  const { encodeMove } = await import(path.join(ROOT, 'game/anim/clips.js'));
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const page = async (url) => {
    const p = await browser.newPage({ viewport: { width: 700, height: 600 } });
    p.on('pageerror', (e) => console.log('page error:', String(e))); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('console:', m.text().slice(0, 300)); });
    await p.goto(base + url); await p.waitForFunction('window.__ready', null, { timeout: 300000 }); return p;
  };
  const A = await page(HERO.mf);
  const rest = await A.evaluate('restInfo()');
  const B = await page('/tools/anim/ours.html');
  const info = await B.evaluate(([r, g, fx, o]) => window.init(r, g, fx, o), [rest, HERO.glb, fs.existsSync(path.join(ROOT, HERO.fx)) ? '/' + HERO.fx : null, HERO.opts]);
  console.log('rigs ready', info, ((Date.now() - t0) / 1000).toFixed(0) + 's');

  let file = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : null;
  if (!file || ONLY === null) file = { format: 'five-anims', version: 1, hero: HERO.name, fps: 20, scale: +info.scale.toFixed(4), source: HERO.source, bones: [], moves: {} };
  if (!process.argv.includes('--strips-only')) for (const mv of MOVES) {
    if (ONLY && !ONLY.includes(mv.name)) continue;
    const t1 = Date.now();
    const job = Object.assign({ fps: 20 }, mv.sample);
    if (mv.loop === 'crossfade') job.dur = mv.dur * 2; else if (mv.loop && job.dur == null) job.dur = mv.dur;
    const raw = await A.evaluate((j) => sampleMove(j), job);
    let frames = await B.evaluate((r) => retargetMove(r), raw);
    const n = Math.round(mv.dur * 20);
    if (mv.loop === 'crossfade') frames = crossfadeLoop(frames, n);
    else if (mv.loop === 'close') frames = closeLoop(frames.slice(0, n + 1));
    if (mv.splice) frames = spliceFrames(frames, 20, mv.splice, mv.blend);
    const dur = mv.loop ? mv.dur : mv.splice ? (frames.length - 1) / 20 : raw.dur;
    const share = (a) => a && a.map((x) => +(x / dur).toFixed(5));       // hitsS / cuesS: seconds, kept as shares of the move
    file.moves[mv.name] = encodeMove(frames, { label: mv.label, src: mv.src, dur: +dur.toFixed(4), loop: !!mv.loop, hold: !!mv.hold, hits: mv.hits || share(mv.hitsS) || raw.hits, cues: mv.cues || share(mv.cuesS) || raw.cues });
    const fc = await B.evaluate('footCheck()');
    console.log(mv.name, 'from', mv.src, 'ankle miss', (fc.err * 1000).toFixed(1) + 'mm', 'planted-foot slide', (fc.slide * 1000).toFixed(2) + 'mm/frame', 'frames', frames.length, 'bones moved', Object.keys(file.moves[mv.name].q).length, ((Date.now() - t1) / 1000).toFixed(0) + 's');
  }
  const bones = new Set(); for (const k in file.moves) for (const b in file.moves[k].q) bones.add(b); file.bones = [...bones];
  fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(file));
  console.log('wrote', OUT, (fs.statSync(OUT).size / 1024).toFixed(0) + ' KB', Object.keys(file.moves).length, 'moves');

  if (process.argv.includes('--rest')) {
    fs.mkdirSync(PROOF, { recursive: true });
    const png = await B.evaluate('restBones()'); fs.writeFileSync(path.join(PROOF, 'kore-rest-bones.png'), Buffer.from(png.split(',')[1], 'base64')); console.log('rest bones picture');
  }
  if (process.argv.includes('--strips') || process.argv.includes('--strips-only')) {
    fs.mkdirSync(PROOF, { recursive: true });
    for (const mv of MOVES) {
      if (ONLY && !ONLY.includes(mv.name)) continue;
      for (const st of [].concat(mv.strip || [])) {
      const t1 = Date.now();
      const job = Object.assign({ w: 520, h: 520, foe: false }, st, { kind: mv.sample.kind, who: mv.sample.who, holdAt: mv.sample.holdAt, src: mv.sample.src, period: mv.sample.period, speed: mv.sample.speed, warm: mv.sample.warm, then: mv.sample.then, move: mv.name });
      const mf = await A.evaluate((j) => renderRow(j), job);
      const ours = await B.evaluate(([j, f]) => renderRow(j, f), [job, file]);
      const mfLabel = HERO.name === 'Pip' ? 'Moon Faire (Coven), from ' + mv.src : null;       // which witch his move comes from
      const png = await B.evaluate((o) => compose(o), { mf, ours, times: st.times, title: st.title || (HERO.name + ': ' + mv.label), scale: st.scale || 0.5, mfLabel });
      const f = path.join(PROOF, st.file || (HERO.name.toLowerCase() + '-' + mv.name + '.png')); fs.writeFileSync(f, Buffer.from(png.split(',')[1], 'base64'));
      if (fs.statSync(f).size > 390 * 1024) shrink(f);
      console.log('strip', f, (fs.statSync(f).size / 1024).toFixed(0) + ' KB', ((Date.now() - t1) / 1000).toFixed(0) + 's');
    } }
  }
  await browser.close(); srv.close(); fs.rmSync(MFX, { recursive: true, force: true });
  console.log('done in', ((Date.now() - t0) / 1000).toFixed(0) + 's');
})().catch((e) => { console.error(e); process.exit(1); });
