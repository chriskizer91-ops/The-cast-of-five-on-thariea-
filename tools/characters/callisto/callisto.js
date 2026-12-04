// Callisto, the ranger: both her forms from one builder, on ONE skeleton (the same 67 bones, the same names and hierarchy; the hare's
// bones sit where her own art puts them, through FIT below, so each form matches its own drawing).
//   studio.html?c=callisto        the masked witch  (assets/2d/turnarounds/Callisto-Witch-Turnaround.png)
//   studio.html?c=callisto-hare   the hare          (assets/2d/turnarounds/Callisto-Hare-Turnaround.png; tools/characters/callisto-hare/ only holds its config)
// Kore v4's method through the shared kit, with Io's woman's body and Pip's animal head, ears, tail and finger bones.
// Every number is read off her sheets in their own pixels: x = column - centre (front view), y = 1002 - row (her soles are on row 1002
// in both sheets), z = side centre - column (side view), x = back centre - column (back view). Her sheets are taller than the kit's frame,
// so the finished figure is scaled by K = 0.85 at the end (prep.py writes the sheets at that scale). The kit builds and checks her in its
// units against the sheets; afterwards scale_glb.py sets her height beside the others (her crown 2% over Europa's, per form).
// The two sheets agree on the legs (soles, knees, crotch) but the hare is drawn with lower shoulders, a shorter torso, a longer neck and
// a bigger head: FIT moves and sizes the hare's bones (never adds or renames one) so her body follows her own sheet.
import * as THREE from 'three';
import { Soup, V, lerp, clamp, sst, hash, pw, loft, fan, facetUV, mixSk, splitFaces, freshChart } from '../kit/kit.js';
const FORM = (typeof location !== 'undefined' && /hare/.test(new URLSearchParams(location.search).get('c') || '')) ? 'hare' : 'witch';
const HARE = FORM === 'hare';
export const K = 0.85;
// material numbers as the kit's shader knows them (0, 8, 9, 17 = cloth: hem glow and the art's gold motifs; 2, 5, 6, 7 = clean; 3 = skin;
// 10..19 = mottled plain; 20 and up = clean, unmottled)
export const MAT = { gold: 2, skin: 3, eye: 6, corset: 8, peplum: 17, leather: 10, gem: 11, sleeve: 12, trousers: 13, boot: 14, hair: 15, mask: 16, glove: 18, wood: 19, fur: 20, band: 9, lace: 21 };
// the sheets as prep.py wrote them (scale 0.85, soles on row 852): the motif regex says which parts take the art's gold strokes
export const SHEET = HARE
  ? { CX: { front: 293, side: 656, back: 1012 }, ground: 852, W: 1306, H: 880, motif: /^(corset|strap|headband|pouch|ribbon|sheath)/, spray: /^$/ }
  : { CX: { front: 273, side: 666, back: 1031 }, ground: 852, W: 1306, H: 880, motif: /^(corset|strap|headband|pouch|leg$|pelvis)/, spray: /^$/ };
const PI = Math.PI;
const pos = x => Math.max(0, x);
const one = b => () => [[b, 1]];
const blend = (a, b, t) => t <= 0 ? [[a, 1]] : t >= 1 ? [[b, 1]] : [[a, 1 - t], [b, t]];

// ------------------------------------------------------------------ the numbers (sheet px)
export const P0 = {
  body: { hipY: 470, zc: 12 },
  // the torso's rings, bottom to top: [y, z centre, half width, half depth]
  torso: [[448, 9, 70, 45], [470, 6, 78, 52], [500, 5, 82, 57], [530, 8, 80, 59], [560, 15, 70, 58], [585, 22, 58, 55], [610, 28, 50, 52], [635, 31, 49, 53],
    [660, 31, 54, 57], [685, 31, 59, 60], [705, 29, 60, 56], [722, 25, 58, 45], [736, 21, 54, 33], [748, 18, 44, 25], [758, 16, 28, 20]],
  corset: HARE ? { top: 693, bot: 576, point: 10, back: 576 }   // the hare's: before her fit moves the chest down (the art: 664 and 566)
     : { top: 716, bot: 598, point: 18, back: 594 },
  arm: { sh: [84, 712, 12], el: [112, 604, 12], wr: [166, 506, 18], r0: 20, r1: 16.5, r2: 13 },
  hand: { len: 1.12, wid: 0.95, tilt: -0.1, roll: 0.55 },
  leg: { hip: [44, 470, 10], knee: [58, 280, 0], ank: [71, 112, 2], r: [[40, 46], [31, 35], [23, 27]] },
  boot: HARE ? { x: 71, z: 2, top: 177, cuff: [150, 177], cr: [30, 33], k: 1, kx: 1 } : { x: 71, z: 2, top: 197, cuff: [157, 197], cr: [33, 36], k: 1, kx: 1 },
  // the witch's head: centre and radii of the skull under the mask
  wHead: { c: [0, 868, 18], r: [48, 85, 54] },
  // the hare's head
  hSkull: [[744,  18,  14,  16],  [754,  20,  30,  34],  [768,  14,  40,  51],  [786,  12,  43,  55],  [804,  10,  43,  56],  [822,  6,  40,  52],  [838,  2,  33,  44],  [851,  5,  19,  22],  [857,  5,  3,  4]],
  hMuzzle: [[0, 786, 38, 27, 28], [0, 782, 58, 25, 25], [0, 779, 75, 20, 20], [0, 777, 86, 12, 13], [0, 776, 90, 4, 5]],
  eye: { x: 23, y: 799, r: 9.5, rx: 15, iris: 8.4, pupil: 4.2, pupilW: 1, top: 0.86, bot: 0.8, tilt: 0.12 },
  ear: { base: [22, 846, 0], mid: [70, 920, -42], tip: [124, 984, -76], w: 34, d: 7 },
  tail: { c: [-8, 476, -48], r: 22, k: 1.35 },
  bow: { top: [-118, 890, -78], bot: [96, 456, -36] },
  knives: { a: [60, 522, 56, 0.12], b: [87, 512, 20, 0.3] },
  pouch: HARE ? { c: [-62, 506, 58], ya: -0.3, w: 62, h: 62, d: 28 } : { c: [-78, 520, 44], ya: -0.45, w: 82, h: 86, d: 34 },
  charm: HARE ? { top: [-64, 474, 50], L: 62, gs: 1.1 } : { top: [-46, 485, 62], L: 14, gs: 1.45 },
  lantern: { c: [97, 470, 52], k: 1.3 },
};
export function params(over) { const P = JSON.parse(JSON.stringify(P0)); const deep = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k]) deep(a[k], b[k]); else a[k] = b[k]; } }; if (over) deep(P, over); return P; }

// ------------------------------------------------------------------ the skeleton: one for both forms (positions in sheet px, scaled to model px)
// Spring bones for the game: ears (3 each), tail (3), hair bun and curls, headband ribbons, sleeves, the front chain, the hip charms,
// the pouch, the necklace. Weapons on their own bones: bow (on her back), sword (no sword is drawn; its bone waits at her left hip
// for an item model, as Pip's weapons are held), knifeL and knifeR (sheathed on her left hip), and grip_L / grip_R in the palms.
export function skeleton(P, rawOnly = false) {
  const A = P.arm, L = P.leg, zc = P.body.zc, hf = handFrame(P, true), E = P.ear;
  const at = (a, b, c) => hf.wr.clone().addScaledVector(hf.d, a * P.hand.len).addScaledVector(hf.w, b * P.hand.wid).addScaledVector(hf.n, c).toArray();
  const B = [
    ['Callisto', null, [0, 0, 0]], ['hips', 'Callisto', [0, P.body.hipY, zc - 6]], ['spine', 'hips', [0, 560, zc]], ['chest', 'spine', [0, 650, zc + 6]], ['neck', 'chest', [0, 744, 12]], ['head', 'neck', [0, 792, 14]],
    ['ear_L', 'head', E.base], ['earMid_L', 'ear_L', [lerp(E.base[0], E.mid[0], 0.55), lerp(E.base[1], E.mid[1], 0.55), lerp(E.base[2], E.mid[2], 0.55)]], ['earTip_L', 'earMid_L', E.mid],
    ['hairBun', 'head', [0, 935, -45]], ['curl_L', 'head', [54, 880, 10]], ['curlTip_L', 'curl_L', [58, 838, 6]], ['curlBack_L', 'head', [30, 900, -56]], ['curlBackTip_L', 'curlBack_L', [32, 850, -64]],
    ['ribbon_L', 'head', [8, 826, -44]], ['ribbonTip_L', 'ribbon_L', [10, 772, -52]],
    ['shoulder_L', 'chest', [30, 724, 16]], ['upperArm_L', 'shoulder_L', A.sh], ['lowerArm_L', 'upperArm_L', A.el], ['hand_L', 'lowerArm_L', A.wr],
    ['fingers_L', 'hand_L', at(28.5, 0, 0)], ['fingersTip_L', 'fingers_L', at(42, 0, -1)], ['thumb_L', 'hand_L', at(4, 9, -4.5)], ['grip_L', 'hand_L', at(22, 2, -10)],
    ['sleeve_L', 'upperArm_L', [lerp(A.sh[0], A.el[0], 0.55) + 18, lerp(A.sh[1], A.el[1], 0.55), A.sh[2]]],
    ['thigh_L', 'hips', L.hip], ['shin_L', 'thigh_L', L.knee], ['foot_L', 'shin_L', L.ank],
    ['belt', 'hips', [0, 560, 70]], ['chain', 'belt', [0, 545, 76]], ['chainTip', 'chain', [0, 512, 76]],
    ['necklace', 'chest', [0, 690, 66]],
    ['pouch', 'hips', P.pouch.c], ['lantern', 'hips', [P.lantern.c[0], P.lantern.c[1] + 82, P.lantern.c[2]]], ['lanternTip', 'lantern', [P.lantern.c[0], P.lantern.c[1] - 66, P.lantern.c[2]]],
    ['charm', 'hips', P.charm.top], ['charmTip', 'charm', [P.charm.top[0], P.charm.top[1] - P.charm.L, P.charm.top[2]]],
    ['skirt_F', 'hips', [0, 500, 62]], ['skirt_B', 'hips', [0, 500, -48]],
    ['bow', 'chest', [lerp(P.bow.top[0], P.bow.bot[0], 0.5), lerp(P.bow.top[1], P.bow.bot[1], 0.5), P.bow.top[2]]],
    ['sword', 'hips', [78, 545, 10]], ['knifeL', 'hips', P.knives.a.slice(0, 3)], ['knifeR', 'hips', P.knives.b.slice(0, 3)],
    ['tail1', 'hips', [-4, 490, -28]], ['tail2', 'tail1', [-6, 486, -44]], ['tail3', 'tail2', [-8, 482, -60]],
  ];
  const raw = []; for (const [n, p, a] of B) { raw.push({ n, p, at: a }); if (/_L$/.test(n)) raw.push({ n: n.replace(/_L$/, '_R'), p: p && /_L$/.test(p) ? p.replace(/_L$/, '_R') : p, at: [-a[0], a[1], a[2]] }); }
  if (rawOnly) return raw;
  const F = fitOf(raw);
  return raw.map(b => ({ n: b.n, p: b.p, at: F.bone(b.n).toArray().map(v => v * K) }));
}
// ------------------------------------------------------------------ each form's own body: the shared build moved, turned and scaled bone by bone
// (forward kinematics from the root: d moves a bone's head, rz turns the bone and its children about its head, s scales only its own
// skin about its head). The bone names and hierarchy stay the same; the hare's art draws her narrower and lower in the shoulders, her
// arms closer in and hanging lower, her neck longer, her head a little bigger and her feet a little further apart.
// Her right side mirrors the left. The witch is the shared build itself.
const FIT = HARE ? {
  spine: { d: [0, -16, 0], s: [0.86, 1, 0.95] }, chest: { d: [0, -16, 0], s: [0.9, 1, 0.97] }, neck: { d: [0, 32, 0] },
  head: { s: [1.12, 1.12, 1.05] },
  shoulder_L: { d: [-18, 0, 0] }, upperArm_L: { rz: 0.12 }, lowerArm_L: { rz: -0.03, s: [1, 1.17, 1] },
  thigh_L: { rz: 0.017 },
} : {};
function fitOf(bones) {
  const H = new Map(bones.map(b => [b.n, { p: b.p, h: V(...b.at) }]));
  const tf = n => { const f = FIT[n.replace(/_R$/, '_L')]; if (!f || !/_R$/.test(n)) return f || null; return { d: f.d && [-f.d[0], f.d[1], f.d[2]], rz: f.rz && -f.rz, s: f.s }; };
  const local = (n, p, withS, dirOnly) => { const b = H.get(n), f = tf(n); if (!f) return p.clone(); if (dirOnly) return f.rz ? p.clone().applyAxisAngle(V(0, 0, 1), f.rz) : p.clone();
    const q = p.clone().sub(b.h); if (withS && f.s) q.multiply(V(...f.s)); if (f.rz) q.applyAxisAngle(V(0, 0, 1), f.rz); q.add(b.h); if (f.d) q.add(V(...f.d)); return q; };
  const G = (n, p, dirOnly) => n == null ? p : G(H.get(n).p, local(n, p, false, dirOnly), dirOnly);
  const none = !Object.keys(FIT).length;
  return {
    none,
    bone: n => { const b = H.get(n), f = tf(n); return G(b.p, b.h.clone().add(V(...((f && f.d) || [0, 0, 0])))); },
    pt: (n, p) => G(n, p.clone()), dir: (n, d) => G(n, d.clone(), true),
    vert: (sk, p) => { if (!sk || !sk.length) return p.clone(); const o = V(); let ws = 0; for (const [n, w] of sk) { if (!H.has(n)) continue; const b = H.get(n); o.addScaledVector(G(b.p, local(n, p, true)), w); ws += w; } return ws > 0 ? o.multiplyScalar(1 / ws) : p.clone(); },
  };
}
function rawBones(P) { const sk = skeleton(P, true); return sk; }
const triN = (a, b, c) => V().subVectors(b, a).cross(V().subVectors(c, a));
function flipFrom(S, i0) { for (let i = i0; i < S.T.length; i++) { const t = S.T[i]; t.v = [t.v[0], t.v[2], t.v[1]]; if (t.f.e) t.f.e = [t.f.e[0], t.f.e[2], t.f.e[1]]; } }
function ray(tris, o, d) {
  let best = null, bt = 1e9; const e1 = V(), e2 = V(), pv = V(), tv = V(), qv = V();
  for (const [A, B, C] of tris) {
    e1.subVectors(B, A); e2.subVectors(C, A); pv.crossVectors(d, e2); const det = e1.dot(pv); if (Math.abs(det) < 1e-9) continue;
    const inv = 1 / det; tv.subVectors(o, A); const u = tv.dot(pv) * inv; if (u < 0 || u > 1) continue; qv.crossVectors(tv, e1); const v = d.dot(qv) * inv; if (v < 0 || u + v > 1) continue;
    const t = e2.dot(qv) * inv; if (t > 0 && t < bt) { bt = t; best = { p: o.clone().addScaledVector(d, t), n: triN(A, B, C).normalize() }; }
  }
  if (best && best.n.dot(d) > 0) best.n.negate(); return best;
}
const snap = (S, i0 = 0, i1 = S.T.length) => S.T.slice(i0, i1).map(t => t.v.map(v => v.p.clone()));

// ------------------------------------------------------------------ shape helpers
// a faceted surface from a point function: rows along v (0..1), n corners round a (a0..a1; closed if a full turn), every other row turned half a step
function surf(S, o) {
  freshChart(S);
  const { rows, n, pt, skin, stagger = true, f = {}, a0 = 0, a1 = 2 * PI, cap = false } = o;
  const closed = Math.abs(a1 - a0 - 2 * PI) < 1e-6, R = [];
  for (let i = 0; i <= rows; i++) { const v = i / rows, row = [];
    for (let k = 0; k <= n; k++) { const off = stagger ? (i % 2) * 0.5 : 0, s = closed ? (k + off) / n : clamp((k + (k > 0 && k < n ? off : 0)) / n, 0, 1), a = a0 + (a1 - a0) * s;
      row.push(closed && k === n ? { ...row[0], last: 1 } : { p: pt(v, a, i, k), sk: skin ? skin(v, a) : undefined, a, v }); }
    R.push(row); }
  // paint coordinates: across from the middle row's length, along from the middle column's
  const mid = R[Math.round(rows / 2)]; let Lr = 0; const ux = [0]; for (let k = 1; k <= n; k++) { Lr += mid[k].p.distanceTo(mid[k - 1].p); ux.push(Lr); }
  let Lv = 0; const vy = [0]; const kc = Math.round(n / 2); for (let i = 1; i <= rows; i++) { Lv += R[i][kc].p.distanceTo(R[i - 1][kc].p); vy.push(Lv); }
  R.forEach((row, i) => row.forEach((q, k) => { row[k] = { ...q, uv: [ux[k], vy[i]] }; if (q.last) row[k].p = row[0].p; }));
  for (let i = 0; i < rows; i++) { const A = R[i], B = R[i + 1], ins = V(); for (const q of A) ins.add(q.p); for (const q of B) ins.add(q.p); ins.multiplyScalar(1 / (A.length + B.length));
    for (let k = 0; k < n; k++) { const g = { e: [0.45, 0.45, 0.45], ...f, inside: o.inside ? o.inside(i, k) : ins, row: i, col: k };
      if (i % 2 === 0 || !stagger) { S.tri(A[k], A[k + 1], B[k], g); S.tri(A[k + 1], B[k + 1], B[k], g); } else { S.tri(A[k], B[k + 1], B[k], g); S.tri(A[k], A[k + 1], B[k + 1], g); } } }
  if (cap) for (const [ri, other] of [[0, 1], [rows, rows - 1]]) { if ((cap === 'start' && ri !== 0) || (cap === 'end' && ri === 0)) continue;
    const ring = R[ri], c = V(); for (let k = 0; k < n; k++) c.add(ring[k].p); c.multiplyScalar(1 / n); const ins = V(); for (const q of R[other]) ins.add(q.p); ins.multiplyScalar(1 / R[other].length);
    const cc = { p: c, uv: [Lr / 2, ri ? Lv + 8 : -8], sk: ring[0].sk }; for (let k = 0; k < n; k++) S.tri(cc, ring[k + 1], ring[k], { ...f, inside: ins, capEnd: 1 }); }
  return R;
}
// cut-work: the same surface, every cell with a diamond hole of size hole(i, k) (0 = none, up to 0.85); the frame between holes stays
function cutwork(S, o) {
  freshChart(S);
  const { rows, n, pt, skin, hole, f = {}, a0 = 0, a1 = 2 * PI } = o;
  const P = (i, k) => { const v = i / rows, a = a0 + (a1 - a0) * k / n; return { p: pt(v, a, i, k), sk: skin ? skin(v, a) : undefined, uv: [k * o.cw, i * o.ch] }; };
  const G = new Map(), g = (i, k) => { const key = i * 1000 + k; if (!G.has(key)) G.set(key, P(i, k)); return G.get(key); };
  for (let i = 0; i < rows; i++) for (let k = 0; k < n; k++) {
    const c00 = g(i, k), c01 = g(i, k + 1), c11 = g(i + 1, k + 1), c10 = g(i + 1, k), C = P(i + 0.5, k + 0.5), ins = o.inside(i + 0.5, k + 0.5);
    const m = [P(i, k + 0.5), P(i + 0.5, k + 1), P(i + 1, k + 0.5), P(i + 0.5, k)], cor = [c00, c01, c11, c10];   // top, right, bottom, left; corners tl, tr, br, bl
    const h = hole(i, k), ff = { e: [0.3, 0.3, 0.3], ...f, inside: ins, row: i, col: k };
    if (h <= 0.02) { for (let s = 0; s < 4; s++) { S.tri(cor[s], cor[(s + 1) % 4], C, ff); } continue; }
    const d = m.map(q => ({ p: C.p.clone().lerp(q.p, h), sk: C.sk, uv: [lerp(C.uv[0], q.uv[0], h), lerp(C.uv[1], q.uv[1], h)] }));
    for (let s = 0; s < 4; s++) { const a = cor[s], b = cor[(s + 1) % 4]; S.tri(a, m[s], d[s], { ...ff, e: [0.8, 0.3, 0.3] }); S.tri(m[s], b, d[s], { ...ff, e: [0.8, 0.3, 0.3] }); S.tri(b, d[(s + 1) % 4], d[s], { ...ff, e: [1, 0.3, 0.3] }); }
  }
}
// a lattice of thin straps crossing in diamonds: n straps each way round, each turning by `twist` from v = 0 to 1, w px wide, the second family a hair outside
function lattice(S, o) {
  freshChart(S);
  const { rows = 16, n, twist, w, pt, skin, inside, R } = o; let idx = 0;
  for (const fam of [1, -1]) for (let k = 0; k < n; k++) {
    const pts = []; for (let i = 0; i <= rows; i++) { const v = i / rows, a = 2 * PI * k / n + fam * twist * v, dw = w / 2 / R(v); pts.push([pt(v, a - dw, fam < 0 ? 0.8 : 0), pt(v, a + dw, fam < 0 ? 0.8 : 0), v]); }
    let L = 0; const u0 = idx++ * (w + 6);
    for (let i = 0; i < rows; i++) { const [a0, b0, v0] = pts[i], [a1, b1, v1] = pts[i + 1], l = a0.distanceTo(a1);
      const q = (p, x, y, v) => ({ p, uv: [u0 + x, y], sk: skin(v) }), ins = inside(v0);
      S.quad(q(a0, 0, L, v0), q(b0, w, L, v0), q(b1, w, L + l, v1), q(a1, 0, L + l, v1), { inside: ins, E: [0.3, 1, 0.3, 1] }); L += l; }
  }
}
// a block with bevelled corners (Pip's satchel): w x h x d about c in the frame ax, ay, az
function block(S, at, sk, w, h, d, bev, cx = 0, cy = 0, cz = 0, f = {}, round = 0) {
  const ringAt = (y, k, sh = 1) => { const W = w / 2 * sh - k, D = d / 2 - k; return [[-W, -D - k], [W, -D - k], [W + k, -D], [W + k, D], [W, D + k], [-W, D + k], [-W - k, D], [-W - k, -D]].map(([x, z]) => ({ p: at(cx + x, cy + y, cz + z), sk: sk() })); };
  const rs = [ringAt(-h / 2, 0, 1 - round), ringAt(-h / 2 + bev + round * h * 0.2, bev, 1 - round * 0.3), ringAt(h / 2 - bev, bev), ringAt(h / 2, 0)], ctr = at(cx, cy, cz);
  for (let r = 0; r < rs.length - 1; r++) for (let k = 0; k < 8; k++) { const k1 = (k + 1) % 8; S.quad(rs[r + 1][k], rs[r + 1][k1], rs[r][k1], rs[r][k], { inside: ctr, E: [0.6, 0.6, 0.6, 0.6], ...f }); }
  const top = { p: at(cx, cy + h / 2, cz), sk: sk() }, bot = { p: at(cx, cy - h / 2, cz), sk: sk() };
  for (let k = 0; k < 8; k++) { const k1 = (k + 1) % 8; S.tri(top, rs[3][k], rs[3][k1], { inside: ctr, ...f }); S.tri(bot, rs[0][k1], rs[0][k], { inside: ctr, ...f }); }
}
// a square buckle frame standing proud of a surface: centre c, across ax, up ay, out n
function buckle(S, c, ax, ay, n, wx, wy, th, sk) {
  const box = (xa, xb, ya, yb) => { const q = (x, y, z) => ({ p: c.clone().addScaledVector(ax, x).addScaledVector(ay, y).addScaledVector(n, z), sk: sk() }), ctr = c.clone().addScaledVector(ax, (xa + xb) / 2).addScaledVector(ay, (ya + yb) / 2);
    const f = [q(xa, yb, 1.6), q(xb, yb, 1.6), q(xb, ya, 1.6), q(xa, ya, 1.6)], b = [q(xa, yb, -1), q(xb, yb, -1), q(xb, ya, -1), q(xa, ya, -1)];
    S.quad(f[0], f[1], f[2], f[3], { out: n }); for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; S.quad(f[k], f[k1], b[k1], b[k], { inside: ctr }); } };
  box(-wx, wx, wy - th, wy); box(-wx, wx, -wy, -wy + th); box(-wx, -wx + th, -wy, wy); box(wx - th, wx, -wy, wy); box(-th * 0.3, th * 0.3, -wy, wy);
}
function stud(S, c, n, r, sk, sides = 7) { const at = h => c.clone().addScaledVector(n, h).toArray(); loft(S, { spine: [at(-1), at(r * 0.45), at(r * 0.8), at(r * 0.95)], radius: [r, r * 0.9, r * 0.6, r * 0.2], sides, rings: 3, jitter: 0, stagger: false, skin: sk, cap: 'end' }); }
function ringLoop(S, c, ax, ay, R, r, sk, n = 14, sides = 5) { const sp = []; for (let k = 0; k <= n; k++) { const a = k / n * 2 * PI; sp.push(c.clone().addScaledVector(ax, R * Math.cos(a)).addScaledVector(ay, R * Math.sin(a)).toArray()); } loft(S, { spine: sp, radius: [r], sides, rings: n, jitter: 0, stagger: false, cap: false, skin: sk, up0: V().crossVectors(ax, ay).toArray() }); }
// a blade of fur or hair: a three-sided spike from a base on the surface (Pip's)
function spike(S, at, dir, len, w, n, f = {}, sk) {
  const D = V(...dir).normalize(); let N = (n ? V(...n) : D.clone()).normalize(); if (Math.abs(N.dot(D)) > 0.8) N = Math.abs(D.z) > 0.8 ? V(0, 1, 0) : V(0, 0.15, 1).normalize();
  const side = V().crossVectors(D, N).normalize(), up = V().crossVectors(side, D).normalize(), c = V(...at), apex = c.clone().addScaledVector(D, len);
  const s = sk || one('head'), q = p => ({ p, sk: s() });
  const b0 = q(c.clone().addScaledVector(side, w).addScaledVector(up, w * 0.25)), b1 = q(c.clone().addScaledVector(side, -w).addScaledVector(up, w * 0.25)), b2 = q(c.clone().addScaledVector(up, -w * 0.7).addScaledVector(D, -w * 0.2));
  const ap = q(apex), ins = c.clone().addScaledVector(D, len * 0.25);
  S.tri(b0, b1, ap, { inside: ins, ...f }); S.tri(b1, b2, ap, { inside: ins, ...f }); S.tri(b2, b0, ap, { inside: ins, ...f });
}
// a strap laid along points just off a surface
function ribbon(S, pts, w, sk, nrm, f = {}) {
  const L = pts.length, Ls = [0]; for (let i = 1; i < L; i++) Ls.push(Ls[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const sides = pts.map((p, i) => { const tg = pts[Math.min(L - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), nn = nrm(p), s = V().crossVectors(tg, nn).normalize(); return [p.clone().addScaledVector(s, w / 2), p.clone().addScaledVector(s, -w / 2), nn]; });
  for (let i = 0; i < L - 1; i++) { const [a, b, nn] = sides[i], [c, d] = sides[i + 1]; S.quad({ p: a, uv: [0, Ls[i]], sk: sk(pts[i]) }, { p: b, uv: [w, Ls[i]], sk: sk(pts[i]) }, { p: d, uv: [w, Ls[i + 1]], sk: sk(pts[i + 1]) }, { p: c, uv: [0, Ls[i + 1]], sk: sk(pts[i + 1]) }, { out: nn, E: [0.2, 1, 0.2, 1], ...f }); }
  return sides;
}
// a chain of small round links between two points (with a sag)
function chain(S, a, b, n, r, sag, skf) {
  for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); const d = b.clone().sub(a).normalize(), side = V().crossVectors(d, V(0, 0, 1)).normalize();
    ringLoop(S, p, d, k % 2 ? V(0, 0, 1) : side, r * 1.6, r * 0.45, () => skf(t), 8, 4); }
}
function beads(S, a, b, n, r, sag, skf, mid, proj) {
  for (let k = 0; k <= n; k++) { const t = k / n; let p = mid ? quadB(a, mid, b, t) : a.clone().lerp(b, t); if (!mid) p.y -= sag * 4 * t * (1 - t); if (proj) p = proj(p.x, p.y);
    loft(S, { spine: [[p.x, p.y + r, p.z], [p.x, p.y + r * 0.5, p.z], [p.x, p.y - r * 0.5, p.z], [p.x, p.y - r, p.z]], radius: [r * 0.15, r * 0.9, r * 0.9, r * 0.15], sides: 6, rings: 3, jitter: 0, stagger: true, cap: true, skin: () => skf(t), up0: [1, 0, 0] }); }
}
const quadB = (a, m, b, t) => a.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(m, 2 * t * (1 - t)).addScaledVector(b, t * t);

// ------------------------------------------------------------------ the torso: skin above, the corset, the trousers below (one shape, three paints)
function torsoAt(P, y) { const T = P.torso; let k = 1; while (k < T.length - 1 && T[k][0] < y) k++; const a = T[k - 1], b = T[k], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1), s = t * t * (3 - 2 * t) * 0.5 + t * 0.5; return [lerp(a[1], b[1], s), lerp(a[2], b[2], s), lerp(a[3], b[3], s)]; }
const torsoPt = (P, y, a, grow = 0) => { const [zc, rx, rz] = torsoAt(P, y); return V((rx + grow) * Math.sin(a), y, zc + (rz + grow) * Math.cos(a)); };
const torsoSkin = (y) => y > 690 ? [['chest', 1]] : y > 600 ? mixSk([[[['chest', 1]], sst(600, 690, y)], [[['spine', 1]], 1 - sst(600, 690, y)]]) : y > 520 ? mixSk([[[['spine', 1]], sst(520, 600, y)], [[['hips', 1]], 1 - sst(520, 600, y)]]) : [['hips', 1]];
function torso(S, P) {
  // the bare chest and shoulders' middle, from the neck down under the corset
  S.part('chestSkin', { mat: MAT.skin, grp: 'skin', dens: 2.4, bone: 'chest' }); let i0 = S.T.length;
  const yb = P.corset.top - 8;
  surf(S, { rows: 10, n: 20, pt: (v, a) => torsoPt(P, lerp(756, yb, v), a), skin: v => torsoSkin(lerp(756, yb, v)), f: { e: [0.2, 0.2, 0.2] } });
  // both forms: a band of black lace just above the corset (bare skin above it, as drawn)
  for (let i = i0; i < S.T.length; i++) { const t = S.T[i], y = (t.v[0].p.y + t.v[1].p.y + t.v[2].p.y) / 3; if (y < (HARE ? 720 : 740)) { t.f.mat = MAT.lace; t.f.grp = 'underTop'; } }
  if (S.hi) S.subdivide(i0, S.sub * 0.9, 0.08);
  // the corset: its top a gentle sweetheart (the witch) or straight (the hare), its foot pointed at the front
  const C = P.corset;
  S.part('corset', { mat: MAT.corset, grp: 'corset', dens: 2.2, bone: 'chest' }); i0 = S.T.length;
  const topY = a => C.top - (HARE ? 0 : 6 * Math.exp(-((a / 0.22) ** 2)) - 4 * Math.exp(-(((Math.abs(a) - 0.5) / 0.3) ** 2)) * -1), botY = a => lerp(C.bot, C.back, sst(1.2, 2.6, Math.abs(((a + PI) % (2 * PI)) - PI))) - C.point * Math.exp(-((a / 0.5) ** 2));
  surf(S, { rows: 12, n: 26, pt: (v, a) => { const aa = ((a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI, y = lerp(topY(aa), botY(aa), v); return torsoPt(P, y, a, 2.6 + 1.5 * Math.cos(a * 4) * 0); }, skin: (v, a) => torsoSkin(lerp(C.top, C.bot, v)), f: { e: [0.35, 0.35, 0.35] } });
  if (S.hi) S.subdivide(i0, S.sub * 1.1, 0.2);
  // the black lace band along the corset's top
  S.part('lace', { mat: MAT.lace, grp: 'lace', dens: 2, bone: 'chest' }); i0 = S.T.length;
  surf(S, { rows: 2, n: 40, stagger: false, pt: (v, a, i, k) => { const aa = ((a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI, y = topY(aa) + lerp(9, -1, v) + (i === 0 ? (k % 2 ? 3 : -1) : 0); return torsoPt(P, y, a, 3.4 + v * 0.6); }, f: { e: [0.4, 0.4, 0.4] }, skin: () => [['chest', 1]] });
  if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.1);
  // the trousers over the hips, down into the legs
  S.part('pelvis', { mat: MAT.peplum, grp: 'trousers', dens: 1.6, bone: 'hips' }); i0 = S.T.length;
  surf(S, { rows: 8, n: 22, pt: (v, a) => torsoPt(P, lerp(606, 452, v), a, 0.5), skin: v => torsoSkin(lerp(606, 452, v)), cap: 'end' });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.12);
  if (HARE) {
    // the hare's corset is laced up the back (as drawn): a dark opening between two rows of eyelets, the cord crossing five times
    const yT = P.corset.top - 5, n = 5, dy = 14, at = (x, y, g) => { const r = torsoAt(P, y)[1]; return torsoPt(P, y, PI - Math.asin(clamp(x / r, -1, 1)), g); };
    S.part('lacing', { mat: MAT.leather, grp: 'lacing', dens: 3, bone: 'chest' }); i0 = S.T.length;
    surf(S, { rows: 6, n: 4, a0: PI - 0.11, a1: PI + 0.11, stagger: false, pt: (v, a) => torsoPt(P, lerp(yT + 2, yT - n * dy - 4, v), a, 2.2), skin: v => torsoSkin(lerp(yT, yT - n * dy, v)), inside: () => V(0, yT - 40, 0) });
    for (let k = 0; k < n; k++) for (const sgn of [1, -1]) { const y0 = yT - k * dy, y1 = y0 - dy;
      loft(S, { spine: [at(sgn * 7, y0, 2.6).toArray(), at(0, (y0 + y1) / 2, 3.6).toArray(), at(-sgn * 7, y1, 2.6).toArray()], radius: [1.5, 1.7, 1.5], sides: 4, rings: 2, jitter: 0, stagger: false, cap: false, skin: () => torsoSkin(y0) }); }
    facetUV(S, i0);
    S.part('eyelets', { mat: MAT.gold, grp: 'silver', dens: 4, bone: 'chest' }); i0 = S.T.length;
    for (let k = 0; k <= n; k++) for (const x of [-7, 7]) { const c = at(x, yT - k * dy, 2.4), nn = c.clone().sub(V(0, c.y, torsoAt(P, c.y)[0])).setY(0).normalize(); stud(S, c, nn, 1.8, () => torsoSkin(c.y), 6); }
    facetUV(S, i0);
  }
}
// the straps over the shoulders: blue, from the corset's top front to its top back
function straps(S, P) {
  S.part('strap', { mat: HARE ? MAT.corset : MAT.leather, grp: 'strap', dens: 2.4, bone: 'chest' }); const i0 = S.T.length;
  const xs = HARE ? 44 : 46, pts = [];
  for (let k = 0; k <= 14; k++) { const t = k / 14, a = lerp(0.62, PI - 0.55, t), y = lerp(P.corset.top - 2, P.corset.top - 6, t) + (752 - P.corset.top) * Math.sin(t * PI) ** 0.7;
    const [zc, rx, rz] = torsoAt(P, Math.min(y, 748)); pts.push(V(xs + 8 * Math.sin(t * PI), y, zc + (rz + 3.5) * Math.cos(a) * 1.0)); }
  ribbon(S, pts, HARE ? 15 : 16, p => p.y > 720 ? [['chest', 1]] : [['chest', 1]], p => V(0.2 * Math.sign(p.x), 0.5 * Math.sin(1), p.z - 22).normalize());
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.1);
  // the strap's gold: a square buckle (the witch) or a gold ring (the hare) just above the corset at the front, and at the back
  S.part('strapGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'chest' }); const j0 = S.T.length;
  for (const [t, s] of [[0.12, 1], [0.86, -1]]) { const p = pts[Math.round(t * 14)], n = V(0, 0.1, s).normalize(), ax = V(1, 0, 0), ay = V().crossVectors(n, ax).normalize();
    if (HARE) ringLoop(S, p.clone().addScaledVector(n, 3), ax, ay, 9, 2.4, one('chest'), 16, 6); else buckle(S, p.clone().addScaledVector(n, 2), ax, ay, n, 10, 8, 2.4, one('chest')); }
  facetUV(S, j0); if (S.hi) S.subdivide(j0, S.sub * 0.5, 0);
  S.mirrorX(i0);   // and the same over her right shoulder
}

// ------------------------------------------------------------------ arms: the bare shoulder and arm, the sleeve, the wrist cuff, the hand
function armPt(P, t) { const A = P.arm, a = V(...A.sh), e = V(...A.el), w = V(...A.wr); return t <= 1 ? a.clone().lerp(e, t) : e.clone().lerp(w, t - 1); }
function arm(S, P) {
  const A = P.arm, sh = A.sh, el = A.el, wr = A.wr, L3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  S.part('arm', { mat: MAT.skin, grp: 'skin', dens: 2.2, bone: 'upperArm_L' }); let i0 = S.T.length;
  // from inside the shoulder top, round the deltoid, down the upper arm and the forearm to the wrist
  loft(S, { spine: [[sh[0] - 34, sh[1] + 22, sh[2]], [sh[0] - 12, sh[1] + 14, sh[2]], sh, L3(sh, el, 0.5), el, L3(el, wr, 0.5), wr],
    radius: [[16, 20], [A.r0 + 3, A.r0 + 4], [A.r0 + 1, A.r0 + 1], [A.r0 - 1, A.r0], [A.r1, A.r1], [A.r1 - 1, A.r1 - 0.5], [A.r2, A.r2 + 1]], sides: 12, rings: 16, jitter: 0.03, seed: 41, cap: false, up0: [0, 0, 1], f: { e: [0.2, 0.2, 0.2] },
    skin: t => t < 0.18 ? mixSk([[[['shoulder_L', 1]], 1 - sst(0.05, 0.18, t)], [[['upperArm_L', 1]], sst(0.05, 0.18, t)]]) : t < 0.6 ? mixSk([[[['upperArm_L', 1]], 1 - sst(0.5, 0.62, t)], [[['lowerArm_L', 1]], sst(0.5, 0.62, t)]]) : mixSk([[[['lowerArm_L', 1]], 1 - sst(0.94, 1, t) * 0.5], [[['hand_L', 1]], sst(0.94, 1, t) * 0.5]]) });
  if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.08);
  // the sleeve
  const d1 = V(el[0] - sh[0], el[1] - sh[1], el[2] - sh[2]).normalize(), u1 = V(0, 0, 1).addScaledVector(d1, -d1.z).normalize(), w1 = V().crossVectors(d1, u1);
  const sleeveSk = (t) => t < 0.15 ? mixSk([[[['shoulder_L', 1]], 0.6], [[['upperArm_L', 1]], 0.4]]) : t < 0.8 ? mixSk([[[['upperArm_L', 1]], 1 - sst(0.35, 0.8, t) * 0.5], [[['sleeve_L', 1]], sst(0.35, 0.8, t) * 0.5]]) : t < 1.05 ? mixSk([[[['upperArm_L', 1]], 0.5], [[['sleeve_L', 1]], 0.5]]) : mixSk([[[['lowerArm_L', 1]], 0.7], [[['sleeve_L', 1]], 0.3]]);
  if (!HARE) {
    // the witch: a puffed off-shoulder sleeve in two tiers, cut through with diamonds (top band: big diamonds; ruffle: a row of small ones, a pointed hem)
    const R = t => t < 0 ? lerp(29, 33, sst(-0.4, 0, t)) : lerp(33, 40, sst(0, 0.38, t)) - 2 * sst(0.55, 0.75, t);
    const pt = (t, a, out = 0) => { const c = armPt(P, Math.max(0, t)).addScaledVector(d1, Math.min(0, t) * 100); return c.addScaledVector(u1, (R(t) + out) * Math.cos(a) * 0.82).addScaledVector(w1, (R(t) + out) * Math.sin(a)); };
    S.part('sleeve', { mat: MAT.sleeve, grp: 'sleeve', dens: 1.8, bone: 'upperArm_L' }); i0 = S.T.length;
    // the top band
    cutwork(S, { rows: 2, n: 14, cw: 16, ch: 16, pt: (v, a) => pt(lerp(-0.42, 0.02, v), a), inside: (i, k) => armPt(P, 0).addScaledVector(d1, -20), skin: v => sleeveSk(v * 0.15), hole: (i, k) => i === 1 ? 0.78 : 0.0 });
    // the ruffle, its rim rolled out a little, a pointed hem
    cutwork(S, { rows: 4, n: 16, cw: 16, ch: 16, pt: (v, a, i, k) => { const p = pt(lerp(0.02, 0.74, v), a, 3 * v), down = v >= 0.999 && k % 2 === 1 ? 14 : 0; return p.addScaledVector(d1, down); }, inside: (i, k) => armPt(P, 0.35), skin: v => sleeveSk(lerp(0.1, 0.9, v)), hole: (i, k) => i === 1 ? 0.82 : i === 2 ? 0.8 : i === 3 ? 0.5 * (k % 2) : 0.3 });
    S.lining(i0, 0.7, { grp: 'sleeveIn', dens: 0.8 });
    if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.12);
    S.part('sleeveGap', { mat: MAT.lace, grp: 'sleeveGap', dens: 0.8, bone: 'upperArm_L' }); i0 = S.T.length;
    cutwork(S, { rows: 2, n: 14, cw: 16, ch: 16, pt: (v, a) => pt(lerp(-0.42, 0.02, v), a, -2.2), inside: (i, k) => armPt(P, 0).addScaledVector(d1, -20), skin: v => sleeveSk(v * 0.15), hole: () => 0 });
    cutwork(S, { rows: 4, n: 16, cw: 16, ch: 16, pt: (v, a) => pt(lerp(0.02, 0.62, v), a, 3 * v - 2.2), inside: (i, k) => armPt(P, 0.35), skin: v => sleeveSk(lerp(0.1, 0.9, v)), hole: () => 0 });
    // the rolled seam between the tiers and at the top
    S.part('sleeveRoll', { mat: MAT.sleeve, grp: 'sleeve', dens: 2, bone: 'upperArm_L' }); i0 = S.T.length;
    for (const t of [-0.42, 0.02]) { const sp = []; for (let k = 0; k <= 20; k++) sp.push(pt(t, k / 20 * 2 * PI, 1.5).toArray()); loft(S, { spine: sp, radius: [3.2], sides: 5, rings: 20, jitter: 0.1, seed: 47, cap: false, skin: () => sleeveSk(t < 0 ? 0 : 0.2), up0: d1.toArray() }); }
    if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.1);
  } else {
    // the hare: a lattice sleeve, dark straps crossing in diamonds, from a ruffled band at the shoulder down past the elbow to points on the forearm
    const R = t => lerp(27, 23, sst(0, 1.3, t)) + 4 * Math.exp(-(((t - 0.05) / 0.15) ** 2));
    const pt = (t, a, out = 0) => { const c = armPt(P, Math.max(0, t)).addScaledVector(d1, Math.min(0, t) * 100), dd = t < 1 ? d1 : V(wr[0] - el[0], wr[1] - el[1], wr[2] - el[2]).normalize(), uu = V(0, 0, 1).addScaledVector(dd, -dd.z).normalize(), ww = V().crossVectors(dd, uu); return c.addScaledVector(uu, (R(t) + out) * Math.cos(a)).addScaledVector(ww, (R(t) + out) * Math.sin(a)); };
    S.part('sleeve', { mat: MAT.sleeve, grp: 'sleeve', dens: 1.8, bone: 'upperArm_L' }); i0 = S.T.length;
    lattice(S, { rows: 20, n: 9, twist: 3.2, w: 5, R: v => R(lerp(-0.12, 1.42, v)), pt: (v, a, out) => pt(lerp(-0.12, 1.42, v), a, out), inside: v => armPt(P, lerp(-0.12, 1.42, v)), skin: v => sleeveSk(lerp(-0.12, 1.42, v)) });
    S.lining(i0, 0.6, { grp: 'sleeveIn', dens: 0.8 });
    if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.12);
    // the ruffled band at the top of the sleeve
    S.part('sleeveRoll', { mat: MAT.lace, grp: 'lace', dens: 2, bone: 'upperArm_L' }); i0 = S.T.length;
    surf(S, { rows: 2, n: 22, pt: (v, a, i, k) => pt(lerp(-0.16, -0.04, v), a, 3 + (i === 2 ? (k % 2 ? 3 : 0) : 0)), skin: () => sleeveSk(0), inside: () => armPt(P, 0).addScaledVector(d1, -10) });
    if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.1);
  }
  // the wrist cuff: a leather band with gold studs (the hare's sits over her glove)
  S.part('cuff', { mat: MAT.leather, grp: 'cuff', dens: 2.4, bone: 'lowerArm_L' }); i0 = S.T.length;
  const d2 = V(wr[0] - el[0], wr[1] - el[1], wr[2] - el[2]).normalize(), cw = V(...wr).addScaledVector(d2, HARE ? -14 : -12);
  loft(S, { spine: [cw.clone().addScaledVector(d2, -9).toArray(), cw.toArray(), cw.clone().addScaledVector(d2, 9).toArray()], radius: HARE ? [A.r2 + 6, A.r2 + 6.5, A.r2 + 6] : [A.r2 + 5, A.r2 + 5.5, A.r2 + 5], sides: 10, rings: 2, jitter: 0.03, seed: 53, cap: false, stagger: false, up0: [0, 0, 1], skin: one('lowerArm_L') });
  for (const s of [-1, 1]) loft(S, { spine: [cw.clone().addScaledVector(d2, s * 9).toArray(), cw.clone().addScaledVector(d2, s * 9.4).toArray()], radius: [A.r2 + 5.5, A.r2 + 1], sides: 10, rings: 1, jitter: 0, stagger: false, cap: false, up0: [0, 0, 1], skin: one('lowerArm_L') });
  if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.08);
  S.part('cuffGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'lowerArm_L' }); i0 = S.T.length;
  { const u = V(0, 0, 1).addScaledVector(d2, -d2.z).normalize(), w = V().crossVectors(d2, u);
    for (let k = 0; k < 7; k++) { const a = -1.4 + k * 0.5, o = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)); for (const s of [-4.5, 4.5]) stud(S, cw.clone().addScaledVector(d2, s).addScaledVector(o, A.r2 + 6), o, 1.8, one('lowerArm_L'), 5); } }
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.5, 0);
  if (HARE) { // the glove's cuff up the forearm, under the leather band
    S.part('gloveCuff', { mat: MAT.glove, grp: 'glove', dens: 2.2, bone: 'lowerArm_L' }); i0 = S.T.length;
    loft(S, { spine: [V(...wr).addScaledVector(d2, -34).toArray(), V(...wr).addScaledVector(d2, -20).toArray(), V(...wr).toArray(), V(...wr).addScaledVector(d2, 4).toArray()], radius: [A.r2 + 6, A.r2 + 4.5, A.r2 + 2, A.r2 + 1.5], sides: 10, rings: 4, jitter: 0.04, seed: 55, cap: false, up0: [0, 0, 1],
      skin: t => mixSk([[[['lowerArm_L', 1]], 1 - sst(0.7, 1, t) * 0.5], [[['hand_L', 1]], sst(0.7, 1, t) * 0.5]]) });
    loft(S, { spine: [V(...wr).addScaledVector(d2, -34).toArray(), V(...wr).addScaledVector(d2, -35).toArray()], radius: [A.r2 + 6, A.r2 + 1], sides: 10, rings: 1, jitter: 0, stagger: false, cap: false, up0: [0, 0, 1], skin: one('lowerArm_L') });
    if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.1);
  }
  hand(S, P);
}
// the hand, her left (Pip's, slimmer): its bones hand, fingers (the knuckles), fingersTip (the middle joints), thumb, and grip, the point a handle passes through
export function handFrame(P, raw = false) {
  const wr = V(...P.arm.wr), tilt = 0.42 + P.hand.tilt, roll = P.hand.roll ?? 0.6;
  const d = V(Math.sin(tilt), -Math.cos(tilt), 0.03).normalize();
  const n = V(Math.cos(roll), 0, Math.sin(roll)); n.addScaledVector(d, -n.dot(d)).normalize();
  const w = V().crossVectors(d, n).normalize();
  if (raw || !HARE) return { wr: raw ? wr : wr.multiplyScalar(K), d, w, n };
  const F = fitOf(rawBones(P));   // the hare's hand where her fitted arm puts it
  return { wr: F.pt('lowerArm_L', wr).multiplyScalar(K), d: F.dir('lowerArm_L', d), w: F.dir('lowerArm_L', w), n: F.dir('lowerArm_L', n) };
}
function hand(S, P) {
  const { wr, d, w, n } = handFrame(P, true), s = P.hand.len, sw = P.hand.wid, hs = one('hand_L');
  const at = (a, b, c) => wr.clone().addScaledVector(d, a * s).addScaledVector(w, b * sw).addScaledVector(n, c * sw);
  const glove = HARE, M = glove ? MAT.glove : MAT.skin, k = glove ? 1.08 : 1;
  S.part('hand', { mat: M, grp: glove ? 'glove' : 'hand', dens: 5, bone: 'hand_L' }); const i0 = S.T.length;
  loft(S, { spine: [at(-8, 1.5, 0).toArray(), at(0, 2, 0).toArray(), at(9, 3, 0.4).toArray(), at(18, 3, 0.8).toArray(), at(25, 2.5, 0.6).toArray(), at(30, 2, 0.2).toArray()],
    radius: [[6.4, 10], [6.2, 10.6], [6.4, 14], [6.1, 16.2], [5.6, 17], [4.8, 17]].map(([a, b]) => [a * sw * k, b * sw * k]), sides: 12, rings: 7, jitter: 0.012, seed: 51, cap: 'start', up0: n.toArray(), skin: hs, f: { e: [0.2, 0.2, 0.2] } });
  const F = [[12.2, 31, 4.0, 0.13, 0.03], [4, 35, 4.1, 0.15, -0.03], [-4.2, 33, 3.95, 0.18, -0.09], [-11.6, 26.5, 3.5, 0.22, -0.16]];
  const fsk = t => t < 0.2 ? [['hand_L', 1]] : t < 0.55 ? mixSk([[[['hand_L', 1]], 1 - sst(0.2, 0.32, t)], [[['fingers_L', 1]], sst(0.2, 0.32, t)]]) : mixSk([[[['fingers_L', 1]], 1 - sst(0.55, 0.65, t)], [[['fingersTip_L', 1]], sst(0.55, 0.65, t)]]);
  F.forEach(([off, len, r, curl, fanA], fi) => {
    const base = at(28.5, off, -0.2), dir = d.clone().multiplyScalar(Math.cos(fanA)).addScaledVector(w, Math.sin(fanA)).normalize();
    const pts = [base.clone().addScaledVector(dir, -5)], seg = [0.44, 0.31, 0.25].map(q => q * len * s); let p = base.clone(), dd = dir.clone(); pts.push(p.clone());
    seg.forEach((L, q) => { dd.addScaledVector(n, -curl * (1 + q * 0.5)).normalize(); p = p.clone().addScaledVector(dd, q === 2 ? L * 0.85 : L); pts.push(p.clone()); });
    const rad = [r + 0.3, r + 0.4, r * 0.95, r * 0.88, r * 0.72].map(x => x * sw * k);
    loft(S, { spine: pts.map(q => q.toArray()), radius: rad.map(x => [x * 0.86, x]), sides: 9, rings: 10, jitter: 0.01, seed: 60 + fi, up0: n.toArray(), cap: true, skin: fsk, f: { e: [0.15, 0.15, 0.15], finger: fi } });
  });
  const tb = [at(0, 8, -4.5), at(8, 15.5, -5), at(15.5, 22.5, -5.2), at(23, 28, -5), at(30, 31.5, -4.6), at(35, 33, -4.2)];
  loft(S, { spine: tb.map(q => q.toArray()), radius: [[6.5, 8.5], [6, 7.2], [4.8, 5.6], [4.3, 4.8], [3.9, 4.2], [2.8, 3]].map(([a, b]) => [a * sw * k, b * sw * k]), sides: 9, rings: 9, jitter: 0.01, seed: 70, up0: n.toArray(), cap: true,
    skin: t => mixSk([[[['hand_L', 1]], 1 - sst(0.1, 0.35, t)], [[['thumb_L', 1]], sst(0.1, 0.35, t)]]), f: { e: [0.15, 0.15, 0.15], finger: 4 } });
  if (S.hi) S.subdivide(i0, S.sub * 0.45, 0.03);
}

// ------------------------------------------------------------------ legs and boots
function legPrint(S, P) {
  const L = P.leg, legT = S.T.filter(t => t.f.part === 'leg').map(t => t.v.map(v => v.p.clone()));
  const axis = y => y > L.knee[1] ? V(...L.hip).lerp(V(...L.knee), (L.hip[1] - y) / (L.hip[1] - L.knee[1])) : V(...L.knee).lerp(V(...L.ank), (L.knee[1] - y) / (L.knee[1] - L.ank[1]));
  S.part('print', { mat: MAT.trousers, grp: 'trouserPrint', dens: 3, bone: 'thigh_L' }); const i0 = S.T.length;
  let row = 0;
  for (let y = 200; y < 455; y += 25, row++) for (let k = 0; k < 8; k++) {
    const a = (k + (row % 2) * 0.5) / 8 * 2 * PI + 0.3 * hash(row, k), c = axis(y), dir = V(Math.sin(a), 0, Math.cos(a)), h = ray(legT, c.clone().addScaledVector(dir, 200), dir.clone().negate()); if (!h) continue;
    const n = h.n.clone(), ax = V().crossVectors(V(0, 1, 0), n).normalize(), ay = V().crossVectors(n, ax).normalize(), ctr = h.p.clone().addScaledVector(n, 0.7), r0 = 8.5 + 1.5 * hash(k, row, 3), rot = hash(row, k, 9) * PI;
    const sk = y > L.knee[1] + 40 ? [['thigh_L', 1]] : y > L.knee[1] - 40 ? [['thigh_L', 0.5], ['shin_L', 0.5]] : [['shin_L', 1]];
    const pts = Array.from({ length: 12 }, (_, q) => { const b = rot + q / 12 * 2 * PI, rr = q % 2 ? r0 * 0.42 : r0; return { p: ctr.clone().addScaledVector(ax, rr * Math.cos(b)).addScaledVector(ay, rr * Math.sin(b)), sk }; });
    const cc = { p: ctr.clone().addScaledVector(n, 0.2), sk };
    for (let q = 0; q < 12; q++) S.tri(cc, pts[q], pts[(q + 1) % 12], { out: n, e: [0, 0, 0] });
  }
  facetUV(S, i0);
}
function legsAndBoots(S, P) {
  const L = P.leg, B = P.boot, k = B.k, kx = B.kx;
  S.part('leg', { mat: MAT.peplum, grp: 'trousers', dens: 1.5, bone: 'thigh_L' }); let i0 = S.T.length;
  loft(S, { spine: [[L.hip[0] - 6, L.hip[1] + 14, L.hip[2] - 2], L.hip, [lerp(L.hip[0], L.knee[0], 0.5), lerp(L.hip[1], L.knee[1], 0.5), lerp(L.hip[2], L.knee[2], 0.5) + 4], L.knee, [lerp(L.knee[0], L.ank[0], 0.5), lerp(L.knee[1], L.ank[1], 0.5), lerp(L.knee[2], L.ank[2], 0.5)], L.ank],
    radius: [[L.r[0][0] + 6, L.r[0][1] + 6], [L.r[0][0] + 4, L.r[0][1] + 3], [L.r[0][0] - 4, L.r[0][1] - 4], L.r[1], [L.r[1][0] + 1, L.r[1][1] + 1], L.r[2]], sides: 12, rings: 12, jitter: 0.08, seed: 31, cap: false, up0: [1, 0, 0],
    skin: t => t < 0.12 ? mixSk([[[['hips', 1]], 1 - sst(0, 0.12, t)], [[['thigh_L', 1]], sst(0, 0.12, t)]]) : mixSk([[[['thigh_L', 1]], 1 - sst(0.5, 0.66, t)], [[['shin_L', 1]], sst(0.5, 0.66, t)]]) });
  // the folds: a few long diagonal creases, deeper at the knee and where the cloth bunches over the boot
  { const axis = y => y > L.knee[1] ? V(...L.hip).lerp(V(...L.knee), (L.hip[1] - y) / (L.hip[1] - L.knee[1])) : V(...L.knee).lerp(V(...L.ank), (L.knee[1] - y) / (L.knee[1] - L.ank[1]));
    const done = new Set(); for (let i = i0; i < S.T.length; i++) for (const v of S.T[i].v) { if (done.has(v.p)) continue; done.add(v.p); const y = v.p.y; if (y > L.hip[1] - 6) continue;
      const c = axis(y), r = v.p.clone().sub(c).setY(0), a = Math.atan2(r.x, r.z), k = (0.6 + 0.8 * Math.exp(-(((y - L.knee[1]) / 40) ** 2)) + 0.9 * sst(230, 170, y)) * sst(430, 380, y);
      const d = k * (2.6 * Math.sin(0.055 * y + 2 * a) + 1.6 * Math.sin(0.11 * y - 3 * a + 1.3)); v.p.addScaledVector(r.normalize(), d); } }
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.12);
  if (HARE) legPrint(S, P);
  const bx = B.x, bz = B.z, fs = one('foot_L'), sh = one('shin_L');
  const F3 = (x, y, z) => V(bx + x, y, bz + z);
  S.part('boot', { mat: MAT.boot, grp: 'boot', dens: 2.2, bone: 'foot_L' }); i0 = S.T.length;
  // the shaft, from the cuff down to the ankle, then the foot (Kore's and Pip's boot, her size)
  loft(S, { spine: [[bx - 1, B.top - 6, bz - 1], [bx - 1, lerp(B.top, 60, 0.4), bz], [bx, 88, bz + 1], [bx, 62, bz + 5], [bx + 1, 40, bz + 12]],
    radius: [[27, 31], [24, 28], [23, 27], [26, 32], [30, 37]], sides: 12, rings: 9, jitter: 0.07, seed: 33, cap: false, up0: [1, 0, 0],
    skin: t => t < 0.55 ? sh() : fs() });
  const FT = [[-36, 22, 16, 26], [-18, 28, 21, 31], [6, 32, 21, 30], [30, 34, 19, 28], [54, 35, 16, 26], [76, 34, 13.5, 23], [92, 30, 11, 20], [104, 24, 8, 18], [110, 16, 5, 17]];
  loft(S, { spine: FT.map(([z, , , y]) => F3(0, y * k * 0.95 + 6, z * k).toArray()), radius: FT.map(([, w, h]) => [w * kx, h * k]), sides: 12, rings: 9, jitter: 0.06, seed: 35, up0: [1, 0, 0], skin: fs, cap: true, sq: 0.6 });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.1);
  // the sole and the heel block
  S.part('sole', { mat: MAT.boot, grp: 'sole', dens: 2.2, bone: 'foot_L' }); i0 = S.T.length;
  const W = [[-41, 0], [-39, 14], [-31, 21.5], [6, 29], [30, 33], [58, 35], [82, 33.5], [99, 28], [108, 18], [112, 0]];
  const wAt = z => { let q = 1; while (q < W.length - 1 && W[q][0] < z) q++; const a = W[q - 1], b = W[q], t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1); return lerp(a[1], b[1], t); };
  const slab = (z0, z1, y0, y1, grow = 0) => {
    const KK = 10, zs = Array.from({ length: KK + 1 }, (_, i) => lerp(z0, z1, i / KK)), ring = y => [...zs.map(z => [wAt(z) + grow, z]), ...zs.slice().reverse().map(z => [-(wAt(z) + grow), z])].map(([x, z]) => ({ p: F3(x * kx, y, z * k), sk: fs() }));
    const top = ring(y1), bot = ring(y0), n = top.length, ctr = F3(0, (y0 + y1) / 2, (z0 + z1) / 2 * k), ct = { p: F3(0, y1, (z0 + z1) / 2 * k), sk: fs() }, cb = { p: F3(0, y0, (z0 + z1) / 2 * k), sk: fs() };
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; S.tri(ct, top[i], top[j], { inside: ctr }); S.tri(cb, bot[j], bot[i], { inside: ctr }); S.quad(top[i], top[j], bot[j], bot[i], { inside: ctr, E: [1, 0.3, 1, 0.3] }); }
  };
  freshChart(S); const s0 = S.T.length;
  slab(-41, 112, HARE ? 9 : 12, HARE ? 16 : 19, 1.8); slab(30, 112, 0, HARE ? 9 : 12, 1.0); slab(-41, 4, 0, HARE ? 9 : 12, 1.4);
  facetUV(S, s0);
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.06);
  // the cuff at the top
  S.part('bootCuff', { mat: MAT.boot, grp: 'bootCuff', dens: 2.2, bone: 'shin_L' }); i0 = S.T.length;
  const [cy0, cy1] = B.cuff, cR = B.cr, cz = bz - 3, cxx = bx - 1;
  loft(S, { spine: [[cxx, cy1, cz], [cxx, (cy0 + cy1) / 2, cz], [cxx, cy0, cz]], radius: [[cR[0] + 1.5, cR[1] + 1.5], [cR[0] + 0.5, cR[1] + 0.5], [cR[0], cR[1]]], sides: 12, rings: 2, jitter: 0.04, seed: 37, cap: false, stagger: false, up0: [1, 0, 0], skin: sh });
  loft(S, { spine: [[cxx, cy1 + 0.4, cz], [cxx, cy1 - 1, cz]], radius: [[cR[0] - 6, cR[1] - 6], [cR[0] + 1.5, cR[1] + 1.5]], sides: 12, rings: 1, jitter: 0, stagger: false, cap: false, up0: [1, 0, 0], skin: sh });
  loft(S, { spine: [[cxx, cy0 + 1, cz], [cxx, cy0 - 0.6, cz]], radius: [[cR[0], cR[1]], [cR[0] - 5, cR[1] - 5]], sides: 12, rings: 1, jitter: 0, stagger: false, cap: false, up0: [1, 0, 0], skin: sh });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.06);
  if (!HARE) {
    // the witch: two straps with square buckles round the shaft, one over the instep
    S.part('bootStrap', { mat: MAT.leather, grp: 'bootStrap', dens: 2.4, bone: 'shin_L' }); i0 = S.T.length;
    for (const [y, r] of [[126, [26, 30]]]) loft(S, { spine: [[cxx, y + 8, cz], [cxx, y - 8, cz]], radius: [r, r], sides: 14, rings: 1, jitter: 0, stagger: false, cap: false, up0: [1, 0, 0], skin: sh });
    { const pts = []; for (let q = 0; q <= 12; q++) { const a = lerp(-1.6, 1.6, q / 12); pts.push(F3(31 * kx * Math.sin(a) * 1.05, 44 + 10 * Math.cos(a), 30 + 26 * Math.cos(a))); } ribbon(S, pts, 14, () => fs(), p => V(p.x - bx, 0.6, 0.8).normalize()); }
    facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub, 0.08);
    S.part('bootGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'shin_L' }); i0 = S.T.length;
    buckle(S, V(cxx + 6, 126, cz + 31), V(1, 0, 0), V(0, 1, 0), V(0, 0, 1), 10, 9, 2.2, sh);
    buckle(S, F3(10, 52, 58), V(1, 0, -0.2).normalize(), V(0, 0.8, 0.6).normalize(), V(0.1, 0.6, 0.8).normalize(), 8, 7, 2, fs);
    for (let q = 0; q < 8; q++) { const a = -1.2 + q * 0.34; stud(S, V(cxx + (cR[0] + 2) * Math.sin(a), (cy0 + cy1) / 2, cz + (cR[1] + 2) * Math.cos(a)), V(Math.sin(a), 0, Math.cos(a)), 1.6, sh, 5); }
    facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.5, 0);
  } else {
    // the hare: laced up the front, gold eyelets in pairs, the laces crossing between them
    S.part('bootGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'shin_L' }); i0 = S.T.length;
    const eye = []; for (let q = 0; q < 7; q++) { const y = lerp(140, 58, q / 6), z = q < 5 ? bz + 33 : bz + 33 + (q - 4) * 12, half = lerp(9, 11, q / 6);
      for (const s of [-1, 1]) { const c = V(bx - 2 + s * half, y, z + (q >= 5 ? 0 : 0)); eye.push([c, q, s]); ringLoop(S, c, V(1, 0, 0), V(0, 1, 0), 2.6, 1.0, q < 4 ? sh : fs, 8, 4); } }
    facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.5, 0);
    S.part('lace', { mat: MAT.lace, grp: 'bootLace', dens: 4, bone: 'shin_L' }); i0 = S.T.length;
    for (let q = 0; q < 6; q++) { const a = eye[q * 2][0], b = eye[q * 2 + 1][0], c = eye[q * 2 + 2][0], d = eye[q * 2 + 3][0];
      for (const [p0, p1] of [[a, d], [b, c]]) loft(S, { spine: [p0.clone().add(V(0, 0, 1.5)).toArray(), p0.clone().lerp(p1, 0.5).add(V(0, 0, 2.6)).toArray(), p1.clone().add(V(0, 0, 1.5)).toArray()], radius: [1.3], sides: 4, rings: 2, jitter: 0, stagger: false, cap: true, skin: q < 4 ? sh : fs }); }
    facetUV(S, i0);
  }
}

// ------------------------------------------------------------------ the witch's head: cowl, lower mask, the strip of face with her eyes, the visor, the strap, the headband, the bun and curls
function witchHead(S, P) {
  const H = P.wHead, [hx, hy, hz] = H.c, [rx, ry, rz] = H.r;
  const head = (y, a, g = 0) => { const u = clamp((y - hy) / ry, -1, 1), s = Math.sqrt(1 - u * u); return V((rx + g) * s * Math.sin(a), y, hz + (rz + g) * s * Math.cos(a) + 6 * pos(Math.cos(a)) * s); };
  const hs = one('head');
  // the skull, hair-covered (the hair shows at the back and the sides)
  S.part('hairCap', { mat: MAT.hair, grp: 'hair', dens: 1.6, bone: 'head' }); let i0 = S.T.length;
  surf(S, { rows: 10, n: 18, pt: (v, a) => head(lerp(hy + ry - 2, 812, v), a), skin: () => [['head', 1]], cap: 'start' });
  if (S.hi) S.subdivide(i0, S.sub * 1.1, 0.4);
  // the strip of face across her eyes
  S.part('face', { mat: MAT.skin, grp: 'face', dens: 6, bone: 'head' }); i0 = S.T.length;
  surf(S, { rows: 6, n: 18, a0: -1.55, a1: 1.55, stagger: false, pt: (v, a) => head(lerp(880, 860, v), a, 1.2).add(V(0, 0, 2.5 * Math.cos(a) * (1 - Math.abs(v - 0.5)))), skin: () => [['head', 1]] });
  const core = snap(S, i0);
  if (S.hi) S.subdivide(i0, S.sub * 0.9, 0.0);
  return core;
}
function witchHeadRest(S, P) {
  const H = P.wHead, [hx, hy, hz] = H.c, [rx, ry, rz] = H.r;
  const head = (y, a, g = 0) => { const u = clamp((y - hy) / ry, -1, 1), s = Math.sqrt(1 - u * u); return V((rx + g) * s * Math.sin(a), y, hz + (rz + g) * s * Math.cos(a) + 6 * pos(Math.cos(a)) * s); };
  const hs = one('head'); let i0;
  // the visor: a shell of big facets over the brow, its lower edge a shallow V
  S.part('visor', { mat: MAT.mask, grp: 'mask', dens: 2.2, bone: 'head' }); i0 = S.T.length;
  surf(S, { rows: 3, n: 10, a0: -1.85, a1: 1.85, pt: (v, a) => { const yb = 874 - 2 * Math.cos(a) + 6 * (1 - Math.cos(a)); return head(lerp(yb, 906, v), a, 6 + 4 * Math.sin(v * PI) * Math.cos(a)); }, skin: () => [['head', 1]], inside: () => V(hx, hy + 20, hz), f: { e: [0.7, 0.7, 0.7] } });
  S.lining(i0, 0.6, { grp: 'mask', dens: 0.5 });
  if (S.hi) S.subdivide(i0, S.sub * 0.9, 0.15);
  // the lower mask: over the nose and down to a point under the chin
  S.part('mask', { mat: MAT.mask, grp: 'mask', dens: 2.2, bone: 'head' }); i0 = S.T.length;
  surf(S, { rows: 5, n: 12, a0: -1.8, a1: 1.8, pt: (v, a) => { const y = lerp(864 + 4 * (1 - Math.cos(a)), 812 + 18 * (1 - Math.cos(a)), v), ridge = 7 * Math.exp(-((a / 0.35) ** 2)) * Math.sin(lerp(0.4, 2.6, v)) ** 0.5, c = Math.cos(a);
      const p = head(y, a, 5 + 3 * c); p.z += ridge + 10 * c * sst(0.5, 1, v) * 0 + 2; if (v > 0.55) { const k2 = sst(0.55, 1, v); p.x *= 1 - 0.3 * k2; p.z = lerp(p.z, hz + 44 * Math.cos(a * 0.8), k2 * 0.7); } return p; },
    skin: () => [['head', 1]], inside: () => V(hx, hy - 20, hz), f: { e: [0.7, 0.7, 0.7] } });
  S.lining(i0, 0.6, { grp: 'mask', dens: 0.5 });
  if (S.hi) S.subdivide(i0, S.sub * 0.9, 0.15);
  // the cowl round her neck: three loose rolls of the mask's cloth, a point at the front over the chest
  S.part('cowl', { mat: MAT.mask, grp: 'cowl', dens: 1.8, bone: 'neck' }); i0 = S.T.length;
  surf(S, { rows: 9, n: 16, pt: (v, a, i) => { const y = lerp(830, 752, v) - 8 * sst(0.6, 1, v) * Math.exp(-((a / 0.6) ** 2)), roll = (i % 3 === 1 ? 4 : 0), r = lerp(30, 37, v) + roll, c = lerp(10, 8, v);
      return V(r * Math.sin(a) * 1.1, y, c + r * Math.cos(a) * 0.92 + 3 * Math.cos(a)); }, skin: v => blend('head', 'neck', sst(0, 0.4, v)).length > 1 ? mixSk([[[['head', 1]], 1 - sst(0, 0.4, v)], [[['neck', 1]], sst(0, 0.4, v) * (1 - sst(0.7, 1, v))], [[['chest', 1]], sst(0.7, 1, v)]]) : [['neck', 1]] });
  if (S.hi) S.subdivide(i0, S.sub * 1.0, 0.35);
  // the leather strap under the headband, all the way round and over the visor's top in front (studded with gold, as drawn), its two square buckles at her left temple
  const band = (th, dy = 0, dr = 0) => { const tilt = 44 * (Math.cos(th) * 0.5 + 0.5) ** 1.3, rz = lerp(60, 52, Math.cos(th) * 0.5 + 0.5); return V((55 + dr) * Math.sin(th), 868 + tilt + dy, 18 + (rz + dr) * Math.cos(th)); };
  const strapAt = (th, dy, dr) => { const p = band(th, dy, dr), q = head(p.y, th, 7.2 + dr); return Math.hypot(q.x, q.z - 18) > Math.hypot(p.x, p.z - 18) ? q : p; };   // over the visor where it stands out
  S.part('headStrap', { mat: MAT.leather, grp: 'headStrap', dens: 2.6, bone: 'head' }); i0 = S.T.length;
  surf(S, { rows: 1, n: 40, stagger: false, pt: (v, th) => strapAt(th, lerp(4, -8, v), 0.3 + v * 1.2), skin: () => [['head', 1]], inside: () => V(0, 880, 18) });
  if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.05);
  // the headband: blue, with the art's gold lattice and stars, an oval blue gem at the front
  S.part('headband', { mat: MAT.band, grp: 'headband', dens: 3, bone: 'head' }); i0 = S.T.length;
  surf(S, { rows: 3, n: 44, stagger: false, pt: (v, th) => band(th, lerp(36, 5, v), 1.5 + 2 * Math.sin(v * PI)), skin: () => [['head', 1]], inside: () => V(0, 890, 18) });
  for (const [dy, s] of [[36, 1], [5, -1]]) surf(S, { rows: 1, n: 44, stagger: false, pt: (v, th) => band(th, dy + s * 0, lerp(-4, 1.5, v)), skin: () => [['head', 1]], inside: () => V(0, 890 + s * 40, 18) });
  if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.05);
  S.part('headGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'head' }); i0 = S.T.length;
  { const c = band(0, 22, 5), n = V(0, 0.15, 1).normalize(); const sp = []; for (let k = 0; k <= 18; k++) { const a = k / 18 * 2 * PI; sp.push(c.clone().add(V(12.5 * Math.cos(a), 15 * Math.sin(a), 0)).toArray()); }
    loft(S, { spine: sp, radius: [2.6], sides: 6, rings: 18, jitter: 0, stagger: false, cap: false, skin: hs, up0: [0, 0, 1] });
    for (const th of [0.95, 1.18]) buckle(S, strapAt(th, -2, 2.4), V(Math.cos(th), 0, -Math.sin(th)), V(0, 1, 0), V(Math.sin(th), 0, Math.cos(th)), 5.5, 6, 1.8, hs);
    for (let k = 0; k < 30; k++) { const th = k / 30 * 2 * PI + 0.1; if (th > 0.8 && th < 1.35) continue; stud(S, strapAt(th, -2, 2.2), V(Math.sin(th), 0, Math.cos(th)), 1.6, hs, 5); } }
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.5, 0);
  S.part('headGem', { mat: MAT.gem, grp: 'gem', dens: 5, bone: 'head' }); i0 = S.T.length;
  { const c = band(0, 22, 5); loft(S, { spine: [c.clone().add(V(0, 0, -2)).toArray(), c.clone().add(V(0, 0, 3)).toArray(), c.clone().add(V(0, 0, 6)).toArray()], radius: [[11, 13.5], [9.5, 12], [4, 5]], sides: 10, rings: 2, jitter: 0, stagger: true, cap: true, skin: hs, up0: [1, 0, 0] }); }
  facetUV(S, i0);
  // the hair above the band, swept up into the bun; the bun: a thick coil, two and a half turns, high on the back of her head
  S.part('bun', { mat: MAT.hair, grp: 'hair', dens: 1.4, bone: 'hairBun' }); i0 = S.T.length;
  const bs = one('hairBun');
  surf(S, { rows: 4, n: 16, pt: (v, a) => { const p = head(lerp(906, hy + ry + 4, v), a, 8 - 4 * v); p.y += 10 * Math.sin(v * PI) * pos(Math.cos(a)); return p; }, skin: () => [['head', 1]], cap: 'end' });
  { const C = V(0, 940, -48), sp = [], rad = []; for (let k = 0; k <= 40; k++) { const t = k / 40, ang = t * 2.5 * 2 * PI, R = lerp(44, 8, t);
      sp.push([C.x + R * Math.cos(ang) * 1.05, C.y - 22 + 46 * t + 6 * Math.sin(ang), C.z + R * Math.sin(ang) * 0.9]); rad.push(lerp(24, 12, t)); }
    loft(S, { spine: sp, radius: rad.map(r => [r, r * 0.8]), sides: 8, rings: 60, jitter: 0.12, seed: 77, cap: true, up0: [0, 1, 0], twist: 6, skin: bs }); }
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.5);
}
// a curl: a chunky tube down a zigzag spine (Io's locks)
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
function witchCurls(S, P) {
  S.part('curls', { mat: MAT.hair, grp: 'hair', dens: 1.2, bone: 'head' }); const i0 = S.T.length;
  const side = y => mixSk([[[['head', 1]], 1 - sst(880, 840, y)], [[['curl_L', 1]], sst(880, 840, y) * (1 - sst(850, 815, y))], [[['curlTip_L', 1]], sst(850, 815, y)]]);
  const back = y => mixSk([[[['head', 1]], 1 - sst(900, 860, y)], [[['curlBack_L', 1]], sst(900, 860, y) * (1 - sst(860, 830, y))], [[['curlBackTip_L', 1]], sst(860, 830, y)]]);
  const L = [
    // beside the face, in front of the ear: [start, end, radius, kind]
    [[52, 884, 22], [56, 800, 20], 11, 's'], [[60, 880, -4], [66, 808, -10], 12, 's'],
    // behind the ear and down the back of the neck
    [[50, 892, -34], [58, 812, -42], 12, 'b'],
    // from under the bun, dangling at the back
    [[14, 924, -92], [20, 830, -100], 13, 'b'],
  ];
  L.forEach(([a, b, r, k], i) => lock(S, a, b, { r: r * 0.62, amp: 6, bow: 4, step: 14, seed: 90 + i, skin: t => { const y = lerp(a[1], b[1], t); return k === 'b' ? back(y) : side(y); } }));
  if (S.hi) S.subdivide(i0, S.sub * 1.1, 0.5);
}
function witchEyes(S, P, core) {
  // almond eyes, the upper lid low (she looks calm and a little down, as the turnaround draws her), a dark lash line, a warm brown iris
  const E = { x: 20, y: 869, r: 4.5, rx: 10.8, iris: 4.0, top: 0.62, bot: 0.88, tilt: 0.06 };
  const hitF = (x, y) => ray(core, V(x, y, 400), V(0, 0, -1)), hs = one('head');
  const h0 = hitF(E.x, E.y); if (!h0) return; const C = h0.p, nE = h0.n.clone().multiplyScalar(0.4).add(V(0.2, 0, 1).normalize().multiplyScalar(0.6)).normalize();
  const ax = V().crossVectors(V(0, 1, 0), nE).normalize(), ay = V().crossVectors(nE, ax).normalize();
  const dome = (u, v, lift) => { const q = C.clone().addScaledVector(ax, u).addScaledVector(ay, v); const h = ray(core, q.clone().addScaledVector(nE, 30), nE.clone().negate()) || ray(core, V(q.x, q.y, 400), V(0, 0, -1)); return (h ? h.p : q).addScaledVector(nE, 0.6 + lift); };
  const edge = u => { const x = u / E.rx, out = Math.max(0, x), s = Math.sqrt(Math.max(0, 1 - x * x)); return { top: E.r * E.top * (1 - 0.4 * out * out) * s + E.tilt * u, bot: -E.r * E.bot * (1 - 0.3 * out * out) * s + E.tilt * u }; };
  const keep = (u, v, m) => { u = clamp(u, -E.rx + m, E.rx - m); const e = edge(u); return [u, clamp(v, e.bot + m, e.top - m)]; };
  const disc = (part, grp, cu, cv, rx_, ry_, lift, n = 16) => { S.part(part, { mat: MAT.eye, grp, dens: 10, bone: 'head' }); const i0 = S.T.length; const M = 3;
    const at = (a, f) => { if (part === 'eyeWhite') { const U = rx_ * Math.cos(a), e = edge(U); return [f * U, f * (Math.sin(a) >= 0 ? e.top : e.bot)]; } return keep(cu + rx_ * f * Math.cos(a), cv + ry_ * f * Math.sin(a), 0.3); };
    const c0 = part === 'eyeWhite' ? [0, 0] : keep(cu, cv, 0.3), c = { p: dome(c0[0], c0[1], lift + 0.1), sk: hs() };
    const rings = Array.from({ length: M }, (_, m) => Array.from({ length: n }, (_, k) => { const a = k / n * 2 * PI, f = (m + 1) / M, [u, v] = at(a, f); return { p: dome(u, v, lift + 0.1 * (1 - f)), sk: hs() }; }));
    for (let k = 0; k < n; k++) S.tri(c, rings[0][k], rings[0][(k + 1) % n], { out: nE, e: [0, 0, 0] });
    for (let m = 1; m < M; m++) for (let k = 0; k < n; k++) { const k1 = (k + 1) % n; S.quad(rings[m - 1][k], rings[m][k], rings[m][k1], rings[m - 1][k1], { out: nE, E: [0, 0, 0, 0] }); }
    facetUV(S, i0, 1); };
  disc('eyeWhite', 'eyeWhite', 0, 0, E.rx, E.r, 0, 20);
  disc('iris', 'iris', -0.8, -1.4, E.iris, E.iris, 0.3, 16);
  disc('pupil', 'pupil', -0.8, -1.4, 2.2, 2.7, 0.5, 10);
  disc('eyeHi', 'eyeHi', 0.7, -0.1, 1.1, 1.1, 0.7, 8);
  // the upper lid and lashes: a dark heavy line along the top, flicked out at the outer corner; a soft crease above
  S.part('lid', { mat: MAT.eye, grp: 'lash', dens: 8, bone: 'head' }); let j0 = S.T.length;
  { const n = 14, pts = []; for (let k = 0; k <= n; k++) { const a = lerp(0.02 * PI, PI, k / n), u = E.rx * Math.cos(a), t = edge(u).top, th = 1.3 + 1.6 * Math.max(0, Math.cos(a)) ** 2;
      pts.push([{ p: dome((E.rx + th * 0.9) * Math.cos(a) + (k === 0 ? 2.5 : 0), t + th + (k === 0 ? 1.5 : 0), 0.9), sk: hs() }, { p: dome((E.rx - 0.6) * Math.cos(a), t - 0.8, 0.9), sk: hs() }]); }
    for (let k = 0; k < n; k++) S.quad(pts[k][0], pts[k + 1][0], pts[k + 1][1], pts[k][1], { out: nE, E: [0, 0, 0, 0] }); facetUV(S, j0, 1); }

}

// ------------------------------------------------------------------ the hare's head: skull and muzzle, eyes, glasses, nose, whiskers, ears, the dark brown mane, the headband with its bow
function hareHead(S, P) {
  const hs = one('head');
  S.part('skull', { mat: MAT.fur, grp: 'fur', dens: 2.6, bone: 'head' }); let i0 = S.T.length;
  const K_ = P.hSkull;
  loft(S, { spine: K_.map(k => [0, k[0], k[1]]), radius: K_.map(k => [k[2], k[3]]), sides: 14, rings: 10, jitter: 0.06, seed: 301, cap: 'end', up0: [1, 0, 0], skin: t => t < 0.12 ? mixSk([[[['neck', 1]], 0.5], [[['head', 1]], 0.5]]) : [['head', 1]] });
  const sk0 = S.T.length;
  S.part('muzzle', { mat: MAT.fur, grp: 'furWhite', dens: 3, bone: 'head' }); const m0 = S.T.length;
  const M = P.hMuzzle;
  loft(S, { spine: M.map(m => [m[0], m[1], m[2]]), radius: M.map(m => [m[3], m[4]]), sides: 10, rings: 8, jitter: 0.04, seed: 303, cap: 'end', up0: [1, 0, 0], skin: hs });
  const core = snap(S, i0);
  // the art's fur: grey-lavender over the head, cream on the muzzle, cheeks, chin and throat
  for (let i = i0; i < S.T.length; i++) { const t = S.T[i], [a, b, c] = t.v.map(v => v.p), n = triN(a, b, c).normalize(), ctr = V().add(a).add(b).add(c).multiplyScalar(1 / 3);
    const cream = (i >= m0 && !(n.y > 0.45 && ctr.y > 781)) || (ctr.y < 770 && ctr.z > 6 && n.z > -0.2) || (ctr.y < 784 && ctr.z > 30 && Math.abs(ctr.x) < 26);
    t.f.grp = cream ? 'furWhite' : 'fur'; }
  if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.2);
  return core;
}
function hareEars(S, P) {
  // the ear: a long blade on three bones, grey-lavender behind with a dark rim, a paler lavender hollow in front
  const E = P.ear, base = V(...E.base), mid = V(...E.mid), tip = V(...E.tip);
  const spine = t => t < 0.5 ? base.clone().lerp(mid, t * 2) : mid.clone().lerp(tip, (t - 0.5) * 2);
  const face = V(0.5, 0.15, 0.9).normalize(), es = t => t < 0.33 ? mixSk([[[['ear_L', 1]], 1 - sst(0.2, 0.33, t)], [[['earMid_L', 1]], sst(0.2, 0.33, t)]]) : mixSk([[[['earMid_L', 1]], 1 - sst(0.55, 0.7, t)], [[['earTip_L', 1]], sst(0.55, 0.7, t)]]);
  const wAt = t => E.w * (t < 0.12 ? lerp(0.55, 0.9, t / 0.12) : t < 0.5 ? lerp(0.9, 1, (t - 0.12) / 0.38) : lerp(1, 0.08, ((t - 0.5) / 0.5) ** 1.4));
  S.part('ear', { mat: MAT.fur, grp: 'earOut', dens: 2.4, bone: 'ear_L' }); let j0 = S.T.length;
  const lat = t => { const d = spine(Math.min(1, t + 0.02)).sub(spine(Math.max(0, t - 0.02))).normalize(); return V().crossVectors(d, face).normalize(); };
  surf(S, { rows: 12, n: 10, pt: (v, a) => { const t = v * 0.985, c = spine(t), l = lat(t), dn = V().crossVectors(l, spine(Math.min(1, t + 0.02)).sub(spine(Math.max(0, t - 0.02))).normalize()).normalize();
      return c.addScaledVector(l, wAt(t) * Math.sin(a)).addScaledVector(dn, E.d * (1 - 0.6 * t) * Math.cos(a) * (Math.cos(a) > 0 ? 0.5 : 1)); }, skin: v => es(v), cap: 'end', inside: (i) => spine(i / 12 + 0.04) });
  // the dark rim: every facet near the blade's edge, and the tip
  for (let i = j0; i < S.T.length; i++) { const t = S.T[i], c = t.v.reduce((q, v) => q.add(v.p), V()).multiplyScalar(1 / 3), vv = t.f.row / 12; const nn = triN(t.v[0].p, t.v[1].p, t.v[2].p).normalize(); if (vv > 0.86 || nn.dot(face) < -0.2) t.f.grp = 'earOut'; }
  // the inner ear: a paler hollow on the front face
  S.part('earIn', { mat: MAT.fur, grp: 'earIn', dens: 2.6, bone: 'ear_L' }); const k0 = S.T.length;
  surf(S, { rows: 9, n: 6, a0: -1.25, a1: 1.25, stagger: false, pt: (v, a) => { const t = lerp(0.06, 0.86, v), c = spine(t), l = lat(t), dn = V().crossVectors(l, spine(Math.min(1, t + 0.02)).sub(spine(Math.max(0, t - 0.02))).normalize()).normalize();
      return c.addScaledVector(l, wAt(t) * 0.72 * Math.sin(a)).addScaledVector(dn, -E.d * 0.3 + 1.5 * Math.cos(a) - 2.5 * (1 - Math.abs(Math.sin(a)))); }, skin: v => es(lerp(0.06, 0.86, v)), inside: () => V(0, 0, 900).multiplyScalar(-1) });
  if (S.hi) S.subdivide(j0, S.sub * 0.8, 0.08);
}
function hareFace(S, P, core) {
  const E = P.eye, hs = one('head'), hitF = (x, y) => ray(core, V(x, y, 400), V(0, 0, -1));
  const h0 = ray(core, V(E.x + 0.35 * 410, E.y, 470), V(-0.35, 0, -1).normalize()); const C = h0.p, nE = h0.n.clone().multiplyScalar(0.35).add(V(0.3, 0.03, 1).normalize().multiplyScalar(0.65)).normalize();
  const ax = V().crossVectors(V(0, 1, 0), nE).normalize(), ay = V().crossVectors(nE, ax).normalize();
  const dome = (u, v, lift) => { const q = C.clone().addScaledVector(ax, u).addScaledVector(ay, v); const h = ray(core, q.clone().addScaledVector(nE, 40), nE.clone().negate()) || ray(core, V(q.x, q.y, 400), V(0, 0, -1)); return (h ? h.p : q).addScaledVector(nE, 1.2 + lift); };
  const TILT = E.tilt, edge = u => { const x = u / E.rx, out = Math.max(0, x), inn = Math.max(0, -x), s = Math.sqrt(Math.max(0, 1 - x * x)); return { top: E.r * E.top * (1 - 0.45 * out * out) * (1 - 0.1 * inn * inn) * s + TILT * u, bot: -E.r * E.bot * (1 - 0.3 * out * out) * s + TILT * u }; };
  const keep = (u, v, m) => { u = clamp(u, -E.rx + m, E.rx - m); const e = edge(u); return [u, clamp(v, e.bot + m, e.top - m)]; };
  const disc = (part, grp, cu, cv, rx, ry, lift, n = 18) => { S.part(part, { mat: MAT.eye, grp, dens: 9, bone: 'head' }); const i0 = S.T.length, M = 4;
    const at = (a, f) => { if (part === 'eyeWhite') { const U = rx * Math.cos(a), e = edge(U); return [f * U, f * (Math.sin(a) >= 0 ? e.top : e.bot)]; } return keep(cu + rx * f * Math.cos(a), cv + ry * f * Math.sin(a), part === 'iris' ? 0.4 : 0.9); };
    const c0 = part === 'eyeWhite' ? [0, 0] : keep(cu, cv, 0.4), c = { p: dome(c0[0], c0[1], lift + 0.12), sk: hs() };
    const rings = Array.from({ length: M }, (_, m) => Array.from({ length: n }, (_, k) => { const a = k / n * 2 * PI, f = (m + 1) / M, [u, v] = at(a, f); return { p: dome(u, v, lift + 0.12 * (1 - f)), sk: hs() }; }));
    for (let k = 0; k < n; k++) S.tri(c, rings[0][k], rings[0][(k + 1) % n], { out: nE, e: [0, 0, 0] });
    for (let m = 1; m < M; m++) for (let k = 0; k < n; k++) { const k1 = (k + 1) % n; S.quad(rings[m - 1][k], rings[m][k], rings[m][k1], rings[m - 1][k1], { out: nE, E: [0, 0, 0, 0] }); }
    facetUV(S, i0, 1); };
  disc('eyeWhite', 'eyeWhite', 0, 0, E.rx, E.r, 0, 22);
  disc('iris', 'iris', 0, -0.4, E.iris, E.iris * 1.05, 0.35, 18);
  disc('pupil', 'pupil', 0, -0.3, E.pupil * E.pupilW, E.pupil, 0.65, 12);
  disc('eyeHi', 'eyeHi', 1.2, 2.0, 1.4, 1.5, 0.95, 8);
  // the upper lid: a dark line, thick and flicked up at the outer corner (the art's lash)
  S.part('lid', { mat: MAT.eye, grp: 'lash', dens: 7, bone: 'head' }); let j0 = S.T.length;
  { const n = 14, pts = []; for (let k = 0; k <= n; k++) { const a = lerp(0.02 * PI, 1.02 * PI, k / n), u = E.rx * Math.cos(a), t = edge(u).top, th = 1.1 + 1.8 * Math.max(0, Math.cos(a)) ** 2;
      pts.push([{ p: dome((E.rx + th * 0.8) * Math.cos(a) + (k === 0 ? 3 : 0), t + th + (k === 0 ? 2 : 0), 1.4), sk: hs() }, { p: dome((E.rx - 0.8) * Math.cos(a), t - 0.9, 1.4), sk: hs() }]); }
    for (let k = 0; k < n; k++) S.quad(pts[k][0], pts[k + 1][0], pts[k + 1][1], pts[k][1], { out: nE, E: [0, 0, 0, 0] }); facetUV(S, j0, 1); }
  // the brow: a dark arched wedge
  S.part('brow', { mat: MAT.fur, grp: 'mane', dens: 5, bone: 'head' }); j0 = S.T.length;
  { const B = [[9, 812, 1.8], [16, 815.5, 2.4], [25, 816, 2.3], [32, 813, 1.2]].map(([x, y, r]) => { const h = ray(core, V(x + 0.4 * 410, y, 470), V(-0.4, 0, -1).normalize()) || hitF(x, y); return { p: h.p.clone().addScaledVector(h.n, 1.4), r }; });
    loft(S, { spine: B.map(b => b.p.toArray()), radius: B.map(b => [b.r * 1.1, b.r * 0.5]), sides: 6, rings: 6, jitter: 0.04, seed: 311, cap: true, up0: [0, 1, 0.3], skin: hs }); facetUV(S, j0); }
}
function hareCentre(S, P, core) {
  const hs = one('head');
  // the nose: a small dark rose-brown wedge at the muzzle's tip; the line down to the mouth and the mouth's two curves
  S.part('nose', { mat: MAT.eye, grp: 'nose', dens: 6, bone: 'head' }); let i0 = S.T.length;
  const tz = P.hMuzzle[P.hMuzzle.length - 1][2];
  loft(S, { spine: [[-6, 778.5, tz - 4], [-3, 778, tz - 0.5], [0, 777.5, tz + 0.8], [3, 778, tz - 0.5], [6, 778.5, tz - 4]], radius: [[2.2, 2.1], [4.9, 4.2], [5.6, 4.6], [4.9, 4.2], [2.2, 2.1]], sides: 7, rings: 6, jitter: 0.04, seed: 331, cap: true, up0: [0, 1, 0], skin: hs });
  facetUV(S, i0);
  S.part('mouth', { mat: MAT.eye, grp: 'mouth', dens: 7, bone: 'head' }); i0 = S.T.length;
  const on = (x, y) => { const h = ray(core, V(x, y, 400), V(0, 0, -1)); return h ? h.p.clone().addScaledVector(h.n, 0.7) : V(x, y, tz - 10); };
  loft(S, { spine: [on(0, 773).toArray(), on(0, 767).toArray()], radius: [0.8, 0.7], sides: 4, rings: 2, jitter: 0, stagger: false, cap: true, skin: hs });
  for (const s of [1, -1]) loft(S, { spine: [[0, 767, 0], [s * 3, 764.5, 0], [s * 7, 764.6, 0], [s * 10, 766.5, 0]].map(([x, y]) => on(x, y).toArray()), radius: [0.8, 0.9, 0.9, 0.5], sides: 4, rings: 6, jitter: 0, stagger: false, cap: true, skin: hs });
  facetUV(S, i0, 1);
  // whiskers: long thin white lines from the muzzle's sides
  S.part('whisker', { mat: MAT.eye, grp: 'whisker', dens: 4, bone: 'head' }); i0 = S.T.length;
  for (const s of [1, -1]) for (const [y0, dy, len] of [[773, 6, 62], [770, 0, 66], [767, -6, 58]]) { const a = on(s * 11, y0), b = a.clone().add(V(s * len, dy, -18));
    loft(S, { spine: [a.toArray(), a.clone().lerp(b, 0.5).add(V(0, 1.5, 0)).toArray(), b.toArray()], radius: [0.8, 0.5, 0.2], sides: 3, rings: 4, jitter: 0, stagger: false, cap: true, skin: hs, up0: [0, 1, 0] }); }
  facetUV(S, i0, 1);
  // the glasses: two thin gold rounds before her eyes, a bridge, and the arms back to the ears
  S.part('glasses', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'head' }); i0 = S.T.length;
  const E = P.eye;
  for (const s of [1, -1]) { const c = V(s * (E.x + 1), E.y - 1, 0), h = ray(core, V(c.x + s * 0.35 * 410, c.y, 470), V(-s * 0.35, 0, -1).normalize()); const cc = h ? h.p.clone().addScaledVector(h.n, 6) : V(c.x, c.y, 80); cc.z += 2;
    const nn = V(s * 0.3, 0, 1).normalize(); ringLoop(S, cc, V().crossVectors(V(0, 1, 0), nn).normalize(), V(0, 1, 0), 12.5, 1.1, hs, 22, 5);
    loft(S, { spine: [cc.clone().add(V(s * 12.2, 1, -2)).toArray(), cc.clone().add(V(s * 20, 4, -30)).toArray(), V(s * 38, 812, -22).toArray()], radius: [0.9], sides: 4, rings: 3, jitter: 0, stagger: false, cap: true, skin: hs }); }
  { const a = ray(core, V(-200 + 0, 803, 470), V(0, 0, -1)); const z = a ? a.p.z + 4 : 92; loft(S, { spine: [[-9, 801, z - 1], [0, 803.5, z + 1], [9, 801, z - 1]], radius: [1.1], sides: 4, rings: 4, jitter: 0, stagger: false, cap: true, skin: hs }); }
  facetUV(S, i0);
  // the neck: grey fur behind, cream down the throat
  S.part('neck', { mat: MAT.fur, grp: 'fur', dens: 2, bone: 'neck' }); i0 = S.T.length;
  loft(S, { spine: [[0, 730, 14], [0, 748, 10], [0, 764, 11], [0, 782, 15]], radius: [[30, 26], [22, 21], [21, 21], [24, 25]], sides: 12, rings: 5, jitter: 0.06, seed: 341, cap: false, up0: [1, 0, 0],
    skin: t => mixSk([[[['chest', 1]], 1 - sst(0, 0.35, t)], [[['neck', 1]], sst(0, 0.35, t) * (1 - sst(0.6, 1, t))], [[['head', 1]], sst(0.6, 1, t)]]) });
  for (let i = i0; i < S.T.length; i++) { const t = S.T[i], n = triN(t.v[0].p, t.v[1].p, t.v[2].p).normalize(); if (n.z > 0.2) t.f.grp = 'furWhite'; }
  if (S.hi) S.subdivide(i0, S.sub * 0.9, 0.2);
  // the mane: dark brown blades over the crown, out at the cheeks and down the back of the head and neck
  S.part('mane', { mat: MAT.hair, grp: 'mane', dens: 2.2, bone: 'head' }); i0 = S.T.length;
  const onTop = (x, z) => ray(core, V(x, 900, z), V(0, -1, 0)), onSide = (y, z, s) => ray(core, V(s * 300, y, z), V(-s, 0, 0)), onBack = (x, y) => ray(core, V(x, y, -300), V(0, 0, 1));
  for (const [x, z, dir, len, w] of [[0, 46, [0, 0.8, 0.6], 26, 9], [12, 40, [0.4, 0.85, 0.3], 30, 9], [-12, 40, [-0.4, 0.85, 0.3], 30, 9], [22, 30, [0.7, 0.7, 0.1], 32, 10], [-22, 30, [-0.7, 0.7, 0.1], 32, 10],
    [8, 24, [0.2, 1, -0.2], 34, 11], [-8, 24, [-0.2, 1, -0.2], 34, 11], [0, 12, [0, 0.9, -0.5], 36, 12], [16, 14, [0.5, 0.8, -0.4], 32, 11], [-16, 14, [-0.5, 0.8, -0.4], 32, 11], [28, 40, [0.9, 0.4, 0.4], 26, 9], [-28, 40, [-0.9, 0.4, 0.4], 26, 9]]) {
    const h = onTop(x, z); if (h) spike(S, h.p.clone().addScaledVector(h.n, -3).toArray(), dir, len * 0.8, w * 1.7, h.n.toArray(), {}, hs); }
  for (const s of [1, -1]) for (const [y, z, dir, len, w] of [[834, 28, [0.95, 0.35, -0.1], 34, 11], [818, 24, [1, 0.1, -0.2], 38, 12], [802, 22, [1, -0.15, -0.25], 40, 12], [786, 18, [0.9, -0.4, -0.45], 34, 11],
    [826, 0, [0.8, 0.2, -0.6], 36, 12], [800, 2, [0.8, -0.3, -0.6], 38, 12], [776, 10, [0.7, -0.6, -0.5], 34, 11]]) {
    const h = onSide(y, z, s); if (h) spike(S, h.p.clone().addScaledVector(h.n, -3).toArray(), [s * dir[0], dir[1], dir[2]], len * 0.85, w * 1.6, h.n.toArray(), {}, hs); }
  // the back of the head is all mane in the art (no bare skull shows): staggered rows of blades, pointing back and down, longer lower down,
  // above and below the headband (which sits on the mane, its bow and tails on top); and a few over the top of the head, behind the ears
  const backSp = [];
  for (const [r, y] of [856, 840, 824, 808, 792, 776].entries()) for (let k = -2; k <= 2; k++) { const x = (k + (r % 2 ? 0.5 : 0)) * 15; if (Math.abs(x) > 34) continue;
    if (y > 800 && y < 834) continue;
    const ox = x / 34, d = lerp(0.35, -0.85, r / 5); backSp.push([x, y, [ox * 0.8, d, -1], 32 + r * 2 + 4 * hash(r * 7 + k), 12 + r * 0.4]); }
  for (const [x, z] of [[0, -2], [14, -8], [-14, -8], [0, -20], [18, -22], [-18, -22]]) { const h = onTop(x, z); if (h) spike(S, h.p.clone().addScaledVector(h.n, -3).toArray(), [x / 30, 0.75, -0.7], 30, 17, h.n.toArray(), {}, hs); }
  for (const [x, y, dir, len, w] of backSp) {
    const h = onBack(x, y); if (h) spike(S, h.p.clone().addScaledVector(h.n, -3).toArray(), dir, len * 0.85, w * 1.6, h.n.toArray(), {}, () => y < 790 ? mixSk([[[['head', 1]], 0.6], [[['neck', 1]], 0.4]]) : [['head', 1]]); }
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.9, 0.12);
  // the cheek fluff: tufts out and down from the jaw, in her face's mauve-grey (the turnaround's cheeks are not white)
  S.part('cheek', { mat: MAT.fur, grp: 'fur', dens: 2.4, bone: 'head' }); i0 = S.T.length;
  for (const s of [1, -1]) for (const [y, z, dir, len, w] of [[782, 40, [0.95, -0.35, 0.15], 22, 10], [772, 42, [0.8, -0.6, 0.2], 20, 9], [764, 40, [0.5, -0.85, 0.2], 16, 8], [792, 34, [0.95, -0.1, -0.1], 18, 9]]) {
    const h = onSide(y, z, s); if (h) spike(S, h.p.clone().addScaledVector(h.n, -2.5).toArray(), [s * dir[0], dir[1], dir[2]], len, w, h.n.toArray(), {}, hs); }
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.9, 0.1);
  // the headband: blue with the art's gold vine, a round blue gem at the front, tied in a bow at the back with two long tails
  const band = (th, dy = 0, dr = 0) => { const tilt = 10 * Math.cos(th); dr += 7 * Math.max(0, -Math.cos(th)) ** 2; return V((41 + dr) * Math.sin(th), 830 + tilt + dy, 8 + (47 + dr) * Math.cos(th)); };
  S.part('headband', { mat: MAT.band, grp: 'headband', dens: 3, bone: 'head' }); i0 = S.T.length;
  surf(S, { rows: 2, n: 40, stagger: false, pt: (v, th) => band(th, lerp(9, -9, v), 2.5 + 1.2 * Math.sin(v * PI)), skin: () => [['head', 1]], inside: () => V(0, 830, 8) });
  for (const [dy, s] of [[9, 1], [-9, -1]]) surf(S, { rows: 1, n: 40, stagger: false, pt: (v, th) => band(th, dy, lerp(-3, 2.5, v)), skin: () => [['head', 1]], inside: () => V(0, 830 + s * 30, 8) });
  if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.05);
  S.part('ribbon', { mat: MAT.band, grp: 'headband', dens: 2.6, bone: 'ribbon_L' }); i0 = S.T.length;
  { const knot = band(PI, 0, 4); const rs = (t) => mixSk([[[['head', 1]], 1 - sst(0, 0.3, t)], [[['ribbon_L', 1]], sst(0, 0.3, t) * (1 - sst(0.5, 0.9, t))], [[['ribbonTip_L', 1]], sst(0.5, 0.9, t)]]);
    // two loops
    for (const s of [1, -1]) { const pts = []; for (let k = 0; k <= 12; k++) { const a = k / 12 * 2 * PI; pts.push(knot.clone().add(V(s * (16 - 16 * Math.cos(a)) * 1.05, 13 * Math.sin(a) + 2 * (1 - Math.cos(a)), -4 - 6 * Math.sin(a / 2)))); }
      ribbon(S, pts, 13, () => [['head', 1]], p => V(0, 0, -1)); }
    // the knot between the loops
    { const pts = [knot.clone().add(V(0, 7, -9)), knot.clone().add(V(0, 0, -11)), knot.clone().add(V(0, -7, -9))]; ribbon(S, pts, 13, () => [['head', 1]], p => V(0, 0, -1)); }
    // two tails down her neck, spreading a little apart (a gap of neck between them, as drawn)
    for (const s of [1, -1]) { const pts = []; for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push(knot.clone().add(V(s * (5 + 13 * t), -98 * t, -8 - 8 * t + 10 * t * t))); }
      ribbon(S, pts, 17, p => rs((knot.y - p.y) / 100), p => V(0, 0.1, -1).normalize()); } }
  if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.05);
  S.part('headGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'head' }); i0 = S.T.length;
  { const c = band(0, 0, 4); const sp = []; for (let k = 0; k <= 18; k++) { const a = k / 18 * 2 * PI; sp.push(c.clone().add(V(10 * Math.cos(a), 10 * Math.sin(a), 0)).toArray()); } loft(S, { spine: sp, radius: [2.2], sides: 6, rings: 18, jitter: 0, stagger: false, cap: false, skin: hs, up0: [0, 0, 1] });
    for (const s of [1, -1]) loft(S, { spine: [c.clone().add(V(s * 10, 0, 0)).toArray(), c.clone().add(V(s * 17, 0, -1)).toArray()], radius: [2.4, 0.6], sides: 5, rings: 1, jitter: 0, stagger: false, cap: true, skin: hs }); }
  facetUV(S, i0);
  S.part('headGem', { mat: MAT.gem, grp: 'gem', dens: 5, bone: 'head' }); i0 = S.T.length;
  { const c = band(0, 0, 4); loft(S, { spine: [c.clone().add(V(0, 0, -2)).toArray(), c.clone().add(V(0, 0, 3)).toArray(), c.clone().add(V(0, 0, 6)).toArray()], radius: [9, 7.5, 3], sides: 10, rings: 2, jitter: 0, cap: true, skin: hs, up0: [1, 0, 0] }); }
  facetUV(S, i0);
}

// ------------------------------------------------------------------ belts, the necklaces, the pouch, the lantern (witch), the knives and bow (hare), the tail
function hipsGear(S, P) {
  const beltPt = (y, a, g) => torsoPt(P, y, a, g);
  // the belts: wide leather bands round her hips, a little tilted, with rows of studs (the witch wears three, crossing; the hare two)
  const belts = HARE ? [[552, 538, 1, 18, 4], [532, 520, -1, 14, 7]] : [[552, 586, 1, 22, 4], [584, 550, -1, 20, 7], [540, 530, 1, 14, 11]];
  S.part('belt', { mat: MAT.leather, grp: 'belt', dens: 2.2, bone: 'hips' }); let i0 = S.T.length;
  belts.forEach(([yL, yR, s, w, g]) => surf(S, { rows: 2, n: 32, stagger: false, pt: (v, a) => { const yc = lerp(yR, yL, 0.5 + 0.5 * Math.sin(a)) + 6 * s * Math.cos(a) * 0; return beltPt(yc + lerp(w / 2, -w / 2, v), a, g + 1.5 * Math.sin(v * PI)); }, skin: () => [['hips', 1]], f: { e: [0.6, 0.6, 0.6] } }));
  if (S.hi) S.subdivide(i0, S.sub, 0.15);
  S.part('beltGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'hips' }); i0 = S.T.length;
  { const [yL, yR, , w, g] = belts[0], a = HARE ? 0.1 : 0.42, yc = lerp(yR, yL, 0.5 + 0.5 * Math.sin(a)), p = beltPt(yc, a, g + 3), n = V(Math.sin(a), 0, Math.cos(a)), ax = V(Math.cos(a), 0, -Math.sin(a));
    if (!HARE) { facetUV(S, i0); S.part('buckleSilver', { mat: MAT.gold, grp: 'silver', dens: 4, bone: 'hips' }); i0 = S.T.length; }
    buckle(S, p, ax, V(0, 1, 0), n, HARE ? 11 : 15, w / 2 + 2, 2.6, one('belt'));
    if (!HARE) { facetUV(S, i0); S.part('beltGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'hips' }); i0 = S.T.length; }
    for (const [bi, bl] of belts.entries()) { const [yL2, yR2, , w2, g2] = bl; for (let k = 0; k < 22; k++) { const aa = -PI + (k + 0.5) / 22 * 2 * PI; if (Math.abs(aa - a) < 0.35 && bi === 0) continue; const y = lerp(yR2, yL2, 0.5 + 0.5 * Math.sin(aa)); stud(S, beltPt(y, aa, g2 + 2.5), V(Math.sin(aa), 0, Math.cos(aa)), 1.7, one('hips'), 5); } } }
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.5, 0);
  // the pouch at her right hip: a leather block with a flap, gold rivets (the witch's: a gold star on the flap, drawn from the art)
  { const PP = P.pouch, c = V(...PP.c), ya = PP.ya, ax = V(Math.cos(ya), 0, -Math.sin(ya)), az = V(Math.sin(ya), 0, Math.cos(ya)), ay = V(0, 1, 0), sk = one('pouch');
    const at = (x, y, z) => c.clone().addScaledVector(ax, x).addScaledVector(ay, y).addScaledVector(az, z), w = PP.w, h = PP.h, d = PP.d;
    S.part('pouch', { mat: MAT.corset, grp: 'pouch', dens: 2.2, bone: 'pouch' }); i0 = S.T.length;
    block(S, at, sk, w, h, d, 9, 0, 0, 0, {}, 0.25);
    if (HARE) block(S, at, sk, w * 1.04, h * 0.5, 6, 2.5, 0, h * 0.24, d / 2 + 1.5, {}, 0.35);
    else { block(S, at, sk, w * 1.05, h * 0.58, 6, 9, 0, h * 0.2, d / 2 + 1.5, {}, 0.35); block(S, at, sk, w * 0.16, h * 0.3, 4, 1.5, 0, -h * 0.12, d / 2 + 5, {}, 0.2); }
    facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.9, 0.05);
    S.part('pouchGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'pouch' }); i0 = S.T.length;
    if (HARE) ringLoop(S, at(0, -2, d / 2 + 6), ax, ay, 6, 1.4, sk, 12, 5); else { for (let k = 0; k < 8; k++) { const a2 = k / 8 * 2 * PI + PI / 2, L = k % 2 ? 5 : 11; const q = v => ({ p: v, sk: sk() }), dd = ax.clone().multiplyScalar(Math.cos(a2)).addScaledVector(ay, Math.sin(a2)), side = V().crossVectors(dd, az).normalize(), cc = at(0, h * 0.18, d / 2 + 5.5);
        S.tri(q(cc.clone().addScaledVector(az, 1.6)), q(cc.clone().addScaledVector(side, 1.6)), q(cc.clone().addScaledVector(dd, L)), { out: az }); S.tri(q(cc.clone().addScaledVector(az, 1.6)), q(cc.clone().addScaledVector(dd, L)), q(cc.clone().addScaledVector(side, -1.6)), { out: az }); } }
    for (const [x, y] of [[-w * 0.42, h * 0.4], [w * 0.42, h * 0.4], [-w * 0.42, -h * 0.4], [w * 0.42, -h * 0.4]]) stud(S, at(x, y, d / 2 + 1), az, 1.8, sk, 5);
    facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.5, 0); }
  // the chain swag across the front with its round beads, and the drop with a blue crystal at her right
  S.part('chain', { mat: MAT.gold, grp: 'gold', dens: 3, bone: 'chain' }); i0 = S.T.length;
  const cs = t => mixSk([[[['belt', 1]], 1 - Math.sin(t * PI)], [[['chain', 1]], Math.sin(t * PI) * 0.6], [[['chainTip', 1]], Math.sin(t * PI) * 0.4]]);
  if (!HARE) beads(S, V(-30, 552, 0), V(76, 552, 0), 16, 3.4, 0, cs, V(18, 492, 0), (x, y) => beltPt(y, Math.asin(clamp(x / 80, -1, 1)), 9));
  else { const a = beltPt(540, -0.3, 9), b = beltPt(538, 0.28, 9); chain(S, a, b, 12, 2.2, 22, cs); }
  if (S.hi) S.subdivide(i0, S.sub * 0.5, 0);
  // the hanging charm at her right: a chain of beads down to a blue crystal
  { const top = V(...P.charm.top), L = P.charm.L, gs = P.charm.gs, crs = t => mixSk([[[['charm', 1]], 1 - t], [[['charmTip', 1]], t]]);
    S.part('charmChain', { mat: MAT.gold, grp: 'gold', dens: 3, bone: 'charm' }); i0 = S.T.length;
    beads(S, top, top.clone().add(V(0, -L, 0)), HARE ? 9 : 6, 2.4, 0, crs);
    if (S.hi) S.subdivide(i0, S.sub * 0.5, 0);
    S.part('crystal', { mat: MAT.gem, grp: 'gem', dens: 5, bone: 'charmTip' }); i0 = S.T.length;
    const c = top.clone().add(V(0, -L - 18 * gs, 0)); loft(S, { spine: [c.clone().add(V(0, 16 * gs, 0)).toArray(), c.clone().add(V(0, 6 * gs, 0)).toArray(), c.toArray(), c.clone().add(V(0, -18 * gs, 0)).toArray()], radius: [1, 7 * gs, 7.5 * gs, 0.5], sides: 6, rings: 3, jitter: 0, stagger: false, cap: true, skin: () => [['charmTip', 1]], up0: [1, 0, 0] });
    facetUV(S, i0);
    S.part('crystalCap', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'charmTip' }); i0 = S.T.length;
    loft(S, { spine: [c.clone().add(V(0, 19 * gs, 0)).toArray(), c.clone().add(V(0, 12 * gs, 0)).toArray()], radius: [2.5, 6 * gs], sides: 6, rings: 1, jitter: 0, stagger: false, cap: true, skin: () => [['charmTip', 1]] }); facetUV(S, i0); }
  if (!HARE) witchHips(S, P); else hareHips(S, P);
}
function witchHips(S, P) {
  // the ragged dark cloth under the belts: a short skirt open at the front, its hem cut in points (the art's sides and back)
  S.part('peplum', { mat: MAT.peplum, grp: 'peplum', dens: 1.6, bone: 'hips' }); let i0 = S.T.length;
  const N = 12, cr = []; for (let k = 0; k <= N; k++) cr.push({ s: k / N, off: k % 2 ? -1 : 1, drop: k % 2 ? 0 : 6 + 12 * hash(k, 3) });
  for (const side of [1, -1]) { const ph = s => side * lerp(0.45, 2.05, s);
  fan(S, { top: s => torsoPt(P, 560, ph(s), 7), hem: s => { const a = ph(s), c = Math.cos(a), y = 414 + 52 * sst(0.1, 0.9, Math.abs(c)); return V(100 * Math.sin(a), y, 8 + 66 * c); }, out: s => V(Math.sin(ph(s)), 0, Math.cos(ph(s))), creases: splitFaces(cr, 2, 0, true), depth: 8, tall: 0.3, ridgePanels: true, rows: [0, 0.2, 0.4, 0.6, 0.8, 1], sub: S.sub,
    flare: v => 4 * Math.sin(v * PI), skin: (s, v) => { const a = ph(s); return mixSk([[[['hips', 1]], 1 - v * 0.6], [[[Math.cos(a) > 0 ? 'skirt_F' : 'skirt_B', 1]], v * 0.3], [[[Math.sin(a) > 0 ? 'thigh_L' : 'thigh_R', 1]], v * 0.3]]); }, f: { hemW: 6, trimW: 0 } }); }
  S.lining(i0, 0.5, { grp: 'peplum', dens: 0.6 });
  // the lantern at her left hip: a hook ring, a gold cage round a glass of blue light, a dome cap and a pointed drop below
  const c = V(...P.lantern.c), sk = one('lantern'), skT = one('lanternTip'), LK = P.lantern.k;
  S.part('lantern', { mat: MAT.gold, grp: 'lantern', dens: 3, bone: 'lantern' }); i0 = S.T.length;
  const VL = (x, y, z) => V(x * LK, y * LK, z * LK);
  ringLoop(S, c.clone().add(VL(0, 52, 0)), V(0, 0, 1), V(0, 1, 0), 11, 2.6, sk, 16, 6);
  loft(S, { spine: [c.clone().add(VL(0, 44, 0)).toArray(), c.clone().add(VL(0, 38, 0)).toArray(), c.clone().add(VL(0, 32, 0)).toArray(), c.clone().add(VL(0, 26, 0)).toArray()], radius: [4, 14, 19, 20], sides: 10, rings: 3, jitter: 0, stagger: false, cap: 'start', skin: sk, up0: [1, 0, 0] });
  loft(S, { spine: [c.clone().add(VL(0, -38, 0)).toArray(), c.clone().add(VL(0, -44, 0)).toArray(), c.clone().add(VL(0, -50, 0)).toArray()], radius: [20, 16, 6], sides: 10, rings: 2, jitter: 0, stagger: false, cap: 'end', skin: sk, up0: [1, 0, 0] });
  for (const y of [26, 0, -38]) loft(S, { spine: [c.clone().add(VL(0, y + 2.5, 0)).toArray(), c.clone().add(VL(0, y - 2.5, 0)).toArray()], radius: [21.5, 21.5], sides: 12, rings: 1, jitter: 0, stagger: false, cap: false, skin: sk, up0: [1, 0, 0] });
  for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * PI + 0.2; loft(S, { spine: [c.clone().add(VL(20 * Math.sin(a), 26, 20 * Math.cos(a))).toArray(), c.clone().add(VL(21.5 * Math.sin(a), -6, 21.5 * Math.cos(a))).toArray(), c.clone().add(VL(20 * Math.sin(a), -38, 20 * Math.cos(a))).toArray()], radius: [2], sides: 4, rings: 2, jitter: 0, stagger: false, cap: false, skin: sk }); }
  loft(S, { spine: [c.clone().add(VL(0, -50, 0)).toArray(), c.clone().add(VL(0, -64, 0)).toArray()], radius: [1.5], sides: 4, rings: 2, jitter: 0, stagger: false, cap: false, skin: sk });
  loft(S, { spine: [c.clone().add(VL(0, -64, 0)).toArray(), c.clone().add(VL(0, -72, 0)).toArray(), c.clone().add(VL(0, -92, 0)).toArray(), c.clone().add(VL(0, -112, 0)).toArray()], radius: [2, 9, 6, 0.5], sides: 6, rings: 3, jitter: 0, stagger: false, cap: true, skin: skT, up0: [1, 0, 0] });
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.6, 0);
  S.part('lanternGlass', { mat: MAT.gem, grp: 'glassTop', dens: 3, bone: 'lantern' }); i0 = S.T.length;
  loft(S, { spine: [c.clone().add(VL(0, 26, 0)).toArray(), c.clone().add(VL(0, 7, 0)).toArray(), c.clone().add(VL(0, -12, 0)).toArray()], radius: [16, 17, 17], sides: 10, rings: 3, jitter: 0, stagger: false, cap: 'start', skin: sk, up0: [1, 0, 0] });
  facetUV(S, i0);
  S.part('lanternBlue', { mat: MAT.gem, grp: 'glass', dens: 3, bone: 'lantern' }); i0 = S.T.length;
  loft(S, { spine: [c.clone().add(VL(0, -12, 0)).toArray(), c.clone().add(VL(0, -25, 0)).toArray(), c.clone().add(VL(0, -38, 0)).toArray()], radius: [17, 16.6, 16], sides: 10, rings: 2, jitter: 0, stagger: false, cap: 'end', skin: sk, up0: [1, 0, 0] });
  facetUV(S, i0);
  // its chain up to the belt
  S.part('lanternChain', { mat: MAT.gold, grp: 'gold', dens: 3, bone: 'lantern' }); i0 = S.T.length;
  chain(S, V(c.x - 6, 560, c.z), c.clone().add(VL(0, 63, 0)), 2, 2.6, 0, () => [['lantern', 1]]);
  if (S.hi) S.subdivide(i0, S.sub * 0.5, 0);
}
function hareHips(S, P) {
  // the two knives on her left hip in their red-brown sheaths, handles up and a little forward
  for (const [kn, b] of [[P.knives.a, 'knifeL'], [P.knives.b, 'knifeR']]) {
    const ang = kn[3], top = V(kn[0], kn[1], kn[2]), d = V(Math.sin(ang) * 0.5, -1, 0.15).normalize(), u = V(1, 0, 0).addScaledVector(d, -d.x).normalize(), w = V().crossVectors(d, u), sk = one(b);
    const at = t => top.clone().addScaledVector(d, t);
    S.part('sheath', { mat: MAT.corset, grp: 'sheath', dens: 2.4, bone: b }); let i0 = S.T.length;
    loft(S, { spine: [at(16).toArray(), at(40).toArray(), at(70).toArray(), at(92).toArray()], radius: [[10, 5], [10.5, 5], [8.5, 4.5], [1.5, 1.5]], sides: 6, rings: 6, jitter: 0.02, seed: 381, cap: true, up0: u.toArray(), skin: sk });
    facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.05);
    S.part('knifeGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: b }); i0 = S.T.length;
    loft(S, { spine: [at(14).toArray(), at(22).toArray()], radius: [[11.5, 6], [11, 6]], sides: 6, rings: 1, jitter: 0, stagger: false, cap: false, up0: u.toArray(), skin: sk });
    loft(S, { spine: [at(80).toArray(), at(96).toArray()], radius: [[6, 4], [1, 1]], sides: 6, rings: 1, jitter: 0, stagger: false, cap: true, up0: u.toArray(), skin: sk });
    loft(S, { spine: [at(12).addScaledVector(u, -12).toArray(), at(12).addScaledVector(u, 12).toArray()], radius: [2.4], sides: 5, rings: 2, jitter: 0, stagger: false, cap: true, skin: sk });
    loft(S, { spine: [at(-22).toArray(), at(-30).toArray()], radius: [4, 1], sides: 6, rings: 1, jitter: 0, stagger: false, cap: true, skin: sk });
    facetUV(S, i0);
    S.part('knifeGrip', { mat: MAT.leather, grp: 'grip', dens: 3, bone: b }); i0 = S.T.length;
    loft(S, { spine: [at(11).toArray(), at(-6).toArray(), at(-22).toArray()], radius: [3.4, 3.8, 3.4], sides: 6, rings: 6, jitter: 0, cap: false, up0: u.toArray(), skin: sk, twist: 2 });
    facetUV(S, i0);
  }
  // the bow across her back: a recurve of red-brown wood, gold rings at the grip and the limbs, the string
  const B = P.bow, top = V(...B.top), bot = V(...B.bot), bs = one('bow');
  const dir = bot.clone().sub(top).normalize(), out = V(-dir.y, dir.x, 0).normalize().multiplyScalar(-Math.sign(dir.x)).normalize(), side = V().crossVectors(dir, out).normalize(), L = top.distanceTo(bot);
  const bp = t => top.clone().lerp(bot, t).addScaledVector(out, 58 * Math.sin(t * PI) ** 0.9 - 16 * (Math.exp(-((t / 0.07) ** 2)) + Math.exp(-(((1 - t) / 0.07) ** 2))));
  S.part('bow', { mat: MAT.wood, grp: 'bow', dens: 2, bone: 'bow' }); let i0 = S.T.length;
  const T = Array.from({ length: 23 }, (_, k) => k / 22);
  loft(S, { spine: T.map(t => bp(t).toArray()), radius: T.map(t => { const g = Math.exp(-(((t - 0.5) / 0.07) ** 2)); return [lerp(5, 12.5, Math.sin(t * PI) ** 0.6) + 2 * g, lerp(4.5, 9.5, Math.sin(t * PI) ** 0.6) + 2 * g]; }), sides: 6, rings: 44, jitter: 0, stagger: true, cap: true, up0: out.toArray(), skin: bs });
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.05);
  S.part('bowGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'bow' }); i0 = S.T.length;
  for (const t of [0.12, 0.17, 0.44, 0.56, 0.83, 0.88]) { const c = bp(t), d = bp(t + 0.01).sub(bp(t - 0.01)).normalize(); loft(S, { spine: [c.clone().addScaledVector(d, -2.5).toArray(), c.clone().addScaledVector(d, 2.5).toArray()], radius: [8.2], sides: 8, rings: 1, jitter: 0, stagger: false, cap: false, skin: bs, up0: out.toArray() }); }
  loft(S, { spine: [bp(0.015).toArray(), bp(0.985).toArray()], radius: [0.9], sides: 3, rings: 1, jitter: 0, stagger: false, cap: false, skin: bs });
  facetUV(S, i0);
  // the cotton tail: a round white puff of fur blades
  const C = V(...P.tail.c), ts = t => mixSk([[[['tail1', 1]], 1 - t], [[['tail2', 1]], t * 0.6], [[['tail3', 1]], t * 0.4]]);
  S.part('tail', { mat: MAT.fur, grp: 'tail', dens: 2, bone: 'tail1' }); i0 = S.T.length;
  const tk = P.tail.k ?? 1, TV = (x, y, z) => C.clone().add(V(x * tk, y * tk, z * tk));
  loft(S, { spine: [TV(0, 4, 18).toArray(), TV(0, 2, 4).toArray(), TV(0, -2, -14).toArray(), TV(0, -6, -26).toArray()], radius: [[12 * tk, 14 * tk], [24 * tk, 26 * tk], [24 * tk, 27 * tk], [8 * tk, 9 * tk]], sides: 10, rings: 5, jitter: 0.12, seed: 391, cap: true, up0: [1, 0, 0], skin: t => ts(t) });
  for (let k = 0; k < 14; k++) { const a = k / 14 * 2 * PI, e = hash(k, 7) - 0.5; const n = V(Math.cos(a), Math.sin(a) * 1.05, -0.5 - 0.3 * e).normalize(); spike(S, TV(n.x * 18, n.y * 20, -6).toArray(), n.clone().add(V(0, -0.3, -0.4)).toArray(), (20 + 6 * e) * tk, 9 * tk, n.toArray(), {}, () => ts(0.6)); }
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.15);
}
function necklaces(S, P) {
  const ns = t => mixSk([[[['chest', 1]], 1 - Math.sin(t * PI) * 0.7], [[['necklace', 1]], Math.sin(t * PI) * 0.7]]);
  S.part('necklace', { mat: MAT.gold, grp: HARE ? 'silver' : 'gold', dens: 3, bone: 'necklace' }); let i0 = S.T.length;
  const on = (x, y, lift = 3) => { const [zc, rx, rz] = torsoAt(P, y); return V(x, y, zc + (rz + lift) * Math.sqrt(Math.max(0.04, 1 - (x / (rx + 2)) ** 2))); };
  if (!HARE) {
    // the witch: a long string of gold beads to the star pendant; a short choker with the blue cabochon at the throat
    beads(S, V(-34, 758, 0), V(34, 758, 0), 18, 3.2, 0, ns, V(0, 626, 0), (x, y) => on(x, y, 4));
    S.part('pendant', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'necklace' }); i0 = S.T.length;
    const c = on(0, 686, 7); for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * PI + PI / 2, L = k % 2 ? 6 : 15, dd = V(Math.cos(a), Math.sin(a), 0), sd = V(-dd.y, dd.x, 0), q = v => ({ p: v, sk: [['necklace', 1]] });
      S.tri(q(c.clone().add(V(0, 0, 3))), q(c.clone().addScaledVector(sd, 2.6)), q(c.clone().addScaledVector(dd, L)), { out: V(0, 0, 1) }); S.tri(q(c.clone().add(V(0, 0, 3))), q(c.clone().addScaledVector(dd, L)), q(c.clone().addScaledVector(sd, -2.6)), { out: V(0, 0, 1) }); }
    facetUV(S, i0);
    S.part('choker', { mat: MAT.gold, grp: 'gold', dens: 3, bone: 'chest' }); i0 = S.T.length;
    beads(S, V(-24, 766, 0), V(24, 766, 0), 12, 1.6, 0, () => [['chest', 1]], V(0, 734, 0), (x, y) => on(x, y, 2));
    S.part('chokerGem', { mat: MAT.gem, grp: 'gem', dens: 5, bone: 'chest' }); i0 = S.T.length;
    { const g = on(0, 744, 4); loft(S, { spine: [g.clone().add(V(0, 0, -2)).toArray(), g.clone().add(V(0, 0, 2.5)).toArray(), g.clone().add(V(0, 0, 4.5)).toArray()], radius: [[6, 7.5], [5, 6.5], [2, 2.5]], sides: 8, rings: 2, jitter: 0, cap: true, skin: () => [['chest', 1]], up0: [1, 0, 0] }); }
    facetUV(S, i0);
  } else {
    // the hare: two silver bead chains, the short one with a blue diamond, the long one down to a gold drop
    beads(S, V(-24, 752, 0), V(24, 752, 0), 16, 1.7, 0, ns, V(0, 660, 0), (x, y) => on(x, y, 3));
    beads(S, V(-32, 750, 0), V(32, 750, 0), 30, 1.6, 0, ns, V(0, 430, 0), (x, y) => on(x, y, 5));
    S.part('pendant', { mat: MAT.gem, grp: 'gem', dens: 5, bone: 'necklace' }); i0 = S.T.length;
    { const g = on(0, 700, 5); loft(S, { spine: [g.clone().add(V(0, 7, 0)).toArray(), g.toArray(), g.clone().add(V(0, -9, 0)).toArray()], radius: [0.5, 5, 0.5], sides: 4, rings: 2, jitter: 0, stagger: false, cap: true, skin: () => [['necklace', 1]], up0: [0, 0, 1] }); }
    facetUV(S, i0);
    S.part('pendantGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'necklace' }); i0 = S.T.length;
    { const g = on(0, 584, 7); loft(S, { spine: [g.clone().add(V(0, 6, 0)).toArray(), g.toArray(), g.clone().add(V(0, -10, 0)).toArray()], radius: [1, 4.5, 0.5], sides: 6, rings: 2, jitter: 0, stagger: false, cap: true, skin: () => [['necklace', 1]], up0: [1, 0, 0] }); }
    facetUV(S, i0);
  }
}

// ------------------------------------------------------------------ the whole figure
function loSplit(S, size, amp) {
  const big = t => ![MAT.eye, MAT.gold, MAT.gem].includes(t.f.mat), keep = S.T.filter(t => !big(t)), sel = S.T.filter(big);
  S.T = keep.concat(sel); S.subdivide(keep.length, size, amp, 7);
  for (let i = keep.length; i < S.T.length; i++) delete S.T[i].f.micro;
}
export function build(opt = {}) {
  const P = opt.P || params(), sub = opt.hi ? (HARE ? 4.4 : 5.1) : 0;   // the detailed model's facet size in sheet px (about 4 model px)
  const S = new Soup({ hi: !!opt.hi, sub }); S.P = P;
  const want = n => !opt.only || opt.only.includes(n);
  // the middle of the head first (not mirrored), then her left half (eyes, ears, curls, arm, leg), mirrored, then the middle
  let core = null;
  if (want('head')) core = HARE ? hareHead(S, P) : witchHead(S, P);
  const i0 = S.T.length;
  if (want('head')) { if (HARE) { hareFace(S, P, core); hareEars(S, P); } else { witchEyes(S, P, core); witchCurls(S, P); } }
  if (want('arm')) arm(S, P);
  if (want('legs')) legsAndBoots(S, P);
  S.mirrorX(i0);
  if (want('head')) { if (HARE) hareCentre(S, P, core); else witchHeadRest(S, P); }
  if (want('body')) { torso(S, P); straps(S, P); necklaces(S, P); }
  if (want('hips')) hipsGear(S, P);
  if (!S.hi) loSplit(S, opt.loSize ?? (HARE ? 11.9 : 13.6), 0.5);
  // each form's own body (the hare's fit), by the skin weights
  { const F = fitOf(rawBones(P)); if (!F.none) { const done = new Set(); for (const t of S.T) for (const v of t.v) if (!done.has(v.p)) { done.add(v.p); v.p.copy(F.vert(v.sk, v.p)); } } }
  // to the kit's frame: one model pixel is 1 / 0.85 sheet pixels
  const seen = new Set(); for (const t of S.T) for (const v of t.v) if (!seen.has(v.p)) { seen.add(v.p); v.p.multiplyScalar(K); }
  return S;
}

// ------------------------------------------------------------------ the painter's first pass: one flat tone per facet. t = how light (0..1 along the ramp), w = how warm.
export function tone(f, N, c, i) {
  if (f.sn) N = f.sn;
  const furBig = f.mat === MAT.fur && f.micro && f.qn, pid = furBig ? Math.floor(f.mi / 97) : i; if (furBig) N = f.qn;
  const ji = (furBig ? hash(pid * 1.37, pid * 0.013, 0.5) : hash(i * 1.37, c.x * 0.11, c.y * 0.07)) - 0.5, up = N.y, part = f.part || '';
  const pc = part.charCodeAt(part.length - 1) + (f.side === 'R' ? 17 : 0);
  const jt = hash((f.col ?? 0) * 7.13 + (f.ci ?? 0) * 1.71, (f.row ?? 0) * 5.7 + (f.lt ?? 0) * 2.31, pc * 0.37 + 0.5) - 0.5;
  const tk = f.triK ?? 0.85, j = f.col == null ? ji : (hash(f.col * 7.13, pc, 1.7) - 0.5) * (1.2 - tk) + jt * tk;
  let t = 0.5, w = 0; const Fz = Math.max(Math.abs(N.z), Math.abs(N.x) * 0.85);
  const micro = (k = 1.1) => { if (!f.micro) return; const d = N.x * 0.45 + N.y * 0.7 + Fz * 0.3 - (f.qn.x * 0.45 + f.qn.y * 0.7 + f.qn.z * 0.3), jm = hash(f.mi * 0.73, (f.col || 0) * 1.9, (f.row || 0) * 3.1) - 0.5; t += k * d + jm * 0.03 + (f.ridge ? 0.16 : 0); w += jm * 0.25 + (f.ridge ? 0.2 : 0); };
  const M = (part === 'leg' || part === 'pelvis' || part === 'print') ? MAT.trousers : part === 'face' && !HARE ? -1 : f.mat;
  switch (M) {
    case MAT.fur: t = 0.5 + 0.26 * up + 0.12 * Fz + 0.06 * N.x + j * 0.42; w = 0.4 + 0.3 * up + j * 0.3; micro(0.06); break;
    case MAT.hair: t = 0.46 + 0.32 * up + 0.12 * Fz + j * 0.42; w = 0.45 + 0.35 * sst(0, 1, up) + j * 0.3; micro(0.3); break;
    case MAT.corset: case MAT.band: t = 0.47 + 0.22 * up + 0.16 * Fz + j * 0.22; w = 0.4 + j * 0.3; micro(0.12); break;
    case MAT.peplum: t = 0.48 + 0.16 * up + 0.08 * Fz + j * 0.3 + (f.pleat > 0 ? 0.08 : f.pleat < 0 ? -0.1 : 0); w = 0.4 + j * 0.4; micro(0.1); break;
    case MAT.mask: t = 0.48 + 0.26 * up + 0.16 * Fz + j * 0.3; w = 0.4 + j * 0.3; micro(0.12); break;
    case MAT.gold: t = 0.5 + 0.34 * up + 0.2 * Fz + j * 0.06; micro(0.5); break;
    case MAT.gem: t = 0.45 + 0.35 * Fz + 0.25 * up + j * 0.3; break;
    case MAT.eye: t = 0.55 + 0.3 * up + 0.15 * Fz + j * 0.05; if (part === 'nose') t = 0.35 + 0.45 * up + 0.15 * Fz; break;
    case MAT.skin:
      if (part === 'hand' || part === 'arm') { t = 0.42 + 0.22 * up + 0.28 * Fz + 0.06 * N.x + j * 0.12; w = 0.5 + j * 0.2; micro(0.06); break; }
      t = 0.44 + 0.24 * up + 0.28 * Fz + j * 0.1; micro(0.3); break;
    case MAT.boot:
      t = 0.42 + 0.40 * up + 0.14 * Fz - 0.06 * N.x + j * 0.44 - (part === 'boot' ? 0.12 * sst(40, 75, c.y) : 0) + (part === 'sole' ? (up > 0.7 ? 0.05 : -0.2) : 0); w = 0.4 + j * 0.4 + 0.3 * sst(0.1, 0.9, up); micro(0.08); break;
    case MAT.trousers: t = 0.42 + 0.24 * up + 0.2 * Fz + 0.06 * N.x + j * 0.1; w = 0.5 + j * 0.2; micro(0.16); break;
    case -1: t = 0.45 + 0.12 * up + 0.08 * Fz; w = 0.4; break;   // the witch's eyes' strip: flat, in the visor's shadow
    case MAT.sleeve: case MAT.lace: t = 0.48 + 0.22 * up + 0.14 * Fz + j * 0.35; w = 0.4 + j * 0.4; micro(0.3); break;
    case MAT.leather: case MAT.glove: case MAT.wood:
      t = 0.5 + 0.22 * up + 0.14 * Fz + j * 0.3; w = 0.4 + j * 0.4 + 0.3 * sst(0.2, 1, -up); micro(0.4); break;
  }
  return [clamp(t, 0.02, 0.98), clamp(w, 0, 1)];
}
