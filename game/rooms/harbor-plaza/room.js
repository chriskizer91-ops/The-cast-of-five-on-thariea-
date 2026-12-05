// The harbour plaza of Lantern Quay: the first room. Everything here is measured on the painting
// (assets/2d/backgrounds/harbor-compass-plaza.png, 1672 x 941), in painting pixels: u across from the left, v down from
// the top. The game turns them into metres with the painting's camera. How the camera was found: docs/rooms/harbor-plaza.md.
export default {
  name: 'Lantern Quay',
  title: 'Lantern Quay · the harbour plaza',
  painting: 'painting.webp',

  // the painting's camera: level, lens shifted so the horizon sits on row 292; 711 px focal length (about 99 degrees
  // across); 2.56 m above the stones. Found from the compass rose (a circle on the ground) and the far waterline.
  camera: { w: 1672, h: 941, f: 711, cx: 836, horizon: 292, height: 2.56 },

  // the compass rose's outer ring, as the camera sees it (metres: centre x, centre z, radius). Only for the proof picture.
  rose: [2.545, -12.56, 4.13],
  grid: { x0: -12, x1: 12, z0: -3, z1: -16 },

  // where the hero may walk (the stones of the plaza), traced round its edge
  floor: [[600, 414], [1334, 414], [1342, 440], [1350, 488], [1400, 492], [1402, 515], [1463, 518], [1476, 560], [1550, 566],
    [1554, 604], [1672, 606], [1672, 688], [1550, 694], [1420, 708], [1395, 740], [1385, 795], [1330, 806], [1270, 845],
    [1180, 909], [40, 909], [40, 640], [96, 634], [290, 630], [300, 590], [440, 566], [448, 538], [555, 536], [620, 515],
    [628, 470], [600, 440]],
  // what stands in the way inside it: [u, v, radius in metres] for round things on the floor
  posts: [[252, 870, 0.16], [60, 790, 0.42]],
  blocks: [
    [[250, 885], [300, 858], [372, 860], [402, 890], [402, 941], [250, 941]]        // the rope coil
  ],

  // the near things, as stand-ins built from their outlines in the painting (see game/room/painted-set.js)
  proxies: [
    { name: 'crate and lantern', at: 900, depth: 2.6, outline: [[0, 941], [0, 775], [60, 765], [125, 762], [130, 700], [150, 668], [165, 660], [180, 690], [196, 705], [192, 768], [250, 785], [256, 941]] },
    { name: 'mooring post', at: 870, outline: [[225, 760], [282, 755], [286, 872], [226, 876]], thick: 0.3 },
    { name: 'rope coil', at: 900, outline: [[250, 880], [300, 853], [372, 856], [404, 885], [404, 941], [250, 941]], thick: 0.5 },
    { name: 'barrel', depth: 3.75, outline: [[0, 622], [55, 620], [100, 636], [108, 700], [102, 795], [0, 795]], thick: 0.6 },
    { name: 'shop steps', at: 630, outline: [[88, 528], [160, 528], [285, 552], [298, 622], [292, 636], [94, 640], [84, 600]], thick: 0.8 },
    { name: 'shop wares', at: 575, outline: [[205, 392], [290, 376], [442, 382], [448, 440], [442, 556], [366, 580], [272, 590], [204, 580]], thick: 0.6 },
    { name: 'easel', at: 532, outline: [[445, 440], [552, 438], [556, 534], [445, 536]], thick: 0.4 },
    { name: 'telescope', at: 510, outline: [[468, 425], [622, 360], [634, 372], [614, 514], [556, 514], [546, 472], [474, 442]], thick: 0.4 },
    { name: 'map shop', wall: [[285, 600], [622, 505]], outline: [[0, 0], [470, 0], [482, 90], [540, 180], [586, 250], [602, 300], [594, 332], [592, 520], [300, 645], [0, 645]], thick: 1.5 },
    { name: 'inn and stairs', wall: [[1340, 470], [1672, 600]], outline: [[1334, 330], [1400, 250], [1500, 0], [1672, 0], [1672, 600], [1553, 600], [1553, 566], [1476, 563], [1463, 520], [1402, 517], [1398, 492], [1350, 490], [1340, 430]], thick: 1.5 },
    { name: 'crates by the stairs', at: 596, outline: [[1553, 440], [1600, 432], [1672, 428], [1672, 602], [1553, 602]], thick: 0.6 },
    { name: 'lantern crate', at: 510, outline: [[1400, 430], [1462, 440], [1464, 513], [1401, 513]], thick: 0.5 },
    { name: 'small barrel', at: 484, outline: [[1349, 428], [1396, 428], [1398, 487], [1349, 487]], thick: 0.4 },
    { name: 'quay edge and bollards', wall: [[1300, 875], [1650, 785]], outline: [[1140, 941], [1160, 915], [1250, 862], [1285, 845], [1290, 815], [1330, 806], [1385, 812], [1395, 790], [1400, 740], [1430, 712], [1480, 708], [1520, 718], [1545, 700], [1550, 655], [1600, 638], [1645, 648], [1672, 662], [1672, 941]], thick: 0.8 }
  ],

  // A trial, not in use: the kit's real 3D props (assets/3d/props/, game/room/props.js), each fitted onto its painted
  // twin from this camera (tools/props/fit_harbor.cjs) and colour-matched to the painting there (tools/props/compare.py).
  // Every painted twin looked better than its 3D prop (docs/props/harbor/), so the room keeps its painted stand-ins.
  // To see the trial: the room's source page with ?props=trial. To use some for real, move them into a props: [...] list.
  propsTrial: [
    { name: 'crate', at: [-2.653, -2.657], scale: 0.871, yaw: 0, tilt: 0.4, replaces: 'crate and lantern', grade: [0.715, 0.98, 0.913] },
    { name: 'lantern', at: [-2.652, -2.83], y: 0.711, scale: 1.074, anchor: [-2.653, -2.657], yaw: 0.3, tilt: 0.4, lamp: 0, grade: [1.967, 2.0, 1.656] },
    { name: 'mooring-post', at: [-2.689, -3.277], scale: [0.678, 0.637, 0.678], yaw: 0.2, replaces: 'mooring post', grade: [0.772, 0.883, 0.883] },
    { name: 'rope-coil', at: [-1.98, -2.813], scale: 0.862, yaw: 3.0, tilt: 0.3, replaces: 'rope coil', grade: [1.785, 1.987, 2.0] },
    { name: 'barrel', at: [-4.322, -3.844], scale: 0.882, yaw: 0.4, tilt: 0.3, replaces: 'barrel', grade: [1.034, 1.204, 1.455] },
    { name: 'crate-braced', at: [6.502, -6.089], scale: 0.746, yaw: -0.15, replaces: 'crates by the stairs', grade: [0.761, 1.252, 1.252] },
    { name: 'crate-braced', at: [6.831, -5.847], y: 0.549, scale: 0.73, anchor: [6.502, -6.089], yaw: 0.1, grade: [1.043, 1.698, 1.552] },
    { name: 'crate', at: [7.037, -8.495], scale: 0.75, yaw: 0, replaces: 'lantern crate', grade: [0.685, 0.985, 0.775] },
    { name: 'lantern', at: [7.228, -8.59], y: 0.612, scale: 1.319, anchor: [7.037, -8.495], yaw: -0.3, lamp: 6, grade: [0.861, 0.763, 0.744] },
    { name: 'keg', at: [7.144, -8.108], scale: 0.959, yaw: 0, replaces: 'small barrel', grade: [0.562, 0.697, 0.597] },
    { name: 'bollard', at: [2.305, -3.229], scale: 0.448, yaw: -2.2, grade: [0.724, 0.921, 1.19] }
  ],

  // where the water may sparkle, and the wet stones
  water: [[560, 292, 1360, 405], [1540, 840, 1672, 941], [0, 405, 1672, 941]],

  // the lanterns that light the heroes: painting pixel, distance from the camera (m), colour, strength, reach (m)
  lamps: [
    { px: [160, 735], d: 2.7, color: '#ffb257', power: 2.0, r: 1.5, glow: 0.55 },
    { px: [178, 366], d: 6.4, color: '#ffb257', power: 1.1, r: 2.0, glow: 0.7 },
    { px: [450, 380], d: 6.9, color: '#ffc27a', power: 0.9, r: 3.0 },
    { px: [575, 330], d: 8.4, color: '#ffb257', power: 1.5, r: 2.4, glow: 0.8 },
    { px: [790, 352], d: 16, color: '#ffb257', power: 1.2, r: 2.5, glow: 1.0 },
    { px: [1226, 345], d: 16, color: '#ffb257', power: 1.2, r: 2.5, glow: 1.0 },
    { px: [1432, 425], d: 9.8, color: '#ffb257', power: 1.4, r: 2.2, glow: 0.7 },
    { px: [1580, 320], d: 11, color: '#ffc27a', power: 0.8, r: 4.0 }
  ],

  // where Pip starts, and which way he faces (radians; 0 faces the camera)
  start: { px: [830, 700], yaw: -0.5 },

  // the townsfolk. The words are placeholders (proposals) until Chris writes their lines.
  people: [
    { key: 'magpie', picture: 'magpie-clerk.webp', name: 'Magpie clerk', px: [420, 612], height: 1.55, foot: 0.54,
      lines: ['Charts, compasses, a spyglass or two. If it shows the way, I sell it.',
        'The Moon Faire came in on the evening tide, and half my maps went with the first crowd.',
        'Mind the telescope, little fox. I have only just pointed it at the moon.'] },
    { key: 'smith', picture: 'blacksmith.webp', name: 'Blacksmith', px: [1392, 566], height: 1.78, foot: 0.56,
      lines: ['Bring me two old blades and a little coin, and I will make you one better.',
        'I never mend a blade you already carry. Old into new, that is how my forge works.',
        'Can\'t hear my own hammer over the Faire drums tonight. Good for trade, though.'] }
  ],

  // the ways out. None of the rooms behind them exist yet.
  exits: [
    { px: [192, 646], r: 0.6, text: 'This way to the map shop (coming later)' },
    { px: [1515, 578], r: 0.6, text: 'This way up to the inn (coming later)' },
    { px: [1636, 648], r: 0.6, text: 'This way along the docks (coming later)' }
  ],

  // wisteria petals drift from the tree over the map shop
  petals: { px: [420, 70], d: 7, spread: [7, 5], count: 16 }
};
