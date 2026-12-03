// Io, the Herbal Witch: the whole figure, part by part, as real faceted pieces (Kore v4's method, through the shared kit).
// Every number was read off assets/2d/turnarounds/Io-Turnaround.png: x = column - 386 (front view), y = 861 - row, z = 901 - column (side view),
// x = 1404 - column (back view). The sheet's scale is Kore's, so one model pixel is one sheet pixel and she stands at her own height.
// The hands and boots are Kore's (same make, Io's numbers); the hat, hair, capes, skirt, book and bracelets are new.
import * as THREE from 'three';
import { Soup, V, lerp, clamp, sst, hash, pw, loft, fan, facetUV, mixSk, splitFaces, freshChart } from '../kit/kit.js';
// material numbers as the kit's shader knows them (0, 8, 9 = cloth with hem glow, trim and motifs; >= 10 = mottled plain), plus hair and hat
export const MAT = { cloth: 0, horn: 1, bell: 2, skin: 3, band: 4, lip: 5, dark: 6, gold: 7, tunic: 8, skirt: 9, leather: 10, gem: 11, sleeve: 12, leg: 13, boot: 14, hair: 15, hat: 16, ruffle: 17 };
// the sheet: its layout and which parts take the art's gold strokes
export const SHEET = { CX: { front: 386, side: 901, back: 1404 }, ground: 861, W: 1774, H: 887, motif: /^(capelet|cape|cloak|ruffle)/, spray: /^$/ };
const PI = Math.PI;
const pos = x => Math.max(0, x);
const one = b => () => [[b, 1]];

// ------------------------------------------------------------------ the numbers
export const P0 = {
  hat: { bandY: 714, bandH: 28, bandR: [70, 70], bandZ: -5, tilt: 4, brimR: [156, 150], brimZ: 0, brimY: [[0, 654], [0.9, 648], [PI / 2, 640], [2.4, 620], [PI, 612]], brimIn: 74, drop: 0,
    crown: [[0, 708, -6, 69], [0, 728, -7, 62], [-5, 760, -14, 50], [-11, 792, -22, 40], [-19, 813, -40, 30], [-27, 830, -64, 21], [-48, 826, -96, 19], [-68, 806, -122, 21], [-84, 780, -140, 21], [-95, 752, -152, 21], [-107, 718, -159, 11], [-117, 688, -162, 1.5]] },
  face: { zc: 35, chin: 618 },
  tiers: [
    { n: 'A', b: 'capelet', zc: 6, Rx: 126, Rzb: 74, Rzf: 62, op: 2.75, opT: 2.62, top: [606, 30, 30], pw: 30, dp: 6, zig: 0, hemW: 13, fl: 10,
      hem: [[0, 514], [PI / 2, 522], [2.4, 528], [2.75, 532]] },
    { n: 'B', b: 'cape', zc: 4, Rx: 148, Rzb: 128, Rzf: 82, op: 2.41, opT: 2.2, top: [566, 70, 54], pw: 30, dp: 10, zig: 0.12, hemW: 14, fl: 10, arm: 0.75,
      hem: [[0, 296], [0.2, 326], [0.45, 369], [0.9, 426], [PI / 2, 452], [2.1, 462], [2.41, 468]] },
    { n: 'C', b: 'cloak', zc: 0, Rx: 184, Rzb: 134, Rzf: 124, op: 2.6, opT: 2.42, top: [556, 60, 76], pw: 36, dp: 14, zig: 0.26, hemW: 17, fl: 24, fb: 2, long: 1,
      hem: [[0, 108], [0.35, 126], [0.8, 92], [1.2, 100], [PI / 2, 122], [2.1, 155], [2.4, 188], [2.6, 205]] },
  ],
  body: { zc: 12, hipY: 455 },
  arm: { sh: [54, 568, 2], el: [112, 464, -8], wr: [163, 405, 4], r0: 16, r1: 11, r2: 9 },
  hand: { len: 1, wid: 1, tilt: -0.06, roll: 0.6 },
  leg: { hip: [42, 440, 8], knee: [54, 260, 8], ank: [62, 70, 8], r: [26, 21, 16] },
  boot: { x: 62, z: 8, dy: -16, cuffY: [81, 113], cuffR: [33, 37] },
  skirt: { zc: 12, tiers: [[478, 414, [46, 50, 40], [78, 92, 58]], [440, 359, [60, 70, 48], [94, 106, 70]], [392, 300, [74, 92, 58], [106, 126, 80]], [334, 243, [88, 108, 68], [118, 134, 90]], [280, 195, [100, 116, 78], [127, 134, 98]], [232, 146, [110, 120, 86], [134, 134, 104]]] },
  bodice: { top: 604, waist: 468 },
  book: { c: [-55, 391, 110], w: 74, h: 92, d: 20, rot: 0.3 },
};
export function params(over) { const P = JSON.parse(JSON.stringify(P0)); const deep = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k]) deep(a[k], b[k]); else if (Array.isArray(b[k]) && Array.isArray(a[k]) && typeof b[k][0] === 'object' && !Array.isArray(b[k][0])) b[k].forEach((x, i) => a[k][i] ? deep(a[k][i], x) : a[k].push(x)); else a[k] = b[k]; } }; if (over) deep(P, over); return P; }

// ------------------------------------------------------------------ the skeleton (A-pose as drawn). Positions in px.
export function skeleton(P) {
  const A = P.arm, L = P.leg, zc = P.body.zc, h = P.hat;
  const B = [
    ['Io', null, [0, 0, 0]], ['hips', 'Io', [0, P.body.hipY, zc]], ['spine', 'hips', [0, 520, zc]], ['chest', 'spine', [0, 570, zc]], ['neck', 'chest', [0, 606, 20]], ['head', 'neck', [0, 650, 10]],
    ['hat', 'head', [0, h.bandY, h.bandZ]], ['hatTip', 'hat', [-20, 826, -66]], ['hatTip2', 'hatTip', [-90, 790, -146]],
    ['hairBack', 'head', [0, 630, -55]], ['hairBack2', 'hairBack', [0, 500, -100]], ['hair_L', 'head', [80, 630, -10]],
    ['shoulder_L', 'chest', [28, 585, zc]], ['upperArm_L', 'shoulder_L', A.sh], ['lowerArm_L', 'upperArm_L', A.el], ['hand_L', 'lowerArm_L', A.wr],
    ['thigh_L', 'hips', L.hip], ['shin_L', 'thigh_L', L.knee], ['foot_L', 'shin_L', L.ank],
    ['belt', 'hips', [0, 478, 60]], ['book', 'belt', [-55, 440, 100]],
    ['skirt_F', 'hips', [0, 400, 60]], ['skirt_B', 'hips', [0, 400, -50]],
  ];
  for (const T of P.tiers) { const y = T.top[0], par = 'chest'; B.push([`${T.b}Back`, par, [0, y, -T.top[2]]], [`${T.b}Side_L`, par, [T.top[1], y, 0]], [`${T.b}Front_L`, par, [T.top[1] * 0.4, y, T.top[2] * 0.9]]); }
  const out = []; for (const [n, p, at] of B) { out.push({ n, p, at }); if (/_L$/.test(n)) out.push({ n: n.replace(/_L$/, '_R'), p: p && /_L$/.test(p) ? p.replace(/_L$/, '_R') : p, at: [-at[0], at[1], at[2]] }); }
  return out;
}
// turn every triangle from i0 on over (a sheet built facing one way, wanted facing the other)
function flipFrom(S, i0) { for (let i = i0; i < S.T.length; i++) { const t = S.T[i]; t.v = [t.v[0], t.v[2], t.v[1]]; if (t.f.e) t.f.e = [t.f.e[0], t.f.e[2], t.f.e[1]]; } }

// ------------------------------------------------------------------ the hat: a wide faceted brim (top and underside), the crown with its bent tip, the leather band, buckles and rivets
function hatFns(P) {
  const h = P.hat, by = th => h.bandY + h.tilt * Math.cos(th);
  const brimY = pw(h.brimY);
  // th: 0 = front, + toward her left
  const band = (th, dy = 0, dr = 0) => V((h.bandR[0] + dr) * Math.sin(th), by(th) + dy, h.bandZ + (h.bandR[1] + dr) * Math.cos(th));
  const edge = th => { const a = Math.abs(((th + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI); return V(h.brimR[0] * Math.sin(th), brimY(a), h.brimZ + h.brimR[1] * Math.cos(th)); };
  return { band, edge, by };
}
function hat(S, P) {
  const h = P.hat, { band, edge } = hatFns(P), hs = one('hat');
  // the brim: s 0..1 = front .. back, her left half (mirrored with the rest). Broad folds, as the art's big triangles.
  const N = 17, cr = []; for (let k = 0; k <= N; k++) cr.push({ s: k / N, off: k === 0 || k === N ? 0 : k % 2 ? 1 : -1, line: k === 0 || k === N ? 0 : 0.2 });
  const inner = s => { const th = s * PI, p = band(th, -h.bandH / 2 + 2, 3); return p; };
  const outer = s => edge(s * PI);
  const nrm = s => { const th = s * PI; return V(0.55 * Math.sin(th), 1, 0.55 * Math.cos(th)).normalize(); };
  const skin = (s, v) => v > 0.6 ? mixSk([[[['hat', 1]], 1 - (v - 0.6)], [[[s < 0.5 ? 'hat' : 'hat', 1]], v - 0.6]]) : [['hat', 1]];
  S.part('brim', { mat: MAT.hat, grp: 'hat', dens: 1.6, bone: 'hat' }); let i0 = S.T.length;
  fan(S, { top: inner, hem: outer, out: nrm, creases: splitFaces(cr, 2), depth: 2.5, tall: 0.2, rows: [0, 0.14, 0.28, 0.41, 0.53, 0.64, 0.74, 0.83, 0.91, 1], flare: v => -2 * Math.sin(v * PI) - h.drop * sst(0.82, 1, v), sub: S.sub, skin: () => [['hat', 1]], f: { hemW: 0, trimW: 0 } });
  // the underside: the same edge, its inner ring a little lower (a thin wedge), facing down
  S.part('brimUnder', { mat: MAT.hat, grp: 'brimUnder', dens: 1, bone: 'hat' }); i0 = S.T.length;
  fan(S, { top: s => inner(s).add(V(0, -9, 0)), hem: outer, out: nrm, creases: splitFaces(cr, 2), depth: 2.5, tall: 0.2, rows: [0, 0.3, 0.55, 0.75, 0.9, 1], flare: v => -3 * Math.sin(v * PI) - h.drop * sst(0.82, 1, v), sub: S.sub, skin: () => [['hat', 1]], f: { hemW: 0, trimW: 0 } });
  flipFrom(S, i0);
}
function hatCentre(S, P) {
  const h = P.hat, { band, by } = hatFns(P), hs = one('hat');
  // the crown: one faceted tube from inside the band, leaning back, folding over at the top and hanging to the tip behind her right side
  const C = h.crown;
  S.part('crown', { mat: MAT.hat, grp: 'hat', dens: 1.6, bone: 'hat' }); let i0 = S.T.length;
  const nC = C.length;
  loft(S, { spine: C.map(c => [c[0], c[1], c[2]]), radius: C.map(c => c[3]), sides: 12, rings: 19, jitter: 0.1, seed: 5, cap: 'end', up0: [0, 0, 1],
    skin: t => t < 0.42 ? [['hat', 1]] : t < 0.7 ? mixSk([[[['hat', 1]], 1 - sst(0.42, 0.6, t)], [[['hatTip', 1]], sst(0.42, 0.6, t)]]) : mixSk([[[['hatTip', 1]], 1 - sst(0.7, 0.85, t)], [[['hatTip2', 1]], sst(0.7, 0.85, t)]]) });
  if (S.hi) S.subdivide(i0, S.sub * 1.3, 0.15);
  // the band: a leather strap round the crown's foot, with a lip top and bottom
  S.part('hatBand', { mat: MAT.leather, grp: 'hatBand', dens: 3, bone: 'hat' }); i0 = S.T.length;
  const n = 64, w = h.bandH / 2, pts = [];
  for (let i = 0; i <= n; i++) { const th = i / n * 2 * PI; pts.push([band(th, w, 0.5), band(th, -w, 2.2), th]); }
  let L = 0; const acc = [0]; for (let i = 1; i <= n; i++) { L += pts[i][0].distanceTo(pts[i - 1][0]); acc.push(L); }
  for (let i = 0; i < n; i++) { const [a, d] = pts[i], [b, c] = pts[i + 1];
    S.quad({ p: a, uv: [acc[i], 0], sk: hs() }, { p: b, uv: [acc[i + 1], 0], sk: hs() }, { p: c, uv: [acc[i + 1], 2 * w], sk: hs() }, { p: d, uv: [acc[i], 2 * w], sk: hs() }, { axis: [0, h.bandZ], E: [1, 0.2, 1, 0.2], diag: 0.1 });
    const th0 = pts[i][2], th1 = pts[i + 1][2];
    S.quad({ p: a, uv: [acc[i], -3], sk: hs() }, { p: b, uv: [acc[i + 1], -3], sk: hs() }, { p: band(th1, w, -3), uv: [acc[i + 1], -6], sk: hs() }, { p: band(th0, w, -3), uv: [acc[i], -6], sk: hs() }, { out: V(0, 1, 0), E: [0.5, 0, 0.5, 0], diag: 0 });
    S.quad({ p: d, uv: [acc[i], 2 * w + 3], sk: hs() }, { p: c, uv: [acc[i + 1], 2 * w + 3], sk: hs() }, { p: band(th1, -w, -2), uv: [acc[i + 1], 2 * w + 6], sk: hs() }, { p: band(th0, -w, -2), uv: [acc[i], 2 * w + 6], sk: hs() }, { out: V(0, -1, 0), E: [0.5, 0, 0.5, 0], diag: 0 }); }
  if (S.hi) S.subdivide(i0, S.sub, 0.12);
  // gold: the round buckle (a ring with a cross) at the front, square buckles at the sides and back, rivets all round
  S.part('hatGold', { mat: MAT.bell, grp: 'gold', dens: 3.5, bone: 'hat' }); i0 = S.T.length;
  const onBand = (th, out = 3) => { const p = band(th, 0, out), r = V(Math.sin(th), 0, Math.cos(th)), up = V(0, 1, 0), t = V().crossVectors(up, r); return { p, r, up, t }; };
  { // the round buckle: a faceted ring and two bars, standing proud of the band
    const { p, r, up, t } = onBand(0.42, 4), R0 = 13.5, rr = 2.6, ring = [];
    for (let k = 0; k <= 20; k++) { const a = k / 20 * 2 * PI; ring.push(p.clone().addScaledVector(t, R0 * Math.cos(a)).addScaledVector(up, R0 * Math.sin(a)).toArray()); }
    loft(S, { spine: ring, radius: [rr], sides: 6, rings: 20, jitter: 0, stagger: false, cap: false, skin: hs, up0: r.toArray() });
    for (const [ax, bx] of [[t, up], [up, t]]) loft(S, { spine: [p.clone().addScaledVector(ax, -R0).toArray(), p.toArray(), p.clone().addScaledVector(ax, R0).toArray()], radius: [1.8], sides: 6, rings: 2, jitter: 0, stagger: false, cap: true, skin: hs, up0: r.toArray() });
  }
  const sqBuckle = (th) => { const { p, r, up, t } = onBand(th, 3.5), wx = 7, wy = 15.5;
    const box = (cx, cy, hx, hy) => { const c = p.clone().addScaledVector(t, cx).addScaledVector(up, cy), q = (sx, sy, sz) => ({ p: c.clone().addScaledVector(t, sx * hx).addScaledVector(up, sy * hy).addScaledVector(r, sz * 1.6), sk: hs() });
      const f = [q(-1, 1, 1), q(1, 1, 1), q(1, -1, 1), q(-1, -1, 1)], b = [q(-1, 1, -1), q(1, 1, -1), q(1, -1, -1), q(-1, -1, -1)];
      S.quad(f[0], f[1], f[2], f[3], { inside: c.clone().addScaledVector(r, -5) }); for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; S.quad(f[k], f[k1], b[k1], b[k], { inside: c.clone().addScaledVector(r, -1) }); } };
    box(0, 0, wx, wy); };
  for (const th of [1.2, -1.2, 2.25, -2.25]) sqBuckle(th);
  for (let k = 0; k < 22; k++) { const th = k / 22 * 2 * PI + 0.07; if (Math.abs(Math.atan2(Math.sin(th - 0.3), Math.cos(th - 0.42))) < 0.3) continue;
    if ([1.2, -1.2, 2.25, -2.25].some(b => Math.abs(Math.atan2(Math.sin(th - b), Math.cos(th - b))) < 0.17)) continue;
    const { p, r } = onBand(th, 2.6); loft(S, { spine: [p.toArray(), p.clone().addScaledVector(r, 1.6).toArray(), p.clone().addScaledVector(r, 2.6).toArray()], radius: [2.4, 2, 0.6], sides: 6, rings: 2, jitter: 0, stagger: false, cap: 'end', skin: hs }); }
  facetUV(S, i0);
  if (S.hi) S.subdivide(i0, S.sub * 0.5, 0.0);
}

// ------------------------------------------------------------------ hair: a cap under the hat, then long chunky curls down the back and sides
function hairCap(S, P) {
  S.part('hairCap', { mat: MAT.hair, grp: 'hair', dens: 1.5, bone: 'head' }); const i0 = S.T.length;
  loft(S, { spine: [[0, 706, 0], [0, 690, -4], [0, 662, -10], [0, 630, -16], [0, 606, -22]], radius: [[34, 36], [40, 44], [42, 47], [40, 46], [30, 36]], sides: 14, rings: 6, jitter: 0.08, seed: 81, cap: true, up0: [1, 0, 0], skin: one('head') });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.4);
}
// one curl: a chunky tube down a zigzag spine, its sections alternately fat and thin (the art's stacked angular locks)
function lock(S, a, b, o = {}) {
  const r = o.r || 15, amp = o.amp ?? 9, out = V(a[0] + b[0], 0, a[2] + b[2] + 40).normalize(), A = V(...a), Bv = V(...b), dir = V().subVectors(Bv, A), len = dir.length(); dir.normalize();
  const lat = V().crossVectors(dir, out).normalize(), n = Math.max(3, Math.round(len / (o.step || 26)));
  const sp = [], rad = [];
  for (let k = 0; k <= n; k++) { const t = k / n, p = A.clone().lerp(Bv, t);
    if (o.bow) p.addScaledVector(out, o.bow * Math.sin(t * PI));
    if (k > 0 && k < n) p.addScaledVector(lat, amp * (k % 2 ? 1 : -1) * (0.6 + 0.4 * t));
    sp.push(p.toArray()); rad.push(k === n ? 1.5 : r * (k % 2 ? 1 : 0.72) * (1 - 0.45 * t) * (k === 0 ? 0.8 : 1)); }
  loft(S, { spine: sp, radius: rad.map(x => [x * 0.75, x * 1.2]), sides: 6, rings: n * 3, jitter: 0.12, seed: o.seed || 90, cap: true, up0: out.toArray(), twist: 0.25, skin: o.skin, f: { e: [0.6, 0.6, 0.6] } });
}
function hair(S, P) {
  S.part('hairLocks', { mat: MAT.hair, grp: 'hair', dens: 1.2, bone: 'head' }); const i0 = S.T.length;
  const back = y => mixSk([[[['head', 1]], 1 - sst(600, 520, y)], [[['hairBack', 1]], sst(600, 520, y) * (1 - sst(500, 420, y))], [[['hairBack2', 1]], sst(500, 420, y)]]);
  const side = y => mixSk([[[['head', 1]], 1 - sst(610, 530, y)], [[['hair_L', 1]], sst(610, 530, y)]]);
  const L = [
    // down the back, over the capes: [start, end, radius, kind] (the art: a few big chunky curls, each about 40 px across)
    [[16, 652, -50], [14, 392, -124], 24, 'b'], [[50, 648, -44], [54, 412, -122], 23, 'b'], [[80, 640, -28], [92, 450, -108], 21, 'b'],
    [[34, 640, -60], [36, 470, -134], 17, 'b'], [[64, 636, -50], [70, 486, -126], 15, 'b'], [[4, 630, -66], [0, 440, -138], 15, 'b'],
    [[96, 630, -20], [118, 510, -80], 15, 's'],
    // the side, outside the capelet
    [[76, 640, -4], [136, 470, -40], 18, 's'],
    // over the shoulder in front, and the curl beside the face
    [[66, 652, 22], [112, 540, 4], 13, 's'], [[36, 655, 32], [56, 598, 20], 8, 'f'],
  ];
  L.forEach(([a, b, r, k], i) => lock(S, a, b, { r, amp: k === 'f' ? 4 : k === 'b' ? 15 : 11, bow: k === 'b' ? 8 : k === 's' ? 10 : 2, step: k === 'f' ? 18 : 34, seed: 90 + i, skin: t => { const y = lerp(a[1], b[1], t); return k === 'b' ? back(y) : k === 's' ? side(y) : [['head', 1]]; } }));
  if (S.hi) S.subdivide(i0, S.sub * 1.1, 0.5);
}

// ------------------------------------------------------------------ the face: chin, jaw, lips and the tip of the nose under the brim (cut scenes), and the game's chin in the hat's shadow
function lowerFace(S, P, shadow = false) {
  const zc = P.face.zc, Y0 = 616, Y1 = 690, NA = shadow ? 26 : 56, NY = shadow ? 22 : 56;
  // a small rounded chin, as the art (chin 618, mouth 634, nose 648 between the front and side views)
  const RK = [[616, 0], [618, 6], [621, 11], [626, 15.5], [632, 19.5], [640, 23], [651, 25.5], [663, 27], [677, 27.5], [690, 27]];
  const rad = y => { let k = 1; while (k < RK.length - 1 && RK[k][0] < y) k++; const a = RK[k - 1], b = RK[k], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1); return lerp(a[1], b[1], t * t * (3 - 2 * t)) * 0.5 + lerp(a[1], b[1], t) * 0.5; };
  const ym0 = 634;
  const bump = (x, y) => {
    const g = (cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - (((y - cy) / sy) ** 2));
    const ym = ym0 + 0.018 * x * x, bow = 0.5 * Math.exp(-((x / 2.2) ** 2));
    return 2.3 * g(0, ym0 + 2.5 + 0.012 * x * x + bow * 0.4, 9.5, 2.3) + 2.8 * g(0, ym0 - 2.7 + 0.01 * x * x, 8.2, 2.7) - 1.6 * Math.exp(-((x / 10) ** 2) - (((y - ym) / 0.8) ** 2)) + 1.3 * g(0, 622.5, 8, 4) - 0.7 * g(0, 627.5, 10, 2)
      + 3.8 * g(0, 648, 5.2, 5.5) + 0.6 * Math.exp(-((x / 2.2) ** 2)) * sst(637.5, 640, y) * (1 - sst(642, 645, y)); };
  S.part(shadow ? 'faceShadow' : 'face', { mat: MAT.skin, grp: shadow ? 'faceShadow' : 'face', dens: shadow ? 2 : 6, bone: 'head', cut: shadow ? 2 : 1 }); const i0 = S.T.length; const G = [];
  for (let j = 0; j <= NY; j++) { const y = lerp(Y0, Y1, j / NY), r = rad(y), row = [];
    for (let i = 0; i <= NA; i++) { const a = lerp(-1.9, 1.9, i / NA), x = r * Math.sin(a), z0 = r * 0.92 * Math.cos(a); const b = bump(x, y) * sst(-0.2, 0.6, Math.cos(a));
      row.push({ p: V(x, y, zc + z0 + b), uv: [a * 30, y], sk: [['head', 1]] }); }
    G.push(row); }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NA; i++) {
    const a = G[j + 1][i], b = G[j + 1][i + 1], c = G[j][i + 1], d = G[j][i], mid = V().add(a.p).add(c.p).multiplyScalar(0.5);
    const ym = ym0 + 0.018 * mid.x * mid.x, ux = 1 - (mid.x / 9.6) ** 2, lx = 1 - (mid.x / 8.6) ** 2;
    const lipish = mid.z > zc + 12 && ((ux > 0 && mid.y >= ym && mid.y < ym + 3.2 * Math.sqrt(ux) + 0.4 * Math.exp(-((mid.x / 2.5) ** 2))) || (lx > 0 && mid.y < ym && mid.y > ym - 3.9 * Math.sqrt(lx)));
    const q = (jj, ii) => G[clamp(jj, 0, NY)][clamp(ii, 0, NA)].p, sn = V().subVectors(q(j, i + 2), q(j, i - 1)).cross(V().subVectors(q(j + 2, i), q(j - 1, i))).normalize(); if (sn.z < 0 && Math.abs(sn.z) > Math.abs(sn.x)) sn.negate();
    S.quad(a, b, c, d, { sn, out: V(mid.x, 0, mid.z - zc + 4), mat: lipish && !shadow ? MAT.lip : MAT.skin, grp: shadow ? 'faceShadow' : lipish ? 'lip' : 'face', E: [0.12, 0.12, 0.12, 0.12], diag: 0.08 }, (i + j) % 2 === 1);
  }
  if (S.hi) S.subdivide(i0, S.sub * 0.5, 0.04);
}
function neck(S, P) {
  S.part('neck', { mat: MAT.skin, grp: 'neck', dens: 3, bone: 'neck' }); const i0 = S.T.length;
  loft(S, { spine: [[0, 630, 22], [0, 612, 22], [0, 596, 20], [0, 584, 18]], radius: [[17, 16], [15, 14], [15.5, 14.5], [17, 16]], sides: 12, rings: 5, jitter: 0.01, seed: 85, cap: false, up0: [1, 0, 0], f: { e: [0.15, 0.15, 0.15] },
    skin: t => mixSk([[[['head', 1]], 1 - t], [[['neck', 1]], t]]) });
  if (S.hi) S.subdivide(i0, S.sub * 0.6, 0.05);
}

// ------------------------------------------------------------------ the capes: the capelet (with its standing collar), the cape over the arms with its long point down the back, the long cloak
// Each is one pleated sheet from the centre back round to its front edge (her left; mirrored). Grown from Kore's tiers.
function tierFns(T) {
  const op = T.op, hemY = pw(T.hem);
  const zc = T.zc || 0, hemPt = ph => V(T.Rx * Math.sin(ph), hemY(ph), zc + (ph < PI / 2 ? -T.Rzb * Math.cos(ph) : -T.Rzf * Math.cos(ph)));
  const opT = T.opT ?? op, tph = ph => ph + (opT - op) * sst(PI / 2, op, ph);
  const topPt = ph0 => { const ph = tph(ph0); return V(T.top[1] * Math.sin(ph), T.top[0], zc * 0.5 - T.top[2] * Math.cos(ph) * (ph < PI / 2 ? 1 : 0.85)); };
  return { op, hemPt, topPt, T };
}
function tuck(F, up) {
  if (!up) return F; const U = up.T, top0 = F.topPt;
  const topPt = ph => { const p = top0(ph), q = clamp(ph, 0, up.op), a = up.topPt(q), b = up.hemPt(q), v = clamp((a.y - p.y) / Math.max(1, a.y - b.y), 0, 1);
    const s = a.clone().lerp(b, v), cz = U.zc || 0, R = Math.hypot(s.x, s.z - cz), r = Math.hypot(p.x, p.z - cz), lim = R - 14;
    if (r > lim && r > 1) { const k = lim / r; p.x *= k; p.z = cz + (p.z - cz) * k; } return p; };
  return { ...F, topPt };
}
function tier(S, P, i) {
  const T = P.tiers[i], up = i ? P.tiers[i - 1] : null, upF = up ? tierFns(up) : null, { op, hemPt, topPt } = tuck(tierFns(T), upF);
  const pw2 = T.pw * 1.75, zig = (T.zig ?? 0.28) * pw2, c0w = 0.75;
  let len = 0; const M = 300, acc = [0]; for (let k = 1; k <= M; k++) { const a = op * k / M, b = op * (k - 1) / M; len += hemPt(a).distanceTo(hemPt(b)); acc.push(len); }
  const at = d => { let k = 1; while (k < M && acc[k] < d) k++; return op * (k - 1 + clamp((d - acc[k - 1]) / Math.max(1e-6, acc[k] - acc[k - 1]), 0, 1)) / M; };
  const dpAt = ph => T.dp * (1 - 0.4 * sst(PI / 2 + 0.25, op - 0.2, ph));
  const cr = [{ s: 0, off: 1, depth: dpAt(0), line: 0 }];
  for (let kk = 0; ; kk++) {
    const dv = (c0w + kk) * pw2, dr = (c0w + kk + 0.5) * pw2;
    if (dv > len - 0.3 * pw2) break; cr.push({ s: at(dv), off: -1, drop: -zig, depth: dpAt(at(dv)) });
    if (dr > len - 0.3 * pw2) break; cr.push({ s: at(dr), off: 1, depth: dpAt(at(dr)) });
  }
  cr.push({ s: op, off: 0, line: 1, depth: dpAt(op) });
  const shadowTop = upF ? (ph, p) => upF.hemPt(clamp(ph, 0, upF.op)).y - p.y : null;
  const skin = (ph, v) => {
    const wb = pos(Math.cos(ph)), ws = Math.sin(ph), wf = sst(PI / 2, op, ph), t = wb + ws + wf;
    const sway = [[`${T.b}Back`, wb / t], [`${T.b}Side_L`, ws / t], [`${T.b}Front_L`, wf / t]].filter(e => e[1] > 0.01);
    let base = [['chest', 1]];
    if (T.arm) { const a = Math.exp(-(((ph - PI / 2) / 0.5) ** 2)) * T.arm * sst(0.1, 0.6, v); base = [['chest', 1 - a], ['upperArm_L', a]]; }
    if (T.long) base = mixSk([[[['chest', 1]], 1 - sst(0.1, 0.5, v)], [[['hips', 1]], sst(0.1, 0.5, v)]]);
    const k = sst(0.05, 1, v) * (T.long ? 0.9 : 0.7); return mixSk([[base, 1 - k], [sway, k]]);
  };
  S.part(T.b, { mat: MAT.cloth, grp: T.b, dens: 2, bone: 'chest' }); const i0 = S.T.length;
  const rows = T.long ? [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.84, 0.88, 0.91, 0.94, 0.97, 1] : [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.79, 0.87, 0.94, 1];
  fan(S, { top: topPt, hem: hemPt, out: ph => { const p = hemPt(ph); return V(p.x / T.Rx / T.Rx, 0, (p.z - (T.zc || 0)) / (ph < PI / 2 ? T.Rzb : T.Rzf) / (ph < PI / 2 ? T.Rzb : T.Rzf)).normalize(); }, creases: splitFaces(cr, 2, 0, true), depth: T.dp, tall: 0.3, ridgePanels: true,
    rows, flare: v => T.fl * Math.sin(v * PI) * (1 - 0.3 * v) + (T.fb ?? 4) * sst(0.7, 1, v), shadowTop, sub: S.sub, skin,
    f: { hemW: T.hemW, trimW: 2.2, tier: T.n } });
  S.lining(i0, 0.6, { grp: 'lining', dens: 1 });
}

// ------------------------------------------------------------------ the body: bodice, chemise collar, necklace, belt and straps, the book on its chain, the ruffled skirt
function bodice(S, P) {
  const zc = P.body.zc, b = P.bodice;
  S.part('bodice', { mat: MAT.tunic, grp: 'bodice', dens: 1.6, bone: 'chest' }); let i0 = S.T.length;
  loft(S, { spine: [[0, b.top, 18], [0, 590, 18], [0, 566, zc + 8], [0, 536, zc + 8], [0, 504, zc + 4], [0, b.waist, zc + 2]], radius: [[17, 15], [26, 22], [42, 40], [44, 42], [40, 40], [44, 46]], sides: 20, rings: 14, jitter: 0.03, seed: 21, cap: 'start', up0: [1, 0, 0],
    skin: v => v < 0.5 ? [['chest', 1]] : mixSk([[[['chest', 1]], 1 - sst(0.5, 1, v)], [[['spine', 1]], sst(0.5, 1, v)]]) });
  if (S.hi) S.subdivide(i0, S.sub * 1.3, 0.25);
  // the chemise's little standing collar, pale, at the throat
  S.part('chemise', { mat: MAT.sleeve, grp: 'chemise', dens: 2.5, bone: 'neck' }); i0 = S.T.length;
  { const cr = []; const N = 16; for (let k = 0; k <= N; k++) cr.push({ s: k / N, off: k % 2 ? -1 : 1 });
    const th = s => 0.5 + s * (2 * PI - 1.0);
    fan(S, { top: s => V(18.5 * Math.sin(th(s)), 607, 20 + 18 * Math.cos(th(s))), hem: s => V(23 * Math.sin(th(s)), 588, 18 + 23 * Math.cos(th(s))),
      out: s => V(Math.sin(th(s)), 0.2, Math.cos(th(s))).normalize(), creases: cr, depth: 2, tall: 0.6, rows: [0, 0.5, 1], sub: S.sub, skin: () => [['neck', 1]], f: { hemW: 0 } }); }
  S.lining(i0, 0.4, { grp: 'chemise', dens: 1 });
}
function necklace(S, P) {
  S.part('necklace', { mat: MAT.bell, grp: 'gold', dens: 3.5, bone: 'chest' }); const i0 = S.T.length;
  const z = 66, torus = (cx, cy, cz, R, r, n = 16) => { const sp = []; for (let k = 0; k <= n; k++) { const a = k / n * 2 * PI; sp.push([cx + R * Math.sin(a), cy + R * Math.cos(a), cz]); } loft(S, { spine: sp, radius: [r], sides: 6, rings: n, jitter: 0, stagger: false, cap: false, skin: one('chest'), up0: [0, 0, 1] }); };
  torus(8, 547, z, 9, 2.2, 18); torus(8, 529, z - 0.5, 5.5, 1.6, 14);
  // the little key below
  loft(S, { spine: [[8, 523, z - 1], [8, 508, z - 2]], radius: [1.6, 1.6], sides: 6, rings: 2, jitter: 0, stagger: false, skin: one('chest') });
  loft(S, { spine: [[8, 510, z - 2], [13, 510, z - 2]], radius: [1.5, 1.5], sides: 6, rings: 1, jitter: 0, stagger: false, skin: one('chest') });
  // the chain up to the collar
  for (const s of [1, -1]) loft(S, { spine: [[8 + s * 5, 555, z - 1], [8 + s * 10, 574, 52], [s * 16, 594, 34]], radius: [0.9, 0.9], sides: 4, rings: 6, jitter: 0, stagger: false, skin: one('chest'), cap: false });
  if (S.hi) S.subdivide(i0, S.sub * 0.5, 0.0);
}
function belt(S, P) {
  const zc = P.body.zc, R = 47, Rz = 47, y0 = 466, y1 = 491, n = 24, bz = zc + 2;
  S.part('belt', { mat: MAT.leather, grp: 'belt', dens: 2.5, bone: 'hips' }); let i0 = S.T.length;
  const ring = (y, o) => Array.from({ length: n + 1 }, (_, k) => { const a = -PI + (k / n) * 2 * PI; return { p: V((R + o) * Math.sin(a), y, bz + (Rz + o) * Math.cos(a)), uv: [k / n * 2 * PI * 50, y], sk: [['hips', 1]] }; });
  const A = ring(y1, 1.5), B = ring(y0, 1.5), Ai = ring(y1, -1), Bi = ring(y0, -1);
  for (let k = 0; k < n; k++) { S.quad(A[k], A[k + 1], B[k + 1], B[k], { axis: [0, bz], E: [1, 0.3, 1, 0.3] }); S.quad(A[k], A[k + 1], Ai[k + 1], Ai[k], { out: V(0, 1, 0), E: [0.3, 0, 0.3, 0] }); S.quad(B[k], B[k + 1], Bi[k + 1], Bi[k], { out: V(0, -1, 0), E: [0.3, 0, 0.3, 0] }); }
  // the hanging straps: one down to the book's ring at her right, one with a little buckle at her left (the art's front)
  const zAt = (x, y) => bz + Rz * Math.sqrt(Math.max(0, 1 - (x / (R + 2)) ** 2)) + 3 + 14 * sst(470, 420, y);
  const strap = (x0, x1, yt, yb) => { const K = 4; for (let k = 0; k < K; k++) { const ya = lerp(yt, yb, k / K), yb2 = lerp(yt, yb, (k + 1) / K), q = (x, y) => ({ p: V(x, y, zAt((x0 + x1) / 2, y)), uv: [x * 2, y], sk: [['hips', 1]] });
    S.quad(q(x0, ya), q(x1, ya), q(x1, yb2), q(x0, yb2), { out: V(0, 0, 1), E: [k === 0 ? 1 : 0.2, 1, k === K - 1 ? 1 : 0.2, 1] }); } };
  strap(-20, -6, 468, 420); strap(38, 54, 468, 412);
  if (S.hi) S.subdivide(i0, S.sub, 0.2);
  // the buckle: a square gold frame with a pin, a little to her left of centre
  S.part('buckle', { mat: MAT.bell, grp: 'gold', dens: 4, bone: 'belt' }); i0 = S.T.length;
  const fz = bz + Rz + 3, frame = (x0, x1, y0b, y1b, th, dz) => {
    const box = (xa, xb, ya, yb) => { const p = [V(xa, yb, fz + dz), V(xb, yb, fz + dz), V(xb, ya, fz + dz), V(xa, ya, fz + dz)], q = p.map(v => v.clone().setZ(fz + dz - 3)); const sk = [['belt', 1]]; const mk = v => ({ p: v, sk });
      S.quad(mk(p[0]), mk(p[1]), mk(p[2]), mk(p[3]), { out: V(0, 0, 1) }); for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; const o = V().addVectors(p[k], p[k1]).multiplyScalar(0.5).sub(V((xa + xb) / 2, (ya + yb) / 2, fz + dz)).setZ(0); S.quad(mk(p[k]), mk(p[k1]), mk(q[k1]), mk(q[k]), { out: o }); } };
    box(x0, x1, y1b - th, y1b); box(x0, x1, y0b, y0b + th); box(x0, x0 + th, y0b, y1b); box(x1 - th, x1, y0b, y1b); };
  frame(1, 29, 463, 494, 4.5, 2);
  frame(41, 51, 432, 446, 2.5, 18);   // the strap's small buckle
  facetUV(S, i0);
  if (S.hi) S.subdivide(i0, S.sub * 0.6, 0.1);
}
// the book: leather covers round a block of pages, gold corners and a gold laurel on the front, hung from the belt by a short chain
function book(S, P) {
  const B = P.book, c = V(...B.c), rot = B.rot, ax = V(Math.cos(rot), 0, -Math.sin(rot)), az = V(Math.sin(rot), 0, Math.cos(rot)), ay = V(0, 1, 0), bk = one('book');
  const at = (x, y, z) => c.clone().addScaledVector(ax, x).addScaledVector(ay, y).addScaledVector(az, z);
  const box = (x0, x1, y0, y1, z0, z1, f = {}) => { const q = (x, y, z) => ({ p: at(x, y, z), sk: bk() }), ctr = at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const P8 = [q(x0, y1, z1), q(x1, y1, z1), q(x1, y0, z1), q(x0, y0, z1), q(x0, y1, z0), q(x1, y1, z0), q(x1, y0, z0), q(x0, y0, z0)];
    for (const [a, b, cc, d] of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 5, 1, 0], [3, 2, 6, 7], [4, 0, 3, 7], [1, 5, 6, 2]]) S.quad(P8[a], P8[b], P8[cc], P8[d], { inside: ctr, ...f }); };
  const w = B.w / 2, h = B.h / 2, d = B.d / 2;
  S.part('book', { mat: MAT.leather, grp: 'book', dens: 2.5, bone: 'book' }); let i0 = S.T.length;
  box(-w, w, -h, h, d - 3, d); box(-w, w, -h, h, -d, -d + 3); box(-w, -w + 4, -h, h, -d, d);   // the covers and the spine (at her right)
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.15);
  S.part('pages', { mat: MAT.sleeve, grp: 'pages', dens: 2, bone: 'book' }); i0 = S.T.length;
  box(-w + 3, w - 2, -h + 2, h - 2, -d + 3, d - 3); facetUV(S, i0);
  S.part('bookGold', { mat: MAT.bell, grp: 'gold', dens: 3.5, bone: 'book' }); i0 = S.T.length;
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const k = 13; const x0 = sx > 0 ? w - k : -w, x1 = sx > 0 ? w + 1 : -w + k, y0 = sy > 0 ? h - k : -h - 1, y1 = sy > 0 ? h + 1 : -h + k;
    box(x0, x1, y0, y1, d - 0.5, d + 1.8); box(x0, x1, y0, y1, -d - 1.8, -d + 0.5); }
  // the laurel: two arcs of leaves open at the top, round a small centre
  for (const s of [1, -1]) { const sp = []; for (let k = 0; k <= 10; k++) { const a = (0.35 + k / 10 * 2.4) * s; sp.push(at(15 * Math.sin(a), -2 - 15 * Math.cos(a) + 4, d + 1.2).toArray()); }
    loft(S, { spine: sp, radius: [2.2, 3, 3, 2.6, 2.2, 1.4], sides: 4, rings: 10, jitter: 0, stagger: false, skin: bk, up0: az.toArray() }); }
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.5, 0.0);
  // the chain: links from the strap's end down to a ring on the book's top corner
  S.part('bookChain', { mat: MAT.bell, grp: 'gold', dens: 3, bone: 'belt' }); i0 = S.T.length;
  const a = V(-13, 420, P.body.zc + 47 + 17), b = at(w - 6, h + 4, 0);
  for (let k = 0; k < 5; k++) { const p = a.clone().lerp(b, (k + 0.5) / 5), sp = []; for (let j = 0; j <= 12; j++) { const t = j / 12 * 2 * PI; sp.push(k % 2 ? [p.x, p.y + 3.6 * Math.cos(t), p.z + 3.6 * Math.sin(t)] : [p.x + 3.6 * Math.sin(t), p.y + 3.6 * Math.cos(t), p.z]); }
    loft(S, { spine: sp, radius: [1.1], sides: 5, rings: 12, jitter: 0, stagger: false, cap: false, skin: k < 3 ? one('belt') : one('book'), up0: k % 2 ? [1, 0, 0] : [0, 0, 1] }); }
  if (S.hi) S.subdivide(i0, S.sub * 0.6, 0.0);
}
// the skirt: six ruffled tiers, each a pleated sheet with a pointed hem, the lower ones fuller (the art's front and side)
function skirt(S, P) {
  const K = P.skirt, zc = K.zc;
  K.tiers.forEach(([yt, yh, rt, rh], ti) => {
    S.part('ruffle' + ti, { mat: MAT.ruffle, grp: 'skirt', dens: 1.4, bone: 'hips' }); const i0 = S.T.length;
    const N = 16 + ti * 2, cr = []; for (let i = 0; i <= N; i++) cr.push({ s: i / N, off: i % 2 ? -1 : 1, drop: i % 2 ? -(8 + ti * 1.5) : 0 });
    const ell = (r, s, y) => V(r[0] * Math.sin(s * PI), y, zc + (s < 0.5 ? r[1] : r[2]) * Math.cos(s * PI));
    fan(S, { top: s => ell(rt, s, yt), hem: s => ell(rh, s, yh), out: s => V(Math.sin(s * PI), 0, Math.cos(s * PI)), creases: splitFaces(cr, 2, 0, true), depth: 9 + ti, tall: 0.3, ridgePanels: true, rows: [0, 0.17, 0.34, 0.5, 0.66, 0.8, 0.91, 1], sub: S.sub,
      flare: v => 3 * Math.sin(v * PI) + 7 * v * v, skin: (s, v) => { const y = lerp(yt, yh, v), k = sst(440, 160, y); return mixSk([[[['hips', 1]], 1 - k], [[[s < 0.5 ? 'skirt_F' : 'skirt_B', 1]], k * 0.45], [[['thigh_L', 1]], k * 0.55]]); }, f: { hemW: 5, trimW: 1 } });
    S.lining(i0, 0.5, { grp: 'lining', dens: 0.5 });
  });
}

// ------------------------------------------------------------------ arms: the sleeve under the cape, a lilac ruffle at the elbow, the bare forearm, two rows of wooden beads, Kore's hand
function armAndHand(S, P) {
  const A = P.arm, sh = A.sh, el = A.el, wr = A.wr, L3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  S.part('sleeve', { mat: MAT.sleeve, grp: 'sleeve', dens: 1.4, bone: 'upperArm_L' }); let i0 = S.T.length;
  loft(S, { spine: [[sh[0] - 9, sh[1] - 2, sh[2]], sh, L3(sh, el, 0.5), L3(sh, el, 0.9)], radius: [A.r0 + 2, A.r0, A.r0 - 1, A.r0 - 2], sides: 12, rings: 8, jitter: 0.04, seed: 41, cap: 'start', up0: [0, 0, 1],
    skin: t => mixSk([[[['upperArm_L', 1]], 1 - sst(0.7, 1, t) * 0.4], [[['lowerArm_L', 1]], sst(0.7, 1, t) * 0.4]]) });
  // the ruffle at the elbow: a short flared frill
  const d = V(el[0] - sh[0], el[1] - sh[1], el[2] - sh[2]).normalize();
  loft(S, { spine: [L3(sh, el, 0.82), el, V(...el).addScaledVector(d, 9).toArray()], radius: [A.r0 - 1, A.r0 + 3, A.r0 + 7], sides: 12, rings: 2, jitter: 0.12, seed: 44, cap: false, stagger: false, up0: [0, 0, 1], skin: one('upperArm_L') });
  loft(S, { spine: [V(...el).addScaledVector(d, 9).toArray(), V(...el).addScaledVector(d, 3).toArray()], radius: [A.r0 + 7, A.r1 + 1], sides: 12, rings: 1, jitter: 0, stagger: false, cap: false, up0: [0, 0, 1], skin: one('upperArm_L') });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.3);
  // the bare forearm
  S.part('forearm', { mat: MAT.skin, grp: 'hand', dens: 3, bone: 'lowerArm_L' }); i0 = S.T.length;
  loft(S, { spine: [V(...el).addScaledVector(d, -2).toArray(), L3(el, wr, 0.35), L3(el, wr, 0.75), wr], radius: [A.r1 + 1, A.r1, A.r2 + 0.5, A.r2], sides: 12, rings: 8, jitter: 0.01, seed: 45, cap: false, up0: [0, 0, 1], f: { e: [0.2, 0.2, 0.2] },
    skin: t => mixSk([[[['upperArm_L', 1]], 1 - sst(0, 0.3, t)], [[['lowerArm_L', 1]], sst(0, 0.3, t)]]) });
  if (S.hi) S.subdivide(i0, S.sub * 0.6, 0.05);
  // the bracelet: two rows of round wooden beads round the wrist
  S.part('beads', { mat: MAT.bell, grp: 'beads', dens: 3, bone: 'lowerArm_L' }); i0 = S.T.length;
  const fd = V(wr[0] - el[0], wr[1] - el[1], wr[2] - el[2]).normalize(), u = V(0, 0, 1).addScaledVector(fd, -fd.z).normalize(), w = V().crossVectors(fd, u);
  for (const [off, n, R, r] of [[-5, 9, 14.5, 5.6], [-16, 9, 14, 5.6]]) { const c = V(...wr).addScaledVector(fd, off); S.part(off < -10 ? 'beadsDark' : 'beads', { mat: MAT.bell, grp: off < -10 ? 'beadsDark' : 'beads', dens: 3, bone: 'lowerArm_L' });
    for (let k = 0; k < n; k++) { const a = (k + (off < -10 ? 0.5 : 0)) / n * 2 * PI, p = c.clone().addScaledVector(u, R * Math.cos(a)).addScaledVector(w, R * Math.sin(a)), q = 4;
      loft(S, { spine: Array.from({ length: q + 1 }, (_, j) => p.clone().addScaledVector(fd, r * Math.cos(j / q * PI)).toArray()), radius: Array.from({ length: q + 1 }, (_, j) => Math.max(0.4, r * Math.sin(j / q * PI))), sides: 7, rings: q, jitter: 0, stagger: false, cap: true, skin: one('lowerArm_L'), up0: u.toArray() }); } }
  if (S.hi) S.subdivide(i0, S.sub * 0.6, 0.0);
  hand(S, P);
}
// The hand, her left (Kore's): relaxed, open, hanging down and a little out; the palm faces her thigh, the thumb at the front.
export function handFrame(P) {
  const wr = V(...P.arm.wr), tilt = 0.42 + P.hand.tilt, roll = P.hand.roll ?? 0.6;
  const d = V(Math.sin(tilt), -Math.cos(tilt), 0.03).normalize();
  const n = V(Math.cos(roll), 0, Math.sin(roll)); n.addScaledVector(d, -n.dot(d)).normalize();
  const w = V().crossVectors(d, n).normalize();
  return { wr, d, w, n };
}
function hand(S, P) {
  const { wr, d, w, n } = handFrame(P), s = P.hand.len, sw = P.hand.wid, hs = one('hand_L');
  const at = (a, b, c) => wr.clone().addScaledVector(d, a * s).addScaledVector(w, b * sw).addScaledVector(n, c);
  S.part('hand', { mat: MAT.skin, grp: 'hand', dens: 6, bone: 'hand_L' }); const i0 = S.T.length;
  loft(S, { spine: [at(-10, 1.5, 0).toArray(), at(0, 2, 0).toArray(), at(9, 3, 0.4).toArray(), at(18, 3, 0.8).toArray(), at(25, 2.5, 0.6).toArray(), at(30, 2, 0.2).toArray()],
    radius: [[6.4, 10], [6.4, 11], [6.6, 14.5], [6.3, 16.8], [5.8, 17.6], [4.9, 17.6]], sides: 12, rings: 7, jitter: 0.012, seed: 51, cap: 'start', up0: n.toArray(), skin: hs, f: { e: [0.2, 0.2, 0.2] } });
  const F = [[12.6, 31, 4.2, 0.13, 0.02], [4, 35, 4.3, 0.15, -0.04], [-4.4, 33, 4.1, 0.18, -0.1], [-12, 26.5, 3.6, 0.22, -0.18]];
  F.forEach(([off, len, r, curl, fanA], fi) => {
    const base = at(28.5, off, -0.2), dir = d.clone().multiplyScalar(Math.cos(fanA)).addScaledVector(w, Math.sin(fanA)).normalize();
    const pts = [base.clone().addScaledVector(dir, -5)], seg = [0.44, 0.31, 0.25].map(k => k * len * s); let p = base.clone(), dd = dir.clone(); pts.push(p.clone());
    seg.forEach((L, k) => { dd.addScaledVector(n, -curl * (1 + k * 0.5)).normalize(); p = p.clone().addScaledVector(dd, k === 2 ? L * 0.85 : L); pts.push(p.clone()); });
    const rad = [r + 0.3, r + 0.4, r * 0.95, r * 0.88, r * 0.72];
    loft(S, { spine: pts.map(q => q.toArray()), radius: rad.map(x => [x * 0.86, x]), sides: 10, rings: 12, jitter: 0.008, seed: 60 + fi, up0: n.toArray(), cap: true, skin: hs, f: { e: [0.15, 0.15, 0.15], finger: fi } });
  });
  const tb = [at(0, 8, -4.5), at(8, 15.5, -5), at(15.5, 22.5, -5.2), at(23, 28, -5), at(30, 31.5, -4.6), at(35, 33, -4.2)];
  loft(S, { spine: tb.map(q => q.toArray()), radius: [[6.5, 8.5], [6, 7.2], [4.8, 5.6], [4.3, 4.8], [3.9, 4.2], [2.8, 3]], sides: 10, rings: 10, jitter: 0.008, seed: 70, up0: n.toArray(), cap: true, skin: hs, f: { e: [0.15, 0.15, 0.15], finger: 4 } });
  if (S.hi) S.subdivide(i0, S.sub * 0.4, 0.03);
}

// ------------------------------------------------------------------ legs in dark stockings and Kore's boots (their tops lower, as Io's art)
function legsAndBoots(S, P) {
  const L = P.leg, B = P.boot, dy = B.dy, Y = y => y + dy;
  S.part('leg', { mat: MAT.leg, grp: 'leg', dens: 1.5, bone: 'thigh_L' }); let i0 = S.T.length;
  loft(S, { spine: [L.hip, [lerp(L.hip[0], L.knee[0], 0.5), lerp(L.hip[1], L.knee[1], 0.5), L.hip[2]], L.knee, [lerp(L.knee[0], L.ank[0], 0.5), lerp(L.knee[1], L.ank[1], 0.5), L.knee[2]], L.ank], radius: [L.r[0] + 4, L.r[0], L.r[1], L.r[1] - 1, L.r[2]], sides: 14, rings: 12, jitter: 0.03, seed: 31, cap: false,
    skin: t => mixSk([[[['thigh_L', 1]], 1 - sst(0.4, 0.6, t)], [[['shin_L', 1]], sst(0.4, 0.6, t)]]) });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.3);
  const bx = B.x, bz = B.z, fs = one('foot_L'), sh = one('shin_L');
  S.part('boot', { mat: MAT.boot, grp: 'boot', dens: 2.4, bone: 'foot_L' }); i0 = S.T.length;
  loft(S, { spine: [[bx - 3, Y(132), bz - 3], [bx - 3, Y(108), bz - 3], [bx - 2, Y(88), bz - 1], [bx - 1, 62, bz + 3], [bx, 40, bz + 9]],
    radius: [[26.5, 30], [25.5, 29.5], [25, 30], [27, 33.5], [30, 37]], sides: 12, rings: 8, jitter: 0.07, seed: 33, cap: false, up0: [1, 0, 0],
    skin: t => t < 0.55 ? sh() : fs() });
  const FT = [[-22, 21, 17, 25], [-2, 28.5, 22, 30], [22, 32, 21, 29.5], [46, 34, 18.5, 27.5], [68, 34, 16, 25], [86, 32, 13.5, 22.5], [97, 27, 10.5, 20], [102, 19, 7, 18.5]];
  loft(S, { spine: FT.map(([z, , , y]) => [bx + 3 + z * 0.06, y, z]), radius: FT.map(([, w, h]) => [w, h]), sides: 12, rings: 9, jitter: 0.05, seed: 35, up0: [1, 0, 0], skin: fs, cap: true, sq: 0.6 });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.08);
  S.part('bootTop', { mat: MAT.boot, grp: 'bootTop', dens: 2.4, bone: 'shin_L' }); i0 = S.T.length;
  loft(S, { spine: [[bx - 3, Y(146), bz - 3], [bx - 3, Y(138), bz - 3], [bx - 3, Y(129), bz - 3]], radius: [[27, 29.5], [29.5, 32], [30.5, 33]], sides: 10, rings: 2, jitter: 0.05, seed: 39, cap: false, up0: [1, 0, 0], skin: sh });
  loft(S, { spine: [[bx - 3, Y(146.2), bz - 3], [bx - 3, Y(141), bz - 3]], radius: [[27, 29.5], [24.5, 27]], sides: 10, rings: 1, jitter: 0, stagger: false, cap: false, up0: [1, 0, 0], skin: sh, f: { inside: V(bx + 400, 0, 0) } });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.08);
  S.part('sole', { mat: MAT.boot, grp: 'sole', dens: 2.4, bone: 'foot_L' }); i0 = S.T.length;
  const W = [[-27, 0], [-25.5, 14], [-18, 21.5], [6, 29], [30, 33], [58, 35], [82, 33.5], [96, 28], [103, 18], [106, 0]];
  const wAt = z => { let k = 1; while (k < W.length - 1 && W[k][0] < z) k++; const a = W[k - 1], b = W[k], t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1); return lerp(a[1], b[1], t); };
  const slab = (z0, z1, y0, y1, grow = 0) => {
    const K = 10, zs = Array.from({ length: K + 1 }, (_, i) => lerp(z0, z1, i / K)), ring = y => [...zs.map(z => [wAt(z) + grow, z]), ...zs.slice().reverse().map(z => [-(wAt(z) + grow), z])].map(([x, z]) => ({ p: V(bx + 3 + x, y, z), sk: fs() }));
    const top = ring(y1), bot = ring(y0), n = top.length, ctr = V(bx + 3, (y0 + y1) / 2, (z0 + z1) / 2), ct = { p: V(bx + 3, y1, (z0 + z1) / 2), sk: fs() }, cb = { p: V(bx + 3, y0, (z0 + z1) / 2), sk: fs() };
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; S.tri(ct, top[i], top[j], { inside: ctr }); S.tri(cb, bot[j], bot[i], { inside: ctr }); S.quad(top[i], top[j], bot[j], bot[i], { inside: ctr, E: [1, 0.3, 1, 0.3] }); }
  };
  freshChart(S); const s0 = S.T.length;
  slab(-27, 106, 6, 11, 1.6); slab(30, 106, 0, 6, 0.8); slab(-27, 8, 0, 6, 0.8);
  facetUV(S, s0);
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.06);
  S.part('bootCuff', { mat: MAT.boot, grp: 'bootCuff', dens: 2.4, bone: 'shin_L' }); i0 = S.T.length;
  const cy0 = B.cuffY[0], cy1 = B.cuffY[1], cR = B.cuffR, cz = bz - 3, cxx = bx - 3;
  loft(S, { spine: [[cxx, cy1, cz], [cxx, (cy0 + cy1) / 2, cz], [cxx, cy0, cz]], radius: [[cR[0], cR[1]], [cR[0] + 0.6, cR[1] + 0.6], [cR[0] + 1.2, cR[1] + 1.2]], sides: 12, rings: 2, jitter: 0.03, seed: 37, cap: false, stagger: false, up0: [1, 0, 0], skin: sh });
  loft(S, { spine: [[cxx, cy1 + 0.4, cz], [cxx, cy1 - 1, cz]], radius: [[cR[0] - 3.5, cR[1] - 3.5], [cR[0], cR[1]]], sides: 12, rings: 1, jitter: 0, stagger: false, cap: false, up0: [1, 0, 0], skin: sh });
  loft(S, { spine: [[cxx, cy0 + 1, cz], [cxx, cy0 - 0.6, cz]], radius: [[cR[0] + 1.2, cR[1] + 1.2], [cR[0] - 3, cR[1] - 3]], sides: 12, rings: 1, jitter: 0, stagger: false, cap: false, up0: [1, 0, 0], skin: sh });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.06);
  // gold studs: a big dome at the front and one at the outer side and back (the art), small rivets between
  S.part('studs', { mat: MAT.bell, grp: 'gold', dens: 3, bone: 'shin_L' }); i0 = S.T.length;
  const ym = (cy0 + cy1) / 2;
  for (const [a, r] of [[0, 6], [1.6, 5.6], [2.9, 5.6], [0.45, 1.9], [0.85, 1.9], [1.2, 1.9], [-0.45, 1.9], [-0.85, 1.9], [-1.25, 1.9], [-1.65, 1.9], [-2.05, 1.9], [2.2, 1.9], [-2.6, 1.9]]) {
    const n = V(Math.sin(a) / cR[0], 0, Math.cos(a) / cR[1]).normalize(), c = V(cxx + (cR[0] + 0.8) * Math.sin(a), ym, cz + (cR[1] + 0.8) * Math.cos(a));
    const at = h => [c.x + n.x * h, c.y, c.z + n.z * h];
    loft(S, { spine: [at(-1), at(r * 0.45), at(r * 0.8), at(r * 0.95)], radius: [r, r * 0.9, r * 0.6, r * 0.2], sides: r > 3 ? 10 : 6, rings: 3, jitter: 0, stagger: false, skin: sh, cap: 'end' }); }
  if (S.hi) S.subdivide(i0, S.sub * 0.6, 0.0);
}

// ------------------------------------------------------------------ the whole figure
// opt: { hi, sub, chin (the cut-scene face), P, only: [part names] }
export function build(opt = {}) {
  const P = opt.P || params(), sub = opt.hi ? (opt.sub || 4.5) : 0;
  const S = new Soup({ hi: !!opt.hi, sub }); S.P = P;
  const want = n => !opt.only || opt.only.includes(n);
  const i0 = S.T.length;
  // her left half, then the mirror
  if (want('hat')) hat(S, P);
  if (want('hair')) hair(S, P);
  if (want('tiers')) P.tiers.forEach((T, i) => tier(S, P, i));
  if (want('arm')) armAndHand(S, P);
  if (want('legs')) legsAndBoots(S, P);
  if (want('skirt')) skirt(S, P);
  S.mirrorX(i0);
  // the parts on the centre line, or not mirrored
  if (want('hat')) hatCentre(S, P);
  if (want('hair')) hairCap(S, P);
  if (want('face')) { lowerFace(S, P, true); if (opt.chin !== false) lowerFace(S, P); neck(S, P); }
  if (want('bodice')) { bodice(S, P); necklace(S, P); }
  if (want('belt')) { belt(S, P); book(S, P); }
  return S;
}

// ------------------------------------------------------------------ the painter's first pass: one flat tone per facet. t = how light (0..1 along the ramp), w = how warm.
export function tone(f, N, c, i) {
  if (f.sn) N = f.sn;
  const ji = hash(i * 1.37, c.x * 0.11, c.y * 0.07) - 0.5, up = N.y, part = f.part || '';
  const pc = part.charCodeAt(part.length - 1) + (f.side === 'R' ? 17 : 0);
  const jt = hash((f.col ?? 0) * 7.13 + (f.ci ?? 0) * 1.71, (f.row ?? 0) * 5.7 + (f.lt ?? 0) * 2.31, pc * 0.37 + 0.5) - 0.5;
  const tk = f.triK ?? 0.85, j = f.col == null ? ji : (hash(f.col * 7.13, pc, 1.7) - 0.5) * (1.2 - tk) + jt * tk;
  let t = 0.5, w = 0;
  const micro = (k = 1.1) => { if (!f.micro) return; const d = N.x * 0.45 + N.y * 0.7 + N.z * 0.3 - (f.qn.x * 0.45 + f.qn.y * 0.7 + f.qn.z * 0.3), jm = hash(f.mi * 0.73, (f.col || 0) * 1.9, (f.row || 0) * 3.1) - 0.5; t += k * d + jm * 0.03 + (f.ridge ? 0.16 : 0); w += jm * 0.25 + (f.ridge ? 0.2 : 0); };
  const key = 0.04 * N.z;
  switch (f.mat) {
    case MAT.hat: // the art's hat: big triangles, strongly light and dark, lit from above
      t = 0.48 + 0.24 * up + 0.08 * N.z + j * 0.36 + (f.pleat > 0 ? 0.05 : f.pleat < 0 ? -0.06 : 0); w = 0.3 + 0.3 * up - 0.45 * N.x + 0.1 * N.z + j * 0.15;   // the warm, orange-lit facets gather on the lit side (upper left in the art's front view)
      if (part === 'brimUnder') { t = 0.3 + j * 0.3 - 0.1 * pos(-up); w = 0.5 + j * 0.3; }
      micro(0.15); break;
    case MAT.hair: // chunky locks: the tops of the chunks catch the light
      t = 0.46 + 0.32 * up + 0.12 * N.z + j * 0.4 - (part === 'hairCap' ? 0.1 : 0); w = 0.45 + 0.35 * sst(0, 1, up) + j * 0.3; micro(0.3); break;
    case MAT.cloth: case MAT.tunic: case MAT.skirt: case MAT.ruffle:
      t = 0.50 + 0.14 * up + key + j * 0.26 + (f.pleat > 0 ? 0.08 : f.pleat < 0 ? -0.10 : 0.08) + (f.panel ? 0.04 : 0);
      w = 0.3 + sst(0.3, 1, -up) * 0.4 + j * 0.5 + (f.pleat < 0 ? -0.15 : 0.0);
      if (f.mat === MAT.tunic) { t = 0.45 + 0.2 * up + 0.12 * N.z + j * 0.4; }
      micro(0.08); break;
    case MAT.bell: t = 0.5 + 0.34 * up + 0.2 * N.z + j * 0.06; micro(0.5); break;
    case MAT.skin:
      if (part === 'faceShadow') { t = 0.18 + 0.6 * (1 - sst(618, 654, c.y)) * (0.5 + 0.5 * N.z) + 0.08 * pos(-up) + j * 0.03; micro(0.3); break; }   // the game's chin: lit a little, sinking into the brim's shadow above
      if (part === 'hand' || part === 'forearm') { t = 0.40 + 0.22 * up + 0.30 * Math.abs(N.z) + j * 0.03; w = 0.5 + j * 0.2; micro(0.05); break; }
      if (part === 'neck') { t = 0.36 + 0.3 * N.z + 0.25 * sst(625, 590, c.y) + j * 0.03; micro(0.2); break; }
      t = 0.42 + 0.22 * up + 0.34 * N.z + j * 0.04 - 0.25 * sst(0.55, 0.95, Math.abs(N.x)) - 0.3 * sst(648, 668, c.y); micro(0.6); break;
    case MAT.lip: t = 0.55 + 0.3 * up + 0.1 * N.z; break;
    case MAT.dark: t = 0.2 + j * 0.3 + 0.2 * up; break;
    case MAT.gem: t = 0.45 + 0.35 * N.z + 0.25 * up + j * 0.3; break;
    case MAT.boot:
      t = 0.42 + 0.40 * up + 0.14 * N.z - 0.06 * N.x + j * 0.44 - (part === 'boot' ? 0.16 * sst(40, 75, c.y) : 0) + (part === 'sole' ? (up > 0.7 ? 0.05 : -0.2) : 0); w = 0.4 + j * 0.4 + 0.3 * sst(0.1, 0.9, up); micro(0.08); break;
    case MAT.leg: // dark stockings: lit on the shin's front, sinking into the skirt's shadow above
      t = 0.3 + 0.35 * (1 - sst(140, 220, c.y)) + 0.25 * N.z + j * 0.2; w = 0.5 + j * 0.3; micro(0.5); break;
    case MAT.leather: case MAT.sleeve:
      t = 0.5 + 0.22 * up + 0.12 * N.z + j * 0.22; w = 0.4 + j * 0.4 + 0.3 * sst(0.2, 1, -up); micro(0.5); break;
  }
  return [clamp(t, 0.02, 0.98), clamp(w, 0, 1)];
}
