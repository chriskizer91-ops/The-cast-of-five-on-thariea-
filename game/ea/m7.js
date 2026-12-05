// Loads Chris's Aethermoor M7 creatures (baked, skinned, painted) for the Moonwood.
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import DATA from './m7data.js';

const SH = {};
async function unzip(text) {
  const bytes = Uint8Array.from(atob(text), c => c.charCodeAt(0));
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
function decode(meta, bin) {
  const n = meta.vertices, S = meta.stride, D = MeshoptDecoder;
  const vb = new Uint8Array(n * S); D.decodeVertexBuffer(vb, n, S, bin.subarray(0, meta.vbytes));
  const ib = new Uint32Array(meta.indices); D.decodeIndexBuffer(new Uint8Array(ib.buffer), meta.indices, 4, bin.subarray(meta.vbytes, meta.vbytes + meta.ibytes));
  const dv = new DataView(vb.buffer), pos = new Float32Array(n * 3), nrm = new Int8Array(n * 3), tan = new Int8Array(n * 4), uv = new Uint16Array(n * 2), ji = new Uint8Array(n * 4), jw = new Uint8Array(n * 4);
  const lo = meta.lo, hi = meta.hi;
  for (let i = 0; i < n; i++) {
    const o = i * S;
    for (let a = 0; a < 3; a++) pos[i * 3 + a] = lo[a] + dv.getUint16(o + a * 2, true) / 65535 * (hi[a] - lo[a]);
    for (let a = 0; a < 3; a++) nrm[i * 3 + a] = dv.getInt8(o + 8 + a);
    for (let a = 0; a < 4; a++) tan[i * 4 + a] = dv.getInt8(o + 12 + a);
    for (let a = 0; a < 2; a++) uv[i * 2 + a] = dv.getUint16(o + 16 + a * 2, true);
    for (let a = 0; a < 4; a++) { ji[i * 4 + a] = vb[o + 20 + a]; jw[i * 4 + a] = vb[o + 24 + a]; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3, true));
  g.setAttribute('tangent', new THREE.BufferAttribute(tan, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(ji, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(jw, 4, true));
  g.setIndex(new THREE.BufferAttribute(ib, 1)); g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
const loader = new THREE.TextureLoader();
function tex(url, srgb) { const t = loader.load(url); t.flipY = false; t.anisotropy = 4; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t; }

export async function loadM7() {
  await MeshoptDecoder.ready;
  for (const [k, d] of Object.entries(DATA)) {
    const geo = decode(d.meta, await unzip(d.text));
    const P = d.tex, mk = (cursed) => {
      const m = new THREE.MeshStandardMaterial({
        map: tex(P.color, true), normalMap: tex(P.normal, false), aoMap: P.ao ? tex(P.ao, false) : P.orm ? tex(P.orm, false) : null,
        emissiveMap: P.emit ? tex(P.emit, true) : null, emissive: new THREE.Color(P.emit ? (cursed ? '#ff40e0' : '#ffd890') : (cursed ? '#40104a' : '#000')),
        emissiveIntensity: cursed ? 2.0 : 1.2, roughness: 0.8, metalness: 0, side: THREE.DoubleSide,
        color: new THREE.Color(cursed ? '#b48ad0' : '#ffe2c4').multiplyScalar(cursed ? 1.6 : 3.2),
      });
      if (P.orm) { m.roughnessMap = m.aoMap; m.roughness = 1; }
      // soft moon rim so they read at night (and a violet rim while cursed)
      const rim = new THREE.Color(cursed ? '#c040ff' : '#c8b8a0');
      m.onBeforeCompile = s => {
        s.uniforms.uRim = { value: rim };
        s.fragmentShader = 'uniform vec3 uRim;\n' + s.fragmentShader.replace('#include <opaque_fragment>',
          'outgoingLight += uRim * pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.4) * 0.9;\n#include <opaque_fragment>');
      };
      m.customProgramCacheKey = () => 'm7rim' + (cursed ? 1 : 0);
      return m;
    };
    SH[k] = { meta: d.meta, geo, cursed: mk(true), free: mk(false), height: geo.boundingBox.max.y };
  }
  return SH;
}

export function makeM7(key, scale = 1) {
  const sh = SH[key], meta = sh.meta, bones = {}, list = [];
  for (const b of meta.bones) { const bone = new THREE.Bone(); bone.name = b.name; bones[b.name] = bone; list.push(bone); }
  for (const b of meta.bones) {
    const bone = bones[b.name], h = new THREE.Vector3(...b.head);
    if (b.parent) { bone.position.copy(h.clone().sub(new THREE.Vector3(...meta.bones.find(x => x.name === b.parent).head))); bones[b.parent].add(bone); }
    else bone.position.copy(h);
  }
  const mesh = new THREE.SkinnedMesh(sh.geo, sh.cursed);
  for (const b of meta.bones) if (!b.parent) mesh.add(bones[b.name]);
  mesh.bind(new THREE.Skeleton(list)); mesh.frustumCulled = false;
  for (const b of list) { b.userData.p0 = b.position.clone(); b.userData.r0 = b.rotation.clone(); }
  mesh.scale.setScalar(scale);
  return { mesh, bones, sh };
}
