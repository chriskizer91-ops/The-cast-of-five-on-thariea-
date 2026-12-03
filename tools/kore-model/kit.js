// Modelling kit for the faceted character models (adapted from the Eleven Altars witch kit, wkit.js).
// Every surface is a function of (u, v). Units are turnaround pixels: 842 px = 1 model unit, y up from the soles,
// x to her left, z toward the front. The GLB writer scales to model units at the very end.
// What is new here: grids take explicit u / v stations (so zigzag points and fold creases land exactly on a vertex),
// facet jitter (so flat shading reads as hand-cut facets, not stripes), random quad diagonals, and real cloth
// thickness (shell) with a separate rim strip for gold edging.
import * as THREE from 'three';

export const TAU = Math.PI * 2, PI = Math.PI;
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const tri = x => { x -= Math.floor(x); return 1 - Math.abs(x * 2 - 1); }; // 0..1..0, peak at .5
export function seeded(seed) { let s = (seed | 0) % 2147483647 || 1; if (s < 0) s += 2147483646; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
export function hash(a, b = 0, c = 0) { let n = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1440670441)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16; return (n >>> 0) / 4294967296; }
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export function fbm(x, y, o = 3) { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += (noise(x, y) * 2 - 1) * a; n += a; a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.3; } return s / n; }
// piecewise profile through rows [t, a, b, ...] -> [a, b, ...] (half-smoothed, like the Eleven Altars kit)
export function pw(rows, smooth = 0.5) {
  return t => {
    let i = 0; while (i < rows.length - 2 && t > rows[i + 1][0]) i++;
    const A = rows[i], B = rows[i + 1], k = clamp((t - A[0]) / (B[0] - A[0] || 1));
    const s = k * k * (3 - 2 * k) * smooth + k * (1 - smooth);
    const out = []; for (let j = 1; j < A.length; j++) out.push(A[j] + (B[j] - A[j]) * s); return out;
  };
}
export const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
// stations between key values, each gap cut into `per` pieces (keys keep their exact values)
export function stations(keys, per) { const out = [keys[0]]; for (let i = 1; i < keys.length; i++) for (let j = 1; j <= per; j++) out.push(lerp(keys[i - 1], keys[i], j / per)); return out; }

const _p = new THREE.Vector3();
let SEED = 1;
// Detail level. The game model is built with f = k = 1; the detailed model that is baked onto it splits every gap
// between stations into f pieces (station lists) or multiplies plain counts by k, so the two share one UV layout.
export const LOD = { f: 1, k: 1, jn: 1, hi: false };
export function resetSeed() { SEED = 1; }
const refine = (st, f) => { const o = [st[0]]; for (let i = 1; i < st.length; i++) for (let j = 1; j <= f; j++) o.push(lerp(st[i - 1], st[i], j / f)); return o; };
// ------------------------------------------------------------------ grids
// fn(u, v, out) fills a point. us / vs: arrays of stations (or counts -> even 0..1).
// o.wrap: u closes (last column meets the first). o.jit = { u, v, n, lockU: i => bool, lockV: j => bool }:
//   u / v move interior stations by up to that fraction of the local gap; n pushes along the normal by up to n px.
// o.uvU / o.uvV map a station to texture 0..1 (default: normalised station).
export function grid(fn, us, vs, o = {}) {
  const seed = SEED++ * 7919;
  if (!LOD.hi) return gridCore(fn, us, vs, o, seed, 1, 1, 1);
  // the detailed model: the game model's facets, each split into smaller facets that also follow the true shape
  const us0 = typeof us === 'number' ? range(0, 1, us) : us, vs0 = typeof vs === 'number' ? range(0, 1, vs) : vs;
  let fu = 1, fv = 1, uh, vh;
  if (typeof us === 'number') uh = range(0, 1, us < 3 ? us : Math.round(us * LOD.k)); else { uh = refine(us, LOD.f); fu = LOD.f; }
  if (typeof vs === 'number') vh = range(0, 1, vs < 3 ? vs : Math.round(vs * LOD.k)); else { vh = refine(vs, LOD.f); fv = LOD.f; }
  const lo = gridCore(fn, us0, vs0, o, seed, 1, 1, 1), loS = gridCore(fn, us0, vs0, { ...o, jit: null }, seed, 1, 1, 1);
  const hi = gridCore(fn, uh, vh, o, seed + 5, o.jit && o.jit.hiN !== undefined ? o.jit.hiN : LOD.jn, fu, fv), hiS = gridCore(fn, uh, vh, { ...o, jit: null }, seed + 5, 1, fu, fv);
  const W0 = us0.length, H0 = vs0.length, W = uh.length, H = vh.length, LP = lo.attributes.position.array, SP = loS.attributes.position.array;
  const HP = hi.attributes.position.array, HS = hiS.attributes.position.array;
  const find = (st, x) => { let i = 0; while (i < st.length - 2 && x > st[i + 1]) i++; return i; };
  const bary = (P, a, b, c, d, s, t, alt, out) => {
    for (let k = 0; k < 3; k++) {
      const A = P[a * 3 + k], B = P[b * 3 + k], C = P[c * 3 + k], D = P[d * 3 + k];
      out[k] = alt ? (t >= s ? A + t * (B - A) + s * (D - B) : A + s * (C - A) + t * (D - C))
                   : (s + t <= 1 ? A + s * (C - A) + t * (B - A) : D + (1 - s) * (B - D) + (1 - t) * (C - D));
    }
  };
  const f1 = [0, 0, 0], f2 = [0, 0, 0];
  for (let j = 0; j < H; j++) {
    const jj = find(vs0, vh[j]), t = clamp((vh[j] - vs0[jj]) / (vs0[jj + 1] - vs0[jj] || 1));
    for (let i = 0; i < W; i++) {
      const ii = find(us0, uh[i]), s = clamp((uh[i] - us0[ii]) / (us0[ii + 1] - us0[ii] || 1));
      const a = jj * W0 + ii, b = a + W0, c = a + 1, d = b + 1, alt = o.diag === 'fixed' ? false : hash(ii, jj, seed + 2) > 0.5, q = (j * W + i) * 3;
      bary(LP, a, b, c, d, s, t, alt, f1); bary(SP, a, b, c, d, s, t, alt, f2);
      for (let k = 0; k < 3; k++) HP[q + k] = f1[k] + (HP[q + k] - HS[q + k]) + (HS[q + k] - f2[k]);
    }
  }
  if (o.wrap) for (let j = 0; j < H; j++) { const a = j * W, b = j * W + W - 1; for (let k = 0; k < 3; k++) HP[b * 3 + k] = HP[a * 3 + k]; }
  hi.attributes.normal.array.set(gridNormals(HP, W, H, o.wrap, hi.index.array));
  return hi;
}
function gridCore(fn, us, vs, o, seed, jn, fu, fv) {
  if (typeof us === 'number') us = range(0, 1, us); if (typeof vs === 'number') vs = range(0, 1, vs);
  const W = us.length, H = vs.length, n = W * H, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let J = o.jit;
  if (J) { J = { ...J }; if (J.n) J.n *= jn; if (J.lockU && fu > 1) { const L0 = J.lockU; J.lockU = i => i % fu === 0 && L0(i / fu); } if (J.lockV && fv > 1) { const L0 = J.lockV; J.lockV = j => j % fv === 0 && L0(j / fv); } }
  const u0 = us[0], u1 = us[W - 1], v0 = vs[0], v1 = vs[H - 1];
  for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) {
    let u = us[i], v = vs[j];
    if (J) {
      const ii = o.wrap && i === W - 1 ? 0 : i;
      if (J.u && i > 0 && i < W - 1 && !(J.lockU && J.lockU(i))) { const du = Math.min(us[i] - us[i - 1], us[i + 1] - us[i]); u += (hash(ii, j, seed) - 0.5) * 2 * J.u * du; }
      else if (J.u && o.wrap && (i === 0 || i === W - 1) && !(J.lockU && J.lockU(0))) { const du = Math.min(us[1] - us[0], us[W - 1] - us[W - 2]); const d = (hash(0, j, seed) - 0.5) * 2 * J.u * du; u += d; }
      if (J.v && j > 0 && j < H - 1 && !(J.lockV && J.lockV(j))) { const dv = Math.min(vs[j] - vs[j - 1], vs[j + 1] - vs[j]); v += (hash(ii, j, seed + 1) - 0.5) * 2 * J.v * dv; }
    }
    fn(u, v, _p); pos[q * 3] = _p.x; pos[q * 3 + 1] = _p.y; pos[q * 3 + 2] = _p.z;
    uv[q * 2] = o.uvU ? o.uvU(us[i], i) : (us[i] - u0) / (u1 - u0 || 1); uv[q * 2 + 1] = o.uvV ? o.uvV(vs[j], j) : (vs[j] - v0) / (v1 - v0 || 1);
  }
  const idx = new Uint32Array((W - 1) * (H - 1) * 6);
  for (let j = 0, t = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const a = j * W + i, b = a + W, c = a + 1, d = b + 1;
    const alt = o.diag === 'fixed' ? false : hash(i, j, seed + 2) > 0.5;
    let T6 = alt ? [a, b, d, a, d, c] : [a, b, c, b, d, c];
    if (o.flip) T6 = [T6[0], T6[2], T6[1], T6[3], T6[5], T6[4]];
    for (const k of T6) idx[t++] = k;
  }
  if (o.wrap) for (let j = 0; j < H; j++) { const a = j * W, b = j * W + W - 1; for (let k = 0; k < 3; k++) pos[b * 3 + k] = pos[a * 3 + k]; }
  let nrm = gridNormals(pos, W, H, o.wrap, idx);
  if (J && J.n) {
    for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) {
      if ((j === 0 && !J.nEdge) || (j === H - 1 && !J.nEdge)) continue;
      const ii = o.wrap && i === W - 1 ? 0 : i, h = (hash(ii, j, seed + 3) - 0.5) * 2 * J.n * (J.nf ? J.nf(us[i], vs[j]) : 1);
      pos[q * 3] += nrm[q * 3] * h; pos[q * 3 + 1] += nrm[q * 3 + 1] * h; pos[q * 3 + 2] += nrm[q * 3 + 2] * h;
    }
    if (o.wrap) for (let j = 0; j < H; j++) { const a = j * W, b = j * W + W - 1; for (let k = 0; k < 3; k++) pos[b * 3 + k] = pos[a * 3 + k]; }
    nrm = gridNormals(pos, W, H, o.wrap, idx);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.userData.W = W; g.userData.H = H; g.userData.wrap = !!o.wrap;
  return g;
}
function gridNormals(pos, W, H, wrap, idx) {
  const n = W * H, nrm = new Float32Array(n * 3);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const e1x = pos[b] - pos[a], e1y = pos[b + 1] - pos[a + 1], e1z = pos[b + 2] - pos[a + 2];
    const e2x = pos[c] - pos[a], e2y = pos[c + 1] - pos[a + 1], e2z = pos[c + 2] - pos[a + 2];
    const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    for (const k of [a, b, c]) { nrm[k] += nx; nrm[k + 1] += ny; nrm[k + 2] += nz; }
  }
  if (wrap) for (let j = 0; j < H; j++) { const a = j * W * 3, b = (j * W + W - 1) * 3; for (let k = 0; k < 3; k++) { const s = nrm[a + k] + nrm[b + k]; nrm[a + k] = s; nrm[b + k] = s; } }
  for (const j of [0, H - 1]) { // poles
    const a = j * W * 3, m = (j * W + (W >> 1)) * 3;
    if (Math.abs(pos[a] - pos[m]) + Math.abs(pos[a + 1] - pos[m + 1]) + Math.abs(pos[a + 2] - pos[m + 2]) < 1e-5) {
      let sx = 0, sy = 0, sz = 0; for (let i = 0; i < W; i++) { const q = (j * W + i) * 3; sx += nrm[q]; sy += nrm[q + 1]; sz += nrm[q + 2]; }
      for (let i = 0; i < W; i++) { const q = (j * W + i) * 3; nrm[q] = sx; nrm[q + 1] = sy; nrm[q + 2] = sz; }
    }
  }
  for (let i = 0; i < n; i++) { const q = i * 3, l = Math.hypot(nrm[q], nrm[q + 1], nrm[q + 2]) || 1; nrm[q] /= l; nrm[q + 1] /= l; nrm[q + 2] /= l; }
  return nrm;
}
// Real cloth thickness: an inner copy pushed back by t (the back face) and rim strips that close the chosen
// edges ('top', 'bot', 'left', 'right'). Returns { body, rim }: the rim is its own geometry so it can be gold.
export function shell(g, t, edges = ['bot', 'left', 'right'], rimUV = null) {
  const W = g.userData.W, H = g.userData.H, P = g.attributes.position.array, N = g.attributes.normal.array, UV = g.attributes.uv.array, n = W * H;
  const pos = new Float32Array(n * 6), uv = new Float32Array(n * 4);
  pos.set(P, 0); uv.set(UV, 0);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pos[(n + i) * 3 + k] = P[i * 3 + k] - N[i * 3 + k] * t;
  for (let i = 0; i < n; i++) { uv[(n + i) * 2] = UV[i * 2]; uv[(n + i) * 2 + 1] = UV[i * 2 + 1]; }
  const I = g.index.array, idx = new Uint32Array(I.length * 2); idx.set(I, 0);
  for (let i = 0; i < I.length; i += 3) { idx[I.length + i] = I[i] + n; idx[I.length + i + 1] = I[i + 2] + n; idx[I.length + i + 2] = I[i + 1] + n; }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.BufferAttribute(pos, 3)); body.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); body.setIndex(new THREE.BufferAttribute(idx, 1));
  body.computeVertexNormals();
  // rim: one strip per edge, from the front surface to the back surface
  const loops = [];
  if (edges.includes('bot')) loops.push(Array.from({ length: W }, (_, i) => (H - 1) * W + i));
  if (edges.includes('top')) loops.push(Array.from({ length: W }, (_, i) => W - 1 - i));
  if (edges.includes('left')) loops.push(Array.from({ length: H }, (_, j) => (H - 1 - j) * W));
  if (edges.includes('right')) loops.push(Array.from({ length: H }, (_, j) => j * W + W - 1));
  const rp = [], ru = [], ri = [];
  for (const L of loops) {
    const base = rp.length / 3;
    for (let k = 0; k < L.length; k++) {
      const q = L[k];
      rp.push(P[q * 3], P[q * 3 + 1], P[q * 3 + 2]); rp.push(P[q * 3] - N[q * 3] * t, P[q * 3 + 1] - N[q * 3 + 1] * t, P[q * 3 + 2] - N[q * 3 + 2] * t);
      ru.push(k / (L.length - 1), 0, k / (L.length - 1), 1);
    }
    for (let k = 0; k < L.length - 1; k++) { const a = base + k * 2, b = a + 1, c = a + 2, d = a + 3; ri.push(a, c, b, b, c, d); }
  }
  const rim = new THREE.BufferGeometry();
  rim.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rp), 3)); rim.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(ru), 2));
  rim.setIndex(new THREE.BufferAttribute(new Uint32Array(ri), 1)); rim.computeVertexNormals();
  return { body, rim };
}
// a point list as a smooth tube. rad(v, th) -> radius or [rn, rb]. u around, v along.
export function tube(points, rad, nAround = 10, nAlong = 20, o = {}) {
  const curve = points instanceof THREE.Curve ? points : new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const N = 128, fr = curve.computeFrenetFrames(N, false), c = V3(), a = V3(), b = V3();
  if (o.up) { // stable frames: normal = projection of a fixed up vector
    for (let i = 0; i <= N; i++) { const T = fr.tangents[i]; const nn = o.up.clone().addScaledVector(T, -o.up.dot(T)); if (nn.lengthSq() < 1e-8) nn.set(1, 0, 0); nn.normalize(); fr.normals[i].copy(nn); fr.binormals[i].crossVectors(T, nn).normalize(); }
  }
  const rf = typeof rad === 'function' ? rad : () => rad;
  const g = grid((u, v, p) => {
    curve.getPointAt(clamp(v), c);
    const f = clamp(v) * N, i = Math.min(N - 1, Math.floor(f)), t = f - i;
    a.copy(fr.normals[i]).lerp(fr.normals[i + 1], t).normalize(); b.copy(fr.binormals[i]).lerp(fr.binormals[i + 1], t).normalize();
    const th = u * TAU + (o.twist || 0) * v, r = rf(v, th), rn = r.length ? r[0] : r, rb = r.length ? r[1] : r;
    p.copy(c).addScaledVector(a, Math.cos(th) * rn).addScaledVector(b, -Math.sin(th) * rb);
  }, typeof nAround === 'number' ? nAround : nAround, typeof nAlong === 'number' ? nAlong : nAlong, { wrap: true, ...o });
  g.userData.curve = curve; return g;
}
// ellipsoid: u around (0 = +Z, toward +X), v from the top pole down. warp(p, a, v) may reshape.
export function ell(rx, ry, rz, nu = 24, nv = 16, o = {}) {
  const w = o.warp;
  return grid((u, v, p) => { const a = u * TAU, f = v * PI, s = Math.sin(f); p.set(s * Math.sin(a) * rx, Math.cos(f) * ry, s * Math.cos(a) * rz); if (w) w(p, a, v); }, nu, nv, { wrap: true, ...o });
}
// lathe around Y: prof(v) -> [r, y]; u is the angle 0..TAU from +Z toward +X
export function lathe(prof, nu, nv, o = {}) {
  return grid((u, v, p) => { const a = u * TAU, [r, y] = prof(v, a); p.set(Math.sin(a) * r * (o.sx || 1), y, Math.cos(a) * r * (o.sz || 1)); if (o.post) o.post(p, a, v); }, nu, nv, { wrap: true, ...o });
}
// box with a soft bevel (an ellipsoid pushed toward a box)
export function rbox(w, h, d, n = 12, sharp = 6) {
  const e = 2 / sharp;
  return ell(1, 1, 1, n * 2, n, { warp: p => { const f = q => Math.sign(q) * Math.pow(Math.abs(q), e); p.set(f(p.x) * w / 2, f(p.y) * h / 2, f(p.z) * d / 2); }, diag: 'fixed' });
}
export function torus(R, r, ns = 8, nt = 24, arc = TAU) {
  return grid((u, v, p) => { const a = v * arc, b = u * TAU, rr = R + r * Math.cos(b); p.set(Math.cos(a) * rr, Math.sin(a) * rr, r * Math.sin(b)); }, ns, nt, { wrap: true, diag: 'fixed' });
}
// disc / cap (fan as a grid with a collapsed centre)
export function disc(r, n = 16, o = {}) { return grid((u, v, p) => { const a = u * TAU; p.set(Math.sin(a) * r * v, 0, Math.cos(a) * r * v); }, n, 2, { wrap: true, flip: o.flip, diag: 'fixed' }); }

// apply a transform (position, euler rotation, scale)
const _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _E = new THREE.Euler(), _S = new THREE.Vector3(), _P = new THREE.Vector3();
export function T(g, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  if (typeof s === 'number') s = [s, s, s];
  _M.compose(_P.set(...p), _Q.setFromEuler(_E.set(...r)), _S.set(...s));
  g.applyMatrix4(_M);
  if (s[0] * s[1] * s[2] < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } }
  return g;
}
export function mirrorX(g) { return T(g, [0, 0, 0], [0, 0, 0], [-1, 1, 1]); }
export function G(g) {
  if (!g.index) { const n = g.attributes.position.count, ix = new Uint32Array(n); for (let i = 0; i < n; i++) ix[i] = i; g.setIndex(new THREE.BufferAttribute(ix, 1)); }
  else if (!(g.index.array instanceof Uint32Array)) g.setIndex(new THREE.BufferAttribute(new Uint32Array(g.index.array), 1));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ atlas
export class Atlas {
  constructor(size = 2048, cs = 1) { this.S = size; this.cs = cs; this.charts = []; this.sw = new Map(); this.cell = 8; this.packed = false; }
  chart(w, h, paint, name = '') { const c = { x: 0, y: 0, w: Math.round(w * this.cs), h: Math.round(h * this.cs), nw: w, nh: h, paint, name }; this.charts.push(c); return c; }
  pack() { // shelf-pack, tallest first; shrinks every chart a little until they all fit
    if (this.packed) return; this.packed = true;
    const swRows = Math.ceil(64 / Math.floor(this.S / this.cell)) + 1, limit = this.S - swRows * this.cell - 4;
    for (let tries = 0; tries < 60; tries++) {
      for (const c of this.charts) { c.w = Math.max(4, Math.round(c.nw * this.cs)); c.h = Math.max(4, Math.round(c.nh * this.cs)); }
      const Gp = 6, order = this.charts.map((c, i) => [c, i]).sort((a, b) => b[0].h - a[0].h || a[1] - b[1]);
      let x = 4, y = 4, rowH = 0, ok = true;
      for (const [c] of order) { if (c.w > this.S - 8) { ok = false; break; } if (x + c.w + Gp > this.S) { x = 4; y += rowH + Gp; rowH = 0; } c.x = x; c.y = y; x += c.w + Gp; rowH = Math.max(rowH, c.h); }
      this.usedH = y + rowH;
      if (ok && this.usedH <= limit) return;
      this.cs *= 0.96;
    }
    throw new Error('atlas full');
  }
  swatch(col) {
    if (!this.sw.has(col)) this.sw.set(col, this.sw.size);
    const i = this.sw.get(col), per = Math.floor(this.S / this.cell), cx = i % per, cy = Math.floor(i / per);
    return [(cx + 0.5) * this.cell / this.S, (this.S - (cy + 0.5) * this.cell) / this.S]; // canvas / glTF convention
  }
  paint(ctx) {
    const S = this.S; this.pack();
    ctx.fillStyle = '#5a2a36'; ctx.fillRect(0, 0, S, S);
    for (const c of this.charts) {
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(c.w / c.nw, c.h / c.nh);
      if (c.paint) c.paint(new Painter(ctx, c.nw, c.nh, c.name), c.nw, c.nh);
      ctx.restore();
    }
    const per = Math.floor(S / this.cell);
    for (const [col, i] of this.sw) { ctx.fillStyle = col; ctx.fillRect((i % per) * this.cell, S - (Math.floor(i / per) + 1) * this.cell, this.cell, this.cell); }
  }
}
export class Painter {
  constructor(c, w, h, name) { this.c = c; this.w = w; this.h = h; let s = 0; for (const ch of name + w + 'x' + h) s = (s * 31 + ch.charCodeAt(0)) | 0; this.R = seeded(s || 7); }
  base(col, g = 6) { this.c.fillStyle = col; this.c.fillRect(-g, -g, this.w + 2 * g, this.h + 2 * g); return this; }
  clip(fn) { const c = this.c; c.save(); c.beginPath(); c.rect(-6, -6, this.w + 12, this.h + 12); c.clip(); fn(c); c.restore(); return this; }
  // the hand-painted low-poly look: a jittered triangle mosaic, each facet a slightly different tone of the base
  facets(cols, cell = 26, alpha = 0.5) {
    const R = this.R, nx = Math.ceil(this.w / cell) + 2, ny = Math.ceil(this.h / cell) + 2, P = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) P.push([(i - 1 + (R() - 0.5) * 0.7 + (j % 2) * 0.5) * cell, (j - 1 + (R() - 0.5) * 0.7) * cell]);
    return this.clip(c => {
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const a = P[j * nx + i], b = P[j * nx + i + 1], d = P[(j + 1) * nx + i], e = P[(j + 1) * nx + i + 1];
        for (const t of (R() > 0.5 ? [[a, b, e], [a, e, d]] : [[a, b, d], [b, e, d]])) {
          c.globalAlpha = alpha * (0.4 + 0.6 * R()); c.fillStyle = cols[Math.floor(R() * cols.length)];
          c.beginPath(); c.moveTo(...t[0]); c.lineTo(...t[1]); c.lineTo(...t[2]); c.closePath(); c.fill();
        }
      }
      c.globalAlpha = 1;
    });
  }
  mottle(col, n = 40, rad = 60, alpha = 0.12) {
    return this.clip(c => {
      for (let i = 0; i < n; i++) { const x = this.R() * this.w, y = this.R() * this.h, r = rad * (0.5 + this.R()); const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = alpha * (0.5 + this.R()); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
      c.globalAlpha = 1;
    });
  }
  ink(col, fn, lw = 2) { return this.clip(c => { c.fillStyle = col; c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; fn(c); }); }
}
// motifs
export function star(k, x, y, r, n = 4, inner = 0.32, rot = 0) {
  k.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * PI / n, q = i % 2 ? r * inner : r; k[i ? 'lineTo' : 'moveTo'](x + Math.sin(a) * q, y - Math.cos(a) * q); } k.closePath(); k.fill();
}
export function leaf(k, x, y, len, wid, ang) { // almond leaf pointing along ang (0 = up)
  k.save(); k.translate(x, y); k.rotate(ang); k.beginPath(); k.moveTo(0, 0); k.quadraticCurveTo(wid, -len * 0.45, 0, -len); k.quadraticCurveTo(-wid, -len * 0.45, 0, 0); k.fill(); k.restore();
}
// a sprig: a gently curving stem from (x, y) going up (ang) with paired almond leaves, the art's gold vine motif
export function sprig(k, x, y, len, ang = 0, o = {}) {
  const n = o.pairs || 4, lw = o.lw || 2.2, wl = o.leaf || len * 0.22, bend = o.bend ?? 0.25, N = 20, pts = [];
  for (let i = 0; i <= N; i++) { const t = i / N, a = ang + bend * t; pts.push([x + Math.sin(ang) * len * t + Math.sin(a) * 0 + bend * len * 0.25 * t * t * Math.cos(ang), y - Math.cos(ang) * len * t + bend * len * 0.25 * t * t * Math.sin(ang)]); }
  k.lineWidth = lw; k.beginPath(); pts.forEach((p, i) => k[i ? 'lineTo' : 'moveTo'](...p)); k.stroke();
  const dirAt = i => { const p = pts[Math.max(0, i - 1)], q = pts[Math.min(N, i + 1)]; return Math.atan2(q[0] - p[0], -(q[1] - p[1])); };
  for (let i = 0; i < n; i++) {
    const t = 0.18 + 0.72 * i / Math.max(1, n - 0.5), j = Math.round(t * N), p = pts[j], d = dirAt(j), s = wl * (1 - 0.4 * t);
    for (const sd of (o.alt ? [i % 2 ? 1 : -1] : [-1, 1])) leaf(k, p[0], p[1], s, s * 0.46, d + sd * 0.95);
  }
  leaf(k, pts[N][0], pts[N][1], wl * 0.85, wl * 0.36, dirAt(N));
  if (o.curl) { const p = pts[0]; k.lineWidth = lw * 0.8; for (const sd of [-1, 1]) { k.beginPath(); k.arc(p[0] + sd * wl * 0.55, p[1] - wl * 0.1, wl * 0.45, sd > 0 ? PI : 0, sd > 0 ? PI * 2.3 : -PI * 1.3, sd < 0); k.stroke(); } }
}
// a wavy vine running along a line, leaves alternating
export function vine(k, x0, y0, x1, y1, o = {}) {
  const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(L / (o.step || 26))), amp = o.amp || 5, wl = o.leaf || 9;
  const dx = (x1 - x0) / L, dy = (y1 - y0) / L, nx = -dy, ny = dx, P = t => { const w = Math.sin(t * n * PI) * amp; return [x0 + dx * L * t + nx * w, y0 + dy * L * t + ny * w]; };
  k.lineWidth = o.lw || 1.8; k.beginPath(); for (let i = 0; i <= n * 8; i++) { const p = P(i / (n * 8)); k[i ? 'lineTo' : 'moveTo'](...p); } k.stroke();
  const base = Math.atan2(dx, -dy);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p = P(t), sd = i % 2 ? 1 : -1; leaf(k, p[0], p[1], wl, wl * 0.4, base + sd * 1.0); if (o.curl && i % 3 === 1) { k.beginPath(); k.arc(p[0] + nx * sd * 6, p[1] + ny * sd * 6, 3.2, 0, PI * 1.5); k.stroke(); } }
}

// ------------------------------------------------------------------ rig: meshes merged per bone and material
// spec: { c: chart, uv: [u0, v0, u1, v1] inside the chart, sw: '#colour' (flat swatch), m: material key }
export class Rig {
  constructor(atlas) { this.bins = new Map(); this.A = atlas; }
  add(bone, g, sp) {
    G(g);
    const key = sp.m || 'cloth';
    if (!this.bins.has(bone)) this.bins.set(bone, new Map());
    const b = this.bins.get(bone); if (!b.has(key)) b.set(key, []);
    b.get(key).push({ pos: g.attributes.position.array, nrm: g.attributes.normal.array, uv0: g.attributes.uv.array, sp, idx: g.index.array, n: g.attributes.position.count });
    return g;
  }
  uvs(p) { // glTF / canvas convention: (0, 0) is the top-left of the atlas
    const n = p.n, S = this.A.S, out = new Float32Array(n * 2), sp = p.sp, uv = p.uv0;
    if (sp.c) {
      const c = sp.c, r = sp.uv || [0, 0, 1, 1];
      for (let i = 0; i < n; i++) { const u = uv[i * 2], v = uv[i * 2 + 1]; out[i * 2] = (c.x + (r[0] + (r[2] - r[0]) * u) * c.w) / S; out[i * 2 + 1] = (c.y + (r[1] + (r[3] - r[1]) * v) * c.h) / S; }
    } else { const s = this.A.swatch(sp.sw || '#ff00ff'); for (let i = 0; i < n; i++) { out[i * 2] = s[0]; out[i * 2 + 1] = s[1]; } }
    return out;
  }
  // bones are THREE.Groups positioned in absolute px; geometry is given in absolute px too and moved into bone space here
  finish() {
    let tris = 0; const meshes = []; this.A.pack();
    for (const [bone, b] of this.bins) {
      bone.updateWorldMatrix(true, false); const inv = bone.matrixWorld.clone().invert();
      for (const [key, parts] of b) {
        let nv = 0, ni = 0; for (const p of parts) { nv += p.n; ni += p.idx.length; }
        const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
        let vo = 0, io = 0;
        for (const p of parts) { pos.set(p.pos, vo * 3); nrm.set(p.nrm, vo * 3); uv.set(this.uvs(p), vo * 2); for (let i = 0; i < p.idx.length; i++) idx[io + i] = p.idx[i] + vo; vo += p.n; io += p.idx.length; }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        g.setIndex(new THREE.BufferAttribute(idx, 1)); g.applyMatrix4(inv); g.computeBoundingSphere();
        const m = new THREE.Mesh(g); m.userData.key = key; m.name = bone.name + '_' + key;
        bone.add(m); meshes.push(m); tris += ni / 3;
      }
    }
    this.tris = tris; this.meshes = meshes; return tris;
  }
}
