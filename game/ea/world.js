import * as THREE from 'three';
import { noise, fbm, rng, smooth } from './noise.js';
import * as G from './geo.js';

import { MESAS, GORGE, PLATEAU, GROTTO, HILLS, ISLET, LEVEL, KEEPOUT, WELLSTAIR, NOGRASS, gorgeDist } from './layout.js';
export const SIZE = 2000, HALF = 1000, N = 1280, WL = 3;
// The valley is a ten-sided bowl (ten zones, ten-pointed stars), its corners softened so it reads as round from far off.
// edgeD is 0 at the middle, 1 at the rim's crest (the decagon's flat sides sit APO metres out).
export const APO = 970;
const DEC = Array.from({ length: 10 }, (_, k) => [Math.cos(k * Math.PI / 5), Math.sin(k * Math.PI / 5)]);
export function edgeD(x, z) { let s = 0; for (const [c, n] of DEC) { const d = x * c + z * n; if (d > 0) { const u = d / APO; s += u ** 24; } } return s ** (1 / 24); }
export const SPIRES = [{ x: 390, z: -280, name: 'Ember Spire' }, { x: -430, z: -230, name: 'Hollow Spire' }, { x: 110, z: 470, name: 'Tide Spire' }];
export const SPAWN = { x: 0, z: -525 };
export const LAKE = { x: -270, z: 210, r: 135 };
export const ALTARS = [
  { x: 0, z: -470, kind: 'moon', name: 'Moon Circle Altar', rot: Math.PI },
  { x: -110, z: 300, kind: 'root', name: 'Rootcradle Altar', rot: 0.8 },
  { x: 250, z: -80, kind: 'stump', name: 'Hollow Stump Altar', rot: -1.2 },
  { x: -520, z: 80, kind: 'glowcap', name: 'Glowcap Altar', rot: 1.8 },
  { x: 470, z: 330, kind: 'thorn', name: 'Thornroot Altar', rot: 2.6 },
  // six more, in the style of the Hollow Weir sites
  { x: -40, z: 620, kind: 'votive', name: "Borrowed Flame Altar", rot: 3.077 },
  { x: -300, z: -420, kind: 'bell', name: "Briar Bell Altar", rot: 0.620 },
  { x: -420, z: 201, kind: 'basin', name: "Glasswater Altar", rot: -1.571 },
  { x: 200, z: -600, kind: 'loom', name: "Weaver's Altar", rot: -0.322 },
  { x: 300, z: 600, kind: 'orrery', name: "Star Orrery Altar", rot: -2.678 },
  { x: -560, z: -470, kind: 'graft', name: "Alderroot Altar", rot: 0.873 },
];

export const U = {
  uTime: { value: 0 }, uRift: { value: 1 },
  uSpire: { value: SPIRES.map(s => new THREE.Vector4(s.x, s.z, 0, 1)) },
  uFogColor: { value: new THREE.Color('#2b2550') }, uFogDensity: { value: 0.0021 },
  uMoonDir: { value: new THREE.Vector3(0.25, 0.5, 0.83).normalize() },
  uCam: { value: new THREE.Vector3() }, uPlayer: { value: new THREE.Vector3() }, uAlly: { value: new THREE.Vector3(1e5, 0, 1e5) },
  uH: { value: null }, uB: { value: null }, uSize: { value: SIZE },
  uCave: { value: new THREE.Vector4(GROTTO.x, GROTTO.z, GROTTO.r + 11, PLATEAU.h - 1.5) }, // the cave under the falls plateau: walls in shadow
  uSites: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 1, 0)) }, // the witches' own altars: x, z, radius, on
};

export const GLSL = /* glsl */`
uniform float uTime; uniform float uRift; uniform vec4 uSpire[3];
uniform vec3 uFogColor; uniform float uFogDensity; uniform vec3 uMoonDir; uniform vec3 uCam; uniform vec3 uPlayer; uniform vec3 uAlly;
uniform sampler2D uH; uniform sampler2D uB; uniform float uSize; uniform vec4 uSites[3]; uniform vec4 uCave;
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  float a=hash12(i), b=hash12(i+vec2(1,0)), c=hash12(i+vec2(0,1)), d=hash12(i+vec2(1,1));
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
vec2 hmUV(vec2 p){ return (p/uSize+0.5)*(1023./1024.)+0.5/1024.; }
float curseAt(vec2 p){
  float c=(1.-smoothstep(80.,320.,length(p)))*uRift;
  for(int i=0;i<3;i++){ float d=distance(p,uSpire[i].xy);
    float s=(1.-smoothstep(25.,200.,d))*uSpire[i].w*smoothstep(uSpire[i].z-25.,uSpire[i].z,d);
    c=max(c,s); }
  return clamp(c*(0.7+0.6*vnoise(p*0.025)),0.,1.);
}
vec3 fogIt(vec3 col, vec3 wp){ float d=distance(wp,uCam); float f=1.-exp(-pow(d*uFogDensity,1.6));
  f*= 1.-0.35*smoothstep(10.,120.,wp.y); return mix(col,uFogColor,clamp(f,0.,1.)); }
vec3 hemi(vec3 n){ return mix(vec3(0.05,0.06,0.03), vec3(0.16,0.14,0.34), n.y*0.5+0.5); }
const vec3 MOON = vec3(0.62,0.62,0.95);
`;
const FINISH = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

// ---------------- height + biome ----------------
function baseH(x, z) {
  let h = 10 + fbm(x * 0.0028, z * 0.0028, 5) * 24;
  const r = 1 - Math.abs(noise(x * 0.006 + 31, z * 0.006 - 7) * 2 - 1);
  h += r * r * 16 * Math.max(0, fbm(x * 0.0015 + 90, z * 0.0015, 2) + 0.2);
  const d = edgeD(x, z);
  const e = smooth(0.8, 0.98, d); h += e * e * 150 + e * fbm(x * 0.01, z * 0.01, 3) * 35;
  const rr = Math.hypot(x, z);
  const bowl = 1 - smooth(35, 115, rr);
  h = h * (1 - bowl) + (-3 + rr * 0.06) * bowl;
  h += Math.exp(-(((rr - 120) / 22) ** 2)) * 9;
  return h;
}
// the new landforms: south-west hills, three stepped mesas, the falls plateau, the gorge and the cave pit under the plateau
for (const m of MESAS) m.base = baseH(m.x, m.z);
function landforms(x, z, h) {
  const hd = Math.hypot(x - HILLS.x, z - HILLS.z);
  if (hd < HILLS.r) h += HILLS.amp * (1 - smooth(HILLS.r * 0.45, HILLS.r, hd)) * (fbm(x * 0.011 + 7, z * 0.011 - 3, 3) + 0.3);
  for (const m of MESAS) {
    const d = Math.hypot(x - m.x, z - m.z) * (1 + 0.1 * fbm(x * 0.03 + m.x, z * 0.03, 2)); if (d > m.r + 30) continue;
    const ledge = m.base + m.h * 0.42 + fbm(x * 0.08, z * 0.08, 2) * 0.8, top = m.base + m.h + fbm(x * 0.05 + 3, z * 0.05, 2) * 1.2;
    h = Math.max(h, h + (ledge - h) * smooth(m.r + 24, m.r + 13, d)); h = Math.max(h, h + (top - h) * smooth(m.r + 4, m.r - 3, d));
  }
  { const d = Math.hypot(x - PLATEAU.x, z - PLATEAU.z) * (1 + 0.08 * fbm(x * 0.02, z * 0.02 + 9, 2)); if (d < PLATEAU.r) { const top = PLATEAU.h + fbm(x * 0.04, z * 0.04, 3) * 1.6; h = Math.max(h, h + (top - h) * smooth(PLATEAU.r, PLATEAU.r - 20, d)); } }
  { const g = gorgeDist(x, z); const k = 1 - smooth(GORGE.halfWidth, GORGE.halfWidth + GORGE.wall, g.d + 1.6 * fbm(x * 0.09, z * 0.09, 2)); if (k > 0) h = Math.min(h, h + (WL - 0.6 + 0.25 * fbm(x * 0.3, z * 0.3, 2) - h) * k); }
  { const d = Math.hypot(x - GROTTO.x, z - GROTTO.z); const k = 1 - smooth(GROTTO.r, GROTTO.r + 7, d + 1.2 * fbm(x * 0.12, z * 0.12, 2)); if (k > 0) h = Math.min(h, h + (GROTTO.floor + 0.25 * fbm(x * 0.4, z * 0.4, 2) + 0.06 * Math.max(0, d - 6) - h) * k); }
  return h;
}
function rawH(x, z) {
  let h = landforms(x, z, baseH(x, z));
  const lr = Math.hypot(x - LAKE.x, z - LAKE.z) / LAKE.r;
  const lake = 1 - smooth(0.55, 1.0, lr + fbm(x * 0.02, z * 0.02, 2) * 0.15);
  h = h * (1 - lake) + (WL - 6) * lake;
  const id = Math.hypot(x - ISLET.x, z - ISLET.z); if (id < ISLET.r) h = Math.max(h, h + (WL + 3.2 + fbm(x * 0.06, z * 0.06, 2) * 1.5 - h) * smooth(ISLET.r, ISLET.r - 11, id));
  return h;
}
const FLAT = [...SPIRES.map(s => ({ x: s.x, z: s.z, r0: 24, r1: 48 })), { x: SPAWN.x, z: SPAWN.z, r0: 18, r1: 40 }, ...ALTARS.map(a => ({ x: a.x, z: a.z, r0: 7, r1: 18 })), ...LEVEL];
FLAT.forEach(f => { f.h = Math.max(rawH(f.x, f.z), WL + 2.5); });
function heightFn(x, z) {
  let h = rawH(x, z);
  for (const f of FLAT) { const k = 1 - smooth(f.r0, f.r1, Math.hypot(x - f.x, z - f.z)); if (k > 0) h = h * (1 - k) + f.h * k; }
  { const d = Math.hypot(x - WELLSTAIR.x, z - WELLSTAIR.z); if (d < WELLSTAIR.r + 4) h -= WELLSTAIR.depth * (1 - smooth(WELLSTAIR.r + 0.5, WELLSTAIR.r + 3.5, d)); } // the well shaft (lined with masonry by landmarks.js)
  return h;
}

export class World {
  constructor(scene, Q) { this.scene = scene; this.Q = Q; this.stats = { world: 0, kinds: {} }; }

  async build(progress) {
    const HM = this.HM = new Float32Array(N * N), BM = this.BM = new Uint8Array(N * N * 4);
    const step = SIZE / (N - 1);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) HM[j * N + i] = heightFn(-HALF + i * step, -HALF + j * step);
      if (j % 128 === 0) await progress('Shaping the land', j / N * 0.3);
    }
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const x = -HALF + i * step, z = -HALF + j * step, h = HM[j * N + i];
        const hx = HM[j * N + Math.min(N - 1, i + 1)] - HM[j * N + Math.max(0, i - 1)];
        const hz = HM[Math.min(N - 1, j + 1) * N + i] - HM[Math.max(0, j - 1) * N + i];
        const slope = Math.hypot(hx, hz) / (2 * step);
        const edge = edgeD(x, z);
        const forest = smooth(-0.08, 0.3, fbm(x * 0.0045 + 50, z * 0.0045 - 20, 3)) * (1 - smooth(0.88, 0.97, edge));
        const rock = Math.max(smooth(0.55, 1.0, slope), smooth(0.85, 0.97, edge) * 0.8);
        const dry = smooth(WL + 0.2, WL + 1.0, h);
        const lush = 0.75 + 0.25 * noise(x * 0.02, z * 0.02);
        let aClear = 1; for (const a of ALTARS) aClear = Math.min(aClear, smooth(3.2, 5.5, Math.hypot(x - a.x, z - a.z)));
        aClear = Math.min(aClear, smooth(GROTTO.r + 2, GROTTO.r + 9, Math.hypot(x - GROTTO.x, z - GROTTO.z)));
        const grass = dry * (1 - rock) * (0.45 + 0.55 * (1 - forest * 0.6)) * lush * (0.15 + 0.85 * aClear) * smooth(GROTTO.r + 1, GROTTO.r + 8, Math.hypot(x - GROTTO.x, z - GROTTO.z)) * NOGRASS.reduce((m, c) => m * smooth(c.r - 0.3, c.r + 1.2, Math.hypot(x - c.x, z - c.z)), 1);
        const flowers = (1 - forest) * grass * smooth(0.42, 0.7, noise(x * 0.012 + 300, z * 0.012));
        const k = (j * N + i) * 4;
        BM[k] = grass * 255; BM[k + 1] = forest * 255; BM[k + 2] = flowers * 255; BM[k + 3] = rock * 255;
      }
      if (j % 128 === 0) await progress('Painting the meadows', 0.3 + j / N * 0.2);
    }
    const ht = new THREE.DataTexture(THREE.DataUtils ? toHalf(HM) : HM, N, N, THREE.RedFormat, THREE.HalfFloatType);
    ht.magFilter = ht.minFilter = THREE.LinearFilter; ht.needsUpdate = true;
    const bt = new THREE.DataTexture(BM, N, N, THREE.RGBAFormat);
    bt.magFilter = bt.minFilter = THREE.LinearFilter; bt.needsUpdate = true;
    U.uH.value = ht; U.uB.value = bt;
    this.tileDensity();
    this.makeSky(); this.makeTerrain(); this.makeWater(); this.makeFireflies();
    await progress('Sowing grass', 0.55);
    this.makeGrass();
    await progress('Growing the trees', 0.6);
    await this.makeKinds(progress);
    this.count();
  }

  // bilinear CPU height sampler (same grid as the GPU texture)
  h(x, z) {
    const gx = Math.min(N - 1.001, Math.max(0, (x + HALF) / SIZE * (N - 1))), gz = Math.min(N - 1.001, Math.max(0, (z + HALF) / SIZE * (N - 1)));
    const i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, H = this.HM;
    const a = H[j * N + i], b = H[j * N + i + 1], c = H[(j + 1) * N + i], d = H[(j + 1) * N + i + 1];
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  }
  b(x, z, ch) {
    const i = Math.round(Math.min(N - 1, Math.max(0, (x + HALF) / SIZE * (N - 1)))), j = Math.round(Math.min(N - 1, Math.max(0, (z + HALF) / SIZE * (N - 1))));
    return this.BM[(j * N + i) * 4 + ch] / 255;
  }
  normal(x, z) { const e = 1; return new THREE.Vector3(this.h(x - e, z) - this.h(x + e, z), 2 * e, this.h(x, z - e) - this.h(x, z + e)).normalize(); }
  curse(x, z) {
    let c = (1 - smooth(80, 320, Math.hypot(x, z))) * U.uRift.value;
    U.uSpire.value.forEach(s => { const d = Math.hypot(x - s.x, z - s.y); c = Math.max(c, (1 - smooth(25, 200, d)) * s.w * smooth(s.z - 25, s.z, d)); });
    return c;
  }

  tileDensity() {
    const T = this.TILE = 8, n = this.TN = SIZE / T;
    this.td = new Float32Array(n * n); this.tf = new Float32Array(n * n); this.th = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let g = 0, f = 0, hh = 0;
      for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) { const x = -HALF + i * T + (a + 0.5) * T / 3, z = -HALF + j * T + (c + 0.5) * T / 3; g += this.b(x, z, 0); f += this.b(x, z, 2); hh += this.h(x, z); }
      this.td[j * n + i] = g / 9; this.tf[j * n + i] = f / 9; this.th[j * n + i] = hh / 9;
    }
  }

  makeSky() {
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U, uFreed: { value: 0 } }, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }`,
      fragmentShader: GLSL + `uniform float uFreed; varying vec3 vD;
      float h3(vec3 p){ p=fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      void main(){ vec3 d=normalize(vD); float y=d.y;
        vec3 col=mix(uFogColor*1.05, vec3(0.012,0.008,0.035), smoothstep(-0.05,0.55,y));
        col=mix(col, vec3(0.06,0.14,0.10), smoothstep(0.0,0.2,y)*(1.-smoothstep(0.2,0.5,y))*0.35);
        // milky band
        vec3 bandN=normalize(vec3(0.3,0.25,-0.9)); float band=exp(-pow(dot(d,bandN)*5.,2.));
        float neb=vnoise(d.xz*7.+d.y*3.)*vnoise(d.xy*13.+3.);
        col+= band*(vec3(0.16,0.07,0.28)*neb*2.+vec3(0.05,0.08,0.10)*vnoise(d.yz*20.))*smoothstep(-0.05,0.2,y);
        // stars
        vec3 g=floor(d*260.); float s=h3(g); float tw=0.6+0.4*sin(uTime*2.+s*50.);
        float star=smoothstep(0.9965,1.,s)*tw*smoothstep(-0.02,0.15,y);
        vec3 f=fract(d*260.)-0.5; star*=smoothstep(0.5,0.,length(f));
        col+= star*mix(vec3(1.,0.85,1.),vec3(0.7,0.9,1.),fract(s*13.))*3.;
        // moon (crescent)
        float md=dot(d,uMoonDir); float disk=smoothstep(0.9965,0.9972,md);
        vec3 off=normalize(uMoonDir+vec3(0.035,0.02,-0.02)); float shadow=smoothstep(0.9968,0.9976,dot(d,off));
        float crater=0.8+0.2*vnoise(d.xy*900.);
        col+= disk*(1.-shadow*0.95)*vec3(1.,0.95,1.05)*1.6*crater;
        col+= pow(max(md,0.),60.)*vec3(0.25,0.2,0.45)*0.6 + pow(max(md,0.),8.)*vec3(0.05,0.04,0.1);
        // the unbound star constellation
        if(uFreed>0.){ vec3 cd=normalize(vec3(0.,0.8,0.6)); float r=acos(clamp(dot(d,cd),-1.,1.));
          float ring=smoothstep(0.004,0.,abs(r-0.09))*0.5; for(int i=0;i<9;i++){ float a=float(i)*0.698+uTime*0.02; vec3 sp=normalize(cd+0.09*(cos(a)*vec3(1,0,0)+sin(a)*normalize(cross(cd,vec3(1,0,0)))));
          ring+=smoothstep(0.9999,1.,dot(d,sp))*6.; } col+=ring*uFreed*vec3(1.,0.85,0.6); }
        gl_FragColor=vec4(col,1.); ${FINISH} }`,
    });
    this.skyMat = m;
    const s = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), m); s.frustumCulled = false; s.renderOrder = -10;
    this.sky = s; this.scene.add(s);
  }

  makeTerrain() {
    const seg = this.Q.terrainSeg;
    const g = new THREE.PlaneGeometry(SIZE, SIZE, seg, seg); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, this.h(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    this.terrainTris = seg * seg * 2;
    const m = new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: `varying vec3 vW; varying vec3 vN; void main(){ vW=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
      fragmentShader: GLSL + `varying vec3 vW; varying vec3 vN;
      void main(){ vec4 b=texture2D(uB,hmUV(vW.xz)); vec3 n=normalize(vN);
        float fd=smoothstep(40.,160.,distance(vW,uCam)); float n1=mix(vnoise(vW.xz*0.35),0.5,fd*0.7), n2=vnoise(vW.xz*0.05), n3=mix(vnoise(vW.xz*1.9),0.5,fd);
        vec3 moss=mix(vec3(0.05,0.12,0.04),vec3(0.08,0.17,0.05),n2);
        vec3 litter=mix(vec3(0.035,0.04,0.025),vec3(0.08,0.04,0.09),n1);
        vec3 rockc=mix(vec3(0.07,0.065,0.095),vec3(0.13,0.12,0.16),n3);
        vec3 c=mix(moss,litter,b.g); c=mix(c,vec3(0.11,0.06,0.16),smoothstep(0.6,0.85,n2)*0.5*(1.-b.g));
        c=mix(c,rockc,max(b.a,smoothstep(0.65,0.45,n.y)));
        c=mix(c,vec3(0.05,0.04,0.035),1.-smoothstep(${(WL - 0.3).toFixed(2)},${(WL + 0.9).toFixed(2)},vW.y));
        c*=0.75+0.5*n3;
        float cu=curseAt(vW.xz);
        c=mix(c,vec3(0.03,0.012,0.045),cu*0.85);
        float vein=smoothstep(0.05,0.,abs(vnoise(vW.xz*0.08)-0.5))+0.6*smoothstep(0.035,0.,abs(vnoise(vW.xz*0.21+5.)-0.5));
        vec3 glow=vec3(1.,0.12,0.9)*vein*cu*(0.7+0.5*sin(uTime*2.+vW.x*0.05+vW.z*0.03))*1.6;
        float ndl=max(dot(n,uMoonDir),0.);
        vec3 col=c*(hemi(n)*2.2+MOON*ndl*1.6)+glow;
        float cv=(1.-smoothstep(uCave.z*0.8,uCave.z,distance(vW.xz,uCave.xy)))*step(vW.y,uCave.w);
        col=mix(col,c*vec3(0.25,0.32,0.5)*0.5+vec3(0.02,0.05,0.08)*vnoise(vW.xz*0.7+vW.y),cv*0.9);
        // healed areas get faint golden motes on the ground
        gl_FragColor=vec4(fogIt(col,vW),1.); ${FINISH} }`,
    });
    const t = new THREE.Mesh(g, m); t.frustumCulled = false; this.scene.add(t); this.terrain = t;
  }

  makeWater() {
    const g = new THREE.PlaneGeometry(SIZE, SIZE, 1, 1); g.rotateX(-Math.PI / 2);
    const m = new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false,
      vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: GLSL + `varying vec3 vW;
      void main(){ float d=${WL}.-texture2D(uH,hmUV(vW.xz)).r; if(d<-0.2) discard;
        vec2 p=vW.xz; float e=0.4;
        float a=vnoise(p*0.35+uTime*0.3)+vnoise(p*0.9-uTime*0.45)*0.5;
        float bx=vnoise((p+vec2(e,0.))*0.35+uTime*0.3)+vnoise((p+vec2(e,0.))*0.9-uTime*0.45)*0.5;
        float bz=vnoise((p+vec2(0.,e))*0.35+uTime*0.3)+vnoise((p+vec2(0.,e))*0.9-uTime*0.45)*0.5;
        vec3 n=normalize(vec3((a-bx)*0.8,1.,(a-bz)*0.8));
        vec3 v=normalize(uCam-vW); float fr=pow(1.-max(dot(n,v),0.),3.);
        vec3 deep=vec3(0.01,0.04,0.06), sky=uFogColor*1.4;
        vec3 col=mix(deep,sky,0.25+0.75*fr);
        float sp=pow(max(dot(reflect(-v,n),uMoonDir),0.),180.); col+=sp*vec3(1.,0.95,1.2)*6.;
        float cu=curseAt(p); col=mix(col,vec3(0.06,0.0,0.08),cu*0.7)+vec3(0.8,0.1,0.9)*cu*smoothstep(0.62,0.7,vnoise(p*0.2+uTime*0.1))*0.6;
        float shore=smoothstep(0.,0.5,d);
        col+=(1.-shore)*vec3(0.3,0.35,0.5)*0.15;
        gl_FragColor=vec4(fogIt(col,vW),mix(0.35,0.92,shore)); ${FINISH} }`,
    });
    const w = new THREE.Mesh(g, m); w.position.y = WL; w.renderOrder = 2; this.scene.add(w);
  }

  makeFireflies() {
    const n = this.Q.fireflies, a = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) a[i] = Math.random();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U, uScale: { value: 300 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: GLSL + `uniform float uScale; varying vec3 vC; varying float vA;
      void main(){ float R=140.; vec2 wp=uCam.xz+(fract((position.xz*R-uCam.xz)/R)-0.5)*R;
        wp+=vec2(sin(uTime*0.5+position.y*40.),cos(uTime*0.43+position.x*30.))*1.5;
        float h=texture2D(uH,hmUV(wp)).r; float y=max(h,${WL}.)+0.4+position.y*5.+sin(uTime*1.3+position.x*20.)*0.5;
        vec3 w=vec3(wp.x,y,wp.y); float cu=curseAt(wp);
        vC=mix(mix(vec3(0.75,1.,0.35),vec3(0.5,0.9,1.),step(0.6,position.z)),vec3(1.,0.2,0.85),cu);
        float d=distance(w,uCam); vA=(0.5+0.5*sin(uTime*(2.+position.z*3.)+position.x*60.))*(1.-smoothstep(45.,70.,d));
        vec4 mv=viewMatrix*vec4(w,1.); gl_PointSize=min(uScale*0.12/-mv.z+1.,14.); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ float d=length(gl_PointCoord-0.5); float a=smoothstep(0.5,0.,d); gl_FragColor=vec4(vC*a*vA*3.,1.); }`,
    });
    this.ffMat = m;
    const p = new THREE.Points(g, m); p.frustumCulled = false; this.scene.add(p);
  }

  // ---------------- grass + flowers: tiles that follow the camera ----------------
  makeGrass() {
    const Q = this.Q, T = this.TILE;
    const bladeGeo = (count, seed) => {
      const R = rng(seed), g = new THREE.InstancedBufferGeometry();
      const lv = [[0, -1], [0, 1], [0.4, -1], [0.4, 1], [0.75, -1], [0.75, 1], [1, 0]];
      const ab = new Float32Array(count * 7 * 3), av = new Float32Array(count * 7 * 2), idx = new Uint32Array(count * 15);
      for (let i = 0; i < count; i++) {
        const x = R() * T, z = R() * T, s = R();
        for (let k = 0; k < 7; k++) { ab.set([x, z, s], (i * 7 + k) * 3); av.set(lv[k], (i * 7 + k) * 2); }
        const o = i * 7;
        idx.set([o, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 3, o + 4, o + 4, o + 3, o + 5, o + 4, o + 5, o + 6], i * 15);
      }
      g.setAttribute('aBlade', new THREE.BufferAttribute(ab, 3)); g.setAttribute('aV', new THREE.BufferAttribute(av, 2));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      return g;
    };
    const mk = (count, wMul, fadeA, fadeB, cap) => {
      const g = bladeGeo(count, 7);
      const it = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2); it.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('iTile', it); g.instanceCount = 0;
      const m = new THREE.ShaderMaterial({
        uniforms: { ...U, uW: { value: 0.055 * wMul }, uHg: { value: 0.42 }, uFadeA: { value: fadeA }, uFadeB: { value: fadeB } }, side: THREE.DoubleSide,
        vertexShader: GLSL + `attribute vec3 aBlade; attribute vec2 aV; attribute vec2 iTile; uniform float uW,uHg,uFadeA,uFadeB;
        varying vec3 vC; varying vec3 vW; varying float vT; varying float vG;
        void main(){ vec2 wp=iTile+aBlade.xy; vec2 uv=hmUV(wp); vec4 b=texture2D(uB,uv); float h=texture2D(uH,uv).r;
          float r1=hash12(wp*1.7), r2=hash12(wp*3.1+7.); float d=distance(uCam.xz,wp);
          float keep=step(aBlade.z,b.r)*(1.-smoothstep(uFadeA,uFadeB,d));
          for(int i=0;i<3;i++) keep*=mix(1.,smoothstep(uSites[i].z*0.55,uSites[i].z,distance(wp,uSites[i].xy)),uSites[i].w);
          float pt=vnoise(wp*0.03);
          float hg=uHg*(0.45+r1*0.9)*(0.55+0.8*b.r)*(0.7+0.6*pt)*keep;
          float ang=r2*6.2831; vec2 dir=vec2(cos(ang),sin(ang)); vec2 perp=vec2(-dir.y,dir.x);
          float t=aV.x; float w=uW*(1.-t*0.8)*(0.7+r1*0.6)*step(0.001,keep);
          float wind=sin(uTime*1.5+wp.x*0.11+wp.y*0.08)*0.5+sin(uTime*3.3+wp.x*0.6)*0.12+0.3*(r2-0.5);
          vec3 pos=vec3(wp.x,h,wp.y); pos.xz+=perp*aV.y*w;
          pos.xz+=(normalize(vec2(1.,0.35))*wind+dir*0.35)*t*t*hg*0.5;
          vec2 pd=pos.xz-uPlayer.xz, ad=pos.xz-uAlly.xz;
          float pp=(1.-smoothstep(0.,1.5,length(pd)))*step(abs(uPlayer.y-h),2.5), pa=(1.-smoothstep(0.,1.5,length(ad)))*step(abs(uAlly.y-h),2.5);
          float push=max(pp,pa)*t*hg; vec2 away=normalize(normalize(pd+1e-4)*pp+normalize(ad+1e-4)*pa+1e-4);
          pos.xz+=away*push*0.9; pos.y+=t*hg*(1.-0.55*push/max(hg,0.01));
          float cu=curseAt(wp);
          vec3 root=vec3(0.015,0.04,0.02);
          vec3 tipA=mix(vec3(0.12,0.32,0.07),vec3(0.28,0.42,0.06),r1);
          vec3 tipB=mix(vec3(0.30,0.16,0.48),vec3(0.42,0.20,0.40),r2);
          vec3 tip=mix(tipA,tipB,smoothstep(0.72,0.92,pt)*0.7+step(0.9,r2)*0.5);
          tip=mix(tip,vec3(0.05,0.012,0.07),smoothstep(0.,0.6,cu)); root=mix(root,vec3(0.01,0.,0.015),cu);
          vC=mix(root,tip,t); vG=cu*t*t*step(0.965,r1)*0.6; vT=t; vW=pos;
          gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.); }`,
        fragmentShader: GLSL + `varying vec3 vC; varying vec3 vW; varying float vT; varying float vG;
        void main(){ vec3 col=vC*(hemi(vec3(0.,1.,0.))*1.5+MOON*(0.35+0.6*vT))+vec3(1.,0.15,0.85)*vG*1.4;
          gl_FragColor=vec4(fogIt(col,vW),1.); ${FINISH} }`,
      });
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.scene.add(mesh);
      return { mesh, it, cap, blades: count, tris: count * 5 };
    };
    this.gNear = mk(Q.grassNear, 1, Q.grassR0 + 6, Q.grassR0 + 14, 2500);
    this.gFar = mk(Q.grassFar, Q.grassNear / Q.grassFar * 0.5, Q.grassR1 - 25, Q.grassR1, 4000);
    // flowers
    {
      const count = Q.flowers, R = rng(99), g = new THREE.InstancedBufferGeometry();
      const per = 4 + 7; // stem quad + 6-petal fan
      const ab = new Float32Array(count * per * 3), af = new Float32Array(count * per * 4), idx = [];
      for (let i = 0; i < count; i++) {
        const x = R() * T, z = R() * T, s = R(), o = i * per;
        const verts = [[-1, 0, 0, 0], [1, 0, 0, 0], [-1, 1, 0, 0], [1, 1, 0, 0], [0, 0.15, 0, 1]];
        for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; verts.push([Math.cos(a), 0, Math.sin(a), 1]); }
        verts.forEach((v, k) => { ab.set([x, z, s], (o + k) * 3); af.set(v, (o + k) * 4); });
        idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
        for (let k = 0; k < 6; k++) idx.push(o + 4, o + 5 + k, o + 5 + (k + 1) % 6);
      }
      g.setAttribute('aBlade', new THREE.BufferAttribute(ab, 3)); g.setAttribute('aF', new THREE.BufferAttribute(af, 4));
      g.setIndex(idx);
      const it = new THREE.InstancedBufferAttribute(new Float32Array(2500 * 2), 2); it.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('iTile', it); g.instanceCount = 0;
      const m = new THREE.ShaderMaterial({
        uniforms: { ...U, uR: { value: Q.flowerR } }, side: THREE.DoubleSide,
        vertexShader: GLSL + `attribute vec3 aBlade; attribute vec4 aF; attribute vec2 iTile; uniform float uR; varying vec3 vC; varying vec3 vW; varying float vG;
        void main(){ vec2 wp=iTile+aBlade.xy; vec2 uv=hmUV(wp); vec4 b=texture2D(uB,uv); float h=texture2D(uH,uv).r;
          float r1=hash12(wp*2.3), r2=hash12(wp*5.7+1.); float d=distance(uCam.xz,wp);
          float keep=step(aBlade.z,b.b*0.9)*(1.-smoothstep(uR-10.,uR,d));
          float hg=(0.35+r1*0.45)*keep; float sway=sin(uTime*1.7+wp.x*0.3)*0.08;
          vec3 top=vec3(wp.x+sway*hg,h+hg,wp.y);
          vec3 pos; vec3 pal[5]; pal[0]=vec3(1.,0.3,0.6); pal[1]=vec3(0.95,0.9,1.); pal[2]=vec3(0.6,0.35,1.); pal[3]=vec3(1.,0.72,0.2); pal[4]=vec3(0.35,0.9,1.);
          vec3 pc=pal[int(r2*4.99)];
          float cu=curseAt(wp); pc=mix(pc,vec3(0.35,0.0,0.4),cu);
          if(aF.w<0.5){ pos=vec3(wp.x+aF.x*0.012*keep+sway*hg*aF.y,h+aF.y*hg,wp.y); vC=vec3(0.05,0.15,0.04); vG=0.; }
          else { float sz=(0.05+r1*0.05)*keep; float a=r2*6.28; vec3 o=aF.xyz*sz; o.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*o.xz; o.y+=length(aF.xz)*sz*0.35;
            pos=top+o; vC=aF.y>0.1?vec3(1.,0.85,0.4):pc; vG=0.3; }
          vW=pos; gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.); }`,
        fragmentShader: GLSL + `varying vec3 vC; varying vec3 vW; varying float vG;
        void main(){ vec3 col=vC*(hemi(vec3(0,1,0))*1.2+MOON*0.5)+vC*vG; gl_FragColor=vec4(fogIt(col,vW),1.); ${FINISH} }`,
      });
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.scene.add(mesh);
      this.fl = { mesh, it, cap: 2500, tris: count * 8 };
    }
  }

  updateTiles(cam, frustum) {
    const T = this.TILE, n = this.TN, Q = this.Q;
    const cx = cam.position.x, cz = cam.position.z;
    const R1 = Q.grassR1, ri = Math.ceil(R1 / T) + 1;
    const ci = Math.floor((cx + HALF) / T), cj = Math.floor((cz + HALF) / T);
    let nN = 0, nF = 0, nFl = 0, triN = 0, triF = 0, triFl = 0;
    const sph = this._s || (this._s = new THREE.Sphere(new THREE.Vector3(), 7));
    const aN = this.gNear.it.array, aF = this.gFar.it.array, aL = this.fl.it.array;
    for (let j = cj - ri; j <= cj + ri; j++) for (let i = ci - ri; i <= ci + ri; i++) {
      if (i < 0 || j < 0 || i >= n || j >= n) continue;
      const k = j * n + i, dens = this.td[k];
      const x0 = -HALF + i * T, z0 = -HALF + j * T;
      const dx = Math.max(Math.abs(cx - (x0 + T / 2)) - T / 2, 0), dz = Math.max(Math.abs(cz - (z0 + T / 2)) - T / 2, 0);
      const d = Math.hypot(dx, dz);
      if (d > R1) continue;
      sph.center.set(x0 + T / 2, this.th[k] + 0.5, z0 + T / 2);
      if (!frustum.intersectsSphere(sph)) continue;
      if (dens > 0.02) {
        if (d < Q.grassR0 && nN < this.gNear.cap) { aN[nN * 2] = x0; aN[nN * 2 + 1] = z0; nN++; triN += dens; }
        else if (d >= Q.grassR0 - 8 && nF < this.gFar.cap) { aF[nF * 2] = x0; aF[nF * 2 + 1] = z0; nF++; triF += dens; }
      }
      if (this.tf[k] > 0.02 && d < Q.flowerR && nFl < this.fl.cap) { aL[nFl * 2] = x0; aL[nFl * 2 + 1] = z0; nFl++; triFl += Math.min(1, this.tf[k] * 1.4); }
    }
    this.gNear.mesh.geometry.instanceCount = nN; this.gNear.it.needsUpdate = true;
    this.gFar.mesh.geometry.instanceCount = nF; this.gFar.it.needsUpdate = true;
    this.fl.mesh.geometry.instanceCount = nFl; this.fl.it.needsUpdate = true;
    this.viewGrass = triN * this.gNear.tris + triF * this.gFar.tris + triFl * this.fl.tris;
  }

  // ---------------- trees, rocks, ferns... instanced by cell with LODs ----------------
  propMaterial() {
    if (this._pm) return this._pm;
    this._pm = new THREE.ShaderMaterial({
      uniforms: U, side: THREE.DoubleSide, vertexColors: true,
      vertexShader: GLSL + `attribute float glow; attribute float sway; varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vG; varying float vS;
      void main(){ mat4 m=modelMatrix;
        #ifdef USE_INSTANCING
        m=m*instanceMatrix;
        #endif
        vec4 w=m*vec4(position,1.);
        float ph=m[3].x*0.07+m[3].z*0.05;
        float wv=sway*(sin(uTime*1.2+ph)*0.6+sin(uTime*2.9+ph*3.+position.y)*0.25);
        w.x+=wv*0.35; w.z+=wv*0.2;
        vN=normalize(mat3(m)*normal); vC=color; vG=glow; vS=sway; vW=w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: GLSL + `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vG; varying float vS;
      void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
        float cu=curseAt(vW.xz);
        vec3 c=mix(vC,vec3(dot(vC,vec3(0.3,0.4,0.3)))*vec3(0.5,0.25,0.65)*0.5,cu*0.8);
        float ndl=dot(n,uMoonDir); float lit=max(ndl,0.)+ (vS>0.1? max(-ndl,0.)*0.35:0.);
        vec3 col=c*(hemi(n)*2.2+MOON*lit*1.5);
        vec3 em=vC*vG*1.6; em=mix(em,vec3(1.,0.15,0.85)*vG*1.5,cu);
        col+=em*(0.85+0.15*sin(uTime*2.+vW.x));
        gl_FragColor=vec4(fogIt(col,vW),1.); ${FINISH} }`,
    });
    return this._pm;
  }

  async makeKinds(progress) {
    const Q = this.Q, D = Q.detail, mat = this.propMaterial();
    const CELL = this.CELL = 40, CN = this.CN = SIZE / CELL;
    const defs = [
      { name: 'oak', lods: G.oakLODs(D), dist: Q.treeD, solid: 0.5, h: 14 },
      { name: 'birch', lods: G.birchLODs(D), dist: Q.treeD, solid: 0.3, h: 14 },
      { name: 'willow', lods: G.willowLODs(D), dist: Q.treeD, solid: 0.6, h: 9 },
      { name: 'pine', lods: G.pineLODs(D), dist: Q.treeD, solid: 0.45, h: 14 },
      { name: 'thorn', lods: G.thornLODs(D), dist: Q.treeD, solid: 0.45, h: 12 },
      { name: 'cap', lods: G.giantShroomLODs(D), dist: Q.treeD, solid: 0.8, h: 9 },
      { name: 'rock', lods: G.rockLODs(), dist: [Q.treeD[0] * 0.7, Q.treeD[1], Q.treeD[2]], solid: 1.3, h: 3 },
      { name: 'bush', lods: G.bushLODs(D), dist: [Q.treeD[0] * 0.6, Q.treeD[1] * 0.7, Q.treeD[2] * 0.5], h: 2 },
      { name: 'crystal', lods: G.crystalLODs(), dist: [Q.treeD[0], Q.treeD[2] * 0.6], h: 3 },
      { name: 'stone', lods: G.stoneLODs(), dist: [Q.treeD[0], Q.treeD[2]], solid: 0.7, h: 5 },
      { name: 'fern', lods: G.fernLODs(D), dist: [Q.smallD * 0.5, Q.smallD], h: 1.5 },
      { name: 'shroom', lods: G.shroomClusterLODs(), dist: [Q.smallD * 0.5, Q.smallD], h: 1 },
      { name: 'lily', lods: G.lilyLODs(), dist: [Q.smallD * 0.6, Q.smallD * 1.3], h: 1 },
    ];
    const K = this.kinds = {};
    for (const d of defs) {
      const kind = { ...d, items: [], geos: d.lods.map(b => b.build()) };
      kind.tris = kind.geos.map(g => g.userData.tris);
      K[d.name] = kind;
    }
    const R = rng(1234);
    const add = (name, x, z, s, rot) => { const y = this.h(x, z); K[name].items.push([x, y, z, rot ?? R() * 6.283, s]); };
    const nearSpecial = (x, z, r) => SPIRES.some(s => Math.hypot(x - s.x, z - s.z) < r) || ALTARS.some(a => Math.hypot(x - a.x, z - a.z) < r * 0.6) || Math.hypot(x, z) < 60 || Math.hypot(x - SPAWN.x, z - SPAWN.z) < 22 || KEEPOUT.some(k => Math.hypot(x - k.x, z - k.z) < k.r + r * 0.25);
    // trees on a jittered grid
    const TS = 7.5;
    for (let z = -HALF + 4; z < HALF - 4; z += TS) for (let x = -HALF + 4; x < HALF - 4; x += TS) {
      const px = x + (R() - 0.5) * TS * 0.9, pz = z + (R() - 0.5) * TS * 0.9;
      const f = this.b(px, pz, 1), h = this.h(px, pz), rock = this.b(px, pz, 3);
      if (h < WL + 0.6 || rock > 0.6 || nearSpecial(px, pz, 32)) continue;
      const edge = edgeD(px, pz); if (edge > 1.03) continue;
      const p = f * 0.8 + 0.025 + (edge > 0.8 ? 0.25 : 0);
      if (R() > p) continue;
      const cu = this.curse(px, pz), lakeD = Math.hypot(px - LAKE.x, pz - LAKE.z) / LAKE.r;
      const glade = noise(px * 0.006 + 200, pz * 0.006 - 50);
      let sp;
      if (cu > 0.55 && R() < cu) sp = 'thorn';
      else if (edge > 0.8 || h > 45) sp = 'pine';
      else if (lakeD < 1.5 && R() < 0.65) sp = 'willow';
      else if (glade > 0.66 && R() < 0.6) sp = 'cap';
      else sp = noise(px * 0.01 - 70, pz * 0.01) > 0.58 ? 'birch' : 'oak';
      add(sp, px, pz, 0.75 + R() * 0.6);
    }
    await progress('Scattering stones and ferns', 0.75);
    for (let z = -HALF; z < HALF; z += 13) for (let x = -HALF; x < HALF; x += 13) {
      const px = x + R() * 13, pz = z + R() * 13, rock = this.b(px, pz, 3);
      if (this.h(px, pz) < WL - 1 || nearSpecial(px, pz, 26)) continue;
      const edgeK = edgeD(px, pz); if (edgeK > 1.03) continue;
      if (R() < 0.05 + rock * 0.6 && edgeK < 0.86) add('rock', px, pz, 0.5 + R() * R() * 2.6);
      else if (R() < 0.12 * (1 - this.b(px, pz, 1)) && this.h(px, pz) > WL + 0.5) add('bush', px, pz, 0.7 + R() * 0.7);
      if (R() < 0.04 + rock * 0.1 + this.curse(px, pz) * 0.12) add('crystal', px + 3, pz, 0.6 + R() * 0.9);
    }
    for (let z = -HALF; z < HALF; z += 3.2) for (let x = -HALF; x < HALF; x += 3.2) {
      const px = x + R() * 3.2, pz = z + R() * 3.2; if (edgeD(px, pz) > 1.0) continue; const h = this.h(px, pz), f = this.b(px, pz, 1);
      if (h < WL - 0.5) { if (Math.hypot(px - LAKE.x, pz - LAKE.z) < LAKE.r * 0.9 && R() < 0.12) K.lily.items.push([px, WL, pz, R() * 6.28, 0.8 + R() * 0.5]); continue; }
      if (h < WL + 0.4 || nearSpecial(px, pz, 20)) continue;
      const r = R();
      if (r < f * 0.32) add('fern', px, pz, 0.7 + R() * 0.8);
      else if (r < f * 0.32 + 0.015 + f * 0.05) add('shroom', px, pz, 0.8 + R() * 0.9);
    }
    // stone circles around landmarks
    const circles = [[0, -470], [-260, -560], [300, 120], [-560, 420], [520, 520], [-120, 40 + 160]];
    for (const [cx, cz] of circles) for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283; add('stone', cx + Math.cos(a) * 11, cz + Math.sin(a) * 11, 0.8 + R() * 0.5, -a); }
    for (const s of SPIRES) for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; add('stone', s.x + Math.cos(a) * 20, s.z + Math.sin(a) * 20, 0.9, -a); }

    // cells + matrices + meshes
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sv = new THREE.Vector3(), pv = new THREE.Vector3();
    const CAPS = this.Q.caps;
    for (const kind of Object.values(K)) {
      const n = kind.items.length;
      kind.mats = new Float32Array(n * 16); kind.pos = new Float32Array(n * 4);
      kind.cells = Array.from({ length: CN * CN }, () => []);
      kind.items.forEach((it, i) => {
        const [x, y, z, rot, s] = it;
        q.setFromEuler(e.set(0, rot, 0)); m4.compose(pv.set(x, y - 0.15 * s, z), q, sv.set(s, s, s)); m4.toArray(kind.mats, i * 16);
        kind.pos.set([x, y, z, s], i * 4);
        const cx = Math.min(CN - 1, Math.max(0, Math.floor((x + HALF) / CELL))), cz = Math.min(CN - 1, Math.max(0, Math.floor((z + HALF) / CELL)));
        kind.cells[cz * CN + cx].push(i);
      });
      kind.cells = kind.cells.map(a => Int32Array.from(a));
      kind.meshes = kind.geos.map((g, l) => {
        const mesh = new THREE.InstancedMesh(g, mat, Math.max(1, Math.min(n, CAPS[l] ?? CAPS[CAPS.length - 1])));
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0; mesh.frustumCulled = false;
        this.scene.add(mesh); return mesh;
      });
    }
    // cell min/max heights
    this.cellH = new Float32Array(CN * CN * 2);
    for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) {
      let lo = 1e9, hi = -1e9;
      for (let a = 0; a <= 4; a++) for (let c = 0; c <= 4; c++) { const hh = this.h(-HALF + (i + a / 4) * CELL, -HALF + (j + c / 4) * CELL); lo = Math.min(lo, hh); hi = Math.max(hi, hh); }
      this.cellH[(j * CN + i) * 2] = lo; this.cellH[(j * CN + i) * 2 + 1] = hi;
    }
    // ring order of cell offsets (near first)
    const maxR = Math.ceil(Math.max(...Object.values(K).map(k => k.dist[k.dist.length - 1])) / CELL) + 1;
    const offs = [];
    for (let j = -maxR; j <= maxR; j++) for (let i = -maxR; i <= maxR; i++) if (Math.hypot(i, j) <= maxR + 0.5) offs.push([i, j, Math.hypot(i, j)]);
    offs.sort((a, b) => a[2] - b[2]);
    this.offs = offs;
  }

  updateKinds(cam, frustum) {
    const CELL = this.CELL, CN = this.CN, cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
    const ci = Math.floor((cx + HALF) / CELL), cj = Math.floor((cz + HALF) / CELL);
    const box = this._box || (this._box = new THREE.Box3()), sph = this._sp || (this._sp = new THREE.Sphere());
    let view = 0;
    for (const kind of Object.values(this.kinds)) {
      const D = kind.dist, maxD = D[D.length - 1], maxD2 = maxD * maxD, nL = kind.meshes.length;
      const counts = new Array(nL).fill(0), arrs = kind.meshes.map(m => m.instanceMatrix.array), caps = kind.meshes.map(m => m.instanceMatrix.count);
      const d2s = D.map(d => d * d);
      for (const [oi, oj, od] of this.offs) {
        if ((od - 1.5) * CELL > maxD) break;
        const i = ci + oi, j = cj + oj;
        if (i < 0 || j < 0 || i >= CN || j >= CN) continue;
        const list = kind.cells[j * CN + i];
        if (!list.length) continue;
        const x0 = -HALF + i * CELL, z0 = -HALF + j * CELL, ch = (j * CN + i) * 2;
        box.min.set(x0 - 6, this.cellH[ch] - 2, z0 - 6); box.max.set(x0 + CELL + 6, this.cellH[ch + 1] + kind.h * 1.6, z0 + CELL + 6);
        if (!frustum.intersectsBox(box)) continue;
        for (let t = 0; t < list.length; t++) {
          const idx = list[t], P = kind.pos, px = P[idx * 4], py = P[idx * 4 + 1], pz = P[idx * 4 + 2], s = P[idx * 4 + 3];
          const dx = px - cx, dy = py - cy, dz = pz - cz, d2 = dx * dx + dy * dy * 0.3 + dz * dz;
          if (d2 > maxD2) continue;
          let l = 0; while (l < nL - 1 && d2 > d2s[l]) l++;
          if (l < 2 || nL === 2) { sph.center.set(px, py + kind.h * 0.5 * s, pz); sph.radius = kind.h * 0.7 * s + 1; if (!frustum.intersectsSphere(sph)) continue; }
          if (counts[l] >= caps[l]) continue;
          arrs[l].set(kind.mats.subarray(idx * 16, idx * 16 + 16), counts[l] * 16);
          counts[l]++;
        }
      }
      kind.meshes.forEach((m, l) => { m.count = counts[l]; m.instanceMatrix.needsUpdate = true; view += counts[l] * kind.tris[l]; });
      kind.view = counts;
    }
    this.viewProps = view;
  }

  // push circle (x,z,r) out of solid trunks/rocks
  collide(p, r) {
    const CELL = this.CELL, CN = this.CN;
    const ci = Math.floor((p.x + HALF) / CELL), cj = Math.floor((p.z + HALF) / CELL);
    for (const kind of Object.values(this.kinds)) {
      if (!kind.solid) continue;
      for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
        if (i < 0 || j < 0 || i >= CN || j >= CN) continue;
        for (const idx of kind.cells[j * CN + i]) {
          const P = kind.pos, dx = p.x - P[idx * 4], dz = p.z - P[idx * 4 + 2], rr = kind.solid * P[idx * 4 + 3] + r;
          const d2 = dx * dx + dz * dz;
          if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2), k = (rr - d) / d; p.x += dx * k; p.z += dz * k; }
        }
      }
    }
  }

  count() {
    let total = this.terrainTris;
    const per = {};
    for (const [name, k] of Object.entries(this.kinds)) { per[name] = k.items.length; total += k.items.length * k.tris[0]; }
    let gsum = 0, fsum = 0; for (let i = 0; i < this.td.length; i++) { gsum += this.td[i]; fsum += Math.min(1, this.tf[i] * 1.4); }
    const grassBlades = gsum * this.Q.grassNear, flowers = fsum * this.Q.flowers;
    total += grassBlades * 5 + flowers * 8;
    this.stats = { world: total, per, grassBlades, flowers, trees: ['oak', 'birch', 'willow', 'pine', 'thorn', 'cap'].reduce((a, n) => a + this.kinds[n].items.length, 0) };
  }
}
function toHalf(f) { const o = new Uint16Array(f.length); for (let i = 0; i < f.length; i++) o[i] = THREE.DataUtils.toHalfFloat(f[i]); return o; }
