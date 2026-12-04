// io.js: Io's moves' lights and props, ported from Moon Faire's Io (Coven of the Moon Faire: io_lod.js, her own spell kit,
// and io-new-moves.frag.js) and from the battle screen's effects (battle/fx/battle-fx.js, io-spells.js; game/fx/battle.js)
// to three.js 0.170. Each move's lights are keyed to the move's own clock, at Moon Faire's times. The numbers are Moon
// Faire's (metres, seconds): the fight draws her at Moon Faire's size (her root scaled by 1 / scale, about 1 / 0.563).
// Her look: growing light, soft gold with a green edge, pearl at the brightest; never fire, except her witchfire moves.
//
//   const fx = makeIoFx({ hero, scene, camera, clips });  // hero: Io's loaded scene inside a group scaled 1 / scale
//   fx.play('defend');  ...each frame, after the animation and springs: fx.update(dt);
//   IO_SOUNDS: which sound (game/sound/sound.js) each move plays, and when.
import * as THREE from 'three';
import { textures, makePoints, makeSprite, show, heroGlow, makeTrance, TAU, cl, sm, lerp, rs } from './kit.js';
import { makeBattleFX } from './battle.js';
import { makeIoSpells } from './io-spells.js';
import { makeIoWood } from './io-wood.js';

const PI = Math.PI;
// her colours (Moon Faire's FXC): soft gold, a green edge, pearl at the brightest
export const IO_COL = { gold: [1.0, 0.78, 0.34], green: [0.56, 0.95, 0.40], pearl: [1.0, 0.96, 0.84], leaf: [0.66, 0.92, 0.72], dust: [0.86, 0.78, 0.60] };

// which sounds each move plays: [seconds into the move, sound name, ...its arguments]
export const IO_SOUNDS = {
  defend: [[0.05, 'ioGuard']],
  hurt: [[0.04, 'hit', 0.9]],
  item: [[0.35, 'herb']],
  win: [[1.05, 'swish']],
  crescent: [[1.08, 'blessCast'], [2.34, 'swing', 'io'], [2.38, 'strike', 0.9]],
  flame: [[0.05, 'witchfire'], [1.10, 'witchfireBurst', 0.8]],
  starbolt: [[0.55, 'moonBladeFly'], [1.10, 'moonBladeHit', 1.2], [1.10, 'hit', 0.6]],
  tidewhisper: [[0.55, 'swish'], [1.15, 'salve'], [1.15, 'hit', 0.6]],
  gale: [[0.55, 'swish'], [1.05, 'swish'], [1.05, 'hit', 0.7]],
  blades: [[0.05, 'moonBlades'], [1.38, 'moonBladeFly'], [1.51, 'moonBladeFly'], [1.64, 'moonBladeFly'], [1.77, 'moonBladeFly'], [1.90, 'moonBladeFly'],
    [1.70, 'moonBladeHit', 0.7], [1.83, 'moonBladeHit', 0.7], [1.96, 'moonBladeHit', 0.7], [2.09, 'moonBladeHit', 0.7], [2.22, 'moonBladeHit', 0.7]],
  briars: [[0.05, 'rootCast'], [0.5, 'briarsRise'], [1.15, 'thornHit', 1.1]],
  rootsnare: [[0.05, 'rootCast'], [0.5, 'briarsRise'], [1.15, 'thornHit', 0.9]],
  mend: [[0.05, 'mend']], moondew: [[0.05, 'mend'], [1.5, 'salve']], remedy: [[0.05, 'herb'], [1.5, 'mend']],
  moonsteel: [[0.05, 'blessCast'], [1.5, 'moonsteel']], harvest: [[0.05, 'blessCast'], [1.6, 'harvestMoon']],
  waxing: [[0.05, 'waxingLight']],
  moonlight: [[0.05, 'moonlight'], [2.0, 'moonlightHit', 1.1], [2.3, 'moonlightHit', 1.0], [2.6, 'moonlightHit', 0.9]],
  salve: [[0.05, 'salveOpen'], [5.4, 'salve']],
  garden: [[0.05, 'seedSow'], [7.5, 'gardenBloom']],
  garden_moon: [[0.05, 'seedSow'], [7.5, 'gardenBloom'], [12.45, 'moonlight'], [14.4, 'moonlightHit', 1.1], [14.7, 'moonlightHit', 1.0], [15.0, 'moonlightHit', 0.9]],
  guardian: [[0.05, 'prayer', 'guardian'], [7.0, 'guardianGrow'], [11.6, 'guardianCharge'], [13.02, 'guardianBurst', 1.3]],
  thorn: [[0.05, 'thornwakeCast'], [1.8, 'briarsRise'], [2.62, 'thornHit', 1.1]],
  revive: [[0.05, 'rootCall'], [6.4, 'rootboundReturn']],
  cradle: [[0.05, 'brambleCradle']],
  lunara: [[0.05, 'prayer', 'lunara']], envoi: [[0.05, 'prayer', 'envoi']],
  twin_moons: [[0.05, 'tranceBegin'], [0.6, 'lunarTrance'], [2.85, 'moonlight'], [4.45, 'tranceBurst', 0.7], [4.5, 'tranceShine', 'io'], [4.8, 'moonlightHit', 1.1], [5.1, 'moonlightHit', 1.0], [5.4, 'moonlightHit', 0.9]]
};

export function makeIoFx(opts) {
  const { hero, scene } = opts;
  const camNow = () => opts.camera;
  const fx = new THREE.Group(); fx.name = 'io-fx'; scene.add(fx);
  const B = {}; hero.traverse((o) => { if (o.isBone) B[o.name] = o; });
  const tex = textures(), P = makePoints(fx, 900), glow = heroGlow(hero);
  const BF = makeBattleFX(); fx.add(BF.grp);
  const V = () => new THREE.Vector3(), Qt = () => new THREE.Quaternion();
  const _a = V(), _b = V(), _c = V(), _rq = Qt(), _rp = V();
  const auto = [];
  const spriteA = (t, c, order) => { const s = makeSprite(fx, t, c, order); auto.push(s); return s; };
  const gHand = spriteA(tex.glow, IO_COL.gold), gHand2 = spriteA(tex.glow, IO_COL.green);

  // ---- named points on her, from our bones (world places) ----
  const OFF = { handR: new THREE.Vector3(-0.004, -0.036, 0.005), handL: new THREE.Vector3(0.004, -0.036, 0.005), bookMid: new THREE.Vector3(0.0008, -0.0546, 0.0117) };
  function anchor(name, out) {
    out = out || V(); hero.updateMatrixWorld(true);
    switch (name) {
      case 'handR': return out.copy(OFF.handR).applyMatrix4(B.hand_R.matrixWorld);
      case 'handL': return out.copy(OFF.handL).applyMatrix4(B.hand_L.matrixWorld);
      case 'chest': return out.set(0, 0.02, 0.07).applyMatrix4(B.chest.matrixWorld);
      case 'pendant': return out.set(0, 0.0, 0.085).applyMatrix4(B.chest.matrixWorld);
      case 'head': return out.set(0, 0.05, 0.06).applyMatrix4(B.head.matrixWorld);
      case 'book': return out.copy(OFF.bookMid).applyMatrix4(B.book.matrixWorld);
      case 'hips': return out.setFromMatrixPosition(B.hips.matrixWorld);
      case 'feet': return out.setFromMatrixPosition(hero.parent.matrixWorld);
      default: return out.set(0, 0.02, 0.07).applyMatrix4(B.chest.matrixWorld);
    }
  }
  // her frame: her root's place and turn. She faces +z; her foe stands in front of her (Moon Faire's dummy at 1.40 m)
  function frame() { hero.parent.getWorldQuaternion(_rq); hero.parent.getWorldPosition(_rp); }
  const at0 = (out, x, y, z) => out.set(x, y, z).applyQuaternion(_rq).add(_rp);       // a point in her frame (Moon Faire metres)
  const yaw = () => Math.atan2(2 * (_rq.w * _rq.y + _rq.x * _rq.z), 1 - 2 * (_rq.y * _rq.y + _rq.x * _rq.x));
  const cue = (a, at) => { if (a.t >= at && !a.fired[at]) { a.fired[at] = true; return true; } return false; };

  // ---- her hat, loose: the hat's own triangles of Io.glb, at rest, with her own paint. When she faints her hat bone shrinks
  // away and this falls from her head to the ground beside her, as Moon Faire's does (hatApply).
  let hatProp = null; const hatRestQ = Qt();
  function makeHat() {
    const skinned = []; hero.traverse((o) => { if (o.isSkinnedMesh) skinned.push(o); });
    const g = new THREE.Group(); g.visible = false;
    hero.updateMatrixWorld(true);
    const rootInv = hero.matrixWorld.clone().invert();
    let hatW = null;
    for (const m of skinned) {
      const hi = m.skeleton.bones.indexOf(B.hat); if (hi < 0) continue;
      if (!hatW) hatW = V().setFromMatrixPosition(m.skeleton.boneInverses[hi].clone().invert()).applyMatrix4(m.matrixWorld.clone().premultiply(rootInv));      // the hat bone at rest
    }
    if (!hatW) hatW = V();
    for (const m of skinned) {
      const bones = m.skeleton.bones, keep = new Set(['hat', 'hatTip', 'hatTip2'].map((n) => bones.indexOf(B[n])).filter((i) => i >= 0));
      const geo = m.geometry, pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, uv = geo.attributes.uv, idx = geo.index;
      const dom = new Uint8Array(pos.count);
      for (let v = 0; v < pos.count; v++) { let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(v, k); if (w > bw) { bw = w; best = si.getComponent(v, k); } } dom[v] = keep.has(best) ? 1 : 0; }
      const M = m.matrixWorld.clone().premultiply(rootInv), out = [], ouv = [], p = V();
      const n = idx ? idx.count : pos.count;
      for (let t = 0; t < n; t += 3) {
        const a = idx ? idx.getX(t) : t, b = idx ? idx.getX(t + 1) : t + 1, c = idx ? idx.getX(t + 2) : t + 2;
        if (!(dom[a] && dom[b] && dom[c])) continue;
        for (const v of [a, b, c]) { p.fromBufferAttribute(pos, v).applyMatrix4(M).sub(hatW); out.push(p.x, p.y, p.z); if (uv) ouv.push(uv.getX(v), uv.getY(v)); }
      }
      if (!out.length) continue;
      const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); if (ouv.length) hg.setAttribute('uv', new THREE.Float32BufferAttribute(ouv, 2));
      const mesh = new THREE.Mesh(hg, m.material); mesh.frustumCulled = false; g.add(mesh);
    }
    hero.add(g);      // in her own units, carried by her root
    // where it lands: Moon Faire's place for it (0.66 m to her right, a little forward), tipped on its brim, the lowest point on the ground
    const qG = Qt().setFromEuler(new THREE.Euler(0.22, 0.9, -0.30, 'YXZ'));
    let low = 0; g.traverse((o) => { if (!o.isMesh) return; const pa = o.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { p0.fromBufferAttribute(pa, i).applyQuaternion(qG); low = Math.min(low, p0.y); } });
    const sc = hero.parent ? 1 / hero.parent.scale.x : 0.563;
    return { g, qG, G: new THREE.Vector3(-0.66 * sc, -low + 0.004, 0.40 * sc), pivot: hatW };
  }
  const p0 = V();
  function hatFall(k) {        // k: 0 on her head, 1 on the ground (Moon Faire's hatK)
    if (!B.hat) return;
    if (k <= 0.002) { if (hatProp) hatProp.g.visible = false; if (B.hat.scale.x !== 1) { B.hat.scale.setScalar(1); B.hat.updateMatrixWorld(true); } return; }
    if (!hatProp) hatProp = makeHat();
    B.hat.scale.setScalar(0.0001); B.hat.updateMatrixWorld(true);
    const H = hatProp, e = k * k * (3 - 2 * k), m = hero.matrixWorld.clone().invert();
    const from = V().setFromMatrixPosition(B.hat.matrixWorld).applyMatrix4(m), fq = B.hat.getWorldQuaternion(Qt()).premultiply(hero.getWorldQuaternion(Qt()).invert());
    H.g.visible = true; H.g.position.copy(from).lerp(H.G, e); H.g.position.y += 0.16 * Math.sin(PI * Math.min(1, k * 1.15)) * (1 - e);
    H.g.quaternion.copy(fq).slerp(H.qG, e); H.g.rotateX(-1.4 * Math.sin(PI * e));
  }

  // ================= her own spell kit (Moon Faire's io_lod.js, "the lights and the things of her spells") =================
  // Everything is drawn in her frame, fxL: a group that follows her root's place and turn (not its size), so Moon Faire's
  // numbers (metres in front of her, +z) port as they are. GROWING LIGHT, soft gold with a green edge and pearl where it is
  // brightest; sparks are small four-pointed stars; silverleaf. It never looks like fire. Her shaders write their colours
  // straight, as in Moon Faire (no output conversion), so they look the same.
  const fxL = new THREE.Group(); fxL.name = 'io-fx-local'; fx.add(fxL);
  const glowOnly2 = (m, pre) => { m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = pre ? THREE.OneFactor : THREE.SrcAlphaFactor; m.blendDst = THREE.OneFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; m.transparent = true; m.depthWrite = false; return m; };
  const FXC = { gold: [1.0, 0.78, 0.34], green: [0.56, 0.95, 0.40], pearl: [1.0, 0.96, 0.84], leaf: [0.66, 0.92, 0.72] };
  let fxSeed = 20261114; const frnd = () => { fxSeed = (fxSeed * 1664525 + 1013904223) >>> 0; return fxSeed / 4294967296; }, frs = (x) => (frnd() * 2 - 1) * x;
  // ----- specks of light: motes (0), four-pointed stars (1), small glowing leaves (2). One draw for all of them. -----
  const PN = 1100, IMN = 110, PT = { n: 0, pos: new Float32Array(PN * 3), vel: new Float32Array(PN * 3), life: new Float32Array(PN), max: new Float32Array(PN), size: new Float32Array(PN), col: new Float32Array(PN * 3), kind: new Float32Array(PN), rot: new Float32Array(PN), spin: new Float32Array(PN), drag: new Float32Array(PN), grav: new Float32Array(PN) }, IM = [];
  const aPos = new THREE.InstancedBufferAttribute(new Float32Array((PN + IMN) * 3), 3), aSize = new THREE.InstancedBufferAttribute(new Float32Array(PN + IMN), 1), aCol = new THREE.InstancedBufferAttribute(new Float32Array((PN + IMN) * 3), 3), aRot = new THREE.InstancedBufferAttribute(new Float32Array(PN + IMN), 1), aKind = new THREE.InstancedBufferAttribute(new Float32Array(PN + IMN), 1);
  const partGeo = new THREE.InstancedBufferGeometry(); partGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); partGeo.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [n, at] of [['iPos', aPos], ['iSize', aSize], ['iCol', aCol], ['iRot', aRot], ['iKind', aKind]]) { at.setUsage(THREE.DynamicDrawUsage); partGeo.setAttribute(n, at); }
  partGeo.instanceCount = 0;
  const partMesh = new THREE.Mesh(partGeo, glowOnly2(new THREE.ShaderMaterial({ side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 iPos; attribute float iSize; attribute vec3 iCol; attribute float iRot; attribute float iKind; varying vec2 vUv; varying vec3 vCol; varying float vKind;\nvoid main() { vUv = position.xy * 2.0; vCol = iCol; vKind = iKind; float c = cos(iRot), s = sin(iRot); vec2 q = vec2(c * position.x - s * position.y, s * position.x + c * position.y) * iSize; vec4 mv = modelViewMatrix * vec4(iPos, 1.0); mv.xy += q; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec2 vUv; varying vec3 vCol; varying float vKind;\nvoid main() { float r = length(vUv); float a;\n if (vKind < 0.5) a = pow(max(0.0, 1.0 - r), 2.2);\n else if (vKind < 1.5) { vec2 p = abs(vUv); a = max(pow(max(0.0, 1.0 - r), 3.0), max(exp(-p.y * 20.0) * max(0.0, 1.0 - p.x), exp(-p.x * 20.0) * max(0.0, 1.0 - p.y))); }\n else { float w = 0.36 * (1.0 - vUv.y * vUv.y); a = (1.0 - smoothstep(w - 0.06, w + 0.02, abs(vUv.x))) * step(abs(vUv.y), 1.0) * (0.55 + 0.45 * (1.0 - smoothstep(0.0, 0.07, abs(vUv.x)))); }\n gl_FragColor = vec4(vCol * a, a); }' }), true));
  partMesh.frustumCulled = false; partMesh.renderOrder = 20; fxL.add(partMesh);
  // emit(place, speed, how long it lives, size, colour, kind, and how it slows, falls and spins): places in her frame
  function emit(x, y, z, vx, vy, vz, life, size, col, kind, drag, grav, spin) { if (PT.n >= PN) return; const i = PT.n++, j = i * 3; PT.pos[j] = x; PT.pos[j + 1] = y; PT.pos[j + 2] = z; PT.vel[j] = vx; PT.vel[j + 1] = vy; PT.vel[j + 2] = vz; PT.life[i] = PT.max[i] = life; PT.size[i] = size; PT.col[j] = col[0]; PT.col[j + 1] = col[1]; PT.col[j + 2] = col[2]; PT.kind[i] = kind || 0; PT.rot[i] = frnd() * TAU; PT.spin[i] = spin == null ? frs(1.5) : spin; PT.drag[i] = drag == null ? 1.2 : drag; PT.grav[i] = grav || 0; }
  // a light that is there for this frame only
  function glw(p, size, col, a, kind, rot) { if (IM.length < IMN && a > 0.003) IM.push([p.x, p.y, p.z, size, col[0] * a, col[1] * a, col[2] * a, kind || 0, rot || 0]); }
  const mote = () => { const t = frnd(); return t < 0.5 ? FXC.gold : t < 0.82 ? FXC.green : FXC.pearl; };
  function fxParticles(dt) {
    let i = 0; while (i < PT.n) { PT.life[i] -= dt; if (PT.life[i] <= 0) { const l = --PT.n; if (i !== l) { for (const k of ['life', 'max', 'size', 'kind', 'rot', 'spin', 'drag', 'grav']) PT[k][i] = PT[k][l]; for (const k of ['pos', 'vel', 'col']) for (let c = 0; c < 3; c++) PT[k][i * 3 + c] = PT[k][l * 3 + c]; } continue; }
      const j = i * 3, dk = Math.max(0, 1 - PT.drag[i] * dt); PT.vel[j] *= dk; PT.vel[j + 1] = PT.vel[j + 1] * dk - PT.grav[i] * dt; PT.vel[j + 2] *= dk; PT.pos[j] += PT.vel[j] * dt; PT.pos[j + 1] += PT.vel[j + 1] * dt; PT.pos[j + 2] += PT.vel[j + 2] * dt; PT.rot[i] += PT.spin[i] * dt; i++; }
    for (i = 0; i < PT.n; i++) { const j = i * 3, u = PT.life[i] / PT.max[i], al = Math.min(1, (1 - u) * 9) * Math.min(1, u * 2.2), tw = PT.kind[i] === 1 ? 0.7 + 0.3 * Math.sin(PT.rot[i] * 9) : 1;
      aPos.array[j] = PT.pos[j]; aPos.array[j + 1] = PT.pos[j + 1]; aPos.array[j + 2] = PT.pos[j + 2]; aSize.array[i] = PT.size[i] * (0.6 + 0.4 * u); aCol.array[j] = PT.col[j] * al * tw; aCol.array[j + 1] = PT.col[j + 1] * al * tw; aCol.array[j + 2] = PT.col[j + 2] * al * tw; aRot.array[i] = PT.kind[i] === 1 ? 0 : PT.rot[i]; aKind.array[i] = PT.kind[i]; }
    let n = PT.n; for (const m of IM) { const j = n * 3; aPos.array[j] = m[0]; aPos.array[j + 1] = m[1]; aPos.array[j + 2] = m[2]; aSize.array[n] = m[3]; aCol.array[j] = m[4]; aCol.array[j + 1] = m[5]; aCol.array[j + 2] = m[6]; aKind.array[n] = m[7]; aRot.array[n] = m[8]; n++; }
    IM.length = 0; partGeo.instanceCount = n; aPos.needsUpdate = aSize.needsUpdate = aCol.needsUpdate = aRot.needsUpdate = aKind.needsUpdate = true; partMesh.visible = n > 0;
  }
  // ----- a ribbon of light: a strip laid between pairs of points, each pair fading as it ages -----
  const RIB_V = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const RIB_F = 'uniform vec3 uA; uniform vec3 uB; uniform float uK; varying vec2 vUv; void main() { float e = 1.0 - abs(vUv.y * 2.0 - 1.0); float a = pow(e, 1.4) * vUv.x * uK; vec3 c = mix(uB, uA, e * e); gl_FragColor = vec4(c * a, a); }';
  const ribMat = (c1, c2) => glowOnly2(new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uA: { value: new THREE.Vector3(c1[0], c1[1], c1[2]) }, uB: { value: new THREE.Vector3(c2[0], c2[1], c2[2]) }, uK: { value: 1 } }, vertexShader: RIB_V, fragmentShader: RIB_F }), true);
  const RIBS = [];
  function makeRibbon(N, life, c1, c2) {
    const pos = new THREE.BufferAttribute(new Float32Array(N * 6), 3), uv = new THREE.BufferAttribute(new Float32Array(N * 4), 2), idx = []; pos.setUsage(THREE.DynamicDrawUsage); uv.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('uv', uv); g.setIndex(idx);
    const mesh = new THREE.Mesh(g, ribMat(c1, c2)); mesh.frustumCulled = false; mesh.renderOrder = 19; mesh.visible = false; fxL.add(mesh);
    const R = { mesh, pts: [], life, push(p, q, k) { R.pts.unshift({ p: p.clone(), q: q.clone(), age: 0, s: k == null ? 1 : k }); if (R.pts.length > N) R.pts.length = N; },
      tick(dt) { for (const t of R.pts) t.age += dt; while (R.pts.length && R.pts[R.pts.length - 1].age >= R.life) R.pts.pop(); const n = R.pts.length; mesh.visible = n > 1; if (n < 2) return;
        for (let i = 0; i < N; i++) { const t = R.pts[Math.min(i, n - 1)], u = i < n ? Math.max(0, 1 - t.age / R.life) * t.s * Math.min(1, i / 2) : 0; pos.setXYZ(i * 2, t.p.x, t.p.y, t.p.z); pos.setXYZ(i * 2 + 1, t.q.x, t.q.y, t.q.z); uv.setXY(i * 2, u, 0); uv.setXY(i * 2 + 1, u, 1); }
        pos.needsUpdate = uv.needsUpdate = true; } };
    RIBS.push(R); return R;
  }
  // ----- the crescent of light her sickle throws: a flat crescent, horns back, that flies to the foe -----
  const WAVE = (() => { const pos = [], uv = [], idx = [], NW = 28, R = 0.46; for (let i = 0; i <= NW; i++) { const t = i / NW, an = lerp(-1.75, 1.75, t), w = 0.012 + 0.13 * Math.pow(Math.sin(PI * t), 0.8); pos.push(R * Math.sin(an), 0, R * Math.cos(an) - R, (R - w) * Math.sin(an), 0, (R - w) * Math.cos(an) - R + w * 0.35); uv.push(1, 0.15, 1, 1); }
    for (let i = 0; i < NW; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const m = new THREE.Mesh(g, ribMat(FXC.pearl, FXC.gold)); m.frustumCulled = false; m.renderOrder = 19; m.visible = false; fxL.add(m); return m; })();
  const RIB_CUT = makeRibbon(40, 0.50, FXC.pearl, [1.0, 0.70, 0.22]);
  // places on her, in her frame
  const _inv = new THREE.Matrix4();
  const local = (out) => out.applyMatrix4(_inv);
  const anchorL = (name, out) => local(anchor(name, out));
  const boneL = (bn, x, y, z, out) => local(out.set(x, y, z).applyMatrix4(B[bn].matrixWorld));          // a point in a bone's frame (her own units), in her frame
  // the foe: in front of her, its middle at this distance (Moon Faire's dummy stood at 1.40 m; ours stands where the fight puts it)
  let DZ = 2.4;

  // ----- her sickle (Moon Faire's G5: a dark twisted grip, a golden crescent blade), made here in the faceted style. It is
  // folded into her moon pendant; it unfolds from there onto her right hand, and folds back. Moon Faire's sizes (metres). -----
  const SICK = (() => {
    const G = new THREE.Group(); G.visible = false;
    const gold = new THREE.MeshStandardMaterial({ color: 0xe8b44a, roughness: 0.3, metalness: 0.85, emissive: 0x6a3c06, emissiveIntensity: 0.55, flatShading: true });
    const grip = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.7, metalness: 0.1, flatShading: true });
    // the grip along z through her fist; the blade a crescent in the plane of her forearm (d0) and z, flat across p0
    const d0 = B.hand_R.position.clone().normalize(), Z = new THREE.Vector3(0, 0, 1);      // her forearm at rest
    const p0 = V().crossVectors(Z, d0).normalize();
    const tube = (pts, rad, sides, mat) => { const c = new THREE.CatmullRomCurve3(pts); const g = new THREE.TubeGeometry(c, Math.max(2, pts.length * 2), 1, sides, false), P = g.attributes.position, cp = V(), v = V(), segs = g.parameters.tubularSegments;
      for (let i = 0; i <= segs; i++) { c.getPointAt(i / segs, cp); const r = typeof rad === 'function' ? rad(i / segs) : rad; for (let j = 0; j <= sides; j++) { const k = i * (sides + 1) + j; v.fromBufferAttribute(P, k).sub(cp).multiplyScalar(r).add(cp); P.setXYZ(k, v.x, v.y, v.z); } }
      g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); G.add(m); return m; };
    const at = (z) => Z.clone().multiplyScalar(z);
    tube([at(-0.055), at(0.075)], 0.0105, 6, grip); tube([at(0.070), at(0.090)], 0.0125, 6, gold); tube([at(-0.068), at(-0.055)], 0.0125, 6, gold);
    // the blade: a flat crescent (two rows of points, its width across the curve), drawn as faceted strips
    const R = 0.088, Cb = at(0.088).addScaledVector(d0, R), N = 18, inner = [], outer = [];
    for (let i = 0; i <= N; i++) { const t = (i / N) * 4.05, w = 0.0030 + 0.0250 * Math.pow(Math.sin(PI * Math.min(1, 0.12 + (i / N) * 0.88)), 0.8);
      const c = Cb.clone().addScaledVector(d0, -R * Math.cos(t)).addScaledVector(Z, R * Math.sin(t)), outD = c.clone().sub(Cb).normalize();
      outer.push(c.clone().addScaledVector(outD, w * 0.5)); inner.push(c.clone().addScaledVector(outD, -w * 0.5)); }
    const pos = [], idx = [], th = 0.0028;
    for (let i = 0; i <= N; i++) { for (const [q, s] of [[outer[i], 1], [inner[i], 1], [outer[i], -1], [inner[i], -1]]) { const v = q.clone().addScaledVector(p0, s * th); pos.push(v.x, v.y, v.z); } }
    for (let i = 0; i < N; i++) { const a = i * 4, b = a + 4; idx.push(a, b, a + 1, a + 1, b, b + 1, a + 2, a + 3, b + 2, a + 3, b + 3, b + 2, a, a + 2, b, a + 2, b + 2, b, a + 1, b + 1, a + 3, a + 3, b + 1, b + 3); }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setIndex(idx);
    const blade = new THREE.Mesh(bg.toNonIndexed(), gold); blade.geometry.computeVertexNormals(); G.add(blade);
    // in her hand: the middle of her fist, her own units (Moon Faire's 0.073 m down the hand, 0.024 m across)
    const S = (hero.parent ? 1 / hero.parent.scale.x : 0.563) * 1.25, Pc = d0.clone().multiplyScalar(0.073 * S / 1.25).addScaledVector(p0, 0.024 * S / 1.25);      // a quarter bigger than Moon Faire's, to read at her size
    B.hand_R.add(G); G.scale.setScalar(S);
    const tipOut = outer[Math.round(N * 0.92)], tipIn = inner[Math.round(N * 0.92)], mid = outer[Math.round(N * 0.5)], hilt = at(0.09);
    return { G, blade, Pc, S, N, pts: { hilt, mid, tipOut, tipIn, inner: at(0.095), outer: outer[N], far: outer[Math.round(N * 0.55)] } };
  })();
  // ----- the friend she heals (Moon Faire's: "a plain grey artist's mannequin the same height as her, with no face and no
  // clothes"), 1.30 m in front of her and facing her; it holds a plain sword for Moonsteel and Harvest Moon -----
  const fxStd = (hex, rough) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough });
  const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)), seg || 20);
  const capsule = (r0, r1, len, seg) => { const pts = []; for (let i = 0; i <= 6; i++) { const q = (i / 6) * PI / 2; pts.push([r0 * Math.sin(q), -r0 * Math.cos(q)]); } for (let i = 0; i <= 6; i++) { const q = (i / 6) * PI / 2; pts.push([r1 * Math.cos(q), len + r1 * Math.sin(q)]); } return lathe(pts, seg || 14); };
  const fxPart = (grp, geo, mat, x, y, z, rx, ry, rz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); grp.add(m); return m; };
  const ALLY = new THREE.Group(); ALLY.position.set(0, 0, 1.30); ALLY.rotation.y = PI; ALLY.visible = false; fxL.add(ALLY);
  { const grey = fxStd(0x85878f, 0.7), joint = fxStd(0x63656d, 0.6), ball = (r, x, y, z) => fxPart(ALLY, new THREE.SphereGeometry(r, 14, 10), joint, x, y, z);
    fxPart(ALLY, lathe([[0, 1.41], [0.062, 1.43], [0.082, 1.50], [0.078, 1.57], [0.05, 1.62], [0, 1.63]], 18), grey, 0, 0, 0); fxPart(ALLY, capsule(0.036, 0.034, 0.05), grey, 0, 1.345, 0);
    fxPart(ALLY, lathe([[0, 1.01], [0.10, 1.02], [0.115, 1.12], [0.14, 1.24], [0.15, 1.31], [0.10, 1.355], [0, 1.36]], 18), grey, 0, 0, 0).scale.z = 0.72; fxPart(ALLY, lathe([[0, 0.83], [0.11, 0.85], [0.135, 0.92], [0.12, 0.99], [0, 1.005]], 18), grey, 0, 0, 0).scale.z = 0.74;
    for (const sd of [-1, 1]) { ball(0.046, sd * 0.17, 1.30, 0); fxPart(ALLY, capsule(0.040, 0.034, 0.22), grey, sd * 0.185, 1.03, 0, 0, 0, sd * 0.07); ball(0.036, sd * 0.20, 1.00, 0); fxPart(ALLY, capsule(0.032, 0.026, 0.20), grey, sd * 0.215, 0.775, 0.012, 0.06, 0, sd * 0.05); fxPart(ALLY, capsule(0.026, 0.030, 0.085), grey, sd * 0.228, 0.66, 0.02, 0.1, 0, sd * 0.03);
      ball(0.052, sd * 0.085, 0.84, 0); fxPart(ALLY, capsule(0.058, 0.046, 0.33), grey, sd * 0.09, 0.47, 0, 0, 0, sd * 0.012); ball(0.044, sd * 0.094, 0.455, 0); fxPart(ALLY, capsule(0.042, 0.032, 0.33), grey, sd * 0.096, 0.085, 0); fxPart(ALLY, capsule(0.036, 0.034, 0.12), grey, sd * 0.098, 0.036, -0.03, PI / 2, 0, 0).scale.x = 1.1; } }
  const SWORD = new THREE.Group(); SWORD.visible = false; ALLY.add(SWORD); SWORD.position.set(-0.235, 0.68, 0.06);
  { const steel = new THREE.MeshStandardMaterial({ color: 0xb8bcc8, roughness: 0.3, metalness: 0.8, flatShading: true }), hilt = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.8, flatShading: true });
    fxPart(SWORD, new THREE.BoxGeometry(0.03, 0.10, 0.03), hilt, 0, 0.0, 0); fxPart(SWORD, new THREE.BoxGeometry(0.13, 0.018, 0.03), steel, 0, 0.06, 0); fxPart(SWORD, new THREE.CylinderGeometry(0.004, 0.022, 0.66, 4), steel, 0, 0.40, 0); }
  const swordEnds = (A, Bp) => { SWORD.updateMatrixWorld(true); A.set(0, 0.73, 0).applyMatrix4(SWORD.matrixWorld); Bp.set(0, 0.07, 0).applyMatrix4(SWORD.matrixWorld); };
  let allyW = 0;
  function allyTick(dt, want) { allyW = want ? 1 : 0; ALLY.visible = !!want; }   // the friend simply stands there for the whole cast
  const IOS = makeIoSpells(BF);
  const PEND = new THREE.Vector3(0, -0.042, 0.068);      // her moon pendant, in her chest's frame (Io.glb)
  // k: 0 folded in her pendant .. 1 open in her hand
  function sickleSet(k) {
    const G = SICK.G; G.visible = k > 0.01; if (!G.visible) return;
    const e = k * k * (3 - 2 * k);
    // from the pendant (carried by her chest) to her fist, growing and swinging open as it comes
    const pw = V().copy(PEND).applyMatrix4(B.chest.matrixWorld), pl = B.hand_R.worldToLocal(pw);
    G.position.copy(pl).lerp(SICK.Pc, e); G.scale.setScalar(SICK.S * lerp(0.12, 1, e));
    G.quaternion.setFromAxisAngle(_ax.set(0, 1, 0), (1 - e) * 2.4);
    const n = Math.max(1, Math.round(SICK.N * lerp(0.15, 1, sm(0.25, 1, k)))); SICK.blade.geometry.setDrawRange(0, n * 24);
  }
  const _ax = new THREE.Vector3();
  const sickPt = (name, out) => local(out.copy(SICK.pts[name]).applyMatrix4(SICK.G.matrixWorld));
  const pulse = (t, a, b, c, d) => sm(a, b, t) * (1 - sm(c, d, t));

  // ================= her moves =================
  const MOVES = {};
  // defend: her guard, the book held to her, and the battle's shield before her (battle-fx's shield, as the battle screen does)
  MOVES.defend = (a) => { if (cue(a, 0.05)) BF.shield(true, _rp, yaw()); a.shield = true; };
  // hurt: a pale flash where the blow lands
  MOVES.hurt = (a) => { if (cue(a, 0.03)) { anchor('chest', _a); P.burst(_a, 18, 1.4, 0.5, 0.05, IO_COL.pearl, 0.6, 2.5); } const k = Math.max(0, 1 - a.t / 0.35); if (k > 0) { anchor('chest', _a); show(gHand, _a.addScaledVector(_b.set(0, 0, 1).applyQuaternion(_rq), 0.12), 0.5, 0.9 * k); glow.light(_a, 0.5 * k, 0xfff2dc); } };
  // faint: her hat falls beside her (Moon Faire: hatK = sm(0.45, 1.2, T), held while she lies)
  MOVES.faint = (a) => { hatFall(sm(0.45, 1.2, a.t)); };
  // win: the book snapped shut, a puff of old dust (16 motes, her dust colour), at 1.05 s
  MOVES.win = (a) => {
    if (cue(a, 1.05)) { anchor('book', _c); for (let i = 0; i < 16; i++) P.emit(_c.x + rs() * 0.06, _c.y + rs() * 0.08, _c.z + 0.03, rs() * 0.12, 0.05 + Math.random() * 0.22, 0.05 + Math.random() * 0.15, 0.7 + Math.random() * 0.6, 0.016 + Math.random() * 0.02, IO_COL.dust, -0.05, 1.6); }
    if (cue(a, 1.06)) { anchor('book', _c); P.mist(_c, 10, 0.05, 1.1, 0.035, IO_COL.dust, 0.12); }
  };
  // item: she picks a sprig; a green light in her right hand, then a small gold-green bloom as she smells it (the herb's hit)
  MOVES.item = (a) => {
    const t = a.t, k = sm(0.35, 0.6, t) * (1 - sm(1.6, 1.95, t)); anchor('handR', _a);
    if (k > 0.01) { show(gHand2, _a, 0.16 + 0.05 * Math.sin(t * 9), 0.8 * k); if (Math.random() < 0.4 * k) P.emit(_a.x + rs() * 0.03, _a.y + rs() * 0.03, _a.z + rs() * 0.03, rs() * 0.05, 0.08, rs() * 0.05, 0.8, 0.02, IO_COL.leaf, -0.05, 1.5); }
    if (cue(a, 1.25)) { P.burst(_a, 16, 0.5, 0.9, 0.03, IO_COL.green, -0.2, 2.0, 0.6); P.mist(_a, 8, 0.04, 1.2, 0.04, IO_COL.gold, 0.15); }
    const h = Math.max(0, 1 - Math.abs(t - 1.35) / 0.4); if (h > 0) { show(gHand, _a, 0.3, 0.7 * h); glow.light(_a, 0.35 * h, 0xd8ffb0); }
  };

  // ----- Harvest Crescent: her plain attack. Her hand closes on the moon pendant, it unfolds into the gold sickle, and she
  // makes one wide cut that leaves a crescent of gold light; the light flies to the foe and breaks into sparks. The sickle
  // folds back into the pendant. Moon Faire's own times and numbers (io_lod.js, 'crescent').
  MOVES.crescent = (a, dt) => {
    const T = a.t, grip = pulse(T, 0.2, 0.65, 1.02, 1.3), cut = sm(1.86, 2.26, T);
    // the sickle: out of the pendant as her hand closes on it, open from 1.12 s, folded back by 3.5 s
    sickleSet(T < 2 ? sm(0.95, 1.16, T) : 1 - sm(3.36, 3.5, T));
    const hp = anchorL('handR', V());
    if (grip > 0.02) { const pp = boneL('chest', PEND.x, PEND.y, PEND.z, V()); glw(pp, 0.20 * grip, FXC.gold, 0.9 * grip); glw(pp, 0.07, FXC.pearl, grip); if (frnd() < 0.5 * grip) emit(pp.x + frs(0.02), pp.y + frs(0.02), pp.z + 0.02, frs(0.10), 0.05 + frnd() * 0.16, 0.05 + frnd() * 0.12, 0.7 + frnd() * 0.5, 0.020, FXC.gold, frnd() < 0.3 ? 1 : 0, 1.5, -0.05); glow.light(pp.clone().applyMatrix4(fxL.matrixWorld), 0.25 * grip, 0xffd27a); }
    const pop = pulse(T, 1.08, 1.16, 1.2, 1.5) + pulse(T, 3.36, 3.46, 3.5, 3.8); if (pop > 0.01) { glw(hp, 0.55 * pop, FXC.gold, 0.8 * pop); glw(hp, 0.22 * pop, FXC.pearl, pop, 1); }
    if (T > 1.14 && T < 2.8) { const wide = sm(1.80, 1.96, T); const pin = sickPt('inner', V()), pout = sickPt('outer', V()).lerp(sickPt('far', V()), wide); RIB_CUT.push(pin, pout, (0.30 + 0.70 * wide) * (1 - sm(2.45, 2.8, T))); }       // the light the blade leaves
    if (T > 2.2 && T < 2.95 && RIB_CUT.pts.length > 4) for (let i = 0; i < 3; i++) { const t = RIB_CUT.pts[Math.floor(frnd() * RIB_CUT.pts.length)], u = frnd(); emit(lerp(t.p.x, t.q.x, u), lerp(t.p.y, t.q.y, u), lerp(t.p.z, t.q.z, u), frs(0.25), 0.1 + frnd() * 0.3, frs(0.25), 0.5 + frnd() * 0.5, 0.030 + frnd() * 0.02, frnd() < 0.7 ? FXC.gold : FXC.pearl, 1, 1.4, 0.5); }       // the crescent breaks up into sparks
    // the crescent of light flies to the foe, and strikes
    const fly = (T - 2.06) / 0.32; WAVE.visible = fly > 0 && fly < 1.12;
    if (WAVE.visible) { const e = Math.min(1, fly); WAVE.position.set(0.03 * (1 - e), 1.02 + 0.05 * e, lerp(0.50, DZ - 0.15, e)); WAVE.rotation.set(0, 0, -0.62); WAVE.scale.setScalar(lerp(0.72, 1.15, e)); WAVE.material.uniforms.uK.value = Math.min(1, fly * 6) * (1 - sm(0.92, 1.12, fly)) * 1.25; if (frnd() < 0.8) emit(WAVE.position.x + frs(0.3), WAVE.position.y + frs(0.25), WAVE.position.z - 0.1, frs(0.1), frs(0.1), -0.3, 0.35, 0.025, FXC.gold, 1, 2, 0); }
    const hitT = 2.06 + 0.32; if (T >= hitT && T - dt < hitT) { for (let i = 0; i < 60; i++) { const an = frnd() * TAU, v = 0.5 + frnd() * 1.6, up = frs(1); emit(frs(0.12), 1.05 + frs(0.2), DZ - 0.17, Math.cos(an) * v * 0.9, up * v * 0.8 + 0.3, -Math.abs(Math.sin(an)) * v * 0.6 + 0.25, 0.45 + frnd() * 0.6, 0.028 + frnd() * 0.03, i % 4 === 0 ? FXC.pearl : FXC.gold, i % 3 === 0 ? 0 : 1, 2.2, 1.4); } }
    const fl = pulse(T, hitT - 0.01, hitT + 0.03, hitT + 0.08, hitT + 0.4); if (fl > 0.01) { const c = V().set(0, 1.05, DZ - 0.2); glw(c, 1.2 * fl, FXC.gold, 0.55 * fl); glw(c, 0.5 * fl, FXC.pearl, fl, 1, 0.4); }
    if (cut > 0 && cut < 1) glow.light(hp.clone().applyMatrix4(fxL.matrixWorld), 0.3, 0xffd27a);
  };

  // ================= her short casts (Moon Faire's added moves, io-new-moves.frag.js), with the battle screen's effects =================
  const E_VIO = [0.80, 0.46, 1.0], E_SIL = [0.82, 0.90, 1.0], E_MINT = [0.70, 1.0, 0.80];
  const W = (x, y, z, out) => at0(out || V(), x, y, z);                                  // a point in her frame, in the world
  const foeChest = () => W(0, 1.05, DZ), foeFeet = () => W(0, 0, DZ), friendChest = () => W(0, 1.05, 1.3), friendFeet = () => W(0, 0, 1.3);
  const handW = (s) => anchor(s === 'L' ? 'handL' : 'handR', V());
  // her own small hand lights for each cast, as Moon Faire draws them
  function castGlow(kind, T, col) {
    const hp = anchorL('handR', V());
    if (kind === 'e_throw') { const ch = pulse(T, 0.08, 0.32, 0.56, 0.62); if (ch < 0.01) return; const c = col || E_VIO; glw(hp, 0.17 * ch, c, 0.9 * ch); glw(hp, 0.06 * ch, FXC.pearl, ch, 1); if (frnd() < 0.7 * ch) emit(hp.x + frs(0.03), hp.y + frs(0.03), hp.z + frs(0.03), frs(0.12), 0.1 + frnd() * 0.3, frs(0.12), 0.4 + frnd() * 0.4, 0.016 + frnd() * 0.012, c, 1, 1.6, -0.2); }
    if (kind === 'e_raise') { const g = Math.max(pulse(T, 0.15, 0.55, 1.15, 1.40), pulse(T, 1.20, 1.42, 1.90, 2.30)) * pulse(T, 0.2, 0.5, 1.6, 2.0); if (g < 0.01) return; glw(hp, 0.16 * g, E_SIL, 0.8 * g); glw(hp, 0.05 * g, FXC.pearl, g, 1); if (frnd() < 0.5 * g) emit(hp.x + frs(0.04), hp.y + frs(0.04), hp.z + frs(0.04), frs(0.08), 0.05 + frnd() * 0.2, frs(0.08), 0.5 + frnd() * 0.5, 0.014, E_SIL, 1, 1.4, -0.05); }
    if (kind === 'e_grasp') { const g = pulse(T, 0.30, 0.55, 1.10, 1.30); if (g < 0.01) return; const c = col || E_VIO; glw(hp, 0.14 * g, c, 0.7 * g); for (let i = 0; i < 2; i++) if (frnd() < g) emit(hp.x + frs(0.06), hp.y - 0.04, hp.z + frs(0.06), frs(0.10), -0.5 - frnd() * 0.8, frs(0.10) + 0.15, 0.4 + frnd() * 0.4, 0.018, c, 1, 1.2, 0.8); }
    if (kind === 'e_bless') { const g = pulse(T, 0.35, 0.65, 1.35, 1.7); if (g < 0.01) return; const c = col || E_MINT; hp.y += 0.07; glw(hp, 0.15 * g, c, 0.7 * g); glw(hp, 0.05 * g, FXC.pearl, g, 1); if (frnd() < 0.6 * g) emit(hp.x + frs(0.05), hp.y, hp.z + frs(0.05), frs(0.05), 0.15 + frnd() * 0.2, frs(0.05), 0.6 + frnd() * 0.5, 0.013, frnd() < 0.5 ? c : FXC.gold, 0, 0.8, -0.1); }
    if (kind === 'e_sky' || kind === 'e_moon') { const moon = kind === 'e_moon', end = moon ? 3.15 : 2.7, k = pulse(T, 0.05, 0.60, end - 0.6, end), g = k * (moon ? pulse(T, 0.3, 0.7, 1.45, 1.7) : pulse(T, 0.3, 0.8, 1.9, 2.4)); if (g < 0.01) return;
      for (const sd of ['R', 'L']) { const p = anchorL(sd === 'R' ? 'handR' : 'handL', V()), c = col || E_SIL; glw(p, 0.14 * g, c, 0.7 * g); if (frnd() < 0.5 * g) emit(p.x + frs(0.05), p.y + 0.03, p.z + frs(0.05), frs(0.06), 0.3 + frnd() * 0.4, frs(0.06), 0.7 + frnd() * 0.6, 0.014, frnd() < 0.6 ? c : FXC.pearl, 0, 0.6, -0.15); } }
  }
  const lightAt = (p, k, hex) => glow.light(p, k, hex);
  // roots of living wood (the magic rules: "pale brown, smooth, with small green leaves opening along them"), lit faintly green
  const ROOT_MAT = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHex(0x8a6a40), roughness: 0.86, emissive: new THREE.Color().setHex(0x1c3a12) });
  // the Gale Knot: three pale strokes of wind wound round a bright middle
  const GALE_TEX = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.translate(64, 64); g.lineCap = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 10;
    for (let k = 0; k < 3; k++) { g.rotate(TAU / 3); for (let i = 0; i < 24; i++) { const t = i / 23, a0 = t * 4.2, r0 = 8 + 46 * t, a1 = (t + 1 / 23) * 4.2, r1 = 8 + 46 * (t + 1 / 23); g.strokeStyle = 'rgba(255,255,255,' + (0.95 * (1 - t)).toFixed(3) + ')'; g.lineWidth = 7 * (1 - 0.7 * t); g.beginPath(); g.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0); g.lineTo(Math.cos(a1) * r1, Math.sin(a1) * r1); g.stroke(); } }
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-16, -16, 32, 32); return new THREE.CanvasTexture(c); })();
  // ---- e_throw: one bolt for each element, thrown at her cue (0.60 s), landing half a second later ----
  const BOLTS = {
    // Flame Bolt: the battle's violet witchfire (her witchfire moves are the only fire she has)
    flame: { col: E_VIO, proj: { dur: 0.5, arc: 0.45, color: 0xe08cff, halo: 0x9a3cff, size: 0.34, trail: [0.8, 0.35, 1] }, hit: (p) => { BF.burst(p, [0.85, 0.4, 1], 60, 4.2); BF.ring(foeFeet(), 0xc060ff, 0.2, 1.9, 0.6, 0.9); }, light: 0xc070ff },
    // Starbolt: a four-pointed star of pale gold, spinning, that bursts into her star sparks
    starbolt: { col: FXC.gold, proj: { tex: 'star', dur: 0.5, arc: 0.6, color: 0xfff0c8, halo: 0xffc860, size: 0.42, spin: 9, trail: [1, 0.86, 0.5] }, hit: (p) => { BF.burst(p, [1, 0.9, 0.6], 40, 3.6); BF.ring(foeFeet(), 0xffe0a0, 0.2, 1.6, 0.55, 0.8); const q = local(p.clone()); for (let i = 0; i < 26; i++) emit(q.x + frs(0.1), q.y + frs(0.1), q.z + frs(0.1), frs(1.4), frs(1.4) + 0.3, frs(1.4), 0.5 + frnd() * 0.5, 0.04 + frnd() * 0.03, frnd() < 0.6 ? FXC.gold : FXC.pearl, 1, 2.2, 0.6); }, light: 0xffe0a0 },
    // Tidewhisper: a low, quick ball of sea-blue water that splashes up round the foe
    tidewhisper: { col: [0.55, 0.85, 1.0], proj: { dur: 0.55, arc: 0.22, color: 0xb8ecff, halo: 0x3c9cff, size: 0.3, trail: [0.45, 0.8, 1] }, hit: (p) => { BF.burst(p, [0.55, 0.85, 1], 46, 3.2, { up: 1 }); BF.ring(foeFeet(), 0x7fd0ff, 0.2, 1.7, 0.7, 0.9); const f = foeFeet(); for (let i = 0; i < 70; i++) { const a = Math.random() * TAU, r = 0.25 + Math.random() * 0.25; BF.sparks.emit({ x: f.x + Math.cos(a) * r, y: 0.15, z: f.z + Math.sin(a) * r }, [0.6, 0.88, 1], 1, { speed: 0.4, dir: { x: Math.cos(a) * 0.8, y: 3 + Math.random() * 2.5, z: Math.sin(a) * 0.8 }, life: 0.9, grav: -7, drag: 0.4 }); } BF.puffs.emit(p, [0.3, 0.45, 0.6], 8, { speed: 0.6, life: 0.7, spread: 0.1, grav: 0.2, drag: 2 }); }, light: 0x9fe0ff },
    // Gale Knot: a pale green knot of wind that spins as it flies and unwinds round the foe in a whirl
    gale: { col: [0.72, 1.0, 0.82], proj: { tex: GALE_TEX, dur: 0.45, arc: 0.3, side: 0.25, color: 0xe0fff0, halo: 0x8fe0b0, size: 0.36, spin: 16, trail: [0.7, 1, 0.8] }, hit: (p) => { BF.burst(p, [0.75, 1, 0.85], 30, 3.0); BF.spiral(() => p, [0.75, 1, 0.85], 0.9, 110); BF.ring(foeFeet(), 0xc8ffe0, 0.3, 2.1, 0.6, 0.8); for (let i = 0; i < 3; i++) BF.slash(p.clone().add(V().set(0, (i - 1) * 0.25, 0)), 0xdfffee, i * 2.1, 0.8, 0.3); }, light: 0xd0ffe0 }
  };
  for (const [name, b] of Object.entries(BOLTS)) MOVES[name] = (a) => {
    castGlow('e_throw', a.t, b.col);
    if (cue(a, 0.60)) { const pr = Object.assign({}, b.proj, { from: handW('R'), to: () => foeChest() }); if (typeof pr.tex === 'string') pr.tex = BF.T[pr.tex]; BF.projectile(pr); }
    if (cue(a, 0.60 + b.proj.dur)) { const p = foeChest(); b.hit(p); a.flash = a.t; }
    if (a.flash != null) { const k = Math.max(0, 1 - (a.t - a.flash) / 0.4); if (k > 0) lightAt(foeChest(), 0.6 * k, b.light); }
    const h = pulse(a.t, 0.1, 0.35, 0.55, 0.65); if (h > 0) lightAt(handW('R'), 0.35 * h, b.light);
  };
  // ---- e_raise: Crescent Blades. Five blades of moonlight round her chest at her first cue, flung one after another at her second ----
  MOVES.blades = (a) => {
    castGlow('e_raise', a.t);
    if (cue(a, 0.55)) a.list = BF.blades(() => anchor('chest', V()), 5);
    if (a.list) for (let i = 0; i < 5; i++) if (cue(a, 1.38 + 0.13 * i)) BF.launchBlade(a.list[i], () => foeChest(), 0.32).then(() => { if (act !== a) return; const p = foeChest(); BF.slash(p, 0xcfe0ff, Math.random() * TAU, 0.9, 0.25); BF.burst(p, [0.7, 0.8, 1], 18, 2.8); a.flash = a.t; });
    if (a.flash != null) { const k = Math.max(0, 1 - (a.t - a.flash) / 0.25); if (k > 0) lightAt(foeChest(), 0.4 * k, 0xcfe0ff); }
  };
  // ---- e_grasp: Nightbloom Briars (the battle's violet briars) and Rootsnare (roots of living wood, green) ----
  MOVES.briars = (a) => {
    castGlow('e_grasp', a.t);
    if (cue(a, 0.5)) { BF.sigil(foeFeet(), 0xc070ff, 2.4, 1.8, 2); BF.briars(foeFeet(), 1.7); BF.burst(W(0, 0.25, DZ), [0.75, 0.35, 1], 50, 3, { up: 1 }); }
    if (cue(a, 1.15)) a.flash = a.t; if (a.flash != null) { const k = Math.max(0, 1 - (a.t - a.flash) / 0.4); if (k > 0) lightAt(foeChest(), 0.6 * k, 0xb455ff); }
  };
  MOVES.rootsnare = (a) => {
    castGlow('e_grasp', a.t, FXC.green);
    if (cue(a, 0.5)) { BF.sigil(foeFeet(), 0x9fe08a, 2.2, 1.8, -1.5); BF.tendrils(foeFeet(), 1.7, ROOT_MAT); BF.burst(W(0, 0.2, DZ), [0.55, 0.9, 0.4], 40, 2.6, { up: 1 }); BF.puffs.emit(W(0, 0.1, DZ), [0.35, 0.28, 0.18], 10, { speed: 0.8, life: 0.8, spread: 0.3, grav: 0.4, drag: 2, flat: true }); }
    if (a.t > 0.55 && a.t < 1.6) { const q = local(foeFeet()); if (frnd() < 0.6) emit(q.x + frs(0.5), 0.05, q.z + frs(0.5), frs(0.1), 0.3 + frnd() * 0.4, frs(0.1), 0.8 + frnd() * 0.5, 0.03, FXC.leaf, 2, 1.2, 0.3); }
    if (cue(a, 1.15)) { a.flash = a.t; BF.burst(foeChest(), [0.6, 0.95, 0.45], 30, 2.4); } if (a.flash != null) { const k = Math.max(0, 1 - (a.t - a.flash) / 0.4); if (k > 0) lightAt(foeChest(), 0.5 * k, 0xa8f088); }
  };
  // ---- e_bless: her heals and blessings on a friend ----
  const HEALS = {
    // Lunar Mend: the battle's mend: green-white light rising round the friend, a sigil under them, a burst when it lands
    mend: { col: E_MINT, start: () => { BF.rise(() => friendFeet(), [0.6, 1, 0.75], 1.5, 40, 0.55); BF.sigil(friendFeet(), 0xb8ffd0, 1.8, 1.8, 1.5); }, land: () => BF.burst(friendChest(), [0.6, 1, 0.75], 30, 2, { up: 1 }), light: 0xc8ffd8 },
    // Moondew: cool silver dew gathers over the friend and falls on them in drops
    moondew: { col: [0.80, 0.90, 1.0], start: () => { BF.sigil(friendFeet(), 0xcfe0ff, 1.6, 1.8, -1.2); }, tick: (t) => { if (t > 0.5 && t < 1.55) { const c = friendChest(); for (let i = 0; i < 2; i++) BF.embers.emit({ x: c.x + (Math.random() - 0.5) * 0.6, y: c.y + 0.9, z: c.z + (Math.random() - 0.5) * 0.5 }, [0.75, 0.88, 1], 1, { speed: 0.05, dir: { x: 0, y: -1.8, z: 0 }, life: 0.7, grav: -1.5, drag: 0.3 }); const q = local(c.clone()); if (frnd() < 0.5) glw(q.set(q.x + frs(0.3), q.y + 0.9, q.z + frs(0.25)), 0.05, [0.85, 0.92, 1], 0.8); } }, land: () => { BF.burst(friendChest(), [0.75, 0.88, 1], 34, 2.2, { up: 1 }); BF.ring(friendFeet(), 0xd8e8ff, 0.2, 1.1, 0.6, 0.8); }, light: 0xdfe8ff },
    // Bitter Remedy: a bitter green-brown smoke from her palm that clears into a clean gold-green light on the friend
    remedy: { col: [0.78, 0.86, 0.40], start: () => { BF.sigil(friendFeet(), 0xd8e070, 1.6, 1.8, 1.0); }, tick: (t) => { if (t > 0.5 && t < 1.3 && Math.random() < 0.5) { const c = friendChest(); BF.puffs.emit({ x: c.x, y: c.y - 0.2, z: c.z }, [0.30, 0.36, 0.14], 1, { speed: 0.5, life: 0.9, spread: 0.2, grav: 0.3, drag: 1.5 }); } }, land: () => { BF.burst(friendChest(), [0.8, 0.95, 0.45], 30, 2.2, { up: 1 }); BF.rise(() => friendFeet(), [0.95, 0.9, 0.5], 0.8, 30, 0.45); }, light: 0xe8f0a0 }
  };
  for (const [name, h] of Object.entries(HEALS)) MOVES[name] = (a) => {
    a.ally = true; castGlow('e_bless', a.t, h.col);
    if (cue(a, 0.02)) h.start(); if (h.tick) h.tick(a.t);
    if (cue(a, 1.5)) { h.land(); a.flash = a.t; } if (a.flash != null) { const k = Math.max(0, 1 - (a.t - a.flash) / 0.5); if (k > 0) lightAt(friendChest(), 0.5 * k, h.light); }
  };
  // Moonsteel and Harvest Moon: io-spells.js's own, as the battle screen stages them (her cues 0.5 and 0.95 s, the hit 1.5 s)
  MOVES.moonsteel = (a) => { a.ally = a.sword = true; castGlow('e_bless', a.t, E_SIL); if (cue(a, 0.5)) IOS.moonsteel({ palm: () => handW('R'), blade: swordEnds, releaseIn: 0.45, landIn: 1.0, glowFor: 2.2 }); };
  MOVES.harvest = (a) => { a.ally = a.sword = true; castGlow('e_bless', a.t, FXC.gold); if (cue(a, 0.5)) IOS.harvestMoon({ palm: () => handW('R'), chest: () => friendChest(), feet: () => friendFeet(), blade: swordEnds, releaseIn: 0.45, landIn: 1.1, glowFor: 2.2 }); };
  // ---- e_sky: Waxing Light. The moon waxes over them both, and its light falls on both ----
  MOVES.waxing = (a) => { a.ally = true; castGlow('e_sky', a.t); if (cue(a, 0.75)) IOS.waxingLight({ sky: () => W(0, 2.9, 0.65), allies: [() => anchor('chest', V()), () => friendChest()], landIn: 1.15 }); };
  // ---- e_moon: Moonlight, her great spell. The beam and the sigil on the foe at her second cue; three blows ----
  function moonlightAt(a, t0) {
    if (cue(a, t0 + 1.6)) { BF.beam(foeFeet(), 0xe6eeff, 3.4, 14, 1.9); BF.sigil(foeFeet(), 0xdfe9ff, 3.4, 2.1, 3); }
    for (const h of [2.0, 2.3, 2.6]) if (cue(a, t0 + h)) { const p = foeChest(); BF.burst(p, [0.85, 0.92, 1], 70, 5, { spread: 0.3 }); BF.ring(foeFeet(), 0xe6eeff, 0.3, 3.2, 0.7, 1); a.flash = a.t; a.shake = 1; }
    if (a.t > t0 + 1.6 && a.t < t0 + 3.5) lightAt(foeChest(), 0.35, 0xe6eeff);
    if (a.flash != null) { const k = Math.max(0, 1 - (a.t - a.flash) / 0.35); if (k > 0) lightAt(foeChest(), 0.9 * k, 0xffffff); }
    a.dark = pulse(a.t, t0 + 0.3, t0 + 1.0, t0 + 2.9, t0 + 3.3) * 0.55;
  }
  MOVES.moonlight = (a) => { castGlow('e_moon', a.t); moonlightAt(a, 0); };
  // ---- Twin Moons, her Hour: her sky cast, then her moon cast. Two moons rise from her hands, silver and green, and circle
  // over her; they come down into her as she turns to the foe, and the Hour's glow comes up round her in silver and green ----
  const MOONS = [0, 1].map((i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex(), color: new THREE.Color().setHex(i ? 0xb8ffc8 : 0xe8eeff, THREE.LinearSRGBColorSpace), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; s.renderOrder = 21; fxL.add(s); return s; });
  MOVES.twin_moons = (a) => {
    const T = a.t; a.trance = T > 0.5;
    castGlow(T < 2.8 ? 'e_sky' : 'e_moon', T < 2.8 ? T : T - 2.8, T < 2.8 ? null : [0.75, 1.0, 0.82]);
    const up = sm(0.6, 1.6, T), down = sm(4.0, 4.5, T);
    MOONS.forEach((m, i) => {
      const sd = i ? 1 : -1, ang = T * 0.9 + i * PI, hp = anchorL(i ? 'handL' : 'handR', V());
      const sky = V().set(Math.cos(ang) * 0.42, 2.25 + 0.06 * Math.sin(T * 2 + i), 0.15 + Math.sin(ang) * 0.30);
      const p = hp.clone().lerp(sky, up); if (down > 0) p.lerp(anchorL('chest', V()), down);
      m.visible = up > 0.01 && down < 0.99; m.position.copy(p); m.scale.setScalar(0.12 + 0.62 * up * (1 - 0.7 * down)); m.material.opacity = Math.min(1, up * 1.5) * (1 - down);
      if (m.visible && frnd() < 0.6) emit(p.x + frs(0.08), p.y + frs(0.08), p.z + frs(0.08), frs(0.1), -0.05, frs(0.1), 0.7, 0.02, i ? FXC.green : FXC.pearl, 1, 1.5, 0.05);
      if (m.visible) glw(p, 0.6 * up, i ? [0.5, 0.95, 0.6] : [0.8, 0.86, 1.0], 0.35 * (1 - down));
    });
    if (cue(a, 4.5)) { const c = anchorL('feet', V()); for (let i = 0; i < 50; i++) { const an = frnd() * TAU, v = 0.6 + frnd() * 1.2; emit(c.x, 0.3 + frnd() * 1.0, c.z, Math.cos(an) * v, 0.4 + frnd() * 0.8, Math.sin(an) * v, 0.6 + frnd() * 0.6, 0.03, i % 2 ? FXC.green : FXC.pearl, 1, 2.0, 0.3); } BF.ring(W(0, 0, 0), 0xdfe8ff, 0.2, 2.2, 0.7, 0.9); BF.ring(W(0, 0, 0), 0xb8ffc8, 0.2, 1.6, 0.8, 0.8); }
    if (T < 4.6 && up > 0.1) lightAt(anchor('head', V()), 0.3 * up, 0xdff0e8);
    // then her moon cast: a full moon falls on the foe as the beam comes down, and her three blows land (Moonlight's, 2.8 s later)
    if (cue(a, 3.8)) BF.moonfall(foeChest(), MOON_TEX, 1.0);
    moonlightAt(a, 2.8);
  };
  function moonTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), m = 64;
    let gr = g.createRadialGradient(m, m, 20, m, m, 63); gr.addColorStop(0, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.shadowColor = 'rgba(255,255,255,0.9)'; g.shadowBlur = 9; gr = g.createRadialGradient(m + 8, m - 8, 2, m, m, 28); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#d8dce8'); g.fillStyle = gr; g.beginPath(); g.arc(m, m, 28, 0, TAU); g.fill();
    g.shadowBlur = 0; g.fillStyle = 'rgba(120,130,150,0.25)'; for (const [x, y, r] of [[-8, -6, 7], [7, 5, 5], [-2, 11, 4], [11, -9, 3]]) { g.beginPath(); g.arc(m + x, m + y, r, 0, TAU); g.fill(); }
    return new THREE.CanvasTexture(c); }
  const MOON_TEX = moonTex();
  const trance = makeTrance(scene, hero, { color: 0xcfeedd, colors: [0xe8eeff, 0xb8ffc8, 0xdfe8ff, 0x8fe0a0, 0xffffff] });

  // ================= her big spells (Moon Faire's own: io_lod.js, stages twelve and thirteen) =================
  // The things of these spells are built in io-wood.js (her living wood, the moonflowers, her dagger, the crack and the briar, the
  // cradle, the fallen friend). What each spell does with them, frame by frame, is ported here from Moon Faire's afterHands code;
  // her hands are read from our bones (handFrame), and her foe stands at DZ instead of Moon Faire's 1.40 m.
  const ALLY_BARE = ALLY.clone(); ALLY_BARE.remove(ALLY_BARE.children[ALLY.children.indexOf(SWORD)]);
  const ALLY2 = ALLY_BARE.clone(); ALLY2.visible = false; fxL.add(ALLY2);
  const WD = makeIoWood({ fxG: fxL, ribMat, FXC, frnd, frs, ALLY: ALLY_BARE, inv: _inv });
  const { LEAF, leafSet, SEED, seedMat, SHOOT, ROOTS, sapSet, STAG, VINES, GARDEN, DAGGER, daggerMat, CRACK, BRIAR, CRADLE, FALLEN, TRACE, VIO, MAG, PINK, witch } = WD;
  const RIB_SALVE = makeRibbon(96, 1.25, [1.0, 0.93, 0.62], [0.50, 0.92, 0.36]), RIB_SALVE2 = makeRibbon(96, 1.25, FXC.gold, [0.50, 0.92, 0.36]);
  const UP = new THREE.Vector3(0, 1, 0), sp1 = V(), sp2 = V(), sp3 = V(), sp4 = V(), sp5 = V();
  // her hand, as Moon Faire's handFrame gives it: rdW the wrist, rdF the way her fingers point, rdN the way her palm faces (her frame)
  const rdW = V(), rdF = V(), rdN = V(), _hq = Qt(), _lq = Qt();
  function handFrame(S) {
    const b = S === 'L' ? B.hand_L : B.hand_R; hero.updateMatrixWorld(true);
    rdW.setFromMatrixPosition(b.matrixWorld).applyMatrix4(_inv); anchorL(S === 'L' ? 'handL' : 'handR', rdF).sub(rdW).normalize();
    b.getWorldQuaternion(_hq); fxL.getWorldQuaternion(_lq).invert(); _hq.premultiply(_lq);
    rdN.set(S === 'L' ? -1 : 1, 0, 0).applyQuaternion(_hq); rdN.addScaledVector(rdF, -rdN.dot(rdF)).normalize();       // at rest her palms face her legs
  }
  // a point on her book (ours stays closed: its middle, raised a little)
  const bookPt = (x, y, z, out) => anchorL('book', out).add(sp5.set(0, z, 0));
  // her dagger in her closed right hand, the blade out of the little-finger side; returns the way its grip points (her frame)
  const DG = { tip: V() }, _db = new THREE.Matrix4();
  function daggerInHand(sc) { handFrame('R'); const az = V().crossVectors(rdF, rdN).normalize(), ax = rdF.clone(), ay = V().crossVectors(az, ax);
    DAGGER.visible = sc > 0.01; DAGGER.position.copy(rdW).addScaledVector(rdF, 0.062).addScaledVector(rdN, 0.018); DAGGER.quaternion.setFromRotationMatrix(_db.makeBasis(ax, ay, az)); DAGGER.scale.setScalar(Math.max(0.001, sc));
    DG.tip.copy(DAGGER.position).addScaledVector(az, -0.298 * sc); return az; }
  const once = (a, t, dt) => a.t >= t && a.t - dt < t;

  // ----- Silverleaf Salve: she lifts a pressed leaf from the page; it turns fresh and silver-green, floats over her palm, and breaks
  // into a ribbon of light and leaves that winds once round her friend -----
  const SALVE_A = V();
  function salvePath(u, out) { const AX = ALLY.position.x, AZ = ALLY.position.z, th0 = -PI / 2 - 0.55;
    if (u < 0.36) { const t = u / 0.36, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t; sp4.set(AX + 0.30 * Math.cos(th0), 0.12, AZ + 0.30 * Math.sin(th0)); return out.set(0, 0, 0).addScaledVector(SALVE_A, a).addScaledVector(sp5.copy(SALVE_A).add(sp3.set(0.16, 0.20, 0.50)), b).addScaledVector(sp4, c); }
    const v = (u - 0.36) / 0.64, th = th0 + TAU * 1.22 * v, r = lerp(0.30, 0.215, v); return out.set(AX + r * Math.cos(th), lerp(0.12, 1.44, Math.pow(v, 0.9)), AZ + r * Math.sin(th)); }
  MOVES.salve = (a, dt) => {
    const T = a.t, open = sm(2.4, 3.0, T), fresh = sm(1.55, 2.5, T), lit = sm(2.3, 3.0, T) * (1 - sm(4.0, 4.3, T)), head = cl((T - 4.15) / 1.35, 0, 1);
    a.ally = T < 6.85;
    handFrame('R'); const page = bookPt(0.058, -0.012, 0.002, V()), tip = rdW.clone().addScaledVector(rdF, 0.10);
    const palm = rdW.clone().addScaledVector(rdF, 0.062).addScaledVector(rdN, 0.02), flt = palm.clone().add(V().set(0, 0.105 + 0.006 * Math.sin(T * 2.2), 0)).addScaledVector(V().set(0, 0.05, 0.16), sm(3.9, 4.25, T));
    const qUp = new THREE.Quaternion().setFromAxisAngle(UP, T * 1.5), lp = page.clone().lerp(tip, sm(1.45, 1.7, T)).lerp(flt, open), lq = new THREE.Quaternion().setFromAxisAngle(sp1.set(1, 0, 0), -PI / 2).slerp(qUp, sm(1.8, 2.7, T));
    const gone = sm(4.02, 4.28, T), show = sm(0.9, 1.2, T); leafSet(lp, lq, fresh, lit, show * (1 - gone)); SALVE_A.copy(flt);
    if (lit > 0.02) { glw(lp, 0.26 * lit, FXC.gold, 0.55 * lit); glw(sp1.copy(lp).add(sp2.set(0, -0.05, 0)), 0.16 * lit, FXC.pearl, 0.5 * lit); if (frnd() < 0.35 * lit) emit(palm.x + frs(0.03), palm.y + 0.02, palm.z + frs(0.03), frs(0.03), 0.10 + frnd() * 0.12, frs(0.03), 0.9, 0.016, mote(), 0, 0.6, -0.02); }
    const pg = sm(2.1, 2.8, T) * (1 - sm(5.6, 6.2, T)); if (pg > 0.02) { const c = bookPt(0, 0, 0.03, sp2); glw(c, 0.34 * pg, FXC.gold, 0.22 * pg); if (frnd() < 0.5 * pg) emit(c.x + frs(0.08), c.y, c.z + frs(0.06), frs(0.02), 0.10 + frnd() * 0.14, frs(0.02), 1.1 + frnd() * 0.6, 0.014 + frnd() * 0.01, mote(), 0, 0.4, -0.03); }
    if (once(a, 4.02, dt)) for (let i = 0; i < 26; i++) emit(flt.x + frs(0.03), flt.y + frs(0.04), flt.z + frs(0.03), frs(0.35), frs(0.35), frs(0.35) + 0.15, 0.5 + frnd() * 0.5, 0.022 + frnd() * 0.02, mote(), i % 3 === 0 ? 2 : i % 3 === 1 ? 1 : 0, 2.2, 0);
    if (T > 4.15 && head < 1) { for (let sub = 0; sub < 2; sub++) { const u = cl(head - (1 - sub) * dt / 1.35 * 0.5, 0, 1), p = salvePath(u, sp1), tg = salvePath(Math.min(1, u + 0.01), sp2).sub(p).normalize(), sd = sp3.crossVectors(tg, UP).normalize(), w = 0.042 + 0.014 * Math.sin(u * 40), up2 = sp4.crossVectors(sd, tg);
        RIB_SALVE.push(sp5.copy(p).addScaledVector(sd, w), V().copy(p).addScaledVector(sd, -w), 1); RIB_SALVE2.push(sp5.copy(p).addScaledVector(up2, w), V().copy(p).addScaledVector(up2, -w), 0.8);
        for (let i = 0; i < 2; i++) emit(p.x + frs(0.03), p.y + frs(0.03), p.z + frs(0.03), frs(0.10), 0.04 + frnd() * 0.22 * (u > 0.36 ? 1 : 0.3), frs(0.10), 0.7 + frnd() * 0.8, 0.018 + frnd() * 0.016, mote(), 0, 1.0, -0.04);
        if (frnd() < 0.55) emit(p.x + frs(0.04), p.y + frs(0.04), p.z + frs(0.04), frs(0.16), frs(0.10), frs(0.16), 0.9 + frnd() * 0.7, 0.045 + frnd() * 0.02, FXC.leaf, 2, 0.9, 0.12, frs(3)); if (frnd() < 0.3) emit(p.x, p.y, p.z, frs(0.2), frs(0.2), frs(0.2), 0.5, 0.03, FXC.gold, 1, 1.5, 0); }
      glw(salvePath(head, sp1), 0.20, FXC.pearl, 0.9); glw(sp1, 0.42, FXC.green, 0.35); }
    const heal = pulse(T, 5.2, 5.6, 6.0, 6.7); if (heal > 0.02) { const AX = ALLY.position.x, AZ = ALLY.position.z; glw(sp1.set(AX, 1.05, AZ), 1.5 * heal, FXC.gold, 0.30 * heal); glw(sp1.set(AX, 1.25, AZ), 0.7 * heal, FXC.pearl, 0.35 * heal);
      for (let i = 0; i < 3; i++) if (frnd() < heal) { const an = frnd() * TAU, r = 0.16 + frnd() * 0.16; emit(AX + r * Math.cos(an), 0.1 + frnd() * 1.4, AZ + r * Math.sin(an), 0, 0.28 + frnd() * 0.3, 0, 0.9 + frnd() * 0.6, 0.016 + frnd() * 0.014, mote(), frnd() < 0.15 ? 1 : 0, 0.3, -0.05); } }
  };

  // ----- Prayer: the Elderwood Guardian. A seed from her pouch glows like a lantern and sinks into the ground; roots of light; a
  // sapling grows under her hand, twists into a fawn, and the fawn stands up as a stag of living wood. It charges the foe and
  // bursts into vines round it -----
  const GRD = { S0: V().set(-0.52, 0, -0.20), F0: V().set(-0.62, 0, -0.42), ST: V().set(-0.82, 0, -1.20), DUM: V(), rel: V(), hit: 13.02, yaw: 0, h: V(), end: V() };
  MOVES.guardian = (a, dt) => {
    const T = a.t, S0 = GRD.S0, grow = sm(4.9, 7.0, T), tw = sm(7.0, 8.0, T), rise = sm(9.0, 10.8, T), pt = sm(11.6, 12.1, T), end = sm(13.4, 14.3, T), lookSt = pulse(T, 9.3, 10.3, 11.45, 11.95);
    GRD.DUM.set(0, 0, DZ); GRD.h.copy(GRD.DUM).sub(GRD.ST).setY(0).normalize(); GRD.yaw = Math.atan2(GRD.h.x, GRD.h.z); GRD.end.copy(GRD.DUM).addScaledVector(GRD.h, -1.42);
    handFrame('R'); const palm = rdW.clone().addScaledVector(rdF, 0.072).addScaledVector(rdN, 0.034), tips = rdW.clone().addScaledVector(rdF, 0.118).addScaledVector(rdN, 0.030);
    const held = palm.lerp(tips, sm(2.9, 3.6, T)); if (T < 4.0) GRD.rel.copy(held); const sink = sm(4.0, 4.8, T), sd = sp1.copy(GRD.rel).lerp(sp2.set(S0.x, -0.03, S0.z), sink), show = sm(0.62, 0.80, T) * (1 - sm(0.6, 1, sink)), lit = 0.22 + 0.78 * sm(1.4, 2.3, T);
    SEED.visible = show > 0.01; if (SEED.visible) { SEED.position.copy(sd); SEED.rotation.set(0.10 * Math.sin(T * 1.3), T * 0.5, 0.10 * Math.cos(T * 1.1)); SEED.scale.setScalar(show); seedMat.emissiveIntensity = 0.9 * lit; SHOOT.scale.setScalar(Math.max(0.001, sm(1.9, 2.7, T)));
      glw(sd, 0.30 * lit * show, FXC.gold, 0.55 * lit * show); glw(sd, 0.11 * show, FXC.pearl, 0.55 * lit * show); if (lit > 0.5 && frnd() < 0.30) emit(sd.x + frs(0.03), sd.y + frs(0.03), sd.z + frs(0.03), frs(0.04), 0.03 + frnd() * 0.10, frs(0.04), 0.8 + frnd() * 0.5, 0.013 + frnd() * 0.008, mote(), 0, 0.6, -0.02); }
    if (once(a, 0.66, dt)) for (let i = 0; i < 8; i++) emit(sd.x, sd.y, sd.z, frs(0.2), frs(0.2), frs(0.2), 0.4, 0.02, FXC.gold, 1, 2, 0);
    ROOTS.position.set(S0.x, 0, S0.z); ROOTS.userData.set(sm(4.45, 5.6, T), 1 - sm(6.3, 7.5, T)); const gl = pulse(T, 4.3, 4.9, 6.9, 7.6); if (gl > 0.02) glw(sp2.set(S0.x, 0.04, S0.z), 0.55 * gl, FXC.gold, 0.35 * gl);
    sapSet(S0, grow, tw); if (grow > 0.02 && tw < 0.9) { const h = Math.pow(grow, 0.85) * (1 - 0.7 * tw); glw(sp2.set(S0.x + 0.02, 0.58 * h, S0.z), 0.34 * sm(0.45, 1, grow), FXC.green, 0.40 * sm(0.45, 1, grow) * (1 - tw)); glw(sp2, 0.12, FXC.pearl, 0.45 * sm(0.45, 1, grow) * (1 - tw));
      if (frnd() < 0.55 * (grow < 1 ? 1 : 0.4)) { const an = frnd() * TAU, r = 0.05 + frnd() * 0.10; emit(S0.x + r * Math.cos(an), frnd() * h, S0.z + r * Math.sin(an), 0, 0.12 + frnd() * 0.2, 0, 0.9 + frnd() * 0.6, 0.014 + frnd() * 0.010, mote(), 0, 0.4, -0.04); } }
    const fl = pulse(T, 7.25, 7.7, 7.9, 8.5); if (fl > 0.01) { glw(sp2.set(S0.x, 0.30, S0.z), 1.0 * fl, FXC.gold, 0.50 * fl); glw(sp2, 0.45 * fl, FXC.pearl, 0.8 * fl, 1, T); }
    if (once(a, 7.55, dt)) for (let i = 0; i < 44; i++) { const an = frnd() * TAU, v = 0.2 + frnd() * 0.7; emit(S0.x + frs(0.08), 0.10 + frnd() * 0.5, S0.z + frs(0.08), Math.cos(an) * v, 0.1 + frnd() * 0.7, Math.sin(an) * v, 0.6 + frnd() * 0.7, 0.020 + frnd() * 0.02, i % 4 === 0 ? FXC.leaf : mote(), i % 4 === 0 ? 2 : i % 3 === 0 ? 1 : 0, 1.8, 0.3, frs(4)); }
    const here = T >= 7.45 && T < GRD.hit; STAG.G.visible = here;
    if (here) { const riseP = sm(9.0, 10.5, T), ap = sm(7.45, 8.2, T), lift = sm(8.05, 8.9, T), gat = sm(11.72, 12.22, T), u = cl((T - 12.3) / (GRD.hit - 12.3), 0, 1), sc = lerp(lerp(0.20, 0.55, ap), 1, rise), brth = 0.006 * Math.sin(T * 2.1);
      if (T < 12.3) { if (gat > 0) STAG.pose('stand', 'gather', gat, { by: brth }); else STAG.pose('lie', 'stand', riseP, { nk: lerp(0.62, -0.26, lift) * (1 - riseP) + 0.26 * lookSt, hd: lerp(0.25, -0.30, lift) * (1 - riseP) - 0.06 * lookSt, hy: 0.42 * lookSt, ny: 0.22 * lift * (1 - riseP) + 0.20 * lookSt, by: brth * riseP, fd: 0.04 * Math.sin(PI * riseP) }); }
      else { const ka = sm(0, 0.24, u), kb = sm(0.66, 1, u); if (kb > 0) STAG.pose('leap', 'land', kb, { bp: -0.20 * Math.cos(PI * u) }); else STAG.pose('gather', 'leap', ka, { bp: -0.20 * Math.cos(PI * u) * ka }); }
      const e = lerp(u, sm(0, 1, u), 0.35); sp2.copy(GRD.F0).lerp(GRD.ST, rise).lerp(GRD.end, e); sp2.y += 0.50 * Math.sin(PI * Math.pow(u, 0.92)) * (1 - 0.15 * u);
      STAG.set(sp2, (1 - ap) * 3.2 + lerp(0.75, GRD.yaw, riseP), sc, lerp(0.30, 1, sm(9.3, 10.9, T))); const ur = sm(0.10, 0.94, u), zc = STAG.unravel(ur);
      for (const eye of STAG.eyeP) { STAG.pt(eye, sp3); glw(sp3, 0.085 * sc, [0.75, 1.0, 0.35], 0.9 * ap); }
      if (rise > 0.02 && rise < 0.98 && frnd() < 0.7) { const an = frnd() * TAU; emit(sp2.x + 0.3 * sc * Math.cos(an), frnd() * 1.2 * sc, sp2.z + 0.5 * sc * Math.sin(an), 0, 0.15 + frnd() * 0.25, 0, 0.9 + frnd() * 0.5, 0.016 + frnd() * 0.012, mote(), frnd() < 0.2 ? 2 : 0, 0.4, -0.04, frs(3)); }
      if (ur > 0.01) { const rear = STAG.local(0, 1.06, zc, sp3), ph = T * 13, cy = Math.cos(GRD.yaw), sy = Math.sin(GRD.yaw);
        VINES.forEach((v, j) => { const an = ph * (j % 2 ? 1 : -0.8) + j * TAU / 5, r = 0.13 + 0.07 * Math.sin(T * 9 + j * 2); sp4.set(Math.cos(an) * cy, Math.sin(an), -Math.cos(an) * sy); sp5.set(-Math.sin(an) * cy, Math.cos(an), Math.sin(an) * sy); v.push(V().set(rear.x + sp4.x * r, rear.y + sp4.y * r, rear.z + sp4.z * r), sp4, sp5); });
        for (const [R, k] of [[RIB_SALVE, 0], [RIB_SALVE2, PI]]) { const an = ph * 0.6 + k, r = 0.22; sp4.set(Math.cos(an) * cy, Math.sin(an), -Math.cos(an) * sy); R.push(V().set(rear.x + sp4.x * (r + 0.05), rear.y + sp4.y * (r + 0.05), rear.z + sp4.z * (r + 0.05)), V().set(rear.x + sp4.x * (r - 0.05), rear.y + sp4.y * (r - 0.05), rear.z + sp4.z * (r - 0.05)), 0.9); }
        for (let i = 0; i < 4; i++) emit(rear.x + frs(0.2), rear.y + frs(0.2), rear.z + frs(0.1), frs(0.3) - 0.15 * GRD.h.x, frs(0.3), -0.2 - frnd() * 0.8, 0.5 + frnd() * 0.7, 0.020 + frnd() * 0.03, i === 0 ? FXC.leaf : mote(), i === 0 ? 2 : i === 1 ? 1 : 0, 1.4, 0.15, frs(4)); glw(rear, 0.7, FXC.green, 0.30); glw(rear, 0.3, FXC.pearl, 0.5); } }
    const DX = GRD.DUM.x, DZf = GRD.DUM.z, w = (T - GRD.hit) / 0.6;
    if (once(a, GRD.hit, dt)) { for (let i = 0; i < 90; i++) { const an = frnd() * TAU, v = 0.4 + frnd() * 1.8; emit(DX - 0.25 * GRD.h.x + frs(0.2), 0.7 + frnd() * 1.1, DZf - 0.25 + frs(0.15), Math.cos(an) * v, frs(1) * v * 0.7 + 0.35, Math.sin(an) * v * 0.7 - 0.2, 0.5 + frnd() * 0.9, 0.024 + frnd() * 0.035, i % 3 === 0 ? FXC.leaf : mote(), i % 3 === 0 ? 2 : i % 3 === 1 ? 1 : 0, 2.0, 1.0, frs(5)); } a.shake = 1; }
    if (w >= 0 && w < 1) VINES.forEach((v, j) => { const an = j * TAU / 5 + w * TAU * 1.25 + 2.6, r = 0.26 - 0.05 * w, y = lerp(1.15, j % 2 ? 0.45 : 1.55, w); sp4.set(Math.cos(an), 0, Math.sin(an)); v.push(V().set(DX + sp4.x * r, y, DZf + sp4.z * r), sp4, UP); });
    const hf = pulse(T, GRD.hit - 0.01, GRD.hit + 0.04, GRD.hit + 0.10, GRD.hit + 0.55); if (hf > 0.01) { sp2.set(DX, 1.1, DZf - 0.2); glw(sp2, 1.5 * hf, FXC.green, 0.45 * hf); glw(sp2, 0.6 * hf, FXC.pearl, hf, 1, 0.3); lightAt(foeChest(), 0.8 * hf, 0xb8ffb0); }
    const ptg = pt * (1 - end); if (ptg > 0.05 && T < GRD.hit) { handFrame('R'); glw(sp2.copy(rdW).addScaledVector(rdF, 0.10), 0.16 * ptg, FXC.gold, 0.5 * ptg); }
    for (const v of VINES) v.tick(dt);
  };

  // ----- Moonflower Garden: seeds from her cupped hands fly out in a ring; shoots rise, a vine creeps round, twelve white flowers open and
  // glow like small moons; light rises round her friends. Then the garden sinks away. Garden Beneath the Moon ends with her Moonlight -----
  const GDN = { from: [], fly: [], shoot: [], open: [] }; for (let i = 0; i < GARDEN.NF; i++) { GDN.from.push(V()); GDN.fly.push(-1); GDN.shoot.push(0); GDN.open.push(0); }
  const FXVIEW = V().set(0, 0.2, 1);
  function gardenAt(a, dt) {
    const T = a.t, bloom = sm(7.4, 8.6, T) * (1 - sm(10.5, 11.2, T)), lit = sm(7.2, 8.6, T) * (1 - sm(10.3, 11.1, T)), gone = sm(11.0, 11.9, T);
    a.ally = a.ally2 = T > 0.15 && T < 11.85; a.allyP = [-0.90, 0.02, 0];
    const hand = {}; for (const S of ['R', 'L']) { handFrame(S); hand[S] = rdW.clone().addScaledVector(rdF, 0.075).addScaledVector(rdN, 0.03); } const mid = hand.R.clone().lerp(hand.L, 0.5);
    const cupG = sm(0.9, 1.7, T) * (1 - sm(2.2, 2.5, T)); if (cupG > 0.02) { glw(mid, 0.34 * cupG, FXC.gold, 0.6 * cupG); for (let i = 0; i < 9; i++) glw(sp1.set(mid.x + 0.045 * Math.sin(i * 2.4 + T * 0.7), mid.y + 0.012 * Math.sin(i * 1.3 + T * 1.9), mid.z + 0.03 * Math.cos(i * 2.4 + T * 0.5)), 0.035, FXC.pearl, 0.8 * cupG);
      if (frnd() < 0.4 * cupG) emit(mid.x + frs(0.05), mid.y + 0.02, mid.z + frs(0.03), frs(0.02), 0.08 + frnd() * 0.12, frs(0.02), 0.8 + frnd() * 0.4, 0.013 + frnd() * 0.008, mote(), 0, 0.5, -0.02); }
    const F = GARDEN.flowers, shoot = GDN.shoot, opn = GDN.open;
    for (let i = 0; i < GARDEN.NF; i++) { const f = F[i], t0 = 2.24 + 0.022 * ((i * 5) % GARDEN.NF), dur = 0.95 + 0.25 * WD.wHash(i * 3.1), u = (T - t0) / dur; if (T <= t0) GDN.from[i].copy(f.p.x < 0 ? hand.R : hand.L); GDN.fly[i] = u;
      if (u > 0 && u < 1) { GARDEN.seedAt(f, GDN.from[i], u, sp1); glw(sp1, 0.075, FXC.gold, 1); glw(sp1, 0.03, FXC.pearl, 1); }
      const tl = t0 + dur; if (once(a, tl, dt)) for (let k = 0; k < 7; k++) emit(f.p.x + frs(0.03), 0.04, f.p.z + frs(0.03), frs(0.25), 0.15 + frnd() * 0.35, frs(0.25), 0.5 + frnd() * 0.4, 0.018 + frnd() * 0.012, k % 2 ? FXC.gold : FXC.pearl, k % 3 === 0 ? 1 : 0, 2, 0.5);
      const lf = pulse(T, tl - 0.02, tl + 0.05, tl + 0.2, tl + 0.9); if (lf > 0.02) glw(sp1.set(f.p.x, 0.05, f.p.z), 0.26 * lf, FXC.gold, 0.6 * lf);
      shoot[i] = cl((T - tl - 0.05) / 1.5, 0, 1); let d = Math.abs(f.a - 0.2) % TAU; if (d > PI) d = TAU - d; opn[i] = cl((T - 6.0 - 0.42 * d) / 1.15, 0, 1); }
    GARDEN.setThreads(GDN.fly, GDN.from, FXVIEW); GARDEN.set(shoot, opn, sm(4.2, 6.7, T), lit, gone); if (gone >= 0.999) GARDEN.hide();
    for (let i = 0; i < GARDEN.NF; i++) { const o = sm(0.5, 1, opn[i]) * (1 - gone); if (o < 0.02) continue; GARDEN.face(i, sp1); glw(sp1, 0.40 * o * (0.55 + 0.45 * lit), FXC.pearl, 0.26 * o * (0.25 + 0.75 * lit)); glw(sp1, 0.09 * o, FXC.pearl, 0.45 * o * lit);
      if (frnd() < 0.20 * o * (0.3 + lit)) emit(sp1.x + frs(0.06), sp1.y + frs(0.03), sp1.z + frs(0.06), frs(0.03), 0.10 + frnd() * 0.20, frs(0.03), 1.3 + frnd() * 0.9, 0.014 + frnd() * 0.012, mote(), frnd() < 0.1 ? 1 : 0, 0.3, -0.03); }
    if (bloom > 0.02) for (const A of [ALLY, ALLY2]) { glw(sp1.set(A.position.x, 1.0, A.position.z), 1.4 * bloom, FXC.gold, 0.22 * bloom); glw(sp1.set(A.position.x, 1.25, A.position.z), 0.6 * bloom, FXC.pearl, 0.28 * bloom);
      for (let i = 0; i < 2; i++) if (frnd() < bloom) { const an = frnd() * TAU, r = 0.16 + frnd() * 0.16; emit(A.position.x + r * Math.cos(an), 0.1 + frnd() * 1.4, A.position.z + r * Math.sin(an), 0, 0.26 + frnd() * 0.3, 0, 0.9 + frnd() * 0.6, 0.016 + frnd() * 0.014, mote(), frnd() < 0.15 ? 1 : 0, 0.3, -0.05); } }
    const bk = sm(0.6, 1.6, T) * (1 - sm(10.6, 11.4, T)); if (bk > 0.02) { const c = bookPt(0, 0, 0.05, sp2); glw(c, 0.42 * bk, FXC.gold, 0.30 * bk); if (frnd() < 0.5 * bk) emit(c.x + frs(0.08), c.y, c.z + frs(0.06), frs(0.02), 0.12 + frnd() * 0.16, frs(0.02), 1.1 + frnd() * 0.6, 0.014 + frnd() * 0.01, mote(), 0, 0.4, -0.03); }
    if (gone > 0.02 && gone < 0.98) for (let k = 0; k < 3; k++) { GARDEN.ringP(frnd() * TAU, sp1); emit(sp1.x + frs(0.08), 0.04 + frnd() * 0.16, sp1.z + frs(0.08), frs(0.1), 0.15 + frnd() * 0.3, frs(0.1), 0.6 + frnd() * 0.6, 0.018 + frnd() * 0.016, k ? mote() : FXC.pearl, k === 0 ? 1 : 0, 1, 0); }
  }
  MOVES.garden = (a, dt) => gardenAt(a, dt);
  MOVES.garden_moon = (a, dt) => { gardenAt(a, dt); if (a.t > 12.4) { castGlow('e_moon', a.t - 12.4); moonlightAt(a, 12.4); } };

  // ----- Thornwake: the closed book hugged to her chest, she draws her dagger; violet witchfire wakes on the blade; she drives it into
  // the ground. A crack of violet light runs to the foe, small thorned roots push up along it, and a briar bursts out under the foe
  // and closes on it like a hand. Roses open on it. (Her witchfire is her one harmful magic, and the one fire she has.) -----
  const THN = { from: V() };
  MOVES.thorn = (a, dt) => {
    const T = a.t, crack = cl((T - 2.62) / 0.6, 0, 1.3), g = sm(3.15, 4.4, T) * (1 - sm(5.9, 6.9, T)), fire = sm(1.0, 1.8, T) * (1 - sm(6.5, 7.0, T));
    const sc = sm(0.72, 0.86, T) * (1 - sm(6.85, 7.0, T)), az = daggerInHand(sc); daggerMat.emissiveIntensity = 0.85 * fire;
    if (once(a, 0.74, dt)) for (let i = 0; i < 10; i++) emit(DAGGER.position.x, DAGGER.position.y, DAGGER.position.z, frs(0.25), frs(0.25), frs(0.25), 0.4, 0.022, witch(), 1, 2, 0);
    if (fire > 0.02 && sc > 0.5) for (let i = 0; i < 4; i++) { const u = 0.15 + 0.85 * frnd(); sp1.copy(DAGGER.position).addScaledVector(az, -0.298 * u); if (sp1.y < 0.01) continue; if (i === 0) glw(sp1, 0.10 * fire, VIO, 0.7 * fire); if (frnd() < 0.8 * fire) emit(sp1.x + frs(0.008), sp1.y, sp1.z + frs(0.008), frs(0.05), 0.18 + frnd() * 0.25, frs(0.05), 0.28 + frnd() * 0.25, 0.022 + frnd() * 0.018, witch(), frnd() < 0.5 ? 2 : 0, 1.0, -0.3, frs(2)); }
    if (fire > 0.02 && sc > 0.5) { glw(sp1.copy(DAGGER.position).addScaledVector(az, -0.16), 0.30 * fire, VIO, 0.35 * fire); lightAt(sp2.copy(sp1).applyMatrix4(fxL.matrixWorld), 0.25 * fire, 0xb455ff); }
    if (T < 2.75) THN.from.set(DG.tip.x, 0, DG.tip.z); const len = Math.max(0.2, DZ - 0.32 - THN.from.z), ca = (T > 2.6 ? 1 : 0) * (1 - sm(5.7, 6.6, T));
    CRACK.set(THN.from, len, crack, ca, sm(2.95, 3.7, T) * (1 - sm(5.9, 6.8, T)));
    if (once(a, 2.62, dt)) { for (let i = 0; i < 26; i++) { const an = frnd() * TAU, v = 0.3 + frnd() * 1.0; emit(THN.from.x, 0.03, THN.from.z, Math.cos(an) * v, 0.2 + frnd() * 0.9, Math.sin(an) * v, 0.35 + frnd() * 0.4, 0.022 + frnd() * 0.02, witch(), i % 2, 2.2, 1.2); } a.shake = 1; }
    const sf = pulse(T, 2.60, 2.66, 2.72, 3.1); if (sf > 0.01) { glw(sp1.set(THN.from.x, 0.05, THN.from.z), 0.8 * sf, VIO, 0.6 * sf); glw(sp1, 0.3 * sf, PINK, sf, 1, 0.5); }
    if (ca > 0.05 && crack > 0.02) for (let i = 0; i < 3; i++) { const u = frnd() * Math.min(1, crack); sp1.set(THN.from.x + frs(0.05), 0.02, THN.from.z + u * len); if (i === 0) glw(sp2.set(THN.from.x, 0.03, THN.from.z + Math.min(1, crack) * len), 0.30 * ca * (crack < 1.05 ? 1 : 0.3), MAG, 0.7 * ca); if (frnd() < 0.7 * ca) emit(sp1.x, sp1.y, sp1.z, frs(0.03), 0.15 + frnd() * 0.3, frs(0.03), 0.3 + frnd() * 0.3, 0.02 + frnd() * 0.02, witch(), frnd() < 0.5 ? 2 : 0, 1, -0.2, frs(2)); }
    // the briar is made wider than Moon Faire's, to close round a foe bigger than her training dummy
    BRIAR.G.position.set(0, 0, DZ); BRIAR.G.scale.set(1.5, 1, 1.5); BRIAR.set(g, sm(4.3, 5.5, T) * (1 - sm(5.9, 6.5, T)));
    if (once(a, 3.18, dt)) { for (let i = 0; i < 40; i++) { const an = frnd() * TAU, v = 0.4 + frnd() * 1.2; emit(Math.cos(an) * 0.3, 0.03, DZ + Math.sin(an) * 0.3, Math.cos(an) * v, 0.5 + frnd() * 1.6, Math.sin(an) * v, 0.4 + frnd() * 0.5, 0.022 + frnd() * 0.025, witch(), i % 2, 2.0, 2.2); } a.shake = 1; a.flash = T; }
    if (a.flash != null) { const k = Math.max(0, 1 - (T - a.flash) / 0.4); if (k > 0) lightAt(foeChest(), 0.8 * k, 0xb455ff); }
    if (g > 0.05) { for (let i = 0; i < 6; i++) { const f = (i + Math.floor(T * 7)) % 6, t = frnd() * g, p = BRIAR.lines[f](t); sp1.set(p.x * 1.5, p.y, DZ + p.z * 1.5); glw(sp1, 0.10 + 0.06 * Math.sin(T * 17 + i), VIO, 0.55 * g); if (frnd() < 0.35) emit(sp1.x, sp1.y, sp1.z, frs(0.04), 0.12 + frnd() * 0.25, frs(0.04), 0.3 + frnd() * 0.35, 0.02 + frnd() * 0.02, witch(), frnd() < 0.5 ? 2 : 0, 1, -0.25, frs(2)); }
      glw(sp1.set(0, 0.5, DZ), 1.3 * g, VIO, 0.16 * g); }
  };

  // ----- Rootbound Return: she kneels by a fallen friend (the grey stand-in, lying beside her on her right, head toward the foe), a
  // glowing seed on her palm over their chest. It falls; roots of light trace their outline and small white flowers open along them;
  // the friend sits up and she takes their hand -----
  const RVV = { x: -0.60, z0: -0.95 };
  MOVES.revive = (a, dt) => {
    const T = a.t, take = sm(5.5, 6.3, T) * (1 - sm(8.3, 8.8, T)), sit = sm(5.9, 7.3, T) * (1 - sm(9.0, 9.5, T)), grow = sm(3.75, 5.6, T), bloom = sm(4.6, 6.4, T), end = sm(8.6, 9.5, T);
    handFrame('R'); const palm = rdW.clone().addScaledVector(rdF, 0.075).addScaledVector(rdN, 0.036), chest = sp5.set(RVV.x, 0.235, RVV.z0 + 1.20).clone(), fall = sm(3.38, 3.72, T), sink = sm(3.72, 3.95, T), sd = palm.lerp(chest, fall * fall), show = sm(1.0, 1.4, T) * (1 - sink);
    FALLEN.set(RVV.x, RVV.z0, sm(0.15, 0.8, T) * (1 - sm(9.0, 9.6, T)), sit, take); TRACE.set(RVV.x, RVV.z0, grow, 1 - sm(8.2, 9.2, T), bloom);
    SEED.visible = show > 0.01; if (SEED.visible) { SEED.position.copy(sd); SEED.rotation.set(0, T * 0.6, 0); SEED.scale.setScalar(show); seedMat.emissiveIntensity = 0.9; SHOOT.scale.setScalar(0.001); glw(sd, 0.30 * show, FXC.gold, 0.55 * show); glw(sd, 0.11 * show, FXC.pearl, 0.6 * show); if (frnd() < 0.3) emit(sd.x + frs(0.03), sd.y + frs(0.02), sd.z + frs(0.03), frs(0.03), 0.05 + frnd() * 0.1, frs(0.03), 0.8, 0.014, mote(), 0, 0.6, -0.02); }
    const fl = pulse(T, 3.70, 3.78, 3.9, 4.6); if (fl > 0.01) { glw(chest, 0.9 * fl, FXC.gold, 0.5 * fl); glw(chest, 0.35 * fl, FXC.pearl, 0.9 * fl, 1, 0.3); }
    if (once(a, 3.74, dt)) for (let i = 0; i < 24; i++) { const an = frnd() * TAU, v = 0.2 + frnd() * 0.6; emit(chest.x, chest.y, chest.z, Math.cos(an) * v, 0.1 + frnd() * 0.5, Math.sin(an) * v, 0.5 + frnd() * 0.5, 0.02 + frnd() * 0.015, mote(), i % 3 === 0 ? 1 : 0, 2, 0.3); }
    const lit = grow * (1 - sm(8.2, 9.0, T)); if (lit > 0.05) { for (let i = 0; i < 3; i++) if (frnd() < 0.8 * lit) { const s = TRACE.stars[Math.floor(frnd() * TRACE.stars.length)]; if (s.userData.k > grow * 1.05) continue; emit(RVV.x + s.position.x + frs(0.03), 0.02, RVV.z0 + s.position.z + frs(0.03), frs(0.02), 0.10 + frnd() * 0.22, frs(0.02), 0.9 + frnd() * 0.7, 0.014 + frnd() * 0.012, mote(), frnd() < 0.12 ? 1 : 0, 0.3, -0.03); }
      glw(sp1.set(RVV.x, 0.3 + 0.4 * sit, RVV.z0 + 0.95), 1.3 * lit, FXC.gold, 0.16 * lit + 0.12 * pulse(T, 5.9, 6.6, 7.6, 8.4)); }
    const bk = sm(0.8, 1.6, T) * (1 - end); if (bk > 0.02) { const c = bookPt(0, 0, 0.05, sp2); glw(c, 0.42 * bk, FXC.gold, 0.30 * bk); if (frnd() < 0.5 * bk) emit(c.x + frs(0.08), c.y, c.z + frs(0.06), frs(0.02), 0.12 + frnd() * 0.16, frs(0.02), 1.1 + frnd() * 0.6, 0.014 + frnd() * 0.01, mote(), 0, 0.4, -0.03); }
  };

  // ----- Bramble Cradle: her guard. A dome of woven living branches grows up round her, taller than her hat, leaves all over it,
  // thorns pointing out; what strikes it bounces off as sparks -----
  MOVES.cradle = (a, dt) => {
    const T = a.t, g = sm(0.6, 2.2, T) * (1 - sm(4.7, 5.9, T)); let shake = 0;
    for (const [t0, an, u] of [[2.9, 1.25, 0.55], [3.5, 1.9, 0.38], [4.1, 1.5, 0.66]]) { const d = T - t0; if (d >= 0 && d < 0.5) shake += Math.sin(d * 50) * Math.exp(-d * 9);
      if (once(a, t0, dt)) { const p = CRADLE.userData.at(an, u), o = V().set(p.x, 0.2, p.z).normalize(); for (let i = 0; i < 22; i++) emit(p.x, p.y, p.z, o.x * (0.6 + frnd() * 1.4) + frs(0.8), frs(0.9) + 0.3, o.z * (0.6 + frnd() * 1.4) + frs(0.8), 0.35 + frnd() * 0.45, 0.024 + frnd() * 0.025, i % 3 ? FXC.gold : FXC.pearl, 1, 2.0, 1.6); }
      const f = pulse(T, t0 - 0.01, t0 + 0.03, t0 + 0.08, t0 + 0.4); if (f > 0.01) { const p = CRADLE.userData.at(an, u); glw(p, 0.7 * f, FXC.gold, 0.6 * f); glw(p, 0.28 * f, FXC.pearl, f, 1, 0.4); } }
    CRADLE.userData.set(g, shake);
    if (g > 0.02 && g < 0.98 && T < 3) for (let i = 0; i < 3; i++) { const p = CRADLE.userData.at(frnd() * TAU, Math.min(0.99, g * (0.9 + 0.1 * frnd()))); emit(p.x, p.y, p.z, frs(0.05), 0.1 + frnd() * 0.2, frs(0.05), 0.6 + frnd() * 0.5, 0.014 + frnd() * 0.012, mote(), 0, 0.5, -0.03); }
  };

  // ----- Prayer: Lunara and Prayer: Envoi: their summons (Coven's lunara.js and envoi.js) are big ports left for later. For now she
  // prays with her sky cast and a soft column of light comes down on her: silver-blue for Lunara, warm gold for Envoi -----
  const prayer = (col, hex) => (a) => { castGlow('e_sky', a.t, col); const k = pulse(a.t, 0.6, 1.2, 2.2, 2.8);
    if (cue(a, 0.75)) BF.beam(anchor('feet', V()), hex, 0.55, 6, 2.0);
    if (k > 0.02) { const c = anchorL('head', V()); glw(c.add(sp1.set(0, 0.25, 0)), 0.6 * k, col, 0.35 * k); for (let i = 0; i < 2; i++) if (frnd() < k) { const an = frnd() * TAU, r = 0.2 + frnd() * 0.3; emit(Math.cos(an) * r, 0.1 + frnd() * 1.8, Math.sin(an) * r, 0, -0.2 - frnd() * 0.3, 0, 1.0 + frnd() * 0.6, 0.02, frnd() < 0.5 ? col : FXC.pearl, frnd() < 0.2 ? 1 : 0, 0.3, 0.05); } lightAt(anchor('head', V()), 0.4 * k, hex); } };
  MOVES.lunara = prayer([0.80, 0.88, 1.0], 0xdfe8ff);
  MOVES.envoi = prayer([1.0, 0.82, 0.50], 0xffe0a8);

  let act = null, time = 0, bt = 0, darkNow = 0, shakeNow = 0;
  function update(dt) {
    time += dt; bt += dt;
    frame();
    for (const s of auto) s.visible = false;
    glow.begin();
    let shieldWant = false;
    fxL.position.copy(_rp); fxL.quaternion.copy(_rq); fxL.updateMatrixWorld(true); _inv.copy(fxL.matrixWorld).invert();
    WAVE.visible = false; sickleSet(0);
    MOONS.forEach((m) => { m.visible = false; });
    ALLY.position.set(0, 0, 1.30); ALLY.rotation.y = PI;
    if (act) { act.t += dt; act.shake = 0; if (act.fn) act.fn(act, dt); shieldWant = !!act.shield; }
    allyTick(dt, !!(act && act.ally)); SWORD.visible = !!(act && act.sword);
    if (act && act.allyP) { ALLY.position.set(act.allyP[0], 0, act.allyP[1]); ALLY.rotation.y = act.allyP[2]; ALLY2.position.set(0.93, 0, 0.02); ALLY2.rotation.y = 0; } ALLY2.visible = !!(act && act.ally2);
    trance.set(act && act.trance ? 1 : 0); trance.update(dt, time);
    darkNow += ((act && act.dark || 0) - darkNow) * Math.min(1, dt * 8 + (dt === 0 ? 1 : 0)); shakeNow = act && act.shake ? 1 : 0;
    for (const r of RIBS) r.tick(dt); fxParticles(dt);
    if (!shieldWant) BF.shield(false);
    if (!(act && act.name === 'faint')) hatFall(0);
    BF.update(dt, bt, 0);
    glow.update(dt); P.step(dt, time);
  }
  return {
    fx, anchor, update, state: {},
    play(name) { act = { name, t: 0, fired: {}, fn: MOVES[name] || null }; WD.clear(); for (const v of VINES) v.pts.length = 0; RIB_SALVE.pts.length = RIB_SALVE2.pts.length = 0; return !!MOVES[name]; },
    stop() { act = null; },
    has: (name) => !!MOVES[name],
    moves: Object.keys(MOVES),
    get dark() { return darkNow; }, get shake() { return shakeNow; },
    set trance(v) { if (act) act.trance = !!v; },
    reset() { act = null; P.clear(); glow.clear(); BF.shield(false); hatFall(0); PT.n = 0; IM.length = 0; for (const r of RIBS) r.pts.length = 0; WAVE.visible = false; sickleSet(0); fxSeed = 20261114; allyW = 0; allyTick(0, false); WD.clear(); ALLY2.visible = false; trance.reset(); darkNow = 0; BF.clear && BF.clear(); },
    set targetDist(v) { DZ = v > 0 ? v : 2.4; }, get targetDist() { return DZ; },
    dispose() { this.reset(); trance.dispose(); scene.remove(fx); if (hatProp) hero.remove(hatProp.g); if (SICK.G.parent) SICK.G.parent.remove(SICK.G); }
  };
}
