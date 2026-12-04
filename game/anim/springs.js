// springs.js: light springs on a hero's loose bones (cape tiers, skirt, hood, horns, horn bells, the bell chain), run after
// the animation each frame. Each bone's tip is a point that lags behind where the clip puts it and swings back, so cloth
// and bells follow her moves. ES module; three.js is passed in.
//   const sp = makeSprings(THREE, root, KORE_SPRINGS); ... each frame after mixer.update(dt): sp.update(dt); sp.reset() after a jump
export const KORE_SPRINGS = [
  // [bone, stiffness (0..1, how fast it returns), damping (share of speed kept), max swing (degrees), tip below the bone if it has no child bone, gravity]
  ['horn_L', 0.30, 0.86, 22], ['horn_R', 0.30, 0.86, 22], ['hornTip_L', 0.18, 0.88, 32], ['hornTip_R', 0.18, 0.88, 32],
  ['hornBell_L', 0.07, 0.93, 55, 0.05, 3], ['hornBell_R', 0.07, 0.93, 55, 0.05, 3],
  ['hood_F', 0.45, 0.8, 10, 0.07], ['hood_B', 0.35, 0.82, 16, 0.08], ['hood_L', 0.4, 0.82, 14, 0.08], ['hood_R', 0.4, 0.82, 14, 0.08],
  ['chain', 0.05, 0.94, 60, 0.07, 3],
  ['skirt_F', 0.32, 0.84, 22, 0.3], ['skirt_B', 0.3, 0.85, 22, 0.3]
];
for (const t of ['A', 'B', 'C', 'D', 'E']) for (const s of ['back', 'side_L', 'side_R', 'front_L', 'front_R']) {
  const k = 'ABCDE'.indexOf(t);                                            // lower tiers: longer, looser; tips reach their hems
  KORE_SPRINGS.push(['cape' + t + '_' + s, 0.38 - 0.05 * k, 0.84 + 0.015 * k, 16 + 5 * k, [0.08, 0.1, 0.12, 0.18, 0.25][k]]);
}

// Io: her hat sits firm but its bent tip and the tip's end swing; her hair; the capelet, the cape and the long cloak (the cloak
// reaches the ground, so its springs are slow and heavy). Lengths from Io.glb (how far each bone's cloth hangs below it).
export const IO_SPRINGS = [
  ['hat', 0.55, 0.78, 5], ['hatTip', 0.22, 0.86, 24], ['hatTip2', 0.14, 0.88, 34, 0.12, 1.2],
  ['hairBack', 0.26, 0.85, 22], ['hairBack2', 0.18, 0.87, 30, 0.13], ['hair_L', 0.26, 0.85, 20, 0.19], ['hair_R', 0.26, 0.85, 20, 0.19],
  ['capeletBack', 0.42, 0.82, 14, 0.11], ['capeletSide_L', 0.42, 0.82, 14, 0.10], ['capeletSide_R', 0.42, 0.82, 14, 0.10], ['capeletFront_L', 0.45, 0.8, 12, 0.09], ['capeletFront_R', 0.45, 0.8, 12, 0.09],
  ['capeBack', 0.30, 0.85, 22, 0.32], ['capeSide_L', 0.33, 0.84, 20, 0.18], ['capeSide_R', 0.33, 0.84, 20, 0.18], ['capeFront_L', 0.36, 0.83, 16, 0.12], ['capeFront_R', 0.36, 0.83, 16, 0.12],
  ['cloakBack', 0.22, 0.87, 22, 0.42], ['cloakSide_L', 0.24, 0.87, 20, 0.42], ['cloakSide_R', 0.24, 0.87, 20, 0.42], ['cloakFront_L', 0.26, 0.86, 20, 0.36], ['cloakFront_R', 0.26, 0.86, 20, 0.36]
];

// Pip: his ears (stiff, nearly weightless; the tips' springs point up), his tail in four links (the tip loosest), the coat's five
// panels, the capelet's five, and his satchel. Lengths from Pip.glb. His sword and blade are left to the clips.
export const PIP_SPRINGS = [
  ['ear_L', 0.42, 0.8, 10, 0, 0.05], ['ear_R', 0.42, 0.8, 10, 0, 0.05], ['earTip_L', 0.3, 0.82, 16, -0.04, 0.05], ['earTip_R', 0.3, 0.82, 16, -0.04, 0.05],
  ['tail1', 0.3, 0.86, 14], ['tail2', 0.22, 0.87, 20], ['tail3', 0.16, 0.88, 26], ['tail4', 0.12, 0.9, 30, 0.06],
  ['coatBack', 0.3, 0.85, 18, 0.32], ['coatSide_L', 0.32, 0.85, 18, 0.27], ['coatSide_R', 0.32, 0.85, 18, 0.27], ['coatFront_L', 0.36, 0.83, 14, 0.16], ['coatFront_R', 0.36, 0.83, 14, 0.16],
  ['capeBack', 0.4, 0.82, 14, 0.14], ['capeSide_L', 0.42, 0.82, 14, 0.12], ['capeSide_R', 0.42, 0.82, 14, 0.12], ['capeFront_L', 0.45, 0.8, 12, 0.075], ['capeFront_R', 0.45, 0.8, 12, 0.075],
  ['satchel', 0.2, 0.88, 22, 0.06, 1]
];
PIP_SPRINGS.front = /Front/;      // his coat's front panels are kept in front of his legs

export function makeSprings(THREE, root, list) {
  const V = () => new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _a = V(), _b = V(), _o = V(), _t = V();
  const B = {}; root.traverse((o) => { if (o.isBone) B[o.name] = o; });
  const S = [];
  for (const [name, stiff, damp, maxDeg, drop, grav] of list) {
    const b = B[name]; if (!b) continue;
    const kid = b.children.find((c) => c.isBone), tip = kid ? kid.position.clone() : new THREE.Vector3(0, -(drop || 0.1), 0);
    if (!kid) { const out = new THREE.Vector3(b.position.x, 0, b.position.z); if (out.lengthSq() > 1e-8) tip.addScaledVector(out.normalize(), 0.25 * (drop || 0.1)); }      // hems flare out a little
    S.push({ b, rest: b.quaternion.clone(), tip, stiff, damp, max: maxDeg * Math.PI / 180, grav: grav || 0.6, p: V(), pp: V(), on: false, len: tip.length() });
  }
  // parents first, so a child spring reads its parent's swung place
  const depth = (o) => { let d = 0; while (o.parent) { d++; o = o.parent; } return d; };
  S.sort((x, y) => depth(x.b) - depth(y.b));
  // her legs, as points down each thigh and shin with a thickness: the front panels of her cape and skirt are wide sheets,
  // so each is kept in front of any leg point at its own height (within its half-width), swinging forward over a knee as
  // it comes up in a stride instead of letting it show through. Sizes in her own units.
  const LEGS = [['thigh_R', 'shin_R', 'foot_R'], ['thigh_L', 'shin_L', 'foot_L']].filter((l) => l.every((n) => B[n])).map((l) => l.map((n) => B[n]));
  const FRONT = new Set(S.filter((s) => (list.front || /front|^skirt_F/).test(s.b.name)));
  const LEG_PTS = [[0, 0.5, 0.075], [1, 0, 0.07], [1, 0.4, 0.06], [1, 0.75, 0.055]];     // [thigh 0 / shin 1, how far down it, thickness]
  const legP = LEGS.flatMap(() => LEG_PTS.map(() => [V(), 0])), _ka = V(), _kb = V(), _f = V(), _sd = V(), _c = V();
  let HALF_W = 0.1;
  function keepInFront(o, p) {
    const dy = o.y - p.y; if (dy < 1e-4) return;
    for (const [q, r] of legP) {
      const u = (o.y - q.y) / dy; if (u < 0.08 || u > 1.25) continue;
      _c.copy(o).lerp(p, Math.min(u, 1));
      _ka.subVectors(q, _c); if (Math.abs(_ka.dot(_sd)) > HALF_W) continue;
      const need = _ka.dot(_f) + r; if (need <= 0) continue;
      p.addScaledVector(_f, need / Math.min(u, 1));
    }
  }
  let on = true;
  function update(dt) {
    if (!on) return;
    dt = Math.min(Math.max(dt, 0), 1 / 20);
    const steps = dt > 0 ? 2 : 0, h = dt / Math.max(1, steps);
    for (const s of S) s.b.quaternion.copy(s.rest);                          // the clips leave these bones alone: start each frame from rest
    root.updateMatrixWorld(true);
    const sc = root.getWorldScale(_t).y, floorY = root.getWorldPosition(_o).y + 0.03 * sc;      // hems stop 3 cm (her units) above the ground: their cloth hangs past the bone tips
    _f.set(0, 0, 1).transformDirection(root.matrixWorld); _sd.set(1, 0, 0).transformDirection(root.matrixWorld); HALF_W = 0.1 * sc;
    LEGS.forEach((l, i) => LEG_PTS.forEach(([k, u, r], j) => { const g = legP[i * LEG_PTS.length + j]; l[k].getWorldPosition(_ka); l[k + 1].getWorldPosition(_kb); g[0].copy(_ka).lerp(_kb, u); g[1] = r * sc; }));
    for (const s of S) {
      const M = s.b.matrixWorld; _o.setFromMatrixPosition(M); _t.copy(s.tip).applyMatrix4(M);
      const L = _t.distanceTo(_o); if (L < 1e-6) continue;
      if (!s.on) { s.p.copy(_t); s.pp.copy(_t); s.on = true; }
      for (let i = 0; i < steps; i++) {
        _a.subVectors(s.p, s.pp).multiplyScalar(s.damp); s.pp.copy(s.p); s.p.add(_a); s.p.y -= s.grav * L * h * h * 60;
        s.p.lerp(_t, 1 - Math.pow(1 - s.stiff, h * 60));
        _a.subVectors(s.p, _o); s.p.copy(_o).addScaledVector(_a.normalize(), L);
        if (FRONT.has(s)) { keepInFront(_o, s.p); _a.subVectors(s.p, _o); s.p.copy(_o).addScaledVector(_a.normalize(), L); }
        floor(s.p, L, floorY);
      }
      // limit the swing, then turn the bone so its tip points at the spring's point
      _a.subVectors(_t, _o).normalize(); _b.subVectors(s.p, _o).normalize();
      const ang = Math.acos(Math.min(1, Math.max(-1, _a.dot(_b))));
      if (ang > s.max) { _q.setFromUnitVectors(_a, _b); _q2.identity().slerp(_q, s.max / ang); _b.copy(_a).applyQuaternion(_q2); s.p.copy(_o).addScaledVector(_b, L); floor(s.p, L, floorY); _b.subVectors(s.p, _o).normalize(); }
      if (ang < 1e-5) continue;
      _q.setFromUnitVectors(_a, _b);                                         // the world swing
      s.b.getWorldQuaternion(_q2); _q2.premultiply(_q);                      // the bone's new world turn
      s.b.parent.getWorldQuaternion(_q); s.b.quaternion.copy(_q.invert().multiply(_q2));
      s.b.updateMatrixWorld(true);
    }
  }
  // a tip below the ground is laid on it, swung out the way it already leans (hems spread on the floor when she kneels)
  function floor(p, L, fy) {
    if (p.y >= fy) return;
    const dx = p.x - _o.x, dz = p.z - _o.z, q = Math.hypot(dx, dz) || 1e-6, hz = Math.sqrt(Math.max(0, L * L - (_o.y - fy) ** 2));
    p.set(_o.x + dx / q * hz, Math.max(fy, _o.y - L), _o.z + dz / q * hz);
  }
  function reset() { for (const s of S) s.on = false; }
  return { update, reset, list: S, set enabled(v) { on = !!v; if (!on) reset(); }, get enabled() { return on; } };
}
