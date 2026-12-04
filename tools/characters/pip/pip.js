// Pip, the fox mapmaker and leader: the whole figure, part by part, as faceted pieces (Kore v4's and Io v1's method, through the shared kit).
// Every number was read off assets/2d/turnarounds/Pip-Turnaround.png: x = column - 366 (front view), y = 847 - row, z = 868 - column (side view),
// x = 1405 - column (back view). One model pixel is one sheet pixel, as for Kore and Io, so he stands at his own height.
// The fur is painted from the art facet by facet: each facet of the head takes the art's own colour block (orange, cream or dark brown)
// from the view it faces most squarely (out/furmap.json, written by furmap.py). His face is shown: real eyes, brows, nose and mouth.
import * as THREE from 'three';
import { Soup, V, lerp, clamp, sst, hash, pw, loft, fan, facetUV, mixSk, splitFaces, freshChart } from '../kit/kit.js';
// material numbers as the kit's shader knows them (0, 8 = cloth with hem glow, gold trim and the art's gold motifs; >= 10 = mottled plain; 2, 6 = clean)
export const MAT = { cloth: 0, gold: 2, eye: 6, tunic: 8, leather: 10, gem: 11, cuff: 12, leg: 13, boot: 14, fur: 20, glove: 16, paper: 18, bag: 21 };   // 20 fur and 21 the satchel's soft leather: painted clean (the kit leaves 20 and up without the small-triangle mottle)
export const SHEET = { CX: { front: 366, side: 868, back: 1405 }, ground: 847, W: 1774, H: 887, motif: /^(capelet|coatSkirt|coat$|scabbard)/, spray: /^$/ };
const PI = Math.PI;
const pos = x => Math.max(0, x);
const one = b => () => [[b, 1]];
let FUR = null;
// the art's fur colours, read once before the first build
export async function prepare(dir) { FUR = await (await fetch(dir + 'out/furmap.json', { cache: 'no-store' })).json(); }

// ------------------------------------------------------------------ the numbers
export const P0 = {
  skull: [[640, 14, 28, 28], [650, 12, 44, 42], [664, 8, 64, 52], [680, 5, 75, 56], [696, 2, 71, 58], [714, 0, 64, 56], [732, -4, 58, 52], [748, -8, 46, 44], [760, -10, 28, 30], [766, -10, 6, 8]],
  muzzle: [[0, 664, 22, 34, 26], [0, 669, 48, 29, 23], [0, 672, 76, 22, 19], [0, 675, 96, 14, 15], [0, 677, 106, 6, 8]],
  eye: { x: 31, y: 693, r: 16, rx: 22, iris: 12.2, pupil: 7, pupilW: 0.6, top: 0.72, bot: 0.92, tilt: 0.16 },   // v4: almond and hooded (v3 was round: r 16, rx 21)
  ear: { base: [63, 752, -20], tip: [68, 837, -27], w: 34, d: 12 },
  cape: { n: 'A', b: 'cape', zc: -2, Rx: 152, Rzb: 98, Rzf: 74, op: 3.02, opT: 2.98, top: [600, 64, 52], pw: 34, dp: 8, zig: 0.1, hemW: 16, fl: 6, arm: 0.8,
    hem: [[0, 478], [0.5, 488], [1.2, 502], [PI / 2, 510], [2.0, 516], [2.4, 528], [2.8, 548], [3.02, 560]] },
  coat: { n: 'B', b: 'coat', zc: 16, Rx: 122, Rzb: 98, Rzf: 100, op: 3.15, opT: 3.16, ph0: 0.12, top: [446, 82, 74], pw: 34, dp: 10, zig: 0.16, hemW: 20, fl: 10, fb: 3, long: 1,
    hem: [[0, 168], [0.6, 192], [1.2, 228], [PI / 2, 242], [2.0, 255], [2.25, 272], [2.45, 310], [3.1, 316]] },
  torso: [[612, 4, 30, 30], [585, 8, 62, 56], [550, 10, 74, 66], [510, 12, 77, 70], [470, 13, 76, 72], [440, 14, 80, 74]],
  arm: { sh: [88, 540, 8], el: [144, 462, 14], wr: [194, 399, 14], r0: 24, r1: 21, r2: 16 },
  hand: { len: 1.22, wid: 1.2, tilt: -0.2, roll: 0.6 },
  leg: { hip: [58, 440, 12], knee: [70, 245, 15], ank: [72, 110, 10], r: [[38, 46], [34, 42], [33, 38]] },
  boot: { x: 72, z: 8, cuffY: [124, 174], cuffR: [43, 49], yaw: 0.28, k: 1.17 },
  tail: { sp: [[-2, 392, -44], [-20, 372, -80], [-50, 338, -116], [-82, 292, -140], [-104, 240, -150], [-118, 190, -146], [-131, 140, -130]], r: [14, 34, 56, 66, 58, 34, 2], white: 0.56 },
  satchel: { c: [-108, 352, 50], w: 86, h: 92, d: 42, yaw: 0.6 },
  sword: { pommel: [55, 486, 78], guard: [64, 424, 78], tip: [90, 250, 84] },
  brooch: { c: [5, 568, 78], r: 21 },
  body: { zc: 14, hipY: 440 },
};
export function params(over) { const P = JSON.parse(JSON.stringify(P0)); const deep = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k]) deep(a[k], b[k]); else a[k] = b[k]; } }; if (over) deep(P, over); return P; }

// ------------------------------------------------------------------ the skeleton (as drawn). Positions in px.
export function skeleton(P) {
  const A = P.arm, L = P.leg, zc = P.body.zc, t = P.tail.sp, hf = handFrame(P);
  const at = (a, b, c) => hf.wr.clone().addScaledVector(hf.d, a * P.hand.len).addScaledVector(hf.w, b * P.hand.wid).addScaledVector(hf.n, c).toArray();
  const B = [
    ['Pip', null, [0, 0, 0]], ['hips', 'Pip', [0, P.body.hipY, zc]], ['spine', 'hips', [0, 500, zc]], ['chest', 'spine', [0, 560, zc]], ['neck', 'chest', [0, 615, 10]], ['head', 'neck', [0, 668, 8]],
    ['ear_L', 'head', P.ear.base], ['earTip_L', 'ear_L', [P.ear.base[0] + 3, 795, P.ear.base[2] - 3]],
    ['shoulder_L', 'chest', [30, 575, zc]], ['upperArm_L', 'shoulder_L', A.sh], ['lowerArm_L', 'upperArm_L', A.el], ['hand_L', 'lowerArm_L', A.wr],
    ['fingers_L', 'hand_L', at(28.5, 0, 0)], ['fingersTip_L', 'fingers_L', at(42, 0, -1)], ['thumb_L', 'hand_L', at(4, 9, -4.5)], ['grip_L', 'hand_L', at(22, 2, -10)],
    ['thigh_L', 'hips', L.hip], ['shin_L', 'thigh_L', L.knee], ['foot_L', 'shin_L', L.ank],
    ['belt', 'hips', [0, 444, 100]], ['satchel', 'hips', P.satchel.c], ['sword', 'hips', P.swordAt ? P.swordAt.guard : P.sword.guard], ['blade', 'hips', P.swordAt ? P.swordAt.grip : P.sword.guard],
    ['tail1', 'hips', t[0]], ['tail2', 'tail1', t[2]], ['tail3', 'tail2', t[3]], ['tail4', 'tail3', t[5]],
    ['capeBack', 'chest', [0, 600, -56]], ['capeSide_L', 'chest', [64, 600, 0]], ['capeFront_L', 'chest', [26, 600, 50]],
    ['coatBack', 'hips', [0, 446, -56]], ['coatSide_L', 'hips', [82, 446, 18]], ['coatFront_L', 'hips', [33, 446, 80]],
  ];
  const out = []; for (const [n, p, at_] of B) { out.push({ n, p, at: at_ }); if (/_L$/.test(n)) out.push({ n: n.replace(/_L$/, '_R'), p: p && /_L$/.test(p) ? p.replace(/_L$/, '_R') : p, at: [-at_[0], at_[1], at_[2]] }); }
  return out;
}
function flipFrom(S, i0) { for (let i = i0; i < S.T.length; i++) { const t = S.T[i]; t.v = [t.v[0], t.v[2], t.v[1]]; if (t.f.e) t.f.e = [t.f.e[0], t.f.e[2], t.f.e[1]]; } }
const triN = (a, b, c) => V().subVectors(b, a).cross(V().subVectors(c, a));

// ------------------------------------------------------------------ helpers: rays onto a surface, the art's fur colour of a facet, spikes
// the nearest hit of a ray on a list of triangles (each [A, B, C] as vectors) -> { p, n } or null
function ray(tris, o, d) {
  let best = null, bt = 1e9; const e1 = V(), e2 = V(), pv = V(), tv = V(), qv = V();
  for (const [A, B, C] of tris) {
    e1.subVectors(B, A); e2.subVectors(C, A); pv.crossVectors(d, e2); const det = e1.dot(pv); if (Math.abs(det) < 1e-9) continue;
    const inv = 1 / det; tv.subVectors(o, A); const u = tv.dot(pv) * inv; if (u < 0 || u > 1) continue; qv.crossVectors(tv, e1); const v = d.dot(qv) * inv; if (v < 0 || u + v > 1) continue;
    const t = e2.dot(qv) * inv; if (t > 0 && t < bt) { bt = t; best = { p: o.clone().addScaledVector(d, t), n: triN(A, B, C).normalize() }; }
  }
  if (best && best.n.dot(d) > 0) best.n.negate(); return best;
}
const snap = S => S.T.map(t => t.v.map(v => v.p.clone()));
// the art's label at a facet: 1 orange, 2 cream, 3 dark brown (0 = not fur there)
function furAt(c, n) {
  if (!FUR) return 1; const ax = Math.abs(n.x), az = Math.abs(n.z);
  const view = az >= ax ? (n.z >= 0 ? 'front' : 'back') : 'side', u = view === 'front' ? c.x : view === 'back' ? -c.x : -c.z;
  const g = FUR.views[view], cnt = [0, 0, 0, 0];
  // his right side is read from his left in the front and back views (the face is drawn symmetric); the side view shows his left side
  const uu = view === 'side' ? u : view === 'front' ? Math.abs(c.x) : -Math.abs(c.x);
  for (let dy = -2; dy <= 2; dy++) for (let du = -2; du <= 2; du++) { const r = Math.round(c.y) + dy - FUR.y0, kk = Math.round(uu) + du - FUR.u0;
    if (r < 0 || r >= FUR.h || kk < 0 || kk >= FUR.w) continue; cnt[+g[r][kk]]++; }
  return cnt;
}
// paint every facet from i0 on with the art's fur colour block it sits in; allow = labels that part may take, in order of preference when the art says none
function paintFur(S, i0, allow = [1, 2], o = {}) {
  const names = { 1: 'fur', 2: 'furWhite', 3: 'furDark' };
  for (let i = i0; i < S.T.length; i++) {
    const t = S.T[i], [a, b, c] = t.v.map(v => v.p), ctr = V().add(a).add(b).add(c).multiplyScalar(1 / 3), N = triN(a, b, c).normalize();
    let lab = allow[0];
    const forced = o.rule ? o.rule(ctr, N) : null;
    if (forced != null) lab = forced;
    else { const cnt = furAt(ctr, N); let bestN = -1; for (const k of allow) if (cnt[k] > bestN) { bestN = cnt[k]; lab = k; } if (bestN <= 0) lab = allow[0]; }
    t.f.grp = names[lab]; t.f.furLab = lab;
  }
}
// a blade of fur: a three-sided spike from a base on the surface. at: base centre, dir: where it points, n: the surface's outward normal there
function spike(S, at, dir, len, w, n, f = {}, sk) {
  // the blade is broad across N (the way it faces); a blade pointing straight out of the surface faces the front instead
  const D = V(...dir).normalize(); let N = (n ? V(...n) : D.clone()).normalize(); if (Math.abs(N.dot(D)) > 0.8) N = Math.abs(D.z) > 0.8 ? V(0, 1, 0) : V(0, 0.15, 1).normalize();
  const side = V().crossVectors(D, N).normalize();
  const up = V().crossVectors(side, D).normalize(), c = V(...at), apex = c.clone().addScaledVector(D, len);
  const s = sk || one('head'), q = p => ({ p, sk: s() });
  const b0 = q(c.clone().addScaledVector(side, w).addScaledVector(up, w * 0.25)), b1 = q(c.clone().addScaledVector(side, -w).addScaledVector(up, w * 0.25)), b2 = q(c.clone().addScaledVector(up, -w * 0.7).addScaledVector(D, -w * 0.2));
  const ap = q(apex), ins = c.clone().addScaledVector(D, len * 0.25);
  S.tri(b0, b1, ap, { inside: ins, ...f }); S.tri(b1, b2, ap, { inside: ins, ...f }); S.tri(b2, b0, ap, { inside: ins, ...f });
}

// ------------------------------------------------------------------ the head: skull and muzzle (one piece each), then everything placed on them
function headCore(S, P) {
  S.part('skull', { mat: MAT.fur, grp: 'fur', dens: 2.6, bone: 'head' }); let i0 = S.T.length;
  const K = P.skull;
  loft(S, { spine: K.map(k => [0, k[0], k[1]]), radius: K.map(k => [k[2], k[3]]), sides: 14, rings: 10, jitter: 0.07, seed: 301, cap: 'end', up0: [1, 0, 0], skin: t => t < 0.12 ? mixSk([[[['neck', 1]], 0.5], [[['head', 1]], 0.5]]) : [['head', 1]] });
  S.part('muzzle', { mat: MAT.fur, grp: 'furWhite', dens: 3, bone: 'head' }); const muz0 = S.T.length;
  const M = P.muzzle;
  loft(S, { spine: M.map(m => [m[0], m[1], m[2]]), radius: M.map(m => [m[3], m[4]]), sides: 10, rings: 8, jitter: 0.05, seed: 303, cap: 'end', up0: [1, 0, 0], skin: one('head') });
  const core = snap({ T: S.T.slice(i0) });
  paintFur(S, i0, [1, 2], { rule: (c, n) => (c.y > 745 ? 1 : c.y < 675 && c.z > 12 && n.z > 0.2 ? 2 : null) });   // the lower face, seen from the front, is cream right across (the art's front view)   // above the brow the skull is orange (the ears hide it in the front view)
  // the muzzle as the art paints it: an orange bridge along its top down to the nose, cream on its sides and underneath
  for (let i = muz0; i < S.T.length; i++) { const t = S.T[i], [a, b, c] = t.v.map(v => v.p), n = triN(a, b, c).normalize(), y = (a.y + b.y + c.y) / 3;
    const top = n.y > 0.42 && y > 676, lab = top ? 1 : 2; t.f.grp = lab === 1 ? 'fur' : 'furWhite'; t.f.furLab = lab; }
  if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.25);
  return core;
}
// her face's features on his left (mirrored): the eye (white, iris, pupil, highlight, upper lid), the brow, the cheek and back fur, the ear
function headLeft(S, P, core) {
  const E = P.eye, hitF = (x, y) => ray(core, V(x, y, 400), V(0, 0, -1)), hs = one('head');
  // the eye: a shallow dome on the face, the layers stacked a hair apart
  const h0 = hitF(E.x, E.y), C = h0.p, nE = h0.n.clone().multiplyScalar(0.25).add(V(0.25, 0.04, 1).normalize().multiplyScalar(0.75)).normalize();
  const ax = V().crossVectors(V(0, 1, 0), nE).normalize(), ay = V().crossVectors(nE, ax).normalize();
  // every point of the eye is dropped onto the face along the eye's facing and lifted a hair, so the eye lies on the facets like paint
  const dome = (u, v, lift) => { const q = C.clone().addScaledVector(ax, u).addScaledVector(ay, v);
    // dropped along the eye's facing; where that ray slips through a seam between skull and muzzle, dropped straight back instead, then the plane itself
    const h = ray(core, q.clone().addScaledVector(nE, 40), nE.clone().negate()) || ray(core, V(q.x, q.y, 400), V(0, 0, -1));
    return (h ? h.p : q).addScaledVector(nE, 2.2 + lift); };
  // v4: an almond eye, not a circle: the outer corner pointed and tilted up, the upper lid lowered over the iris (a fox's
  // calm, sly look), the lower lid a gentle curve. Every inner layer is kept inside this outline, so the lid cuts the iris.
  const TILT = E.tilt || 0, edge = (u) => { const x = u / E.rx, out = Math.max(0, x), inn = Math.max(0, -x), s = Math.sqrt(Math.max(0, 1 - x * x));
    return { top: E.r * (E.top || 1) * (1 - 0.5 * out * out) * (1 - 0.15 * inn * inn) * s + TILT * u,
             bot: -E.r * (E.bot || 1) * (1 - 0.3 * out * out) * s + TILT * u }; };
  const keep = (u, v, m) => { u = Math.max(-E.rx + m, Math.min(E.rx - m, u)); const e = edge(u); return [u, Math.max(e.bot + m, Math.min(e.top - m, v))]; };
  const at = (part, cu, cv, rx, ry, a, f) => { if (part === 'eyeWhite') { const U = rx * Math.cos(a), e = edge(U); return [f * U, f * (Math.sin(a) >= 0 ? e.top : e.bot)]; }
    return keep(cu + rx * f * Math.cos(a), cv + ry * f * Math.sin(a), part === 'iris' ? 0.6 : 1.4); };
  const disc = (part, grp, cu, cv, rx, ry, lift, n = 18, dens = 8) => { S.part(part, { mat: MAT.eye, grp, dens, bone: 'head' }); const i0 = S.T.length;
    // concentric rings, every point dropped onto the face, so each layer follows the face's folds and the layers never cross
    const M = 4, c0 = part === 'eyeWhite' ? [0, 0] : keep(cu, cv, 0.6), c = { p: dome(c0[0], c0[1], lift + 0.15), sk: hs() };
    const rings = Array.from({ length: M }, (_, m) => Array.from({ length: n }, (_, k) => { const a = k / n * 2 * PI, f = (m + 1) / M, [u, v] = at(part, cu, cv, rx, ry, a, f); return { p: dome(u, v, lift + 0.15 * (1 - f)), sk: hs() }; }));
    for (let k = 0; k < n; k++) S.tri(c, rings[0][k], rings[0][(k + 1) % n], { out: nE, e: [0, 0, 0] });
    for (let m = 1; m < M; m++) for (let k = 0; k < n; k++) { const k1 = (k + 1) % n; S.quad(rings[m - 1][k], rings[m][k], rings[m][k1], rings[m - 1][k1], { out: nE, E: [0, 0, 0, 0] }); }
    facetUV(S, i0, 1); return i0; };
  const i0 = S.T.length;
  disc('eyeWhite', 'eyeWhite', 0, 0, E.rx, E.r, 0, 24);
  disc('iris', 'iris', -1.6, -1.2, E.iris, E.iris * 1.1, 0.5, 20);
  disc('pupil', 'pupil', -1.8, -1.0, E.pupil * E.pupilW, E.pupil * 1.3, 0.9, 14);
  disc('eyeHi', 'eyeHi', 1.4, 2.6, 2.2, 2.3, 1.3, 10);
  // the upper lid: a dark arc along the top of the eye, thick at the outer corner
  S.part('lid', { mat: MAT.eye, grp: 'pupil', dens: 6, bone: 'head' }); let j0 = S.T.length;
  { const n = 14, A0 = 0.05 * PI, A1 = 1.02 * PI, pts = [];
    for (let k = 0; k <= n; k++) { const a = lerp(A0, A1, k / n), th = 1.6 + 1.6 * Math.sin(a * 0.5 + 0.2) * (1 - k / n * 0.6);
      const u = E.rx * Math.cos(a), t = edge(u).top; pts.push([{ p: dome((E.rx + th * 0.6) * Math.cos(a), t + th, 1.6), sk: hs() }, { p: dome((E.rx - 1.2) * Math.cos(a), t - 1.4, 1.6), sk: hs() }]); }
    for (let k = 0; k < n; k++) S.quad(pts[k][0], pts[k + 1][0], pts[k + 1][1], pts[k][1], { out: nE, E: [0, 0, 0, 0] }); facetUV(S, j0, 1); }
  if (S.hi) S.subdivide(i0, S.sub * 0.35, 0);
  // the brow: a thick dark wedge above the eye, lower at the inner end (the art's determined look)
  S.part('brow', { mat: MAT.fur, grp: 'brow', dens: 5, bone: 'head' }); j0 = S.T.length;
  { const B = [[9, 712, 3.2], [20, 715, 4.6], [33, 719, 5], [46, 724, 4.4], [56, 727, 2.2]].map(([x, y, r]) => { const h = hitF(x, y); return { p: h.p.clone().addScaledVector(h.n, 1.5), r, n: h.n }; });
    loft(S, { spine: B.map(b => b.p.toArray()), radius: B.map(b => [b.r * 1.2, b.r * 0.55]), sides: 6, rings: 8, jitter: 0.05, seed: 311, cap: true, up0: [0, 1, 0.3], skin: hs }); facetUV(S, j0); }
  if (S.hi) S.subdivide(j0, S.sub * 0.5, 0.1);
  // the mouth: a dark smile on the muzzle, its end turned up into the cheek
  S.part('mouth', { mat: MAT.eye, grp: 'mouth', dens: 6, bone: 'head' }); j0 = S.T.length;
  { const pts = [[0.5, 657.5], [5, 652.5], [12, 650.5], [20, 651.5], [27, 654.5], [33, 659]].map(([x, y]) => { const h = hitF(x, y); return h.p.clone().addScaledVector(h.n, 0.8); });
    loft(S, { spine: pts.map(p => p.toArray()), radius: [0.9, 1.3, 1.4, 1.4, 1.2, 0.6], sides: 5, rings: 10, jitter: 0, stagger: false, cap: true, up0: [0, 0, 1], skin: hs }); facetUV(S, j0, 1); }
  if (S.hi) S.subdivide(j0, S.sub * 0.4, 0);
  // fur blades: the cheek ruff (out to the sides), the blades under the ear and down the back of the head
  S.part('ruff', { mat: MAT.fur, grp: 'fur', dens: 2.6, bone: 'head' }); j0 = S.T.length;
  const onSide = (y, z) => ray(core, V(300, y, z), V(-1, 0, 0)), onBack = (x, y) => ray(core, V(x, y, -300), V(0, 0, 1));
  // the art's blades lie nearly flat on the head and point outward like petals: the cheek ruff out to the sides, the mane round the back of the head
  for (const [y, z, dir, len, w] of [[664, 12, [0.95, -0.3, -0.05], 26, 24], [684, 4, [0.98, -0.02, -0.2], 28, 24], [710, -4, [0.95, 0.3, -0.25], 28, 20], [736, -14, [0.85, 0.5, -0.2], 26, 18]]) {
    const h = onSide(y, z); if (!h) continue; spike(S, h.p.clone().addScaledVector(h.n, -4).toArray(), dir, len + 4, w, h.n.toArray(), {}, hs); }
  for (const [x, y, dir, len, w] of [[22, 668, [0.18, -0.65, -0.72], 38, 30], [12, 722, [0.1, 0.0, -0.99], 48, 36]]) {
    const h = onBack(x, y); if (!h) continue; spike(S, h.p.clone().addScaledVector(h.n, -4).toArray(), dir, len + 4, w, h.n.toArray(), {}, hs); }
  paintFur(S, j0, [1, 2], { rule: c => (c.y < 662 && c.z > -5 ? 2 : 1) }); facetUV(S, j0);   // the cheek and back blades: orange, cream only low down
  if (S.hi) S.subdivide(j0, S.sub * 0.8, 0.12);
  // the ear: a tall blade, orange behind and dark at the rim, cream inside with white tufts
  const R = P.ear, base = V(...R.base), tip = V(...R.tip), face = V(0.5, 0, 1).normalize(), lat = V(1, 0, -0.5).normalize();
  const es = t => mixSk([[[['ear_L', 1]], 1 - sst(0.35, 0.65, t)], [[['earTip_L', 1]], sst(0.35, 0.65, t)]]);
  S.part('ear', { mat: MAT.fur, grp: 'fur', dens: 2.6, bone: 'ear_L' }); j0 = S.T.length;
  const sp = [0, 0.3, 0.6, 0.85, 1].map(t => base.clone().lerp(tip, t).addScaledVector(face, -4 * Math.sin(t * PI)).toArray());
  loft(S, { spine: [base.clone().addScaledVector(tip.clone().sub(base).normalize(), -14).toArray(), ...sp], radius: [[R.w * 0.9, R.d], [R.w, R.d], [R.w * 0.78, R.d * 0.85], [R.w * 0.48, R.d * 0.6], [R.w * 0.2, R.d * 0.3], [1, 0.8]], sides: 6, rings: 8, jitter: 0.06, seed: 321, cap: 'end', up0: lat.toArray(), skin: es });
  // the art's ear: a dark brown rim round the cream inside and at the tip, orange behind
  paintFur(S, j0, [1, 3], { rule: (c, n) => { const t = (c.y - base.y) / (tip.y - base.y); if (t > 0.8) return 3; return n.z > -0.15 ? 3 : null; } });
  // the inner ear: a cream hollow facing forward, set into the blade
  S.part('earIn', { mat: MAT.fur, grp: 'earIn', dens: 3, bone: 'ear_L' }); let k0 = S.T.length;
  { const wAt = t => t < 0.3 ? lerp(1, 1, t / 0.3) : t < 0.6 ? lerp(1, 0.78, (t - 0.3) / 0.3) : t < 0.85 ? lerp(0.78, 0.48, (t - 0.6) / 0.25) : lerp(0.48, 0.2, (t - 0.85) / 0.15);
    const q = (t, s) => { const k = s * 0.5, p = base.clone().lerp(tip, t).addScaledVector(face, -4 * Math.sin(t * PI)).addScaledVector(lat, k * R.w * wAt(t)).addScaledVector(face, R.d * wAt(t) * Math.sqrt(Math.max(0, 1 - k * k)) * (t < 0.3 ? lerp(0.9, 1, t / 0.3) : 1) + 1.2); return { p, sk: es(t) }; };
    const rows = [0.02, 0.2, 0.38, 0.54, 0.66]; const G = rows.map((t, i) => [-1, -0.5, 0, 0.5, 1].map(s => q(t, s)));
    for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < 4; k++) S.quad(G[i + 1][k], G[i + 1][k + 1], G[i][k + 1], G[i][k], { out: face, E: [0.4, 0.4, 0.4, 0.4] }, (i + k) % 2 === 1);
    const tp = q(0.74, 0); for (let k = 0; k < 4; k++) S.tri(G[rows.length - 1][k], G[rows.length - 1][k + 1], tp, { out: face }); }
  facetUV(S, k0);
  // white tufts in the inner ear's lower half, lying on it and pointing up and in
  S.part('earTuft', { mat: MAT.fur, grp: 'furWhite', dens: 3, bone: 'ear_L' }); k0 = S.T.length;
  for (const [t, s, a, len, w] of [[0.04, 0.55, 0.15, 30, 12], [0.12, 0.2, -0.25, 30, 12], [0.02, -0.25, -0.6, 24, 10], [0.2, 0.55, 0.35, 22, 9], [0.06, -0.6, -0.9, 18, 8]]) {
    const up = tip.clone().sub(base).normalize(), dir = up.clone().multiplyScalar(Math.cos(a)).addScaledVector(lat, Math.sin(a)).addScaledVector(face, 0.25);
    const p = base.clone().lerp(tip, t).addScaledVector(lat, s * R.w * (1 - t) * 0.7).addScaledVector(face, R.d * 0.75 + 2); spike(S, p.toArray(), dir.toArray(), len, w, face.toArray(), {}, () => es(t)); }
  facetUV(S, k0);
  if (S.hi) S.subdivide(j0, S.sub * 0.7, 0.06);
}
// the top of the head: the spiky tuft and the fringe over the brow (on the centre line, not mirrored)
function headTop(S, P, core) {
  S.part('tuft', { mat: MAT.fur, grp: 'fur', dens: 2.6, bone: 'head' }); const j0 = S.T.length;
  const onTop = (x, z) => ray(core, V(x, 900, z), V(0, -1, 0)), hs = one('head');
  for (const [x, z, dir, len, w] of [[4, 10, [0.2, 1, 0.45], 30, 15], [-14, 8, [-0.5, 0.85, 0.4], 22, 13], [22, 4, [0.65, 0.7, 0.3], 24, 13], [10, 34, [0.25, 0.45, 1], 26, 15], [-10, 36, [-0.3, 0.35, 1], 22, 13],
    [30, 26, [0.7, 0.35, 0.7], 24, 12], [-30, 24, [-0.7, 0.4, 0.7], 20, 11], [0, -16, [0, 0.8, -0.6], 22, 14]]) {
    const h = onTop(x, z); if (!h) continue; spike(S, h.p.clone().addScaledVector(h.n, -4).toArray(), dir, len + 4, w, h.n.toArray(), {}, hs); }
  facetUV(S, j0); if (S.hi) S.subdivide(j0, S.sub * 0.8, 0.12);
  // the nose: a black faceted button on the muzzle's tip
  S.part('nose', { mat: MAT.eye, grp: 'nose', dens: 5, bone: 'head' }); const n0 = S.T.length;
  const tipZ = P.muzzle[P.muzzle.length - 1][2] + P.muzzle[P.muzzle.length - 1][3] * 0.0;
  loft(S, { spine: [[-13, 676, tipZ - 4], [-7, 677, tipZ], [0, 677.5, tipZ + 2], [7, 677, tipZ], [13, 676, tipZ - 4]], radius: [[3.2, 3.2], [7, 7], [8, 8], [7, 7], [3.2, 3.2]], sides: 7, rings: 6, jitter: 0.05, seed: 331, cap: true, up0: [0, 1, 0], skin: hs });
  facetUV(S, n0); if (S.hi) S.subdivide(n0, S.sub * 0.4, 0.05);
  // the line from the nose down to the mouth
  S.part('philtrum', { mat: MAT.eye, grp: 'mouth', dens: 6, bone: 'head' }); const p0 = S.T.length;
  { const a = ray(core, V(0, 667, 400), V(0, 0, -1)), b = ray(core, V(0, 657, 400), V(0, 0, -1));
    if (a && b) loft(S, { spine: [a.p.clone().addScaledVector(a.n, 0.8).toArray(), b.p.clone().addScaledVector(b.n, 0.8).toArray()], radius: [1.1, 1.0], sides: 5, rings: 2, jitter: 0, stagger: false, cap: true, skin: hs }); }
  facetUV(S, p0, 1);
}
function neckFur(S, P) {
  S.part('chestFur', { mat: MAT.fur, grp: 'neck', dens: 2.5, bone: 'neck' }); const i0 = S.T.length;
  loft(S, { spine: [[0, 640, 12], [0, 618, 16], [0, 592, 22]], radius: [[18, 18], [20, 19], [20, 20]], sides: 12, rings: 4, jitter: 0.08, seed: 341, cap: false, up0: [1, 0, 0],
    skin: t => mixSk([[[['head', 1]], 1 - sst(0, 0.5, t)], [[['neck', 1]], sst(0, 0.5, t)]]) });
  if (S.hi) S.subdivide(i0, S.sub, 0.3);
}

// ------------------------------------------------------------------ the capelet and the coat's skirt: pleated sheets from the centre back round to the front edge (Io's tiers)
function tierFns(T) {
  const op = T.op, hemY = pw(T.hem);
  const zc = T.zc || 0, hemPt = ph => V(T.Rx * Math.sin(ph), hemY(ph), zc + (ph < PI / 2 ? -T.Rzb * Math.cos(ph) : -T.Rzf * Math.cos(ph)));
  const opT = T.opT ?? op, tph = ph => ph + (opT - op) * sst(PI / 2, op, ph);
  const topPt = ph0 => { const ph = tph(ph0); return V(T.top[1] * Math.sin(ph), T.top[0], zc * 0.5 - T.top[2] * Math.cos(ph) * (ph < PI / 2 ? 1 : 0.92)); };
  return { op, hemPt, topPt, T };
}
function tier(S, P, T, o = {}) {
  const { op, hemPt, topPt } = tierFns(T), ph0 = T.ph0 || 0;
  const pw2 = T.pw * 1.75, zig = (T.zig ?? 0.28) * pw2, c0w = 0.75;
  let len = 0; const M = 300, acc = [0]; for (let k = 1; k <= M; k++) { const a = lerp(ph0, op, k / M), b = lerp(ph0, op, (k - 1) / M); len += hemPt(a).distanceTo(hemPt(b)); acc.push(len); }
  const at = d => { let k = 1; while (k < M && acc[k] < d) k++; return lerp(ph0, op, (k - 1 + clamp((d - acc[k - 1]) / Math.max(1e-6, acc[k] - acc[k - 1]), 0, 1)) / M); };
  const dpAt = ph => T.dp * (1 - 0.4 * sst(PI / 2 + 0.25, op - 0.2, ph));
  const cr = [{ s: ph0, off: 1, depth: dpAt(ph0), line: ph0 > 0 ? 1 : 0 }];
  for (let kk = 0; ; kk++) {
    const dv = (c0w + kk) * pw2, dr = (c0w + kk + 0.5) * pw2;
    if (dv > len - 0.3 * pw2) break; cr.push({ s: at(dv), off: -1, drop: -zig, depth: dpAt(at(dv)) });
    if (dr > len - 0.3 * pw2) break; cr.push({ s: at(dr), off: 1, depth: dpAt(at(dr)) });
  }
  cr.push({ s: op, off: 0, line: 1, depth: dpAt(op) });
  const skin = (ph, v) => {
    const wb = pos(Math.cos(ph)), ws = Math.sin(ph), wf = sst(PI / 2, op, ph), t = wb + ws + wf;
    const sway = [[`${T.b}Back`, wb / t], [`${T.b}Side_L`, ws / t], [`${T.b}Front_L`, wf / t]].filter(e => e[1] > 0.01);
    let base = [['chest', 1]];
    if (T.arm) { const a = Math.exp(-(((ph - PI / 2) / 0.5) ** 2)) * T.arm * sst(0.1, 0.6, v); base = [['chest', 1 - a], ['upperArm_L', a]]; }
    if (T.long) base = [['hips', 1]];
    const k = sst(0.05, 1, v) * (T.long ? 0.9 : 0.7); return mixSk([[base, 1 - k], [sway, k]]);
  };
  const name = o.name || T.b;
  S.part(name, { mat: MAT.cloth, grp: o.grp || T.b, dens: 2, bone: T.long ? 'hips' : 'chest' }); const i0 = S.T.length;
  const rows = T.long ? [0, 0.08, 0.16, 0.24, 0.32, 0.4, 0.48, 0.56, 0.64, 0.72, 0.8, 0.86, 0.91, 0.95, 1] : [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.79, 0.87, 0.94, 1];
  fan(S, { top: topPt, hem: hemPt, out: ph => { const p = hemPt(ph); return V(p.x / T.Rx / T.Rx, 0, (p.z - (T.zc || 0)) / (ph < PI / 2 ? T.Rzb : T.Rzf) / (ph < PI / 2 ? T.Rzb : T.Rzf)).normalize(); }, creases: splitFaces(cr, 2, 0, true), depth: T.dp, tall: 0.3, ridgePanels: true,
    rows, flare: v => T.fl * Math.sin(v * PI) * (1 - 0.3 * v) + (T.fb ?? 4) * sst(0.7, 1, v), sub: S.sub, skin,
    f: { hemW: T.hemW, trimW: 2.2, tier: T.n } });
  S.lining(i0, 0.6, { grp: o.lining || 'capeLining', dens: 1 });
}

// ------------------------------------------------------------------ the hood: a thick teal roll round the neck, open at the throat over the brooch
function hood(S, P) {
  // a folded cowl: a pleated sheet from round the neck down to the capelet's top, open at the throat, with a rolled lip along its top edge
  S.part('hood', { mat: MAT.cloth, grp: 'cape', dens: 2, bone: 'neck' }); let i0 = S.T.length;
  const A0 = 0.62, th = s => lerp(A0, 2 * PI - A0, s), N = 16, cr = []; for (let k = 0; k <= N; k++) cr.push({ s: k / N, off: k === 0 || k === N ? 0 : k % 2 ? 1 : -1, line: k === 0 || k === N ? 1 : 0.5 });
  const f = s => Math.abs(Math.cos(th(s) / 2)) ** 2;   // 1 at the front edges, 0 at the back
  const top = s => V(40 * Math.sin(th(s)), 642 - 22 * f(s), 4 + 40 * Math.cos(th(s))), hem = s => V(72 * Math.sin(th(s)), 594 - 10 * f(s), 2 + 64 * Math.cos(th(s)));
  fan(S, { top, hem, out: s => V(Math.sin(th(s)), 0.5, Math.cos(th(s))).normalize(), creases: cr, depth: 7, tall: 0.6, rows: [0, 0.3, 0.6, 1], sub: S.sub, flare: v => 6 * Math.sin(v * PI),
    skin: (s, v) => mixSk([[[['neck', 1]], 1 - v], [[['chest', 1]], v]]), f: { hemW: 0 } });
  S.lining(i0, 0.6, { grp: 'capeLining', dens: 0.6 });
  i0 = S.T.length; const sp = []; for (let k = 0; k <= 30; k++) { const s = k / 30, p = top(s); p.add(V(Math.sin(th(s)), 0.2, Math.cos(th(s))).multiplyScalar(4)); sp.push(p.toArray()); }
  loft(S, { spine: sp, radius: [7.5], sides: 7, rings: 30, jitter: 0.12, seed: 351, cap: true, up0: [0, 1, 0], skin: one('neck') });
  if (S.hi) S.subdivide(i0, S.sub * 1.1, 0.3);
}
// the brooch: a gold disc with an eight-pointed compass star, holding the capelet shut
function brooch(S, P) {
  const B = P.brooch, c = V(...B.c), n = V(0, 0.12, 1).normalize(), ax = V(1, 0, 0), ay = V().crossVectors(n, ax).normalize(), hs = one('chest');
  S.part('brooch', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'chest' }); const i0 = S.T.length;
  const at = (x, y, z) => c.clone().addScaledVector(ax, x).addScaledVector(ay, y).addScaledVector(n, z);
  const ring = []; for (let k = 0; k <= 24; k++) { const a = k / 24 * 2 * PI; ring.push(at(B.r * 0.86 * Math.cos(a), B.r * 0.86 * Math.sin(a), 1.5).toArray()); }
  loft(S, { spine: ring, radius: [B.r * 0.14], sides: 6, rings: 24, jitter: 0, stagger: false, cap: false, skin: hs, up0: n.toArray() });
  loft(S, { spine: [at(0, 0, -3).toArray(), at(0, 0, 1).toArray()], radius: [B.r * 0.8, B.r * 0.8], sides: 16, rings: 1, jitter: 0, stagger: false, cap: true, skin: hs, up0: [1, 0, 0] });
  // the star: eight points, the long ones on the four quarters, each a low ridge
  for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * PI + PI / 2, L = k % 2 ? B.r * 0.55 : B.r * 0.95, w = k % 2 ? 2.6 : 3.4, d = V(Math.cos(a), Math.sin(a), 0);
    const q = (u, v, h) => ({ p: at(u, v, h), sk: hs() }), tp = q(d.x * L, d.y * L, 2), l = q(-d.y * w, d.x * w, 2.2), r = q(d.y * w, -d.x * w, 2.2), top = q(0, 0, 5);
    S.tri(top, l, tp, { out: n }); S.tri(top, tp, r, { out: n }); }
  // the four little spikes outside the ring
  for (let k = 0; k < 4; k++) { const a = k / 4 * 2 * PI + PI / 2, d = [Math.cos(a), Math.sin(a)]; spike(S, at(d[0] * B.r * 0.95, d[1] * B.r * 0.95, 1).toArray(), ax.clone().multiplyScalar(d[0]).addScaledVector(ay, d[1]).toArray(), 7, 2.5, n.toArray(), {}, hs); }
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.5, 0);
}

// ------------------------------------------------------------------ the coat: the body under the capelet, the teal flap at the front, the belt, the straps
function coat(S, P) {
  S.part('coat', { mat: MAT.tunic, grp: 'coat', dens: 1.6, bone: 'chest' }); let i0 = S.T.length;
  const K = P.torso;
  loft(S, { spine: K.map(k => [0, k[0], k[1]]), radius: K.map(k => [k[2], k[3]]), sides: 20, rings: 12, jitter: 0.04, seed: 361, cap: 'start', up0: [1, 0, 0],
    skin: v => v < 0.4 ? [['chest', 1]] : mixSk([[[['chest', 1]], 1 - sst(0.4, 1, v)], [[['spine', 1]], sst(0.4, 0.8, v) * (1 - sst(0.8, 1, v))], [[['hips', 1]], sst(0.8, 1, v)]]) });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.3);
  // the teal under-flap seen between the coat's front panels, pointed at the bottom
  S.part('flap', { mat: MAT.cloth, grp: 'capeLining', dens: 1.4, bone: 'hips' }); i0 = S.T.length;
  { const cr = []; const N = 6; for (let k = 0; k <= N; k++) cr.push({ s: k / N, off: k % 2 ? -1 : 1, line: k === 0 || k === N ? 1 : undefined });
    fan(S, { top: s => V(lerp(-36, 36, s), 410, 78), hem: s => V(lerp(-30, 30, s), 200 + 70 * Math.abs(s - 0.5) * 2, 76), out: () => V(0, 0, 1), creases: cr, depth: 4, rows: [0, 0.25, 0.5, 0.75, 1], sub: S.sub,
      skin: (s, v) => mixSk([[[['hips', 1]], 1 - v * 0.6], [[[s < 0.5 ? 'thigh_R' : 'thigh_L', 1]], v * 0.6]]), f: { hemW: 0 } }); }
  S.lining(i0, 0.5, { grp: 'capeLining', dens: 0.5 });
}
function beltAndStraps(S, P) {
  const zc = 14, R = 82, Rz = 76, y0 = 432, y1 = 456, n = 28;
  S.part('belt', { mat: MAT.leather, grp: 'belt', dens: 2.4, bone: 'hips' }); let i0 = S.T.length;
  const ring = (y, o) => Array.from({ length: n + 1 }, (_, k) => { const a = -PI + (k / n) * 2 * PI; return { p: V((R + o) * Math.sin(a), y, zc + (Rz + o) * Math.cos(a)), uv: [k / n * 2 * PI * 80, y], sk: [['hips', 1]] }; });
  const A = ring(y1, 1.5), B = ring(y0, 1.5), Ai = ring(y1, -1), Bi = ring(y0, -1);
  for (let k = 0; k < n; k++) { S.quad(A[k], A[k + 1], B[k + 1], B[k], { axis: [0, zc], E: [1, 0.3, 1, 0.3] }); S.quad(A[k], A[k + 1], Ai[k + 1], Ai[k], { out: V(0, 1, 0), E: [0.3, 0, 0.3, 0] }); S.quad(B[k], B[k + 1], Bi[k + 1], Bi[k], { out: V(0, -1, 0), E: [0.3, 0, 0.3, 0] }); }
  if (S.hi) S.subdivide(i0, S.sub, 0.2);
  // the straps: a ribbon laid along points just off the coat; the satchel's over his left shoulder (front and back), the sword's down his back
  const T = P.torso, surf = (x, y, front, lift = 4) => { let k = 1; while (k < T.length - 1 && T[k][0] > y) k++; const a = T[k - 1], b = T[k], t = clamp((a[0] - y) / (a[0] - b[0]), 0, 1);
    const zc_ = lerp(a[1], b[1], t), rx = lerp(a[2], b[2], t) + lift, rz = lerp(a[3], b[3], t) + lift; return V(x, y, zc_ + (front ? 1 : -1) * rz * Math.sqrt(Math.max(0.02, 1 - (x / rx) ** 2))); };
  const ribbon = (pts, w, sk, studs) => { const L = pts.length, Ls = [0]; for (let i = 1; i < L; i++) Ls.push(Ls[i - 1] + pts[i].distanceTo(pts[i - 1]));
    const sides = pts.map((p, i) => { const tg = pts[Math.min(L - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), nn = V(p.x * 0.3, 0, p.z - 16).normalize(), s = V().crossVectors(tg, nn).normalize(); return [p.clone().addScaledVector(s, w / 2), p.clone().addScaledVector(s, -w / 2), nn]; });
    for (let i = 0; i < L - 1; i++) { const [a, b, nn] = sides[i], [c, d] = sides[i + 1]; S.quad({ p: a, uv: [0, Ls[i]], sk: sk(pts[i]) }, { p: b, uv: [w, Ls[i]], sk: sk(pts[i]) }, { p: d, uv: [w, Ls[i + 1]], sk: sk(pts[i + 1]) }, { p: c, uv: [0, Ls[i + 1]], sk: sk(pts[i + 1]) }, { out: nn, E: [0.2, 1, 0.2, 1] }); }
    return sides; };
  const skT = p => p.y > 470 ? [['chest', 1]] : [['hips', 1]];
  S.part('strap', { mat: MAT.leather, grp: 'belt', dens: 2.4, bone: 'chest' }); i0 = S.T.length;
  const front = [], back = [], bald = [];
  for (let k = 0; k <= 12; k++) { const t = k / 12; front.push(surf(lerp(60, -86, t), lerp(560, 398, t), true)); }
  for (let k = 0; k <= 10; k++) { const t = k / 10; back.push(surf(lerp(48, -78, t), lerp(570, 405, t), false)); }
  for (let k = 0; k <= 10; k++) { const t = k / 10; bald.push(surf(lerp(-50, 64, t), lerp(570, 432, t), false, 6)); }
  const f1 = ribbon([surf(62, 600, true, 2), ...front], 15, skT), f2 = ribbon([surf(50, 605, false, 2), ...back], 15, skT), f3 = ribbon(bald, 14, skT);
  facetUV(S, i0);
  if (S.hi) S.subdivide(i0, S.sub, 0.15);
  // the gold: the belt's buckle, studs down the satchel strap
  S.part('beltGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'belt' }); i0 = S.T.length;
  const fz = zc + Rz + 3, frame = (x0, x1, y0b, y1b, th, dz) => {
    const box = (xa, xb, ya, yb) => { const p = [V(xa, yb, fz + dz), V(xb, yb, fz + dz), V(xb, ya, fz + dz), V(xa, ya, fz + dz)], q = p.map(v => v.clone().setZ(fz + dz - 3)); const sk = [['belt', 1]]; const mk = v => ({ p: v, sk });
      S.quad(mk(p[0]), mk(p[1]), mk(p[2]), mk(p[3]), { out: V(0, 0, 1) }); for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; const o = V().addVectors(p[k], p[k1]).multiplyScalar(0.5).sub(V((xa + xb) / 2, (ya + yb) / 2, fz + dz)).setZ(0); S.quad(mk(p[k]), mk(p[k1]), mk(q[k1]), mk(q[k]), { out: o }); } };
    box(x0, x1, y1b - th, y1b); box(x0, x1, y0b, y0b + th); box(x0, x0 + th, y0b, y1b); box(x1 - th, x1, y0b, y1b); };
  frame(-10, 26, 429, 459, 5, 2);
  for (let k = 1; k < 12; k += 2) { const p = front[k]; loft(S, { spine: [p.toArray(), p.clone().add(V(0, 0, 2.2)).toArray()], radius: [2.4, 1.6], sides: 6, rings: 1, jitter: 0, stagger: false, cap: 'end', skin: () => skT(p) }); }
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.6, 0.05);
}

// ------------------------------------------------------------------ the satchel on his right hip, the rolled map sticking out of it
function satchel(S, P) {
  const B = P.satchel, c = V(...B.c), ya = B.yaw, ax = V(Math.cos(ya), 0, Math.sin(ya)), az = V(-Math.sin(ya), 0, Math.cos(ya)), ay = V(0, 1, 0), sk = one('satchel');
  const at = (x, y, z) => c.clone().addScaledVector(ax, x).addScaledVector(ay, y).addScaledVector(az, z);
  // a block with its edges cut off (the art's chunky leather), as eight-sided rings stacked bottom to top; round: how much the bottom corners are rounded
  const block = (w, h, d, bev, cx = 0, cy = 0, cz = 0, f = {}, round = 0) => {
    const ringAt = (y, k, sh = 1) => { const W = w / 2 * sh - k, D = d / 2 - k; return [[-W, -D - k], [W, -D - k], [W + k, -D], [W + k, D], [W, D + k], [-W, D + k], [-W - k, D], [-W - k, -D]].map(([x, z]) => ({ p: at(cx + x, cy + y, cz + z), sk: sk() })); };
    const rs = [ringAt(-h / 2, 0, 1 - round), ringAt(-h / 2 + bev + round * h * 0.2, bev, 1 - round * 0.3), ringAt(h / 2 - bev, bev), ringAt(h / 2, 0)], ctr = at(cx, cy, cz);
    for (let r = 0; r < rs.length - 1; r++) for (let k = 0; k < 8; k++) { const k1 = (k + 1) % 8; S.quad(rs[r + 1][k], rs[r + 1][k1], rs[r][k1], rs[r][k], { inside: ctr, E: [0.6, 0.6, 0.6, 0.6], ...f }); }
    const top = { p: at(cx, cy + h / 2, cz), sk: sk() }, bot = { p: at(cx, cy - h / 2, cz), sk: sk() };
    for (let k = 0; k < 8; k++) { const k1 = (k + 1) % 8; S.tri(top, rs[3][k], rs[3][k1], { inside: ctr, ...f }); S.tri(bot, rs[0][k1], rs[0][k], { inside: ctr, ...f }); } };
  S.part('satchel', { mat: MAT.bag, grp: 'satchel', dens: 2.2, bone: 'satchel' }); let i0 = S.T.length;
  block(B.w, B.h, B.d, 15, 0, 0, 0, {}, 0.22);
  // the flap over the top half, its lower edge rounded; the strap down the front to the buckle; the small pouch beside it on the belt
  block(B.w * 1.02, B.h * 0.55, 7, 3, 0, B.h * 0.23, B.d / 2 + 2, {}, 0.3);
  block(13, B.h * 0.62, 3, 1, -B.w * 0.26, B.h * 0.06, B.d / 2 + 5.5);
  block(13, B.h * 0.4, 3, 1, B.w * 0.3, B.h * 0.17, B.d / 2 + 5.5);
  block(B.w * 0.3, B.h * 0.82, B.d * 0.7, 9, B.w * 0.62, -B.h * 0.05, -B.d * 0.1, {}, 0.25);
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.9, 0.05);
  S.part('satchelGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'satchel' }); i0 = S.T.length;
  for (const [x, y, hw, hh] of [[-B.w * 0.26, -B.h * 0.1, 7, 9], [B.w * 0.3, B.h * 0.0, 5, 6.5]]) { const z = B.d / 2 + 8, fr = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]], th = 1.8;
    for (let k = 0; k < 4; k++) { const a = fr[k], b = fr[(k + 1) % 4]; loft(S, { spine: [at(x + a[0], y + a[1], z).toArray(), at(x + b[0], y + b[1], z).toArray()], radius: [th, th], sides: 4, rings: 1, jitter: 0, stagger: false, cap: true, skin: sk }); }
    loft(S, { spine: [at(x, y - hh, z).toArray(), at(x, y + hh, z).toArray()], radius: [1.3, 1.3], sides: 4, rings: 1, jitter: 0, stagger: false, cap: true, skin: sk }); }
  // the ring the shoulder strap hangs from
  { const rc = at(B.w * 0.36, B.h * 0.5 + 6, 0), sp = []; for (let k = 0; k <= 12; k++) { const a = k / 12 * 2 * PI; sp.push(rc.clone().addScaledVector(ax, 8 * Math.cos(a)).addScaledVector(ay, 8 * Math.sin(a)).toArray()); }
    loft(S, { spine: sp, radius: [1.8], sides: 5, rings: 12, jitter: 0, stagger: false, cap: false, skin: sk, up0: az.toArray() }); }
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.6, 0);
  // the rolled map: a parchment roll leaning out of the satchel's top, its rolled end showing
  S.part('scroll', { mat: MAT.paper, grp: 'paper', dens: 2.6, bone: 'satchel' }); i0 = S.T.length;
  const s0 = at(-8, 4, -2), s1 = at(-20, B.h / 2 + 44, 22);   // leaning out toward the front, so its rolled end shows as in the art
  loft(S, { spine: [s0.toArray(), s0.clone().lerp(s1, 0.5).toArray(), s1.toArray()], radius: [16, 16.5, 16], sides: 10, rings: 5, jitter: 0.07, seed: 371, cap: true, up0: [1, 0, 0], skin: sk });
  S.part('scrollEnd', { mat: MAT.eye, grp: 'scrollLine', dens: 5, bone: 'satchel' }); const k0 = S.T.length;
  { const d = s1.clone().sub(s0).normalize(), u = V().crossVectors(d, V(0, 0, 1)).normalize(), w = V().crossVectors(d, u), sp = [];
    for (let k = 0; k <= 28; k++) { const a = k / 28 * 2.6 * PI, r = 2.5 + 12 * k / 28; sp.push(s1.clone().addScaledVector(d, 1).addScaledVector(u, r * Math.cos(a)).addScaledVector(w, r * Math.sin(a)).toArray()); }
    loft(S, { spine: sp, radius: [1.6], sides: 4, rings: 28, jitter: 0, stagger: false, cap: true, skin: sk }); facetUV(S, k0, 1); }
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.1);
}
// the sheathed sword at his left hip: the scabbard with its gold locket, star badge and chape; the cross-guard with curled ends and a star medallion; the wrapped grip and the green pommel stone
function sword(S, P) {
  // the sword hangs on the coat's front at his left hip, in plain sight as in the art: its depth is taken from the coat itself
  const cl = snap({ T: S.T.filter(t => /^(coatSkirt|coat|belt)/.test(t.f.part || '')) }), zOn = (x, y) => { const h = ray(cl, V(x, y, 400), V(0, 0, -1)); return h ? h.p.z : 90; };
  const W = P.sword, pm = V(...W.pommel), gd = V(...W.guard), tp = V(...W.tip);
  { // the top sits just off the belt and coat; the tip just clears the coat's flare below (a straight line that stays in front of every sample)
    const need = t => { const q = gd.clone().lerp(tp, t); return zOn(q.x, q.y) + 8; };
    gd.z = Math.max(zOn(pm.x, pm.y) + 6, need(0), need(0.1)); pm.z = gd.z - 3; let tz = need(1);
    for (let k = 1; k <= 20; k++) { const t = k / 20; tz = Math.max(tz, (need(t) - (1 - t) * gd.z) / t); } tp.z = tz; }
  const d = tp.clone().sub(gd).normalize(), u0 = V(1, 0, 0).addScaledVector(d, -d.x).normalize(), w0 = V().crossVectors(d, u0);
  const rot = 0.3, u = u0.clone().multiplyScalar(Math.cos(rot)).addScaledVector(w0, Math.sin(rot)), w = V().crossVectors(d, u), sk = one('sword');
  S.part('scabbard', { mat: MAT.leather, grp: 'scabbard', dens: 2.2, bone: 'sword' }); let i0 = S.T.length;
  const L = gd.distanceTo(tp), A = t => gd.clone().addScaledVector(d, L * t);
  loft(S, { spine: [A(0.03).toArray(), A(0.5).toArray(), A(0.88).toArray(), tp.toArray()], radius: [[15, 7.5], [14, 7], [10.5, 6.5], [1.5, 1.5]], sides: 6, rings: 8, jitter: 0.02, seed: 381, cap: true, up0: u.toArray(), skin: sk });
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.1);
  S.part('swordGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'sword' }); i0 = S.T.length;
  // the locket at the mouth, a band lower down, the chape at the tip
  loft(S, { spine: [A(0.0).toArray(), A(0.14).toArray()], radius: [[16.5, 9], [16, 8.5]], sides: 6, rings: 1, jitter: 0, stagger: false, cap: false, up0: u.toArray(), skin: sk });
  loft(S, { spine: [A(0.25).toArray(), A(0.3).toArray()], radius: [[15.5, 8], [15.5, 8]], sides: 6, rings: 1, jitter: 0, stagger: false, cap: false, up0: u.toArray(), skin: sk });
  loft(S, { spine: [A(0.76).toArray(), A(0.9).toArray(), tp.clone().addScaledVector(d, 6).toArray()], radius: [[12, 7.5], [8.5, 6.5], [1, 1]], sides: 6, rings: 3, jitter: 0, stagger: false, cap: 'start', up0: u.toArray(), skin: sk });
  // the star badges on the scabbard's face
  const face = V().crossVectors(d, u).normalize(); if (face.z < 0) face.negate();
  for (const [t, r] of [[0.4, 10], [0.62, 8]]) { const c = A(t).addScaledVector(face, 6.5);
    for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * PI, L2 = k % 2 ? r * 0.45 : r, dd = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(d, Math.sin(a)), q = v => ({ p: v, sk: sk() });
      const side = V().crossVectors(dd, face).normalize(); S.tri(q(c.clone().addScaledVector(face, 1.6)), q(c.clone().addScaledVector(side, 1.4)), q(c.clone().addScaledVector(dd, L2)), { out: face }); S.tri(q(c.clone().addScaledVector(face, 1.6)), q(c.clone().addScaledVector(dd, L2)), q(c.clone().addScaledVector(side, -1.4)), { out: face }); } }
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.5, 0);
  // ---- the sword itself, a separate piece on its own bone ('blade', its head at the middle of the grip): hilt, grip, pommel and the blade, which sits
  // inside the scabbard at rest. The animation can carry this bone to grip_R to draw it; the scabbard stays on the hip with the 'sword' bone.
  const bs = one('blade'); P.swordAt = { guard: gd.toArray(), pommel: pm.toArray(), tip: tp.toArray(), grip: gd.clone().lerp(pm, 0.5).toArray() };
  S.part('blade', { mat: MAT.eye, grp: 'steel', dens: 2.5, bone: 'blade' }); i0 = S.T.length;
  loft(S, { spine: [A(0.02).toArray(), A(0.3).toArray(), A(0.7).toArray(), A(0.86).toArray(), A(0.93).toArray()], radius: [[8.5, 1.8], [8.2, 1.7], [7.4, 1.6], [5.5, 1.3], [0.8, 0.5]], sides: 4, rings: 6, jitter: 0, stagger: false, cap: true, up0: u.toArray(), skin: bs });
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.8, 0);
  S.part('hiltGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'blade' }); i0 = S.T.length;
  // the cross-guard: a bar with curled ends, and the round medallion with its star at the middle
  loft(S, { spine: [-34, -24, -10, 0, 10, 24, 34].map(k => gd.clone().addScaledVector(u, k).toArray()), radius: [3.6, 4.6, 5, 6, 5, 4.6, 3.6], sides: 6, rings: 8, jitter: 0, stagger: false, cap: true, up0: d.toArray(), skin: bs });
  for (const s_ of [1, -1]) { const c = gd.clone().addScaledVector(u, s_ * 39).addScaledVector(d, -2), sp = []; for (let k = 0; k <= 14; k++) { const a = k / 14 * 1.8 * PI, r = 6.5 - 3 * k / 14; sp.push(c.clone().addScaledVector(u, s_ * r * Math.cos(a)).addScaledVector(d, -r * Math.sin(a)).toArray()); }
    loft(S, { spine: sp, radius: [3], sides: 5, rings: 14, jitter: 0, stagger: false, cap: true, skin: bs, up0: w.toArray() }); }
  { const mc = gd.clone().addScaledVector(face, 2); loft(S, { spine: [mc.clone().addScaledVector(face, -6).toArray(), mc.clone().addScaledVector(face, 4).toArray()], radius: [13, 13], sides: 14, rings: 1, jitter: 0, stagger: false, cap: true, up0: u.toArray(), skin: bs });
    for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * PI, L2 = k % 2 ? 6 : 10.5, dd = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(d, Math.sin(a)), q = v => ({ p: v, sk: bs() }), c = mc.clone().addScaledVector(face, 4.2);
      const side = V().crossVectors(dd, face).normalize(); S.tri(q(c.clone().addScaledVector(face, 2.2)), q(c.clone().addScaledVector(side, 2)), q(c.clone().addScaledVector(dd, L2)), { out: face }); S.tri(q(c.clone().addScaledVector(face, 2.2)), q(c.clone().addScaledVector(dd, L2)), q(c.clone().addScaledVector(side, -2)), { out: face }); } }
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.5, 0);
  S.part('grip', { mat: MAT.leather, grp: 'grip', dens: 3, bone: 'blade' }); i0 = S.T.length;
  loft(S, { spine: [gd.toArray(), gd.clone().lerp(pm, 0.5).toArray(), pm.toArray()], radius: [5, 4.4, 5], sides: 6, rings: 8, jitter: 0, cap: false, up0: u0.toArray(), skin: bs, twist: 2.5 });
  facetUV(S, i0);
  S.part('pommel', { mat: MAT.gem, grp: 'gem', dens: 4, bone: 'blade' }); i0 = S.T.length;
  const pd = pm.clone().sub(gd).normalize(); loft(S, { spine: [pm.toArray(), pm.clone().addScaledVector(pd, 8).toArray(), pm.clone().addScaledVector(pd, 16).toArray()], radius: [3, 10, 1], sides: 8, rings: 3, jitter: 0.05, seed: 383, cap: true, up0: u0.toArray(), skin: bs });
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.4, 0);
  // the gold cup holding the stone
  S.part('pommelCup', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'blade' }); i0 = S.T.length;
  loft(S, { spine: [pm.clone().addScaledVector(pd, -3).toArray(), pm.clone().addScaledVector(pd, 4).toArray()], radius: [5, 9], sides: 8, rings: 1, jitter: 0, stagger: false, cap: 'start', up0: u0.toArray(), skin: bs });
  facetUV(S, i0);
}
// the buttons down the coat's front
function buttons(S, P) {
  S.part('buttons', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'chest' }); const i0 = S.T.length; const T = P.torso;
  for (const y of [532, 512, 492, 474, 412, 392, 372]) { let k = 1; while (k < T.length - 1 && T[k][0] > y) k++; const a = T[k - 1], b = T[k], t = clamp((a[0] - y) / (a[0] - b[0]), 0, 1), z = lerp(a[1], b[1], t) + lerp(a[3], b[3], t);
    const zz = y < 430 ? P.coat.zc + P.coat.Rzf * 0.55 + 4 : z + 1.5, x = y < 430 ? -6 : -3;
    loft(S, { spine: [[x, y, zz - 1], [x, y, zz + 1.6], [x, y, zz + 2.8]], radius: [3.6, 3, 1], sides: 7, rings: 2, jitter: 0, stagger: false, cap: 'end', skin: y < 430 ? one('hips') : one('chest') }); }
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.5, 0);
}
// ------------------------------------------------------------------ the arm: coat sleeve, the pale turned-back cuff, the leather gauntlet with its strap and stud, the gloved hand
function armAndHand(S, P) {
  const A = P.arm, sh = A.sh, el = A.el, wr = A.wr, L3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const d1 = V(el[0] - sh[0], el[1] - sh[1], el[2] - sh[2]).normalize(), d2 = V(wr[0] - el[0], wr[1] - el[1], wr[2] - el[2]).normalize();
  S.part('sleeve', { mat: MAT.leather, grp: 'coat', dens: 1.5, bone: 'upperArm_L' }); let i0 = S.T.length;
  loft(S, { spine: [[sh[0] - 14, sh[1] + 4, sh[2]], sh, L3(sh, el, 0.5), L3(sh, el, 0.85)], radius: [A.r0 + 4, A.r0 + 2, A.r0, A.r0 - 1], sides: 12, rings: 8, jitter: 0.05, seed: 41, cap: 'start', up0: [0, 0, 1],
    skin: t => mixSk([[[['shoulder_L', 1]], 1 - sst(0, 0.35, t)], [[['upperArm_L', 1]], sst(0, 0.35, t)]]) });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.3);
  // the cuff: a thick pale band, wider at its top edge, round the elbow
  S.part('cuff', { mat: MAT.cuff, grp: 'cuff', dens: 2, bone: 'upperArm_L' }); i0 = S.T.length;
  const ce = V(...el), cs = t => mixSk([[[['upperArm_L', 1]], 1 - t], [[['lowerArm_L', 1]], t]]);
  loft(S, { spine: [ce.clone().addScaledVector(d1, -20).toArray(), ce.clone().addScaledVector(d1, -8).toArray(), ce.clone().addScaledVector(d2, 6).toArray(), ce.clone().addScaledVector(d2, 13).toArray()], radius: [A.r0 + 3, A.r0 + 8, A.r0 + 9, A.r0 + 5], sides: 10, rings: 3, jitter: 0.06, seed: 43, cap: false, stagger: true, up0: [0, 0, 1], skin: cs });
  loft(S, { spine: [ce.clone().addScaledVector(d1, -20.5).toArray(), ce.clone().addScaledVector(d1, -17).toArray()], radius: [A.r0 - 2, A.r0 + 3], sides: 10, rings: 1, jitter: 0, stagger: false, cap: false, up0: [0, 0, 1], skin: cs });
  loft(S, { spine: [ce.clone().addScaledVector(d2, 13.5).toArray(), ce.clone().addScaledVector(d2, 10).toArray()], radius: [A.r1 - 2, A.r0 + 5], sides: 10, rings: 1, jitter: 0, stagger: false, cap: false, up0: [0, 0, 1], skin: cs });
  if (S.hi) S.subdivide(i0, S.sub * 1.1, 0.15);
  // the gauntlet: flared at the top, a strap round the middle with a gold stud on the outside
  S.part('gauntlet', { mat: MAT.glove, grp: 'gauntlet', dens: 2, bone: 'lowerArm_L' }); i0 = S.T.length;
  loft(S, { spine: [ce.clone().addScaledVector(d2, 8).toArray(), ce.clone().addScaledVector(d2, 18).toArray(), L3(el, wr, 0.55), L3(el, wr, 0.85), V(...wr).addScaledVector(d2, 4).toArray()], radius: [A.r1 + 3, A.r1 + 4, A.r1 + 0.5, A.r2 + 2, A.r2 + 1], sides: 10, rings: 8, jitter: 0.05, seed: 45, cap: false, up0: [0, 0, 1],
    skin: t => mixSk([[[['lowerArm_L', 1]], 1 - sst(0.7, 1, t) * 0.5], [[['hand_L', 1]], sst(0.7, 1, t) * 0.5]]) });
  loft(S, { spine: [L3(el, wr, 0.4), L3(el, wr, 0.58)], radius: [A.r1 + 2.4, A.r1 + 1.6], sides: 10, rings: 1, jitter: 0, stagger: false, cap: false, up0: [0, 0, 1], skin: one('lowerArm_L') });
  if (S.hi) S.subdivide(i0, S.sub * 1, 0.15);
  S.part('gauntletGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'lowerArm_L' }); i0 = S.T.length;
  { const c = V(...L3(el, wr, 0.49)), out = V(0.9, 0, 0.45).addScaledVector(d2, -0.2).normalize(), r = A.r1 + 2.2;
    for (const [k, rr] of [[0, 4.6], [0.55, 1.8], [-0.55, 1.8]]) { const o = out.clone().applyAxisAngle(d2, k), p = c.clone().addScaledVector(o, r);
      loft(S, { spine: [p.toArray(), p.clone().addScaledVector(o, rr * 0.6).toArray(), p.clone().addScaledVector(o, rr * 0.95).toArray()], radius: [rr, rr * 0.75, rr * 0.2], sides: rr > 3 ? 9 : 6, rings: 2, jitter: 0, stagger: false, cap: 'end', skin: one('lowerArm_L') }); } }
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.5, 0);
  hand(S, P);
}
// the hand, his left, in a leather glove: Kore's hand made bigger and blunter. Its bones: hand, fingers (the knuckles), fingersTip (the middle joints), thumb, and grip, the point a weapon's handle passes through.
export function handFrame(P) {
  const wr = V(...P.arm.wr), tilt = 0.42 + P.hand.tilt, roll = P.hand.roll ?? 0.6;
  const d = V(Math.sin(tilt), -Math.cos(tilt), 0.03).normalize();
  const n = V(Math.cos(roll), 0, Math.sin(roll)); n.addScaledVector(d, -n.dot(d)).normalize();
  const w = V().crossVectors(d, n).normalize();
  return { wr, d, w, n };
}
function hand(S, P) {
  const { wr, d, w, n } = handFrame(P), s = P.hand.len, sw = P.hand.wid, hs = one('hand_L');
  const at = (a, b, c) => wr.clone().addScaledVector(d, a * s).addScaledVector(w, b * sw).addScaledVector(n, c * sw);
  S.part('hand', { mat: MAT.glove, grp: 'glove', dens: 4, bone: 'hand_L' }); const i0 = S.T.length;
  loft(S, { spine: [at(-8, 1.5, 0).toArray(), at(0, 2, 0).toArray(), at(9, 3, 0.4).toArray(), at(18, 3, 0.8).toArray(), at(25, 2.5, 0.6).toArray(), at(30, 2, 0.2).toArray()],
    radius: [[7.4, 11], [7, 11.5], [7, 14.5], [6.6, 16.8], [6, 17.6], [5.2, 17.6]].map(([a, b]) => [a * sw, b * sw]), sides: 10, rings: 7, jitter: 0.03, seed: 51, cap: 'start', up0: n.toArray(), skin: hs, f: { e: [0.3, 0.3, 0.3] } });
  const F = [[12.6, 28, 4.5, 0.16, 0.03], [4, 31, 4.6, 0.18, -0.03], [-4.4, 29.5, 4.4, 0.2, -0.09], [-12, 23.5, 3.9, 0.24, -0.16]];
  const fsk = t => t < 0.2 ? [['hand_L', 1]] : t < 0.55 ? mixSk([[[['hand_L', 1]], 1 - sst(0.2, 0.32, t)], [[['fingers_L', 1]], sst(0.2, 0.32, t)]]) : mixSk([[[['fingers_L', 1]], 1 - sst(0.55, 0.65, t)], [[['fingersTip_L', 1]], sst(0.55, 0.65, t)]]);
  F.forEach(([off, len, r, curl, fanA], fi) => {
    const base = at(28.5, off, -0.2), dir = d.clone().multiplyScalar(Math.cos(fanA)).addScaledVector(w, Math.sin(fanA)).normalize();
    const pts = [base.clone().addScaledVector(dir, -5)], seg = [0.44, 0.31, 0.25].map(k => k * len * s); let p = base.clone(), dd = dir.clone(); pts.push(p.clone());
    seg.forEach((L, k) => { dd.addScaledVector(n, -curl * (1 + k * 0.5)).normalize(); p = p.clone().addScaledVector(dd, k === 2 ? L * 0.85 : L); pts.push(p.clone()); });
    const rad = [r + 0.4, r + 0.5, r * 0.98, r * 0.92, r * 0.8].map(x => x * sw);
    loft(S, { spine: pts.map(q => q.toArray()), radius: rad.map(x => [x * 0.88, x]), sides: 7, rings: 8, jitter: 0.02, seed: 60 + fi, up0: n.toArray(), cap: true, skin: fsk, f: { e: [0.3, 0.3, 0.3], finger: fi } });
  });
  const tb = [at(0, 8, -4.5), at(8, 15.5, -5), at(15.5, 22.5, -5.2), at(23, 28, -5), at(30, 31.5, -4.6), at(35, 33, -4.2)];
  loft(S, { spine: tb.map(q => q.toArray()), radius: [[7, 9], [6.4, 7.6], [5.2, 6], [4.7, 5.2], [4.3, 4.6], [3.2, 3.4]].map(([a, b]) => [a * sw, b * sw]), sides: 7, rings: 8, jitter: 0.02, seed: 70, up0: n.toArray(), cap: true,
    skin: t => mixSk([[[['hand_L', 1]], 1 - sst(0.1, 0.35, t)], [[['thumb_L', 1]], sst(0.1, 0.35, t)]]), f: { e: [0.3, 0.3, 0.3], finger: 4 } });
  if (S.hi) S.subdivide(i0, S.sub * 0.55, 0.06);
}

// ------------------------------------------------------------------ the leg in its trousers, and the cuffed boot (Kore's and Io's boot, made bigger, the foot turned out a little)
function legsAndBoots(S, P) {
  const L = P.leg, B = P.boot, k = B.k;
  S.part('leg', { mat: MAT.leg, grp: 'trousers', dens: 1.5, bone: 'thigh_L' }); let i0 = S.T.length;
  loft(S, { spine: [L.hip, [lerp(L.hip[0], L.knee[0], 0.5), lerp(L.hip[1], L.knee[1], 0.5), L.hip[2]], L.knee, [lerp(L.knee[0], L.ank[0], 0.5), lerp(L.knee[1], L.ank[1], 0.5), L.knee[2]], L.ank],
    radius: [[L.r[0][0] + 4, L.r[0][1] + 4], L.r[0], L.r[1], [L.r[1][0] - 1, L.r[1][1] - 1], L.r[2]], sides: 12, rings: 10, jitter: 0.09, seed: 31, cap: false, up0: [1, 0, 0],
    skin: t => mixSk([[[['thigh_L', 1]], 1 - sst(0.4, 0.6, t)], [[['shin_L', 1]], sst(0.4, 0.6, t)]]) });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.35);
  const bx = B.x, bz = B.z, fs = one('foot_L'), sh = one('shin_L'), ya = B.yaw;
  // the foot's own frame: forward turned out by the yaw
  const fw = V(Math.sin(ya), 0, Math.cos(ya)), fx = V(Math.cos(ya), 0, -Math.sin(ya)), F3 = (x, y, z) => V(bx + 3, 0, bz - 10).addScaledVector(fx, x).addScaledVector(fw, z).setY(y);
  S.part('boot', { mat: MAT.boot, grp: 'boot', dens: 2.2, bone: 'foot_L' }); i0 = S.T.length;
  loft(S, { spine: [[bx - 2, 132, bz - 2], [bx - 2, 112, bz - 2], [bx - 1, 88, bz], [bx, 62, bz + 4], [bx + 1, 40, bz + 10]],
    radius: [[35, 38], [34, 37], [33.5, 38], [35, 41], [37, 44]], sides: 12, rings: 8, jitter: 0.08, seed: 33, cap: false, up0: [1, 0, 0],
    skin: t => t < 0.55 ? sh() : fs() });
  const FT = [[-22, 21, 17, 25], [-2, 28.5, 22, 30], [22, 32, 21, 29.5], [46, 34, 18.5, 27.5], [68, 34, 16, 25], [86, 32, 13.5, 22.5], [97, 27, 10.5, 20], [102, 19, 7, 18.5]];
  loft(S, { spine: FT.map(([z, , , y]) => F3(0, y * k * 0.95, z * k).toArray()), radius: FT.map(([, w, h]) => [w * k, h * k]), sides: 12, rings: 9, jitter: 0.06, seed: 35, up0: fx.toArray(), skin: fs, cap: true, sq: 0.6 });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.1);
  S.part('sole', { mat: MAT.boot, grp: 'sole', dens: 2.2, bone: 'foot_L' }); i0 = S.T.length;
  const W = [[-27, 0], [-25.5, 14], [-18, 21.5], [6, 29], [30, 33], [58, 35], [82, 33.5], [96, 28], [103, 18], [106, 0]];
  const wAt = z => { let q = 1; while (q < W.length - 1 && W[q][0] < z) q++; const a = W[q - 1], b = W[q], t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1); return lerp(a[1], b[1], t); };
  const slab = (z0, z1, y0, y1, grow = 0) => {
    const K = 10, zs = Array.from({ length: K + 1 }, (_, i) => lerp(z0, z1, i / K)), ring = y => [...zs.map(z => [wAt(z) + grow, z]), ...zs.slice().reverse().map(z => [-(wAt(z) + grow), z])].map(([x, z]) => ({ p: F3(x * k, y, z * k), sk: fs() }));
    const top = ring(y1), bot = ring(y0), n = top.length, ctr = F3(0, (y0 + y1) / 2, (z0 + z1) / 2 * k), ct = { p: F3(0, y1, (z0 + z1) / 2 * k), sk: fs() }, cb = { p: F3(0, y0, (z0 + z1) / 2 * k), sk: fs() };
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; S.tri(ct, top[i], top[j], { inside: ctr }); S.tri(cb, bot[j], bot[i], { inside: ctr }); S.quad(top[i], top[j], bot[j], bot[i], { inside: ctr, E: [1, 0.3, 1, 0.3] }); }
  };
  freshChart(S); const s0 = S.T.length;
  slab(-27, 106, 7, 13, 1.6); slab(30, 106, 0, 7, 0.8); slab(-27, 8, 0, 7, 0.8);
  facetUV(S, s0);
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.06);
  // the cuff: a wide band round the top, its edges rolled, a big gold stud on the outside and small rivets round it
  S.part('bootCuff', { mat: MAT.boot, grp: 'bootCuff', dens: 2.2, bone: 'shin_L' }); i0 = S.T.length;
  const cy0 = B.cuffY[0], cy1 = B.cuffY[1], cR = B.cuffR, cz = bz + 4, cxx = bx - 2;
  loft(S, { spine: [[cxx, cy1, cz], [cxx, (cy0 + cy1) / 2, cz], [cxx, cy0, cz]], radius: [[cR[0], cR[1]], [cR[0] + 0.8, cR[1] + 0.8], [cR[0] + 1.6, cR[1] + 1.6]], sides: 12, rings: 2, jitter: 0.03, seed: 37, cap: false, stagger: false, up0: [1, 0, 0], skin: sh });
  loft(S, { spine: [[cxx, cy1 + 0.4, cz], [cxx, cy1 - 1, cz]], radius: [[cR[0] - 6, cR[1] - 6], [cR[0], cR[1]]], sides: 12, rings: 1, jitter: 0, stagger: false, cap: false, up0: [1, 0, 0], skin: sh });
  loft(S, { spine: [[cxx, cy0 + 1, cz], [cxx, cy0 - 0.6, cz]], radius: [[cR[0] + 1.6, cR[1] + 1.6], [cR[0] - 6, cR[1] - 6]], sides: 12, rings: 1, jitter: 0, stagger: false, cap: false, up0: [1, 0, 0], skin: sh });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.06);
  S.part('studs', { mat: MAT.gold, grp: 'gold', dens: 3, bone: 'shin_L' }); i0 = S.T.length;
  const ym = (cy0 + cy1) / 2;
  for (const [a, r] of [[0.95, 7.5], [0.45, 2.2], [0.1, 2.2], [-0.3, 2.2], [-0.7, 2.2], [1.45, 2.2], [1.85, 2.2], [2.3, 2.2], [2.8, 5.5]]) {
    const nn = V(Math.sin(a) / cR[0], 0, Math.cos(a) / cR[1]).normalize(), c = V(cxx + (cR[0] + 1) * Math.sin(a), ym, cz + (cR[1] + 1) * Math.cos(a));
    const at = h => [c.x + nn.x * h, c.y, c.z + nn.z * h];
    loft(S, { spine: [at(-1), at(r * 0.45), at(r * 0.8), at(r * 0.95)], radius: [r, r * 0.9, r * 0.6, r * 0.2], sides: r > 3 ? 10 : 6, rings: 3, jitter: 0, stagger: false, skin: sh, cap: 'end' }); }
  if (S.hi) S.subdivide(i0, S.sub * 0.6, 0.0);
}

// ------------------------------------------------------------------ the tail: one big faceted brush, orange with a white tip, swept back and to his right
function tail(S, P) {
  const T = P.tail; S.part('tail', { mat: MAT.fur, grp: 'fur', dens: 1.8, bone: 'tail1' }); const i0 = S.T.length;
  const bones = ['tail1', 'tail2', 'tail3', 'tail4'], at = [0, 0.33, 0.5, 0.83];
  const sk = t => { let k = 0; while (k < 3 && at[k + 1] <= t) k++; if (k === 3) return [[bones[3], 1]]; const u = sst(0, 1, (t - at[k]) / (at[k + 1] - at[k])); return mixSk([[[[bones[k], 1]], 1 - u], [[[bones[k + 1], 1]], u]]); };
  const r = loft(S, { spine: T.sp, radius: T.r.map(x => [x, x * 0.86]), sides: 10, rings: 22, jitter: 0.07, seed: 391, cap: true, up0: [1, 0, 0], skin: sk });
  // the white tip: every facet past the line, the line itself zigzagging round the tail as in the art
  const P0_ = r.P, along = p => { let best = 0, bd = 1e9; P0_.forEach((q, i) => { const dd = q.distanceTo(p); if (dd < bd) { bd = dd; best = i / (P0_.length - 1); } }); return best; };
  for (let i = i0; i < S.T.length; i++) { const t = S.T[i], c = t.v.reduce((a, v) => a.add(v.p), V()).multiplyScalar(1 / 3), u = along(c), zz = 0;
    if (u > T.white + zz) t.f.grp = 'furWhite'; }
  if (S.hi) S.subdivide(i0, S.sub * 1.1, 0.2);
}

// ------------------------------------------------------------------ the whole figure
// opt: { hi, sub, P, only: [part names] }
// the game model: cut its big facets to about the art's facet size (about 17 sheet px), the cut points tipped a hair, so the cloth and fur read as the art's
// small flat facets and every part has the vertices to bend well. The small pieces (eyes, gold, studs) stay as they are.
function loSplit(S, size, amp) {
  const big = t => ![MAT.eye, MAT.gold, MAT.gem].includes(t.f.mat), keep = S.T.filter(t => !big(t)), sel = S.T.filter(big);
  S.T = keep.concat(sel); S.subdivide(keep.length, size, amp, 7);
  for (let i = keep.length; i < S.T.length; i++) delete S.T[i].f.micro;
}
export function build(opt = {}) {
  const P = opt.P || params(), sub = opt.hi ? 5.0 : 0;   // the detailed model's facet size (Pip's own: about 250,000 triangles)
  const S = new Soup({ hi: !!opt.hi, sub }); S.P = P;
  const want = n => !opt.only || opt.only.includes(n);
  // the head's core first (the face's features are placed on it), then his left half, mirrored, then the parts on the centre line
  const core = headCore(S, P);
  const i0 = S.T.length;
  if (want('head')) headLeft(S, P, core);
  if (want('cape')) tier(S, P, P.cape, { name: 'capelet', grp: 'cape', lining: 'capeLining' });
  if (want('coat')) tier(S, P, P.coat, { name: 'coatSkirt', grp: 'coatSkirt', lining: 'capeLining' });
  if (want('arm')) armAndHand(S, P);
  if (want('legs')) legsAndBoots(S, P);
  S.mirrorX(i0);
  if (want('head')) { headTop(S, P, core); neckFur(S, P); }
  if (want('cape')) { hood(S, P); brooch(S, P); }
  if (want('coat')) { coat(S, P); beltAndStraps(S, P); buttons(S, P); }
  if (want('gear')) { satchel(S, P); sword(S, P); }
  if (want('tail')) tail(S, P);
  if (!S.hi) loSplit(S, opt.loSize ?? 12.5, 0.5);
  return S;
}

// ------------------------------------------------------------------ the painter's first pass: one flat tone per facet. t = how light (0..1 along the ramp), w = how warm.
export function tone(f, N, c, i) {
  if (f.sn) N = f.sn;
  // fur: the detailed model's small facets take their big facet's tone (its normal and its own random step), so the fur reads as the art's big clean facets
  const furBig = (f.mat === MAT.fur || f.mat === MAT.bag) && f.micro && f.qn, pid = furBig ? Math.floor(f.mi / 97) : i; if (furBig) N = f.qn;
  const ji = (furBig ? hash(pid * 1.37, pid * 0.013, 0.5) : hash(i * 1.37, c.x * 0.11, c.y * 0.07)) - 0.5, up = N.y, part = f.part || '';
  const pc = part.charCodeAt(part.length - 1) + (f.side === 'R' ? 17 : 0);
  const jt = hash((f.col ?? 0) * 7.13 + (f.ci ?? 0) * 1.71, (f.row ?? 0) * 5.7 + (f.lt ?? 0) * 2.31, pc * 0.37 + 0.5) - 0.5;
  const tk = f.triK ?? 0.85, j = f.col == null ? ji : (hash(f.col * 7.13, pc, 1.7) - 0.5) * (1.2 - tk) + jt * tk;
  let t = 0.5, w = 0;
  const micro = (k = 1.1) => { if (!f.micro) return; const d = N.x * 0.45 + N.y * 0.7 + N.z * 0.3 - (f.qn.x * 0.45 + f.qn.y * 0.7 + f.qn.z * 0.3), jm = hash(f.mi * 0.73, (f.col || 0) * 1.9, (f.row || 0) * 3.1) - 0.5; t += k * d + jm * 0.03 + (f.ridge ? 0.16 : 0); w += jm * 0.25 + (f.ridge ? 0.2 : 0); };
  const key = 0.04 * N.z;
  switch (f.mat) {
    case MAT.fur: // the art's fur: big flat facets, light on top and toward the front-left, every facet its own step
      t = 0.5 + 0.26 * up + 0.12 * N.z + 0.06 * N.x + j * 0.42; w = 0.4 + 0.3 * up + j * 0.3;
      if (f.grp === 'brow') t = 0.4 + 0.3 * up + j * 0.2;
      micro(0.06); break;   // the art paints its fur in big clean facets: the detailed model's small facets barely shade
    case MAT.cloth: case MAT.tunic:
      t = 0.50 + 0.14 * up + key + j * 0.26 + (f.pleat > 0 ? 0.08 : f.pleat < 0 ? -0.10 : 0.08) + (f.panel ? 0.04 : 0);
      w = 0.3 + sst(0.3, 1, -up) * 0.4 + j * 0.5 + (f.pleat < 0 ? -0.15 : 0.0);
      if (f.mat === MAT.tunic) { t = 0.45 + 0.2 * up + 0.12 * N.z + j * 0.4; }
      if (part === 'hood') { t = 0.42 + 0.3 * up + 0.1 * N.z + j * 0.4; }
      micro(0.1); break;
    case MAT.gold: t = 0.5 + 0.34 * up + 0.2 * N.z + j * 0.06; micro(0.5); break;
    case MAT.eye: // eyes, nose, mouth: clean, lit from above
      t = 0.55 + 0.3 * up + 0.15 * N.z + j * 0.05; if (part === 'nose') t = 0.3 + 0.5 * up + 0.15 * N.z + j * 0.2; break;
    case MAT.gem: t = 0.45 + 0.35 * N.z + 0.25 * up + j * 0.3; break;
    case MAT.boot:
      t = 0.42 + 0.40 * up + 0.14 * N.z - 0.06 * N.x + j * 0.44 - (part === 'boot' ? 0.16 * sst(40, 75, c.y) : 0) + (part === 'sole' ? (up > 0.7 ? 0.05 : -0.2) : 0); w = 0.4 + j * 0.4 + 0.3 * sst(0.1, 0.9, up); micro(0.08); break;
    case MAT.leg: t = 0.42 + 0.22 * up + 0.16 * N.z + j * 0.5 - 0.15 * (1 - sst(150, 300, c.y)) * 0; w = 0.5 + j * 0.3; micro(0.3); break;
    case MAT.leather: case MAT.cuff: case MAT.glove: case MAT.paper: case MAT.bag:
      t = 0.5 + 0.22 * up + 0.12 * N.z + j * 0.3; w = 0.4 + j * 0.4 + 0.3 * sst(0.2, 1, -up); micro(0.4); break;
  }
  return [clamp(t, 0.02, 0.98), clamp(w, 0, 1)];
}
