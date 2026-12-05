// The diffused edge of wind. Past a certain point it pushes lightly, then harder, then harder still the further in you
// go (Chris): it should feel as if you might get through, but it is just too hard. A last hard limit sits far inside.
// pushAt(d, w, t): the push in metres a second at distance d (0 middle, 1 the wall), gusting a little over time t.
// WindFX: what makes the wind seen: streaming leaves / mist / snow / sand round the camera, and a band of streaming
// mist over the edge itself that you can see from the valley floor and from far off.
import * as THREE from 'three';
import { STYLES } from './styles.js';

const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export function pushK(d, w) { if (d <= w.start) return 0; const x = Math.min(1, (d - w.start) / (w.hard - w.start)); return Math.pow(x, w.power); }
// gusts: a slow swell, so the wind sometimes eases enough for you to gain a few metres, then shoves you back
export function gustAt(t, w) { return 1 + w.gust * (0.6 * Math.sin(t * 0.83) + 0.4 * Math.sin(t * 2.17 + 1.3)); }
export function pushAt(d, w, t = 0) { return w.max * pushK(d, w) * gustAt(t, w); }

// ------------------------------------------------------------------------------------------------ particles
const PART_VS = /* glsl */`
uniform vec3 uCamP; uniform vec3 uTravel; uniform vec3 uWind; uniform float uD; uniform vec2 uGrad;
uniform float uStart, uHard, uPow; uniform float uR, uRY, uTime, uOn, uPx;
attribute vec4 aSeed; attribute vec4 aCol; attribute vec2 aSize; attribute float aKind;
varying vec2 vUv; varying vec4 vCol; varying float vKind; varying float vA;
void main(){
  vec3 box = vec3(uR, uRY, uR);
  vec3 base = aSeed.xyz * box;
  float sp = 0.65 + 0.7 * aSeed.w;                          // each one rides the wind at its own speed
  vec3 rel = mod(base + uTravel * sp - uCamP + box * 0.5, box) - box * 0.5;
  float ph = aSeed.w * 40.0;
  rel += vec3(sin(uTime * 1.7 + ph), 0.6 * sin(uTime * 2.3 + ph * 1.7), cos(uTime * 1.3 + ph * 0.7)) * (aKind < 0.5 ? 0.9 : 0.25);
  vec3 wp = uCamP + rel;
  float dp = uD + dot(uGrad, rel.xz);                       // this one's distance to the border (d), from the camera's
  float x = clamp((dp - uStart) / (uHard - uStart), 0.0, 1.0);
  float k = pow(x, uPow);
  float edge = 1.0 - smoothstep(0.38, 0.5, max(abs(rel.x) / uR, max(abs(rel.z) / uR, abs(rel.y) / uRY)));
  float near = smoothstep(1.2, 4.0, length(rel));
  vA = uOn * smoothstep(uStart - 0.015, uStart + 0.05, dp) * (0.22 + 0.78 * sqrt(k)) * edge * near * aCol.a;
  vCol = aCol; vKind = aKind; vUv = position.xy;
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  float s = mix(aSize.x, aSize.y, fract(aSeed.w * 7.13));
  vec2 c = position.xy;
  if (aKind < 0.5) {                                        // a leaf: tumbling
    float a = uTime * (2.0 + 3.0 * aSeed.w) + ph; float ca = cos(a), sa = sin(a);
    c = vec2(c.x * ca - c.y * sa, (c.x * sa + c.y * ca) * (0.35 + 0.65 * abs(sin(a * 0.7))));
    mv.xy += c * s;
  } else if (aKind < 1.5) {                                 // a puff of mist
    mv.xy += c * s;
  } else {                                                  // a streak, long along the wind as seen from here
    vec3 vd = (viewMatrix * vec4(uWind, 0.0)).xyz; vec2 d2 = vd.xy; float L = length(d2);
    d2 = L > 1e-4 ? d2 / L : vec2(1.0, 0.0); vec2 n2 = vec2(-d2.y, d2.x);
    float len = s * (1.0 + 9.0 * clamp(L, 0.0, 1.0)) * (0.5 + k);
    mv.xy += d2 * c.x * len + n2 * c.y * aSize.x;
  }
  gl_Position = projectionMatrix * mv;
  if (vA < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);    // nothing to draw: off screen
}`;
const PART_FS = /* glsl */`
varying vec2 vUv; varying vec4 vCol; varying float vKind; varying float vA;
uniform vec3 uFogColor;
void main(){
  float a;
  if (vKind < 0.5) { vec2 p = vUv; a = smoothstep(1.0, 0.75, abs(p.x) + abs(p.y) * 1.6); }        // leaf: a diamond
  else if (vKind < 1.5) { float r = length(vUv); a = pow(max(0.0, 1.0 - r), 2.2); }               // mist: soft round
  else { a = (1.0 - smoothstep(0.6, 1.0, abs(vUv.x))) * (1.0 - smoothstep(0.3, 1.0, abs(vUv.y))); }  // streak
  a *= vA; if (a < 0.003) discard;
  vec3 c = vCol.rgb * (vKind < 0.5 ? 0.8 : 0.75) + uFogColor * 0.25;  // lit by the night, a little of the haze in it
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ------------------------------------------------------------------------------------------------ the veil
const VEIL_VS = /* glsl */`
attribute vec2 aUV; varying vec2 vUV; varying vec3 vW;
void main(){ vUV = aUV; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const VEIL_FS = /* glsl */`
uniform float uTime, uVeil, uGust, uFogD, uIn; uniform vec3 uCamP, uVeilCol, uFogColor;
varying vec2 vUV; varying vec3 vW;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){
  // streaks run along the wind (across the band, toward the valley), and move inward over time
  vec2 p = vec2(vUV.x, vUV.y * 7.0 + uTime * 0.55);
  float s = vn(p * vec2(1.6, 0.3)) * 0.65 + vn(p * vec2(3.7, 0.7) + 7.0) * 0.35;
  s = smoothstep(0.42, 0.95, s);
  float band = smoothstep(0.0, 0.18, vUV.y) * (1.0 - smoothstep(0.55, 1.0, vUV.y));
  float dc = distance(vW, uCamP);
  float near = smoothstep(40.0, 220.0, dc);                         // you never see a wall when you are inside it
  float a = uVeil * uIn * s * band * near * (0.75 + 0.25 * uGust);
  float f = 1.0 - exp(-pow(dc * uFogD, 1.35));
  vec3 c = mix(uVeilCol * 0.42, uFogColor, f * 0.8);
  if (a < 0.003) discard;
  gl_FragColor = vec4(c, a * (1.0 - f * 0.65));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class WindFX {
  // o: { scene, region, U (world.js uniforms), groundAt(x, z), count }
  constructor(o) {
    this.o = o; const { region } = o; this.region = region; this.style = STYLES[region.style];
    this.travel = new THREE.Vector3(); this.wind = new THREE.Vector3(1, 0, 0);
    this.makeParticles(o.count || 1500); this.makeVeil();
  }
  makeParticles(n) {
    const st = this.style, quad = new THREE.InstancedBufferGeometry();
    quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    const seed = new Float32Array(n * 4), col = new Float32Array(n * 4), size = new Float32Array(n * 2), kind = new Float32Array(n);
    let r = 9876; const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
    const tot = st.parts.reduce((s, p) => s + p.share, 0); const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      let u = R() * tot, part = st.parts[0]; for (const p of st.parts) { if (u < p.share) { part = p; break; } u -= p.share; }
      seed.set([R(), R(), R(), R()], i * 4);
      c.set(part.cols[Math.floor(R() * part.cols.length)]); col.set([c.r, c.g, c.b, part.alpha], i * 4);
      size.set(part.size, i * 2); kind[i] = part.kind;
    }
    quad.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
    quad.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 4));
    quad.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 2));
    quad.setAttribute('aKind', new THREE.InstancedBufferAttribute(kind, 1));
    quad.instanceCount = n;
    const w = this.region.wind;
    this.pu = {
      uCamP: { value: new THREE.Vector3() }, uTravel: { value: this.travel }, uWind: { value: this.wind }, uD: { value: 0 }, uGrad: { value: new THREE.Vector2() },
      uStart: { value: w.start }, uHard: { value: w.hard }, uPow: { value: w.power }, uR: { value: 110 }, uRY: { value: 70 }, uTime: this.o.U.uTime, uOn: { value: 1 }, uPx: { value: 1 },
      uFogColor: this.o.U.uFogColor,
    };
    const m = new THREE.ShaderMaterial({ uniforms: this.pu, vertexShader: PART_VS, fragmentShader: PART_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(quad, m); mesh.frustumCulled = false; mesh.renderOrder = 6;
    this.parts = mesh; this.o.scene.add(mesh); this.tris = n * 2;
  }
  // a band of streaming mist over the edge: from just inside the wall, rising outward, to the hard limit
  makeVeil() {
    const reg = this.region, w = reg.wind, A = 256;
    const rows = [[w.start + 0.02, -6], [1.0, 28], [1.12, 95], [1.3, 200], [w.hard, 330]];
    const rad = rows.map(([lv]) => reg.contour(lv, A)), crest = reg.contour(1.0, A);
    const base = new Float32Array(A); for (let i = 0; i < A; i++) { const a = i / A * Math.PI * 2; base[i] = this.o.groundAt(reg.center[0] + Math.cos(a) * crest[i], reg.center[1] + Math.sin(a) * crest[i]); }
    const pos = [], uv = [], idx = [];
    let around = 0;
    for (let i = 0; i <= A; i++) {
      const k = i % A, a = k / A * Math.PI * 2;
      if (i > 0) { const k0 = (i - 1) % A, a0 = k0 / A * Math.PI * 2; around += Math.hypot(Math.cos(a) * crest[k] - Math.cos(a0) * crest[k0], Math.sin(a) * crest[k] - Math.sin(a0) * crest[k0]); }
      rows.forEach(([, up], j) => {
        const r = rad[j][k]; pos.push(reg.center[0] + Math.cos(a) * r, base[k] + up, reg.center[1] + Math.sin(a) * r);
        uv.push(around / 60, j / (rows.length - 1));
      });
    }
    const R = rows.length;
    for (let i = 0; i < A; i++) for (let j = 0; j < R - 1; j++) { const a = i * R + j, b = (i + 1) * R + j; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    this.vu = { uTime: this.o.U.uTime, uVeil: { value: this.style.veilA }, uIn: { value: 1 }, uGust: { value: 1 }, uFogD: { value: 0.00042 }, uCamP: { value: new THREE.Vector3() }, uVeilCol: { value: new THREE.Color(this.style.veil) }, uFogColor: this.o.U.uFogColor };
    const m = new THREE.ShaderMaterial({ uniforms: this.vu, vertexShader: VEIL_VS, fragmentShader: VEIL_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5;
    this.veil = mesh; this.o.scene.add(mesh); this.tris += idx.length / 3;
  }
  // every frame, after the camera has moved
  update(dt, cam, t) {
    const reg = this.region, w = reg.wind, d = reg.dist(cam.x, cam.z), g = reg.grad(cam.x, cam.z);
    // the wind blows inward, and a little upward where it meets the wall
    const up = d > 0.97 ? 0.18 : 0.06;
    this.wind.set(-g.x, up, -g.z).normalize();
    const speed = 5 + pushAt(Math.max(d, w.start + 0.05), w, t) * 1.15;      // the particles race a little faster than the push
    this.travel.addScaledVector(this.wind, speed * dt);
    const T = this.travel; T.x %= 110; T.y %= 70; T.z %= 110;               // the pattern repeats every box, so this is invisible
    const pu = this.pu; pu.uCamP.value.copy(cam); pu.uD.value = d; pu.uGrad.value.set(g.x * g.per, g.z * g.per);
    pu.uOn.value = d > w.start - 0.12 ? 1 : 0; this.parts.visible = pu.uOn.value > 0;
    this.vu.uCamP.value.copy(cam); this.vu.uGust.value = gustAt(t, w);
    this.vu.uIn.value = 1 - 0.85 * sm(0.88, 1.0, d);                               // out in the wind itself the streaming leaves show it; the band is for seeing it from inside and afar
    return { d, push: pushAt(d, w, t) };
  }
  set visible(v) { this.parts.visible = v; this.veil.visible = v; }
}
