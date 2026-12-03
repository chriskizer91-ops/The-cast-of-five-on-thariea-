// The character studio (shared kit, grown from Kore v4's): open studio.html?c=<name>. It builds the figure in the browser, paints it (three passes, the last one graded to the art part by part),
// shades it with a real occlusion test, bakes the detailed model into the game model's atlas, writes the GLB, and renders proofs.
import * as THREE from 'three';
import { GLTFLoader } from '../../../lib/three/jsm/loaders/GLTFLoader.js';
// the character: tools/characters/<name>/<name>.js gives build, tone, MAT, params, skeleton, handFrame and SHEET (its turnaround's layout and paint rules)
const CNAME = new URLSearchParams(location.search).get('c') || 'io', CDIR = `../${CNAME}/`;
let buildKore, tone, MAT, params, skeleton, handFrame, SHEET, prepare;
import { layoutAtlas } from './atlas.js';
import { writeGLB } from './glb.js';
export const PX = 842;
const NG = 64;
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
R.setPixelRatio(1); document.body.appendChild(R.domElement); const cv = R.domElement;
R.getContext().getExtension('EXT_color_buffer_float'); const FLOAT_BLEND = !!R.getContext().getExtension('EXT_float_blend');
const tl = new THREE.TextureLoader();
const loadTex = async (url, o = {}) => { const t = await tl.loadAsync(url); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; if (o.repeat) t.wrapS = THREE.RepeatWrapping; return t; };
const ST = { P: null, LO: null, HI: null, groups: [], layout: null, ramps: null, atlas: null, glb: null };
window.ST = ST;

// ---------------------------------------------------------------- shaders
const VS = (bake) => `attribute vec2 aTW, aUV, aHT, aDuv, aAt, aPan; attribute vec3 aBary, aEdge, aAlt; attribute vec4 aInfo; attribute float aAO;
varying vec2 vTW, vUV, vHT, vDuv, vPan; varying vec3 vBary, vEdge, vAlt, vP; varying float vMat, vHemW, vGrp, vAO, vLin;
void main(){ vPan=aPan; vHemW=aInfo.y; vTW=aTW; vUV=aUV; vHT=aHT; vDuv=aDuv; vBary=aBary; vEdge=aEdge; vAlt=aAlt; vMat=aInfo.x; vGrp=aInfo.z; vAO=aAO; vLin=aInfo.w; vP=position;
  ${bake ? 'gl_Position=vec4(aAt*2.0-1.0,0.0,1.0);' : 'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);'} }`;
const FS = `precision highp float; uniform sampler2D tRamp, tGold, tLut, tVine, tOn, tCross, tSpray, tPatch; uniform float uPatch; uniform vec4 uPatchG; uniform float uMode, uLine, uMottle, uDecal, uGrade, uBake, uAOk, uRows, uGoldRow;
uniform float uWS[${NG}];
varying vec2 vTW, vUV, vHT, vDuv, vPan; varying vec3 vBary, vEdge, vAlt, vP; varying float vMat, vHemW, vGrp, vAO, vLin;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 ramp(float row, float t){ return texture2D(tRamp, vec2(clamp(t, 0.0, 1.0) * 0.96 + 0.02, (row + 0.5) / uRows)).rgb; }
void main(){
  float gi = floor(vGrp + 0.5); if (texture2D(tOn, vec2((gi + 0.5) / ${NG}.0, 0.5)).r < 0.5) discard;
  float t = vTW.x, w = vTW.y; int mat = int(vMat + 0.5); float HW = max(vHemW, 1.0);
  bool lin = vLin > 0.5 || (uBake < 0.5 && !gl_FrontFacing);
  if (uMode > 1.5 && uMode < 2.5) { gl_FragColor = vec4(1.0); return; }                              // silhouette
  if (uMode > 3.5 && uMode < 4.5) { gl_FragColor = vec4((gi * 4.0 + 2.0) / 255.0, lin ? 1.0 : 0.0, 0.0, 1.0); return; }   // part id
  // opt-in (SHEET.patch, Europa): the patchwork's colour blocks read per pixel from a label picture projected from the sheet, as the gold is,
  // so the seams are the art's straight cuts instead of following the facets
  if (uPatch > 0.5 && mat == 17 && !lin && vDuv.x > -1.0) { float pk = floor(texture2D(tPatch, vDuv).r * 255.0 / 40.0 + 0.5);
    float pg = pk < 0.5 ? -1.0 : pk < 1.5 ? uPatchG.x : pk < 2.5 ? uPatchG.y : pk < 3.5 ? uPatchG.z : uPatchG.w; if (pg > -0.5) gi = pg; }
  bool cloth = mat == 0 || mat == 8 || mat == 9 || mat == 17;   // 17: cloth without the gold hem line (Io's ruffles)
  if (uMode > 4.5) { float e = cloth && !lin ? 1.0 - smoothstep(1.0, 2.5, vHT.x) : 0.0; gl_FragColor = vec4(vec3(e), 1.0); return; }  // hem lines only
  // 1. the small triangles painted inside every facet
  vec2 q = vUV / 17.0; q = vec2(q.x - q.y * 0.57735, q.y * 1.1547); vec2 c = floor(q), fr = fract(q); float tri = h21(c + (fr.x + fr.y > 1.0 ? 7.31 : 0.0));
  float tri2 = h21(floor(q * 0.5) + 3.1);
  float mk = (cloth || mat == 1) ? uMottle : (mat == 4 || (mat >= 10 && mat < 20)) ? uMottle * 0.6 : mat == 3 ? uMottle * 0.15 : 0.0;
  t += (tri - 0.5) * mk + (tri2 - 0.5) * mk * 0.6; w += (h21(c * 1.7 + 2.0) - 0.5) * mk * 0.9;
  // 2. a light line on every ridge, a faint one on the other facet edges
  vec3 d = vBary * vAlt; float ln = 0.0;
  for (int i = 0; i < 3; i++) ln = max(ln, vEdge[i] * (1.0 - smoothstep(uLine * 0.4, uLine, d[i])));
  // 3. the real shadow (occlusion test), then glow and trim at the hem
  float occ = 1.0 - vAO;
  t -= uAOk * occ * (mat == 3 ? 0.12 : 1.0); w -= 0.5 * occ;
  if (cloth) { float hb = 1.0 - smoothstep(HW * 0.2, HW * (0.9 + tri2 * 0.7), vHT.x); t += 0.20 * hb; w += 0.75 * hb; }
  if (lin) { t = t * 0.62 - 0.04; w = w * 0.5 + 0.45; ln *= 0.3; }
  t += ln * 0.13 * (cloth ? 1.0 : 0.6); w += ln * 0.2;
  if (uMode > 2.5) { gl_FragColor = vec4(clamp(t, 0.0, 1.0), clamp(w, 0.0, 1.0), (gi * 4.0 + 2.0) / 255.0, 1.0); return; }   // raw tone, for the grade
  // the grade: rank in, the art's colour at that rank out (per part)
  float gy = (gi + 0.5) / ${NG}.0;
  if (uGrade > 0.5) { t = texture2D(tLut, vec2(clamp(t, 0.0, 1.0) * 0.996 + 0.002, gy)).r; w = texture2D(tLut, vec2(clamp(w, 0.0, 1.0) * 0.996 + 0.002, gy)).g; }
  float ws = 0.0; for (int i = 0; i < ${NG}; i++) if (float(i) == gi) ws = uWS[i];
  float wk = ws > 0.001 ? smoothstep(1.0 - ws - 0.05, 1.0 - ws + 0.05, w) : 0.0;
  vec3 col = mix(ramp(gi * 2.0, t), ramp(gi * 2.0 + 1.0, t), wk);
  // 4. gold: the hem trim, the vine along the hems, and the motifs lifted from the art
  if (cloth && !lin) {
    float g = mat == 17 ? 0.0 : 1.0 - smoothstep(1.6, 2.6, vHT.x);
    if (vDuv.x > -1.0 && uDecal > 0.5) g = max(g, texture2D(tGold, vDuv).r);
    if (uDecal > 0.5 && vPan.y > 11.0) { // the leaf spray lifted from the art, one on every broad pleat face, standing on the hem
      float sw = min(vPan.y * 2.0 * 0.95, 120.0), sx = vPan.x / sw + 0.5, sy = (vHT.x - HW * 0.45) / (sw * 1.208);
      if (sx > 0.0 && sx < 1.0 && sy > 0.0 && sy < 1.0) g = max(g, texture2D(tSpray, vec2(sx, 1.0 - sy)).r); }
    float sh_ = HW * 1.15, sl = sh_ * 410.0 / 120.0, sv = 1.0 - (vHT.x - 2.5) / sh_;
    if (uDecal > 0.5 && sv > 0.0 && sv < 1.0 && mat == 0) g = max(g, texture2D(tVine, vec2(fract(vUV.x / sl + 0.37), sv)).r);
    col = mix(col, ramp(uGoldRow, 0.3 + t * 0.55 + tri * 0.15), g);
  }
  if (mat == 4) { // the band: gold edges and the stitched crosses lifted from the turnaround
    float g = texture2D(tCross, vec2(fract(vUV.x / 30.0), clamp(vUV.y / 22.0, 0.0, 1.0))).r;
    g = max(g, 1.0 - smoothstep(0.9, 1.8, min(vUV.y, 22.0 - vUV.y)));
    col = mix(col, ramp(uGoldRow, 0.45 + t * 0.4), g);
  }
  if (uMode > 0.5 && uMode < 1.5) col = vec3(0.35 + 0.6 * t);
  gl_FragColor = vec4(col, 1.0);
}`;

// ---------------------------------------------------------------- the soup as a three.js geometry
function geometry(S, layout, groups) {
  const n = S.T.length, F = k => new Float32Array(n * 3 * k);
  const pos = F(3), pan = F(2), tw = F(2), bary = F(3), edge = F(3), alt = F(3), uv = F(2), ht = F(2), mat = F(1), hw = F(1), duv = F(2), grp = F(1), ao = F(1), lin = F(1), at = F(2);
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), N = new THREE.Vector3(), ctr = new THREE.Vector3();
  const aoOf = S.ao || null;
  S.T.forEach((t, i) => {
    const [a, b, c] = t.v; ab.subVectors(b.p, a.p); ac.subVectors(c.p, a.p); N.crossVectors(ab, ac); const A2 = N.length(); N.normalize();
    ctr.copy(a.p).add(b.p).add(c.p).multiplyScalar(1 / 3);
    const [tt, ww] = tone(t.f, N, ctr, i), L = [b.p.distanceTo(c.p), c.p.distanceTo(a.p), a.p.distanceTo(b.p)];
    const g = groups.get(t.f.grp) ?? 0;
    // the gold motif lifted from the sheet: a cloth facet takes it from the one view it faces most squarely
    const qn = t.f.qn || N, isMotif = SHEET.motif.test(t.f.part) && !t.f.lin;
    const isSpray = SHEET.spray.test(t.f.part) && !t.f.lin && t.f.pc != null && (t.f.rpan || t.f.pleat > 0 || t.f.panel);
    t.v.forEach((v, k) => {
      const o = i * 3 + k; pos.set([v.p.x, v.p.y, v.p.z], o * 3); tw.set([tt, ww], o * 2); bary[o * 3 + k] = 1;
      edge.set(t.f.e || [1, 1, 1], o * 3); alt.set(L.map(l => A2 / Math.max(l, 1e-6)), o * 3);
      uv.set(v.uv || [v.p.x, v.p.y], o * 2); ht.set([v.hem ?? 1e3, v.top ?? 1e3], o * 2); mat[o] = t.f.mat || 0; hw[o] = t.f.hemW || 0; grp[o] = g; lin[o] = t.f.lin ? 1 : 0;
      let du = -9, dv = (SHEET.ground - v.p.y) / SHEET.H; const ax = Math.abs(qn.x), az = Math.abs(qn.z);
      if (isMotif) { if (az >= ax && qn.z > 0.35) du = (SHEET.CX.front + v.p.x) / SHEET.W; else if (az >= ax && qn.z < -0.35) du = (SHEET.CX.back - v.p.x) / SHEET.W; else if (ax > az && ax > 0.35) du = (SHEET.CX.side - v.p.z) / SHEET.W; }
      duv.set([du, du < 0 ? -9 : dv], o * 2);
      ao[o] = aoOf ? aoOf[o] : 1;
      if (isSpray) pan.set([(v.uv ? v.uv[0] : 0) - t.f.pc, t.f.ph], o * 2);
      if (layout) at.set(layout.at(t.f.chart, v.uv || [0, 0]), o * 2);
    });
  });
  const G = new THREE.BufferGeometry(); const A = (nm, arr, k) => G.setAttribute(nm, new THREE.BufferAttribute(arr, k));
  A('position', pos, 3); A('aTW', tw, 2); A('aBary', bary, 3); A('aEdge', edge, 3); A('aAlt', alt, 3); A('aUV', uv, 2); A('aHT', ht, 2);  A('aDuv', duv, 2);  A('aAO', ao, 1);  A('aAt', at, 2); A('aPan', pan, 2); const info = new Float32Array(n * 12); for (let o = 0; o < n * 3; o++) { info[o * 4] = mat[o]; info[o * 4 + 1] = hw[o]; info[o * 4 + 2] = grp[o]; info[o * 4 + 3] = lin[o]; } A('aInfo', info, 4);
  return G;
}

// ---------------------------------------------------------------- uniforms, ramps, LUT
const lutData = new Uint8Array(256 * NG * 4); const tLut = new THREE.DataTexture(lutData, 256, NG, THREE.RGBAFormat); tLut.minFilter = tLut.magFilter = THREE.LinearFilter; tLut.needsUpdate = true;
const onData = new Uint8Array(NG * 4).fill(255); const tOn = new THREE.DataTexture(onData, NG, 1, THREE.RGBAFormat); tOn.needsUpdate = true;
const U = { tPatch: { value: null }, uPatch: { value: 0 }, uPatchG: { value: new THREE.Vector4(-1, -1, -1, -1) }, tRamp: { value: null }, tGold: { value: null }, tVine: { value: null }, tCross: { value: null }, tSpray: { value: null }, tLut: { value: tLut }, tOn: { value: tOn }, uMode: { value: 0 }, uLine: { value: 1.5 }, uMottle: { value: 0.1 }, uDecal: { value: 1 }, uGrade: { value: 0 }, uBake: { value: 0 }, uAOk: { value: 0.45 }, uRows: { value: 1 }, uGoldRow: { value: 0 }, uWS: { value: new Array(NG).fill(0) } };
for (let g = 0; g < NG; g++) for (let b = 0; b < 256; b++) { lutData[(g * 256 + b) * 4] = b; lutData[(g * 256 + b) * 4 + 1] = b; lutData[(g * 256 + b) * 4 + 3] = 255; }
function setOn(list) { for (let g = 0; g < NG; g++) onData[g * 4] = !list || list.includes(g) ? 255 : 0; tOn.needsUpdate = true; }
function rampTexture(groups, R0) {
  // two rows per group (cool, warm), then the gold row
  const rows = NG * 2 + 1, c = document.createElement('canvas'); c.width = 64; c.height = rows; const x = c.getContext('2d');
  const strip = (st, row) => { const g = x.createLinearGradient(0.5, 0, 63.5, 0); st.forEach((cc, j) => g.addColorStop(j / (st.length - 1), `rgb(${cc[0]},${cc[1]},${cc[2]})`)); x.fillStyle = g; x.fillRect(0, row, 64, 1); };
  for (const [name, gi] of groups) { const r = R0.groups[name] || R0.groups._default; strip(r.cool, gi * 2); strip(r.warm || r.cool, gi * 2 + 1); U.uWS.value[gi] = r.warm ? (r.ws ?? 0.25) : 0; }
  strip(R0.gold, NG * 2);
  const t = new THREE.CanvasTexture(c); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; t.colorSpace = THREE.NoColorSpace;
  U.tRamp.value = t; U.uRows.value = rows; U.uGoldRow.value = NG * 2;
}
const mkMat = (bake) => new THREE.ShaderMaterial({ vertexShader: VS(bake), fragmentShader: FS, uniforms: U, side: bake ? THREE.DoubleSide : THREE.DoubleSide, depthTest: !bake });

// ---------------------------------------------------------------- scenes
const scenes = { lo: new THREE.Scene(), hi: new THREE.Scene(), glb: new THREE.Scene(), tex: new THREE.Scene() };
let meshLo = null, meshHi = null, meshTex = null;
function setMesh(which, geo) { const s = scenes[which]; s.clear(); const m = new THREE.Mesh(geo, mkMat(false)); m.frustumCulled = false; s.add(m); return m; }

window.init = async (o = {}) => {
  ({ build: buildKore, tone, MAT, params, skeleton, handFrame, SHEET, prepare } = await import(`${CDIR}${CNAME}.js`));
  if (prepare) await prepare(CDIR);   // a character may read its own extra files first (Pip: the art's fur colours)
  U.tGold.value = await loadTex(CDIR + 'out/gold_stencil4x.png');
  if (SHEET.patch) { U.tPatch.value = await loadTex(CDIR + SHEET.patch.tex); U.tPatch.value.minFilter = U.tPatch.value.magFilter = THREE.NearestFilter; U.uPatch.value = 1; } else U.tPatch.value = U.tGold.value; U.tVine.value = await loadTex(CDIR + 'out/vine_stamp.png', { repeat: true }); U.tCross.value = await loadTex(CDIR + 'out/cross_stamp.png', { repeat: true }); U.tSpray.value = await loadTex(CDIR + 'out/spray_stamp.png');
  ST.ramps = await (await fetch(CDIR + 'out/ramps.json', { cache: 'no-store' })).json();
  let meas = null; try { meas = await (await fetch(CDIR + 'measure.json', { cache: 'no-store' })).json(); } catch (e) {}
  ST.P = params(meas && meas.fit); return { fit: !!meas };
};
// build the game model (and the detailed one when asked); chin: the cut-scene lower face
window.build = (o = {}) => {
  const t0 = performance.now(); if (o.P) ST.P = params(o.P);
  ST.LO = buildKore({ P: ST.P, chin: o.chin ?? true, only: o.only });
  const names = []; for (const t of ST.LO.T) if (!names.includes(t.f.grp)) names.push(t.f.grp);
  ST.groups = new Map(names.map((n, i) => [n, i])); rampTexture(ST.groups, ST.ramps);
  if (SHEET.patch) U.uPatchG.value.set(...SHEET.patch.groups.map(n => ST.groups.get(n) ?? -1));
  ST.layout = o.atlas === false ? null : layoutAtlas(ST.LO, o.size || 4096, 6);
  meshLo = setMesh('lo', geometry(ST.LO, ST.layout, ST.groups));
  let hi = null;
  if (o.hi) { ST.HI = buildKore({ P: ST.P, chin: o.chin ?? true, hi: true, sub: o.sub || 5.6, only: o.only });
    const a = ST.LO.charts.map(c => c.name).join(), b = ST.HI.charts.map(c => c.name).join(); if (a !== b) throw new Error('the detailed and game models do not share one chart list');
    meshHi = setMesh('hi', geometry(ST.HI, ST.layout, ST.groups)); hi = ST.HI.T.length; }
  const parts = {}; for (const t of ST.LO.T) parts[t.f.part] = (parts[t.f.part] || 0) + 1;
  const cut = ST.LO.T.filter(t => t.f.cut === 1).length, cut2 = ST.LO.T.filter(t => t.f.cut === 2).length;
  return { lo: ST.LO.T.length - cut2, loGame: ST.LO.T.length - cut, hi: ST.HI ? hi - ST.HI.T.filter(t => t.f.cut === 2).length : null, hiGame: ST.HI ? ST.HI.T.length - ST.HI.T.filter(t => t.f.cut === 1).length : null, groups: names, parts, ms: Math.round(performance.now() - t0), atlasK: ST.layout && ST.layout.k, atlasH: ST.layout && ST.layout.usedH };
};
window.groupIds = () => Object.fromEntries(ST.groups);

// ---------------------------------------------------------------- cameras
const VIEWYAW = { front: 0, side: Math.PI / 2, back: Math.PI };
function orthoCam(o) {
  const PY = 450, cam = new THREE.OrthographicCamera(o.x0, o.x1, o.y1 - PY, o.y0 - PY, -4000, 4000);
  const yaw = typeof o.view === 'string' ? VIEWYAW[o.view] : o.view, pitch = o.pitch || 0, piv = new THREE.Vector3(0, PY, 0);
  cam.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(1500).add(piv); cam.lookAt(piv); cam.updateMatrixWorld(); return cam;
}
function perspCam(o, W, H) {
  const cam = new THREE.PerspectiveCamera(o.fov || 20, W / H, 5, 20000), tg = new THREE.Vector3(...(o.target || [0, 430, 0])), yaw = o.yaw || 0, pitch = o.pitch || 0, d = o.dist || 2600;
  cam.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(d).add(tg); cam.lookAt(tg); cam.updateMatrixWorld(); return cam;
}
// one picture. o: { scene: lo|hi|glb|tex, view, x0,x1,y0,y1 (model px box), k (pixels per px), mode, pitch, persp: {...}, w, h, bg, only: [group names] }
window.shot = (o) => {
  let W, H, cam;
  if (o.persp) { W = o.w || 900; H = o.h || 900; cam = perspCam(o.persp, W, H); }
  else { const k = o.k || 1; W = Math.round((o.x1 - o.x0) * k); H = Math.round((o.y1 - o.y0) * k); cam = orthoCam(o); }
  R.setSize(W, H, false);
  U.uMode.value = o.mode || 0; U.uDecal.value = o.decal ?? 1; U.uMottle.value = o.mottle ?? 0.1; U.uLine.value = o.line ?? 1.5;
  const hide = o.hide ?? (o.chin === false ? ['face', 'lip'] : ['faceShadow']);
  setOn(o.only ? o.only.map(n => ST.groups.get(n)).filter(x => x != null) : [...ST.groups].filter(([n]) => !hide.includes(n)).map(([, g]) => g));
  const bg = o.mode === 2 || o.mode === 5 ? 0x000000 : o.mode === 3 || o.mode === 4 ? 0x0000ff : (o.bg ?? 0xd6d5d8);
  R.setClearColor(bg, 1); const g0 = U.uGrade.value; if (o.grade === 0) U.uGrade.value = 0;
  const sc = scenes[o.scene || 'lo']; sc.background = null; sc.overrideMaterial = (o.mode === 2 && o.scene === 'glb') ? WHITE : null;
  R.render(sc, cam); U.uGrade.value = g0; setOn(null); return [W, H];
};
const WHITE = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
window.png = () => cv.toDataURL('image/png');
window.shotPNG = (o) => { shot(o); return cv.toDataURL('image/png'); };
// silhouette pixels for the fit (1 byte per pixel), as base64
window.silhouette = (o) => { const [W, H] = shot({ ...o, mode: 2 }); const gl = R.getContext(), px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); const m = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) m[(H - 1 - y) * W + x] = px[(y * W + x) * 4] > 127 ? 1 : 0; return { W, H, m: Array.from(m) }; };

// ---------------------------------------------------------------- the real shadow: ambient occlusion per corner of the detailed model, many directions, sky weighted
window.occlusion = async (ndir = 96, o = {}) => {
  const S = ST.HI || ST.LO, n = S.T.length;
  // weld corners by position and facing, so the outside and the lining of a sheet get their own value
  const key = new Map(), idx = new Int32Array(n * 3); const P = [], Nn = [];
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), N = new THREE.Vector3();
  S.T.forEach((t, i) => { ab.subVectors(t.v[1].p, t.v[0].p); ac.subVectors(t.v[2].p, t.v[0].p); N.crossVectors(ab, ac).normalize();
    t.v.forEach((v, k) => { const kk = `${Math.round(v.p.x * 20)},${Math.round(v.p.y * 20)},${Math.round(v.p.z * 20)},${t.f.lin ? 1 : 0}`; let j = key.get(kk); if (j == null) { j = P.length / 3; key.set(kk, j); P.push(v.p.x, v.p.y, v.p.z); Nn.push(0, 0, 0); } Nn[j * 3] += N.x; Nn[j * 3 + 1] += N.y; Nn[j * 3 + 2] += N.z; idx[i * 3 + k] = j; }); });
  const nV = P.length / 3; for (let j = 0; j < nV; j++) { const l = Math.hypot(Nn[j * 3], Nn[j * 3 + 1], Nn[j * 3 + 2]) || 1; Nn[j * 3] /= l; Nn[j * 3 + 1] /= l; Nn[j * 3 + 2] /= l; }
  const AW = 1024, AH = Math.ceil(nV / AW), ix = new Float32Array(nV).map((_, i) => i);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); pg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(Nn), 3)); pg.setAttribute('idx', new THREE.BufferAttribute(ix, 1));
  const DS = 2048, rtD = new THREE.WebGLRenderTarget(DS, DS, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const rtA = new THREE.WebGLRenderTarget(AW, AH, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const mD = new THREE.ShaderMaterial({ uniforms: { uL: { value: new THREE.Matrix4() }, uD: { value: new THREE.Vector3() } }, side: THREE.DoubleSide,
    vertexShader: `uniform mat4 uL; uniform vec3 uD; varying float vd; void main(){ vd = dot(position, uD); gl_Position = uL * vec4(position, 1.0); }`,
    fragmentShader: `varying float vd; void main(){ gl_FragColor = vec4(vd, 0.0, 0.0, 1.0); }` });
  const mA = new THREE.ShaderMaterial({ uniforms: { uL: { value: new THREE.Matrix4() }, uD: { value: new THREE.Vector3() }, tD: { value: rtD.texture }, uA: { value: new THREE.Vector2(AW, AH) }, uW: { value: 1 }, uT: { value: 1 / DS } },
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false,
    vertexShader: `uniform mat4 uL; uniform vec3 uD; uniform vec2 uA; attribute float idx; varying vec3 vL; varying float vd, vndl;
      void main(){ vec3 p = position + normal * 1.8; vec4 l = uL * vec4(p, 1.0); vL = l.xyz * 0.5 + 0.5; vd = dot(p, uD); vndl = max(0.0, dot(normal, uD));
        float x = mod(idx, uA.x), y = floor(idx / uA.x); gl_Position = vec4((vec2(x, y) + 0.5) / uA * 2.0 - 1.0, 0.0, 1.0); gl_PointSize = 1.0; }`,
    fragmentShader: `uniform sampler2D tD; uniform float uW, uT; varying vec3 vL; varying float vd, vndl;
      void main(){ float vis = 0.0; for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i / 2) - 0.5, mod(float(i), 2.0) - 0.5) * uT * 1.5; vec4 d = texture2D(tD, vL.xy + o); vis += (d.a < 0.5 || vd >= d.r - 1.2) ? 0.25 : 0.0; }
        gl_FragColor = vec4(vis * vndl * uW, vndl * uW, 0.0, 1.0); }` });
  const pts = new THREE.Points(pg, mA); pts.frustumCulled = false; const sP = new THREE.Scene(); sP.add(pts);
  const mesh = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', (ST.HI ? meshHi : meshLo).geometry.attributes.position), mD); mesh.frustumCulled = false; const sM = new THREE.Scene(); sM.add(mesh);
  const cam = new THREE.Camera(), oCam = new THREE.OrthographicCamera(-560, 560, 560, -560, 1, 4000), C = new THREE.Vector3(0, 430, 0), d = new THREE.Vector3(), Lm = new THREE.Matrix4();
  R.setRenderTarget(rtA); R.setClearColor(0x000000, 0); R.clear(); R.autoClear = false;
  for (let i = 0; i < ndir; i++) {
    const y = 1 - 2 * (i + 0.5) / ndir, r = Math.sqrt(1 - y * y), a = i * 2.399963; d.set(Math.cos(a) * r, y, Math.sin(a) * r);
    oCam.position.copy(C).addScaledVector(d, 1500); oCam.up.set(0, Math.abs(d.y) > 0.95 ? 0 : 1, Math.abs(d.y) > 0.95 ? 1 : 0); oCam.lookAt(C); oCam.updateMatrixWorld(true); oCam.updateProjectionMatrix();
    Lm.multiplyMatrices(oCam.projectionMatrix, oCam.matrixWorldInverse); mD.uniforms.uL.value.copy(Lm); mD.uniforms.uD.value.copy(d); mA.uniforms.uL.value.copy(Lm); mA.uniforms.uD.value.copy(d);
    mA.uniforms.uW.value = 0.3 + 0.7 * (0.5 + 0.5 * d.y) * (0.75 + 0.25 * d.z); // the art is lit from above and the front
    R.setRenderTarget(rtD); R.setClearColor(0x000000, 0); R.clear(); R.render(sM, oCam); R.setRenderTarget(rtA); R.render(sP, cam);
    if (i % 12 === 0) await new Promise(r => setTimeout(r, 0));
  }
  R.autoClear = true; R.setRenderTarget(null);
  const ap = new Float32Array(AW * AH * 4); R.readRenderTargetPixels(rtA, 0, 0, AW, AH, ap); rtD.dispose(); rtA.dispose();
  const vAO = new Float32Array(nV); let sum = 0; for (let j = 0; j < nV; j++) { const v = ap[j * 4 + 1] > 1e-4 ? ap[j * 4] / ap[j * 4 + 1] : 1; vAO[j] = Math.min(1, Math.max(0, v)); sum += vAO[j]; }
  // smooth it over the surface (the detailed model's tiny facets would otherwise each get their own speck of shadow)
  for (let it = 0; it < (o.smooth ?? 3); it++) { const acc = new Float32Array(nV), cnt = new Float32Array(nV);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const a = idx[i * 3 + k], b = idx[i * 3 + (k + 1) % 3]; acc[a] += vAO[b]; cnt[a]++; acc[b] += vAO[a]; cnt[b]++; }
    for (let j = 0; j < nV; j++) if (cnt[j]) vAO[j] = 0.5 * vAO[j] + 0.5 * acc[j] / cnt[j]; }
  S.ao = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) S.ao[i] = vAO[idx[i]];
  const m = ST.HI ? meshHi : meshLo; m.geometry.attributes.aAO.array.set(S.ao); m.geometry.attributes.aAO.needsUpdate = true;
  return { corners: nV, mean: +(sum / nV).toFixed(3), floatBlend: FLOAT_BLEND };
};

// ---------------------------------------------------------------- the grade: rank every pixel's tone within its part, from the sheet's three angles
window.grade = (o = {}) => {
  const sc = o.scene || (ST.HI ? 'hi' : 'lo'), ht = Array.from({ length: NG }, () => new Float64Array(256)), hw = Array.from({ length: NG }, () => new Float64Array(256)), gl = R.getContext();
  U.uGrade.value = 0;
  for (const view of ['front', 'side', 'back']) {
    const [W, H] = shot({ scene: sc, view, x0: -240, x1: 240, y0: 0, y1: 860, k: 1, mode: 3 }); const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (let i = 0; i < W * H; i++) { const b = px[i * 4 + 2]; if (b === 255 || (b & 3) !== 2) continue; const g = (b - 2) >> 2; ht[g][px[i * 4]]++; hw[g][px[i * 4 + 1]]++; }
  }
  // parts never seen from the three angles (linings, insides) keep their own order
  const counts = {};
  for (let g = 0; g < NG; g++) for (const [H, ch] of [[ht[g], 0], [hw[g], 1]]) {
    const tot = H.reduce((a, b) => a + b, 0); if (ch === 0) counts[g] = tot; let acc = 0;
    for (let b = 0; b < 256; b++) { acc += H[b]; const v = tot > 200 ? (acc - H[b] / 2) / tot : b / 255; lutData[(g * 256 + b) * 4 + ch] = Math.round(v * 255); }
  }
  tLut.needsUpdate = true; U.uGrade.value = 1;
  const named = {}; for (const [n, g] of ST.groups) named[n] = counts[g]; return named;
};
window.setGrade = v => { U.uGrade.value = v; };

// ---------------------------------------------------------------- the bake: draw the detailed model, fully painted, into the game model's atlas
window.bake = (o = {}) => {
  const S = o.size || ST.layout.size, src = ST.HI ? meshHi : meshLo;
  const rt = new THREE.WebGLRenderTarget(S, S, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  const bm = new THREE.Mesh(src.geometry, mkMat(true)); bm.frustumCulled = false; const bs = new THREE.Scene(); bs.add(bm);
  const keep = { b: U.uBake.value, m: U.uMottle.value, mode: U.uMode.value, d: U.uDecal.value }; U.uBake.value = 1; U.uMottle.value = o.mottle ?? 0.05; U.uMode.value = 0; U.uDecal.value = 1; setOn(null);
  R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(bs, new THREE.Camera());
  // spread the colour past every chart's edge, so the game model's mip levels never pick up the empty background
  const dil = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, px: { value: 1 / S } }, depthTest: false,
    vertexShader: 'varying vec2 vU; void main(){ vU = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D t; uniform float px; varying vec2 vU; void main(){ vec4 c = texture2D(t, vU); if (c.a > 0.5) { gl_FragColor = c; return; }
      vec4 s = vec4(0.0); for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec4 q = texture2D(t, vU + vec2(float(i), float(j)) * px); if (q.a > 0.5) s += vec4(q.rgb, 1.0); }
      gl_FragColor = s.a > 0.0 ? vec4(s.rgb / s.a, 1.0) : vec4(0.0); }` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), dil); quad.frustumCulled = false; const qs = new THREE.Scene(); qs.add(quad);
  let a = rt, b = new THREE.WebGLRenderTarget(S, S, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  for (let i = 0; i < (o.dilate ?? 12); i++) { dil.uniforms.t.value = a.texture; R.setRenderTarget(b); R.clear(); R.render(qs, new THREE.Camera()); [a, b] = [b, a]; }
  const px = new Uint8Array(S * S * 4); R.readRenderTargetPixels(a, 0, 0, S, S, px); R.setRenderTarget(null); a.dispose(); b.dispose();
  Object.assign(U.uBake, { value: keep.b }); U.uMottle.value = keep.m; U.uMode.value = keep.mode; U.uDecal.value = keep.d;
  let cov = 0; for (let i = 0; i < S * S; i++) { if (px[i * 4 + 3] > 0) cov++; px[i * 4 + 3] = 255; }
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S); im.data.set(px); x.putImageData(im, 0, 0);
  ST.atlas = c;
  // the game model wearing the baked picture
  const tex = new THREE.CanvasTexture(c); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', meshLo.geometry.attributes.position); g.setAttribute('uv', meshLo.geometry.attributes.aAt);
  scenes.tex.clear(); meshTex = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide })); meshTex.frustumCulled = false; scenes.tex.add(meshTex);
  return { size: S, cover: +(cov / (S * S)).toFixed(3) };
};
window.atlasPNG = (size) => { if (!size || size === ST.atlas.width) return ST.atlas.toDataURL('image/png'); const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(ST.atlas, 0, 0, size, size); return c.toDataURL('image/png'); };

// ---------------------------------------------------------------- the GLB: the game model, welded, skinned, wearing the atlas (given as JPEG bytes from outside)
window.reloadRamps = async () => { ST.ramps = await (await fetch(CDIR + 'out/ramps.json', { cache: 'no-store' })).json(); rampTexture(ST.groups, ST.ramps); return Object.keys(ST.ramps.fromPartMap || {}).length; };
window.atlasJPEG = async (size, q = 0.9) => { let c = ST.atlas; if (size && size !== c.width) { const d = document.createElement('canvas'); d.width = d.height = size; const x = d.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, size, size); c = d; }
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
window.exportGLB = async (o = {}) => {
  if (!o.jpeg) o.jpeg = await atlasJPEG(o.size || 2048, o.q || 0.9);
  const S = ST.LO, bones = skeleton(ST.P).map(b => ({ n: b.n, p: b.p, at: b.at.map(v => v / PX) })), bi = new Map(bones.map((b, i) => [b.n, i]));
  const key = new Map(), pos = [], uv = [], jo = [], we = [], index = [];
  let tris = 0;
  for (const t of S.T) {
    if (t.f.cut === 1 && !o.chin) continue; if (t.f.cut === 2 && o.chin) continue;
    for (const v of t.v) {
      const sk = (v.sk && v.sk.length ? v.sk : [[t.f.bone || 'chest', 1]]).map(([b, w]) => { if (!bi.has(b)) throw new Error('no bone ' + b); return [bi.get(b), w]; });
      const a = ST.layout.at(t.f.chart, v.uv || [0, 0]);
      const k = `${v.p.x.toFixed(3)},${v.p.y.toFixed(3)},${v.p.z.toFixed(3)},${a[0].toFixed(6)},${a[1].toFixed(6)},${sk.map(e => e[0] + ':' + e[1].toFixed(3)).join(';')}`;
      let j = key.get(k);
      if (j == null) { j = pos.length / 3; key.set(k, j); pos.push(v.p.x / PX, v.p.y / PX, v.p.z / PX); uv.push(a[0], a[1]); const s = sk.slice(0, 4); while (s.length < 4) s.push([0, 0]); const sw = s.reduce((q, e) => q + e[1], 0); for (const [b, w] of s) { jo.push(b); we.push(w / sw); } }
      index.push(j);
    }
    tris++;
  }
  const img = Uint8Array.from(atob(o.jpeg), ch => ch.charCodeAt(0));
  const out = writeGLB({ mesh: { pos: new Float32Array(pos), uv: new Float32Array(uv), joints: new Uint8Array(jo), weights: new Float32Array(we), index: new Uint32Array(index) }, bones, image: img, mime: 'image/jpeg',
    extras: { chin: !!o.chin, units: `1 = ${PX} turnaround pixels; feet at y = 0; facing +z`, detailedTriangles: ST.HI ? ST.HI.T.filter(t => o.chin ? t.f.cut !== 2 : t.f.cut !== 1).length : null } });
  let s = ''; for (let i = 0; i < out.length; i += 32768) s += String.fromCharCode.apply(null, out.subarray(i, i + 32768));
  return { b64: btoa(s), tris, verts: pos.length / 3, bones: bones.length };
};
window.loadGLB = async (url) => {
  const g = await new GLTFLoader().loadAsync(url + '?' + Date.now()); scenes.glb.clear();
  // the viewer's lamps (they only matter for the older, lit versions; v3 is unlit and carries its own light)
  scenes.glb.add(new THREE.HemisphereLight('#fff3e0', '#3a2a4a', 1.6)); const key = new THREE.DirectionalLight('#ffe2b0', 2.2); key.position.set(1.5, 2, 2.5); scenes.glb.add(key); const rim = new THREE.DirectionalLight('#9fb6ff', 1.1); rim.position.set(-2, 1, -2); scenes.glb.add(rim); const root = g.scene; root.scale.setScalar(PX); scenes.glb.add(root);
  let tris = 0, skinned = 0, bones = 0; root.traverse(o => { if (o.isMesh) { tris += o.geometry.index.count / 3; o.frustumCulled = false; if (o.isSkinnedMesh) { skinned++; bones = o.skeleton.bones.length; } } });
  ST.glb = root; return { tris, skinned, bones, unlit: (() => { let u = false; root.traverse(o => { if (o.isMesh && o.material.isMeshBasicMaterial) u = true; }); return u; })() };
};
// pose a bone of the loaded GLB (for the rig proof): rotations in radians about x, y, z
// an entry [name, 'w', angle] turns the bone about the hand's own width axis (a finger curl); on the right hand the axis is mirrored and the angle reversed
window.pose = (list) => { const byName = {}; ST.glb.traverse(o => { if (o.isBone) byName[o.name] = o; });
  for (const e of list) { const b = byName[e[0]]; if (!b) continue;
    if (e[1] === 'w') { const w = handFrame(ST.P).w.clone(), R = /_R$/.test(e[0]); if (R) w.x = -w.x; b.quaternion.setFromAxisAngle(w.normalize(), R ? -e[2] : e[2]); }
    else b.rotation.set(e[1], e[2], e[3]); }
  ST.glb.updateMatrixWorld(true); return Object.keys(byName).length; };
// hold a weapon: its file is a flat picture of the weapon (x, y in the picture's plane, blade toward +x +y); o.grip = the handle's middle and o.axis = the blade's direction in the picture's
// own units. The handle goes through the grip bone across the palm, the blade out past the thumb, the flat of the blade facing the palm.
let held = null;
window.attach = async (o) => {
  if (held) { held.parent && held.parent.remove(held); held = null; } if (!o) return 0;
  const g = await new GLTFLoader().loadAsync(o.url + '?' + Date.now()); const bone = (() => { let b = null; ST.glb.traverse(x => { if (x.isBone && x.name === o.bone) b = x; }); return b; })(); if (!bone) return -1;
  const f = handFrame(ST.P), R = /_R$/.test(o.bone), mir = v => R ? new THREE.Vector3(-v.x, v.y, v.z) : v.clone();
  const w = mir(f.w).normalize(), n = mir(f.n).normalize(), bw = new THREE.Vector3().crossVectors(n, w).normalize();
  const a = new THREE.Vector3(o.axis[0], o.axis[1], 0).normalize(), b2 = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 0, 1), a);
  const Mw = new THREE.Matrix4().makeBasis(a, b2, new THREE.Vector3(0, 0, 1)), Mt = new THREE.Matrix4().makeBasis(w, bw, n), Rm = Mt.multiply(Mw.invert());
  const root = g.scene; root.traverse(x => { if (x.isMesh) x.frustumCulled = false; });
  const holder = new THREE.Group(); holder.add(root); root.scale.setScalar(o.scale); root.position.set(-o.grip[0] * o.scale, -o.grip[1] * o.scale, 0);
  const pivot = new THREE.Group(); pivot.quaternion.setFromRotationMatrix(Rm); pivot.add(holder);
  // the bone's own scale is the figure's (the root is scaled to sheet pixels); a weapon's numbers are in the figure's units
  bone.add(pivot); held = pivot; ST.glb.updateMatrixWorld(true); return 1;
};
window.handInfo = () => { const f = handFrame(ST.P); return { wr: f.wr.toArray(), d: f.d.toArray() }; };
window.READY = true;

// ---------------------------------------------------------------- the fitting step (plan step 1): nudge a part's own numbers until its outline overlap stops improving
const ART = {};
window.loadArt = async () => {
  const img = new Image(); img.src = CDIR + 'out/mask.png?' + Date.now(); await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data;
  const CX = SHEET.CX;
  for (const v in CX) { const m = new Uint8Array(480 * 860); for (let r = 0; r < 860; r++) for (let u = 0; u < 480; u++) { const col = Math.round(CX[v] - 240 + u), row = SHEET.ground - 860 + r; if (col >= 0 && col < c.width && row >= 0 && row < c.height) m[r * 480 + u] = d[(row * c.width + col) * 4] > 127 ? 1 : 0; } ART[v] = m; }
  return Object.keys(ART);
};
// a zone: { view, poly: [[x, y], ...] in the view's own sheet terms (front: x, side: z, back: x) } -> pixel mask in camera space
function zoneMask(z) {
  const c = document.createElement('canvas'); c.width = 480; c.height = 860; const x = c.getContext('2d'); x.fillStyle = '#fff';
  const u = p => (z.view === 'front' ? p[0] : -p[0]) + 240, r = p => 860 - p[1];
  x.beginPath(); z.poly.forEach((p, i) => i ? x.lineTo(u(p), r(p)) : x.moveTo(u(p), r(p))); x.closePath(); x.fill();
  const d = x.getImageData(0, 0, 480, 860).data, m = new Uint8Array(480 * 860); for (let i = 0; i < m.length; i++) m[i] = d[i * 4] > 127 ? 1 : 0; return m;
}
function silRaw(view) { const [W, H] = shot({ scene: 'lo', view, x0: -240, x1: 240, y0: 0, y1: 860, k: 1, mode: 2 }); const gl = R.getContext(), px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); const m = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) m[(H - 1 - y) * W + x] = px[(y * W + x) * 4] > 127 ? 1 : 0; return m; }
const getPath = (o, p) => p.split('.').reduce((a, k) => a[k], o);
const setPath = (o, p, v) => { const k = p.split('.'); const last = k.pop(); k.reduce((a, q) => a[q], o)[last] = v; };
// score of a parameter set over a list of zones (weighted IoU)
function fitScore(P, zones, only) {
  ST.LO = buildKore({ P, chin: false, only }); const names = []; for (const t of ST.LO.T) if (!names.includes(t.f.grp)) names.push(t.f.grp);
  ST.groups = new Map(names.map((n, i) => [n, i])); meshLo = setMesh('lo', geometry(ST.LO, null, ST.groups));
  const sil = {}; let s = 0, wsum = 0; const per = [];
  for (const z of zones) { if (!sil[z.view]) sil[z.view] = silRaw(z.view); const a = ART[z.view], b = sil[z.view], m = z.mask; let I = 0, U = 0; for (let i = 0; i < m.length; i++) if (m[i]) { const p = a[i], q = b[i]; if (p & q) I++; if (p | q) U++; } const iou = U ? I / U : 1; per.push(+iou.toFixed(4)); s += iou * (z.w ?? 1); wsum += z.w ?? 1; }
  return { s: s / wsum, per };
}
window.fitPart = async (spec) => {
  // spec: { zones: [{view, poly, w}], params: [[path, step, min, max]], iters, only }
  if (!ART.front) await loadArt();
  const zones = spec.zones.map(z => ({ ...z, mask: zoneMask(z) })), P = JSON.parse(JSON.stringify(ST.P));
  let best = fitScore(P, zones, spec.only); const start = best; let evals = 1;
  const steps = spec.params.map(p => p[1]);
  for (let it = 0; it < (spec.iters || 6); it++) {
    let moved = false;
    for (let k = 0; k < spec.params.length; k++) {
      const [path, , lo, hi] = spec.params[k], v0 = getPath(P, path);
      for (const dir of [1, -1]) {
        const v = Math.min(hi, Math.max(lo, v0 + dir * steps[k])); if (v === v0) continue;
        setPath(P, path, v); const sc = fitScore(P, zones, spec.only); evals++;
        if (sc.s > best.s + 1e-5) { best = sc; moved = true; break; } setPath(P, path, v0);
      }
      if (getPath(P, path) === v0) steps[k] *= 0.6;
    }
    await new Promise(r => setTimeout(r, 0));
    if (!moved && steps.every((s, k) => s < spec.params[k][1] * 0.1)) break;
  }
  ST.P = P;
  const vals = Object.fromEntries(spec.params.map(([p]) => [p, +(+getPath(P, p)).toFixed(3)]));
  return { start: +start.s.toFixed(4), end: +best.s.toFixed(4), per: best.per, evals, vals };
};
// outline overlap of each zone with the current numbers (for the report)
window.zoneScores = async (zones, only) => { if (!ART.front) await loadArt(); const zz = zones.map(z => ({ ...z, mask: zoneMask(z) })); return fitScore(ST.P, zz, only).per; };
window.getP = () => ST.P;
