// The ice blocks' material (wall kit piece `iceblock`): the bake's own material (baked.js: the valley's moon and sky
// light, fog, the curse's colouring, the baked maps) with a faint glint of moonlight on bare ice and a little sky
// light along its edges, kept off the snow (the bake's moss mask is the snow there). Subtle on purpose: wet glacier
// ice, not glass. Falls back to the plain baked material if baked.js's lighting line ever changes.
//   material(kind) { return icePieceMaterial(this, kind); }   (in wallkit.js PIECES.iceblock)
import * as THREE from 'three';
import { bakedPieceMaterial } from './baked.js';

const LIT = 'vec3 col=c*(hemi(n)*2.2*(0.3+0.7*ao)+MOON*lit*1.5*mix(0.45,1.,ao));';
const SHINE = `
        { vec3 V=normalize(uCam-vW); float sp=pow(max(dot(reflect(-uMoonDir,n),V),0.),40.); float fr=pow(1.-max(dot(n,V),0.),4.);
          col+=(MOON*sp*0.3*ao+hemi(n)*fr*0.12*ao)*(1.-moss); } // the ice's glint (ice_material.js)`;
const CACHE = new WeakMap();
export function icePieceMaterial(P, kind) {
  const base = bakedPieceMaterial(P, kind); if (!base) return null;
  let m = CACHE.get(base); if (m) return m;
  if (!base.fragmentShader.includes(LIT)) return base;
  m = new THREE.ShaderMaterial({ uniforms: base.uniforms, defines: { ...base.defines }, vertexShader: base.vertexShader, fragmentShader: base.fragmentShader.replace(LIT, LIT + SHINE) });
  m.userData = { ...base.userData }; CACHE.set(base, m);
  return m;
}
