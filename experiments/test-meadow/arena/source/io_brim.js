// io_brim.js: an add-on for Coven of the Moon Faire's detailed Io (io_lod.js / io_plus.js, unchanged).
// Experiment, Dec 6, 2026. Round 1 (Christopher: "detailed io with a larger brim hat and a face Shadow the goal being able
// to remove the shadow ... for close-ups views and talking") built a brim that slides from today's size to wide, and a
// painted shadow under it. Round 2, his call after trying it (Dec 6, 23:15): "I think no shadow just a big hat fixed it 58cm".
//
// So what it does now, to a finished Io, after her model is built (nothing in her own files is changed):
//   1. The brim is wide: 58 cm across (today's is 33 cm), its front edge down at her eye line. The points of her hat's
//      brim, and the rolled edge round it, are moved outward and down. The band, horns, chain and crosses are not touched.
//      The crown keeps its shape, but its soft bent tip is lifted so it lies over the wide brim instead of cutting
//      through it (see 1b). The number of triangles does not change.
//   2. NO painted shadow. Her face, glasses, neck and hair are left exactly as Coven paints them: none of her materials
//      is touched. The round 1 shadow code is still in this file, marked "NOT USED", so it can be found again. It does
//      nothing unless a page asks for it by name: IO_BRIM.attach(model, { paintedShadow: true }).
//
// Use:   const B = IO_BRIM.attach(model);        // model = makeIo(...) or MF_WITCHES.io.raw('full'), or makeMoonIo(...).model
// That is all: she now wears the 58 cm brim. (B.setBrim(0..1) still moves the brim between today's size and 58 cm; the
// pictures of today's hat are taken with it.)
//
// three.js versions: written for r128 (Coven's), and checked on r187 through the bridge the Eleven Altars experiment
// uses (coven_chars.js; see r187-check/). There: attach it right after the witch is made and before the bridge's
// bridgeMats() wraps her materials. It uses nothing that differs between the two versions; the one spot that
// depends on three.js's own shader text is marked "r187" below.
// Her levels: made for and checked at full detail. At 'light' her brim is still its own piece and this should work
// (not checked). At 'lightest' her hat is merged into other cloth and attach() stops with a message.
(function (G) {
  'use strict';
  const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t;
  // Her hat's own numbers (io_lod.js, "hat"): the opening's middle and slope, and today's brim edge (an ellipse).
  const TODAY = { ea: 0.166, eb: 0.186, ec: -0.015 };
  // The wide brim: 58 cm across and 60 cm front to back, a little further forward; its edge about level all the way
  // round at her eye line (1.50 m), where today's is level in front (1.56 m) and hangs 9 cm at the back.
  const WIDE = { ea: 0.290, eb: 0.300, ec: 0.005, front: -0.076, side: -0.036, back: -0.040, rip: 1.5 };
  const OPEN_Y = 1.5266, OPEN_K = 0.0296, OPEN_P = 0.816;       // height of the foot of the crown round the opening
  // how far the brim's edge hangs below the opening, by direction (a: 0 at the front, a quarter turn at her left)
  const dropToday = (ca) => 0.004 - 0.092 * Math.pow((1 - ca) / 2, 0.9);
  const dropWide = (ca) => { const c2 = ca * ca; return WIDE.side * (1 - c2) + (ca > 0 ? WIDE.front : WIDE.back) * c2; };
  const ripple = (a) => 0.010 * Math.sin(3 * a + 0.6) + 0.006 * Math.sin(5 * a + 2.0) + 0.004 * Math.sin(8 * a + 0.9);
  // the brim's edge for a brim size w (0..1) at direction a: [x, y above the opening's own height there, z]
  function edgeAt(a, w) {
    const sa = Math.sin(a), ca = Math.cos(a);
    return [lerp(TODAY.ea, WIDE.ea, w) * sa, lerp(dropToday(ca), dropWide(ca), w) + ripple(a) * lerp(1, WIDE.rip, w) + 0.009 * sa,
      lerp(TODAY.ec, WIDE.ec, w) + lerp(TODAY.eb, WIDE.eb, w) * ca];
  }

  // ---- NOT USED (round 2: "no shadow"). Kept so it can be found again; only read with { paintedShadow: true }. ----
  // The painted shadow, as shader text. P is a point in her head's own space (metres, as she was built: +z in front).
  // "Under the brim" means above a soft surface that hangs from the brim's edge and falls gently toward her face
  // (uIoS.y: how steeply), like the shadow of a low light; plus a faint darkening of everything close under the brim.
  const GLSL_VERT_DECL = '\nuniform mat4 uIoW2H; varying vec3 vIoHead;\n';
  const GLSL_VERT_BODY = '\nvIoHead = ( uIoW2H * modelMatrix * vec4( transformed, 1.0 ) ).xyz;\n';
  const GLSL_FRAG_DECL = `
uniform vec4 uIoE;   // the brim's edge: half-width, half-depth, middle (z), size 0..1
uniform vec4 uIoS;   // the shadow: depth 0..1, fall, softness, close-under darkening
uniform vec3 uIoTint;
varying vec3 vIoHead;
float ioBrimShade( vec3 P ) {
  vec2 q = vec2( P.x / uIoE.x, ( P.z - uIoE.z ) / uIoE.y );
  float rho = max( length( q ), 0.02 ), a = atan( q.x, q.y ), ca = cos( a ), sa = sin( a ), w = uIoE.w;
  float yOpen = ${OPEN_Y} + ${OPEN_K} * sign( ca ) * pow( abs( ca ), ${OPEN_P} );
  float d0 = 0.004 - 0.092 * pow( ( 1.0 - ca ) * 0.5, 0.9 );
  float d1 = ${WIDE.side.toFixed(4)} * ( 1.0 - ca * ca ) + ( ca > 0.0 ? ${WIDE.front.toFixed(4)} : ${WIDE.back.toFixed(4)} ) * ca * ca;
  float rip = ( 0.010 * sin( 3.0 * a + 0.6 ) + 0.006 * sin( 5.0 * a + 2.0 ) + 0.004 * sin( 8.0 * a + 0.9 ) ) * mix( 1.0, ${WIDE.rip.toFixed(2)}, w );
  float yEdge = yOpen + mix( d0, d1, w ) + rip + 0.009 * sa;
  float din = length( vec2( P.x, P.z - uIoE.z ) ) * ( 1.0 - rho ) / rho;          // metres inside the brim's edge
  float t = clamp( ( rho - 0.6 ) / 0.4, 0.0, 1.0 );
  float dy = yOpen + ( yEdge - yOpen ) * pow( t, 1.7 ) - P.y;                      // metres below the brim
  float inside = smoothstep( -0.004, 0.050, din ) * smoothstep( -0.012, 0.004, dy );
  float dIn = max( din, 0.0 );
  float yS = yEdge - uIoS.y * dIn, soft = uIoS.z * ( 0.35 + 4.0 * dIn );
  float line = smoothstep( yS - soft, yS + soft * 0.5, P.y );
  float near = uIoS.w * dIn / sqrt( dIn * dIn + dy * dy + 0.0004 ) * ( 1.0 - smoothstep( 0.05, 0.20, dy ) );
  return inside * max( line, near );
}
`;
  // kind 0: a shaded surface (face, hair, glasses, neck). kind 1: the brim itself, whose underside goes dark with the shadow.
  const GLSL_FRAG_BODY = [
    // the colour is dimmed, and in the deepest part it also sinks toward one flat dark, so what is in there (her eyes) cannot be made out
    '\n{ float ioS = ioBrimShade( vIoHead ) * uIoS.x; gl_FragColor.rgb *= pow( mix( vec3( 1.0 ), uIoTint, ioS ), vec3( 2.2 ) ); gl_FragColor.rgb = mix( gl_FragColor.rgb, pow( uIoTint * 0.55, vec3( 2.2 ) ), smoothstep( 0.55, 1.0, ioS ) * 0.7 ); }\n',
    '\n{ float ioS = ( gl_FrontFacing ? 0.0 : 0.62 ) * uIoS.x; gl_FragColor.rgb *= pow( mix( vec3( 1.0 ), uIoTint * 3.0, ioS ), vec3( 2.2 ) ); }\n',
  ];
  const SHADED = { face: 0, torso: 0, tress: 0, tressIn: 0, hairmass: 0, wisp: 0, lock: 0, wire: 0, pad: 0, lens: 0, brim: 1 };

  function attach(model, opts) {
    opts = opts || {};
    const THREE = opts.THREE || G.THREE;
    const meshes = model.meshes, brim = meshes.brim, felt = meshes.felt;
    if (!brim) throw new Error('io_brim: this Io has no brim (at her lightest level her hat is merged with other cloth)');
    const head = model.SK ? model.SK.head : model.skeleton.bones.find((b) => b.name === 'head');
    const headInv = model.skeleton.boneInverses[model.skeleton.bones.indexOf(head)];

    // ---------------------------------------------------------------- 1. the brim's points
    const bg = brim.geometry, bp = bg.attributes.position, bu = bg.attributes.uv, nb = bp.count;
    const P0 = Float32Array.from(bp.array), U0 = Float32Array.from(bu.array), N0 = Float32Array.from(bg.attributes.normal.array);
    // the foot of the crown, where the brim starts: the brim's own innermost points (v = 0), by direction
    const inner = []; for (let i = 0; i < nb; i++) if (U0[i * 2 + 1] < 1e-5) inner.push([U0[i * 2], P0[i * 3], P0[i * 3 + 1], P0[i * 3 + 2]]);
    inner.sort((p, q) => p[0] - q[0]);
    const innerAt = (u) => {
      let lo = 0, hi = inner.length - 1; if (u <= inner[0][0]) return inner[0]; if (u >= inner[hi][0]) return inner[hi];
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (inner[m][0] <= u) lo = m; else hi = m; }
      const A = inner[lo], B = inner[hi], f = (u - A[0]) / (B[0] - A[0] || 1); return [u, lerp(A[1], B[1], f), lerp(A[2], B[2], f), lerp(A[3], B[3], f)];
    };
    const brimPt = (u, t, w, out, o) => {
      const a = u * TAU, p0 = innerAt(u), e = edgeAt(a, w), sa = Math.sin(a), ca = Math.cos(a);
      // the edge's height is split back into its parts, so each fades in along the brim the way her own code does it
      const drop = lerp(dropToday(ca), dropWide(ca), w), rip = ripple(a) * lerp(1, WIDE.rip, w);
      out[o] = lerp(p0[1], e[0], t); out[o + 1] = p0[2] + drop * Math.pow(t, 1.7) + rip * t * t + 0.009 * sa * t; out[o + 2] = lerp(p0[3], e[2], t);
    };
    // the rolled edge is part of the 'felt' mesh (with the crown): its points are the ones within 4 mm of the brim's edge
    const edge0 = []; for (let i = 0; i < nb; i++) if (U0[i * 2 + 1] > 1 - 1e-5) edge0.push([U0[i * 2], P0[i * 3], P0[i * 3 + 1], P0[i * 3 + 2]]);
    const roll = [];
    if (felt) { const fp = felt.geometry.attributes.position;
      for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), y = fp.getY(i), z = fp.getZ(i); let best = 1e9, bu0 = 0, bx = 0, by = 0, bz = 0;
        if (y > 1.60) continue;
        for (const e of edge0) { const d = (x - e[1]) * (x - e[1]) + (y - e[2]) * (y - e[2]) + (z - e[3]) * (z - e[3]); if (d < best) { best = d; bu0 = e[0]; bx = e[1]; by = e[2]; bz = e[3]; } }
        if (best < 0.0035 * 0.0035) roll.push([i, bu0, x - bx, y - by, z - bz]); } }
    // normals, with points that share a place sharing a normal (the brim has a seam at the front)
    const weld = (() => { const map = new Map(), grp = new Int32Array(nb);
      for (let i = 0; i < nb; i++) { const k = Math.round(U0[i * 2] % 1 * 100000) + ',' + Math.round(U0[i * 2 + 1] * 100000); let g = map.get(k); if (g == null) { g = i; map.set(k, g); } grp[i] = g; }
      return grp; })();
    function normals() {
      const pos = bp.array, idx = bg.index.array, nor = new Float32Array(nb * 3);
      for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
        const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        for (const v of [idx[i], idx[i + 1], idx[i + 2]]) { const g = weld[v] * 3; nor[g] += nx; nor[g + 1] += ny; nor[g + 2] += nz; } }
      const N = bg.attributes.normal.array;
      for (let i = 0; i < nb; i++) { const g = weld[i] * 3, l = Math.hypot(nor[g], nor[g + 1], nor[g + 2]) || 1; N[i * 3] = nor[g] / l; N[i * 3 + 1] = nor[g + 1] / l; N[i * 3 + 2] = nor[g + 2] / l; }
      bg.attributes.normal.needsUpdate = true;
    }

    // ---------------------------------------------------------------- 1b. the bent tip of the crown
    // Today the crown's soft tip hangs down behind her right shoulder, just outside the small brim. A wide brim reaches
    // past that spot, so the tip would stab through it. As the brim widens, the tip is bent at two places, like felt:
    // near the top of the crown it lifts, so it runs out over the brim; past the brim's edge it droops again (as in
    // her character sheet). Each point of the crown knows how far along the crown it is (its picture's v), so nothing is rebuilt.
    const TAIL = { lift: 36 * Math.PI / 180, l1: [0.15, 0.29], droop: 34 * Math.PI / 180, l2: [0.36, 0.46], swing: 0.0 };
    const sm = (e0, e1, x) => { const u = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return u * u * (3 - 2 * u); };
    let tail = null;
    if (felt) { const fg = felt.geometry, fp = fg.attributes.position, fu = fg.attributes.uv, fn = fg.attributes.normal, n = fp.count;
      const isRoll = new Uint8Array(n); for (const r of roll) isRoll[r[0]] = 1;
      const F0 = Float32Array.from(fp.array), FN0 = Float32Array.from(fn.array), L = new Float32Array(n), rings = new Map();
      for (let i = 0; i < n; i++) { if (isRoll[i]) { L[i] = -1; continue; } L[i] = fu.getY(i) * 0.115; const k = Math.round(L[i] * 20000); let r = rings.get(k); if (!r) rings.set(k, r = [L[i], 0, 0, 0, 0]); r[1] += F0[i * 3]; r[2] += F0[i * 3 + 1]; r[3] += F0[i * 3 + 2]; r[4]++; }
      const line = [...rings.values()].filter((r) => r[4] >= 3).map((r) => [r[0], r[1] / r[4], r[2] / r[4], r[3] / r[4]]).sort((p, q) => p[0] - q[0]);
      const centre = (l) => { let j = 0; while (j < line.length - 2 && line[j + 1][0] < l) j++; const A = line[j], B = line[j + 1], f = Math.max(0, Math.min(1, (l - A[0]) / (B[0] - A[0] || 1))); return [lerp(A[1], B[1], f), lerp(A[2], B[2], f), lerp(A[3], B[3], f)]; };
      const piv1 = centre((TAIL.l1[0] + TAIL.l1[1]) / 2), piv2 = centre((TAIL.l2[0] + TAIL.l2[1]) / 2), far = centre(0.40);
      let dx = far[0] - piv1[0], dz = far[2] - piv1[2]; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
      tail = { fp, fn, F0, FN0, L, piv1, piv2, axis: [-dz, 0, dx], n, end: line.length ? line[line.length - 1][0] : 0 };       // axis = (the way the tip leans) x up: a turn about it lifts the tip
    }
    // turn point (x, y, z) about the line through c along unit axis k by angle a (Rodrigues); writes into out at o
    function turn(x, y, z, c, k, a, out, o, isDir) {
      if (!isDir) { x -= c[0]; y -= c[1]; z -= c[2]; }
      const cs = Math.cos(a), sn = Math.sin(a), d = (k[0] * x + k[1] * y + k[2] * z) * (1 - cs);
      const rx = x * cs + (k[1] * z - k[2] * y) * sn + k[0] * d, ry = y * cs + (k[2] * x - k[0] * z) * sn + k[1] * d, rz = z * cs + (k[0] * y - k[1] * x) * sn + k[2] * d;
      out[o] = rx + (isDir ? 0 : c[0]); out[o + 1] = ry + (isDir ? 0 : c[1]); out[o + 2] = rz + (isDir ? 0 : c[2]);
    }
    function bendTail(w) {
      if (!tail) return; const { fp, fn, F0, FN0, L, piv1, piv2, axis, n } = tail, pa = fp.array, na = fn.array, k = sm(0, 0.55, w);       // the tip is clear of the brim before the brim reaches it
      const q = [0, 0, 0];
      for (let i = 0; i < n; i++) { const l = L[i]; if (l < 0) continue; const o = i * 3;
        if (k === 0 || l <= TAIL.l1[0]) { pa[o] = F0[o]; pa[o + 1] = F0[o + 1]; pa[o + 2] = F0[o + 2]; na[o] = FN0[o]; na[o + 1] = FN0[o + 1]; na[o + 2] = FN0[o + 2]; continue; }
        const a2 = -TAIL.droop * k * sm(TAIL.l2[0], TAIL.l2[1], l), a1 = TAIL.lift * k * sm(TAIL.l1[0], TAIL.l1[1], l);
        turn(F0[o], F0[o + 1], F0[o + 2], piv2, axis, a2, q, 0, false); turn(q[0], q[1], q[2], piv1, axis, a1, pa, o, false);
        turn(FN0[o], FN0[o + 1], FN0[o + 2], piv2, axis, a2 + a1, na, o, true);
      }
      fp.needsUpdate = true; fn.needsUpdate = true;
    }
    let brimW = 0;
    const tmp = [0, 0, 0];
    function setBrim(w) {
      w = Math.max(0, Math.min(1, +w || 0)); brimW = w;
      const pos = bp.array, uv = bu.array;
      for (let i = 0; i < nb; i++) {
        const u = U0[i * 2], t = U0[i * 2 + 1];
        if (w === 0) { pos[i * 3] = P0[i * 3]; pos[i * 3 + 1] = P0[i * 3 + 1]; pos[i * 3 + 2] = P0[i * 3 + 2]; uv[i * 2 + 1] = t; continue; }
        brimPt(u, t, w, pos, i * 3);
        // The brim's picture is not stretched evenly: its outer fifth (the gold embroidery) and its inner fifth (where
        // the felt's picture has a join, hidden beside the band) keep their own widths; the plain felt between them stretches.
        const a = u * TAU, p0 = innerAt(u), e0 = edgeAt(a, 0), e1 = edgeAt(a, w);
        const f = Math.min(1, Math.hypot(e0[0] - p0[1], e0[2] - p0[3]) / Math.hypot(e1[0] - p0[1], e1[2] - p0[3])), t0 = 0.20 * f, t1 = 1 - 0.22 * f;
        uv[i * 2 + 1] = t < t0 ? t / f : t > t1 ? 1 - (1 - t) / f : 0.20 + (t - t0) / (t1 - t0) * 0.58;
      }
      bp.needsUpdate = true; bu.needsUpdate = true;
      if (w === 0) { bg.attributes.normal.array.set(N0); bg.attributes.normal.needsUpdate = true; } else normals();
      bendTail(w);
      if (felt && roll.length) { const fp = felt.geometry.attributes.position, fa = fp.array;
        for (const r of roll) { brimPt(r[1], 1, w, tmp, 0); const i = r[0] * 3; fa[i] = tmp[0] + r[2]; fa[i + 1] = tmp[1] + r[3]; fa[i + 2] = tmp[2] + r[4]; }
        fp.needsUpdate = true; }
      U.uIoE.value.set(lerp(TODAY.ea, WIDE.ea, w), lerp(TODAY.eb, WIDE.eb, w), lerp(TODAY.ec, WIDE.ec, w), w);
      // How far the shadow falls below the brim's edge, for each cm it sits in from the edge. Today's small brim sits high,
      // so its shadow falls steeply and reaches her brows; the wide brim is already at her eye line, so its shadow falls gently.
      U.uIoS.value.y = lerp(FALL[0], FALL[1], w);
      return w;
    }

    // ---------------------------------------------------------------- 2. the painted shadow: NOT USED (round 2: "no shadow")
    // Off unless the page asks for it by name. When it is off, the loop below does not run: not one of her materials or
    // meshes is touched, and setShadow() does nothing. The few numbers kept here (U) are only read by the shadow's own shaders.
    const SHADOW_ON = opts.paintedShadow === true;
    const U = {
      uIoW2H: { value: new THREE.Matrix4() },
      uIoE: { value: new THREE.Vector4(TODAY.ea, TODAY.eb, TODAY.ec, 0) },
      uIoS: { value: new THREE.Vector4(0, 0.13, 0.030, 0.30) },
      uIoTint: { value: new THREE.Vector3(0.13, 0.095, 0.15) },       // what full shadow leaves of a colour, as the eye sees it (the shader turns it into light): a cold dark, not pure black
    };
    const FALL = [0.55, 0.13];
    let depth = 0, lastFrame = -1;
    const _m = new THREE.Matrix4();
    // once a frame: where her head is now, so the shadow stays with her hat through every move
    function sync(renderer) {
      const f = renderer && renderer.info ? renderer.info.render.frame : -2; if (f === lastFrame) return; lastFrame = f;
      _m.multiplyMatrices(head.matrixWorld, headInv); U.uIoW2H.value.copy(_m).invert();
      U.uIoS.value.x = brim.visible ? depth : 0;                        // her hat can fall off ('down'): no hat, no shadow
    }
    const patched = [];
    if (SHADOW_ON) for (const key in SHADED) {
      const mesh = meshes[key]; if (!mesh) continue;
      const kind = SHADED[key];
      for (const mat of (Array.isArray(mesh.material) ? mesh.material : [mesh.material])) {
        if (!mat || mat.__ioBrim) continue; mat.__ioBrim = true;
        const first = mat.onBeforeCompile;
        // three.js shares one compiled shader between materials whose settings and patch text match. Each patched
        // material here gets its own name, so her face (which has its own patch) is never mixed up with another.
        const before = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
        mat.customProgramCacheKey = () => before + '|ioBrim:' + key;
        mat.onBeforeCompile = function (sh, r) {
          if (typeof first === 'function') first.call(this, sh, r);
          Object.assign(sh.uniforms, U);
          if (kind !== 1) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + GLSL_VERT_DECL).replace('#include <project_vertex>', '#include <project_vertex>' + GLSL_VERT_BODY);
          // r187: the same two chunk names exist there. If a later three.js renames them, these replaces find nothing and the shadow is simply absent.
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + (kind !== 1 ? GLSL_FRAG_DECL : '\nuniform vec4 uIoS; uniform vec3 uIoTint;\n'))
            .replace('#include <tonemapping_fragment>', GLSL_FRAG_BODY[kind] + '#include <tonemapping_fragment>');
        };
        mat.needsUpdate = true; patched.push(key);
      }
      const prev = mesh.onBeforeRender;
      mesh.onBeforeRender = function (renderer) { sync(renderer); if (prev) prev.apply(this, arguments); };
    }
    function setShadow(d) { if (!SHADOW_ON) return 0; depth = Math.max(0, Math.min(1, +d || 0)); U.uIoS.value.x = brim.visible ? depth : 0; return depth; }

    // ---------------------------------------------------------------- simple numbers
    function numbers() {
      const pos = bp.array; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, yF = 0, zF = -1e9;
      for (let i = 0; i < nb; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; if (z > zF) { zF = z; yF = y; } }
      let top = 0; if (felt) { const fa = felt.geometry.attributes.position.array; for (let i = 1; i < fa.length; i += 3) if (fa[i] > top) top = fa[i]; }
      return { brim: brimW, paintedShadow: SHADOW_ON ? depth : 'off', acrossCm: +((x1 - x0) * 100).toFixed(1), frontToBackCm: +((z1 - z0) * 100).toFixed(1), frontEdgeHeightM: +yF.toFixed(3), frontEdgeAheadOfFaceCm: +((zF - 0.108) * 100).toFixed(1), heightWithHatM: +top.toFixed(3), brimTriangles: bg.index.count / 3, rollPoints: roll.length };
    }
    setBrim(opts.brim == null ? 1 : opts.brim); setShadow(opts.shadow || 0);       // the brim is 58 cm unless the page says otherwise
    return { setBrim, setShadow, numbers, uniforms: U, patched, sync, paintedShadow: SHADOW_ON, TAIL, tail, get brim() { return brimW; }, get shadow() { return depth; } };
  }
  G.IO_BRIM = { attach, TODAY, WIDE, edgeAt };
})(typeof window !== 'undefined' ? window : globalThis);
