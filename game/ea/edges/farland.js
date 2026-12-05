// The far land: past a region's edge the real Aethermoor shows at low detail, built from the map's own height and
// ground data (make_farland.py cuts it out of map/aethermoor-map.html), so the land looks whole: the sea, the rest of
// the island, the mainland coast. One ring-shaped sheet of very few triangles, from just past the wall out to 22 km,
// fine near the wall and coarse far off. It fades into the sky's haze.
// The camera only sees 4 km, so the sheet is drawn pulled in toward the camera past 3 km (each point slid along its
// own line of sight, so it looks exactly the same from where you are), and it never needs a longer view.
import * as THREE from 'three';

const KIND = { sea: 0, river: 1, lake: 2, pine: 3, leafy: 4, grass: 5, farm: 6, fen: 7, sand: 8, desert: 9, mesa: 10, rock: 11, snow: 12 };
// the map's own ground colours by day (map/aethermoor-map.html), lit here by the game's night
const COLOR = {
  [KIND.sea]: [0.06, 0.16, 0.28], [KIND.river]: [0.11, 0.33, 0.56], [KIND.lake]: [0.10, 0.31, 0.54],
  [KIND.pine]: [0.09, 0.27, 0.17], [KIND.leafy]: [0.19, 0.42, 0.16], [KIND.grass]: [0.40, 0.56, 0.24], [KIND.farm]: [0.52, 0.50, 0.26], [KIND.fen]: [0.27, 0.36, 0.19],
  [KIND.sand]: [0.84, 0.78, 0.58], [KIND.desert]: [0.78, 0.62, 0.40], [KIND.mesa]: [0.66, 0.35, 0.22], [KIND.rock]: [0.47, 0.47, 0.50], [KIND.snow]: [0.93, 0.95, 1.0],
};
const WET = new Set([KIND.sea, KIND.river, KIND.lake]);

function decode(url) {
  return new Promise((ok, no) => {
    const im = new Image();
    im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); ok(g.getImageData(0, 0, im.width, im.height).data); };
    im.onerror = () => no(new Error('far land picture did not load')); im.src = url;
  });
}
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

const VS = /* glsl */`
uniform vec3 uCam; uniform vec3 uSq;
attribute vec2 aNear; attribute vec2 aFar; attribute float aD;
varying vec3 vW; varying vec3 vN; varying vec2 vNear; varying vec2 vFar; varying float vDist; varying float vD;
void main(){
  vW = position; vN = normal; vNear = aNear; vFar = aFar; vD = aD;
  vec3 rel = position - uCam; float dd = length(rel); vDist = dd;
  float s = dd < uSq.x ? 1.0 : (uSq.x + (uSq.y - uSq.x) * (1.0 - exp(-(dd - uSq.x) / uSq.z))) / dd;
  gl_Position = projectionMatrix * viewMatrix * vec4(uCam + rel * s, 1.0);
}`;
const FS = /* glsl */`
uniform sampler2D uNearC, uFarC; uniform vec3 uCam, uFogColor, uMoonDir; uniform float uFogDensity, uTime, uHaze;
varying vec3 vW; varying vec3 vN; varying vec2 vNear; varying vec2 vFar; varying float vDist; varying float vD;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){
  // near the region the 40 m picture, further out the 160 m one, blended where the near one ends
  vec2 e = min(vNear, 1.0 - vNear); float wn = smoothstep(0.0, 0.04, min(e.x, e.y));
  vec4 g = mix(texture2D(uFarC, vFar), texture2D(uNearC, vNear), wn);
  vec3 n = normalize(vN);
  float tex = 0.78 + 0.44 * vn(vW.xz * 0.02) * vn(vW.xz * 0.0045 + 3.0);
  vec3 c = g.rgb * 0.24 * tex;
  c = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))) * vec3(0.8, 0.85, 1.25), 0.35);                  // the night takes some colour out
  c = mix(c, vec3(0.30, 0.29, 0.36) * 0.32 * tex, smoothstep(0.75, 0.5, n.y) * (1.0 - g.a));     // steep faces: bare rock
  // next to the valley, the valley's own rock (so the seam does not show), easing into the map's ground further out
  vec3 rockc = mix(vec3(0.07, 0.065, 0.095), vec3(0.13, 0.12, 0.16), vn(vW.xz * 0.05)) * (0.75 + 0.5 * vn(vW.xz * 1.9));
  c = mix(rockc, c, smoothstep(1.03, 1.2, vD));
  float ndl = max(dot(n, uMoonDir), 0.0);
  vec3 hemi = mix(vec3(0.05, 0.06, 0.03), vec3(0.16, 0.14, 0.34), n.y * 0.5 + 0.5);
  vec3 col = c * (hemi * 2.2 + vec3(0.62, 0.62, 0.95) * ndl * 1.5);
  // water: the sea, lakes and rivers under the moon
  vec3 v = normalize(uCam - vW);
  vec2 rp = vW.xz * 0.05 + uTime * vec2(0.03, 0.02);
  vec3 wn3 = normalize(vec3((vn(rp) - 0.5) * 0.12, 1.0, (vn(rp + 9.0) - 0.5) * 0.12));
  float fr = pow(1.0 - max(dot(wn3, v), 0.0), 4.0);
  vec3 wc = mix(vec3(0.008, 0.03, 0.05), uFogColor * 1.35, 0.15 + 0.8 * fr);
  wc += pow(max(dot(reflect(-v, wn3), uMoonDir), 0.0), 160.0) * vec3(1.0, 0.95, 1.2) * 1.1;
  col = mix(col, wc, g.a);
  // the haze: the valley's own fog close by, then a much thinner haze out to the horizon
  float D1 = 700.0, gg = vDist < D1 ? vDist * uFogDensity : D1 * uFogDensity + (vDist - D1) * uFogDensity * uHaze;
  float f = 1.0 - exp(-pow(gg, 1.6));
  f *= 1.0 - 0.3 * smoothstep(60.0, 900.0, vW.y);
  f = max(f, smoothstep(11000.0, 21000.0, vDist));
  gl_FragColor = vec4(mix(col, uFogColor, clamp(f, 0.0, 1.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class FarLand {
  // o: { scene, region, data (FARLAND from farland_data.js), U (world.js uniforms), innerH(x, z) (the valley's own
  //      ground, used at the seam), seam (the d where the far land starts), quality: 'phone' | 'laptop' | 'ultra' }
  constructor(o) { this.o = o; }
  async build() {
    const { data } = this.o;
    const [nearPx, farPx] = await Promise.all([decode(data.near.png), decode(data.far.png)]);
    const mk = (px, info) => {
      const n = info.w * info.h, H = new Float32Array(n), K = new Uint8Array(n), C = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) {
        H[i] = px[i * 4] * 256 + px[i * 4 + 1] - 1000; const k = K[i] = px[i * 4 + 2];
        const c = COLOR[k] || COLOR[KIND.sand], wet = WET.has(k) || H[i] <= 0;
        C[i * 4] = c[0] * 255; C[i * 4 + 1] = c[1] * 255; C[i * 4 + 2] = c[2] * 255; C[i * 4 + 3] = wet ? 255 : 0;
      }
      const t = new THREE.DataTexture(C, info.w, info.h, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.flipY = false; t.needsUpdate = true;
      return { ...info, H, K, tex: t };
    };
    this.near = mk(nearPx, data.near); this.far = mk(farPx, data.far);
    this.makeMesh();
  }
  // game metres -> map data pixels (continuous), and the land's height there (metres; under 0 is the sea bed)
  dataUV(x, z) { const [AX, AY] = this.o.data.atlas; return [AX / 4 + x / 40, AY / 4 - z / 40]; }
  sample(L, u, v) { // u, v in that picture's own pixels
    const fx = Math.max(0, Math.min(L.w - 1.001, u - 0.5)), fy = Math.max(0, Math.min(L.h - 1.001, v - 0.5)), i = fx | 0, j = fy | 0, tx = fx - i, ty = fy - j, H = L.H, w = L.w;
    return (H[j * w + i] * (1 - tx) + H[j * w + i + 1] * tx) * (1 - ty) + (H[(j + 1) * w + i] * (1 - tx) + H[(j + 1) * w + i + 1] * tx) * ty;
  }
  mapH(x, z) {
    const [u, v] = this.dataUV(x, z), N = this.near;
    const nu = u - N.x0, nv = v - N.y0;
    if (nu > 2 && nv > 2 && nu < N.w - 2 && nv < N.h - 2) return this.sample(N, nu, nv);
    const F = this.far; const fu = u / 4, fv = v / 4;
    if (fu < 0 || fv < 0 || fu > F.w || fv > F.h) return -150;
    return this.sample(F, fu, fv);
  }
  // the far land's height: the valley's own ground at the seam, easing into the map's land further out
  heightAt(x, z) {
    const reg = this.o.region, d = reg.dist(x, z), m = this.mapH(x, z);
    const w = sm(this.o.seam, this.o.seam + 0.3, d);
    if (w >= 1) return m;
    // the valley's ground just inside the seam, on the same ray from the middle
    const [cx, cz] = reg.center, dx = x - cx, dz = z - cz, r = Math.hypot(dx, dz) || 1, a = Math.atan2(dz, dx);
    const rs = this.seamR(a), hs = this.o.innerH(cx + dx / r * rs, cz + dz / r * rs);
    return hs * (1 - w) + m * w;
  }
  seamR(a) { const T = this.seamT, n = T.length; let f = ((a / (Math.PI * 2)) % 1 + 1) % 1 * n; const i = f | 0, t = f - i; return T[i] * (1 - t) + T[(i + 1) % n] * t; }
  ground(x, z) { return Math.max(0, this.heightAt(x, z)); }
  makeMesh() {
    const o = this.o, reg = o.region, q = { phone: [160, 48], laptop: [256, 64], ultra: [320, 80] }[o.quality] || [256, 64];
    const [A, NR] = q, RMAX = 22000;
    this.seamT = reg.contour(o.seam, 720);
    const inner = reg.contour(o.seam, A);
    // ring spacing grows outward: about 12 m at the wall, about 2 km at 22 km
    const span = RMAX - Math.max(...inner);
    let k = 1; for (let it = 0; it < 60; it++) { const first = span * (Math.exp(k / NR) - 1) / (Math.exp(k) - 1); k *= first > 12 ? 1.05 : 0.97; }
    const ring = i => (Math.exp(k * i / NR) - 1) / (Math.exp(k) - 1);
    const dd = new Float32Array((A + 1) * (NR + 1)), pos = new Float32Array((A + 1) * (NR + 1) * 3), nearUV = new Float32Array((A + 1) * (NR + 1) * 2), farUV = new Float32Array((A + 1) * (NR + 1) * 2);
    const [cx, cz] = reg.center, N = this.near, F = this.far;
    let p = 0;
    for (let a = 0; a <= A; a++) {
      const ang = (a % A) / A * Math.PI * 2, dx = Math.cos(ang), dz = Math.sin(ang), r0 = inner[a % A];
      for (let i = 0; i <= NR; i++) {
        const r = r0 + (RMAX - r0) * ring(i), x = cx + dx * r, z = cz + dz * r;
        const y = i === 0 ? o.innerH(x, z) : this.ground(x, z);
        pos.set([x, y, z], p * 3); dd[p] = reg.dist(x, z);
        const [u, v] = this.dataUV(x, z);
        nearUV.set([(u - N.x0) / N.w, (v - N.y0) / N.h], p * 2); farUV.set([u / 4 / F.w, v / 4 / F.h], p * 2);
        p++;
      }
    }
    const idx = [];
    for (let a = 0; a < A; a++) for (let i = 0; i < NR; i++) { const s = a * (NR + 1) + i, t = (a + 1) * (NR + 1) + i; idx.push(s, t, s + 1, t, t + 1, s + 1); /* wound so the faces look up */ }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aNear', new THREE.BufferAttribute(nearUV, 2)); g.setAttribute('aD', new THREE.BufferAttribute(dd, 1)); g.setAttribute('aFar', new THREE.BufferAttribute(farUV, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const U = o.U;
    this.uniforms = {
      uCam: U.uCam, uFogColor: U.uFogColor, uMoonDir: U.uMoonDir, uFogDensity: U.uFogDensity, uTime: U.uTime,
      uSq: { value: new THREE.Vector3(3000, 3950, 6500) }, uHaze: { value: { phone: 0.1, laptop: 0.07, ultra: 0.06 }[o.quality] ?? 0.07 },
      uNearC: { value: N.tex }, uFarC: { value: F.tex },
    };
    const m = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VS, fragmentShader: FS });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -5;
    this.mesh = mesh; this.tris = idx.length / 3; o.scene.add(mesh);
  }
  set visible(v) { if (this.mesh) this.mesh.visible = v; }
  get visible() { return !!(this.mesh && this.mesh.visible); }
}
