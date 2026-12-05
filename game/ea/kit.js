// Small modelling kit: build many detailed pieces, then merge them per bone so a
// character costs only a handful of draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const E = new THREE.Euler(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), SV = new THREE.Vector3(), PV = new THREE.Vector3();

export function T(g, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  if (typeof s === 'number') s = [s, s, s];
  M.compose(PV.set(...p), Q.setFromEuler(E.set(...r)), SV.set(...s));
  g.applyMatrix4(M); return g;
}
export function prep(g) {
  let o = g.index ? g.toNonIndexed() : g;
  if (!o.attributes.uv) o.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(o.attributes.position.count * 2), 2));
  for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv', 'color', 'glow'].includes(k)) o.deleteAttribute(k);
  o.morphAttributes = {};
  return o;
}
export function paint(g, col, glow = 0, jitter = 0) {
  g = prep(g);
  const n = g.attributes.position.count, c = new Float32Array(n * 3), gl = new Float32Array(n);
  const cc = new THREE.Color(col);
  for (let i = 0; i < n; i++) {
    const k = jitter ? 1 + (Math.sin(i * 12.9898) * 43758.5453 % 1) * jitter : 1;
    c[i * 3] = cc.r * k; c[i * 3 + 1] = cc.g * k; c[i * 3 + 2] = cc.b * k; gl[i] = glow;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('glow', new THREE.BufferAttribute(gl, 1));
  return g;
}
// per-vertex paint from a function of position
export function paintFn(g, fn) {
  g = prep(g);
  const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), gl = new Float32Array(n), v = V3(), cc = new THREE.Color();
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i); const [col, glow] = fn(v, i); cc.set(col); c.set([cc.r, cc.g, cc.b], i * 3); gl[i] = glow || 0; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('glow', new THREE.BufferAttribute(gl, 1));
  return g;
}

export class Rig {
  constructor() { this.bins = new Map(); }
  add(bone, g, key) {
    if (!this.bins.has(bone)) this.bins.set(bone, new Map());
    const b = this.bins.get(bone); if (!b.has(key)) b.set(key, []);
    b.get(key).push(prep(g));
    return g;
  }
  finish(mats) {
    let tris = 0;
    for (const [bone, b] of this.bins) for (const [key, gs] of b) {
      const g = mergeGeometries(gs, false); if (!g) { console.warn('merge failed', key); continue; }
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mats[key]); m.frustumCulled = false; bone.add(m);
      tris += g.attributes.position.count / 3;
    }
    this.tris = tris; return tris;
  }
}

// tapered tube along points; rad(u) gives radius
export function tube(points, rad, tub = 20, radial = 10, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.TubeGeometry(curve, tub, 1, radial, closed);
  const p = g.attributes.position, v = V3();
  for (let i = 0; i <= tub; i++) {
    const c = curve.getPointAt(i / tub), r = typeof rad === 'function' ? rad(i / tub) : rad;
    for (let j = 0; j <= radial; j++) { const id = i * (radial + 1) + j; v.fromBufferAttribute(p, id).sub(c).multiplyScalar(r).add(c); p.setXYZ(id, v.x, v.y, v.z); }
  }
  g.computeVertexNormals(); g.userData.curve = curve; return g;
}
export function lathe(prof, seg = 32, phiStart = 0, phiLen = Math.PI * 2) {
  return new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), seg, phiStart, phiLen);
}
export function ell(rx, ry, rz, w = 24, h = 16) { return new THREE.SphereGeometry(1, w, h).scale(rx, ry, rz); }
// move each vertex with fn(v) -> new position (in place)
export function warp(g, fn) {
  const p = g.attributes.position, v = V3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v, i); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
// radial cloth folds around the Y axis, stronger lower down
export function folds(g, k = 9, amp = 0.06, top = 0, seed = 1) {
  return warp(g, v => {
    const a = Math.atan2(v.x, v.z), r = Math.hypot(v.x, v.z), depth = Math.max(0, top - v.y);
    const f = 1 + amp * depth * (Math.sin(a * k + seed) * 0.7 + Math.sin(a * k * 2.3 + seed * 3 + v.y * 4) * 0.3);
    v.x *= f; v.z *= f; void r;
  });
}
// fur / feather tufts scattered over a surface
export function tufts(src, n, len, colFn, dirFn, seed = 1, width = 0.35) {
  const g = src.index ? src.toNonIndexed() : src, p = g.attributes.position, N = g.attributes.normal;
  const pos = [], nor = [], col = [], gl = [];
  let s = seed;
  const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const a = V3(), b = V3(), c = V3(), na = V3(), pt = V3(), nn = V3(), cc = new THREE.Color();
  const tri = p.count / 3;
  for (let i = 0; i < n; i++) {
    const t = Math.floor(R() * tri) * 3;
    a.fromBufferAttribute(p, t); b.fromBufferAttribute(p, t + 1); c.fromBufferAttribute(p, t + 2);
    let u = R(), w = R(); if (u + w > 1) { u = 1 - u; w = 1 - w; }
    pt.copy(a).addScaledVector(b.clone().sub(a), u).addScaledVector(c.clone().sub(a), w);
    na.fromBufferAttribute(N, t).normalize();
    const d = dirFn(pt, na).normalize();
    const L = len * (0.6 + R() * 0.8);
    const side = V3().crossVectors(na, d).normalize().multiplyScalar(L * width);
    const tip = pt.clone().addScaledVector(d, L).addScaledVector(na, L * 0.35);
    const base0 = pt.clone().sub(side), base1 = pt.clone().add(side);
    const [hex, glow] = colFn(pt, R());
    cc.set(hex);
    for (const q of [base0, base1, tip]) { pos.push(q.x, q.y, q.z); nn.copy(na); nor.push(nn.x, nn.y, nn.z); col.push(cc.r, cc.g, cc.b); gl.push(glow || 0); }
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  o.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); o.setAttribute('glow', new THREE.Float32BufferAttribute(gl, 1));
  return o;
}
export function seeded(seed) { let s = seed | 0 || 1; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
// MeshStandardMaterial that reads per-vertex colour + glow
export function glowMat(opts = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, ...opts });
  m.onBeforeCompile = sh => {
    sh.uniforms.uGlowK = { value: 1 };
    m.userData.sh = sh;
    sh.vertexShader = 'attribute float glow;\nvarying float vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    sh.fragmentShader = 'varying float vGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow;');
  };
  return m;
}
