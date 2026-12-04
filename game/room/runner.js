// runner.js: runs one painted room. ES module; three.js and the other helpers are passed in, so the same file works in
// a packed page (everything inlined) and in the repo.
//   runRoom(THREE, deps, room, assets, opts)
//     deps:   { GLTFLoader, clipsFromFile, makeSprings, springs (the hero's spring list) }
//     room:   the room's data (game/rooms/<room>/room.js)
//     assets: { painting: url, people: { key: url }, glb: ArrayBuffer, anims: the hero's clip file,
//               props: { name: ArrayBuffer } (the kit's .glb files the room's props use) }
//     opts:   { canvas, ui (an element for the controls and words), wire (draw the proof lines), fixed (a steady 1/30 s
//               step per frame, for tests on slow machines), props (false: leave the 3D props out and keep the
//               painted stand-ins, to compare), onError }
import { makePaintCamera, makeFollow } from './paint-camera.js';
import { makeWalkMap } from './walkmap.js';
import { buildSet } from './painted-set.js';
import { makeNightLook } from './night-look.js';
import { makeHero } from './hero.js';
import { makeCutout, makeContactShadow } from './cutout.js';
import { makeControls } from './controls.js';
import { makeTalk } from './talk.js';
import { makeExitMarker, makePetals, makeGlows } from './ambience.js';
import { placeProps } from './props.js';

export async function runRoom(THREE, deps, room, assets, opts = {}) {
  const canvas = opts.canvas, ui = opts.ui || document.body;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, preserveDrawingBuffer: !!opts.keep });
  renderer.setPixelRatio(Math.min(opts.maxDpr || 2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();

  // the painting and its camera
  const pc = makePaintCamera(THREE, room.camera), camera = pc.camera, follow = makeFollow(pc), cam = room.camera;
  const view = camera.matrixWorldInverse;
  const loadTex = (url) => new THREE.TextureLoader().loadAsync(url).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });
  const paintTex = await loadTex(assets.painting);
  paintTex.generateMipmaps = false; paintTex.minFilter = THREE.LinearFilter;
  const moonDir = new THREE.Vector3(0.45, 1, -0.6).normalize();
  // the 3D props (game/room/props.js) take over from the painted stand-ins they replace
  const useProps = opts.props !== false && !!(room.props && room.props.length && assets.props) && room.props.every((P) => assets.props[P.name]);
  const replaced = new Set(useProps ? room.props.map((P) => P.replaces).filter(Boolean) : []);
  const set = buildSet(THREE, { ...room, proxies: (room.proxies || []).filter((p) => !replaced.has(p.name)) }, pc, paintTex, { lightDir: moonDir });
  scene.add(set.group);
  if (opts.wire) { set.wires.visible = true; set.bgMat.color.setScalar(0.55); }      // the proof lines show better on a dimmed painting

  // the moonlight's shadow (one soft shadow from high behind the harbour); it covers the whole plaza
  const moon = new THREE.DirectionalLight(0xffffff, 1);
  moon.castShadow = true; moon.shadow.mapSize.set(opts.shadowSize || 2048, opts.shadowSize || 2048);
  moon.shadow.radius = 3; moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.02;
  const S = moon.shadow.camera; S.left = -13; S.right = 13; S.top = 13; S.bottom = -13; S.near = 0.5; S.far = 60;
  moon.target.position.set(1, 0, -9); moon.position.copy(moon.target.position).addScaledVector(moonDir, 25);
  scene.add(moon, moon.target);

  // walking: the floor and what blocks it, turned from painting pixels into metres on the floor
  const F = ([u, v]) => { const p = pc.floorAt(u, v); return [p.x, p.z]; };
  const blocks = (room.blocks || []).map((b) => b.map(F));
  const circle = (x, z, r, n = 10) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * Math.PI * 2), z + r * Math.sin(i / n * Math.PI * 2)]);
  for (const [u, v, r] of room.posts || []) { const [x, z] = F([u, v]); blocks.push(circle(x, z, r)); }

  // the night look shared by the hero and the townsfolk
  const look = makeNightLook(THREE, { tint: room.tint || '#a9abd2' });
  look.setMoon(moonDir, view);
  const lamps = (room.lamps || []).map((l) => ({ p: pc.atDepth(l.px[0], l.px[1], l.d), color: new THREE.Color(l.color), power: l.power, r: l.r, glow: l.glow }));
  const props = useProps ? await placeProps(THREE, deps.GLTFLoader, room, pc, assets.props, { shadowMat: set.shadowMat }) : [];
  for (const P of props) {
    scene.add(P.root); if (P.contact) scene.add(P.contact);
    if (P.light && P.spec.lamp != null && lamps[P.spec.lamp]) lamps[P.spec.lamp].p.copy(P.light);   // the lamp moves onto the prop's flame
  }

  // the townsfolk: cut-outs standing on the floor, facing you
  const people = [];
  for (const P of room.people || []) {
    const tex = await loadTex(assets.people[P.key]);
    const c = makeCutout(THREE, tex, { height: P.height, foot: P.foot, look });
    const p = pc.floorAt(P.px[0], P.px[1]);
    c.mesh.position.copy(p); scene.add(c.mesh);
    const sh = makeContactShadow(THREE, { size: 0.95, opacity: 0.6 }); sh.position.set(p.x, 0.005, p.z); scene.add(sh);
    blocks.push(circle(p.x, p.z, 0.32));
    people.push({ spec: P, cut: c, p });
  }
  const walk = makeWalkMap(room.floor.map(F), blocks);
  if (opts.wire) {
    set.addLines(walk.floor, '#55ff88');
    for (const b of walk.blocks) set.addLines(b, '#ff5566');
  }

  // the hero
  const hero = await makeHero(THREE, { GLTFLoader: deps.GLTFLoader, clipsFromFile: deps.clipsFromFile, makeSprings: deps.makeSprings, springs: deps.springs, look },
    { glb: assets.glb, anims: assets.anims }, { walkSpeed: opts.walkSpeed, jogSpeed: opts.jogSpeed, mirror: room.wet === false ? 0 : cam.height, reflect: room.wetness ?? 0.3 });
  scene.add(hero.root);
  const heroShadow = makeContactShadow(THREE, { size: 0.85, opacity: 0.6 }); scene.add(heroShadow);
  const s0 = pc.floorAt(...room.start.px); hero.place(s0.x, s0.z, room.start.yaw || 0);

  // the ways out, and the small things that make it live
  const exits = (room.exits || []).map((E) => { const m = makeExitMarker(THREE, { radius: E.r }); const p = pc.floorAt(...E.px); m.mesh.position.set(p.x, 0.01, p.z); scene.add(m.mesh); if (opts.wire) set.addLines(circle(p.x, p.z, E.r, 24), '#ffe066'); return { spec: E, p, m, inside: false }; });
  let petals = null;
  if (room.petals) {
    const P = room.petals, from = pc.atDepth(P.px[0], P.px[1], P.d);
    petals = makePetals(THREE, { count: P.count, from, spread: { x: P.spread[0], z: P.spread[1] } }); scene.add(petals.group);
  }
  // a soft glow over each painted flame, moved a little toward the camera so it sits in front of its own lantern
  const glows = makeGlows(THREE, lamps.filter((l) => l.glow).map((l) => ({ p: l.p.clone().multiplyScalar(0.96).add(camera.position.clone().multiplyScalar(0.04)), size: l.glow })));
  scene.add(glows.group);

  // the controls and the words
  const talk = makeTalk(ui);
  let near = null;
  const controls = makeControls(ui, { onAction: action });
  function action() {
    if (talk.open()) { talk.next(); return; }
    if (near) {
      const P = near; controls.enabled = false;
      hero.state.face = Math.atan2(P.p.x - hero.root.position.x, P.p.z - hero.root.position.z);
      talk.start(P.spec.name, P.spec.lines, () => { controls.enabled = true; });
    }
  }

  // the stick says where on the screen to go; this finds the way across the floor that moves him that way on screen
  function stickToFloor(st) {
    if (!st.m) return { x: 0, z: 0, m: 0 };
    const p = hero.root.position, D = -p.z, f = cam.f, h = cam.height;
    const dD = -st.y * D * D / (f * h), dX = st.x * D / f + p.x * dD / D;
    const L = Math.hypot(dX, dD) || 1;
    return { x: dX / L, z: -dD / L, m: st.m };
  }

  // screen size
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false); follow.fit(w / h);
  }
  addEventListener('resize', resize); resize();
  const target = () => { const p = hero.root.position; return pc.toPx(new THREE.Vector3(p.x, 0.9, p.z)); };
  { const t = target(); follow.snap(t.u, t.v); }
  if (room.title) talk.say(room.title, 3.2);

  // one step of the game
  let time = 0;
  const _v = new THREE.Vector3();
  function step(dt) {
    time += dt;
    const st = controls.poll();
    hero.update(dt, talk.open() ? null : stickToFloor(st), walk);
    const hp = hero.root.position;
    heroShadow.position.set(hp.x, 0.005, hp.z);
    hero.setView(view);
    look.setLamps(lamps, _v.set(hp.x, 1, hp.z), view, time);
    // who is close enough to talk to
    near = null; let best = 1.55;
    for (const P of people) { const d = Math.hypot(P.p.x - hp.x, P.p.z - hp.z); if (d < best) { best = d; near = P; } }
    controls.ready = !!near && !talk.open();
    for (const E of exits) {
      const inside = Math.hypot(E.p.x - hp.x, E.p.z - hp.z) < E.spec.r + 0.15;
      if (inside && !E.inside) talk.say(E.spec.text, 2.8);
      E.inside = inside; E.m.update(dt, inside);
    }
    if (petals) petals.update(dt, time);
    glows.update(time);
    set.update(dt);
    talk.update(dt);
    const t = target(); follow.update(dt, t.u, t.v);
  }
  // the prompt over the head of whoever is near
  function words() {
    if (near && !talk.open()) {
      const top = pc.toPx(_v.set(near.p.x, near.spec.height + 0.12, near.p.z)), W = follow.window;
      talk.showPrompt('Talk', (top.u - W.x) / W.w * innerWidth, (top.v - W.y) / W.h * innerHeight);
    } else talk.showPrompt(null);
  }

  // the loop; every error is caught and shown in a small line, so the page never goes blank
  const fps = { frames: 0, t0: performance.now(), value: 0 };
  let last = performance.now(), paused = false;
  function frame(now) {
    try {
      const dt = opts.fixed ? 1 / 30 : Math.min(1 / 20, Math.max(0, (now - last) / 1000)); last = now;
      if (paused) { last = now; return; }                       // tests step the game themselves (advance) and draw when they want
      step(dt);
      words();
      renderer.render(scene, camera);
      fps.frames++;
      if (now - fps.t0 > 1000) { fps.value = fps.frames * 1000 / (now - fps.t0); fps.frames = 0; fps.t0 = now; }
    } catch (e) { if (opts.onError) opts.onError(e); }
  }
  renderer.setAnimationLoop(frame);

  // for tests: advance the game by some seconds in steady steps, then draw once
  const api = {
    scene, camera, pc, follow, hero, people, exits, walk, talk, controls, set, renderer, props,
    get fps() { return fps.value; }, get time() { return time; }, get near() { return near && near.spec.key; },
    advance(secs, dt = 1 / 30) { for (let t = 0; t < secs - 1e-6; t += dt) step(dt); words(); renderer.render(scene, camera); },
    pause(v) { paused = v; }, action,
    heroPx() { const p = hero.root.position; return pc.toPx(p.clone()); },
    toScreen(world) { const q = pc.toPx(world), W = follow.window; return { x: (q.u - W.x) / W.w * innerWidth, y: (q.v - W.y) / W.h * innerHeight }; }
  };
  return api;
}
