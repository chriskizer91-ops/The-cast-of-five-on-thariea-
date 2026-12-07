// kore_face_veil.js: Experiment (Dec 6, 2026): a sheer veil over the detailed Kore's face.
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
// It is made the way her other veils are made (jester_kit.js, "cloth" and "the sheets themselves"): a sheet of particles
// pinned to a bone (here the head), a soft pull toward its laid-out shape, capsules it cannot pass through, fine pleats
// drawn on top of the coarse sheet, and the same sheer material (wine red shot with gold) as her great veil.
// Its picture is cut from the great veil's own painting (JESTER_TEX.veil), with a scalloped, gold-beaded hem in the
// kit's own trim style. If that painting is not loaded it paints a plain wine cloth with dotted gold lines instead.
//
// Nothing here steps by itself: the model's own animate() is wrapped, so the veil moves whenever she does.
//
// three.js versions: written for r128 (Coven's). It names nothing that the r187 bridge of the earlier experiment
// (experiments/coven-in-eleven-altars/source/coven_chars.js) does not already bridge. The see-through amount is read
// through the veil's own shader lines (its own uv, so neither `vUv` nor `vMapUv` is used). See "version" notes below.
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

  // ------------------------------------------------------------------ the sheet: where it hangs
  // Measured against her head in the kit (HC, HR, the cap's edge, the tip of her nose), in her rest pose, metres:
  //   the cap's front edge is at y 1.5625, 0.111 forward; the tip of her nose at y 1.488, 0.116 forward;
  //   her chin at y 1.417; the top of her ruff at about y 1.40; the falls of the great veil pass each cheek at x 0.088.
  // The veil is sewn along the front of the cap just above its edge, from temple to temple, leaves it forward so it
  // clears her nose by a finger's width, and hangs to her collar. Its side edges come down just inside the falls.
  const ZC = 0.002, A_HALF = (opts.halfAngle || 60) * DEG, Y_HEM = opts.hemY || 1.372;
  // the cap's edge, copied from the kit (CAP_EDGE): [cos of the angle from the front, height]. The veil's top is sewn 5 mm above it
  const CAP_EDGE = [[-1, 1.432], [-0.3, 1.440], [0, 1.452], [0.276, 1.482], [0.446, 1.5246], [0.62, 1.553], [0.78, 1.5615], [1, 1.5625]];
  const capEdge = (a) => { const c = Math.cos(a); for (let i = 1; i < CAP_EDGE.length; i++) if (c <= CAP_EDGE[i][0]) { const p = CAP_EDGE[i - 1], q = CAP_EDGE[i]; return lerp(p[1], q[1], (c - p[0]) / (q[0] - p[0])); } return 1.5625; };
  const topY = (a) => capEdge(a) + 0.005;
  const NC = opts.cols || 25, NR = opts.rows || 23, n = NC * NR, K = opts.pleatK || 3;
  // [how far down the sheet 0..1, half width, how far forward]
  const PROF = [[0, 0.0840, 0.1130], [0.05, 0.0862, 0.1172], [0.18, 0.0885, 0.1235], [0.36, 0.0900, 0.1275], [0.62, 0.0915, 0.1295], [1, 0.0930, 0.1305]];
  const prof = (x, q) => {                           // a smooth curve through the keys (the kit's own `spline`)
    const Kp = PROF, m = Kp.length; let i = 0; while (i < m - 2 && Kp[i + 1][0] < x) i++;
    const x0 = Kp[i][0], x1 = Kp[i + 1][0], dx = x1 - x0, t = cl((x - x0) / dx, 0, 1), t2 = t * t, t3 = t2 * t, v0 = Kp[i][q], v1 = Kp[i + 1][q];
    const m0 = i > 0 ? (v1 - Kp[i - 1][q]) / (x1 - Kp[i - 1][0]) : (v1 - v0) / dx, m1 = i < m - 2 ? (Kp[i + 2][q] - v0) / (Kp[i + 2][0] - x0) : (v1 - v0) / dx;
    return (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * dx * m0 + (-2 * t3 + 3 * t2) * v1 + (t3 - t2) * dx * m1;
  };
  // seen from above the sheet is a little squarer than an ellipse, as her brow and the cap's front are (the kit's FACE_V)
  const restPt = (c, r) => { const a = lerp(-A_HALF, A_HALF, c / (NC - 1)), sv = r / (NR - 1), s = Math.sin(a), co = Math.cos(a), y0 = topY(a); return [prof(sv, 1) * s, y0 - sv * (y0 - Y_HEM), ZC + prof(sv, 2) * (co + 0.12 * s * s * Math.pow(co, 1.5))]; };
  const pinOf = (r) => { const sv = r / (NR - 1); return r === 0 ? 1 : r < 5 ? [0.9, 0.6, 0.35, 0.18][r - 1] : lerp(0.075, 0.032, sv); };      // the top hand's width is held firmly, like a sewn band; below it the cloth hangs

  // particles (world space, like the kit's cloth), each skinned to the head for its laid-out place
  const pos = new Float32Array(n * 3), prev = new Float32Array(n * 3), tgt = new Float32Array(n * 3), tgt0 = new Float32Array(n * 3);
  const pin = new Float32Array(n), loc = new Float32Array(n * 3), rowF = new Float32Array(n), id = (c, r) => r * NC + c;
  const HR0 = HEAD.userData.rest;
  for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) { const i = id(c, r), p = restPt(c, r); loc[i * 3] = p[0] - HR0.x; loc[i * 3 + 1] = p[1] - HR0.y; loc[i * 3 + 2] = p[2] - HR0.z; pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; pin[i] = pinOf(r); rowF[i] = r / (NR - 1); }
  // links: along, across, both diagonals, and every second point (to resist creasing), as in the kit
  const ci = [], cj = [], cl0 = [], ck = [], BEND = 0.2;
  const link = (i, j, k) => { ci.push(i); cj.push(j); cl0.push(Math.hypot(pos[i * 3] - pos[j * 3], pos[i * 3 + 1] - pos[j * 3 + 1], pos[i * 3 + 2] - pos[j * 3 + 2])); ck.push(k); };
  for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) {
    if (c < NC - 1) link(id(c, r), id(c + 1, r), 1);
    if (r < NR - 1) link(id(c, r), id(c, r + 1), 1);
    if (c < NC - 1 && r < NR - 1) { link(id(c, r), id(c + 1, r + 1), 0.5); link(id(c + 1, r), id(c, r + 1), 0.5); }
    if (c < NC - 2) link(id(c, r), id(c + 2, r), BEND);
    if (r < NR - 2) link(id(c, r), id(c, r + 2), BEND);
  }
  const CI = new Uint32Array(ci), CJ = new Uint32Array(cj), CL = new Float32Array(cl0), CK = new Float32Array(ck), NCON = CI.length;

  // what the veil cannot pass through: capsules riding on her bones (the kit's own head capsule stops short of her nose)
  const COLL = [];
  const collider = (b, a, e, r0, r1) => { if (!b) return; const R = b.userData.rest; COLL.push({ b, la: new T.Vector3(a[0] - R.x, a[1] - R.y, a[2] - R.z), lb: new T.Vector3(e[0] - R.x, e[1] - R.y, e[2] - R.z), r0, r1: r1 == null ? r0 : r1 }); };
  collider(HEAD, [0, 1.470, 0.020], [0, 1.585, 0.012], 0.076);                    // skull and cheeks
  collider(HEAD, [0, 1.425, 0.058], [0, 1.530, 0.066], 0.048, 0.050);              // chin, lips, nose
  collider(NECK, [0, 1.345, -0.006], [0, 1.392, -0.006], 0.088);                  // the ruff at her throat
  collider(SP3, [-0.075, 1.25, -0.004], [0.075, 1.25, -0.004], 0.112);            // chest
  const NCOLL = COLL.length, cW = new Float32Array(NCOLL * 6), cW0 = new Float32Array(NCOLL * 6), cS = new Float32Array(NCOLL * 8), _v = new T.Vector3();
  function updateColliders(first) {
    for (let k = 0; k < NCOLL; k++) {
      const c = COLL[k], o = k * 6; if (!first) for (let i = 0; i < 6; i++) cW0[o + i] = cW[o + i];
      _v.copy(c.la).applyMatrix4(c.b.matrixWorld); cW[o] = _v.x; cW[o + 1] = _v.y; cW[o + 2] = _v.z;
      _v.copy(c.lb).applyMatrix4(c.b.matrixWorld); cW[o + 3] = _v.x; cW[o + 4] = _v.y; cW[o + 5] = _v.z;
      if (first) for (let i = 0; i < 6; i++) cW0[o + i] = cW[o + i];
    }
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
  const WIND = new T.Vector3(), H_SUB = 1 / 120, GRAV = 0.62 * 9.81, KEEP = 1 - 0.018, MARGIN = 0.007, FLUT = 0.5;
  function substep(h, f, time, iters) {
    const h2 = h * h, gy = -GRAV * h2, wx = WIND.x * h2, wy = WIND.y * h2, wz = WIND.z * h2;
    for (let i = 0; i < n; i++) {
      const a = i * 3, p = pin[i];
      const tx = tgt0[a] + (tgt[a] - tgt0[a]) * f, ty = tgt0[a + 1] + (tgt[a + 1] - tgt0[a + 1]) * f, tz = tgt0[a + 2] + (tgt[a + 2] - tgt0[a + 2]) * f;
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
    for (let i = 0; i < n; i++) {
      if (pin[i] >= 1) continue;
      const a = i * 3; let x = pos[a], y = pos[a + 1], z = pos[a + 2], hit = false;
      for (let k = 0; k < NCOLL; k++) {
        const q = k * 8, C = COLL[k], px = x - cS[q], py = y - cS[q + 1], pz = z - cS[q + 2], R = cS[q + 7] + MARGIN;
        if (px * px + py * py + pz * pz > R * R) continue;
        let t = (px * cS[q + 3] + py * cS[q + 4] + pz * cS[q + 5]) * cS[q + 6]; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = px - cS[q + 3] * t, dy = py - cS[q + 4] * t, dz = pz - cS[q + 5] * t, r2 = C.r0 + (C.r1 - C.r0) * t + MARGIN, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < r2 * r2 && d2 > 1e-12) { const d = Math.sqrt(d2), s = r2 / d; x = cS[q] + cS[q + 3] * t + dx * s; y = cS[q + 1] + cS[q + 4] * t + dy * s; z = cS[q + 2] + cS[q + 5] * t + dz * s; hit = true; }
      }
      if (hit) { pos[a] = x; pos[a + 1] = y; pos[a + 2] = z; prev[a] += (x - prev[a]) * 0.35; prev[a + 1] += (y - prev[a + 1]) * 0.35; prev[a + 2] += (z - prev[a + 2]) * 0.35; }
    }
  }

  // ------------------------------------------------------------------ what is drawn: up to three thin sheets, pleated
  // The particles are coarse. What is drawn is K times finer, pushed along the sheet's normal by a fixed pattern of soft
  // gathers (the kit's "pleats"). Each layer is the same sheet set a little farther out, so layers can never cross
  // each other (which is what makes stacked sheer cloth flicker). The outer layers are cut a little shorter, like tiers.
  const MAXL = 3, GAP = opts.gap || 0.0045, SHORTER = opts.shorter == null ? 0.07 : opts.shorter;
  const FC = (NC - 1) * K + 1, FR = (NR - 1) * K + 1, fn = FC * FR, gpos = new Float32Array(n * 3), gnor = new Float32Array(n * 3);
  const p0 = new Float32Array(fn * 3), n0 = new Float32Array(fn * 3), tp = new Float32Array(NR * FC * 3), tn = new Float32Array(NR * FC * 3), dd = new Float32Array(fn);
  const N_PLEAT = 7, AMP = 0.0032, HEM_A = 0.0024;
  for (let fr = 0; fr < FR; fr++) for (let fc = 0; fc < FC; fc++) {
    const su = fc / (FC - 1), sv = fr / (FR - 1), env = sm(0.04, 0.34, sv) * (0.7 + 0.3 * sv);
    dd[fr * FC + fc] = AMP * env * (Math.sin(TAU * N_PLEAT * su + 1.3 * Math.sin(TAU * 2 * sv) + 0.4) + 0.18 * Math.sin(TAU * 2 * N_PLEAT * su + 2.1 + 3 * sv)) + HEM_A * Math.pow(sv, 5) * Math.sin(TAU * (N_PLEAT + 4) * su + 0.6);
  }
  const fi = []; for (let fr = 0; fr < FR - 1; fr++) for (let fc = 0; fc < FC - 1; fc++) { const A = fr * FC + fc, B = A + 1, D = A + FC, E = D + 1; fi.push(A, D, B, B, D, E); }
  const TRIS = fi.length / 3;
  const layers = [];
  for (let L = 0; L < MAXL; L++) {
    const g = new T.BufferGeometry(), fpos = new Float32Array(fn * 3), fnor = new Float32Array(fn * 3), fuv = new Float32Array(fn * 2), vs = 1 + SHORTER * L;
    for (let fr = 0; fr < FR; fr++) for (let fc = 0; fc < FC; fc++) { const k = fr * FC + fc; fuv[k * 2] = fc / (FC - 1); fuv[k * 2 + 1] = 1 - (fr / (FR - 1)) * vs; }
    g.setAttribute('position', new T.BufferAttribute(fpos, 3)); g.setAttribute('normal', new T.BufferAttribute(fnor, 3)); g.setAttribute('uv', new T.BufferAttribute(fuv, 2));
    g.setIndex(fn > 65535 ? new T.Uint32BufferAttribute(fi, 1) : new T.Uint16BufferAttribute(fi, 1));
    layers.push({ g, fpos, fnor, off: GAP * L, amp: 1 + 0.12 * L, meshes: [] });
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
        const k = fr * FC + fc, k3 = k * 3, kl = fc > 0 ? k - 1 : k, kr = fc < FC - 1 ? k + 1 : k, d = dd[k] * amp + off;
        const ex = p0[kr * 3] - p0[kl * 3], ey = p0[kr * 3 + 1] - p0[kl * 3 + 1], ez = p0[kr * 3 + 2] - p0[kl * 3 + 2], sl = (dd[kr] - dd[kl]) * amp / (ex * ex + ey * ey + ez * ez + 1e-9);
        const nx = n0[k3], ny = n0[k3 + 1], nz = n0[k3 + 2];
        fpos[k3] = p0[k3] + nx * d; fpos[k3 + 1] = p0[k3 + 1] + ny * d; fpos[k3 + 2] = p0[k3 + 2] + nz * d;
        fnor[k3] = nx - sl * ex; fnor[k3 + 1] = ny - sl * ey; fnor[k3 + 2] = nz - sl * ez;
      }
      Y.g.attributes.position.needsUpdate = true; Y.g.attributes.normal.needsUpdate = true;
    }
  }

  // ------------------------------------------------------------------ the painting
  // Two pictures: the cloth's colours, and a "mask" that says, for every point, red: is there cloth here (the scalloped
  // hem is cut out of it), green: how much gold work (which stays solid when the cloth goes sheer), blue: how dense the weave.
  const TW = opts.texSize || 1024, TH = TW;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const cCol = mk(TW, TH), gC = cCol.getContext('2d'), cMask = mk(TW, TH), gM = cMask.getContext('2d');
  const cGold = mk(TW, TH), gG = cGold.getContext('2d'), cCut = mk(TW, TH), gK = cCut.getContext('2d');
  const tCol = new T.CanvasTexture(cCol), tMask = new T.CanvasTexture(cMask);
  if ('colorSpace' in tCol) tCol.colorSpace = 'srgb'; else tCol.encoding = 3001;     // version: r128 says encoding = sRGBEncoding (3001); r152 and later say colorSpace
  tCol.anisotropy = 8; tMask.anisotropy = 8; tCol.wrapS = tCol.wrapT = tMask.wrapS = tMask.wrapT = T.ClampToEdgeWrapping;
  const dot = (g, x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const SCALLOPS = opts.scallops || 11, HEM_PX = TH * 0.058;
  // the hem's edge: a row of round scallops. Returns the y of the edge (canvas pixels, down is larger) at x
  const edgeY = (x) => { const f = (x / TW) * SCALLOPS, u = f - Math.floor(f); return TH - 3 - HEM_PX * (1 - Math.sqrt(Math.max(0, 1 - Math.pow(2 * u - 1, 2)))); };
  function trims() {
    // where there is cloth: everything above the scalloped edge
    gK.fillStyle = '#000'; gK.fillRect(0, 0, TW, TH); gK.fillStyle = '#fff'; gK.beginPath(); gK.moveTo(0, 0); gK.lineTo(TW, 0);
    for (let x = TW; x >= 0; x -= 2) gK.lineTo(x, edgeY(x)); gK.closePath(); gK.fill();
    const both = (fn) => { fn(gC, false); fn(gG, true); };
    const tw = TH * 0.026;                           // the kit's hem trim: a solid cord, a row of beads, a fine orange line
    both((q, al) => {
      q.lineJoin = 'round'; q.lineCap = 'round';
      q.strokeStyle = al ? '#fff' : PAL.gold; q.lineWidth = tw * 0.34; q.beginPath(); for (let x = 0; x <= TW; x += 2) { const y = edgeY(x) - tw * 0.17; if (x === 0) q.moveTo(x, y); else q.lineTo(x, y); } q.stroke();
      for (let x = tw * 0.3; x < TW; x += tw * 0.62) dot(q, x, edgeY(x) - tw * 0.72, tw * 0.19, al ? '#fff' : PAL.goldHi);
      q.strokeStyle = al ? '#ddd' : PAL.orange; q.lineWidth = tw * 0.11; q.beginPath(); for (let x = 0; x <= TW; x += 2) { const y = edgeY(x) - tw * 1.14; if (x === 0) q.moveTo(x, y); else q.lineTo(x, y); } q.stroke();
      // a small gold drop in the point between scallops, and one bead at the low point of each
      for (let i = 0; i < SCALLOPS; i++) dot(q, (i + 0.5) / SCALLOPS * TW, TH - 3 - tw * 1.75, tw * 0.24, al ? '#fff' : PAL.goldHi);
      // side edges: one fine gold thread (her other veils carry beads here too; on the face they read as a picture frame)
      const sw = TW * 0.0045; for (const x0 of [0, TW - sw]) { q.fillStyle = al ? '#fff' : PAL.gold; q.fillRect(x0, 0, sw, TH); }
      // the top edge, where it is sewn to the cap: a fine cord and beads
      q.fillStyle = al ? '#fff' : PAL.gold; q.fillRect(0, 0, TW, tw * 0.16);
      for (let x = tw * 0.3; x < TW; x += tw * 0.62) dot(q, x, tw * 0.44, tw * 0.12, al ? '#eee' : PAL.goldHi);
    });
  }
  function pack(weaveFrom) {                         // gold, cut and weave into one picture
    const G = gG.getImageData(0, 0, TW, TH).data, Kc = gK.getImageData(0, 0, TW, TH).data, C = weaveFrom ? gC.getImageData(0, 0, TW, TH).data : null, out = gM.createImageData(TW, TH), o = out.data;
    for (let i = 0; i < o.length; i += 4) { o[i] = Kc[i]; o[i + 1] = G[i]; o[i + 2] = C ? cl(40 + 2.6 * (0.3 * C[i] + 0.59 * C[i + 1] + 0.11 * C[i + 2]), 0, 255) : 128; o[i + 3] = 255; }
    gM.putImageData(out, 0, 0); tCol.needsUpdate = true; tMask.needsUpdate = true;
  }
  function paintPlain() {                            // no painting to cut from: wine cloth, soft streaks, dotted gold lines (the kit's veilTex, in short)
    const gr = gC.createLinearGradient(0, 0, 0, TH); gr.addColorStop(0, '#5a0c3a'); gr.addColorStop(0.55, '#78144e'); gr.addColorStop(1, '#8e2064'); gC.fillStyle = gr; gC.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 160; i++) { const x = rnd() * TW, w = rr(1, TW * 0.012), y0 = rnd() * TH * 0.8, l = rr(TH * 0.1, TH * 0.5), sg = gC.createLinearGradient(0, y0, 0, y0 + l), c = rnd() < 0.5 ? '192,64,160' : '42,6,32'; sg.addColorStop(0, 'rgba(' + c + ',0)'); sg.addColorStop(0.5, 'rgba(' + c + ',' + rr(0.08, 0.25) + ')'); sg.addColorStop(1, 'rgba(' + c + ',0)'); gC.fillStyle = sg; gC.fillRect(x, y0, w, l); }
    gG.fillStyle = '#000'; gG.fillRect(0, 0, TW, TH);
    const ns = 12, gold = [PAL.gold, PAL.goldHi, PAL.orange];
    for (let i = 1; i < ns; i++) { const x = (i / ns) * TW, step = TH / (90 + (i % 3) * 16), r = TW / 420; for (let y = rnd() * step; y < TH; y += step) { const jx = (rnd() - 0.5) * r * 0.6, r2 = r * rr(0.7, 1.25); dot(gC, x + jx, y, r2, rnd() < 0.25 ? PAL.goldHi : gold[i % 3]); dot(gG, x + jx, y, r2, '#fff'); } }
    trims(); pack(false);
  }
  // Cut from the great veil's painting: the part to one side of its middle band (dotted lines and fine vines, no crescent),
  // mirrored so the veil is the same on both sides of her face. src: [x0, y0, x1, y1] in the painting, as shares of its size.
  const SRC = opts.src || [0.592, 0.415, 1.0, 0.868];
  function paintFrom(im, ia) {
    const sx = SRC[0] * im.width, sy = SRC[1] * im.height, sw = (SRC[2] - SRC[0]) * im.width, sh = (SRC[3] - SRC[1]) * im.height;
    const half = (g, img) => { g.drawImage(img, sx, sy, sw, sh, TW / 2, 0, TW / 2, TH); g.save(); g.translate(TW / 2, 0); g.scale(-1, 1); g.drawImage(img, sx, sy, sw, sh, 0, 0, TW / 2, TH); g.restore(); };
    gC.imageSmoothingQuality = 'high'; half(gC, im);
    gC.save(); gC.globalCompositeOperation = 'multiply'; gC.fillStyle = '#d2b4c8'; gC.fillRect(0, 0, TW, TH); gC.restore();     // the kit's wash over this painting
    // the painting's own see-through picture: grey is bare cloth (about 0.66), white is gold work
    const tmp = mk(TW, TH), gt = tmp.getContext('2d'); gt.imageSmoothingQuality = 'high'; half(gt, ia);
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
        // how see-through: bare cloth by the slider (a little denser where the weave is), gold work nearly solid, nothing below the scalloped hem
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= mix( uVeilShade, 1.0, gVeilGold );')
        .replace('#include <alphamap_fragment>', 'vec4 vm = texture2D( uVeilMask, vVeilUv );\n gVeilGold = vm.g;\n diffuseColor.rgb *= mix( uVeilShade, 1.0, vm.g );\n float vCloth = clamp( uVeilCloth * ( 0.80 + 0.40 * vm.b ), 0.0, 1.0 );\n diffuseColor.a *= mix( vCloth, max( vCloth, uVeilGold ), vm.g ) * vm.r * step( 0.0, vVeilUv.y );')
        // cloth seen at a slant shows more thread, so it hides more (folds and the veil's sides read denser); then the kit's shot-silk and rim
        .replace('#include <tonemapping_fragment>', 'float sNV = saturate( abs( dot( normalize( vViewPosition ), normal ) ) );\n gl_FragColor.a = mix( 1.0 - pow( 1.0 - gl_FragColor.a, 1.0 / max( 0.45, sNV ) ), gl_FragColor.a, gVeilGold );\n float sT = smoothstep( 0.10, 0.85, pow( 1.0 - sNV, ' + SHEER.shot.p.toFixed(2) + ' ) ) * ' + SHEER.shot.k.toFixed(2) + ';\n float sL = dot( gl_FragColor.rgb, vec3( 0.3, 0.59, 0.11 ) );\n gl_FragColor.rgb = mix( gl_FragColor.rgb, uVShotC * ( sL * 2.6 + 0.015 ), sT * ( 1.0 - gVeilGold ) );\n gl_FragColor.rgb += uVSheenC * ( pow( 1.0 - sNV, 2.2 ) * ' + SHEER.sheenK.toFixed(2) + ' * ( 0.35 + 0.65 * saturate( normal.y * 0.5 + 0.5 ) ) );\n#include <tonemapping_fragment>');
    };
    m.customProgramCacheKey = () => 'koreFaceVeil' + L;
    return m;
  }
  const group = new T.Group(); group.name = 'kore-face-veil';
  for (let L = 0; L < MAXL; L++) for (const side of [T.BackSide, T.FrontSide]) {
    const mesh = new T.Mesh(layers[L].g, material(L, side)); mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false; mesh.name = 'face-veil-' + (L + 1) + (side === T.BackSide ? '-in' : '-out');
    mesh.userData.back = side === T.BackSide; layers[L].meshes.push(mesh); group.add(mesh);
  }
  // her cloth lives in her `fx` group, in world space (the kit works it out there); the veil joins it
  let home = null; if (J.fx) J.fx.traverse((o) => { if (!home && o.name === 'jester-cloth') home = o; });
  (home || J.fx || J.root).add(group);

  // ------------------------------------------------------------------ the three settings
  const S = { sheer: opts.sheer == null ? 0 : opts.sheer, layers: opts.layers || 1, on: opts.on !== false, camera: opts.camera || null, front: true };
  // closed: about nine tenths of what is behind the cloth is hidden; open: about one sixth. With more layers each sheet
  // is thinner, so that the whole stack hides the same amount: what changes is the depth and the gold, not how dark it is.
  const A_CLOSED = opts.closed == null ? 0.90 : opts.closed, A_OPEN = opts.open == null ? 0.16 : opts.open, SHADE_CLOSED = opts.shade == null ? 0.55 : opts.shade;
  function apply() {
    const A = lerp(A_CLOSED, A_OPEN, cl(S.sheer, 0, 1)), nL = cl(S.layers | 0, 1, MAXL), each = 1 - Math.pow(1 - A, 1 / nL);
    for (let L = 0; L < MAXL; L++) { U.cloth[L].value = each / 1.0; for (const m of layers[L].meshes) m.visible = S.on && L < nL; }
    U.gold.value = lerp(0.96, 0.70, cl(S.sheer, 0, 1));       // the gold work fades a little as the veil opens, so dots do not sit on her eyes
    U.shade.value = lerp(SHADE_CLOSED, 1, sm(0, 0.8, S.sheer));   // closed, the cloth is dense and reads darker, as in the concept painting
    group.visible = S.on; order();
  }
  // Drawing order. Sheer cloth does not write depth, so the order things are drawn in is what decides which is in front.
  // Seen from in front of her face the veil is the nearest sheer thing on her head, so it is drawn after her other veils
  // (their orders run 6 to 10.7). Seen from behind the veil's own plane it is the farthest, so it is drawn before them.
  // Within the veil: the insides of the sheets from the outer layer in, then the outsides from the inner layer out;
  // that is back to front from every side, because the layers never cross.
  function order() {
    const base = S.front ? 11 : 5.2;
    for (let L = 0; L < MAXL; L++) for (const m of layers[L].meshes) m.renderOrder = base + (m.userData.back ? (MAXL - 1 - L) * 0.05 : 0.2 + L * 0.05);
  }
  const _c = new T.Vector3(), _f = new T.Vector3(), _p = new T.Vector3(), _q = new T.Quaternion(), _rq = new T.Quaternion();
  function facing() {
    const cam = S.camera || J.camera; if (!cam) return;
    const e = HEAD.matrixWorld.elements; _f.set(e[8], e[9], e[10]).normalize();                    // the way her face points
    _p.set(0, 1.48 - HR0.y, 0.105 - HR0.z).applyMatrix4(HEAD.matrixWorld);                           // a point on the veil's plane, in front of her nose
    cam.getWorldPosition(_c); const d = _c.sub(_p).dot(_f), was = S.front;
    if (S.front ? d < -0.012 : d > 0.012) S.front = !S.front;                                        // a small dead band, so it cannot chatter at the turn
    if (was !== S.front) order();
  }

  // ------------------------------------------------------------------ stepping with her
  let ready = false, lastX = 0, lastY = 0, lastZ = 0;
  function step(dt, time, wb, rb) {
    if (!S.on) { ready = false; return; }
    J.root.getWorldPosition(_p);
    if (!ready || Math.hypot(_p.x - lastX, _p.y - lastY, _p.z - lastZ) > 1.0) {                      // first frame, or she was moved far: lay the sheet afresh and let it settle
      updateColliders(true); targets(); tgt0.set(tgt); pos.set(tgt); prev.set(tgt); lerpColliders(1);
      for (let k = 0; k < 90; k++) substep(H_SUB, 1, time, 3);
      ready = true;
    }
    lastX = _p.x; lastY = _p.y; lastZ = _p.z;
    // the same apparent wind the kit gives her other veils when she walks, plus whatever wind the host has set on her
    J.root.getWorldQuaternion(_rq); WIND.set(0, 0, -1).applyQuaternion(_rq).multiplyScalar(2.6 * (wb || 0) + 3.2 * (rb || 0)); if (J.wind) WIND.add(J.wind);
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
    get front() { return S.front; },
    remove() { J.animate = animate0; if (reset0) J.reset = reset0; if (group.parent) group.parent.remove(group); },
    debug: { pos, pin, COLL, layers, textures: { colour: cCol, mask: cMask }, U, restPt, NC, NR }
  };
  J.faceVeil = api;
  return api;
}
if (typeof window !== 'undefined') window.addKoreFaceVeil = addKoreFaceVeil;
