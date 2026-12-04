// mf_page.js: runs inside a hidden browser page next to Coven of the Moon Faire's own files (three.js r128, global THREE).
// It plays one of Moon Faire Kore's moves and writes down, 20 times a second, where her bones are and how they are turned.
// It also renders a row of still moments of a move (the "Moon Faire" row of the comparison strips).
// Nothing here changes Coven's files: they are only read by the browser.
(function () {
  'use strict';
  // the bones we copy from (Moon Faire names)
  const BONES = ['hips', 'spine1', 'spine2', 'spine3', 'neck', 'head', 'clavR', 'clavL', 'uarmR', 'uarmL', 'farmR', 'farmL', 'handR', 'handL',
    'thighR', 'thighL', 'shinR', 'shinL', 'footR', 'footL', 'toeR', 'toeL', 'bell0', 'bell3'];
  const ANCH = ['handR', 'handL', 'tipR', 'tipL', 'chest', 'feet', 'bells', 'pendant', 'head'];
  const STEP = 1 / 60;
  let W = 620, H = 540, R = null, scene = null, cam = null, foe = null, floor = null; const extra = [];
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
    foe = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 1.4, 10), new THREE.MeshStandardMaterial({ color: 0x55505e, roughness: 0.9 })); foe.position.set(2.6, 0.7, 0); scene.add(foe);
    cam = new THREE.PerspectiveCamera(40, W / H, 0.05, 100);
  }
  // extra moves written in her own channel format (the battle stance): defined on the model at bake time
  function addExtras(m) {
    const FP = m.FP;
    if (!m.hasAction('battle_in')) {
      // her fight stance: feet set apart, knees soft, weight low, the right hand by her hip bells ready to take the chain, the left hand loose and open
      const P = { hip: [0.0, -0.06, -0.01], hipR: [0.12, 0.03, 0], sp: [-0.08, 0.09, 0.02], hd: [0.14, 0.06, 0.08],
        hR: [-0.11, 1.0, 0.245], eR: [-1, -0.3, -0.6], twR: 0.3, fR: FP.grip, wrR: [0.3, 0],
        hL: [0.40, 1.03, 0.24], eL: [1, -0.3, -0.6], twL: 1.0, fL: FP.open, wrL: [-0.35, 0],
        ftR: [-0.10, 0, -0.08, -0.35, 0], ftL: [0.095, 0, 0.08, 0.30, 0], knR: [-0.35, 0, 1], knL: [0.3, 0, 1] };
      // then a slow sway, the same at both ends so it loops: 0.6 s to settle, a 4 s loop after it
      const sw = (k, d) => Object.assign({}, P, { t: k, hip: [P.hip[0] + 0.014 * d, P.hip[1] - 0.008 * Math.abs(d), P.hip[2]], hipR: [P.hipR[0] + 0.03 * d, P.hipR[1], P.hipR[2] - 0.015 * d],
        sp: [P.sp[0] - 0.03 * d, P.sp[1] + 0.012 * Math.abs(d), P.sp[2] + 0.02 * d], hd: [P.hd[0] + 0.05 * d, P.hd[1], P.hd[2] - 0.03 * d],
        hR: [P.hR[0], P.hR[1] + 0.006 * Math.abs(d), P.hR[2]], hL: [P.hL[0] + 0.008 * d, P.hL[1] + 0.012 * Math.abs(d), P.hL[2] + 0.01 * d] });
      m.defAction('battle_in', 4.6, [sw(0.45, 0), sw(0.6, 0), sw(1.6, 1), sw(2.6, 0), sw(3.6, -1), sw(4.6, 0)], { outro: 0.001, hold: true });
      m.__battle = P;
    }
  }
  // one sample of the pose: world turn and place of every bone, named points, and the turn of a twirl
  const _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3();
  function grab(m) {
    const SK = m.debug.SK, f = { q: {}, p: {}, a: {}, spin: m.spin || 0 };
    m.root.rotation.y = m.spin || 0; m.root.updateMatrixWorld(true);
    for (const n of BONES) { const b = SK[n]; if (!b) continue; b.matrixWorld.decompose(_p, _q, _s); f.q[n] = [_q.x, _q.y, _q.z, _q.w].map((x) => +x.toFixed(6)); f.p[n] = [_p.x, _p.y, _p.z].map((x) => +x.toFixed(5)); }
    for (const n of ANCH) { m.anchor(n, _v); f.a[n] = [_v.x, _v.y, _v.z].map((x) => +x.toFixed(5)); }
    return f;
  }
  function make() { const m = makeJester({}); m.camera = cam; addExtras(m); return m; }
  // job: { kind: 'action'|'stance'|'idle'|'walk'|'run'|'battle', src, dur, fps }
  window.sampleMove = function (job) {
    stage();
    const m = make(), fps = job.fps || 20;
    let t = 0; const tick = (dt, ph, wb, rb) => { t += dt; m.animate(ph || 0, wb || 0, t, dt, rb || 0); };
    for (let i = 0; i < 90; i++) tick(1 / 30);
    let dur = job.dur, step;
    if (job.kind === 'action') { m.play(job.src, true); dur = dur || m.ACTIONS[job.src].dur; step = (dt) => tick(dt); }
    else if (job.kind === 'stance') { m.setStance(job.src); step = (dt) => tick(dt); }
    else if (job.kind === 'battle') { m.play('battle_in', true); for (let i = 0; i < 36; i++) tick(1 / 60); dur = 4; step = (dt) => tick(dt); }
    else if (job.kind === 'idle') step = (dt) => tick(dt);
    else { // walk / run: one stride cycle, the phase runs once round
      const per = job.period, rb = job.kind === 'run' ? 1 : 0; let ph = 0;
      for (let i = 0; i < 60; i++) { ph += (1 / 60) * 2 * Math.PI / per; tick(1 / 60, ph, 1, rb); }
      ph = 0; dur = per;
      step = (dt) => { ph += dt * 2 * Math.PI / per; tick(dt, ph, 1, rb); };
    }
    const n = Math.round(dur * fps), frames = [];
    if (job.kind === 'walk' || job.kind === 'run') { // the stride is a pure function of the phase: sample it directly so the loop closes exactly
      const per = job.period, rb = job.kind === 'run' ? 1 : 0;
      for (let i = 0; i <= n; i++) { const ph = (i / n) * 2 * Math.PI; m.animate(ph, 1, 100 + i / fps, 0, rb); frames.push(grab(m)); }
    } else {
      frames.push(grab(m));
      for (let i = 1; i <= n; i++) { let left = 1 / fps; while (left > 1e-9) { const d = Math.min(STEP, left); step(d); left -= d; } frames.push(grab(m)); }
    }
    const A = job.kind === 'action' ? m.ACTIONS[job.src] : null;
    return { dur, fps, frames, hits: A ? A.hits.slice() : [], cues: A ? A.cues.slice() : [] };
  };
  // the rest pose and bone lengths, for the retarget's fixed corrections
  window.restInfo = function () {
    stage(); const m = make(); m.root.updateMatrixWorld(true);
    const SK = m.debug.SK, out = {};
    for (const n of BONES) if (SK[n]) { SK[n].getWorldPosition(_p); out[n] = [_p.x, _p.y, _p.z]; }
    // her pose with every channel at rest (no breathing)
    m.debug.applyPose(m.debug.REST); m.root.updateMatrixWorld(true);
    const pose = {}; for (const n of BONES) if (SK[n]) { SK[n].matrixWorld.decompose(_p, _q, _s); pose[n] = { p: [_p.x, _p.y, _p.z], q: [_q.x, _q.y, _q.z, _q.w] }; }
    return { bind: out, restPose: pose, actions: Object.fromEntries(Object.entries(m.ACTIONS).map(([k, v]) => [k, v.dur])), stances: m.STANCES };
  };
  // a row of still moments, for the comparison strips: returns a PNG of n frames side by side
  window.renderRow = function (job) {
    stage(); W = job.w || 620; H = job.h || 540; R.setSize(W, H);
    const m = make(); scene.add(m.root); if (m.fx) scene.add(m.fx);
    let t = 0, ph = 0; const per = job.period || 1;
    const tick = (dt) => {
      t += dt; const wb = job.kind === 'walk' || job.kind === 'run' ? 1 : 0, rb = job.kind === 'run' ? 1 : 0;
      if (wb) ph += dt * 2 * Math.PI / per;
      m.animate(ph, wb, t, dt, rb); m.root.rotation.y = m.spin || 0;
      const k = 1 - 0.85 * (m.dark || 0); scene.background.setHex(0x15111c).multiplyScalar(k); floor.material.color.setHex(0x0e0b12).multiplyScalar(k); foe.material.color.setHex(0x55505e).multiplyScalar(k);
    };
    for (let i = 0; i < 90; i++) tick(1 / 30);
    if (job.kind === 'action') m.play(job.src, true);
    else if (job.kind === 'stance') m.setStance(job.src);
    else if (job.kind === 'battle') { m.play('battle_in', true); for (let i = 0; i < 36; i++) tick(1 / 60); }
    if (job.kind === 'walk' || job.kind === 'run') ph = 0;
    foe.visible = !!job.foe;
    for (const o of extra) scene.remove(o); extra.length = 0;
    for (const [x, z] of job.others || []) { const o = foe.clone(); o.position.set(x, 0.7, z); o.visible = true; scene.add(o); extra.push(o); }
    const setState = (S) => { if (!S) return; if (S.charge != null) m.charge = S.charge; const g = m.game; if (!g) return;
      if (S.fateK != null) g.fates = [{ x: 2.6, y: 0, z: 0, r: 0.3, h: 1.4, k: S.fateK, sealed: !!S.sealed }];
      if (S.catches != null) g.catches = S.catches; };
    if (m.game) m.game.others = (job.others || []).map(([x, z]) => ({ x, z, h: 1.4 }));
    setState(job.state); const keysS = (job.stateKeys || []).slice();
    const c = job.cam || {}; cam.position.set(...(c.pos || [1.3, 1.3, 4.8])); cam.lookAt(...(c.look || [1.3, 0.95, 0])); cam.fov = c.fov || 42; cam.aspect = W / H; cam.updateProjectionMatrix();
    const cv = document.createElement('canvas'); cv.width = W * job.times.length; cv.height = H; const g = cv.getContext('2d');
    let now = 0;
    job.times.forEach((T, i) => {
      while (now < T - 1e-6) { while (keysS.length && keysS[0][0] <= now + 1e-6) setState(keysS.shift()[1]); const d = Math.min(STEP, T - now); tick(d); now += d; }
      R.render(scene, cam); g.drawImage(R.domElement, i * W, 0);
    });
    scene.remove(m.root); if (m.fx) scene.remove(m.fx); for (const o of extra) scene.remove(o); extra.length = 0;
    return cv.toDataURL('image/png');
  };
  window.__ready = true;
})();
