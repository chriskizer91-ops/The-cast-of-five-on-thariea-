// The test meadow's witches: Coven of the Moon Faire's Io and Kore at full detail, walking in Eleven Altars' world.
// Experiment: copied from experiments/coven-in-eleven-altars/source/coven_chars.js (Dec 6) and cut down for the meadow:
//   - always full detail (Chris, Dec 7: "I think we should use the full size model"); Eleven Altars' faceted witches are
//     not loaded at all (Chris, Dec 7: the faceted witches are out)
//   - Io wears the 58 cm hat with no shadow (experiments/veil-and-brim/io-brim/source/io_brim.js, unchanged)
//   - Kore wears the face veil (experiments/veil-and-brim/kore-veil/source/kore_face_veil.js, unchanged): closed while
//     walking, half see-through in Talk (setVeil)
//   - no spell bar (fighting is a later step)
// Coven's files run as they are, from copies, through the same small r128 -> r187 bridge as experiment 1.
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
import SRC_VEIL from '/home/claude/work/meadow/coven/kore_face_veil.js';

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

function makeCoven(kind) {
  const t0 = performance.now();
  let C, phased;
  if (kind === 'io') { C = window.makeMoonIo({ weight: 'full', practice: false }); phased = false; }
  else { C = window.MF_WITCHES.jester.raw('full'); phased = true; }
  const model = phased ? C : C.model;
  const croot = C.root;
  // Experiment: the two approved add-ons, put on right after she is made and before the bridge (as their reports say)
  let brim = null, veil = null;
  if (kind === 'io') brim = window.IO_BRIM.attach(C.model);
  else { veil = window.addKoreFaceVeil(C, { camera: CAM }); veil.sheer = 0; }
  const root = new THREE.Group(); root.name = kind + '-coven';
  const body = new THREE.Group(); body.name = 'turn'; root.add(body); body.add(croot);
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
    phase: 0, cast: 0, kind, tris: Math.round(tris), coven: C, model, phased, body, fx, brim, veil, ms: Math.round(performance.now() - t0),
    wb: 0, rb: 0, cphase: 0, air: false, castYaw: 0, shown: true,
  };
  if (model.camera !== undefined) model.camera = CAM;
  bridgeMats(croot); if (fx) bridgeMats(fx);
  made.push(w);
  return w;
}
export function makeWitch(kind) { return makeCoven(kind); }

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
// shown or not (drawn only when the camera can see her: Experiment, the cheap win from MEASURE-SCENE.md)
export function showWitch(w, on) {
  if (w.shown === on) return; w.shown = on; w.root.visible = on; if (w.fx) w.fx.visible = on;
}

// ---------------------------------------------------------------- moving her each frame (as experiment 1)
const STEP = { walk: 1.3 / 0.131, run: 3.0 / 0.292 };       // Kore's steps, radians a second (Coven's walkers.js)
export function animateWitch(w, dt, speed, airborne, t) {
  const C = w.coven, busy = !!C.busy;
  if (w.model.camera !== undefined && CAM && w.model.camera !== CAM) w.model.camera = CAM;
  const walking = speed > 0.15 && !airborne && !busy, running = speed > 3.6;
  if (airborne && !w.air && !busy) { if (w.phased) { if (C.hasAction && C.hasAction('jump')) C.play('jump', true); } else C.stance = 'hover'; }
  if (!airborne && w.air && !w.phased) C.stance = null;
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
