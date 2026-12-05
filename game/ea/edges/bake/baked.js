// A baked wall-kit piece in the game: its near and far models and its maps (made by bake.py into <piece>.baked.js),
// and the material that lights it like the valley's props at night (world.js propMaterial: the same moon and sky
// light, the curse's colouring and the fog), with the baked normal map, occlusion and colour. Works on one mesh and on
// InstancedMesh (a wall of a few hundred) alike.
//   bakedGeometry(data, lod)        lod 0 = near, 1 = far; shared, made once
//   bakedMaterial(data, { kind })   kind 'red' = the Red Mesas' tint of the same bake; one material per piece and kind
//   bakedBuild, bakedPieceMaterial  a wallkit.js piece's build() and material() when it has a bake
import * as THREE from 'three';
import { U, GLSL } from '../../world.js';

const b64 = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
const GEO = new WeakMap(), TEX = new WeakMap(), MAT = new WeakMap();

export function bakedGeometry(D, lod = 0) {
  let G = GEO.get(D); if (!G) GEO.set(D, G = []);
  const k = lod ? 1 : 0; if (G[k]) return G[k];
  const m = D[k ? 'far' : 'near'], n = m.verts, bb = D.meta.bbox;
  const P = new Uint16Array(b64(m.pos).buffer), pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) pos[i * 3 + c] = bb[c] + (bb[c + 3] - bb[c]) * P[i * 3 + c] / 65535;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b64(m.nrm).buffer), 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(b64(m.uv).buffer), 2, true));
  const ib = b64(m.idx); g.setIndex(new THREE.BufferAttribute(m.index === 16 ? new Uint16Array(ib.buffer) : new Uint32Array(ib.buffer), 1));
  g.computeBoundingSphere(); g.computeBoundingBox(); g.userData.tris = m.tris; g.userData.baked = D.meta.name;
  return (G[k] = g);
}
/**
 * A wall-kit piece's two calls when it has a bake (wallkit.js PIECES; the piece carries `baked` = the data, `useBake`,
 * and its first-pass builder as `firstPass`, kept as a fallback: set useBake = false to see the first pass again):
 *   build(lod, kind, seed, more) { return bakedBuild(this, lod, kind, seed, more); }
 *   material(kind) { return bakedPieceMaterial(this, kind); }
 * (written out in each piece rather than spread from a helper, so a game that never uses the kit does not carry the
 * bake's data: the bundler can drop it)
 */
export function bakedBuild(P, lod, kind, seed, more) { const D = P.baked; return P.useBake ? { build: () => bakedGeometry(D, lod), get tris() { return D[lod ? 'far' : 'near'].tris; } } : P.firstPass(lod, kind, seed, more); }
export function bakedPieceMaterial(P, kind) { return P.useBake ? bakedMaterial(P.baked, { kind }) : null; }

// three textures: colour, normal (x, y from the two grey planes, z worked out), and a mask (r = occlusion, g = moss).
// They start flat and fill in a moment later, once the browser has decoded the packed pictures. On a phone the
// maps are drawn at half size.
export function bakedTextures(D) {
  let T = TEX.get(D); if (T) return T;
  const small = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches, S = D.meta.atlas[0] / (small ? 2 : 1);
  const mk = (fill, w = S) => { const c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = fill; g.fillRect(0, 0, w, w);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return { c, g, t, w }; };
  const col = mk('#5a5866'), nm = mk('#8080ff'), ms = mk('#ff0000', D.meta.maps.ao / (small ? 2 : 1)), dt = D.det ? mk('#808080', D.meta.detail.size) : null;
  if (dt) dt.t.wrapS = dt.t.wrapT = THREE.RepeatWrapping;
  const load = u => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = u; });
  const px = (C, im) => { C.g.drawImage(im, 0, 0, C.w, C.w); return C.g.getImageData(0, 0, C.w, C.w).data.slice(); };
  T = { col: col.t, nrm: nm.t, mask: ms.t, det: dt ? dt.t : null };
  T.ready = Promise.all([D.col, D.nx, D.ny, D.ao, D.moss, D.det || D.ao].map(load)).then(([ic, ix, iy, io, im, id]) => {
    if (dt) { dt.g.drawImage(id, 0, 0, dt.w, dt.w); dt.t.needsUpdate = true; }
    col.g.drawImage(ic, 0, 0, col.w, col.w); col.t.needsUpdate = true;
    const X = px(nm, ix), Y = px(nm, iy), a = nm.g.createImageData(nm.w, nm.w), A = a.data;
    for (let i = 0; i < A.length; i += 4) { const x = X[i] / 127.5 - 1, y = Y[i] / 127.5 - 1; A[i] = X[i]; A[i + 1] = Y[i]; A[i + 2] = 127.5 + 127.5 * Math.sqrt(Math.max(0, 1 - x * x - y * y)); A[i + 3] = 255; }
    nm.g.putImageData(a, 0, 0); nm.t.needsUpdate = true;
    const O = px(ms, io), M = px(ms, im), b = ms.g.createImageData(ms.w, ms.w), B = b.data;
    for (let i = 0; i < B.length; i += 4) { B[i] = O[i]; B[i + 1] = M[i]; B[i + 2] = 0; B[i + 3] = 255; }
    ms.g.putImageData(b, 0, 0); ms.t.needsUpdate = true;
  }).catch(e => console.warn('baked maps failed to load', D.meta.name, e));
  TEX.set(D, T); return T;
}

// the red tint (Red Mesas): the bake's light and dark kept, its grey made red sandstone, its moss pale dust
const KINDS = { grey: 0, red: 1 };
/**
 * o.kind: 'grey' (default) or 'red'. o.clay: plain grey with only the normal map and occlusion (proof pictures).
 * o.view: 'colour' | 'normal' | 'ao' shows one map flat on the model (proof pictures).
 */
export function bakedMaterial(D, o = {}) {
  let per = MAT.get(D); if (!per) MAT.set(D, per = {});
  const key = (o.kind || 'grey') + (o.clay ? ':clay' : '') + (o.view ? ':' + o.view : ''); if (per[key]) return per[key];
  const T = bakedTextures(D);
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, uCol: { value: T.col }, uNrm: { value: T.nrm }, uMask: { value: T.mask }, uKind: { value: KINDS[o.kind] || 0 }, uDet: { value: T.det }, uDetTile: { value: D.meta.detail ? 1 / D.meta.detail.tile : 1 } },
    defines: { ...(o.clay ? { CLAY: 1 } : {}), ...(T.det ? { DETAIL: 1 } : {}), VIEW: { colour: 1, normal: 2, ao: 3 }[o.view] || 0 },
    vertexShader: GLSL + `varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vL; varying vec3 vLN;
      void main(){ mat4 m=modelMatrix;
        #ifdef USE_INSTANCING
        m=m*instanceMatrix;
        #endif
        vec4 w=m*vec4(position,1.); vN=normalize(mat3(m)*normal); vW=w.xyz; vUv=uv; vL=position; vLN=normal;
        gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: GLSL + `uniform sampler2D uCol; uniform sampler2D uNrm; uniform sampler2D uMask; uniform float uKind; uniform sampler2D uDet; uniform float uDetTile;
      varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vL; varying vec3 vLN;
      // close up: a fine tiling grain from the photo, projected from three sides on the piece's own position, as a
      // bump (from the screen-space slope of its height) and a little light and dark; gone by 30 m
      vec3 bump(vec3 p, vec3 n, float H){ vec3 sx=dFdx(p), sy=dFdy(p); vec3 r1=cross(sy,n), r2=cross(n,sx); float d=dot(sx,r1);
        vec3 g=sign(d)*(dFdx(H)*r1+dFdy(H)*r2); return normalize(abs(d)*n-g); }
      // the surface's frame from the screen-space slopes of position and texture (as the bake assumed)
      vec3 perturb(vec3 N, vec3 p, vec2 st, vec3 mn){
        vec3 q0=dFdx(p), q1=dFdy(p); vec2 s0=dFdx(st), s1=dFdy(st);
        vec3 q1p=cross(q1,N), q0p=cross(N,q0); vec3 T=q1p*s0.x+q0p*s1.x, B=q1p*s0.y+q0p*s1.y;
        float d=max(dot(T,T),dot(B,B)); float s=d==0.?0.:inversesqrt(d);
        return normalize(T*(mn.x*s)+B*(mn.y*s)+N*mn.z); }
      void main(){
        vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
        vec3 mn=texture2D(uNrm,vUv).xyz*2.-1.;
        mn.xy*=1.-0.45*smoothstep(50.,160.,distance(vW,uCam)); // far off, a gentler map (the far model's frame is coarser)
        vec3 n=perturb(N,vW,vUv,mn);
        vec2 mk=texture2D(uMask,vUv).rg; float ao=mk.r, moss=mk.g;
        vec3 c=pow(texture2D(uCol,vUv).rgb,vec3(2.2));
        #ifdef DETAIL
        { float fade=1.-smoothstep(6.,30.,distance(vW,uCam));
          vec3 w=pow(abs(normalize(vLN)),vec3(4.)); w/=w.x+w.y+w.z; vec3 q=vL*uDetTile;
          float h=texture2D(uDet,q.zy*vec2(1.,-1.)).r*w.x+texture2D(uDet,q.xy*vec2(1.,-1.)).r*w.z+texture2D(uDet,q.xz).r*w.y;
          n=bump(vW,n,(h-0.5)*0.028*fade); c*=1.+(h-0.5)*0.55*fade*(1.-moss*0.5); }
        #endif
        if(uKind>0.5){ float l=dot(c,vec3(0.2126,0.7152,0.0722))/0.1;
          vec3 red=l*mix(vec3(0.34,0.095,0.04),vec3(0.4,0.16,0.075),smoothstep(0.7,1.4,l));
          c=mix(red,l*vec3(0.36,0.22,0.13),moss); }
        #ifdef CLAY
        c=vec3(0.11);
        #endif
        float cu=curseAt(vW.xz);
        c=mix(c,vec3(dot(c,vec3(0.3,0.4,0.3)))*vec3(0.5,0.25,0.65)*0.5,cu*0.8);
        float lit=max(dot(n,uMoonDir),0.);
        vec3 col=c*(hemi(n)*2.2*(0.3+0.7*ao)+MOON*lit*1.5*mix(0.45,1.,ao)); // occlusion: deep in the cracks, gentle on the open faces (the valley's own props have none)
        #if VIEW == 1
        col=c*3.;
        #elif VIEW == 2
        col=pow(mn*0.5+0.5,vec3(2.2));
        #elif VIEW == 3
        col=vec3(ao*ao*0.6);
        #endif
        gl_FragColor=vec4(fogIt(col,vW),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  m.userData.baked = D.meta.name; m.userData.ready = T.ready;
  return (per[key] = m);
}
