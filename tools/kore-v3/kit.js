// The shape kit for Kore v3 (grown from docs/kore/plan-v3/experiment/soup.js).
// Units: turnaround pixels. x = her left, y = up from the soles, z = toward the viewer (front).
// A model is a "soup" of flat triangles. Every triangle knows its part, its paint group, its chart in the atlas and its bones.
// Three shapes: loft (faceted tube), fan (pleated sheet), and hand-placed facets (S.tri / S.quad).
import * as THREE from 'three';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const sst = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
export const hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
export const pw = keys => x => { if (x <= keys[0][0]) return keys[0][1]; const n = keys.length; if (x >= keys[n - 1][0]) return keys[n - 1][1]; let i = 1; while (keys[i][0] < x) i++; return lerp(keys[i - 1][1], keys[i][1], (x - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])); };
export function crom(P, t) {
  const n = P.length - 1, x = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), u = x - i;
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n, i + 2)];
  return p1.map((_, k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u * u * u));
}
const swapLR = s => s.replace(/_L$/, '_#').replace(/_R$/, '_L').replace(/_#$/, '_R');
const triN = (a, b, c) => V().subVectors(b, a).cross(V().subVectors(c, a));

export class Soup {
  constructor(o = {}) { this.T = []; this.charts = []; this.hi = !!o.hi; this.sub = o.sub || 0; this.cur = {}; }
  // a chart is one rectangle of the atlas: everything drawn while it is current lands in it. dens = atlas texels per paint px (before the global fit)
  chart(name, o = {}) { const c = { id: this.charts.length, name, dens: o.dens ?? 2, ...o }; this.charts.push(c); this.cur.chart = c.id; return c.id; }
  // the part being built: its name, paint group, material and bone (or skin function) go on every triangle drawn until the next call
  part(name, o = {}) { this.cur = { ...this.cur, part: name, grp: o.grp ?? name, mat: o.mat ?? 0, bone: o.bone ?? 'chest', skin: o.skin || null, cut: o.cut || 0 }; if (o.chart !== false) this.chart(name, { dens: o.dens ?? 2 }); return this; }
  tri(a, b, c, f = {}) {
    const ff = { ...this.cur, ...f };
    // face away from the part's inside, so the front is the outside
    const N = triN(a.p, b.p, c.p), ctr = V().add(a.p).add(b.p).add(c.p).multiplyScalar(1 / 3);
    const ref = ff.inside ? V().subVectors(ctr, ff.inside) : ff.axis ? V(ctr.x - ff.axis[0], 0, ctr.z - ff.axis[1]) : ff.out ? ff.out.clone() : null;
    if (ref && ref.dot(N) < 0) { [b, c] = [c, b]; if (ff.e) ff.e = [ff.e[0], ff.e[2], ff.e[1]]; }
    delete ff.inside; delete ff.out;
    this.T.push({ v: [a, b, c], f: ff });
  }
  quad(a, b, c, d, f = {}, flip = false) { // a-b top, d-c bottom; the diagonal is a faint line
    const k = f.diag ?? 0.35, E = f.E || [1, 1, 1, 1];
    const L2 = f.lt2 || null; // lt2: which half of the game's quad each of the two triangles falls in (the detailed model's tiny facets)
    if (!flip) { this.tri(a, b, c, { lt: 0, ...f, ...(L2 ? { lt: L2[0] } : {}), e: [E[1], k, E[0]] }); this.tri(a, c, d, { lt: 1, ...f, ...(L2 ? { lt: L2[1] } : {}), e: [E[2], E[3], k] }); }
    else { this.tri(a, b, d, { lt: 0, ...f, ...(L2 ? { lt: L2[0] } : {}), e: [k, E[3], E[0]] }); this.tri(b, c, d, { lt: 1, ...f, ...(L2 ? { lt: L2[1] } : {}), e: [E[2], k, E[1]] }); }
  }
  // her right side: a mirror copy of everything from index i0 on, with its own charts and the _L bones swapped for _R
  mirrorX(i0 = 0) {
    const n = this.T.length, cmap = new Map(), vmap = new Map();
    const mv = v => { if (vmap.has(v)) return vmap.get(v); const m = { ...v, p: V(-v.p.x, v.p.y, v.p.z), duv: v.duv ? [v.duv[0] < -1 ? v.duv[0] : v.duv[0], v.duv[1]] : v.duv, sk: v.sk ? v.sk.map(([b, w]) => [swapLR(b), w]) : v.sk, mir: 1 }; vmap.set(v, m); return m; };
    for (let i = i0; i < n; i++) {
      const t = this.T[i];
      if (!cmap.has(t.f.chart)) { const c = this.charts[t.f.chart]; const c2 = { ...c, id: this.charts.length, name: c.name + '~R' }; this.charts.push(c2); cmap.set(t.f.chart, c2.id); }
      const m = t.v.map(mv);
      this.T.push({ v: [m[0], m[2], m[1]], f: { ...t.f, e: t.f.e ? [t.f.e[0], t.f.e[2], t.f.e[1]] : undefined, mir: 1, chart: cmap.get(t.f.chart), bone: swapLR(t.f.bone || 'chest'), part: t.f.part, skin: t.f.skin, side: 'R' } });
    }
    for (let i = i0; i < n; i++) this.T[i].f.side = this.T[i].f.side || 'L';
    return this;
  }
  // the inside face of a sheet: a reversed copy a hair inward, painted in its own chart
  lining(i0, off = 0.5, o = {}) {
    const n = this.T.length, acc = new Map(), cmap = new Map();
    for (let i = i0; i < n; i++) { const t = this.T[i], N = triN(t.v[0].p, t.v[1].p, t.v[2].p).normalize(); for (const v of t.v) { if (!acc.has(v)) acc.set(v, V()); acc.get(v).add(N); } }
    const vmap = new Map(); const lv = v => { if (vmap.has(v)) return vmap.get(v); const N = acc.get(v).clone().normalize(); const m = { ...v, p: v.p.clone().addScaledVector(N, -off) }; vmap.set(v, m); return m; };
    for (let i = i0; i < n; i++) {
      const t = this.T[i];
      if (!cmap.has(t.f.chart)) { const c = this.charts[t.f.chart]; const c2 = { ...c, id: this.charts.length, name: c.name + '~in', dens: (o.dens ?? c.dens * 0.6) }; this.charts.push(c2); cmap.set(t.f.chart, c2.id); }
      const m = t.v.map(lv);
      this.T.push({ v: [m[0], m[2], m[1]], f: { ...t.f, e: t.f.e ? [t.f.e[0], t.f.e[2], t.f.e[1]] : undefined, lin: 1, chart: cmap.get(t.f.chart), grp: o.grp ?? t.f.grp } });
    }
    return this;
  }
  add(o) { const base = this.charts.length; for (const c of o.charts) this.charts.push({ ...c, id: c.id + base }); for (const t of o.T) this.T.push({ v: t.v, f: { ...t.f, chart: t.f.chart + base } }); return this; }
  // the detailed model: cut every triangle from i0 on into small ones (about `size` px), each tipped a hair, the original edges kept as lines
  subdivide(i0, size, amp = 0.35, seed = 1) {
    const out = [], keep = this.T.slice(0, i0);
    for (let ti = i0; ti < this.T.length; ti++) {
      const t = this.T[ti], [A, B, C] = t.v, L = Math.max(A.p.distanceTo(B.p), B.p.distanceTo(C.p), C.p.distanceTo(A.p));
      const n = Math.max(1, Math.round(L / size)); if (n === 1) { out.push(t); continue; }
      const qn = triN(A.p, B.p, C.p).normalize(), grid = new Map();
      const pt = (i, j) => { // barycentric (i, j, n-i-j)/n
        const key = i * 1000 + j; if (grid.has(key)) return grid.get(key);
        const a = i / n, b = j / n, c = 1 - a - b, inner = i > 0 && j > 0 && i + j < n;
        const p = A.p.clone().multiplyScalar(a).addScaledVector(B.p, b).addScaledVector(C.p, c);
        if (inner) p.addScaledVector(qn, (hash(ti * 0.37 + i * 3.1, j * 5.3, seed) - 0.5) * 2 * amp);
        const mix = k => (A[k] != null && B[k] != null && C[k] != null) ? (Array.isArray(A[k]) ? A[k].map((_, q) => A[k][q] * a + B[k][q] * b + C[k][q] * c) : A[k] * a + B[k] * b + C[k] * c) : undefined;
        const v = { p, uv: mix('uv'), hem: mix('hem'), top: mix('top'), duv: A.duv && B.duv && C.duv && A.duv[0] > -1 && B.duv[0] > -1 && C.duv[0] > -1 ? mix('duv') : A.duv, sk: mixSk([[A.sk, a], [B.sk, b], [C.sk, c]]), bc: [a, b, c] };
        grid.set(key, v); return v;
      };
      const e0 = t.f.e || [1, 1, 1];
      const tr = (p, q, r, mi) => { // an edge of a small triangle lies on an original edge k when both its ends have bary k = 0
        const on = (u, v) => { for (let k = 0; k < 3; k++) if (u.bc[k] < 1e-6 && v.bc[k] < 1e-6) return e0[k]; return 0; };
        out.push({ v: [p, q, r], f: { ...t.f, e: [on(q, r), on(r, p), on(p, q)], micro: 1, qn, mi: ti * 97 + mi } });
      };
      let mi = 0;
      for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
        tr(pt(i, j), pt(i + 1, j), pt(i, j + 1), mi++);
        if (i + j < n - 1) tr(pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), mi++);
      }
    }
    this.T = keep.concat(out); return this;
  }
}
export function mixSk(list) {
  const m = new Map(); for (const [sk, w] of list) { if (!sk) return undefined; for (const [b, x] of sk) m.set(b, (m.get(b) || 0) + x * w); }
  const arr = [...m.entries()].filter(e => e[1] > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4); const s = arr.reduce((a, e) => a + e[1], 0); return arr.map(([b, w]) => [b, w / s]);
}

// A faceted tube along a curved spine: rings of n corners, every other ring turned half a step, so the skin is triangles.
//   radius: list of radii along the spine (or [rx, rz] pairs); spin: turns the rings; skin(t) -> [[bone, w], ...] along the spine
export function freshChart(S) {
  const ch = S.charts[S.cur.chart]; if (ch && S.T.length && S.T[S.T.length - 1].f.chart === ch.id) S.chart(ch.name.split('#')[0] + '#' + S.charts.length, { dens: ch.dens });
}
export function loft(S, o) {
  freshChart(S);   // every tube gets its own paint island (tubes all start at u = 0, so two in one island would paint over each other)
  let { radius } = o; if (radius.length === 1) radius = [radius[0], radius[0]];
  const { spine, sides = 8, rings = 8, jitter = 0.05, seed = 1, cap = true, sx = 1, sz = 1, f = {}, up0 = null, skin = null, twist = 0, stagger = true, sq = 1 } = o;
  const sp = c => sq === 1 ? c : Math.sign(c) * Math.abs(c) ** sq;   // sq < 1: a squarer section (a boxy toe)
  const P = [], R = [];
  for (let i = 0; i <= rings; i++) { const t = i / rings; P.push(V(...crom(spine, t))); const r = crom(radius.map(r => Array.isArray(r) ? r : [r, r]), t); R.push(r); }
  let nrm = up0 ? V(...up0) : V(1, 0, 0); const ringPts = [], ringBin = [];
  { const tan = V().subVectors(P[1], P[0]).normalize(); if (Math.abs(nrm.dot(tan)) > 0.95) nrm = V(0, 0, 1); }
  let along = 0; const Ls = [0]; for (let i = 1; i <= rings; i++) { along += P[i].distanceTo(P[i - 1]); Ls.push(along); }
  const Rm = R.reduce((a, r) => a + (r[0] + r[1]) / 2, 0) / R.length;
  for (let i = 0; i <= rings; i++) {
    const tan = V().subVectors(P[Math.min(rings, i + 1)], P[Math.max(0, i - 1)]).normalize();
    nrm = nrm.clone().sub(tan.clone().multiplyScalar(nrm.dot(tan))).normalize(); const bin = V().crossVectors(tan, nrm);
    const pts = [], sk = skin ? skin(i / rings) : undefined;
    for (let k = 0; k <= sides; k++) {
      const kk = k % sides, a = (kk + (stagger ? (i % 2) * 0.5 : 0)) / sides * Math.PI * 2 + twist * i / rings, jr = 1 + (hash(seed, i, kk) - 0.5) * 2 * jitter;
      const q = P[i].clone().add(nrm.clone().multiplyScalar(sp(Math.cos(a)) * R[i][0] * jr * sx)).add(bin.clone().multiplyScalar(sp(Math.sin(a)) * R[i][1] * jr)); q.z = P[i].z + (q.z - P[i].z) * sz;
      if (k < sides) pts.push({ p: q, uv: [(k + (stagger ? (i % 2) * 0.5 : 0)) / sides * 2 * Math.PI * Rm, Ls[i]], sk });
      else pts.push({ ...pts[0], uv: [(sides + (stagger ? (i % 2) * 0.5 : 0)) / sides * 2 * Math.PI * Rm, Ls[i]] }); // the seam: same corner, the far end of the chart
    }
    ringPts.push(pts);
  }
  // corners shared by position but not by paint: at the seam the p objects are the same, so linings and normals still join
  for (const r of ringPts) r[sides].p = r[0].p;
  for (let i = 0; i < rings; i++) for (let k = 0; k < sides; k++) {
    const A = ringPts[i], B = ringPts[i + 1];
    const ins = P[i].clone().lerp(P[i + 1], 0.5), g = { e: [0.45, 0.45, 0.45], ...f, inside: ins, ring: i, col: k, row: i };
    if (i % 2 === 0 || !stagger) { S.tri(A[k], A[k + 1], B[k], { ...g }); S.tri(A[k + 1], B[k + 1], B[k], { ...g }); }
    else { S.tri(A[k], B[k + 1], B[k], { ...g }); S.tri(A[k], A[k + 1], B[k + 1], { ...g }); }
  }
  if (cap) for (const [ring, c, fl, ii] of [[ringPts[0], P[0], true, 0], [ringPts[rings], P[rings], false, rings]]) {
    if ((cap === 'start' && !fl) || (cap === 'end' && fl)) continue;
    const r0 = (R[ii][0] + R[ii][1]) / 2;
    for (let k = 0; k < sides; k++) {
      const a0 = ring[k], a1 = ring[k + 1];
      const cc = { p: c.clone(), uv: [Math.PI * Rm, fl ? -r0 : along + r0], sk: a0.sk }; const g = { ...f, inside: fl ? P[1] : P[rings - 1], capEnd: 1 };
      S.tri(cc, { ...a1 }, { ...a0 }, g);
    }
  }
  return { P, R, ringPts };
}

// A pleated sheet hung between a top line and a hem line.
//   top(s), hem(s): points for s in 0..1 along the sheet;   out(s): the way "outward" points there
//   creases: [{s, off}] where off is +1 for a ridge, -1 for a valley;  depth: pleat depth in px at the hem
//   rows: bands from top to hem;  flare(v, s): extra push outward;  skin(s, v): bones of a point
export function fan(S, o) {
  const { top, hem, out, creases, depth = 6, rows = [0, 0.5, 1], flare = () => 0, f = {}, shadowTop, uvScale = 1, tall = 0.35, decal, skin } = o;
  const cols = creases.map((c, ci) => {
    const T = top(c.s), H = hem(c.s), n = out(c.s); if (c.drop) H.y -= c.drop; const len = T.distanceTo(H);
    return rows.map(v => {
      const p = T.clone().lerp(H, v).add(n.clone().multiplyScalar(flare(v, c.s) + c.off * (c.depth ?? depth) * 0.5 * lerp(tall, 1, v)));
      return { p, uv: [0, 0], hem: (1 - v) * len, top: shadowTop ? shadowTop(c.s, p) : v * len, len, v, s: c.s, sk: skin ? skin(c.s, v) : undefined };
    });
  });
  let u = 0; cols.forEach((col, ci) => { if (ci) u += col[rows.length - 1].p.distanceTo(cols[ci - 1][rows.length - 1].p); col.forEach(q => { q.uv = [u * uvScale, q.v * q.len * uvScale]; if (decal) q.duv = decal(q.s, q.v, q.p); }); });
  const outRef = s => { const T = top(s), H = hem(s); return out(s).clone(); };
  // each face's span along the hem (a face can be split into several columns): its centre and half width carry the leaf-spray stamp
  const R = rows.length - 1, span = []; { let fc = -1; for (let ci = 0; ci < cols.length - 1; ci++) { if (!creases[ci].mid) { fc++; span[fc] = { u0: cols[ci][R].uv[0], panel: creases[ci].panel && ci === 0 }; } span[fc].u1 = cols[ci + 1][R].uv[0]; } }
  // with o.ridgePanels, a stamp stands on every ridge and spans the two faces either side of it (valley to valley), as in the art
  const rp = []; if (o.ridgePanels) {
    const U = ci => cols[ci][R].uv[0], main = creases.map((c, i) => c.mid ? -1 : i).filter(i => i >= 0);
    for (let ci = 0; ci < cols.length - 1; ci++) {
      let l = ci; while (l > 0 && creases[l].mid) l--; let r = ci + 1; while (r < creases.length - 1 && creases[r].mid) r++;
      const ridge = creases[l].off > 0 ? l : creases[r].off > 0 ? r : -1; if (ridge < 0) { rp[ci] = null; continue; }
      const k = main.indexOf(ridge), pv = k > 0 ? main[k - 1] : -1, nv = k < main.length - 1 ? main[k + 1] : -1;
      const w0 = pv >= 0 ? U(ridge) - U(pv) : (ridge === 0 ? (nv >= 0 ? U(nv) - U(ridge) : 0) : 0), w1 = nv >= 0 ? U(nv) - U(ridge) : w0;
      rp[ci] = { pc: U(ridge), ph: Math.max(w0, w1) };
    }
  }
  let face = -1;
  for (let ci = 0; ci < cols.length - 1; ci++) {
    const A = cols[ci], B = cols[ci + 1], c0 = creases[ci], c1 = creases[ci + 1];
    if (!c0.mid) face++;
    const kind = Math.sign(c1.off - c0.off) || (c0.mid ? Math.sign(c0.off - (creases[ci - 1] ? creases[ci - 1].off : 0)) : 0);
    const ob = outRef((c0.s + c1.s) / 2);
    for (let r = 0; r < rows.length - 1; r++) {
      const E = [r === 0 ? 0.6 : 0.25, c1.line ?? (c1.off > 0 ? 1 : 0.15), r === rows.length - 2 ? 0 : 0.25, c0.line ?? (c0.off > 0 ? 1 : 0.15)];
      const sp = span[face], g = { ...f, E, out: ob, pleat: c0.flat ? 0 : Math.sign(kind), panel: c0.panel || 0, row: r, col: face, ci, pc: sp.panel ? 0 : (sp.u0 + sp.u1) / 2, ph: sp.panel ? sp.u1 : (sp.u1 - sp.u0) / 2 };
      if (o.ridgePanels) { if (rp[ci]) { g.pc = rp[ci].pc; g.ph = rp[ci].ph; g.rpan = 1; } else { g.pc = null; g.ph = 0; } }
      if (!o.sub) { S.quad(A[r], B[r], B[r + 1], A[r + 1], g, (ci + r) % 2 === 1); continue; }
      const a = A[r], b = B[r], c = B[r + 1], d = A[r + 1], wid = Math.max(a.p.distanceTo(b.p), d.p.distanceTo(c.p)), hgt = Math.max(a.p.distanceTo(d.p), b.p.distanceTo(c.p));
      const bev = Math.min(0.3, 1.6 / Math.max(wid, 1e-3)), us = [0], r0 = (c0.line ?? (c0.off > 0 ? 1 : 0)) > 0.5, r1 = (c1.line ?? (c1.off > 0 ? 1 : 0)) > 0.5;
      const ua = r0 ? bev : 0, ub = r1 ? 1 - bev : 1, nu = Math.max(1, Math.round(wid * (ub - ua) / o.sub)), nv = Math.max(1, Math.round(hgt / o.sub));
      if (r0) us.push(ua); for (let i = 1; i <= nu; i++) us.push(lerp(ua, ub, i / nu)); if (r1) us.push(1);
      const qn = V().crossVectors(V().subVectors(b.p, a.p), V().subVectors(d.p, a.p)).normalize(); if (qn.dot(ob) < 0) qn.negate();
      const mix = (k, x, y) => { const q = (p0, p1, p2, p3) => lerp(lerp(p0, p1, x), lerp(p3, p2, x), y); return q(a[k], b[k], c[k], d[k]); };
      const P = us.map((x, i) => Array.from({ length: nv + 1 }, (_, jv) => {
        const y = jv / nv, p = a.p.clone().lerp(b.p, x).lerp(d.p.clone().lerp(c.p, x), y);
        const inner = i > 0 && i < us.length - 1 && jv > 0 && jv < nv; if (inner) p.add(qn.clone().multiplyScalar((hash(ci * 3.3 + i, r * 5.1 + jv, o.seed || 1) - 0.5) * 2 * (o.amp ?? 0.4)));
        const duv = a.duv && a.duv[0] > -1 && b.duv[0] > -1 && c.duv[0] > -1 && d.duv[0] > -1 ? [mix2(a.duv, b.duv, c.duv, d.duv, x, y, 0), mix2(a.duv, b.duv, c.duv, d.duv, x, y, 1)] : a.duv;
        return { p, uv: [mix2(a.uv, b.uv, c.uv, d.uv, x, y, 0), mix2(a.uv, b.uv, c.uv, d.uv, x, y, 1)], hem: mix('hem', x, y), top: mix('top', x, y), duv, sk: a.sk ? mixSk([[a.sk, (1 - x) * (1 - y)], [b.sk, x * (1 - y)], [c.sk, x * y], [d.sk, (1 - x) * y]]) : undefined };
      }));
      for (let i = 0; i < us.length - 1; i++) for (let jv = 0; jv < nv; jv++) {
        const ridge = (r0 && i === 0) || (r1 && i === us.length - 2);
        const EE = [jv === 0 ? E[0] : 0, i === us.length - 2 ? E[1] : 0, jv === nv - 1 ? E[2] : 0, i === 0 ? E[3] : 0];
        // each tiny triangle takes the tone of the game triangle its centre falls in, and the tiny diagonals run the same way as the game's,
        // so the game triangles' even facets come through cleanly (a whole tiny square per half drew a mosaic of squares)
        const fl = (ci + r) % 2 === 1, x0 = us[i], x1 = us[i + 1], y0 = jv / nv, y1 = (jv + 1) / nv;
        const side = (fx, fy) => fl ? (fx + fy < 1 ? 0 : 1) : (fx > fy ? 0 : 1);
        const lt2 = fl ? [side((x0 + x1 + x0) / 3, (y0 + y0 + y1) / 3), side((x1 + x1 + x0) / 3, (y0 + y1 + y1) / 3)] : [side((x0 + x1 + x1) / 3, (y0 + y0 + y1) / 3), side((x0 + x1 + x0) / 3, (y0 + y1 + y1) / 3)];
        S.quad(P[i][jv], P[i + 1][jv], P[i + 1][jv + 1], P[i][jv + 1], { ...g, E: EE, diag: 0, micro: 1, ridge, qn, mi: i * 131 + jv, lt: lt2[0], lt2 }, fl);
      }
    }
  }
  return cols;
}
export function splitFaces(cr, k = 2, minGap = 0, both = false) {
  if (k < 2) return cr; const out = [];
  for (let i = 0; i < cr.length; i++) { out.push(cr[i]); const a = cr[i], b = cr[i + 1]; if (!b) break;
    if ((both ? b.off !== a.off || a.flat : b.off - a.off > 0) && b.s - a.s > minGap) for (let j = 1; j < k; j++) { const t = j / k; out.push({ s: lerp(a.s, b.s, t), off: lerp(a.off, b.off, t), drop: lerp(a.drop || 0, b.drop || 0, t), depth: lerp(a.depth ?? b.depth ?? 0, b.depth ?? a.depth ?? 0, t) || undefined, line: 0, mid: 1, panel: a.panel, flat: a.flat }); } }
  return out;
}
const mix2 = (a, b, c, d, x, y, k) => lerp(lerp(a[k], b[k], x), lerp(d[k], c[k], x), y);

// planar paint coordinates for hand-placed facets: project on the plane facing `dir`
export function planarUV(S, i0, dir = [0, 0, 1], up = [0, 1, 0]) {
  const D = V(...dir).normalize(), U = V(...up), X = V().crossVectors(U, D).normalize(), Y = V().crossVectors(D, X);
  const seen = new Set();
  for (let i = i0; i < S.T.length; i++) for (const v of S.T[i].v) { if (seen.has(v)) continue; seen.add(v); v.uv = [v.p.dot(X), v.p.dot(Y)]; }
}
// each facet its own little island of paint (for blocky hand-placed parts): unfolded flat, packed in rows, 2 px apart.
// Called right after a part is built, before it is subdivided, so the detailed model lands in the same islands.
export function facetUV(S, i0, gap = 2) {
  const tris = S.T.slice(i0); let area = 0;
  const flat = tris.map(t => { const [A, B, C] = t.v.map(v => v.p), ab = A.distanceTo(B), ex = V().subVectors(B, A).normalize(), ac = V().subVectors(C, A), cx = ac.dot(ex), cy = Math.sqrt(Math.max(0, ac.lengthSq() - cx * cx));
    const pts = [[0, 0], [ab, 0], [cx, cy]], x0 = Math.min(0, cx), w = Math.max(ab, cx) - x0, h = cy; area += (w + gap) * (h + gap); return { pts: pts.map(p => [p[0] - x0, p[1]]), w, h }; });
  const W = Math.max(40, Math.sqrt(area) * 1.2); let x = 0, y = 0, rh = 0;
  tris.forEach((t, k) => { const q = flat[k]; if (x + q.w > W) { x = 0; y += rh + gap; rh = 0; }
    t.v = t.v.map((v, j) => ({ ...v, uv: [x + q.pts[j][0], y + q.pts[j][1]] })); x += q.w + gap; rh = Math.max(rh, q.h); });
}
