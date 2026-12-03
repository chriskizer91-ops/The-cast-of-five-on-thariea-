// The studio page: builds Kore in the browser, paints the atlas, bakes ambient occlusion, writes the GLB,
// and renders proof pictures (from the built scene or from a GLB loaded back through three.js' own GLTFLoader).
import * as THREE from 'three';
import { GLTFLoader } from '../../lib/three/jsm/loaders/GLTFLoader.js';
import { buildKore, MATERIALS } from './kore.js';
import { writeGLB } from './glb.js';

const PX = 842, BY0 = 858;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const FLOAT_BLEND = !!renderer.getContext().getExtension('EXT_float_blend'); renderer.getContext().getExtension('EXT_color_buffer_float');
let K = null, glbScene = null, atlasCanvas = null, normalCanvas = null, HI = null;

function paintAtlas(A) {
  const c = document.createElement('canvas'); c.width = c.height = A.S; A.paint(c.getContext('2d')); return c;
}
function makeMats(tex) {
  const m = {};
  for (const [k, v] of Object.entries(MATERIALS)) m[k] = new THREE.MeshStandardMaterial({ map: tex, roughness: v.rough, metalness: v.metal, flatShading: true, side: THREE.DoubleSide, vertexColors: true });
  return m;
}
// ---------------------------------------------------------------- ambient occlusion per vertex (GPU, many directions)
async function bakeAO(root, meshes, NDIR = 160, opts = {}) {
  root.updateMatrixWorld(true);
  let nV = 0; for (const m of meshes) nV += m.geometry.attributes.position.count;
  const AW = 1024, AH = Math.ceil(nV / AW), P = new Float32Array(nV * 3), Nn = new Float32Array(nV * 3), ix = new Float32Array(nV);
  { let o = 0; const v = new THREE.Vector3(), nm = new THREE.Matrix3();
    for (const m of meshes) { m.geometry.computeVertexNormals(); const p = m.geometry.attributes.position, n = m.geometry.attributes.normal; nm.getNormalMatrix(m.matrixWorld);
      for (let i = 0; i < p.count; i++, o++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); P.set([v.x, v.y, v.z], o * 3); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); Nn.set([v.x, v.y, v.z], o * 3); ix[o] = o; } } }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(P, 3)); pg.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); pg.setAttribute('idx', new THREE.BufferAttribute(ix, 1));
  const DS = 2048, rtD = new THREE.WebGLRenderTarget(DS, DS, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
  const rtA = new THREE.WebGLRenderTarget(AW, AH, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const mD = new THREE.ShaderMaterial({ uniforms: { uL: { value: new THREE.Matrix4() }, uD: { value: new THREE.Vector3() } }, side: THREE.DoubleSide,
    vertexShader: `uniform mat4 uL; uniform vec3 uD; varying float vd; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vd = dot(w.xyz, uD); gl_Position = uL * w; }`,
    fragmentShader: `varying float vd; void main(){ gl_FragColor = vec4(vd, 0.0, 0.0, 1.0); }` });
  const OFF = opts.off ?? 2.2, BIAS = opts.bias ?? 1.6;
  const mA = new THREE.ShaderMaterial({ uniforms: { uL: { value: new THREE.Matrix4() }, uD: { value: new THREE.Vector3() }, tD: { value: rtD.texture }, uA: { value: new THREE.Vector2(AW, AH) }, uW: { value: 1 }, uT: { value: 1 / DS } },
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false,
    vertexShader: `uniform mat4 uL; uniform vec3 uD; uniform vec2 uA; attribute float idx; varying vec3 vL; varying float vd; varying float vndl;
      void main(){ vec3 p = position + normal * ${OFF.toFixed(2)}; vec4 l = uL * vec4(p, 1.0); vL = l.xyz * 0.5 + 0.5; vd = dot(p, uD); vndl = max(0.0, dot(normal, uD));
        float x = mod(idx, uA.x), y = floor(idx / uA.x); gl_Position = vec4((vec2(x, y) + 0.5) / uA * 2.0 - 1.0, 0.0, 1.0); gl_PointSize = 1.0; }`,
    fragmentShader: `uniform sampler2D tD; uniform float uW, uT; varying vec3 vL; varying float vd; varying float vndl;
      void main(){ float vis = 0.0; for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i / 2) - 0.5, mod(float(i), 2.0) - 0.5) * uT * 1.5; vec4 d = texture2D(tD, vL.xy + o); vis += (d.a < 0.5 || vd >= d.r - ${BIAS.toFixed(2)}) ? 0.25 : 0.0; }
        gl_FragColor = vec4(vis * vndl * uW, vndl * uW, 0.0, 1.0); }` });
  const pts = new THREE.Points(pg, mA); pts.frustumCulled = false; const sP = new THREE.Scene(); sP.add(pts);
  const sM = new THREE.Scene(); const old = root.parent; sM.add(root); sM.overrideMaterial = mD;
  const cam = new THREE.Camera();
  renderer.setRenderTarget(rtA); renderer.setClearColor(0x000000, 0); renderer.clear();
  const oCam = new THREE.OrthographicCamera(-560, 560, 560, -560, 1, 4000), C = new THREE.Vector3(0, 450, 0), d = new THREE.Vector3(), Lm = new THREE.Matrix4();
  renderer.autoClear = false;
  for (let i = 0; i < NDIR; i++) {
    const y = 1 - 2 * (i + 0.5) / NDIR, r = Math.sqrt(1 - y * y), a = i * 2.399963; d.set(Math.cos(a) * r, y, Math.sin(a) * r);
    oCam.position.copy(C).addScaledVector(d, 1500); oCam.up.set(0, Math.abs(d.y) > 0.95 ? 0 : 1, Math.abs(d.y) > 0.95 ? 1 : 0); oCam.lookAt(C); oCam.updateMatrixWorld(true); oCam.updateProjectionMatrix();
    Lm.multiplyMatrices(oCam.projectionMatrix, oCam.matrixWorldInverse);
    mD.uniforms.uL.value.copy(Lm); mD.uniforms.uD.value.copy(d); mA.uniforms.uL.value.copy(Lm); mA.uniforms.uD.value.copy(d);
    mA.uniforms.uW.value = 0.35 + 0.65 * (0.5 + 0.5 * d.y); // sky counts for more than the ground
    renderer.setRenderTarget(rtD); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sM, oCam);
    renderer.setRenderTarget(rtA); renderer.render(sP, cam);
    if (i % 16 === 0) await new Promise(r => setTimeout(r, 0));
  }
  renderer.autoClear = true; renderer.setRenderTarget(null);
  const ap = new Float32Array(AW * AH * 4); renderer.readRenderTargetPixels(rtA, 0, 0, AW, AH, ap);
  sM.overrideMaterial = null; if (old) old.add(root);
  let o = 0, sum = 0;
  for (const m of meshes) {
    const n = m.geometry.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++, o++) {
      const v = ap[o * 4 + 1] > 1e-4 ? ap[o * 4] / ap[o * 4 + 1] : 1, ao = Math.min(1, Math.max(0, v)), s = 0.2 + 0.8 * Math.pow(ao, 1.6); sum += ao;
      col[i * 3] = s; col[i * 3 + 1] = s; col[i * 3 + 2] = s;
    }
    m.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  rtD.dispose(); rtA.dispose();
  return sum / nV;
}

// ---------------------------------------------------------------- baking the detailed model onto the game model
// Both models come out of the same code with the same UV layout (the detailed one just has every gap between
// stations split, and more segments around). So the detailed surface at a given spot of the atlas IS the
// matching spot of the game surface: render the detailed model into atlas space to get its small facets'
// directions, then render the game model into atlas space and write those directions in each game triangle's
// own frame (the frame three.js builds for a flat-shaded triangle from its UVs). Out comes a tangent-space
// normal map in glTF's convention; each detailed facet also gets a slight tone of its own, painted into the colour.
const RIGHT = /^(horn|hornTip|upperArm|lowerArm|hand|upperLeg|lowerLeg|boot)R_/;
function faceGeo(meshes, lo) {
  let nT = 0; for (const m of meshes) nT += m.geometry.index.count / 3;
  const P = new Float32Array(nT * 9), UV = new Float32Array(nT * 6), A = new Float32Array(nT * 9), B = lo ? new Float32Array(nT * 9) : new Float32Array(nT * 3), C = lo ? new Float32Array(nT * 9) : null, MI = new Float32Array(nT * 3), HH = new Float32Array(nT * 3);
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3(), gu = new THREE.Vector3(), gv = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
  let t = 0, seed = 12345;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (const m of meshes) {
    m.updateWorldMatrix(true, false);
    const g = m.geometry, pos = g.attributes.position, uv = g.attributes.uv.array, I = g.index.array, mir = RIGHT.test(m.name) ? -1 : 1;
    for (let f = 0; f < I.length; f += 3) {
      for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(pos, I[f + k]).applyMatrix4(m.matrixWorld);
      e1.subVectors(v[1], v[0]); e2.subVectors(v[2], v[0]); n.crossVectors(e1, e2); const D = n.length(); if (D < 1e-6) continue; n.divideScalar(D);
      const u0 = uv[I[f] * 2], w0 = uv[I[f] * 2 + 1], du1 = uv[I[f + 1] * 2] - u0, dv1 = uv[I[f + 1] * 2 + 1] - w0, du2 = uv[I[f + 2] * 2] - u0, dv2 = uv[I[f + 2] * 2 + 1] - w0;
      if (Math.abs(du1 * dv2 - du2 * dv1) < 1e-12) continue; // a flat-colour swatch: nothing to bake
      for (let k = 0; k < 3; k++) { const o = (t * 3 + k); P.set([v[k].x, v[k].y, v[k].z], o * 3); UV[o * 2] = uv[I[f + k] * 2]; UV[o * 2 + 1] = uv[I[f + k] * 2 + 1]; MI[o] = mir; }
      if (lo) {
        t1.crossVectors(e2, n); t2.crossVectors(n, e1);
        gu.copy(t1).multiplyScalar(du1).addScaledVector(t2, du2).divideScalar(D); gv.copy(t1).multiplyScalar(dv1).addScaledVector(t2, dv2).divideScalar(D);
        const sc = 1 / Math.max(gu.length(), gv.length()); gu.multiplyScalar(sc); gv.multiplyScalar(sc);
        const h = rnd(); for (let k = 0; k < 3; k++) { const o = t * 3 + k; A.set([gu.x, gu.y, gu.z], o * 3); B.set([gv.x, gv.y, gv.z], o * 3); C.set([n.x, n.y, n.z], o * 3); HH[o] = h; }
      } else {
        const h = rnd(); for (let k = 0; k < 3; k++) { const o = t * 3 + k; A.set([n.x, n.y, n.z], o * 3); B[o] = h; }
      }
      t++;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P.subarray(0, t * 9), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(UV.subarray(0, t * 6), 2)); geo.setAttribute('mir', new THREE.BufferAttribute(MI.subarray(0, t * 3), 1));
  if (lo) { geo.setAttribute('h', new THREE.BufferAttribute(HH.subarray(0, t * 3), 1)); geo.setAttribute('gu', new THREE.BufferAttribute(A.subarray(0, t * 9), 3)); geo.setAttribute('gv', new THREE.BufferAttribute(B.subarray(0, t * 9), 3)); geo.setAttribute('nl', new THREE.BufferAttribute(C.subarray(0, t * 9), 3)); }
  else { geo.setAttribute('fn', new THREE.BufferAttribute(A.subarray(0, t * 9), 3)); geo.setAttribute('h', new THREE.BufferAttribute(B.subarray(0, t * 3), 1)); }
  return { geo, tris: t };
}
// the outer side of a two-sided cloth wins where both sides share the same spot of the atlas
const OUTER = `float outerDepth(vec3 p, vec3 n){ vec2 r = normalize(vec2(p.x, p.z - 12.0) + 1e-4); return 0.5 - 0.45 * dot(n.xz, r) - 0.05 * n.y; }`;
async function bakeMaps(lo, hi, S, atlasCv, o = {}) {
  const GUARD = o.guard ?? 16, TONE = o.tone ?? 0.2;
  const H = faceGeo(hi.meshes, false), L = faceGeo(lo.meshes, true);
  const rtOpt = { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true };
  const rtN = new THREE.WebGLRenderTarget(S, S, rtOpt), rtP = new THREE.WebGLRenderTarget(S, S, rtOpt);
  const mH = new THREE.ShaderMaterial({ uniforms: { uMode: { value: 0 } }, side: THREE.DoubleSide, depthTest: true, depthWrite: true,
    vertexShader: `attribute vec3 fn; attribute float h; attribute float mir; varying vec3 vN; varying vec3 vP; varying float vH; ${OUTER}
      void main(){ vec3 p = position, n = fn; p.x *= mir; n.x *= mir; vN = n; vP = p; vH = h; gl_Position = vec4(uv * 2.0 - 1.0, outerDepth(position, fn) * 2.0 - 1.0, 1.0); }`,
    fragmentShader: `uniform int uMode; varying vec3 vN; varying vec3 vP; varying float vH; void main(){ gl_FragColor = uMode == 0 ? vec4(normalize(vN), 1.0) : vec4(vP, vH); }` });
  const sc = new THREE.Scene(), mesh = new THREE.Mesh(H.geo, mH); mesh.frustumCulled = false; sc.add(mesh); const cam = new THREE.Camera();
  for (const [rt, mode] of [[rtN, 0], [rtP, 1]]) { mH.uniforms.uMode.value = mode; renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam); }
  const rtO = new THREE.WebGLRenderTarget(S, S, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
  const mL = new THREE.ShaderMaterial({ uniforms: { tN: { value: rtN.texture }, tP: { value: rtP.texture } }, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 gu; attribute vec3 gv; attribute vec3 nl; attribute float mir; attribute float h; varying vec3 vU; varying vec3 vV; varying vec3 vNl; varying vec3 vC; varying float vM; varying vec2 vUv; varying float vH; ${OUTER}
      void main(){ vH = h; vU = gu; vV = gv; vNl = nl; vM = mir; vC = vec3(position.x * mir, position.yz); vUv = uv; gl_Position = vec4(uv * 2.0 - 1.0, outerDepth(position, nl) * 2.0 - 1.0, 1.0); }`,
    fragmentShader: `uniform sampler2D tN; uniform sampler2D tP; varying vec3 vU; varying vec3 vV; varying vec3 vNl; varying vec3 vC; varying float vM; varying vec2 vUv; varying float vH;
      void main(){ vec4 nh = texture2D(tN, vUv), ph = texture2D(tP, vUv);
        if (nh.a < 0.5 || distance(ph.xyz, vC) > ${GUARD.toFixed(1)}) discard;
        vec3 N = normalize(nh.xyz); N.x *= vM; if (dot(N, vNl) < 0.0) N = -N;
        vec3 c = normalize(inverse(mat3(vU, vV, normalize(vNl))) * N); if (c.z < 0.05) { c.z = 0.05; c = normalize(c); }
        float tone = clamp(0.5 + 0.5 * (0.7 * (2.0 * vH - 1.0) + 0.3 * (2.0 * ph.a - 1.0)), 0.0, 1.0);
        gl_FragColor = vec4(c.x * 0.5 + 0.5, -c.y * 0.5 + 0.5, c.z * 0.5 + 0.5, 0.2 + 0.8 * tone); }` });
  const sc2 = new THREE.Scene(), mesh2 = new THREE.Mesh(L.geo, mL); mesh2.frustumCulled = false; sc2.add(mesh2);
  renderer.setRenderTarget(rtO); renderer.setClearColor(new THREE.Color(0.5, 0.5, 1.0), 0); renderer.clear(); renderer.render(sc2, cam);
  const px = new Uint8Array(S * S * 4); renderer.readRenderTargetPixels(rtO, 0, 0, S, S, px); renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 1);
  [rtN, rtP, rtO].forEach(r => r.dispose()); H.geo.dispose(); L.geo.dispose();
  // normal map image + facet tones painted into the colour
  const nCv = document.createElement('canvas'); nCv.width = nCv.height = S; const nx = nCv.getContext('2d'), nd = nx.createImageData(S, S);
  const ax = atlasCv.getContext('2d'), ad = ax.getImageData(0, 0, S, S); let cov = 0, tilt = 0;
  for (let i = 0; i < S * S; i++) {
    const a = px[i * 4 + 3];
    if (a === 0) { nd.data[i * 4] = 128; nd.data[i * 4 + 1] = 128; nd.data[i * 4 + 2] = 255; nd.data[i * 4 + 3] = 255; continue; }
    nd.data[i * 4] = px[i * 4]; nd.data[i * 4 + 1] = px[i * 4 + 1]; nd.data[i * 4 + 2] = px[i * 4 + 2]; nd.data[i * 4 + 3] = 255; cov++; tilt += Math.acos(Math.min(1, px[i * 4 + 2] / 127.5 - 1));
    const hh = (a / 255 - 0.2) / 0.8, f = 1 + TONE * (2 * hh - 1);
    for (let k = 0; k < 3; k++) ad.data[i * 4 + k] = Math.max(0, Math.min(255, Math.round(ad.data[i * 4 + k] * f)));
  }
  nx.putImageData(nd, 0, 0); ax.putImageData(ad, 0, 0);
  return { normalCanvas: nCv, coverage: +(cov / (S * S)).toFixed(3), meanTiltDeg: +(tilt / Math.max(1, cov) * 180 / Math.PI).toFixed(1), hiBaked: H.tris, loBaked: L.tris };
}
function whiteColors(meshes) { for (const m of meshes) { const n = m.geometry.attributes.position.count; m.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); } }

window.build = async (opt = {}) => {
  const t0 = performance.now();
  let hiTris = null, bake = null;
  if (opt.bake) { HI = buildKore({ ...opt, hi: opt.hi || { f: 2, k: 2.6, jn: 0.3 } }); hiTris = HI.tris; }
  K = buildKore({ ...opt, hi: null }); window.K = K;
  if (HI && (HI.atlas.charts.length !== K.atlas.charts.length || HI.atlas.charts.some((c, i) => c.x !== K.atlas.charts[i].x || c.y !== K.atlas.charts[i].y || c.w !== K.atlas.charts[i].w))) throw new Error('the two detail levels do not share one atlas layout');
  atlasCanvas = paintAtlas(K.atlas); normalCanvas = null;
  if (HI) { bake = await bakeMaps(K, HI, K.atlas.S, atlasCanvas, opt); normalCanvas = bake.normalCanvas; delete bake.normalCanvas; }
  const tex = new THREE.CanvasTexture(atlasCanvas); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mats = makeMats(tex);
  if (normalCanvas) { const nt = new THREE.CanvasTexture(normalCanvas); nt.flipY = false; nt.colorSpace = THREE.NoColorSpace; for (const m of Object.values(mats)) { m.normalMap = nt; m.normalScale.set(1, -1); } }
  for (const m of K.meshes) m.material = mats[m.userData.key];
  let aoMean = null;
  if (opt.ao !== false) aoMean = await bakeAO(K.root, K.meshes, opt.ndir || 160); else whiteColors(K.meshes);
  const box = new THREE.Box3().setFromObject(K.root);
  return { floatBlend: FLOAT_BLEND, tris: K.tris, hiTris, bake, meshes: K.meshes.length, bones: Object.keys(K.bones), ms: Math.round(performance.now() - t0), aoMean, atlasUsed: K.atlas.usedH, box: [box.min.toArray().map(Math.round), box.max.toArray().map(Math.round)] };
};
window.normalPNG = () => normalCanvas ? normalCanvas.toDataURL('image/png') : null;
window.shotHi = (view) => { const keep = K; K = HI; const r = shot(view, 'clay'); K = keep; return r; };
window.atlasPNG = () => atlasCanvas.toDataURL('image/png');
window.exportGLB = async (q = 0.9) => {
  const blob = await new Promise(r => atlasCanvas.toBlob(r, 'image/jpeg', q));
  const img = new Uint8Array(await blob.arrayBuffer());
  let nimg = null; if (normalCanvas) { const nb = await new Promise(r => normalCanvas.toBlob(r, 'image/jpeg', 0.92)); nimg = new Uint8Array(await nb.arrayBuffer()); }
  const out = writeGLB(K.root, { image: img, normalImage: nimg, mime: 'image/jpeg', materials: MATERIALS, scale: 1 / PX, extras: { chin: !!K.chin, units: 'model units; 1 = 842 turnaround px' } });
  let s = ''; for (let i = 0; i < out.length; i += 32768) s += String.fromCharCode.apply(null, out.subarray(i, i + 32768));
  return btoa(s);
};
window.loadGLB = async (url) => {
  const g = await new GLTFLoader().loadAsync(url); glbScene = g.scene; let tris = 0, flat = true;
  glbScene.traverse(o => { if (o.isMesh) { tris += o.geometry.index.count / 3; if (!o.material.flatShading) flat = false; } });
  glbScene.scale.setScalar(PX); // back to turnaround pixels for the renders
  return { tris, flat };
};

// ---------------------------------------------------------------- renders
function lights(scene, camDir, style) {
  const rot = new THREE.Matrix4().makeRotationY(Math.atan2(camDir.x, camDir.z));
  if (style === 'viewer') { // the character viewer's lights (items-viewer.html)
    scene.add(new THREE.HemisphereLight('#fff3e0', '#3a2a4a', 1.6));
    const key = new THREE.DirectionalLight('#ffe2b0', 2.2); key.position.set(1.5, 2, 2.5).applyMatrix4(rot); scene.add(key);
    const rim = new THREE.DirectionalLight('#9fb6ff', 1.1); rim.position.set(-2, 1, -2).applyMatrix4(rot); scene.add(rim);
    return;
  }
  // the turnaround's light: warm and frontal, a little from the upper left, soft warm fill, deep plum shadow
  scene.add(new THREE.HemisphereLight('#ffeee6', '#2a1830', 0.62));
  const key = new THREE.DirectionalLight('#ffe8d8', 3.3); key.position.set(-1.6, 1.5, 2.4).applyMatrix4(rot); scene.add(key);
  const fill = new THREE.DirectionalLight('#e0a8c0', 0.55); fill.position.set(2.2, 0.3, 1.2).applyMatrix4(rot); scene.add(fill);
  const top = new THREE.DirectionalLight('#fff4e8', 0.5); top.position.set(0, 3, 0.4); scene.add(top);
}
// orthographic, at the turnaround's scale (842 px per unit, soles on row 858), 520 x 887 by default.
// o.rect = [left, right, bottom, top] in turnaround px of that view (for close-ups)
window.shot = (view, mode = 'lit', o = {}) => {
  const W = o.w || 520, H = o.h || 887, src = o.glb ? glbScene : K.root;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(mode === 'mask' ? '#000' : (o.bg || '#d6d4d4'));
  const holder = new THREE.Group(); const old = src.parent; holder.add(src); scene.add(holder);
  const yaw = { front: 0, side: Math.PI / 2, back: Math.PI }[view] ?? +view;
  const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const R = o.rect || [-W / 2, W / 2, BY0 - H, BY0];
  const cam = new THREE.OrthographicCamera(R[0], R[1], R[3], R[2], 1, 4000);
  cam.position.copy(dir).multiplyScalar(1500); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
  if (mode === 'mask') scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  else if (mode === 'ao') scene.overrideMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  else if (mode === 'clay') { scene.overrideMaterial = new THREE.MeshStandardMaterial({ color: '#b9aeb4', roughness: 0.8, flatShading: true, side: THREE.DoubleSide }); lights(scene, dir, 'art'); }
  else lights(scene, dir, o.light || 'art');
  renderer.setSize(W, H, false); renderer.setRenderTarget(null); renderer.render(scene, cam);
  if (old) old.add(src); else holder.remove(src);
  return renderer.domElement.toDataURL('image/png');
};
// perspective close-up
window.persp = (o = {}) => {
  const W = o.w || 800, H = o.h || 800, src = o.glb ? glbScene : K.root;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(o.bg || '#d6d4d4');
  const holder = new THREE.Group(); const old = src.parent; holder.add(src); scene.add(holder);
  const yaw = o.yaw || 0, t = new THREE.Vector3(...(o.target || [0, 740, 0])), dist = o.dist || 600;
  const cam = new THREE.PerspectiveCamera(o.fov || 30, W / H, 1, 10000);
  cam.position.set(t.x + Math.sin(yaw) * dist, t.y + (o.lift || 60), t.z + Math.cos(yaw) * dist); cam.lookAt(t);
  if (o.mode === 'clay') scene.overrideMaterial = new THREE.MeshStandardMaterial({ color: '#b9aeb4', roughness: 0.8, flatShading: true, side: THREE.DoubleSide });
  lights(scene, new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), o.light || 'art');
  renderer.setSize(W, H, false); renderer.setRenderTarget(null); renderer.render(scene, cam);
  if (old) old.add(src); else holder.remove(src);
  return renderer.domElement.toDataURL('image/png');
};
window.READY = true;
