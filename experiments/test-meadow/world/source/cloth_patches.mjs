// cloth_patches.mjs: Experiment (cloth, Dec 8, 2026): Kore's fabric worked out a cheaper way, in COPIES of Coven's jester_kit.js.
// Christopher, Dec 8: "Do you think we could get a fable 5.2 set to effort high sub agent to redo her fabric so that it looks
// better or at least as good but renders with less like complexity"
//
// Coven of the Moon Faire's own files are never written. build.mjs reads the copy in /home/claude/work/meadow/coven/ as text
// and these changes are made to that text while bundling (before the glide and panel patches). Each piece of text must be found
// exactly once, or the build stops. The arena's own changed copy (arena/source/coven-changes/jester_kit.js) is made by running
// the same list over it once (arena/source/apply-cloth.mjs), so both pages carry the same code. Every change is marked
// "Experiment (cloth):".
//
// WHAT CHANGES (only how the fabric is computed; no piece, shape, colour, picture or triangle of her outfit is changed):
//   OLD: every sheet is a net of points 2 cm apart (about 15,400 points in all), moved in steps of 1/120 s, up to 5 steps a
//        frame, each step pulling every thread three times and pushing every point out of her body. Then about 130,000 points
//        of fine fabric are placed one by one and sent to the graphics chip again, every frame.
//   NEW: each sheet gets a second, coarse net (about one ninth of the points, about 1,900 in all). Only that net is simulated:
//        one step a frame at 60 frames a second, two at anything slower, never more, and each step covers the real time that
//        passed (so slow frames cost the same and the cloth no longer goes into slow motion). The fine fabric is sent to the
//        graphics chip ONCE, when she is made. Each fine point remembers where it sat on its sheet's smooth coarse surface
//        when the sheet was laid out (how far along it, across it and off it), and the chip puts it back there every frame
//        from a tiny picture holding the coarse points. So at rest every fold, pleat and hem point is where the old cloth
//        laid it; in motion the folds ride on the coarse surface.
//   The old cloth stays in the file: ?korecloth=old in the page address (or window.KORE_CLOTH = 'old' before she is made).
//   Coven's lighter levels (which have their own coarser sheets) are left exactly as they were.

const NEW_CLOTH = `
  // ---------- Experiment (cloth): the fabric worked out a cheaper way (see the note at the top of the patch list) ----------
  // The old cloth above is kept whole (makeClothOld) and is still what Coven's lighter levels and ?korecloth=old use.
  const CLOTH_ASK = opts.cloth || (typeof window !== 'undefined' && (window.KORE_CLOTH || (/[?&]korecloth=old/.test((window.ARENA_Q || '') + (typeof location !== 'undefined' ? location.search : '')) ? 'old' : ''))) || '';
  const CLOTH_NEW = !LOD.cloth && CLOTH_ASK !== 'old';
  const CLOTH_CK = +(LOD.clothCoarse || (typeof window !== 'undefined' && window.KORE_CLOTH_K) || 3);       // how many old points across one new coarse point
  const CLOTH_CK_VEIL = +(LOD.clothCoarseVeil || (typeof window !== 'undefined' && window.KORE_CLOTH_KV) || 2);      // the three veils worn over everything get a finer net (they are caught at her wrists, and they are what a spin shows)
  const CLOTH_PAD = 0.006;                            // the coarse points stand this much further off her body (their sheet spans more between two of them)
  const CLOTH_TUNE = (typeof window !== 'undefined' && window.KORE_TUNE) || {}, CLOTH_GIVE = { ks: 0.25, ka: 0.4, it: 3 }, CLOTH_GIVE_FINE = { ks: 0.6, ka: 0.85 };      // (the finer net of the three veils is stretchier by itself, so its threads are firmer; both matched to the old stretch)      // how much the threads give (matched to how far the old cloth stretches in her spin)
  const CLO = V3(), H0 = 1 / 120;                     // CLO: the spot the coarse points are measured from each frame (her hips), so small numbers go to the chip
  const KC_HEAD = [
    'uniform sampler2D uClothTex; uniform vec4 uClothDim; uniform vec3 uClothO; attribute vec2 cgrid;',
    'vec3 kcF(float c, float r) { c = uClothDim.z > 0.5 ? mod(c, uClothDim.x) : clamp(c, 0.0, uClothDim.x - 1.0); r = clamp(r, 0.0, uClothDim.y - 1.0); return texture2D(uClothTex, (vec2(c, r) + 0.5) / uClothDim.xy).xyz; }',
    'void kcSurf(out vec3 P, out vec3 Tu, out vec3 Tv) {',
    '  float iu = floor(cgrid.x), iv = min(floor(cgrid.y), uClothDim.y - 2.0); if (uClothDim.z < 0.5) iu = min(iu, uClothDim.x - 2.0);',
    '  float fu = cgrid.x - iu, fv = cgrid.y - iv, gu = 1.0 - fu, gv = 1.0 - fv;',
    '  vec4 bu = vec4(gu * gu * gu, 3.0 * fu * fu * fu - 6.0 * fu * fu + 4.0, -3.0 * fu * fu * fu + 3.0 * fu * fu + 3.0 * fu + 1.0, fu * fu * fu) / 6.0;',
    '  vec4 bv = vec4(gv * gv * gv, 3.0 * fv * fv * fv - 6.0 * fv * fv + 4.0, -3.0 * fv * fv * fv + 3.0 * fv * fv + 3.0 * fv + 1.0, fv * fv * fv) / 6.0;',
    '  vec4 du = vec4(-gu * gu, 3.0 * fu * fu - 4.0 * fu, -3.0 * fu * fu + 2.0 * fu + 1.0, fu * fu) * 0.5;',
    '  vec4 dv = vec4(-gv * gv, 3.0 * fv * fv - 4.0 * fv, -3.0 * fv * fv + 2.0 * fv + 1.0, fv * fv) * 0.5;',
    '  P = vec3(0.0); Tu = vec3(0.0); Tv = vec3(0.0);',
    '  for (int b = 0; b < 4; b++) { vec3 row = vec3(0.0), drow = vec3(0.0);',
    '    for (int a = 0; a < 4; a++) { vec3 p = kcF(iu - 1.0 + float(a), iv - 1.0 + float(b)); row += bu[a] * p; drow += du[a] * p; }',
    '    P += bv[b] * row; Tu += bv[b] * drow; Tv += dv[b] * row; }',
    '}'].join('\\n');
  const KC_NORMAL = 'vec3 kcP, kcTu, kcTv; kcSurf(kcP, kcTu, kcTv); vec3 kcN = normalize(cross(kcTu, kcTv));\\n vec3 objectNormal = normalize(normal.x * kcTu + normal.y * kcTv + normal.z * kcN);';
  const KC_BEGIN = 'vec3 transformed = uClothO + kcP + position.x * kcTu + position.y * kcTv + position.z * kcN;';
  function makeClothNew(o) {
    // 1. the fine fabric exactly as the old cloth lays it out: its points, its shading directions, its painting, its triangles
    const old = makeClothOld(o); cloths.pop(); old.finish();
    const NC = o.cols, NR = o.rows, wrap = !!o.wrap, VC = old.VC, K = old.K, FC = (VC - 1) * K + 1, FR = (NR - 1) * K + 1, nF = FC * FR;
    const fP = old.geo.attributes.position.array, fN = old.geo.attributes.normal.array, R0 = old.pos;
    // 2. the coarse net: fewer points over the same sheet, each placed at the middle of the old points it stands for
    const CK = o.coarse || CLOTH_CK, GIVE = CK < 2.5 ? CLOTH_GIVE_FINE : CLOTH_GIVE, TK = CK < 2.5 ? 'ks2' : 'ks', TA = CK < 2.5 ? 'ka2' : 'ka', NCc = wrap ? Math.max(6, Math.round(NC / CK)) : Math.max(4, Math.round((NC - 1) / CK) + 1), NRc = Math.max(4, Math.round((NR - 1) / CK) + 1), n = NCc * NRc;
    const kc = wrap ? NC / NCc : (NC - 1) / (NCc - 1), kr = (NR - 1) / (NRc - 1);
    const pos = new Float32Array(n * 3), prev = new Float32Array(n * 3), vel = new Float32Array(n * 3), tgt = new Float32Array(n * 3), tgt0 = new Float32Array(n * 3);      // vel: how far it moves in 1/120 s
    const pin = new Float32Array(n), sI = new Uint16Array(n * 3), sW = new Float32Array(n * 3), sL = new Float32Array(n * 9), rowF = new Float32Array(n);
    const id = (c, r) => r * NCc + ((c % NCc) + NCc) % NCc, _s = [0, 0, 0];
    const sampF = (cf, rf) => {                        // a place on the old net, between its points
      rf = cl(rf, 0, NR - 1); if (!wrap) cf = cl(cf, 0, NC - 1);
      const r0 = Math.min(NR - 2, Math.floor(rf)), tr = rf - r0, c0 = wrap ? Math.floor(cf) : Math.min(NC - 2, Math.floor(cf)), tc = cf - c0;
      const ix = (c, r) => (r * NC + (wrap ? ((c % NC) + NC) % NC : c)) * 3, a = ix(c0, r0), b = ix(c0 + 1, r0), d = ix(c0, r0 + 1), e = ix(c0 + 1, r0 + 1);
      for (let q = 0; q < 3; q++) _s[q] = (R0[a + q] + (R0[b + q] - R0[a + q]) * tc) * (1 - tr) + (R0[d + q] + (R0[e + q] - R0[d + q]) * tc) * tr;
      return _s;
    };
    for (let r = 0; r < NRc; r++) for (let c = 0; c < NCc; c++) {
      const i = r * NCc + c, cf = c * kc, rf = r * kr, edgeC = !wrap && (c === 0 || c === NCc - 1), edgeR = r === 0 || r === NRc - 1; let x = 0, y = 0, z = 0, m = 0;
      for (let e = -1; e <= 1; e++) for (let d = -1; d <= 1; d++) { if ((edgeC && d) || (edgeR && e)) continue; const s = sampF(cf + d * kc / 3, rf + e * kr / 3); x += s[0]; y += s[1]; z += s[2]; m++; }
      const p = [x / m, y / m, z / m]; pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; rowF[i] = r / (NRc - 1);
      // how firmly it is held, and by which bones: from the old points it stands for (a hard hold, at her wrist or along the top, is kept)
      const cc = Math.round(cf), rc = Math.round(rf), hc = Math.max(0, Math.floor(kc / 2)), hr = r === 0 ? 0 : Math.max(0, Math.floor(kr / 2)); let pm = -1, ps = 0, pn = 0, bc = cc, br = rc;
      for (let e = -hr; e <= hr; e++) for (let d = -hc; d <= hc; d++) {
        const rr2 = rc + e; let c2 = cc + d; if (rr2 < (r === 0 ? 0 : 1) || rr2 > NR - 1) continue; if (wrap) c2 = ((c2 % NC) + NC) % NC; else if (c2 < 0 || c2 > NC - 1) continue;
        const q = cl(o.pin(c2, rr2, o.rest(c2, rr2)), 0, 1); ps += q; pn++; if (q > pm + 1e-6 || (d === 0 && e === 0 && q >= pm - 1e-6)) { pm = q; bc = c2; br = rr2; }
      }
      pin[i] = r === 0 ? pm : pm >= 0.9 ? pm : ps / pn;
      const w = o.weights(bc, br, o.rest(bc, br)); let s = 0; for (let k = 1; k < w.length && k < 6; k += 2) s += w[k];
      for (let k = 0; k < 3; k++) {
        const has = k * 2 < w.length, b = has ? w[k * 2] : 0, R = bones[b].userData.rest;
        sI[i * 3 + k] = b; sW[i * 3 + k] = has ? w[k * 2 + 1] / s : 0;
        sL[i * 9 + k * 3] = p[0] - R.x; sL[i * 9 + k * 3 + 1] = p[1] - R.y; sL[i * 9 + k * 3 + 2] = p[2] - R.z;
      }
    }
    prev.set(pos);
    // threads between the coarse points: the same pattern as the old net (along, across, both diagonals, and every second point)
    const ci = [], cj = [], cl0 = [], ck = [];
    const link = (i, j, k) => { const dx = pos[i * 3] - pos[j * 3], dy = pos[i * 3 + 1] - pos[j * 3 + 1], dz = pos[i * 3 + 2] - pos[j * 3 + 2]; ci.push(i); cj.push(j); cl0.push(Math.hypot(dx, dy, dz)); ck.push(k); };
    const bendK = (o.bend == null ? 0.12 : o.bend) * (LOD.bend == null ? 1 : LOD.bend);
    for (let r = 0; r < NRc; r++) for (let c = 0; c < NCc; c++) {
      const hasR = wrap || c < NCc - 1, hasR2 = wrap || c < NCc - 2;
      if (hasR) link(id(c, r), id(c + 1, r), 1);
      if (r < NRc - 1) link(id(c, r), id(c, r + 1), 1);
      if (hasR && r < NRc - 1) { link(id(c, r), id(c + 1, r + 1), 0.5); link(id(c + 1, r), id(c, r + 1), 0.5); }
      if (hasR2) link(id(c, r), id(c + 2, r), bendK);
      if (r < NRc - 2) link(id(c, r), id(c, r + 2), bendK);
    }
    const CI = new Uint32Array(ci), CJ = new Uint32Array(cj), CL = new Float32Array(cl0), CKK = new Float32Array(ck), NCON = CI.length;
    const colls = []; for (let k = 0; k < NCOLL; k++) if (COLL[k].mask & o.mask) colls.push(k);
    // 3. the smooth surface through the coarse net (the same sum the graphics chip does every frame), and where each fine point sits on it
    const S = new Float64Array(12);
    const surf = (P, gu, gv) => {                      // S: point, direction along, direction across, direction off the sheet
      let iu = Math.floor(gu), iv = Math.min(Math.floor(gv), NRc - 2); if (!wrap) iu = Math.min(iu, NCc - 2);
      const fu = gu - iu, fv = gv - iv, hu = 1 - fu, hv = 1 - fv;
      const bu = [hu * hu * hu / 6, (3 * fu * fu * fu - 6 * fu * fu + 4) / 6, (-3 * fu * fu * fu + 3 * fu * fu + 3 * fu + 1) / 6, fu * fu * fu / 6], bv = [hv * hv * hv / 6, (3 * fv * fv * fv - 6 * fv * fv + 4) / 6, (-3 * fv * fv * fv + 3 * fv * fv + 3 * fv + 1) / 6, fv * fv * fv / 6];
      const du = [-hu * hu / 2, (3 * fu * fu - 4 * fu) / 2, (-3 * fu * fu + 2 * fu + 1) / 2, fu * fu / 2], dv = [-hv * hv / 2, (3 * fv * fv - 4 * fv) / 2, (-3 * fv * fv + 2 * fv + 1) / 2, fv * fv / 2];
      for (let q = 0; q < 9; q++) S[q] = 0;
      for (let b = 0; b < 4; b++) { const rr2 = cl(iv - 1 + b, 0, NRc - 1);
        for (let a = 0; a < 4; a++) { let c2 = iu - 1 + a; c2 = wrap ? ((c2 % NCc) + NCc) % NCc : cl(c2, 0, NCc - 1); const k = (rr2 * NCc + c2) * 3, w0 = bu[a] * bv[b], w1 = du[a] * bv[b], w2 = bu[a] * dv[b];
          for (let q = 0; q < 3; q++) { const v = P[k + q]; S[q] += w0 * v; S[3 + q] += w1 * v; S[6 + q] += w2 * v; } } }
      let nx = S[4] * S[8] - S[5] * S[7], ny = S[5] * S[6] - S[3] * S[8], nz = S[3] * S[7] - S[4] * S[6]; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; S[9] = nx / l; S[10] = ny / l; S[11] = nz / l;
    };
    const split = (vx, vy, vz, out, k) => {            // a direction as so much along, across and off the sheet
      const c = vx * S[9] + vy * S[10] + vz * S[11], tx = vx - c * S[9], ty = vy - c * S[10], tz = vz - c * S[11];
      const uu = S[3] * S[3] + S[4] * S[4] + S[5] * S[5], uv = S[3] * S[6] + S[4] * S[7] + S[5] * S[8], vv = S[6] * S[6] + S[7] * S[7] + S[8] * S[8], tu = tx * S[3] + ty * S[4] + tz * S[5], tv = tx * S[6] + ty * S[7] + tz * S[8], det = uu * vv - uv * uv || 1e-12;
      out[k] = (tu * vv - tv * uv) / det; out[k + 1] = (tv * uu - tu * uv) / det; out[k + 2] = c;
    };
    const off = new Float32Array(nF * 3), nrm = new Float32Array(nF * 3), cg = new Float32Array(nF * 2);
    const gcu = wrap ? NCc / NC : (NCc - 1) / (VC - 1), gcv = (NRc - 1) / (NR - 1);
    for (let fr = 0; fr < FR; fr++) for (let fc = 0; fc < FC; fc++) {
      const k = fr * FC + fc, gu = fc / K * gcu, gv = fr / K * gcv; cg[k * 2] = gu; cg[k * 2 + 1] = gv; surf(pos, gu, gv);
      split(fP[k * 3] - S[0], fP[k * 3 + 1] - S[1], fP[k * 3 + 2] - S[2], off, k * 3);
      const l = Math.hypot(fN[k * 3], fN[k * 3 + 1], fN[k * 3 + 2]) || 1; split(fN[k * 3] / l, fN[k * 3 + 1] / l, fN[k * 3 + 2] / l, nrm, k * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(off, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); geo.setAttribute('uv', old.geo.attributes.uv); geo.setAttribute('cgrid', new THREE.BufferAttribute(cg, 2));
    geo.setIndex(old.geo.index); geo.boundingBox = new THREE.Box3(); geo.boundingSphere = new THREE.Sphere();
    // the tiny picture the chip reads the coarse points from
    const data = new Float32Array(n * 4), tex = new THREE.DataTexture(data, NCc, NRc, THREE.RGBAFormat, THREE.FloatType);
    tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.flipY = false; tex.needsUpdate = true;
    const dim = new THREE.Vector4(NCc, NRc, wrap ? 1 : 0, 0);
    const out = { o, n, pos, prev, pin, geo, tris: old.tris, meshes: [], NC: NCc, NR: NRc, id, tex, fineN: nF, oldN: NC * NR, live: true, tgt };
    out.wire = () => {                                 // her own materials, taught to place the fine points on the chip
      for (const mesh of out.meshes) {
        const mat = mesh.material; if (!mat || (mat.userData && mat.userData.kcloth)) continue; mat.userData.kcloth = true;
        const ob = mat.onBeforeCompile; mat.defines = Object.assign({}, mat.defines, { KORE_CLOTH_GPU: '' });
        mat.onBeforeCompile = function (sh, r) {
          if (typeof ob === 'function') ob.call(this, sh, r);
          sh.uniforms.uClothTex = { value: tex }; sh.uniforms.uClothDim = { value: dim }; sh.uniforms.uClothO = { value: CLO };
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\\n' + KC_HEAD).replace('#include <beginnormal_vertex>', KC_NORMAL).replace('#include <begin_vertex>', KC_BEGIN);
        };
        mat.needsUpdate = true;
      }
    };
    const margin = (o.margin || 0.01) + CLOTH_PAD, grav = (o.grav == null ? 0.62 : o.grav) * 9.81, keep = 1 - (o.drag == null ? 0.014 : o.drag), flut = o.flutter == null ? 1 : o.flutter;
    function targets() {
      tgt0.set(tgt);
      for (let i = 0; i < n; i++) {
        let x = 0, y = 0, z = 0;
        for (let k = 0; k < 3; k++) {
          const w = sW[i * 3 + k]; if (w === 0) continue;
          const e = bones[sI[i * 3 + k]].matrixWorld.elements, lx = sL[i * 9 + k * 3], ly = sL[i * 9 + k * 3 + 1], lz = sL[i * 9 + k * 3 + 2];
          x += w * (e[0] * lx + e[4] * ly + e[8] * lz + e[12]); y += w * (e[1] * lx + e[5] * ly + e[9] * lz + e[13]); z += w * (e[2] * lx + e[6] * ly + e[10] * lz + e[14]);
        }
        tgt[i * 3] = x; tgt[i * 3 + 1] = y; tgt[i * 3 + 2] = z;
      }
    }
    out.reset = () => { targets(); tgt0.set(tgt); pos.set(tgt); prev.set(tgt); vel.fill(0); };
    out.begin = targets;
    // One step that covers m of the old cloth's 1/120 s steps at once. For a point with nothing touching it, where m old
    // steps would leave it, and how fast it would then be going, are each a plain sum of four things: how far it was from its
    // place, how fast it was going, the pull on it (weight, wind, flutter) and how far its place moved. The eight shares are
    // worked out once for each m. So a held point settles to the same sag, and swings, flares in a spin and comes to rest at
    // the same pace as in the old cloth, whatever the frame rate.
    const coefT = {};
    const coef = (m) => {
      let T = coefT[m]; if (T) return T; T = coefT[m] = new Float32Array(n * 8);
      for (let i = 0; i < n; i++) { const p = pin[i]; if (p >= 1) continue;
        for (let q = 0; q < 4; q++) { let e = q === 0 ? 1 : 0, d = q === 1 ? 1 : 0; const av = q === 2 ? 1 : 0, dl = q === 3 ? 1 : 0; for (let k = 0; k < m; k++) { const e1 = (1 - p) * (e + keep * d + av - dl); d = dl + e1 - e; e = e1; } T[i * 8 + q] = e; T[i * 8 + 4 + q] = d; } }
      return T;
    };
    out.step = (m, f0, f1, time, iters) => {
      const C = coef(m), h2 = H0 * H0, gy = -grav * h2, wx = WIND.x * h2, wy = WIND.y * h2, wz = WIND.z * h2, idm = 1 / m, df = (f1 - f0) * idm, damp = Math.pow(0.65, Math.min(m, 4)), ksm = 1 - Math.pow(1 - (CLOTH_TUNE[TK] || GIVE.ks), m / 2), ksa = Math.min(1, (CLOTH_TUNE[TA] || GIVE.ka) * Math.min(2, m / 2));
      for (let i = 0; i < n; i++) {
        const a = i * 3, p = pin[i];
        const ex = tgt[a] - tgt0[a], ey = tgt[a + 1] - tgt0[a + 1], ez = tgt[a + 2] - tgt0[a + 2];
        const tx = tgt0[a] + ex * f1, ty = tgt0[a + 1] + ey * f1, tz = tgt0[a + 2] + ez * f1;
        const x = pos[a], y = pos[a + 1], z = pos[a + 2];
        if (p >= 1) { prev[a] = pos[a] = tx; prev[a + 1] = pos[a + 1] = ty; prev[a + 2] = pos[a + 2] = tz; continue; }
        const fr = rowF[i], q = i * 8, c1 = C[q], c2 = C[q + 1], c3 = C[q + 2], c4 = C[q + 3], d1 = C[q + 4], d2 = C[q + 5], d3 = C[q + 6], d4 = C[q + 7];
        const g = flut * fr * (0.55 * Math.sin(time * 1.7 + x * 5.1 + y * 3.3) + 0.45 * Math.sin(time * 2.9 + z * 6.3 - y * 2.1));
        const ox = x - (tx - ex * (f1 - f0)), oy = y - (ty - ey * (f1 - f0)), oz = z - (tz - ez * (f1 - f0));      // how far it is from its place as this step begins
        const ax = wx * (1 + g) * fr + g * 0.35 * h2, ay = gy + wy * fr, az = wz * (1 + g) * fr + g * 0.25 * h2, vx = vel[a], vy = vel[a + 1], vz = vel[a + 2], mx = ex * df, my = ey * df, mz = ez * df;
        prev[a] = pos[a] = tx + c1 * ox + c2 * vx + c3 * ax + c4 * mx; vel[a] = d1 * ox + d2 * vx + d3 * ax + d4 * mx;
        prev[a + 1] = pos[a + 1] = ty + c1 * oy + c2 * vy + c3 * ay + c4 * my; vel[a + 1] = d1 * oy + d2 * vy + d3 * ay + d4 * my;
        prev[a + 2] = pos[a + 2] = tz + c1 * oz + c2 * vz + c3 * az + c4 * mz; vel[a + 2] = d1 * oz + d2 * vz + d3 * az + d4 * mz;
      }      // (prev now holds where each point would be with nothing pulling on it; what the threads and her body then change also changes its speed)
      for (let it = 0; it < iters; it++) {
        for (let k = 0; k < NCON; k++) {
          const i = CI[k], j = CJ[k], a = i * 3, b = j * 3;
          const dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (d < 1e-7) continue;
          const st = CKK[k]; if (st < 1 && d < CL[k]) continue;             // diagonal and every-second threads only resist stretch
          const wi = pin[i] >= 1 ? 0 : 1, wj = pin[j] >= 1 ? 0 : 1, ws = wi + wj; if (ws === 0) continue;
          const s = (d - CL[k]) / d * (st < 1 ? st * ksa : ksm) / ws;
          if (wi) { pos[a] += dx * s; pos[a + 1] += dy * s; pos[a + 2] += dz * s; }
          if (wj) { pos[b] -= dx * s; pos[b + 1] -= dy * s; pos[b + 2] -= dz * s; }
        }
      }
      for (let i = 0; i < n; i++) {                    // out of her body, the ground and her seat: as the old cloth does it
        if (pin[i] >= 1) continue;
        const a = i * 3; let x = pos[a], y = pos[a + 1], z = pos[a + 2], hit = false;
        for (let mm = 0; mm < colls.length; mm++) {
          const k = colls[mm], q = k * 8, Cc = COLL[k];
          const px = x - cS[q], py = y - cS[q + 1], pz = z - cS[q + 2], R = cS[q + 7] + margin;
          if (px * px + py * py + pz * pz > R * R) continue;
          let t = (px * cS[q + 3] + py * cS[q + 4] + pz * cS[q + 5]) * cS[q + 6]; t = t < 0 ? 0 : t > 1 ? 1 : t;
          const dx = px - cS[q + 3] * t, dy = py - cS[q + 4] * t, dz = pz - cS[q + 5] * t, rr2 = Cc.r0 + (Cc.r1 - Cc.r0) * t + margin, d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < rr2 * rr2 && d2 > 1e-12) { const d = Math.sqrt(d2), s = rr2 / d; x = cS[q] + cS[q + 3] * t + dx * s; y = cS[q + 1] + cS[q + 4] * t + dy * s; z = cS[q + 2] + cS[q + 5] * t + dz * s; hit = true; }
        }
        if (y < 0.012) { y = 0.012; hit = true; }
        if (SEAT.on && y < SEAT.top) { const sx = x - SEAT.x, sz = z - SEAT.z, d2 = sx * sx + sz * sz; if (d2 < SEAT.r * SEAT.r) { if (y > SEAT.top - 0.07) y = SEAT.top; else { const d = Math.sqrt(d2) || 1e-6, q = SEAT.r / d; x = SEAT.x + sx * q; z = SEAT.z + sz * q; } hit = true; } }
        if (hit) { pos[a] = x; pos[a + 1] = y; pos[a + 2] = z; vel[a] *= damp; vel[a + 1] *= damp; vel[a + 2] *= damp; }
      }
      if (out.grabI) {                                 // points held in her fingers go where the fingers go
        const gi = out.grabI, go = out.grabO, gp = out.grabP, gk = 1 - Math.pow(1 - out.grabK, m);
        for (let mm = 0; mm < gi.length; mm++) { const a = gi[mm] * 3; for (let q = 0; q < 3; q++) { const tv = (q === 0 ? gp.x : q === 1 ? gp.y : gp.z) + go[mm * 3 + q]; pos[a + q] += (tv - pos[a + q]) * gk; vel[a + q] *= 0.4; } }
      }
      for (let i = 0, n3 = n * 3; i < n3; i++) vel[i] += (pos[i] - prev[i]) * idm;
    };
    out.finish = () => {                               // hand the coarse points to the chip (a few hundred numbers), and say roughly where the sheet is
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
      for (let i = 0; i < n; i++) { const a = i * 3, x = pos[a], y = pos[a + 1], z = pos[a + 2]; data[i * 4] = x - CLO.x; data[i * 4 + 1] = y - CLO.y; data[i * 4 + 2] = z - CLO.z;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      tex.needsUpdate = true;
      geo.boundingBox.min.set(x0 - 0.06, y0 - 0.06, z0 - 0.06); geo.boundingBox.max.set(x1 + 0.06, y1 + 0.06, z1 + 0.06); geo.boundingBox.getBoundingSphere(geo.boundingSphere);
    };
    CLO.setFromMatrixPosition(SK.hips.matrixWorld); out.finish();
    cloths.push(out); return out;
  }
  function makeCloth(o) { return (CLOTH_NEW ? makeClothNew : makeClothOld)(o); }
  let clothStat = null;                               // for the test panel and the tests: what the last frame did
  function stepClothNew(dt, time) {      // dt is her model's own frame time (never more than 1/20 s, as for her moves)
    let live = 0;
    for (const c of cloths) { const on = c.meshes.length === 0 || c.meshes.some((mm) => mm.visible); if (on && !c.live) clothReady = false; c.live = on; if (on) live++; }      // a sheet nobody can see (the swag Chris had taken away) is not worked out
    if (!clothReady) {                                // first frame, or a real teleport: lay every sheet on its bones, then let it settle (9 big steps: 0.75 s of cloth time)
      updateColliders(true); for (const c of cloths) if (c.live) c.reset(); lerpColliders(1);
      for (let k = 0; k < 9; k++) for (const c of cloths) if (c.live) c.step(10, 0, 1, time, 3);
      clothReady = true;
    }
    updateColliders(false); for (const c of cloths) if (c.live) c.begin();
    // the time that passed, as so many 1/120 s (1 to 6); one step for a quick frame, two for any slower one, never more
    const m = dt > 0 ? cl(Math.round(dt * 120), 1, 6) : 0, ns = m >= 4 ? 2 : m > 0 ? 1 : 0, m1 = ns === 2 ? Math.floor(m / 2) : m;
    for (let s = 0; s < ns; s++) { const f0 = s === 0 ? 0 : m1 / m, f1 = s === ns - 1 ? 1 : m1 / m; lerpColliders(f1); for (const c of cloths) if (c.live) c.step(s === 0 ? m1 : m - m1, f0, f1, time, CLOTH_TUNE.it || CLOTH_GIVE.it); }
    CLO.setFromMatrixPosition(SK.hips.matrixWorld);
    for (const c of cloths) if (c.live) c.finish();
    clothStat = { m, steps: ns, sheets: live };
  }
`;

// [file, text to find (exactly once), what it becomes]
export const CLOTH_PATCHES = [
  // the old cloth keeps its code under a new name; it also says how fine its drawn net is (K) and how wide (VC)
  ['jester_kit.js', "  function makeCloth(o) {\n    const NC = o.cols, NR = o.rows, n = NC * NR, wrap = !!o.wrap;",
    "  function makeClothOld(o) {      // Experiment (cloth): was makeCloth; the new makeCloth below picks old or new\n    const NC = o.cols, NR = o.rows, n = NC * NR, wrap = !!o.wrap;"],
  ['jester_kit.js', "    cloths.push(out); return out;\n  }\n  let clothReady = false, clothAcc = 0;",
    "    out.K = K; out.VC = VC; out.tgt = tgt;      // Experiment (cloth): for the new cloth, which starts from this layout\n    cloths.push(out); return out;\n  }\n" + NEW_CLOTH + "  let clothReady = false, clothAcc = 0;"],
  ['jester_kit.js', "  function stepCloth(dt, time) {\n    if (!clothReady) {",
    "  function stepCloth(dt, time) {      // Experiment (cloth): the new cloth or the old; a test may make window.__KC = { ms: 0, n: 0 } to have the time added up\n    const KC = typeof window !== 'undefined' && window.__KC, t0 = KC ? performance.now() : 0;\n    if (CLOTH_NEW) stepClothNew(dt, time); else stepClothOld(dt, time);\n    if (KC) { KC.ms += performance.now() - t0; KC.n++; }\n  }\n  function stepClothOld(dt, time) {      // Experiment (cloth): was stepCloth\n    if (!clothReady) {"],
  ['jester_kit.js', "      const cloth = makeCloth({ pleat: T.pleat, cols: NC, rows: NR, mask: 1 | 2 | 8 | 16,",
    "      const cloth = makeCloth({ coarse: CLOTH_CK_VEIL /* Experiment (cloth): the finer net for the three veils */, pleat: T.pleat, cols: NC, rows: NR, mask: 1 | 2 | 8 | 16,"],
  ['jester_kit.js', "  for (const c of cloths) { triCount += c.tris; if (LOD.onCloth) LOD.onCloth(c); }",
    "  for (const c of cloths) { triCount += c.tris; if (LOD.onCloth) LOD.onCloth(c); if (c.wire) c.wire(); }      // Experiment (cloth): wire() teaches the new cloth's materials to place the fine points on the chip"],
  ['jester_kit.js', "    debug: { textures: TEXLIST, SK, cloths, cur, base, REST, FP, meshes, MATS, chains, applyPose, clonePose }",
    "    get clothKind() { return CLOTH_NEW ? 'new' : 'old'; }, get clothStat() { return clothStat; },      // Experiment (cloth)\n    debug: { textures: TEXLIST, SK, cloths, cur, base, REST, FP, meshes, MATS, chains, applyPose, clonePose }"],
];

export function patchCloth(file, text) {
  for (const [f, from, to] of CLOTH_PATCHES) {
    if (f !== file) continue;
    const n = text.split(from).length - 1;
    if (n !== 1) throw new Error('cloth_patches: ' + file + ': expected once, found ' + n + ': ' + from.slice(0, 70));
    text = text.replace(from, () => to);
  }
  return text;
}
