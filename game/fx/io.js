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
  win: [[1.05, 'swish']]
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

  let act = null, time = 0, bt = 0;
  function update(dt) {
    time += dt; bt += dt;
    frame();
    for (const s of auto) s.visible = false;
    glow.begin();
    let shieldWant = false;
    if (act) { act.t += dt; if (act.fn) act.fn(act, dt); shieldWant = !!act.shield; }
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
    reset() { act = null; P.clear(); glow.clear(); BF.shield(false); hatFall(0); },
    dispose() { this.reset(); scene.remove(fx); if (hatProp) hero.remove(hatProp.g); }
  };
}
