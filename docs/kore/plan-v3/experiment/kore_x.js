// Kore v3 experiment: the hood (horns, cap, band, pleated drape, bells, lower face) and the five cape tiers, built facet by facet.
// Every number below was read off assets/2d/turnarounds/Kore-Turnaround.png: x = column - 363 (front view), y = 856 - row, z = 860 - column (side view).
import * as THREE from 'three';
import { Soup, V, lerp, clamp, sst, hash, pw, loft, fan } from './soup.js';
export const MAT = { cloth: 0, horn: 1, bell: 2, skin: 3, band: 4, lip: 5, dark: 6, gold: 7 };
const PI = Math.PI;

function horn(S, sgn) {
  const sp = [[-24, 752, -34], [-58, 786, -52], [-98, 790, -74], [-128, 772, -92], [-144, 744, -100], [-150, 716, -100]].map(p => [p[0] * sgn, p[1], p[2]]);
  loft(S, { spine: sp, radius: [46, 50, 49, 39, 21, 5], sides: 9, rings: 9, sz: 1.25, jitter: 0.07, seed: sgn > 0 ? 3 : 11, f: { mat: MAT.horn, part: 'horn' } });
  // the bell: a faceted ball, its collar and its slot
  const c = [-149 * sgn, 684, -102];
  loft(S, { spine: [[c[0], c[1] + 30, c[2]], [c[0], c[1] + 22, c[2]], [c[0], c[1] + 18, c[2]]], radius: [4, 7, 8], sides: 6, rings: 2, jitter: 0, f: { mat: MAT.bell, part: 'bell' } });
  loft(S, { spine: [[c[0], c[1] + 21, c[2]], [c[0], c[1] + 12, c[2]], [c[0], c[1], c[2]], [c[0], c[1] - 12, c[2]], [c[0], c[1] - 21, c[2]]], radius: [9, 19, 23.5, 19, 8], sides: 12, rings: 6, jitter: 0, seed: 5, f: { mat: MAT.bell, part: 'bell' } });
  for (const zs of [1, -1]) { const z = c[2] + zs * 21.5, g = { mat: MAT.dark, part: 'slot', e: [0, 0, 0], inside: V(c[0], c[1], c[2]) }; const q = (x, y, dz) => ({ p: V(c[0] + x, c[1] + y, z - zs * dz) });
    S.tri(q(-2, -5, 0), q(2, -5, 0), q(2, -19, 9), { ...g }); S.tri(q(-2, -5, 0), q(2, -19, 9), q(-2, -19, 9), { ...g }); S.tri(q(-4.5, -4, -0.6), q(4.5, -4, -0.6), q(0, 3.5, -1.2), { ...g }); S.tri(q(-4.5, -4, -0.6), q(0, -9, 0.5), q(4.5, -4, -0.6), { ...g }); }
  loft(S, { spine: [[c[0], c[1] + 1.5, c[2]], [c[0], c[1] - 1.5, c[2]]], radius: [25.5, 25.5], sides: 10, rings: 1, jitter: 0, f: { mat: MAT.bell, part: 'bellrim' } });
}
const pos = x => Math.max(0, x);
// The band and the drape's two edges. th = 0 at the front, PI at the back. The band peaks at the front (front view) and runs level round the back (back view).
const bandRing = th => V(82 * Math.sin(th), 706 + (Math.cos(th) > 0 ? 72 * (1 - Math.abs(Math.sin(th))) : 8 * -Math.cos(th)), -15 + 58 * Math.cos(th));
const drapeTop = th => { const p = bandRing(th); return V(p.x * 0.975, p.y - 5, -15 + (p.z + 15) * 0.975); };
const drapeHem = th => V(94 * Math.sign(Math.sin(th)) * Math.pow(Math.abs(Math.sin(th)), th > PI / 2 ? 0.6 : 0.85), 628 + 46 * Math.pow(pos(Math.cos(th)), 1.2) - 22 * sst(PI * 0.5, PI * 0.72, th), 5 + 90 * Math.cos(th));
function cap(S) { // the dome between the horns: it sits on the band
  const n = 12, R = 4, rows = [];
  for (let j = 0; j <= R; j++) { const a = j / R * PI / 2, c = j === R ? 0.08 : Math.cos(a) * 0.97, s = Math.sin(a), row = [];
    for (let i = 0; i < n; i++) { const th = (i + (j % 2) * 0.5) / n * 2 * PI, p = bandRing(th), q = c * (1 + (hash(j, i) - 0.5) * 0.06); row.push({ p: V(p.x * q, p.y + (797 - p.y) * s, -15 + (p.z + 15) * q) }); }
    rows.push(row); }
  const f = { mat: MAT.horn, part: 'cap', inside: V(0, 724, -15), e: [0.45, 0.45, 0.45] };
  for (let j = 0; j < R; j++) for (let i = 0; i < n; i++) { const A = rows[j], B = rows[j + 1], i1 = (i + 1) % n;
    if (j % 2 === 0) { S.tri(A[i], A[i1], B[i], { ...f }); S.tri(A[i1], B[i1], B[i], { ...f }); } else { S.tri(A[i], B[i1], B[i], { ...f }); S.tri(A[i], A[i1], B[i1], { ...f }); } }
}
function band(S) {
  const n = 28, w = 11, pts = [];
  for (let i = 0; i <= n; i++) { const th = i / n * PI, p = bandRing(th), o = V(p.x, 0, p.z + 15).normalize().multiplyScalar(4), up = V(0, 1, -0.55 * pos(Math.cos(th))).normalize(); pts.push([p.clone().add(o).add(up.clone().multiplyScalar(w)), p.clone().add(o).add(up.clone().multiplyScalar(-w)), i / n]); }
  for (let i = 0; i < n; i++) { const [a, d, u0] = pts[i], [b, c, u1] = pts[i + 1], L = 300;
    S.quad({ p: a, uv: [u0 * L, 0], hem: 22 }, { p: b, uv: [u1 * L, 0], hem: 22 }, { p: c, uv: [u1 * L, 22], hem: 0 }, { p: d, uv: [u0 * L, 22], hem: 0 }, { mat: MAT.band, part: 'band', axis: [0, -15], E: [1, 0, 1, 0], diag: 0 }, false); }
}
function drape(S) {
  // centre box pleat at the front, then knife pleats round to the back; built for her left half and mirrored
  const s0 = 0.08, cr = [{ s: 0, off: 1, flat: 1, line: 0 }, { s: s0 - 0.012, off: 1, line: 1 }, { s: s0, off: -1 }];
  const N = 14; for (let i = 0; i < N; i++) { const a = s0 + (1 - s0) * i / N, b = s0 + (1 - s0) * (i + 1) / N; cr.push({ s: lerp(a, b, 0.74), off: 1 }); cr.push({ s: b, off: -1 }); }
  cr[cr.length - 1].off = 0;
  fan(S, { top: s => drapeTop(s * PI), hem: s => drapeHem(s * PI), out: s => { const p = drapeHem(s * PI); return V(p.x, 0, p.z - 5).normalize(); }, creases: cr, depth: 8, tall: 0.45,
    rows: [0, 0.3, 0.62, 0.86, 1], flare: v => -5 * Math.sin(v * PI) + 6 * sst(0.72, 1, v), f: { mat: MAT.cloth, part: 'drape', axis: [0, 0], hemW: 16, trimW: 1.6 } });
}
function face(S) {
  // lower face: a small faceted head; the veil's shadow is painted on in tone()
  loft(S, { spine: [[0, 622, 24], [0, 632, 27], [0, 648, 29], [0, 668, 30], [0, 690, 28], [0, 708, 24]], radius: [7, 19, 27, 31, 31, 24], sides: 10, rings: 7, jitter: 0.015, seed: 9, f0: 0, f: { mat: MAT.skin, part: 'face' } });
  const lip = (y0, y1, w, z) => { const a = { p: V(-w, (y0 + y1) / 2 + 1, z - 2) }, b = { p: V(0, y1, z + 1) }, c = { p: V(w, (y0 + y1) / 2 + 1, z - 2) }, d = { p: V(0, y0, z) }; const g = { mat: MAT.lip, part: 'lip', e: [0, 0, 0], inside: V(0, 660, 30) }; S.tri(a, d, b, { ...g }); S.tri(d, c, b, { ...g }); };
  lip(645, 651, 9, 57.5); // lips
  const n0 = { p: V(0, 668, 60) }, n1 = { p: V(-5, 656, 57.5) }, n2 = { p: V(5, 656, 57.5) }, n3 = { p: V(0, 657, 66) };  // nose
  const ng = { mat: MAT.skin, part: 'nose', inside: V(0, 660, 30) }; S.tri(n0, n1, n3, { ...ng }); S.tri(n0, n3, n2, { ...ng }); S.tri(n1, n2, n3, { ...ng, under: 1 });
  loft(S, { spine: [[0, 590, 12], [0, 630, 18]], radius: [17, 16], sides: 8, rings: 2, jitter: 0, f: { mat: MAT.skin, part: 'neck' } });
  // the dark inside of the hood behind the face
  loft(S, { spine: [[0, 612, -6], [0, 650, -6], [0, 700, -10], [0, 730, -12]], radius: [50, 58, 54, 40], sides: 10, rings: 4, jitter: 0.03, seed: 4, f: { mat: MAT.dark, part: 'inner' } });
}
// ---- the cape: five tiers. Each is one pleated sheet from a hidden top ring to a hem with a few wide points.
// ph = 0 at the centre back, PI/2 at her side, up to the front opening. Numbers per tier: hem half-width and depth, where the
// centre-back panel ends (xc), the hem's height at the centre-back point, the panel corner, the side tip and the front edge.
export const TIERS = [
  { n: 'A', Rx: 108, Rzb: 74, Rzf: 62, xc: 30, yV: 536, yC: 560, yS: 554, yF: 572, top: [632, 40, 38], pw: 30, hemW: 13 },
  { n: 'B', Rx: 145, Rzb: 97, Rzf: 72, xc: 38, yV: 466, yC: 496, yS: 506, yF: 520, top: [582, 84, 62], pw: 34, hemW: 15 },
  { n: 'C', Rx: 177, Rzb: 124, Rzf: 84, xc: 84, yV: 364, yC: 408, yS: 461, yF: 440, top: [530, 108, 78], pw: 38, hemW: 18 },
  { n: 'D', Rx: 170, Rzb: 132, Rzf: 92, xc: 94, yV: 246, yC: 288, yS: 310, yF: 330, top: [445, 122, 88], pw: 40, hemW: 20 },
  { n: 'E', Rx: 176, Rzb: 119, Rzf: 96, xc: 78, yV: 140, yC: 188, yS: 196, yF: 225, top: [335, 128, 92], pw: 40, hemW: 20 },
];
const PH_OPEN = PI - 0.42;
const hemPt = (T, ph) => { const y = pw([[0, T.yV], [Math.asin(T.xc / T.Rx), T.yC], [PI / 2, T.yS], [PH_OPEN, T.yF]])(ph); return V(T.Rx * Math.sin(ph), y, ph < PI / 2 ? -T.Rzb * Math.cos(ph) : -T.Rzf * Math.cos(ph)); };
const topPt = (T, ph) => V(T.top[1] * Math.sin(ph), T.top[0], -T.top[2] * Math.cos(ph) * (ph < PI / 2 ? 1 : 0.85));
function tier(S, T, up, decalFor, sub) {
  const phc = Math.asin(T.xc / T.Rx), cr = [{ s: 0, off: 1, flat: 1, panel: 1, line: 0 }, { s: phc, off: 1, line: 1 }, { s: phc + 0.02, off: -1 }];
  // walk the hem and drop a knife pleat every `pw` px
  let len = 0; const M = 200, acc = [0]; for (let i = 1; i <= M; i++) { len += hemPt(T, lerp(phc, PH_OPEN, i / M)).distanceTo(hemPt(T, lerp(phc, PH_OPEN, (i - 1) / M))); acc.push(len); }
  const at = d => { let i = 1; while (i < M && acc[i] < d) i++; return lerp(phc, PH_OPEN, (i - 1 + (d - acc[i - 1]) / (acc[i] - acc[i - 1])) / M); };
  const n = Math.max(3, Math.round(len / T.pw));
  for (let i = 0; i < n; i++) { cr.push({ s: at(len * (i + 0.74) / n), off: 1 }); cr.push({ s: at(len * (i + 1) / n), off: i === n - 1 ? 1 : -1 }); }
  const shadowTop = up ? (ph, p) => hemPt(up, clamp(ph, 0, PH_OPEN)).y - p.y : null;
  fan(S, { top: ph => topPt(T, ph), hem: ph => hemPt(T, ph), out: ph => { const p = hemPt(T, ph); return V(p.x / T.Rx / T.Rx, 0, p.z / T.Rzb / T.Rzb).normalize(); }, creases: cr, depth: 10, tall: 0.3,
    rows: [0, 0.34, 0.6, 0.82, 1], flare: v => -7 * Math.sin(v * PI) + 5 * sst(0.75, 1, v), shadowTop, sub, decal: decalFor ? decalFor(T, phc) : null,
    f: { mat: MAT.cloth, part: 'tier' + T.n, axis: [0, 0], hemW: T.hemW, trimW: 2.2, tier: T.n } });
}
// one tier on its own, as the game model (sub = 0) or the detailed model (sub = size of the small triangles in px)
export function buildTier(i, sub = 0) { const S = new Soup(); tier(S, TIERS[i], i ? TIERS[i - 1] : null, null, sub); return S.mirrorX(); }
export function buildKoreX(opt = {}) {
  const S = new Soup();
  // her left half, then the mirror
  horn(S, 1); horn(S, -1);
  const H = new Soup(); drape(H); band(H);
  TIERS.forEach((T, i) => tier(H, T, i ? TIERS[i - 1] : null, opt.decalFor));
  H.mirrorX(); S.add(H);
  cap(S); face(S);
  // a dark body so nothing shows through the gaps
  loft(S, { spine: [[0, 120, 0], [0, 300, 0], [0, 500, 0], [0, 600, 0]], radius: [95, 90, 60, 30], sides: 8, rings: 4, jitter: 0, f: { mat: MAT.dark, part: 'core' } });
  return S;
}
// ---- the painter's first pass: one flat tone per facet. t = how light (0..1 along the ramp), w = how warm (0 plum .. 1 orange).
export function tone(f, N, c, i) {
  const ji = hash(i * 1.37, c.x * 0.11, c.y * 0.07) - 0.5, up = N.y, part = f.part || '';
  const j = f.col == null ? ji : (hash(f.col * 7.13, part.charCodeAt(part.length - 1), 1.7) - 0.5) * 0.8 + ji * 0.2 + (hash(f.col * 3.1, f.row * 5.7, 2.2) - 0.5) * 0.25;
  let t = 0.5, w = 0;
  if (f.mat === MAT.horn) { t = 0.50 + 0.30 * up + 0.10 * N.z + j * 0.34; w = sst(0.35, 0.95, -up) * 0.9 + j * 0.2; if (part === 'cap') t -= 0.05; }
  else if (f.mat === MAT.cloth) {
    t = 0.50 + 0.14 * up + j * 0.20 + (f.pleat > 0 ? 0.10 : f.pleat < 0 ? -0.26 : 0.08) + (f.panel ? 0.04 - j * 0.16 : 0);
    w = 0.3 + sst(0.3, 1, -up) * 0.4 + j * 0.5 + (f.pleat < 0 ? -0.15 : 0.0);
    if (f.micro) { const d = N.x * 0.45 + N.y * 0.7 + N.z * 0.3 - (f.qn.x * 0.45 + f.qn.y * 0.7 + f.qn.z * 0.3), jm = hash(f.mi * 0.73, f.col * 1.9, f.row * 3.1) - 0.5; t += 1.1 * d + jm * 0.05 + (f.ridge ? 0.16 : 0); w += jm * 0.25 + (f.ridge ? 0.2 : 0); }
  }
  else if (f.mat === MAT.bell) { t = 0.5 + 0.34 * up + 0.2 * Math.abs(N.z) + j * 0.08; if (part === 'bellrim') t += 0.12; }
  else if (f.mat === MAT.skin) { t = 0.62 + 0.16 * up + 0.10 * N.z + j * 0.05; if (f.under) t -= 0.2; t -= 0.55 * sst(652, 672, c.y) + 0.2 * sst(40, 15, c.z); }   // the veil's shadow, and the cheeks falling back into the hood
  else if (f.mat === MAT.band) { t = 0.52 + 0.14 * up + j * 0.14; }
  else if (f.mat === MAT.lip) { t = 0.6 + 0.2 * up; }
  else if (f.mat === MAT.dark) { t = part === 'slot' ? 0 : 0.2 + j * 0.3 + 0.2 * up; }
  return [clamp(t, 0.02, 0.98), clamp(w, 0, 1)];
}
