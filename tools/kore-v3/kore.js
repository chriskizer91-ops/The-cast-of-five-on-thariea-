// Kore v3: the whole figure, part by part, as real faceted pieces.
// Every number was read off assets/2d/turnarounds/Kore-Turnaround.png: x = column - 363 (front view), y = 856 - row, z = 860 - column (side view).
// The hood and the five cape tiers start from docs/kore/plan-v3/experiment/kore_x.js; the fitting step (fit.js) may override the numbers in P.
import * as THREE from 'three';
import { Soup, V, lerp, clamp, sst, hash, pw, loft, fan, facetUV, mixSk, splitFaces, freshChart } from './kit.js';
export const MAT = { cloth: 0, horn: 1, bell: 2, skin: 3, band: 4, lip: 5, dark: 6, gold: 7, tunic: 8, skirt: 9, leather: 10, gem: 11, sleeve: 12, leg: 13, boot: 14 };
const PI = Math.PI;
const pos = x => Math.max(0, x);

// ------------------------------------------------------------------ the numbers (defaults; fit.js writes better ones to measure.json)
export const P0 = {
  horn: { dx: 0, dy: 0, dz: 0, s: 1, r: 1 },
  cowl: { folds: 11, topTh: 0.75, hemTh: 0.18, topR: [48, 50], topY: 690, topZ: 14, hemR: [98, 80], hemY: [582, 600], hemZ: 10 },
  hood: { bandY: 706, peak: 72, rx: 82, rzF: 58, rzB: 58, zc: -15, hemR: 94, hemF: 674, hemS: 628, hemB: 606, hemZF: 95, hemZB: 85 },
  tiers: [
    { n: 'A', zc: 0, Rx: 108, Rzb: 74, Rzf: 70, xc: 30, yV: 536, yC: 560, yS: 554, yF: 574, yFC: 556, op: 3.06, top: [632, 40, 38], pw: 30, hemW: 13 },
    { n: 'B', zc: 0, Rx: 145, Rzb: 97, Rzf: 84, xc: 38, yV: 466, yC: 496, yS: 506, yF: 512, yFC: 504, op: 2.86, top: [582, 84, 62], pw: 34, hemW: 15 },
    { n: 'C', zc: 0, Rx: 177, Rzb: 124, Rzf: 92, xc: 84, yV: 364, yC: 408, yS: 461, yF: 455, yFC: 440, op: 2.72, top: [530, 108, 78], pw: 38, hemW: 18 },
    { n: 'D', zc: 0, Rx: 170, Rzb: 132, Rzf: 100, xc: 94, yV: 246, yC: 288, yS: 310, yF: 300, yFC: 250, op: 2.68, top: [445, 122, 88], pw: 40, hemW: 20 },
    { n: 'E', zc: 0, Rx: 176, Rzb: 119, Rzf: 104, xc: 78, yV: 140, yC: 188, yS: 196, yF: 230, yFC: 150, op: 2.62, top: [335, 128, 92], pw: 40, hemW: 20 },
  ],
  body: { zc: 12, hipY: 455 },
  arm: { sh: [52, 588, 0], el: [122, 492, -6], wr: [166, 414, 14], r0: 22, r1: 17, cuffR: 25, cuffL: 26 },
  hand: { len: 1, wid: 1, tilt: 0, roll: 0.6 },
  leg: { hip: [44, 440, 8], knee: [58, 260, 8], ank: [64, 70, 8], r: [26, 22, 17] },
  boot: { x: 70, z: 8, toe: 100, heel: -26, w: 34, shaftR: [26, 30], cuffY: [96, 128], cuffR: [33, 37] },
  skirt: { top: 470, hemC: 118, hemS: 150, hemB: 128, R: [62, 112], Rz: [58, 92] },
  tunic: { top: 610, waist: 466, hemF: 300, hemS: 330, R: [44, 58], Rz: [44, 56] },
};
export function params(over) { const P = JSON.parse(JSON.stringify(P0)); const deep = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k]) deep(a[k], b[k]); else if (Array.isArray(b[k]) && Array.isArray(a[k]) && typeof b[k][0] === 'object') b[k].forEach((x, i) => a[k][i] ? deep(a[k][i], x) : a[k].push(x)); else a[k] = b[k]; } }; if (over) deep(P, over); return P; }

// ------------------------------------------------------------------ the skeleton (A-pose as drawn). Positions in px.
export function skeleton(P) {
  const A = P.arm, L = P.leg, zc = P.body.zc;
  const B = [
    ['Kore', null, [0, 0, 0]], ['hips', 'Kore', [0, P.body.hipY, zc]], ['spine', 'hips', [0, 520, zc]], ['chest', 'spine', [0, 575, zc]], ['neck', 'chest', [0, 612, 20]], ['head', 'neck', [0, 670, 5]],
    ['horn_L', 'head', [40, 760, -40]], ['hornTip_L', 'horn_L', [128, 772, -92]], ['hornBell_L', 'hornTip_L', [149 , 716, -102]],
    ['hood_F', 'head', [0, 720, 50]], ['hood_B', 'head', [0, 700, -70]], ['hood_L', 'head', [70, 700, -15]],
    ['shoulder_L', 'chest', [28, 595, zc]], ['upperArm_L', 'shoulder_L', A.sh], ['lowerArm_L', 'upperArm_L', A.el], ['hand_L', 'lowerArm_L', A.wr],
    ['thigh_L', 'hips', L.hip], ['shin_L', 'thigh_L', L.knee], ['foot_L', 'shin_L', L.ank],
    ['belt', 'hips', [0, 478, 88]], ['chain', 'belt', [0, 440, 92]],
    ['skirt_F', 'hips', [0, 440, 60]], ['skirt_B', 'hips', [0, 440, -50]],
  ];
  for (const T of P.tiers) { const y = T.top[0]; B.push([`cape${T.n}_back`, T.n < 'D' ? 'chest' : 'hips', [0, y, -T.top[2]]], [`cape${T.n}_side_L`, T.n < 'D' ? 'chest' : 'hips', [T.top[1], y, 0]], [`cape${T.n}_front_L`, T.n < 'D' ? 'chest' : 'hips', [T.top[1] * 0.4, y, T.top[2] * 0.9]]); }
  const out = []; for (const [n, p, at] of B) { out.push({ n, p, at }); if (/_L$/.test(n)) out.push({ n: n.replace(/_L$/, '_R'), p: p && /_L$/.test(p) ? p.replace(/_L$/, '_R') : p, at: [-at[0], at[1], at[2]] }); }
  return out;
}
const one = b => () => [[b, 1]];

// ------------------------------------------------------------------ hood: horns, cap, band, the pleated bell drape, bells, the dark inside
function horn(S, P) {
  const H = P.horn, s = H.s;
  const sp = [[-24, 752, -34], [-58, 786, -52], [-98, 790, -74], [-128, 772, -92], [-144, 744, -100], [-150, 716, -100]].map(p => [-(p[0] * s) + H.dx, 752 + (p[1] - 752) * s + H.dy, p[2] + H.dz]);
  const rad = [46, 50, 49, 39, 21, 5].map(r => r * H.r);
  S.part('horn', { mat: MAT.horn, grp: 'horn', dens: 2.6 }); const h0 = S.T.length;
  loft(S, { spine: sp, radius: rad, sides: 9, rings: 9, sz: 1.25, jitter: 0.07, seed: 3, f: {}, skin: t => t < 0.45 ? [['horn_L', 1]] : mixSk([[[['horn_L', 1]], 1 - sst(0.45, 0.8, t)], [[['hornTip_L', 1]], sst(0.45, 0.8, t)]]) });
  if (S.hi) S.subdivide(h0, S.sub * 1.2, 0.5); else S.subdivide(h0, 22, 0);
  // the bell: a smooth-faceted ball, its collar, rim and slot
  const c = [sp[5][0] + 1, sp[5][1] - 32, sp[5][2] - 2], bsk = () => [['hornBell_L', 1]];
  S.part('bell', { mat: MAT.bell, grp: 'bell', dens: 3.5, bone: 'hornBell_L' });
  let i0 = S.T.length;
  loft(S, { spine: [[c[0], c[1] + 31, c[2]], [c[0], c[1] + 26, c[2]], [c[0], c[1] + 21, c[2]]], radius: [4.5, 7.5, 8], sides: 10, rings: 2, jitter: 0, stagger: false, skin: bsk, f: { part: 'bellCollar' } });
  // a sphere with latitude rings (the art's bell is round and calm, not bumpy): 16 around, 10 down
  loft(S, { spine: Array.from({ length: 11 }, (_, k) => [c[0], c[1] + 23.5 * Math.cos(k / 10 * PI), c[2]]), radius: Array.from({ length: 11 }, (_, k) => Math.max(0.5, 23.5 * Math.sin(k / 10 * PI))), sides: 20, rings: 12, jitter: 0, stagger: false, skin: bsk, cap: true, f: { e: [0.06, 0.06, 0.06] } });
  loft(S, { spine: [[c[0], c[1] + 1.8, c[2]], [c[0], c[1] - 1.8, c[2]]], radius: [25.2, 25.2], sides: 16, rings: 1, jitter: 0, stagger: false, skin: bsk, f: { part: 'bellRim', e: [0.15, 0.15, 0.15] } });
  if (S.hi) S.subdivide(i0, S.sub * 0.6, 0.05);
  S.part('bellSlot', { mat: MAT.dark, grp: 'dark', dens: 3, bone: 'hornBell_L' }); i0 = S.T.length;
  for (const zs of [1, -1]) { // the slot and the round hole, on the two faces turned out-and-forward and in-and-back, so every view of the sheet sees one
    const g = { inside: V(c[0], c[1], c[2]) }, R = 23.9, ax = V(0.72, 0, 0.69).multiplyScalar(zs), bx = V(-ax.z, 0, ax.x);
    const q = (x, y) => { const zz = Math.sqrt(Math.max(0, R * R - x * x - y * y)); return { p: V(c[0], c[1] + y, c[2]).addScaledVector(bx, x).addScaledVector(ax, zz), sk: bsk() }; };
    S.tri(q(-1.7, -4), q(1.7, -4), q(1.7, -22), { ...g }); S.tri(q(-1.7, -4), q(1.7, -22), q(-1.7, -22), { ...g });
    const ctr = q(0, -2.5); for (let k = 0; k < 10; k++) { const a0 = k / 10 * 2 * PI, a1 = (k + 1) / 10 * 2 * PI; S.tri(ctr, q(4.2 * Math.cos(a0), -2.5 + 4.2 * Math.sin(a0)), q(4.2 * Math.cos(a1), -2.5 + 4.2 * Math.sin(a1)), { ...g }); }
  }
  facetUV(S, i0);
}
function hoodFns(P) {
  const h = P.hood;
  const bandRing = th => V(h.rx * Math.sin(th), h.bandY + (Math.cos(th) > 0 ? h.peak * (1 - Math.abs(Math.sin(th))) : 8 * -Math.cos(th)), h.zc + (Math.cos(th) > 0 ? h.rzF : h.rzB) * Math.cos(th));
  const drapeTop = th => { const p = bandRing(th); return V(p.x * 0.975, p.y - 5, h.zc + (p.z - h.zc) * 0.975); };
  const drapeHem = th => V(h.hemR * Math.sign(Math.sin(th)) * Math.pow(Math.abs(Math.sin(th)), th > PI / 2 ? 0.6 : 0.85),
    h.hemS + (h.hemF - h.hemS) * Math.pow(pos(Math.cos(th)), 1.2) - (h.hemS - h.hemB) * sst(PI * 0.5, PI * 0.72, th), 5 + (Math.cos(th) > 0 ? h.hemZF : h.hemZB) * Math.cos(th));
  return { bandRing, drapeTop, drapeHem };
}
function cap(S, P) {
  const { bandRing } = hoodFns(P), n = 18, R = 6, rows = [];
  for (let j = 0; j <= R; j++) { const a = j / R * PI / 2, c = j === R ? 0.08 : Math.cos(a) * 0.97, s = Math.sin(a), row = [];
    for (let i = 0; i < n; i++) { const th = (i + (j % 2) * 0.5) / n * 2 * PI, p = bandRing(th), q = c * (1 + (hash(j, i) - 0.5) * 0.06); row.push({ p: V(p.x * q, p.y + (797 - p.y) * s, P.hood.zc + (p.z - P.hood.zc) * q), uv: [th * 60, j * 25], sk: [['head', 1]] }); }
    row.push({ ...row[0], uv: [row[0].uv[0] + 2 * PI * 60, j * 25] }); rows.push(row); }
  S.part('cap', { mat: MAT.horn, grp: 'horn', dens: 2.4, bone: 'head' }); const i0 = S.T.length;
  const f = { inside: V(0, 724, P.hood.zc), e: [0.45, 0.45, 0.45] };
  for (let j = 0; j < R; j++) for (let i = 0; i < n; i++) { const A = rows[j], B = rows[j + 1];
    if (j % 2 === 0) { S.tri(A[i], A[i + 1], B[i], { ...f }); S.tri(A[i + 1], B[i + 1], B[i], { ...f }); } else { S.tri(A[i], B[i + 1], B[i], { ...f }); S.tri(A[i], A[i + 1], B[i + 1], { ...f }); } }
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.5);
}
function band(S, P) {
  const { bandRing } = hoodFns(P), n = 56, w = 11, pts = [];
  S.part('band', { mat: MAT.band, grp: 'band', dens: 3.5, bone: 'head' }); const i0 = S.T.length;
  for (let i = 0; i <= n; i++) { const th = i / n * PI, p = bandRing(th), o = V(p.x, 0, p.z - P.hood.zc).normalize().multiplyScalar(4), up = V(0, 1, -0.55 * pos(Math.cos(th))).normalize(); pts.push([p.clone().add(o).add(up.clone().multiplyScalar(w)), p.clone().add(o).add(up.clone().multiplyScalar(-w)), i / n]); }
  // the band's arc length, so the stitched crosses are evenly spaced
  let L = 0; const acc = [0]; for (let i = 1; i <= n; i++) { L += pts[i][0].distanceTo(pts[i - 1][0]); acc.push(L); }
  for (let i = 0; i < n; i++) { const [a, d] = pts[i], [b, c] = pts[i + 1], sk = [['head', 1]];
    S.quad({ p: a, uv: [acc[i], 0], hem: 22, sk }, { p: b, uv: [acc[i + 1], 0], hem: 22, sk }, { p: c, uv: [acc[i + 1], 22], hem: 0, sk }, { p: d, uv: [acc[i], 22], hem: 0, sk }, { axis: [0, P.hood.zc], E: [1, 0, 1, 0], diag: 0 }, false);
    // the band's edges, so it reads as a strap with thickness
    const ins = (q) => { const o = V(q.x, 0, q.z - P.hood.zc).normalize().multiplyScalar(-3.5); return q.clone().add(o); };
    S.quad({ p: a, uv: [acc[i], -3], sk }, { p: b, uv: [acc[i + 1], -3], sk }, { p: ins(b), uv: [acc[i + 1], -6], sk }, { p: ins(a), uv: [acc[i], -6], sk }, { out: V(0, 1, 0), E: [0.5, 0, 0.5, 0], diag: 0 });
    S.quad({ p: d, uv: [acc[i], 25], sk }, { p: c, uv: [acc[i + 1], 25], sk }, { p: ins(c), uv: [acc[i + 1], 28], sk }, { p: ins(d), uv: [acc[i], 28], sk }, { out: V(0, -1, 0), E: [0.5, 0, 0.5, 0], diag: 0 }); }
  if (S.hi) S.subdivide(i0, S.sub, 0.15);
}
function drape(S, P) {
  const { drapeTop, drapeHem } = hoodFns(P);
  const s0 = 0.045, cr = [{ s: 0, off: 1, flat: 1, panel: 1, line: 0 }, { s: s0 - 0.01, off: 1, line: 1 }, { s: s0, off: -1 }];
  const N = 15; for (let i = 0; i < N; i++) { const a = s0 + (1 - s0) * i / N, b = s0 + (1 - s0) * (i + 1) / N; cr.push({ s: lerp(a, b, 0.74), off: 1 }); cr.push({ s: b, off: -1 }); }
  cr[cr.length - 1].off = 0;
  const skin = (s, v) => { const th = s * PI, wf = pos(Math.cos(th)), wb = pos(-Math.cos(th)), ws = Math.sin(th); const t = wf + wb + ws; const sway = [['hood_F', wf / t], ['hood_B', wb / t], ['hood_L', ws / t]]; const k = sst(0.1, 1, v); return mixSk([[[['head', 1]], 1 - k], [sway, k]]); };
  S.part('drape', { mat: MAT.cloth, grp: 'drape', dens: 3, bone: 'head' }); const i0 = S.T.length;
  fan(S, { top: s => drapeTop(s * PI), hem: s => drapeHem(s * PI), out: s => { const p = drapeHem(s * PI); return V(p.x, 0, p.z - 5).normalize(); }, creases: splitFaces(cr, 4), depth: 10, tall: 0.4, sub: S.sub,
    rows: [0, 0.09, 0.18, 0.27, 0.36, 0.45, 0.54, 0.62, 0.7, 0.77, 0.84, 0.9, 0.95, 1], flare: v => -5 * Math.sin(v * PI) + 6 * sst(0.72, 1, v), skin, f: { hemW: 16, trimW: 1.6, triK: 0.3 } });
  S.lining(i0, 0.5, { grp: 'lining' });
}
// the cowl: the hood proper, under the pleated veil. It wraps the face, falls to the shoulders and meets at the brooch (the art's front and side).
// s: 0 = its front edge beside the face .. 1 = the centre back; built for her left, mirrored. Its inside (the lining) is the dark round the face.
function cowl(S, P) {
  const c = P.cowl;
  S.part('cowl', { mat: MAT.cloth, grp: 'cowl', dens: 2, bone: 'head' }); const i0 = S.T.length;
  const cr = []; const N = c.folds; for (let k = 0; k <= N; k++) cr.push({ s: k / N, off: k === 0 || k === N ? 0 : k % 2 ? 1 : -1, line: k === 0 ? 1 : undefined });
  const thT = s => lerp(c.topTh, PI, s), thH = s => lerp(c.hemTh, PI, s);
  fan(S, { top: s => V(c.topR[0] * Math.sin(thT(s)), c.topY, c.topZ + c.topR[1] * Math.cos(thT(s))),
    hem: s => V(c.hemR[0] * Math.sin(thH(s)) * (1 - 0.12 * sst(0.75, 1, s)), lerp(c.hemY[0], c.hemY[1], sst(0, 0.45, s)), c.hemZ + c.hemR[1] * Math.cos(thH(s))),
    out: s => V(Math.sin(thH(s)), 0.25, Math.cos(thH(s))).normalize(), creases: splitFaces(cr, 2, 0, true), depth: 4, tall: 0.4, ridgePanels: true,
    rows: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.79, 0.87, 0.94, 1], flare: (v, s) => 3 * Math.sin(v * PI) - 24 * Math.sin(v * PI) ** 0.7 * (1 - sst(0, 0.35, s)), sub: S.sub,
    skin: (s, v) => mixSk([[[['head', 1]], 1 - sst(0.3, 0.9, v)], [[['chest', 1]], sst(0.3, 0.9, v)]]), f: { hemW: 9, trimW: 1.6 } });
  S.lining(i0, 0.5, { grp: 'lining', dens: 1 });
}
function faceAndInside(S, P, chin) {
  // the dark inside of the hood behind the face: in the game this is all one sees under the veil
  S.part('inner', { mat: MAT.dark, grp: 'dark', dens: 1, bone: 'head' }); let i0 = S.T.length;
  // a shell round the back and sides of the head, open at the front, its inside facing the face
  { const cr = []; for (let k = 0; k <= 16; k++) cr.push({ s: k / 16, off: 0 });
    const th = s => (s - 0.5) * 2 * 0.86 * PI + PI; // round the back, from her right front to her left front
    fan(S, { top: s => V(44 * Math.sin(th(s)), 712, 14 + 40 * Math.cos(th(s))), hem: s => V(40 * Math.sin(th(s)), 606, 26 + 40 * Math.cos(th(s))), out: s => V(-Math.sin(th(s)), 0, -Math.cos(th(s))),
      creases: cr, depth: 0, rows: [0, 0.5, 1], sub: 0, skin: () => [['head', 1]], f: { hemW: 0 } }); }
  if (S.hi) S.subdivide(i0, S.sub * 2, 0.3);
  // the cut-scene chin and lips (lit), and the game's chin: the same shape in deep shadow (Chris: "the shadow of a chin instead of an empty space")
  lowerFace(S, P, true);
  if (chin) lowerFace(S, P);
}
// the lower face for cut scenes: chin, jaw, lips and the tip of the nose, as a fine faceted shell (switchable, off in the game)
function lowerFace(S, P, shadow = false) {
  // the head's centre line is at z = 44 (the art's side view puts the nose about 77 px in front of the body's centre); the jaw is an egg narrowing to the chin. Around: a from -1.9 (her right cheek) to 1.9 rad.
  const zc = 44, Y0 = 613, Y1 = 678, NA = shadow ? 26 : 56, NY = shadow ? 22 : 52;
  const RK = [[612, 0], [614, 6.5], [618, 12], [624, 16.5], [632, 20.5], [642, 23.5], [656, 26], [670, 27.5], [684, 28]];   // a rounded chin, as in the portrait
  const rad = y => { const u = clamp((y - 612) / 72, 0, 1); let k = 1; while (k < RK.length - 1 && RK[k][0] < y) k++; const a = RK[k - 1], b = RK[k], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1); return lerp(a[1], b[1], t * t * (3 - 2 * t)) * 0.5 + lerp(a[1], b[1], t) * 0.5; };  // jaw half-width by height, read off the turnaround's face
  const dep = y => 0.92;   // front-back squash
  const bump = (x, y) => {   // the features, as heights over the egg (px), read off the portrait scaled to the sheet
    const g = (cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - (((y - cy) / sy) ** 2));
    const ym = 645.9 + 0.018 * x * x, bow = 0.5 * Math.exp(-((x / 2.2) ** 2));
    return 2.3 * g(0, 648.4 + 0.012 * x * x + bow * 0.4, 9.5, 2.3) + 2.8 * g(0, 643.2 + 0.01 * x * x, 8.2, 2.7) - 1.6 * Math.exp(-((x / 10) ** 2) - (((y - ym) / 0.8) ** 2)) + 1.4 * g(0, 630, 9, 5.5) - 0.8 * g(0, 637.5, 10, 2.2)
      + 3.8 * g(0, 661, 5.2, 5.5) + 0.6 * Math.exp(-((x / 2.2) ** 2)) * sst(650.5, 653, y) * (1 - sst(655, 658, y)); };
  S.part(shadow ? 'faceShadow' : 'face', { mat: MAT.skin, grp: shadow ? 'faceShadow' : 'face', dens: shadow ? 2 : 6, bone: 'head', cut: shadow ? 2 : 1 }); const i0 = S.T.length; const G = [];
  for (let j = 0; j <= NY; j++) { const y = lerp(Y0, Y1, j / NY), r = rad(y), row = [];
    for (let i = 0; i <= NA; i++) { const a = lerp(-1.9, 1.9, i / NA), x = r * Math.sin(a), z0 = r * dep(y) * Math.cos(a); const b = bump(x, y) * sst(-0.2, 0.6, Math.cos(a));
      row.push({ p: V(x, y, zc + z0 + b), uv: [a * 30, y], sk: [['head', 1]] }); }
    G.push(row); }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NA; i++) {
    const a = G[j + 1][i], b = G[j + 1][i + 1], c = G[j][i + 1], d = G[j][i], mid = V().add(a.p).add(c.p).multiplyScalar(0.5);
    // the lips, as two full shapes either side of the mouth line (upper with a small bow, lower fuller), read off the portrait
    const ym = 645.9 + 0.018 * mid.x * mid.x, ux = 1 - (mid.x / 9.6) ** 2, lx = 1 - (mid.x / 8.6) ** 2;
    const lipish = mid.z > zc + 12 && ((ux > 0 && mid.y >= ym && mid.y < ym + 3.4 * Math.sqrt(ux) + 0.5 * Math.exp(-((mid.x / 2.5) ** 2)) - 0.9 * Math.exp(-((mid.x / 1.2) ** 2)) * 0)
      || (lx > 0 && mid.y < ym && mid.y > ym - 4.2 * Math.sqrt(lx)));
    // a smooth normal for the paint (the skin is shaded softly, like the portrait; the shape keeps its fine facets)
    const q = (jj, ii) => G[clamp(jj, 0, NY)][clamp(ii, 0, NA)].p, sn = V().subVectors(q(j, i + 2), q(j, i - 1)).cross(V().subVectors(q(j + 2, i), q(j - 1, i))).normalize(); if (sn.z < 0 && Math.abs(sn.z) > Math.abs(sn.x)) sn.negate();
    S.quad(a, b, c, d, { sn, out: V(mid.x, 0, mid.z - zc + 4), mat: lipish && !shadow ? MAT.lip : MAT.skin, grp: shadow ? 'faceShadow' : lipish ? 'lip' : 'face', E: [0.12, 0.12, 0.12, 0.12], diag: 0.08 }, (i + j) % 2 === 1);
  }
  if (S.hi) S.subdivide(i0, S.sub * 0.5, 0.04);
}

// ------------------------------------------------------------------ the cape: five tiers, from the centre back round to the front opening
function tierFns(T) {
  const phc = Math.asin(Math.min(0.99, T.xc / T.Rx)), op = T.op, phFC = op - 0.16;
  const hemY = pw([[0, T.yV], [phc, T.yC], [PI / 2, T.yS], [lerp(PI / 2, phFC, 0.55), lerp(T.yS, T.yFC, 0.25) + 6], [phFC, T.yFC], [op, T.yF]]);
  const zc = T.zc || 0, hemPt = ph => V(T.Rx * Math.sin(ph), hemY(ph), zc + (ph < PI / 2 ? -T.Rzb * Math.cos(ph) : -T.Rzf * Math.cos(ph)));
  // toward the front the top line runs on round to near the centre, so the opening's edge slants out and down to the front corner (the art's big front points)
  const opT = Math.max(op, T.opT ?? 3.0), tph = ph => ph + (opT - op) * sst(PI / 2, op, ph);
  const topPt = ph0 => { const ph = tph(ph0); return V(T.top[1] * Math.sin(ph), T.top[0], zc * 0.5 - T.top[2] * Math.cos(ph) * (ph < PI / 2 ? 1 : 0.85)); };
  return { phc, op, hemPt, topPt, T };
}
// a tier's top line must stay under the tier above it (else it pokes through, as the fifth did through the fourth at the back)
function tuck(F, up) {
  if (!up) return F; const U = up.T, top0 = F.topPt;
  const topPt = ph => { const p = top0(ph), q = clamp(ph, 0, up.op), a = up.topPt(q), b = up.hemPt(q), v = clamp((a.y - p.y) / Math.max(1, a.y - b.y), 0, 1);
    const s = a.clone().lerp(b, v), cz = U.zc || 0, R = Math.hypot(s.x, s.z - cz), r = Math.hypot(p.x, p.z - cz), lim = R - 26;
    if (r > lim && r > 1) { const k = lim / r; p.x *= k; p.z = cz + (p.z - cz) * k; } return p; };
  return { ...F, topPt };
}
function tier(S, P, i) {
  const T = P.tiers[i], up = i ? P.tiers[i - 1] : null, upF = up ? tierFns(up) : null, { phc, op, hemPt, topPt } = tuck(tierFns(T), upF);
  // accordion pleats, as in the art: a ridge down the centre back, then a ridge every `pw2` px along the hem with a valley halfway.
  // The valleys' hems ride up (the zigzag hem); every ridge carries a point and, in the paint, a leaf spray along it.
  const pw2 = T.pw * 1.75, zig = 0.28 * pw2, c0w = 0.75;
  const wide = ph => 1 + 0.4 * (T.fw ?? 1.3) * sst(PI / 2 + 0.25, op - 0.2, ph);
  let len = 0; const M = 300, acc = [0]; for (let k = 1; k <= M; k++) { const a = op * k / M, b = op * (k - 1) / M; len += hemPt(a).distanceTo(hemPt(b)) / wide((a + b) / 2); acc.push(len); }
  const at = d => { let k = 1; while (k < M && acc[k] < d) k++; return op * (k - 1 + clamp((d - acc[k - 1]) / Math.max(1e-6, acc[k] - acc[k - 1]), 0, 1)) / M; };
  const dpAt = ph => 14 * (1 - 0.4 * sst(PI / 2 + 0.25, op - 0.2, ph));
  const cr = [{ s: 0, off: 1, depth: dpAt(0), line: 0 }];
  for (let kk = 0; ; kk++) {
    const dv = (c0w + kk) * pw2, dr = (c0w + kk + 0.5) * pw2;
    if (dv > len - 0.3 * pw2) break; cr.push({ s: at(dv), off: -1, drop: -zig, depth: dpAt(at(dv)) });
    if (dr > len - 0.3 * pw2) break; cr.push({ s: at(dr), off: 1, depth: dpAt(at(dr)) });
  }
  cr.push({ s: op, off: 0, line: 1, depth: dpAt(op) });
  const shadowTop = upF ? (ph, p) => upF.hemPt(clamp(ph, 0, upF.op)).y - p.y : null;
  const par = T.n < 'D' ? 'chest' : 'hips';
  const skin = (ph, v) => {
    const wb = pos(Math.cos(ph)), ws = Math.sin(ph), wf = sst(PI / 2, op, ph), t = wb + ws + wf;
    const sway = [[`cape${T.n}_back`, wb / t], [`cape${T.n}_side_L`, ws / t], [`cape${T.n}_front_L`, wf / t]].filter(e => e[1] > 0.01);
    let base = [[par, 1]];
    if (T.n === 'B' || T.n === 'C') { const a = Math.exp(-(((ph - PI / 2) / 0.45) ** 2)) * (T.n === 'B' ? 0.5 : 0.7); base = [[par, 1 - a], ['upperArm_L', a]]; } // the tier over the arm follows the arm
    const k = sst(0.05, 1, v) * 0.9; return mixSk([[base, 1 - k], [sway, k]]);
  };
  S.part('tier' + T.n, { mat: MAT.cloth, grp: 'tier' + T.n, dens: 2, bone: par }); const i0 = S.T.length;
  fan(S, { top: topPt, hem: hemPt, out: ph => { const p = hemPt(ph); return V(p.x / T.Rx / T.Rx, 0, (p.z - (T.zc || 0)) / (ph < PI / 2 ? T.Rzb : T.Rzf) / (ph < PI / 2 ? T.Rzb : T.Rzf)).normalize(); }, creases: splitFaces(cr, 2, 0, true), depth: 14, tall: 0.3, ridgePanels: true,
    rows: [0, 0.07, 0.14, 0.21, 0.28, 0.35, 0.42, 0.49, 0.555, 0.62, 0.68, 0.74, 0.795, 0.845, 0.89, 0.93, 0.965, 1], flare: v => -7 * Math.sin(v * PI) + 5 * sst(0.75, 1, v), shadowTop, sub: S.sub, skin,
    f: { hemW: T.hemW, trimW: 2.2, tier: T.n } });
  S.lining(i0, 0.6, { grp: 'lining', dens: 1 });
}
// the collar: dark plum folds from the neck down to the brooch, turned back as lapels
function collar(S, P) {
  S.part('collar', { mat: MAT.cloth, grp: 'collar', dens: 2.5, bone: 'chest' }); const i0 = S.T.length;
  // th = 0 at the centre back; built for her left, mirrored
  const cr = []; const N = 13; for (let k = 0; k <= N; k++) cr.push({ s: k / N, off: k % 2 ? -1 : 1 });
  fan(S, { top: s => { const th = s * 2.9; return V(32 * Math.sin(th), 614 - 2 * (1 - Math.cos(th)), 14 - 34 * Math.cos(th)); },
    hem: s => { const th = s * 2.9, f = sst(2.0, 2.9, th); return V(lerp(64 * Math.sin(th), 14, f), lerp(596, 576, f), lerp(8 - 66 * Math.cos(th), 80, f)); },
    out: s => { const th = s * 2.9; return V(Math.sin(th), 0.3, -Math.cos(th)).normalize(); }, creases: cr, depth: 5, tall: 0.5, rows: [0, 0.5, 1], sub: S.sub, skin: () => [['chest', 1]], f: { hemW: 6, trimW: 0 } });
  S.lining(i0, 0.5, { grp: 'lining', dens: 1 });
}

// ------------------------------------------------------------------ under the cape: tunic, belt, chain and bells, under-skirt, legs, boots, sleeves, hands
function tunic(S, P) {
  const t = P.tunic, zc = P.body.zc;
  S.part('tunic', { mat: MAT.tunic, grp: 'tunic', dens: 1.6, bone: 'chest' }); let i0 = S.T.length;
  loft(S, { spine: [[0, 614, 14], [0, 606, 15], [0, t.top - 8, zc + 8], [0, 560, zc + 6], [0, 510, zc + 4], [0, t.waist, zc + 2]], radius: [[15, 14], [17, 16], [34, 34], [t.R[0], t.Rz[0]], [t.R[0] + 2, t.Rz[0] + 6], [t.R[1] - 6, t.Rz[1] - 4]], sides: 14, rings: 7, jitter: 0.02, seed: 21, cap: 'start', up0: [1, 0, 0],
    skin: v => v < 0.5 ? [['chest', 1]] : mixSk([[[['chest', 1]], 1 - sst(0.5, 1, v)], [[['spine', 1]], sst(0.5, 1, v)]]) });
  if (S.hi) S.subdivide(i0, S.sub * 1.3, 0.25);
  // the tunic's skirt: a pleated sheet from the waist to above the knees, the cape's cloth with its leaf sprays (the art's front)
  S.part('tunicSkirt', { mat: MAT.cloth, grp: 'tskirt', dens: 1.6, bone: 'hips' }); i0 = S.T.length;
  const cr = []; const N = 10; for (let k = 0; k <= N; k++) cr.push({ s: k / N, off: k % 2 ? -1 : 1, drop: k % 2 ? -16 : 0 });   // pointed panels, as the art's front
  const hemY = s => lerp(t.hemF, t.hemS, sst(0.6, 1, s)) - 12 * Math.sin(s * PI * 1.0) * 0; // s: 0 front .. 1 back
  fan(S, { top: s => V(t.R[1] * Math.sin(s * PI), t.waist, zc + t.Rz[1] * Math.cos(s * PI)), hem: s => V((t.R[1] + 45) * Math.sin(s * PI), hemY(s), zc + (t.Rz[1] + 40) * Math.cos(s * PI)),
    out: s => V(Math.sin(s * PI), 0, Math.cos(s * PI)), creases: splitFaces(cr, 2, 0, true), depth: 9, tall: 0.3, ridgePanels: true, rows: [0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.71, 0.81, 0.9, 1], sub: S.sub,
    skin: (s, v) => mixSk([[[['hips', 1]], 1 - v * 0.8], [[[s < 0.5 ? 'skirt_F' : 'skirt_B', 1]], v * 0.4], [[['thigh_L', 1]], v * 0.4]]), f: { hemW: 8, trimW: 1.2 } });
  S.lining(i0, 0.5, { grp: 'lining', dens: 0.6 });
  // buttons down the front
  S.part('buttons', { mat: MAT.bell, grp: 'gold', dens: 3, bone: 'chest' }); i0 = S.T.length;
  for (const y of [548, 526, 506]) loft(S, { spine: [[0, y, zc + t.Rz[0] + 5.5], [0, y, zc + t.Rz[0] + 9]], radius: [3.2, 2.4], sides: 8, rings: 1, jitter: 0, stagger: false, skin: one('chest') });
}
function belt(S, P) {
  const zc = P.body.zc, R = 56, Rz = 70, y0 = 468, y1 = 490, n = 20;
  S.part('belt', { mat: MAT.leather, grp: 'belt', dens: 2.5, bone: 'hips' }); let i0 = S.T.length;
  const ring = (y, o) => Array.from({ length: n + 1 }, (_, k) => { const a = -PI + (k / n) * 2 * PI; return { p: V((R + o) * Math.sin(a), y, zc + 6 + (Rz + o) * Math.cos(a)), uv: [k / n * 2 * PI * 64, y], sk: [['hips', 1]] }; });
  const A = ring(y1, 1.5), B = ring(y0, 1.5), Ai = ring(y1, -1), Bi = ring(y0, -1);
  for (let k = 0; k < n; k++) { S.quad(A[k], A[k + 1], B[k + 1], B[k], { axis: [0, zc + 6], E: [1, 0.3, 1, 0.3] }); S.quad(A[k], A[k + 1], Ai[k + 1], Ai[k], { out: V(0, 1, 0), E: [0.3, 0, 0.3, 0] }); S.quad(B[k], B[k + 1], Bi[k + 1], Bi[k], { out: V(0, -1, 0), E: [0.3, 0, 0.3, 0] }); }
  // the loose end of the strap, hanging at her left of the buckle
  const tab = (x0, x1, yt, yb, z) => { const a = { p: V(x0, yt, z) }, b = { p: V(x1, yt, z) }, c = { p: V(x1, yb, z + 0.5) }, d = { p: V(x0, yb, z + 0.5) }; for (const q of [a, b, c, d]) { q.uv = [q.p.x * 2, q.p.y]; q.sk = [['hips', 1]]; } S.quad(a, b, c, d, { out: V(0, 0, 1), E: [1, 1, 1, 1] }); };
  tab(38, 54, 491, 465, zc + 6 + Rz + 2.5);
  if (S.hi) S.subdivide(i0, S.sub, 0.2);
  // the buckle: a gold frame with a pin
  S.part('buckle', { mat: MAT.bell, grp: 'gold', dens: 4, bone: 'belt' }); i0 = S.T.length;
  const bz = zc + 6 + Rz + 3, frame = (x0, x1, y0b, y1b, th, dz) => {
    const box = (xa, xb, ya, yb) => { const p = [V(xa, yb, bz + dz), V(xb, yb, bz + dz), V(xb, ya, bz + dz), V(xa, ya, bz + dz)], q = p.map(v => v.clone().setZ(bz + dz - 3)); const sk = [['belt', 1]]; const mk = v => ({ p: v, sk });
      S.quad(mk(p[0]), mk(p[1]), mk(p[2]), mk(p[3]), { out: V(0, 0, 1) }); for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; const o = V().addVectors(p[k], p[k1]).multiplyScalar(0.5).sub(V((xa + xb) / 2, (ya + yb) / 2, bz + dz)).setZ(0); S.quad(mk(p[k]), mk(p[k1]), mk(q[k1]), mk(q[k]), { out: o }); } };
    box(x0, x1, y1b - th, y1b); box(x0, x1, y0b, y0b + th); box(x0, x0 + th, y0b, y1b); box(x1 - th, x1, y0b, y1b); };
  frame(-15, 11, 463, 495, 4.5, 2.5);
  facetUV(S, i0);
  if (S.hi) S.subdivide(i0, S.sub * 0.6, 0.1);
}
function chainAndBells(S, P) {
  const zc = P.body.zc, z0 = zc + 6 + 70 + 4;
  S.part('chain', { mat: MAT.bell, grp: 'gold', dens: 3, bone: 'chain' }); let i0 = S.T.length;
  // a short chain from the buckle, a ring, then two chains to two bells
  const link = (a, b, r = 2.2) => loft(S, { spine: [a, b], radius: [r, r], sides: 6, rings: 1, jitter: 0, stagger: false, skin: one('chain'), cap: true });
  const ringPts = (cx, cy, cz, R, r) => { const pts = []; for (let k = 0; k <= 14; k++) { const a = k / 14 * 2 * PI; pts.push([cx + R * Math.sin(a), cy + R * Math.cos(a), cz]); } return pts; };
  for (let k = 0; k < 3; k++) { const y = 462 - k * 7; loft(S, { spine: ringPts(-1, y, z0 + 1 + (k % 2) * 0.5, 3.6, 1.2).slice(0, 15), radius: [1.4], sides: 5, rings: 14, jitter: 0, stagger: false, cap: false, skin: one('chain'), up0: [0, 0, 1] }); }
  loft(S, { spine: ringPts(-1, 437, z0 + 2, 10, 2), radius: [2.6], sides: 6, rings: 14, jitter: 0, stagger: false, cap: false, skin: one('chain'), up0: [0, 0, 1] });
  // two chains of links down to the bells
  for (const [bx, by, bz] of [[-19, 386, z0 + 6], [14, 384, z0 + 10]]) { const a = V(bx * 0.4, 428, z0 + 3), b = V(bx, by + 4, bz); for (let k = 0; k < 6; k++) { const p = a.clone().lerp(b, (k + 0.5) / 6); loft(S, { spine: ringPts(p.x, p.y, p.z + (k % 2 ? 0.6 : 0), 3.2, 1).slice(0, 15), radius: [1.1], sides: 5, rings: 14, jitter: 0, stagger: false, cap: false, skin: one('chain'), up0: k % 2 ? [1, 0, 0] : [0, 0, 1] }); } }
  if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.0);
  // the two hand bells: flared cups with a lip, a top knob and a dark mouth
  S.part('hipBell', { mat: MAT.bell, grp: 'bell', dens: 3.5, bone: 'chain' }); i0 = S.T.length;
  for (const [bx, by, bz] of [[-19, 386, z0 + 6], [14, 384, z0 + 10]]) {
    const prof = [[0, 4], [3, 6.5], [9, 9.5], [18, 11.5], [27, 14.5], [32, 17.5], [34, 17.8]];
    loft(S, { spine: prof.map(([d]) => [bx, by - d, bz]), radius: prof.map(([, r]) => r), sides: 14, rings: 12, jitter: 0, stagger: false, cap: 'start', skin: one('chain'), up0: [0, 0, 1] });
    loft(S, { spine: [[bx, by + 6, bz], [bx, by + 1, bz]], radius: [2.2, 3.2], sides: 8, rings: 1, jitter: 0, stagger: false, skin: one('chain') });
  }
  if (S.hi) S.subdivide(i0, S.sub * 0.6, 0.03);
  S.part('hipBellMouth', { mat: MAT.dark, grp: 'dark', dens: 1, bone: 'chain' }); i0 = S.T.length;
  for (const [bx, by, bz] of [[-19, 386, z0 + 6], [14, 384, z0 + 10]]) loft(S, { spine: [[bx, by - 33.6, bz], [bx, by - 20, bz]], radius: [17.4, 3], sides: 14, rings: 1, jitter: 0, stagger: false, cap: false, skin: one('chain'), f: { out: V(0, -1, 0) } });
}
// the brooch: an oval teal gem in a gold rim, where the cape closes at the throat
function brooch(S, P) {
  const c = V(0, 578, 82);
  S.part('broochRim', { mat: MAT.bell, grp: 'gold', dens: 4, bone: 'chest' }); let i0 = S.T.length;
  const ring = (rx, ry, z) => Array.from({ length: 33 }, (_, k) => { const a = k / 32 * 2 * PI; return { p: V(c.x + rx * Math.sin(a), c.y + ry * Math.cos(a), c.z + z), uv: [k * 8, rx], sk: [['chest', 1]] }; });
  const o1 = ring(15.5, 19.5, -3), o2 = ring(15.5, 19.5, 0.5), o3 = ring(12, 16, 2.6), o4 = ring(10.5, 14.5, 1);
  for (let k = 0; k < 32; k++) { S.quad(o1[k], o1[k + 1], o2[k + 1], o2[k], { out: V(Math.sin(k / 32 * 2 * PI), Math.cos(k / 32 * 2 * PI), 0) }); S.quad(o2[k], o2[k + 1], o3[k + 1], o3[k], { out: V(0, 0, 1) }); S.quad(o3[k], o3[k + 1], o4[k + 1], o4[k], { out: V(0, 0, 1) }); }
  if (S.hi) S.subdivide(i0, S.sub * 0.5, 0.05);
  S.part('gem', { mat: MAT.gem, grp: 'gem', dens: 6, bone: 'chest' }); i0 = S.T.length;
  // a cut oval: a table, a ring of facets round it, then the girdle
  const tb = ring(5.5, 8, 6.5), gd = ring(10.8, 14.8, 1.2), mid = ring(8.5, 12, 4.8), ctr = { p: V(c.x, c.y, c.z + 6.8), sk: [['chest', 1]] };
  for (let k = 0; k < 32; k++) { S.tri(ctr, tb[k], tb[k + 1], { out: V(0, 0, 1) }); S.quad(tb[k], tb[k + 1], mid[k + 1], mid[k], { out: V(0, 0, 1) }, k % 2 === 1); S.quad(mid[k], mid[k + 1], gd[k + 1], gd[k], { out: V(0, 0, 1) }, k % 2 === 0); }
  facetUV(S, i0);
  if (S.hi) S.subdivide(i0, S.sub * 0.4, 0.0);
}
function legsAndBoots(S, P) {
  const L = P.leg, B = P.boot;
  S.part('leg', { mat: MAT.leg, grp: 'leg', dens: 1.5, bone: 'thigh_L' }); let i0 = S.T.length;
  loft(S, { spine: [L.hip, [lerp(L.hip[0], L.knee[0], 0.5), lerp(L.hip[1], L.knee[1], 0.5), L.hip[2]], L.knee, [lerp(L.knee[0], L.ank[0], 0.5), lerp(L.knee[1], L.ank[1], 0.5), L.knee[2]], L.ank], radius: [L.r[0] + 4, L.r[0], L.r[1], L.r[1] - 1, L.r[2]], sides: 14, rings: 12, jitter: 0.03, seed: 31, cap: false,
    skin: t => mixSk([[[['thigh_L', 1]], 1 - sst(0.4, 0.6, t)], [[['shin_L', 1]], sst(0.4, 0.6, t)]]) });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.3);
  // ---- the boot (Chris: "her boots need a lot of work"). Read off the art's three views: a chunky faceted shaft with a folded top,
  // a wide strap cuff with big gold studs on the outer side and small rivets, a big rounded toe box, a thick sole with a welt line,
  // and a block heel. Big facets, strong light and dark between them, as painted.
  const bx = B.x, bz = B.z, fs = one('foot_L'), sh = one('shin_L');
  S.part('boot', { mat: MAT.boot, grp: 'boot', dens: 2.4, bone: 'foot_L' }); i0 = S.T.length;
  // the shaft: from the folded top down into the foot, flaring a little at the ankle
  loft(S, { spine: [[bx - 3, 132, bz - 3], [bx - 3, 108, bz - 3], [bx - 2, 84, bz - 1], [bx - 1, 62, bz + 3], [bx, 40, bz + 9]],
    radius: [[26.5, 30], [25.5, 29.5], [25, 30], [27, 33.5], [30, 37]], sides: 12, rings: 8, jitter: 0.07, seed: 33, cap: false, up0: [1, 0, 0],
    skin: t => t < 0.55 ? sh() : fs() });
  // the toe box: a lofted block from the heel to the toe, flat underneath, its cross-sections [half width, half height]
  const FT = [[-22, 21, 17, 25], [-2, 28.5, 22, 30], [22, 32, 21, 29.5], [46, 34, 18.5, 27.5], [68, 34, 16, 25], [86, 32, 13.5, 22.5], [97, 27, 10.5, 20], [102, 19, 7, 18.5]];
  loft(S, { spine: FT.map(([z, , , y]) => [bx + 3 + z * 0.06, y, z]), radius: FT.map(([, w, h]) => [w, h]), sides: 12, rings: 9, jitter: 0.05, seed: 35, up0: [1, 0, 0], skin: fs, cap: true, sq: 0.6 });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.08);   // flat planes: the art's boots are big facets
  // the folded top: a short collar turned out over the shaft's rim
  S.part('bootTop', { mat: MAT.boot, grp: 'bootTop', dens: 2.4, bone: 'shin_L' }); i0 = S.T.length;
  loft(S, { spine: [[bx - 3, 146, bz - 3], [bx - 3, 138, bz - 3], [bx - 3, 129, bz - 3]], radius: [[27, 29.5], [29.5, 32], [30.5, 33]], sides: 10, rings: 2, jitter: 0.05, seed: 39, cap: false, up0: [1, 0, 0], skin: sh });
  loft(S, { spine: [[bx - 3, 146.2, bz - 3], [bx - 3, 141, bz - 3]], radius: [[27, 29.5], [24.5, 27]], sides: 10, rings: 1, jitter: 0, stagger: false, cap: false, up0: [1, 0, 0], skin: sh, f: { inside: V(bx + 400, 0, 0) } });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.08);
  // the sole and heel: slabs cut to the foot's outline. The welt (a light line) runs round the top of the sole.
  S.part('sole', { mat: MAT.boot, grp: 'sole', dens: 2.4, bone: 'foot_L' }); i0 = S.T.length;
  const W = [[-27, 0], [-25.5, 14], [-18, 21.5], [6, 29], [30, 33], [58, 35], [82, 33.5], [96, 28], [103, 18], [106, 0]];
  const wAt = z => { let k = 1; while (k < W.length - 1 && W[k][0] < z) k++; const a = W[k - 1], b = W[k], t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1); return lerp(a[1], b[1], t); };
  const slab = (z0, z1, y0, y1, grow = 0) => {
    const K = 10, zs = Array.from({ length: K + 1 }, (_, i) => lerp(z0, z1, i / K)), ring = y => [...zs.map(z => [wAt(z) + grow, z]), ...zs.slice().reverse().map(z => [-(wAt(z) + grow), z])].map(([x, z]) => ({ p: V(bx + 3 + x, y, z), sk: fs() }));
    const top = ring(y1), bot = ring(y0), n = top.length, ctr = V(bx + 3, (y0 + y1) / 2, (z0 + z1) / 2), ct = { p: V(bx + 3, y1, (z0 + z1) / 2), sk: fs() }, cb = { p: V(bx + 3, y0, (z0 + z1) / 2), sk: fs() };
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; S.tri(ct, top[i], top[j], { inside: ctr }); S.tri(cb, bot[j], bot[i], { inside: ctr }); S.quad(top[i], top[j], bot[j], bot[i], { inside: ctr, E: [1, 0.3, 1, 0.3] }); }
  };
  freshChart(S); const s0 = S.T.length;
  slab(-27, 106, 6, 11, 1.6);        // the sole, its welt standing a little proud of the upper
  slab(30, 106, 0, 6, 0.8);            // the forefoot tread
  slab(-27, 8, 0, 6, 0.8);            // the block heel
  facetUV(S, s0);
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.06);
  // the cuff: a wide strap round the shaft, thick, with a lip top and bottom
  S.part('bootCuff', { mat: MAT.boot, grp: 'bootCuff', dens: 2.4, bone: 'shin_L' }); i0 = S.T.length;
  const cy0 = B.cuffY[0], cy1 = B.cuffY[1], cR = B.cuffR, cz = bz - 3, cxx = bx - 3;
  loft(S, { spine: [[cxx, cy1, cz], [cxx, (cy0 + cy1) / 2, cz], [cxx, cy0, cz]], radius: [[cR[0], cR[1]], [cR[0] + 0.6, cR[1] + 0.6], [cR[0] + 1.2, cR[1] + 1.2]], sides: 12, rings: 2, jitter: 0.03, seed: 37, cap: false, stagger: false, up0: [1, 0, 0], skin: sh });
  loft(S, { spine: [[cxx, cy1 + 0.4, cz], [cxx, cy1 - 1, cz]], radius: [[cR[0] - 3.5, cR[1] - 3.5], [cR[0], cR[1]]], sides: 12, rings: 1, jitter: 0, stagger: false, cap: false, up0: [1, 0, 0], skin: sh });
  loft(S, { spine: [[cxx, cy0 + 1, cz], [cxx, cy0 - 0.6, cz]], radius: [[cR[0] + 1.2, cR[1] + 1.2], [cR[0] - 3, cR[1] - 3]], sides: 12, rings: 1, jitter: 0, stagger: false, cap: false, up0: [1, 0, 0], skin: sh });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.06);
  // gold studs: big domes on the outer front, outer side and back (the art shows two from the side, one from the front and one from the back), small rivets round the inner side
  S.part('studs', { mat: MAT.bell, grp: 'gold', dens: 3, bone: 'shin_L' }); i0 = S.T.length;
  const ym = (cy0 + cy1) / 2;
  for (const [a, r] of [[0.42, 5.6], [1.35, 5.6], [2.55, 5.6], [-0.3, 1.9], [-0.62, 1.9], [-0.95, 1.9], [-1.3, 1.9], [-1.65, 1.9], [-2.0, 1.9], [1.88, 1.9], [0.9, 1.9]]) {
    const n = V(Math.sin(a) / cR[0], 0, Math.cos(a) / cR[1]).normalize(), c = V(cxx + (cR[0] + 0.8) * Math.sin(a), ym, cz + (cR[1] + 0.8) * Math.cos(a));
    const at = h => [c.x + n.x * h, c.y, c.z + n.z * h];
    loft(S, { spine: [at(-1), at(r * 0.45), at(r * 0.8), at(r * 0.95)], radius: [r, r * 0.9, r * 0.6, r * 0.2], sides: r > 3 ? 10 : 6, rings: 3, jitter: 0, stagger: false, skin: sh, cap: 'end' }); }
  if (S.hi) S.subdivide(i0, S.sub * 0.6, 0.0);
}
function skirt(S, P) {
  const k = P.skirt, zc = P.body.zc;
  S.part('underskirt', { mat: MAT.skirt, grp: 'skirt', dens: 1.6, bone: 'hips' }); const i0 = S.T.length;
  // s: 0 = centre front .. 1 = centre back; built for her left, mirrored. Points at the centre front and back.
  const cr = []; const N = 14; for (let i = 0; i <= N; i++) cr.push({ s: i / N, off: i % 2 ? -1 : 1, drop: i % 2 ? -14 : 0 });
  const hemY = s => pw([[0, k.hemC], [0.12, k.hemC + 30], [0.3, k.hemS], [0.7, k.hemS - 6], [0.9, k.hemB + 18], [1, k.hemB]])(s);
  fan(S, { top: s => V(k.R[0] * Math.sin(s * PI), k.top, zc + k.Rz[0] * Math.cos(s * PI)), hem: s => V(k.R[1] * Math.sin(s * PI), hemY(s), zc + k.Rz[1] * Math.cos(s * PI)),
    out: s => V(Math.sin(s * PI), 0, Math.cos(s * PI)), creases: splitFaces(cr, 2, 0, true), depth: 10, tall: 0.25, ridgePanels: true, rows: [0, 0.11, 0.22, 0.33, 0.44, 0.54, 0.64, 0.73, 0.82, 0.91, 1], sub: S.sub,
    skin: (s, v) => mixSk([[[['hips', 1]], 1 - v * 0.85], [[[s < 0.5 ? 'skirt_F' : 'skirt_B', 1]], v * 0.35], [[['thigh_L', 1]], v * 0.5]]), f: { hemW: 10, trimW: 1.4 } });
  S.lining(i0, 0.5, { grp: 'lining', dens: 0.6 });
}
function armAndHand(S, P) {
  const A = P.arm;
  S.part('sleeve', { mat: MAT.sleeve, grp: 'sleeve', dens: 1.6, bone: 'upperArm_L' }); let i0 = S.T.length;
  const sh = A.sh, el = A.el, wr = A.wr;
  loft(S, { spine: [[sh[0] - 14, sh[1] + 6, sh[2]], sh, [lerp(sh[0], el[0], 0.5), lerp(sh[1], el[1], 0.5), lerp(sh[2], el[2], 0.5)], el, [lerp(el[0], wr[0], 0.5), lerp(el[1], wr[1], 0.5), lerp(el[2], wr[2], 0.5)], [lerp(el[0], wr[0], 0.85), lerp(el[1], wr[1], 0.85), lerp(el[2], wr[2], 0.85)]],
    radius: [A.r0 + 2, A.r0, A.r0 - 1, A.r1 + 1, A.r1 + 1, A.r1 + 2], sides: 16, rings: 16, jitter: 0.04, seed: 41, cap: 'start', up0: [0, 0, 1],
    skin: t => mixSk([[[['upperArm_L', 1]], 1 - sst(0.4, 0.62, t)], [[['lowerArm_L', 1]], sst(0.4, 0.62, t)]]) });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.3);
  // the cuff: a wide turned-back band at the wrist with a stud
  S.part('cuff', { mat: MAT.sleeve, grp: 'cuff', dens: 2.2, bone: 'lowerArm_L' }); i0 = S.T.length;
  const d = V(wr[0] - el[0], wr[1] - el[1], wr[2] - el[2]).normalize(), c0 = V(...wr).addScaledVector(d, -A.cuffL - 2), c1 = V(...wr).addScaledVector(d, 3);
  loft(S, { spine: [c0.toArray(), c0.clone().lerp(c1, 0.5).toArray(), c1.toArray()], radius: [A.cuffR - 1, A.cuffR, A.cuffR + 1.5], sides: 10, rings: 2, jitter: 0.03, seed: 43, cap: false, stagger: false, up0: [0, 0, 1], skin: one('lowerArm_L') });
  loft(S, { spine: [c1.toArray(), c1.clone().addScaledVector(d, -4).toArray()], radius: [A.cuffR - 1, A.cuffR - 3], sides: 10, rings: 1, jitter: 0, stagger: false, cap: false, up0: [0, 0, 1], skin: one('lowerArm_L'), f: { inside: c1.clone().addScaledVector(d, 50) } });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.25);
  S.part('cuffStud', { mat: MAT.bell, grp: 'gold', dens: 3, bone: 'lowerArm_L' }); i0 = S.T.length;
  { const m = c0.clone().lerp(c1, 0.5), n = V(1, 0, 0.35).normalize(), c = m.clone().addScaledVector(n, A.cuffR + 0.5); loft(S, { spine: [c.toArray(), c.clone().addScaledVector(n, 3).toArray(), c.clone().addScaledVector(n, 4).toArray()], radius: [3.4, 3, 1], sides: 8, rings: 2, jitter: 0, stagger: false, skin: one('lowerArm_L') }); }
  hand(S, P);
}
// The hand, her left. The art: relaxed, open, hanging down and a little out; the palm faces her thigh, the back of the hand faces out,
// the thumb is at the front and hangs apart from the fingers. Frame: d = down the hand, w = across the knuckles (toward the thumb), n = out of the back of the hand.
export function handFrame(P) {
  // d: down the hand, leaning out from the wrist; n: out of the back of the hand, turned toward the front (roll); w: across the knuckles, toward the thumb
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
  // the wrist and the palm: a flattened block from inside the cuff to the knuckles, widening; the heel of the thumb bulges on the palm side
  loft(S, { spine: [at(-10, 1.5, 0).toArray(), at(0, 2, 0).toArray(), at(9, 3, 0.4).toArray(), at(18, 3, 0.8).toArray(), at(25, 2.5, 0.6).toArray(), at(30, 2, 0.2).toArray()],
    radius: [[6.4, 10], [6.4, 11], [6.6, 14.5], [6.3, 16.8], [5.8, 17.6], [4.9, 17.6]], sides: 12, rings: 7, jitter: 0.012, seed: 51, cap: 'start', up0: n.toArray(), skin: hs, f: { e: [0.2, 0.2, 0.2] } });
  // four fingers: the index nearest the thumb .. the little finger. Three joints each, relaxed: a little curled toward the palm, a little fanned
  const F = [[12.6, 31, 4.2, 0.13, 0.02], [4, 35, 4.3, 0.15, -0.04], [-4.4, 33, 4.1, 0.18, -0.1], [-12, 26.5, 3.6, 0.22, -0.18]];
  F.forEach(([off, len, r, curl, fanA], fi) => {
    const base = at(28.5, off, -0.2), dir = d.clone().multiplyScalar(Math.cos(fanA)).addScaledVector(w, Math.sin(fanA)).normalize();
    const pts = [base.clone().addScaledVector(dir, -5)], seg = [0.44, 0.31, 0.25].map(k => k * len * s); let p = base.clone(), dd = dir.clone(); pts.push(p.clone());
    seg.forEach((L, k) => { dd.addScaledVector(n, -curl * (1 + k * 0.5)).normalize(); p = p.clone().addScaledVector(dd, k === 2 ? L * 0.85 : L); pts.push(p.clone()); });
    const rad = [r + 0.3, r + 0.4, r * 0.95, r * 0.88, r * 0.72];   // knuckles a touch wider, narrowing to the tip
    loft(S, { spine: pts.map(q => q.toArray()), radius: rad.map(x => [x * 0.86, x]), sides: 10, rings: 12, jitter: 0.008, seed: 60 + fi, up0: n.toArray(), cap: true, skin: hs, f: { e: [0.15, 0.15, 0.15], finger: fi } });
  });
  // the thumb: from the heel of the hand on the palm side, out and down, apart from the fingers
  const tb = [at(0, 8, -4.5), at(8, 15.5, -5), at(15.5, 22.5, -5.2), at(23, 28, -5), at(30, 31.5, -4.6), at(35, 33, -4.2)];
  loft(S, { spine: tb.map(q => q.toArray()), radius: [[6.5, 8.5], [6, 7.2], [4.8, 5.6], [4.3, 4.8], [3.9, 4.2], [2.8, 3]], sides: 10, rings: 10, jitter: 0.008, seed: 70, up0: n.toArray(), cap: true, skin: hs, f: { e: [0.15, 0.15, 0.15], finger: 4 } });
  if (S.hi) S.subdivide(i0, S.sub * 0.4, 0.03);
}

// ------------------------------------------------------------------ the whole figure
// opt: { hi: false | true, sub: size of the small triangles (detailed model), chin: build the cut-scene lower face, P: numbers, only: [part names] }
export function buildKore(opt = {}) {
  const P = opt.P || params(), sub = opt.hi ? (opt.sub || 4.5) : 0;
  const S = new Soup({ hi: !!opt.hi, sub }); S.P = P;
  const want = n => !opt.only || opt.only.includes(n);
  let i0 = S.T.length;
  // her left half, then the mirror
  if (want('horn')) horn(S, P);
  if (want('drape')) drape(S, P);
  if (want('cowl')) cowl(S, P);
  if (want('band')) band(S, P);
  if (want('tiers')) P.tiers.forEach((T, i) => tier(S, P, i));
  // (the v3 collar is gone: the cowl's edges meet at the brooch, as in the art)
  if (want('arm')) armAndHand(S, P);
  if (want('legs')) legsAndBoots(S, P);
  if (want('skirt')) skirt(S, P);
  if (want('tunic')) tunic(S, P);
  S.mirrorX(i0);
  // the parts on the centre line
  if (want('cap')) cap(S, P);
  if (want('face')) faceAndInside(S, P, opt.chin !== false);
  if (want('belt')) { belt(S, P); chainAndBells(S, P); }
  if (want('brooch')) brooch(S, P);
  return S;
}

// ------------------------------------------------------------------ the painter's first pass: one flat tone per facet. t = how light (0..1 along the ramp), w = how warm (0 plum .. 1 orange).
export function tone(f, N, c, i) {
  if (f.sn) N = f.sn;
  const ji = hash(i * 1.37, c.x * 0.11, c.y * 0.07) - 0.5, up = N.y, part = f.part || '';
  const pc = part.charCodeAt(part.length - 1) + (f.side === 'R' ? 17 : 0);
  // one tone per game triangle (the art's even triangle facets), a little per face; the detailed model's tiny facets inherit their game triangle's tone
  const jt = hash((f.col ?? 0) * 7.13 + (f.ci ?? 0) * 1.71, (f.row ?? 0) * 5.7 + (f.lt ?? 0) * 2.31, pc * 0.37 + 0.5) - 0.5;
  const tk = f.triK ?? 0.85, j = f.col == null ? ji : (hash(f.col * 7.13, pc, 1.7) - 0.5) * (1.2 - tk) + jt * tk;
  let t = 0.5, w = 0;
  const micro = (k = 1.1) => { if (!f.micro) return; const d = N.x * 0.45 + N.y * 0.7 + N.z * 0.3 - (f.qn.x * 0.45 + f.qn.y * 0.7 + f.qn.z * 0.3), jm = hash(f.mi * 0.73, (f.col || 0) * 1.9, (f.row || 0) * 3.1) - 0.5; t += k * d + jm * 0.03 + (f.ridge ? 0.16 : 0); w += jm * 0.25 + (f.ridge ? 0.2 : 0); };
  const key = 0.04 * N.z; // the art's light comes from above, a little from the front (its back view is as bright as its front)
  switch (f.mat) {
    case MAT.horn: t = 0.50 + 0.30 * up + 0.10 * N.z + j * 0.34; w = sst(0.35, 0.95, -up) * 0.9 + j * 0.2; if (part === 'cap') t -= 0.05; micro(0.5); break;
    case MAT.cloth: case MAT.tunic: case MAT.skirt:
      t = 0.50 + 0.14 * up + key + j * 0.26 + (f.pleat > 0 ? 0.08 : f.pleat < 0 ? -0.10 : 0.08) + (f.panel ? 0.04 : 0);
      w = 0.3 + sst(0.3, 1, -up) * 0.4 + j * 0.5 + (f.pleat < 0 ? -0.15 : 0.0);
      micro(0.08); break;   // the tiny facets barely show: the game triangles carry the art's even facets
    case MAT.bell: t = 0.5 + 0.34 * up + 0.2 * N.z + j * 0.06; if (part === 'bellRim') t += 0.12; micro(0.5); break;
    case MAT.skin:
      if (part === 'faceShadow') { t = 0.08 + 0.62 * (1 - sst(616, 664, c.y)) * (0.5 + 0.5 * N.z) + 0.1 * pos(-up) + j * 0.03; micro(0.3); break; }   // the game's chin: lit a little at the chin, sinking into the veil's shadow above
      if (part === 'hand') { t = 0.40 + 0.22 * up + 0.30 * Math.abs(N.z) + j * 0.03; w = 0.5 + j * 0.2; micro(0.05); break; }   // lit from front and back alike, as the art's two views are
      t = 0.42 + 0.22 * up + 0.34 * N.z + j * 0.04 + (part === 'face' ? -0.25 * sst(0.55, 0.95, Math.abs(N.x)) : 0); micro(0.6); break;
    case MAT.band: t = 0.52 + 0.14 * up + j * 0.14; micro(0.5); break;
    case MAT.lip: t = 0.55 + 0.3 * up + 0.1 * N.z; break;
    case MAT.dark: t = part === 'bellSlot' || part === 'hipBellMouth' ? 0.02 : 0.2 + j * 0.3 + 0.2 * up; break;
    case MAT.gem: t = 0.45 + 0.35 * N.z + 0.25 * up + j * 0.3; break;
    case MAT.boot: // big facets with strong light and dark between them; the tops of things catch the light
      t = 0.42 + 0.40 * up + 0.14 * N.z - 0.06 * N.x + j * 0.44 - (part === 'boot' ? 0.16 * sst(40, 75, c.y) : 0) + (part === 'sole' ? (up > 0.7 ? 0.05 : -0.2) : 0); w = 0.4 + j * 0.4 + 0.3 * sst(0.1, 0.9, up); micro(0.08); break;
    case MAT.leg: // bare legs: lit on the shin's front, sinking into the skirt's shadow above (the art)
      t = 0.3 + 0.35 * (1 - sst(150, 230, c.y)) + 0.25 * N.z + j * 0.2; w = 0.5 + j * 0.3; micro(0.5); break;
    case MAT.leather: case MAT.sleeve:
      t = 0.5 + 0.22 * up + 0.12 * N.z + j * 0.22; w = 0.4 + j * 0.4 + 0.3 * sst(0.2, 1, -up); micro(0.5); break;
  }
  return [clamp(t, 0.02, 0.98), clamp(w, 0, 1)];
}
