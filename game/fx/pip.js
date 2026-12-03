// pip.js: Pip's spell lights and the sounds of his moves, for the moves viewer and the fight. ES module; three.js is the only
// outside import (and the battle kit, battle.js, a port of Coven's battle-fx.js).
//   const fx = makePipFx({ hero, scene, camera, clips }); fx.play('attack'); each frame: fx.update(dt); fx.reset(); fx.dispose()
//   PIP_SOUNDS: which sound (game/sound/sound.js) each move plays, and when.
// Pip's foe stands 2.6 m to his left (+x), as Kore's does. Places are in Moon Faire metres: the viewer and the fight draw him at
// Moon Faire's size (his model is wrapped in a group scaled up by 1 / his clip file's scale).
import * as THREE from 'three';
import { makeBattleFX } from './battle.js';

// his colours: gold, teal, and the star trim on his coat
export const PIP_COL = { gold: [1.0, 0.80, 0.36], teal: [0.30, 0.86, 0.84], star: [1.0, 0.93, 0.70] };

// which sounds each move plays: [seconds into the move, sound name, ...its arguments]
export const PIP_SOUNDS = {
  attack: [[0.45, 'blade'], [1.62, 'bladeSwing'], [1.70, 'bladeHit', 1.0], [1.70, 'strike', 0.9]],
  counter: [[0.08, 'swish'], [1.87, 'bladeSwing'], [1.95, 'bladeHit', 1.1], [1.95, 'strike', 1.0]],
  hurt: [[0.04, 'hit', 0.9]],
  hurt_big: [[0.04, 'hit', 1.25]],
  dodge: [[0.08, 'swish']],
  item: [[0.35, 'herb']],
  win: [[0.3, 'swish']]
};

export function makePipFx(opts) {
  const { hero, scene } = opts;
  const fx = new THREE.Group(); fx.name = 'pip-fx'; scene.add(fx);
  const B = {}; hero.traverse((o) => { if (o.isBone) B[o.name] = o; });
  const BF = makeBattleFX(); fx.add(BF.grp);
  const V = () => new THREE.Vector3();
  // ---- named points on him, from his bones (world places) ----
  function anchor(name, out) {
    out = out || V(); hero.updateMatrixWorld(true);
    switch (name) {
      case 'handR': return out.setFromMatrixPosition(B.grip_R.matrixWorld);
      case 'handL': return out.setFromMatrixPosition(B.grip_L.matrixWorld);
      case 'chest': return out.set(0, 0.02, 0.08).applyMatrix4(B.chest.matrixWorld);
      case 'head': return out.set(0, 0.06, 0.05).applyMatrix4(B.head.matrixWorld);
      case 'hips': return out.setFromMatrixPosition(B.hips.matrixWorld);
      case 'feet': return out.setFromMatrixPosition(hero.parent.matrixWorld);
      default: return out.set(0, 0.02, 0.08).applyMatrix4(B.chest.matrixWorld);
    }
  }
  // his frame: his root's place and turn (he faces +z, his foe stands at +x)
  const _rq = new THREE.Quaternion(), _rp = V();
  function frame() { hero.parent.getWorldQuaternion(_rq); hero.parent.getWorldPosition(_rp); }
  const at0 = (out, x, y, z) => out.set(x, y, z).applyQuaternion(_rq).add(_rp);
  const FOE = [1.15, 0, 0];
  const foeChest = (out) => at0(out || V(), FOE[0] - 0.34, 1.05, FOE[2] + 0.12);      // the front of his foe's chest, on his side
  const cue = (a, t) => { if (a.t >= t && !a.fired[t]) { a.fired[t] = true; return true; } return false; };
  let shakeNow = 0;
  // the battle screen's blow landing on a foe (Coven's strikeFx): the slash across it, a burst of sparks, a flash of light, a shake
  function strikeFx(big, color, rot) {
    const p = foeChest();
    BF.slash(p, color || 0xffffff, rot === undefined ? 0.5 : rot, big ? 1.3 : 1.05, 0.3); BF.burst(p, [1, 0.95, 0.8], big ? 40 : 26, big ? 4 : 3.2); BF.flashLight(p, 0xfff1d0, big ? 3 : 2, 0.2);
    shakeNow = big ? 0.5 : 0.3;
  }

  // ---- his sword's light: a crescent left by the blade as it cuts (Callisto's cut leaves one), fading from its edge inward ----
  // The blade's own frame: its bone sits at the middle of the grip, the blade runs toward its tip along TIP (Pip.glb, rest).
  const TIP = V().set(0.134, -0.981, 0.142).normalize(), BLADE = [0.07, 0.235];       // from the grip: where the blade starts and ends
  const NT = 24, trailG = new THREE.BufferGeometry(), trailP = new Float32Array(NT * 2 * 3), trailC = new Float32Array(NT * 2 * 3);
  trailG.setAttribute('position', new THREE.BufferAttribute(trailP, 3)); trailG.setAttribute('color', new THREE.BufferAttribute(trailC, 3));
  { const ix = []; for (let j = 0; j < NT - 1; j++) { const a = j * 2, b = a + 2; ix.push(a, a + 1, b, a + 1, b + 1, b); } trailG.setIndex(ix); }
  const trailM = new THREE.Mesh(trailG, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }));
  trailM.frustumCulled = false; trailM.visible = false; trailM.renderOrder = 8; fx.add(trailM);
  const hist = [];      // [{ a, b, t }]: the blade's foot and tip, newest first
  const _ta = V(), _tb = V();
  function trail(on, col, life) {
    if (on) { hero.updateMatrixWorld(true); const M = B.blade.matrixWorld; hist.unshift({ a: _ta.copy(TIP).multiplyScalar(BLADE[0]).applyMatrix4(M).clone(), b: _tb.copy(TIP).multiplyScalar(BLADE[1]).applyMatrix4(M).clone(), t: bt }); }
    while (hist.length > NT || (hist.length && bt - hist[hist.length - 1].t > life)) hist.pop();
    trailM.visible = hist.length > 2; if (!trailM.visible) return;
    for (let j = 0; j < NT; j++) {
      const h = hist[Math.min(j, hist.length - 1)], w = j < hist.length ? Math.pow(Math.max(0, 1 - (bt - h.t) / life), 1.6) : 0;
      h.a.toArray(trailP, j * 6); h.b.toArray(trailP, j * 6 + 3);
      for (let k = 0; k < 3; k++) { trailC[j * 6 + k] = 0; trailC[j * 6 + 3 + k] = col[k] * w; }
    }
    trailG.attributes.position.needsUpdate = true; trailG.attributes.color.needsUpdate = true; trailG.computeBoundingSphere();
  }

  const TRAIL = [1.0, 0.86, 0.52];      // his blade's light: pale gold
  // ---- his moves ----
  const MOVES = {};
  // Attack: Callisto's sword move from the draw to the end of the cut, back on guard; the blow lands at 1.70 s
  const cut = (hit, o) => (a) => { o = o || {};
    a.trail = a.t > hit - 0.16 && a.t < hit + 0.08 ? (o.col || TRAIL) : null;
    if (cue(a, hit)) strikeFx(o.big, o.color || 0xffe2a0, o.rot); };
  MOVES.attack = cut(1.70);
  // Counter: he slips aside (Callisto's dodge), then cuts back from his guard
  MOVES.counter = cut(1.95, { big: true });

  let act = null, bt = 0;
  function update(dt) {
    bt += dt; frame();
    shakeNow = Math.max(0, shakeNow - dt * 2.5);
    if (act) { act.t += dt; act.trail = null; if (act.fn) act.fn(act, dt); }
    trail(!!(act && act.trail), (act && act.trail) || PIP_COL.star, 0.13);
    BF.update(dt, bt, 0);
  }
  return {
    fx, anchor, update, state: {},
    play(name) { act = { name, t: 0, fired: {}, fn: MOVES[name] || null }; return !!MOVES[name]; },
    stop() { act = null; },
    has: (name) => !!MOVES[name],
    moves: Object.keys(MOVES),
    get dark() { return 0; }, get shake() { return shakeNow; },
    reset() { act = null; BF.shield(false); BF.clear && BF.clear(); hist.length = 0; trailM.visible = false; shakeNow = 0; },
    dispose() { this.reset(); scene.remove(fx); }
  };
}
