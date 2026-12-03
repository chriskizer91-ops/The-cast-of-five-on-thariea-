// mf_io_page.js: runs inside a hidden browser page next to Coven of the Moon Faire's own files (three.js r128, global THREE).
// It plays one of Moon Faire Io's moves (io_plus.js: her models with her added moves) and writes down, 20 times a second,
// where her bones and her book are and how they are turned. It also renders the "Moon Faire" row of the comparison strips,
// with Coven's battle effects (battle-fx.js, io-spells.js) staged at the times the battle screen plays them.
// Callisto's dodge is borrowed from Moon Faire's Callisto (ranger_lod.js) and brought to Io's size.
// Nothing here changes Coven's files: they are only read by the browser.
(function () {
  'use strict';
  const BONES = ['hips', 'spine1', 'spine2', 'spine3', 'neck', 'head', 'clavR', 'clavL', 'uarmR', 'uarmL', 'farmR', 'farmL', 'handR', 'handL',
    'thighR', 'thighL', 'shinR', 'shinL', 'footR', 'footL', 'toeR', 'toeL'];
  const STEP = 1 / 60;
  let W = 620, H = 540, R = null, scene = null, cam = null, foe = null, floor = null;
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
    foe = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 1.4, 10), new THREE.MeshStandardMaterial({ color: 0x55505e, roughness: 0.9 })); foe.position.set(0, 0.7, 2.4); scene.add(foe);
    cam = new THREE.PerspectiveCamera(40, W / H, 0.05, 100);
  }
  let IO = null, RG = null;
  const makeI = () => { const m = makeIo({}); m.play('idle'); return m; };
  const makeR = () => { const m = makeRanger({}); m.play('idle'); return m; };
  // one sample: world turn and place of every bone; the book's place, turn and how much of it shows (0: not in her hands)
  const _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  function grab(m, k) {
    const SK = m.SK, f = { q: {}, p: {} };
    m.root.updateMatrixWorld(true);
    for (const n of BONES) { const b = SK[n]; if (!b) continue; b.matrixWorld.decompose(_p, _q, _s); f.q[n] = [_q.x, _q.y, _q.z, _q.w].map((x) => +x.toFixed(6)); f.p[n] = [_p.x * k, _p.y * k, _p.z * k].map((x) => +x.toFixed(5)); }
    if (SK.book && m.meshes) {
      const M = m.meshes, shown = (M.bookShut && M.bookShut.visible) || (M.bookOpen && M.bookOpen.visible);
      SK.book.matrixWorld.decompose(_p, _q, _s);
      f.book = { p: [_p.x, _p.y, _p.z].map((x) => +x.toFixed(5)), q: [_q.x, _q.y, _q.z, _q.w].map((x) => +x.toFixed(6)), k: shown ? +Math.min(1, SK.book.scale.x).toFixed(4) : 0, open: !!(M.bookOpen && M.bookOpen.visible) };
    }
    return f;
  }
  // job: { kind: 'move'|'loop'|'ranger', src, dur, fps, speed, warm, mix: { src, w } }
  function run(job, who) {
    const m = who === 'ranger' ? makeR() : makeI(), fps = job.fps || 20, sp = job.speed || 1;
    const k = who === 'ranger' ? IO_HIPS / m.SK.hips.userData.home.y : 1;       // Callisto brought to Io's size
    const tick = (dt) => { m.animate(dt * sp); };
    for (let i = 0; i < 60; i++) tick(1 / 30);
    let dur = job.dur;
    m.play(job.src);
    if (job.kind === 'loop') { for (let i = 0; i < (job.warm || 180); i++) tick(1 / 60); }
    if (!dur) dur = (who === 'ranger' ? m.shots[job.src] * ((m.slow && m.slow[job.src]) || 1) : m.shots[job.src]) / sp;
    const n = Math.round(dur * fps), frames = [grab(m, k)];
    for (let i = 1; i <= n; i++) { let left = 1 / fps; while (left > 1e-9) { const d = Math.min(STEP, left); tick(d); left -= d; } frames.push(grab(m, k)); }
    return { dur, fps, frames };
  }
  const slerpA = (a, b, t) => { const A = new THREE.Quaternion(...a), B = new THREE.Quaternion(...b); A.slerp(B, t); return [A.x, A.y, A.z, A.w]; };
  window.sampleMove = function (job) {
    stage();
    const out = run(job, job.kind === 'ranger' ? 'ranger' : 'io');
    if (job.mix) {       // a looser version of a held pose: each bone part of the way back toward another move (her idle)
      const o2 = run(Object.assign({}, job, { src: job.mix.src, mix: null }), 'io'), w = job.mix.w;
      out.frames = out.frames.map((f, i) => { const g = o2.frames[Math.min(i, o2.frames.length - 1)], r = { q: {}, p: {} };
        for (const n in f.q) r.q[n] = slerpA(f.q[n], g.q[n], w);
        for (const n in f.p) r.p[n] = f.p[n].map((x, j) => x + (g.p[n][j] - x) * w);
        if (job.mix.book !== false && f.book) r.book = f.book;
        return r; });
    }
    if (job.book === false) for (const f of out.frames) delete f.book;
    return { dur: out.dur, fps: out.fps, frames: out.frames, hits: [], cues: [] };
  };
  let IO_HIPS = 0.96;
  // the rest pose (her bind pose: every bone unturned, arms 15 degrees out) and bone places, for the retarget
  window.restInfo = function () {
    stage(); const m = makeI(); m.pose({ arm: 15, leg: 0 }); m.root.updateMatrixWorld(true);
    const SK = m.SK, out = {}, pose = {};
    IO_HIPS = SK.hips.userData.home.y;
    for (const n of BONES) if (SK[n]) { SK[n].matrixWorld.decompose(_p, _q, _s); out[n] = [_p.x, _p.y, _p.z]; pose[n] = { p: [_p.x, _p.y, _p.z], q: [_q.x, _q.y, _q.z, _q.w] }; }
    return { bind: out, restPose: pose, hips: IO_HIPS, shots: m.shots, moves: m.moves };
  };

  // ---- the battle screen's effects for her spells (Coven's battle/screen.js), staged on the move's own clock ----
  let BFX = null, IOS = null;
  const stagers = {
    // defend: the battle kit's shield in front of her
    defend: (t, fx, at) => { if (at(0.05)) fx.shield(true, new THREE.Vector3(0, 0, 0), 0); }
  };
  window.renderRow = function (job) {
    stage(); W = job.w || 620; H = job.h || 540; R.setSize(W, H);
    const ranger = job.kind === 'ranger', m = ranger ? makeR() : makeI(), k = ranger ? IO_HIPS / m.SK.hips.userData.home.y : 1;
    m.root.scale.setScalar(k); scene.add(m.root);
    if (!BFX) { BFX = makeBattleFX(); scene.add(BFX.grp); IOS = makeIoSpells(BFX); }
    if (BFX.shield) BFX.shield(false);
    const sp = job.speed || 1; let bt = 0;
    const tick = (dt) => { m.animate(dt * sp); bt += dt; BFX.update(dt, bt, 1); };
    for (let i = 0; i < 60; i++) tick(1 / 30);
    m.play(job.src);
    if (job.kind === 'loop') for (let i = 0; i < (job.warm || 180); i++) tick(1 / 60);
    foe.visible = !!job.foe;
    const c = job.cam || {}; cam.position.set(...(c.pos || [3.0, 1.45, 3.4])); cam.lookAt(...(c.look || [0.1, 0.95, 0.6])); cam.fov = c.fov || 42; cam.aspect = W / H; cam.updateProjectionMatrix();
    const cv = document.createElement('canvas'); cv.width = W * job.times.length; cv.height = H; const g = cv.getContext('2d');
    const st = stagers[job.stage || job.move], fired = {};
    const at = (s) => { if (now >= s && !fired[s]) { fired[s] = true; return true; } return false; };
    let now = 0;
    job.times.forEach((T, i) => {
      while (now < T - 1e-6) { const d = Math.min(STEP, T - now); tick(d); now += d; if (st) st(now, BFX, at, IOS); }
      R.render(scene, cam); g.drawImage(R.domElement, i * W, 0);
    });
    scene.remove(m.root); if (BFX.shield) BFX.shield(false); for (let i = 0; i < 300; i++) BFX.update(1 / 30, bt += 1 / 30, 1);
    return cv.toDataURL('image/png');
  };
  window.__ready = true;
})();
