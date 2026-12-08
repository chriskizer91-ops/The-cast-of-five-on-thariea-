// kore_face_veil.js: Experiment (Dec 6, 2026; round 2 the same night): a sheer veil over the detailed Kore's face.
// An add-on for Coven of the Moon Faire's Kore (game/witches/kore/jester_kit.js, makeJester). Her own file is not changed:
// this is loaded after it and adds one more sheet of cloth to the model it is given.
//
//   const veil = addKoreFaceVeil(model);        // model: what makeJester(...) or MF_WITCHES.jester.raw(...) returns
//   veil.sheer = 0..1                           // 0 closed (her face barely shows) .. 1 open (her face reads clearly)
//   veil.layers = 1 | 2 | 3                     // how many thin sheets the veil is made of
//   veil.on = true | false                      // worn or not
//   veil.camera = camera                        // optional: lets the veil pick the right drawing order from every side
//                                               // (it falls back to model.camera, which Coven's hosts already set)
//   veil.triangles                              // triangles in the sheets now shown (counted as her own cloth is: once a sheet)
//
// Round 2 (Christopher, Dec 6: "drape more softly ... pulling the veil more around to the sides of her face"):
//   - it comes out from UNDER the cap's edge, all the way round the face opening (88 degrees each side, to just in front of
//     her ears), so there is no sewn top line and no gap beside her cheek; its sides hang under the falls of the great veil
//   - it hangs straight down from the cap's edge and rests over her nose like cloth, instead of standing out like an awning
//   - soft gathers under the cap that open into a few broad folds; a hem of uneven scallops that is not a ruled line
// (Round 1's file is kept beside this one as kore_face_veil.round1.js.)
//
// It is made the way her other veils are made (jester_kit.js, "cloth" and "the sheets themselves"): a sheet of particles
// pinned to a bone (here the head), a soft pull toward its laid-out shape, shapes it cannot pass through, fine pleats
// drawn on top of the coarse sheet, and the same sheer material (wine red shot with gold) as her great veil.
// Its picture is cut from the great veil's own painting (JESTER_TEX.veil), with a scalloped, gold-beaded hem in the
// kit's own trim style. If that painting is not loaded it paints a plain wine cloth with dotted gold lines instead.
//
// Nothing here steps by itself: the model's own animate() is wrapped, so the veil moves whenever she does.
//
// three.js versions: written for r128 (Coven's). It names nothing that the r187 bridge of the earlier experiment
// (experiments/coven-in-eleven-altars/source/coven_chars.js) does not already bridge. The see-through amount is read
// through the veil's own shader lines (its own uv, so neither `vUv` nor `vMapUv` is used). See "version" notes below.
//
// Experiment: (Dec 7, 2026, the test meadow) THE VEIL NOW STAYS OVER HER FACE WHEN SHE MOVES.
// Christopher, Dec 7, after playing the meadow at 10 to 12 frames a second: "Also Kores veil is flopping so much when she
// moves that her face ends up showing." This is the veil-and-brim file (round 2) with four changes; that file is untouched.
// The interface is exactly the same: addKoreFaceVeil(model) and its handle (sheer, layers, on, camera, triangles, remove).
//   1. It rides with her head (CARRY). The cloth used to be loose in the still air of the world, so every stop, turn, jump,
//      fall and dash threw it about with her full speed. Now nine tenths of her head's own movement is given to the cloth
//      as well; it feels only the last tenth, so it still sways and lags, but gently.
//   2. A leash (LEASH). No point of the veil may stray from its own laid-out place on her face by more than a set
//      distance, measured in her head's own space: at the hem 3 cm out from her face, 2 cm to either side, 2 cm down,
//      1 cm up; less higher up the cloth, nothing at the sewn edge. The hem hangs 4.5 cm below her chin, so whatever
//      she does, and however slow the frames are, the cloth cannot lift or swing clear of her face.
//   3. While she flies in the meadow's flying pose (the model's `fly.k`, if the host gives one; the arena does not, and
//      that is fine) the cloth is also held nearer its laid-out shape (HOLD), as if her hood kept the wind off it.
//   4. A long step in one frame (a dash at slow frames) no longer lays the veil afresh unless she moved over 3 m (it was 1 m).
// Every changed line is marked "Experiment:". The numbers are together just below (VEIL_FIX); opts.fix = false turns all
// four off (the veil as it was), which is how the before-and-after pictures were made.
function addKoreFaceVeil(J, opts) {
  'use strict';
  opts = opts || {};
  const T = (typeof window !== 'undefined' && window.THREE) || THREE;
  const PI = Math.PI, TAU = PI * 2, DEG = PI / 180;
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const sm = (e0, e1, x) => { const u = cl((x - e0) / (e1 - e0), 0, 1); return u * u * (3 - 2 * u); };
  const lin = (c) => new T.Color(c).convertSRGBToLinear();      // as the kit does (r128 takes material colours as linear values)
  let seed = 9091; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd();
  const SK = (J.debug && J.debug.SK) || {}, bone = (n) => SK[n] || (J.bones || []).find((b) => b.name === n);
  const HEAD = bone('head'), NECK = bone('neck'), SP3 = bone('spine3');
  if (!HEAD) throw new Error('addKoreFaceVeil: this model has no head bone');
  const PAL = { gold: '#d6a84e', goldHi: '#f5d98a', orange: '#d98a3a' };      // the kit's own golds (its PAL)

  // ------------------------------------------------------------------ her head, as the kit shapes it
  // Copied from the kit so the veil can follow the cap's edge exactly: the skull (HC, HR), the middle line of her face
  // (FACE_MID), how the face turns back toward the ears (FACE_V), the cap's edge (CAP_EDGE), and headPoint without the small
  // features (the kit leaves them out too whenever a surface is "grown" off the skin, as the cap is by 7.5 mm).
  const HC = [0, 1.555, 0.002], HR = { x: 0.070, yT: 0.092, yB: 0.140, zF: 0.0985, zB: 0.083 };
  const FACE_MID = [[1.4174, 0.0825], [1.4200, 0.0861], [1.4240, 0.0887], [1.4300, 0.0884], [1.4380, 0.0891], [1.4454, 0.0908], [1.4520, 0.0921], [1.4586, 0.0941], [1.4630, 0.0952], [1.4680, 0.0954],
    [1.4747, 0.0956], [1.4800, 0.0956], [1.4900, 0.0947], [1.5000, 0.0943], [1.5100, 0.0948], [1.5220, 0.0946], [1.5300, 0.0964], [1.5387, 0.1000], [1.5500, 0.0989], [1.5550, 0.0985]];
  const FACE_V = [[1.4150, 0.30], [1.4300, 0.40], [1.4450, 0.44], [1.4586, 0.40], [1.4760, 0.22], [1.4975, 0.02], [1.5246, -0.12], [1.5400, -0.10], [1.5550, 0]];
  const CAP_EDGE = [[-1, 1.432], [-0.3, 1.440], [0, 1.452], [0.276, 1.482], [0.446, 1.5246], [0.62, 1.553], [0.78, 1.5615], [1, 1.5625]];
  const spline = (Kp, x) => {
    const m = Kp.length; let i = 0; while (i < m - 2 && Kp[i + 1][0] < x) i++;
    const x0 = Kp[i][0], x1 = Kp[i + 1][0], dx = x1 - x0, t = cl((x - x0) / dx, 0, 1), t2 = t * t, t3 = t2 * t, v0 = Kp[i][1], v1 = Kp[i + 1][1];
    const m0 = i > 0 ? (v1 - Kp[i - 1][1]) / (x1 - Kp[i - 1][0]) : (v1 - v0) / dx, m1 = i < m - 2 ? (Kp[i + 2][1] - v0) / (Kp[i + 2][0] - x0) : (v1 - v0) / dx;
    return (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * dx * m0 + (-2 * t3 + 3 * t2) * v1 + (t3 - t2) * dx * m1;
  };
  const SIN9 = Math.sqrt(1 - 0.81), SN9 = Math.pow(SIN9, 0.60), snLow = (sp, t) => (t > 0.9 ? SN9 * Math.pow(sp / SIN9, 0.40) : Math.pow(sp, 0.60));
  const T_CHIN = (HC[1] - FACE_MID[0][0]) / HR.yB, SN_CHIN = snLow(Math.sqrt(1 - T_CHIN * T_CHIN), T_CHIN), RZ_CHIN = FACE_MID[0][1] - 0.050 * T_CHIN * T_CHIN * T_CHIN;
  function headPt(a, Y, g) {                         // a: angle from the front toward her left; Y: height; g: how far off the skin
    const yn = cl((Y - HC[1]) / (Y >= HC[1] ? HR.yT : HR.yB), -1, 1), s = Math.sin(a), c = Math.cos(a), t = Math.max(0, -yn), sp = Math.sqrt(1 - yn * yn), sn = yn < 0 ? snLow(sp, t) : sp;
    const x = ((HR.x * sn) * (1 - 0.16 * sm(0.5, 1.0, t)) + g * Math.min(1, sn * 3)) * s, zc = 0.050 * t * t * t; let z;
    if (c < 0) z = zc * (1 - 0.95 * sm(0, -0.9, c)) + (HR.zB + g) * sn * c;
    else { const rz = (yn >= 0 ? HR.zF * sn : t > T_CHIN ? RZ_CHIN * sn / SN_CHIN : spline(FACE_MID, Y) - zc) + g * Math.min(1, sn * 3), v = yn >= 0 ? 0 : spline(FACE_V, Y); z = zc + rz * (c - v * s * s * Math.pow(c, 1.5)); }
    return [HC[0] + x, Y, HC[2] + z];
  }
  const capEdge = (a) => { const c = Math.cos(a); for (let i = 1; i < CAP_EDGE.length; i++) if (c <= CAP_EDGE[i][0]) { const p = CAP_EDGE[i - 1], q = CAP_EDGE[i]; return lerp(p[1], q[1], (c - p[0]) / (q[0] - p[0])); } return 1.5625; };

  // ------------------------------------------------------------------ the sheet: where it hangs
  // Each column of the sheet starts 4 mm above the cap's edge, between the cap and her skin (hidden), comes out just under
  // the cap's rolled edge, and from there hangs straight down. Three small things shape the hang:
  //   - over her nose it is carried forward far enough to clear the tip (a real veil rests on the nose; this one stops 7 mm short)
  //   - toward its front corners it widens a little going down, as hanging cloth does (the meadow painting's veil is wider at the hem)
  //   - the hem dips and rises a few millimetres, and lifts at the sides to sit on top of her ruff, under the falls
  const A_HALF = (opts.halfAngle || 88) * DEG, HEM_FRONT = opts.hemY || 1.372, HEM_SIDE = 1.409;
  const NC = opts.cols || 37, NR = opts.rows || 23, n = NC * NR, K = opts.pleatK || 3;
  const NOSE_OUT = opts.noseOut == null ? 0.0135 : opts.noseOut, FLARE = opts.flare == null ? 0.075 : opts.flare;
  const angOf = (c) => lerp(-A_HALF, A_HALF, c / (NC - 1));
  const hemY = (a) => { const d = Math.abs(a) / DEG, side = sm(50, 70, d); return lerp(HEM_FRONT + 0.0045 * Math.sin(a * 5.3 + 0.7) + 0.003 * Math.sin(a * 11.0 + 2.1), HEM_SIDE, side); };
  const colPts = [];                                  // the laid-out place of every point, column by column
  for (let c = 0; c < NC; c++) {
    const a = angOf(c), d = Math.abs(a) / DEG, yE = capEdge(a), P0 = headPt(a, yE + 0.004, 0.0045), P1 = headPt(a, yE - 0.0075, 0.0085), yH = hemY(a), pts = [P0, P1];
    const fl = FLARE * sm(15, 50, d) * (1 - sm(60, 78, d)) * Math.sign(a);
    for (let r = 2; r < NR; r++) {
      const y = lerp(P1[1], yH, (r - 1) / (NR - 2)), x = P1[0] + fl * (P1[1] - y);
      pts.push([x, y, P1[2] + NOSE_OUT * sm(1.5555, 1.494, y) * Math.exp(-Math.pow(x / 0.040, 2))]);
    }
    colPts.push(pts);
  }
  const restPt = (c, r) => colPts[c][r];
  // how firmly each row is held to its laid-out place: the two rows under the cap are sewn; the next few ease off; below that the cloth hangs.
  // The short sides under the falls are held more firmly all the way down (see where `pin` is filled), so a hop cannot flip them up.
  const pinOf = (r) => (r < 2 ? 1 : r < 6 ? [0.8, 0.5, 0.28, 0.14][r - 2] : lerp(0.06, 0.02, (r - 6) / (NR - 7)));

  // particles (world space, like the kit's cloth), each skinned to the head for its laid-out place
  const pos = new Float32Array(n * 3), prev = new Float32Array(n * 3), tgt = new Float32Array(n * 3), tgt0 = new Float32Array(n * 3);
  const pin = new Float32Array(n), loc = new Float32Array(n * 3), rowF = new Float32Array(n), id = (c, r) => r * NC + c;
  const HR0 = HEAD.userData.rest;
  for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) { const i = id(c, r), p = restPt(c, r); loc[i * 3] = p[0] - HR0.x; loc[i * 3 + 1] = p[1] - HR0.y; loc[i * 3 + 2] = p[2] - HR0.z; pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; pin[i] = Math.max(pinOf(r), r < 2 ? 1 : 0.30 * sm(56, 76, Math.abs(angOf(c)) / DEG)); rowF[i] = r / (NR - 1); }
  // links: along, across, both diagonals, and every second point (to resist creasing), as in the kit
  const ci = [], cj = [], cl0 = [], ck = [], BEND = 0.12;
  const link = (i, j, k) => { ci.push(i); cj.push(j); cl0.push(Math.hypot(pos[i * 3] - pos[j * 3], pos[i * 3 + 1] - pos[j * 3 + 1], pos[i * 3 + 2] - pos[j * 3 + 2])); ck.push(k); };
  for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) {
    if (c < NC - 1) link(id(c, r), id(c + 1, r), 1);
    if (r < NR - 1) link(id(c, r), id(c, r + 1), 1);
    if (c < NC - 1 && r < NR - 1) { link(id(c, r), id(c + 1, r + 1), 0.5); link(id(c + 1, r), id(c, r + 1), 0.5); }
    if (c < NC - 2) link(id(c, r), id(c + 2, r), BEND);
    if (r < NR - 2) link(id(c, r), id(c, r + 2), BEND);
  }
  const VL = new Float32Array(n); for (let r = 1; r < NR; r++) for (let c = 0; c < NC; c++) { const p = restPt(c, r), q = restPt(c, r - 1); VL[id(c, r)] = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * 1.004; }
  const CI = new Uint32Array(ci), CJ = new Uint32Array(cj), CL = new Float32Array(cl0), CK = new Float32Array(ck), NCON = CI.length;

  // what the veil cannot pass through. Capsules ride on bones, as in the kit (its own head capsule stops short of her nose and
  // is wider than her cheeks, so the veil has its own). Round 2 lies close to her face, so the face is also given one rounded
  // shape of its own (an ellipsoid: her brow-to-jaw, cheek to cheek), and her ruff a flat-topped drum, worked out in the bone's own space.
  const MARGIN = 0.005, COLL = [];
  const collider = (b, a, e, r0, r1) => { if (!b) return; const R = b.userData.rest; COLL.push({ b, la: new T.Vector3(a[0] - R.x, a[1] - R.y, a[2] - R.z), lb: new T.Vector3(e[0] - R.x, e[1] - R.y, e[2] - R.z), r0, r1: r1 == null ? r0 : r1 }); };
  collider(HEAD, [0, 1.472, 0.0850], [0, 1.506, 0.0835], 0.0330, 0.0290);        // nose: the tip is 0.116 forward at y 1.488
  collider(HEAD, [0, 1.425, 0.0600], [0, 1.462, 0.0660], 0.0370);                // lips and chin
  collider(SP3, [-0.075, 1.25, -0.004], [0.075, 1.25, -0.004], 0.112);           // chest
  const ELL = [{ c: [0 - HR0.x, 1.500 - HR0.y, 0.018 - HR0.z], r: [0.0640 + MARGIN, 0.0850 + MARGIN, 0.0820 + MARGIN] },       // her face, brow to jaw (in the head bone's space)
    { c: [0 - HR0.x, 1.560 - HR0.y, 0.012 - HR0.z], r: [0.0730 + MARGIN, 0.1000 + MARGIN, 0.0925 + MARGIN] }];                      // her skull under the cap: keeps cloth from bunching up into her forehead in a jump
  const NR0 = NECK ? NECK.userData.rest : null, RUFF = NECK ? { c: [0 - NR0.x, 0, -0.006 - NR0.z], y0: 1.330 - NR0.y, y1: 1.4035 - NR0.y, r: 0.0905, kx: 1.07, kz: 0.95 } : null;
  const NCOLL = COLL.length, cW = new Float32Array(NCOLL * 6), cW0 = new Float32Array(NCOLL * 6), cS = new Float32Array(NCOLL * 8), _v = new T.Vector3();
  const headInv = new T.Matrix4(), neckInv = new T.Matrix4();
  function updateColliders(first) {
    for (let k = 0; k < NCOLL; k++) {
      const c = COLL[k], o = k * 6; if (!first) for (let i = 0; i < 6; i++) cW0[o + i] = cW[o + i];
      _v.copy(c.la).applyMatrix4(c.b.matrixWorld); cW[o] = _v.x; cW[o + 1] = _v.y; cW[o + 2] = _v.z;
      _v.copy(c.lb).applyMatrix4(c.b.matrixWorld); cW[o + 3] = _v.x; cW[o + 4] = _v.y; cW[o + 5] = _v.z;
      if (first) for (let i = 0; i < 6; i++) cW0[o + i] = cW[o + i];
    }
    headInv.copy(HEAD.matrixWorld).invert(); if (NECK) neckInv.copy(NECK.matrixWorld).invert();
  }
  function lerpColliders(f) {
    for (let k = 0; k < NCOLL; k++) {
      const o = k * 6, q = k * 8, ax = cW0[o] + (cW[o] - cW0[o]) * f, ay = cW0[o + 1] + (cW[o + 1] - cW0[o + 1]) * f, az = cW0[o + 2] + (cW[o + 2] - cW0[o + 2]) * f;
      cS[q] = ax; cS[q + 1] = ay; cS[q + 2] = az; cS[q + 3] = cW0[o + 3] + (cW[o + 3] - cW0[o + 3]) * f - ax; cS[q + 4] = cW0[o + 4] + (cW[o + 4] - cW0[o + 4]) * f - ay; cS[q + 5] = cW0[o + 5] + (cW[o + 5] - cW0[o + 5]) * f - az;
      const l2 = cS[q + 3] * cS[q + 3] + cS[q + 4] * cS[q + 4] + cS[q + 5] * cS[q + 5]; cS[q + 6] = l2 > 1e-10 ? 1 / l2 : 0; cS[q + 7] = Math.sqrt(l2) + Math.max(COLL[k].r0, COLL[k].r1);
    }
  }
  function targets() {
    tgt0.set(tgt); const e = HEAD.matrixWorld.elements;
    for (let i = 0; i < n; i++) { const a = i * 3, x = loc[a], y = loc[a + 1], z = loc[a + 2]; tgt[a] = e[0] * x + e[4] * y + e[8] * z + e[12]; tgt[a + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; tgt[a + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
  }
  // Experiment: the numbers of the fix (see the note at the top of this file)
  const FIX = opts.fix !== false, VEIL_FIX = { carry: FIX ? 0.90 : 0, leash: FIX, out: 0.030, inn: 0.015, side: 0.020, down: 0.020, up: 0.010, hold: FIX ? 0.35 : 0, far: FIX ? 3.0 : 1.0 };
  const tl = new Float32Array(n * 3); let HOLD = 0;       // Experiment: tl: where each point's laid-out place was at the last small step; HOLD: the extra hold while she flies
  const WIND = new T.Vector3(), WALK_WIND = opts.walkWind == null ? 0.4 : opts.walkWind, H_SUB = 1 / 120, GRAV = 0.62 * 9.81, KEEP = 1 - 0.018, FLUT = 0.6;
  function substep(h, f, time, iters) {
    const h2 = h * h, gy = -GRAV * h2, wx = WIND.x * h2, wy = WIND.y * h2, wz = WIND.z * h2;
    for (let i = 0; i < n; i++) {
      const a = i * 3, p = Math.max(pin[i], HOLD);       // Experiment: HOLD (0 unless she is flying)
      const tx = tgt0[a] + (tgt[a] - tgt0[a]) * f, ty = tgt0[a + 1] + (tgt[a + 1] - tgt0[a + 1]) * f, tz = tgt0[a + 2] + (tgt[a + 2] - tgt0[a + 2]) * f;
      // Experiment: the cloth rides with her head: most of the way its laid-out place has just moved is given to the point (and to where it was, so no speed is added)
      { const k = VEIL_FIX.carry, cx = (tx - tl[a]) * k, cy = (ty - tl[a + 1]) * k, cz = (tz - tl[a + 2]) * k; pos[a] += cx; pos[a + 1] += cy; pos[a + 2] += cz; prev[a] += cx; prev[a + 1] += cy; prev[a + 2] += cz; tl[a] = tx; tl[a + 1] = ty; tl[a + 2] = tz; }
      if (p >= 1) { prev[a] = pos[a]; prev[a + 1] = pos[a + 1]; prev[a + 2] = pos[a + 2]; pos[a] = tx; pos[a + 1] = ty; pos[a + 2] = tz; continue; }
      const x = pos[a], y = pos[a + 1], z = pos[a + 2], fr = rowF[i];
      const g = FLUT * fr * (0.55 * Math.sin(time * 1.7 + x * 5.1 + y * 3.3) + 0.45 * Math.sin(time * 2.9 + z * 6.3 - y * 2.1));
      let nx = x + (x - prev[a]) * KEEP + wx * (1 + g) * fr + g * 0.35 * h2, ny = y + (y - prev[a + 1]) * KEEP + gy + wy * fr, nz = z + (z - prev[a + 2]) * KEEP + wz * (1 + g) * fr + g * 0.25 * h2;
      nx += (tx - nx) * p; ny += (ty - ny) * p; nz += (tz - nz) * p;
      prev[a] = x; prev[a + 1] = y; prev[a + 2] = z; pos[a] = nx; pos[a + 1] = ny; pos[a + 2] = nz;
    }
    for (let it = 0; it < iters; it++) for (let k = 0; k < NCON; k++) {
      const i = CI[k], j = CJ[k], a = i * 3, b = j * 3, dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < 1e-7) continue; const st = CK[k]; if (st < 1 && d < CL[k]) continue;
      const wi = pin[i] >= 1 ? 0 : 1, wj = pin[j] >= 1 ? 0 : 1, ws = wi + wj; if (ws === 0) continue;
      const s = (d - CL[k]) / d * (st < 1 ? st : 1) / ws;
      if (wi) { pos[a] += dx * s; pos[a + 1] += dy * s; pos[a + 2] += dz * s; }
      if (wj) { pos[b] -= dx * s; pos[b + 1] -= dy * s; pos[b + 2] -= dz * s; }
    }
    // hanging cloth must not stretch: down each column, no point may be farther from the one above than the cloth is long there
    for (let r = 2; r < NR; r++) for (let c = 0; c < NC; c++) {
      const i = r * NC + c; if (pin[i] >= 1) continue; const a = i * 3, b = a - NC * 3, L = VL[i], dx = pos[a] - pos[b], dy = pos[a + 1] - pos[b + 1], dz = pos[a + 2] - pos[b + 2], d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > L * L) { const k = L / Math.sqrt(d2); pos[a] = pos[b] + dx * k; pos[a + 1] = pos[b + 1] + dy * k; pos[a + 2] = pos[b + 2] + dz * k; }
    }
    const he = headInv.elements, hw = HEAD.matrixWorld.elements, ne = neckInv.elements, nw = NECK ? NECK.matrixWorld.elements : null;
    for (let i = 0; i < n; i++) {
      if (pin[i] >= 1) continue;
      const a = i * 3; let x = pos[a], y = pos[a + 1], z = pos[a + 2], hit = false;
      for (let k = 0; k < NCOLL; k++) {                                              // capsules
        const q = k * 8, C = COLL[k], px = x - cS[q], py = y - cS[q + 1], pz = z - cS[q + 2], R = cS[q + 7] + MARGIN;
        if (px * px + py * py + pz * pz > R * R) continue;
        let t = (px * cS[q + 3] + py * cS[q + 4] + pz * cS[q + 5]) * cS[q + 6]; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = px - cS[q + 3] * t, dy = py - cS[q + 4] * t, dz = pz - cS[q + 5] * t, r2 = C.r0 + (C.r1 - C.r0) * t + MARGIN, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < r2 * r2 && d2 > 1e-12) { const d = Math.sqrt(d2), s = r2 / d; x = cS[q] + cS[q + 3] * t + dx * s; y = cS[q + 1] + cS[q + 4] * t + dy * s; z = cS[q + 2] + cS[q + 5] * t + dz * s; hit = true; }
      }
      for (let e = 0; e < ELL.length; e++) {                                          // her face and skull: rounded shapes, in the head's own space
        const E = ELL[e], lx = he[0] * x + he[4] * y + he[8] * z + he[12] - E.c[0], ly = he[1] * x + he[5] * y + he[9] * z + he[13] - E.c[1], lz = he[2] * x + he[6] * y + he[10] * z + he[14] - E.c[2];
        const ux = lx / E.r[0], uy = ly / E.r[1], uz = lz / E.r[2], q2 = ux * ux + uy * uy + uz * uz;
        if (q2 < 1 && q2 > 1e-8) { const s = 1 / Math.sqrt(q2), mx = lx * s + E.c[0], my = ly * s + E.c[1], mz = lz * s + E.c[2]; x = hw[0] * mx + hw[4] * my + hw[8] * mz + hw[12]; y = hw[1] * mx + hw[5] * my + hw[9] * mz + hw[13]; z = hw[2] * mx + hw[6] * my + hw[10] * mz + hw[14]; hit = true; }
      }
      if (RUFF) {                                                                     // her ruff: a drum with a flat top, in the neck's own space
        const lx = ne[0] * x + ne[4] * y + ne[8] * z + ne[12] - RUFF.c[0], ly = ne[1] * x + ne[5] * y + ne[9] * z + ne[13], lz = ne[2] * x + ne[6] * y + ne[10] * z + ne[14] - RUFF.c[2];
        if (ly > RUFF.y0 && ly < RUFF.y1 + MARGIN) {
          const sx = lx / RUFF.kx, sz = lz / RUFF.kz, rad = Math.sqrt(sx * sx + sz * sz), R = RUFF.r + MARGIN;
          if (rad < R) {
            let mx = lx, my = ly, mz = lz;
            if (RUFF.y1 + MARGIN - ly < R - rad) my = RUFF.y1 + MARGIN;               // nearer the top: lift onto it
            else if (rad > 1e-6) { const s = R / rad; mx = lx * s; mz = lz * s; }       // nearer the rim: push out
            mx += RUFF.c[0]; mz += RUFF.c[2];
            x = nw[0] * mx + nw[4] * my + nw[8] * mz + nw[12]; y = nw[1] * mx + nw[5] * my + nw[9] * mz + nw[13]; z = nw[2] * mx + nw[6] * my + nw[10] * mz + nw[14]; hit = true;
          }
        }
      }
      if (hit) { pos[a] = x; pos[a + 1] = y; pos[a + 2] = z; prev[a] += (x - prev[a]) * 0.35; prev[a + 1] += (y - prev[a + 1]) * 0.35; prev[a + 2] += (z - prev[a + 2]) * 0.35; }
    }
    // Experiment: the leash. How far a point is from its laid-out place is measured in her head's own space (x: to her side,
    // y: up, z: out from her face) and held inside a rounded limit that grows from nothing at the sewn edge to its full size at the hem.
    if (VEIL_FIX.leash) for (let i = 0; i < n; i++) {
      if (pin[i] >= 1) continue;
      const a = i * 3, fr = rowF[i], sx = pos[a] - tl[a], sy = pos[a + 1] - tl[a + 1], sz = pos[a + 2] - tl[a + 2];
      const lx = he[0] * sx + he[4] * sy + he[8] * sz, ly = he[1] * sx + he[5] * sy + he[9] * sz, lz = he[2] * sx + he[6] * sy + he[10] * sz;
      const rx = VEIL_FIX.side * fr + 0.002, ry = (ly > 0 ? VEIL_FIX.up : VEIL_FIX.down) * fr + 0.002, rz = (lz > 0 ? VEIL_FIX.out : VEIL_FIX.inn) * fr + 0.002;
      const q2 = (lx / rx) * (lx / rx) + (ly / ry) * (ly / ry) + (lz / rz) * (lz / rz);
      if (q2 > 1) {
        const s = 1 / Math.sqrt(q2), mx = lx * s, my = ly * s, mz = lz * s;
        const x = tl[a] + hw[0] * mx + hw[4] * my + hw[8] * mz, y = tl[a + 1] + hw[1] * mx + hw[5] * my + hw[9] * mz, z = tl[a + 2] + hw[2] * mx + hw[6] * my + hw[10] * mz;
        prev[a] += (x - pos[a]) * 0.8; prev[a + 1] += (y - pos[a + 1]) * 0.8; prev[a + 2] += (z - pos[a + 2]) * 0.8;       // most of the speed that carried it out is taken off, so it does not bounce on the limit
        pos[a] = x; pos[a + 1] = y; pos[a + 2] = z;
      }
    }
  }

  // ------------------------------------------------------------------ what is drawn: up to three thin sheets, softly folded
  // The particles are coarse. What is drawn is K times finer, pushed OUT along the sheet's normal (never in, so a fold cannot
  // dip into her face) by a fixed pattern: fine gathers just under the cap, opening into a few broad, uneven folds toward the hem.
  // Each layer is the same sheet set a little farther out, so layers can never cross each other (which is what makes stacked
  // sheer cloth flicker). The outer layers are cut a little shorter, like tiers.
  const MAXL = 3, GAP = opts.gap || 0.004, SHORTER = opts.shorter == null ? 0.07 : opts.shorter;
  const FC = (NC - 1) * K + 1, FR = (NR - 1) * K + 1, fn = FC * FR, gpos = new Float32Array(n * 3), gnor = new Float32Array(n * 3);
  const p0 = new Float32Array(fn * 3), n0 = new Float32Array(fn * 3), tp = new Float32Array(NR * FC * 3), tn = new Float32Array(NR * FC * 3), dd = new Float32Array(fn), gk = new Float32Array(fn);
  // across the cloth (u) and up it (v) are measured in metres along the laid-out sheet, so the painting is not squeezed where columns are short
  const colLen = [], arc = [0]; let LREF = 0;
  for (let c = 0; c < NC; c++) { let L = 0; const cum = [0]; for (let r = 1; r < NR; r++) { const p = restPt(c, r), q = restPt(c, r - 1); L += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); cum.push(L); } colLen.push({ L, cum }); if (c) { const p = restPt(c, 1), q = restPt(c - 1, 1); arc.push(arc[c - 1] + Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); } }
  LREF = colLen[(NC - 1) >> 1].L; const ARC = arc[NC - 1];
  const fU = new Float32Array(fn), fV = new Float32Array(fn);
  const BROAD = opts.fold == null ? 0.0058 : opts.fold, N_BROAD = 8.5, FINE = 0.0015, N_FINE = 36;
  for (let fr = 0; fr < FR; fr++) for (let fc = 0; fc < FC; fc++) {
    const k = fr * FC + fc, c0 = Math.min(NC - 2, (fc / K) | 0), tc = fc / K - c0, r0 = Math.min(NR - 2, (fr / K) | 0), tr = fr / K - r0;
    const u = lerp(arc[c0], arc[c0 + 1], tc) / ARC, len = lerp(colLen[c0].L, colLen[c0 + 1].L, tc), down = lerp(lerp(colLen[c0].cum[r0], colLen[c0].cum[r0 + 1], tr), lerp(colLen[c0 + 1].cum[r0], colLen[c0 + 1].cum[r0 + 1], tr), tc);
    fU[k] = u; fV[k] = (len - down) / LREF;                                         // v: 0 at the hem, about 1 where the middle column goes under the cap
    const ang = Math.abs(lerp(angOf(c0), angOf(c0 + 1), tc)) / DEG, wing = 1 - 0.72 * sm(52, 72, ang), d = Math.max(0, down - 0.0125);   // d: metres below the cap's edge
    const broad = BROAD * sm(0.015, 0.15, d) * (0.72 + 0.28 * Math.sin(TAU * 3.1 * u + 1.0)) * (0.5 + 0.5 * Math.sin(TAU * N_BROAD * u + 1.25 * Math.sin(TAU * 1.3 * u + 0.5) + 5.0 * d + 0.4));
    const fine = FINE * sm(0.0, 0.012, d) * (1 - sm(0.03, 0.11, d)) * (0.5 + 0.5 * Math.sin(TAU * N_FINE * u + 0.9 + 0.8 * Math.sin(TAU * 4.3 * u)));
    dd[k] = wing * (broad + fine) + 0.0016 * Math.pow(cl(down / len, 0, 1), 5) * (0.5 + 0.5 * Math.sin(TAU * (N_BROAD * 2 + 3) * u + 0.6));
    gk[k] = sm(0.004, 0.02, d) * (1 - 0.55 * sm(52, 72, ang));                      // layers sit closer together under the cap and under the falls
  }
  // the sheet is drawn as three parts, so each can take its own place in the drawing order: the front panel, and the two sides
  // (beyond 44 degrees) that hang under the falls of the great veil. See order() below.
  const cSplit = Math.round((NC - 1) * (1 - 44 / (A_HALF / DEG)) / 2), fSplitA = cSplit * K, fSplitB = (NC - 1 - cSplit) * K;
  const PARTS = [{ name: 'right', f0: 0, f1: fSplitA, side: -1 }, { name: 'front', f0: fSplitA, f1: fSplitB, side: 0 }, { name: 'left', f0: fSplitB, f1: FC - 1, side: 1 }];
  const partIdx = PARTS.map((P) => { const out = []; for (let fr = 0; fr < FR - 1; fr++) for (let fc = P.f0; fc < P.f1; fc++) { const A = fr * FC + fc, B = A + 1, D = A + FC, E = D + 1; out.push(A, D, B, B, D, E); } return out; });
  const TRIS = partIdx.reduce((a, x) => a + x.length / 3, 0);
  const layers = [];
  for (let L = 0; L < MAXL; L++) {
    const fpos = new Float32Array(fn * 3), fnor = new Float32Array(fn * 3), fuv = new Float32Array(fn * 2), s = SHORTER * L;
    for (let k = 0; k < fn; k++) { fuv[k * 2] = fU[k]; fuv[k * 2 + 1] = fV[k] * (1 + s) - s; }
    const aPos = new T.BufferAttribute(fpos, 3), aNor = new T.BufferAttribute(fnor, 3), aUv = new T.BufferAttribute(fuv, 2);
    const geos = partIdx.map((idx) => { const g = new T.BufferGeometry(); g.setAttribute('position', aPos); g.setAttribute('normal', aNor); g.setAttribute('uv', aUv); g.setIndex(fn > 65535 ? new T.Uint32BufferAttribute(idx, 1) : new T.Uint16BufferAttribute(idx, 1)); return g; });
    layers.push({ geos, aPos, aNor, fpos, fnor, off: GAP * L, amp: 1 + 0.10 * L, meshes: [] });
  }
  function finish(count) {
    for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) {       // the coarse sheet and its normals (pointing away from her face)
      const i = r * NC + c, il = r * NC + Math.max(0, c - 1), ir = r * NC + Math.min(NC - 1, c + 1), iu = Math.max(0, r - 1) * NC + c, idn = Math.min(NR - 1, r + 1) * NC + c;
      const ax = pos[ir * 3] - pos[il * 3], ay = pos[ir * 3 + 1] - pos[il * 3 + 1], az = pos[ir * 3 + 2] - pos[il * 3 + 2], bx = pos[idn * 3] - pos[iu * 3], by = pos[idn * 3 + 1] - pos[iu * 3 + 1], bz = pos[idn * 3 + 2] - pos[iu * 3 + 2];
      const nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      gpos[i * 3] = pos[i * 3]; gpos[i * 3 + 1] = pos[i * 3 + 1]; gpos[i * 3 + 2] = pos[i * 3 + 2]; gnor[i * 3] = nx / l; gnor[i * 3 + 1] = ny / l; gnor[i * 3 + 2] = nz / l;
    }
    const W3 = FC * 3;
    for (let r = 0; r < NR; r++) for (let fc = 0; fc < FC; fc++) {
      const c0 = Math.min(NC - 2, (fc / K) | 0), t = fc / K - c0, a = (r * NC + c0) * 3, k = (r * FC + fc) * 3;
      for (let q = 0; q < 3; q++) { tp[k + q] = gpos[a + q] + (gpos[a + 3 + q] - gpos[a + q]) * t; tn[k + q] = gnor[a + q] + (gnor[a + 3 + q] - gnor[a + q]) * t; }
    }
    for (let fr = 0; fr < FR; fr++) { const r0 = Math.min(NR - 2, (fr / K) | 0), t = fr / K - r0, ra = r0 * W3, ko = fr * W3; for (let j = 0; j < W3; j++) { p0[ko + j] = tp[ra + j] + (tp[ra + W3 + j] - tp[ra + j]) * t; n0[ko + j] = tn[ra + j] + (tn[ra + W3 + j] - tn[ra + j]) * t; } }
    for (let L = 0; L < count; L++) {
      const Y = layers[L], fpos = Y.fpos, fnor = Y.fnor, off = Y.off, amp = Y.amp;
      for (let fr = 0; fr < FR; fr++) for (let fc = 0; fc < FC; fc++) {
        const k = fr * FC + fc, k3 = k * 3, kl = fc > 0 ? k - 1 : k, kr = fc < FC - 1 ? k + 1 : k, d = dd[k] * amp + off * gk[k];
        const ex = p0[kr * 3] - p0[kl * 3], ey = p0[kr * 3 + 1] - p0[kl * 3 + 1], ez = p0[kr * 3 + 2] - p0[kl * 3 + 2], sl = (dd[kr] - dd[kl]) * amp / (ex * ex + ey * ey + ez * ez + 1e-9);
        let nx = n0[k3], ny = n0[k3 + 1], nz = n0[k3 + 2]; const nl = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= nl; ny *= nl; nz *= nl;
        fpos[k3] = p0[k3] + nx * d; fpos[k3 + 1] = p0[k3 + 1] + ny * d; fpos[k3 + 2] = p0[k3 + 2] + nz * d;
        fnor[k3] = nx - sl * ex; fnor[k3 + 1] = ny - sl * ey; fnor[k3 + 2] = nz - sl * ez;
      }
      Y.aPos.needsUpdate = true; Y.aNor.needsUpdate = true;
    }
  }

  // ------------------------------------------------------------------ the painting
  // Two pictures: the cloth's colours, and a "mask" that says, for every point, red: is there cloth here (the scalloped
  // hem is cut out of it), green: how much gold work (which stays solid when the cloth goes sheer), blue: how dense the weave.
  // The picture is as wide as the whole sheet round her face (about 0.33 m) and as tall as its middle column (about 0.19 m).
  const TH = opts.texSize || 896, TW = Math.round(TH * cl(ARC / LREF, 1, 2.2) / 32) * 32;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const cCol = mk(TW, TH), gC = cCol.getContext('2d'), cMask = mk(TW, TH), gM = cMask.getContext('2d');
  const cGold = mk(TW, TH), gG = cGold.getContext('2d', { willReadFrequently: true }), cCut = mk(TW, TH), gK = cCut.getContext('2d', { willReadFrequently: true });
  const tCol = new T.CanvasTexture(cCol), tMask = new T.CanvasTexture(cMask);
  if ('colorSpace' in tCol) tCol.colorSpace = 'srgb'; else tCol.encoding = 3001;     // version: r128 says encoding = sRGBEncoding (3001); r152 and later say colorSpace
  tCol.anisotropy = 8; tMask.anisotropy = 8; tCol.wrapS = tCol.wrapT = tMask.wrapS = tMask.wrapT = T.ClampToEdgeWrapping;
  const dot = (g, x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  // the hem's edge: a row of round scallops of uneven width and depth, so it does not read as a ruled line
  const PXM = TW / ARC, HEM_PX = 0.0115 * PXM, SC = [];                              // PXM: pixels a metre
  { let x = -rr(0, 0.012) * PXM; while (x < TW) { const w = rr(0.014, 0.024) * PXM; SC.push({ x0: x, w, cusp: HEM_PX * rr(0.85, 1.3), bulge: HEM_PX * rr(0.5, 0.82) }); x += w; } SC.push({ x0: x, w: 1, cusp: HEM_PX, bulge: 0 }); }
  const edgeY = (x) => { let i = 0; while (i < SC.length - 2 && SC[i + 1].x0 <= x) i++; const s = SC[i], u = cl((x - s.x0) / s.w, 0, 1); return TH - 3 - (lerp(s.cusp, SC[i + 1].cusp, u) - s.bulge * Math.sqrt(Math.max(0, 1 - Math.pow(2 * u - 1, 2)))); };
  function trims() {
    // where there is cloth: everything above the scalloped edge
    gK.fillStyle = '#000'; gK.fillRect(0, 0, TW, TH); gK.fillStyle = '#fff'; gK.beginPath(); gK.moveTo(0, 0); gK.lineTo(TW, 0);
    for (let x = TW; x >= 0; x -= 2) gK.lineTo(x, edgeY(x)); gK.closePath(); gK.fill();
    const both = (fn) => { fn(gC, false); fn(gG, true); };
    const tw = 0.0052 * PXM;                         // the kit's hem trim: a solid cord, a row of beads, a fine orange line
    both((q, al) => {
      q.lineJoin = 'round'; q.lineCap = 'round';
      q.strokeStyle = al ? '#fff' : PAL.gold; q.lineWidth = tw * 0.34; q.beginPath(); for (let x = 0; x <= TW; x += 2) { const y = edgeY(x) - tw * 0.17; if (x === 0) q.moveTo(x, y); else q.lineTo(x, y); } q.stroke();
      for (let x = tw * 0.3; x < TW; x += tw * 0.62) dot(q, x, edgeY(x) - tw * 0.72, tw * 0.19, al ? '#fff' : PAL.goldHi);
      q.strokeStyle = al ? '#ddd' : PAL.orange; q.lineWidth = tw * 0.11; q.beginPath(); for (let x = 0; x <= TW; x += 2) { const y = edgeY(x) - tw * 1.14; if (x === 0) q.moveTo(x, y); else q.lineTo(x, y); } q.stroke();
      for (const s of SC) dot(q, s.x0 + s.w * 0.5, edgeY(s.x0 + s.w * 0.5) - tw * 1.75, tw * 0.24, al ? '#fff' : PAL.goldHi);     // a small gold drop over the low point of each scallop
      // the side edges hang under the falls beside her ears and carry no trim: a gold line there showed through the cloth from the front
    });
  }
  function pack(weaveFrom) {                         // gold, cut and weave into one picture
    const G = gG.getImageData(0, 0, TW, TH).data, Kc = gK.getImageData(0, 0, TW, TH).data, C = weaveFrom ? gC.getImageData(0, 0, TW, TH).data : null, out = gM.createImageData(TW, TH), o = out.data;
    for (let i = 0; i < o.length; i += 4) { o[i] = Kc[i]; o[i + 1] = G[i]; o[i + 2] = C ? cl(40 + 2.6 * (0.3 * C[i] + 0.59 * C[i + 1] + 0.11 * C[i + 2]), 0, 255) : 128; o[i + 3] = 255; }
    gM.putImageData(out, 0, 0); tCol.needsUpdate = true; tMask.needsUpdate = true;
  }
  function paintPlain() {                            // no painting to cut from: wine cloth, soft streaks, dotted gold lines (the kit's veilTex, in short)
    const gr = gC.createLinearGradient(0, 0, 0, TH); gr.addColorStop(0, '#5a0c3a'); gr.addColorStop(0.55, '#78144e'); gr.addColorStop(1, '#8e2064'); gC.fillStyle = gr; gC.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 220; i++) { const x = rnd() * TW, w = rr(1, TW * 0.008), y0 = rnd() * TH * 0.8, l = rr(TH * 0.1, TH * 0.5), sg = gC.createLinearGradient(0, y0, 0, y0 + l), c = rnd() < 0.5 ? '192,64,160' : '42,6,32'; sg.addColorStop(0, 'rgba(' + c + ',0)'); sg.addColorStop(0.5, 'rgba(' + c + ',' + rr(0.08, 0.25) + ')'); sg.addColorStop(1, 'rgba(' + c + ',0)'); gC.fillStyle = sg; gC.fillRect(x, y0, w, l); }
    gG.fillStyle = '#000'; gG.fillRect(0, 0, TW, TH);
    const ns = Math.round(ARC / 0.018), gold = [PAL.gold, PAL.goldHi, PAL.orange];
    for (let i = 1; i < ns; i++) { const x = (i / ns) * TW, step = TH / (90 + (i % 3) * 16), r = 0.0005 * PXM; for (let y = rnd() * step; y < TH; y += step) { const jx = (rnd() - 0.5) * r * 0.6, r2 = r * rr(0.7, 1.25); dot(gC, x + jx, y, r2, rnd() < 0.25 ? PAL.goldHi : gold[i % 3]); dot(gG, x + jx, y, r2, '#fff'); } }
    trims(); pack(false);
  }
  // Cut from the great veil's painting: the part to one side of its middle band (dotted lines and fine vines, no crescent, and
  // stopping short of its edge trim). The strip is laid from the middle of her face outward and then again in mirror (the kit
  // tiles its painted swatches the same way), and the whole is mirrored so both sides of her face match.
  // src: [x0, y1 (the hem end), x1] as shares of the painting; scale: painting pixels a metre across and down, as in round 1.
  const SRC = opts.src || [0.592, 0.868, 0.948], SRC_PXM = [2870, 2430];
  function paintFrom(im, ia) {
    const sx = SRC[0] * im.width, sw = (SRC[2] - SRC[0]) * im.width, sh = Math.min(SRC[1] * im.height, LREF * SRC_PXM[1] * im.height / 1152), sy = SRC[1] * im.height - sh;
    const dw = sw / (SRC_PXM[0] * im.width / 768) * PXM, H2 = TW / 2;              // the strip's width on the veil's picture
    const half = (g, img) => {
      const t = mk(H2, TH), q = t.getContext('2d'); q.imageSmoothingQuality = 'high';
      for (let i = 0, x = 0; x < H2; i++, x += dw) { if (i % 2 === 0) q.drawImage(img, sx, sy, sw, sh, x, 0, dw, TH); else { q.save(); q.translate(x + dw, 0); q.scale(-1, 1); q.drawImage(img, sx, sy, sw, sh, 0, 0, dw, TH); q.restore(); } }
      g.drawImage(t, H2, 0); g.save(); g.translate(H2, 0); g.scale(-1, 1); g.drawImage(t, 0, 0); g.restore();
    };
    half(gC, im);
    gC.save(); gC.globalCompositeOperation = 'multiply'; gC.fillStyle = '#d2b4c8'; gC.fillRect(0, 0, TW, TH); gC.restore();     // the kit's wash over this painting
    // the painting's own see-through picture: grey is bare cloth (about 0.66), white is gold work
    const tmp = mk(TW, TH), gt = tmp.getContext('2d', { willReadFrequently: true }); half(gt, ia);
    const A = gt.getImageData(0, 0, TW, TH), d = A.data;
    for (let i = 0; i < d.length; i += 4) { const v = cl((d[i] - 180) / (218 - 180), 0, 1) * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    gG.putImageData(A, 0, 0);
    trims(); pack(true);
  }
  paintPlain();
  const BAKED = opts.textures !== undefined ? opts.textures : (typeof window !== 'undefined' ? window.JESTER_TEX : null);
  if (BAKED && BAKED.veil && BAKED.veilA) {
    const im = new Image(), ia = new Image(); let k = 0; const go = () => { if (++k === 2) { try { paintFrom(im, ia); } catch (e) { /* keep the plain cloth */ } } };
    im.onload = go; ia.onload = go; im.src = BAKED.veil; ia.src = BAKED.veilA;
  }

  // ------------------------------------------------------------------ the material: her great veil's, with a see-through amount that can change
  // The numbers are the kit's SHEER (buildMantles): red shot with gold, a soft rim. The kit bakes how see-through a veil is
  // into its picture; here it is a number the shader reads (uVeilCloth), so it can change every frame at no cost.
  const SHEER = { glow: '#d8486e', emi: 0.22, sheen: '#f0b464', sheenK: 0.20, rough: 0.5, shot: { c: '#f0b450', k: 0.72, p: 1.25 } };
  const U = { cloth: [0, 1, 2].map(() => ({ value: 0.5 })), gold: { value: 1 }, shade: { value: 1 }, mask: { value: tMask }, sheenC: { value: lin(SHEER.sheen) }, shotC: { value: lin(SHEER.shot.c) } };
  function material(L, side) {
    const m = new T.MeshStandardMaterial({ map: tCol, transparent: true, depthWrite: false, roughness: SHEER.rough, metalness: 0.05, emissive: lin(SHEER.glow), emissiveMap: tCol, emissiveIntensity: SHEER.emi, side });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uVeilCloth = U.cloth[L]; sh.uniforms.uVeilGold = U.gold; sh.uniforms.uVeilShade = U.shade; sh.uniforms.uVeilMask = U.mask; sh.uniforms.uVSheenC = U.sheenC; sh.uniforms.uVShotC = U.shotC;
      // version: `uv` is the mesh's own first uv in every three.js version; the veil carries it to the fragment itself
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vVeilUv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvVeilUv = uv;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vVeilUv; uniform sampler2D uVeilMask; uniform float uVeilCloth; uniform float uVeilGold; uniform float uVeilShade; uniform vec3 uVSheenC; uniform vec3 uVShotC; float gVeilGold;')
        // how see-through: bare cloth by the slider (a little denser where the weave is, and where it is gathered under the cap: the top 4 cm),
        // gold work nearly solid, nothing below the scalloped hem
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= mix( uVeilShade, 1.0, gVeilGold );')
        .replace('#include <alphamap_fragment>', 'vec4 vm = texture2D( uVeilMask, vVeilUv );\n gVeilGold = vm.g;\n diffuseColor.rgb *= mix( uVeilShade, 1.0, vm.g );\n float vCloth = clamp( uVeilCloth * ( 0.80 + 0.40 * vm.b ), 0.0, 1.0 );\n vCloth = 1.0 - pow( 1.0 - vCloth, 1.0 + 1.1 * smoothstep( 0.78, 1.0, vVeilUv.y ) );\n diffuseColor.a *= mix( vCloth, max( vCloth, uVeilGold ), vm.g ) * vm.r * step( 0.0, vVeilUv.y );')
        // cloth seen at a slant shows more thread, so it hides more (folds and the veil's sides read denser); then the kit's shot-silk and rim
        .replace('#include <tonemapping_fragment>', 'float sNV = saturate( abs( dot( normalize( vViewPosition ), normal ) ) );\n gl_FragColor.a = mix( 1.0 - pow( 1.0 - gl_FragColor.a, 1.0 / max( 0.45, sNV ) ), gl_FragColor.a, gVeilGold );\n float sT = smoothstep( 0.10, 0.85, pow( 1.0 - sNV, ' + SHEER.shot.p.toFixed(2) + ' ) ) * ' + SHEER.shot.k.toFixed(2) + ';\n float sL = dot( gl_FragColor.rgb, vec3( 0.3, 0.59, 0.11 ) );\n gl_FragColor.rgb = mix( gl_FragColor.rgb, uVShotC * ( sL * 2.6 + 0.015 ), sT * ( 1.0 - gVeilGold ) );\n gl_FragColor.rgb += uVSheenC * ( pow( 1.0 - sNV, 2.2 ) * ' + SHEER.sheenK.toFixed(2) + ' * ( 0.35 + 0.65 * saturate( normal.y * 0.5 + 0.5 ) ) );\n#include <tonemapping_fragment>');
    };
    m.customProgramCacheKey = () => 'koreFaceVeil' + L;
    return m;
  }
  const group = new T.Group(); group.name = 'kore-face-veil';
  for (let L = 0; L < MAXL; L++) for (const side of [T.BackSide, T.FrontSide]) {
    const mat = material(L, side);
    PARTS.forEach((P, pi) => {
      const mesh = new T.Mesh(layers[L].geos[pi], mat); mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false; mesh.name = 'face-veil-' + (L + 1) + '-' + P.name + (side === T.BackSide ? '-in' : '-out');
      mesh.userData.back = side === T.BackSide; mesh.userData.part = P; mesh.userData.layer = L; layers[L].meshes.push(mesh); group.add(mesh);
    });
  }
  // her cloth lives in her `fx` group, in world space (the kit works it out there); the veil joins it
  let home = null; if (J.fx) J.fx.traverse((o) => { if (!home && o.name === 'jester-cloth') home = o; });
  (home || J.fx || J.root).add(group);

  // ------------------------------------------------------------------ the three settings
  const S = { sheer: opts.sheer == null ? 0 : opts.sheer, layers: opts.layers || 1, on: opts.on !== false, camera: opts.camera || null, back: false, near: { '-1': true, '1': true } };
  // closed: about nine tenths of what is behind the cloth is hidden; open: about one sixth. With more layers each sheet
  // is thinner, so that the whole stack hides the same amount: what changes is the depth and the gold, not how dark it is.
  const A_CLOSED = opts.closed == null ? 0.90 : opts.closed, A_OPEN = opts.open == null ? 0.16 : opts.open, SHADE_CLOSED = opts.shade == null ? 0.55 : opts.shade;
  function apply() {
    const A = lerp(A_CLOSED, A_OPEN, cl(S.sheer, 0, 1)), nL = cl(S.layers | 0, 1, MAXL), each = 1 - Math.pow(1 - A, 1 / nL);
    for (let L = 0; L < MAXL; L++) { U.cloth[L].value = each; for (const m of layers[L].meshes) m.visible = S.on && L < nL; }
    U.gold.value = lerp(0.96, 0.70, cl(S.sheer, 0, 1));       // the gold work fades a little as the veil opens, so dots do not sit on her eyes
    U.shade.value = lerp(SHADE_CLOSED, 1, sm(0, 0.8, S.sheer));   // closed, the cloth is dense and reads darker, as in the concept painting
    group.visible = S.on; order();
  }
  // Drawing order. Sheer cloth does not write depth, so the order things are drawn in is what decides which is in front.
  // Her other sheer cloth is drawn at orders 8 to 9.5 (the great veil and its top tier, behind her head) and 10 to 10.7 (the two
  // falls beside her face). The veil's three parts each take a place among them, by where the camera is round her head:
  //   - a side part lies UNDER the fall on its side, so it is drawn just before the falls (9.6) whenever the camera can see that
  //     side from outside; seen from the far side of her face it is beyond the far fall, so it is drawn after the falls (11)
  //   - the front panel is the nearest sheer thing from in front, so it is drawn after the falls (11)
  //   - from behind her ears everything of hers is in front of the veil, so all of it is drawn first (5.2)
  // Within a part: the insides of the sheets from the outer layer in, then the outsides from the inner layer out; that is back to
  // front from every side, because the layers never cross.
  function order() {
    for (let L = 0; L < MAXL; L++) for (const m of layers[L].meshes) {
      const sd = m.userData.part.side, base = S.back ? 5.2 : sd !== 0 && S.near[sd] ? 9.6 : 11;
      m.renderOrder = base + (m.userData.back ? (MAXL - 1 - L) * 0.01 : 0.05 + L * 0.01);
    }
  }
  const _c = new T.Vector3(), _p = new T.Vector3(), _rq = new T.Quaternion();
  function facing() {
    const cam = S.camera || J.camera; if (!cam) return;
    cam.getWorldPosition(_c).applyMatrix4(headInv);                                                  // where the camera is, in her head's own space
    const x = _c.x, z = _c.z - (0.03 - HR0.z), d = Math.hypot(x, z) || 1, xn = x / d, zn = z / d;    // round a point between her cheeks
    let ch = false;
    const back = S.back ? zn < -0.15 : zn < -0.19; if (back !== S.back) { S.back = back; ch = true; }                       // behind her ears (about 100 degrees round), with a small dead band
    for (const sd of [-1, 1]) { const was = S.near[sd], now = was ? sd * xn > -0.45 : sd * xn > -0.39; if (now !== was) { S.near[sd] = now; ch = true; } }   // the far side: more than about 25 degrees round the other way
    if (ch) order();
  }

  // ------------------------------------------------------------------ stepping with her
  let ready = false, lastX = 0, lastY = 0, lastZ = 0;
  function step(dt, time, wb, rb) {
    if (!S.on) { ready = false; return; }
    J.root.getWorldPosition(_p);
    if (!ready || Math.hypot(_p.x - lastX, _p.y - lastY, _p.z - lastZ) > VEIL_FIX.far) {       // Experiment: 3 m now (VEIL_FIX.far)                      // first frame, or she was moved far: lay the sheet afresh and let it settle
      updateColliders(true); targets(); tgt0.set(tgt); pos.set(tgt); prev.set(tgt); tl.set(tgt); lerpColliders(1);       // Experiment: tl
      for (let k = 0; k < 120; k++) substep(H_SUB, 1, time, 3);
      ready = true;
    }
    lastX = _p.x; lastY = _p.y; lastZ = _p.z;
    // the apparent wind the kit gives her other veils when she walks, at four tenths of its strength (at full strength it pressed the
    // veil flat onto her nose and mouth), plus whatever wind the host has set on her
    J.root.getWorldQuaternion(_rq); WIND.set(0, 0, -1).applyQuaternion(_rq).multiplyScalar(WALK_WIND * (2.6 * (wb || 0) + 3.2 * (rb || 0))); if (J.wind) WIND.add(J.wind);
    HOLD = J.fly ? VEIL_FIX.hold * (J.fly.k || 0) : 0;       // Experiment: firmer while she flies (the meadow's flying pose)
    updateColliders(false); targets();
    let nsub = Math.round(cl(dt, 0, 0.05) / H_SUB); nsub = cl(nsub, dt > 0 ? 1 : 0, 5);
    for (let s = 1; s <= nsub; s++) { const f = s / nsub; lerpColliders(f); substep(H_SUB, f, time, 3); }
    finish(cl(S.layers | 0, 1, MAXL)); facing();
  }
  const animate0 = J.animate;
  J.animate = function (phase, wb, t, dt, rb) { const r = animate0.call(J, phase, wb, t, dt, rb); step(dt > 0 ? Math.min(dt, 0.05) : 0, t, wb || 0, rb || 0); return r; };
  const reset0 = J.reset; if (reset0) J.reset = function () { ready = false; return reset0.apply(J, arguments); };

  apply();
  const api = {
    group, layersMax: MAXL, trianglesPerLayer: TRIS, particles: n,
    get sheer() { return S.sheer; }, set sheer(v) { S.sheer = cl(+v || 0, 0, 1); apply(); },
    get layers() { return S.layers; }, set layers(v) { S.layers = cl(v | 0, 1, MAXL); apply(); },
    get on() { return S.on; }, set on(v) { S.on = !!v; apply(); },
    get camera() { return S.camera; }, set camera(c) { S.camera = c || null; },
    get triangles() { return S.on ? TRIS * cl(S.layers | 0, 1, MAXL) : 0; },
    get front() { return !S.back; }, get orderState() { return (S.back ? 'behind' : 'front') + (S.near[-1] ? ' R' : ' r') + (S.near[1] ? 'L' : 'l'); },
    remove() { J.animate = animate0; if (reset0) J.reset = reset0; if (group.parent) group.parent.remove(group); },
    debug: { VEIL_FIX, pos, pin, COLL, layers, textures: { colour: cCol, mask: cMask }, U, restPt, NC, NR, FC, FR, K, capEdge, headPt, angOf, size: [ARC, LREF] }
  };
  J.faceVeil = api;
  return api;
}
if (typeof window !== 'undefined') window.addKoreFaceVeil = addKoreFaceVeil;
