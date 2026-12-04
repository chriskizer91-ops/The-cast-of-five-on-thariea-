// scratch page: one Moon Faire witch, one move, frozen at chosen times, laid out as a contact sheet
(function () {
  const W = 620, H = 540;
  const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  R.setSize(W, H); R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0; R.shadowMap.enabled = false;
  document.body.appendChild(R.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x15111c);
  scene.add(new THREE.HemisphereLight(0xcfc4ff, 0x2a2030, 0.9));
  const key = new THREE.DirectionalLight(0xfff0dd, 1.6); key.position.set(2, 4, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9a8cff, 0.8); rim.position.set(-3, 2, -3); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.MeshStandardMaterial({ color: 0x0e0b12, roughness: 1 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  // a stand-in foe where her spells land (2.6 m to her left, +x)
  const foe = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 1.4, 10), new THREE.MeshStandardMaterial({ color: 0x55505e, roughness: 0.9 })); foe.position.set(2.6, 0.7, 0); scene.add(foe);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.05, 100);
  window.__err = null;
  window.run = function (who, move, times, camCfg, label) {
    try {
      let m, step;
      if (who === 'kore' || who === 'europa') {
        m = who === 'kore' ? makeJester({}) : makeFox({}); scene.add(m.root); if (m.fx) scene.add(m.fx);
        if (m.camera !== undefined) m.camera = cam;
        let ph = 0, t = 0;
        step = (dt) => { t += dt; m.animate(ph, 0, t, dt, 0); if (m.spin) m.root.rotation.y = m.spin; };
        for (let i = 0; i < 40; i++) step(1 / 30);
        m.play(move, true);
      } else if (who === 'io' || who === 'callisto') {
        m = who === 'io' ? makeIo({}) : makeRanger({}); scene.add(m.root); if (m.light && m.light.isObject3D && !m.light.parent) scene.add(m.light);
        if (m.spellFx && m.spellFx.dummy) {}
        m.play('idle'); for (let i = 0; i < 40; i++) m.animate(1 / 30);
        m.play(move);
        step = (dt) => m.animate(dt);
      }
      foe.visible = who === 'kore' || who === 'europa' || who === 'callisto';
      const c = camCfg || {}; cam.position.set(...(c.pos || [1.3, 1.3, 4.8])); cam.lookAt(...(c.look || [1.3, 0.95, 0])); cam.fov = c.fov || 42; cam.updateProjectionMatrix();
      const cols = Math.min(times.length, 4), rows = Math.ceil(times.length / cols);
      const sheet = document.createElement('canvas'); sheet.width = cols * W; sheet.height = rows * H + 60; const g = sheet.getContext('2d');
      g.fillStyle = '#0c0a10'; g.fillRect(0, 0, sheet.width, sheet.height); g.fillStyle = '#e8dcff'; g.font = 'bold 30px sans-serif'; g.fillText(label, 16, 40);
      let now = 0;
      times.forEach((T, i) => {
        while (now < T - 1e-6) { const d = Math.min(1 / 30, T - now); step(d); now += d; }
        R.render(scene, cam);
        const x = (i % cols) * W, y = 60 + Math.floor(i / cols) * H; g.drawImage(R.domElement, x, y);
        g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(x + 8, y + H - 44, 150, 36); g.fillStyle = '#fff'; g.font = '24px sans-serif'; g.fillText(T.toFixed(2) + ' s', x + 18, y + H - 18);
      });
      const out = { png: sheet.toDataURL('image/png'), dur: m.ACTIONS && m.ACTIONS[move] ? m.ACTIONS[move].dur : (m.shots && m.shots[move]), tris: 0 };
      m.root.traverse((o) => { if (o.isMesh && o.geometry.index) out.tris += o.geometry.index.count / 3; });
      return out;
    } catch (e) { window.__err = String(e.stack || e); throw e; }
  };
  window.info = function () {
    const out = {};
    const J = makeJester({}); out.kore = { acts: Object.fromEntries(Object.entries(J.ACTIONS).map(([k, v]) => [k, +v.dur.toFixed(2)])), stances: J.STANCES, bones: J.bones.map((b) => b.name) };
    const F = makeFox({}); out.europa = { acts: Object.fromEntries(Object.entries(F.ACTIONS).map(([k, v]) => [k, +v.dur.toFixed(2)])), bones: F.bones.length };
    const I = makeIo({}); out.io = { shots: I.shots, moves: I.moves, bones: I.bones.map((b) => b.name) };
    const C = makeRanger({}); out.callisto = { shots: C.shots, slow: C.slow, moves: C.moves, bones: C.bones.length };
    return out;
  };
  window.__ready = true;
})();
