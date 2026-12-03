// Minimal GLB writer for a rigid bone rig: every bone is a named node; each bone's merged meshes become one glTF mesh
// with one primitive per material. No normals are written, so any glTF viewer shows flat facets (the spec says
// flat normals when NORMAL is missing). Positions are scaled from turnaround pixels to model units on the way out.
// Per-vertex ambient occlusion goes in COLOR_0. One shared atlas texture (JPEG or PNG bytes).
import * as THREE from 'three';

export function writeGLB(root, { image, normalImage = null, mime = 'image/jpeg', materials, scale = 1, extras = {} }) {
  const chunks = []; let off = 0;
  const views = [], accessors = [], nodes = [], meshes = [];
  const pad4 = n => (n + 3) & ~3;
  function view(arr, target) {
    const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength), len = pad4(bytes.length), b = new Uint8Array(len); b.set(bytes);
    chunks.push(b); const v = { buffer: 0, byteOffset: off, byteLength: bytes.length }; if (target) v.target = target; off += len; views.push(v); return views.length - 1;
  }
  function acc(arr, type, compType, count, o = {}) {
    const a = { bufferView: view(arr, o.target), componentType: compType, count, type, ...o.extra }; accessors.push(a); return accessors.length - 1;
  }
  const matIndex = new Map(), mats = [];
  for (const [k, m] of Object.entries(materials)) { matIndex.set(k, mats.length); mats.push({ name: k, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: m.metal ?? 0, roughnessFactor: m.rough ?? 0.8 }, doubleSided: true, ...(normalImage ? { normalTexture: { index: 1 } } : {}) }); }
  function addNode(o) {
    const n = { name: o.name || 'node' };
    const p = o.position; if (p.x || p.y || p.z) n.translation = [p.x * scale, p.y * scale, p.z * scale];
    const q = o.quaternion; if (Math.abs(q.w - 1) > 1e-7) n.rotation = [q.x, q.y, q.z, q.w];
    const prims = [];
    for (const c of o.children) if (c.isMesh) {
      const g = c.geometry, P = g.attributes.position.array, nV = g.attributes.position.count;
      const pos = new Float32Array(nV * 3), mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (let i = 0; i < nV * 3; i++) { const v = P[i] * scale; pos[i] = v; const k = i % 3; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; }
      const at = { POSITION: acc(pos, 'VEC3', 5126, nV, { target: 34962, extra: { min: mn, max: mx } }) };
      at.TEXCOORD_0 = acc(new Float32Array(g.attributes.uv.array), 'VEC2', 5126, nV, { target: 34962 });
      if (g.attributes.color) { const C = g.attributes.color.array, col = new Uint8Array(nV * 4); for (let i = 0; i < nV; i++) { for (let k = 0; k < 3; k++) col[i * 4 + k] = Math.round(255 * Math.min(1, Math.max(0, C[i * 3 + k]))); col[i * 4 + 3] = 255; } at.COLOR_0 = acc(col, 'VEC4', 5121, nV, { target: 34962, extra: { normalized: true } }); }
      const I = g.index.array, big = nV > 65535, ind = big ? new Uint32Array(I) : new Uint16Array(I);
      prims.push({ attributes: at, indices: acc(ind, 'SCALAR', big ? 5125 : 5123, I.length, { target: 34963 }), material: matIndex.get(c.userData.key) ?? 0, mode: 4 });
    }
    if (prims.length) { meshes.push({ name: n.name, primitives: prims }); n.mesh = meshes.length - 1; }
    nodes.push(n); const me = nodes.length - 1;
    const kids = o.children.filter(c => !c.isMesh).map(addNode); if (kids.length) n.children = kids;
    return me;
  }
  const rootIdx = addNode(root);
  const imgView = view(image), nView = normalImage ? view(normalImage) : -1;
  const json = {
    asset: { version: '2.0', generator: 'tools/kore-model (faceted rig writer)' }, scene: 0, scenes: [{ name: root.name, nodes: [rootIdx], extras }],
    nodes, meshes, materials: mats, accessors, bufferViews: views,
    images: [{ bufferView: imgView, mimeType: mime }, ...(normalImage ? [{ bufferView: nView, mimeType: mime }] : [])],
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }], textures: [{ sampler: 0, source: 0 }, ...(normalImage ? [{ sampler: 0, source: 1 }] : [])],
    buffers: [{ byteLength: off }],
  };
  const js = new TextEncoder().encode(JSON.stringify(json)), jl = pad4(js.length), total = 12 + 8 + jl + 8 + off;
  const out = new Uint8Array(total), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, jl, true); dv.setUint32(16, 0x4E4F534A, true); out.set(js, 20); for (let i = js.length; i < jl; i++) out[20 + i] = 0x20;
  let o = 20 + jl; dv.setUint32(o, off, true); dv.setUint32(o + 4, 0x004E4942, true); o += 8;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}
