// The test meadow as a "place" for Eleven Altars' RegionWorld (game/src/regions/region.js, unchanged): the hooks its own
// regions use (Bogmire, the Heartwood, Frostcrown...) to say how a land looks and what grows on it. Here:
//   - the ground is painted with Chris's own Coven textures (meadow grass, forest floor, rock, the camp's trampled earth),
//     blending to Eleven Altars' own ground near the corrupted patch (vivAt, meadow_look.js)
//   - the start is in the Moon Faire's camp, facing north across the meadow
//   - trees: Coven's mix of leafy trees and firs; Eleven Altars' giant caps and birches near the patch
//   - the woodland round the edge (the wall on foot), as the region kit draws it for a region without a place file
//   - the spots kept clear for the tower and the altar
import * as THREE from 'three';
import { WALL } from '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src/regions/region.js';
import TEX from './meadow_tex.js';
import { moodAt } from './meadow_look.js';
import { covenTreeKinds, OLD_TREES } from './meadow_trees.js';   // Experiment (step 4): Coven's trees, Look A

// where things stand (metres: x east, z south, the camp at 0, 0). Claude's calls (REPORT.md): Chris can move any of them.
export const SPOTS = {
  needle: { x: -150, z: -150, h: 64, name: 'The Windneedle' },              // the tower with its updraft wells, out in the meadow north-west of the camp
  wells: [{ dx: 9, dz: 2 }, { dx: -6, dz: -8 }],                             // its two wells, as in Eleven Altars' valley
  altars: [{ id: 'meadow-1', x: 34, z: -46, rot: 2.6, name: 'A lesser altar' }, { id: 'meadow-2', x: 250, z: -70, rot: -1.4, name: 'A lesser altar by the blight' }],
};

export function meadowPlace(data, Q) {
  const C = data.corrupt;
  // the tower's and the altars' ground: levelled and kept clear, as the region kit does for ruins ("sites")
  data.sites = [...data.sites, { name: SPOTS.needle.name, x: SPOTS.needle.x, z: SPOTS.needle.z, r: 24 }, ...SPOTS.altars.map(a => ({ name: a.name, x: a.x, z: a.z, r: 2.6 }))];
  const tex = (uri, rep) => { const t = new THREE.TextureLoader().load(uri); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const camp = data.sites[0];
  return {
    terrain: {
      uniforms: { uTGrass: { value: tex(TEX.grass) }, uTForest: { value: tex(TEX.forest) }, uTRock: { value: tex(TEX.rock) }, uTDirt: { value: tex(TEX.dirt) },
        uCamp: { value: new THREE.Vector3(camp.x, camp.z, camp.r) }, uTGain: { value: 4.2 } },
      decl: 'uniform sampler2D uTGrass; uniform sampler2D uTForest; uniform sampler2D uTRock; uniform sampler2D uTDirt; uniform vec3 uCamp; uniform float uTGain;',
      // Experiment: Coven's own painted ground far from the patch, Eleven Altars' ground near it (c is the region kit's)
      glsl: `{ float vv=vivAt(vW.xz); vec2 q=vW.xz;
        vec3 tg=mix(texture2D(uTGrass,q/4.).rgb,texture2D(uTGrass,q/17.+0.37).rgb,0.4)*vec3(0.9,1.0,0.72);
        vec3 tf=texture2D(uTForest,q/3.4).rgb, tr=texture2D(uTRock,q/5.).rgb, td=texture2D(uTDirt,q/4.).rgb;
        vec3 cc=mix(tg,tf,smoothstep(0.25,0.85,b.g));
        cc=mix(cc,tr*vec3(0.8,0.8,0.68),max(b.a,smoothstep(0.6,0.4,n.y)));
        float camp=1.-smoothstep(uCamp.z*0.6,uCamp.z+5.,distance(vW.xz,uCamp.xy)+(n2-0.5)*14.);
        cc=mix(cc,td*0.2,camp);
        cc=mix(cc,cc*0.4,b2.r*0.55);
        cc=mix(cc,vec3(0.02,0.018,0.016),1.-smoothstep(wl-0.3,wl+0.9,vW.y));
        cc*=uTGain*(0.85+0.3*n2);
        c=mix(cc,c,vv); }`,
    },
    spawn(world) { return { x: 0, z: 6, yaw: Math.PI }; },            // in the camp, 6 m south of its middle, facing north
    // trees: Coven's woods are leafy trees with firs among them (game/places/zone-1.js: firShare 0.25); the map's pine
    // forest keeps more firs. Near the blight, Eleven Altars' giant caps and birches come in.
    species(world, x, z, sp, w, sd, R) {
      if (sp === 'willow') return sp;                                   // the willows by the water stay Eleven Altars'
      const v = moodAt(C, x, z);
      if (v > 0.35 && R() < 0.45 * v) return R() < 0.6 ? 'cap' : 'birch';   // near the blight: its giant caps and lilac birches
      if (OLD_TREES) {
        if (w.pine > 0.5) return R() < 0.62 ? 'pine' : R() < 0.65 ? 'oak' : 'birch';
        return R() < 0.22 ? 'pine' : R() < 0.75 ? 'oak' : 'birch';
      }
      // Experiment (step 4): Coven's own trees (Look A) everywhere else, in the same shares as before; the bare and thorny
      // ones along the blight's rim (40 m either side of its edge). Two skeletons of each, picked at random.
      const k = R() < 0.5 ? '0' : '1', rim = Math.abs(Math.hypot(x - C.x, z - C.z) - C.r);
      if (rim < 40 && R() < 0.55) return 'c_thorn' + k;
      if (w.pine > 0.5) return (R() < 0.62 ? 'c_fir' : R() < 0.65 ? 'c_oak' : 'c_birch') + k;
      return (R() < 0.22 ? 'c_fir' : R() < 0.75 ? 'c_oak' : 'c_birch') + k;
    },
    kinds: (Q2) => covenTreeKinds(Q2),                                  // Experiment (step 4)
    // the woodland round the edge, too thick to pass (the region kit's own wall, which it leaves out when a region has a
    // place file: the same loop, unchanged)
    scatter(world, K, R, { add }) {
      // Experiment: on the Phone setting the wall's trees are thinned to 70% (the heaviest view, facing the south-east woods,
      // was 2.54 million triangles, over the valley's 2.4); the wind still holds the witches inside
      const H0 = world.HALF, WS = 3.4, thin = Q.terrainSeg < 1000 ? 0.7 : 1;
      for (let z = -H0; z < H0; z += WS) for (let x = -H0; x < H0; x += WS) {
        const px = x + R() * WS, pz = z + R() * WS, wd = world.wallDist(px, pz);
        if (wd > WALL.inner || wd < WALL.outer) continue;
        if (world.h(px, pz) < world.wlAt(px, pz) + 0.6 || world.shoreAt(px, pz) < 3) continue;
        const r = R(), k = thin * Math.min(1, Math.max(0, (WALL.inner - wd) / (WALL.inner - WALL.stop - 6)));
        // Experiment (step 4): Coven's firs and oaks, and the bare and thorny trees out on the wild side of the wall
        if (r < 0.62 * k) { const t = R();
          add(OLD_TREES ? (t < 0.6 ? 'pine' : 'oak') : (t < 0.52 ? 'c_fir' : t < 0.82 ? 'c_oak' : 'c_thorn') + (R() < 0.5 ? '0' : '1'), px, pz, 0.8 + R() * 0.55); }
        else if (r < 0.8 * k) add('rock', px, pz, 0.9 + R() * 1.6);
        else if (r < 0.92 * k) add('bush', px, pz, 0.8 + R() * 0.6);
      }
      // a few of Eleven Altars' crystals where the corruption is strongest
      for (let i = 0; i < 90; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * C.r, x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r;
        if (world.wallDist(x, z) < 14 || world.h(x, z) < world.wlAt(x, z) + 0.5) continue; add('crystal', x, z, 0.7 + R() * 1.1); }
    },
    scatterLabel: 'the woodland round the meadow',
    where(world, p) { const v = moodAt(C, p.x, p.z); return v > 0.95 ? 'The blight' : v > 0.05 ? 'Near the blight' : Math.hypot(p.x, p.z) < 40 ? "The Moon Faire's meadow" : 'The home meadow'; },
  };
}
