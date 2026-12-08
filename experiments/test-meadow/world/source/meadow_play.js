// The test meadow (Altars of Thariea, step 1 of the test location, Dec 7, 2026): Coven of the Moon Faire's home meadow at
// Coven's one-third size, with Eleven Altars' grass, flowers, trees, mushrooms, rocks, a lesser altar and the Windneedle
// with its updraft wells; a corrupted patch at the east edge; Coven's full-detail Io (58 cm hat) and Kore (face veil).
//
// Experiment: made from Eleven Altars' region test page (game/src/regions/play.js), whose movement is the game's own
// (game/src/main.js). Changes from play.js are marked "Experiment:". What was added from main.js: standing on and
// bumping into structures (Solids), the updraft wells, Kore catching up when you climb. New here: the mood (Coven's dusk
// to Eleven Altars' night), the Talk view, the corner numbers, witches not drawn off screen, grass thinned, the hooks for
// step 3 (creatures, staged fights, pause).
//   ?preset=phone|laptop|ultra   start at once on that setting (also #auto-phone etc., as play.js)
//   ?creatures=1                 Eleven Altars' creature code switched on (see REPORT.md: step 3)
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { U, WL } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/world.js';
import { Particles, COL } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/magic.js';
import { countLoaded } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/bench.js';
import { RegionWorld, WALL, WIND } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/regions/region.js';
import { Solids } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/solids.js';
import { Landmarks, needle, well, WIND as WINDMAT } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/landmarks.js';
import { lesserAltar } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/altars2/models.js';
import { Beasts } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/chapter/beasts.js';
import { CLOCK } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/creatures2/index.js';
import { BEASTS as WOOD_BEASTS } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/chapter/heartwood/kinds.js';
import { makeWitch, animateWitch, setCamera, setVeil, talk, showWitch, GLIDE } from './coven_chars.js';
const AIR0 = { glide: false, vy: 0, speed: 0, dash: false, dive: false };   // Experiment (glide): what animateWitch is told when she is on the ground
import { addUniforms, Mood, moodAt } from './meadow_look.js';
import { meadowPlace, SPOTS } from './meadow_place.js';
import DATA from './meadow_data.js';

const $ = s => document.querySelector(s);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TOUCH = matchMedia('(pointer: coarse)').matches;
// the game's own three settings (game/src/main.js), unchanged, except: Experiment: grass thinned to about 70% of the
// blades, the far ring more than the near one (MEASURE-SCENE.md's cheap win); `keepNear` and `keepFar` are the shares kept
const PRESETS = {
  phone: { terrainSeg: 511, grassNear: 2600, grassFar: 600, grassR0: 22, grassR1: 70, flowers: 140, flowerR: 45, treeD: [30, 110, 330], smallD: 40, fireflies: 900, caps: [800, 5000, 14000], detail: { leaves: 60, strands: 140, whorls: 9, needles: 6, capRings: 10, capSeg: 24, fernLeaflets: 6, bushLeaves: 90 }, bloom: false, pr: 0.75, fog: 0.0031, keepNear: 0.85, keepFar: 0.55 },
  laptop: { terrainSeg: 1023, grassNear: 6500, grassFar: 1200, grassR0: 38, grassR1: 125, flowers: 280, flowerR: 70, treeD: [55, 200, 540], smallD: 70, fireflies: 2200, caps: [2500, 14000, 32000], detail: { leaves: 160, strands: 360, whorls: 13, needles: 10, capRings: 18, capSeg: 44, fernLeaflets: 10, bushLeaves: 220 }, bloom: true, pr: 1, fog: 0.0021, keepNear: 0.85, keepFar: 0.55 },
  ultra: { terrainSeg: 1023, grassNear: 11000, grassFar: 2000, grassR0: 52, grassR1: 170, flowers: 420, flowerR: 90, treeD: [85, 290, 720], smallD: 95, fireflies: 3400, caps: [5000, 22000, 42000], detail: { leaves: 320, strands: 760, whorls: 18, needles: 14, capRings: 26, capSeg: 64, fernLeaflets: 14, bushLeaves: 420 }, bloom: true, pr: 1, fog: 0.00165, keepNear: 0.85, keepFar: 0.55 },
};
const LABEL = { phone: 'Phone', laptop: 'Laptop', ultra: '10M View' };
const QS = new URLSearchParams(location.search);

let Q, renderer, scene, camera, composer, bloom, world, parts, clock, player, ally, solids, marks, altars = [], beasts = null, mood, hemiL, moonL;
const S = { started: false, paused: false, t: 0, frame: 0, camYaw: 0, camPitch: 0.22, camDist: 6.5, talk: 0, talking: false };
const input = { x: 0, y: 0, jump: false, keys: {} };
const fmt = n => n >= 1e9 ? (n / 1e9).toFixed(2) + ' B' : n >= 1e6 ? (n / 1e6).toFixed(2) + ' M' : n >= 1e3 ? (n / 1e3).toFixed(0) + ' K' : String(Math.round(n));
function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), ms); }

export function boot() {
  for (const b of document.querySelectorAll('[data-q]')) b.addEventListener('click', () => start(b.dataset.q));
  $('#controlsHint').innerHTML = TOUCH ? 'Left thumb moves · right thumb looks · Jump (hold to glide, again in the air to Moonleap) · Dash'
    : 'WASD move · mouse looks · Space jump, hold to glide, again in the air to Moonleap · Shift dash · Q swap witch · T talk';
  const m = location.hash.match(/^#auto-(phone|laptop|ultra)$/), p = QS.get('preset');
  if (m) start(m[1]); else if (PRESETS[p]) start(p);
}

async function start(preset) {
  const t0 = performance.now();
  Q = PRESETS[preset]; S.preset = preset;
  $('#start').classList.add('gone'); $('#loading').classList.remove('gone');
  const prog = async (msg, f) => { $('#loadMsg').textContent = msg + '…'; $('#loadBar').style.width = Math.round(f * 100) + '%'; await new Promise(r => setTimeout(r, 0)); };
  renderer = new THREE.WebGLRenderer({ antialias: !Q.bloom, powerPreference: 'high-performance', preserveDrawingBuffer: QS.has('test') });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * Q.pr > 1.5 ? 1.5 : Math.min(devicePixelRatio, 2) * Q.pr);
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.info.autoReset = false;
  $('#game').appendChild(renderer.domElement);
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(U.uFogColor.value, Q.fog * 0.9); U.uFogDensity.value = Q.fog;
  camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 5000);
  setCamera(camera);
  moonL = new THREE.DirectionalLight('#aab0ff', 1.6); moonL.position.copy(U.uMoonDir.value).multiplyScalar(100); scene.add(moonL);
  hemiL = new THREE.HemisphereLight('#6a58c0', '#203a20', 1.1); scene.add(hemiL);
  // Experiment: the meadow's own uniforms (the corrupted patch, the mood's light), before any material is made
  addUniforms(U, DATA.corrupt);
  world = new RegionWorld(scene, Q, DATA, meadowPlace(DATA, Q));
  world.curse = (x, z) => 0;
  await world.build(prog);
  // Experiment: the Windneedle and its two updraft wells (Eleven Altars' landmarks.js, its own pieces), and the solid
  // shapes the witches stand on (Solids, as main.js)
  await prog('Raising the Windneedle', 0.9);
  solids = new Solids();
  marks = new Landmarks(scene, world, solids);
  { const N = SPOTS.needle, gy = world.h(N.x, N.z); marks.place(needle, [N.x, gy, N.z], 0, 9, { h: N.h }); marks.marks.push({ x: N.x, z: N.z, name: N.name });
    const windMat = WINDMAT();
    for (const o of SPOTS.wells) {
      const x = N.x + o.dx, z = N.z + o.dz, wy = world.h(x, z), lift = gy + N.h + 18; marks.place(well, [x, wy, z], 0, 3);
      const H = lift - wy, col = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, H, 32, 1, true).translate(0, H / 2, 0), windMat.clone()); col.material.uniforms.uTime = U.uTime; col.material.uniforms.uH.value = H;
      col.position.set(x, wy, z); col.frustumCulled = false; scene.add(col);
      marks.wells.push({ x, z, y0: wy, top: lift, mesh: col });
    } }
  solids.build();
  // Experiment: the lesser altars (Eleven Altars' altars2, its own model), standing and lit
  await prog('Setting the altars', 0.92);
  for (const a of SPOTS.altars) {
    const lit = { value: 0.75 }, m = lesserAltar({ region: 'home', lit, raised: 1, seed: a.id.length });
    m.grp.position.set(a.x, world.h(a.x, a.z), a.z); m.grp.rotation.y = a.rot; scene.add(m.grp);
    altars.push({ ...a, model: m, lit, restT: 0 });
  }
  world.stats.world += marks.tris + altars.reduce((s, a) => s + a.model.tris, 0);
  await prog('Waking the witches', 0.95);
  parts = new Particles(scene, Q.bloom ? 6000 : 3000);
  const W = {};
  for (const k of ['io', 'kore']) {
    const m = makeWitch(k); scene.add(m.root);
    const sp = world.SPAWN, w = W[k] = { kind: k, m, pos: V3(sp.x + (k === 'io' ? 0 : -2), 0, sp.z + (k === 'io' ? 0 : 2)), vy: 0, yaw: sp.yaw, speed: 0, cd: { dash: 0 }, dashT: 0, ground: true };
    w.pos.y = world.h(w.pos.x, w.pos.z);
    // a soft light that walks with her (as play.js and experiment 1: Coven's materials were lit by Coven's own scenes)
    w.lamp = new THREE.PointLight(k === 'io' ? '#ffe2c0' : '#f4d4ff', 5, 8, 1.5); w.lamp.position.set(0.5, 2.0, 2.2); m.root.add(w.lamp);
  }
  player = W.io; ally = W.kore; S.camYaw = world.SPAWN.yaw;
  for (const w of [player, ally]) w.target = { pos: w.pos, alive: () => true, point: () => w.pos.clone().add(V3(0, 1.1, 0)), radius: 0.5, witch: w };   // (main.js) what a creature aims at
  // Experiment: Eleven Altars' creature code is in the page but off; ?creatures=1 wakes a few corrupted deer (step 3)
  if (QS.get('creatures') === '1') await wakeCreatures(prog);
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.42, 0.35, 1.05); bloom.enabled = Q.bloom; composer.addPass(bloom);
  composer.addPass(new OutputPass());
  mood = new Mood({ U, scene, hemi: hemiL, moon: moonL, bloom, renderer, Q, corrupt: DATA.corrupt });
  parts.mat.uniforms.uScale.value = innerHeight * 0.6; world.ffMat.uniforms.uScale.value = innerHeight;
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
  const cam0 = camera; cam0.position.set(world.SPAWN.x, world.h(world.SPAWN.x, world.SPAWN.z) + 3, world.SPAWN.z); cam0.updateMatrixWorld();
  world.readyTerrain(cam0, new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam0.projectionMatrix, cam0.matrixWorldInverse)));
  thinGrass();
  bindInput();
  $('#loading').classList.add('gone'); $('#hud').classList.remove('gone');
  if (TOUCH) $('#touch').classList.remove('gone');
  S.started = true; clock = new THREE.Timer(); S.loadSeconds = (performance.now() - t0) / 1000;
  toast(`The home meadow, by the Moon Faire. The blight lies east.`, 4200);
  if (!QS.has('test')) requestAnimationFrame(loop);
  window.__ready = true;
}

// Experiment: grass thinned. Each patch's blades are in random order, so drawing only the first share of them thins it
// evenly (as MEASURE-SCENE.md's test did). 15 indices a blade.
function thinGrass() {
  for (const [g, k] of [[world.gNear, Q.keepNear], [world.gFar, Q.keepFar]]) g.mesh.geometry.setDrawRange(0, Math.floor(g.blades * k) * 15);
}

// ---------------------------------------------------------------- creatures (off unless ?creatures=1; step 3 builds on this)
async function wakeCreatures(prog) {
  await prog('Waking the creatures', 0.93);
  beasts = new Beasts({ scene, world, parts, WL, preset: S.preset, wlAt: (x, z) => world.wlAt(x, z), kinds: { deerhind: WOOD_BEASTS.deerhind } });   // the Heartwood's red deer (its numbers)
  await beasts.load(['deerhind']);
  const C = DATA.corrupt;
  for (let i = 0; i < 4; i++) { const a = 2.6 + i * 0.35, r = C.r + 20 + i * 12; beasts.spawn('deerhind', C.x + Math.cos(a) * r, C.z + Math.sin(a) * r, true); }
}

// ---------------------------------------------------------------- input
function bindInput() {
  const cv = renderer.domElement;
  addEventListener('keydown', e => {
    input.keys[e.code] = true;
    if (e.code === 'Space') { input.jump = true; e.preventDefault(); }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') dash(player);
    if (e.code === 'KeyQ') swap();
    if (e.code === 'KeyT') setTalk(!S.talking);
    if (e.code === 'Tab') { e.preventDefault(); $('#stats').classList.toggle('more'); }
  });
  addEventListener('keyup', e => { input.keys[e.code] = false; if (e.code === 'Space') input.jump = false; });
  let down = null;
  cv.addEventListener('mousedown', e => { down = { x: e.clientX, y: e.clientY }; });
  addEventListener('mousemove', e => { if (document.pointerLockElement === cv || down) look(e.movementX, e.movementY); });
  addEventListener('mouseup', () => { if (down && !document.pointerLockElement && !S.talking) { try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (_) { } } down = null; });
  cv.addEventListener('wheel', e => { S.camDist = Math.max(3, Math.min(16, S.camDist * (1 + Math.sign(e.deltaY) * 0.1))); }, { passive: true });
  const joy = $('#joy'), knob = $('#knob'), touches = {};
  cv.addEventListener('touchstart', e => {
    for (const t of e.changedTouches) {
      if (t.clientX < innerWidth * 0.45 && !touches.joy) { touches.joy = { id: t.identifier, x: t.clientX, y: t.clientY }; joy.style.left = t.clientX - 60 + 'px'; joy.style.top = t.clientY - 60 + 'px'; joy.classList.add('on'); }
      else touches[t.identifier] = { x: t.clientX, y: t.clientY };
    }
    e.preventDefault();
  }, { passive: false });
  cv.addEventListener('touchmove', e => {
    for (const t of e.changedTouches) {
      if (touches.joy && t.identifier === touches.joy.id) {
        let dx = t.clientX - touches.joy.x, dy = t.clientY - touches.joy.y; const l = Math.hypot(dx, dy), m = 50;
        if (l > m) { dx *= m / l; dy *= m / l; }
        knob.style.transform = `translate(${dx}px,${dy}px)`; input.x = dx / m; input.y = -dy / m;
      } else if (touches[t.identifier]) { const o = touches[t.identifier]; look((t.clientX - o.x) * 1.4, (t.clientY - o.y) * 1.4); o.x = t.clientX; o.y = t.clientY; }
    }
    e.preventDefault();
  }, { passive: false });
  const end = e => { for (const t of e.changedTouches) { if (touches.joy && t.identifier === touches.joy.id) { touches.joy = null; input.x = input.y = 0; knob.style.transform = ''; joy.classList.remove('on'); } else delete touches[t.identifier]; } };
  cv.addEventListener('touchend', end); cv.addEventListener('touchcancel', end);
  const btn = (id, fn, up) => { const b = $(id); b.addEventListener('touchstart', e => { e.preventDefault(); fn(); b.classList.add('press'); }, { passive: false }); b.addEventListener('touchend', e => { e.preventDefault(); b.classList.remove('press'); up && up(); }); b.addEventListener('click', fn); };
  btn('#bJump', () => { input.jump = true; }, () => { input.jump = false; });
  btn('#bDash', () => dash(player));
  $('#bTalk').addEventListener('click', () => setTalk(!S.talking));
  $('#bSwap').addEventListener('click', swap);
  $('#stats').addEventListener('click', () => $('#stats').classList.toggle('more'));
}
function swap() { if (S.talking) return; [player, ally] = [ally, player]; $('#bSwap').textContent = player.kind === 'io' ? 'Io' : 'Kore'; toast(player.kind === 'io' ? 'Io' : 'Kore', 1200); }
function look(dx, dy) { if (S.talking) return; S.camYaw -= dx * 0.0042; S.camPitch = Math.max(-0.35, Math.min(1.25, S.camPitch + dy * 0.0035)); }
function camFwd() { return V3(Math.sin(S.camYaw), 0, Math.cos(S.camYaw)); }
function moveVec() {
  let ix = input.x, iy = input.y; const K = input.keys;
  if (K.KeyW || K.ArrowUp) iy += 1; if (K.KeyS || K.ArrowDown) iy -= 1; if (K.KeyA || K.ArrowLeft) ix -= 1; if (K.KeyD || K.ArrowRight) ix += 1;
  const l = Math.hypot(ix, iy); if (l > 1) { ix /= l; iy /= l; }
  const f = camFwd(), r = V3(-Math.cos(S.camYaw), 0, Math.sin(S.camYaw));
  return f.multiplyScalar(iy).addScaledVector(r, ix);
}

// ---------------------------------------------------------------- Talk (Experiment: the cheap extra)
// The camera comes close and side-on to the two witches, they turn to each other, Kore's veil goes half see-through and
// each plays her own talking move. Pressing Talk again (or moving) returns to walking, with the veil closed.
function setTalk(on) {
  if (on === S.talking) return;
  if (on && (!player.ground || !ally.ground || Math.hypot(player.pos.x - ally.pos.x, player.pos.z - ally.pos.z) > 6)) { toast('Stand together on the ground to talk.', 1800); return; }
  S.talking = on; $('#bTalk').classList.toggle('on', on);
  const kore = player.kind === 'kore' ? player : ally;
  setVeil(kore.m, on ? 0.5 : 0);
  if (on) {
    const dx = ally.pos.x - player.pos.x, dz = ally.pos.z - player.pos.z, L = Math.hypot(dx, dz) || 1;
    // they stand 1.7 m apart, facing each other
    const mx = (player.pos.x + ally.pos.x) / 2, mz = (player.pos.z + ally.pos.z) / 2, ux = dx / L, uz = dz / L;
    ally.pos.x = mx + ux * 0.85; ally.pos.z = mz + uz * 0.85; player.pos.x = mx - ux * 0.85; player.pos.z = mz - uz * 0.85;
    ally.pos.y = world.h(ally.pos.x, ally.pos.z); player.pos.y = world.h(player.pos.x, player.pos.z);
    player.yaw = Math.atan2(ux, uz); ally.yaw = Math.atan2(-ux, -uz);
    // side-on: the camera on whichever side the camera already is, a little below Io's eyes (her brim, report: 20 cm under)
    const sx = -uz, sz = ux, side = (camera.position.x - mx) * sx + (camera.position.z - mz) * sz >= 0 ? 1 : -1;
    S.talkCam = { mx, mz, sx: sx * side, sz: sz * side };
    talk(player.m, true); talk(ally.m, true);
  } else { talk(player.m, false); talk(ally.m, false); }
}

// ---------------------------------------------------------------- moving (main.js's stepWitch, as region play.js cuts it, with main.js's structures and updrafts)
function dash(w) {
  if (w.cd.dash > 0 || S.talking) return;
  w.cd.dash = 1.0; w.dashT = 0.22;
  let f = moveVec(); if (f.lengthSq() < 0.01) f = V3(Math.sin(w.yaw), 0, Math.cos(w.yaw));
  w.dashDir = f.normalize();
  parts.burst(w.pos.clone().add(V3(0, 1, 0)), w.kind === 'io' ? COL.io : COL.kore, 24, 3, 0.35, 0.5);
}
function moonleap(w) {
  w.vy = 24; w.soar = true; w.leapUsed = true; w.ground = false;
  w.flyV = V3(Math.sin(w.yaw), 0, Math.cos(w.yaw)).multiplyScalar(Math.max(4, w.speed));
  const c1 = w.kind === 'io' ? COL.ioB : COL.koreB, c2 = w.kind === 'io' ? COL.free : COL.kore;
  parts.ring(w.pos.clone().add(V3(0, 0.2, 0)), c1, 60, 0.5, 9, 0.5, 0.8);
  for (let k = 0; k < 50; k++) parts.emit(w.pos.x + (Math.random() - 0.5) * 0.8, w.pos.y + Math.random(), w.pos.z + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 2, -2 - Math.random() * 6, (Math.random() - 0.5) * 2, Math.random() < 0.5 ? c1 : c2, 0.45, 1.2, 0.6);
  if (w === player && !S.leapHint) { S.leapHint = true; toast('Moonleap! Hold jump to glide, let go to drop faster, dash to swoop.', 4000); }
}
function stepWitch(w, dt, want, jumpHeld) {
  w.cd.dash = Math.max(0, w.cd.dash - dt);
  let v = want.clone();
  if (w.soar && !w.ground) {
    const tv = want.clone().multiplyScalar(15 / 7); if (tv.lengthSq() < 0.01) tv.copy(w.flyV || V3()).multiplyScalar(0.6);
    w.flyV = (w.flyV || V3()).lerp(tv, Math.min(1, dt * 1.6)); v = w.flyV.clone();
    if (Math.random() < dt * 40) parts.emit(w.pos.x + (Math.random() - 0.5) * 0.6, w.pos.y + 0.6 + Math.random(), w.pos.z + (Math.random() - 0.5) * 0.6, -v.x * 0.1, 0.2, -v.z * 0.1, w.kind === 'io' ? (Math.random() < 0.5 ? COL.ioB : COL.free) : (Math.random() < 0.5 ? COL.koreB : COL.kore), 0.35, 1.4, 0.4);
  }
  if (w.dashT > 0) { w.dashT -= dt; v = w.dashDir.clone().multiplyScalar(w.soar ? 26 : 19); if (w.soar) w.flyV = v.clone().multiplyScalar(0.8); }
  const wl = world.wlAt(w.pos.x, w.pos.z);
  const swim = w.ground && world.h(w.pos.x, w.pos.z) < wl - 0.9; if (swim) v.multiplyScalar(0.6);
  // the wind at the wall (the region kit's): it blows straight back in, harder the nearer the border
  const wind = world.windAt(w.pos.x, w.pos.z); w.wind = wind.s;
  if (wind.s > 0) {
    const into = -(v.x * wind.x + v.z * wind.z);
    if (into > 0) { v.x += wind.x * into * wind.s; v.z += wind.z * into * wind.s; }
    v.x += wind.x * wind.s * WIND.speed; v.z += wind.z * wind.s * WIND.speed;
    if (w.soar && w.flyV) { w.flyV.x += wind.x * wind.s * WIND.speed * dt * 2; w.flyV.z += wind.z * wind.s * WIND.speed * dt * 2; }
  }
  const nx = w.pos.x + v.x * dt, nz = w.pos.z + v.z * dt, sfN = solids.floor(nx, w.pos.y, nz, 0.55, 2.5);
  if (world.h(nx, nz) > world.wlAt(nx, nz) - 0.9 || w.dashT > 0 || !w.ground || swim || (sfN !== null && sfN > WL - 0.9)) { w.pos.x = nx; w.pos.z = nz; }
  world.holdInside(w.pos);
  world.collide(w.pos, 0.35);
  if (solids.push(w.pos, 0.35, 1.6) && w.vy > 0) w.vy = 0;           // Experiment (main.js): the tower's walls
  const sf = solids.floor(w.pos.x, w.pos.y, w.pos.z, w.ground ? 0.55 : 0.15);
  const g = Math.max(world.h(w.pos.x, w.pos.z), world.wlAt(w.pos.x, w.pos.z) - 0.9, sf ?? -1e9);
  // Experiment (main.js): updraft wells: the wind lifts her, and she can Moonleap again from the top
  const up = marks.updraft(w.pos);
  if (up) { if (w.ground) { w.ground = false; w.vy = Math.max(w.vy, 5); } w.soar = true; w.leapUsed = false; w.pos.x += (up.x - w.pos.x) * Math.min(1, dt * 0.8); w.pos.z += (up.z - w.pos.z) * Math.min(1, dt * 0.8);
    if (w === player && !S.windHint) { S.windHint = true; toast('An updraft! Ride it up, then hold jump to glide, or Moonleap from the top.', 4200); } }
  if (jumpHeld && w === player && !w.jumpLatch) {
    w.jumpLatch = true;
    if (w.ground) { w.vy = 7.8; w.ground = false; parts.burst(w.pos.clone(), COL.free, 10, 2, 0.3, 0.4); }
    else if (!w.leapUsed) moonleap(w);
  }
  if (!jumpHeld) w.jumpLatch = false;
  if (!w.ground) {
    if (w.soar) {
      if (w.vy > 0) w.vy -= 13 * dt;
      else if (jumpHeld) { w.vy += (-2.4 - w.vy) * Math.min(1, dt * 3); }
      else { w.vy -= 14 * dt; w.vy = Math.max(w.vy, w.dashT > 0 ? -10 : -7.5); }
    } else { const glide = jumpHeld && w.vy < 0; w.vy -= (glide ? 4 : 20) * dt; if (glide) w.vy = Math.max(w.vy, -2.2); }
    if (up) { const wantV = w.pos.y < up.top - 3 ? 16 * (0.4 + 0.6 * up.k) : Math.max(0, (up.top - w.pos.y) * 4); w.vy += (wantV - w.vy) * Math.min(1, dt * 2.5); }
    const prevY = w.pos.y;
    w.pos.y += w.vy * dt;
    let gl = g; if (w.vy < 0) { const s2 = solids.floor(w.pos.x, prevY, w.pos.z, 0.15, prevY - w.pos.y + 1); if (s2 !== null) gl = Math.max(gl, s2); }
    if (w.pos.y <= gl) { if (w.soar) parts.ring(V3(w.pos.x, gl + 0.2, w.pos.z), w.kind === 'io' ? COL.ioB : COL.koreB, 40, 0.4, 6, 0.4, 0.6); w.pos.y = gl; w.ground = true; w.vy = 0; w.soar = false; w.leapUsed = false; }
  } else { if (g < w.pos.y - 0.6) { w.ground = false; w.vy = 0; } else { w.pos.y = g; w.leapUsed = false; } }
  const hs = Math.hypot(v.x, v.z); w.speed = hs;
  if (hs > 0.3) { const d = ((Math.atan2(v.x, v.z) - w.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; w.yaw += d * Math.min(1, dt * 12); }
  w.m.root.position.copy(w.pos); w.m.root.rotation.y = w.yaw;
  // Experiment (glide): tell her pose what she is doing in the air. She FLIES (the flying posture) when she glides: jump held
  // while falling, or soaring after a Moonleap or an updraft once she is no longer going up fast. Going up, or plain falling,
  // she holds the lighter upright pose. Dashing or dropping fast (jump let go while soaring) tips her a little further.
  const air = { glide: !w.ground && (w.soar ? w.vy < 3 : (jumpHeld && w.vy < 0)), vy: w.ground ? 0 : w.vy, speed: hs, dash: w.dashT > 0, dive: !!w.soar && !jumpHeld && w.vy < -3, low: w.pos.y - g };
  animateWitch(w.m, dt, w.soar ? 0 : hs, !w.ground, S.t, air);
  const fk = w.flyK = (w.flyK || 0) + ((w.soar && !w.ground ? 1 : 0) - (w.flyK || 0)) * Math.min(1, dt * 4);
  w.m.root.rotation.x = GLIDE.old ? fk * (w.vy > 0 ? 0.15 : 0.55) : 0;       // Experiment (glide): the old stiff tip only with ?glide=old; the new pose tips her about her waist (coven_chars.js)
}
// Kore (or Io) following: main.js's allyAI, cut to walking, catching up when you climb, and flying beside you
function allyStep(dt) {
  const a = ally, p = player, side = V3(-Math.cos(S.camYaw), 0, Math.sin(S.camYaw));
  const goal = p.pos.clone().addScaledVector(V3(Math.sin(p.yaw), 0, Math.cos(p.yaw)), -2.4).addScaledVector(side, 2.2);
  const d = Math.hypot(goal.x - a.pos.x, goal.z - a.pos.z);
  const pop = (at) => { a.pos.copy(at); a.vy = 0; a.ground = true; a.soar = false; parts.burst(a.pos.clone().add(V3(0, 1, 0)), a.kind === 'io' ? COL.io : COL.kore, 30, 4, 0.4, 0.8); };
  if (!p.soar && p.ground && Math.abs(p.pos.y - a.pos.y) > 3.5 && d < 60) { a.lagT = (a.lagT || 0) + dt; if (a.lagT > 1.2) { a.lagT = 0;
    const fl = solids.floor(goal.x, p.pos.y, goal.z, 0.8, 3), ok = fl !== null && Math.abs(fl - p.pos.y) < 1;
    pop(ok ? V3(goal.x, fl, goal.z) : p.pos.clone().add(V3(Math.sin(p.yaw) * -0.9, 0, Math.cos(p.yaw) * -0.9))); } } else a.lagT = 0;
  if (d > 45) { const fl = solids.floor(goal.x, p.pos.y, goal.z, 0.8, 3); world.holdInside(goal); pop(V3(goal.x, Math.max(world.h(goal.x, goal.z), fl !== null && Math.abs(fl - p.pos.y) < 2 ? fl : -1e9), goal.z)); }
  if (p.soar && !p.ground) {
    const tgt = V3(goal.x, p.pos.y - 0.4 + Math.sin(S.t * 1.3) * 0.4, goal.z), dv = tgt.sub(a.pos); a.pos.addScaledVector(dv, Math.min(1, dt * 2.5));
    const hv = Math.hypot(dv.x, dv.z); if (hv > 0.2) a.yaw += ((((Math.atan2(dv.x, dv.z) - a.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI)) * Math.min(1, dt * 6);
    a.vy = 0; a.ground = false; a.soar = true; a.m.root.position.copy(a.pos); a.m.root.rotation.y = a.yaw; a.m.root.rotation.x = GLIDE.old ? 0.45 : 0; animateWitch(a.m, dt, 0, true, S.t, { glide: p.vy < 3, vy: p.vy, speed: Math.max(p.speed, Math.min(15, hv * 2.5)), dash: p.dashT > 0, dive: false }); return;   // Experiment (glide): the follower flies in the same poses
  }
  if (a.soar) a.vy = Math.min(a.vy, 0);
  const want = d > 1.2 ? V3(goal.x - a.pos.x, 0, goal.z - a.pos.z).normalize().multiplyScalar(Math.min(10, d * 2.2)) : V3();
  stepWitch(a, dt, want, false);
}
function holdTalk(dt) {   // while talking they stand still, facing each other, and keep talking
  for (const w of [player, ally]) { w.m.root.position.copy(w.pos); w.m.root.rotation.y = w.yaw; w.m.root.rotation.x = 0; animateWitch(w.m, dt, 0, false, S.t, AIR0); if ((w.talkT = (w.talkT || 0) + dt) > 0.5) { w.talkT = 0; talk(w.m, true); } }
  if (moveVec().lengthSq() > 0.04 || input.jump) setTalk(false);
}

// ---------------------------------------------------------------- loop
const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), wsph = new THREE.Sphere();
let fpsT0 = performance.now(), fpsN = 0, fps = 0, lastCam = V3(1e9, 0, 0), lastYaw = 99;
function loop() { requestAnimationFrame(loop); clock.update(); frame(Math.min(0.05, clock.getDelta())); }
function frame(dt) {
  if (S.paused) return;               // Experiment: paused (step 3's staged fight): nothing moves or draws
  S.t += dt; S.frame++; U.uTime.value = S.t; CLOCK.value += dt;
  if (S.talking) holdTalk(dt);
  else if (!S.hold) { stepWitch(player, dt, moveVec().multiplyScalar(7), input.jump || input.keys.Space); allyStep(dt); }
  else { for (const w of [player, ally]) { w.m.root.position.copy(w.pos); w.m.root.rotation.y = w.yaw; animateWitch(w.m, dt, 0, !w.ground, S.t, AIR0); } }
  windFx(dt);
  parts.update(dt);
  mood.update(player.pos.x, player.pos.z, dt);
  // the camera: the game's follow camera (play.js), pulled in rather than passing through the tower (main.js)
  const tgt = player.pos.clone().add(V3(0, 1.55, 0));
  S.flyCam = (S.flyCam || 0) + ((player.soar && !player.ground ? 1 : 0) - (S.flyCam || 0)) * Math.min(1, dt * 2);
  S.talk += ((S.talking ? 1 : 0) - S.talk) * Math.min(1, dt * 3);
  const fov = 62 + S.flyCam * 10 - S.talk * 22; if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const cp = Math.cos(S.camPitch), off = V3(-Math.sin(S.camYaw) * cp, Math.sin(S.camPitch), -Math.cos(S.camYaw) * cp).multiplyScalar(S.camDist + S.flyCam * 4);
  let want2 = tgt.clone().add(off), look = tgt.clone().add(V3(0, 0.2, 0));
  if (S.talkCam && S.talk > 0.001) {      // Talk: side-on to the two of them, 2.9 m out, 1.32 m up (under Io's brim)
    const T = S.talkCam, gy = (player.pos.y + ally.pos.y) / 2;
    const tc = V3(T.mx + T.sx * 2.9, gy + 1.32, T.mz + T.sz * 2.9), tl = V3(T.mx, gy + 1.36, T.mz);
    want2.lerp(tc, S.talk); look.lerp(tl, S.talk);
  }
  want2.y = Math.max(want2.y, world.h(want2.x, want2.z) + 0.6, world.wlAt(want2.x, want2.z) + 0.4);
  if (S.talk < 0.5) {
    for (let i = 1; i <= 12; i++) { const t = i / 12, px = tgt.x + (want2.x - tgt.x) * t, py = tgt.y + (want2.y - tgt.y) * t, pz = tgt.z + (want2.z - tgt.z) * t; if (py < world.h(px, pz) + 0.25) { want2.lerpVectors(tgt, want2, Math.max(0.15, (i - 1) / 12)); break; } }
    const cf = solids.clear(tgt, want2); if (cf < 1) want2.lerpVectors(tgt, want2, Math.max(0.12, cf));
  }
  if (S.frame < 3 || S.snap) camera.position.copy(want2); else camera.position.lerp(want2, Math.min(1, dt * (S.talking ? 4 : 12)));
  camera.lookAt(look);
  if (S.freeCam) { camera.position.set(...S.freeCam.pos); camera.lookAt(...S.freeCam.look); }   // a fixed view, for pictures
  world.sky.position.copy(camera.position);
  U.uCam.value.copy(camera.position); U.uPlayer.value.copy(player.pos); U.uAlly.value.copy(ally.pos);
  camera.updateMatrixWorld();
  pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pm);
  // Experiment: a witch is drawn only when the camera can see her (MEASURE-SCENE.md: both were always drawn, 1.3 million)
  for (const w of [player, ally]) { wsph.center.set(w.pos.x, w.pos.y + 1, w.pos.z); wsph.radius = 2.4; showWitch(w.m, !S.hideWitches && (S.allWitches || frustum.intersectsSphere(wsph))); }
  world.updateTiles(camera, frustum);
  if (camera.position.distanceTo(lastCam) > 1.2 || Math.abs(S.camYaw - lastYaw) > 0.03 || S.frame % 20 === 0 || S.snap) { world.updateKinds(camera, frustum); lastCam.copy(camera.position); lastYaw = S.camYaw; }
  marks.update(dt, camera.position, player.pos);
  for (const a of altars) {             // an altar's star runs gold when the witches come to it
    const d = Math.hypot(player.pos.x - a.x, player.pos.z - a.z);
    if (d < 3.2 && !a.near) { a.near = true; a.model.rest(); toast('A lesser altar. Its star runs gold.', 2400); } else if (d > 6) a.near = false;
    a.model.update(dt, S.t);
  }
  // step 3: the creatures (main.js's ctx, cut down: a hit on a witch only shows a line for now)
  if (beasts) beasts.update(dt, S.t, { camera, player: { pos: player.pos, speed: player.speed, asTarget: player.target }, maxCreatures: Q.terrainSeg < 1000 ? 4 : 8,
    targets: () => [player.target, ally.target], taint: (t) => { if (!S.hurtT || S.t - S.hurtT > 3) { S.hurtT = S.t; toast((t.witch.kind === 'io' ? 'Io' : 'Kore') + ' is struck by a corrupted beast.', 1600); } } });
  renderer.info.reset();
  composer.render();
  // frames a second by the clock on the wall (Experiment: a test that steps the game by hand reads its real, slow rate)
  fpsN++; { const now = performance.now(); if (now - fpsT0 > 500) { fps = fpsN * 1000 / (now - fpsT0); fpsT0 = now; fpsN = 0; } }
  if (S.frame % 6 === 0) hud();
}
// the wind, seen: streaks of pale air and leaves blowing past the witches, back into the meadow (play.js)
function windFx(dt) {
  const s = player.wind || 0;
  if (s > 0.02 && !S.windTold) { S.windTold = true; toast('A strong wind off the woods pushes you back.', 3000); }
  if (s < 0.4) S.windTold = s < 0.02 ? false : S.windTold;
  if (s <= 0.02) return;
  const wd = world.windAt(player.pos.x, player.pos.z), n = Math.min(60, Math.round(s * 900 * dt));
  for (let i = 0; i < n; i++) {
    const side = (Math.random() - 0.5) * 22, back = 2 + Math.random() * 16, up = Math.random() * 4.5;
    const x = player.pos.x - wd.x * back - wd.z * side, z = player.pos.z - wd.z * back + wd.x * side, y = Math.max(world.h(x, z), WL) + 0.3 + up;
    const sp = WIND.speed * (1.6 + Math.random()) * (0.5 + s), leaf = Math.random() < 0.25;
    parts.emit(x, y, z, wd.x * sp, (Math.random() - 0.4) * 1.2, wd.z * sp, leaf ? [0.55, 0.8, 0.4] : [0.85, 0.88, 1.1], leaf ? 0.3 : 0.24, 0.9 + Math.random() * 0.6, 0.15);
    if (!leaf) parts.emit(x - wd.x * 0.5, y, z - wd.z * 0.5, wd.x * sp, 0, wd.z * sp, [0.6, 0.62, 0.85], 0.17, 0.9, 0.15);
  }
}
// Experiment: the numbers, small in the top left corner: frames a second and triangles drawn (tap for more)
function hud() {
  const tri = renderer.info.render.triangles;
  $('#fps').textContent = fps < 2 ? fps.toFixed(1) : fps.toFixed(0); $('#tris').textContent = fmt(tri);
  if ($('#stats').classList.contains('more')) $('#more').textContent = `${LABEL[S.preset]} · ${renderer.info.render.calls} draws · ${Math.round(player.pos.x)}, ${Math.round(player.pos.z)} · ${world.place.where(world, player.pos)}`;
}

// ---------------------------------------------------------------- for the next step, and for the tests
// Experiment: step 3's hooks. pause()/resume() stop and restart the world (nothing moves or is drawn while paused).
// startStagedFight(info): where a random encounter opens the separate battle page. It pauses the world and hands `info`
// (who, where, the witches' state) to MEADOW.onStagedFight, which step 3 sets (to open the arena page and resume on return).
const MEADOW = window.MEADOW = {
  pause() { S.paused = true; if (document.pointerLockElement) document.exitPointerLock(); },
  resume() { S.paused = false; if (clock) clock.update(); },
  get paused() { return S.paused; },
  onStagedFight: null,
  startStagedFight(info = {}) {
    MEADOW.pause();
    const at = { x: player.pos.x, z: player.pos.z, who: player.kind, blight: moodAt(DATA.corrupt, player.pos.x, player.pos.z) };
    if (MEADOW.onStagedFight) MEADOW.onStagedFight({ ...info, at }); else { toast('A staged fight would open here (step 3).', 2400); setTimeout(() => MEADOW.resume(), 2600); }
  },
  creatures: () => beasts,
};
window.__M = () => ({ S, world, player, ally, camera, renderer, scene, input, U, mood, marks, altars, solids, frame, setTalk, swap, Q, DATA, SPOTS, beasts, composer, thinGrass,
  park(x, z, yaw, pitch = 0.22, who = player) { who.pos.set(x, world.h(x, z), z); who.vy = 0; who.ground = true; who.soar = false; who.yaw = yaw; S.camYaw = yaw; S.camPitch = pitch; } });
