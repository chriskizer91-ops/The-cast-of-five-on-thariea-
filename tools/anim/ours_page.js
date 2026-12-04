// ours_page.js: the three.js 0.170 side of the bake. Loads our Kore, turns sampled Moon Faire frames into her own bone
// turns (retarget.js), and renders rows of still moments for the comparison strips. Served by bake.cjs; ES module.
import * as THREE from 'three';
import { GLTFLoader } from '/lib/three/jsm/loaders/GLTFLoader.js';
import { makeRetarget, ORDER } from '/tools/anim/retarget.js';
import { clipsFromFile } from '/game/anim/clips.js';
import * as SPRINGS from '/game/anim/springs.js';
const { makeSprings } = SPRINGS;

// which hero: Kore by default; bake.cjs passes Io's options (her size against Moon Faire's, her springs, her body's outline)
let HERO = { name: 'Kore', scale: 0.61, springs: 'KORE_SPRINGS', fx: 'makeKoreFx', foe: [2.6, 0.7, 0] };
let MF_SCALE = 0.61;
let RT = null, heroA = null, heroB = null, R = null, scene = null, cam = null, foe = null, floor = null, fxMod = null; const extra = [];
const loader = new GLTFLoader();
async function loadHero(url) { const g = await loader.loadAsync(url); g.scene.traverse((o) => { if (o.isMesh) o.frustumCulled = false; }); return g.scene; }

window.init = async function (rest, glb, fxUrl, hero) {
  if (hero) { HERO = Object.assign({}, HERO, hero); MF_SCALE = HERO.scale; }
  heroA = await loadHero(glb);                       // for the retarget, at its own size
  heroB = await loadHero(glb);                       // for the pictures, at Moon Faire's size
  if (HERO.scale === 'auto') { heroA.updateMatrixWorld(true); let hy = 0; heroA.traverse((o) => { if (o.isBone && o.name === 'hips') hy = o.getWorldPosition(new THREE.Vector3()).y; }); MF_SCALE = hy / rest.hips; }      // our hips against hers
  RT = makeRetarget(THREE, heroA, { rest, scale: MF_SCALE, profile: HERO.profile, handMid: HERO.handMid, book: !!HERO.book, maxWrist: HERO.maxWrist, blade: HERO.blade, fingers: HERO.fingers, head: HERO.head });
  R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  R.outputColorSpace = THREE.SRGBColorSpace; document.body.appendChild(R.domElement);
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x15111c);
  scene.add(new THREE.HemisphereLight(0xcfc4ff, 0x2a2030, 2.2));
  const key = new THREE.DirectionalLight(0xfff0dd, 2.4); key.position.set(2, 4, 3); scene.add(key);
  floor = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.MeshStandardMaterial({ color: 0x2a2236, roughness: 1 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  foe = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 1.4, 32), new THREE.MeshStandardMaterial({ color: 0x8a8494, roughness: 0.9 })); foe.position.set(...HERO.foe); scene.add(foe);
  const wrap = new THREE.Group(); wrap.name = 'hero'; wrap.scale.setScalar(1 / MF_SCALE); wrap.add(heroB); scene.add(wrap);
  cam = new THREE.PerspectiveCamera(42, 1, 0.05, 100);
  if (fxUrl) fxMod = await import(fxUrl);
  return { bones: Object.keys(RT.bones).length, arm: RT.ARM, leg: RT.LEG, scale: MF_SCALE };
};

// sampled Moon Faire frames -> our local turns and hip places
window.retargetMove = function (raw, opts) {
  const frames = [];
  // foot check: how far an ankle misses its target, and how far a foot slides while hers stands still
  let err = 0, slide = 0, prev = null, prevMF = null;
  const anyBook = raw.frames.some((f) => f.book && f.book.k > 0);
  for (const f of raw.frames) {
    RT.apply(f, raw.blade || f.blade); const r = RT.read(); const fr = { q: r.q, p: { hips: r.p } }; if (r.book && anyBook) { fr.q.book = r.book.q; fr.p.book = r.book.p; }
    if (r.blade) { fr.q.blade = r.blade.q; fr.p.blade = r.blade.p; } frames.push(fr); err = Math.max(err, r.footErr);
    const mf = [f.p.footR, f.p.footL];
    if (prev) for (let k = 0; k < 2; k++) { const dm = Math.hypot(...mf[k].map((x, i) => x - prevMF[k][i])), d = Math.hypot(...r.feet[k].map((x, i) => x - prev[k][i])); if (dm < 1e-4) slide = Math.max(slide, d); }
    prev = r.feet; prevMF = mf;
  }
  window.__footCheck = { err, slide };
  return frames;
};

// a row of still moments of one of our baked moves, as a PNG
window.renderRow = async function (job, file) {
  const W = job.w || 620, H = job.h || 540; R.setSize(W, H); cam.aspect = W / H;
  const c = job.cam || {}; cam.position.set(...(c.pos || [1.3, 1.3, 4.8])); cam.lookAt(...(c.look || [1.3, 0.95, 0])); cam.fov = c.fov || 42; cam.updateProjectionMatrix();
  foe.visible = !!job.foe;
  const clips = clipsFromFile(THREE, file), mixer = new THREE.AnimationMixer(heroB), springs = makeSprings(THREE, heroB, SPRINGS[HERO.springs]);
  heroB.traverse((o) => { if (o.isBone) o.quaternion.identity(); });
  const clip = clips[job.move]; if (!clip) throw new Error('no clip ' + job.move);
  const act = mixer.clipAction(clip); act.setLoop(clip.userData.loop ? THREE.LoopRepeat : THREE.LoopOnce); act.clampWhenFinished = true; act.play();
  const fx = fxMod && job.fx ? fxMod[HERO.fx]({ hero: heroB, scene, camera: cam, clips }) : null;
  for (const o of extra) scene.remove(o); extra.length = 0;
  for (const [x, z] of job.others || []) { const o = foe.clone(); o.material = foe.material; o.position.set(x, 0.7, z); o.visible = true; scene.add(o); extra.push(o); }
  // what the fight tells her (Moon Faire's J.charge and J.game), set at given moments
  const setState = (S) => { if (!S || !fx) return; const st = fx.state; if (S.charge != null) st.charge = S.charge; if (S.catches != null) st.catches = S.catches;
    if (S.fateK != null) st.fates = [{ x: 2.6, y: 0, z: 0, r: 0.3, h: 1.4, k: S.fateK, sealed: !!S.sealed }]; };
  if (fx) { fx.state.others = (job.others || []).map(([x, z]) => ({ x, z, h: 1.4 })); setState(job.state); fx.play(job.move); }
  const keysS = (job.stateKeys || []).slice();
  const shadeStage = () => { const k = 1 - 0.85 * (fx ? fx.dark : 0); scene.background.setHex(0x15111c).multiplyScalar(k); floor.material.color.setHex(0x2a2236).multiplyScalar(k); foe.material.color.setHex(0x8a8494).multiplyScalar(k); };
  mixer.update(0); springs.update(0);
  const cv = document.createElement('canvas'); cv.width = W * job.times.length; cv.height = H; const g = cv.getContext('2d');
  let now = 0; const STEP = 1 / 60;
  for (let i = 0; i < job.times.length; i++) {
    const T = job.times[i];
    while (now < T - 1e-6) { while (keysS.length && keysS[0][0] <= now + 1e-6) setState(keysS.shift()[1]); const d = Math.min(STEP, T - now); mixer.update(d); springs.update(d); if (fx) fx.update(d); now += d; }
    shadeStage(); R.render(scene, cam); g.drawImage(R.domElement, i * W, 0);
  }
  if (fx) fx.dispose(); mixer.stopAllAction(); for (const o of extra) scene.remove(o); extra.length = 0; shadeStage();
  return cv.toDataURL('image/png');
};

// the comparison strip: Moon Faire's row on top, ours below, same moments
window.compose = async function (o) {
  const load = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = src; });
  const top = await load(o.mf), bot = await load(o.ours), n = o.times.length, fw = top.width / n, fh = top.height;
  const k = o.scale || 0.5, w = Math.round(fw * k), h = Math.round(fh * k), head = 44, lab = 26;
  const cv = document.createElement('canvas'); cv.width = w * n; cv.height = head + 2 * (h + lab); const g = cv.getContext('2d');
  g.fillStyle = '#0c0a10'; g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#f3e8d6'; g.font = 'bold 22px sans-serif'; g.fillText(o.title, 12, 30);
  const row = (im, y, label) => {
    g.fillStyle = '#bfae99'; g.font = '17px sans-serif'; g.fillText(label, 12, y + 19);
    for (let i = 0; i < n; i++) g.drawImage(im, i * fw, 0, fw, fh, i * w, y + lab, w, h);
    for (let i = 0; i < n; i++) { g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(i * w + 6, y + lab + h - 30, 78, 24); g.fillStyle = '#fff'; g.font = '16px sans-serif'; g.fillText(o.times[i].toFixed(2) + ' s', i * w + 12, y + lab + h - 12); }
    g.strokeStyle = '#2c2338'; g.lineWidth = 2; for (let i = 1; i < n; i++) { g.beginPath(); g.moveTo(i * w, y + lab); g.lineTo(i * w, y + lab + h); g.stroke(); }
  };
  row(top, head, o.mfLabel || 'Moon Faire (Coven)'); row(bot, head + h + lab, 'Ours (' + HERO.name + '.glb)');
  return cv.toDataURL('image/png');
};

// Kore at rest with her bones drawn: front and side
window.restBones = function () {
  const W = 560, H = 720; R.setSize(W, H); cam.aspect = W / H; cam.fov = 30; cam.updateProjectionMatrix(); foe.visible = false;
  heroB.traverse((o) => { if (o.isBone) o.quaternion.identity(); });
  heroB.updateMatrixWorld(true);
  const mats = []; heroB.traverse((o) => { if (o.isMesh) { mats.push([o, o.material]); const m = o.material.clone(); m.transparent = true; m.opacity = 0.35; m.depthWrite = false; o.material = m; } });
  const grp = new THREE.Group(); scene.add(grp);
  const bones = []; heroB.traverse((o) => { if (o.isBone) bones.push(o); });
  heroB.children.forEach((c) => { if (c.isBone) c.userData.skip = true; }); heroB.traverse((o) => { if (o.isBone && o.name === 'Kore') o.userData.skip = true; });
  const BODY = new Set(ORDER), lineMat = (c) => new THREE.LineBasicMaterial({ color: c, depthTest: false, transparent: true });
  const pts = { body: [], loose: [] }, dots = [];
  for (const b of bones) {
    if (b.userData.skip) continue;
    const p = b.getWorldPosition(new THREE.Vector3()), kind = BODY.has(b.name) ? 'body' : 'loose';
    dots.push([p, kind]);
    if (b.parent && b.parent.isBone && !b.parent.userData.skip) { pts[kind].push(b.parent.getWorldPosition(new THREE.Vector3()), p); }
  }
  for (const k of ['body', 'loose']) { const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts[k]), lineMat(k === 'body' ? 0xffd36a : 0x7fe0ff)); l.renderOrder = 50; grp.add(l); }
  for (const [p, k] of dots) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), new THREE.MeshBasicMaterial({ color: k === 'body' ? 0xffd36a : 0x7fe0ff, depthTest: false })); s.position.copy(p); s.renderOrder = 51; grp.add(s); }
  const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H; const g = cv.getContext('2d');
  [[0, 0.95, 4.0], [4.0, 0.95, 0.0]].forEach(([x, y, z], i) => { cam.position.set(x, y, z); cam.lookAt(0, 0.80, 0); R.render(scene, cam); g.drawImage(R.domElement, i * W, 0); });
  scene.remove(grp); for (const [o, m] of mats) o.material = m;
  g.fillStyle = '#f3e8d6'; g.font = 'bold 22px sans-serif'; g.fillText('Kore at rest, bones drawn: front and side', 14, 32);
  g.font = '17px sans-serif'; g.fillStyle = '#ffd36a'; g.fillText('gold: body bones the moves drive (' + ORDER.length + ')', 14, 60);
  g.fillStyle = '#7fe0ff'; g.fillText('blue: cape, skirt, hood, horns, bells: springs (' + (bones.filter((b) => !b.userData.skip).length - ORDER.length) + ')', 14, 84);
  return cv.toDataURL('image/png');
};
window.footCheck = () => window.__footCheck;
window.__ready = true;
// for checking a retarget by numbers: our joints and hers (times S) after one frame
window.__probe = function (f) {
  RT.apply(f); const o = {}, v = new THREE.Vector3();
  for (const n of ['upperArm_R', 'lowerArm_R', 'hand_R', 'upperArm_L', 'lowerArm_L', 'hand_L', 'chest', 'head', 'book']) { RT.bones[n].getWorldPosition(v); o[n] = v.toArray().map((x) => +(x / MF_SCALE).toFixed(3)); }
  for (const n of ['uarmR', 'farmR', 'handR', 'uarmL', 'farmL', 'handL', 'spine3', 'head']) o['mf_' + n] = f.p[n].map((x) => +x.toFixed(3));
  if (f.book) o.mf_book = f.book;
  return o;
};
