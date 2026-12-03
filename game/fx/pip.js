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
  const MOVES = {};
  let act = null, bt = 0;
  function update(dt) {
    bt += dt;
    if (act) { act.t += dt; if (act.fn) act.fn(act, dt); }
    BF.update(dt, bt, 0);
  }
  return {
    fx, anchor, update, state: {},
    play(name) { act = { name, t: 0, fired: {}, fn: MOVES[name] || null }; return !!MOVES[name]; },
    stop() { act = null; },
    has: (name) => !!MOVES[name],
    moves: Object.keys(MOVES),
    get dark() { return 0; }, get shake() { return 0; },
    reset() { act = null; BF.shield(false); BF.clear && BF.clear(); },
    dispose() { this.reset(); scene.remove(fx); }
  };
}
