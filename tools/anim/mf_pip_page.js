// mf_pip_page.js: runs inside a hidden browser page next to Coven of the Moon Faire's own files (three.js r128, global THREE).
// Pip borrows his moves from Moon Faire's witches: his body and his sword from Callisto (ranger_lod.js), his item from Io
// (io_plus.js). This page plays one of their moves and writes down, 20 times a second, where the bones are and how they are
// turned, how far each hand's fingers are curled, and (Callisto) where her sword is and whether it is in her hand. It also renders
// the "Moon Faire" row of the comparison strips. Witches other than Callisto are brought to her size.
// Nothing here changes Coven's files: they are only read by the browser.
(function () {
  'use strict';
  const BONES = ['hips', 'spine1', 'spine2', 'spine3', 'neck', 'head', 'clavR', 'clavL', 'uarmR', 'uarmL', 'farmR', 'farmL', 'handR', 'handL',
    'thighR', 'thighL', 'shinR', 'shinL', 'footR', 'footL', 'toeR', 'toeL'];
  const FING = ['idx', 'mid', 'rng', 'pnk'];
  const STEP = 1 / 60;
  let W = 620, H = 540, R = null, scene = null, cam = null, foe = null, floor = null, friend = null;
  function stage() {
    if (R) return;
    R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    R.setSize(W, H); R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0;
    document.body.appendChild(R.domElement);
    scene = new THREE.Scene(); scene.background = new THREE.Color(0x15111c);
    scene.add(new THREE.HemisphereLight(0xcfc4ff, 0x2a2030, 0.9));
    const key = new THREE.DirectionalLight(0xfff0dd, 1.6); key.position.set(2, 4, 3); scene.add(key);
    const rim = new THREE.DirectionalLight(0x9a8cff, 0.8); rim.position.set(-3, 2, -3); scene.add(rim);
    floor = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.MeshStandardMaterial({ color: 0x0e0b12, roughness: 1 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
    // his foe stands to his left (+x), as Kore's does (Callisto's sword cuts toward screen right), close enough for her sword to reach
    foe = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 1.4, 10), new THREE.MeshStandardMaterial({ color: 0x55505e, roughness: 0.9 })); foe.position.set(1.35, 0.7, 0); scene.add(foe);
    cam = new THREE.PerspectiveCamera(40, W / H, 0.05, 100);
    friend = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.54, 16), new THREE.MeshStandardMaterial({ color: 0x85878f, roughness: 0.7 })); friend.position.set(1.3, 0.77, 0); friend.visible = false; scene.add(friend);
  }
  // the witches, each made fresh for a move; Callisto is the size the others are brought to
  // Europa (makeFox) and Kore (makeJester) run on the other clock (animate(phase, walk, time, dt, run)) and twirl their root by
  // `spin`: wrapped here so they read like Callisto and Io (play(name), animate(dt), SK, shots).
  const jest = (j) => { let t = 0; const SK = j.debug.SK;
    return { J: j, root: j.root, fx: j.fx, SK, jester: true, anchor: j.anchor, get spin() { return j.spin || 0; }, get dark() { return j.dark || 0; },
      shots: Object.fromEntries(Object.entries(j.ACTIONS).map(([k, v]) => [k, v.dur])),
      play: (n) => j.play(n, true), animate: (dt) => { t += dt; j.animate(0, 0, t, dt, 0); j.root.rotation.y = j.spin || 0; },
      set targetDist(v) { j.targetDist = v; }, set camera(c) { j.camera = c; } }; };
  const WHO = {
    ranger: () => makeRanger({}),
    io: () => makeIo({}),
    fox: () => jest(makeFox({})),
    jester: () => jest(makeJester({}))
  };
  let BASE_HIPS = 0.94;
  function make(who) { const m = WHO[who]();
    if (m.jester) { m.root.updateMatrixWorld(true); m.__k = BASE_HIPS / m.SK.hips.getWorldPosition(new THREE.Vector3()).y; m.targetDist = 1.35 / m.__k; m.camera = cam; }
    else { m.play('idle'); m.__k = who === 'ranger' ? 1 : BASE_HIPS / m.SK.hips.userData.home.y; }
    return m; }
  const shot = (m, src) => m.shots[src] || 0;       // a move's length in seconds of play (Callisto's slow moves stretch their own beats inside it)
  const _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3();
  const ang = (b) => 2 * Math.acos(Math.min(1, Math.abs(b.quaternion.w)));
  // one sample: world turn and place of every bone; each hand's curl [knuckles, middle joints, thumb] in radians; Callisto's sword
  function grab(m) {
    const SK = m.SK, k = m.__k, f = { q: {}, p: {}, fing: {}, spin: m.spin || 0 };
    m.root.updateMatrixWorld(true);
    for (const n of BONES) { const b = SK[n]; if (!b) continue; b.matrixWorld.decompose(_p, _q, _s); f.q[n] = [_q.x, _q.y, _q.z, _q.w].map((x) => +x.toFixed(6)); f.p[n] = [_p.x * k, _p.y * k, _p.z * k].map((x) => +x.toFixed(5)); }
    if (SK.idx0R) for (const S of ['R', 'L']) {
      let c0 = 0, c1 = 0; for (const fn of FING) { c0 += ang(SK[fn + '0' + S]) / 4; c1 += ang(SK[fn + '1' + S]) / 4; }
      f.fing[S] = [c0, c1, ang(SK['thb1' + S])].map((x) => +x.toFixed(4));
    }
    if (SK.sword && m.sword) {
      // the sword's turn and place; how far it has slid out of its scabbard (metres); how far its grip is from her right wrist
      SK.sword.matrixWorld.decompose(_p, _q, _s);
      const mouth = _v.copy(m.sword.Psh).applyMatrix4(SK.scab.matrixWorld), wr = _w.setFromMatrixPosition(SK.handR.matrixWorld);
      f.sword = { p: [_p.x * k, _p.y * k, _p.z * k].map((x) => +x.toFixed(5)), q: [_q.x, _q.y, _q.z, _q.w].map((x) => +x.toFixed(6)), slide: +_p.distanceTo(mouth).toFixed(4), hand: +_p.distanceTo(wr).toFixed(4) };
    }
    return f;
  }
  // job: { kind: 'move'|'loop'|'hold', who, src, dur, fps, speed, warm, holdAt (her own seconds), breathe }
  function run(job) {
    let m = make(job.who || 'ranger'); const fps = job.fps || 20, sp = job.speed || 1;
    const tick = (dt) => { m.animate(dt * sp); };
    for (let i = 0; i < 60; i++) tick(1 / 30);
    let dur = job.dur;
    m.play(job.src);
    if (job.kind === 'loop') { for (let i = 0; i < (job.warm || 180); i++) tick(1 / 60); }
    if (!dur) dur = job.then && job.then.at != null ? job.then.at : shot(m, job.src) / sp;
    // then: a stretch of a second move straight after (Counter: the dodge, then the sword move from his guard on): { src, from, to } in seconds
    const first = dur, th = job.then; if (th) dur += (th.to - th.from) / sp;
    const n = Math.round(dur * fps), frames = [grab(m)]; let tt = 0, switched = false;
    for (let i = 1; i <= n; i++) { let left = 1 / fps; while (left > 1e-9) { const d = Math.min(STEP, left); if (th && !switched && tt + d >= first - 1e-6) { switched = true; m = thenTo(m, th); } tick(d); tt += d; left -= d; } const f = grab(m); if (th && !switched && job.blade1) f.blade = job.blade1; frames.push(f); }
    if (th && job.blade1) frames[0].blade = job.blade1;
    return { dur, fps, frames };
  }
  // then may hand over to another witch (Flurry: Europa's two cuts, then Callisto's cut): she is made fresh and starts there
  const thenTo = (m, th) => { if (th.who) { m = make(th.who); for (let i = 0; i < 60; i++) m.animate(1 / 30); m.play('idle'); }
    m.seek(th.src, th.from / ((m.slow && m.slow[th.src]) || 1)); return m; };
  // a held moment of a move (his battle stance: Callisto on guard), with her idle's breathing laid over her body
  const BREATHE = ['hips', 'spine1', 'spine2', 'spine3', 'neck', 'head'];
  function hold(job) {
    const m = make('ranger'); m.seek(job.src, job.holdAt); const f0 = grab(m);
    const id = run({ kind: 'loop', src: 'idle', dur: job.dur, fps: job.fps, warm: job.warm || 240 }), g0 = id.frames[0], w = job.breathe == null ? 1 : job.breathe;
    const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), qi = new THREE.Quaternion();
    const frames = id.frames.map((g) => { const f = JSON.parse(JSON.stringify(f0));
      for (const n of BREATHE) { qa.fromArray(g.q[n]); qb.fromArray(g0.q[n]); qc.fromArray(f0.q[n]); qi.copy(qb).invert(); const d = qa.multiply(qi); d.slerp(qi.identity(), 1 - w); f.q[n] = d.multiply(qc).toArray().map((x) => +x.toFixed(6)); }
      f.p.hips = f0.p.hips.map((x, j) => +(x + w * (g.p.hips[j] - g0.p.hips[j])).toFixed(5));
      return f; });
    return { dur: id.dur, fps: id.fps, frames };
  }
  window.sampleMove = function (job) {
    stage();
    const out = job.kind === 'hold' ? hold(job) : run(job);
    return { dur: out.dur, fps: out.fps, frames: out.frames, hits: [], cues: [], blade: job.blade || null };
  };
  // the rest pose (Callisto's bind pose: every bone unturned, arms 15 degrees out) and bone places, for the retarget
  window.restInfo = function () {
    stage(); const m = makeRanger({}); m.pose({ arm: 15, leg: 0 }); m.root.updateMatrixWorld(true);
    const SK = m.SK, out = {}, pose = {};
    BASE_HIPS = SK.hips.userData.home.y;
    for (const n of BONES) if (SK[n]) { SK[n].matrixWorld.decompose(_p, _q, _s); out[n] = [_p.x, _p.y, _p.z]; pose[n] = { p: [_p.x, _p.y, _p.z], q: [_q.x, _q.y, _q.z, _q.w] }; }
    return { bind: out, restPose: pose, hips: BASE_HIPS, shots: m.shots, slow: m.slow, moves: m.moves };
  };

  // ---- the battle screen's effects (Coven's battle/screen.js), staged on the move's own clock ----
  let BFX = null;
  const FOE = new THREE.Vector3(1.35, 0, 0), chestOf = (p) => new THREE.Vector3(p.x, 1.05, p.z);
  const stagers = {};
  const drop = (mm) => { scene.remove(mm.root); if (mm.fx) scene.remove(mm.fx); };
  window.renderRow = function (job) {
    stage(); W = job.w || 620; H = job.h || 540; R.setSize(W, H);
    let m = make(job.who || 'ranger'); const put = (mm) => { mm.root.scale.setScalar(mm.__k); scene.add(mm.root); if (mm.fx) { mm.fx.scale.setScalar(mm.__k); scene.add(mm.fx); } };
    put(m);
    if (!BFX) { BFX = makeBattleFX(); scene.add(BFX.grp); }
    const sp = job.speed || 1; let bt = 0;
    const tick = (dt) => { if (job.kind !== 'hold') m.animate(dt * sp); bt += dt; BFX.update(dt, bt, 1);
      const kd = 1 - 0.85 * (m.dark || 0); scene.background.setHex(0x15111c).multiplyScalar(kd); floor.material.color.setHex(0x0e0b12).multiplyScalar(kd); };
    for (let i = 0; i < 60; i++) tick(1 / 30);
    if (job.kind === 'hold') m.seek(job.src, job.holdAt); else m.play(job.src);
    if (job.kind === 'loop') for (let i = 0; i < (job.warm || 180); i++) tick(1 / 60);
    foe.visible = !!job.foe; friend.visible = !!job.friend;
    const c = job.cam || {}; cam.position.set(...(c.pos || [3.0, 1.45, 3.4])); cam.lookAt(...(c.look || [0.1, 0.95, 0.6])); cam.fov = c.fov || 42; cam.aspect = W / H; cam.updateProjectionMatrix();
    const cv = document.createElement('canvas'); cv.width = W * job.times.length; cv.height = H; const g = cv.getContext('2d');
    const st = stagers[job.stage || job.move], fired = {};
    const at = (s) => { if (now >= s && !fired[s]) { fired[s] = true; return true; } return false; };
    let now = 0, switched = false; const th = job.then, first = th ? (th.at != null ? th.at : shot(m, job.src) / sp) : 0;
    job.times.forEach((T, i) => {
      while (now < T - 1e-6) { const d = Math.min(STEP, T - now); if (th && !switched && now + d >= first - 1e-6) { switched = true; const m2 = thenTo(m, th); if (m2 !== m) { drop(m); m = m2; put(m); } } tick(d); now += d; if (st) st(now, BFX, at, m); }
      R.render(scene, cam); g.drawImage(R.domElement, i * W, 0);
    });
    drop(m); for (let i = 0; i < 300; i++) BFX.update(1 / 30, bt += 1 / 30, 1);
    return cv.toDataURL('image/png');
  };
  window.__ready = true;
})();
