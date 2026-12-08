// The cloth lab (scratch): Kore twice on the same spot, one with the old cloth and one with the new, moved the way the meadow moves her.
import * as THREE from 'three';
import { makeWitch, animateWitch, setCamera, talk, made } from '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/coven_chars.js';
const QS = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight); document.body.appendChild(renderer.domElement);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene(); scene.background = new THREE.Color(QS.get('bg') || '#9a9cba');
scene.add(new THREE.HemisphereLight('#f4f0ff', '#6a6480', 2.2));
const sun = new THREE.DirectionalLight('#fff4e0', 2.4); sun.position.set(3, 6, 2); scene.add(sun);
const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 500);
setCamera(camera);
const want = (QS.get('who') || 'old,new').split(','), G0 = +(QS.get('y') || 50), X0 = +(QS.get('x') || 0);
window.KORE_TUNE = {}; if (QS.get('ck')) window.KORE_CLOTH_K = +QS.get('ck'); const W = {}, t0 = performance.now(), mk = {};
for (const k of want) { window.KORE_CLOTH = k === 'old' ? 'old' : ''; const a = performance.now(); const m = makeWitch('kore'); mk[k] = Math.round(performance.now() - a); scene.add(m.root); W[k] = { m, pos: new THREE.Vector3(X0, G0, 0), yaw: 0, st: { vy: 0, ground: true, dashT: 0, soar: false, t: 0 } }; m.root.position.copy(W[k].pos); }
window.KORE_CLOTH = ''; window.KORE_TUNE = window.KORE_TUNE || {};
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
let T = 0;
function resetAll() { T = 0; for (const k in W) { const K = W[k], st = K.st; K.pos.set(X0, G0, 0); K.yaw = 0; Object.assign(st, { vy: 0, ground: true, dashT: 0, soar: false, t: 0, dashDir: V3(0, 0, 1) }); const C = K.m.coven; if (C.stop) C.stop(); C.setStance(''); K.m.root.position.copy(K.pos); K.m.root.rotation.y = 0; if (C.reset) C.reset(); talk(K.m, false); }
  for (let i = 0; i < 40; i++) { T += 1 / 60; for (const k in W) animateWitch(W[k].m, 1 / 60, 0, false, T, { glide: false, vy: 0, speed: 0 }); } }
// one frame for one Kore: cmd(t) -> { vx, vz (m/s wanted), jump, dash, play, soar, drop, talk }  (the meadow's own movement rules, from the pose lab)
function one(K, cmd, dt, Tn) {
  const st = K.st, c = cmd(st.t) || {}; st.t += dt; const C = K.m.coven;
  let vx = c.vx || 0, vz = c.vz || 0;
  if (c.dash && st.dashT <= 0) { st.dashT = 0.22; const l = Math.hypot(vx, vz); st.dashDir = l > 0.01 ? V3(vx / l, 0, vz / l) : V3(Math.sin(K.yaw), 0, Math.cos(K.yaw)); }
  if (st.dashT > 0) { st.dashT -= dt; vx = st.dashDir.x * (st.soar ? 26 : 19); vz = st.dashDir.z * (st.soar ? 26 : 19); }
  if (c.play) C.play(c.play, true);
  if (c.talk != null) talk(K.m, c.talk);
  if (c.soar != null) { st.soar = c.soar; if (c.soar) st.ground = false; }
  if (c.drop) { K.pos.y = G0 + c.drop; st.ground = false; st.vy = 0; }
  if (c.tele) { K.pos.x += c.tele; }
  K.pos.x += vx * dt; K.pos.z += vz * dt;
  if (c.jump && st.ground) { st.vy = 7.8; st.ground = false; }
  if (!st.ground) { if (st.soar) st.vy += (-2.4 - st.vy) * Math.min(1, dt * 3); else st.vy -= 20 * dt; K.pos.y += st.vy * dt; if (K.pos.y <= G0) { K.pos.y = G0; st.ground = true; st.vy = 0; st.soar = false; } }
  const hs = Math.hypot(vx, vz);
  if (hs > 0.3) { const d = ((Math.atan2(vx, vz) - K.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; K.yaw += d * Math.min(1, dt * 12); }
  K.m.root.position.copy(K.pos); K.m.root.rotation.y = K.yaw + (C.spin || 0);
  animateWitch(K.m, dt, st.soar ? 0 : hs, !st.ground, Tn, { glide: !st.ground && st.soar, vy: st.vy, speed: hs, dash: st.dashT > 0, dive: false, high: K.pos.y - G0 });
}
const RUN = 7, WALK = 1.6;
const SCENES = {
  stand: { len: 2.0, cmd: () => ({}) },
  walk: { len: 2.4, cmd: () => ({ vz: WALK }) },
  run: { len: 2.0, cmd: () => ({ vz: RUN }) },
  'run-stop': { len: 2.4, cmd: (t) => (t < 1.2 ? { vz: RUN } : {}) },
  'sharp-turn': { len: 2.6, cmd: (t) => (t < 0.9 ? { vz: RUN } : t < 1.7 ? { vz: -RUN } : { vx: RUN }) },
  jump: { len: 2.2, cmd: (t) => (t < 1.6 ? { vz: RUN, jump: t > 0.5 && t < 0.6 } : {}) },
  glide: { len: 3.0, cmd: (t) => (t < 0.02 ? { drop: 60, soar: true, vz: 14 } : { vz: 14 }) },
  land: { len: 3.0, cmd: (t) => (t < 0.02 ? { drop: 3.2, soar: true, vz: 9 } : t < 2.2 ? { vz: 9 } : {}) },
  spin: { len: 3.2, cmd: (t) => (t > 0.2 && t < 0.31 ? { play: 'twirl' } : {}) },
  talk: { len: 2.5, cmd: (t) => ({ talk: t > 0.2 }) },
  curtain: { len: 9, cmd: (t) => (t > 0.2 && t < 0.31 ? { play: 'g_curtain' } : {}) },
  rebuke: { len: 4, cmd: (t) => (t > 0.2 && t < 0.31 ? { play: 'g_rebuke' } : {}) },
  teleport: { len: 1.0, cmd: (t) => (t > 0.5 && t < 0.5 + 1e-6 ? {} : {}) },
};
// run a scene for both (or one) up to time `until` at frame step dt
function run(name, dt, until, only) {
  const S = SCENES[name], N = Math.round((until == null ? S.len : until) / dt);
  for (let i = 0; i < N; i++) { T += dt; for (const k in W) if (!only || only === k) one(W[k], S.cmd, dt, T); }
  return N;
}
function more(n, dt, cmd) { for (let i = 0; i < n; i++) { T += dt; for (const k in W) one(W[k], cmd || (() => ({})), dt, T); } }
function show(who) { for (const k in W) { const m = W[k].m; m.root.visible = k === who; if (m.fx) m.fx.visible = k === who; } }
function view(who, name, dist = 5.2, h = 0.95, fov = 30) {
  show(who); const w = W[who], f = V3(Math.sin(w.yaw), 0, Math.cos(w.yaw)), r = V3(Math.cos(w.yaw), 0, -Math.sin(w.yaw)), c = w.pos.clone().add(V3(0, h, 0));
  const P = { back: f.clone().multiplyScalar(-dist), behind: f.clone().multiplyScalar(-dist).add(V3(0, dist * 0.32, 0)), side: r.clone().multiplyScalar(-dist), side2: r.clone().multiplyScalar(dist), front34: f.clone().multiplyScalar(dist * 0.72).addScaledVector(r, -dist * 0.62).add(V3(0, dist * 0.12, 0)),
    back34: f.clone().multiplyScalar(-dist * 0.72).addScaledVector(r, dist * 0.62).add(V3(0, dist * 0.15, 0)), front: f.clone().multiplyScalar(dist), above: f.clone().multiplyScalar(-dist * 0.5).add(V3(0, dist * 0.85, 0)) }[name];
  camera.fov = fov; camera.updateProjectionMatrix(); camera.position.copy(c).add(P); camera.lookAt(c); camera.updateMatrixWorld(); renderer.render(scene, camera);
  return renderer.info.render.triangles;
}
// thinking time of her cloth alone (the panel's stopwatch), over n frames of a scene's command, one Kore at a time
function timeIt(who, name, dt, n) {
  const PT = window.__PT, S = SCENES[name], K = W[who]; let c0 = PT.cloth, v0 = PT.veil, a0 = performance.now();
  for (let i = 0; i < n; i++) { T += dt; one(K, S.cmd, dt, T); }
  return { cloth: (PT.cloth - c0) / n, veil: (PT.veil - v0) / n, all: (performance.now() - a0) / n, stat: K.m.coven.clothStat };
}
window.LAB = { W, run, more, view, show, resetAll, timeIt, SCENES, THREE, scene, camera, renderer, made, mk, one, get T() { return T; } };

// how far each sheet is from where its bones would put it (cm): mean, max, and the mean along her facing (+ is ahead of her)
function lag(who) {
  const K = W[who], cs = K.m.coven.debug.cloths, fx = Math.sin(K.yaw), fz = Math.cos(K.yaw), o = [];
  for (const c of cs) { if (!c.meshes[0] || !c.meshes[0].visible) continue; let s = 0, mx = 0, f = 0, up = 0, n = 0; for (let i = 0; i < c.n; i++) { if (c.pin[i] >= 1) continue; const a = i * 3, dx = c.pos[a] - c.tgt[a], dy = c.pos[a + 1] - c.tgt[a + 1], dz = c.pos[a + 2] - c.tgt[a + 2], d = Math.hypot(dx, dy, dz); s += d; if (d > mx) mx = d; f += dx * fx + dz * fz; up += dy; n++; }
    o.push([+(s / n * 100).toFixed(1), +(mx * 100).toFixed(1), +(f / n * 100).toFixed(1), +(up / n * 100).toFixed(1)]); }
  return o;
}
// a scene traced: every `every` frames, each sheet's [mean, max, ahead, up] for each Kore
function trace(name, dt, every, only) {
  resetAll(); const S = SCENES[name], N = Math.round(S.len / dt), out = {}; for (const k in W) out[k] = [];
  for (let i = 0; i < N; i++) { T += dt; for (const k in W) if (!only || only === k) one(W[k], S.cmd, dt, T); if (i % every === every - 1) for (const k in W) if (!only || only === k) out[k].push([+(W[k].st.t).toFixed(2), lag(k)]); }
  return out;
}
window.LAB.lag = lag; window.LAB.trace = trace;

// each sheet's length from top to hem, averaged over its columns (m), and its mean distance from her hips' upright line (m)
function shape(who) {
  const K = W[who], cs = K.m.coven.debug.cloths, o = [], hp = K.m.coven.anchor('hips');
  for (const c of cs) { if (!c.meshes[0] || !c.meshes[0].visible) continue; let L = 0, R = 0, n = 0; for (let col = 0; col < c.NC; col++) { for (let r = 0; r < c.NR - 1; r++) { const a = (r * c.NC + col) * 3, b = a + c.NC * 3; L += Math.hypot(c.pos[b] - c.pos[a], c.pos[b + 1] - c.pos[a + 1], c.pos[b + 2] - c.pos[a + 2]); } const h = ((c.NR - 1) * c.NC + col) * 3; R += Math.hypot(c.pos[h] - hp.x, c.pos[h + 2] - hp.z); n++; }
    o.push([+(L / n).toFixed(3), +(R / n).toFixed(3)]); }
  return o;
}
function traceShape(name, dt, every, only) {
  resetAll(); const S = SCENES[name], N = Math.round(S.len / dt), out = [[0, shape(only)]];
  for (let i = 0; i < N; i++) { T += dt; one(W[only], S.cmd, dt, T); if (i % every === every - 1) out.push([+(W[only].st.t).toFixed(2), shape(only)]); }
  return out;
}
window.LAB.shape = shape; window.LAB.traceShape = traceShape;

// the landing: glide down from 3.2 m, then `after` frames past the moment her feet touch
function runLand(dt, after) { resetAll(); const S = SCENES.land; let n = 0, done = null; for (let i = 0; i < 400; i++) { T += dt; for (const k in W) one(W[k], S.cmd, dt, T); n++; if (done == null && W[Object.keys(W)[0]].st.ground && i > 3) done = 0; else if (done != null && ++done >= after) break; } return n; }
// standing still: the most any cloth point moves from one frame to the next (mm), over n frames
function jitter(who, dt, n) { const K = W[who], cs = K.m.coven.debug.cloths.filter((c) => c.meshes[0] && c.meshes[0].visible); let worst = 0, sum = 0, cnt = 0; for (let i = 0; i < 30; i++) { T += dt; one(K, () => ({}), dt, T); }
  for (let i = 0; i < n; i++) { const was = cs.map((c) => Float32Array.from(c.pos)); T += dt; one(K, () => ({}), dt, T);
    cs.forEach((c, q) => { for (let a = 0; a < c.n * 3; a += 3) { const d = Math.hypot(c.pos[a] - was[q][a], c.pos[a + 1] - was[q][a + 1], c.pos[a + 2] - was[q][a + 2]); if (d > worst) worst = d; sum += d; cnt++; } }); }
  return { worst_mm: +(worst * 1000).toFixed(2), mean_mm: +(sum / cnt * 1000).toFixed(3) }; }
// a real teleport: she is put 10 m away in one frame; what that one frame's cloth costs (ms), and how far the cloth is from its place right after (cm)
function teleport(who, dt) { const K = W[who], PT = window.__PT; for (let i = 0; i < 10; i++) { T += dt; one(K, () => ({}), dt, T); }
  const c0 = PT.cloth; T += dt; one(K, () => ({ tele: 10 }), dt, T); const ms = PT.cloth - c0, l = lag(who); let mean = 0, mx = 0; for (const r of l) { mean += r[0] / l.length; mx = Math.max(mx, r[1]); }
  const c1 = PT.cloth; T += dt; one(K, () => ({}), dt, T); return { relay_ms: +ms.toFixed(1), next_ms: +(PT.cloth - c1).toFixed(1), mean_cm: +mean.toFixed(1), max_cm: +mx.toFixed(1) }; }
Object.assign(window.LAB, { runLand, jitter, teleport });
window.__ready = true;
