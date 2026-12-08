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
//   ?creatures=off               (step 3) no corrupted animals (they wake by default now; ?creatures=1 still works)
//   ?encounters=off              (step 3) no random encounters;  ?encounter=now (or =pair|mixed|tough) starts one at once
//   ?grass=old                   (step 3) step 1's grass (twice the blades)
//   ?witches=light               (step 3) passed on to the arena (Coven's lighter witches there); the meadow's stay full
// Experiment (step 3, Dec 8): the join. Corrupted animals are cured in real time with Eleven Altars' own small spells and
// blade (its main.js: cast, the blade's light strikes, taint, overwhelm, the ally's help); random encounters open the
// arena page (arena/arena.html, carried inside this file) full-screen in a frame over the paused world.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { U, WL } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/world.js';
import { Particles, COL, Bolts } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/magic.js';
import { countLoaded } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/bench.js';
import { RegionWorld, WALL, WIND } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/regions/region.js';
import { Solids } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/solids.js';
import { Landmarks, needle, well, WIND as WINDMAT } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/landmarks.js';
import { lesserAltar } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/altars2/models.js';
import { Beasts } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/chapter/beasts.js';
import { CLOCK } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/creatures2/index.js';
import { BEASTS as WOOD_BEASTS } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/chapter/heartwood/kinds.js';
import { makeWitch, animateWitch as animateWitch0, setCamera, setVeil, talk, showWitch, GLIDE, playMove, stopMove, moveName } from './coven_chars.js';
import { makePanel } from './meadow_panel.js';      // Experiment (panel): the hidden test panel (tap the corner numbers)
import { OLD_TREES } from './meadow_trees.js';
const AIR0 = { glide: false, vy: 0, speed: 0, dash: false, dive: false };   // Experiment (glide): what animateWitch is told when she is on the ground
import { addUniforms, Mood, moodAt, curseAt } from './meadow_look.js';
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
// Experiment (panel): the test panel. Every posing of a witch goes through animateWitch here, so the panel can time it, and
// skip it when she is hidden or her motion is frozen. With the panel untouched it only reads the clock.
let PANEL = null;
function animateWitch(m, ...a) {
  if (PANEL && PANEL.skipPose(m === player.m ? player : ally)) return;
  const t = performance.now(); animateWitch0(m, ...a); if (PANEL) PANEL.mark('pose', performance.now() - t);
}
// the panel's settings after a reload it made itself (its Trees switch): '#panel:' and the settings, in the address
function panelHash() { try { const m = /^#panel:(.*)$/.exec(location.hash); return m ? JSON.parse(decodeURIComponent(m[1])) : null; } catch (_) { return null; } }

let Q, renderer, scene, camera, composer, bloom, world, parts, bolts, clock, player, ally, solids, marks, altars = [], beasts = null, mood, hemiL, moonL;
const S = { started: false, paused: false, t: 0, frame: 0, camYaw: 0, camPitch: 0.22, camDist: 6.5, talk: 0, talking: false };
const input = { x: 0, y: 0, jump: false, keys: {} };
const fmt = n => n >= 1e9 ? (n / 1e9).toFixed(2) + ' B' : n >= 1e6 ? (n / 1e6).toFixed(2) + ' M' : n >= 1e3 ? (n / 1e3).toFixed(0) + ' K' : String(Math.round(n));
function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), ms); }

export function boot() {
  for (const b of document.querySelectorAll('[data-q]')) b.addEventListener('click', () => start(b.dataset.q));
  $('#controlsHint').innerHTML = TOUCH ? 'Left thumb moves · right thumb looks · Jump (hold to glide, again in the air to Moonleap) · Dash · Cure · Blade'
    : 'WASD move · mouse looks · Space jump, hold to glide, again in the air to Moonleap · Shift dash · F or click: Cure · C: Blade · Q swap witch · T talk';   // Experiment (step 3): Cure and Blade
  const m = location.hash.match(/^#auto-(phone|laptop|ultra)$/), p = QS.get('preset'), ph = panelHash();
  if (ph && PRESETS[ph.preset]) start(ph.preset);          // Experiment (panel): back from the panel's own reload, on the same setting
  else if (m) start(m[1]); else if (PRESETS[p]) start(p);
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
  bolts = new Bolts(parts);          // Experiment (step 3): Eleven Altars' small spells (magic.js), as main.js
  const W = {};
  for (const k of ['io', 'kore']) {
    const m = makeWitch(k); scene.add(m.root);
    const sp = world.SPAWN, w = W[k] = { kind: k, m, pos: V3(sp.x + (k === 'io' ? 0 : -2), 0, sp.z + (k === 'io' ? 0 : 2)), vy: 0, yaw: sp.yaw, speed: 0, cd: { dash: 0, cast: 0, blade: 0 }, dashT: 0, ground: true,
      light: 100, invT: 0, hurtT: 0, regenWait: 0, faint: 0, combo: 0, comboT: 0 };   // Experiment (step 3): main.js's light (her health, a share of 100) and its timers
    w.pos.y = world.h(w.pos.x, w.pos.z);
    // a soft light that walks with her (as play.js and experiment 1: Coven's materials were lit by Coven's own scenes)
    w.lamp = new THREE.PointLight(k === 'io' ? '#ffe2c0' : '#f4d4ff', 5, 8, 1.5); w.lamp.position.set(0.5, 2.0, 2.2); m.root.add(w.lamp);
  }
  player = W.io; ally = W.kore; S.camYaw = world.SPAWN.yaw;
  for (const w of [player, ally]) w.target = { pos: w.pos, alive: () => true, point: () => w.pos.clone().add(V3(0, 1.1, 0)), radius: 0.5, witch: w };   // (main.js) what a creature aims at
  // Experiment (step 3): the corrupted animals wake by default now (?creatures=off: none)
  if (!/^(off|0)$/.test(QS.get('creatures') || '')) await wakeCreatures(prog);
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
  // Experiment (panel): the hidden test panel, and what it may hold and change
  PANEL = makePanel({ S, Q, world, scene, renderer, composer, bloom, parts, U, TOUCH, camera, toast, oldTrees: OLD_TREES, label: LABEL[preset],
    player: () => player, ally: () => ally, beasts: () => beasts, where: () => `${Math.round(player.pos.x)}, ${Math.round(player.pos.z)} · ${world.place.where(world, player.pos)}`,
    setWitchLevel, prepareLevel, setKoreCloth, koreCloth: () => koreCloth(), hold: panelHold, release: panelRelease, startGlide: panelGlideStart, stopGlide: panelGlideStop });
  { const ph = panelHash(); if (ph) PANEL.restore(ph); }
  toast(`The home meadow, by the Moon Faire. The blight lies east.`, 4200);
  if (!QS.has('test')) requestAnimationFrame(loop);
  window.__ready = true;
  { const e = QS.get('encounter'); if (e) setTimeout(() => startEncounter(FIGHT_OK[e] ? e : pickFight()), 300); }   // Experiment (step 3): ?encounter=now starts one at once
}

// Experiment: grass thinned. Each patch's blades are in random order, so drawing only the first share of them thins it
// evenly (as MEASURE-SCENE.md's test did). 15 indices a blade.
// Experiment (step 3, Dec 8): half of that again (Chris: "reduce the amount of grass by half ... as long as there's enough
// grass to like show wind effects"): 42.5% of the near ring's blades and 27.5% of the far ring's. ?grass=old keeps step 1's.
const GRASS_OLD = QS.get('grass') === 'old', GRASS_HALF = GRASS_OLD ? 1 : 0.5;
function thinGrass() {
  for (const [g, k] of [[world.gNear, Q.keepNear], [world.gFar, Q.keepFar]]) g.mesh.geometry.setDrawRange(0, Math.floor(g.blades * k * GRASS_HALF) * 15);
}

// ---------------------------------------------------------------- creatures (off unless ?creatures=1; step 3 builds on this)
async function wakeCreatures(prog) {
  await prog('Waking the creatures', 0.93);
  beasts = new Beasts({ scene, world, parts, WL, preset: S.preset, wlAt: (x, z) => world.wlAt(x, z), kinds: { deerhind: WOOD_BEASTS.deerhind } });   // the Heartwood's red deer (its numbers)
  await beasts.load(['deerhind']);
  // Experiment (step 3): five red deer, spread along the blight's meadow side, 30 to 60 m apart (a handful, not a crowd).
  // They graze until they see a witch. Only the nearest few are awake at once (4 on the Phone setting, 8 on the Laptop).
  const K = beasts.K.deerhind;
  for (const [x, z] of DEER_AT) {         // a spot it may stand on (Eleven Altars keeps beasts 70 m in from the wall): the one given, or the nearest within 40 m
    let at = beasts.ok(K, x, z) ? [x, z] : null;
    for (let r = 4; !at && r <= 40; r += 4) for (let a = 0; a < 6.28 && !at; a += 0.5) { const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (beasts.ok(K, px, pz)) at = [px, pz]; }
    if (at) beasts.spawn('deerhind', at[0], at[1], true);
  }
  beasts.spawned = beasts.list.length;
}
const DEER_AT = [[222, -96], [236, 18], [268, -162], [282, 66], [312, -58]];

// ---------------------------------------------------------------- Experiment (step 3): curing in real time
// Eleven Altars' own way (its main.js), cut to what the meadow has (beasts only; no spires, wraiths, rites or rules):
//   Cure  = its small spell, "cast": Io throws one homing starbolt (power 20, again after 0.32 s); Kore throws three
//           sparks fanned out (power 8 each, again after 0.42 s). Aimed by its autoTarget: the corrupted animal nearest
//           ahead of the camera within 48 m, or any within 6 m. (Experiment: if none is ahead, the nearest within 30 m.)
//   Blade = its blade's light strikes (blades/attacks.js): a combo of three, Io 16/16/24, Kore 22/22/34, of which a
//           beast takes only 0.3 ("blades are gentle with beasts"): so in Eleven Altars the blade ALSO wears the curse
//           down, a little. A strike makes the animal flinch and slows it (beasts.hit, unchanged). Experiment: it is
//           also pushed back 2 m. Its heavy swing (hold) and its blade models are not here (they fit Eleven Altars'
//           own witches' arms, not Coven's): the strike is a crescent of light and one of her own moves.
//   A deer's curse is 75 (the Heartwood's numbers): about four of Io's starbolts, or three of Kore's casts, calm it.
//   Calmed: Eleven Altars' own calmed -> thank-you -> back to the wild (beasts.js); both witches get 12 light back.
// Hurt: a lunge that lands takes its damage (a red deer: 15) from her light, knocks her back, and she gets it back
// slowly (5 a second, after 3 s unhurt). At 0 the one you play is overwhelmed: the screen fades and both wake at the
// nearest lesser altar or the camp with full light (main.js: the nearest kindled altar or the start). The other witch,
// if overwhelmed, is gone 5 s and comes back with 60.
const CURE = { io: { power: 20, cd: 0.32, move: 'e_throw' }, kore: { power: 8, cd: 0.42, move: 'ill_omen' } };
const BLADE = { io: { light: [16, 16, 24], dur: 0.3, move: 'sickle' }, kore: { light: [22, 22, 34], dur: 0.42, move: 'gilded_rebuke' }, beast: 0.3, combo: 0.5, reach: 2.4, arc: 1.25, push: 2 };
const NAMES = { io: 'Io', kore: 'Kore' };
function spellTargets() { return beasts ? beasts.list.filter(c => c.cursed && c.active) : []; }
function camAim() { return V3(Math.sin(S.camYaw) * Math.cos(S.camPitch * 0.5), -Math.sin(S.camPitch * 0.5) * 0.4, Math.cos(S.camYaw) * Math.cos(S.camPitch * 0.5)).normalize(); }   // main.js's camFwd
function autoTarget(w, dir, range = 48, cone = 0.55) {      // main.js's, unchanged but for the meadow's list
  let best = null, bs = 1e9; const o = w.pos.clone().add(V3(0, 1.3, 0));
  for (const t of spellTargets()) {
    const p = t.point(), d = p.distanceTo(o); if (d > range) continue;
    const dd = p.clone().sub(o).normalize(), dot = dd.x * dir.x + dd.z * dir.z;
    if (dot < cone && d > 6) continue;
    const sc = d * (1.6 - dot); if (sc < bs) { bs = sc; best = t; }
  }
  return best;
}
function nearestCursed(w, range) { let best = null, bd = range; for (const t of spellTargets()) { const d = Math.hypot(t.x - w.pos.x, t.z - w.pos.z); if (d < bd) { bd = d; best = t; } } return best; }
function handPos(w) { const p = V3(); w.m.arms[1].hand.getWorldPosition(p); return p; }
function faceAt(w, p) { w.yaw = Math.atan2(p.x - w.pos.x, p.z - w.pos.z); w.m.root.rotation.y = w.yaw; w.m.cast = 1.3; }   // she faces what she casts at, and holds it a moment (main.js)
function cast(w, forced) {
  if (!S.started || S.paused || w.cd.cast > 0 || w.faint > 0 || S.talking || S.panelBusy) return;
  const dir = w === player ? camAim() : V3(Math.sin(w.yaw), 0, Math.cos(w.yaw));
  const tgt = forced || autoTarget(w, dir) || nearestCursed(w, 30);
  if (tgt) faceAt(w, tgt.point()); else if (w === player) { w.yaw = S.camYaw; w.m.cast = 1.3; }
  const C = CURE[w.kind]; w.cd.cast = C.cd;
  if (!w.cd.move || w.cd.move <= 0) { if (playMove(w.m, C.move)) w.moveT = 0; w.cd.move = 0.9; }      // her own move, not restarted on every quick cast
  const from = handPos(w);
  if (w.kind === 'io') {
    const d = tgt ? tgt.point().sub(from).normalize() : dir.clone();
    bolts.fire({ pos: from, dir: d.add(V3(0, 0.15, 0)).normalize(), speed: 34, turn: 9, power: C.power, color: COL.io, color2: COL.ioB, target: tgt, owner: w });
  } else {
    for (let k = -1; k <= 1; k++) {
      const base = tgt ? tgt.point().sub(from).normalize() : dir.clone();
      base.applyAxisAngle(V3(0, 1, 0), k * 0.45).add(V3(0, 0.3, 0)).normalize();
      bolts.fire({ pos: from, dir: base, speed: 26, turn: 6, power: C.power, color: k ? COL.koreB : COL.kore, color2: COL.kore, target: tgt, owner: w, radius: 0.7 });
    }
  }
  S.casts = (S.casts || 0) + 1;
}
function blade(w) {
  if (!S.started || S.paused || w.cd.blade > 0 || w.faint > 0 || S.talking || S.panelBusy) return;
  const B = BLADE[w.kind];
  const tgt = nearestCursed(w, B.reach + 2.5);
  if (tgt) faceAt(w, tgt.point()); else if (w === player && moveVec().lengthSq() < 0.01) { w.yaw = S.camYaw; w.m.cast = 1.3; }
  w.combo = w.comboT > 0 ? (w.combo + 1) % 3 : 0; w.comboT = B.dur + BLADE.combo; w.cd.blade = B.dur;
  if (w.combo === 0 || !w.m.coven.busy) playMove(w.m, B.move);
  // the crescent of light the strike sweeps (her colour), round her front
  const f = V3(Math.sin(w.yaw), 0, Math.cos(w.yaw)), side = V3(f.z, 0, -f.x), c = w.kind === 'io' ? COL.ioB : COL.kore, c2 = w.kind === 'io' ? COL.free : COL.koreB, dirS = w.combo === 1 ? -1 : 1;
  for (let i = 0; i < 26; i++) {
    const a = (i / 25 - 0.5) * 2 * B.arc * dirS, r = 1.2 + B.reach * 0.55, x = w.pos.x + (f.x * Math.cos(a) + side.x * Math.sin(a)) * r, z = w.pos.z + (f.z * Math.cos(a) + side.z * Math.sin(a)) * r;
    parts.emit(x, w.pos.y + 1.0 + (i / 25 - 0.5) * 0.5 * dirS, z, (x - w.pos.x) * 1.5, 0.2, (z - w.pos.z) * 1.5, i % 3 ? c : c2, 0.42, 0.35, 0.2);
  }
  // what the strike reaches: every cursed animal within reach in front of her (Eleven Altars' arc test)
  for (const t of spellTargets()) {
    const dx = t.x - w.pos.x, dz = t.z - w.pos.z, d = Math.hypot(dx, dz);
    if (d > B.reach + t.radius + 0.5) continue;
    const ang = Math.abs(((Math.atan2(dx, dz) - w.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (ang > B.arc && d > 1.2) continue;
    const freed = beasts.hit(t, B.light[w.combo] * BLADE.beast, w.target);
    parts.burst(t.point(), COL.free, 16, 4, 0.35, 0.5);
    if (!freed) { const k = BLADE.push / Math.max(0.5, d); const p = { x: t.x + dx * k, z: t.z + dz * k }; if (beasts.ok(t.S, p.x, p.z)) { t.x = p.x; t.z = p.z; } t.state = t.state === 'attack' || t.state === 'windup' ? 'chase' : t.state; t.cd = Math.max(t.cd || 0, 0.8); }   // Experiment: pushed back, its lunge broken off
    onFree(freed, t);
  }
  S.strikes = (S.strikes || 0) + 1;
}
function onHit(b, t) { onFree(beasts.hit(t, b.power, b.owner ? b.owner.target : player.target), t); }
function onFree(freed, c) {
  if (!freed) return;
  toast(c.S.freedLine || `The ${c.S.name} is itself again.`, 2200);
  for (const w of [player, ally]) if (w.faint <= 0) w.light = Math.min(100, w.light + 12);
  S.freed = (S.freed || 0) + 1;
}
function taint(w, dmg, src) {
  if (w.invT > 0 || w.faint > 0 || S.waking) { parts.burst(w.pos.clone().add(V3(0, 1, 0)), COL.free, 10, 3, 0.3, 0.4); return; }
  w.light -= dmg; w.hurtT = 0.5; w.regenWait = 3; S.hurtSeen = S.t;
  const k = V3(w.pos.x - src.x, 0, w.pos.z - src.z).normalize();
  w.knock = k.multiplyScalar(9); w.vy = 4; w.ground = false;
  parts.burst(w.pos.clone().add(V3(0, 1, 0)), COL.curseB, 30, 5, 0.4, 0.7);
  stopMove(w.m);
  if (w === player) { const h = $('#hurt'); h.classList.remove('on'); void h.offsetWidth; h.classList.add('on'); }
  if (w.light <= 0) overwhelm(w);
}
function overwhelm(w) {
  w.light = 0;
  if (w === ally) { w.faint = 5; toast(NAMES[w.kind] + ' is overwhelmed. She will find you again.', 2400); return; }
  toast(NAMES[w.kind] + ' is overwhelmed by the curse…', 2200);
  w.faint = 2.2; S.waking = 1.6; $('#fade').classList.add('on');
}
// both witches wake at the nearest lesser altar, or the camp, with their light full (main.js's overwhelm, on the game's clock)
function safeSpots() { return [{ x: world.SPAWN.x, z: world.SPAWN.z, name: 'the camp' }, ...SPOTS.altars.map(a => ({ x: a.x + Math.sin(a.rot) * 2.6, z: a.z + Math.cos(a.rot) * 2.6, yaw: a.rot + Math.PI, name: a.name }))]; }
function wakeNearest() {
  const sp = safeSpots().sort((a, b) => Math.hypot(a.x - player.pos.x, a.z - player.pos.z) - Math.hypot(b.x - player.pos.x, b.z - player.pos.z))[0];
  for (const w of [player, ally]) {
    w.pos.set(sp.x + (w === ally ? -1.6 : 0), 0, sp.z + (w === ally ? 1.2 : 0)); w.pos.y = world.h(w.pos.x, w.pos.z);
    w.light = 100; w.faint = 0; w.vy = 0; w.ground = true; w.soar = false; w.knock = null; w.m.root.visible = true; stopMove(w.m);
  }
  if (sp.yaw !== undefined) { player.yaw = ally.yaw = sp.yaw; S.camYaw = sp.yaw; }
  if (beasts) for (const c of beasts.list) if (c.cursed) { c.state = 'wander'; c.tgt = null; }
  for (const b of bolts.list) b.life = 0;
  S.snap = true; S.wokeAt = sp.name; S.waking = 0;
  $('#fade').classList.remove('on');
  return sp;
}
// the other witch helps (main.js's allyAI, its thinking part: every second or so, the blade if an animal is close, else a cure)
function allyThink(dt) {
  const a = ally; if (a.faint > 0 || !beasts || S.noAllyHelp) return;      // (S.noAllyHelp: a test switch, for pictures of one witch curing alone)
  a.think = (a.think || 0) - dt; if (a.think > 0) return;
  a.think = 0.85 + Math.random() * 0.4;
  const t = autoTarget(a, V3(Math.sin(a.yaw), 0, Math.cos(a.yaw)), 26, -1.5);
  if (!t) return;
  if (Math.hypot(t.x - a.pos.x, t.z - a.pos.z) < 2.6) blade(a); else cast(a, t);
}

// the small light bar (only while animals are near or she is hurt) and the Cure and Blade buttons, dimmed with nothing to cure
function fightUI() {
  if (S.frame % 3) return;
  let near = false, seen = false;
  for (const c of spellTargets()) { const d = Math.hypot(c.x - player.pos.x, c.z - player.pos.z); if (d < 48) near = true; if (d < 40 && /alert|chase|windup|attack/.test(c.state)) seen = true; }
  const show = near || player.light < 99.5 || S.waking > 0, bar = $('#light');
  bar.classList.toggle('gone', !show);
  if (show) { $('#lightFill').style.width = Math.max(0, player.light) + '%'; bar.classList.toggle('low', player.light < 35); }
  $('#bCure').classList.toggle('idle', !near); $('#bBlade').classList.toggle('idle', !near);
  if (seen && !S.fightTold) { S.fightTold = true; toast(TOUCH ? 'A corrupted deer! Cure calms it. Blade keeps it back.' : 'A corrupted deer! Cure: F or click. Blade: C.', 3800); }
}

// ---------------------------------------------------------------- Experiment (step 3): random encounters open the arena
// Walking on the ground in the wild, a fight can start: the arena page (arena/arena.html, carried in this file as text and
// read at build time) opens in a frame over the paused world, which stops drawing. When the player leaves the fight's end
// card the frame is hidden (kept for the next one) and the world carries on where it was.
// THE NUMBERS ARE PROPOSALS FOR CHRIS (flagged in JOINED-REPORT.md):
//   - chance per metre walked: 1 in 700 in the open meadow, rising to 1 in 260 at the blight's edge and 1 in 190 deep
//     inside it. With the calm spell, at a run (7 m a second): about one fight every 2 minutes in the open meadow, one a
//     minute near the blight, a little more often deep inside it
//   - none in the camp's circle (50 m round its middle), within 30 m of a lesser altar, in the air, swimming, talking,
//     or while corrupted animals are chasing her (that is a real-time fight already)
//   - a calm spell after every fight: the next 200 m walked (about 30 s of running) bring none; 120 m after the start
//   - which fight: the pair mostly; the mixed group 15% of the time in the meadow, up to 35% in the blight; the tough
//     one only deep in the blight (more than halfway into the curse), 15% of the time there
const ENC = { perM: [1 / 700, 1 / 260, 1 / 190], camp: 50, altar: 30, calm: 200, calm0: 120, mixed: [0.15, 0.35], tough: 0.15, toughDeep: 0.5 };
const ENC_OFF = QS.get('encounters') === 'off';
const FIGHT_OK = { pair: 1, mixed: 1, tough: 1 };
const E = { calm: ENC.calm0, walked: 0, open: false, frame: null, ready: false, want: null, n: 0, log: [] };
function wildAt(p) {
  if (Math.hypot(p.x - world.SPAWN.x, p.z - world.SPAWN.z) < ENC.camp || Math.hypot(p.x, p.z) < ENC.camp) return null;
  for (const a of SPOTS.altars) if (Math.hypot(p.x - a.x, p.z - a.z) < ENC.altar) return null;
  const k = moodAt(DATA.corrupt, p.x, p.z), c = curseAt(DATA.corrupt, p.x, p.z);
  return { k, c, perM: c > 0 ? ENC.perM[1] + (ENC.perM[2] - ENC.perM[1]) * c : ENC.perM[0] + (ENC.perM[1] - ENC.perM[0]) * k };
}
function pickFight(p = player.pos) {
  const k = moodAt(DATA.corrupt, p.x, p.z), c = curseAt(DATA.corrupt, p.x, p.z), r = Math.random();
  if (c > ENC.toughDeep && r < ENC.tough) return 'tough';
  return Math.random() < ENC.mixed[0] + (ENC.mixed[1] - ENC.mixed[0]) * Math.max(k, c) ? 'mixed' : 'pair';
}
function encounterTick(dt) {
  if (ENC_OFF || E.open || S.talking || player.faint > 0 || S.waking > 0 || S.panelBusy) return;   // Experiment (panel): none during the panel's test
  const p = player;
  if (!p.ground || p.soar || p.dashT > 0 && !p.ground) return;
  if (world.h(p.pos.x, p.pos.z) < world.wlAt(p.pos.x, p.pos.z) - 0.9) return;            // swimming
  if (beasts && beasts.list.some(c => c.cursed && c.active && /chase|windup|attack/.test(c.state))) return;
  const step = p.speed * dt; if (step <= 0.01) return;
  E.walked += step;
  if (E.calm > 0) { E.calm -= step; return; }
  const w = wildAt(p.pos); if (!w) return;
  if (Math.random() < 1 - Math.exp(-w.perM * step)) startEncounter(pickFight());
}
// the transition: the screen closes to the night's violet from its edges in under a second (no flash), the world pauses
function startEncounter(fight) {
  if (E.open || !S.started) return;
  E.open = true; E.n++; E.fight = fight; E.before = { x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw, ax: ally.pos.x, az: ally.pos.z, t: S.t };
  E.log.push({ fight, at: [Math.round(player.pos.x), Math.round(player.pos.z)], walked: Math.round(E.walked) });
  input.x = input.y = 0; input.jump = false; input.keys = {}; stopMove(player.m); stopMove(ally.m);
  setTalk(false);
  MEADOW.startStagedFight({ fight });
}
function irisTo(closed, ms = 520) {
  const v = $('#iris'); v.classList.remove('gone');
  v.style.transitionDuration = ms + 'ms'; void v.offsetWidth;
  v.classList.toggle('closed', closed);
  return new Promise(r => setTimeout(r, ms + 30));
}
function arenaFrame() {
  if (E.frame) return E.frame;
  const el = $('#arenaSrc'); let html = JSON.parse(el.textContent); el.remove();       // read once; the text is let go
  // the arena reads its switches from its address; a frame made from text has none, so they are handed in here (build.mjs
  // makes the arena's one reading of them look at window.ARENA_Q first)
  const q = arenaLight() ? '?witches=light' : '';
  const pre = `<script>window.ARENA_Q=${JSON.stringify(q)};window.ARENA_IN_MEADOW=true;<\/script>`;
  html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + pre) : pre + html;
  const f = document.createElement('iframe'); f.id = 'arena'; f.title = 'The arena'; f.setAttribute('allow', 'autoplay');
  f.className = 'gone';
  addEventListener('message', (e) => {
    if (e.source !== f.contentWindow || !e.data) return;
    if (e.data.type === 'arena-ready') { E.ready = true; if (E.want) { arenaWeight(f); f.contentWindow.postMessage({ type: 'arena-start', fight: E.want, auto: E.auto }, '*'); E.want = null; } }
    if (e.data.type === 'arena-result') onArenaResult(e.data);
  });
  document.body.appendChild(f);
  f.srcdoc = html;
  E.frame = f; return f;
}
// Experiment (panel): the panel's Witches switch reaches the fights. The arena makes its witches afresh for every fight at
// window.ARENA_WEIGHT (its own fights.js), so the meadow sets that in the arena's frame just before each fight starts.
// Nothing under arena/ is changed. 'Hidden' has no meaning in a fight: the full witches are used.
function arenaLight() { return QS.get('witches') === 'light' || !!(PANEL && PANEL.sw.witches === 'light'); }
function arenaWeight(f) { try { f.contentWindow.ARENA_WEIGHT = arenaLight() ? 'light' : 'full'; E.weight = f.contentWindow.ARENA_WEIGHT; f.contentWindow.KORE_CLOTH = koreCloth() === 'old' ? 'old' : ''; E.cloth = koreCloth(); } catch (_) { } }      // Experiment (cloth): the fight's Kore wears the same cloth as the meadow's
async function openArena(info) {
  E.result = null;
  await irisTo(true);
  $('#game').classList.add('hide'); $('#hud').classList.add('gone'); $('#touch').classList.add('gone');
  const f = arenaFrame();
  f.classList.remove('gone'); f.classList.remove('on');
  E.openT = performance.now();
  if (E.ready) { arenaWeight(f); f.contentWindow.postMessage({ type: 'arena-start', fight: info.fight, auto: E.auto }, '*'); } else E.want = info.fight;
  // the frame shows itself when the fight's own screen is up (or after 25 s, whatever happens)
  const shown = () => { f.classList.add('on'); try { f.contentWindow.focus(); } catch (_) { } setTimeout(() => $('#iris').classList.add('gone'), 400); E.shownAfter = performance.now() - E.openT; };
  const poll = () => { if (!E.open) return; let up = false; try { up = !!f.contentDocument.querySelector('.coven-battle'); } catch (_) { up = true; } if (up || performance.now() - E.openT > 25000) shown(); else setTimeout(poll, 120); };
  poll();
}
async function onArenaResult(d) {
  if (!E.open) return;
  E.result = d.result; E.log[E.log.length - 1].result = d.result;
  const f = E.frame;
  $('#iris').classList.remove('gone'); $('#iris').classList.add('closed');
  f.classList.remove('on'); await new Promise(r => setTimeout(r, 320)); f.classList.add('gone');
  try { window.focus(); } catch (_) { }
  $('#game').classList.remove('hide'); $('#hud').classList.remove('gone'); if (TOUCH) $('#touch').classList.remove('gone');
  if (d.result === 'lost') { const sp = wakeNearest(); toast(`Overwhelmed in the fight. You wake at ${sp.name === 'the camp' ? 'the camp' : 'the lesser altar'}.`, 3600); }
  else toast(d.result === 'won' ? 'The beasties are calmed. The meadow is quiet a while.' : 'You slip away. The meadow is quiet a while.', 3000);
  E.calm = ENC.calm; E.open = false;
  E.after = { x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw, t: S.t };
  input.x = input.y = 0; input.jump = false; input.keys = {};
  MEADOW.resume();
  S.snap = true; frame(0); S.snap = false;          // one still frame drawn under the opening iris
  await irisTo(false, 480); $('#iris').classList.add('gone');
}

// ---------------------------------------------------------------- input
function bindInput() {
  const cv = renderer.domElement;
  addEventListener('keydown', e => {
    if (E.open) return;                // Experiment (step 3): the arena has the keys while it is open
    input.keys[e.code] = true;
    if (e.code === 'KeyF' && !e.repeat) cast(player);      // Experiment (step 3): Cure (Eleven Altars' cast key)
    if (e.code === 'KeyC' && !e.repeat) blade(player);     // Experiment (step 3): Blade (Eleven Altars' blade key)
    if (e.code === 'Space') { input.jump = true; e.preventDefault(); }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') dash(player);
    if (e.code === 'KeyQ') swap();
    if (e.code === 'KeyT') setTalk(!S.talking);
    if (e.code === 'Tab') { e.preventDefault(); $('#stats').classList.toggle('more'); }
  });
  addEventListener('keyup', e => { input.keys[e.code] = false; if (e.code === 'Space') input.jump = false; });
  let down = null;
  cv.addEventListener('mousedown', e => { if (document.pointerLockElement === cv && e.button === 0) { cast(player); return; } down = { x: e.clientX, y: e.clientY }; });   // Experiment (step 3): a click with the mouse held by the page is Cure (main.js)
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
  btn('#bCure', () => cast(player)); btn('#bBlade', () => blade(player));      // Experiment (step 3): the two new buttons
  $('#bTalk').addEventListener('click', () => setTalk(!S.talking));
  $('#bSwap').addEventListener('click', swap);
  $('#stats').addEventListener('click', () => { if (PANEL) PANEL.toggle(); else $('#stats').classList.toggle('more'); });   // Experiment (panel): the numbers open the test panel (Tab still shows the little extra line)
}
function swap() { if (S.talking || S.panelBusy) return; [player, ally] = [ally, player]; $('#bSwap').textContent = player.kind === 'io' ? 'Io' : 'Kore'; toast(player.kind === 'io' ? 'Io' : 'Kore', 1200); }
function look(dx, dy) { if (S.talking || S.panelBusy) return; S.camYaw -= dx * 0.0042; S.camPitch = Math.max(-0.35, Math.min(1.25, S.camPitch + dy * 0.0035)); }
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
  if (on === S.talking || (on && S.panelBusy)) return;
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
  if (w.cd.dash > 0 || S.talking || S.panelBusy) return;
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
  for (const k in w.cd) w.cd[k] = Math.max(0, w.cd[k] - dt);
  // Experiment (step 3): main.js's timers: unhurt a moment after a hit, her light coming back, the other witch's faint
  w.invT -= dt; w.hurtT -= dt; w.regenWait -= dt; w.comboT -= dt;
  if (w.faint > 0) { w.faint -= dt; w.m.root.visible = false;
    if (w === ally && w.faint <= 0) { w.light = 60; w.pos.copy(player.pos).add(V3(-2, 0, -2)); w.pos.y = world.h(w.pos.x, w.pos.z); w.ground = true; w.soar = false; w.m.root.visible = true; parts.burst(w.pos.clone().add(V3(0, 1, 0)), COL.kore, 40, 4, 0.4, 0.8); }
    return; }
  if (w.regenWait <= 0) w.light = Math.min(100, w.light + dt * 5);
  let v = want.clone();
  if (w.soar && !w.ground) {
    const tv = want.clone().multiplyScalar(15 / 7); if (tv.lengthSq() < 0.01) tv.copy(w.flyV || V3()).multiplyScalar(0.6);
    w.flyV = (w.flyV || V3()).lerp(tv, Math.min(1, dt * 1.6)); v = w.flyV.clone();
    if (Math.random() < dt * 40) parts.emit(w.pos.x + (Math.random() - 0.5) * 0.6, w.pos.y + 0.6 + Math.random(), w.pos.z + (Math.random() - 0.5) * 0.6, -v.x * 0.1, 0.2, -v.z * 0.1, w.kind === 'io' ? (Math.random() < 0.5 ? COL.ioB : COL.free) : (Math.random() < 0.5 ? COL.koreB : COL.kore), 0.35, 1.4, 0.4);
  }
  if (w.dashT > 0) { w.dashT -= dt; v = w.dashDir.clone().multiplyScalar(w.soar ? 26 : 19); if (w.soar) w.flyV = v.clone().multiplyScalar(0.8); }
  if (w.knock) { v.add(w.knock); w.knock.multiplyScalar(Math.exp(-dt * 6)); if (w.knock.length() < 0.2) w.knock = null; }   // Experiment (step 3): knocked back by a lunge (main.js)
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
  if (hs > 0.3 && w.m.cast <= 0.3) { const d = ((Math.atan2(v.x, v.z) - w.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; w.yaw += d * Math.min(1, dt * 12); }   // Experiment (step 3): she keeps facing what she cast at a moment (main.js)
  if (hs > 1.5 && w.m.cast <= 0.3 && w.m.coven.busy && !S.talking) stopMove(w.m);      // Experiment (step 3): a cure's or a strike's move stops when she runs on, so she never slides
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
  if (ally.faint > 0) { stepWitch(ally, dt, V3(), false); return; }      // Experiment (step 3): overwhelmed, she is gone a while (main.js)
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
  allyThink(dt);                         // Experiment (step 3): she helps cure (main.js's allyAI)
}
function holdTalk(dt) {   // while talking they stand still, facing each other, and keep talking
  for (const w of [player, ally]) { w.m.root.position.copy(w.pos); w.m.root.rotation.y = w.yaw; w.m.root.rotation.x = 0; animateWitch(w.m, dt, 0, false, S.t, AIR0); if ((w.talkT = (w.talkT || 0) + dt) > 0.5) { w.talkT = 0; talk(w.m, true); } }
  if (moveVec().lengthSq() > 0.04 || input.jump) setTalk(false);
}

// ---------------------------------------------------------------- Experiment (panel): what the test panel may do to the witches
// Coven's lighter level of both witches, made once when first asked for and kept, so switching back and forth is instant.
// The model is swapped in place: where she stands, her lamp, her veil's setting all carry over.
// Experiment (cloth): Kore's full model is kept twice once the panel asks for it, with the new cloth and with the old, so
// "Kore's cloth: New / Old" swaps her the same way. (Coven's lighter level has its own cloth and is not affected.)
function koreCloth() { if (!S.koreCloth) { const k = player.kind === 'kore' ? player : ally; S.koreCloth = k.m.coven.clothKind === 'old' ? 'old' : 'new'; } return S.koreCloth; }
const modelKey = (w, level) => level + (w.kind === 'kore' && level === 'full' && koreCloth() === 'old' ? '+oldcloth' : '');
function prepareLevel(level) {
  for (const w of [player, ally]) {
    w.models = w.models || { [(w.m.level || 'full') + (w.kind === 'kore' && (w.m.level || 'full') === 'full' && w.m.coven.clothKind === 'old' ? '+oldcloth' : '')]: w.m };
    const key = modelKey(w, level); if (!w.models[key]) w.models[key] = makeWitch(w.kind, level, w.kind === 'kore' && level === 'full' ? koreCloth() : undefined);
  }
}
function setKoreCloth(kind) { koreCloth(); kind = kind === 'old' ? 'old' : 'new'; if (S.koreCloth === kind) return; S.koreCloth = kind; setWitchLevel(S.witchLevel || 'full'); }
function setWitchLevel(level) {
  prepareLevel(level);
  for (const w of [player, ally]) {
    const old = w.m, m = w.models[modelKey(w, level)]; if (old === m) continue;
    stopMove(old); scene.remove(old.root); if (old.fx && old.fx.parent) old.fx.parent.remove(old.fx);
    scene.add(m.root);                                     // (Kore's spell lights come along by themselves: coven_chars.js)
    if (w.lamp) { old.root.remove(w.lamp); m.root.add(w.lamp); }
    m.root.position.copy(w.pos); m.root.rotation.y = w.yaw; m.shown = null; m.air = false;
    if (m.veil) setVeil(m, S.talking ? 0.5 : 0);
    w.m = m;
  }
  S.witchLevel = level;
}
// the test: she stands still where she is (on the ground), nothing can hurt her, no fight starts, and touches do nothing
function panelHold() {
  setTalk(false); input.x = input.y = 0; input.jump = false; input.keys = {};
  const keep = { camYaw: S.camYaw, camPitch: S.camPitch, camDist: S.camDist, w: [] };
  for (const w of [player, ally]) {
    if (!w.ground) { let g = Math.max(world.h(w.pos.x, w.pos.z), world.wlAt(w.pos.x, w.pos.z) - 0.9); const sf = solids.floor(w.pos.x, w.pos.y, w.pos.z, 0.15, 80); if (sf !== null) g = Math.max(g, sf); w.pos.y = g; w.ground = true; w.soar = false; w.vy = 0; w.flyV = null; }
    stopMove(w.m); w.invT = 1e9; w.knock = null; w.dashT = 0;
    keep.w.push({ w, pos: w.pos.clone(), yaw: w.yaw });
  }
  S.hold = true; S.panelBusy = true;
  return keep;
}
function panelRelease(keep) { S.hold = false; S.panelBusy = false; S.panelGlide = null; for (const k of keep.w) k.w.invT = 0; S.snap = true; }
// gliding: she rises to 12 m over the ground and glides at 9 m a second round a circle 24 m across from where she stood
// (about one turn every 17 seconds), in the game's own flying pose, Kore flying beside her as she does in play
function panelGlideStart() {
  const p = player, a0 = 0, r = 24;
  S.panelGlide = { cx: p.pos.x - Math.sin(a0) * r, cz: p.pos.z - Math.cos(a0) * r, r, h: 12, speed: 9, ang: a0, y: p.pos.y };
  S.hold = false;
}
function panelGlideStop(keep) {
  S.panelGlide = null;
  for (const k of keep.w) { const w = k.w; w.pos.copy(k.pos); w.yaw = k.yaw; w.ground = true; w.soar = false; w.vy = 0; w.flyV = null; w.dashT = 0; w.m.root.position.copy(w.pos); w.m.root.rotation.set(0, w.yaw, 0); }
  S.camYaw = keep.camYaw; S.camPitch = keep.camPitch; S.camDist = keep.camDist; S.flyCam = 0; S.snap = true; S.hold = true;      // the flying camera's wider view is put back at once too
}
function panelGlide(dt) {
  const G = S.panelGlide, p = player;
  G.ang += dt * G.speed / G.r;
  const x = G.cx + Math.sin(G.ang) * G.r, z = G.cz + Math.cos(G.ang) * G.r;
  const want = Math.max(world.h(x, z), world.wlAt(x, z)) + G.h; G.y += (want - G.y) * Math.min(1, dt * 1.2);
  const yaw = Math.atan2(Math.cos(G.ang), -Math.sin(G.ang));
  p.pos.set(x, G.y, z); p.yaw = yaw; p.soar = true; p.ground = false; p.vy = -1; p.speed = G.speed; p.flyV = V3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(G.speed);
  p.m.root.position.copy(p.pos); p.m.root.rotation.set(0, yaw, 0);
  animateWitch(p.m, dt, 0, true, S.t, { glide: true, vy: -1, speed: G.speed, dash: false, dive: false, low: G.y - want + G.h });
  S.camYaw += ((((yaw - S.camYaw) + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 2);       // the camera follows behind her
  allyStep(dt);
}

// ---------------------------------------------------------------- loop
const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), wsph = new THREE.Sphere();
let fpsT0 = performance.now(), fpsN = 0, fps = 0, lastCam = V3(1e9, 0, 0), lastYaw = 99;
function loop() { requestAnimationFrame(loop); clock.update(); frame(Math.min(0.05, clock.getDelta())); }
// Experiment (panel): the frame is timed in parts for the test panel (PANEL.mark: milliseconds). Only the clock is read.
const NOW = () => performance.now();
function frame(dt) {
  if (S.paused) return;               // Experiment: paused (step 3's staged fight): nothing moves or draws
  const T0 = PANEL ? PANEL.begin() : 0; let t1 = T0;
  S.t += dt; S.frame++; U.uTime.value = S.t; CLOCK.value += dt;
  if (S.talking) holdTalk(dt);
  else if (S.panelGlide) panelGlide(dt);          // Experiment (panel): the test's slow gliding circle
  else if (!S.hold) { stepWitch(player, dt, player.faint > 0 ? V3() : moveVec().multiplyScalar(7), player.faint <= 0 && (input.jump || input.keys.Space)); allyStep(dt); }
  else { for (const w of [player, ally]) { w.m.root.position.copy(w.pos); w.m.root.rotation.y = w.yaw; animateWitch(w.m, dt, 0, !w.ground, S.t, AIR0); } }
  if (PANEL) { const t = NOW(); PANEL.mark('witches', t - t1); t1 = t; }
  windFx(dt);
  gustTick();     // Experiment (step 4): a gust rolling across the meadow, when one is sent
  if (!(PANEL && PANEL.off('sparks'))) parts.update(dt);
  if (PANEL) { const t = NOW(); PANEL.mark('sparks', t - t1); t1 = t; }
  mood.update(player.pos.x, player.pos.z, dt);
  if (PANEL) PANEL.afterMood();       // Experiment (panel): haze off, plain sky, the veil switch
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
  if (PANEL) { const t = NOW(); PANEL.mark('camera', t - t1); t1 = t; }
  pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pm);
  // Experiment: a witch is drawn only when the camera can see her (MEASURE-SCENE.md: both were always drawn, 1.3 million)
  for (const w of [player, ally]) { wsph.center.set(w.pos.x, w.pos.y + 1, w.pos.z); wsph.radius = 2.4; showWitch(w.m, !S.hideWitches && w.faint <= 0 && !(PANEL && PANEL.hidden(w)) && (S.allWitches || frustum.intersectsSphere(wsph))); }
  { const t = PANEL ? NOW() : 0; world.updateTiles(camera, frustum); if (PANEL) { const t2 = NOW(); PANEL.mark('ground', t2 - t); t1 = t2; } }
  if (camera.position.distanceTo(lastCam) > 1.2 || Math.abs(S.camYaw - lastYaw) > 0.03 || S.frame % 20 === 0 || S.snap) { world.updateKinds(camera, frustum); lastCam.copy(camera.position); lastYaw = S.camYaw; }
  if (PANEL) { const t = NOW(); PANEL.mark('plants', t - t1); t1 = t; }
  marks.update(dt, camera.position, player.pos);
  for (const a of altars) {             // an altar's star runs gold when the witches come to it
    const d = Math.hypot(player.pos.x - a.x, player.pos.z - a.z);
    if (d < 3.2 && !a.near) { a.near = true; a.model.rest(); toast('A lesser altar. Its star runs gold.', 2400); } else if (d > 6) a.near = false;
    a.model.update(dt, S.t);
  }
  // Experiment (step 3): the creatures (main.js's ctx, cut to the meadow): a lunge that lands takes her light
  if (PANEL) t1 = NOW();
  if (beasts && !(PANEL && PANEL.off('deer'))) beasts.update(dt, S.t, { camera, player: { pos: player.pos, speed: player.speed, light: player.light, asTarget: player.target }, maxCreatures: Q.terrainSeg < 1000 ? 4 : 8,
    targets: () => [player.faint > 0 ? null : player.target, ally.faint > 0 ? null : ally.target].filter(Boolean), taint: (t, dmg, c) => { if (t.witch) taint(t.witch, dmg, { x: c.x, z: c.z }); } });
  if (PANEL) { const t = NOW(); PANEL.mark('deer', t - t1); t1 = t; }
  bolts.update(dt, () => spellTargets(), onHit, (x, z) => world.h(x, z));
  if (PANEL) { const t = NOW(); PANEL.mark('sparks', t - t1); t1 = t; }
  if (S.waking > 0 && (S.waking -= dt) <= 0) wakeNearest();
  fightUI();
  encounterTick(dt);
  renderer.info.reset();
  const TD0 = PANEL ? NOW() : 0;
  if (!S.noDraw) { if (PANEL) PANEL.draw(); else composer.render(); } else S.skipped = (S.skipped || 0) + 1;     // Experiment (step 3): S.noDraw lets a test walk her far without drawing every step. Experiment (panel): PANEL.draw is composer.render, or straight to the screen if its switch says so
  if (PANEL) PANEL.end(TD0, NOW());
  S.drawn = (S.drawn || 0) + (S.noDraw ? 0 : 1);
  // frames a second by the clock on the wall (Experiment: a test that steps the game by hand reads its real, slow rate)
  fpsN++; { const now = performance.now(); if (now - fpsT0 > 500) { fps = fpsN * 1000 / (now - fpsT0); fpsT0 = now; fpsN = 0; } }
  if (S.frame % 6 === 0 && !S.noDraw) hud();
}
// the wind, seen: streaks of pale air and leaves blowing past the witches, back into the meadow (play.js)
// Experiment (step 4): one wind. MEADOW.gust() sends a band of stronger wind across the meadow along the wind's own
// direction, starting 150 m upwind of the witch you play and passing 150 m beyond her at 25 m/s (about 12 s); grass,
// flowers and every tree lean further as it passes. ?gust=demo sends one every 20 seconds. Normal wind is unchanged.
const GUST = { t0: -1e9, from: 0, speed: 25, len: 300, width: 30, demo: QS.get('gust') === 'demo', next: 6 };
function sendGust(strength = 1) {
  const d = U.uWind.value, L = Math.hypot(d.x, d.y), along = (player.pos.x * d.x + player.pos.z * d.y) / L;
  GUST.t0 = S.t; GUST.from = along - 150; U.uGust.value.set(GUST.from, GUST.width, strength, 0);
}
function gustTick() {
  if (GUST.demo && S.t > GUST.next) { sendGust(); GUST.next = S.t + 20; }
  const k = (S.t - GUST.t0) * GUST.speed;
  if (k > GUST.len) { U.uGust.value.z = 0; return; }
  U.uGust.value.x = GUST.from + k;
}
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
  onStagedFight: (info) => openArena(info),       // Experiment (step 3): the arena opens over the paused world
  encounter: (fight) => startEncounter(FIGHT_OK[fight] ? fight : pickFight()),   // for the tests: one at once
  get E() { return E; },
  startStagedFight(info = {}) {
    MEADOW.pause();
    const at = { x: player.pos.x, z: player.pos.z, who: player.kind, blight: moodAt(DATA.corrupt, player.pos.x, player.pos.z) };
    if (MEADOW.onStagedFight) MEADOW.onStagedFight({ ...info, at }); else { toast('A staged fight would open here (step 3).', 2400); setTimeout(() => MEADOW.resume(), 2600); }
  },
  creatures: () => beasts,
  gust: (strength = 1) => sendGust(strength),   // Experiment (step 4): send a gust across the meadow (for tests and ?gust=demo)
};
window.__M = () => ({ S, world, player, ally, camera, renderer, scene, input, U, mood, marks, altars, solids, frame, setTalk, swap, Q, DATA, SPOTS, beasts, composer, thinGrass, PANEL, setWitchLevel,
  hud, bolts, cast, blade, taint, wakeNearest, E, ENC, wildAt, pickFight, startEncounter, moveName, loop: () => requestAnimationFrame(loop),
  park(x, z, yaw, pitch = 0.22, who = player) { who.pos.set(x, world.h(x, z), z); who.vy = 0; who.ground = true; who.soar = false; who.yaw = yaw; S.camYaw = yaw; S.camPitch = pitch; } });
