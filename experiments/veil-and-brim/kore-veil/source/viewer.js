// viewer.js: Experiment (Dec 6, 2026): the page that shows the detailed Kore with her face veil.
// Kore is Coven of the Moon Faire's own model, unchanged (makeJester at full detail). The veil is kore_face_veil.js.
// Extras for testing: add ?shot=1 to stop the page drawing by itself (the screenshot script then steps it by hand);
// press W on a keyboard (or add ?walk=1) to make her walk on the spot.
(function () {
  'use strict';
  const Q = new URLSearchParams(location.search), SHOT = Q.has('shot');
  const $ = (id) => document.getElementById(id);
  const stage = $('stage'), canvas = $('c'), stat = $('stat'), load = $('load'), hint = $('hint');
  const hush = () => { if (hint) hint.style.opacity = 0; };
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const sm = (e0, e1, x) => { const u = cl((x - e0) / (e1 - e0), 0, 1); return u * u * (3 - 2 * u); };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: SHOT });
  renderer.outputEncoding = THREE.sRGBEncoding;               // as Coven's own pages draw her
  renderer.setClearColor(0x6f6484, 1);
  const scene = new THREE.Scene();
  const FOV = 30, camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 60);

  // the soft studio Coven reflects in her shine (game/battle/witch-look.js), and plain lights from the front
  (function () {
    const es = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 16), col = [];
    const top = new THREE.Color(0.26, 0.23, 0.38), mid = new THREE.Color(0.10, 0.08, 0.13), bot = new THREE.Color(0.03, 0.022, 0.035), c = new THREE.Color();
    for (let i = 0; i < g.attributes.position.count; i++) { const y = g.attributes.position.getY(i) / 10; if (y > 0) c.copy(mid).lerp(top, Math.pow(y, 0.7)); else c.copy(mid).lerp(bot, Math.pow(-y, 0.5)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    es.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const panel = (x, y, z, w, h, r, gg, b) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, gg, b), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 1, 0); es.add(m); };
    panel(4, 6, 5, 4, 3, 5.0, 4.2, 3.4); panel(-6, 3, 2, 2, 4, 0.8, 0.9, 1.6); panel(-2, 5, -7, 5, 2.5, 2.4, 1.1, 3.6); panel(6, 1.5, -3, 1.5, 3, 1.4, 0.7, 1.2);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, 0.03).texture; pm.dispose();
  })();
  scene.add(new THREE.HemisphereLight(0x9a92c8, 0x3a2c36, 1.0));
  const key = new THREE.DirectionalLight(0xfff0e0, 0.85); key.position.set(2.5, 5, 8); scene.add(key);
  const rim = new THREE.DirectionalLight(0xb8c0ff, 0.6); rim.position.set(-5, 9, -12); scene.add(rim);
  const side = new THREE.DirectionalLight(0xe8c8ff, 0.3); side.position.set(-8, 3, 3); scene.add(side);

  // ---------------- the camera: drag to turn her, pinch or scroll to come closer; coming closer rises to her face
  const cam = { yaw: 0, pitch: 0.05, dist: 4, fit: 4, talk: 1, go: null };
  function sizes() {
    const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight), a = w / h, t = Math.tan(FOV * Math.PI / 360);
    renderer.setPixelRatio(SHOT ? 1 : Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(w, h, false);
    camera.aspect = a; camera.updateProjectionMatrix();
    const was = cam.fit;
    cam.fit = Math.max(0.97 / t, 0.52 / (t * a));              // far enough to see all of her, horns to boots
    cam.talk = Math.max(0.205 / t, 0.185 / (t * a));           // her face, cap and collar
    if (cam.dist === was || !cam.inited) cam.dist = cam.fit; cam.inited = true;
  }
  function place() {
    const k = sm(cam.talk * 1.15, cam.fit * 0.8, cam.dist), ty = lerp(1.492, 0.90, k), cp = Math.cos(cam.pitch);
    camera.position.set(Math.sin(cam.yaw) * cp * cam.dist, ty + Math.sin(cam.pitch) * cam.dist, Math.cos(cam.yaw) * cp * cam.dist);
    camera.lookAt(0, ty, 0);
  }
  function glide(to, secs) { cam.go = { t: 0, T: secs || 0.9, from: { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist }, to }; }
  const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const pts = new Map(); let pinch0 = 0, dist0 = 0;
  canvas.addEventListener('pointerdown', (e) => { hush(); canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); cam.go = null; if (pts.size === 2) { const p = [...pts.values()]; pinch0 = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); dist0 = cam.dist; } });
  canvas.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return; const was = pts.get(e.pointerId), now = [e.clientX, e.clientY]; pts.set(e.pointerId, now);
    if (pts.size === 1) { const k = 5.2 / Math.max(320, stage.clientWidth); cam.yaw = wrap(cam.yaw - (now[0] - was[0]) * k); cam.pitch = cl(cam.pitch + (now[1] - was[1]) * k * 0.6, -0.35, 0.9); }
    else if (pts.size === 2 && pinch0 > 0) { const p = [...pts.values()], d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); cam.dist = cl(dist0 * pinch0 / Math.max(10, d), cam.talk * 0.5, cam.fit * 1.25); }
  });
  const up = (e) => { pts.delete(e.pointerId); pinch0 = 0; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { hush(); e.preventDefault(); cam.go = null; cam.dist = cl(cam.dist * Math.exp(e.deltaY * 0.0012), cam.talk * 0.5, cam.fit * 1.25); }, { passive: false });

  // ---------------- Kore, and her veil
  let J = null, veil = null, t = 0, phase = 0, wb = 0, walking = Q.get('walk') === '1', mode = 'world', talkWait = 0;
  function build() {
    J = makeJester({ detail: 1, textureScale: 1 });         // Coven's "Full" level (witches/kore/lod.js)
    scene.add(J.root); scene.add(J.fx); J.camera = camera;
    const tris0 = J.triangles;
    veil = addKoreFaceVeil(J, { camera });
    api.J = J; api.veil = veil; api.trisBefore = tris0;
    load.style.display = 'none'; if (hint && !SHOT) { hint.style.opacity = 1; setTimeout(hush, 7000); }
    setMode('world', true);
  }
  // ---------------- the controls
  const sheer = $('sheer'), bWorld = $('bWorld'), bTalk = $('bTalk'), bVeil = $('bVeil'), layerBtns = [...document.querySelectorAll('#layers button')];
  function show() {
    sheer.value = Math.round(veil.sheer * 100);
    bWorld.classList.toggle('on', mode === 'world'); bTalk.classList.toggle('on', mode === 'talk');
    layerBtns.forEach((b) => b.classList.toggle('on', +b.dataset.n === veil.layers));
    bVeil.classList.toggle('on', veil.on); bVeil.textContent = veil.on ? 'Veil on' : 'Veil off';
  }
  function setMode(m, quick) {
    mode = m;
    // Round 2 (Christopher, Dec 6): World is the veil closed, so her face barely shows; Talk is the slider's middle, half see-through,
    // so the cloth still reads as cloth. The slider goes further either way.
    if (m === 'world') { veil.sheer = 0; if (J.stop) J.stop(); glide({ yaw: 0, pitch: 0.05, dist: cam.fit }, quick ? 0.01 : 1.0); }
    else if (m === 'talk') { veil.sheer = 0.5; glide({ yaw: 0.20, pitch: 0.03, dist: cam.talk }, quick ? 0.01 : 1.0); J.play('talk', true); talkWait = 0; }
    show();
  }
  sheer.addEventListener('input', () => { veil.sheer = sheer.value / 100; mode = mode === 'talk' ? 'talk' : ''; show(); });
  bWorld.addEventListener('click', () => setMode('world'));
  bTalk.addEventListener('click', () => setMode('talk'));
  layerBtns.forEach((b) => b.addEventListener('click', () => { veil.layers = +b.dataset.n; show(); }));
  bVeil.addEventListener('click', () => { veil.on = !veil.on; show(); });
  addEventListener('keydown', (e) => { if (e.code === 'KeyW') walking = !walking; });

  // ---------------- each frame
  function advance(dt) {
    t += dt;
    if (cam.go) { const g = cam.go; g.t += dt; const u = sm(0, 1, g.t / g.T); cam.yaw = g.from.yaw + wrap(g.to.yaw - g.from.yaw) * u; cam.pitch = lerp(g.from.pitch, g.to.pitch, u); cam.dist = lerp(g.from.dist, g.to.dist, u); if (g.t >= g.T) cam.go = null; }
    place(); camera.updateMatrixWorld(true);
    if (!J) return;
    const k = Math.min(1, dt * 7); wb += ((walking ? 1 : 0) - wb) * k; if (wb > 0.01) phase += dt * (1.3 / 0.131);     // her walking pace, as Coven's walker sets it
    if (mode === 'talk' && !J.busy) { talkWait += dt; if (talkWait > 1.4) { J.play('talk', true); talkWait = 0; } }    // in Talk she keeps talking, with a breath between
    J.animate(phase, wb, t, dt, 0);
  }
  let last = 0, frames = 0, fpsAt = 0, fps = 0;
  function draw() { renderer.render(scene, camera); }
  function note() { if (!J) return; stat.textContent = (SHOT ? '' : fps + ' fps · ') + (J.triangles + veil.triangles).toLocaleString('en-US') + ' triangles'; }
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016; last = now;
    advance(dt); draw();
    frames++; if (now - fpsAt >= 500) { fps = Math.round(frames * 1000 / (now - fpsAt)); frames = 0; fpsAt = now; note(); }
  }
  const api = window.__KV = { cam, renderer, scene, camera, advance, draw, note, setMode, show, sizes,
    tick(n, dt) { for (let i = 0; i < n; i++) advance(dt || 1 / 30); }, get mode() { return mode; }, set walking(v) { walking = !!v; }, info: () => renderer.info.render };
  sizes(); place();
  if (window.ResizeObserver) new ResizeObserver(() => { sizes(); if (SHOT) { place(); } }).observe(stage); else addEventListener('resize', sizes);
  // build after the first paint, so the page shows its "one moment" line first
  setTimeout(() => { try { build(); } catch (e) { load.textContent = 'Could not build her: ' + e.message; throw e; } api.ready = true; note(); if (!SHOT) requestAnimationFrame(loop); }, 30);
})();
