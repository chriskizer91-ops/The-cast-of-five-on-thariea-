// Experiment (step 4): Coven's trees in Look A (the look Christopher chose, Dec 8: "Look A oh my goodness it's beautiful"),
// made by trees/source/meadow_kinds.py from his own bark and bough pictures, as extra kinds of Eleven Altars' region kit
// (its place.kinds hook: each kind brings its shapes per level of detail and its own material).
//   - four kinds (leafy oak, fir, birch, bare and thorny), two skeletons each: c_oak0, c_oak1, c_fir0 ...
//   - each level is one shape (bark and baked leaf cards together), so one draw per kind and level, as Eleven Altars' own
//   - near the blight they take Eleven Altars' vivid colours smoothly (vivAt), and its curse inside (curseAt)
//   - the wind: the meadow grass's own wave at each tree's foot, plus the gust band (uWind, uGust: meadow_patches.mjs)
//   - colour: leaves and needles lean toward the meadow's dusk greens (Chris asked for the greener colour, Dec 8);
//     ?leaf=pilot brings back the pilot's exact colours
// ?trees=old leaves them out (meadow_place.js plants Eleven Altars' trees as before).
import * as THREE from 'three';
import { U, GLSL } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/world.js';
import OAK from '../../trees/models/meadow_oak.json';
import FIR from '../../trees/models/meadow_fir.json';
import BIRCH from '../../trees/models/meadow_birch.json';
import THORN from '../../trees/models/meadow_thorn.json';

const QS = new URLSearchParams(location.search);
// Experiment (panel): the test panel's Trees switch reloads the page with its settings after a '#panel:' in the address
// (meadow_panel.js); when it is there, its choice wins over ?trees=old
const PANEL_HASH = (() => { try { const m = /^#panel:(.*)$/.exec(location.hash); return m ? JSON.parse(decodeURIComponent(m[1])) : null; } catch (_) { return null; } })();
export const OLD_TREES = PANEL_HASH && PANEL_HASH.sw && PANEL_HASH.sw.trees ? PANEL_HASH.sw.trees === 'old' : QS.get('trees') === 'old';
const PILOT = QS.get('leaf') === 'pilot';
// the colour settings. Pilot: leaves times (0.88, 1.12, 0.72), no lean. Now: the same, then 70% of the way (fir 55%, birch
// 55%, thorn 0: it has no leaves) toward the meadow's dusk green at the same brightness
export const LEAF = { tint: [0.88, 1.12, 0.72], green: PILOT ? 0 : 1, gain: 1.9, dusk: [0.30, 0.42, 0.20] };
const KINDS = { oak: [OAK, 14, 0.7], fir: [FIR, 15, 0.55], birch: [BIRCH, 14, 0.55], thorn: [THORN, 8, 0.0] };

function arr(a) {
  const [dt, , b64] = a; const raw = atob(b64), u8 = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) u8[i] = raw.charCodeAt(i);
  return new ({ float32: Float32Array, uint16: Uint16Array, uint32: Uint32Array }[dt])(u8.buffer);
}
function geo(p) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(arr(p.V), 3)); g.setAttribute('normal', new THREE.BufferAttribute(arr(p.N), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(arr(p.UV), 2)); g.setAttribute('wsway', new THREE.BufferAttribute(arr(p.S), 2));
  g.setAttribute('bk', new THREE.BufferAttribute(arr(p.BK), 2)); g.setAttribute('part', new THREE.BufferAttribute(arr(p.P), 1));
  g.setIndex(new THREE.BufferAttribute(arr(p.F), 1)); g.computeBoundingSphere(); g.userData.tris = g.index.count / 3;
  return g;
}
const texL = new THREE.TextureLoader();
function tex(uri, repeat) { const t = texL.load(uri); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const FINISH = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

function material(D, greenK) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...U, uBark: { value: tex(D.tex.bark, true) }, uAtlas: { value: tex(D.tex.atlas) }, uGreenK: { value: greenK * LEAF.green },
      uTint: { value: new THREE.Vector3(...LEAF.tint) }, uGain: { value: LEAF.gain } },
    vertexShader: GLSL + /* glsl */`attribute vec2 wsway; attribute vec2 bk; attribute float part;
      varying vec3 vN, vW; varying vec2 vUv, vBk; varying float vPart;
      void main(){ mat4 m=modelMatrix;
        #ifdef USE_INSTANCING
        m=m*instanceMatrix;
        #endif
        vec3 root=m[3].xyz; float sc=length(m[0].xyz); vec4 w=m*vec4(position,1.);
        vec2 dir=normalize(uWind.xy);
        float g=sin(uTime*1.5+root.x*0.11+root.z*0.08)*0.5+sin(uTime*3.3+root.x*0.6)*0.12;   // the grass's own wave, at the foot
        float band=gustAt(root.xz);
        float bend=wsway.x*(0.3+0.55*g+1.6*band)*uWind.z*0.55*sc;
        w.xz+=dir*bend; w.y-=abs(bend)*0.12*wsway.x;
        float ph=dot(w.xyz,vec3(1.7,2.3,1.3));
        float fl=wsway.y*(sin(uTime*4.3+ph)*0.5+sin(uTime*7.1+ph*1.7)*0.25)*0.045*(0.6+0.8*uWind.z+2.*band)*sc;
        w.xyz+=vec3(fl,fl*0.5,-fl*0.7);
        vN=normalize(mat3(m)*normal); vW=w.xyz; vUv=uv; vBk=bk; vPart=part;
        gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: GLSL + /* glsl */`uniform sampler2D uBark, uAtlas; uniform float uGreenK, uGain; uniform vec3 uTint;
      varying vec3 vN, vW; varying vec2 vUv, vBk; varying float vPart;
      void main(){ vec3 n=normalize(vN); vec3 alb; float trans=0.;
        if(vPart<0.5){ if(!gl_FrontFacing) n=-n; alb=texture2D(uBark,vUv).rgb*uGain*1.1; }
        else {
          vec4 a=texture2D(uAtlas,vUv+(gl_FrontFacing?vec2(0.):vBk));
          vec3 fn=normalize(cross(dFdx(vW),dFdy(vW))); float edge=abs(dot(fn,normalize(uCam-vW)));
          if(a.a<mix(0.98,0.45,smoothstep(0.12,0.45,edge))) discard;
          alb=a.rgb*uGain*uTint; trans=0.45;
          // the greener colour: toward the meadow's dusk green, at the same brightness
          float L=dot(alb,vec3(0.3,0.5,0.2)); alb=mix(alb,vec3(${LEAF.dusk.join(',')})/dot(vec3(${LEAF.dusk.join(',')}),vec3(0.3,0.5,0.2))*L,uGreenK);
          // near the blight: Eleven Altars' own vivid teal and lilac, smoothly, as the ground and grass
          float k=fract(vW.x*0.05+vW.z*0.031)>0.6?1.:0.; float L2=dot(alb,vec3(0.3,0.5,0.2));
          alb=mix(alb,L2*mix(vec3(0.55,1.35,1.05),vec3(1.15,0.85,1.7),k)*1.5,vivAt(vW.xz)*0.8);
        }
        float cu=curseAt(vW.xz); alb=mix(alb,vec3(dot(alb,vec3(0.3,0.4,0.3)))*vec3(0.5,0.25,0.65)*0.5,cu*0.8);
        float ndl=dot(n,uMoonDir); float lit=max(ndl,0.)+max(-ndl,0.)*trans;
        vec3 col=alb*(hemi(n)*2.2+MOON*lit*1.5);
        gl_FragColor=vec4(fogIt(col,vW),1.); ${FINISH} }`,
  });
}

// the region kit's own kinds: name, shapes per level (as builders), distances, trunk size for walking round, height
export function covenTreeKinds(Q) {
  if (OLD_TREES) return [];
  const out = [];
  for (const [name, [D, h, greenK]] of Object.entries(KINDS)) {
    const mat = material(D, greenK);
    D.variants.forEach((v, i) => {
      const geos = v.levels.map(geo);
      out.push({ name: 'c_' + name + i, lods: [...geos, geos[2]].map((g) => ({ build: () => g })),
        dist: [...Q.treeD, Q.treeD[2] * 2.6], solid: D.solid, h, material: () => mat });
    });
  }
  return out;
}
export const TREE_NAMES = Object.keys(KINDS);
