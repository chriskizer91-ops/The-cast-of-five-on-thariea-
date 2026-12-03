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
  let on = true;
  function update(dt) {
    if (!on) return;
    dt = Math.min(Math.max(dt, 0), 1 / 20);
    const steps = dt > 0 ? 2 : 0, h = dt / Math.max(1, steps);
    for (const s of S) s.b.quaternion.copy(s.rest);                          // the clips leave these bones alone: start each frame from rest
    root.updateMatrixWorld(true);
    const floorY = root.getWorldPosition(_o).y + 0.012 * root.getWorldScale(_t).y;
    for (const s of S) {
      const M = s.b.matrixWorld; _o.setFromMatrixPosition(M); _t.copy(s.tip).applyMatrix4(M);
      const L = _t.distanceTo(_o); if (L < 1e-6) continue;
      if (!s.on) { s.p.copy(_t); s.pp.copy(_t); s.on = true; }
      for (let i = 0; i < steps; i++) {
        _a.subVectors(s.p, s.pp).multiplyScalar(s.damp); s.pp.copy(s.p); s.p.add(_a); s.p.y -= s.grav * L * h * h * 60;
        s.p.lerp(_t, 1 - Math.pow(1 - s.stiff, h * 60));
        _a.subVectors(s.p, _o); s.p.copy(_o).addScaledVector(_a.normalize(), L);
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
