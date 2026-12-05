// main.js (3D lands): Pip, Io and Kore walking in Eleven Altars' home valley. Steps 1 and 2 of docs/eleven-altars/plan.md.
//
// The land, sky, water, grass, trees, landmarks, little altars, the rim and the far land are Eleven Altars' own code,
// copied into game/ea/ (game/ea/COPIED.md) and used unchanged. Its beasts wander as it made them. Peaceful ones stay
// peaceful; corrupted ones (its cursed state) notice Kore at a short range, and touching one starts our fight
// (encounter.js, step 2). What is ours: the three heroes (game/room/hero.js and their baked moves), the party trail
// (party.js), the controls (controls.js), the camera, the fight (encounter.js) and this loop.
// Left out on purpose: its witches, its real-time combat, spells, blades, the Witching Hour, gear, rites, flight, the
// airship call, its menus and its story text. Nothing here reads or writes Eleven Altars' saves; this page saves nothing yet.
//
// The packed page (tools/world/build.mjs) carries the heroes in window.__HEROES: { Kore|Io|Pip: { glb (base64), anims } }.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { World, U, SPIRES, SPAWN, WL, edgeD } from '../ea/world.js';
import { Edges } from '../ea/edges/index.js';
import { Particles, COL } from '../ea/magic.js';
import { Creatures, SPECIES } from '../ea/creatures.js';
import { Spires } from '../ea/boss.js';
import { rng } from '../ea/noise.js';
import { loadM7 } from '../ea/m7.js';
import { Altars } from '../ea/altars.js';
import { Solids } from '../ea/solids.js';
import { Landmarks } from '../ea/landmarks.js';
import { makeHero } from '../room/hero.js';
import { makeNightLook } from '../room/night-look.js';
import { clipsFromFile } from '../anim/clips.js';
import { makeSprings, KORE_SPRINGS, IO_SPRINGS, PIP_SPRINGS } from '../anim/springs.js';
import { makeControls } from './controls.js';
import { makeParty } from './party.js';
import { makeEncounter } from './encounter.js';

const $ = (s) => document.querySelector(s);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TOUCH = matchMedia('(pointer: coarse)').matches;
// Eleven Altars' own quality settings (its main.js PRESETS), phone and laptop only
const PRESETS = {
  phone: { terrainSeg: 511, grassNear: 2600, grassFar: 600, grassR0: 22, grassR1: 70, flowers: 140, flowerR: 45, treeD: [30, 110, 330], smallD: 40, fireflies: 900, caps: [800, 5000, 14000], detail: { leaves: 60, strands: 140, whorls: 9, needles: 6, capRings: 10, capSeg: 24, fernLeaflets: 6, bushLeaves: 90 }, bloom: false, pr: 0.75, fog: 0.0031, maxCreatures: 16 },
  laptop: { terrainSeg: 1023, grassNear: 6500, grassFar: 1200, grassR0: 38, grassR1: 125, flowers: 280, flowerR: 70, treeD: [55, 200, 540], smallD: 70, fireflies: 2200, caps: [2500, 14000, 32000], detail: { leaves: 160, strands: 360, whorls: 13, needles: 10, capRings: 18, capSeg: 44, fernLeaflets: 10, bushLeaves: 220 }, bloom: false, pr: 1, fog: 0.0021, maxCreatures: 28 },
};
let q; try { q = new URLSearchParams(location.search); } catch (e) { q = new URLSearchParams(''); }   // a phone's Downloads (content://) may hide the address
const OPT = {
  preset: PRESETS[q.get('q')] ? q.get('q') : (TOUCH ? 'phone' : 'laptop'),
  fixed: q.get('fixed') === '1',            // tests: a steady 1/30 s step per frame
  stats: q.get('stats') === '1',            // a small line of numbers in the corner
  toneMapped: q.get('tone') === '1',        // our painted heroes through the land's tone mapping (off: shown as painted)
  fights: q.get('fights') !== '0',          // tests of walking alone: ?fights=0 keeps every beast peaceful
};
const S = { t: 0, frame: 0, camYaw: 0, camPitch: 0.5, camDist: 8, paused: false, started: false };

function bytes(b64) { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }
const prog = async (msg, f) => { const m = $('#loadMsg'), b = $('#loadBar'); if (m) m.textContent = msg + '…'; if (b) b.style.width = Math.round(f * 100) + '%'; await new Promise((r) => setTimeout(r, 0)); };

export async function start() {
  const t0 = performance.now();
  const Q = PRESETS[OPT.preset];
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: q.get('keep') === '1' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * Q.pr > 1.5 ? 1.5 : Math.min(devicePixelRatio, 2) * Q.pr);
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;   // the land's own night
  $('#game').appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(U.uFogColor.value, Q.fog * 0.9);
  U.uFogDensity.value = Q.fog;
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 4000);
  const moon = new THREE.DirectionalLight('#aab0ff', 1.6); moon.position.copy(U.uMoonDir.value).multiplyScalar(100); scene.add(moon);
  scene.add(new THREE.HemisphereLight('#6a58c0', '#203a20', 1.1));

  // ---- Eleven Altars' home valley, built as its own startValley() builds it (minus the fights)
  const world = new World(scene, Q);
  await world.build(prog);
  await prog('Waking the creatures', 0.9);
  await loadM7();
  const parts = new Particles(scene, 5000);
  const creatures = new Creatures(scene, world, parts);
  creatures.populate(SPIRES, rng(77));
  const spires = new Spires(scene, world, parts);
  const altars = new Altars(scene, world, parts);
  const solids = new Solids();
  const landmarks = new Landmarks(scene, world, solids); landmarks.lite = OPT.preset === 'phone'; await landmarks.build(prog); solids.build();
  const edges = new Edges({ scene, world, U, quality: OPT.preset }); await edges.build(prog);
  world.stats.world += altars.tris + landmarks.tris + edges.tris;

  // ---- our heroes, lit to sit in its night: a soft tint, a cool moon edge, and each one's own little lamp
  await prog('Pip, Io and Kore set out', 0.97);
  const H = window.__HEROES;
  const look = makeNightLook(THREE, { tint: '#bfbde2', moon: '#5d6fb0' });   // checked by eye: docs/world/home-valley/look-*.jpg
  const party = await makeParty(THREE, {
    makeHero, heroDeps: { GLTFLoader, clipsFromFile, makeSprings, look },
    land: { world, solids, edges, WL },
    heroes: [
      // walk / jog: metres a second at which each one's own walk and run keep the feet still (measured from the clips)
      { name: 'Kore', glb: bytes(H.Kore.glb), anims: H.Kore.anims, springs: KORE_SPRINGS, walk: 0.85, jog: 2.2, height: 1.62 },
      { name: 'Io', glb: bytes(H.Io.glb), anims: H.Io.anims, springs: IO_SPRINGS, walk: 1.0, jog: 2.4, height: 1.79 },
      { name: 'Pip', glb: bytes(H.Pip.glb), anims: H.Pip.anims, springs: PIP_SPRINGS, walk: 1.0, jog: 2.2, height: 1.64 },
    ],
    opts: { runSpeed: 3.2, toneMapped: OPT.toneMapped },
  });
  const lampCol = { Kore: '#f0c0ff', Io: '#ffd8b0', Pip: '#ffcf9a' };
  const lamps = party.members.map((m) => {
    const L = new THREE.PointLight(lampCol[m.name], 3, 7, 1.5); L.position.set(0.4, 1.4, 1.2); m.root.add(L); scene.add(m.root);
    return { light: L, p: new THREE.Vector3(), color: new THREE.Color(lampCol[m.name]), power: 0.08, r: 2.2 };   // stronger washes their colours orange
  });
  party.onPoof = (p) => parts.burst(p.clone().add(V3(0, 1, 0)), COL.free, 30, 4, 0.4, 0.8);
  party.place(SPAWN.x, SPAWN.z, 0);
  S.camYaw = 0;
  const heroTris = party.members.reduce((a, m) => { let n = 0; m.model = m.hero.model; m.hero.model.traverse((o) => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return a + n; }, 0);

  // ---- the controls, and the one button: near a beast, she greets it (it stops and looks at her)
  let near = null, nameT = 0;
  const controls = makeControls(document.body, { onAction: () => {
    if (enc.busy) { enc.attack(); return; }                     // in a fight the keyboard's Space or Enter is Attack
    if (!near) return;
    near.t = 4; near.wt = null; near.greet = 3;
    const sp = SPECIES[near.sp]; showName(sp ? sp.name : '');
  } });
  function showName(s) { const el = $('#name'); el.textContent = s; el.classList.add('on'); nameT = 2.2; }

  // ---- step 2: touch a corrupted beast and a fight starts (encounter.js)
  const enc = makeEncounter({ world, solids, creatures, party, parts, COL, renderer, camera, controls, SPECIES, WL, edgeD, S });
  enc.enabled = OPT.fights;

  // ---- the loop
  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4();
  let lastCam = V3(1e9, 0, 0), lastYaw = 99, fpsAcc = 0, fpsN = 0, fps = 0, tris = 0, calls = 0;
  const clock = new THREE.Timer();
  const camPos = V3(), tgt = V3();
  function step(rawDt) {
    const dt = S.paused ? 0 : rawDt;
    S.t += dt; S.frame++;
    U.uTime.value = S.t;
    const kore = party.lead, kpos = kore.pos;
    if (!enc.busy) {
      // the stick: screen directions turned into the ground, from where the camera looks
      const st = controls.poll(rawDt), fx = Math.sin(S.camYaw), fz = Math.cos(S.camYaw);
      const dir = st.m ? { x: -Math.cos(S.camYaw) * st.x + fx * -st.y, z: Math.sin(S.camYaw) * st.x + fz * -st.y, m: st.m } : { x: 0, z: 0, m: 0 };
      if (dt > 0) party.update(dt, dir);
      // the beasts: they wander; corrupted ones that notice Kore come at her (encounter.js decides who notices whom)
      enc.brain(dt);
      const ctx = { camera, player: { pos: kpos, speed: kore.hero.state.speed, light: 100 }, maxCreatures: Q.maxCreatures,
        targets: () => [], taint: () => {}, summon: () => {}, won: () => {} };
      creatures.update(dt, S.t, ctx);
      for (const c of creatures.list) if (c.greet > 0 && c.active) { c.greet -= dt; c.wt = null; c.yaw += ((((Math.atan2(kpos.x - c.x, kpos.z - c.z) - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI)) * Math.min(1, dt * 4); }
      // nobody walks through a beast: a gentle push keeps the heroes off them
      for (const m of party.members) for (const c of creatures.list) {
        if (!c.active || c.S.fly) continue;
        const dx = m.pos.x - c.x, dz = m.pos.z - c.z, d = Math.hypot(dx, dz), r = (c.radius || c.S.R || 0.4) + 0.35;
        if (d < r && d > 1e-4) { const [x, z] = m.walk.resolve(c.x + dx / d * r, c.z + dz / d * r, 0.3); m.pos.x = x; m.pos.z = z; }
      }
      // a corrupted beast touching one of the three: the fight starts (the frame drawn below is the one that swirls)
      if (dt > 0) enc.contact();
      enc.walkTick(rawDt);
    } else {
      controls.poll(rawDt); controls.takeLook();
      enc.update(dt);
    }
    spires.update(dt, S.t);
    landmarks.update(dt, camera.position, kpos);
    altars.update(dt, S.t, kpos, () => {});
    parts.update(dt);
    // the button glows when a beast is close
    if (S.frame % 6 === 0 && !enc.busy) {
      near = null; let bd = 4.5;
      for (const c of creatures.list) if (c.active) { const d = Math.hypot(c.x - kpos.x, c.z - kpos.z); if (d < bd) { bd = d; near = c; } }
      controls.ready = !!near;
    }
    if (nameT > 0) { nameT -= rawDt; if (nameT <= 0) $('#name').classList.remove('on'); }

    // the camera: behind Kore. Dragging turns it; while she walks it swings round behind her by itself
    const lk = enc.busy ? { dx: 0, dy: 0 } : controls.takeLook();
    S.camYaw -= lk.dx * 0.0065; S.camPitch = Math.max(-0.15, Math.min(1.1, S.camPitch + lk.dy * 0.0045));
    const sp = kore.hero.state.speed;
    if (sp > 0.3 && controls.lookAge > 1.2 && !enc.busy) {
      // gently: a stick held to one side makes a wide circle, not a spin; running toward the camera doesn't swing it
      let d = kore.hero.state.yaw - S.camYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      const w = 1 - Math.min(1, Math.max(0, (Math.abs(d) - 2.0) / 0.6));
      S.camYaw += d * w * (1 - Math.exp(-rawDt * 0.6 * Math.min(1, sp / party.runSpeed + 0.25)));
    }
    tgt.set(kpos.x, kpos.y + 1.45, kpos.z);
    const cp = Math.cos(S.camPitch);
    const want = tgt.clone().add(V3(-Math.sin(S.camYaw) * cp, Math.sin(S.camPitch), -Math.cos(S.camYaw) * cp).multiplyScalar(S.camDist));
    want.y = Math.max(want.y, world.h(want.x, want.z) + 0.6, WL + 0.4);
    { // keep out of rock and walls (Eleven Altars' own camera rule)
      const cf = solids.clear(tgt, want); if (cf < 1) want.lerpVectors(tgt, want, Math.max(0.12, cf));
      for (let i = 1; i <= 12; i++) { const t = i / 12, px = tgt.x + (want.x - tgt.x) * t, py = tgt.y + (want.y - tgt.y) * t, pz = tgt.z + (want.z - tgt.z) * t; if (py < world.h(px, pz) + 0.25) { want.lerpVectors(tgt, want, Math.max(0.15, (i - 1) / 12)); break; } }
    }
    if (S.frame < 3 || S.snap) { camPos.copy(want); S.snap = false; } else camPos.lerp(want, Math.min(1, rawDt * 10));
    camera.position.copy(camPos);
    camera.lookAt(tgt.x, tgt.y + 0.1, tgt.z);
    if (enc.cam) { camera.position.copy(enc.cam.p); camera.lookAt(enc.cam.l); camPos.copy(enc.cam.p); }   // the fight's own camera
    if (S.shot) { camera.position.set(...S.shot.p); camera.lookAt(...S.shot.l); }     // test pictures: a camera placed by hand
    world.sky.position.copy(camera.position);
    edges.update(dt, { ground: true, pos: kpos }, camera.position);
    U.uCam.value.copy(camera.position); U.uPlayer.value.copy(kpos); U.uAlly.value.copy(party.members[1].pos);
    camera.updateMatrixWorld();
    // our heroes' light: the moon's edge and their three lamps, in the camera's view
    look.setMoon(U.uMoonDir.value, camera.matrixWorldInverse);
    lamps.forEach((l) => l.light.getWorldPosition(l.p));
    look.setLamps(lamps, kpos, camera.matrixWorldInverse, S.t);
    pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pm);
    if (enc.overlay) {                                          // the swirl: only the twisting picture is drawn
      renderer.render(enc.overlay.scene, enc.overlay.cam);
      tris = 2; calls = 1; return;
    }
    world.updateTiles(camera, frustum);
    if (camera.position.distanceTo(lastCam) > 1.2 || Math.abs(S.camYaw - lastYaw) > 0.03 || S.frame % 20 === 0) { world.updateKinds(camera, frustum); lastCam.copy(camera.position); lastYaw = S.camYaw; }
    renderer.render(scene, camera);
    enc.afterRender();
    tris = renderer.info.render.triangles; calls = renderer.info.render.calls;
  }
  function loop() {
    requestAnimationFrame(loop);
    if (S.hold) return;                                         // a test is stepping the game by hand
    clock.update(); const real = clock.getDelta(), raw = OPT.fixed ? 1 / 30 : Math.min(0.05, real);
    fpsAcc += real; fpsN++; if (fpsAcc > 0.5) { fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; if (OPT.stats) $('#stats').textContent = `${fps.toFixed(0)} fps · ${(tris / 1e6).toFixed(2)} M triangles · ${calls} draws`; }
    try { step(raw); } catch (e) { if (window.__oops) window.__oops('frame', e); }
  }
  function onResize() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight;
     camera.updateProjectionMatrix(); parts.mat.uniforms.uScale.value = innerHeight * 0.6; world.ffMat.uniforms.uScale.value = innerHeight; }
  addEventListener('resize', onResize); onResize();
  $('#loading').classList.add('gone');
  if (OPT.stats) $('#stats').classList.remove('gone');
  { // three quick taps in the top-left corner show or hide the numbers (a downloaded page can't be given ?stats=1)
    const c = document.createElement('div'); c.style.cssText = 'position:fixed;left:0;top:0;width:64px;height:64px;z-index:9';
    let taps = [];
    c.addEventListener('pointerdown', (e) => { e.preventDefault(); const t = performance.now(); taps = taps.filter((x) => t - x < 900); taps.push(t);
      if (taps.length >= 3) { taps = []; OPT.stats = !OPT.stats; $('#stats').classList.toggle('gone', !OPT.stats); } });
    document.body.appendChild(c);
  }
  S.started = true; clock.update();
  requestAnimationFrame(loop);
  // for the tests and the proof pictures
  window.__world = {
    S, party, creatures, world, camera, renderer, scene, controls, landmarks, altars, solids, OPT, look, lamps, enc, SPECIES, WL,
    loadSeconds: (performance.now() - t0) / 1000,
    stats: () => ({ fps, tris, calls, heroTris, active: creatures.activeCount }),
    advance: (dt, n = 1) => { for (let i = 0; i < n; i++) step(dt); },
    hold: (v) => { S.hold = !!v; },
  };
}
