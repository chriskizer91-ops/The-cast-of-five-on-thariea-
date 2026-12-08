// glide_patches.mjs: Experiment (glide, Dec 7, 2026): the flying posture, added to COPIES of Coven's witch files.
// Chris, Dec 7: "the way the witches glide can we make that look cooler like get like make them in a more like organic
// flying posture?" (his picture: world/reference/glide-reference-from-chris.jpg).
//
// Coven of the Moon Faire's own files are never written. build.mjs reads the copies in /home/claude/work/meadow/coven/
// as text, and these few changes are made to that text while bundling. Each piece of text to change must be found
// exactly once, or the build stops. Every change is marked "Experiment:" inside the page's code.
//
// What is added, to each witch: ONE new held pose called 'air' (no new shapes, no new pictures, no new triangles).
//   - Kore (jester_kit.js): a new stance 'air', made the way her 'hover' stance is made (defStance).
//   - Io (io_plus.js): a new held move 'air', made the way her 'hover' is made (it slides in and out).
// The pose slides between two sets of numbers: "rise" (light and upright: going up, or plain falling) and "fly"
// (arms out like wings, legs trailing with the knees bent and the boots up, head lifted). How far it is into "fly" is
// FLYP.k, which coven_chars.js sets every frame (0 = rise, 1 = fly), with the bank, speed, dash and dive beside it.
// The forward tip of her whole body is NOT here: coven_chars.js tips the group her model sits in (flightPose).
//
// The numbers are in her own space: x to her left, y from her feet to her head, z out in front of her, in metres.

// ---------------------------------------------------------------- Kore
const KORE_AIR = `
  // Experiment: (glide) the held pose 'air': a light upright pose for going up and falling, sliding into the flying pose
  // (arms out like wings, legs trailing, knees bent, boots up, head lifted) as FLYP.k goes from 0 to 1. The host sets FLYP.
  const FLYP = { k: 0, bank: 0, speed: 0, dash: 0, dive: 0, up: 0, t: 0, P: {
    rise: { sp: [0, 0.05, 0], hd: [0, -0.10, 0], sh: [0.05, 0.05],
      hR: [-0.40, 0.93, -0.04], hL: [0.42, 0.95, -0.02], eR: [-0.5, -0.2, -1], eL: [0.5, -0.2, -1], twR: 0.3, twL: 0.3, wrR: [0.05, 0], wrL: [0.05, 0],
      ftR: [-0.01, 0.12, -0.13, -0.08, 0.55, 0, 0.8], ftL: [0.01, 0.05, -0.04, 0.08, 0.45, 0, 0.8], knR: [-0.12, 0, 1], knL: [0.12, 0, 1] },
    fly: { hip: [0, 0, 0], sp: [0, -0.22, 0], hd: [0, -0.78, 0], sh: [0.12, 0.12],
      hR: [-0.555, 1.150, -0.150], hL: [0.540, 1.175, -0.135], eR: [-0.2, -0.45, -1], eL: [0.2, -0.45, -1], twR: 1.2, twL: 1.2, wrR: [-0.12, 0], wrL: [-0.12, 0],
      ftR: [-0.025, 0.20, -0.200, -0.10, 0.50, 0, 1], ftL: [0.020, 0.073, -0.159, 0.12, 0.42, 0, 1], knR: [-0.18, -0.2, 1], knL: [0.14, -0.2, 1] } } };
  defStance('air', 0.40, [], { rise: 1.35, live(B, t, kk) {
    const s = sm(0, 1, kk), F = FLYP, k = F.k, A = F.P.rise, Z = F.P.fly;
    for (const c in REST) { const r = REST[c], a = A[c] === undefined ? r : A[c], b = Z[c] === undefined ? a : Z[c];
      if (typeof r === 'number') B[c] += s * (a + (b - a) * k - r);
      else for (let i = 0; i < r.length; i++) { const av = a[i] === undefined ? r[i] : a[i], bv = b[i] === undefined ? av : b[i]; B[c][i] += s * (av + (bv - av) * k - r[i]); } }
    for (let i = 0; i < 6; i++) { const o = FP.soft[i] + (FP.open[i] - FP.soft[i]) * k; B.fR[i] += s * (o - REST.fR[i]); B.fL[i] += s * (o - REST.fL[i]); }      // hands open
    // alive: her arms and legs drift a little, each at its own pace; she is never frozen
    const q = s * k, a1 = Math.sin(t * 1.15), a2 = Math.sin(t * 0.92 + 1.9), l1 = Math.sin(t * 1.4 + 0.6), l2 = Math.sin(t * 1.1 + 2.7);
    B.hR[1] += q * 0.022 * a1; B.hR[2] += q * 0.016 * a2; B.hL[1] += q * 0.022 * a2; B.hL[2] += q * 0.016 * a1;
    B.ftR[1] += q * 0.035 * l1; B.ftR[2] -= q * 0.020 * l1; B.ftL[1] += q * 0.030 * l2; B.ftL[2] -= q * 0.018 * l2;
    B.hd[0] += q * (0.05 * Math.sin(t * 0.5) - 0.5 * F.bank); B.hd[2] += q * 0.3 * F.bank;      // she looks into the turn
    // banking: the wing on the inside of the turn drops back a little, the other lifts
    B.hR[1] += q * 0.16 * F.bank; B.hL[1] -= q * 0.16 * F.bank;
    // dashing or diving: arms swept further back along her body, legs straighter, a touch more tucked
    const sw = q * Math.min(1, F.dash + 0.7 * F.dive);
    B.hR[0] += sw * 0.13; B.hL[0] -= sw * 0.13; B.hR[1] -= sw * 0.20; B.hL[1] -= sw * 0.20; B.hR[2] -= sw * 0.03; B.hL[2] -= sw * 0.03;
    B.ftR[1] -= sw * 0.17; B.ftL[1] -= sw * 0.10; B.ftR[2] -= sw * 0.03;
    // floating down with no forward speed: arms a little higher and wider, as if holding the air
    const fl = q * (1 - F.speed); B.hR[1] += fl * 0.07; B.hL[1] += fl * 0.07; B.hR[2] += fl * 0.06; B.hL[2] += fl * 0.06;
    // going up (not yet flying): arms a little lower and back, toes pointed; falling: arms lift
    const up = s * (1 - k) * F.up; B.hR[1] -= up * 0.07; B.hL[1] -= up * 0.07; B.hR[0] -= up * -0.05; B.hL[0] += up * -0.05;
  } });

`;

// ---------------------------------------------------------------- Io
const IO_AIR = `
    if (hAir > 0.001) { const q = hAir, F = FLYP, k = F.k, A = F.P.rise, Z = F.P.fly, mx = (n, i) => (i == null ? A[n] + (Z[n] - A[n]) * k : A[n][i] + (Z[n][i] - A[n][i]) * k);       // Experiment: (glide) the held pose 'air'
      // a light upright pose for going up and falling, sliding into the flying pose (arms out like wings, legs trailing,
      // knees bent, boots up, head lifted) as FLYP.k goes from 0 to 1. The host (coven_chars.js) sets FLYP and tips her whole body.
      plant *= 1 - q;
      const t = clock, a1 = Math.sin(t * 1.15), a2 = Math.sin(t * 0.92 + 1.9), l1 = Math.sin(t * 1.4 + 0.6), l2 = Math.sin(t * 1.1 + 2.7), kq = k * q;
      const sw = Math.min(1, F.dash + 0.7 * F.dive) * kq, fl = (1 - F.speed) * kq, up = (1 - k) * F.up * q;
      add('spine1', mx('sp', 0) * q, 0, 0); add('spine2', mx('sp', 1) * q, 0, 0); add('spine3', mx('sp', 2) * q, 0, 0);
      add('neck', mx('nk') * q, -0.2 * F.bank * kq, 0); add('head', mx('hd') * q + 0.03 * Math.sin(t * 0.5) * kq, -0.35 * F.bank * kq, 0.2 * F.bank * kq);
      for (const [S, s] of SIDES) { const i = s < 0 ? 0 : 1, lw = s < 0 ? l1 : l2;
        add('thigh' + S, (mx('th', i) + 0.04 * lw * k - 0.06 * sw) * q, 0, s * mx('splay', i) * q);
        add('shin' + S, (mx('kn', i) + 0.10 * lw * k - (i ? 0.25 : 0.55) * sw) * q, 0, 0); add('foot' + S, mx('ft', i) * q, 0, 0);
        const h = mx('h' + S, 0), P = V3(h + s * (-0.12 * sw), mx('h' + S, 1) + 0.022 * (s < 0 ? a1 : a2) * kq - s * 0.15 * F.bank * kq - 0.19 * sw + 0.06 * fl - 0.06 * up, mx('h' + S, 2) + 0.016 * (s < 0 ? a2 : a1) * kq - 0.03 * sw + 0.05 * fl);
        reaches.push([S, P, q, s * mx('swv')]);
        aims.push([S, V3(s * mx('fd', 0), mx('fd', 1), mx('fd', 2)), V3(s * mx('pn', 0), mx('pn', 1), mx('pn', 2)), q]); fingers(S, lerp(0.24, mx('curl'), q)); }
      BLOW.k = kq; BLOW.t = t; BLOW.skirt = Z.blowSkirt; BLOW.hair = Z.blowHair;       // the air streams her skirt and hair back off her (softTarget)
      // her skirt: the back of it lifts off her legs and billows a little, the sides a little less (her hair and skirt already lie back along her, because they hang in her own space and she is tipped forward)
      for (const o of SOFT) if (!o.hair && o.out) { const bk = Math.max(0, -o.out.z), sd = Math.abs(o.out.x); o.lift = Math.max(o.lift, kq * (mx('liftB') * bk * bk + mx('liftS') * sd * sd) * (1 + 0.18 * Math.sin(t * 1.7 + o.out.x * 3)) + 0.05 * Math.max(0, -F.up) * (1 - k) * q); }
    }
`;
const IO_FLYP = `
  // Experiment: (glide) the numbers of her held pose 'air' (see the block marked "(glide)" in body()). rise: light and upright; fly: the flying pose.
  let hAir = 0; const FLYP = { k: 0, bank: 0, speed: 0, dash: 0, dive: 0, up: 0, t: 0, P: {
    rise: { sp: [0.02, 0.02, 0.01], nk: -0.04, hd: -0.06, th: [0.16, 0.05], kn: [0.42, 0.20], ft: [0.45, 0.40], splay: [0.03, 0.02],
      hR: [-0.36, 0.94, -0.05], hL: [0.38, 0.96, -0.03], swv: 0, fd: [0.5, -0.85, -0.1], pn: [-0.85, -0.5, 0.2], curl: 0.16, liftB: 0, liftS: 0 },
    fly: { sp: [-0.05, -0.08, -0.09], nk: -0.26, hd: -0.44, th: [-0.30, -0.12], kn: [1.50, 1.05], ft: [0.50, 0.42], splay: [0.07, 0.05],
      hR: [-0.500, 1.150, -0.150], hL: [0.488, 1.172, -0.136], swv: 0, fd: [0.92, -0.28, -0.26], pn: [0, -0.5, 0.87], curl: 0.05, liftB: 0.10, liftS: 0.06, blowSkirt: 0.08, blowHair: 0.30 } } };
`;

// [file, text to find (exactly once), what it becomes]
export const COVEN_PATCHES = [
  // Kore: the new stance sits just before her 'hover' stance; the model hands FLYP out as `fly`
  ['jester_kit.js', "  // ---------- Hover: she folds her legs under her and floats", KORE_AIR + "  // ---------- Hover: she folds her legs under her and floats"],
  ['jester_kit.js', "    debug: { textures: TEXLIST, SK, cloths, cur, base, REST, FP, meshes, MATS, chains, applyPose, clonePose }",
    "    fly: FLYP,       // Experiment: (glide) how far into the flying pose she is; set by the host\n    debug: { textures: TEXLIST, SK, cloths, cur, base, REST, FP, meshes, MATS, chains, applyPose, clonePose }"],
  // (Kore's face veil is held over her face while she flies by the veil's own file now: world/source/kore_face_veil.js, HOLD)
  // Io: 'air' is one more of her held moves; it slides in and out like squat, kneel and hover
  ['io_plus.js', "MOVES = ['pose', 'idle', 'walk', 'jog', 'squat', 'kneel', 'hover', ", "MOVES = ['pose', 'idle', 'walk', 'jog', 'squat', 'kneel', 'hover', 'air', "],
  ['io_plus.js', "  let jg = 0, hSq = 0, hKn = 0, hHv = 0;\n", "  let jg = 0, hSq = 0, hKn = 0, hHv = 0;\n" + IO_FLYP],
  ['io_plus.js', "hHv += ((N === 'hover' ? 1 : 0) - hHv) * Math.min(1, dt * 2.2);\n", "hHv += ((N === 'hover' ? 1 : 0) - hHv) * Math.min(1, dt * 2.2);\n    hAir += ((N === 'air' ? 1 : 0) - hAir) * Math.min(1, dt * (N === 'air' ? 5.5 : 7.5)); BLOW.k = 0;       // Experiment: (glide)\n"],
  ['io_plus.js', "    if (N === 'read') { const k = sm(0, 0.7, T);", IO_AIR + "    if (N === 'read') { const k = sm(0, 0.7, T);"],
  // Io's hair and skirt hang from short chains of bones, in her own space. While she flies, each chain is also pushed toward
  // her back (which is up and back in the world, because she is tipped forward), more toward its tip, with a slow flutter
  ['io_plus.js', "  function softTarget(o, i, c, out) {", "  const BLOW = { k: 0, t: 0, skirt: 0, hair: 0 };       // Experiment: (glide) the air on her hair and skirt while she flies\n  function softTarget(o, i, c, out) {"],
  ['io_plus.js', "    return out.normalize().multiplyScalar(o.len[i]).add(c);",
    "    if (BLOW.k > 0.001) { const bw = BLOW.k * (o.hair ? BLOW.hair : BLOW.skirt) * (0.3 + 0.7 * i / Math.max(1, o.b.length - 1)) * (1 + 0.22 * Math.sin(BLOW.t * 2.1 + o.P.x * 9 + i * 0.9)); out.y += 0.15 * bw; out.z -= bw; }       // Experiment: (glide)\n    return out.normalize().multiplyScalar(o.len[i]).add(c);"],
  ['io_plus.js', "    debug: { textures: TEXLIST, SK, meshes, cloths: [], headPoint", "    fly: FLYP,       // Experiment: (glide) how far into the flying pose she is; set by the host\n    debug: { textures: TEXLIST, SK, meshes, cloths: [], headPoint"],
  // Experiment: (slow frames, Dec 7) Chris: "when I jump near a tree ... it dropped to 1.2 frame per second". Kore's model lays ALL
  // her cloth afresh (about 90 cloth steps in one frame, some 15 times the work of a normal frame) whenever she moves more than
  // 1 m in one frame, meant for teleports. A Moonleap (24 m a second) or a dash in the air (26) passes 1 m a frame as soon as the
  // page is at 20 frames a second or slower, so every frame of the leap did that work, and the page fell to about 1 frame a second.
  // The line is now 3 m (the fastest real move is about 1.8 m a frame); a true teleport is further than that. ?cloth=old gives 1 m.
  ['jester_kit.js', "> 1.0) { resetCloth(); for (const c of chains) c.reset(); st.init = true; }",
    "> (/[?&]cloth=old/.test(location.search) ? 1.0 : 3.0)) { resetCloth(); for (const c of chains) c.reset(); st.init = true; }"],
];

// used by build.mjs (and by the pose lab in the scratch folder): the text of one of Coven's copied files, with the changes made
export function patchCoven(file, text) {
  for (const [f, from, to] of COVEN_PATCHES) {
    if (f !== file) continue;
    const n = text.split(from).length - 1;
    if (n !== 1) throw new Error('glide_patches: ' + file + ': expected once, found ' + n + ': ' + from.slice(0, 70));
    text = text.replace(from, () => to);
  }
  return text;
}
