// kore.js: Kore's spell lights, ported from Moon Faire's Kore (Coven of the Moon Faire, jester_kit.js) to three.js 0.170.
// For now: Gilded Rebuke, her plain attack in its game form (g_rebuke). Her hip bells come off as a flail on their chain,
// she whips it overhead and down; a gold ring and burst where the bells strike, and a thread of gold carries the blow
// to the foe. The numbers are Moon Faire's own (metres, seconds); the fight draws her at Moon Faire's size.
//
//   const fx = makeKoreFx({ hero, scene, camera });  // hero: Kore's loaded scene, inside a group scaled 1 / 0.61
//   fx.play('g_rebuke');  ...each frame, after the animation and springs: fx.update(dt);
import * as THREE from 'three';
import { COL, V_GOLD, glowOnly, textures, makePoints, makeSprite, show, makeShocks, makeLook, heroGlow, sm, win, lerp, vcl, vramp, vease, vwin, rs } from './kit.js';

// her bells as the flail's head: two small gold bells like the pair on her belt chain, drawn bigger (as Moon Faire does)
function bellHead() {
  const g = new THREE.Group();
  const prof = [[0.0, 0.0], [0.004, 0.0], [0.018, 0.004], [0.026, 0.014], [0.028, 0.026], [0.024, 0.038], [0.017, 0.046], [0.008, 0.050], [0.0, 0.051]].map(([r, y]) => new THREE.Vector2(r, -y));
  const geo = new THREE.LatheGeometry(prof.reverse(), 24); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0xe8b44a, roughness: 0.28, metalness: 0.85, emissive: 0x6a3c06, emissiveIntensity: 0.6, side: THREE.DoubleSide });
  for (const [x, y, z, s] of [[-0.024, -0.012, 0.004, 1.0], [0.022, -0.02, -0.004, 0.94]]) { const b = new THREE.Mesh(geo, mat); b.position.set(x, y, z); b.scale.setScalar(1.5 * s); b.rotation.z = x < 0 ? 0.18 : -0.2; g.add(b); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0025, 8, 16), mat); ring.position.set(0, 0.004, 0); g.add(ring);
  return g;
}

export function makeKoreFx(opts) {
  const { hero, scene } = opts;
  const camNow = () => opts.camera;
  const fx = new THREE.Group(); fx.name = 'kore-fx'; scene.add(fx);
  const B = {}; hero.traverse((o) => { if (o.isBone) B[o.name] = o; });
  const tex = textures(), P = makePoints(fx, 900), SH = makeShocks(fx, 8), VF = makeLook(fx, camNow), glow = heroGlow(hero);
  const gGold = makeSprite(fx, tex.glow, COL.gold), ringGold = makeSprite(fx, tex.sigil, COL.gold, 29);
  const V = () => new THREE.Vector3(), _h1 = V(), _c1 = V(), _l1 = V(), _l2 = V(), _tgt = V(1, 0, 0), _rq0 = new THREE.Quaternion(), _rp = V();

  // named points on her (Moon Faire's anchor()), from our bones
  const HAND = { R: new THREE.Vector3(-0.014, -0.036, 0.008), L: new THREE.Vector3(0.014, -0.036, 0.008) };
  function anchor(name, out) {
    hero.updateMatrixWorld(true);
    switch (name) {
      case 'handR': return out.copy(HAND.R).applyMatrix4(B.hand_R.matrixWorld);
      case 'handL': return out.copy(HAND.L).applyMatrix4(B.hand_L.matrixWorld);
      case 'chest': return out.set(0, 0.03, 0.07).applyMatrix4(B.chest.matrixWorld);
      case 'bells': return out.set(0, -0.06, 0.01).applyMatrix4(B.chain.matrixWorld);
      case 'feet': return out.setFromMatrixPosition(hero.parent.matrixWorld);
      default: return out.setFromMatrixPosition(B.chest.matrixWorld);
    }
  }
  // the frame she casts in, and the middle of her foe: 2.6 m to her left (+x), as in Moon Faire
  function frame() { hero.parent.getWorldQuaternion(_rq0); hero.parent.getWorldPosition(_rp); _tgt.set(1, 0, 0).applyQuaternion(_rq0); }
  const at0 = (out, x, y, z) => out.set(x, y, z).applyQuaternion(_rq0).add(_rp);
  let tgtK = 1;
  const tgt0 = (out) => at0(out, 2.6 * tgtK, 1.15, 0);
  const toward = (out, p, d) => out.copy(p).addScaledVector(_tgt, d >= 2 ? d * tgtK : d);

  // ---- the flail: the hip bells on their chain, loose in her hand (a rope of 15 points) ----
  const FL_N = 15, flP = [], flV = []; for (let i = 0; i < FL_N; i++) { flP.push(V()); flV.push(V()); }
  const beadMat = new THREE.MeshStandardMaterial({ color: 0xe0ad48, roughness: 0.25, metalness: 0.9, emissive: 0x5a3606, emissiveIntensity: 0.5 });
  const flBeads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0085, 10, 8), beadMat, FL_N - 1); flBeads.frustumCulled = false;
  const flHead = bellHead(), flail = new THREE.Group(); flail.add(flBeads, flHead); flail.visible = false; fx.add(flail);
  const TRAIL_N = 26, trailPts = []; for (let i = 0; i < TRAIL_N; i++) trailPts.push(V());
  const trailGeo = new THREE.BufferGeometry(); trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 6), 3));
  { const col = new Float32Array(TRAIL_N * 6), idx = []; for (let i = 0; i < TRAIL_N; i++) { const a = Math.pow(1 - i / (TRAIL_N - 1), 1.5); for (let k = 0; k < 6; k++) col[i * 6 + k] = [1.0, 0.58, 0.16][k % 3] * a; if (i < TRAIL_N - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } trailGeo.setAttribute('color', new THREE.BufferAttribute(col, 3)); trailGeo.setIndex(idx); }
  const trail = new THREE.Mesh(trailGeo, glowOnly(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }))); trail.frustumCulled = false; trail.visible = false; fx.add(trail);
  let flInit = false, trailOn = 0;
  const _im = new THREE.Matrix4(), _fa = V(), _fb = V();
  function stepFlail(dt, hand, len, drive, driveW) {          // a rope from her hand; drive pulls the bells toward a scripted point
    const seg = len / (FL_N - 1);
    if (!flInit) { for (let i = 0; i < FL_N; i++) { flP[i].copy(hand); flP[i].y -= i * seg; flV[i].copy(flP[i]); } flInit = true; for (let i = 0; i < TRAIL_N; i++) trailPts[i].copy(flP[FL_N - 1]); }
    const steps = dt > 0 ? 3 : 0, h = dt / 3, floorY = _rp.y + 0.03;
    for (let s = 0; s < steps; s++) {
      for (let i = 1; i < FL_N; i++) { const p = flP[i], v = flV[i]; _fa.subVectors(p, v).multiplyScalar(0.985); v.copy(p); p.add(_fa); p.y -= 9.8 * h * h * (i === FL_N - 1 ? 1.6 : 1); if (p.y < floorY) p.y = floorY; }
      if (drive && driveW > 0) flP[FL_N - 1].lerp(drive, 1 - Math.pow(1 - driveW, h * 60));
      for (let it = 0; it < 6; it++) { flP[0].copy(hand); for (let i = 1; i < FL_N; i++) { _fa.subVectors(flP[i], flP[i - 1]); const L = _fa.length() || 1e-6, k = (L - seg) / L; if (i === 1) flP[i].addScaledVector(_fa, -k); else { flP[i - 1].addScaledVector(_fa, k * 0.5); flP[i].addScaledVector(_fa, -k * 0.5); } } }
    }
    flP[0].copy(hand);
    for (let i = 0; i < FL_N - 1; i++) { _fa.copy(flP[i]).lerp(flP[i + 1], 0.5); _im.makeTranslation(_fa.x, _fa.y, _fa.z); flBeads.setMatrixAt(i, _im); }
    flBeads.instanceMatrix.needsUpdate = true;
    const head = flP[FL_N - 1]; flHead.position.copy(head); _fa.subVectors(head, flP[FL_N - 2]).normalize(); flHead.quaternion.setFromUnitVectors(_fb.set(0, -1, 0), _fa);
    for (let i = TRAIL_N - 1; i > 0; i--) trailPts[i].copy(trailPts[i - 1]); trailPts[0].copy(head);
    const ta = trailGeo.attributes.position.array;
    for (let i = 0; i < TRAIL_N; i++) { const p = trailPts[i], w = 0.022 * (1 - i / TRAIL_N); ta[i * 6] = p.x; ta[i * 6 + 1] = p.y + w; ta[i * 6 + 2] = p.z; ta[i * 6 + 3] = p.x; ta[i * 6 + 4] = p.y - w; ta[i * 6 + 5] = p.z; }
    trailGeo.attributes.position.needsUpdate = true; trail.visible = trailOn > 0.01; trail.material.opacity = 0.7 * trailOn;      // Moon Faire set this before trailOn was known, so hers never showed; ours is kept thin and faint
  }
  // her hip bells hide while the flail is out: the chain bone shrinks to nothing
  function bellsShown(on) { if (B.chain) { B.chain.scale.setScalar(on ? 1 : 0.0001); B.chain.updateMatrixWorld(true); } }

  // ---- her moves' lights: each is fx(a, dt) with a = { t, fired }, and returns 'flail' while the flail is out ----
  const cue = (a, name, at) => { if (a.t >= at && !a.fired[name]) { a.fired[name] = true; return true; } return false; };
  const fxHitP = V();
  // Gilded Rebuke (Moon Faire's flipbook move: 8 frames at 4 fps, the bells strike on frame 5)
  function gildedRebuke(a, dt) {
    const T = a.t; if (T < 0.22 || T > 1.82) return;
    const hand = anchor('handR', _h1), len = lerp(0.14, 0.64, sm(0.25, 0.6, T)) * (1 - 0.78 * sm(1.52, 1.82, T));
    const strike = win(T, 0.9, 1.34, 0.05), whip = win(T, 0.58, 0.9, 0.08);
    let w = 0; const drive = _c1;
    if (strike > 0.01) { toward(drive, hand, len); drive.y += 0.01; w = 0.55 * strike; }
    else if (whip > 0.01) { toward(drive, hand, -0.55 * len); drive.y += len * 0.8; w = 0.2 * whip; }
    flail.visible = true; trailOn = win(T, 0.55, 1.45, 0.12); stepFlail(dt, hand, len, w > 0 ? drive : null, w);
    const head = flP[FL_N - 1], hit = win(T, 0.98, 1.4, 0.04);
    if (hit > 0.01) { show(gGold, head, 0.6 + 0.5 * hit, 0.9 * hit); show(ringGold, head, 0.2 + 0.7 * sm(0.98, 1.4, T), hit, T * 2); glow.light(head, 1.3 * hit, 0xffc060); }
    else if (trailOn > 0.01) glow.light(head, 0.35 * trailOn, 0xffc060);
    if (cue(a, 'hit', 1.0)) { fxHitP.copy(head); SH.shock(head, 0.06, 0.9, 0.45, COL.gold); SH.shock(head, 0.04, 0.5, 0.3, COL.white); P.burst(head, 70, 2.4, 0.8, 0.06, COL.gold, 2.0, 1.6); P.burst(head, 20, 1.0, 0.6, 0.09, COL.white, 0.5, 2); }
    if (T > 0.6 && T < 1.3 && Math.random() < 60 * dt) P.emit(head.x, head.y, head.z, rs() * 0.3, rs() * 0.3, rs() * 0.3, 0.45, 0.04, COL.gold, 0.8, 1.2);
    return 'flail';
  }
  // ... and in the game (g_rebuke): the blow is thrown from the bells to her foe as a thread of gold
  const REB_T = 1.0, REB_FLY = 0.13;
  function gRebuke(a, dt) {
    const out = gildedRebuke(a, dt), T = a.t;
    if (T < 0.45 || T > 1.9) return out;
    VF.ns = 'reb:';
    const hand = anchor('handR', _h1), camQ = camNow().quaternion, head = flP[FL_N - 1], r = T - REB_T;
    VF.hoop('whirl', hand, _rq0, 1.28 + 0.1 * Math.sin(T * 9), -T * 9, 0.5 * vwin(T, 0.5, 0.66, 0.98, 1.2), 0, V_GOLD, 1.7);      // the chain draws a thin gold ring as it comes over
    if (r >= 0) {
      if (!a.fired.thrown) { a.fired.thrown = true; a.from = (a.from || V()).copy(head); a.tg = tgt0(a.tg || V()); }
      const fly = vcl(r / REB_FLY), at = _l1.copy(a.from).lerp(a.tg, fly), e = r - REB_FLY;
      VF.strip('arc', _l2.copy(a.from).lerp(a.tg, Math.max(0, fly - 0.5)), at, 0.13, 0.9 * (1 - vramp(r, REB_FLY, REB_FLY + 0.12)), V_GOLD, 2.2);
      VF.orb('tip', at, 0.34, 0.9 * (1 - vramp(r, REB_FLY, REB_FLY + 0.1)), V_GOLD, 2.2);
      if (e >= 0) {
        if (cue(a, 'struck', REB_T + REB_FLY)) fxHitP.copy(a.tg);
        VF.wave('w', a.tg, new THREE.Quaternion(), 0.25 + 1.5 * vease(e / 0.34), 0.75 * vwin(e, 0, 0.03, 0.14, 0.34), camQ, V_GOLD, 1.7);
        VF.flare('f', a.tg, 2.4 * vwin(e, 0, 0.04, 0.07, 0.3), 0.07, vwin(e, 0, 0.03, 0.1, 0.3), V_GOLD, 2.4);
        VF.flare('fv', a.tg, 1.1 * vwin(e, 0, 0.04, 0.07, 0.24), 0.05, vwin(e, 0, 0.03, 0.08, 0.24), V_GOLD, 2.2, true);
        VF.motes('sp', a.tg, 140, e, { emit: 0.03, life: 0.55, spread: 1.1, size: 0.04, rise: 0.1, color: V_GOLD });
      }
    }
    VF.ns = ''; return out;
  }
  const MOVES = { g_rebuke: gRebuke, gilded_rebuke: gildedRebuke };

  let act = null, time = 0;
  function update(dt) {
    time += dt;
    frame();
    for (const s of [gGold, ringGold]) s.visible = false;
    VF.begin(); glow.begin(); trailOn = 0;
    let flailOn = false;
    if (act) { act.t += dt; if (act.fn) flailOn = act.fn(act, dt) === 'flail'; }
    if (!flailOn && flail.visible) { flail.visible = false; flInit = false; trail.visible = false; }
    bellsShown(!flailOn);
    glow.update(dt); SH.step(dt); P.step(dt, time);
  }
  return {
    fx, anchor, update,
    play(name) { act = { name, t: 0, fired: {}, fn: MOVES[name] || null }; flInit = false; return !!MOVES[name]; },
    stop() { act = null; },
    has: (name) => !!MOVES[name],
    get hitPoint() { return fxHitP; },
    set targetDist(v) { tgtK = v > 0 ? Math.min(2.6, Math.max(0.4, v / 2.6)) : 1; },
    reset() { act = null; flInit = false; flail.visible = trail.visible = false; P.clear(); SH.clear(); glow.clear(); VF.begin(); bellsShown(true); },
    dispose() { this.reset(); scene.remove(fx); }
  };
}
