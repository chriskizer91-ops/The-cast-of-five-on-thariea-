// Europa, the seamstress witch, in both her forms: masked (the witch) and the fox she becomes when her Hour starts.
// One builder for both (Kore v4's, Io v1's and Pip v4's method, through the shared kit): the same skeleton, bone for bone, and the same body;
// the outfit is the same make, sized and painted from each form's own art; the head, hands, arms and the hanging gear are each form's own,
// and only the fox has the tail.
// Every number was read off the art in the fox sheet's pixels (assets/2d/turnarounds/Europa-Fox-Turnaround.png): x = column - 381 (front view),
// y = 866 - row, z = 855 - column (side view, her left side), x = 1400 - column (back view). The witch's sheet is brought to the same layout
// and scale first (prep_sheet.py: 0.86), so one model pixel is one sheet pixel for both, and she stands a little taller than Io and Kore,
// as the party line-up draws her.
import * as THREE from 'three';
import { Soup, V, lerp, clamp, sst, hash, pw, loft, fan, facetUV, mixSk, splitFaces, freshChart } from '../kit/kit.js';

// material numbers as the kit's shader knows them: 0, 8, 17 = cloth (17 without the gold hem line); 2, 6 and 20 and up = painted clean; 10..19 mottled plain
export const MAT = { cloth: 0, gold: 2, skin: 3, lip: 5, eye: 6, bodice: 8, leather: 10, gem: 11, cuff: 12, sock: 13, boot: 14, hair: 15, glove: 16, ruffle: 17, steel: 18, fur: 20, mask: 21, cord: 22, glow: 23, wood: 24 };
export const SHEET = { CX: { front: 381, side: 855, back: 1400 }, ground: 866, W: 1774, H: 887, motif: /^(tier|bloomer|bodice)/, spray: /^$/ };
const PI = Math.PI;
const pos = x => Math.max(0, x);
const one = b => () => [[b, 1]];
const triN = (a, b, c) => V().subVectors(b, a).cross(V().subVectors(c, a));
const snap = T => T.map(t => t.v.map(v => v.p.clone()));

// ------------------------------------------------------------------ the art's colour blocks (labels.py): read once before the first build
let LAB = null;
export async function prepareLabels(dir) {
  LAB = {};
  for (const v of ['front', 'side', 'back']) {
    const img = new Image(); img.src = dir + `out/labels_${v}.png?` + Date.now(); await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    LAB[v] = x.getImageData(0, 0, c.width, c.height).data;
  }
}
// the label of channel ch (0 patch, 1 fur, 2 mask) at a facet: read in the view it faces most squarely, a vote over a little square;
// where the art has nothing there (a hand, the tail or the gear in front), the next view, then a wider square
function labelAt(ch, c, n, r = 3) {
  if (!LAB) return 0;
  const ax = Math.abs(n.x), az = Math.abs(n.z);
  const order = az >= ax ? [n.z >= 0 ? 'front' : 'back', 'side'] : ['side', n.z >= 0 ? 'front' : 'back'];
  for (const R of [r, r * 3, r * 6]) for (const view of order) {
    const u = view === 'front' ? c.x : view === 'back' ? -c.x : -c.z, cnt = [0, 0, 0, 0, 0, 0, 0, 0];
    const st = Math.max(1, Math.round(R / 3));
    for (let dy = -R; dy <= R; dy += st) for (let du = -R; du <= R; du += st) { const row = Math.round(860 - c.y) + dy, col = Math.round(u + 240) + du; if (row < 0 || row >= 860 || col < 0 || col >= 480) continue; cnt[Math.round(LAB[view][(row * 480 + col) * 4 + ch] / 40)]++; }
    let best = 0, bn = 0; for (let k = 1; k < 8; k++) if (cnt[k] > bn) { bn = cnt[k]; best = k; }
    if (best) return best;
  }
  return 0;
}
const PATCH = { 1: 'patchPlum', 2: 'patchRed', 3: 'patchGold', 4: 'patchTeal' };
function paintPatches(S, test, dflt = 2) {
  const acc = new Map();
  S.T.forEach((t, i) => { if (t.f.lin || !test(t.f.part || '')) return; const key = i;   // the detailed model: each small facet its own (the seams follow the art's; the baked game picture carries them)
    const [a, b, c] = t.v.map(v => v.p), n = triN(a, b, c); let e = acc.get(key); if (!e) acc.set(key, e = { c: V(), n: V(), k: 0, T: [] });
    e.c.add(a).add(b).add(c); e.n.add(t.f.micro && t.f.qn ? t.f.qn.clone() : n); e.k += 3; e.T.push(t); });
  for (const e of acc.values()) { const g = PATCH[labelAt(0, e.c.multiplyScalar(1 / e.k), e.n.normalize()) || dflt]; for (const t of e.T) t.f.grp = g; }
}

// ------------------------------------------------------------------ the rig: shared by both forms, bone for bone (positions in px)
const RIG = {
  hipY: 452, zc: 12,
  arm: { sh: [70, 642, 0], el: [133, 522, -12], wr: [170, 468, -20] },
  hand: { len: 1.22, wid: 1.0, tilt: -0.02, roll: 0.55 },
  leg: { hip: [44, 444, 10], knee: [56, 264, 14], ank: [62, 62, 12] },
  tail: [[-4, 478, -40], [-16, 466, -86], [-30, 432, -128], [-44, 380, -148], [-62, 320, -150], [-90, 272, -136], [-112, 244, -116]],
  tiers: [['A', 498, 64, 56], ['B', 478, 72, 60], ['C', 458, 80, 64]],   // the overskirt's three tiers: name, top y, top half width, top half depth
};
export function handFrame(P) {
  const H = RIG.hand, wr = V(...RIG.arm.wr), tilt = 0.42 + H.tilt, roll = H.roll;
  const d = V(Math.sin(tilt), -Math.cos(tilt), -0.08).normalize();
  const n = V(Math.cos(roll), 0, Math.sin(roll)); n.addScaledVector(d, -n.dot(d)).normalize();
  const w = V().crossVectors(d, n).normalize();
  return { wr, d, w, n };
}
export function skeleton(P) {
  const A = RIG.arm, L = RIG.leg, zc = RIG.zc, t = RIG.tail, hf = handFrame(P);
  const at = (a, b, c) => hf.wr.clone().addScaledVector(hf.d, a * RIG.hand.len).addScaledVector(hf.w, b * RIG.hand.wid).addScaledVector(hf.n, c).toArray();
  const B = [
    ['Europa', null, [0, 0, 0]], ['hips', 'Europa', [0, RIG.hipY, zc]], ['spine', 'hips', [0, 525, zc]], ['chest', 'spine', [0, 592, 16]], ['neck', 'chest', [0, 672, 12]], ['head', 'neck', [0, 712, 12]],
    ['mask', 'head', [4, 752, 50]], ['ear_L', 'head', [40, 794, -2]], ['earTip_L', 'ear_L', [45, 826, -4]],
    ['hairBack', 'head', [0, 742, -50]], ['hairBack2', 'hairBack', [0, 690, -80]], ['hair_L', 'head', [62, 742, 0]], ['hairBun', 'head', [0, 760, -66]],
    ['bellNeck', 'neck', [4, 680, 34]],
    ['shoulder_L', 'chest', [24, 656, 8]], ['upperArm_L', 'shoulder_L', A.sh], ['sleeve_L', 'upperArm_L', [96, 616, 2]], ['lowerArm_L', 'upperArm_L', A.el], ['hand_L', 'lowerArm_L', A.wr],
    ['fingers_L', 'hand_L', at(28.5, 0, 0)], ['fingersTip_L', 'fingers_L', at(42, 0, -1)], ['thumb_L', 'hand_L', at(4, 9, -4.5)], ['grip_L', 'hand_L', at(22, 2, -10)],
    ['thigh_L', 'hips', L.hip], ['shin_L', 'thigh_L', L.knee], ['foot_L', 'shin_L', L.ank],
    ['belt', 'hips', [0, 490, 66]], ['pouch', 'belt', [-78, 494, 40]], ['shears', 'belt', [-20, 482, 72]], ['bellBelt', 'belt', [-36, 482, 70]], ['needle', 'belt', [-10, 482, 74]],
    ['spool', 'belt', [88, 500, 34]], ['shearsHip', 'belt', [-62, 488, 56]], ['bellFront', 'belt', [-6, 482, 74]], ['laceTails', 'spine', [0, 528, -40]],
    ['tail1', 'hips', t[0]], ['tail2', 'tail1', t[2]], ['tail3', 'tail2', t[3]], ['tail4', 'tail3', t[5]],
  ];
  for (const [n, y, rx, rz] of RIG.tiers) B.push([`skirt${n}Back`, 'hips', [0, y, RIG.zc - rz]], [`skirt${n}Side_L`, 'hips', [rx, y, RIG.zc]], [`skirt${n}Front_L`, 'hips', [rx * 0.45, y, RIG.zc + rz * 0.9]]);
  const out = []; for (const [n, p, a] of B) { out.push({ n, p, at: a }); if (/_L$/.test(n)) out.push({ n: n.replace(/_L$/, '_R'), p: p && /_L$/.test(p) ? p.replace(/_L$/, '_R') : p, at: [-a[0], a[1], a[2]] }); }
  return out;
}

// ------------------------------------------------------------------ the numbers of each form (where the two arts differ)
const P_WITCH = {
  form: 'witch', chokerY: 688,
  torso: [[686, 4, 19, 17], [668, 8, 40, 26], [650, 16, 52, 34], [634, 20, 52, 42], [612, 24, 50, 50], [590, 22, 46, 46], [566, 18, 42, 42], [545, 16, 40, 41], [524, 15, 44, 44], [506, 14, 50, 46]],
  neckline: { front: 630, side: 646, back: 652 }, bodiceBottom: { front: 504, side: 528, back: 524 },
  sleeve: { spine: [[60, 672, 6], [76, 652, 4], [90, 622, 2], [98, 594, 0], [102, 580, -2]], r: [[12, 14], [36, 26], [46, 32], [44, 32], [32, 26]], ruffle: { top: 28, hem: 40, drop: 24, n: 13 } },
  arm: { r: [15, 12, 10, 8.6] },
  tiers: [ // name, hem y at front/side/back, hem half width, front depth, back depth, points per half, point depth, phase
    { n: 'A', hem: [372, 360, 372], Rx: 126, Rzf: 80, Rzb: 78, pts: 4, pd: 66, ph: 0.15, fl: 10 },
    { n: 'B', hem: [292, 280, 296], Rx: 140, Rzf: 96, Rzb: 90, pts: 4, pd: 66, ph: 0.6, fl: 12 },
    { n: 'C', hem: [226, 214, 226], Rx: 136, Rzf: 96, Rzb: 92, pts: 5, pd: 50, ph: 0.3, fl: 10 },
  ],
  bloomer: { sp: [[42, 470, 12], [56, 390, 14], [70, 300, 16], [76, 236, 16], [70, 196, 14], [62, 172, 12]], r: [[44, 42], [54, 48], [62, 52], [64, 54], [56, 48], [34, 32]], cuff: 162 },
  belt: [{ yc: 494, tilt: 0.2, w: 16, rx: 64, rz: 58, buckles: [24, 70] }, { yc: 474, tilt: 0.26, w: 11, rx: 68, rz: 60, buckles: [] }],
  bootTop: 152,
};
const P_FOX = {
  form: 'fox', chokerY: 676,
  torso: [[686, 4, 17, 15], [668, 8, 38, 24], [650, 16, 50, 32], [634, 20, 50, 42], [612, 24, 50, 52], [590, 22, 45, 46], [566, 18, 41, 41], [545, 16, 38, 40], [524, 15, 43, 43], [506, 14, 50, 46]],
  neckline: { front: 612, side: 640, back: 648 }, bodiceBottom: { front: 506, side: 526, back: 524 },
  sleeve: { spine: [[58, 674, 6], [70, 656, 4], [80, 628, 2], [86, 600, 0], [88, 586, -2]], r: [[12, 14], [34, 24], [44, 28], [42, 27], [30, 22]], ruffle: { top: 24, hem: 32, drop: 16, n: 12 } },
  arm: { r: [17, 14, 12.5, 10.5] },
  tiers: [
    { n: 'A', hem: [392, 384, 392], Rx: 108, Rzf: 70, Rzb: 80, pts: 4, pd: 60, ph: 0.4, fl: 8 },
    { n: 'B', hem: [306, 300, 312], Rx: 126, Rzf: 80, Rzb: 90, pts: 5, pd: 56, ph: 0.1, fl: 10 },
    { n: 'C', hem: [226, 220, 230], Rx: 132, Rzf: 82, Rzb: 92, pts: 5, pd: 44, ph: 0.55, fl: 8 },
  ],
  bloomer: { sp: [[42, 470, 12], [56, 390, 14], [70, 300, 16], [76, 226, 16], [70, 186, 14], [62, 162, 12]], r: [[44, 42], [54, 48], [62, 52], [66, 54], [56, 48], [34, 32]], cuff: 152 },
  belt: [{ yc: 490, tilt: 0.04, w: 16, rx: 62, rz: 58, buckles: [0] }],
  bootTop: 150,
};
export function makeParams(form) { return () => JSON.parse(JSON.stringify(form === 'fox' ? P_FOX : P_WITCH)); }

// ------------------------------------------------------------------ the body: skin (or fur) above the neckline, the bodice, the neck
function torso(S, P) {
  const K = P.torso, fox = P.form === 'fox', nl = P.neckline, bb = P.bodiceBottom;
  // the chest above the bodice: her skin, or the fox's fur (cream down the throat, as the art)
  S.part('chestSkin', { mat: fox ? MAT.fur : MAT.skin, grp: fox ? 'fur' : 'skin', dens: 2, bone: 'chest' }); let i0 = S.T.length;
  loft(S, { spine: K.slice(0, 6).map(k => [0, k[0], k[1]]), radius: K.slice(0, 6).map(k => k[0] > 642 ? [k[2] - 1.5, k[3] - 1.5] : [k[2] - 7, k[3] - 7]), sides: 16, rings: 8, jitter: 0.03, seed: 11, cap: false, up0: [1, 0, 0],
    skin: v => v < 0.3 ? mixSk([[[['neck', 1]], 1 - v / 0.3], [[['chest', 1]], v / 0.3]]) : [['chest', 1]] });
  if (fox) for (let i = i0; i < S.T.length; i++) { const t = S.T[i], c = t.v.reduce((a, v) => a.add(v.p), V()).multiplyScalar(1 / 3); if (c.z > 30 && Math.abs(c.x) < 22 + (680 - c.y) * 0.3) t.f.grp = 'furWhite'; }
  if (S.hi) S.subdivide(i0, S.sub * 0.9, 0.2);
  // the bodice: from the neckline (low at the front) to its point below the waist
  S.part('bodice', { mat: MAT.bodice, grp: 'bodice', dens: 1.8, bone: 'chest' }); i0 = S.T.length;
  const B = K.slice(3), y0 = B[0][0], y1 = B[B.length - 1][0];
  const r = loft(S, { spine: B.map(k => [0, k[0], k[1]]), radius: B.map(k => [k[2], k[3]]), sides: 20, rings: 14, jitter: 0.025, seed: 21, cap: false, up0: [1, 0, 0],
    skin: v => v < 0.45 ? [['chest', 1]] : mixSk([[[['chest', 1]], 1 - sst(0.45, 1, v)], [[['spine', 1]], sst(0.45, 1, v)]]) });
  // the top edge follows the neckline (front, sides, back), the bottom edge the bodice's point at the front
  const edge = (a, E) => { const c = Math.cos(a); return c > 0 ? lerp(E.side, E.front, c * c) : lerp(E.side, E.back, c * c); };
  const seen = new Set();
  for (let i = i0; i < S.T.length; i++) for (const v of S.T[i].v) { if (seen.has(v.p)) continue; seen.add(v.p);
    const a = Math.atan2(v.p.x, v.p.z - 18), top = edge(a, nl), bot = edge(a, bb) - (Math.cos(a) > 0.9 ? 14 * sst(0.9, 1, Math.cos(a)) : 0), k = (v.p.y - y1) / (y0 - y1);
    v.p.y = lerp(bot, top, k); }
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.25);
  // the neck
  S.part('neck', { mat: fox ? MAT.fur : MAT.skin, grp: fox ? 'furWhite' : 'skin', dens: 3, bone: 'neck' }); i0 = S.T.length;
  loft(S, { spine: [[0, 714, 8], [0, 700, 3], [0, 684, 1], [0, 668, 4]], radius: fox ? [[14, 15], [13, 14], [14, 15], [17, 16]] : [[15, 15], [14.5, 14.5], [15, 15], [18, 16]], sides: 12, rings: 5, jitter: 0.01, seed: 85, cap: false, up0: [1, 0, 0], f: { e: [0.15, 0.15, 0.15] },
    skin: t => mixSk([[[['head', 1]], 1 - t], [[['neck', 1]], t]]) });
  if (fox) for (let i = i0; i < S.T.length; i++) { const t = S.T[i], c = t.v.reduce((a, v) => a.add(v.p), V()).multiplyScalar(1 / 3); if (c.z < 14) t.f.grp = 'fur'; }
  if (S.hi) S.subdivide(i0, S.sub * 0.6, 0.05);
  return { edge };
}
// a ruffle: a short pleated frill round a ring (full circle), its top on one ring and its hem flaring out
function ruffleRing(S, o) {
  const { cx = 0, cz = 0, n = 24, ytop, yhem, rt, rh, grp = 'teal', bone = 'chest', skin, dens = 2.4, depth = 3, part = 'ruffle' } = o;
  S.part(part, { mat: MAT.ruffle, grp, dens, bone }); const i0 = S.T.length;
  const cr = []; for (let k = 0; k <= n * 2; k++) cr.push({ s: k / (n * 2), off: k % 2 ? -1 : 1, line: 0.4 });
  const ang = s => s * 2 * PI, Y = (f, s) => typeof f === 'function' ? f(ang(s)) : f, Rr = (f, s) => typeof f === 'function' ? f(ang(s)) : f;
  fan(S, { top: s => V(cx + Rr(rt, s)[0] * Math.sin(ang(s)), Y(ytop, s), cz + Rr(rt, s)[1] * Math.cos(ang(s))), hem: s => V(cx + Rr(rh, s)[0] * Math.sin(ang(s)), Y(yhem, s), cz + Rr(rh, s)[1] * Math.cos(ang(s))),
    out: s => V(Math.sin(ang(s)), 0.3, Math.cos(ang(s))).normalize(), creases: cr, depth, tall: 0.4, rows: [0, 0.5, 1], sub: S.sub, skin: skin || (() => [[bone, 1]]), f: { hemW: 4 } });
  S.lining(i0, 0.4, { grp, dens: 0.8 });
}
// the teal ruffles: along the neckline and round the bodice's foot (the peplum), as both arts
function ruffles(S, P, T) {
  const nl = P.neckline, bb = P.bodiceBottom, K = P.torso, rAt = y => { let k = 1; while (k < K.length - 1 && K[k][0] > y) k++; const a = K[k - 1], b = K[k], t = clamp((a[0] - y) / (a[0] - b[0]), 0, 1); return [lerp(a[2], b[2], t), lerp(a[3], b[3], t), lerp(a[1], b[1], t)]; };
  const top = a => T.edge(a, nl), [rx0, rz0, zc0] = rAt(nl.front + 10);
  ruffleRing(S, { part: 'neckRuffle', cz: zc0, n: 26, ytop: a => top(a) - 1, yhem: a => top(a) + 5, rt: a => [rx0 + 0.5, rz0 + 0.5], rh: a => [rx0 + 4, rz0 + 5], depth: 2.2, dens: 2.6,
    skin: () => [['chest', 1]] });
  const bot = a => T.edge(a, bb) - (Math.cos(a) > 0.9 ? 14 * sst(0.9, 1, Math.cos(a)) : 0), [rx1, rz1, zc1] = rAt(528);
  ruffleRing(S, { part: 'peplum', cz: zc1, n: 22, ytop: a => bot(a) + 10, yhem: a => Math.min(bot(a) - 8, 506), rt: a => [rx1 + 1, rz1 + 1], rh: a => [rx1 + 12, rz1 + 12], depth: 3.5, dens: 2.2,
    skin: () => [['spine', 0.5], ['hips', 0.5]] });
}

// ------------------------------------------------------------------ the choker and its bell
function choker(S, P) {
  const cy = P.chokerY;
  S.part('choker', { mat: MAT.leather, grp: 'choker', dens: 3, bone: 'neck' }); let i0 = S.T.length;
  loft(S, { spine: [[0, cy + 7, 1], [0, cy, 1], [0, cy - 7, 1.5]], radius: [[17.5, 17.5], [18, 18], [17.5, 17.5]], sides: 20, rings: 2, jitter: 0, stagger: false, cap: false, up0: [1, 0, 0], skin: one('neck') });
  if (S.hi) S.subdivide(i0, S.sub * 0.6, 0.05);
  S.part('chokerGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'neck' }); i0 = S.T.length;
  for (let k = 0; k < 14; k++) { const a = k / 14 * 2 * PI + 0.22, n = V(Math.sin(a), 0, Math.cos(a)), c = V(18 * Math.sin(a), cy, 1 + 18 * Math.cos(a));
    loft(S, { spine: [c.toArray(), c.clone().addScaledVector(n, 1.4).toArray(), c.clone().addScaledVector(n, 2.2).toArray()], radius: [1.8, 1.4, 0.5], sides: 5, rings: 2, jitter: 0, stagger: false, cap: 'end', skin: one('neck') }); }
  // the ring at the front and the round bell on it
  const ring = []; for (let k = 0; k <= 12; k++) { const a = k / 12 * 2 * PI; ring.push([4 + 4 * Math.sin(a), cy - 10 + 4 * Math.cos(a), 21]); }
  loft(S, { spine: ring, radius: [1.1], sides: 5, rings: 12, jitter: 0, stagger: false, cap: false, skin: one('bellNeck'), up0: [0, 0, 1] });
  facetUV(S, i0);
  bell(S, V(4, cy - 22, 23), P.form === 'fox' ? 10 : 8, 'bellNeck', 'round');
  if (S.hi) S.subdivide(i0, S.sub * 0.5, 0);
}
// a bell: round (a sleigh bell with its slot) or long (the witch's tall brass bell on her belt)
function bell(S, c, r, bone, kind = 'round') {
  S.part('bell' + bone, { mat: MAT.gold, grp: 'gold', dens: 4, bone }); const i0 = S.T.length, sk = one(bone);
  if (kind === 'round') {
    const sp = [], rad = []; for (let k = 0; k <= 6; k++) { const t = k / 6, a = t * PI; sp.push([c.x, c.y + r * Math.cos(a), c.z]); rad.push(Math.max(0.6, r * Math.sin(a))); }
    loft(S, { spine: sp, radius: rad, sides: 10, rings: 6, jitter: 0.02, seed: 5, cap: true, up0: [1, 0, 0], skin: sk });
    S.part('bellSlot' + bone, { mat: MAT.eye, grp: 'dark', dens: 4, bone }); const j0 = S.T.length;
    loft(S, { spine: [[c.x, c.y - r * 0.15, c.z + r * 0.9], [c.x, c.y - r * 0.85, c.z + r * 0.55]], radius: [r * 0.12, r * 0.12], sides: 4, rings: 1, jitter: 0, stagger: false, cap: true, skin: sk });
    loft(S, { spine: [[c.x - r * 0.6, c.y - r * 0.2, c.z + r * 0.75], [c.x + r * 0.6, c.y - r * 0.2, c.z + r * 0.75]], radius: [r * 0.1, r * 0.1], sides: 4, rings: 1, jitter: 0, stagger: false, cap: true, skin: sk });
    facetUV(S, j0);
  } else {
    // a tall bell: a domed top, a gently flaring body, a lip, the clapper in the mouth
    const L = r * 3.1, sp = [], rad = [];
    for (const [t, rr] of [[0, 0.3], [0.08, 0.62], [0.2, 0.74], [0.5, 0.78], [0.8, 0.92], [0.94, 1.1], [1, 1.12]]) { sp.push([c.x, c.y - t * L, c.z]); rad.push(rr * r); }
    loft(S, { spine: sp, radius: rad, sides: 10, rings: 8, jitter: 0.02, seed: 6, cap: 'start', up0: [1, 0, 0], skin: sk });
    loft(S, { spine: [[c.x, c.y + 3, c.z], [c.x, c.y - 1, c.z]], radius: [r * 0.25, r * 0.3], sides: 8, rings: 1, jitter: 0, stagger: false, cap: 'start', skin: sk });
  }
  facetUV(S, i0);
}

// ------------------------------------------------------------------ the straps over the shoulders, the laces and the buttons
function straps(S, P, T) {
  const fox = P.form === 'fox', K = P.torso;
  const surf = (x, y, front, lift = 2.5) => { let k = 1; while (k < K.length - 1 && K[k][0] > y) k++; const a = K[k - 1], b = K[k], t = clamp((a[0] - y) / (a[0] - b[0]), 0, 1);
    const zc_ = lerp(a[1], b[1], t), rx = lerp(a[2], b[2], t) + lift, rz = lerp(a[3], b[3], t) + lift; return V(x, y, zc_ + (front ? 1 : -1) * rz * Math.sqrt(Math.max(0.04, 1 - (x / rx) ** 2))); };
  const ribbon = (pts, w, sk, nrm) => { const L = pts.length, Ls = [0]; for (let i = 1; i < L; i++) Ls.push(Ls[i - 1] + pts[i].distanceTo(pts[i - 1]));
    for (let i = 0; i < L - 1; i++) { const tg = pts[i + 1].clone().sub(pts[i]).normalize(), nn = nrm(pts[i]), s = V().crossVectors(tg, nn).normalize();
      const q = (p, k, u) => ({ p: p.clone().addScaledVector(s, k * w / 2), uv: [u, k * w / 2], sk: sk(p) });
      S.quad(q(pts[i], 1, Ls[i]), q(pts[i], -1, Ls[i]), q(pts[i + 1], -1, Ls[i + 1]), q(pts[i + 1], 1, Ls[i + 1]), { out: nn, E: [0.2, 1, 0.2, 1] }); } };
  // the shoulder straps: from the neckline at the front, over the shoulder, down to the back's neckline
  S.part('strap', { mat: MAT.bodice, grp: 'strap', dens: 2.4, bone: 'chest' }); let i0 = S.T.length;
  const xs = fox ? 44 : 46, fy = T.edge(0.5, P.neckline) - 4, pts = [];
  for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push(surf(xs + 2 * Math.sin(t * PI), lerp(fy, 662, t), true, 3)); }
  pts.push(V(xs, 668, RIG.zc + 6), V(xs, 668, RIG.zc - 2));
  for (let k = 0; k <= 8; k++) { const t = k / 8; const p = surf(xs, lerp(662, P.neckline.back - 6, t), false, 3); pts.push(p); }
  // over the top of the shoulder: lift the middle points onto the shoulder line
  const sk = p => p.y > 660 ? [['chest', 0.6], ['shoulder_L', 0.4]] : [['chest', 1]];
  ribbon(pts, fox ? 13 : 15, sk, p => V(p.x * 0.2, p.y > 670 ? 1.5 : 0, p.z - 16).normalize());
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub, 0.12);
  // the strap's gold buckle on the front (the witch: a round ring with a pin; the fox: a small square one)
  S.part('strapGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'chest' }); i0 = S.T.length;
  { const c = surf(xs, fy + 10, true, 5.5), R0 = fox ? 5 : 7.5, ring = [];
    for (let k = 0; k <= 14; k++) { const a = k / 14 * 2 * PI; ring.push([c.x + R0 * Math.cos(a), c.y + R0 * 1.1 * Math.sin(a), c.z]); }
    loft(S, { spine: ring, radius: [fox ? 1.5 : 2.1], sides: 5, rings: 14, jitter: 0, stagger: false, cap: false, skin: one('chest'), up0: [0, 0, 1] });
    loft(S, { spine: [[c.x, c.y - R0, c.z + 1], [c.x, c.y + R0, c.z + 1]], radius: [1, 1], sides: 4, rings: 1, jitter: 0, stagger: false, cap: true, skin: one('chest') }); }
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.5, 0);
  return { surf, ribbon };
}
// the centre front and back: the witch's buttons and little bow, the fox's black cord crossed at the neckline; the laced back (red cord on the witch, gold on the fox)
function lacing(S, P, T, U) {
  const fox = P.form === 'fox', { surf } = U, nl = P.neckline;
  S.part('lacing', { mat: MAT.cord, grp: fox ? 'laceGold' : 'laceRed', dens: 4, bone: 'chest' }); let i0 = S.T.length;
  const cord = (pts, r, bone = 'chest') => loft(S, { spine: pts.map(p => p.toArray()), radius: [r], sides: 4, rings: Math.max(1, pts.length - 1), jitter: 0, stagger: false, cap: true, skin: p => [[bone, 1]], up0: [0, 0, 1] });
  // the back: eyelets either side, the cord crossing between them, a bow at the bottom with two tails (the witch's hang long)
  const yb0 = nl.back - 10, yb1 = 538, n = 8;
  for (let k = 0; k < n; k++) { const ya = lerp(yb0, yb1, k / n), yb = lerp(yb0, yb1, (k + 1) / n), w0 = lerp(13, 8, k / n), w1 = lerp(13, 8, (k + 1) / n);
    cord([surf(-w0, ya, false, 3.4), surf(w1, yb, false, 3.4)], 1.3); cord([surf(w0, ya, false, 3.4), surf(-w1, yb, false, 3.4)], 1.3); }
  const bw = surf(0, yb1 - 3, false, 4.5);
  for (const s of [1, -1]) { const loop = []; for (let k = 0; k <= 10; k++) { const a = k / 10 * 2 * PI; loop.push(bw.clone().add(V(s * (7 + 6 * Math.cos(a)), 3 * Math.sin(a), -2 - 1.5 * Math.sin(a)))); } cord(loop, 1.3); }
  if (!fox) for (const s of [1, -1]) cord([bw, bw.clone().add(V(s * 3, -18, -4)), bw.clone().add(V(s * 5, -40, -6)), bw.clone().add(V(s * 4, -62, -8))], 1.5, 'laceTails');
  else for (const s of [1, -1]) cord([bw, bw.clone().add(V(s * 4, -10, -2)), bw.clone().add(V(s * 6, -18, -3))], 1.2);
  if (fox) { // the black cord at the neckline: crossed twice and tied in a bow
    S.part('lacingFront', { mat: MAT.cord, grp: 'laceDark', dens: 4, bone: 'chest' }); const j0 = S.T.length;
    for (let k = 0; k < 3; k++) { const ya = nl.front - 2 - k * 9, yb = ya - 9; cord([surf(-7, ya, true, 3), surf(7, yb, true, 3)], 1); cord([surf(7, ya, true, 3), surf(-7, yb, true, 3)], 1); }
    const bf = surf(0, nl.front - 4, true, 4);
    for (const s of [1, -1]) { const loop = []; for (let k = 0; k <= 10; k++) { const a = k / 10 * 2 * PI; loop.push(bf.clone().add(V(s * (6 + 5 * Math.cos(a)), 2.5 * Math.sin(a), 2))); } cord(loop, 1); cord([bf, bf.clone().add(V(s * 4, -14, 2)), bf.clone().add(V(s * 6, -22, 1))], 1); }
    facetUV(S, j0);
  } else { // the witch: a little red bow at the neckline and gold buttons down the front
    const bf = surf(0, nl.front - 3, true, 4);
    for (const s of [1, -1]) { const loop = []; for (let k = 0; k <= 10; k++) { const a = k / 10 * 2 * PI; loop.push(bf.clone().add(V(s * (5 + 4 * Math.cos(a)), 2.5 * Math.sin(a), 2))); } cord(loop, 1.2); cord([bf, bf.clone().add(V(s * 3, -9, 2))], 1.1); }
  }
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.4, 0);
  if (!fox) { S.part('buttons', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'chest' }); const j0 = S.T.length;
    for (const y of [612, 596, 580, 564, 548, 532]) { const p = surf(0, y, true, 2.5); loft(S, { spine: [p.toArray(), p.clone().add(V(0, 0, 1.8)).toArray(), p.clone().add(V(0, 0, 3)).toArray()], radius: [3.2, 2.6, 0.8], sides: 7, rings: 2, jitter: 0, stagger: false, cap: 'end', skin: one('chest') }); }
    facetUV(S, j0); if (S.hi) S.subdivide(j0, S.sub * 0.4, 0); }
}

// ------------------------------------------------------------------ the puff sleeve with its ruffled cuff, the arm, the bracelets
function sleeve(S, P) {
  const Q = P.sleeve, sk = t => mixSk([[[['shoulder_L', 1]], 1 - sst(0, 0.3, t)], [[['upperArm_L', 0.3], ['sleeve_L', 0.7]], sst(0, 0.3, t)]]);
  S.part('sleeve', { mat: MAT.ruffle, grp: 'teal', dens: 1.6, bone: 'sleeve_L' }); let i0 = S.T.length;
  const r = loft(S, { spine: Q.spine, radius: Q.r, sides: 11, rings: 6, jitter: 0.14, seed: 41, cap: 'start', up0: [0, 0, 1], skin: sk });
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.3);
  // the cuff: a ruffle round the bottom of the puff, flaring down and out
  const R = Q.ruffle, a = V(...Q.spine[Q.spine.length - 2]), b = V(...Q.spine[Q.spine.length - 1]), d = b.clone().sub(a).normalize(), u = V(0, 0, 1).addScaledVector(d, -d.z).normalize(), w = V().crossVectors(d, u);
  const n = R.n, cr = []; for (let k = 0; k <= n * 2; k++) cr.push({ s: k / (n * 2), off: k % 2 ? -1 : 1, line: 0.4 });
  const ring = (rad, along, s) => { const ang = s * 2 * PI; return b.clone().addScaledVector(d, along).addScaledVector(u, rad * Math.cos(ang)).addScaledVector(w, rad * Math.sin(ang)); };
  S.part('sleeveRuffle', { mat: MAT.ruffle, grp: 'teal', dens: 2, bone: 'sleeve_L' }); i0 = S.T.length;
  fan(S, { top: s => ring(R.top, -8, s), hem: s => ring(R.hem, R.drop * 0.7, s), out: s => { const ang = s * 2 * PI; return u.clone().multiplyScalar(Math.cos(ang)).addScaledVector(w, Math.sin(ang)).addScaledVector(d, 0.4).normalize(); },
    creases: cr, depth: 6, tall: 0.3, rows: [0, 0.35, 0.7, 1], sub: S.sub, flare: v => 3 * Math.sin(v * PI), skin: () => [['sleeve_L', 0.6], ['upperArm_L', 0.4]], f: { hemW: 6 } });
  S.lining(i0, 0.5, { grp: 'tealIn', dens: 0.8 });
}
function armBeads(S, P) {
  const A = RIG.arm, el = A.el, wr = A.wr, fd = V(wr[0] - el[0], wr[1] - el[1], wr[2] - el[2]).normalize(), u = V(0, 0, 1).addScaledVector(fd, -fd.z).normalize(), w = V().crossVectors(fd, u);
  const j0 = S.T.length, c = V(...wr).addScaledVector(fd, -27), n = 11, Rr = 15, r = 4.6;
  for (let k = 0; k < n; k++) { const a = k / n * 2 * PI, p = c.clone().addScaledVector(u, Rr * Math.cos(a)).addScaledVector(w, Rr * Math.sin(a)), q = 4;
    loft(S, { spine: Array.from({ length: q + 1 }, (_, j) => p.clone().addScaledVector(fd, r * Math.cos(j / q * PI)).toArray()), radius: Array.from({ length: q + 1 }, (_, j) => Math.max(0.4, r * Math.sin(j / q * PI))), sides: S.hi ? 7 : 6, rings: q, jitter: 0, stagger: false, cap: true, skin: one('lowerArm_L'), up0: u.toArray() }); }
  facetUV(S, j0); if (S.hi) S.subdivide(j0, S.sub * 0.5, 0);
}
function arm(S, P) {
  if (P.beadsOnly) return armBeads(S, P);
  const fox = P.form === 'fox', A = RIG.arm, sh = A.sh, el = A.el, wr = A.wr, L3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], R = P.arm.r;
  S.part('arm', { mat: fox ? MAT.fur : MAT.skin, grp: fox ? 'fur' : 'arm', dens: fox ? 2 : 3, bone: 'upperArm_L' }); const i0 = S.T.length;
  loft(S, { spine: [L3(sh, el, 0.15), L3(sh, el, 0.6), el, L3(el, wr, 0.4), L3(el, wr, 0.8), wr], radius: [R[0], R[0] - 0.5, R[1], R[1] + 0.4, R[2], R[3]].map(x => [x, x * 0.92]), sides: fox ? 9 : 10, rings: fox ? 12 : 8, jitter: fox ? 0.06 : 0.012, seed: 45, cap: false, up0: [0, 0, 1],
    f: { e: fox ? [0.5, 0.5, 0.5] : [0.03, 0.03, 0.03] }, skin: t => t < 0.4 ? mixSk([[[['upperArm_L', 1]], 1 - sst(0.3, 0.45, t)], [[['lowerArm_L', 1]], sst(0.3, 0.45, t)]]) : mixSk([[[['upperArm_L', 1]], 1 - sst(0.3, 0.45, t)], [[['lowerArm_L', 1]], sst(0.3, 0.45, t)]]) });
  if (S.hi) S.subdivide(i0, S.sub * (fox ? 0.9 : 0.6), fox ? 0.25 : 0.05);
  const fd = V(wr[0] - el[0], wr[1] - el[1], wr[2] - el[2]).normalize(), u = V(0, 0, 1).addScaledVector(fd, -fd.z).normalize(), w = V().crossVectors(fd, u);
  const beads = (off, n, Rr, r, bone, grp) => { S.part('beads', { mat: MAT.wood, grp, dens: 3, bone }); const j0 = S.T.length; const c = V(...wr).addScaledVector(fd, off);
    for (let k = 0; k < n; k++) { const a = k / n * 2 * PI, p = c.clone().addScaledVector(u, Rr * Math.cos(a)).addScaledVector(w, Rr * Math.sin(a)), q = 4;
      loft(S, { spine: Array.from({ length: q + 1 }, (_, j) => p.clone().addScaledVector(fd, r * Math.cos(j / q * PI)).toArray()), radius: Array.from({ length: q + 1 }, (_, j) => Math.max(0.4, r * Math.sin(j / q * PI))), sides: S.hi ? 7 : 6, rings: q, jitter: 0, stagger: false, cap: true, skin: one(bone), up0: u.toArray() }); }
    facetUV(S, j0); if (S.hi) S.subdivide(j0, S.sub * 0.5, 0); };
  if (!fox) beads(-2, 10, 12.5, 5.2, 'lowerArm_L', 'beads');
  else if (P.leftBeads) beads(-27, 11, 14, 4.6, 'lowerArm_L', 'beads');
  else {
    // the fox: a wide leather cuff with a buckle at each wrist (the art), and on her left a string of wooden beads above it
    S.part('cuff', { mat: MAT.leather, grp: 'cuff', dens: 2.4, bone: 'lowerArm_L' }); const j0 = S.T.length;
    loft(S, { spine: [V(...wr).addScaledVector(fd, -20).toArray(), V(...wr).addScaledVector(fd, -10).toArray(), V(...wr).addScaledVector(fd, 2).toArray()], radius: [[13.5, 13], [14, 13.5], [13.5, 13]], sides: 12, rings: 2, jitter: 0.03, seed: 46, cap: false, up0: u.toArray(), skin: one('lowerArm_L') });
    loft(S, { spine: [V(...wr).addScaledVector(fd, 2.4).toArray(), V(...wr).addScaledVector(fd, 1).toArray()], radius: [10, 13.5], sides: 12, rings: 1, jitter: 0, stagger: false, cap: false, up0: u.toArray(), skin: one('lowerArm_L') });
    facetUV(S, j0); if (S.hi) S.subdivide(j0, S.sub, 0.1);
    S.part('cuffGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'lowerArm_L' }); const k0 = S.T.length;
    { const o = u.clone().multiplyScalar(0.3).addScaledVector(w, 0.95).normalize(), c = V(...wr).addScaledVector(fd, -9).addScaledVector(o, 14.5), side = V().crossVectors(fd, o).normalize(), fr = [];
      for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) fr.push(c.clone().addScaledVector(side, p * 5).addScaledVector(fd, q * 6));
      for (let k = 0; k < 4; k++) loft(S, { spine: [fr[k].toArray(), fr[(k + 1) % 4].toArray()], radius: [1.4, 1.4], sides: 4, rings: 1, jitter: 0, stagger: false, cap: true, skin: one('lowerArm_L') }); }
    facetUV(S, k0);
  }
}
// the hand, her left: open and relaxed, hanging down and a little out, the palm toward her thigh (Kore's and Pip's hand, with Pip's finger bones).
// The witch's is bare and slender; the fox wears a brown leather glove.
function hand(S, P) {
  const fox = P.form === 'fox', { wr, d, w, n } = handFrame(P), s = RIG.hand.len, sw = fox ? 1.12 : 0.94, hs = one('hand_L');
  const at = (a, b, c) => wr.clone().addScaledVector(d, a * s).addScaledVector(w, b * sw).addScaledVector(n, c * sw);
  S.part('hand', { mat: fox ? MAT.glove : MAT.skin, grp: fox ? 'glove' : 'hand', dens: 5, bone: 'hand_L' }); const i0 = S.T.length;
  loft(S, { spine: [at(-8, 1.5, 0).toArray(), at(0, 2, 0).toArray(), at(9, 3, 0.4).toArray(), at(18, 3, 0.8).toArray(), at(25, 2.5, 0.6).toArray(), at(30, 2, 0.2).toArray()],
    radius: [[6.2, 9.5], [6.2, 10.5], [6.4, 14], [6.1, 16.3], [5.6, 17.2], [4.8, 17.2]].map(([a, b]) => [a * sw, b * sw]), sides: 12, rings: 7, jitter: 0.012, seed: 51, cap: 'start', up0: n.toArray(), skin: hs, f: { e: fox ? [0.2, 0.2, 0.2] : [0.03, 0.03, 0.03] } });
  const F = [[12.6, 31, 4.0, 0.13, 0.03], [4, 35, 4.1, 0.15, -0.03], [-4.4, 33, 3.9, 0.18, -0.09], [-12, 26.5, 3.4, 0.22, -0.16]];
  const fsk = t => t < 0.2 ? [['hand_L', 1]] : t < 0.55 ? mixSk([[[['hand_L', 1]], 1 - sst(0.2, 0.32, t)], [[['fingers_L', 1]], sst(0.2, 0.32, t)]]) : mixSk([[[['fingers_L', 1]], 1 - sst(0.55, 0.65, t)], [[['fingersTip_L', 1]], sst(0.55, 0.65, t)]]);
  F.forEach(([off, len, r, curl, fanA], fi) => {
    const base = at(28.5, off, -0.2), dir = d.clone().multiplyScalar(Math.cos(fanA)).addScaledVector(w, Math.sin(fanA)).normalize();
    const pts = [base.clone().addScaledVector(dir, -5)], seg = [0.44, 0.31, 0.25].map(k => k * len * s); let p = base.clone(), dd = dir.clone(); pts.push(p.clone());
    seg.forEach((L, k) => { dd.addScaledVector(n, -curl * (1 + k * 0.5)).normalize(); p = p.clone().addScaledVector(dd, k === 2 ? L * 0.85 : L); pts.push(p.clone()); });
    const rad = [r + 0.3, r + 0.4, r * 0.95, r * 0.88, r * 0.72].map(x => x * sw);
    loft(S, { spine: pts.map(q => q.toArray()), radius: rad.map(x => [x * 0.86, x]), sides: 9, rings: 10, jitter: 0.008, seed: 60 + fi, up0: n.toArray(), cap: true, skin: fsk, f: { e: fox ? [0.15, 0.15, 0.15] : [0.03, 0.03, 0.03], finger: fi } });
  });
  const tb = [at(0, 8, -4.5), at(8, 15.5, -5), at(15.5, 22.5, -5.2), at(23, 28, -5), at(30, 31.5, -4.6), at(35, 33, -4.2)];
  loft(S, { spine: tb.map(q => q.toArray()), radius: [[6.3, 8.2], [5.8, 7], [4.6, 5.4], [4.1, 4.6], [3.7, 4], [2.6, 2.8]].map(([a, b]) => [a * sw, b * sw]), sides: 9, rings: 10, jitter: 0.008, seed: 70, up0: n.toArray(), cap: true,
    skin: t => mixSk([[[['hand_L', 1]], 1 - sst(0.1, 0.35, t)], [[['thumb_L', 1]], sst(0.1, 0.35, t)]]), f: { e: fox ? [0.15, 0.15, 0.15] : [0.03, 0.03, 0.03], finger: 4 } });
  if (S.hi) S.subdivide(i0, S.sub * 0.45, 0.03);
}

// ------------------------------------------------------------------ the overskirt: three tiers of pointed panels, the patchwork painted from the art
function tier(S, P, T, ti) {
  const [, ytop, rxt, rzt] = RIG.tiers[ti], zc = RIG.zc;
  const hemBase = s => { const c = Math.cos(s); return c < 0 ? lerp(T.hem[1], T.hem[0], c * c) : lerp(T.hem[1], T.hem[2], c * c); };   // s: 0 = back, PI = front
  const tri = s => { const x = (s / PI) * T.pts + T.ph, f = x - Math.floor(x); return 1 - Math.abs(f - 0.5) * 2; };   // 1 at a point, 0 at a notch
  const hemPt = s => V(T.Rx * Math.sin(s), hemBase(s) - T.pd * (tri(s) - 0.5), zc + (s < PI / 2 ? -T.Rzb : -T.Rzf) * Math.cos(s));
  const topPt = s => V((rxt - 4) * Math.sin(s), ytop, zc + (rzt - 4) * -Math.cos(s));
  // creases: a ridge at every point and the middle of every side, a valley at every notch, so each point is two broad flat faces
  const cr = [], nC = T.pts * 4;
  for (let k = 0; k <= nC; k++) { const s = k / nC * PI, x = (s / PI) * T.pts + T.ph, f = ((x % 1) + 1) % 1, isPt = Math.abs(f - 0.5) < 0.13, isNotch = f < 0.13 || f > 0.87;
    cr.push({ s, off: 2 * tri(s) - 1, line: isPt || isNotch ? 1 : 0 }); }   // each side of a point one flat face (the art's big facets)
  cr[0].off = 1; cr[nC].off = 1;
  const skin = (s, v) => {
    const wb = pos(-Math.cos(s + PI)), ws = Math.sin(s), wf = pos(Math.cos(s + PI) * -1) ? 0 : 0, tt = pos(Math.cos(PI - s));
    const back = pos(Math.cos(s)), front = pos(-Math.cos(s)), side = Math.sin(s), sum = back + front + side;
    const sway = [[`skirt${T.n}Back`, back / sum], [`skirt${T.n}Side_L`, side / sum], [`skirt${T.n}Front_L`, front / sum]].filter(e => e[1] > 0.01);
    const k = sst(0.05, 1, v) * 0.75, leg = sst(0.3, 1, v) * 0.35 * (0.4 + 0.6 * side);
    return mixSk([[[['hips', 1]], 1 - k - leg], [sway, k], [[['thigh_L', 1]], leg]]);
  };
  S.part('tier' + T.n, { mat: MAT.ruffle, grp: 'patchRed', dens: 1.6, bone: 'hips' }); const i0 = S.T.length;
  fan(S, { top: topPt, hem: hemPt, out: s => V(Math.sin(s), 0, -Math.cos(s)).normalize(), creases: splitFaces(cr, 2, 0, true), depth: 7, tall: 0.25,
    rows: [0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.7, 0.79, 0.87, 0.94, 1], flare: v => T.fl * Math.sin(v * PI) * (1 - 0.3 * v) + 4 * sst(0.7, 1, v), sub: S.sub, skin, f: { hemW: 8, tier: T.n } });
  S.lining(i0, 0.6, { grp: 'lining', dens: 0.6 });
}
// the bloomers: one balloon per leg, gathered into a frill at the boot top
function bloomer(S, P) {
  const B = P.bloomer, sk = t => { const y = lerp(B.sp[0][1], B.sp[B.sp.length - 1][1], t); return mixSk([[[['thigh_L', 1]], 1 - sst(330, 230, y)], [[['shin_L', 1]], sst(330, 230, y)]]); };
  S.part('bloomer', { mat: MAT.ruffle, grp: 'patchRed', dens: 1.4, bone: 'thigh_L' }); let i0 = S.T.length;
  const r = loft(S, { spine: B.sp, radius: B.r, sides: 14, rings: 12, jitter: 0.1, seed: 31, cap: false, up0: [1, 0, 0], skin: sk });
  // the cloth gathers into folds toward the cuff: pull every other column in near the bottom
  const seen = new Set(), c0 = V(...B.sp[B.sp.length - 1]);
  for (let i = i0; i < S.T.length; i++) for (const v of S.T[i].v) { if (seen.has(v.p)) continue; seen.add(v.p); const k = sst(260, 175, v.p.y), a = Math.atan2(v.p.x - c0.x, v.p.z - c0.z);
    const f = 1 - 0.1 * k * (0.5 + 0.5 * Math.cos(a * 7)); v.p.x = c0.x + (v.p.x - c0.x) * f; v.p.z = c0.z + (v.p.z - c0.z) * f; }
  if (S.hi) S.subdivide(i0, S.sub * 1.2, 0.35);
  // the frill at the boot top
  ruffleRing(S, { part: 'bloomerCuff', grp: 'patchRed', cx: 62, cz: 12, n: 10, ytop: B.cuff + 18, yhem: B.cuff - 2, rt: [30, 29], rh: [36, 35], depth: 5, bone: 'shin_L', dens: 1.6, skin: () => [['shin_L', 1]] });
}

// ------------------------------------------------------------------ the boots: tall lace-up boots on a thick lugged sole (both forms)
function boot(S, P) {
  const bx = RIG.leg.ank[0], bz = 12, fs = one('foot_L'), sh = one('shin_L'), top = P.bootTop;
  S.part('boot', { mat: MAT.boot, grp: 'boot', dens: 2.2, bone: 'foot_L' }); let i0 = S.T.length;
  loft(S, { spine: [[bx, top, bz], [bx, top - 22, bz], [bx, 100, bz + 1], [bx + 1, 74, bz + 3], [bx + 1, 50, bz + 8], [bx + 1, 34, bz + 12]], radius: [[24, 25], [22.5, 23.5], [21, 22.5], [22, 25], [25, 31], [27, 36]], sides: 12, rings: 10, jitter: 0.06, seed: 33, cap: false, up0: [1, 0, 0],
    skin: t => t < 0.6 ? sh() : mixSk([[sh(), 1 - sst(0.6, 0.8, t)], [fs(), sst(0.6, 0.8, t)]]) });
  const ya = 0.08, fw = V(Math.sin(ya), 0, Math.cos(ya)), fx = V(Math.cos(ya), 0, -Math.sin(ya)), F3 = (x, y, z) => V(bx + 1, 0, bz - 6).addScaledVector(fx, x).addScaledVector(fw, z).setY(y);
  const FT = [[-34, 22, 18, 28], [-18, 26, 24, 34], [4, 28.5, 26, 38], [28, 30, 23, 36], [50, 30.5, 19, 32], [68, 29, 15.5, 28], [82, 25.5, 12.5, 24], [92, 19, 9.5, 21], [97, 10, 6, 19]];
  loft(S, { spine: FT.map(([z, , , y]) => F3(0, y, z).toArray()), radius: FT.map(([, w, h]) => [w, h]), sides: 12, rings: 10, jitter: 0.05, seed: 35, up0: fx.toArray(), skin: fs, cap: true, sq: 0.62 });
  if (S.hi) S.subdivide(i0, S.sub * 1.1, 0.1);
  // the folded collar at the top
  S.part('bootTop', { mat: MAT.boot, grp: 'bootTop', dens: 2.2, bone: 'shin_L' }); i0 = S.T.length;
  loft(S, { spine: [[bx, top + 1, bz], [bx, top - 8, bz], [bx, top - 18, bz]], radius: [[24.5, 25.5], [26.5, 27.5], [25, 26]], sides: 12, rings: 2, jitter: 0.06, seed: 39, cap: false, up0: [1, 0, 0], skin: sh });
  loft(S, { spine: [[bx, top + 1.2, bz], [bx, top - 2, bz]], radius: [[20, 21], [24.5, 25.5]], sides: 12, rings: 1, jitter: 0, stagger: false, cap: false, up0: [1, 0, 0], skin: sh });
  if (S.hi) S.subdivide(i0, S.sub * 1.1, 0.08);
  // the sole: a thick lugged slab, the heel block under the back
  S.part('sole', { mat: MAT.boot, grp: 'sole', dens: 2.2, bone: 'foot_L' }); i0 = S.T.length;
  const W = [[-36, 0], [-35, 15], [-28, 23], [-6, 29], [20, 31.5], [48, 32.5], [70, 31], [86, 27], [96, 19], [100, 0]];
  const wAt = z => { let q = 1; while (q < W.length - 1 && W[q][0] < z) q++; const a = W[q - 1], b = W[q], t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1); return lerp(a[1], b[1], t); };
  const slab = (z0, z1, y0, y1, grow = 0) => {
    const K = 12, zs = Array.from({ length: K + 1 }, (_, i) => lerp(z0, z1, i / K)), ring = y => [...zs.map(z => [wAt(z) + grow, z]), ...zs.slice().reverse().map(z => [-(wAt(z) + grow), z])].map(([x, z]) => ({ p: F3(x, y, z), sk: fs() }));
    const t_ = ring(y1), b_ = ring(y0), n = t_.length, ctr = F3(0, (y0 + y1) / 2, (z0 + z1) / 2), ct = { p: F3(0, y1, (z0 + z1) / 2), sk: fs() }, cb = { p: F3(0, y0, (z0 + z1) / 2), sk: fs() };
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; S.tri(ct, t_[i], t_[j], { inside: ctr }); S.tri(cb, b_[j], b_[i], { inside: ctr }); S.quad(t_[i], t_[j], b_[j], b_[i], { inside: ctr, E: [1, 0.3, 1, 0.3] }); }
  };
  freshChart(S); const s0 = S.T.length;
  slab(-36, 100, 9, 15, 1.8); slab(-36, 100, 3, 9, 2.4); slab(10, 100, 0, 3, 1.4); slab(-36, -4, 0, 3, 1.4);
  facetUV(S, s0);
  if (S.hi) S.subdivide(i0, S.sub * 1.1, 0.05);
  // the laces: criss-crossed up the front from the toe cap to the collar, eyelets either side, a bow with two loops at the top
  S.part('bootLace', { mat: MAT.cord, grp: 'bootLace', dens: 4, bone: 'shin_L' }); i0 = S.T.length;
  const zF = pw([[36, 64], [46, 56], [58, 46], [74, 40], [100, 36], [top, 37]]), lp = (x, y) => V(bx + x, y, bz + zF(y) + 1.2);
  const ys = []; for (let y = 42; y <= top - 14; y += 11) ys.push(y);
  const lsk = p => p.y < 70 ? [['foot_L', 1]] : [['shin_L', 1]];
  const cordL = pts => loft(S, { spine: pts.map(p => p.toArray()), radius: [1.5], sides: 4, rings: Math.max(1, pts.length - 1), jitter: 0, stagger: false, cap: true, skin: t => lsk(pts[Math.round(t * (pts.length - 1))]), up0: [0, 0, 1] });
  for (let k = 0; k < ys.length - 1; k++) { const wA = lerp(10, 8, k / ys.length), wB = lerp(10, 8, (k + 1) / ys.length); cordL([lp(-wA, ys[k]), lp(0, (ys[k] + ys[k + 1]) / 2).add(V(0, 0, 1)), lp(wB, ys[k + 1])]); cordL([lp(wA, ys[k]), lp(0, (ys[k] + ys[k + 1]) / 2).add(V(0, 0, 1.8)), lp(-wB, ys[k + 1])]); }
  const bt = lp(0, ys[ys.length - 1] + 2).add(V(0, 0, 2));
  for (const s of [1, -1]) { const loop = []; for (let k = 0; k <= 12; k++) { const a = k / 12 * 2 * PI; loop.push(bt.clone().add(V(s * (11 + 10 * Math.cos(a)), 5 * Math.sin(a), 2 + 2 * Math.cos(a)))); } cordL(loop); cordL([bt, bt.clone().add(V(s * 6, -16, 2)), bt.clone().add(V(s * 9, -30, 1))]); }
  facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.5, 0);
  // the eyelets: small gold rings beside the laces
  S.part('eyelets', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'shin_L' }); i0 = S.T.length;
  for (const y of ys) for (const s of [1, -1]) { const p = lp(s * lerp(10, 8, ys.indexOf(y) / ys.length) * 1.12, y); loft(S, { spine: [p.clone().add(V(0, 0, -1)).toArray(), p.clone().add(V(0, 0, 0.8)).toArray()], radius: [2.1, 1.7], sides: 6, rings: 1, jitter: 0, stagger: false, cap: 'end', skin: () => lsk(p) }); }
  facetUV(S, i0);
}

// ------------------------------------------------------------------ the belts, the buckles, and what hangs from them
function belts(S, P) {
  const zc = RIG.zc;
  P.belt.forEach((Bt, bi) => {
    S.part('belt' + bi, { mat: MAT.leather, grp: 'belt', dens: 2.4, bone: 'hips' }); const i0 = S.T.length, n = 28;
    const Y = (x, dy) => Bt.yc - Bt.tilt * x + dy;
    const ring = (dy, o) => Array.from({ length: n + 1 }, (_, k) => { const a = -PI + (k / n) * 2 * PI, x = (Bt.rx + o) * Math.sin(a); return { p: V(x, Y(x, dy), zc + (Bt.rz + o) * Math.cos(a)), uv: [k / n * 2 * PI * 60, dy], sk: [['hips', 1]] }; });
    const A = ring(Bt.w / 2, 1.5), B = ring(-Bt.w / 2, 1.5), Ai = ring(Bt.w / 2, -1), Bi = ring(-Bt.w / 2, -1);
    for (let k = 0; k < n; k++) { S.quad(A[k], A[k + 1], B[k + 1], B[k], { axis: [0, zc], E: [1, 0.3, 1, 0.3] }); S.quad(A[k], A[k + 1], Ai[k + 1], Ai[k], { out: V(0, 1, 0), E: [0.3, 0, 0.3, 0] }); S.quad(B[k], B[k + 1], Bi[k + 1], Bi[k], { out: V(0, -1, 0), E: [0.3, 0, 0.3, 0] }); }
    if (S.hi) S.subdivide(i0, S.sub, 0.15);
    // square gold buckles and a row of small studs
    S.part('beltGold' + bi, { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'belt' }); const j0 = S.T.length;
    for (const x of Bt.buckles) { const a = Math.asin(clamp(x / (Bt.rx + 2), -1, 1)), c = V(x, Y(x, 0), zc + (Bt.rz + 3) * Math.cos(a)), nn = V(Math.sin(a), 0, Math.cos(a)), t = V(Math.cos(a), -Bt.tilt, -Math.sin(a)).normalize(), up = V().crossVectors(nn, t).normalize();
      const hw = 9, hh = Bt.w * 0.72, fr = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([p, q]) => c.clone().addScaledVector(t, p).addScaledVector(up, q));
      for (let k = 0; k < 4; k++) loft(S, { spine: [fr[k].toArray(), fr[(k + 1) % 4].toArray()], radius: [2, 2], sides: 4, rings: 1, jitter: 0, stagger: false, cap: true, skin: one('belt') });
      loft(S, { spine: [c.clone().addScaledVector(t, -hw).toArray(), c.clone().addScaledVector(t, hw * 0.3).toArray()], radius: [1.2, 1.2], sides: 4, rings: 1, jitter: 0, stagger: false, cap: true, skin: one('belt') }); }
    for (let k = 0; k < 16; k++) { const a = -PI + (k + 0.5) / 16 * 2 * PI, x = (Bt.rx + 1.5) * Math.sin(a); if (Bt.buckles.some(b => Math.abs(b - x) < 16 && Math.cos(a) > 0)) continue; const nn = V(Math.sin(a), 0, Math.cos(a)), c = V(x, Y(x, 0), zc + (Bt.rz + 1.5) * Math.cos(a));
      loft(S, { spine: [c.toArray(), c.clone().addScaledVector(nn, 1.6).toArray()], radius: [1.8, 0.8], sides: 5, rings: 1, jitter: 0, stagger: false, cap: 'end', skin: one('hips') }); }
    facetUV(S, j0); if (S.hi) S.subdivide(j0, S.sub * 0.5, 0);
  });
}
// a block with its edges cut off (Pip's satchel make): eight-sided rings bottom to top
function block(S, at, sk, w, h, d, bev, cx = 0, cy = 0, cz = 0, f = {}, round = 0) {
  const ringAt = (y, k, s = 1) => { const W = w / 2 * s - k, D = d / 2 - k; return [[-W, -D - k], [W, -D - k], [W + k, -D], [W + k, D], [W, D + k], [-W, D + k], [-W - k, D], [-W - k, -D]].map(([x, z]) => ({ p: at(cx + x, cy + y, cz + z), sk: sk() })); };
  const rs = [ringAt(-h / 2, 0, 1 - round), ringAt(-h / 2 + bev + round * h * 0.2, bev, 1 - round * 0.3), ringAt(h / 2 - bev, bev), ringAt(h / 2, 0)], ctr = at(cx, cy, cz);
  for (let r = 0; r < rs.length - 1; r++) for (let k = 0; k < 8; k++) { const k1 = (k + 1) % 8; S.quad(rs[r + 1][k], rs[r + 1][k1], rs[r][k1], rs[r][k], { inside: ctr, E: [0.6, 0.6, 0.6, 0.6], ...f }); }
  const top = { p: at(cx, cy + h / 2, cz), sk: sk() }, bot = { p: at(cx, cy - h / 2, cz), sk: sk() };
  for (let k = 0; k < 8; k++) { const k1 = (k + 1) % 8; S.tri(top, rs[3][k], rs[3][k1], { inside: ctr, ...f }); S.tri(bot, rs[0][k1], rs[0][k], { inside: ctr, ...f }); }
}
function chainLinks(S, a, b, nLinks, bone, r = 3.2) {
  for (let k = 0; k < nLinks; k++) { const p = a.clone().lerp(b, (k + 0.5) / nLinks), sp = []; for (let j = 0; j <= 10; j++) { const t = j / 10 * 2 * PI; sp.push(k % 2 ? [p.x, p.y + r * Math.cos(t), p.z + r * 0.8 * Math.sin(t)] : [p.x + r * 0.8 * Math.sin(t), p.y + r * Math.cos(t), p.z]); }
    loft(S, { spine: sp, radius: [0.95], sides: 4, rings: 10, jitter: 0, stagger: false, cap: false, skin: one(bone), up0: k % 2 ? [1, 0, 0] : [0, 0, 1] }); }
}
// scissors: two gold ring handles and two long steel blades, hanging point down (the witch's small pair, the fox's big shears)
function scissors(S, c, size, bone, yaw = 0) {
  const ax = V(Math.cos(yaw), 0, -Math.sin(yaw)), az = V(Math.sin(yaw), 0, Math.cos(yaw)), at = (x, y, z) => c.clone().addScaledVector(ax, x).add(V(0, y, 0)).addScaledVector(az, z), sk = one(bone);
  S.part('scissors' + bone, { mat: MAT.gold, grp: 'gold', dens: 4, bone }); const i0 = S.T.length;
  for (const s of [1, -1]) { const rc = at(s * size * 0.42, size * 0.55, 0), sp = []; for (let k = 0; k <= 14; k++) { const a = k / 14 * 2 * PI; sp.push(rc.clone().addScaledVector(ax, size * 0.36 * Math.cos(a)).add(V(0, size * 0.44 * Math.sin(a), 0)).toArray()); }
    loft(S, { spine: sp, radius: [size * 0.075], sides: 6, rings: 14, jitter: 0, stagger: false, cap: false, skin: sk, up0: az.toArray() });
    loft(S, { spine: [at(s * size * 0.3, size * 0.15, 0).toArray(), at(0, -size * 0.05, 0).toArray()], radius: [size * 0.07, size * 0.08], sides: 6, rings: 1, jitter: 0, stagger: false, cap: true, skin: sk }); }
  loft(S, { spine: [at(0, -size * 0.05, -1.5).toArray(), at(0, -size * 0.05, 2.5).toArray()], radius: [size * 0.09, size * 0.09], sides: 8, rings: 1, jitter: 0, stagger: false, cap: true, skin: sk });
  facetUV(S, i0);
  S.part('blade' + bone, { mat: MAT.steel, grp: 'steel', dens: 3, bone }); const j0 = S.T.length;
  for (const s of [1, -1]) loft(S, { spine: [at(s * size * 0.06, -size * 0.05, s * 1).toArray(), at(s * size * 0.08, -size * 0.6, s * 1).toArray(), at(0, -size * 1.35, s * 0.6).toArray()], radius: [[size * 0.1, size * 0.03], [size * 0.09, size * 0.03], [0.6, 0.3]], sides: 4, rings: 3, jitter: 0, stagger: false, cap: true, skin: sk, up0: ax.toArray() });
  facetUV(S, j0);
  if (S.hi) S.subdivide(i0, S.sub * 0.5, 0);
}
function witchGear(S, P) {
  const zc = RIG.zc;
  // the pouch on her right hip: a leather bag with a flap, two straps with gold buckles
  { const c = V(-80, 466, 40), ya = -0.95, ax = V(Math.cos(ya), 0, Math.sin(ya)), az = V(-Math.sin(ya), 0, Math.cos(ya)), at = (x, y, z) => c.clone().addScaledVector(ax, x).add(V(0, y, 0)).addScaledVector(az, z), sk = one('pouch');
    S.part('pouch', { mat: MAT.leather, grp: 'pouch', dens: 2.2, bone: 'pouch' }); let i0 = S.T.length;
    block(S, at, sk, 54, 48, 24, 7, 0, 0, 0, {}, 0.15);
    block(S, at, sk, 56, 26, 6, 2, 0, 12, 13, {}, 0.3);
    block(S, at, sk, 9, 30, 3, 1, -14, 4, 16.5); block(S, at, sk, 9, 30, 3, 1, 14, 4, 16.5);
    facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.9, 0.05);
    S.part('pouchGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'pouch' }); i0 = S.T.length;
    for (const x of [-14, 14]) { const z = 19, fr = [[-6, -6], [6, -6], [6, 6], [-6, 6]];
      for (let k = 0; k < 4; k++) { const a = fr[k], b = fr[(k + 1) % 4]; loft(S, { spine: [at(x + a[0], -4 + a[1], z).toArray(), at(x + b[0], -4 + b[1], z).toArray()], radius: [1.5, 1.5], sides: 4, rings: 1, jitter: 0, stagger: false, cap: true, skin: sk }); } }
    facetUV(S, i0); }
  { const c = V(84, 470, 12), ya = 1.25, ax = V(Math.cos(ya), 0, -Math.sin(ya)), az = V(Math.sin(ya), 0, Math.cos(ya)), at = (x, y, z) => c.clone().addScaledVector(ax, x).add(V(0, y, 0)).addScaledVector(az, z), sk = one('belt');
    S.part('pouchL', { mat: MAT.leather, grp: 'pouch', dens: 2.2, bone: 'belt' }); let i0 = S.T.length;
    block(S, at, sk, 36, 38, 18, 5, 0, 0, 0, {}, 0.15); block(S, at, sk, 38, 18, 5, 2, 0, 10, 10, {}, 0.3);
    facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.9, 0.05);
    S.part('pouchLGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'belt' }); i0 = S.T.length;
    { const fr = [[-5, -5], [5, -5], [5, 5], [-5, 5]]; for (let k = 0; k < 4; k++) { const a = fr[k], b = fr[(k + 1) % 4]; loft(S, { spine: [at(a[0], -2 + a[1], 14).toArray(), at(b[0], -2 + b[1], 14).toArray()], radius: [1.3, 1.3], sides: 4, rings: 1, jitter: 0, stagger: false, cap: true, skin: sk }); } }
    facetUV(S, i0); }
  // from the belt at the front: the little gold scissors, the tall brass bell, the needle with its glowing thread
  S.part('gearChain', { mat: MAT.gold, grp: 'gold', dens: 3, bone: 'belt' }); let i0 = S.T.length;
  chainLinks(S, V(-20, 488, 74), V(-20, 470, 76), 3, 'shears'); chainLinks(S, V(-34, 486, 72), V(-38, 432, 72), 7, 'bellBelt');
  if (S.hi) S.subdivide(i0, S.sub * 0.5, 0);
  scissors(S, V(-20, 456, 77), 26, 'shears', 0.1);
  bell(S, V(-38, 428, 72), 9, 'bellBelt', 'long');
  S.part('needle', { mat: MAT.steel, grp: 'steel', dens: 3, bone: 'needle' }); i0 = S.T.length;
  loft(S, { spine: [[-8, 452, 79], [-9, 420, 80], [-10, 392, 80]], radius: [1.8, 1.6, 0.3], sides: 5, rings: 3, jitter: 0, stagger: false, cap: true, skin: one('needle') });
  facetUV(S, i0);
  S.part('thread', { mat: MAT.glow, grp: 'thread', dens: 3, bone: 'needle' }); i0 = S.T.length;
  { const sp = []; for (let k = 0; k <= 14; k++) { const t = k / 14; sp.push([-8 + 6 * Math.sin(t * 3), 450 - t * 60, 81 + 3 * Math.sin(t * 5)]); } loft(S, { spine: sp, radius: [0.9], sides: 4, rings: 14, jitter: 0, stagger: false, cap: true, skin: one('needle') }); }
  facetUV(S, i0);
}
function foxGear(S, P) {
  // the round brass bell at the front of the belt, on a short ring
  S.part('gearChain', { mat: MAT.gold, grp: 'gold', dens: 3, bone: 'belt' }); let i0 = S.T.length;
  chainLinks(S, V(-6, 484, 75), V(-6, 470, 77), 2, 'bellFront');
  chainLinks(S, V(-56, 488, 62), V(-74, 470, 66), 4, 'shearsHip');
  if (S.hi) S.subdivide(i0, S.sub * 0.5, 0);
  { // a bell with a flared mouth, as the fox's art draws it
    const c = V(-6, 456, 78), sk = one('bellFront'); S.part('bellFront', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'bellFront' }); i0 = S.T.length;
    loft(S, { spine: [[c.x, c.y + 13, c.z], [c.x, c.y + 10, c.z], [c.x, c.y + 3, c.z], [c.x, c.y - 6, c.z], [c.x, c.y - 11, c.z], [c.x, c.y - 13, c.z]], radius: [2, 6.5, 8.5, 10.5, 14, 14.5], sides: 12, rings: 6, jitter: 0.02, seed: 7, cap: 'start', up0: [1, 0, 0], skin: sk });
    loft(S, { spine: [[c.x, c.y - 11, c.z], [c.x, c.y - 16, c.z]], radius: [3, 3.4], sides: 8, rings: 1, jitter: 0, stagger: false, cap: true, skin: sk });
    facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.5, 0); }
  scissors(S, V(-80, 440, 66), 46, 'shearsHip', -0.35);
  // the spool on her left hip: wooden ends, a body of glowing gold thread, a leather loop to the belt
  { const c = V(88, 478, 30), sk = one('spool'); S.part('spoolWood', { mat: MAT.wood, grp: 'wood', dens: 3, bone: 'spool' }); i0 = S.T.length;
    for (const [y0, y1] of [[22, 16], [-16, -22]]) loft(S, { spine: [[c.x, c.y + y0, c.z], [c.x, c.y + y1, c.z]], radius: [17, 17], sides: 12, rings: 1, jitter: 0.02, seed: 8, stagger: false, cap: true, up0: [1, 0, 0], skin: sk });
    facetUV(S, i0);
    S.part('spoolThread', { mat: MAT.glow, grp: 'thread', dens: 3, bone: 'spool' }); i0 = S.T.length;
    loft(S, { spine: [[c.x, c.y + 16, c.z], [c.x, c.y, c.z], [c.x, c.y - 16, c.z]], radius: [13, 13.5, 13], sides: 12, rings: 4, jitter: 0.03, seed: 9, cap: false, up0: [1, 0, 0], skin: sk });
    facetUV(S, i0);
    S.part('spoolLoop', { mat: MAT.leather, grp: 'belt', dens: 2.4, bone: 'spool' }); i0 = S.T.length;
    loft(S, { spine: [[c.x - 14, c.y + 26, c.z - 4], [c.x - 12, c.y + 10, c.z - 14], [c.x - 10, c.y - 6, c.z - 14]], radius: [[5, 1.5]], sides: 4, rings: 2, jitter: 0, stagger: false, cap: true, up0: [1, 0, 0], skin: sk });
    facetUV(S, i0); if (S.hi) S.subdivide(i0, S.sub * 0.6, 0); }
}

// ------------------------------------------------------------------ the witch's head: her face (chin, grin, cheeks), the half mask, the mane of curls with its two ear-shaped tufts, the headband
const HEADW = [[700, 24, 9, 12, 8], [705, 20, 22, 28, 14], [713, 16, 29, 36, 22], [723, 13, 33, 41, 30], [735, 11, 36, 43, 38], [750, 10, 38, 42, 44], [766, 8, 38, 41, 46], [784, 6, 36, 37, 46], [800, 4, 31, 30, 42], [813, 2, 22, 20, 31], [822, 2, 9, 8, 12]];
const prof = (T, y) => { let k = 1; while (k < T.length - 1 && T[k][0] < y) k++; const a = T[k - 1], b = T[k], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1), u = t * t * (3 - 2 * t) * 0.5 + t * 0.5; return a.map((v, i) => lerp(v, b[i], u)); };
const FX = 3;   // her face's middle is 3 px to her left of the sheet's centre line (the art)
function mouthY(x) { return 721 + 0.016 * (x - FX) * (x - FX); }
function headSurf(a, y, lift = 0) {
  const [, zc, rx, rzF, rzB] = prof(HEADW, y), c = Math.cos(a), rz = c > 0 ? rzF : rzB;
  let x = rx * Math.sin(a), z = zc + rz * c;
  // the face's features, pushed out along the front: chin, cheeks, the grin's lips and the hollow of the open mouth
  const fr = sst(0.15, 0.7, c), g = (cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - (((y - cy) / sy) ** 2));
  const my = mouthY(x), hw = 17;
  const inMouth = Math.abs(x - FX) < hw ? 1 - ((x - FX) / hw) ** 2 : 0;
  const b = fr * (2.2 * g(FX, 706, 9, 4) + 2.4 * g(FX - 21, 732, 9, 7) + 2.4 * g(FX + 21, 732, 9, 7) + 1.4 * g(FX, 742, 5, 5)
    + 1.8 * inMouth * Math.exp(-(((y - (my + 4.2)) / 1.8) ** 2)) + 1.6 * inMouth * Math.exp(-(((y - (my - 4.6)) / 1.9) ** 2)) - 2.2 * inMouth * Math.exp(-(((y - my) / 1.6) ** 2)));
  const n = V(Math.sin(a) / rx, 0, c / rz).normalize();
  return V(x, y, z).addScaledVector(n, b + lift);
}
function witchHead(S, P) {
  // one grid all round the head, rows dense round the mouth; the facets of lips, teeth and the dark of the mouth marked by where they sit
  S.part('face', { mat: MAT.skin, grp: 'face', dens: 5, bone: 'head' }); let i0 = S.T.length;
  const ys = []; { let y = 699; while (y < 823) { ys.push(y); const step = y > 708 && y < 734 ? 1.4 : y < 760 ? 3 : 5; y += step; } ys.push(823); }
  const NA = 44, as = Array.from({ length: NA + 1 }, (_, i) => { const t = i / NA * 2 - 1; return Math.sign(t) * Math.abs(t) ** 1.25 * PI; });
  const G = ys.map(y => as.map(a => ({ p: headSurf(a, y), uv: [a * 40, y], sk: [['head', 1]] })));
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < NA; i++) {
    const a = G[j + 1][i], b = G[j + 1][i + 1], c = G[j][i + 1], d = G[j][i], mid = V().add(a.p).add(c.p).multiplyScalar(0.5), cx = mid.x - FX;
    const my = mouthY(mid.x), hw = 17, inside = Math.abs(cx) < hw && mid.z > 30;
    const ul = inside && mid.y >= my + 1.2 && mid.y < my + 1.2 + 4.2 * Math.sqrt(1 - (cx / hw) ** 2) + 0.3;
    const ll = inside && mid.y < my - 2.4 && mid.y > my - 2.4 - 4.4 * Math.sqrt(1 - (cx / hw) ** 2);
    const teeth = inside && mid.y >= my - 0.4 && mid.y < my + 1.2 && Math.abs(cx) < hw * 0.82;
    const dark = inside && !teeth && mid.y >= my - 2.4 && mid.y < my + 1.2;
    const grp = ul || ll ? 'lip' : teeth ? 'teeth' : dark ? 'mouth' : 'face';
    S.quad(a, b, c, d, { out: V(mid.x, 0, mid.z - 10), mat: ul || ll ? MAT.lip : teeth || dark ? MAT.eye : MAT.skin, grp, E: [0.1, 0.1, 0.1, 0.1], diag: 0.06 }, (i + j) % 2 === 1);
  }
  // close the top and the bottom
  for (const [row, yy, fl] of [[0, 699, true], [ys.length - 1, 824, false]]) { const c = { p: V(FX * 0.3, yy, fl ? 18 : 3), uv: [0, yy], sk: [['head', 1]] };
    for (let i = 0; i < NA; i++) S.tri(c, G[row][i], G[row][i + 1], { out: V(0, fl ? -1 : 1, 0), grp: 'face', mat: MAT.skin }); }
  if (S.hi) S.subdivide(i0, S.sub * 0.45, 0.04);
  // the half mask: a shell standing off the face, from the nose to the brow with two pointed ears, its fox snout over her nose; painted from the art
  S.part('mask', { mat: MAT.mask, grp: 'mask', dens: 5, bone: 'mask' }); i0 = S.T.length;
  const OUT = [[FX, 735], [-6, 737], [-18, 741], [-30, 746], [-38, 752], [-39, 764], [-36, 772], [-36, 796], [-26, 788], [-14, 778], [FX, 775], [20, 778], [32, 788], [43, 796], [44, 772], [46, 764], [45, 752], [37, 746], [25, 741], [13, 737]];
  const inside = (x, y) => { let c = false; for (let i = 0, j = OUT.length - 1; i < OUT.length; j = i++) { const [xi, yi] = OUT[i], [xj, yj] = OUT[j]; if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c; } return c; };
  const snout = (x, y) => 7 * Math.exp(-(((x - FX) / 7) ** 2)) * sst(733, 742, y) * (1 - sst(748, 760, y));
  const MY = Array.from({ length: 45 }, (_, j) => 733 + j * 1.5), MA = Array.from({ length: 49 }, (_, i) => lerp(-1.32, 1.32, i / 48));
  const MG = MY.map(y => MA.map(a => { const p = headSurf(a, Math.min(y, 790), 3.6 + 0.12 * pos(y - 772)); if (y > 772) p.y = y; p.z += snout(p.x, y); return { p, uv: [p.x, y], sk: [['mask', 1]] }; }));
  const keep = []; for (let j = 0; j < MY.length - 1; j++) for (let i = 0; i < MA.length - 1; i++) { const a = MG[j + 1][i], b = MG[j + 1][i + 1], c = MG[j][i + 1], d = MG[j][i], m = V().add(a.p).add(c.p).multiplyScalar(0.5);
    if (!inside(m.x, m.y)) continue; S.quad(a, b, c, d, { out: V(m.x, 0, m.z - 10), E: [0.15, 0.15, 0.15, 0.15], diag: 0.1 }, (i + j) % 2 === 1); keep.push([i, j]); }
  // its rim: a thin wall round the outline, back toward the face
  { const has = new Set(keep.map(([i, j]) => i + ',' + j)), sk = [['mask', 1]];
    for (const [i, j] of keep) for (const [di, dj, e0, e1] of [[-1, 0, [i, j], [i, j + 1]], [1, 0, [i + 1, j + 1], [i + 1, j]], [0, -1, [i + 1, j], [i, j]], [0, 1, [i, j + 1], [i + 1, j + 1]]]) {
      if (has.has((i + di) + ',' + (j + dj))) continue; const p = MG[e0[1]][e0[0]].p, q = MG[e1[1]][e1[0]].p, n = V(p.x, 0, p.z - 10).normalize();
      S.quad({ p, sk }, { p: q, sk }, { p: q.clone().addScaledVector(n, -2.6), sk }, { p: p.clone().addScaledVector(n, -2.6), sk }, { out: V(di, dj, 0), E: [0.6, 0.2, 0.2, 0.2] }); } }
  facetUV(S, i0);
  // the art's paint on the mask (the portrait and the turnaround): cream, red inside the ears, a red flame on the brow,
  // red strokes out under the eyes, dark eye holes (her eyes show through) and a dark nose tip
  const ell = (x, y, cx, cy, rx, ry, rot = 0) => { const dx = x - cx, dy = y - cy, c = Math.cos(rot), s_ = Math.sin(rot), u = dx * c + dy * s_, v = -dx * s_ + dy * c; return (u / rx) ** 2 + (v / ry) ** 2 < 1; };
  const maskPaint = (x, y) => {
    for (const sd of [-1, 1]) { const ex = FX + sd * 19;
      if (ell(x, y, ex, 755, 12, 4.4, sd * 0.2)) return 'maskEye';
      if (ell(x, y, FX + sd * 31, 749, 8, 1.6, sd * 0.25) || ell(x, y, FX + sd * 30, 745.5, 6, 1.3, sd * 0.3)) return 'maskRed';
      if (y > 780 && ell(x, y, FX + sd * (sd < 0 ? 29 : 34), 787, 5, 9, -sd * 0.25)) return 'maskRed'; }
    if (ell(x, y, FX, 768, 2.6, 7) || ell(x, y, FX - 5, 765, 2, 5.5, 0.5) || ell(x, y, FX + 5, 765, 2, 5.5, -0.5) || ell(x, y, FX - 9, 763, 1.6, 4, 0.9) || ell(x, y, FX + 9, 763, 1.6, 4, -0.9)) return 'maskRed';
    if (y < 740 && Math.abs(x - FX) < 4.5) return 'maskDark';
    return 'mask'; };
  for (let i = i0; i < S.T.length; i++) { const t = S.T[i], m = V().add(t.v[0].p).add(t.v[1].p).add(t.v[2].p).multiplyScalar(1 / 3); t.f.grp = maskPaint(m.x, m.y); if (t.f.grp === 'maskEye') t.f.mat = MAT.eye; }
  if (S.hi) S.subdivide(i0, S.sub * 0.4, 0.02);
  // the headband: a teal strap from the mask's sides round the back, a gold buckle at the back
  S.part('headband', { mat: MAT.leather, grp: 'headband', dens: 3, bone: 'head' }); i0 = S.T.length;
  { const n = 24, sk = [['head', 1]], ring = (dy, out) => Array.from({ length: n + 1 }, (_, k) => { const a = lerp(1.25, 2 * PI - 1.25, k / n), y = 750 + dy - 4 * Math.cos(a); const w = sst(1.5, 2.3, Math.min(a, 2 * PI - a)), p = headSurf(a, y, out), q = V(66 * Math.sin(a), y, -22 + (78 + out) * Math.cos(a)); p.lerp(q, w); if (Math.cos(a) < 0) { p.x = Math.sign(p.x) * Math.max(Math.abs(p.x), Math.abs(q.x) * w); p.z = Math.min(p.z, q.z); } return { p, uv: [k * 10, dy], sk }; });
    const A = ring(5, 3.5), B = ring(-5, 3.5), Ai = ring(5, 1.5), Bi = ring(-5, 1.5);
    for (let k = 0; k < n; k++) { S.quad(A[k], A[k + 1], B[k + 1], B[k], { axis: [0, 8], E: [1, 0.2, 1, 0.2] }); S.quad(A[k], A[k + 1], Ai[k + 1], Ai[k], { out: V(0, 1, 0), E: [0.3, 0, 0.3, 0] }); S.quad(B[k], B[k + 1], Bi[k + 1], Bi[k], { out: V(0, -1, 0), E: [0.3, 0, 0.3, 0] }); } }
  if (S.hi) S.subdivide(i0, S.sub * 0.6, 0.05);
  S.part('headbandGold', { mat: MAT.gold, grp: 'gold', dens: 4, bone: 'head' }); i0 = S.T.length;
  { const c = V(0, 754, -22 - 78 - 6), fr = [[-7, -6], [7, -6], [7, 6], [-7, 6]].map(([x, y]) => V(c.x + x, c.y + y, c.z));
    for (let k = 0; k < 4; k++) loft(S, { spine: [fr[k].toArray(), fr[(k + 1) % 4].toArray()], radius: [1.6, 1.6], sides: 4, rings: 1, jitter: 0, stagger: false, cap: true, skin: one('head') }); }
  facetUV(S, i0);
}
// one lock of hair: a chunky tube down a zigzag spine, its sections fat and thin by turns (Io's), with an optional curl at its end
function lock(S, a, b, o = {}) {
  const r = o.r || 12, amp = o.amp ?? 7, out = (o.out ? V(...o.out) : V(a[0] + b[0], 0, a[2] + b[2] + 30)).normalize(), A = V(...a), Bv = V(...b), dir = V().subVectors(Bv, A), len = dir.length(); dir.normalize();
  const lat = V().crossVectors(dir, out).normalize(), n = Math.max(3, Math.round(len / (o.step || 22)));
  const sp = [], rad = [];
  for (let k = 0; k <= n; k++) { const t = k / n, p = A.clone().lerp(Bv, t);
    if (o.bow) p.addScaledVector(out, o.bow * Math.sin(t * PI));
    if (k > 0 && k < n) p.addScaledVector(lat, amp * (k % 2 ? 1 : -1) * (0.6 + 0.4 * t));
    sp.push(p.toArray()); rad.push(k === n ? (o.curl ? r * 0.35 : 1.2) : r * (k % 2 ? 1 : 0.74) * (1 - 0.4 * t) * (k === 0 ? 0.85 : 1)); }
  if (o.curl) { // the end curls round: a spiral of shrinking turns
    const end = Bv.clone(), c = end.clone().addScaledVector(lat, o.curl), R = o.curl, a0 = Math.atan2(0, -1);
    for (let k = 1; k <= 7; k++) { const t = k / 7, ang = PI + t * 1.6 * PI * (o.cw ? -1 : 1), rr = R * (1 - 0.55 * t); sp.push(c.clone().addScaledVector(lat, rr * Math.cos(ang)).addScaledVector(dir, rr * Math.sin(ang)).toArray()); rad.push(Math.max(1, r * 0.35 * (1 - 0.8 * t))); } }
  loft(S, { spine: sp, radius: rad.map(x => [x * 0.72, x * 1.2]), sides: 6, rings: Math.min(S.hi ? 40 : 26, (sp.length - 1) * (S.hi ? 3 : 2)), jitter: 0.12, seed: o.seed || 90, cap: true, up0: out.toArray(), twist: 0.25, skin: o.skin, f: { e: [0.6, 0.6, 0.6] } });
}
function witchHair(S, P, side) {
  // her left side's locks (mirrored for her right): over the crown, round the side and past the ear, down the back; curls springing out
  const back = y => mixSk([[[['head', 1]], 1 - sst(760, 700, y)], [[['hairBack', 1]], sst(760, 700, y) * (1 - sst(700, 660, y))], [[['hairBack2', 1]], sst(700, 660, y)]]);
  const sideS = y => mixSk([[[['head', 1]], 1 - sst(780, 720, y)], [[['hair_L', 1]], sst(780, 720, y)]]);
  const L = [
    // the sides: locks framing the face, past the mask's ends, the ends curling
    [[44, 812, 10], [64, 744, 16], 11, 's', 8], [[52, 806, -10], [74, 736, -8], 12, 's', 9], [[46, 796, -30], [78, 724, -34], 12, 's', 9],
    [[40, 770, 14], [58, 706, 14], 9, 's', 7], [[48, 780, -14], [66, 700, -18], 9, 's', 7],
    // the back: a big round mass of curls behind the crown, down to the nape
    [[14, 826, -40], [22, 716, -96], 18, 'b', 10], [[38, 816, -40], [60, 722, -86], 17, 'b', 10], [[50, 800, -30], [76, 730, -70], 14, 'b', 9],
    [[4, 806, -60], [6, 700, -100], 18, 'b', 9], [[28, 796, -60], [44, 700, -90], 15, 'b', 8],
  ];
  S.part('hairSide', { mat: MAT.hair, grp: 'hair', dens: 1.3, bone: 'hair_L' }); const i0 = S.T.length;
  L.forEach(([a, b, r, k, curl], i) => lock(S, a, b, { r, amp: k === 'b' ? 9 : 7, bow: k === 'b' ? 10 : 6, step: 20, seed: 90 + i, curl, cw: i % 2 === 0, out: k === 'b' ? [0.3, 0, -1] : [1, 0.2, 0.3],
    skin: t => { const y = lerp(a[1], b[1], t); return k === 'b' ? back(y) : sideS(y); } }));
  if (S.hi) S.subdivide(i0, S.sub * 1.0, 0.4);
}
function witchHairCentre(S, P) {
  // the cap of hair over the skull, a fringe falling on the mask's brow, and the two ear-shaped tufts
  S.part('hairCap', { mat: MAT.hair, grp: 'hair', dens: 1.6, bone: 'head' }); let i0 = S.T.length;
  loft(S, { spine: [[FX, 846, -16], [FX, 840, -16], [FX, 828, -18], [FX, 810, -22], [FX, 788, -26], [FX, 766, -32], [FX, 746, -36], [FX, 730, -36]], radius: [[4, 4], [30, 32], [46, 50], [54, 58], [56, 58], [54, 56], [44, 46], [16, 18]], sides: 16, rings: 10, jitter: 0.12, seed: 81, cap: true, up0: [1, 0, 0], skin: one('head') });
  { const seen = new Set(); for (let i = i0; i < S.T.length; i++) for (const v of S.T[i].v) { if (seen.has(v.p)) continue; seen.add(v.p); const y = v.p.y; if (y < 772 || y > 824) continue;
      const zc_ = prof(HEADW, y)[1], a = Math.atan2(v.p.x, v.p.z - zc_), hp = headSurf(a, y, y < 800 ? 2.4 : 5); if (Math.cos(a) < -0.2) continue;
      if (Math.hypot(v.p.x, v.p.z - zc_) < Math.hypot(hp.x, hp.z - zc_)) { v.p.x = hp.x; v.p.z = hp.z; } } }
  if (S.hi) S.subdivide(i0, S.sub * 1.1, 0.4);
  S.part('hairLocks', { mat: MAT.hair, grp: 'hair', dens: 1.3, bone: 'head' }); i0 = S.T.length;
  // the fringe: short locks over the brow, to her right and left
  for (const [a, b, r, i] of [[[FX - 2, 836, 10], [FX - 20, 798, 40], 11, 0], [[FX + 6, 836, 8], [FX + 18, 800, 40], 10, 1], [[FX, 838, 4], [FX, 790, 44], 10, 2], [[FX - 12, 834, 0], [FX - 44, 800, 30], 10, 3], [[FX + 14, 834, 0], [FX + 48, 802, 28], 10, 4], [[FX - 6, 838, 2], [FX - 10, 786, 44], 9, 5], [[FX + 8, 838, 2], [FX + 10, 786, 44], 9, 6]])
    lock(S, a, b, { r, amp: 4, bow: 6, step: 16, seed: 120 + i, out: [0, 0.4, 1], skin: () => [['head', 1]] });
  for (let k = 0; k < 11; k++) { const th = lerp(-2.7, 2.7, k / 10) + (k % 2 ? 0.12 : -0.12), up = k % 2 ? 2 : 0;
    if (Math.abs(th) < 0.6) continue;
    lock(S, [FX + 12 * Math.sin(th), 844 - up, -18 + 12 * Math.cos(th)], [FX + 60 * Math.sin(th), 790 - 8 * (k % 3), -28 + 66 * Math.cos(th)], { r: 13, amp: 6, bow: 10, step: 16, seed: 200 + k, curl: 7, cw: k % 2 === 0,
      out: [Math.sin(th), 0.8, Math.cos(th)], skin: () => [['head', 1]] }); }
  // the ear-shaped tufts on top (her art's "ears" are hair): faceted pyramids, hair coloured
  for (const s of [1, -1]) { const base = V(FX + s * 42, 802, -4), tip = V(FX + s * 46, 842, -6), es = t => mixSk([[[['ear_' + (s > 0 ? 'L' : 'R'), 1]], 1 - sst(0.4, 0.7, t)], [[['earTip_' + (s > 0 ? 'L' : 'R'), 1]], sst(0.4, 0.7, t)]]);
    S.part('hairEar', { mat: MAT.hair, grp: 'hairEar', dens: 2, bone: 'ear_' + (s > 0 ? 'L' : 'R') }); const j0 = S.T.length;
    loft(S, { spine: [base.clone().add(V(0, -14, 0)).toArray(), base.toArray(), base.clone().lerp(tip, 0.45).toArray(), base.clone().lerp(tip, 0.8).toArray(), tip.toArray()], radius: [[18, 14], [20, 15], [14, 11], [7, 6], [1, 1]], sides: 5, rings: 4, jitter: 0.08, seed: 140 + s, cap: 'end', up0: [1, 0, 0.3], skin: es });
    facetUV(S, j0); }
  if (S.hi) S.subdivide(i0, S.sub * 1.0, 0.4);
}

// ------------------------------------------------------------------ the fox's head (Pip's make, her own numbers): skull and long muzzle, almond eyes, brows, nose and smile, the ears; fur painted from the art
function ray(tris, o, d) {
  let best = null, bt = 1e9; const e1 = V(), e2 = V(), pv = V(), tv = V(), qv = V();
  for (const [A, B, C] of tris) {
    e1.subVectors(B, A); e2.subVectors(C, A); pv.crossVectors(d, e2); const det = e1.dot(pv); if (Math.abs(det) < 1e-9) continue;
    const inv = 1 / det; tv.subVectors(o, A); const u = tv.dot(pv) * inv; if (u < 0 || u > 1) continue; qv.crossVectors(tv, e1); const v = d.dot(qv) * inv; if (v < 0 || u + v > 1) continue;
    const t = e2.dot(qv) * inv; if (t > 0 && t < bt) { bt = t; best = { p: o.clone().addScaledVector(d, t), n: triN(A, B, C).normalize() }; }
  }
  if (best && best.n.dot(d) > 0) best.n.negate(); return best;
}
function paintFur(S, i0, allow = [1, 2], o = {}) {
  const names = { 1: 'fur', 2: 'furWhite', 3: 'furDark' };
  for (let i = i0; i < S.T.length; i++) { const t = S.T[i], [a, b, c] = t.v.map(v => v.p), ctr = V().add(a).add(b).add(c).multiplyScalar(1 / 3), N = triN(a, b, c).normalize();
    // her right side is read from her left in the front and back views (the face is drawn nearly symmetric)
    const cc = ctr.clone(); if (o.sym) cc.x = Math.abs(cc.x);
    let lab = o.rule ? o.rule(ctr, N) : null; if (lab == null) { lab = labelAt(1, cc, N, 2); if (!allow.includes(lab)) lab = allow[0]; }
    t.f.grp = names[lab]; }
}
function spike(S, at, dir, len, w, n, f = {}, sk) {
  const D = V(...dir).normalize(); let N = (n ? V(...n) : D.clone()).normalize(); if (Math.abs(N.dot(D)) > 0.8) N = Math.abs(D.z) > 0.8 ? V(0, 1, 0) : V(0, 0.15, 1).normalize();
  const side = V().crossVectors(D, N).normalize(), up = V().crossVectors(side, D).normalize(), c = V(...at), apex = c.clone().addScaledVector(D, len);
  const s = sk || one('head'), q = p => ({ p, sk: s() });
  const b0 = q(c.clone().addScaledVector(side, w).addScaledVector(up, w * 0.25)), b1 = q(c.clone().addScaledVector(side, -w).addScaledVector(up, w * 0.25)), b2 = q(c.clone().addScaledVector(up, -w * 0.7).addScaledVector(D, -w * 0.2));
  const ap = q(apex), ins = c.clone().addScaledVector(D, len * 0.25);
  S.tri(b0, b1, ap, { inside: ins, ...f }); S.tri(b1, b2, ap, { inside: ins, ...f }); S.tri(b2, b0, ap, { inside: ins, ...f });
}
const FOXH = { skull: [[692, 6, 22, 22], [700, 4, 36, 34], [712, 3, 46, 42], [728, 1, 52, 48], [746, 0, 53, 53], [764, -2, 50, 52], [780, -4, 44, 46], [794, -6, 32, 33], [802, -6, 14, 16], [805, -6, 3, 4]],
  muzzle: [[0, 722, 24, 26, 20], [0, 721, 42, 22, 17], [0, 720, 58, 16, 13], [0, 719, 70, 10, 9.5], [0, 718.5, 78, 5, 6]],
  eye: { x: 26, y: 750, r: 9, rx: 13, iris: 7.6, pupil: 4.2, pupilW: 0.75, top: 0.8, bot: 0.95, tilt: 0.22 },
  ear: { base: [36, 790, -4], tip: [48, 852, -8], w: 25, d: 10 } };
function foxHeadCore(S, P) {
  S.part('skull', { mat: MAT.fur, grp: 'fur', dens: 2.6, bone: 'head' }); const i0 = S.T.length;
  const K = FOXH.skull;
  loft(S, { spine: K.map(k => [0, k[0], k[1]]), radius: K.map(k => [k[2], k[3]]), sides: 14, rings: 11, jitter: 0.06, seed: 301, cap: 'end', up0: [1, 0, 0], skin: t => t < 0.12 ? mixSk([[[['neck', 1]], 0.5], [[['head', 1]], 0.5]]) : [['head', 1]] });
  S.part('muzzle', { mat: MAT.fur, grp: 'furWhite', dens: 3, bone: 'head' }); const muz0 = S.T.length;
  const M = FOXH.muzzle;
  loft(S, { spine: M.map(m => [m[0], m[1], m[2]]), radius: M.map(m => [m[3], m[4]]), sides: 10, rings: 8, jitter: 0.04, seed: 303, cap: 'end', up0: [1, 0, 0], skin: one('head') });
  S.part('jaw', { mat: MAT.fur, grp: 'furWhite', dens: 3, bone: 'head' });
  loft(S, { spine: [[0, 706, 14], [0, 704, 34], [0, 705, 50], [0, 708, 60]], radius: [[24, 11], [20, 10], [13, 7.5], [6, 4.5]], sides: 10, rings: 6, jitter: 0.04, seed: 305, cap: 'end', up0: [1, 0, 0], skin: one('head') });
  const core = snap(S.T.slice(i0));
  // the art: orange above the eyes and on the bridge of the muzzle, cream on the cheeks and jaw and under the muzzle
  paintFur(S, i0, [1, 2], { sym: true, rule: (c, n) => (c.y > 770 ? 1 : c.y < 728 && c.z > 6 && n.z > 0.1 ? 2 : null) });
  for (let i = muz0; i < S.T.length; i++) { const t = S.T[i], [a, b, c] = t.v.map(v => v.p), n = triN(a, b, c).normalize(), y = (a.y + b.y + c.y) / 3;
    t.f.grp = n.y > 0.45 && y > 721 && Math.abs((a.x + b.x + c.x) / 3) < 10 ? 'fur' : 'furWhite'; }
  if (S.hi) S.subdivide(i0, S.sub * 0.8, 0.2);
  return core;
}
function foxHeadLeft(S, P, core) {
  const E = FOXH.eye, hitF = (x, y) => ray(core, V(x, y, 400), V(0, 0, -1)), hs = one('head');
  const h0 = hitF(E.x, E.y), C = h0.p, nE = h0.n.clone().multiplyScalar(0.3).add(V(0.3, 0.05, 1).normalize().multiplyScalar(0.7)).normalize();
  const ax = V().crossVectors(V(0, 1, 0), nE).normalize(), ay = V().crossVectors(nE, ax).normalize();
  const dome = (u, v, lift) => { const q = C.clone().addScaledVector(ax, u).addScaledVector(ay, v);
    const h = ray(core, q.clone().addScaledVector(nE, 40), nE.clone().negate()) || ray(core, V(q.x, q.y, 400), V(0, 0, -1));
    return (h ? h.p : q).addScaledVector(nE, 1.6 + lift); };
  const TILT = E.tilt, edge = (u) => { const x = u / E.rx, out = Math.max(0, x), inn = Math.max(0, -x), s = Math.sqrt(Math.max(0, 1 - x * x));
    return { top: E.r * E.top * (1 - 0.5 * out * out) * (1 - 0.15 * inn * inn) * s + TILT * u, bot: -E.r * E.bot * (1 - 0.3 * out * out) * s + TILT * u }; };
  const keep = (u, v, m) => { u = Math.max(-E.rx + m, Math.min(E.rx - m, u)); const e = edge(u); return [u, Math.max(e.bot + m, Math.min(e.top - m, v))]; };
  const at = (part, cu, cv, rx, ry, a, f) => { if (part === 'eyeWhite') { const U = rx * Math.cos(a), e = edge(U); return [f * U, f * (Math.sin(a) >= 0 ? e.top : e.bot)]; }
    return keep(cu + rx * f * Math.cos(a), cv + ry * f * Math.sin(a), part === 'iris' ? 0.5 : 1.0); };
  const disc = (part, grp, cu, cv, rx, ry, lift, n = 18, dens = 8) => { S.part(part, { mat: MAT.eye, grp, dens, bone: 'head' }); const i0 = S.T.length;
    const M = 4, c0 = part === 'eyeWhite' ? [0, 0] : keep(cu, cv, 0.5), c = { p: dome(c0[0], c0[1], lift + 0.12), sk: hs() };
    const rings = Array.from({ length: M }, (_, m) => Array.from({ length: n }, (_, k) => { const a = k / n * 2 * PI, f = (m + 1) / M, [u, v] = at(part, cu, cv, rx, ry, a, f); return { p: dome(u, v, lift + 0.12 * (1 - f)), sk: hs() }; }));
    for (let k = 0; k < n; k++) S.tri(c, rings[0][k], rings[0][(k + 1) % n], { out: nE, e: [0, 0, 0] });
    for (let m = 1; m < M; m++) for (let k = 0; k < n; k++) { const k1 = (k + 1) % n; S.quad(rings[m - 1][k], rings[m][k], rings[m][k1], rings[m - 1][k1], { out: nE, E: [0, 0, 0, 0] }); }
    facetUV(S, i0, 1); return i0; };
  const i0 = S.T.length;
  disc('eyeWhite', 'eyeWhite', 0, 0, E.rx, E.r, 0, 22);
  disc('iris', 'iris', -1.2, -0.8, E.iris, E.iris * 1.05, 0.4, 18);
  disc('pupil', 'pupil', -1.4, -0.6, E.pupil * E.pupilW, E.pupil * 1.25, 0.75, 12);
  disc('eyeHi', 'eyeHi', 1.2, 2.2, 1.6, 1.7, 1.1, 10);
  // the upper lid with its lashes: a dark arc along the top, thick and swept up at the outer corner
  S.part('lid', { mat: MAT.eye, grp: 'pupil', dens: 6, bone: 'head' }); let j0 = S.T.length;
  { const n = 14, A0 = -0.05 * PI, A1 = 1.02 * PI, pts = [];
    for (let k = 0; k <= n; k++) { const a = lerp(A0, A1, k / n), th = 1.2 + 2.0 * Math.max(0, Math.cos(a)) ** 2;
      const u = E.rx * Math.cos(a), t = edge(u).top; pts.push([{ p: dome((E.rx + th * 0.9) * Math.cos(a) + (Math.cos(a) > 0.8 ? 2 : 0), t + th + (Math.cos(a) > 0.85 ? 2.2 : 0), 1.4), sk: hs() }, { p: dome((E.rx - 1) * Math.cos(a), t - 1.1, 1.4), sk: hs() }]); }
    for (let k = 0; k < n; k++) S.quad(pts[k][0], pts[k + 1][0], pts[k + 1][1], pts[k][1], { out: nE, E: [0, 0, 0, 0] }); facetUV(S, j0, 1); }
  if (S.hi) S.subdivide(i0, S.sub * 0.35, 0);
  // the brow: a dark wedge above the eye
  S.part('brow', { mat: MAT.fur, grp: 'brow', dens: 5, bone: 'head' }); j0 = S.T.length;
  { const B = [[10, 765, 2.2], [20, 768, 3.2], [31, 770, 3.4], [41, 769, 2.4], [48, 766, 1.2]].map(([x, y, r]) => { const h = hitF(x, y); return { p: h.p.clone().addScaledVector(h.n, 1.2), r, n: h.n }; });
    loft(S, { spine: B.map(b => b.p.toArray()), radius: B.map(b => [b.r * 1.2, b.r * 0.5]), sides: 6, rings: 8, jitter: 0.05, seed: 311, cap: true, up0: [0, 1, 0.3], skin: hs }); facetUV(S, j0); }
  if (S.hi) S.subdivide(j0, S.sub * 0.5, 0.1);
  // the smile: a dark line along the muzzle's side, its end turned up into the cheek
  S.part('mouth', { mat: MAT.eye, grp: 'mouth', dens: 6, bone: 'head' }); j0 = S.T.length;
  { const pts = [[0.5, 709], [6, 707], [13, 706.5], [20, 708], [26, 711.5], [30, 715.5]].map(([x, y]) => { const h = hitF(x, y) || hitF(x * 0.9, y + 1); return h.p.clone().addScaledVector(h.n, 0.7); });
    loft(S, { spine: pts.map(p => p.toArray()), radius: [0.8, 1.1, 1.2, 1.2, 1.0, 0.5], sides: 5, rings: 10, jitter: 0, stagger: false, cap: true, up0: [0, 0, 1], skin: hs }); facetUV(S, j0, 1); }
  if (S.hi) S.subdivide(j0, S.sub * 0.4, 0);
  // the cheek ruff: cream blades out to the side under the eye (the art's front view)
  S.part('ruff', { mat: MAT.fur, grp: 'furWhite', dens: 2.6, bone: 'head' }); j0 = S.T.length;
  const onSide = (y, z) => ray(core, V(300, y, z), V(-1, 0, 0));
  for (const [y, z, dir, len, w] of [[722, 18, [0.96, -0.25, 0.1], 20, 13], [732, 10, [0.98, 0.05, -0.1], 18, 12], [714, 10, [0.85, -0.5, 0], 14, 10]]) {
    const h = onSide(y, z); if (!h) continue; spike(S, h.p.clone().addScaledVector(h.n, -3).toArray(), dir, len + 3, w, h.n.toArray(), {}, hs); }
  facetUV(S, j0);
  if (S.hi) S.subdivide(j0, S.sub * 0.8, 0.12);
  // the ear: a tall blade, orange behind with a dark tip and rim, cream inside with white tufts (Pip's ear, slimmer)
  const R = FOXH.ear, base = V(...R.base), tip = V(...R.tip), face = V(0.35, 0, 1).normalize(), lat = V(1, 0, -0.35).normalize();
  const es = t => mixSk([[[['ear_L', 1]], 1 - sst(0.35, 0.65, t)], [[['earTip_L', 1]], sst(0.35, 0.65, t)]]);
  S.part('ear', { mat: MAT.fur, grp: 'fur', dens: 2.6, bone: 'ear_L' }); j0 = S.T.length;
  const sp = [0, 0.3, 0.6, 0.85, 1].map(t => base.clone().lerp(tip, t).addScaledVector(face, -3 * Math.sin(t * PI)).toArray());
  loft(S, { spine: [base.clone().addScaledVector(tip.clone().sub(base).normalize(), -12).toArray(), ...sp], radius: [[R.w * 0.9, R.d], [R.w, R.d], [R.w * 0.78, R.d * 0.85], [R.w * 0.48, R.d * 0.6], [R.w * 0.2, R.d * 0.3], [1, 0.8]], sides: 6, rings: 8, jitter: 0.05, seed: 321, cap: 'end', up0: lat.toArray(), skin: es });
  paintFur(S, j0, [1, 3], { rule: (c, n) => { const t = (c.y - base.y) / (tip.y - base.y); if (t > 0.72) return 3; return n.z > 0.1 && Math.abs(n.x) < 0.8 ? 3 : 1; } });
  S.part('earIn', { mat: MAT.fur, grp: 'earIn', dens: 3, bone: 'ear_L' }); let k0 = S.T.length;
  { const wAt = t => t < 0.3 ? 1 : t < 0.6 ? lerp(1, 0.78, (t - 0.3) / 0.3) : t < 0.85 ? lerp(0.78, 0.48, (t - 0.6) / 0.25) : lerp(0.48, 0.2, (t - 0.85) / 0.15);
    const q = (t, s) => { const k = s * 0.5, p = base.clone().lerp(tip, t).addScaledVector(face, -3 * Math.sin(t * PI)).addScaledVector(lat, k * R.w * wAt(t)).addScaledVector(face, R.d * wAt(t) * Math.sqrt(Math.max(0, 1 - k * k)) * (t < 0.3 ? lerp(0.9, 1, t / 0.3) : 1) + 1.1); return { p, sk: es(t) }; };
    const rows = [0.02, 0.2, 0.38, 0.54, 0.66]; const G = rows.map(t => [-1, -0.5, 0, 0.5, 1].map(s => q(t, s)));
    for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < 4; k++) S.quad(G[i + 1][k], G[i + 1][k + 1], G[i][k + 1], G[i][k], { out: face, E: [0.4, 0.4, 0.4, 0.4] }, (i + k) % 2 === 1);
    const tp = q(0.74, 0); for (let k = 0; k < 4; k++) S.tri(G[rows.length - 1][k], G[rows.length - 1][k + 1], tp, { out: face }); }
  facetUV(S, k0);
  S.part('earTuft', { mat: MAT.fur, grp: 'furWhite', dens: 3, bone: 'ear_L' }); k0 = S.T.length;
  for (const [t, s, a, len, w] of [[0.04, 0.5, 0.15, 24, 9], [0.12, 0.15, -0.25, 24, 9], [0.02, -0.3, -0.6, 18, 8], [0.2, 0.5, 0.35, 16, 7]]) {
    const up = tip.clone().sub(base).normalize(), dir = up.clone().multiplyScalar(Math.cos(a)).addScaledVector(lat, Math.sin(a)).addScaledVector(face, 0.25);
    const p = base.clone().lerp(tip, t).addScaledVector(lat, s * R.w * (1 - t) * 0.7).addScaledVector(face, R.d * 0.75 + 2); spike(S, p.toArray(), dir.toArray(), len, w, face.toArray(), {}, () => es(t)); }
  facetUV(S, k0);
  if (S.hi) S.subdivide(j0, S.sub * 0.7, 0.06);
}
function foxHeadTop(S, P, core) {
  const hs = one('head');
  S.part('nose', { mat: MAT.eye, grp: 'nose', dens: 5, bone: 'head' }); const n0 = S.T.length;
  const tipZ = FOXH.muzzle[FOXH.muzzle.length - 1][2];
  loft(S, { spine: [[-8, 717, tipZ - 3], [-4.5, 718.5, tipZ], [0, 719, tipZ + 2], [4.5, 718.5, tipZ], [8, 717, tipZ - 3]], radius: [[2.2, 2.2], [4.6, 4.6], [5.4, 5.4], [4.6, 4.6], [2.2, 2.2]], sides: 7, rings: 6, jitter: 0.05, seed: 331, cap: true, up0: [0, 1, 0], skin: hs });
  facetUV(S, n0); if (S.hi) S.subdivide(n0, S.sub * 0.4, 0.05);
  S.part('philtrum', { mat: MAT.eye, grp: 'mouth', dens: 6, bone: 'head' }); const p0 = S.T.length;
  { const a = ray(core, V(0, 714, 400), V(0, 0, -1)), b = ray(core, V(0, 709, 400), V(0, 0, -1));
    if (a && b) loft(S, { spine: [a.p.clone().addScaledVector(a.n, 0.7).toArray(), b.p.clone().addScaledVector(b.n, 0.7).toArray()], radius: [0.9, 0.8], sides: 5, rings: 2, jitter: 0, stagger: false, cap: true, skin: hs }); }
  facetUV(S, p0);
}
function foxHair(S, P) {
  // her left side's curls (mirrored): hanging past the cheeks, springing out at the ends
  const sideS = y => mixSk([[[['head', 1]], 1 - sst(770, 710, y)], [[['hair_L', 1]], sst(770, 710, y)]]);
  const L = [[[44, 796, 6], [76, 748, 14], 11, 12], [[50, 790, -8], [90, 742, -4], 12, 13], [[46, 774, -22], [80, 714, -22], 11, 12], [[40, 760, 12], [58, 712, 18], 8, 9], [[52, 770, -28], [92, 756, -26], 10, 10], [[54, 800, -14], [94, 778, 0], 10, 10]];
  S.part('hairSide', { mat: MAT.hair, grp: 'hair', dens: 1.3, bone: 'hair_L' }); const i0 = S.T.length;
  L.forEach(([a, b, r, curl], i) => lock(S, a, b, { r, amp: 6, bow: 6, step: 18, seed: 150 + i, curl, cw: i % 2 === 1, out: [1, 0.1, 0.2], skin: t => sideS(lerp(a[1], b[1], t)) }));
  if (S.hi) S.subdivide(i0, S.sub * 1.0, 0.4);
}
function foxHairCentre(S, P) {
  S.part('hairCap', { mat: MAT.hair, grp: 'hair', dens: 1.6, bone: 'head' }); let i0 = S.T.length;
  // a thin cap of hair over the crown between the ears, and the swept fringe over her right brow
  loft(S, { spine: [[0, 810, -2], [0, 802, -2], [0, 790, -6], [0, 776, -14]], radius: [[6, 8], [28, 30], [44, 44], [48, 46]], sides: 14, rings: 5, jitter: 0.1, seed: 161, cap: 'start', up0: [1, 0, 0], skin: one('head') });
  { const seen = new Set(); for (let i = i0; i < S.T.length; i++) for (const v of S.T[i].v) { if (seen.has(v.p)) continue; seen.add(v.p); if (v.p.z > 10) v.p.y = Math.max(v.p.y, 782 + (v.p.z - 10) * 0.2); } }
  if (S.hi) S.subdivide(i0, S.sub * 1.1, 0.35);
  S.part('hairLocks', { mat: MAT.hair, grp: 'hair', dens: 1.3, bone: 'head' }); i0 = S.T.length;
  for (const [a, b, r, i] of [[[10, 810, 10], [-34, 776, 46], 12, 0], [[22, 806, 16], [-14, 772, 50], 10, 1], [[-6, 808, 8], [-52, 770, 30], 11, 2], [[28, 804, 6], [46, 782, 34], 9, 3], [[-24, 806, 0], [-58, 784, 12], 9, 4]])
    lock(S, a, b, { r, amp: 4, bow: 7, step: 14, seed: 170 + i, out: [0, 0.5, 1], skin: () => [['head', 1]] });
  // the bun at the back: a round mass of coiled locks, like a rose
  const bs = one('hairBun'), c = V(0, 760, -62);
  loft(S, { spine: [[0, 760, -30], [0, 760, -54], [0, 760, -78], [0, 760, -92]], radius: [[44, 44], [58, 56], [52, 50], [18, 18]], sides: 14, rings: 5, jitter: 0.12, seed: 181, cap: 'end', up0: [1, 0, 0], skin: bs });
  for (let k = 0; k < 9; k++) { const a0 = k / 9 * 2 * PI, R = k < 3 ? 22 : 44, sp = [], rad = [];
    for (let j = 0; j <= 12; j++) { const t = j / 12, a = a0 + t * 1.5 * PI, r = R * (1 - 0.45 * t); sp.push([c.x + r * Math.cos(a), c.y + r * Math.sin(a) * 1.0, c.z - 26 - (k < 3 ? 14 : 6) - 6 * Math.sin(t * PI)]); rad.push(12 * (1 - 0.6 * t) + 2); }
    loft(S, { spine: sp, radius: rad.map(x => [x, x * 0.8]), sides: 6, rings: 24, jitter: 0.1, seed: 190 + k, cap: true, up0: [0, 0, -1], skin: bs, f: { e: [0.6, 0.6, 0.6] } }); }
  if (S.hi) S.subdivide(i0, S.sub * 1.0, 0.4);
}
// the tail: one big faceted brush, orange with a cream tip, hanging behind her and swept to her right (Pip's)
function tail(S, P) {
  const T = RIG.tail, r = [12, 40, 62, 70, 60, 38, 2];
  S.part('tail', { mat: MAT.fur, grp: 'fur', dens: 1.8, bone: 'tail1' }); const i0 = S.T.length;
  const bones = ['tail1', 'tail2', 'tail3', 'tail4'], atb = [0, 0.33, 0.5, 0.83];
  const sk = t => { let k = 0; while (k < 3 && atb[k + 1] <= t) k++; if (k === 3) return [[bones[3], 1]]; const u = sst(0, 1, (t - atb[k]) / (atb[k + 1] - atb[k])); return mixSk([[[[bones[k], 1]], 1 - u], [[[bones[k + 1], 1]], u]]); };
  const lf = loft(S, { spine: T, radius: r.map(x => [x, x * 0.86]), sides: 11, rings: 22, jitter: 0.07, seed: 391, cap: true, up0: [1, 0, 0], skin: sk });
  const along = p => { let best = 0, bd = 1e9; lf.P.forEach((q, i) => { const dd = q.distanceTo(p); if (dd < bd) { bd = dd; best = i / (lf.P.length - 1); } }); return best; };
  for (let i = i0; i < S.T.length; i++) { const t = S.T[i], c = t.v.reduce((a, v) => a.add(v.p), V()).multiplyScalar(1 / 3), u = along(c); if (u > 0.62 + 0.04 * Math.sin(c.x * 0.2 + c.z * 0.15)) t.f.grp = 'furWhite'; }
  if (S.hi) S.subdivide(i0, S.sub * 1.1, 0.2);
}

// ------------------------------------------------------------------ the whole figure
function loSplit(S, size, amp) {
  const big = t => ![MAT.eye, MAT.gold, MAT.cord, MAT.steel].includes(t.f.mat) && !/^(mask|face|lip|teeth|mouth)$/.test(t.f.grp) && t.f.part !== 'sole', keep = S.T.filter(t => !big(t)), sel = S.T.filter(big);
  S.T = keep.concat(sel); S.subdivide(keep.length, size, amp, 7);
  for (let i = keep.length; i < S.T.length; i++) delete S.T[i].f.micro;
}
export function makeBuild(form) {
  return (opt = {}) => {
    const P = opt.P || makeParams(form)(), sub = opt.hi ? 5.8 : 0, fox = form === 'fox';
    const S = new Soup({ hi: !!opt.hi, sub }); S.P = P;
    const want = n => !opt.only || opt.only.includes(n);
    const core = fox && want('head') ? foxHeadCore(S, P) : null;
    const i0 = S.T.length;
    // her left half, then the mirror
    if (want('head')) { if (fox) { foxHeadLeft(S, P, core); foxHair(S, P); } else witchHair(S, P); }
    if (want('arm')) { sleeve(S, P); arm(S, P); hand(S, P); }
    if (want('legs')) { bloomer(S, P); boot(S, P); }
    S.mirrorX(i0);
    // the fox wears a string of wooden beads above the cuff on her left wrist only (the art)
    if (fox && want('arm')) { S.part('beadsL', { mat: MAT.wood, grp: 'beads', dens: 3, bone: 'lowerArm_L' }); arm(S, { ...P, leftBeads: true, beadsOnly: true }); }
    // the parts on the centre line, or not mirrored
    let T = null;
    if (want('body')) { T = torso(S, P); ruffles(S, P, T); choker(S, P); const n0 = S.T.length; const U = straps(S, P, T); S.mirrorX(n0); lacing(S, P, T, U); }
    if (want('skirt')) P.tiers.forEach((Tr, ti) => { const n0 = S.T.length; tier(S, P, Tr, ti); S.mirrorX(n0); });
    if (want('belt')) { belts(S, P); if (fox) foxGear(S, P); else witchGear(S, P); }
    if (want('head')) { if (fox) { foxHeadTop(S, P, core); foxHairCentre(S, P); } else { witchHead(S, P); witchHairCentre(S, P); } }
    if (want('tail') && fox) tail(S, P);
    paintPatches(S, p => /^(tier|bloomer)/.test(p));
    if (!S.hi) loSplit(S, opt.loSize ?? 19, 0.4);
    return S;
  };
}

// ------------------------------------------------------------------ the painter's first pass: one flat tone per facet. t = how light (0..1 along the ramp), w = how warm.
export function tone(f, N, c, i) {
  if (f.sn) N = f.sn;
  const furBig = (f.mat === MAT.fur || f.mat === MAT.hair || f.mat === MAT.mask) && f.micro && f.qn, pid = furBig ? Math.floor(f.mi / 97) : i; if (furBig) N = f.qn;
  const ji = (furBig ? hash(pid * 1.37, pid * 0.013, 0.5) : hash(i * 1.37, c.x * 0.11, c.y * 0.07)) - 0.5, up = N.y, part = f.part || '';
  const pc = part.charCodeAt(part.length - 1) + (f.side === 'R' ? 17 : 0);
  const jt = hash((f.col ?? 0) * 7.13 + (f.ci ?? 0) * 1.71, (f.row ?? 0) * 5.7 + (f.lt ?? 0) * 2.31, pc * 0.37 + 0.5) - 0.5;
  const tk = f.triK ?? 0.85, j = f.col == null ? ji : (hash(f.col * 7.13, pc, 1.7) - 0.5) * (1.2 - tk) + jt * tk;
  let t = 0.5, w = 0;
  const micro = (k = 1.1) => { if (!f.micro || !f.qn) return; const d = N.x * 0.45 + N.y * 0.7 + N.z * 0.3 - (f.qn.x * 0.45 + f.qn.y * 0.7 + f.qn.z * 0.3), jm = hash(f.mi * 0.73, (f.col || 0) * 1.9, (f.row || 0) * 3.1) - 0.5; t += k * d + jm * 0.03 + (f.ridge ? 0.16 : 0); w += jm * 0.25 + (f.ridge ? 0.2 : 0); };
  const key = 0.04 * N.z;
  switch (f.mat) {
    case MAT.cloth: case MAT.bodice: case MAT.ruffle:
      t = 0.50 + 0.16 * up + key + j * (/^(tier|bloomer)/.test(part) ? 0.14 : 0.3) + (f.pleat > 0 ? 0.08 : f.pleat < 0 ? -0.10 : 0.04);
      w = 0.3 + sst(0.3, 1, -up) * 0.4 + j * 0.5 + (f.pleat < 0 ? -0.15 : 0.0);
      if (f.mat === MAT.bodice) t = 0.45 + 0.2 * up + 0.12 * N.z + j * 0.4;
      if (part === 'sleeve' || part === 'sleeveRuffle') t = 0.46 + 0.3 * up + 0.12 * N.z - 0.05 * N.x + j * 0.5;   // the art's puff: big facets, strongly light and dark
      micro(0.1); break;
    case MAT.hair: t = 0.46 + 0.3 * up + 0.12 * N.z + j * 0.45 - (part === 'hairCap' ? 0.08 + 0.2 * sst(0.2, 0.7, N.z) : 0); w = 0.4 + 0.35 * sst(0, 1, up) + j * 0.3; micro(0.2); break;
    case MAT.fur: t = 0.5 + 0.26 * up + 0.12 * N.z + 0.06 * N.x + j * 0.42; w = 0.4 + 0.3 * up + j * 0.3; if (f.grp === 'brow') t = 0.4 + 0.3 * up + j * 0.2; micro(0.06); break;
    case MAT.gold: t = 0.5 + 0.34 * up + 0.2 * N.z + j * 0.08; micro(0.5); break;
    case MAT.steel: t = 0.5 + 0.3 * up + 0.25 * N.z + j * 0.3; break;
    case MAT.glow: t = 0.6 + 0.2 * up + 0.15 * N.z + j * 0.3; break;
    case MAT.eye: t = 0.55 + 0.3 * up + 0.15 * N.z + j * 0.05; if (part === 'nose') t = 0.3 + 0.5 * up + 0.15 * N.z + j * 0.2; if (f.grp === 'teeth') t = 0.6 + 0.3 * up + 0.2 * N.z; break;
    case MAT.mask: t = 0.55 + 0.2 * up + 0.2 * N.z + j * 0.06; w = 0.4 + j * 0.1; break;
    case MAT.skin:
      if (part === 'hand' || part === 'arm') { t = 0.42 + 0.14 * up + 0.14 * Math.abs(N.z) + j * 0.05; w = 0.5 + j * 0.2; micro(0.05); break; }
      if (part === 'neck' || part === 'chestSkin') { t = 0.4 + 0.25 * N.z + 0.2 * up + j * 0.06 - 0.2 * sst(700, 712, c.y); micro(0.2); break; }
      t = 0.46 + 0.2 * up + 0.32 * N.z + j * 0.05 - 0.2 * sst(0.55, 0.95, Math.abs(N.x)); micro(0.5); break;
    case MAT.lip: t = 0.5 + 0.3 * up + 0.15 * N.z; break;
    case MAT.boot:
      t = 0.42 + 0.40 * up + 0.14 * N.z - 0.06 * N.x + j * 0.44 + (part === 'sole' ? (up > 0.7 ? 0.05 : -0.2) : 0); w = 0.4 + j * 0.4 + 0.3 * sst(0.1, 0.9, up); micro(0.08); break;
    case MAT.cord: t = 0.55 + 0.3 * up + 0.15 * N.z + j * 0.2; break;
    case MAT.wood: t = 0.45 + 0.35 * up + 0.2 * N.z + j * 0.2; break;
    case MAT.leather: case MAT.cuff: case MAT.glove:
      t = 0.5 + 0.22 * up + 0.12 * N.z + j * 0.3; w = 0.4 + j * 0.4 + 0.3 * sst(0.2, 1, -up); micro(0.4); break;
  }
  return [clamp(t, 0.02, 0.98), clamp(w, 0, 1)];
}

export function makeForm(form) {
  return { build: makeBuild(form), tone, MAT, params: makeParams(form), skeleton, handFrame, SHEET, prepare: prepareLabels };
}
