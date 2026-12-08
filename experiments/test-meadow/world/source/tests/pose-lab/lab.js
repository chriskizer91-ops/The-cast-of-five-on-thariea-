// The pose lab (scratch): just the two witches on a plain backdrop, to tune the flying pose quickly.
import * as THREE from 'three';
import { makeWitch, animateWitch, setCamera, GLIDE, made } from '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/coven_chars.js';
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight); document.body.appendChild(renderer.domElement);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#8f93b8');
scene.add(new THREE.HemisphereLight('#f4f0ff', '#6a6480', 2.2));
const sun = new THREE.DirectionalLight('#fff4e0', 2.4); sun.position.set(3, 6, 2); scene.add(sun);
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 500);
setCamera(camera);
const want = new URLSearchParams(location.search).get('who') || 'both';
const W = {};
for (const k of ['io', 'kore']) { if (want !== 'both' && want !== k) continue; const m = makeWitch(k); scene.add(m.root); W[k] = { m, pos: new THREE.Vector3(k === 'io' ? 0 : 2.6, 50, 0), yaw: 0 }; m.root.position.copy(W[k].pos); }
let T = 0;
// one step: every witch moves at `speed` along her facing, with the air state given
function step(n, dt, air, airborne = true, turn = 0) {
  for (let i = 0; i < n; i++) { T += dt;
    for (const k in W) { const w = W[k]; w.yaw += turn * dt; w.pos.x += Math.sin(w.yaw) * (air.speed || 0) * dt; w.pos.z += Math.cos(w.yaw) * (air.speed || 0) * dt; w.pos.y += (air.vy || 0) * dt * 0;
      w.m.root.position.copy(w.pos); w.m.root.rotation.y = w.yaw; animateWitch(w.m, dt, airborne ? 0 : (air.speed || 0), airborne, T, air); } }
}
function view(who, name, dist = 3.6, h = 1.0) {
  for (const k in W) { W[k].m.root.visible = k === who || name === 'both'; if (W[k].m.fx) W[k].m.fx.visible = W[k].m.root.visible; }
  const w = W[who], f = new THREE.Vector3(Math.sin(w.yaw), 0, Math.cos(w.yaw)), r = new THREE.Vector3(Math.cos(w.yaw), 0, -Math.sin(w.yaw)), c = w.pos.clone().add(new THREE.Vector3(0, h, 0));
  const P = { behind: f.clone().multiplyScalar(-dist).add(new THREE.Vector3(0, dist * 0.32, 0)), side: r.clone().multiplyScalar(-dist), front34: f.clone().multiplyScalar(dist * 0.72).addScaledVector(r, -dist * 0.62).add(new THREE.Vector3(0, dist * 0.12, 0)),
    top: new THREE.Vector3(0, dist, 0.01), below: f.clone().multiplyScalar(-dist * 0.8).add(new THREE.Vector3(0, -dist * 0.35, 0)), front: f.clone().multiplyScalar(dist) }[name];
  camera.position.copy(c).add(P); camera.lookAt(c); camera.updateMatrixWorld(); renderer.render(scene, camera);
}
window.LAB = { W, step, view, GLIDE, made, THREE, scene, camera, renderer };
window.__ready = true;

// ---------------------------------------------------------------- the veil test (Dec 7): Kore moved the way the game moves her
// A small copy of the meadow's own movement rules (meadow_play.js stepWitch): speed changes at once, she turns toward
// where she is going at 12 a second, jumps at 7.8 m/s, falls at 20 m/s2, dashes at 19 m/s for 0.22 s.
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const K = W.kore, G0 = 50;
const st = { vy: 0, ground: true, dashT: 0, dashDir: V3(0, 0, 1), soar: false, t: 0 };
function koreReset() { K.pos.set(2.6, G0, 0); K.yaw = 0; Object.assign(st, { vy: 0, ground: true, dashT: 0, soar: false, t: 0 }); const C = K.m.coven; if (C.stop) C.stop(); C.setStance(''); K.m.root.position.copy(K.pos); K.m.root.rotation.y = 0; if (C.reset) C.reset();
  for (let i = 0; i < 40; i++) { T += 1 / 60; animateWitch(K.m, 1 / 60, 0, false, T, { glide: false, vy: 0, speed: 0 }); } }
// one frame of a scene: cmd(t) -> { vx, vz (m/s wanted), jump, dash, play, glide }
function koreFrame(cmd, dt) {
  const c = cmd(st.t) || {}; st.t += dt; T += dt; const C = K.m.coven;
  let vx = c.vx || 0, vz = c.vz || 0;
  if (c.dash && st.dashT <= 0) { st.dashT = 0.22; const l = Math.hypot(vx, vz); st.dashDir = l > 0.01 ? V3(vx / l, 0, vz / l) : V3(Math.sin(K.yaw), 0, Math.cos(K.yaw)); }
  if (st.dashT > 0) { st.dashT -= dt; vx = st.dashDir.x * (st.soar ? 26 : 19); vz = st.dashDir.z * (st.soar ? 26 : 19); }
  if (c.play) C.play(c.play, true);
  if (c.soar != null) { st.soar = c.soar; if (c.soar) { st.ground = false; } }
  if (c.drop) { K.pos.y = G0 + c.drop; st.ground = false; st.vy = 0; }
  K.pos.x += vx * dt; K.pos.z += vz * dt;
  if (c.jump && st.ground) { st.vy = 7.8; st.ground = false; }
  if (!st.ground) { if (st.soar) st.vy += (-2.4 - st.vy) * Math.min(1, dt * 3); else st.vy -= 20 * dt; K.pos.y += st.vy * dt; if (K.pos.y <= G0) { K.pos.y = G0; st.ground = true; st.vy = 0; st.soar = false; } }
  const hs = Math.hypot(vx, vz);
  if (hs > 0.3) { const d = ((Math.atan2(vx, vz) - K.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; K.yaw += d * Math.min(1, dt * 12); }
  K.m.root.position.copy(K.pos); K.m.root.rotation.y = K.yaw;
  animateWitch(K.m, dt, st.soar ? 0 : hs, !st.ground, T, { glide: !st.ground && st.soar, vy: st.vy, speed: hs, dash: st.dashT > 0, dive: false });
}
const RUN = 7;
const SCENES = {
  'run-stop': { len: 2.2, cmd: (t) => (t < 1.2 ? { vz: RUN } : {}) },
  'sharp-turn': { len: 2.6, cmd: (t) => (t < 0.9 ? { vz: RUN } : t < 1.7 ? { vz: -RUN } : { vx: RUN }) },
  'dash': { len: 1.8, cmd: (t) => (t < 0.6 ? { vz: RUN } : t < 0.85 ? { vz: RUN, dash: true } : {}) },
  'jump-land': { len: 2.2, cmd: (t) => (t < 1.6 ? { vz: RUN, jump: t > 0.5 && t < 0.6 } : {}) },
  'long-fall': { len: 2.2, cmd: (t) => (t < 0.02 ? { drop: 14 } : {}) },
  'spin (her twirl)': { len: 3.2, cmd: (t) => (t > 0.2 && t < 0.2 + 0.11 ? { play: 'twirl' } : {}), once: true },
  'strike (Gilded Rebuke)': { len: 3.0, cmd: (t) => (t > 0.2 && t < 0.2 + 0.11 ? { play: 'g_rebuke' } : {}), once: true },
  'dance': { len: 4.0, cmd: (t) => (t > 0.2 && t < 0.2 + 0.11 ? { play: 'dance' } : {}), once: true },
  'glide (new pose)': { len: 2.6, cmd: (t) => (t < 0.02 ? { drop: 60, soar: true, vz: 14 } : { vz: 14 }) },
};
// ---- how much of her face is covered: rays from points on her face, straight out to a viewer in front and at 40 degrees to each side
const _m = new THREE.Matrix4(); let headB = null;
function coverage() {
  const veil = K.m.veil, D = veil.debug, pos = D.pos, NC = D.NC, NR = D.NR; if (!headB) K.m.coven.root.traverse((o) => { if (o.isBone && o.name === 'head') headB = o; });
  K.m.root.updateMatrixWorld(true); _m.copy(headB.matrixWorld).invert(); const e = _m.elements, R = headB.userData.rest, n = NC * NR, L = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = i * 3, x = pos[a], y = pos[a + 1], z = pos[a + 2]; L[a] = e[0] * x + e[4] * y + e[8] * z + e[12] + R.x; L[a + 1] = e[1] * x + e[5] * y + e[9] * z + e[13] + R.y; L[a + 2] = e[2] * x + e[6] * y + e[10] * z + e[14] + R.z; }
  const out = {}; { let sw = 0; for (let c = 0; c < NC; c++) { const i = ((NR - 1) * NC + c) * 3, q = D.restPt(c, NR - 1); sw += Math.hypot(L[i] - q[0], L[i + 1] - q[1], L[i + 2] - q[2]); } out.hem = sw / NC; }       // how far the hem is from its laid-out place, on average (metres)
  for (const [name, ang] of [['front', 0], ['left', 40], ['right', -40]]) {
    const ph = ang * Math.PI / 180, dx = Math.sin(ph), dz = Math.cos(ph); let tot = 0, cov = 0;
    for (let ai = -55; ai <= 55; ai += 10) { const a = ai * Math.PI / 180; if (Math.cos(a - ph) < 0.5) continue;
      for (let Y = 1.430; Y <= 1.5401; Y += 0.010) { const P = D.headPt(a, Y, 0.001); tot++; let hit = false;
        for (let r = 0; r < NR - 1 && !hit; r++) for (let c = 0; c < NC - 1 && !hit; c++) { const i0 = (r * NC + c) * 3, i1 = i0 + 3, i2 = i0 + NC * 3, i3 = i2 + 3;
          if (rayTri(P, dx, dz, L, i0, i2, i1) || rayTri(P, dx, dz, L, i1, i2, i3)) hit = true; }
        if (hit) cov++; } }
    out[name] = cov / tot;
  }
  return out;
}
function rayTri(P, dx, dz, L, a, b, c) {       // ray from P along (dx, 0, dz)
  const e1x = L[b] - L[a], e1y = L[b + 1] - L[a + 1], e1z = L[b + 2] - L[a + 2], e2x = L[c] - L[a], e2y = L[c + 1] - L[a + 1], e2z = L[c + 2] - L[a + 2];
  const px = -dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) return false;
  const inv = 1 / det, tx = P[0] - L[a], ty = P[1] - L[a + 1], tz = P[2] - L[a + 2], u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) return false;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dz * qz) * inv; if (v < 0 || u + v > 1) return false;
  return (e2x * qx + e2y * qy + e2z * qz) * inv > 0;
}
// run a scene; returns the least covered her face ever was, and when. stopAt: stop at that frame (for a picture)
function veilRun(name, dt, stopAt) {
  const S = SCENES[name]; koreReset(); const N = Math.round(S.len / dt); let worst = { front: 1, side: 1, min: 1, frame: 0 }, sum = 0, hemMax = 0, hemSum = 0;
  for (let i = 0; i < N; i++) { koreFrame(S.cmd, dt); const c = coverage(), side = Math.min(c.left, c.right), m = Math.min(c.front, side); sum += c.front; hemMax = Math.max(hemMax, c.hem); hemSum += c.hem;
    if (m < worst.min) worst = { front: c.front, side, min: m, frame: i }; if (c.front < worst.frontMin || worst.frontMin === undefined) { worst.frontMin = c.front; } if (side < worst.sideMin || worst.sideMin === undefined) worst.sideMin = side;
    if (stopAt != null && i === stopAt) return { at: i, front: c.front, side }; }
  return { frames: N, worstFrame: worst.frame, frontMin: +worst.frontMin.toFixed(3), sideMin: +worst.sideMin.toFixed(3), frontAvg: +(sum / N).toFixed(3), hemMaxCm: +(hemMax * 100).toFixed(1), hemAvgCm: +(hemSum / N * 100).toFixed(1) };
}
// a close picture of her face: from straight in front of her head, or three-quarters
function faceView(ang) {
  for (const k in W) { W[k].m.root.visible = k === 'kore'; if (W[k].m.fx) W[k].m.fx.visible = k === 'kore'; }
  K.m.root.updateMatrixWorld(true); const hp = new THREE.Vector3().setFromMatrixPosition(headB.matrixWorld), q = new THREE.Quaternion().setFromRotationMatrix(headB.matrixWorld);
  const d = V3(Math.sin(ang * Math.PI / 180), 0.05, Math.cos(ang * Math.PI / 180)).applyQuaternion(q), up = V3(0, 1, 0).applyQuaternion(q), c = hp.clone().addScaledVector(up, 0.085);
  camera.fov = 16; camera.updateProjectionMatrix(); camera.up.copy(up); camera.position.copy(c).addScaledVector(d, 1.9); camera.lookAt(c); camera.updateMatrixWorld(); renderer.render(scene, camera); camera.up.set(0, 1, 0); camera.fov = 38; camera.updateProjectionMatrix();
}
Object.assign(window.LAB, { SCENES, veilRun, faceView, coverage, koreReset, koreFrame, st });
