// A check only: does io_brim.js work on three.js r187 through the same bridge the Eleven Altars experiment uses?
// The bridge below is copied from experiments/coven-in-eleven-altars/source/coven_chars.js (the lines that matter).
import * as THREE from 'three';
const T = Object.assign({}, THREE, { sRGBEncoding: 3001, LinearEncoding: 3000 });
if (!Object.getOwnPropertyDescriptor(THREE.Texture.prototype, 'encoding')) {
  Object.defineProperty(THREE.Texture.prototype, 'encoding', {
    get() { return this.colorSpace === THREE.SRGBColorSpace ? 3001 : 3000; },
    set(v) { this.colorSpace = v === 3001 ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace; },
  });
}
window.THREE = T; window.THREE_REV = THREE.REVISION;
const BASE_OBC = THREE.Material.prototype.onBeforeCompile;
window.bridgeMats = function (root) {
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
};
