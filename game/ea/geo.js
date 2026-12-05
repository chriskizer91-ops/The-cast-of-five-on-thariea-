// Procedural geometry for the Moonwood: trees, flora, rocks. Every mesh carries
// position, normal, color, glow (emissive amount) and sway (wind weight).
import * as THREE from 'three';
import { rng, noise } from './noise.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const C = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const jit = (c, R, a = 0.18) => { const k = 1 + (R() - 0.5) * 2 * a; return [c[0] * k, c[1] * k, c[2] * k]; };
const pick = (arr, R) => arr[Math.floor(R() * arr.length) % arr.length];

export class B {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; this.s = []; this.i = []; }
  v(p, n, c, g = 0, s = 0) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c[0], c[1], c[2]); this.g.push(g); this.s.push(s); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  get tris() { return this.i.length / 3; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(this.g, 1));
    g.setAttribute('sway', new THREE.Float32BufferAttribute(this.s, 1));
    g.setIndex(this.i.length / 3 > 21000 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    g.userData.tris = this.tris;
    return g;
  }
}
function frame(axis) {
  const a = axis.clone().normalize();
  const u = Math.abs(a.y) < 0.95 ? V(0, 1, 0).cross(a).normalize() : V(1, 0, 0).cross(a).normalize();
  return [a, u, a.clone().cross(u).normalize()];
}
// tapered tube from p0 to p1
export function cyl(b, p0, p1, r0, r1, seg, col, glow = 0, s0 = 0, s1 = 0, colTop) {
  const [, u, w] = frame(p1.clone().sub(p0));
  const base = b.p.length / 3;
  for (let k = 0; k < 2; k++) {
    const c = k ? p1 : p0, r = k ? r1 : r0;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const n = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
      b.v(c.clone().addScaledVector(n, r), n, k && colTop ? colTop : col, glow, k ? s1 : s0);
    }
  }
  for (let i = 0; i < seg; i++) { const a = base + i, c = base + seg + 1 + i; b.tri(a, c, a + 1); b.tri(a + 1, c, c + 1); }
}
// small diamond leaf
export function leaf(b, c, out, size, col, glow, sway, R) {
  const n = out.clone().add(V(R() - 0.5, R() - 0.3, R() - 0.5).multiplyScalar(0.8)).normalize();
  const [, t, bt] = frame(n);
  const ang = R() * 6.283, ca = Math.cos(ang), sa = Math.sin(ang);
  const T = t.clone().multiplyScalar(ca).addScaledVector(bt, sa), BT = t.clone().multiplyScalar(-sa).addScaledVector(bt, ca);
  const nn = out.clone().lerp(n, 0.5).normalize();
  const a = b.v(c.clone().addScaledVector(T, size), nn, col, glow, sway);
  const d = b.v(c.clone().addScaledVector(BT, size * 0.45), nn, col, glow, sway);
  const e = b.v(c.clone().addScaledVector(T, -size * 0.6), nn, col, glow, sway);
  const f = b.v(c.clone().addScaledVector(BT, -size * 0.45), nn, col, glow, sway);
  b.tri(a, d, e); b.tri(a, e, f);
}
// displaced icosphere blob
export function blob(b, c, r, detail, col, glow, sway, amp, scl = V(1, 1, 1), seed = 1, colFn) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const pos = g.attributes.position;
  const R = rng(seed);
  const off = R() * 100;
  for (let i = 0; i < pos.count; i += 3) {
    const ids = [];
    for (let k = 0; k < 3; k++) {
      const d = V(pos.getX(i + k), pos.getY(i + k), pos.getZ(i + k)).normalize();
      const nz = noise(d.x * 2.3 + off, d.z * 2.3 + d.y * 1.7) * 2 - 1;
      const p = d.clone().multiplyScalar(r * (1 + amp * nz)).multiply(scl).add(c);
      const cc = colFn ? colFn(d, nz) : col;
      ids.push(b.v(p, d, cc, typeof glow === 'function' ? glow(d, nz) : glow, sway));
    }
    b.tri(ids[0], ids[1], ids[2]);
  }
  g.dispose();
}
// lathe ring surface (profile [[r,y],...]) around center
export function lathe(b, c, prof, seg, colFn, glowFn, sway = 0) {
  const base = b.p.length / 3, m = prof.length;
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    for (let j = 0; j < m; j++) {
      const [r, y] = prof[j];
      const j0 = prof[Math.max(0, j - 1)], j1 = prof[Math.min(m - 1, j + 1)];
      const dr = j1[0] - j0[0], dy = j1[1] - j0[1];
      const n = V(dy * ca, -dr, dy * sa).normalize();
      b.v(V(c.x + r * ca, c.y + y, c.z + r * sa), n, colFn(i / seg, j / (m - 1)), glowFn ? glowFn(i / seg, j / (m - 1)) : 0, sway);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < m - 1; j++) {
    const a = base + i * m + j, d = base + (i + 1) * m + j;
    b.tri(a, a + 1, d); b.tri(a + 1, d + 1, d);
  }
}

// ---------- branching skeleton shared by all LODs of a tree ----------
function skeleton(seed, o) {
  const R = rng(seed), segs = [], tips = [];
  function br(p, d, len, rad, depth, group) {
    let cur = p.clone(), dir = d.clone();
    const n = depth === 0 ? 4 : 2;
    for (let s = 0; s < n; s++) {
      dir.add(V(R() - 0.5, (R() - 0.5) * 0.4 + o.lift, R() - 0.5).multiplyScalar(o.gnarl)).normalize();
      if (depth === 0) dir.y = Math.max(dir.y, 0.75);
      const nx = cur.clone().addScaledVector(dir, len / n);
      segs.push({ p0: cur, p1: nx, r0: rad * (1 - s / n * 0.3), r1: rad * (1 - (s + 1) / n * 0.3), depth });
      cur = nx;
    }
    if (depth === 2) group = cur.clone();
    if (depth < o.depth) {
      const k = depth === 0 ? o.k0 : (R() < o.split ? 3 : 2);
      for (let i = 0; i < k; i++) {
        const a = (i / k) * 6.283 + R() * 1.2;
        const nd = dir.clone().multiplyScalar(o.straight).add(V(Math.cos(a), o.up + R() * 0.3, Math.sin(a)).multiplyScalar(o.spread)).normalize();
        br(cur, nd, len * o.lenK * (0.85 + R() * 0.3), rad * 0.6, depth + 1, group);
      }
    } else tips.push({ p: cur, d: dir, g: group || cur });
  }
  br(V(0, 0, 0), V(0, 1, 0), o.trunk, o.rad, 0, null);
  return { segs, tips };
}
function crownCenter(tips) { const c = V(0, 0, 0); tips.forEach(t => c.add(t.p)); return c.multiplyScalar(1 / tips.length); }
function treeLODs(seed, o, D) {
  const sk = skeleton(seed, o), cc = crownCenter(sk.tips), Hh = Math.max(...sk.tips.map(t => t.p.y));
  const sw = y => Math.max(0, y / Hh) ** 1.5 * o.sway;
  const out = [];
  for (let lod = 0; lod < 3; lod++) {
    const b = new B(), R = rng(seed + 7);
    for (const s of sk.segs) {
      if (lod === 1 && s.depth > 2) continue;
      if (lod === 2 && s.depth > 0) continue;
      const seg = lod === 0 ? (s.depth < 2 ? 9 : 5) : lod === 1 ? 5 : 4;
      const bc = o.barkFn ? o.barkFn(s.p0.y, R) : o.bark;
      cyl(b, s.p0, s.p1, s.r0, s.r1, seg, bc, o.barkGlow || 0, sw(s.p0.y), sw(s.p1.y));
    }
    if (o.leafless) {
      sk.tips.forEach((t, ti) => {
        if (lod >= 2) return;
        if (lod === 0) for (let k = 0; k < 3; k++) { const d = t.d.clone().add(V(R() - .5, R() - .5, R() - .5)).normalize(); cyl(b, t.p, t.p.clone().addScaledVector(d, 0.5 + R() * 0.4), 0.05, 0.002, 4, o.bark, 0, sw(t.p.y), sw(t.p.y)); }
        if (ti % 4 === 0) blob(b, t.p, 0.13, lod ? 0 : 1, o.pod, 1.0, sw(t.p.y), 0.3, V(1, 1.3, 1), seed + ti);
      });
    } else if (lod < 2) {
      const per = lod === 0 ? D.leaves : Math.max(6, Math.round(D.leaves / 7));
      const sz = o.leafSize * (lod === 0 ? 1 : 2.3);
      for (const t of sk.tips) for (let k = 0; k < per; k++) {
        const off = V(R() - 0.5, (R() - 0.35) * 0.8, R() - 0.5).normalize().multiplyScalar(o.cluster * Math.cbrt(R()));
        const p = t.p.clone().add(off);
        const outN = p.clone().sub(cc).normalize().add(V(0, 0.6, 0)).normalize();
        const col = jit(pick(o.leaves, R), R);
        leaf(b, p, outN, sz * (0.7 + R() * 0.6), col, R() < o.glowChance ? o.leafGlow : 0, sw(p.y) + 0.15, R);
      }
    } else {
      const groups = new Map();
      for (const t of sk.tips) { const k = t.g.x.toFixed(2) + t.g.z.toFixed(2); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t.p); }
      let i = 0;
      for (const ps of groups.values()) {
        const c = V(0, 0, 0); ps.forEach(p => c.add(p)); c.multiplyScalar(1 / ps.length);
        blob(b, c, o.cluster * 1.25 + 0.5 * Math.sqrt(ps.length), 0, jit(o.leaves[0], R, 0.1), 0, sw(c.y), 0.25, V(1, 0.8, 1), seed + i++);
      }
    }
    out.push(b);
  }
  return out;
}

const PAL = {
  oak: ['#41735a', '#356b5c', '#5f8a45', '#7a68a6', '#4f8060', '#8fae5a'],
  birch: ['#c79be8', '#e7a7cf', '#f0cf86', '#a98be0', '#d8b8f0'],
  pine: ['#1f4a43', '#2b5a4b', '#1a3d3a', '#2f5f55'],
};
export function oakLODs(D, seed = 11) {
  return treeLODs(seed, { depth: 4, k0: 3, split: 0.45, trunk: 4.2, rad: 0.42, gnarl: 0.55, lift: 0.05, straight: 0.45, spread: 0.8, up: 0.35, lenK: 0.66, cluster: 1.25, leafSize: 0.16, leaves: PAL.oak.map(C), glowChance: 0.02, leafGlow: 1.2, bark: C('#2e2433'), sway: 0.35 }, D);
}
export function birchLODs(D, seed = 23) {
  return treeLODs(seed, {
    depth: 4, k0: 3, split: 0.35, trunk: 6, rad: 0.22, gnarl: 0.25, lift: 0.25, straight: 0.75, spread: 0.45, up: 0.8, lenK: 0.62, cluster: 0.9, leafSize: 0.12, leaves: PAL.birch.map(C), glowChance: 0.06, leafGlow: 1.0,
    barkFn: (y, R) => (Math.sin(y * 7.3) > 0.7 || R() < 0.08) ? C('#2a2430') : C('#d9d2dc'), sway: 0.5
  }, D);
}
export function thornLODs(D, seed = 5) {
  return treeLODs(seed, { depth: 4, k0: 3, split: 0.6, trunk: 3.6, rad: 0.38, gnarl: 0.9, lift: -0.05, straight: 0.3, spread: 0.9, up: 0.15, lenK: 0.72, cluster: 1, leafless: true, pod: C('#c040d8'), bark: C('#120c16'), barkGlow: 0.0, sway: 0.15 }, D);
}
export function willowLODs(D, seed = 31) {
  const out = [];
  const R0 = rng(seed);
  const arms = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283 + R0() * 0.5;
    arms.push({ a, len: 3.5 + R0() * 2, up: 1.2 + R0() });
  }
  const strandCols = ['#8a5ad0', '#a676e0', '#6a46a8', '#b58ae8', '#5d8fd8'].map(C);
  for (let lod = 0; lod < 3; lod++) {
    const b = new B(), R = rng(seed + 3);
    const top = V(0, 5, 0);
    cyl(b, V(0, 0, 0), V(0.2, 2.5, 0.1), 0.55, 0.42, lod ? 5 : 10, C('#2b2230'), 0, 0, 0);
    cyl(b, V(0.2, 2.5, 0.1), top, 0.42, 0.3, lod ? 5 : 10, C('#2b2230'), 0, 0, 0.05);
    const ends = [];
    for (const arm of arms) {
      const mid = V(Math.cos(arm.a) * arm.len * 0.5, 5 + arm.up, Math.sin(arm.a) * arm.len * 0.5);
      const end = V(Math.cos(arm.a) * arm.len, 5 + arm.up * 0.6, Math.sin(arm.a) * arm.len);
      if (lod < 2) { cyl(b, top, mid, 0.25, 0.16, lod ? 4 : 7, C('#2b2230'), 0, 0.05, 0.15); cyl(b, mid, end, 0.16, 0.07, lod ? 4 : 6, C('#2b2230'), 0, 0.15, 0.3); }
      ends.push(top, mid, end);
    }
    if (lod === 2) {
      blob(b, V(0, 5.2, 0), 4.2, 1, strandCols[0], 0.15, 0.2, 0.2, V(1, 0.9, 1), seed);
    } else {
      const strands = lod === 0 ? D.strands : Math.round(D.strands / 6);
      const segN = lod === 0 ? 9 : 3;
      for (let s = 0; s < strands; s++) {
        const arm = arms[s % arms.length];
        const t = 0.25 + R() * 0.75;
        const ang = arm.a + (R() - 0.5) * 1.1;
        const rr = arm.len * t + (R() - 0.5);
        const start = V(Math.cos(ang) * rr, 5 + arm.up * (1 - Math.abs(t - 0.5)) + R() * 0.6, Math.sin(ang) * rr);
        const len = 3 + R() * 3;
        const w = (lod ? 0.45 : 0.14) * (0.7 + R() * 0.6);
        const col = jit(pick(strandCols, R), R);
        const side = V(-Math.sin(ang), 0, Math.cos(ang));
        const out = V(Math.cos(ang), 0.2, Math.sin(ang)).normalize();
        let prev = null;
        for (let k = 0; k <= segN; k++) {
          const f = k / segN;
          const p = start.clone().add(V(Math.cos(ang) * f * 0.6, -len * f, Math.sin(ang) * f * 0.6));
          const g = f > 0.78 ? 1.6 : 0;
          const cc = f > 0.78 ? [col[0] * 1.3 + 0.2, col[1] * 1.1 + 0.15, col[2] * 1.2 + 0.2] : col;
          const sw = 0.25 + f * 1.1;
          const a = b.v(p.clone().addScaledVector(side, -w * (1 - f * 0.6)), out, cc, g, sw);
          const c2 = b.v(p.clone().addScaledVector(side, w * (1 - f * 0.6)), out, cc, g, sw);
          if (prev) { b.tri(prev[0], a, prev[1]); b.tri(prev[1], a, c2); }
          prev = [a, c2];
        }
      }
    }
    out.push(b);
  }
  return out;
}
export function pineLODs(D, seed = 41) {
  const out = [], H = 13;
  for (let lod = 0; lod < 3; lod++) {
    const b = new B(), R = rng(seed);
    cyl(b, V(0, 0, 0), V(0, H, 0), 0.4, 0.05, lod ? 5 : 9, C('#2a1f22'), 0, 0, 0.3);
    if (lod === 2) {
      for (let i = 0; i < 3; i++) lathe(b, V(0, 2 + i * 3.4, 0), [[3.6 - i * 1.0, 0], [0.01, 4.5 - i * 0.6]], 7, () => C(PAL.pine[i % 2]), null, 0.15);
    } else {
      const whorls = lod ? 7 : D.whorls;
      for (let w = 0; w < whorls; w++) {
        const f = w / whorls, y = 2 + f * (H - 2.4);
        const L = (1 - f) * 4.2 + 0.6;
        const nb = lod ? 6 : 9;
        for (let k = 0; k < nb; k++) {
          const a = (k / nb) * 6.283 + w * 0.7 + R() * 0.3;
          const dir = V(Math.cos(a), -0.25, Math.sin(a)).normalize();
          const p0 = V(0, y, 0), p1 = p0.clone().addScaledVector(dir, L);
          const col = jit(C(pick(PAL.pine, R)), R);
          if (lod === 1) {
            const side = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(L * 0.35);
            const up = V(0, 1, 0);
            const i0 = b.v(p0, up, col, 0, 0.1), i1 = b.v(p1.clone().add(side), up, col, 0, 0.5), i2 = b.v(p1.clone().sub(side), up, col, 0, 0.5), i3 = b.v(p1.clone().add(V(0, -0.5, 0)), up, col, 0, 0.5);
            b.tri(i0, i1, i3); b.tri(i0, i3, i2);
          } else {
            const n = D.needles;
            for (let j = 0; j < n; j++) {
              const t = (j + 0.5) / n;
              const c = p0.clone().lerp(p1, t).add(V(0, -t * t * 0.6, 0));
              const side = V(-Math.sin(a), 0, Math.cos(a));
              for (const sgn of [-1, 1]) {
                const tip = c.clone().addScaledVector(side, sgn * (1 - t) * 0.8 + sgn * 0.15).add(V(0, -0.25, 0)).addScaledVector(dir, 0.2);
                const nn = V(0, 1, 0).addScaledVector(side, sgn * 0.4).normalize();
                const sw = 0.2 + t * 0.4;
                const i0 = b.v(c, nn, col, 0, sw), i1 = b.v(c.clone().addScaledVector(dir, 0.35), nn, col, 0, sw), i2 = b.v(tip, nn, col, 0, sw);
                b.tri(i0, i1, i2);
              }
            }
          }
        }
      }
    }
    out.push(b);
  }
  return out;
}
export function giantShroomLODs(D, seed = 51) {
  const out = [];
  for (let lod = 0; lod < 3; lod++) {
    const b = new B(), R = rng(seed);
    const pts = [V(0, 0, 0), V(0.3, 2, 0.1), V(0.9, 4, 0.2), V(1.1, 6.2, 0)];
    for (let i = 0; i < 3; i++) cyl(b, pts[i], pts[i + 1], 0.75 - i * 0.12, 0.63 - i * 0.12, lod ? 6 : 14, C('#a89ab8'), 0, 0, 0.05);
    const top = pts[3];
    const rings = lod === 0 ? D.capRings : lod === 1 ? 6 : 3, seg = lod === 0 ? D.capSeg : lod === 1 ? 14 : 8;
    const prof = [];
    for (let j = 0; j <= rings; j++) { const t = j / rings; prof.push([0.05 + Math.sin(t * Math.PI * 0.5) * 4.2, 1.6 * Math.cos(t * Math.PI * 0.5) - t * t * 0.6]); }
    const capA = C('#6b3fb0'), capB = C('#2fb3a8');
    lathe(b, top, prof, seg, (u, v) => { const n = noise(u * 14, v * 6); return n > 0.68 ? C('#c9ffe8') : [capA[0] + (capB[0] - capA[0]) * v, capA[1] + (capB[1] - capA[1]) * v, capA[2] + (capB[2] - capA[2]) * v]; },
      (u, v) => noise(u * 14, v * 6) > 0.68 ? 1.6 : 0.12 + v * 0.25, 0.05);
    // gills underside
    const g = [];
    for (let j = 0; j <= Math.max(2, rings >> 1); j++) { const t = j / Math.max(2, rings >> 1); g.push([4.2 - t * 3.9, -0.6 + t * 0.3]); }
    lathe(b, top, g.reverse(), seg, (u) => (Math.floor(u * seg * 2) % 2 ? C('#3a2350') : C('#8ae8d0')), (u) => (Math.floor(u * seg * 2) % 2 ? 0 : 0.9), 0.05);
    if (lod === 0) for (let k = 0; k < 7; k++) {
      const a = R() * 6.28, r = 1.2 + R() * 1.6, h = 0.4 + R() * 0.7;
      const base = V(Math.cos(a) * r, 0, Math.sin(a) * r);
      cyl(b, base, base.clone().add(V(0, h, 0)), 0.07, 0.06, 6, C('#e8e0f0'), 0.1);
      lathe(b, base.clone().add(V(0, h, 0)), [[0.02, 0.18], [0.2, 0.12], [0.3, 0]], 10, () => C('#7dff9a'), () => 1.8);
    }
    out.push(b);
  }
  return out;
}
export function rockLODs(seed = 61) {
  return [3, 1, 0].map(det => { const b = new B(); blob(b, V(0, 0.3, 0), 1.4, det, null, 0, 0, 0.35, V(1.3, 0.8, 1), seed, (d, nz) => d.y > 0.45 + nz * 0.2 ? C('#3d5f3a') : jit(C('#57506a'), Math.random, 0.1)); return b; });
}
export function crystalLODs(seed = 71) {
  const cols = ['#b070ff', '#60e0ff', '#ff7ad8', '#9d8bff'].map(C);
  return [0, 1].map(lod => {
    const b = new B(), R = rng(seed);
    for (let k = 0; k < 7; k++) {
      const dir = V(R() - 0.5, 1.4, R() - 0.5).normalize(), h = 0.8 + R() * 1.8, r = 0.12 + R() * 0.18;
      const base = V((R() - 0.5) * 0.8, 0, (R() - 0.5) * 0.8), top = base.clone().addScaledVector(dir, h);
      const col = pick(cols, R);
      cyl(b, base, top, r, r * 0.9, lod ? 4 : 6, col, 0.9, 0, 0, [col[0] * 1.6, col[1] * 1.6, col[2] * 1.6]);
      const tip = top.clone().addScaledVector(dir, r * 2.2);
      const [, u, w] = frame(dir), n0 = b.p.length / 3, sg = lod ? 4 : 6;
      for (let i = 0; i <= sg; i++) { const a = i / sg * 6.283; const n = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)); b.v(top.clone().addScaledVector(n, r * 0.9), n, col, 1.2, 0); }
      const ti = b.v(tip, dir, [1, 1, 1], 2.2, 0);
      for (let i = 0; i < sg; i++) b.tri(n0 + i, ti, n0 + i + 1);
    }
    return b;
  });
}
export function fernLODs(D, seed = 81) {
  const cols = ['#3f8a4e', '#5aa05a', '#2f7a5a', '#6b9a3a'].map(C);
  return [0, 1].map(lod => {
    const b = new B(), R = rng(seed);
    const fr = 9;
    for (let f = 0; f < fr; f++) {
      const a = f / fr * 6.283 + R() * 0.4, L = 0.9 + R() * 0.6, col = jit(pick(cols, R), R);
      const dir = V(Math.cos(a), 0, Math.sin(a)), side = V(-Math.sin(a), 0, Math.cos(a));
      const P = t => V(dir.x * L * t, 0.8 * Math.sin(t * 2.2) * L * 0.8, dir.z * L * t);
      if (lod) {
        const i0 = b.v(V(0, 0, 0), V(0, 1, 0), col, 0, 0), i1 = b.v(P(0.5).addScaledVector(side, 0.18), V(0, 1, 0), col, 0, 0.5), i2 = b.v(P(1), V(0, 1, 0), col, 0, 1), i3 = b.v(P(0.5).addScaledVector(side, -0.18), V(0, 1, 0), col, 0, 0.5);
        b.tri(i0, i1, i2); b.tri(i0, i2, i3);
      } else {
        const n = D.fernLeaflets;
        for (let j = 0; j < n; j++) {
          const t = (j + 0.5) / n, c = P(t), w = 0.22 * Math.sin(t * Math.PI) + 0.03;
          for (const s of [-1, 1]) {
            const i0 = b.v(c, V(0, 1, 0), col, 0, t), i1 = b.v(P(t + 0.5 / n), V(0, 1, 0), col, 0, t), i2 = b.v(c.clone().addScaledVector(side, s * w).add(V(0, -0.05, 0)), V(0, 1, 0), col, 0, t);
            b.tri(i0, i1, i2);
          }
        }
      }
    }
    return b;
  });
}
export function shroomClusterLODs(seed = 91) {
  const caps = ['#8dff7a', '#c8ff6a', '#ff8ad8', '#7ae8ff'].map(C);
  return [0, 1].map(lod => {
    const b = new B(), R = rng(seed);
    const n = 7;
    for (let k = 0; k < n; k++) {
      const a = R() * 6.28, r = R() * 0.5, h = 0.15 + R() * 0.4, base = V(Math.cos(a) * r, 0, Math.sin(a) * r), lean = V((R() - 0.5) * 0.2, 0, (R() - 0.5) * 0.2);
      const top = base.clone().add(V(0, h, 0)).add(lean);
      cyl(b, base, top, 0.03, 0.025, lod ? 3 : 6, C('#e6dcef'), 0.15, 0, 0.1);
      const cc = pick(caps, R), cr = 0.06 + R() * 0.1;
      lathe(b, top, lod ? [[0.01, cr * 0.8], [cr, 0]] : [[0.01, cr * 0.9], [cr * 0.7, cr * 0.7], [cr, cr * 0.25], [cr * 1.05, 0]], lod ? 5 : 10, () => cc, () => 2.0, 0.1);
    }
    return b;
  });
}
export function stoneLODs(seed = 101) {
  return [0, 1].map(lod => {
    const b = new B(), R = rng(seed);
    const segs = lod ? 4 : 10, h = 4.2;
    for (let s = 0; s < segs; s++) {
      const y0 = s / segs * h, y1 = (s + 1) / segs * h;
      const w0 = 0.65 - y0 * 0.05, w1 = 0.65 - y1 * 0.05;
      cyl(b, V(0, y0, 0), V((R() - 0.5) * 0.05, y1, 0), w0, w1, lod ? 4 : 6, jit(C('#5a5470'), R, 0.08), (s % 3 === 1) ? 0.9 : 0, 0, 0, (s % 3 === 1) ? C('#9a7aff') : null);
    }
    return b;
  });
}
export function bushLODs(D, seed = 111) {
  const cols = ['#4f8a5a', '#3f7a62', '#6a9a4a'].map(C), blooms = ['#ff8ad0', '#ffe08a', '#c9a0ff', '#ffffff'].map(C);
  return [0, 1, 2].map(lod => {
    const b = new B(), R = rng(seed);
    if (lod === 2) { blob(b, V(0, 0.7, 0), 1.0, 0, cols[0], 0, 0.1, 0.2, V(1.2, 0.8, 1.2), seed); return b; }
    const n = lod ? Math.round(D.bushLeaves / 6) : D.bushLeaves;
    for (let i = 0; i < n; i++) {
      const d = V(R() - 0.5, R() * 0.7, R() - 0.5).normalize(), r = 0.6 + R() * 0.6;
      const p = d.clone().multiplyScalar(r).multiply(V(1.3, 1, 1.3)).add(V(0, 0.25, 0));
      const bloom = R() < 0.12;
      leaf(b, p, d.clone().add(V(0, 0.5, 0)).normalize(), (lod ? 0.3 : 0.13) * (bloom ? 0.9 : 1), bloom ? pick(blooms, R) : jit(pick(cols, R), R), bloom ? 1.3 : 0, 0.3 + p.y * 0.2, R);
    }
    return b;
  });
}
export function lilyLODs(seed = 121) {
  return [0, 1].map(lod => {
    const b = new B(), R = rng(seed);
    for (let k = 0; k < 3; k++) {
      const c = V((R() - 0.5) * 1.6, 0.02, (R() - 0.5) * 1.6), r = 0.4 + R() * 0.3, seg = lod ? 6 : 14;
      const ci = b.v(c, V(0, 1, 0), C('#2f6a4a'), 0, 0);
      const i0 = b.p.length / 3;
      for (let i = 0; i <= seg; i++) { const a = i / seg * 5.9; b.v(c.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)), V(0, 1, 0), C('#3f7a52'), 0, 0); }
      for (let i = 0; i < seg; i++) b.tri(ci, i0 + i + 1, i0 + i);
      if (k === 0) lathe(b, c.clone().add(V(0, 0.02, 0)), [[0.01, 0.25], [0.12, 0.2], [0.22, 0.05], [0.05, 0]], lod ? 5 : 10, () => C('#ffd0f0'), () => 1.8);
    }
    return b;
  });
}
