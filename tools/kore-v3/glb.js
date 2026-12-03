// GLB writer for Kore v3: one skinned mesh, one unlit textured material (the tone is in the picture, not from the lamps),
// a named bone hierarchy (rest pose = the A-pose as drawn). Positions in model units (1 = 842 turnaround px), feet at y = 0, facing +z.
//   mesh: { pos: Float32Array (xyz), uv: Float32Array, joints: Uint8Array (4 per vertex), weights: Float32Array (4 per vertex), index: Uint32Array }
//   bones: [{ n, p (parent name or null), at: [x, y, z] in model units }]
export function writeGLB({ mesh, bones, image, mime = 'image/jpeg', name = 'Kore', extras = {}, meshName = 'Kore' }) {
  const chunks = []; let off = 0; const views = [], accessors = [];
  const pad4 = n => (n + 3) & ~3;
  const view = (arr, target) => { const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength), len = pad4(bytes.length), b = new Uint8Array(len); b.set(bytes); chunks.push(b); const v = { buffer: 0, byteOffset: off, byteLength: bytes.length }; if (target) v.target = target; off += len; views.push(v); return views.length - 1; };
  const acc = (arr, type, ct, count, o = {}) => { accessors.push({ bufferView: view(arr, o.target), componentType: ct, count, type, ...o.extra }); return accessors.length - 1; };
  const nV = mesh.pos.length / 3, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < nV * 3; i++) { const k = i % 3; mn[k] = Math.min(mn[k], mesh.pos[i]); mx[k] = Math.max(mx[k], mesh.pos[i]); }
  // texture coordinates as normalised 16-bit numbers (allowed by glTF 2.0 core)
  const uv16 = new Uint16Array(nV * 2); for (let i = 0; i < nV * 2; i++) uv16[i] = Math.round(Math.min(1, Math.max(0, mesh.uv[i])) * 65535);
  // weights as normalised bytes that add up to exactly 255
  const w8 = new Uint8Array(nV * 4); for (let i = 0; i < nV; i++) { let s = 0, big = 0; for (let k = 0; k < 4; k++) { const q = Math.round(mesh.weights[i * 4 + k] * 255); w8[i * 4 + k] = q; s += q; if (q > w8[i * 4 + big]) big = k; } w8[i * 4 + big] += 255 - s; }
  const attributes = {
    POSITION: acc(mesh.pos, 'VEC3', 5126, nV, { target: 34962, extra: { min: mn, max: mx } }),
    TEXCOORD_0: acc(uv16, 'VEC2', 5123, nV, { target: 34962, extra: { normalized: true } }),
    JOINTS_0: acc(mesh.joints, 'VEC4', 5121, nV, { target: 34962 }),
    WEIGHTS_0: acc(w8, 'VEC4', 5121, nV, { target: 34962, extra: { normalized: true } }),
  };
  const big = nV > 65535, ind = big ? new Uint32Array(mesh.index) : new Uint16Array(mesh.index);
  const indices = acc(ind, 'SCALAR', big ? 5125 : 5123, ind.length, { target: 34963 });
  // nodes: 0 = the character root; then the bones; then the skinned mesh
  const nodes = [{ name, children: [] }], idx = new Map();
  bones.forEach((b, i) => idx.set(b.n, i + 1));
  bones.forEach(b => { const par = b.p ? bones.find(q => q.n === b.p) : null; const t = par ? b.at.map((v, k) => v - par.at[k]) : b.at; const n = { name: b.n }; if (t.some(v => Math.abs(v) > 1e-9)) n.translation = t; nodes.push(n); });
  bones.forEach(b => { const me = idx.get(b.n); if (b.p) { const pn = nodes[idx.get(b.p)]; (pn.children = pn.children || []).push(me); } else nodes[0].children.push(me); });
  const ibm = new Float32Array(bones.length * 16); bones.forEach((b, i) => { ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -b.at[0], -b.at[1], -b.at[2], 1], i * 16); });
  const ibmAcc = acc(ibm, 'MAT4', 5126, bones.length);
  nodes.push({ name: meshName, mesh: 0, skin: 0 }); nodes[0].children.push(nodes.length - 1);
  const imgView = view(image);
  const json = {
    asset: { version: '2.0', generator: 'tools/kore-v3 (faceted, baked, skinned)' }, extensionsUsed: ['KHR_materials_unlit'],
    scene: 0, scenes: [{ name, nodes: [0], extras }], nodes,
    meshes: [{ name: meshName, primitives: [{ attributes, indices, material: 0, mode: 4 }] }],
    skins: [{ name: name + 'Rig', joints: bones.map(b => idx.get(b.n)), inverseBindMatrices: ibmAcc, skeleton: idx.get(bones[0].n) }],
    materials: [{ name: 'KorePainted', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 1 }, extensions: { KHR_materials_unlit: {} }, doubleSided: false }],
    textures: [{ sampler: 0, source: 0 }], samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
    images: [{ bufferView: imgView, mimeType: mime }], accessors, bufferViews: views, buffers: [{ byteLength: off }],
  };
  const js = new TextEncoder().encode(JSON.stringify(json)), jl = pad4(js.length), total = 12 + 8 + jl + 8 + off;
  const out = new Uint8Array(total), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, jl, true); dv.setUint32(16, 0x4E4F534A, true); out.set(js, 20); for (let i = js.length; i < jl; i++) out[20 + i] = 0x20;
  let o = 20 + jl; dv.setUint32(o, off, true); dv.setUint32(o + 4, 0x004E4942, true); o += 8;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}
