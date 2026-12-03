// kit.js: the shared spell-light kit, ported from Moon Faire's Kore (Coven of the Moon Faire, jester_kit.js: the spell kit
// and "the look under the lore") to three.js 0.170 as an ES module. Smooth, not faceted: points, sprites, rings, ribbons.
// Sizes are Moon Faire metres: the fight draws heroes at Moon Faire's size (hero root scaled by 1 / 0.61), so the numbers
// stay as Chris's code wrote them.
//
// What changed from r128 (see docs/spells/plan.md, section 4):
//  - hex colours are read as sRGB and turned to linear by three.js itself, so Moon Faire's extra convertSRGBToLinear() goes
//  - plain [r, g, b] colours were linear in both, so they port unchanged
//  - shaders keep linearToOutputTexel (0.170 still gives it to ShaderMaterial)
//  - our heroes are unlit: the spell's point light on her becomes a glow added to her material (heroGlow below)
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sm = (e0, e1, x) => { const u = cl((x - e0) / (e1 - e0), 0, 1); return u * u * (3 - 2 * u); };
export const win = (t, a, b, fade) => sm(a, a + (fade || 0.15), t) * (1 - sm(b - (fade || 0.15), b, t));
export const vcl = (x, a, b) => Math.min(b == null ? 1 : b, Math.max(a == null ? 0 : a, x));
export const vramp = (t, a, b) => vcl((t - a) / (b - a));
export const vease = (x) => { x = vcl(x); return x * x * (3 - 2 * x); };
export const vwin = (t, a, b, c, d) => Math.min(vramp(t, a, b), 1 - vramp(t, c, d));
export const rs = () => Math.random() * 2 - 1;

// Moon Faire's colours
export const COL = { violet: [0.58, 0.24, 1.0], magenta: [1.0, 0.30, 0.80], pale: [0.86, 0.72, 1.0], gold: [1.0, 0.74, 0.30], white: [1, 1, 1] };
export const V_VIOLET = 0xd070ff, V_GOLD = 0xffb040, V_DUSK = 0x8f6cff, V_STAR = 0xdfe6ff, V_ICE = 0x9fb4ff, V_EMBER = 0xffdcae;
export const colOf = (a, k) => new THREE.Color(a[0] * (k || 1), a[1] * (k || 1), a[2] * (k || 1));
export const vC = (hex, gain) => new THREE.Color(hex).multiplyScalar(gain);       // r128 needed .convertSRGBToLinear(); 0.170 does it in new Color(hex)

// additive "glow only" blending: adds light, leaves the picture's alpha alone
export function glowOnly(m, pre) {
  m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = pre ? THREE.OneFactor : THREE.SrcAlphaFactor; m.blendDst = THREE.OneFactor;
  m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; return m;
}
const VBLEND = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const V_END = '\n gl_FragColor = linearToOutputTexel(gl_FragColor); }';
const V_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

// ---------- pictures drawn once on a canvas (no picture files) ----------
const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const ctex = (c) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; };
let TEX = null;
export function textures() {
  if (TEX) return TEX;
  const soft = (S) => { const c = cvs(S, S), g = c.getContext('2d'), h = S / 2, gr = g.createRadialGradient(h, h, 0, h, h, h); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, S, S); return ctex(c); };
  const sigil = (() => {
    const S = 512, c = cvs(S, S), g = c.getContext('2d'), m = S / 2; g.translate(m, m); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round';
    g.shadowColor = '#fff'; g.shadowBlur = 14;
    g.lineWidth = 9; g.beginPath(); g.arc(0, 0, m * 0.86, 0, TAU); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.arc(0, 0, m * 0.74, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, m * 0.30, 0, TAU); g.stroke();
    g.lineWidth = 6; for (let k = 0; k < 4; k++) { g.rotate(TAU / 4); g.beginPath(); g.moveTo(0, m * 0.12); g.lineTo(0, m * 0.74); g.stroke(); }
    g.lineWidth = 3; g.rotate(TAU / 8); for (let k = 0; k < 4; k++) { g.rotate(TAU / 4); g.beginPath(); g.moveTo(0, m * 0.34); g.lineTo(0, m * 0.58); g.stroke(); g.beginPath(); g.arc(0, m * 0.64, m * 0.03, 0, TAU); g.fill(); }
    for (let k = 0; k < 12; k++) { g.rotate(TAU / 12); g.beginPath(); g.arc(0, m * 0.80, m * 0.018, 0, TAU); g.fill(); }
    g.beginPath(); g.arc(0, 0, m * 0.07, 0, TAU); g.fill();
    return ctex(c);
  })();
  TEX = { glow: soft(128), soft: soft(64), sigil };
  return TEX;
}

// ---------- one pool of glowing points (stars and soft motes), drawn in one call ----------
export function makePoints(fx, n) {
  const N = n || 900, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N), kind = new Float32Array(N);
  const vel = new Float32Array(N * 3), life = new Float32Array(N), max = new Float32Array(N), grav = new Float32Array(N), drag = new Float32Array(N), s0 = new Float32Array(N), tw = new Float32Array(N);
  let next = 0, kindNext = 0;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1)); geo.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  const mat = glowOnly(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uVH: { value: 800 } },
    vertexShader: 'attribute vec3 aColor; attribute float aSize; attribute float aAlpha; attribute float aKind; uniform float uVH; varying vec3 vC; varying float vA; varying float vK;\nvoid main(){ vC = aColor; vA = aAlpha; vK = aKind; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = max(1.5, aSize * 1.6 * projectionMatrix[1][1] * uVH * 0.5 / max(0.05, -mv.z)); }',
    fragmentShader: 'varying vec3 vC; varying float vA; varying float vK;\nvoid main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float a = 1.0 - (sqrt(abs(p.x)) + sqrt(abs(p.y))); float star = pow(max(a, 0.0), 1.3) * 1.9 + exp(-dot(p, p) * 6.0) * 0.5; float mote = exp(-dot(p, p) * 3.2) * 0.9; gl_FragColor = vec4(vC * mix(star, mote, vK) * vA, 1.0); }' }), true);
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 30;
  const _dbs = new THREE.Vector2(); pts.onBeforeRender = (r) => { r.getDrawingBufferSize(_dbs); mat.uniforms.uVH.value = _dbs.y; };
  fx.add(pts);
  const _d = new THREE.Vector3();
  function emit(x, y, z, vx, vy, vz, lf, sz, c, g, dr) {
    const i = next; next = (next + 1) % N;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    life[i] = max[i] = lf; s0[i] = sz; col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; grav[i] = g || 0; drag[i] = dr == null ? 1.2 : dr; tw[i] = Math.random() * 20; kind[i] = kindNext;
  }
  function burst(p, n, speed, lf, sz, c, g, dr, up) {
    for (let i = 0; i < n; i++) { const d = _d.set(rs(), rs() + (up || 0), rs()).normalize(), sp = speed * (0.35 + 0.65 * Math.random()); emit(p.x, p.y, p.z, d.x * sp, d.y * sp, d.z * sp, lf * (0.5 + 0.5 * Math.random()), sz * (0.5 + Math.random()), c, g, dr); }
  }
  function mist(p, n, rad, lf, sz, c, vy) { for (let i = 0; i < n; i++) emit(p.x + rs() * rad, p.y + rs() * rad, p.z + rs() * rad, rs() * 0.06, (vy || 0) + rs() * 0.05, rs() * 0.06, lf * (0.6 + 0.4 * Math.random()), sz * (0.5 + Math.random()), c, 0, 0.6); }
  function motes(p, n, rad, lf, sz, c, vy) { kindNext = 1; mist(p, n, rad, lf, sz, c, vy); kindNext = 0; }
  function step(dt, t) {
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) { if (alpha[i] !== 0) { alpha[i] = 0; size[i] = 0; } continue; }
      life[i] -= dt; const a = i * 3, k = Math.max(0, 1 - drag[i] * dt);
      vel[a] *= k; vel[a + 1] = vel[a + 1] * k - grav[i] * dt; vel[a + 2] *= k;
      pos[a] += vel[a] * dt; pos[a + 1] += vel[a + 1] * dt; pos[a + 2] += vel[a + 2] * dt;
      const u = cl(life[i] / max[i], 0, 1), env = Math.min(1, (1 - u) * 8) * Math.pow(u, 0.6);
      alpha[i] = env * (0.65 + 0.35 * Math.sin(t * 17 + tw[i])); size[i] = s0[i] * (0.6 + 0.4 * u);
    }
    for (const k of ['position', 'aSize', 'aAlpha', 'aColor', 'aKind']) geo.attributes[k].needsUpdate = true;
  }
  function clear() { life.fill(0); }
  return { emit, burst, mist, motes, step, clear, object: pts };
}

// ---------- glow sprites ----------
export function makeSprite(fx, tex, col, order) {
  const m = glowOnly(new THREE.SpriteMaterial({ map: tex, color: colOf(col), depthWrite: false, transparent: true, opacity: 0 }));
  const s = new THREE.Sprite(m); s.visible = false; s.renderOrder = order || 28; fx.add(s); return s;
}
export function show(s, p, size, op, rot) { if (op <= 0.003) { s.visible = false; return; } s.visible = true; s.position.copy(p); s.scale.set(size, size, 1); s.material.opacity = Math.min(1, op * 0.62); if (rot != null) s.material.rotation = rot; }

// ---------- shock rings: thin rings that run out and fade (facing the camera, or flat on the ground) ----------
export function makeShocks(fx, n) {
  const addMat = (c) => glowOnly(new THREE.MeshBasicMaterial({ color: colOf(c), transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide }));
  const geo = new THREE.RingGeometry(0.94, 1, 96, 1), list = []; let next = 0;
  for (let i = 0; i < (n || 8); i++) {
    const m = new THREE.Mesh(geo, addMat(COL.violet)), r = { m, t: 1, dur: 1, r0: 0, r1: 1, flat: false };
    m.visible = false; m.renderOrder = 27; fx.add(m); list.push(r);
    m.onBeforeRender = (rn, sc, cam) => { if (!r.flat) { m.quaternion.copy(cam.quaternion); m.updateMatrixWorld(); } };
  }
  function shock(p, r0, r1, dur, c, flat) {
    const r = list[next]; next = (next + 1) % list.length; r.t = 0; r.dur = dur; r.r0 = r0; r.r1 = r1; r.flat = !!flat; r.m.position.copy(p);
    if (flat) { r.m.position.y += 0.02; r.m.rotation.set(-Math.PI / 2, 0, 0); } r.m.material.color.copy(colOf(c)); r.m.visible = true;
  }
  function step(dt) { for (const r of list) { if (r.t >= r.dur) { r.m.visible = false; continue; } r.t += dt; const u = Math.min(1, r.t / r.dur), e = 1 - Math.pow(1 - u, 3); r.m.scale.setScalar(Math.max(0.001, lerp(r.r0, r.r1, e))); r.m.material.opacity = (1 - u) * (1 - u); } }
  function clear() { for (const r of list) { r.t = r.dur = 1; r.m.visible = false; } }
  return { shock, step, clear };
}

// ---------- "the look under the lore": named shapes drawn afresh each frame; whatever is not asked for again is hidden ----------
const V_WAVE = `varying vec2 vUv; uniform float uAlpha; uniform vec3 uColor;
  void main(){ float r = length(vUv * 2.0 - 1.0);
    float v = smoothstep(0.035, 0.0, abs(r - 0.94)) * 1.3 + smoothstep(0.6, 0.94, r) * step(r, 0.94) * 0.22;
    gl_FragColor = vec4(uColor * v, uAlpha * step(r, 1.0));` + V_END;
const V_HOOP = `varying vec2 vUv; uniform float uAlpha; uniform vec3 uColor;
  void main(){ float r = length(vUv * 2.0 - 1.0), a = atan(vUv.y - 0.5, vUv.x - 0.5);
    float v = smoothstep(0.009, 0.0, abs(r - 0.965)) + step(0.5, fract(a * 36.0 / 6.28318)) * smoothstep(0.012, 0.0, abs(r - 0.925)) * 0.35 + exp(-abs(r - 0.965) * 30.0) * 0.05;
    gl_FragColor = vec4(uColor * v, uAlpha * step(r, 1.0));` + V_END;
const V_MOTE_V = `attribute vec4 aSeed; uniform vec3 uOrigin; uniform float uAge, uLife, uEmit, uSpread, uRise, uSize, uInward, uSwirl, uFlat, uH; varying float vA;
  void main(){
    float la = uAge - aSeed.x * uEmit, u = la / (uLife * (0.6 + 0.4 * aSeed.w));
    if (la < 0.0 || u >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; return; }
    float th = aSeed.y * 6.28318 + uSwirl * la, ph = acos(2.0 * aSeed.z - 1.0);
    float k = mix(1.0 - (1.0 - u) * (1.0 - u), (1.0 - u) * (1.0 - u), uInward);
    float d = uSpread * (0.3 + 0.7 * fract(aSeed.w * 7.31)) * k;
    vec3 p = uOrigin + vec3(d * sin(ph) * cos(th), d * cos(ph) * uFlat + uRise * la, d * sin(ph) * sin(th));
    vec4 mv = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float persp = projectionMatrix[3][3] == 1.0 ? 1.0 : 1.0 / max(0.1, -mv.z);
    gl_PointSize = uSize * (0.5 + fract(aSeed.x * 13.7)) * sin(u * 3.14159) * uH * 0.5 * projectionMatrix[1][1] * persp;
    vA = sin(u * 3.14159) * (0.55 + 0.45 * sin(la * 23.0 + aSeed.y * 40.0));
  }`;
const V_MOTE_F = `varying float vA; uniform vec3 uColor; uniform float uSpark;
  void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p);
    float s = mix(exp(-r * r * 9.0) * 1.5, (0.012 / (abs(p.x) * abs(p.y) + 0.012)) * max(0.0, 1.0 - r) + exp(-r * r * 7.0) * 0.8, uSpark);
    gl_FragColor = vec4(uColor * s, vA);` + V_END;

export function makeLook(fx, camNow) {
  const pool = new Map(), auto = [], plane = new THREE.PlaneGeometry(1, 1), moteGeo = {}, _vsz = new THREE.Vector2();
  const tex = textures();
  const seeds = (n) => { const g = new THREE.BufferGeometry(), a = new Float32Array(n * 4); let s = 9001 + n; for (let i = 0; i < a.length; i++) { s = (s * 16807) % 2147483647; a[i] = s / 2147483647; } g.setAttribute('aSeed', new THREE.BufferAttribute(a, 4)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); return g; };
  const basic = (map, color, gain) => new THREE.MeshBasicMaterial(Object.assign({ map, color: vC(color, gain), toneMapped: false }, VBLEND));
  const shader = (frag, uniforms, vert) => new THREE.ShaderMaterial(Object.assign({ vertexShader: vert || V_VERT, fragmentShader: frag, uniforms }, VBLEND));
  const flatQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), _tq = new THREE.Quaternion(), _sq = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
  const _d = [0, 1, 2, 3, 4, 5, 6, 7].map(() => new THREE.Vector3()), _m4 = new THREE.Matrix4();
  let ns = '';
  function get(id, make) { id = ns + id; let o = pool.get(id); if (!o) { o = make(); o.renderOrder = 30; o.frustumCulled = false; fx.add(o); auto.push(o); pool.set(id, o); } o.visible = true; return o; }
  // tilt 0 stands the picture up facing the way rootQ faces, 1 lays it flat; or pass a quaternion
  function place(m, pos, rootQ, size, spin, tilt) {
    if (tilt && tilt.isQuaternion) _tq.copy(tilt); else { _tq.copy(rootQ); _sq.copy(rootQ).multiply(flatQ); _tq.slerp(_sq, tilt || 0); }
    m.quaternion.copy(_tq).multiply(_sq.setFromAxisAngle(Z, spin || 0)); m.position.copy(pos); m.scale.set(size, size, 1);
  }
  const VF = {
    set ns(v) { ns = v || ''; },
    begin() { for (const o of auto) o.visible = false; },
    wave(id, pos, rootQ, size, alpha, tilt, color, gain) {
      if (alpha <= 0.003 || size <= 0) return;
      const m = get(id, () => new THREE.Mesh(plane, shader(V_WAVE, { uAlpha: { value: 1 }, uColor: { value: vC(color == null ? V_VIOLET : color, gain == null ? 1.9 : gain) } })));
      place(m, pos, rootQ, size, 0, tilt == null ? 1 : tilt); m.material.uniforms.uAlpha.value = Math.min(1, alpha);
    },
    hoop(id, pos, rootQ, size, spin, alpha, tilt, color, gain) {
      if (alpha <= 0.003 || size <= 0) return;
      const m = get(id, () => new THREE.Mesh(plane, shader(V_HOOP, { uAlpha: { value: 1 }, uColor: { value: vC(color == null ? V_STAR : color, (gain == null ? 2.0 : gain) * 0.75) } })));
      place(m, pos, rootQ, size, spin, tilt == null ? 1 : tilt); m.material.uniforms.uAlpha.value = Math.min(1, alpha);
    },
    orb(id, pos, size, alpha, color, gain) {
      if (alpha <= 0.003 || size <= 0) return;
      const m = get(id, () => new THREE.Mesh(plane, basic(tex.soft, color == null ? V_STAR : color, gain == null ? 2.6 : gain)));
      m.quaternion.copy(camNow().quaternion); m.position.copy(pos); m.scale.set(size, size, 1); m.material.opacity = Math.min(1, alpha);
    },
    strip(id, from, to, width, alpha, color, gain) {          // a soft streak from one point to another, turned to face the camera
      const dir = _d[0].copy(to).sub(from), len = dir.length();
      if (alpha <= 0.003 || len < 0.02) return;
      const m = get(id, () => new THREE.Mesh(plane, basic(tex.soft, color == null ? 0xffffff : color, gain == null ? 1.8 : gain)));
      const x = _d[1].copy(dir).normalize(), view = _d[2].copy(camNow().position).sub(from).normalize(), y = _d[3].copy(view).cross(x).normalize(), z = _d[4].copy(x).cross(y);
      m.quaternion.setFromRotationMatrix(_m4.makeBasis(x, y, z)); m.position.copy(from).addScaledVector(dir, 0.5); m.scale.set(len, width, 1); m.material.opacity = Math.min(1, alpha);
    },
    flare(id, pos, len, width, alpha, color, gain, upright) {  // a thin line of light across the picture
      if (alpha <= 0.003 || len <= 0.02) return;
      const r = _d[5].set(upright ? 0 : 1, upright ? 1 : 0, 0).applyQuaternion(camNow().quaternion).multiplyScalar(len / 2);
      VF.strip(id, _d[6].copy(pos).sub(r), _d[7].copy(pos).add(r), width, alpha, color == null ? V_STAR : color, gain == null ? 3.0 : gain);
    },
    // n points of dust born over 'emit' seconds from origin, each living about 'life' seconds; age: seconds since the first
    motes(id, origin, n, age, o) {
      o = o || {}; const emit = o.emit == null ? 0.3 : o.emit, life = o.life == null ? 0.9 : o.life;
      if (age <= 0 || age > emit + life) return;
      const color = o.color == null ? V_VIOLET : o.color;
      const m = get(id, () => { const p = new THREE.Points(moteGeo[n] || (moteGeo[n] = seeds(n)), new THREE.ShaderMaterial(Object.assign({ vertexShader: V_MOTE_V, fragmentShader: V_MOTE_F,
        uniforms: { uOrigin: { value: new THREE.Vector3() }, uAge: { value: 0 }, uLife: { value: 1 }, uEmit: { value: 0 }, uSpread: { value: 1 }, uRise: { value: 0 }, uSize: { value: 0.07 }, uInward: { value: 0 }, uSwirl: { value: 0 }, uFlat: { value: 1 }, uSpark: { value: 0 }, uH: { value: 800 }, uColor: { value: vC(color, o.gain == null ? 2.6 : o.gain) } } }, VBLEND)));
        p.onBeforeRender = (r) => { const rt = r.getRenderTarget(); p.material.uniforms.uH.value = rt ? rt.height : r.getDrawingBufferSize(_vsz).y; }; return p; });
      const u = m.material.uniforms; u.uOrigin.value.copy(origin); u.uAge.value = age; u.uLife.value = life; u.uEmit.value = emit; u.uSpread.value = o.spread == null ? 0.6 : o.spread; u.uRise.value = o.rise == null ? 0.2 : o.rise; u.uSize.value = o.size == null ? 0.07 : o.size;
      u.uInward.value = o.inward ? 1 : 0; u.uSwirl.value = o.swirl || 0; u.uFlat.value = o.flatten == null ? 1 : o.flatten; u.uSpark.value = o.spark == null ? (color === V_STAR ? 0 : 1) : o.spark;
    }
  };
  return VF;
}

// ---------- the light a spell throws on the hero: our heroes are unlit, so it is a glow added to her own material ----------
// A soft tint that fades with distance from the light, stronger at her silhouette's edge. set(worldPos, hexColour, strength, reach)
export function heroGlow(hero) {
  if (hero.userData.glowU) return glowControl(hero.userData.glowU);      // already set up on this hero: share it
  const U = hero.userData.glowU = { uGlowPos: { value: new THREE.Vector3() }, uGlowCol: { value: new THREE.Color(0) }, uGlowK: { value: 0 }, uGlowR: { value: 3.2 } };
  const mats = new Set();
  hero.traverse((o) => { if (o.isMesh && o.material && !mats.has(o.material)) mats.add(o.material); });
  for (const m of mats) {
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      if (prev) prev(sh, r);
      Object.assign(sh.uniforms, U);
      // our heroes carry no vertex normals (unlit, painted): the facet's own normal comes from the screen-space slope
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGlowW;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n vGlowW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGlowW; uniform vec3 uGlowPos, uGlowCol; uniform float uGlowK, uGlowR;')
        .replace('#include <opaque_fragment>', `if (uGlowK > 0.001) {
            vec3 gN = normalize(cross(dFdx(vGlowW), dFdy(vGlowW))), gV = normalize(cameraPosition - vGlowW);
            float gf = uGlowK * pow(clamp(1.0 - distance(vGlowW, uGlowPos) / uGlowR, 0.0, 1.0), 1.6);
            float ge = 1.0 - clamp(abs(dot(gN, gV)), 0.0, 1.0); ge *= ge;
            outgoingLight += uGlowCol * gf * (0.15 + 0.8 * ge) + uGlowCol * gf * outgoingLight * 0.25;
          }
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'heroGlow';
    m.needsUpdate = true;
  }
  return glowControl(U);
}
function glowControl(U) {
  let k = 0, kNow = 0; const pos = new THREE.Vector3(), col = new THREE.Color();
  return {
    // call every frame with the strongest light this frame (like Moon Faire's light(p, k, hex))
    begin() { k = 0; },
    light(p, strength, hex) { if (strength <= k) return; k = strength; pos.copy(p); col.set(hex == null ? 0xb060ff : hex); },
    update(dt) { kNow += (k - kNow) * Math.min(1, dt * 14 + (dt === 0 ? 1 : 0)); U.uGlowPos.value.copy(pos); U.uGlowCol.value.copy(col); U.uGlowK.value = kNow; },
    clear() { k = kNow = 0; U.uGlowK.value = 0; }
  };
}
