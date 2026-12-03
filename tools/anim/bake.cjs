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
const MOVES = JSON.parse(fs.readFileSync(arg('--moves', path.join(__dirname, 'kore.moves.json')), 'utf8'));
const ONLY = arg('--only', '') ? arg('--only').split(',') : null;
const OUT = path.join(ROOT, 'assets/3d/anims/Kore.anims.json');
const PROOF = path.resolve(arg('--proof', path.join(ROOT, 'docs/kore/anim')));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png' };

function serve() {
  return new Promise((res) => {
    const srv = http.createServer((q, r) => {
      let u = decodeURIComponent(q.url.split('?')[0]), f;
      if (u.startsWith('/mf/')) f = path.join(COVEN, 'game', u.slice(4)); else f = path.join(ROOT, u);
      if (!f.startsWith(ROOT) && !f.startsWith(COVEN)) { r.writeHead(403); return r.end(); }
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
  const A = await page('/tools/anim/mf.html');
  const rest = await A.evaluate('restInfo()');
  const B = await page('/tools/anim/ours.html');
  const info = await B.evaluate(([r, g, fx]) => window.init(r, g, fx), [rest, '/assets/3d/characters/Kore.glb', fs.existsSync(path.join(ROOT, 'game/fx/kore.js')) ? '/game/fx/kore.js' : null]);
  console.log('rigs ready', info, ((Date.now() - t0) / 1000).toFixed(0) + 's');

  let file = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : null;
  if (!file || ONLY === null) file = { format: 'five-anims', version: 1, hero: 'Kore', fps: 20, scale: 0.61, source: 'Moon Faire Kore (Coven of the Moon Faire, jester_kit.js), sampled and retargeted by tools/anim/bake.cjs', bones: [], moves: {} };
  if (!process.argv.includes('--strips-only')) for (const mv of MOVES) {
    if (ONLY && !ONLY.includes(mv.name)) continue;
    const t1 = Date.now();
    const job = Object.assign({ fps: 20 }, mv.sample);
    if (mv.loop === 'crossfade') job.dur = mv.dur * 2;
    const raw = await A.evaluate((j) => sampleMove(j), job);
    let frames = await B.evaluate((r) => retargetMove(r), raw);
    const n = Math.round(mv.dur * 20);
    if (mv.loop === 'crossfade') frames = crossfadeLoop(frames, n);
    else if (mv.loop === 'close') frames = closeLoop(frames.slice(0, n + 1));
    if (mv.splice) frames = spliceFrames(frames, 20, mv.splice, mv.blend);
    const dur = mv.loop ? mv.dur : mv.splice ? (frames.length - 1) / 20 : raw.dur;
    file.moves[mv.name] = encodeMove(frames, { label: mv.label, src: mv.src, dur: +dur.toFixed(4), loop: !!mv.loop, hold: !!mv.hold, hits: mv.hits || raw.hits, cues: mv.cues || raw.cues });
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
      const job = Object.assign({ w: 520, h: 520, foe: false }, st, { kind: mv.sample.kind, src: mv.sample.src, period: mv.sample.period, move: mv.name });
      const mf = await A.evaluate((j) => renderRow(j), job);
      const ours = await B.evaluate(([j, f]) => renderRow(j, f), [job, file]);
      const png = await B.evaluate((o) => compose(o), { mf, ours, times: st.times, title: st.title || ('Kore: ' + mv.label), scale: st.scale || 0.5 });
      const f = path.join(PROOF, st.file || ('kore-' + mv.name + '.png')); fs.writeFileSync(f, Buffer.from(png.split(',')[1], 'base64'));
      if (fs.statSync(f).size > 390 * 1024) shrink(f);
      console.log('strip', f, (fs.statSync(f).size / 1024).toFixed(0) + ' KB', ((Date.now() - t1) / 1000).toFixed(0) + 's');
    } }
  }
  await browser.close(); srv.close();
  console.log('done in', ((Date.now() - t0) / 1000).toFixed(0) + 's');
})().catch((e) => { console.error(e); process.exit(1); });
