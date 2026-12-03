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
    foe = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 1.4, 10), new THREE.MeshStandardMaterial({ color: 0x55505e, roughness: 0.9 })); foe.position.set(0, 0.7, 2.4); scene.add(foe);
    cam = new THREE.PerspectiveCamera(40, W / H, 0.05, 100);
    friend = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.54, 16), new THREE.MeshStandardMaterial({ color: 0x85878f, roughness: 0.7 })); friend.position.set(0, 0.77, 1.3); friend.visible = false; scene.add(friend);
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
    const first = dur; if (job.then) dur += m.shots[job.then];       // a second move straight after the first (Twin Moons)
    const n = Math.round(dur * fps), frames = [grab(m, k)]; let tt = 0, switched = false;
    for (let i = 1; i <= n; i++) { let left = 1 / fps; while (left > 1e-9) { const d = Math.min(STEP, left); if (job.then && !switched && tt + d >= first - 1e-6) { switched = true; m.play(job.then); } tick(d); tt += d; left -= d; } frames.push(grab(m, k)); }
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
  // her foe stands 2.4 m in front of her, a friend 1.3 m (where Moon Faire's Io heals); places in metres, as the battle screen's
  const FOE = new THREE.Vector3(0, 0, 2.4), FRIEND = new THREE.Vector3(0, 0, 1.3), chestOf = (p) => new THREE.Vector3(p.x, 1.05, p.z);
  const hand = (m) => { m.root.updateMatrixWorld(true); return new THREE.Vector3().setFromMatrixPosition(m.SK.handR.matrixWorld); };
  let blades = null;
  const stagers = {
    // defend: the battle kit's shield in front of her
    defend: (t, fx, at) => { if (at(0.05)) fx.shield(true, new THREE.Vector3(0, 0, 0), 0); },
    // Flame Bolt (e_throw): the violet witchfire bolt at her cue, the burst when it lands
    flame: (t, fx, at, IOS, m) => { if (at(0.60)) fx.projectile({ from: hand(m), to: chestOf(FOE), dur: 0.5, arc: 0.45, color: 0xe08cff, halo: 0x9a3cff, size: 0.34, trail: [0.8, 0.35, 1], light: 0xb455ff, lightI: 3 });
      if (at(1.10)) { const p = chestOf(FOE); fx.burst(p, [0.85, 0.4, 1], 60, 4.2); fx.ring(FOE, 0xc060ff, 0.2, 1.9, 0.6, 0.9); fx.flashLight(p, 0xc070ff, 4, 0.4, 7); } },
    // Crescent Blades (e_raise): five blades round her chest at her first cue, flung one after another at her second
    blades: (t, fx, at, IOS, m) => { if (at(0.55)) blades = fx.blades(() => new THREE.Vector3(0, 1.1, 0), 5);
      for (let i = 0; i < 5; i++) if (blades && at(1.38 + 0.13 * i)) fx.launchBlade(blades[i], () => chestOf(FOE), 0.32).then(() => { const p = chestOf(FOE); fx.slash(p, 0xcfe0ff, Math.random() * 6.28, 0.9, 0.25); fx.burst(p, [0.7, 0.8, 1], 18, 2.8); }); },
    // Nightbloom Briars (e_grasp): the sigil and the briars at the foe at her cue
    briars: (t, fx, at) => { if (at(0.5)) { fx.sigil(FOE, 0xc070ff, 2.4, 1.8, 2); fx.briars(FOE, 1.7); fx.burst(new THREE.Vector3(FOE.x, 0.25, FOE.z), [0.75, 0.35, 1], 50, 3, { up: 1 }); } if (at(1.15)) fx.flashLight(chestOf(FOE), 0xb455ff, 3, 0.4); },
    // Lunar Mend (e_bless): light rising round the friend, the sigil, and the burst at the hit
    mend: (t, fx, at) => { if (at(0.02)) { fx.rise(() => FRIEND, [0.6, 1, 0.75], 1.5, 40, 0.55); fx.sigil(FRIEND, 0xb8ffd0, 1.8, 1.8, 1.5); } if (at(1.5)) fx.burst(chestOf(FRIEND), [0.6, 1, 0.75], 30, 2, { up: 1 }); },
    // Waxing Light (e_sky): the moon waxes over them and its light falls on both
    waxing: (t, fx, at, IOS) => { if (at(0.75)) IOS.waxingLight({ sky: new THREE.Vector3(0, 2.9, 0.65), allies: [new THREE.Vector3(0, 1.05, 0), chestOf(FRIEND)], landIn: 1.15 }); },
    // Moonsteel and Harvest Moon (e_bless): a crescent (or a warm moon) forms over her palm and goes to the friend's blade
    moonsteel: (t, fx, at, IOS, m) => { if (at(0.5)) IOS.moonsteel({ palm: () => hand(m), blade: (A, B) => { A.set(0.22, 1.55, 1.25); B.set(0.2, 0.85, 1.25); }, releaseIn: 0.45, landIn: 1.0, glowFor: 2 }); },
    harvest: (t, fx, at, IOS, m) => { if (at(0.5)) IOS.harvestMoon({ palm: () => hand(m), chest: chestOf(FRIEND), feet: FRIEND, blade: (A, B) => { A.set(0.22, 1.55, 1.25); B.set(0.2, 0.85, 1.25); }, releaseIn: 0.45, landIn: 1.1, glowFor: 2 }); },
    // Moonlight (e_moon): the beam and the sigil on the foe at her second cue, three blows
    moonlight: (t, fx, at) => { if (at(1.6)) { fx.beam(FOE, 0xe6eeff, 3.4, 14, 1.9); fx.sigil(FOE, 0xdfe9ff, 3.4, 2.1, 3); }
      for (const h of [2.0, 2.3, 2.6]) if (at(h)) { const p = chestOf(FOE); fx.burst(p, [0.85, 0.92, 1], 70, 5, { spread: 0.3 }); fx.ring(FOE, 0xe6eeff, 0.3, 3.2, 0.7, 1); fx.flashLight(p, 0xe8f0ff, 6, 0.5, 9); } }
  };
  // Twin Moons: her sky cast, then her moon cast (the Moonlight row's effects 2.8 s later)
  stagers.twin = (t, fx, at, IOS, m) => stagers.moonlight(t - 2.8, fx, (s) => at(s + 2.8), IOS, m);
  // Garden Beneath the Moon: her garden, then her moon cast (the Moonlight row's effects 12.4 s later)
  stagers.gardenmoon = (t, fx, at, IOS, m) => stagers.moonlight(t - 12.4, fx, (s) => at(s + 12.4), IOS, m);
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
    foe.visible = !!job.foe; friend.visible = !!job.friend;
    const c = job.cam || {}; cam.position.set(...(c.pos || [3.0, 1.45, 3.4])); cam.lookAt(...(c.look || [0.1, 0.95, 0.6])); cam.fov = c.fov || 42; cam.aspect = W / H; cam.updateProjectionMatrix();
    const cv = document.createElement('canvas'); cv.width = W * job.times.length; cv.height = H; const g = cv.getContext('2d');
    const st = stagers[job.stage || job.move], fired = {};
    const at = (s) => { if (now >= s && !fired[s]) { fired[s] = true; return true; } return false; };
    let now = 0, thenOn = false;
    job.times.forEach((T, i) => {
      while (now < T - 1e-6) { const d = Math.min(STEP, T - now); if (job.then && !thenOn && now + d >= m.shots[job.src] - 1e-6) { thenOn = true; m.play(job.then); } tick(d); now += d; if (st) st(now, BFX, at, IOS, m); }
      R.render(scene, cam); g.drawImage(R.domElement, i * W, 0);
    });
    scene.remove(m.root); if (BFX.shield) BFX.shield(false); for (let i = 0; i < 300; i++) BFX.update(1 / 30, bt += 1 / 30, 1);
    return cv.toDataURL('image/png');
  };
  window.__ready = true;
})();
