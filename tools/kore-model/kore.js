// Kore, the jester witch (v2), built piece by piece on a bone rig, the Eleven Altars way, then shown faceted.
// Measurements come straight from assets/2d/turnarounds/Kore-Turnaround.png, in its pixels:
//   x = column - 363.5 (front view; + is her left), y = 858 - row (soles at 0), z = 855 - column (side view; + is front).
// 842 px = 1 model unit (feet at 0, horn tops at about 1.0, the scale of Kore.glb v1 and Pip.glb).
// Colours are sampled from the turnaround (see PAL); motifs are painted onto one shared atlas.
import * as THREE from 'three';
import { LOD, resetSeed, TAU, PI, V3, clamp, lerp, sst, tri, seeded, hash, pw, range, stations, grid, shell, tube, ell, lathe, rbox, torus, disc, T, mirrorX, Atlas, Rig, star, leaf, sprig, vine } from './kit.js';

// ---- palette, sampled from the turnaround (k-means over each region; see tools/kore-model/README.md)
export const PAL = {
  plum: '#843d55', plumL: '#9f4a62', plumLL: '#b45e78', plumD: '#5b2c3f', plumDD: '#381a26', plumR: '#bf554b',
  horn: '#9c5068', hornL: '#cf7a92', hornD: '#5f2c3c',
  gold: '#e8954f', goldL: '#f3c98f', goldD: '#b4602e', goldM: '#e18d31', goldHi: '#f9e7a3', goldDD: '#833e0f',
  tunic: '#80484c', tunicD: '#5a3238', tunicL: '#a25a62',
  under: '#7a4652', underD: '#4e2a36', underL: '#9a5a68',
  belt: '#6e3c2f', beltD: '#4a2820', beltDD: '#231110', beltL: '#a66042',
  boot: '#7b4636', bootL: '#cc7b53', bootD: '#432520', cuff: '#94543b', cuffD: '#502b23',
  sleeve: '#7f4a47', sleeveD: '#4a2828', sleeveL: '#b77264',
  skin: '#eab08e', skinD: '#de9876', leg: '#b8705a', lip: '#b85a56',
  teal: '#2f97ae', tealL: '#d6f1e9', tealD: '#1d5f70',
  shadow: '#3a1826', band: '#5e2a33', bandD: '#261012',
};
// how the zigzag hems are shaped
const zigQ = k => ((0.5 - k / 2) % 1 + 1) % 1;            // phase that puts a point at the centre back
// front / back depth of the cape as a fraction of its width, by height (one table for all tiers so they nest)
const ZF = pw([[0, 0.47], [175, 0.47], [300, 0.48], [440, 0.45], [498, 0.52], [563, 0.58], [610, 0.72], [700, 0.9]]);
const ZB = pw([[0, 0.57], [175, 0.57], [300, 0.74], [440, 0.75], [498, 0.76], [563, 0.82], [610, 0.86], [700, 0.9]]);
const CZ = 12;                                              // the body's centre line in depth
// half-width of the opening down the front (shared by every cape tier, so each outer tier hides the inner ones' edges)
const XOPEN = pw([[0, 20], [120, 20], [180, 22], [240, 26], [300, 31], [380, 38], [440, 46], [489, 54], [515, 40], [545, 22], [565, 6], [612, 3]]);

export function buildKore(opt = {}) {
  const chin = !!opt.chin; resetSeed();
  Object.assign(LOD, opt.hi ? { f: opt.hi.f ?? 2, k: opt.hi.k ?? 2, jn: opt.hi.jn ?? 0.6, hi: true } : { f: 1, k: 1, jn: 1, hi: false });
  const A = new Atlas(opt.atlas || 2048, opt.cs || 1.45), rig = new Rig(A);
  const bones = {};
  const bone = (name, parent, x, y, z) => {
    const g = new THREE.Group(); g.name = name; g.userData.abs = V3(x, y, z);
    const pa = parent ? parent.userData.abs : V3(); g.position.set(x - pa.x, y - pa.y, z - pa.z);
    if (parent) parent.add(g); bones[name] = g; return g;
  };
  const root = bone('Kore', null, 0, 0, 0);
  const hips = bone('hips', root, 0, 395, CZ), spine = bone('spine', hips, 0, 470, CZ), chest = bone('chest', spine, 0, 545, CZ);
  const neck = bone('neck', chest, 0, 606, 14), head = bone('head', neck, 0, 640, 16);
  const SW = (sw, m = 'cloth') => ({ sw, m });
  const CH = (c, m = 'cloth', uv) => ({ c, m, uv });
  const stats = {};

  // ================================================================ painters
  const cloth = (P, w, h, o = {}) => {
    P.base(o.base || PAL.plum).facets(o.facets || [PAL.plumL, PAL.plumD, PAL.plum, PAL.plumLL, '#72324a', '#96445c', '#6c3858'], o.cell || 24, o.fa ?? 0.6);
    P.mottle(PAL.plumR, 18, 70, 0.08).mottle(PAL.plumDD, 18, 80, 0.1);
  };
  const goldEdge = (P, w, h, bw, o = {}) => P.ink(PAL.gold, k => {   // trim along the bottom of a chart
    k.fillStyle = PAL.goldD; k.fillRect(-6, h - bw - 2, w + 12, bw + 8);
    k.fillStyle = PAL.gold; k.fillRect(-6, h - bw, w + 12, bw + 6);
    k.fillStyle = PAL.goldL; k.globalAlpha = 0.85; k.fillRect(-6, h - bw * 0.62, w + 12, bw * 0.3); k.globalAlpha = 1;
  });
  const sideEdge = (P, w, h, bw, x) => P.ink(PAL.gold, k => { k.fillStyle = PAL.goldD; k.fillRect(x - bw / 2 - 1.5, -6, bw + 3, h + 12); k.fillStyle = PAL.gold; k.fillRect(x - bw / 2, -6, bw, h + 12); });
  const goldInk = (P, fn, lw = 2) => P.ink(PAL.gold, k => { k.shadowColor = 'rgba(70,20,10,0.55)'; k.shadowBlur = 1.5; fn(k); }, lw);

  // ================================================================ cape tiers (the five pointed capes)
  // Each tier, as the turnaround draws it: four big handkerchief points (centre back, both sides, and the front one
  // that the opening cuts away) and a run of fine accordion pleats, every pleat ending in its own small point.
  // rows: [v, x-radius, y] down her side (y of the big side point); depth: big zigzag; back: extra length at the centre
  // back; m: pleats per big point; pd: pleat depth (px, in and out); pz: the pleats' little points (px).
  function tierGeo(o) {
    const prof = pw(o.rows, 0.5), K4 = 4, q = zigQ(K4), zig = a => tri(a * K4 / TAU + q);
    const k2 = o.k2 || K4 * o.m, q2 = zigQ(k2), zig2 = a => tri(a * k2 / TAU + q2), sub = TAU / (2 * k2);
    const openAt = v => { const [r, y] = prof(v); const x = o.open ? lerp(o.open[0], o.open[1], Math.pow(v, 1.3)) : XOPEN(y)[0] - (o.inset || 0); return Math.asin(clamp(x / r, 0.02, 0.9)); }, h1 = openAt(1);
    const keys = [h1];
    for (let m = -2 * k2; m <= 2 * k2; m++) { const a = TAU * (0.5 - q2) / k2 + m * sub; if (a > h1 + sub * 0.35 && a < TAU - h1 - sub * 0.35) keys.push(a); }
    keys.push(TAU - h1); keys.sort((a, b) => a - b);
    const angles = stations(keys, o.per || 2), span = TAU - 2 * h1, us = angles.map(a => (a - h1) / span);
    const keyU = new Set(keys.map(a => Math.round((a - h1) / span * 1e6)));
    const isKey = i => keyU.has(Math.round(us[i] * 1e6));
    const vs = range(0, 1, o.nv || 14);
    const bk = a => Math.pow(Math.max(0, -Math.cos(a)), 2);
    const V = (a, c, w) => { let d = Math.abs(a - c); d = Math.min(d, TAU - d); return Math.max(0, 1 - d / w); };
    const drop = a => o.low * bk(a) + o.Db * V(a, PI, o.wV) + o.Ds * (V(a, PI / 2, o.wV) + V(a, 1.5 * PI, o.wV)) + (o.Df || 0) * V(a, 0, o.wF || o.wV);
    const fn = (u, v, p) => {
      const h = openAt(v), a = h + u * (TAU - 2 * h), [rx, yb] = prof(v), z2 = zig2(a);
      const vv = Math.pow(v, o.hemP || 1.5), grow = sst(0, 0.5, v), dv = drop(a);
      const y = yb + (o.pz * (1 - z2) - dv) * vv;
      let r = rx * (1 + (o.fold ?? 0.06) * (dv / (o.Db + o.low) * 2 - 0.5) * grow) + o.pd * (2 * z2 - 1) * grow;
      const zr = Math.cos(a) > 0 ? ZF(y) : ZB(y);
      if (o.dent) r = o.dent(a, y, r, zr);
      p.set(Math.sin(a) * r, y, Math.cos(a) * r * zr + CZ);
    };
    const g = grid(fn, us, vs, { jit: { u: 0.2, v: 0.3, n: o.jn ?? 0.5, lockU: isKey } });
    const tipsU = []; for (let n = 0; n < k2; n++) { let a = TAU * (0.5 - q2 + n) / k2; a = ((a % TAU) + TAU) % TAU; if (a > h1 + 0.05 && a < TAU - h1 - 0.05) tipsU.push((a - h1) / span); }
    const [r1] = prof(1);
    let len = 0; for (let i = 0; i < 12; i++) { const A1 = prof(i / 12), B1 = prof((i + 1) / 12); len += Math.hypot(B1[0] - A1[0], B1[1] - A1[1]); }
    return { g, tipsU, cw: span * r1 * 0.78, ch: len + (o.Db + o.low) * 0.5 };
  }
  const tierPaint = (tipsU, opt2 = {}) => (P, w, h) => {
    cloth(P, w, h);
    const R = seeded(opt2.seed || 5);
    goldInk(P, k => { // the all-over pattern: little leafy sprigs and four-point stars
      for (let i = 0; i < w * h / 1500; i++) {
        const x = R() * w, y = 6 + R() * (h - 34);
        if (R() < 0.3) star(k, x, y, 4 + R() * 2.5, 4, 0.28, R() * 0.4);
        else sprig(k, x, y, 11 + R() * 8, (R() - 0.5) * 1.6, { pairs: 2, lw: 1.6, leaf: 7, bend: (R() - 0.5) * 1.2, alt: R() < 0.4 });
      }
    });
    goldInk(P, k => { // a tall laurel vine in every big point, the tallest at the centre back
      for (const u of tipsU) {
        const x = u * w, isBack = Math.abs(u - 0.5) < 0.02, L = Math.min(h * (isBack ? 0.7 : 0.5), isBack ? 140 : 80);
        sprig(k, x, h - 12, L, 0, { pairs: isBack ? 6 : 4, lw: isBack ? 3.2 : 2.6, leaf: isBack ? 19 : 15, bend: 0, curl: true });
        if (isBack) for (const sd of [-1, 1]) sprig(k, x + sd * 10, h - 16, L * 0.55, sd * 0.6, { pairs: 2, lw: 2, leaf: 12, bend: sd * 0.45 });
      }
    });
    goldEdge(P, w, h, 9);
    sideEdge(P, w, h, 7, 3.5); sideEdge(P, w, h, 7, w - 3.5);
  };
  // the arms (absolute px). Tiers 4 and 5 are kept just inside them, so sleeves and hands lie over the cloth as in the art.
  const ARM = s => ({ S: V3(s * 62, 572, 8), E: V3(s * 124, 496, 18), W: V3(s * 172, 422, 30), F: V3(s * 190, 352, 36) });
  const armAt = y => { // the arm's centre at height y (her left), or null
    const a = ARM(1); if (y > a.S.y || y < a.F.y) return null;
    for (const [p, q] of [[a.S, a.E], [a.E, a.W], [a.W, a.F]]) if (y <= p.y && y >= q.y) return p.clone().lerp(q, (p.y - y) / (p.y - q.y));
    return null;
  };
  const armDent = (a, y, r, zr) => {
    const fade = sst(ARM(1).F.y - 34, ARM(1).F.y + 4, y); if (fade <= 0) return r;
    const ap = armAt(Math.max(y, ARM(1).F.y)); if (!ap) return r;
    const az = (ap.z - CZ) / zr, ra = Math.hypot(ap.x, az), aa = Math.atan2(ap.x, az);
    let best = r;
    for (const s of [1, -1]) {
      let d = a - (s > 0 ? aa : TAU - aa); d = Math.atan2(Math.sin(d), Math.cos(d));
      const w = Math.exp(-((d / 0.5) ** 2)) * fade, lim = ra - 30;
      if (r > lim) best = Math.min(best, lerp(r, lim, w));
    }
    return best;
  };

  const TIERS = [ // rows end at the plain hem on her side; low: how much lower the plain hem hangs at the back;
    // Db / Ds / Df: depth of the big V points at the back / sides / front, wV their half-width (radians)
    { name: 'cape1', top: 606, rows: [[0, 54, 607], [0.45, 92, 590], [1, 116, 572]], low: 8, Db: 14, Ds: 6, Df: 6, wV: 0.42, k2: 16, pd: 5, pz: 13, inset: 6, nv: 7, per: 2 },
    { name: 'cape2', top: 596, rows: [[0, 62, 597], [0.25, 80, 588], [1, 154, 520]], low: 8, Db: 26, Ds: 10, Df: 8, wV: 0.36, k2: 16, pd: 11, pz: 22, inset: 4.5, open: [3, 12], nv: 9, per: 2 },
    { name: 'cape3', top: 580, rows: [[0, 76, 581], [0.3, 112, 540], [1, 192, 472]], low: 30, Db: 34, Ds: 12, Df: -14, wF: 1.0, wV: 0.4, k2: 16, pd: 15, pz: 28, inset: 3, open: [5, 46], nv: 12, per: 2, dent: armDent },
    { name: 'cape4', top: 548, rows: [[0, 92, 549], [0.28, 128, 505], [1, 192, 342]], low: 28, Db: 34, Ds: 14, Df: -28, wF: 1.0, wV: 0.38, k2: 20, pd: 17, pz: 32, inset: 1.5, open: [16, 62], nv: 16, per: 2, dent: armDent },
    { name: 'cape5', top: 466, rows: [[0, 126, 467], [0.32, 160, 368], [1, 172, 200]], low: 26, Db: 34, Ds: 14, Df: -26, wF: 1.0, wV: 0.36, k2: 20, pd: 17, pz: 34, inset: 0, open: [22, 66], nv: 17, per: 2, dent: armDent },
  ];
  TIERS.forEach((t, i) => {
    const b = bone(t.name, chest, 0, t.top, CZ);
    const { g, tipsU, cw, ch } = tierGeo(t);
    const c = A.chart(cw, ch, tierPaint(tipsU, { seed: 11 + i }), t.name);
    const { body, rim } = shell(g, 2.6, ['bot', 'left', 'right']);
    rig.add(b, body, CH(c)); rig.add(b, rim, SW(PAL.gold, 'trim'));
  });

  // ================================================================ body: tunic, collar, belt, buckle, under-skirt
  const cTunic = A.chart(420, 260, (P, w, h) => {
    P.base(PAL.tunic).facets([PAL.tunicD, PAL.tunicL, PAL.tunic, '#5e3439'], 22, 0.5).mottle(PAL.tunicD, 20, 50, 0.2);
    P.ink(PAL.tunicD, k => { k.globalAlpha = 0.9; k.fillRect(w / 2 - 3, 0, 6, h); k.globalAlpha = 0.5; k.setLineDash([3, 3]); for (const x of [w / 2 - 8, w / 2 + 8]) { k.beginPath(); k.moveTo(x, 0); k.lineTo(x, h); k.stroke(); } }, 1.2);
  }, 'tunic');
  const torsoProf = pw([[0, 60, 380], [0.18, 57, 430], [0.38, 55, 489], [0.55, 58, 530], [0.72, 56, 566], [0.85, 44, 594], [0.94, 26, 612], [1, 22, 640]]);
  rig.add(spine, lathe(v => torsoProf(v), 32, 16, { sz: 1.12, post: p => { p.z += CZ + 4; }, jit: { u: 0.25, v: 0.25, n: 0.8 } }), CH(cTunic, 'cloth'));
  // buttons down the placket
  for (const y of [548, 528, 511]) rig.add(spine, T(ell(3.2, 3.2, 2.2, 10, 6), [0, y, CZ + 4 + 58 * 1.12 + 0.5]), SW(PAL.goldD, 'metal'));
  // high collar of the tunic
  rig.add(neck, T(lathe(v => [lerp(27, 24, v), lerp(598, 640, v)], 28, 4, { jit: { u: 0.2, n: 0.6 } }), [0, 0, 16]), SW(PAL.tunicD));
  // belt
  const cBelt = A.chart(460, 24, (P, w, h) => {
    P.base(PAL.belt).facets([PAL.beltD, PAL.beltL, PAL.belt], 12, 0.45);
    P.ink(PAL.beltDD, k => { k.globalAlpha = 0.8; k.fillRect(-5, 0, w + 10, 2.2); k.fillRect(-5, h - 2.2, w + 10, 2.2); });
    P.ink('#c08050', k => { k.globalAlpha = 0.75; k.setLineDash([3, 3]); for (const y of [4.5, h - 4.5]) { k.beginPath(); k.moveTo(0, y); k.lineTo(w, y); k.stroke(); } }, 1);
    P.ink(PAL.beltDD, k => { for (let i = 0; i < 5; i++) { k.beginPath(); k.arc(w * 0.56 + i * 12, h / 2, 2.2, 0, TAU); k.fill(); } });
  }, 'belt');
  const beltY = 489, bR = a => (Math.cos(a) > 0 ? 1.12 : 1.12) * 1;
  rig.add(spine, lathe(v => [57.5 + 1.5 * Math.sin(v * PI), beltY + 9.5 - v * 19], 96, 3, { sz: 1.14, post: p => { p.z += CZ + 4; }, jit: { u: 0.15, n: 0.4 } }), CH(cBelt, 'leather'));
  const beltFront = CZ + 4 + 59 * 1.14;
  // buckle: a rounded gold frame with a bar and a prong, the belt's tongue passing under it
  {
    const fw = 25, fh = 24, z = beltFront + 3.2, rr = 2.6;
    const path = []; for (let i = 0; i <= 64; i++) { const t = i / 64 * TAU, c = Math.cos(t), s = Math.sin(t), e = 0.25; path.push(V3(Math.sign(c) * Math.pow(Math.abs(c), e) * fw / 2, beltY + Math.sign(s) * Math.pow(Math.abs(s), e) * fh / 2, z)); }
    rig.add(spine, tube(new THREE.CatmullRomCurve3(path, true), [rr, rr * 0.8], 8, 64), SW(PAL.goldM, 'metal'));
    rig.add(spine, tube([V3(-2, beltY - fh / 2 + 2, z), V3(-2, beltY, z + 0.5), V3(-2, beltY + fh / 2 - 2, z)], 1.6, 6, 6), SW(PAL.goldM, 'metal'));
    rig.add(spine, tube([V3(-2, beltY, z + 1), V3(5, beltY, z + 2.2), V3(fw / 2 + 1, beltY, z + 1.6)], 1.3, 6, 6), SW(PAL.goldL, 'metal'));
    rig.add(spine, T(rbox(30, 17, 2.4, 6, 8), [-fw / 2 - 12, beltY, beltFront + 0.8], [0, 0.18, 0]), CH(cBelt, 'leather', [0.02, 0.1, 0.12, 0.9]));
  }
  // under-skirt: the dark pleated tunic skirt, pointed, below the belt
  const cUnder = A.chart(620, 360, (P, w, h) => {
    P.base(PAL.under).facets([PAL.underD, PAL.underL, PAL.under, '#3a2226'], 24, 0.5);
    const R = seeded(77);
    P.ink('#dc9a52', k => { k.globalAlpha = 0.85; for (let i = 0; i < 70; i++) { const x = R() * w, y = 20 + R() * (h - 40); if (R() < 0.35) star(k, x, y, 5, 4, 0.3); else sprig(k, x, y, 16 + R() * 10, (R() - 0.5), { pairs: 2, lw: 1.5, leaf: 8, bend: (R() - 0.5) }); } });
    P.ink(PAL.goldD, k => { k.globalAlpha = 0.8; k.fillRect(-5, h - 4, w + 10, 6); });
  }, 'under');
  {
    const k = 10, q = zigQ(k), half = TAU / (2 * k), keys = []; for (let m = 0; m <= 2 * k; m++) keys.push(m * half);
    const prof = pw([[0, 60, 486], [0.25, 78, 400], [1, 100, 150]]), zig = a => tri(a * k / TAU + q);
    const us = stations(keys, 2).map(a => a / TAU), keyU = new Set(keys.map(a => Math.round(a / TAU * 1e6)));
    const g = grid((u, v, p) => { const a = u * TAU, [r0, y0] = prof(v), z = zig(a), vv = Math.pow(v, 1.5); const r = r0 * (1 + 0.07 * (2 * z - 1) * v); p.set(Math.sin(a) * r, y0 + 34 * (1 - z) * vv, Math.cos(a) * r * (Math.cos(a) > 0 ? 0.78 : 0.95) + CZ + 4); }, us, range(0, 1, 9), { wrap: true, jit: { u: 0.3, v: 0.3, n: 0.7, lockU: i => keyU.has(Math.round(us[i] * 1e6)) } });
    const sk = bone('skirt', hips, 0, 486, CZ);
    const { body, rim } = shell(g, 2.2, ['bot']);
    rig.add(sk, body, CH(cUnder)); rig.add(sk, rim, SW(PAL.underD));
  }

  // ================================================================ legs and boots
  const cBoot = A.chart(300, 150, (P, w, h) => {
    P.base(PAL.boot).facets([PAL.bootL, PAL.bootD, PAL.boot, '#985a40', '#5e3428'], 16, 0.6).mottle(PAL.bootL, 12, 30, 0.12);
    P.ink('#3a1e18', k => { k.globalAlpha = 0.7; k.setLineDash([3, 3]); k.beginPath(); k.moveTo(0, h * 0.72); k.lineTo(w, h * 0.72); k.stroke(); }, 1.2);
  }, 'boot');
  const cCuff = A.chart(260, 44, (P, w, h) => {
    P.base(PAL.cuff).facets([PAL.cuffD, PAL.bootL, PAL.cuff, '#7a4430'], 12, 0.55);
    P.ink('#e2a060', k => { k.globalAlpha = 0.65; k.fillRect(-5, 0, w + 10, 2.5); k.fillRect(-5, h - 2.5, w + 10, 2.5); });
    P.ink('#3a1e18', k => { k.globalAlpha = 0.7; k.setLineDash([3, 3]); for (const y of [6, h - 6]) { k.beginPath(); k.moveTo(0, y); k.lineTo(w, y); k.stroke(); } }, 1.1);
  }, 'cuff');
  const cLeg = A.chart(120, 200, (P, w, h) => { P.base(PAL.leg).facets(['#a0604c', '#c88468', PAL.leg, '#8c5444'], 18, 0.5); }, 'leg');
  for (const s of [1, -1]) {
    const L = s > 0 ? 'L' : 'R';
    const up = bone('upperLeg' + L, hips, s * 52, 390, CZ), lo = bone('lowerLeg' + L, up, s * 63, 215, 14), ft = bone('boot' + L, lo, s * 68, 62, 6);
    rig.add(up, tube([V3(s * 50, 420, CZ), V3(s * 52, 390, CZ), V3(s * 58, 300, 13), V3(s * 63, 215, 14)], v => lerp(32, 23, v), 16, 10, { jit: { u: 0.2, v: 0.2, n: 0.8 } }), CH(cLeg, 'skin'));
    rig.add(lo, tube([V3(s * 63, 222, 14), V3(s * 65, 160, 12), V3(s * 68, 80, 6)], v => lerp(23, 19, v) + 2 * Math.sin(v * PI), 16, 10, { jit: { u: 0.2, v: 0.2, n: 0.8 } }), CH(cLeg, 'skin'));
    const bx = s * 68;
    // shaft
    rig.add(ft, grid((u, v, p) => { const a = u * TAU, y = lerp(92, 44, v), rx = 31 + 1.2 * v, rz = 33 + 1.5 * v; p.set(bx + Math.sin(a) * rx, y, 2 + Math.cos(a) * rz); }, 30, 5, { wrap: true, jit: { u: 0.25, v: 0.25, n: 1.0 } }), CH(cBoot, 'leather', [0, 0, 1, 0.45]));
    // foot: rounded rectangle sections from the sole up to the ankle, the toe box sloping back
    const toeZ = pw([[0, 99], [0.25, 97], [0.45, 88], [0.65, 68], [0.85, 46], [1, 36]], 0.7);
    const footSec = (y) => { const t = clamp((y - 9) / 53); return { wx: lerp(37, 31, t), zb: lerp(-36, -33, t), zf: toeZ(t)[0] }; };
    rig.add(ft, grid((u, v, p) => {
      const a = u * TAU, y = lerp(9, 62, Math.pow(v, 0.85)), S = footSec(y), c = Math.cos(a), sn = Math.sin(a), e = 0.55;
      const ex = Math.sign(sn) * Math.pow(Math.abs(sn), e), ez = Math.sign(c) * Math.pow(Math.abs(c), e);
      const zc = (S.zf + S.zb) / 2, zr = (S.zf - S.zb) / 2;
      let x = ex * S.wx, z = zc + ez * zr; if (c > 0) { const toe = Math.pow(c, 2.2); x *= 1 - 0.18 * toe; }
      p.set(bx + x, y + (c > 0.3 ? -3 * (1 - v) * c : 0), z);
    }, 28, 8, { wrap: true, jit: { u: 0.25, v: 0.25, n: 1.0 } }), CH(cBoot, 'leather', [0, 0.45, 1, 1]));
    // sole + welt and the heel block
    const sole = (u, v, p, grow, y0, y1) => { const a = u * TAU, S = footSec(9), c = Math.cos(a), sn = Math.sin(a), e = 0.55; const ex = Math.sign(sn) * Math.pow(Math.abs(sn), e), ez = Math.sign(c) * Math.pow(Math.abs(c), e), zc = (S.zf + S.zb) / 2, zr = (S.zf - S.zb) / 2 + grow; let x = ex * (S.wx + grow); if (c > 0) x *= 1 - 0.18 * Math.pow(c, 2.2); p.set(bx + x, lerp(y0, y1, v), zc + ez * zr); };
    rig.add(ft, grid((u, v, p) => sole(u, v, p, 3, 10, 0), 32, 2, { wrap: true }), SW('#4a2a20', 'leather'));
    rig.add(ft, grid((u, v, p) => { sole(u, 1, p, 3 * (1 - v), 0, 0); }, 32, 2, { wrap: true, flip: false }), SW('#2e1812', 'leather'));
    rig.add(ft, T(rbox(68, 22, 40, 8, 6), [bx, 11, -16]), SW('#3d2219', 'leather'));
    // instep strap
    rig.add(ft, grid((u, v, p) => { const a = u * TAU, y = lerp(50, 42, v), S = footSec(y), c = Math.cos(a), sn = Math.sin(a), e = 0.55; const ex = Math.sign(sn) * Math.pow(Math.abs(sn), e), ez = Math.sign(c) * Math.pow(Math.abs(c), e); p.set(bx + ex * (S.wx + 2), y, (S.zf + S.zb) / 2 + ez * ((S.zf - S.zb) / 2 + 2)); }, 40, 2, { wrap: true }), CH(cCuff, 'leather'));
    // folded cuff with studs
    const cuffG = grid((u, v, p) => { const a = u * TAU, y = lerp(128, 87, v), r = lerp(39.5, 37, v); p.set(bx + Math.sin(a) * r, y, 2 + Math.cos(a) * r * 1.0); }, 28, 3, { wrap: true, jit: { u: 0.2, v: 0.2, n: 0.9 } });
    const { body: cb, rim: cr } = shell(cuffG, 3.5, ['top', 'bot']);
    rig.add(ft, cb, CH(cCuff, 'leather')); rig.add(ft, cr, SW(PAL.cuffD, 'leather'));
    for (const [a, r, y] of [[0, 7.5, 107], [PI, 7.5, 107], [1.05, 3.6, 116], [-1.05, 3.6, 116], [1.05, 3.6, 98], [-1.05, 3.6, 98], [2.1, 3.6, 107], [-2.1, 3.6, 107]]) {
      const n = V3(Math.sin(a), 0, Math.cos(a));
      rig.add(ft, T(ell(r, r, r * 0.65, 10, 5), [bx + n.x * 39.5, y, 2 + n.z * 39.5], [0, a, 0]), SW(PAL.goldM, 'metal'));
    }
  }

  // ================================================================ arms, cuffs, hands
  const cSleeve = A.chart(240, 120, (P, w, h) => { cloth(P, w, h, { cell: 18 }); }, 'sleeve');
  const cCuffA = A.chart(220, 60, (P, w, h) => {
    P.base(PAL.sleeve).facets([PAL.sleeveD, PAL.sleeveL, PAL.sleeve, '#6a3a3a'], 12, 0.55);
    P.ink('#e0a070', k => { k.globalAlpha = 0.6; k.fillRect(-5, 0, w + 10, 2.5); k.fillRect(-5, h - 3, w + 10, 3); });
    P.ink('#2e1616', k => { k.globalAlpha = 0.6; k.setLineDash([3, 3]); for (const y of [7, h - 8]) { k.beginPath(); k.moveTo(0, y); k.lineTo(w, y); k.stroke(); } }, 1);
  }, 'armcuff');
  for (const s of [1, -1]) {
    const L = s > 0 ? 'L' : 'R', a = ARM(s);
    const ua = bone('upperArm' + L, chest, a.S.x, a.S.y, a.S.z), la = bone('lowerArm' + L, ua, a.E.x, a.E.y, a.E.z), hd = bone('hand' + L, la, a.W.x, a.W.y, a.W.z);
    rig.add(ua, T(ell(24, 24, 24, 14, 8), [a.S.x, a.S.y, a.S.z]), CH(cSleeve));
    rig.add(ua, tube([a.S, a.E.clone().lerp(a.S, -0.06)], v => lerp(23, 20, v), 14, 8, { jit: { u: 0.2, v: 0.2, n: 0.8 } }), CH(cSleeve));
    rig.add(la, tube([a.E.clone().lerp(a.W, -0.08), a.W], v => lerp(20, 17, v), 14, 8, { jit: { u: 0.2, v: 0.2, n: 0.8 } }), CH(cSleeve));
    // the turned-back cuff: a short flared tube with real thickness
    const dir = a.W.clone().sub(a.E).normalize(), c0 = a.W.clone().addScaledVector(dir, -44), c1 = a.W.clone().addScaledVector(dir, 4);
    const cg = tube([c0, c1], v => lerp(22, 26.5, v) + 1.5 * Math.sin(v * PI), 16, 4, { jit: { u: 0.2, v: 0.2, n: 0.8 } });
    const { body: cb, rim: cr } = shell(cg, 3.2, ['top', 'bot']);
    rig.add(la, cb, CH(cCuffA, 'leather')); rig.add(la, cr, SW('#d89a68', 'leather'));
    // hand: palm toward the leg, thumb forward, fingers relaxed
    const H = handGeo().map(g => T(g, [0, 0, 0], [0, 0, 0], 1.22));
    for (const g of H) {
      const fdir = a.F.clone().sub(a.W).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V3(0, -1, 0), fdir);
      if (s < 0) mirrorX(g);
      g.applyQuaternion(q); g.translate(a.W.x, a.W.y, a.W.z);
      rig.add(hd, g, SW(PAL.skin, 'skin'));
    }
  }
  function handGeo() { // built for her left hand (+x side): palm faces -x, thumb toward +z; origin at the wrist
    const out = [], J = { jit: { u: 0.15, v: 0.15, n: 0.3 } };
    out.push(T(ell(7.5, 19, 14, 14, 10, { warp: p => { if (p.y > 8) p.y = 8 + (p.y - 8) * 0.5; p.x += -0.04 * p.z * p.z / 14; } }), [0, -17, 0]));
    const F = [[10, 27], [3.5, 30], [-3, 28], [-9, 22]];
    F.forEach(([zf, Lf], i) => {
      const sp = 1 + 0.06 * i, x0 = -0.5;
      out.push(tube([V3(x0, -30, zf), V3(x0 - 1.5, -30 - Lf * 0.4, zf * sp), V3(x0 - 4, -30 - Lf * 0.75, zf * sp * 1.04), V3(x0 - 6.5, -30 - Lf, zf * sp * 1.05)], v => lerp(3.5, 2.6, v), 8, 8, J));
    });
    out.push(tube([V3(-2, -8, 10), V3(-4, -18, 16), V3(-6.5, -28, 18.5), V3(-8, -35, 18)], v => lerp(4.5, 3, v), 8, 8, J));
    return out;
  }

  // ================================================================ bell cluster on the belt (swings)
  const bellChain = bone('bellChain', spine, 0, beltY - 12, beltFront + 4);
  {
    const z0 = beltFront + 11, links = (p0, p1, n, r = 3.2, t = 1.0) => {
      for (let i = 0; i < n; i++) {
        const tt = (i + 0.5) / n, c = p0.clone().lerp(p1, tt), d = p1.clone().sub(p0).normalize();
        const g = torus(r, t, 4, 8); T(g, [0, 0, 0], [0, i % 2 ? PI / 2 : 0, 0], [1, 1.5, 1]);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d)); g.translate(c.x, c.y, c.z);
        rig.add(bellChain, g, SW(PAL.goldM, 'metal'));
      }
    };
    const ring = V3(0, 440, z0 + 3);
    links(V3(0, beltY - 12, beltFront + 4), V3(0, ring.y + 9, z0 + 2), 5);
    rig.add(bellChain, T(torus(9, 2.2, 8, 28), [ring.x, ring.y, ring.z], [0, 0, 0]), SW(PAL.goldM, 'metal'));
    const bells = [[V3(-15, 401, z0 + 3), 1.0, 0.12], [V3(12, 397, z0 + 8), 0.98, -0.1]];
    for (const [top, sc, tilt] of bells) {
      links(V3(ring.x + Math.sign(top.x) * 4, ring.y - 8, ring.z), top.clone().add(V3(0, 4, 0)), 4, 2.6, 0.9);
      handBell(rig, bellChain, top, 40 * sc, tilt);
    }
  }
  function handBell(rig, b, top, Hh, tilt) {
    const prof = pw([[0, 0.5, 0], [0.12, 7.5, -1.5], [0.3, 9.5, -8], [0.6, 11.5, -22], [0.85, 15.5, -34], [0.95, 17.5, -38.5], [1, 17.2, -40]], 0.6);
    const g = lathe(v => { const [r, y] = prof(v); return [r * Hh / 40, y * Hh / 40]; }, 18, 9, { diag: 'fixed' });
    const inner = lathe(v => { const [r, y] = prof(v); return [r * Hh / 40 * 0.9, y * Hh / 40 + 0.6]; }, 18, 6, { flip: true, diag: 'fixed' });
    const lip = T(torus(17.4 * Hh / 40, 1.6, 5, 18), [0, -39 * Hh / 40, 0], [PI / 2, 0, 0]);
    const band = T(torus(10.6 * Hh / 40, 1.1, 4, 16), [0, -16 * Hh / 40, 0], [PI / 2, 0, 0]);
    const loop = T(torus(3.2, 1.1, 6, 12), [0, 2.5, 0]);
    const clap = T(ell(4, 4, 4, 10, 6), [0, -36 * Hh / 40, 0]);
    for (const g2 of [g, inner, lip, band, loop, clap]) { T(g2, [0, 0, 0], [0, 0, tilt]); g2.translate(top.x, top.y, top.z); rig.add(b, g2, SW(g2 === inner ? PAL.goldDD : (g2 === band ? PAL.goldL : PAL.goldM), 'metal')); }
  }

  // ================================================================ brooch (teal gem in a gold oval)
  {
    const c = V3(0, 576, 86), tilt = -0.32;
    const put = g => { T(g, [0, 0, 0], [tilt, 0, 0]); g.translate(c.x, c.y, c.z); return g; };
    rig.add(neck, put(T(torus(12.5, 3.4, 6, 24), [0, 0, 0], [0, 0, 0], [1, 1.3, 1])), SW(PAL.goldM, 'metal'));
    rig.add(neck, put(T(ell(13, 17, 2.5, 20, 8), [0, 0, -2.5])), SW(PAL.goldD, 'metal'));
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; rig.add(neck, put(T(ell(1.6, 1.6, 1.6, 5, 3), [Math.sin(a) * 16, Math.cos(a) * 20.5, 0.6])), SW(PAL.goldL, 'metal')); }
    // the gem: a faceted cabochon (few, flat facets on purpose)
    rig.add(neck, put(ell(9, 12.5, 6.5, 10, 6, { warp: p => { if (p.z < 0) p.z *= 0.2; }, diag: 'fixed' })), SW(PAL.teal, 'gem'));
    rig.add(neck, put(T(ell(2.6, 3.4, 1, 8, 4), [-2.5, 4, 6.2])), SW(PAL.tealL, 'gem'));
  }

  // ================================================================ head, face (or shadow), hood
  const faceCol = chin ? PAL.skin : PAL.shadow;
  rig.add(head, T(ell(41, 50, 45, 24, 16, { warp: p => { if (p.y < 0) { const t = -p.y / 50; p.x *= 1 - 0.32 * t * t; p.z += 6 * t; } } }), [0, 686, 18]), SW(faceCol, chin ? 'skin' : 'cloth'));
  if (chin) {
    const cn = bone('chin', head, 0, 640, 60);
    rig.add(cn, T(ell(9.5, 2.4, 4, 14, 6), [0, 653, 61.5]), SW(PAL.lip, 'skin'));
    rig.add(cn, T(ell(8.5, 2.6, 3.6, 14, 6), [0, 648.5, 60.5]), SW(PAL.lip, 'skin'));
    rig.add(cn, T(ell(5, 7, 5, 10, 6), [0, 667, 64], [0.3, 0, 0]), SW(PAL.skin, 'skin'));
  }
  // the cowl: the hood around the face, gathering at the neck and lying on the shoulders under the first cape
  const cCowl = A.chart(560, 170, (P, w, h) => { cloth(P, w, h, { cell: 22 }); }, 'cowl');
  {
    const prof = pw([[0, 58, 724], [0.25, 64, 684], [0.5, 61, 646], [0.72, 48, 616], [1, 70, 588]]);
    const open = pw([[0, 0.78], [0.3, 0.76], [0.55, 0.6], [0.75, 0.3], [1, 0.12]]);
    const g = grid((u, v, p) => {
      const [h] = open(v), a = h + u * (TAU - 2 * h), [r, y] = prof(v);
      const f = 1 + 0.09 * Math.sin(a * 9 + 0.6) * sst(0.1, 0.9, v) + 0.03 * Math.sin(a * 17);
      p.set(Math.sin(a) * r * f, y + 4 * Math.cos(a * 9) * v, Math.cos(a) * r * f * 1.0 + 16);
    }, 48, 9, { jit: { u: 0.25, v: 0.25, n: 1.0 } });
    const { body, rim } = shell(g, 3, ['left', 'right', 'bot']);
    rig.add(neck, body, CH(cCowl)); rig.add(neck, rim, SW(PAL.plumD));
  }
  // the crown of the hood (under the band and horns) and the gold-trimmed band
  const ringY = a => 692 + 72 * Math.pow(Math.max(0, Math.cos(a)), 1.25) + 20 * Math.pow(Math.max(0, -Math.cos(a)), 1.2);
  const ringR = a => [76, Math.cos(a) > 0 ? 50 : 72];
  const ringP = (a, out, grow = 0) => { const [rx, rz] = ringR(a); out.set(Math.sin(a) * (rx + grow), ringY(a), Math.cos(a) * (rz + grow) + 6); return out; };
  const hemY = a => 632 + 46 * Math.pow(Math.max(0, Math.cos(a)), 1.6) - 18 * Math.max(0, -Math.cos(a));
  const hemR = a => [110, Math.cos(a) > 0 ? 82 : 100];
  const APEX = V3(0, 806, -8);
  const bandDir = a => { // the band lies on the hood: across it runs from the crown down onto the drape
    const r = ringP(a, V3()), [hx, hz] = hemR(a), hm = V3(Math.sin(a) * hx, hemY(a), Math.cos(a) * hz + 6);
    return hm.sub(r).normalize().add(r.clone().sub(APEX).normalize()).normalize();
  };
  const cCrown = A.chart(400, 120, (P, w, h) => { cloth(P, w, h, { cell: 26 }); }, 'crown');
  {
    const apex = APEX, rp = V3();
    rig.add(head, grid((u, v, p) => { const a = u * TAU; ringP(a, rp); const s = Math.sin(v * PI / 2), c = Math.cos(v * PI / 2); p.set(apex.x + (rp.x - apex.x) * s, rp.y + (apex.y - rp.y) * c, apex.z + (rp.z - apex.z) * s); const bul = 10 * Math.sin(v * PI); p.x += Math.sin(a) * bul; p.z += Math.cos(a) * bul * 0.8; }, 40, 8, { wrap: true, jit: { u: 0.25, v: 0.25, n: 1.5, hiN: 0.1 } }), CH(cCrown));
  }
  const cBand = A.chart(520, 26, (P, w, h) => {
    P.base('#6a3228').facets(['#4c2420', '#7e3e30', '#5a2a24'], 10, 0.5);
    P.ink(PAL.gold, k => { k.fillRect(-5, 0, w + 10, 3.2); k.fillRect(-5, h - 3.2, w + 10, 3.2); });
    goldInk(P, k => { for (let x = 10; x < w; x += 26) { k.lineWidth = 2; k.beginPath(); k.moveTo(x - 6, h / 2 - 6); k.lineTo(x + 6, h / 2 + 6); k.moveTo(x + 6, h / 2 - 6); k.lineTo(x - 6, h / 2 + 6); k.stroke(); for (const d of [-1, 1]) { k.beginPath(); k.arc(x + d * 13, h / 2, 1.6, 0, TAU); k.fill(); } } });
  }, 'band');
  {
    const rp = V3(), W2 = 24;
    const bandOut = (a, p, e) => p.add(V3(Math.sin(a), 0.55, Math.cos(a) * 1.2).normalize().multiplyScalar(e));
    const g = grid((u, v, p) => { const a = u * TAU; ringP(a, rp, 3); const d = bandDir(a); p.copy(rp).addScaledVector(d, (v - 0.5) * W2); bandOut(a, p, 4 + 3 * Math.abs(v - 0.5)); }, 72, 2, { wrap: true, jit: { u: 0.2, n: 0.4 } });
    rig.add(head, g, CH(cBand, 'leather'));
    for (const e of [W2 / 2, -W2 / 2]) {
      const pts = []; for (let i = 0; i < 96; i++) { const a = i / 96 * TAU; ringP(a, rp, 4); pts.push(bandOut(a, rp.clone().addScaledVector(bandDir(a), -e), 6)); }
      rig.add(head, tube(new THREE.CatmullRomCurve3(pts, true), 1.8, 5, 64), SW(PAL.gold, 'trim'));
    }
    // the little gold cross at the top of the band (front view)
    const top = V3(); ringP(0, top, 5); bandOut(0, top, 7);
    rig.add(head, T(ell(4.5, 4.5, 2, 8, 4), [top.x, top.y, top.z + 1]), SW(PAL.goldL, 'metal'));
  }
  // the pleated drape that hangs from the band over her face (closed all round)
  const cDrape = A.chart(760, 150, (P, w, h) => {
    cloth(P, w, h, { cell: 20 });
    const n = 24;
    goldInk(P, k => {
      for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * w; sprig(k, x, h - 10, h * (i % 2 ? 0.38 : 0.55), 0, { pairs: 3, lw: 1.7, leaf: 8 }); }
      star(k, 0.5 * w * 0 + w * 0.02, h * 0.55, 8, 8, 0.4); star(k, w * 0.98, h * 0.55, 8, 8, 0.4);
      // the stitched dots down the centre front
      for (let y = 10; y < h * 0.6; y += 9) { k.beginPath(); k.arc(1.5, y, 1.8, 0, TAU); k.fill(); k.beginPath(); k.arc(w - 1.5, y, 1.8, 0, TAU); k.fill(); }
    });
    goldEdge(P, w, h, 5);
  }, 'drape');
  {
    const k = 24, half = TAU / (2 * k), keys = []; for (let m = 0; m <= 2 * k; m++) keys.push(m * half);
    const us = stations(keys, 1).map(a => a / TAU), keyU = new Set(keys.map(a => Math.round(a / TAU * 1e6)));
    const rp = V3();
    const g = grid((u, v, p) => {
      const a = u * TAU; ringP(a, rp, 4); const [hx, hz] = hemR(a), hy = hemY(a);
      const z = tri(a * k / TAU), pleat = (2 * z - 1) * lerp(1.5, 6.5, v), tip = -6 * z * Math.pow(v, 6);
      const s = Math.pow(v, 0.9), bul = 7 * Math.sin(v * PI);
      const x = lerp(rp.x, Math.sin(a) * hx, s), zz = lerp(rp.z - 6, Math.cos(a) * hz, s), y = lerp(rp.y, hy, v) + tip;
      const L = Math.hypot(x, zz) || 1;
      p.set(x + x / L * (pleat + bul), y, zz + zz / L * (pleat + bul) + 6);
    }, us, range(0, 1, 8), { wrap: true, jit: { u: 0.25, v: 0.25, n: 1.0, lockU: i => keyU.has(Math.round(us[i] * 1e6)) } });
    const { body, rim } = shell(g, 2.4, ['bot']);
    rig.add(head, body, CH(cDrape)); rig.add(head, rim, SW(PAL.gold, 'trim'));
  }
  // horns: fat, faceted, curling up, out and back; tips droop to the bells
  const cHorn = A.chart(300, 420, (P, w, h) => { P.base(PAL.horn).facets([PAL.hornL, PAL.hornD, PAL.horn, '#b05c76', '#7c3a4e'], 48, 0.45).mottle(PAL.plumR, 6, 60, 0.04); }, 'horn');
  for (const s of [1, -1]) {
    const L = s > 0 ? 'L' : 'R';
    const pts = [V3(s * 16, 768, 2), V3(s * 38, 794, -12), V3(s * 72, 804, -40), V3(s * 108, 792, -80), V3(s * 132, 762, -104), V3(s * 146, 736, -112), V3(s * 150, 716, -110)];
    const hb = bone('horn' + L, head, s * 30, 790, -6), tip = bone('hornTip' + L, hb, s * 150, 716, -112);
    const hr = pw([[0, 38], [0.22, 45], [0.5, 40], [0.75, 24], [0.92, 11], [1, 6.5]]);
    const tb = tube(pts, v => { const r = hr(v)[0]; return [r, r * 0.93]; }, 9, 13, { up: V3(0, 1, 0), jit: { u: 0.3, v: 0.25, n: 2.2, hiN: 0.05 } });
    rig.add(hb, tb, CH(cHorn, 'cloth', s > 0 ? [0, 0, 1, 1] : [1, 0, 0, 1]));
    // gold neck and the round jingle bell
    const bc = V3(s * 150, 690, -112);
    rig.add(tip, T(lathe(v => [lerp(6.5, 8.5, v) + 1.5 * Math.sin(v * PI), lerp(722, 711, v)], 18, 4, { diag: 'fixed' }), [bc.x, 0, bc.z]), SW(PAL.goldM, 'metal'));
    rig.add(tip, T(torus(5.6, 1.6, 6, 16), [bc.x, 713.5, bc.z], [PI / 2, 0, 0]), SW(PAL.goldL, 'metal'));
    jingle(rig, tip, bc, 22.5, s);
  }
  function jingle(rig, b, c, r, s) {
    // sphere with a raised rim round the middle and the dark slot (a round hole and a slit) underneath
    rig.add(b, T(ell(r, r * 0.96, r, 20, 12, { warp: (p, a, v) => { if (p.y < -r * 0.25 && Math.abs(p.x) < 2.6 && p.z > 0) p.z -= 2.5; } }), [c.x, c.y, c.z], [0, s * 0.35, 0]), SW(PAL.goldM, 'metal'));
    rig.add(b, T(torus(r * 1.02, 1.8, 5, 24), [c.x, c.y + 1, c.z], [PI / 2, 0, 0]), SW(PAL.goldL, 'metal'));
    const fz = V3(Math.sin(s * 0.35), 0, Math.cos(s * 0.35));
    const slot = T(rbox(3.6, r * 0.75, 4, 6, 6), [0, -r * 0.55, r * 0.86], [0.55, 0, 0]); T(slot, [0, 0, 0], [0, s * 0.35, 0]); slot.translate(c.x, c.y, c.z);
    rig.add(b, slot, SW('#1c0c06', 'metal'));
    const hole = T(ell(4.2, 4.2, 3, 10, 6), [0, -r * 0.2, r * 0.97], [0.2, 0, 0]); T(hole, [0, 0, 0], [0, s * 0.35, 0]); hole.translate(c.x, c.y, c.z);
    rig.add(b, hole, SW('#1c0c06', 'metal'));
  }

  const tris = rig.finish();
  return { root, bones, atlas: A, rig, tris, meshes: rig.meshes, stats };
}

export const MATERIALS = {
  cloth: { rough: 0.88, metal: 0 }, trim: { rough: 0.55, metal: 0.15 }, leather: { rough: 0.7, metal: 0 },
  metal: { rough: 0.38, metal: 0.55 }, skin: { rough: 0.7, metal: 0 }, gem: { rough: 0.15, metal: 0.1 },
};
