// The trees pilot page: turn one tree with a finger, pick the tree (leafy / fir) and the look (Coven today, Eleven Altars
// today, Look A, Look B), or see a small stand of 30 in the wind. One file, works offline (build_page.mjs).
// Light, haze and sky are the test meadow's own: Coven's dusk, or Eleven Altars' night near the blight (meadow_patches.mjs).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as G from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/geo.js';
import { MOODS } from '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/meadow_patches.mjs';
import OAK from './oak.json';
import FIR from './fir.json';
import COVEN from './coven_models.json';
import GROUND from './meadow_tex.js';

const Q = new URLSearchParams(location.search);
const S = { tree: Q.get('tree') || 'oak', look: Q.get('look') || 'A', view: Q.get('view') || 'turn', mood: Q.get('mood') || 'dusk', lod: Q.get('lod') || 'auto', gust: 0, still: Q.has('still') };
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2000);
const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.97;

// ------------------------------------------------------------------ the shared light, wind and colour (uniforms)
const U = {
  uTime: { value: 0 }, uWind: { value: new THREE.Vector4(1, 0.35, 1, 0) }, uGust: { value: new THREE.Vector4(-60, 14, 0, 0) },
  uHemiLo: { value: new THREE.Vector3() }, uHemiHi: { value: new THREE.Vector3() }, uMoonC: { value: new THREE.Vector3() },
  uMoonDir: { value: new THREE.Vector3(0.25, 0.5, 0.83).normalize() }, uFogColor: { value: new THREE.Color() }, uFogDensity: { value: 0.0021 },
  uCam: { value: new THREE.Vector3() }, uViv: { value: 0 }, uGain: { value: 1.9 }, uLeaf: { value: new THREE.Vector3(0.88, 1.12, 0.72) },
};
const COMMON = /* glsl */`
uniform float uTime; uniform vec4 uWind; uniform vec4 uGust; uniform vec3 uHemiLo, uHemiHi, uMoonC, uMoonDir, uFogColor, uCam;
uniform float uFogDensity, uViv, uGain; uniform vec3 uLeaf;
vec3 hemi(vec3 n){ return mix(uHemiLo, uHemiHi, n.y*0.5+0.5); }
vec3 fogIt(vec3 col, vec3 wp){ float d=distance(wp,uCam); float f=1.-exp(-pow(d*uFogDensity,1.6)); return mix(col,uFogColor,clamp(f,0.,1.)); }
// the wind: the meadow grass's own wave at the tree's foot (same direction, same rhythm), plus a gust band rolling along
// the wind (uGust: x where its front is, y how wide, z how strong; 0 = no gust)
vec3 windAt(vec3 root, vec3 p, vec2 sw, float sc){
  vec2 dir=normalize(uWind.xy);
  float g=sin(uTime*1.5+root.x*0.11+root.z*0.08)*0.5+sin(uTime*3.3+root.x*0.6)*0.12;
  float band=uGust.z*exp(-pow((dot(root.xz,dir)-uGust.x)/uGust.y,2.));
  float bend=sw.x*(0.3+0.55*g+1.6*band)*uWind.z*0.55*sc;
  vec3 off=vec3(dir.x,0.,dir.y)*bend; off.y-=abs(bend)*0.12*sw.x;
  float ph=dot(p,vec3(1.7,2.3,1.3));
  float fl=sw.y*(sin(uTime*4.3+ph)*0.5+sin(uTime*7.1+ph*1.7)*0.25)*0.045*(0.6+0.8*uWind.z+2.*band)*sc;
  return off+vec3(fl,fl*0.5,-fl*0.7);
}
`;
const LIGHT = /* glsl */`
vec3 shade(vec3 alb, vec3 n, float trans){ float ndl=dot(n,uMoonDir); float lit=max(ndl,0.)+max(-ndl,0.)*trans; return alb*(hemi(n)*2.2+uMoonC*lit*1.5); }
// near the blight: Eleven Altars' own vivid colours (teal and lilac), as the meadow does for its trees
vec3 vivid(vec3 c, float k){ float L=dot(c,vec3(0.3,0.5,0.2)); vec3 h=mix(vec3(0.55,1.35,1.05),vec3(1.15,0.85,1.7),k); return mix(c,L*h*1.5,uViv*0.8); }
`;
const VERT = (extra) => /* glsl */`${COMMON}
attribute vec2 sway; ${extra.attr || ''}
varying vec3 vN, vW; varying vec2 vUv; ${extra.vary || ''}
void main(){ mat4 m=modelMatrix;
  #ifdef USE_INSTANCING
  m=m*instanceMatrix;
  #endif
  vec3 root=m[3].xyz; float sc=length(m[0].xyz);
  vec4 w=m*vec4(position,1.); w.xyz+=windAt(root,w.xyz,sway,sc);
  vN=normalize(mat3(m)*normal); vW=w.xyz; vUv=uv; ${extra.main || ''}
  gl_Position=projectionMatrix*viewMatrix*w; }`;
const FINISH = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
function mat(vs, fs, uniforms = {}, opts = {}) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, ...uniforms }, vertexShader: vs, fragmentShader: COMMON + LIGHT + fs, side: THREE.DoubleSide, ...opts });
}
const texL = new THREE.TextureLoader();
const TEXC = {};
function tex(uri, repeat) { if (TEXC[uri]) return TEXC[uri]; const t = TEXC[uri] = texL.load(uri); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

// bark: Coven's bark picture, tiling up the trunk
const barkMat = (t) => mat(VERT({}), /* glsl */`uniform sampler2D map; varying vec3 vN, vW; varying vec2 vUv;
  void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 a=texture2D(map,vUv).rgb*uGain*1.1;
    vec3 col=shade(a,n,0.); gl_FragColor=vec4(fogIt(col,vW),1.); ${FINISH} }`, { map: { value: t } });
// cards: the baked clumps / boughs, cut out (no square edges); the flat ones show their underside from below
const cardMat = (t) => mat(VERT({ attr: 'attribute vec2 bk;', vary: 'varying vec2 vBk;', main: 'vBk=bk;' }), /* glsl */`uniform sampler2D map; varying vec3 vN, vW; varying vec2 vUv, vBk;
  void main(){ vec2 uv=vUv+(gl_FrontFacing?vec2(0.):vBk); vec4 a=texture2D(map,uv);
    vec3 fn=normalize(cross(dFdx(vW),dFdy(vW))); float edge=abs(dot(fn,normalize(uCam-vW)));
    if(a.a<mix(0.98,0.45,smoothstep(0.12,0.45,edge))) discard;
    vec3 n=normalize(vN); vec3 alb=vivid(a.rgb*uGain*uLeaf, fract(vW.x*0.05+vW.z*0.031)>0.6?1.:0.);
    vec3 col=shade(alb,n,0.45); gl_FragColor=vec4(fogIt(col,vW),1.); ${FINISH} }`, { map: { value: t } });
// Look B: the sculpt's colours on real chunky shapes, with Coven's leaf picture as a faint grain
const solidMat = (t) => mat(VERT({ attr: 'attribute vec3 color;', vary: 'varying vec3 vC; varying vec3 vP;', main: 'vC=color; vP=position;' }), /* glsl */`uniform sampler2D map; varying vec3 vN, vW, vC, vP; varying vec2 vUv;
  void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 an=abs(n); an/=an.x+an.y+an.z;
    vec3 d=texture2D(map,vP.yz*0.45).rgb*an.x+texture2D(map,vP.xz*0.45).rgb*an.y+texture2D(map,vP.xy*0.45).rgb*an.z;
    float L=dot(d,vec3(0.3,0.5,0.2)); vec3 c=pow(vC,vec3(2.2))*uGain*uLeaf*mix(1.,clamp(L/0.16,0.5,1.6),0.35);
    vec3 cv=vivid(c, fract(vP.x*0.13+vP.z*0.07)>0.55?1.:0.); vec3 col=shade(cv,n,0.3)+cv*uHemiHi*0.9*(0.5-0.5*n.y); /* light bounced up from the ground into the undersides */ gl_FragColor=vec4(fogIt(col,vW),1.); ${FINISH} }`, { map: { value: t } });
// Eleven Altars' trees as the meadow draws them: its own colours made natural away from the blight (covenize), its own sway
const eaMat = mat(`${COMMON}
  attribute float glow; attribute float sway; varying vec3 vC, vN, vW; varying float vG, vS;
  void main(){ mat4 m=modelMatrix;
    #ifdef USE_INSTANCING
    m=m*instanceMatrix;
    #endif
    vec4 w=m*vec4(position,1.); float ph=m[3].x*0.07+m[3].z*0.05;
    float wv=sway*(sin(uTime*1.2+ph)*0.6+sin(uTime*2.9+ph*3.+position.y)*0.25); w.x+=wv*0.35; w.z+=wv*0.2;
    vN=normalize(mat3(m)*normal); vC=color; vG=glow; vS=sway; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  /* glsl */`varying vec3 vC, vN, vW; varying float vG, vS;
  vec3 covenize(vec3 c){ float L=dot(c,vec3(0.3,0.5,0.2)); float s=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
    vec3 g=vec3(0.30,0.42,0.20)*(0.15+1.1*min(L,0.32)); return mix(c*vec3(1.0,0.97,0.9)*0.9,g,smoothstep(0.03,0.14,s)*0.92); }
  void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 bc=mix(covenize(vC),vC,uViv);
    float ndl=dot(n,uMoonDir); float lit=max(ndl,0.)+(vS>0.1?max(-ndl,0.)*0.35:0.);
    vec3 col=bc*(hemi(n)*2.2+uMoonC*lit*1.5); col+=bc*vG*mix(0.3,1.6,uViv)*0.9;
    gl_FragColor=vec4(fogIt(col,vW),1.); ${FINISH} }`, {}, { vertexColors: true });
eaMat.vertexColors = true;
// Coven's Forest Builder models as they are, in the same light (they do not sway in Coven)
const covenMat = mat(`${COMMON} attribute vec3 acolor; varying vec3 vC, vN, vW;
  void main(){ mat4 m=modelMatrix;
    #ifdef USE_INSTANCING
    m=m*instanceMatrix;
    #endif
    vec4 w=m*vec4(position,1.); vN=normalize(mat3(m)*normal); vC=acolor; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  /* glsl */`varying vec3 vC, vN, vW; void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; n=normalize(n+vec3(0.,0.55,0.));
    vec3 col=shade(vivid(pow(vC,vec3(2.2))*uGain,0.),n,0.3); gl_FragColor=vec4(fogIt(col,vW),1.); ${FINISH} }`);

// ------------------------------------------------------------------ the models
function arr(a) {
  const [dt, shape, b64] = a; const raw = atob(b64), u8 = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) u8[i] = raw.charCodeAt(i);
  const T = { float32: Float32Array, uint16: Uint16Array, uint32: Uint32Array, uint8: Uint8Array }[dt];
  return { a: new T(u8.buffer), w: shape[1] || 1 };
}
function geo(p) {
  const g = new THREE.BufferGeometry();
  const V = arr(p.V); g.setAttribute('position', new THREE.BufferAttribute(V.a, 3));
  if (p.N) g.setAttribute('normal', new THREE.BufferAttribute(arr(p.N).a, 3));
  if (p.UV) g.setAttribute('uv', new THREE.BufferAttribute(arr(p.UV).a, 2));
  g.setAttribute('sway', p.S ? new THREE.BufferAttribute(arr(p.S).a, 2) : new THREE.BufferAttribute(new Float32Array(V.a.length / 3 * 2), 2));
  if (p.BK) g.setAttribute('bk', new THREE.BufferAttribute(arr(p.BK).a, 2));
  if (p.C) g.setAttribute('color', new THREE.BufferAttribute(arr(p.C).a, 3, true));
  g.setIndex(new THREE.BufferAttribute(arr(p.F).a, 1)); g.computeBoundingSphere();
  return g;
}
const tris = (g) => g.index.count / 3;
// one kind = per level of detail, a list of [geometry, material]
function ours(D, look) {
  const t = { bark: tex(D.tex.bark, true), leaves: tex(D.tex.leaves), far: tex(D.tex.far), detail: tex(D.tex.detail, true) };
  const M = { bark: barkMat(t.bark), leaves: cardMat(t.leaves), far: cardMat(t.far), blobs: solidMat(t.detail) };
  return ['near', 'mid', 'far'].map((l) => Object.entries(D[look][l]).map(([k, p]) => [geo(p), M[k]]));
}
function eaKind(fn) { return G[fn]({ leaves: 60, strands: 140, whorls: 9, needles: 6, capRings: 10, capSeg: 24, fernLeaflets: 6, bushLeaves: 90 }).map((b) => [[b.build(), eaMat]]); }
function covenKind(m) {
  const un = (x) => {
    const raw = atob(x.data), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const n = x.corners, i16 = new Int16Array(bytes.buffer, 0, n * 3), i8 = new Int8Array(bytes.buffer, n * 6, n * 4), u8 = new Uint8Array(bytes.buffer, n * 10, n * 4);
    const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) pos[i] = i16[i] * x.reach / 32767;
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { nrm[i * 3 + c] = i8[i * 4 + c] / 127; col[i * 3 + c] = u8[i * 4 + c] / 255; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('acolor', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes.buffer, n * 14, x.triangles * 3), 1)); return g;
  };
  return ['near', 'mid', 'far'].map((l) => [[un(m[l]), covenMat]]);
}
const KINDS = {
  oak: { coven: covenKind(COVEN.oak), ea: eaKind('oakLODs'), A: ours(OAK, 'A'), B: ours(OAK, 'B'), H: OAK.height },
  fir: { coven: covenKind(COVEN.fir), ea: eaKind('pineLODs'), A: ours(FIR, 'A'), B: ours(FIR, 'B'), H: FIR.height },
};
const LOOKNAME = { coven: 'Coven today', ea: 'Eleven Altars today', A: 'Look A', B: 'Look B' };
const LODD = [30, 110, 330];        // the meadow's phone distances (metres) for near / middle / far

// ------------------------------------------------------------------ ground, sky, the witch's height
function ground(size, seg, slope, blight) {
  const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, hAt(x, z, slope)); }
  g.computeVertexNormals();
  const m = mat(`${COMMON} varying vec3 vN, vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vN=normal; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    /* glsl */`uniform sampler2D map; varying vec3 vN, vW; void main(){ vec3 n=normalize(vN);
      vec3 t=mix(texture2D(map,vW.xz/4.).rgb,texture2D(map,vW.xz/17.+0.37).rgb,0.4)*vec3(0.9,1.0,0.72)*4.2*0.55;
      if(uViv>0.5){ float v=1.-smoothstep(0.,0.07,abs(sin(vW.x*0.21+2.*sin(vW.z*0.13))*sin(vW.z*0.17+1.3*sin(vW.x*0.09)))); t=vec3(0.035,0.02,0.045)+t*0.2+vec3(0.9,0.1,0.7)*v*0.35; }
      vec3 col=t*(hemi(n)*1.6+uMoonC*max(dot(n,uMoonDir),0.)*1.1); gl_FragColor=vec4(fogIt(col,vW),1.); ${FINISH} }`,
    { map: { value: tex(GROUND.grass, true) } });
  const mesh = new THREE.Mesh(g, m); return mesh;
}
function hAt(x, z, slope) { return x * slope + Math.sin(x * 0.11 + 1) * 0.6 + Math.sin(z * 0.13) * 0.5 + Math.sin((x + z) * 0.31) * 0.15; }
function witch() {   // a plain 1.7 m figure (not a witch model: only her height), pale so it shows at dusk
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: '#e8d8b0' });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.26, 1.42, 10), m); body.position.y = 0.71;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), m); head.position.y = 1.56; g.add(body, head);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.7, 0.03), new THREE.MeshBasicMaterial({ color: '#ff5050' })); bar.position.set(0.45, 0.85, 0); g.add(bar);
  return g;
}
const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
  uniforms: { uFogColor: U.uFogColor, uTop: { value: new THREE.Vector3() } },
  vertexShader: 'varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform vec3 uFogColor; uniform vec3 uTop; varying vec3 vD; void main(){ vec3 c=mix(uFogColor*1.05,uTop,smoothstep(-0.05,0.85,vD.y)); gl_FragColor=vec4(c,1.); ${FINISH} }` }));
scene.add(sky);

function setMood(k) {   // 0 Coven's dusk, 1 Eleven Altars' night by the blight (meadow_look.js's own blend)
  const A = MOODS.coven, B = MOODS.ea, l = (a, b) => a + (b - a) * k, l3 = (o, a, b) => o.set(l(a[0], b[0]), l(a[1], b[1]), l(a[2], b[2]));
  l3(U.uHemiLo.value, A.hemiLo, B.hemiLo); l3(U.uHemiHi.value, A.hemiHi, B.hemiHi); l3(U.uMoonC.value, A.moon, B.moon);
  const f = new THREE.Vector3(); l3(f, A.fog, B.fog); U.uFogColor.value.setRGB(f.x, f.y, f.z, THREE.LinearSRGBColorSpace);
  l3(sky.material.uniforms.uTop.value, A.skyTop, B.skyTop); U.uViv.value = k;
  U.uFogDensity.value = 0.0031 * l(A.fogK, B.fogK); renderer.toneMappingExposure = l(A.exposure, B.exposure);
}

// ------------------------------------------------------------------ what is shown
let world = new THREE.Group(); scene.add(world);
const lodOf = (d) => S.lod !== 'auto' ? ['near', 'mid', 'far'].indexOf(S.lod) : d < LODD[0] ? 0 : d < LODD[1] ? 1 : 2;
let stand = null;
function placeTrees(list) {
  // list: [{kind, look, x, z, s, rot}] -> one instanced mesh per (kind, look, level, part); levels picked by distance
  const groups = new Map();
  for (const t of list) for (let l = 0; l < 3; l++) for (let p = 0; p < KINDS[t.kind][t.look][l].length; p++) {
    const key = t.kind + t.look + l + '_' + p; if (!groups.has(key)) groups.set(key, { t, l, p, items: [] }); groups.get(key).items.push(t);
  }
  const meshes = [];
  for (const g of groups.values()) {
    const [geom, m] = KINDS[g.t.kind][g.t.look][g.l][g.p];
    const im = new THREE.InstancedMesh(geom, m, g.items.length); im.frustumCulled = false; im.userData = { l: g.l, items: g.items }; world.add(im); meshes.push(im);
  }
  return meshes;
}
const M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), V3 = new THREE.Vector3(), SC = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function updateLods(meshes) {
  for (const im of meshes) {
    let n = 0;
    for (const t of im.userData.items) {
      const d = Math.hypot(t.x - camera.position.x, t.y - camera.position.y, t.z - camera.position.z);
      if (lodOf(d) !== im.userData.l) continue;
      M4.compose(V3.set(t.x, t.y - 0.05, t.z), QQ.setFromAxisAngle(UP, t.rot), SC.setScalar(t.s)); im.setMatrixAt(n++, M4);
    }
    im.count = n; im.instanceMatrix.needsUpdate = true;
  }
}
let meshes = [];
function build() {
  scene.remove(world); world = new THREE.Group(); scene.add(world);
  setMood(S.mood === 'blight' ? 1 : 0);
  const slope = S.view === 'turn' ? 0.27 : 0.12;
  if (S.view === 'turn') {
    world.add(ground(40, 40, slope));
    meshes = placeTrees([{ kind: S.tree, look: S.look, x: 0, y: hAt(0, 0, slope), z: 0, s: 1, rot: 0.6 }]);
    const w = witch(); w.position.set(-3.2, hAt(-3.2, 2.6, slope), 2.6); world.add(w);
  } else if (S.view === 'lineup') {   // the four looks side by side at true size
    world.add(ground(120, 60, 0.0));
    const list = ['coven', 'ea', 'A', 'B'].map((lk, i) => ({ kind: S.tree, look: lk, x: (i - 1.5) * (S.tree === 'oak' ? 15 : 10), z: 0, s: 1, rot: 0.6 }));
    list.forEach((t) => (t.y = hAt(t.x, t.z, 0)));
    meshes = placeTrees(list);
    for (const t of list) { const w = witch(); w.position.set(t.x + 3.5, hAt(t.x + 3.5, 4, 0), 4); world.add(w); }
  } else {
    world.add(ground(160, 80, slope));
    const R = mulberry(7), list = [];
    while (list.length < 30) {
      const x = (R() - 0.5) * 70, z = (R() - 0.5) * 70 - 10;
      if (Math.hypot(x, z - 18) < 9 || list.some((t) => Math.hypot(t.x - x, t.z - z) < (S.tree === 'oak' ? 8 : 5.5))) continue;
      list.push({ kind: S.tree, look: S.look, x, z, y: hAt(x, z, slope), s: 0.75 + R() * 0.6, rot: R() * 6.28 });
    }
    meshes = placeTrees(list);
    const w = witch(); w.position.set(1, hAt(1, 14, slope), 14); world.add(w);
  }
  ui();
}
function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function frameCam() {
  const H = KINDS[S.tree].H, sl = S.view === 'turn' ? 0.27 : 0.12;
  if (S.view === 'turn') { controls.target.set(0, H * 0.45, 0); camera.position.set(H * 1.1, H * 0.5, H * 1.5); }
  else if (S.view === 'lineup') { controls.target.set(0, H * 0.45, 0); camera.position.set(0, H * 0.55, H * 3.6); }
  else { controls.target.set(0, hAt(0, -5, sl) + 3, -5); camera.position.set(4, hAt(4, 30, sl) + 9, 34); }
  controls.update();
}

// ------------------------------------------------------------------ the screen: few buttons, the triangles in a corner
const css = document.createElement('style'); css.textContent = `body{margin:0;overflow:hidden;background:#000;font:14px system-ui,sans-serif;color:#eee}
#bar{position:fixed;left:0;right:0;bottom:0;padding:8px;display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:none}
.row{display:flex;gap:6px;pointer-events:auto}.row button{background:#0008;color:#ddd;border:1px solid #fff3;border-radius:16px;padding:7px 11px;font:inherit}
.row button.on{background:#e8d8b0;color:#222}#tri{position:fixed;left:8px;top:6px;font-size:12px;opacity:.8;pointer-events:none}
#name{position:fixed;right:8px;top:6px;font-size:12px;opacity:.8;text-align:right;pointer-events:none}`;
document.head.appendChild(css);
const bar = document.createElement('div'); bar.id = 'bar'; document.body.appendChild(bar);
const tri = document.createElement('div'); tri.id = 'tri'; document.body.appendChild(tri);
const nm = document.createElement('div'); nm.id = 'name'; document.body.appendChild(nm);
function row(items, key, onSet) {
  const r = document.createElement('div'); r.className = 'row';
  for (const [v, label] of items) { const b = document.createElement('button'); b.textContent = label; if (S[key] === v) b.className = 'on'; b.onclick = () => { if (onSet) onSet(v); else { S[key] = v; build(); if (key === 'view' || key === 'tree') frameCam(); } }; r.appendChild(b); }
  return r;
}
function ui() {
  bar.innerHTML = '';
  if (S.still) return;
  const r3 = [['turn', 'Turn'], ['stand', 'Stand']];
  if (S.view === 'stand') { bar.appendChild(row([['dusk', 'Dusk'], ['blight', 'Near blight']], 'mood')); }
  bar.appendChild(row([['coven', 'Coven'], ['ea', '11 Altars'], ['A', 'A'], ['B', 'B']], 'look'));
  const rr = row([['oak', 'Leafy'], ['fir', 'Fir'], ...r3], 'tree');
  [...rr.children].forEach((b, i) => { if (i >= 2) { b.className = S.view === r3[i - 2][0] ? 'on' : ''; b.onclick = () => { S.view = r3[i - 2][0]; build(); frameCam(); }; } });
  if (S.view === 'stand') { const g = document.createElement('button'); g.textContent = 'Gust'; g.onclick = () => { S.gust = performance.now(); }; rr.appendChild(g); }
  bar.appendChild(rr);
  nm.textContent = (S.tree === 'oak' ? 'Leafy tree' : 'Fir') + ' · ' + LOOKNAME[S.look];
}

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const clock = new THREE.Clock();
function draw() {
  U.uCam.value.copy(camera.position);
  updateLods(meshes);
  renderer.render(scene, camera);
  const levels = meshes.reduce((a, m) => (m.count ? a.add(['near', 'middle', 'far'][m.userData.l]) : a), new Set());
  tri.textContent = renderer.info.render.triangles.toLocaleString('en') + ' triangles' + (S.view === 'turn' ? ' · ' + [...levels].join(', ') : '');
}
function loop() {
  requestAnimationFrame(loop); if (S.still) return;
  const dt = clock.getDelta(); U.uTime.value += dt;
  // a gust: a band of stronger wind rolling across the stand along the wind, over about 6 seconds
  if (S.gust) { const k = (performance.now() - S.gust) / 6000; U.uGust.value.set(-60 + k * 140, 14, k < 1 ? 1 : 0, 0); if (k >= 1) S.gust = 0; }
  controls.update(); draw();
}
// for the test pictures: set everything and draw once
window.TREES = {
  S, U, camera, controls, KINDS,
  shot(o) {
    Object.assign(S, { tree: 'oak', look: 'A', view: 'turn', mood: 'dusk', lod: 'auto', gust: 0 }, o.S || {}); build();
    if (o.cam) { camera.position.set(...o.cam.pos); controls.target.set(...o.cam.target); camera.fov = o.cam.fov || 50; camera.updateProjectionMatrix(); controls.update(); } else frameCam();
    U.uTime.value = o.time ?? 0; U.uGust.value.set(...(o.gust || [-60, 14, 0, 0]));
    draw(); return { tris: renderer.info.render.triangles };
  },
  counts() { const o = {}; for (const [k, K] of Object.entries(KINDS)) for (const lk of ['coven', 'ea', 'A', 'B']) o[k + '.' + lk] = K[lk].map((l) => l.reduce((a, [g]) => a + tris(g), 0)); return o; },
};
build(); frameCam(); loop();
window.READY = true;
