// The wall kit: what stops you on foot at a region's edge, made so every region can use it (places.js says which
// pieces each place uses). Everything is placed by d, the distance to the border (0 in the middle, 1 at the wall),
// so the wall follows whatever shape the region has.
//   SHAPES  the ground itself: ridge, cliff, canyon, crevasse, deep water, river, downs, shore (metres up or down by d)
//   PIECES  things that stand along the band: thicket (drowned or briar), ancient trunk, ruin wall, rock face, dead
//           fall, drowned stumps, ice blocks, sea stacks; dense pines come from the valley's own kit (geo.js)
//   FORCES  weather and water that push you back on foot: sandstorm, whiteout, current
// The pieces start as first-pass shapes in the valley's own style (vertex colours, lit like its trees). Each gets its
// proper very detailed model baked onto it (CLAUDE.md, Models; the bake kit is in bake/, see bake/README.md) before a
// region ships with it. Baked so far: every piece (rockface, ruinwall, seastack, iceblock, thicket briar + drowned, stumps, trunk, deadfall; pinewall is the valley's own pine). A baked piece carries `baked` (its data) and `material(kind)`; its
// first-pass builder stays as `firstPass` (set `useBake = false` on the piece to see it again).
import * as THREE from 'three';
import { B, C, cyl, blob, leaf, pineLODs } from '../geo.js';
import { rng, noise, fbm } from '../noise.js';
import { bakedBuild, bakedPieceMaterial } from './bake/baked.js';
import ROCKFACE from './bake/rockface.baked.js';
import THICKET_BRIAR from './bake/thicket_briar.baked.js';
import THICKET_DROWNED from './bake/thicket_drowned.baked.js';
import STUMPS from './bake/stumps.baked.js';
import TRUNK from './bake/trunk.baked.js';
import DEADFALL from './bake/deadfall.baked.js';
import RUINWALL from './bake/ruinwall.baked.js';
import SEASTACK from './bake/seastack.baked.js';
import ICEBLOCK from './bake/iceblock.baked.js';
import { icePieceMaterial } from './bake/ice_material.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const jit = (c, R, a = 0.15) => { const k = 1 + (R() - 0.5) * 2 * a; return [c[0] * k, c[1] * k, c[2] * k]; };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ------------------------------------------------------------------ shapes: metres to add to the ground at d
export const SHAPES = {
  rim: () => 0, // the home valley's rim is already in world.js
  ridge: (d, x, z, L) => { const up = sm(L.from, (L.from + L.to) / 2 + 0.04, d) * (1 - 0.35 * sm(L.to, L.to + 0.1, d)); return L.height * up * (0.8 + 0.4 * fbm(x * 0.006, z * 0.006, 3)); },
  cliff: (d, x, z, L) => { const k = sm(L.from, L.from + (L.to - L.from) * 0.35, d + 0.01 * (noise(x * 0.02, z * 0.02) - 0.5)); return L.height * k * (0.85 + 0.3 * fbm(x * 0.01, z * 0.01, 3)); },
  canyon: (d, x, z, L) => { const t = sm(L.from, L.to, d); const steps = Math.floor(t * 4) / 4 + sm(0.0, 0.25, (t * 4) % 1) * 0.25; return L.height * steps * (0.9 + 0.2 * noise(x * 0.01, z * 0.01)); },
  crevasse: (d, x, z, L) => { const band = sm(L.from, L.from + 0.02, d) * (1 - sm(L.to - 0.01, L.to + 0.02, d)); const ridge = Math.abs(noise(x * 0.012, z * 0.012) * 2 - 1); return -L.depth * band * sm(0.18, 0.04, ridge); },
  deepwater: (d, x, z, L) => ({ water: true, dh: -(L.depth + 4) * sm(L.from, L.from + 0.04, d) }),
  river: (d, x, z, L) => { const mid = (L.from + L.to) / 2, hw = (L.to - L.from) / 2; return { water: true, dh: -(L.depth + 4) * (1 - sm(hw * 0.6, hw, Math.abs(d - mid))) }; },
  downs: (d, x, z, L) => L.height * sm(L.from, L.to, d) * (0.8 + 0.4 * fbm(x * 0.004, z * 0.004, 2)),
  shore: (d, x, z, L) => ({ water: true, dh: -12 * sm(L.from, L.to, d) }),
};
// the ground of a region with its wall: base(x, z) is the land before the wall, WL the water line
export function shapeGround(region, base, WL = 0) {
  const layers = region.walls.filter(l => l.shape && SHAPES[l.shape]);
  return (x, z) => {
    const d = region.dist(x, z); let h = base(x, z);
    for (const L of layers) { const r = SHAPES[L.shape](d, x, z, L); if (typeof r === 'number') h += r; else h = Math.min(h, h + r.dh, r.dh < -1 ? WL + r.dh * 0.5 : h); }
    return h;
  };
}

// ------------------------------------------------------------------ pieces: geometry builders (B from geo.js)
function bentLimb(b, R, p, dir, len, r0, segs, col, thorns, tcol) {
  let cur = p.clone(), d = dir.clone();
  for (let s = 0; s < segs; s++) {
    d.add(V(R() - 0.5, (R() - 0.5) * 0.5 - 0.08 * s, R() - 0.5).multiplyScalar(0.7)).normalize();
    const nx = cur.clone().addScaledVector(d, len / segs), r1 = r0 * (1 - (s + 1) / segs * 0.75);
    cyl(b, cur, nx, r0 * (1 - s / segs * 0.75), r1, 5, jit(col, R), 0, 0.02 * s, 0.02 * (s + 1));
    if (thorns) for (let k = 0; k < 3; k++) { const q = cur.clone().lerp(nx, R()); const o = V(R() - 0.5, R() - 0.3, R() - 0.5).normalize(); cyl(b, q, q.clone().addScaledVector(o, 0.18 + R() * 0.2), r1 * 0.5 + 0.012, 0.002, 3, tcol); }
    cur = nx;
  }
  return cur;
}
export const PIECES = {
  thicket: { tall: 5, solid: 3.6, useBake: true, bakes: { briar: THICKET_BRIAR, drowned: THICKET_DROWNED }, // a tangle of canes too thick to push through (baked: briar and drowned)
    bakedFor(kind = 'briar') { return this.bakes[kind] || null; }, // one bake per kind; a kind without one keeps its first pass
    build(lod, kind = 'briar', seed, more) { const D = this.bakedFor(kind); return D ? bakedBuild({ baked: D, useBake: this.useBake, firstPass: (...a) => this.firstPass(...a) }, lod, kind, seed, more) : this.firstPass(lod, kind, seed, more); },
    material(kind = 'briar') { const D = this.bakedFor(kind); return D ? bakedPieceMaterial({ baked: D, useBake: this.useBake }, kind) : null; },
    firstPass(lod, kind = 'briar', seed = 1) { // the first-pass stand-in
    const b = new B(), R = rng(seed), briar = kind === 'briar';
    const bark = C(briar ? '#3a1f26' : '#56584c'), tip = C(briar ? '#5a2a30' : '#7a806a'), leafc = briar ? ['#2c4a2e', '#3d5a30', '#4a2a48'] : ['#4a5a3a', '#5a6a48', '#3c4a36'];
    const n = lod ? 10 : 26;
    for (let i = 0; i < n; i++) {
      const a = R() * 6.283, r = R() * 3.2, p = V(Math.cos(a) * r, 0, Math.sin(a) * r);
      const dir = V(Math.cos(a + (R() - 0.5) * 2) * 0.7, 0.6 + R() * 0.6, Math.sin(a + (R() - 0.5) * 2) * 0.7).normalize();
      const end = bentLimb(b, R, p, dir, (briar ? 3 : 4.5) + R() * 4, 0.07 + R() * 0.08, lod ? 3 : 5, mixc(bark, tip, R() * 0.5), briar && !lod, C('#6a4a40'));
      if (!lod) for (let k = 0; k < (briar ? 5 : 3); k++) leaf(b, end.clone().add(V(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.8)), V(0, 1, 0), 0.22, jit(C(leafc[k % 3]), R), 0, 0.4, R);
      if (!briar && !lod && R() < 0.5) { const q = end.clone(); cyl(b, q, q.clone().add(V(0, -1.2 - R(), 0)), 0.05, 0.01, 3, C('#5a6a4a'), 0, 0.5, 0.8); } // hanging moss
      if (briar && !lod && R() < 0.4) blob(b, end, 0.07, 0, C('#2a0a2a'), 0.25, 0.3, 0.2, V(1, 1, 1), i);       // dark berries
    }
    return b;
  } },
  trunk: { tall: 50, solid: 4.2, wide: 18, baked: TRUNK, useBake: true, // an ancient trunk: a column far too broad to climb, flared into buttress roots (baked)
    build(lod, kind, seed, more) { return bakedBuild(this, lod, kind, seed, more); },
    material(kind) { return bakedPieceMaterial(this, kind); },
    firstPass(lod, kind, seed = 2) { // the first-pass stand-in
    const b = new B(), R = rng(seed), H = 46, r0 = 3.4 + R() * 0.8, seg = lod ? 12 : 36, rings = lod ? 8 : 26, ph = R() * 6.283, lean = V((R() - 0.5) * 1.6, 0, (R() - 0.5) * 1.6);
    const bark = C('#2c2228'), barkL = C('#4a3c3c'), moss = C('#2f4a30');
    const at = (t, a) => { // the trunk's surface at height share t, round angle a
      const y = t * H, fins = Math.pow(Math.max(0, Math.cos(a * 6 + ph)), 3), flare = Math.pow(1 - Math.min(1, y / 9), 2.2);
      const ridge = lod ? 0 : 0.07 * (noise(a * 5 + seed, y * 0.35) - 0.5) + 0.03 * Math.sin(a * 23 + y * 0.2);
      const r = r0 * (1 - t * 0.32) * (1 + ridge) + flare * (1.2 + fins * 5.5);
      return V(Math.cos(a) * r + lean.x * t * t * H * 0.05, y - 0.4, Math.sin(a) * r + lean.z * t * t * H * 0.05);
    };
    const base = b.p.length / 3;
    for (let j = 0; j <= rings; j++) { const t = j / rings; for (let i = 0; i <= seg; i++) {
      const a = i / seg * 6.283, p = at(t, a), pa = at(t, a + 0.01), pt = at(Math.min(1, t + 0.01), a), n = pa.clone().sub(p).cross(pt.clone().sub(p)).normalize().negate();
      const rg = noise(a * 5 + seed, t * H * 0.35), c = t * H < 3.5 + 2 * noise(a * 3, 1) ? mixc(moss, bark, 0.3 + 0.4 * rg) : mixc(bark, barkL, rg);
      b.v(p, n, c); } }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const q = base + j * (seg + 1) + i, w = q + seg + 1; b.tri(q, w, q + 1); b.tri(q + 1, w, w + 1); }
    if (!lod) for (let k = 0; k < 50; k++) { const a = R() * 6.283, p = at(R() * 0.08, a); leaf(b, p.add(V(Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1)), V(Math.cos(a), 0.3, Math.sin(a)), 0.4, jit(moss, R), 0, 0, R); }
    const top = at(1, 0).add(V(-Math.cos(0) * r0 * 0.68, 0, 0));
    blob(b, top.add(V(0, 5, 0)), 9, lod ? 1 : 3, C('#1c3328'), 0, 0.15, 0.4, V(1.3, 0.6, 1.3), seed); // the crown, high above
    return b;
  } },
  ruinwall: { tall: 6, solid: 2.0, wide: 10, low: 3, sink: 1.3, baked: RUINWALL, useBake: true, // a stretch of old town wall, broken along the top, with ivy (baked)
    build(lod, kind, seed, more) { return bakedBuild(this, lod, kind, seed, more); },
    material(kind) { return bakedPieceMaterial(this, kind); },
    firstPass(lod, kind, seed = 3) { // the first-pass stand-in
    const b = new B(), R = rng(seed), stone = C('#5a5660'), stoneD = C('#403c48'), ivy = ['#2c4a30', '#3a5a34', '#24402a'];
    const L = 10, rows = 9, bh = 0.62;
    for (let row = 0; row < rows; row++) {
      let x = -L / 2 + (row % 2) * 0.4;
      while (x < L / 2) {
        const w = 0.8 + R() * 0.7, top = 3 + 3 * (0.5 + 0.5 * noise(x * 0.25 + seed, 1.3));
        if (row * bh < top) box(b, V(x + w / 2, row * bh + bh / 2, (R() - 0.5) * 0.12), V(w * 0.96, bh * 0.94, 1.1 + R() * 0.1), jit(R() < 0.3 ? stoneD : stone, R, 0.12));
        x += w;
      }
    }
    if (!lod) for (let k = 0; k < 120; k++) { const x = (R() - 0.5) * L, y = R() * R() * 4.5, s = R() < 0.5 ? 1 : -1; leaf(b, V(x, y, s * 0.62), V(0, 0.2, s), 0.2, jit(C(ivy[k % 3]), R), 0, 0.1, R); }
    return b;
  } },
  rockface: { tall: 16, solid: 4.5, wide: 10, low: 4, sink: 8.5, baked: ROCKFACE, useBake: true, // a tall face of rock, banded: four slabs leaning together (baked)
    build(lod, kind, seed, more) { return bakedBuild(this, lod, kind, seed, more); },
    material(kind) { return bakedPieceMaterial(this, kind); },
    firstPass(lod, kind, seed = 4) { // the first-pass stand-in
    const b = new B(), red = kind === 'red';
    const A = C(red ? '#8a4a34' : '#4c4858'), Bc = C(red ? '#a8603e' : '#625e70'), Dk = C(red ? '#5a2e22' : '#353240');
    const R = rng(seed), band = (d, nz, y) => { const k = Math.sin(y * 1.1 + nz * 1.2); return k > 0.6 ? Dk : k > -0.3 ? A : Bc; };
    for (let k = 0; k < 3; k++) { // three craggy slabs leaning together, banded in layers
      const c = V((k - 1) * 3.2 + (R() - 0.5), 5 + k % 2 * 2.5, (R() - 0.5) * 1.5), sc = V(2.6 + R(), 6.5 + R() * 3, 2.2 + R() * 0.6);
      blob(b, c, 1, lod ? 1 : 5, null, 0, 0, 0.3, sc, seed + k * 13, (d, nz) => band(d, nz, c.y + d.y * sc.y));
    }
    return b;
  } },
  deadfall: { tall: 3.2, solid: 1.2, wide: 12, baked: DEADFALL, useBake: true, // a fallen trunk with its root plate up on end (baked)
    build(lod, kind, seed, more) { return bakedBuild(this, lod, kind, seed, more); },
    material(kind) { return bakedPieceMaterial(this, kind); },
    firstPass(lod, kind, seed = 5) { // the first-pass stand-in
    const b = new B(), R = rng(seed), bark = C('#3a2e2c');
    cyl(b, V(-5, 0.55, 0), V(5, 0.75, 0.4), 0.6, 0.35, lod ? 6 : 10, bark);
    if (!lod) for (let k = 0; k < 7; k++) { const x = -4 + k * 1.3, p = V(x, 0.7, 0.2); cyl(b, p, p.clone().add(V(R() - 0.5, 0.8 + R(), R() - 0.5)), 0.12, 0.02, 4, bark); }
    blob(b, V(-5.4, 1.4, 0), 1, lod ? 0 : 1, null, 0, 0, 0.35, V(0.6, 2.0, 2.0), seed, (d) => d.x > 0.3 ? C('#3a2a22') : C('#2e3a28'));
    return b;
  } },
  stumps: { tall: 3.6, solid: 1.0, wide: 4, baked: STUMPS, useBake: true, // drowned stumps standing out of black water (baked)
    build(lod, kind, seed, more) { return bakedBuild(this, lod, kind, seed, more); },
    material(kind) { return bakedPieceMaterial(this, kind); },
    firstPass(lod, kind, seed = 6) { // the first-pass stand-in
    const b = new B(), R = rng(seed);
    for (let k = 0; k < 3; k++) { const p = V((R() - 0.5) * 3, -1.5, (R() - 0.5) * 3), h = 2 + R() * 2.5, r = 0.4 + R() * 0.5; cyl(b, p, p.clone().add(V(0, h, 0)), r, r * 0.7, lod ? 5 : 8, jit(C('#3a3a34'), R), 0, 0, 0, C('#5a5a4a')); }
    return b;
  } },
  iceblock: { tall: 9.5, solid: 3.5, wide: 10, baked: ICEBLOCK, useBake: true, // seracs: leaning blocks of blue glacier ice, snow-capped (baked; a faint shine)
    build(lod, kind, seed, more) { return bakedBuild(this, lod, kind, seed, more); },
    material(kind) { return icePieceMaterial(this, kind); },
    firstPass(lod, kind, seed = 7) { // the first-pass stand-in
    const b = new B(), R = rng(seed);
    for (let k = 0; k < 3; k++) blob(b, V((R() - 0.5) * 5, 3 + R() * 2, (R() - 0.5) * 5), 1, lod ? 0 : 2, null, 0.08, 0, 0.12, V(1.6 + R(), 3.5 + R() * 2.5, 1.4 + R()), seed + k, (d, nz) => d.y > 0.5 ? C('#e8f0fa') : nz > 0.2 ? C('#9cc4e0') : C('#bcd8ee'));
    return b;
  } },
  seastack: { tall: 42, solid: 7, wide: 16, baked: SEASTACK, useBake: true, // a column of layered sea rock standing in the surf (baked)
    build(lod, kind, seed, more) { return bakedBuild(this, lod, kind, seed, more); },
    material(kind) { return bakedPieceMaterial(this, kind); },
    firstPass(lod, kind, seed = 8) { // the first-pass stand-in
    const b = new B();
    blob(b, V(0, 18, 0), 1, lod ? 2 : 6, null, 0, 0, 0.2, V(7, 24, 6), seed, (d, nz) => d.y > 0.85 ? C('#c8ccc4') : Math.sin(d.y * 30 + nz * 3) > 0.4 ? C('#3e3c46') : C('#55525e'));
    return b;
  } },
  pinewall: { tall: 18, solid: 0.9, build(lod, kind, seed = 41, D) { return pineLODs(D || { whorls: 11, needles: 8 }, seed)[Math.min(2, lod)]; } }, // the valley's own pine
};
function box(b, c, s, col) { // an axis box with flat faces
  const hx = s.x / 2, hy = s.y / 2, hz = s.z / 2;
  const F = [[V(1, 0, 0), [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]], [V(-1, 0, 0), [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]]],
    [V(0, 1, 0), [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]], [V(0, -1, 0), [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]]],
    [V(0, 0, 1), [[1, -1, 1], [1, 1, 1], [-1, 1, 1], [-1, -1, 1]]], [V(0, 0, -1), [[-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1]]]];
  for (const [n, q] of F) { const ids = q.map(([x, y, z]) => b.v(V(c.x + x * hx, c.y + y * hy, c.z + z * hz), n, n.y > 0 ? mixc(col, C('#3a4a34'), 0.35) : col)); b.tri(ids[0], ids[1], ids[2]); b.tri(ids[0], ids[2], ids[3]); }
}

// ------------------------------------------------------------------ forces: the push on foot (metres a second) at d
export const FORCES = {
  current: (d, L, inWater) => inWater ? L.push * sm(L.from, L.to, d) : 0,
  sandstorm: (d, L) => L.push * Math.pow(sm(L.from, L.to, d), 1.5),
  whiteout: (d, L) => L.push * Math.pow(sm(L.from, L.to, d), 1.5),
};
export function footPush(region, d, inWater) { let p = 0; for (const L of region.walls) if (L.force && FORCES[L.force]) p += FORCES[L.force](d, L, inWater); return p; }

// ------------------------------------------------------------------ placing pieces along a region's band
// Walks round the band at several levels of d, a piece every `every` metres, each turned to face the middle.
export function scatter(region, L, ground, seed = 1) {
  const R = rng(seed), out = [], A = 720;
  const rows = Math.max(1, Math.round((L.to - L.from) * region.contour(1, 8)[0] / (L.every * 1.4)));
  for (let k = 0; k < rows; k++) {
    const lv = L.from + (L.to - L.from) * (rows === 1 ? 0.5 : k / (rows - 1)), rad = region.contour(lv, A);
    let a = R() * 0.01;
    while (a < Math.PI * 2) {
      const f = a / (Math.PI * 2) * A, i = f | 0, r = rad[i % A] * (1 - (f - i)) + rad[(i + 1) % A] * (f - i);
      const jr = (R() - 0.5) * L.every * 0.8, jt = (R() - 0.5) * L.every * 0.6;
      const x = region.center[0] + Math.cos(a) * (r + jr) - Math.sin(a) * jt, z = region.center[1] + Math.sin(a) * (r + jr) + Math.cos(a) * jt;
      out.push([x, ground(x, z), z, -a + Math.PI / 2 + (R() - 0.5) * 0.5, 0.8 + R() * 0.45]);
      a += L.every / Math.max(20, r);
    }
  }
  return out;
}
// build a region's whole wall as instanced meshes: { group, tris, count, items }
export function buildWall(region, ground, material, { lod = 0, D, waterLine = null } = {}) {
  const stand = waterLine === null ? ground : (x, z) => Math.max(ground(x, z), waterLine - 0.8); // in deep water they stand on the bottom's top, just under the surface
  const group = new THREE.Group(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), up = V(0, 1, 0);
  let tris = 0, count = 0; const items = [];
  region.walls.forEach((L, li) => {
    if (!L.piece || !PIECES[L.piece]) return;
    const P = PIECES[L.piece], geo = P.build(lod, L.kind, 11 + li * 7, D).build(), list = scatter(region, L, stand, 101 + li), ks = L.scale || 1;
    const mesh = new THREE.InstancedMesh(geo, (P.material && P.material(L.kind)) || material, list.length); // baked pieces bring their own material
    // `low`: stand on the lowest ground within that many metres (slopes), so the downhill side does not show its
    // underside. Where the ground falls away further than the piece reaches below its foot (`sink`: a sheer cliff's or
    // a canyon step's very edge) it stays where it was put, its root running on down the drop; `hanging` counts those.
    let hanging = 0;
    if (P.low) for (const it of list) { const r = P.low * it[4] * ks, y0 = it[1], deep = (P.sink || 3) * it[4] * ks; for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r], [0.7 * r, 0.7 * r], [-0.7 * r, 0.7 * r], [0.7 * r, -0.7 * r], [-0.7 * r, -0.7 * r]]) it[1] = Math.min(it[1], stand(it[0] + dx, it[2] + dz)); if (y0 - it[1] > deep) { hanging++; it[1] = y0; } }
    list.forEach(([x, y, z, r, k], i) => { q.setFromAxisAngle(up, r); s.setScalar(k * ks); m4.compose(V(x, y, z), q, s); mesh.setMatrixAt(i, m4); });
    mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); group.add(mesh);
    tris += geo.userData.tris * list.length; count += list.length; items.push({ piece: L.piece, n: list.length, tris: geo.userData.tris, hanging });
  });
  return { group, tris, count, items };
}
