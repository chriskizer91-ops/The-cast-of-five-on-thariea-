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

const PI = Math.PI;
// her colours (Moon Faire's FXC): soft gold, a green edge, pearl at the brightest
export const IO_COL = { gold: [1.0, 0.78, 0.34], green: [0.56, 0.95, 0.40], pearl: [1.0, 0.96, 0.84], leaf: [0.66, 0.92, 0.72], dust: [0.86, 0.78, 0.60] };

// which sounds each move plays: [seconds into the move, sound name, ...its arguments]
export const IO_SOUNDS = {
  defend: [[0.05, 'ioGuard']],
  hurt: [[0.04, 'hit', 0.9]],
  item: [[0.35, 'herb']],
  win: [[1.05, 'swish']],
  crescent: [[1.08, 'blessCast'], [2.34, 'swing', 'io'], [2.38, 'strike', 0.9]]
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

  let act = null, time = 0, bt = 0;
  function update(dt) {
    time += dt; bt += dt;
    frame();
    for (const s of auto) s.visible = false;
    glow.begin();
    let shieldWant = false;
    fxL.position.copy(_rp); fxL.quaternion.copy(_rq); fxL.updateMatrixWorld(true); _inv.copy(fxL.matrixWorld).invert();
    WAVE.visible = false; sickleSet(0);
    if (act) { act.t += dt; if (act.fn) act.fn(act, dt); shieldWant = !!act.shield; }
    for (const r of RIBS) r.tick(dt); fxParticles(dt);
    if (!shieldWant) BF.shield(false);
    if (!(act && act.name === 'faint')) hatFall(0);
    BF.update(dt, bt, 0);
    glow.update(dt); P.step(dt, time);
  }
  return {
    fx, anchor, update, state: {},
    play(name) { act = { name, t: 0, fired: {}, fn: MOVES[name] || null }; return !!MOVES[name]; },
    stop() { act = null; },
    has: (name) => !!MOVES[name],
    moves: Object.keys(MOVES),
    get dark() { return 0; }, get shake() { return 0; },
    reset() { act = null; P.clear(); glow.clear(); BF.shield(false); hatFall(0); PT.n = 0; IM.length = 0; for (const r of RIBS) r.pts.length = 0; WAVE.visible = false; sickleSet(0); fxSeed = 20261114; },
    set targetDist(v) { DZ = v > 0 ? v : 2.4; }, get targetDist() { return DZ; },
    dispose() { this.reset(); scene.remove(fx); if (hatProp) hero.remove(hatProp.g); if (SICK.G.parent) SICK.G.parent.remove(SICK.G); }
  };
}
