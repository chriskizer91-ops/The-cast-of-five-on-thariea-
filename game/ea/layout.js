// Where the valley's new land and landmarks go. Shared by the terrain (world.js) and the structures (landmarks.js).
// Metres; the valley runs from -800 to 800 on both axes. +z is north, +x is east.
export const WATER_LEVEL = 3;

// Three flat-topped mesas in the east, each with a lower ledge, so the cliffs come in two steps.
export const MESAS = [
  { x: 575, z: -95, r: 52, h: 40, name: 'Tall Mesa' },
  { x: 512, z: 92, r: 36, h: 26, name: 'Low Mesa' },
  { x: 632, z: 22, r: 28, h: 54, name: 'Lantern Mesa' },
];

// The gorge: a river canyon from a cliff plateau in the north-west down into the lake.
// Its first point is the waterfall; the cave lies behind it, under the plateau.
export const GORGE = {
  pts: [[-598, 432], [-560, 400], [-508, 352], [-455, 318], [-402, 286], [-345, 252], [-300, 232]],
  halfWidth: 9, wall: 9,
};
export const FALLS = (() => { // the falls pour from the plateau's lip, just in front of the cave
  const [x0, z0] = GORGE.pts[0], [x1, z1] = GORGE.pts[1], l = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l;
  return { x: x0, z: z0, dx, dz, width: 9 };
})();
export const GROTTO = { x: FALLS.x - FALLS.dx * 15, z: FALLS.z - FALLS.dz * 15, r: 14, floor: WATER_LEVEL + 0.7, name: 'Hidden Library' };
export const PLATEAU = { x: GROTTO.x - FALLS.dx * 18, z: GROTTO.z - FALLS.dz * 18, r: 78, h: 36 };

// rolling hills in the south-west
export const HILLS = { x: -420, z: -470, r: 230, amp: 15 };
// a little island in the lake
export const ISLET = { x: -262, z: 196, r: 24 };

// structures
export const MOONSTAIR = { x: 118, z: -418, r: 3.6, h: 34, turns: 3.25, name: 'Moonstair' };
export const NEEDLE = { x: -255, z: -112, h: 64, name: 'Windneedle' };
export const WELLS = [ // updraft wells: stand in one and the wind lifts you
  { x: NEEDLE.x + 9, z: NEEDLE.z + 2, lift: NEEDLE.h + 18 },
  { x: NEEDLE.x - 6, z: NEEDLE.z - 8, lift: NEEDLE.h + 18 },
  { x: MOONSTAIR.x - 9, z: MOONSTAIR.z + 6, lift: 58 },
  { x: 160, z: -150, lift: 118 },                // beside the last island: up to the Sky Garden
];
// the Drift: floating islands stepping up toward the sky garden above the valley's middle
export const DRIFT = [
  { x: 132, z: -372, y: 46, r: 9 },
  { x: 98, z: -330, y: 57, r: 8 },
  { x: 140, z: -292, y: 66, r: 10 },
  { x: 104, z: -250, y: 76, r: 8 },
  { x: 146, z: -214, y: 86, r: 9 },
  { x: 118, z: -170, y: 98, r: 22, garden: true, name: 'Sky Garden' },
];

// the second wave of landmarks
export const ELDERHOLLOW = { x: -135, z: 545, name: 'Elderhollow' };            // a giant hollow tree with fungus steps up its trunk
export const COTTAGE = { x: 305, z: -525, name: 'Thimble Cottage' };          // an abandoned witch's cottage and garden
export const WELLSTAIR = { x: -395, z: -585, r: 6, depth: 12, name: 'Wellstair' }; // a stair winding down an old well to a lit pool
export const OBSERVATORY = { x: 512, z: 92, name: 'Starfall Observatory' };   // a ruined observatory on the Low Mesa

// places the trees, rocks and long grass keep away from
export const KEEPOUT = [
  { x: MOONSTAIR.x, z: MOONSTAIR.z, r: 16 }, { x: NEEDLE.x, z: NEEDLE.z, r: 18 },
  ...WELLS.map(w => ({ x: w.x, z: w.z, r: 4 })),
  { x: GROTTO.x, z: GROTTO.z, r: 26 }, { x: FALLS.x, z: FALLS.z, r: 14 },
  { x: ELDERHOLLOW.x, z: ELDERHOLLOW.z, r: 24 }, { x: COTTAGE.x, z: COTTAGE.z, r: 18 }, { x: WELLSTAIR.x, z: WELLSTAIR.z, r: 16 }, { x: OBSERVATORY.x, z: OBSERVATORY.z, r: 20 },
];
// ground levelled for a structure: full inside r0, blending out by r1
export const LEVEL = [
  { x: MOONSTAIR.x, z: MOONSTAIR.z, r0: 12, r1: 28 }, { x: NEEDLE.x, z: NEEDLE.z, r0: 14, r1: 32 },
  { x: ELDERHOLLOW.x, z: ELDERHOLLOW.z, r0: 14, r1: 30 }, { x: COTTAGE.x, z: COTTAGE.z, r0: 13, r1: 28 }, { x: WELLSTAIR.x, z: WELLSTAIR.z, r0: 14, r1: 30 }, { x: OBSERVATORY.x, z: OBSERVATORY.z, r0: 15, r1: 22 },
];

// distance from a point to the gorge's line, and how far along it (0 at the falls)
export function gorgeDist(x, z) {
  let best = 1e9, along = 0, acc = 0; const P = GORGE.pts;
  for (let i = 0; i < P.length - 1; i++) {
    const [ax, az] = P[i], [bx, bz] = P[i + 1], vx = bx - ax, vz = bz - az, L = Math.hypot(vx, vz);
    let t = ((x - ax) * vx + (z - az) * vz) / (L * L); t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(x - (ax + vx * t), z - (az + vz * t)); if (d < best) { best = d; along = acc + t * L; }
    acc += L;
  }
  return { d: best, along };
}

// floors where the valley's grass must not grow through (insides of buildings, paved floors)
export const NOGRASS = [
  { x: ELDERHOLLOW.x, z: ELDERHOLLOW.z, r: 6.2 }, { x: COTTAGE.x, z: COTTAGE.z, r: 5.2 }, { x: OBSERVATORY.x, z: OBSERVATORY.z, r: 8.6 },
  { x: WELLSTAIR.x, z: WELLSTAIR.z, r: 10.6 }, { x: MOONSTAIR.x, z: MOONSTAIR.z, r: 7.0 }, { x: NEEDLE.x, z: NEEDLE.z, r: 7.5 },
];
