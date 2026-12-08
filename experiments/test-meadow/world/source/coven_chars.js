// The test meadow's witches: Coven of the Moon Faire's Io and Kore at full detail, walking in Eleven Altars' world.
// Experiment: copied from experiments/coven-in-eleven-altars/source/coven_chars.js (Dec 6) and cut down for the meadow:
//   - always full detail (Chris, Dec 7: "I think we should use the full size model"); Eleven Altars' faceted witches are
//     not loaded at all (Chris, Dec 7: the faceted witches are out)
//   - Io wears the 58 cm hat with no shadow (experiments/veil-and-brim/io-brim/source/io_brim.js, unchanged)
//   - Kore wears the face veil: closed while walking, half see-through in Talk (setVeil). Dec 7: this folder's own
//     kore_face_veil.js (the veil-and-brim file plus the fix that keeps it over her face when she moves)
//   - no spell bar (fighting is a later step)
// Coven's files run as they are, from copies, through the same small r128 -> r187 bridge as experiment 1.
// Experiment (glide, Dec 7): a flying posture for gliding (Chris: "make them in a more like organic flying posture").
//   Each witch gets one new held pose, 'air' (added to copies of her files at build time: glide_patches.mjs). It slides
//   between a light upright "rising" pose and the flying pose; this file tips her whole body forward about her waist,
//   banks her into turns, bobs her, and tells her cloth which way the air is going. `?glide=old` keeps the old hover.
import * as THREE from 'three';
import SRC_MESHOPT from '/home/claude/work/meadow/coven/meshopt_simplifier.js';
import SRC_PALETTE from '/home/claude/work/meadow/coven/palette.js';
import SRC_IO_TEX from '/home/claude/work/meadow/coven/io_tex.js';
import SRC_IO from '/home/claude/work/meadow/coven/io_plus.js';
import SRC_J_TEX from '/home/claude/work/meadow/coven/jester_tex.js';
import SRC_J from '/home/claude/work/meadow/coven/jester_kit.js';
import SRC_J_LOD from '/home/claude/work/meadow/coven/lod.js';
import SRC_LEVELS from '/home/claude/work/meadow/coven/witch_levels.js';
import SRC_MOON_IO from '/home/claude/work/meadow/coven/moon-io.js';
import SRC_BRIM from '/home/claude/work/meadow/coven/io_brim.js';
import SRC_VEIL from './kore_face_veil.js';      // Experiment (Dec 7): the veil that stays over her face when she moves (this folder's own copy; see the note at its top)

// ---------------------------------------------------------------- the r128 -> r187 bridge (as experiment 1)
{
  const T = Object.assign({}, THREE, { sRGBEncoding: 3001, LinearEncoding: 3000 });
  if (!Object.getOwnPropertyDescriptor(THREE.Texture.prototype, 'encoding')) {
    Object.defineProperty(THREE.Texture.prototype, 'encoding', {
      get() { return this.colorSpace === THREE.SRGBColorSpace ? 3001 : 3000; },
      set(v) { this.colorSpace = v === 3001 ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace; },
    });
  }
  window.THREE = T;
  const run = (0, eval);
  for (const s of [SRC_MESHOPT, SRC_PALETTE, SRC_IO_TEX, SRC_IO, SRC_J_TEX, SRC_J, SRC_J_LOD, SRC_LEVELS, SRC_MOON_IO, SRC_BRIM, SRC_VEIL]) run(s);
}
const BASE_OBC = THREE.Material.prototype.onBeforeCompile;
function bridgeMats(root) {
  if (!root) return;
  root.traverse((o) => {
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) {
      if (!m || m.__cv || m.isShaderMaterial || m.isRawShaderMaterial) continue;
      m.__cv = true;
      const ob = m.onBeforeCompile;
      if (typeof ob !== 'function' || ob === BASE_OBC) continue;
      m.onBeforeCompile = function (sh, r) {
        ob.call(this, sh, r);
        sh.fragmentShader = '#define mapTexelToLinear(x) (x)\n' + sh.fragmentShader.replace(/\bvUv\b/g, 'vMapUv');
      };
      m.needsUpdate = true;
    }
  });
}

let CAM = null;
export function setCamera(c) { CAM = c; for (const w of made) { if (w.model.camera !== undefined) w.model.camera = c; if (w.veil) w.veil.camera = c; } }
function findBone(root, name) { let b = null; root.traverse((o) => { if (!b && o.isBone && o.name === name) b = o; }); return b; }
export const made = [];

// ---------------------------------------------------------------- Experiment (glide): the numbers of the flying posture
const DEG = Math.PI / 180, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const GLIDE = {
  old: new URLSearchParams(location.search).get('glide') === 'old',     // ?glide=old: the hover as it was
  pivot: 1.0,                 // she tips about a point this high (her waist), so her head goes forward and her feet go back
  tiltStill: 38 * DEG,        // how far forward she tips when gliding with no forward speed (floating down)
  tilt: 60 * DEG,             // ... at running speed and faster
  tiltDash: 9 * DEG,          // a little more while dashing in the air
  tiltDive: 8 * DEG,          // ... and while dropping fast after a Moonleap (jump let go)
  tiltRise: 5 * DEG, tiltFall: 16 * DEG,   // going up (jump, updraft, Moonleap) she is nearly upright; plain falling a little forward
  inRate: 4.2, outRate: 6.0,  // how fast she goes into and out of the flying pose (about 0.6 s in, 0.45 s out to nine tenths)
  bankPer: 0.34, bankMax: 30 * DEG,   // roll into a turn: radians of roll for each radian a second she turns, and the most
  flareLow: 0.1, flareHigh: 0.9,   // coming down, she starts to swing upright 0.9 m above the ground and is nearly upright at 0.1 m
  bob: 0.035, bobRate: 1.25,  // the breathing bob: metres up and down, and how fast
  windBack: 7.0, windUp: 3.2, // Kore's cloth: the air pushing her veils back and up while she flies (added to what her motion does)
};

function makeCoven(kind, level = 'full', cloth) {      // Experiment (cloth): cloth 'old' or 'new' for Kore's fabric (the panel's choice); not given: as the page address says (?korecloth=old), else new        // Experiment (panel): level 'light' (Coven's own next-lighter level) for the test panel; 'full' as before
  const t0 = performance.now();
  let C, phased;
  if (kind === 'io') { C = window.makeMoonIo({ weight: level, practice: false }); phased = false; }
  else { const was = window.KORE_CLOTH; if (cloth) window.KORE_CLOTH = cloth === 'old' ? 'old' : 'new'; try { C = window.MF_WITCHES.jester.raw(level); } finally { window.KORE_CLOTH = was; } phased = true; }      // Experiment (cloth): her model reads window.KORE_CLOTH as it is made
  const model = phased ? C : C.model;
  const croot = C.root;
  // Experiment: the two approved add-ons, put on right after she is made and before the bridge (as their reports say)
  let brim = null, veil = null;
  if (kind === 'io') brim = window.IO_BRIM.attach(C.model);
  else { veil = window.addKoreFaceVeil(C, { camera: CAM, fix: new URLSearchParams(location.search).get('veil') !== 'old' }); veil.sheer = 0; }   // Experiment: ?veil=old gives the veil as it was (for comparison)
  const root = new THREE.Group(); root.name = kind + '-coven';
  const body = new THREE.Group(); body.name = 'turn'; root.add(body);
  // Experiment (glide): a group between her turn and her model that tips her about her waist (1 m up), not her feet
  const tilt = new THREE.Group(); tilt.name = 'tilt'; tilt.rotation.order = 'ZXY'; body.add(tilt); tilt.add(croot);
  if (!GLIDE.old) { tilt.position.y = GLIDE.pivot; croot.position.y -= GLIDE.pivot; }
  const fx = model.fx || (C.model && C.model.spellFx && C.model.spellFx.group) || null;
  if (phased && model.fx) {
    root.addEventListener('added', () => { const p = root.parent; if (p && model.fx.parent !== p) p.add(model.fx); if (model.reset) model.reset(); });
  }
  croot.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
  const R = (n) => findBone(croot, n);
  const dummy = (n) => { const g = new THREE.Group(); g.name = n; return g; };
  const handL = R('handL'), handR = R('handR'), head = R('head');
  const mk = (bone) => { const o = new THREE.Object3D(); (bone || croot).add(o); return o; };
  const arms = [{ sh: dummy('sh0'), el: dummy('el0'), hand: mk(handR) }, { sh: dummy('sh1'), el: dummy('el1'), hand: mk(handL) }];
  const legs = [{ hp: dummy('hp0'), kn: dummy('kn0') }, { hp: dummy('hp1'), kn: dummy('kn1') }];
  let tris = 0; croot.traverse((o) => { if (o.isMesh && o.geometry) { const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  const w = {
    root, hips: dummy('hips'), torso: dummy('torso'), head: head || dummy('head'), arms, legs, skirt: dummy('skirt'), cloak: dummy('cloak'),
    phase: 0, cast: 0, kind, level, tris: Math.round(tris), coven: C, model, phased, body, fx, brim, veil, ms: Math.round(performance.now() - t0),
    wb: 0, rb: 0, cphase: 0, air: false, castYaw: 0, shown: true,
    tilt, flyP: model.fly || null, fly: 0, airK: 0, bank: 0, yawRate: 0, yawWas: null, spK: 0, dashK: 0, diveK: 0, upK: 0,   // Experiment (glide)
  };
  if (model.camera !== undefined) model.camera = CAM;
  bridgeMats(croot); if (fx) bridgeMats(fx);
  made.push(w);
  return w;
}
export function makeWitch(kind, level, cloth) { return makeCoven(kind, level, cloth); }

// Kore's veil: 0 closed (walking: "you can barely see her face"), 0.5 half see-through (talking: "something like 50% opacity")
export function setVeil(w, sheer) { if (w && w.veil) w.veil.sheer = sheer; }
// her own talking move, if she has one (Kore: 'talk'; Io's battle face has none, so her model's own is tried)
export function talk(w, on) {
  const C = w.coven;
  if (!on) { if (C.busy && C.action === 'talk' && C.stop) C.stop(); return; }
  if (C.busy) return;
  let ok = false;
  try { ok = C.play('talk', true) !== false; } catch (_) { ok = false; }
  if (!ok && C.model && C.model.play) { try { C.model.play('talk', true); } catch (_) { } }
}
// Experiment (step 3, Dec 8): one of her own moves, played at once (for a cure or a blade strike), and stopped again.
// Coven's moves are long (1.5 to 3.4 s); the meadow stops them when she runs off (stopMove), so she never slides.
export function playMove(w, name) {
  const C = w.coven; if (w.air) return false;
  try { if (w.phased) { if (C.hasAction && !C.hasAction(name)) return false; return C.play(name, true) !== false; } return C.play(name, true) !== false; } catch (_) { return false; }
}
export function stopMove(w) {
  const C = w.coven; if (!C.busy) return;
  try { if (w.phased) { if (C.stop) C.stop(); } else if (C.reset) C.reset(); } catch (_) { }
}
export function moveName(w) { const C = w.coven; return C.busy ? (C.actionName || C.action || '?') : ''; }
// shown or not (drawn only when the camera can see her: Experiment, the cheap win from MEASURE-SCENE.md)
export function showWitch(w, on) {
  if (w.shown === on) return; w.shown = on; w.root.visible = on; if (w.fx) w.fx.visible = on;
}

// ---------------------------------------------------------------- moving her each frame (as experiment 1)
const STEP = { walk: 1.3 / 0.131, run: 3.0 / 0.292 };       // Kore's steps, radians a second (Coven's walkers.js)
export function animateWitch(w, dt, speed, airborne, t, air) {
  const C = w.coven, busy = !!C.busy, flying = !GLIDE.old && !!air && !!w.flyP;   // Experiment (glide): air = { glide, vy, speed, dash, dive }
  if (w.model.camera !== undefined && CAM && w.model.camera !== CAM) w.model.camera = CAM;
  const walking = speed > 0.15 && !airborne && !busy, running = speed > 3.6;
  if (flying) flightPose(w, dt, airborne, air, t);
  else {
    if (airborne && !w.air && !busy) { if (w.phased) { if (C.hasAction && C.hasAction('jump')) C.play('jump', true); } else C.stance = 'hover'; }
    if (!airborne && w.air && !w.phased) C.stance = null;
  }
  w.air = airborne;
  const want = 0;
  w.castYaw += (want - w.castYaw) * Math.min(1, dt * 8);
  w.body.rotation.y = w.castYaw + (w.phased && C.spin ? C.spin : 0);
  if (w.phased) {
    const k = Math.min(1, dt * 7);
    w.wb += ((walking ? 1 : 0) - w.wb) * k; w.rb += ((walking && running ? 1 : 0) - w.rb) * k;
    if (w.wb > 0.01) w.cphase += dt * (STEP.walk + (STEP.run - STEP.walk) * w.rb);
    C.animate(w.cphase, w.wb, t, dt, w.rb * w.wb);
  } else {
    C.walkRun = running;
    C.animate(0, walking ? 1 : 0, t, dt);
  }
  if ((w.bridgeT = (w.bridgeT || 0) + dt) > 1) { w.bridgeT = 0; bridgeMats(w.coven.root); if (w.fx) bridgeMats(w.fx); }
  w.cast = Math.max(0, w.cast - dt * 2.2);
}

// ---------------------------------------------------------------- Experiment (glide): the flying posture, each frame
// air.glide: she is flying forward (jump held while falling, or soaring after a Moonleap or an updraft and no longer going up fast).
// Otherwise in the air she holds the lighter upright pose (going up, or plain falling).
const _fw = new THREE.Vector3();
function flightPose(w, dt, airborne, air, t) {
  const C = w.coven, F = w.flyP, ph = w.kind === 'io' ? 0 : 1.7;
  // her held pose 'air' goes on when she leaves the ground and off when she lands (her own files slide it in and out)
  if (airborne && !w.air) { if (w.phased) { if (C.busy && C.stop) C.stop(); C.setStance('air'); } else C.stance = 'air'; }
  if (!airborne && w.air) { if (w.phased) C.setStance(''); else C.stance = null; }
  if (airborne && w.phased && C.stance !== 'air' && !C.busy) C.setStance('air');
  // the flare: in the last 0.9 m above the ground, coming down, she swings back toward upright so she lands on her feet (air.low: metres above the ground, if the host knows)
  const flare = air.low == null || !(air.vy < 0) ? 1 : ease((air.low - GLIDE.flareLow) / (GLIDE.flareHigh - GLIDE.flareLow));
  const gl = airborne && air.glide ? flare : 0, k1 = (r) => Math.min(1, dt * r);
  w.fly += (gl - w.fly) * k1(gl > w.fly ? GLIDE.inRate : GLIDE.outRate); if (w.fly < 0.0005 && !gl) w.fly = 0;
  w.airK += ((airborne ? 1 : 0) - w.airK) * k1(airborne ? 6 : 7);
  const k = ease(w.fly);
  // how fast she is going forward, whether she is dashing or diving, and whether she is going up or down
  w.spK += (ease(((air.speed || 0) - 0.5) / 6.5) - w.spK) * k1(3);
  w.dashK += ((air.dash ? 1 : 0) - w.dashK) * k1(air.dash ? 14 : 3.5);
  w.diveK += ((air.dive ? 1 : 0) - w.diveK) * k1(3);
  w.upK += (clamp((air.vy || 0) / 8, -1, 1) - w.upK) * k1(5);
  // the bank: from how fast she is turning
  const yaw = w.root.rotation.y; let dy = w.yawWas == null ? 0 : yaw - w.yawWas; dy = ((dy + Math.PI * 3) % (Math.PI * 2)) - Math.PI; w.yawWas = yaw;
  const rate = dt > 0 ? clamp(dy / dt, -4, 4) : 0; w.yawRate += (rate - w.yawRate) * k1(5);
  w.bank += (clamp(-w.yawRate * GLIDE.bankPer, -GLIDE.bankMax, GLIDE.bankMax) - w.bank) * k1(4);
  // her whole body: tipped forward, rolled into the turn, a slow bob and sway so she is never frozen
  const up = Math.max(0, w.upK), down = Math.max(0, -w.upK);
  const flyTilt = GLIDE.tiltStill + (GLIDE.tilt - GLIDE.tiltStill) * w.spK + GLIDE.tiltDash * w.dashK + GLIDE.tiltDive * w.diveK;
  const airTilt = GLIDE.tiltRise * up + GLIDE.tiltFall * down;
  const sway = Math.sin(t * 0.83 + ph), bob = Math.sin(t * GLIDE.bobRate + ph * 1.3);
  const pitch = w.airK * (airTilt * (1 - k) + (flyTilt + 0.022 * sway) * k), roll = w.bank * k + 0.02 * Math.sin(t * 0.61 + ph * 2) * k;
  w.pitch = (w.pitch || 0) + (pitch - (w.pitch || 0)) * k1(12);       // one more easing on the tip itself, so nothing snaps
  w.tilt.rotation.set(w.pitch, 0, roll, 'ZXY');
  w.tilt.position.y = GLIDE.pivot + GLIDE.bob * bob * k * w.airK;
  // tell her own pose how far into the flying pose she is, and the small things that go with it
  F.k = k; F.bank = w.bank * k; F.speed = w.spK; F.dash = w.dashK; F.dive = w.diveK; F.up = w.upK; F.t = t;
  // Kore's cloth is blown in the world: the air comes from ahead and below, more the faster she goes
  if (w.phased && C.wind) {
    _fw.set(Math.sin(yaw), 0, Math.cos(yaw));
    const back = GLIDE.windBack * k * (0.35 + 0.65 * w.spK + 0.5 * w.dashK), lift = GLIDE.windUp * k + 2.2 * down * (1 - k) * w.airK;
    C.wind.set(-_fw.x * back, lift, -_fw.z * back);
  }
}
