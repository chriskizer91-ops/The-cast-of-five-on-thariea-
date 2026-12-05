// The eleven places (docs/regions.md) and how each one's edge is made from the kit, all measured by d (0 in the middle,
// 1 at the wall). Three layers make a wall on foot:
//   shape: the ground itself rises, falls or splits along the band (wallkit.js SHAPES)
//   piece: things standing along the band, so many and so big that there is no way through (wallkit.js PIECES)
//   force: weather or water that pushes you back on foot, the way the wind does in the air (wallkit.js FORCES)
// Above every place: the wind (style: styles.js), the far land at low detail, and the airship call.
// `foot`: where walking stops (d). `wind`: the push's shape (start, hard limit, strength), if not the usual one.
export const PLACES = {
  home: {
    id: 'home', n: 1, name: 'Home Isle', spot: [420, 2732], style: 'leaves', foot: 0.985,
    walls: [
      { shape: 'rim', note: 'the ten-sided mountain rim, already in world.js; sea cliffs past it in the far land' },
    ],
  },
  mirrormere: {
    id: 'mirrormere', n: 2, name: 'Mirrormere', spot: [1396, 2452], style: 'needles', foot: 0.98,
    walls: [
      { shape: 'ridge', from: 0.84, to: 1.0, height: 120, note: 'the crater rim: steep wooded ridges round the lake' },
      { piece: 'pinewall', from: 0.86, to: 1.0, every: 3.2 },
      { piece: 'rockface', from: 0.95, to: 1.01, every: 9 },
      { piece: 'deadfall', from: 0.9, to: 0.99, every: 12 },
    ],
  },
  bogmire: {
    id: 'bogmire', n: 3, name: 'Bogmire Fen', spot: [1900, 2332], style: 'mist', foot: 0.99,
    walls: [
      { shape: 'deepwater', from: 0.9, to: 1.0, depth: 7, note: 'deep black water: too deep to wade, swimming is pushed back' },
      { piece: 'thicket', from: 0.93, to: 1.0, every: 7, kind: 'drowned', scale: 1.8, note: 'band and spacing set by the lands session for the cut fen (Phone budget)' },
      { piece: 'stumps', from: 0.95, to: 1.0, every: 9 },
      { force: 'current', from: 0.92, to: 1.0, push: 3, note: 'the black water drags you back from the thickets' },
    ],
  },
  heartwood: {
    id: 'heartwood', n: 4, name: 'The Heartwood', spot: [1500, 1500], style: 'mist', foot: 0.985,
    walls: [
      { piece: 'trunk', from: 0.9, to: 1.0, every: 9, note: 'ancient trunks shoulder to shoulder' },
      { piece: 'thicket', from: 0.88, to: 1.0, every: 4.5, kind: 'briar', scale: 1.3 },
      { piece: 'ruinwall', from: 0.93, to: 0.99, every: 14, note: 'the old town walls, half swallowed' },
    ],
  },
  northwood: {
    id: 'northwood', n: 5, name: 'Northwood', spot: [1180, 676], style: 'needles', foot: 0.985,
    walls: [
      { shape: 'ridge', from: 0.9, to: 1.0, height: 60 },
      { piece: 'pinewall', from: 0.94, to: 1.0, every: 2.6, note: 'trees too thick to pass (band set by the lands5 session for the cut wood: about 60 m)' },
      { piece: 'deadfall', from: 0.93, to: 1.0, every: 9 },
    ],
  },
  harvest: {
    id: 'harvest', n: 6, name: 'Harvest Downs', spot: [1900, 244], style: 'chaff', foot: 0.99,
    walls: [
      { shape: 'river', from: 0.9, to: 0.97, depth: 5, note: 'a wide river round the vale' },
      { shape: 'downs', from: 0.97, to: 1.2, height: 110, note: 'the high chalk downs beyond it, rising from the far bank' },
      { force: 'current', from: 0.9, to: 0.97, push: 4, along: true, note: 'the river carries you along and back to your bank' },
    ],
  },
  stormwall: {
    id: 'stormwall', n: 7, name: 'The Stormwall', spot: [4300, 1750], style: 'spray', foot: 0.985,
    // `side`: a layer for one side of the border only (the land side or the sea side; the region's place file says
    // which is which, game/src/regions/places/stormwall.js)
    walls: [
      { shape: 'cliff', side: 'land', from: 0.88, to: 1.0, height: 260, note: 'sheer cliffs and peaks on the land side, up to the headlands\' own height' },
      { piece: 'rockface', side: 'land', from: 0.9, to: 0.99, every: 9 },
      { piece: 'seastack', side: 'sea', from: 0.99, to: 1.08, every: 34, note: 'the sea side: stacks and surf' },
      { force: 'current', side: 'sea', from: 0.94, to: 1.05, push: 5, note: 'the surf throws you back onto the shingle' },
    ],
  },
  frostcrown: {
    id: 'frostcrown', n: 8, name: 'Frostcrown Peaks', spot: [3532, 796], style: 'snow', foot: 0.99,
    walls: [
      { shape: 'crevasse', from: 0.9, to: 1.0, depth: 40, note: 'crevasses: deep cracks in the ice' },
      { piece: 'iceblock', from: 0.9, to: 1.0, every: 10 },
      { force: 'whiteout', from: 0.93, to: 1.0, push: 6, note: 'a whiteout that blinds and drives you back' },
    ],
  },
  mesas: {
    id: 'mesas', n: 9, name: 'Red Mesas', spot: [3916, 1492], style: 'dust', foot: 0.985,
    walls: [
      { shape: 'canyon', from: 0.92, to: 1.0, height: 180, note: 'canyon walls' },
      { piece: 'rockface', from: 0.93, to: 1.0, every: 8, kind: 'red' },
    ],
  },
  glass: {
    id: 'glass', n: 10, name: 'Glass Desert', spot: [3436, 2020], style: 'sand', foot: 0.995,
    walls: [
      { force: 'sandstorm', from: 0.9, to: 1.0, push: 7, note: 'a wall of sandstorm: you walk into it and it walks you back out' },
    ],
  },
  heartisle: {
    id: 'heartisle', n: 11, name: 'The Heartisle', spot: [2356, 1252], style: 'spray', foot: 0.99,
    walls: [
      { shape: 'shore', from: 0.9, to: 0.99, note: 'the island\'s shore, then the sea: deeper and deeper out to the race' },
      { piece: 'seastack', from: 0.985, to: 1.02, every: 64, scale: 0.16, note: 'low rocks in the race, the current breaking on them (heartisle session)' },
      { force: 'current', from: 0.93, to: 1.0, push: 6, note: 'currents too strong to swim: they walk a swimmer back to the island' },
    ],
  },
};
