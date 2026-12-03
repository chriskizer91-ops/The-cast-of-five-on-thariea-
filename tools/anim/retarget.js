// retarget.js: copies one sampled Moon Faire pose onto our rig (three.js 0.170, ES module).
//
// Both rigs keep every bone unrotated in the bind pose, face +Z and stand on y = 0, so a bone's turn in the world means
// nearly the same on both. The steps for each frame:
//   1. every mapped bone takes Moon Faire's turn in the world, measured from her own rest pose (her REST channels);
//      so when she stands at rest, ours stands in our rest pose (our arms rest wider: about 23 degrees against her 15).
//   2. arms: away from rest the upper and lower arm are swung to point exactly where hers point, so elbows bend as hers
//      do; near rest the rest offset is kept so the hands stay clear of the cape. The hand keeps its turn against the
//      forearm, the wrist bend is limited so a hand never folds back through the arm.
//   3. legs: two-bone IK puts each ankle where hers is (scaled by S), so planted feet stay planted; the bend plane is
//      the one the copied turns give. Hips move by her hip motion times S.
//   4. hands: pushed out of our body (an oval per height, measured from Kore.glb, and a ball for the hood) so they rest
//      on her cape and skirt, not inside them.
// Everything is in our model's own units (Kore stands 1.0 tall). S = 0.61 (our hips 0.54 against her 0.885 in motion).
export const MAP = {
  hips: 'hips', spine: ['spine1', 'spine2'], chest: 'spine3', neck: 'neck', head: 'head',
  shoulder_R: 'clavR', shoulder_L: 'clavL', upperArm_R: 'uarmR', upperArm_L: 'uarmL', lowerArm_R: 'farmR', lowerArm_L: 'farmL',
  hand_R: 'handR', hand_L: 'handL', thigh_R: 'thighR', thigh_L: 'thighL', shin_R: 'shinR', shin_L: 'shinL', foot_R: 'footR', foot_L: 'footL'
};
export const ORDER = ['hips', 'spine', 'chest', 'neck', 'head', 'shoulder_R', 'upperArm_R', 'lowerArm_R', 'hand_R', 'shoulder_L', 'upperArm_L', 'lowerArm_L', 'hand_L',
  'thigh_R', 'shin_R', 'foot_R', 'thigh_L', 'shin_L', 'foot_L'];

export function makeRetarget(THREE, root, opts) {
  opts = opts || {};
  const S = opts.scale || 0.61;
  const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
  const B = {}; root.traverse((o) => { if (o.isBone) B[o.name] = o; });
  for (const n of ORDER) if (!B[n]) throw new Error('missing bone ' + n);
  // our bind: every bone unrotated; keep the rest places
  const home = {}; for (const n in B) home[n] = B[n].position.clone();
  root.updateMatrixWorld(true);
  const bindW = {}; for (const n in B) bindW[n] = B[n].getWorldPosition(V());
  const restInfo = opts.rest;                        // Moon Faire: { restPose: { bone: { p, q } } }
  const mfRestQ = {}, mfRestP = {};
  for (const k in restInfo.restPose) { const r = restInfo.restPose[k]; mfRestQ[k] = new THREE.Quaternion(...r.q); mfRestP[k] = V(...r.p); }
  const inv = (q) => q.clone().invert();
  const mfRestQi = {}; for (const k in mfRestQ) mfRestQi[k] = inv(mfRestQ[k]);
  // directions of our arm bones at rest, and of hers in her rest pose (in the body frame: both chests are unrotated at rest)
  const dirO = {}, dirM = {};
  for (const s of ['R', 'L']) {
    dirO['upperArm_' + s] = bindW['lowerArm_' + s].clone().sub(bindW['upperArm_' + s]).normalize();
    dirO['lowerArm_' + s] = bindW['hand_' + s].clone().sub(bindW['lowerArm_' + s]).normalize();
    dirM['upperArm_' + s] = mfRestP['farm' + s].clone().sub(mfRestP['uarm' + s]).normalize();
    dirM['lowerArm_' + s] = mfRestP['hand' + s].clone().sub(mfRestP['farm' + s]).normalize();
  }
  const ankleOff = {}; for (const s of ['R', 'L']) ankleOff[s] = bindW['foot_' + s].clone().sub(mfRestP['foot' + s].clone().multiplyScalar(S));
  const hipOff = bindW.hips.clone().sub(mfRestP.hips.clone().multiplyScalar(S));
  const len = (a, b) => bindW[a].distanceTo(bindW[b]);
  const LEG = { l1: len('thigh_R', 'shin_R'), l2: len('shin_R', 'foot_R') }, ARM = { l1: len('upperArm_R', 'lowerArm_R'), l2: len('lowerArm_R', 'hand_R') };

  // the body the hands rest against, measured from Kore.glb at rest (tools/anim: the widest cape and skirt points per
  // height band): [height, half width, front, back] in rest space; read in the hips' frame below 0.62, the chest's above
  const PROF = opts.profile || [[0.42, 0.17, 0.135, -0.14], [0.48, 0.18, 0.125, -0.12], [0.52, 0.205, 0.117, -0.11], [0.56, 0.20, 0.112, -0.10],
    [0.60, 0.178, 0.105, -0.09], [0.64, 0.148, 0.106, -0.086], [0.68, 0.122, 0.106, -0.085], [0.72, 0.112, 0.078, -0.08], [0.75, 0.095, 0.06, -0.07]];
  const HEAD = opts.head ? { c: V(...opts.head.c), r: opts.head.r } : { c: V(0, 0.06, 0.01), r: 0.088 };       // the hood, round the head bone
  const MARGIN = 0.022;                                  // half a hand's thickness
  // the middle of each hand, from its wrist, in the hand's own frame (from the hand's vertices at rest)
  const handMid = opts.handMid ? { R: V(...opts.handMid), L: V(-opts.handMid[0], opts.handMid[1], opts.handMid[2]) } : { R: V(-0.012, -0.03, 0.006), L: V(0.012, -0.03, 0.006) };
  const _q1 = Q(), _q2 = Q(), _q3 = Q(), _v1 = V(), _v2 = V(), _v3 = V(), _v4 = V(), _m = new THREE.Matrix4();
  const wq = (b) => b.getWorldQuaternion(Q());
  function setWorldQ(b, q) { b.parent.getWorldQuaternion(_q1); b.quaternion.copy(_q1.invert().multiply(q)); b.updateMatrixWorld(true); }
  const wp = (b) => b.getWorldPosition(V());
  const swing = (a, b) => Q().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());
  // rotate bone b (world) by r about its own joint
  function preRot(b, r) { setWorldQ(b, r.clone().multiply(wq(b))); }
  // two-bone fix-up: keep the bend plane of the chain a-b-c, move the end c onto T
  function twoBone(a, bm, c, T, hingeHint) {
    const A = wp(a), Bp = wp(bm), C = wp(c);
    const l1 = A.distanceTo(Bp), l2 = Bp.distanceTo(C);
    let d = A.distanceTo(T); d = Math.min(Math.max(d, Math.abs(l1 - l2) + 1e-4), (l1 + l2) * 0.9995);
    const u = _v1.subVectors(Bp, A).normalize(), w = _v2.subVectors(C, Bp).normalize();
    let n = _v3.crossVectors(u, w);
    if (n.lengthSq() < 1e-8) n.copy(hingeHint); n.normalize();
    // the angle between the two bones now, and the angle wanted (law of cosines)
    const cur = Math.acos(Math.min(1, Math.max(-1, u.dot(w))));
    const want = Math.PI - Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2))));
    preRot(bm, Q().setFromAxisAngle(n, want - cur));
    const C2 = wp(c);
    preRot(a, swing(C2.sub(A), _v4.subVectors(T, A)));
  }
  // push a point out of the body; returns how far it moved
  const _mi = new THREE.Matrix4();
  function pushOut(P) {
    let moved = 0;
    // the hood
    const hc = HEAD.c.clone().applyMatrix4(B.head.matrixWorld), d = P.distanceTo(hc), r = HEAD.r + MARGIN * 0.5;
    if (d < r) { const dir = P.clone().sub(hc).normalize(); P.copy(hc).addScaledVector(dir, r); moved += r - d; }
    // the torso, cape and skirt: an oval for each height, front and back different
    for (const bn of ['hips', 'chest']) {
      const M = B[bn].matrixWorld, L = P.clone().applyMatrix4(_mi.copy(M).invert()).add(bindW[bn]);      // as if she stood at rest
      if ((bn === 'hips') !== (L.y < 0.62)) continue;
      if (L.y < PROF[0][0] || L.y > PROF[PROF.length - 1][0]) continue;
      let i = 1; while (PROF[i][0] < L.y) i++;
      const a = PROF[i - 1], b = PROF[i], u = (L.y - a[0]) / (b[0] - a[0]), rx = a[1] + (b[1] - a[1]) * u + MARGIN;
      const rz = (L.z >= 0 ? a[2] + (b[2] - a[2]) * u + MARGIN : -(a[3] + (b[3] - a[3]) * u) + MARGIN);
      const e = Math.hypot(L.x / rx, L.z / rz);
      if (e < 1 && e > 1e-6) { const before = L.clone(); L.x /= e; L.z /= e; moved += before.distanceTo(L); P.copy(L.sub(bindW[bn]).applyMatrix4(M)); }
    }
    return moved;
  }

  const footErr = { R: 0, L: 0 }, footAt = { R: null, L: null };
  // apply one frame: f = { q: { mfBone: [x,y,z,w] }, p: { mfBone: [x,y,z] }, spin }
  function apply(f, mode) {
    const mq = {}, mp = {};
    for (const k in f.q) mq[k] = new THREE.Quaternion(...f.q[k]);
    for (const k in f.p) mp[k] = V(...f.p[k]);
    const delta = (k) => mq[k].clone().multiply(mfRestQi[k]);          // her turn away from her own rest pose
    for (const n in B) { B[n].quaternion.identity(); B[n].position.copy(home[n]); }
    // hips
    B.hips.position.copy(mp.hips.clone().multiplyScalar(S).add(hipOff)).sub(_v1.setFromMatrixPosition(B.hips.parent.matrixWorld));
    root.updateMatrixWorld(true);
    setWorldQ(B.hips, delta('hips'));
    // if a foot is out of reach (our legs are a touch shorter for her stride), the hips sink until it is not
    const spinQ = Q().setFromAxisAngle(V(0, 1, 0), f.spin || 0), ankleT = {};
    let drop = 0;
    for (const s of ['R', 'L']) {
      ankleT[s] = mp['foot' + s].clone().multiplyScalar(S).add(ankleOff[s].clone().applyQuaternion(spinQ)).add(_v1.setFromMatrixPosition(root.matrixWorld));
      const A = wp(B['thigh_' + s]), m = (LEG.l1 + LEG.l2) * 0.998, h = Math.hypot(A.x - ankleT[s].x, A.z - ankleT[s].z), v = A.y - ankleT[s].y;
      if (Math.hypot(h, v) > m && h < m) drop = Math.max(drop, v - Math.sqrt(m * m - h * h));
    }
    if (drop > 0) { B.hips.position.y -= drop; B.hips.updateMatrixWorld(true); }
    setWorldQ(B.spine, delta('spine1').slerp(delta('spine2'), 0.5));
    setWorldQ(B.chest, delta('spine3'));
    setWorldQ(B.neck, delta('neck'));
    setWorldQ(B.head, delta('head'));
    for (const s of ['R', 'L']) {
      setWorldQ(B['shoulder_' + s], delta('clav' + s));
      // arm: copy, then swing toward her bone directions away from rest
      const chestQ = mq.spine3;
      for (const [ours, mf, child] of [['upperArm_' + s, 'uarm' + s, 'farm' + s], ['lowerArm_' + s, 'farm' + s, 'hand' + s]]) {
        setWorldQ(B[ours], delta(mf));
        const dMF = mp[child].clone().sub(mp[mf]).normalize();               // where her bone points now
        const dCopy = dirO[ours].clone().applyQuaternion(wq(B[ours]));        // where ours points after the copy
        const restNow = dirM[ours].clone().applyQuaternion(chestQ);           // where hers points at rest, carried by her chest
        const c = dMF.dot(restNow), w = Math.pow(Math.min(1, Math.max(0, (c - 0.25) / 0.75)), 1.5);      // 1 at rest, 0 once 75 degrees away
        const dWant = dMF.clone().lerp(dCopy, w).normalize();
        preRot(B[ours], swing(dCopy, dWant));
      }
      // hand: her turn from rest, carried by how much our forearm differs from hers
      const faMF = mq['farm' + s].clone().multiply(mfRestQi['farm' + s]), faO = wq(B['lowerArm_' + s]);
      const corr = faO.clone().multiply(faMF.clone().invert());                // the forearm's swing beyond the copy
      setWorldQ(B['hand_' + s], corr.multiply(delta('hand' + s)));
      limitWrist(s);
    }
    // legs: ankles where hers are, scaled; spin turns the side offset with her
    for (const s of ['R', 'L']) {
      setWorldQ(B['thigh_' + s], delta('thigh' + s));
      setWorldQ(B['shin_' + s], delta('shin' + s));
      const T = ankleT[s];
      const hint = V(1, 0, 0).applyQuaternion(wq(B['thigh_' + s]));
      twoBone(B['thigh_' + s], B['shin_' + s], B['foot_' + s], T, hint);
      footErr[s] = wp(B['foot_' + s]).distanceTo(T); footAt[s] = wp(B['foot_' + s]).toArray();
      setWorldQ(B['foot_' + s], delta('foot' + s));
    }
    // hands rest on the body, not inside it: the middle of the hand is pushed out, the arm follows
    if (opts.push !== false) for (const s of ['R', 'L']) {
      const h = B['hand_' + s], W0 = wp(h), C = handMid[s].clone().applyMatrix4(h.matrixWorld), C2 = C.clone(), m = pushOut(C2);
      if (m > 1e-4) {
        const handQ = wq(h), T = W0.add(C2.sub(C));
        for (let k = 0; k < 2; k++) twoBone(B['upperArm_' + s], B['lowerArm_' + s], h, T, V(0, 0, 1));
        setWorldQ(h, handQ); limitWrist(s);
      }
    }
    root.updateMatrixWorld(true);
    placeBook(f.book, mq, mp);
    placeBlade(f, mq, mode);
    placeFingers(f);
  }
  // Pip's sword ('blade': its bone at the middle of the grip, a child of the hips). In its scabbard it sits at rest; drawn, its grip
  // is at grip_R and it lies in his hand the way Callisto's sword lies in hers (her sword measured in her hand's frame, carried into
  // his hand's frame). Between the two it slides out along its scabbard as hers does, then goes to his hand.
  // mode: 'hand' (held, as she holds it on guard), 'sheath' (left in its scabbard), or null (as Callisto's sword is, if she has it out)
  const BL = opts.blade ? (() => {
    const o = opts.blade, tip = V(...o.tip).normalize(), edge = V(...o.edge); edge.addScaledVector(tip, -edge.dot(tip)).normalize();
    const Mo = new THREE.Matrix4().makeBasis(edge, tip, V().crossVectors(edge, tip)), MoT = Mo.clone().transpose();
    // his right hand at rest: e1 along the fingers, e2 out of the palm, e3 toward the thumb; Moon Faire's right hand the same way
    const d = V(...o.hand.d).normalize(), p = V(...o.hand.n).negate(); p.addScaledVector(d, -p.dot(d)).normalize();
    const Bp = new THREE.Matrix4().makeBasis(d, p, V().crossVectors(d, p));
    const a = 15 * Math.PI / 180, Bm = new THREE.Matrix4().makeBasis(V(-Math.sin(a), -Math.cos(a), 0), V(Math.cos(a), -Math.sin(a), 0), V(0, 0, 1));
    const C = Bp.clone().multiply(Bm.clone().transpose());
    // held without a sword of hers to follow: the grip across his palm, the blade out past his thumb, 35 degrees toward his fingers
    const b = 35 * Math.PI / 180, e1 = V().setFromMatrixColumn(Bp, 0), e3 = V().setFromMatrixColumn(Bp, 2);
    const ht = e1.clone().multiplyScalar(Math.sin(b)).addScaledVector(e3, Math.cos(b)), he = e1.clone().multiplyScalar(Math.cos(b)).addScaledVector(e3, -Math.sin(b));
    const Hm = new THREE.Matrix4().makeBasis(he, ht, V().crossVectors(he, ht));
    const Ci = Q().setFromRotationMatrix(C).invert();
    const rel = o.rel ? new THREE.Quaternion(...o.rel) : null;
    return { tip, MoT, C, Ci, Hm, rel, len: o.slideLen || 0.25, mfLen: o.mfSlide || 0.585, near: o.near || [0.075, 0.16] };
  })() : null;
  let bladeOut = null;
  const _mA = new THREE.Matrix4(), _mB = new THREE.Matrix4();
  function placeBlade(f, mq, mode) {
    bladeOut = null; if (!BL || !B.blade || !B.grip_R) return;
    const bl = B.blade; bl.quaternion.identity(); bl.position.copy(home.blade); bl.updateMatrixWorld(true);
    const sw = f.sword, kh = mode === 'hand' ? 1 : mode === 'sheath' || !sw ? 0 : 1 - smooth(BL.near[0], BL.near[1], sw.hand);
    const slide = mode || !sw ? 0 : Math.min(1, sw.slide / BL.mfLen) * BL.len;
    // in the scabbard (slid out along it): in the hips' frame the blade's rest turn is none, so the slide is along its rest axis
    bl.position.addScaledVector(BL.tip, -slide); bl.updateMatrixWorld(true);
    if (kh > 1e-4) {
      const restP = wp(bl), restQ = wq(bl);
      let held, hq = wq(B.hand_R);
      if ((mode === 'hand' || !sw) && !BL.rel) held = _mA.makeRotationFromQuaternion(hq).multiply(BL.Hm).multiply(BL.MoT);
      else {
        // his hand turns so that his palm and fingers point where hers do (his hand rests turned about 35 degrees from hers), so
        // the sword in it points where hers does
        setWorldQ(B.hand_R, hq.clone().multiply(Q().slerp(BL.Ci, kh))); hq = wq(B.hand_R);
        const rel = mode === 'hand' || !sw ? BL.rel : inv(mq.handR).multiply(new THREE.Quaternion(...sw.q));          // her sword in her hand's frame (held: as on guard)
        held = _mA.makeRotationFromQuaternion(hq).multiply(BL.C).multiply(_mB.makeRotationFromQuaternion(rel)).multiply(BL.MoT); }
      const Qh = Q().setFromRotationMatrix(held), Ph = wp(B.grip_R);
      const P = restP.lerp(Ph, kh), Qw = restQ.slerp(Qh, kh);
      bl.parent.updateMatrixWorld(true); const pm = bl.parent.matrixWorld.clone().invert();
      bl.position.copy(P.applyMatrix4(pm)); bl.quaternion.copy(inv(wq(bl.parent)).multiply(Qw)); bl.updateMatrixWorld(true);
    }
    bladeOut = { q: bl.quaternion.toArray(), p: bl.position.toArray(), k: kh };
  }
  // Pip's fingers: two bones a finger (knuckles, middle joints) and the thumb, curled about the hand's width as Moon Faire's are
  // (her three joints a finger: the knuckles' curl, then the middle joints'); wrapped round the grip while he holds his sword
  const FG = opts.fingers ? (() => { const w = V(...opts.fingers.w).normalize(); return { L: w, R: V(-w.x, w.y, w.z), k: opts.fingers.k || [1.12, 0.84, 1.5], hold: [1.12, 1.31, 0.41] }; })() : null;
  function placeFingers(f) {
    if (!FG || !f.fing) return;
    for (const s of ['R', 'L']) {
      const c = f.fing[s].slice(); if (s === 'R' && bladeOut) for (let i = 0; i < 3; i++) c[i] = Math.max(c[i], bladeOut.k * FG.hold[i]);
      const sg = s === 'R' ? 1 : -1;
      [['fingers_', 0], ['fingersTip_', 1], ['thumb_', 2]].forEach(([n, i]) => { const b = B[n + s]; if (b) b.quaternion.setFromAxisAngle(FG[s], sg * c[i] * FG.k[i]); });
    }
    root.updateMatrixWorld(true);
  }
  // her book (Io): it hangs from her belt; when Moon Faire's Io has hers in her hands (it appears there from nothing), ours
  // leaves the belt for the same place, carried by whichever is nearest of her hands and her chest. k: how much it shows.
  // Moon Faire's book bone is the book's middle; ours is at its top edge (bookMid: the middle in the bone's frame).
  const bookMid = V(...(opts.bookMid || [0.0008, -0.0546, 0.0117]));
  let bookOut = null;
  const smooth = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  function placeBook(fb, mq, mp) {
    bookOut = null; if (!fb || !B.book || !opts.book) return;
    const bk = B.book; bk.quaternion.identity(); bk.position.copy(home.book); bk.updateMatrixWorld(true);
    const k = smooth(0, 1, fb.k); if (k < 1e-4) { bookOut = { q: [0, 0, 0, 1], p: home.book.toArray() }; return; }
    const Pm = V(...fb.p), Qm = new THREE.Quaternion(...fb.q);
    // the book in each carrier's frame on her rig, then on ours (places scaled by S)
    const carry = (mfB, ours) => { const rel = Pm.clone().sub(mp[mfB]).applyQuaternion(inv(mq[mfB])).multiplyScalar(S), rq = inv(mq[mfB]).multiply(Qm);
      const o = B[ours]; return { p: rel.applyQuaternion(wq(o)).add(wp(o)), q: wq(o).multiply(rq) }; };
    const wL = 1 - smooth(0.10, 0.22, Pm.distanceTo(mp.handL)), wR = 1 - smooth(0.10, 0.22, Pm.distanceTo(mp.handR));
    let t = carry('spine3', 'chest');
    const mix = (c, w) => { if (w <= 1e-4) return; t.p.lerp(c.p, w); t.q.slerp(c.q, w); };
    if (wL >= wR) { mix(carry('handR', 'hand_R'), wR * (1 - wL)); mix(carry('handL', 'hand_L'), wL); } else { mix(carry('handL', 'hand_L'), wL * (1 - wR)); mix(carry('handR', 'hand_R'), wR); }
    t.p.sub(bookMid.clone().applyQuaternion(t.q));                       // from the book's middle to our bone at its top
    const restP = wp(bk), restQ = wq(bk), P = restP.lerp(t.p, k), Qw = restQ.slerp(t.q, k);
    bk.parent.updateMatrixWorld(true); const pm = bk.parent.matrixWorld.clone().invert();
    bk.position.copy(P.applyMatrix4(pm)); bk.quaternion.copy(inv(wq(bk.parent)).multiply(Qw)); bk.updateMatrixWorld(true);
    bookOut = { q: bk.quaternion.toArray(), p: bk.position.toArray() };
  }
  // a wrist bends at most 70 degrees from its forearm, so a hand never folds back through the arm
  const MAXW = opts.maxWrist || 70 * Math.PI / 180;
  function limitWrist(s) {
    const h = B['hand_' + s], a = h.quaternion.angleTo(_q3.identity());
    if (a > MAXW) { h.quaternion.slerp(_q3.identity(), 1 - MAXW / a); h.updateMatrixWorld(true); }
  }
  // the local turns of every bone we write, and the hips' place
  function read() {
    const out = { q: {}, p: B.hips.position.toArray(), footErr: Math.max(footErr.R, footErr.L), feet: [footAt.R, footAt.L] };
    for (const n of ORDER) out.q[n] = B[n].quaternion.toArray();
    if (bookOut) out.book = bookOut;
    if (bladeOut) out.blade = bladeOut;
    if (FG) for (const s of ['R', 'L']) for (const n of ['fingers_', 'fingersTip_', 'thumb_']) if (B[n + s]) out.q[n + s] = B[n + s].quaternion.toArray();
    return out;
  }
  return { apply, read, bones: B, S, home, profile: PROF, LEG, ARM, bindW };
}
