// Faceted-soup kit for the Kore v3 experiments. Units: turnaround pixels. x = her left, y = up from the soles, z = toward the viewer.
import * as THREE from 'three';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const sst = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
export const hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
// piecewise-linear through [[x, v], ...]
export const pw = keys => x => { if (x <= keys[0][0]) return keys[0][1]; const n = keys.length; if (x >= keys[n - 1][0]) return keys[n - 1][1]; let i = 1; while (keys[i][0] < x) i++; return lerp(keys[i - 1][1], keys[i][1], (x - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])); };
function crom(P, t) { // Catmull-Rom through an array of numbers-arrays, t in 0..1
  const n = P.length - 1, x = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), u = x - i;
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n, i + 2)];
  return p1.map((_, k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u * u * u));
}
export class Soup {
  constructor() { this.T = []; }
  // a, b, c: {p: Vector3, uv:[u,v], hem, top, duv:[u,v]}; f: {mat, e:[e0,e1,e2] line strength of the edge opposite each corner, dt, dw, part}
  tri(a, b, c, f = {}) { this.T.push({ v: [a, b, c], f }); }
  quad(a, b, c, d, f = {}, flip = false) { // a-b top, d-c bottom; the diagonal is a faint line
    const k = f.diag ?? 0.35, E = f.E || [1, 1, 1, 1]; // E: line strength of edges ab, bc, cd, da
    if (!flip) { this.tri(a, b, c, { ...f, e: [E[1], k, E[0]] }); this.tri(a, c, d, { ...f, e: [E[2], E[3], k] }); }
    else { this.tri(a, b, d, { ...f, e: [k, E[3], E[0]] }); this.tri(b, c, d, { ...f, e: [E[2], k, E[1]] }); }
  }
  mirrorX() { const n = this.T.length; for (let i = 0; i < n; i++) { const t = this.T[i]; const m = t.v.map(v => ({ ...v, p: V(-v.p.x, v.p.y, v.p.z), uv: v.uv ? [-v.uv[0], v.uv[1]] : v.uv, duv: v.duv ? [1 - v.duv[0], v.duv[1]] : v.duv })); this.T.push({ v: [m[0], m[2], m[1]], f: { ...t.f, e: t.f.e ? [t.f.e[0], t.f.e[2], t.f.e[1]] : undefined, mir: 1 } }); } return this; }
  add(o) { this.T.push(...o.T); return this; }
  // the painter's first pass: one flat tone per facet from which way it faces, plus a little chance
  geometry(tone) {
    const n = this.T.length, pos = new Float32Array(n * 9), tw = new Float32Array(n * 6), bary = new Float32Array(n * 9), edge = new Float32Array(n * 9), alt = new Float32Array(n * 9);
    const uv = new Float32Array(n * 6), ht = new Float32Array(n * 6), mat = new Float32Array(n * 3), hw = new Float32Array(n * 3), duv = new Float32Array(n * 6);
    const ab = V(), ac = V(), N = V();
    this.T.forEach((t, i) => {
      let [a, b, c] = t.v; ab.subVectors(b.p, a.p); ac.subVectors(c.p, a.p); N.crossVectors(ab, ac); const A2 = N.length(); N.normalize();
      const ctr = V().add(a.p).add(b.p).add(c.p).multiplyScalar(1 / 3);
      // make every facet face away from the part's inside, so the front is the outside and the back is the lining
      const ref = t.f.inside ? V().subVectors(ctr, t.f.inside) : t.f.axis ? V(ctr.x - t.f.axis[0], 0, ctr.z - t.f.axis[1]) : null;
      if (ref && ref.dot(N) < 0) { t.v = [a, c, b]; [a, b, c] = t.v; if (t.f.e) t.f.e = [t.f.e[0], t.f.e[2], t.f.e[1]]; N.negate(); }
      const [tt, ww] = tone(t.f, N, ctr, i);
      const L = [b.p.distanceTo(c.p), c.p.distanceTo(a.p), a.p.distanceTo(b.p)];
      t.v.forEach((v, k) => {
        const o = i * 3 + k; pos.set([v.p.x, v.p.y, v.p.z], o * 3); tw.set([tt, ww], o * 2); bary[o * 3 + k] = 1;
        edge.set(t.f.e || [1, 1, 1], o * 3); alt.set(L.map(l => A2 / Math.max(l, 1e-6)), o * 3);
        uv.set(v.uv || [v.p.x, v.p.y], o * 2); ht.set([v.hem ?? 1e3, v.top ?? 1e3], o * 2); mat[o] = t.f.mat || 0; hw[o] = t.f.hemW || 0; duv.set(v.duv || [-9, -9], o * 2);
      });
    });
    const g = new THREE.BufferGeometry(); const A = (nm, arr, k) => g.setAttribute(nm, new THREE.BufferAttribute(arr, k));
    A('position', pos, 3); A('aTW', tw, 2); A('aBary', bary, 3); A('aEdge', edge, 3); A('aAlt', alt, 3); A('aUV', uv, 2); A('aHT', ht, 2); A('aMat', mat, 1); A('aHemW', hw, 1); A('aDuv', duv, 2);
    return g;
  }
}
// A faceted tube along a curved spine (horns, limbs, boots): rings of n corners, every other ring turned half a step, so the skin is triangles.
export function loft(S, o) {
  const { spine, radius, sides = 8, rings = 8, jitter = 0.05, seed = 1, cap = true, sx = 1, sz = 1, f = {} } = o;
  const P = [], R = [];
  for (let i = 0; i <= rings; i++) { const t = i / rings; P.push(V(...crom(spine, t))); R.push(crom(radius.map(r => [r]), t)[0]); }
  let nrm = V(1, 0, 0); const ringPts = [];
  for (let i = 0; i <= rings; i++) {
    const tan = V().subVectors(P[Math.min(rings, i + 1)], P[Math.max(0, i - 1)]).normalize();
    nrm = nrm.clone().sub(tan.clone().multiplyScalar(nrm.dot(tan))).normalize(); const bin = V().crossVectors(tan, nrm);
    const pts = [];
    for (let k = 0; k < sides; k++) {
      const a = (k + (i % 2) * 0.5) / sides * Math.PI * 2, r = R[i] * (1 + (hash(seed, i, k) - 0.5) * 2 * jitter);
      const q = P[i].clone().add(nrm.clone().multiplyScalar(Math.cos(a) * r * sx)).add(bin.clone().multiplyScalar(Math.sin(a) * r)); q.z = P[i].z + (q.z - P[i].z) * sz; pts.push({ p: q, uv: [k * 20 + i * 7, i * 20] });
    }
    ringPts.push(pts);
  }
  for (let i = 0; i < rings; i++) for (let k = 0; k < sides; k++) {
    const A = ringPts[i], B = ringPts[i + 1], k1 = (k + 1) % sides;
    const ins = P[i].clone().lerp(P[i + 1], 0.5), g = { e: [0.45, 0.45, 0.45], ...f, inside: ins };
    if (i % 2 === 0) { S.tri(A[k], A[k1], B[k], { ...g }); S.tri(A[k1], B[k1], B[k], { ...g }); }
    else { S.tri(A[k], B[k1], B[k], { ...g }); S.tri(A[k], A[k1], B[k1], { ...g }); }
  }
  if (cap) for (const [ring, c, fl] of [[ringPts[0], P[0], true], [ringPts[rings], P[rings], false]]) for (let k = 0; k < sides; k++) { const k1 = (k + 1) % sides, cc = { p: c.clone(), uv: [0, 0] }; const g = { ...f, inside: fl ? P[1] : P[rings - 1] }; S.tri(cc, ring[k1], ring[k], g); }
  return S;
}
// A pleated sheet hung between a top line and a hem line (hood drape, cape tiers, skirts).
//   top(s), hem(s): points for s in 0..1 along the sheet;   out(s): the way "outward" points there
//   creases: [{s, off}] where off is +1 for a ridge, -1 for a valley, 0 for flat;  depth: pleat depth in px at the hem
//   rows: bands from top to hem (the hem band is one of them);  flare(v): extra push outward by height
export function fan(S, o) {
  const { top, hem, out, creases, depth = 6, rows = [0, 0.5, 1], flare = () => 0, f = {}, shadowTop, uvScale = 1, tall = 0.35, decal } = o;
  const cols = creases.map((c, ci) => {
    const T = top(c.s), H = hem(c.s), n = out(c.s), len = T.distanceTo(H);
    return rows.map(v => {
      const p = T.clone().lerp(H, v).add(n.clone().multiplyScalar(flare(v, c.s) + c.off * depth * 0.5 * lerp(tall, 1, v)));
      return { p, uv: [0, 0], hem: (1 - v) * len, top: shadowTop ? shadowTop(c.s, p) : v * len, len, v, s: c.s };
    });
  });
  // u = distance walked along the hem, so the paint is not stretched
  let u = 0; cols.forEach((col, ci) => { if (ci) u += col[rows.length - 1].p.distanceTo(cols[ci - 1][rows.length - 1].p); col.forEach(q => { q.uv = [u * uvScale, q.v * q.len * uvScale]; if (decal) q.duv = decal(q.s, q.v, q.p); }); });
  for (let ci = 0; ci < cols.length - 1; ci++) {
    const A = cols[ci], B = cols[ci + 1], c0 = creases[ci], c1 = creases[ci + 1];
    const kind = c1.off - c0.off;   // +: face turning outward (the wide lit face of a knife pleat), -: the short return
    for (let r = 0; r < rows.length - 1; r++) {
      const E = [r === 0 ? 0.6 : 0.25, c1.line ?? (c1.off > 0 ? 1 : 0.15), r === rows.length - 2 ? 0 : 0.25, c0.line ?? (c0.off > 0 ? 1 : 0.15)];
      const g = { ...f, E, pleat: c0.flat ? 0 : Math.sign(kind), panel: c0.panel || 0, row: r, col: ci };
      if (!o.sub) { S.quad(A[r], B[r], B[r + 1], A[r + 1], g, (ci + r) % 2 === 1); continue; }
      // the detailed model: the same face cut into small triangles, each tipped a little, with a narrow bevel along every ridge
      const a = A[r], b = B[r], c = B[r + 1], d = A[r + 1], wid = Math.max(a.p.distanceTo(b.p), d.p.distanceTo(c.p)), hgt = Math.max(a.p.distanceTo(d.p), b.p.distanceTo(c.p));
      const bev = Math.min(0.3, 1.6 / Math.max(wid, 1e-3)), us = [0], r0 = (c0.line ?? (c0.off > 0 ? 1 : 0)) > 0.5, r1 = (c1.line ?? (c1.off > 0 ? 1 : 0)) > 0.5;
      const ua = r0 ? bev : 0, ub = r1 ? 1 - bev : 1, nu = Math.max(1, Math.round(wid * (ub - ua) / o.sub)), nv = Math.max(1, Math.round(hgt / o.sub));
      if (r0) us.push(ua); for (let i = 1; i <= nu; i++) us.push(lerp(ua, ub, i / nu)); if (r1) us.push(1);
      const qn = V().crossVectors(V().subVectors(b.p, a.p), V().subVectors(d.p, a.p)).normalize();
      const mix = (k, x, y) => { const q = (p0, p1, p2, p3) => lerp(lerp(p0, p1, x), lerp(p3, p2, x), y); return q(a[k], b[k], c[k], d[k]); };
      const P = us.map((x, i) => Array.from({ length: nv + 1 }, (_, jv) => { const y = jv / nv, p = a.p.clone().lerp(b.p, x).lerp(d.p.clone().lerp(c.p, x), y);
        const inner = i > 0 && i < us.length - 1 && jv > 0 && jv < nv; if (inner) p.add(qn.clone().multiplyScalar((hash(ci * 3.3 + i, r * 5.1 + jv, o.seed || 1) - 0.5) * 2 * (o.amp ?? 0.4)));
        return { p, uv: [lerp(lerp(a.uv[0], b.uv[0], x), lerp(d.uv[0], c.uv[0], x), y), lerp(lerp(a.uv[1], b.uv[1], x), lerp(d.uv[1], c.uv[1], x), y)], hem: mix('hem', x, y), top: mix('top', x, y) }; }));
      for (let i = 0; i < us.length - 1; i++) for (let jv = 0; jv < nv; jv++) {
        const ridge = (r0 && i === 0) || (r1 && i === us.length - 2);
        S.quad(P[i][jv], P[i + 1][jv], P[i + 1][jv + 1], P[i][jv + 1], { ...g, E: [0, 0, 0, 0], diag: 0, micro: 1, ridge, qn, mi: i * 131 + jv }, (i + jv) % 2 === 1);
      }
    }
  }
  return S;
}
