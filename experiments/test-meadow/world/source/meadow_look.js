// The meadow's look: Coven of the Moon Faire's dusk over most of the meadow, Eleven Altars' own vivid night as you near
// the corrupted patch, and Eleven Altars' own corruption inside it.
//
// Two things change, both smoothly:
//   1. Colours, spot by spot (vivAt in the shaders): ground, grass, flowers, trees, rocks and mushrooms are Coven's natural
//      colours far from the patch and Eleven Altars' own colours from about 150 m out to its edge (CORRUPT.blend).
//      Inside the patch Eleven Altars' own curse takes over (its curseAt: dark ground, magenta veins, purple plants).
//   2. Light, sky and haze, by where the witch you play stands (mood): Coven's dusk (a lighter lavender haze, a soft
//      white-blue light, few stars) out in the meadow, Eleven Altars' deep violet night with its star band near the patch.
//
// The shader changes are made to copies of Eleven Altars' world.js while bundling (build.mjs, PATCHES below): each one is
// found exactly once or the build stops. The colours are numbers at the top here, so they are easy to change.
import * as THREE from 'three';
import { MOODS } from './meadow_patches.mjs';
export { MOODS };

// ---------------------------------------------------------------- the uniforms and the mood each frame
const v3 = (a) => new THREE.Vector3(...a), lerp3 = (out, a, b, t) => out.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function addUniforms(U, corrupt) {
  Object.assign(U, {
    uCorr: { value: new THREE.Vector4(corrupt.x, corrupt.z, corrupt.r, corrupt.blend) },
    uHemiLo: { value: v3(MOODS.coven.hemiLo) }, uHemiHi: { value: v3(MOODS.coven.hemiHi) }, uMoonC: { value: v3(MOODS.coven.moon) }, uMood: { value: 0 },
    // Experiment (step 4): one wind (meadow_patches.mjs): today's direction and strength, no gust
    uWind: { value: new THREE.Vector4(1, 0.35, 1, 0) }, uGust: { value: new THREE.Vector4(-1e4, 30, 0, 0) },
  });
}
// the mood at a spot, as the shaders' vivAt sees it but without the wobble: 0 Coven, 1 Eleven Altars
export function moodAt(corrupt, x, z) { const d = Math.hypot(x - corrupt.x, z - corrupt.z) - corrupt.r; return 1 - sst(0, corrupt.blend, d); }
export function curseAt(corrupt, x, z) { const d = Math.hypot(x - corrupt.x, z - corrupt.z) - corrupt.r; return 1 - sst(-80, 6, d); }

export class Mood {
  constructor({ U, scene, hemi, moon, bloom, renderer, Q, corrupt }) { Object.assign(this, { U, scene, hemi, moon, bloom, renderer, Q, corrupt }); this.k = -1; this.c1 = new THREE.Color(); this.c2 = new THREE.Color(); this.tmp = new THREE.Vector3(); this.force = null; }
  // k: 0 Coven, 1 Eleven Altars (eased so walking toward the patch shifts it smoothly)
  update(x, z, dt) {
    const want = this.force !== null ? this.force : moodAt(this.corrupt, x, z);
    this.k = this.k < 0 ? want : this.k + (want - this.k) * Math.min(1, dt * 1.5);
    this.apply(this.k);
  }
  apply(k) {
    const A = MOODS.coven, B = MOODS.ea, U = this.U;
    lerp3(U.uHemiLo.value, A.hemiLo, B.hemiLo, k); lerp3(U.uHemiHi.value, A.hemiHi, B.hemiHi, k); lerp3(U.uMoonC.value, A.moon, B.moon, k); U.uMood.value = k;
    lerp3(this.tmp, A.fog, B.fog, k); U.uFogColor.value.setRGB(this.tmp.x, this.tmp.y, this.tmp.z, THREE.LinearSRGBColorSpace);
    U.uFogDensity.value = this.Q.fog * (A.fogK + (B.fogK - A.fogK) * k);
    if (this.scene.fog) { this.scene.fog.color.copy(U.uFogColor.value); this.scene.fog.density = U.uFogDensity.value * 0.9; }
    this.hemi.color.lerpColors(this.c1.set(A.sceneHemi[0]), this.c2.set(B.sceneHemi[0]), k);
    this.hemi.groundColor.lerpColors(this.c1.set(A.sceneHemi[1]), this.c2.set(B.sceneHemi[1]), k);
    this.hemi.intensity = A.sceneHemi[2] + (B.sceneHemi[2] - A.sceneHemi[2]) * k;
    this.moon.color.lerpColors(this.c1.set(A.sceneMoon[0]), this.c2.set(B.sceneMoon[0]), k);
    this.moon.intensity = A.sceneMoon[1] + (B.sceneMoon[1] - A.sceneMoon[1]) * k;
    if (this.bloom) this.bloom.strength = A.bloom + (B.bloom - A.bloom) * k;
    this.renderer.toneMappingExposure = A.exposure + (B.exposure - A.exposure) * k;
  }
}
