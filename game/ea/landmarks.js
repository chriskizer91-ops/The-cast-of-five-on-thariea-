// The valley's landmarks: Moonstair (a tower with a spiral stair), the Windneedle (a spire you reach on the wind),
// updraft wells, the Drift (floating islands up to the Sky Garden), the Veilfall waterfall, and the Hidden Library,
// a crystal cave behind the falls. Each is modelled with the altar kit and hands simple collision shapes to Solids.
import * as THREE from 'three';
import { KIT, kitMaterials, pieceGeometry, pieceInstance, animateSpins } from './altars.js';
import { lathe, ell, tube, warp, V3 } from './kit.js';
import { U, GLSL, WL } from './world.js';
import { MOONSTAIR, NEEDLE, WELLS, DRIFT, FALLS, GROTTO, PLATEAU, ISLET, MESAS, ELDERHOLLOW, COTTAGE, WELLSTAIR, OBSERVATORY } from './layout.js';
import * as GEO from './geo.js';

const { block, rock, crescent, star5, wire, candle, glowcap, glowcapCluster, flower, fern, mossOn, hewn, polySlab, oathLamp, bough, runeRow, leavesAlong, vessel, board, TILE,
  stoneCol, mix, n3, fbm, sst, C, STONE, BASALT, MOSS, MOSS2, GOLD, IRON, MOON, WAX, CAP, WALNUT, LEAF } = KIT;
const TAU = Math.PI * 2, PI = Math.PI, { sin, cos, abs, hypot, atan2, min, max, floor } = Math;
const FIN = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const lerp = (a, b, t) => a + (b - a) * t;
const hash = (a, b) => { const s = sin(a * 127.1 + b * 311.7) * 43758.5453; return s - floor(s); };

// collision shapes are collected per landmark in its own space, then moved into the world
class Col {
  constructor() { this.list = []; }
  box(w, h, d, p, r = [0, 0, 0]) { const g = new THREE.BoxGeometry(w, h, d); g.applyMatrix4(new THREE.Matrix4().compose(V3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V3(1, 1, 1))); this.list.push(g); }
  cyl(r0, r1, h, p, seg = 20, open = false) { const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, open); g.translate(p[0], p[1] + h / 2, p[2]); this.list.push(g); }
  geo(g) { this.list.push(g); }
  into(solids, pos, rotY = 0) { const m = new THREE.Matrix4().compose(V3(...pos), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), rotY), V3(1, 1, 1)); for (const g of this.list) { const c = g.clone(); c.applyMatrix4(m); solids.add(c); } }
}

// ================================================================= Moonstair: a masonry tower with a stair wound round the outside
function moonstair(A, K, o) {
  const H = o.h, R0 = 3.9, R1 = 3.3, rr = y => R0 + (R1 - R0) * y / H, a0 = o.a0;
  // the Phone setting's tower (Chris's Pixel 7a, Nov 29: 34 frames a second on top, the tower alone 0.5 million triangles):
  // the same stones cut with fewer, larger facets. SEG is how finely each stone is diced (metres).
  const SEG = o.lite ? 0.3 : 0.08;
  // footing
  A.add(polySlab(6.6, 1.0, 8, 3, 0.02), stoneCol(STONE, 0.7, 1), 0, [0, 0.15, 0]);
  A.add(polySlab(5.2, 0.5, 8, 4, 0.02), stoneCol(STONE, 0.4, 2), 0, [0, 0.8, 0], [0, PI / 8, 0]);
  K.cyl(6.6, 6.6, 0.65, [0, 0, 0], 16);
  // the column: coursed masonry, crisp mortar lines, moss low down
  const CH = 0.62, prof = []; for (let y = 0; y < H; y += CH) { prof.push([rr(y) + 0.03, y], [rr(y + 0.05), y + 0.05], [rr(y + CH - 0.05), y + CH - 0.05], [rr(y + CH) + 0.03, y + CH]); }
  const col = lathe(prof.filter(p => p[1] <= H), o.lite ? 96 : 176);
  A.add(col, (v, n) => {
    const y = v.y, a = atan2(v.z, v.x), row = floor(y / CH), fy = y / CH - row, R = rr(y), u = a * R + (row % 2) * 0.6, c2 = floor(u / 1.2), fu = u / 1.2 - c2;
    if (fy < 0.06 || fy > 0.94 || fu < 0.035) return '#2a2636';
    const c = mix(STONE[0], STONE[1], 0.25 + 0.55 * hash(row, c2) + 0.25 * n3(v.x * 3, y * 3, v.z * 3));
    const m = sst(6, 0, y) * sst(-0.2, 0.4, n3(v.x * 0.8, y * 0.8, v.z * 0.8)) + 0.4 * sst(0.25, 0.6, n3(v.x * 0.5 + 4, y * 0.3, v.z * 0.5)) * sst(0.75, 0.2, fy);
    return m > 0.05 ? c.lerp(C(MOSS), min(0.8, m)) : c;
  });
  K.cyl(R0, R1, H, [0, 0, 0], 24, true);
  // a door at the foot
  { const dz = R0 + 0.02, a = a0 - 0.5, g = new THREE.Group(); void g;
    const s = new THREE.Shape(); s.moveTo(-0.7, 0); s.lineTo(0.7, 0); s.lineTo(0.7, 1.8); s.absarc(0, 1.8, 0.7, 0, PI, false); s.closePath();
    const door = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 16 }); door.deleteAttribute('uv');
    const yaw = -a + PI / 2;
    A.add(door, v => mix(WALNUT[0], WALNUT[1], 0.4 + 0.4 * sin(v.x * 30) + 0.2 * n3(v.x * 9, v.y * 2, 0)), 0, [cos(a) * dz, 0.9, sin(a) * dz], [0, yaw, 0]);
    A.add(new THREE.TorusGeometry(0.75, 0.07, 6, 24, PI), GOLD, 0.2, [cos(a) * (dz + 0.1), 2.7, sin(a) * (dz + 0.1)], [0, yaw, 0]);
    A.add(new THREE.TorusGeometry(0.07, 0.015, 5, 12), IRON, 0, [cos(a) * (dz + 0.16), 1.9, sin(a) * (dz + 0.16)], [0, yaw, 0]); }
  // the stair: wedge-ish dressed steps with corbels under them, a railing on posts, lanterns as it climbs
  const N = Math.round(H / 0.31), sweep = o.turns * TAU, rail = [], RAIL = 6.25;
  for (let k = 0; k < N; k++) {
    const a = a0 + (k + 0.5) / N * sweep, y = (k + 1) * H / N, mid = (rr(y) + RAIL + 0.1) / 2, len = RAIL + 0.2 - rr(y) + 0.1;
    const p = [cos(a) * mid, y - 0.13, sin(a) * mid], r = [0, -a, 0];
    A.add(hewn(len, 0.26, 1.18, { seed: 10 + k, chamfer: 0.06, rough: 0.012, seg: SEG }), stoneCol(STONE, 0.35, k), 0, p, r);
    K.box(len, 0.26, 1.25, p, r);
    if (k % 2 === 0) A.add(hewn(len * 0.55, 0.55, 0.5, { seed: 300 + k, chamfer: 0.08, seg: SEG }), stoneCol(STONE, 0.2, k + 9), 0, [cos(a) * (rr(y) + len * 0.3), y - 0.52, sin(a) * (rr(y) + len * 0.3)], r);
    rail.push(V3(cos(a) * RAIL, y + 0.95, sin(a) * RAIL));
    if (k % 3 === 0) { A.add(wire([V3(cos(a) * RAIL, y, sin(a) * RAIL), V3(cos(a) * RAIL, y + 0.98, sin(a) * RAIL)], 0.03, IRON, 0, 2, 6)); A.add(new THREE.SphereGeometry(0.05, 8, 6), GOLD, 0.25, [cos(a) * RAIL, y + 1.0, sin(a) * RAIL]); }
    if (k % 14 === 7) { // a lantern hung out from the railing
      const lx = cos(a) * (RAIL + 0.45), lz = sin(a) * (RAIL + 0.45);
      A.add(wire([V3(cos(a) * RAIL, y + 0.95, sin(a) * RAIL), V3(lx, y + 1.25, lz), V3(lx, y + 0.95, lz)], 0.018, IRON, 0, 8, 4));
      A.add(lathe([[0.001, 0], [0.09, 0], [0.11, 0.05], [0.1, 0.22], [0.06, 0.26], [0.001, 0.28]], 6), v => v.y > 0.03 && v.y < 0.2 ? ['#ffd8a0', -0.9] : IRON, 0, [lx, y + 0.6, lz]);
      A.flames.push(KIT.flameGeo(lx, y + 0.66, lz, 1.4));
    }
  }
  A.add(tube(rail, 0.035, N * 2, 6), v => mix(IRON, '#4a3a5a', 0.5), 0);
  for (let k = 0; k < N - 1; k += 1) { const a = rail[k], b = rail[k + 1], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, L = hypot(b.x - a.x, b.z - a.z); K.box(0.14, 1.0, L + 0.05, [mx, (a.y + b.y) / 2 - 0.45, mz], [0, atan2(b.x - a.x, b.z - a.z), 0]); }
  // the top: a broad platform, crenellated parapet (open where the stair arrives), a rune circle and a floating moon
  const arrive = a0 + sweep, g1 = arrive - 1.35, g2 = arrive + 0.06;   // the stairwell: where the stair comes up through the floor
  const ring = (r, h, seg) => new THREE.CylinderGeometry(r, r, h, seg, 2, false, PI / 2 - g1, TAU - (g2 - g1));
  A.add(ring(6.9, 0.6, 120), stoneCol(STONE, 0.3, 4), 0, [0, H - 0.3, 0]);
  A.add(new THREE.CylinderGeometry(R1 + 0.05, R1 + 0.05, 0.62, 64), stoneCol(STONE, 0.2, 6), 0, [0, H - 0.3, 0]);
  A.add(new THREE.CylinderGeometry(6.0, 6.0, 0.06, 96, 1, false, PI / 2 - g1 + 0.05, TAU - (g2 - g1) - 0.1), stoneCol(['#6a6484', '#b8b0d0'], 0.1, 5), 0, [0, H + 0.02, 0]);
  { const c = ring(6.9, 0.6, 30); c.translate(0, H - 0.3, 0); K.geo(c); K.cyl(R1 + 0.05, R1 + 0.05, 0.6, [0, H - 0.6, 0], 16); }
  for (let k = 0; k < 28; k++) {
    const a = k / 28 * TAU; let da = ((a - arrive) % TAU + TAU) % TAU; if (da > PI) da -= TAU; if (da > -1.5 && da < 0.35) continue;
    const h = k % 2 ? 0.75 : 1.15, p = [cos(a) * 6.5, H + h / 2, sin(a) * 6.5], r = [0, -a, 0];
    A.add(hewn(0.45, h, 1.25, { seed: 70 + k, chamfer: 0.06, seg: SEG }), stoneCol(STONE, 0.5, 70 + k), 0, p, r); K.box(0.5, h, 1.4, p, r);
  }
  for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; A.add(new THREE.BoxGeometry(0.05, 0.01, 0.42), '#d8c8ff', -1.4, [cos(a) * 3.2, H + 0.07, sin(a) * 3.2], [0, -a, 0]); }
  A.add(new THREE.TorusGeometry(3.35, 0.04, 6, 96).rotateX(PI / 2), '#d8c8ff', -1.2, [0, H + 0.08, 0]);
  A.add(new THREE.TorusGeometry(2.9, 0.025, 6, 96).rotateX(PI / 2), GOLD, -0.6, [0, H + 0.08, 0]);
  KIT.movingPart(A, [0, H + 6.5, 0], { axis: 'y', speed: 0.25 }, () => {
    A.add(crescent(1.0, 0.16, 0.05), MOON, -0.75, [0, H + 6.5, 0], [0, 0, 0.35]);
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; A.add(star5(0.14, 0.03), MOON, -0.8, [cos(a) * 2.0, H + 6.5 + sin(a * 2) * 0.4, sin(a) * 2.0], [0, -a, 0]); }
  });
}

// ================================================================= the Windneedle: a basalt spire with a violet vein, crowned with crystal
function needle(A, K, o) {
  const H = o.h, R = y => y < 9 ? 6.4 - 3.6 * sst(0, 9, y) : y < H - 6 ? 2.8 - 1.0 * sst(9, H - 10, y) : 1.8 + 3.0 * sst(H - 6, H - 0.4, y);
  const prof = []; for (let i = 0; i <= 170; i++) { const y = i / 170 * H; prof.push([R(y), y]); }
  const g = lathe(prof, 96);
  warp(g, v => { const a = atan2(v.z, v.x), k = 1 + 0.06 * sin(a * 7 + v.y * 0.25) + 0.05 * fbm(v.x * 0.6, v.y * 0.4, v.z * 0.6); v.x *= k; v.z *= k; });
  A.add(g, (v, n) => { const a = atan2(v.z, v.x), vein = abs(sin(a + v.y * 0.32)) > 0.985 || abs(sin(a * 2 - v.y * 0.21 + 1.3)) > 0.992; if (vein) return ['#c8a0ff', -1.5];
    return mix(BASALT[0], BASALT[1], 0.3 + 0.5 * fbm(v.x * 0.8, v.y * 0.5, v.z * 0.8)).lerp(C(MOSS), 0.6 * sst(4, 0, v.y) * sst(0.3, 0.8, n.y + 0.4)); });
  { const lo = []; for (let i = 0; i <= 16; i++) { const y = i / 16 * H; lo.push([R(y) * 1.02, y]); } K.geo(lathe(lo, 18)); }
  // buttresses
  for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + 0.3; A.add(rock(1.2, 4.5, 2.6, 20 + k, 2.4, 0.2, 14, 12, 0.5), stoneCol(BASALT, 0.7, k), 0, [cos(a) * 5.2, 2.6, sin(a) * 5.2], [0.35 * sin(a), -a, 0.35 * cos(a)]); K.box(1.8, 5, 3.4, [cos(a) * 5.2, 2.4, sin(a) * 5.2], [0, -a, 0]); }
  // the crown: a platform with crystals on its rim and a tall crystal at its heart
  A.add(polySlab(5.0, 0.7, 10, 9, 0.02), stoneCol(BASALT, 0.2, 9), 0, [0, H - 0.35, 0]);
  A.add(polySlab(4.2, 0.08, 10, 10, 0.01), stoneCol(['#4a4460', '#9088b0'], 0, 10), 0, [0, H + 0.03, 0]);
  K.cyl(5.0, 5.0, 0.7, [0, H - 0.7, 0], 20);
  for (let k = 0; k < 10; k++) { const a = k / 10 * TAU, h = 0.6 + (k % 3) * 0.35; const cg = new THREE.OctahedronGeometry(1, 0); A.add(cg, v => [mix('#5a3a9a', '#e0c8ff', 0.5 + v.y * 0.5), -1.1], 0, [cos(a) * 4.7, H + h * 0.5, sin(a) * 4.7], [0.2, a, 0.15], [0.16, h, 0.16]); }
  { const cg = new THREE.OctahedronGeometry(1, 1); A.add(cg, v => [mix('#4a2a8a', '#f0e0ff', 0.5 + v.y * 0.5), -1.6], 0, [0, H + 4.5, 0], [0, 0.4, 0], [0.75, 4.6, 0.75]); K.cyl(0.8, 0.5, 8.5, [0, H, 0], 10); }
  // three stone rings drifting round the shaft, slowly turning
  for (const [y, r, sp, t] of [[H * 0.32, 4.2, 0.18, 0.12], [H * 0.55, 3.6, -0.24, -0.1], [H * 0.78, 3.2, 0.3, 0.16]]) {
    KIT.movingPart(A, [0, y, 0], { axis: 'y', speed: sp }, () => {
      const tor = new THREE.TorusGeometry(r, 0.22, 10, 80); tor.rotateX(PI / 2 + t);
      A.add(tor, v => { const a = atan2(v.z, v.x); return abs(sin(a * 6)) > 0.97 ? ['#d8c8ff', -1.3] : mix(BASALT[0], BASALT[1], 0.5 + 0.4 * n3(v.x * 2, v.y * 2, v.z * 2)); }, 0, [0, y, 0]);
    });
  }
}

// ================================================================= an updraft well: a ring of stone, runes, and a column of wind
function well(A, K) {
  A.add(lathe([[1.55, 0], [2.35, 0], [2.4, 0.22], [2.2, 0.36], [1.7, 0.36], [1.5, 0.2]], 48), stoneCol(STONE, 0.6, 3), 0, [0, -0.05, 0]);
  A.add(new THREE.CircleGeometry(1.52, 48).rotateX(-PI / 2), v => { const r = hypot(v.x, v.z), a = atan2(v.z, v.x); return abs(sin(a * 8 + r * 4)) > 0.9 && r > 0.4 ? ['#c8e8ff', -1.4] : mix('#262236', '#3a3450', r / 1.5); }, 0, [0, 0.05, 0]);
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4; A.add(rock(0.22, 0.75, 0.16, 40 + k, 4.4, 0.18, 14, 12, 0.4), stoneCol(STONE, 0.6, k), 0, [cos(a) * 2.9, 0.6, sin(a) * 2.9], [0, -a, 0]);
    A.add(new THREE.BoxGeometry(0.03, 0.22, 0.01), '#c8e8ff', -1.4, [cos(a) * 3.08, 0.95, sin(a) * 3.08], [0, -a + PI / 2, 0]); }
  K.cyl(2.4, 2.4, 0.36, [0, -0.05, 0], 16);
}
const WIND = () => new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime, uH: { value: 40 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform float uTime, uH; varying vec2 vUv;
    void main(){ float y = vUv.y * uH; float s = pow(abs(sin((vUv.x * 5. + y * 0.09 - uTime * 0.9) * 3.14159)), 24.) + 0.6 * pow(abs(sin((vUv.x * 9. - y * 0.13 - uTime * 1.3) * 3.14159)), 40.);
      float f = smoothstep(0., 0.04, vUv.y) * (1. - smoothstep(0.6, 1., vUv.y)); float m = s * f * (0.55 + 0.45 * sin(y * 0.4 - uTime * 6.));
      gl_FragColor = vec4(vec3(0.62, 0.78, 1.0) * m * 0.75, 1.); ${FIN} }` });

// ================================================================= a floating island: rock beneath, a grassy dome on top
function island(A, K, o) {
  const R = o.r, depth = R * (o.garden ? 1.25 : 1.6), seed = o.seed, top = (x, z) => { const d = hypot(x, z) / R; return 0.55 * R / 9 * (1 - d * d) + 0.18 * fbm(x * 0.3 + seed, z * 0.3, 2); };
  // underside: a lumpy inverted cone with ledges
  const prof = [[0.001, -depth], [R * 0.18, -depth * 0.9], [R * 0.35, -depth * 0.72], [R * 0.55, -depth * 0.5], [R * 0.72, -depth * 0.3], [R * 0.88, -depth * 0.14], [R * 0.98, -0.5], [R * 1.02, -0.12]];
  const ug = lathe(prof, 64);
  warp(ug, v => { const k = 1 + 0.16 * fbm(v.x * 0.35 + seed, v.y * 0.35, v.z * 0.35) + 0.06 * n3(v.x * 1.4, v.y * 1.4, v.z * 1.4); v.x *= k; v.z *= k; v.y += 0.6 * fbm(v.x * 0.5, seed, v.z * 0.5) * sst(-0.4, -depth * 0.3, v.y); });
  A.add(ug, (v, n) => { const a = atan2(v.z, v.x); if (abs(sin(a * 5 + v.y * 0.7 + seed)) > 0.988 && v.y < -0.8) return ['#c8a8ff', -1.3];
    const c = mix('#5e5878', '#b8b0d0', 0.3 + 0.55 * fbm(v.x * 0.7 + seed, v.y * 0.7, v.z * 0.7)); return c.lerp(C(MOSS), 0.75 * sst(-1.8, -0.2, v.y)).lerp(C('#3a3450'), 0.35 * sst(-depth * 0.5, -depth, v.y)); });
  K.geo(lathe(prof.map(([r, y]) => [r * 0.95, y]), 14));
  // the grassy top
  const tg = new THREE.RingGeometry(0.001, R * 1.02, 72, 18); tg.rotateX(-PI / 2); tg.deleteAttribute('uv'); tg.deleteAttribute('normal');
  { const p = tg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, top(p.getX(i), p.getZ(i)) - 0.12 * sst(R * 0.9, R * 1.02, hypot(p.getX(i), p.getZ(i)))); }
  tg.computeVertexNormals(); A.add(tg, v => mix('#3a5a2a', '#6a8a3a', 0.5 + 0.5 * fbm(v.x * 0.4 + seed, 0, v.z * 0.4)).lerp(C('#5a4a78'), 0.3 * sst(0.3, 0.7, n3(v.x * 0.2, 3, v.z * 0.2))));
  { const lo = new THREE.RingGeometry(0.001, R * 1.0, 24, 5); lo.rotateX(-PI / 2); const p = lo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, top(p.getX(i), p.getZ(i))); K.geo(lo); }
  // grass blades, flowers, glowcaps, a few rocks at the rim, roots and crystals hanging below
  const Rn = A.R, nb = floor(R * R * (o.garden ? 16 : 22));
  for (let i = 0; i < nb; i++) {
    const a = Rn() * TAU, d = Math.sqrt(Rn()) * R * 0.97, x = cos(a) * d, z = sin(a) * d, y = top(x, z), h = 0.12 + Rn() * 0.28, w = 0.03 + Rn() * 0.03, an = Rn() * TAU, lx = cos(an) * w, lz = sin(an) * w, b = (Rn() - 0.5) * 0.1;
    const purple = Rn() < 0.2; A.soup.tri(V3(x - lx, y, z - lz), V3(x + lx, y, z + lz), V3(x + b, y + h, z + b * 0.6), purple ? '#b898e8' : mix('#4a8a2a', '#b6e06a', Rn()));
  }
  for (let k = 0; k < (o.garden ? 26 : 6); k++) { const a = Rn() * TAU, d = Math.sqrt(Rn()) * R * 0.85, x = cos(a) * d, z = sin(a) * d; flower(A, x, top(x, z), z, 0.1 + Rn() * 0.25, { s: 1.3, col: Rn() < 0.5 ? '#f3e2f4' : '#e2ccf2' }); }
  for (let k = 0; k < (o.garden ? 7 : 2); k++) { const a = Rn() * TAU, d = (0.35 + Rn() * 0.5) * R, x = cos(a) * d, z = sin(a) * d, big = Rn() < 0.4; glowcap(A, x, top(x, z) - 0.05, z, big ? 1.4 + Rn() * 1.2 : 0.4 + Rn() * 0.3, big ? 0.7 + Rn() * 0.5 : 0.22, [CAP.teal, CAP.violet, CAP.green, CAP.pink][k % 4], [(Rn() - 0.5) * 0.2, (Rn() - 0.5) * 0.2], { warts: big ? 12 : 5 }); }
  for (let k = 0; k < (o.garden ? 4 : 2); k++) { const a = Rn() * TAU, d = (0.3 + Rn() * 0.5) * R, x = cos(a) * d, z = sin(a) * d; fern(A, x, top(x, z), z, 0.9 + Rn() * 0.6); }
  for (let k = 0; k < floor(R * 1.4); k++) { const a = k / floor(R * 1.4) * TAU + Rn() * 0.3, x = cos(a) * R * 0.98, z = sin(a) * R * 0.98, s = 0.35 + Rn() * 0.5; A.add(rock(s, s * 0.6, s * 0.8, k + seed, 2.8, 0.2, 10, 8), stoneCol(STONE, 0.8, k), 0, [x, top(x, z) - 0.1, z], [0, a, 0]); }
  for (let k = 0; k < floor(R * 1.2); k++) { const a = Rn() * TAU, rr = R * (0.6 + Rn() * 0.35), x = cos(a) * rr, z = sin(a) * rr, y0 = -0.6 - Rn() * 1.5, L = 2 + Rn() * 5;
    A.add(tube([V3(x, y0, z), V3(x * 1.02, y0 - L * 0.5, z * 1.02 + 0.2), V3(x * 0.98 + 0.2, y0 - L, z * 0.98)], u => 0.06 * (1 - u * 0.8), 10, 5), v => mix('#2e3a2a', '#4a6a3a', 0.5 + 0.5 * n3(v.x * 4, v.y * 4, v.z * 4)), 0); }
  for (let k = 0; k < 3; k++) { const a = Rn() * TAU, rr = R * (0.2 + Rn() * 0.3), y = -depth * (0.4 + Rn() * 0.3); const cg = new THREE.OctahedronGeometry(1, 0); A.add(cg, v => [mix('#4a2a8a', '#e8d8ff', 0.5 - v.y * 0.5), -1.4], 0, [cos(a) * rr, y, sin(a) * rr], [PI, a, 0.2], [0.35, 1.6, 0.35]); }
  for (const [kind, tx, tz, ts, ry] of o.trees || []) { const t = o.treeGeo[kind].clone(); t.applyMatrix4(new THREE.Matrix4().compose(V3(tx, top(tx, tz) - 0.15, tz), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), ry), V3(ts, ts, ts))); A.thin.push(t); K.cyl(0.35 * ts, 0.3 * ts, 4 * ts, [tx, top(tx, tz), tz], 8); }
  if (o.garden) gardenMore(A, K, top, Rn);
  if (o.garden) { // the Sky Garden: a star pond, a ring of standing stones, a stream spilling off the edge
    A.galaxy(new THREE.CircleGeometry(3.2, 48).rotateX(-PI / 2).translate(0, top(0, 0) + 0.06, 0), [0, top(0, 0) + 0.06, 0], 3.2);
    A.add(lathe([[3.1, -0.05], [3.6, 0.1], [3.5, 0.25], [3.15, 0.15]], 64), stoneCol(STONE, 0.6, 2), 0, [0, top(0, 0) - 0.1, 0]);
    for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + 0.2, x = cos(a) * 9, z = sin(a) * 9, h = 1.6 + (k % 3) * 0.5; A.add(rock(0.45, h, 0.3, 60 + k, 4.4, 0.24, 18, 16, 0.42), stoneCol(STONE, 0.7, k), 0, [x, top(x, z) + h * 0.7, z], [0, -a, 0]);
      K.box(0.9, h * 1.6, 0.6, [x, top(x, z) + h * 0.7, z], [0, -a, 0]); const g0 = A.solid.length; runeRow(A, -0.05, 0.05, 0, 0, 1, 0.3, 41 + k); for (let i = g0; i < A.solid.length; i++) A.solid[i].applyMatrix4(new THREE.Matrix4().compose(V3(x - cos(a) * 0.31, top(x, z) + h * 1.15, z - sin(a) * 0.31), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), -a - PI / 2), V3(1, 1, 1))); }
  }
}

// the Sky Garden's furnishings: a moon pavilion, lantern posts, stepping stones, blossom shrubs, flower beds, benches and drifting lanterns
function gardenMore(A, K, top, Rn) {
  const pale = v => mix('#b8b0d8', '#f0ecff', 0.45 + 0.35 * n3(v.x * 3, v.y * 2, v.z * 3)), lantern = (x, y, z, s = 1) => {
    A.add(lathe([[0.001, 0], [0.13 * s, 0], [0.16 * s, 0.07 * s], [0.15 * s, 0.32 * s], [0.09 * s, 0.38 * s], [0.001, 0.4 * s]], 6), v => v.y > 0.05 * s && v.y < 0.3 * s ? ['#ffd8a0', -1.0] : IRON, 0, [x, y, z]); A.flames.push(KIT.flameGeo(x, y + 0.08 * s, z, 1.6 * s)); };
  // the moon pavilion: six pale columns on a dais under a gilded rib dome
  const px = -11.5, pz = 2.5, py = top(px, pz);
  A.add(polySlab(3.5, 0.45, 12, 3, 0.01), stoneCol(['#8a84a8', '#d8d0f0'], 0.15, 3), 0, [px, py + 0.08, pz]); K.cyl(3.5, 3.5, 0.3, [px, py, pz], 16);
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.26, x = px + cos(a) * 2.85, z = pz + sin(a) * 2.85;
    A.add(lathe([[0.24, 0], [0.24, 0.12], [0.17, 0.25], [0.14, 2.9], [0.2, 3.05], [0.26, 3.2]], 18), pale, 0, [x, py + 0.3, z]); K.cyl(0.22, 0.22, 3.3, [x, py + 0.3, z], 8);
    for (let i = 0; i < 3; i++) A.add(new THREE.TorusGeometry(0.15, 0.012, 4, 18).rotateX(PI / 2), GOLD, 0.3, [x, py + 0.9 + i * 0.9, z]); }
  A.add(new THREE.TorusGeometry(3.05, 0.13, 8, 72).rotateX(PI / 2), GOLD, 0.25, [px, py + 3.55, pz]);
  for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10 * PI / 2; pts.push(V3(px + cos(a) * 3.05 * cos(t), py + 3.55 + 2.3 * sin(t), pz + sin(a) * 3.05 * cos(t))); } A.add(tube(pts, 0.055, 26, 5), GOLD, 0.3); }
  A.add(crescent(0.55, 0.11, 0.04), MOON, -1.0, [px, py + 6.4, pz], [0, 0.5, 0.3]);
  A.add(wire([V3(px, py + 5.8, pz), V3(px, py + 3.9, pz)], 0.015, GOLD, 0.2, 2, 4)); lantern(px, py + 3.4, pz, 1.3);
  A.add(block(1.6, 0.42, 0.5, { bevel: 0.05, rough: 0.008, seed: 8, seg: 0.1 }), pale, 0, [px - 0.5, py + 0.5, pz - 1.3]);
  // lantern posts round the pond
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.5, x = cos(a) * 4.7, z = sin(a) * 4.7, y = top(x, z);
    A.add(tube([V3(x, y, z), V3(x, y + 2.2, z)], u => 0.06 * (1 - u * 0.3), 2, 6), IRON, 0); A.add(tube([V3(x, y + 2.1, z), V3(x + cos(a) * 0.45, y + 2.25, z + sin(a) * 0.45)], 0.025, 4, 4), IRON, 0);
    A.add(wire([V3(x + cos(a) * 0.45, y + 2.25, z + sin(a) * 0.45), V3(x + cos(a) * 0.45, y + 2.0, z + sin(a) * 0.45)], 0.012, IRON, 0, 2, 4)); lantern(x + cos(a) * 0.45, y + 1.6, z + sin(a) * 0.45, 1.0); K.cyl(0.08, 0.08, 2.2, [x, y, z], 6); }
  // stepping stones: pavilion to pond, and on toward the stream at the edge
  const path = (x0, z0, x1, z1, n) => { for (let k = 0; k <= n; k++) { const t = k / n, x = x0 + (x1 - x0) * t + (Rn() - 0.5) * 0.4, z = z0 + (z1 - z0) * t + (Rn() - 0.5) * 0.4; A.add(polySlab(0.42 + Rn() * 0.15, 0.1, 7, k, 0.06), stoneCol(['#7a7494', '#c8c0e0'], 0.25, k), 0, [x, top(x, z) + 0.03, z], [0, Rn() * 3, 0]); } };
  path(px + 3.6, pz - 0.3, -3.9, 0.2, 7); path(cos(0.9) * 3.9, sin(0.9) * 3.9, cos(0.9) * 19.5, sin(0.9) * 19.5, 14);
  // blossom shrubs
  for (let k = 0; k < 16; k++) { const a = Rn() * TAU, r = 6.5 + Rn() * 12, x = cos(a) * r, z = sin(a) * r, y = top(x, z), col = Rn() < 0.5 ? ['#7a3a8a', '#f0b0e8'] : ['#4a3a8a', '#c8b8ff'];
    if (hypot(x - px, z - pz) < 4.5) continue;
    for (let b = 0; b < 4; b++) { const s = 0.45 + Rn() * 0.35, g = ell(s, s * 0.8, s, 12, 8); warp(g, v => v.multiplyScalar(1 + 0.25 * fbm(v.x * 3 + k, v.y * 3, v.z * 3 + b)));
      A.add(g, v => { const c = mix('#2e4a2e', '#5a7a3a', 0.5 + 0.3 * n3(v.x * 4, v.y * 4, v.z * 4)); return n3(v.x * 9 + k, v.y * 9, v.z * 9) > 0.55 ? [mix(col[0], col[1], 0.6), -0.4] : c; }, 0, [x + (Rn() - 0.5) * 0.7, y + s * 0.6, z + (Rn() - 0.5) * 0.7]); } }
  // flower beds
  for (let c = 0; c < 14; c++) { const a = Rn() * TAU, r = 5 + Rn() * 14, cx = cos(a) * r, cz = sin(a) * r, col = ['#f3e2f4', '#e2ccf2', '#f2c6d8', '#f6e2a0', '#c8e8ff'][c % 5];
    for (let k = 0; k < 7; k++) { const x = cx + (Rn() - 0.5) * 1.6, z = cz + (Rn() - 0.5) * 1.6; flower(A, x, top(x, z), z, 0.12 + Rn() * 0.25, { s: 1.4, col }); } }
  // two benches facing the pond
  for (const a of [2.2, 4.0]) { const x = cos(a) * 6.2, z = sin(a) * 6.2, y = top(x, z); A.add(block(1.7, 0.12, 0.5, { bevel: 0.03, rough: 0.006, seed: a * 10, seg: 0.1 }), pale, 0, [x, y + 0.48, z], [0, -a + PI / 2, 0]);
    for (const sd of [-0.6, 0.6]) A.add(block(0.16, 0.45, 0.42, { bevel: 0.02, rough: 0.006, seed: a * 3 + sd, seg: 0.1 }), pale, 0, [x + cos(-a + PI / 2) * sd, y + 0.22, z - sin(-a + PI / 2) * sd], [0, -a + PI / 2, 0]); }
  // glowcap clusters, and lanterns drifting slowly round the whole garden
  for (let k = 0; k < 8; k++) { const a = Rn() * TAU, r = 6 + Rn() * 13, x = cos(a) * r, z = sin(a) * r; glowcapCluster(A, x, top(x, z), z, 5, 1.2, [CAP.teal, CAP.violet, CAP.pink, CAP.green][k % 4]); }
  const cy = top(0, 0) + 4;
  KIT.movingPart(A, [0, cy, 0], { axis: 'y', speed: 0.07 }, () => { for (let k = 0; k < 18; k++) { const a = k / 18 * TAU, r = 7 + (k % 3) * 4.5, y = cy - 1 + (k % 4) * 1.1;
    A.add(lathe([[0.001, -0.18], [0.14, -0.12], [0.18, 0], [0.14, 0.12], [0.001, 0.18]], 10), () => ['#ffcf8a', -1.5], 0, [cos(a) * r, y, sin(a) * r]); } });
}

// ================================================================= the Veilfall and the Hidden Library behind it (local: origin at the falls, y absolute)
const WATERFALL = () => new THREE.ShaderMaterial({
  uniforms: { ...U }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: GLSL + `varying vec2 vUv; varying vec3 vW;
    void main(){ float y = vUv.y; vec2 p = vec2(vUv.x * 18., y * 6. + uTime * 2.6); float s = vnoise(p) * 0.6 + vnoise(p * vec2(2.3, 1.7) + 4.) * 0.4;
      float streak = smoothstep(0.45, 0.85, vnoise(vec2(vUv.x * 40., y * 2. + uTime * 3.4)));
      float edge = smoothstep(0., 0.08, vUv.x) * smoothstep(1., 0.92, vUv.x); float foamT = smoothstep(0.9, 1., y), foamB = smoothstep(0.12, 0., y);
      vec3 c = mix(vec3(0.24, 0.42, 0.62), vec3(0.85, 0.92, 1.0), s * 0.55 + streak * 0.45 + foamT * 0.6 + foamB * 0.8);
      float a = edge * (0.55 + 0.35 * s + 0.3 * streak + foamB * 0.4);
      vec3 col = c * (hemi(vec3(0., 0., 1.)) * 2.6 + MOON * 0.9);
      gl_FragColor = vec4(fogIt(col, vW), clamp(a, 0., 0.92)); ${FIN} }` });
const MIST = () => new THREE.ShaderMaterial({
  uniforms: { ...U }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: GLSL + `varying vec2 vUv; varying vec3 vW;
    void main(){ float d = length(vUv - 0.5) * 2.; float n = vnoise(vUv * 4. + vec2(uTime * 0.25, -uTime * 0.6)) * 0.7 + vnoise(vUv * 9. - uTime * 0.4) * 0.3;
      float a = (1. - smoothstep(0.3, 1., d)) * n * 0.55; vec3 col = vec3(0.8, 0.86, 1.0) * (hemi(vec3(0.,1.,0.)) * 3. + MOON * 0.6);
      gl_FragColor = vec4(fogIt(col, vW), a); ${FIN} }` });

function library(A, K, o) {
  const { fx, fz, gx, gz, lidY, dx, dz } = o, floorY = GROTTO.floor;
  const back = atan2(-dz, -dx); // direction from the cave's middle to its back wall
  // the lid of rock over the cave: mossy on top, stalactites and crystals beneath, clipped straight above the falls
  { const RL = GROTTO.r + 9, seg = 96, rings = 22, pos = [], idx = [], ctop = [], under = [];
    const clip = (x, z) => { const t = (x - fx) * dx + (z - fz) * dz; return t > -0.6 ? [x - (t + 0.6) * dx, z - (t + 0.6) * dz] : [x, z]; };
    const build = (isTop) => { const g = new THREE.BufferGeometry(), P = [], I = [];
      for (let j = 0; j <= rings; j++) for (let i = 0; i < seg; i++) { const r = j / rings * RL, a = i / seg * TAU; let [x, z] = clip(gx + cos(a) * r, gz + sin(a) * r);
        const d = hypot(x - gx, z - gz) / RL, front = (x - fx) * dx + (z - fz) * dz;
        const gh = o.h(x, z), dc = hypot(x - gx, z - gz), out = sst(GROTTO.r + 4, GROTTO.r + 8, dc), cling = max(out, sst(lidY - 5, lidY - 1, gh));
        const topY = lerp(lidY + 0.6 + 0.5 * fbm(x * 0.15, 1, z * 0.15), gh + 0.3, cling);
        let y = isTop ? topY : lerp(lidY - 3.6 + 1.4 * fbm(x * 0.2, 2, z * 0.2) - 2.5 * sst(-4, -0.6, front), gh - 1.5, cling); if (!isTop) y = Math.min(y, topY - 0.6);
        P.push(x, y, z); }
      for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg, c = (j + 1) * seg + i, d = (j + 1) * seg + (i + 1) % seg; if (isTop) I.push(a, b, c, b, d, c); else I.push(a, c, b, b, c, d); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
    const topG = build(true), botG = build(false);
    A.add(topG, (v, n) => mix('#2a4224', '#4a6430', 0.5 + 0.5 * fbm(v.x * 0.3, 0, v.z * 0.3)).lerp(C(STONE[0]), 0.4 * sst(0.4, 0.9, n3(v.x * 0.2, 5, v.z * 0.2))));
    A.add(botG, v => mix('#1c1a28', '#3a3450', 0.4 + 0.5 * fbm(v.x * 0.4, v.y * 0.4, v.z * 0.4)));
    // the front lip, a thick arch of rock the falls pour over
    for (let k = -3; k <= 3; k++) { const x = fx - dx * 0.6 + (-dz) * k * 2.2, z = fz - dz * 0.6 + dx * k * 2.2; A.add(rock(1.6, 1.8, 1.4, 90 + k, 2.6, 0.24, 14, 10), stoneCol(STONE, 0.6, k), 0, [x, lidY - 1.2 + abs(k) * 0.2, z], [0, atan2(dx, dz), 0]); }
    const mk = (g) => { const c = g.clone(); const p = c.attributes.position; void p; return c; };
    K.geo(mk(topG)); K.geo(mk(botG));
    // stalactites and hanging crystals
    const Rn = A.R; for (let k = 0; k < 46; k++) { const a = Rn() * TAU, r = Math.sqrt(Rn()) * (GROTTO.r + 3), x = gx + cos(a) * r, z = gz + sin(a) * r; if ((x - fx) * dx + (z - fz) * dz > -2) continue;
      const L = 1 + Rn() * 4.5, cg = new THREE.ConeGeometry(0.25 + Rn() * 0.35, L, 7, 4); cg.rotateX(PI); const y = lidY - 3.4 - L / 2 + 0.6;
      if (k % 4 === 0) A.add(new THREE.OctahedronGeometry(1, 0), v => [mix('#3a6a9a', '#c8f0ff', 0.5 - v.y * 0.5), -1.6], 0, [x, y + L * 0.1, z], [PI, a, 0.1], [0.22, L * 0.45, 0.22]);
      else A.add(cg, v => mix('#2a2638', '#5a5470', 0.5 + 0.4 * fbm(v.x, v.y, v.z)), 0, [x, y, z]); }
    // glow-worms: tiny blue lights in the ceiling
    for (let k = 0; k < 340; k++) { const a = Rn() * TAU, r = Math.sqrt(Rn()) * (GROTTO.r + 5), x = gx + cos(a) * r, z = gz + sin(a) * r; if ((x - fx) * dx + (z - fz) * dz > -2) continue; A.add(new THREE.OctahedronGeometry(0.035, 0), '#9ad8ff', -2.2, [x, lidY - 3.8 - Rn() * 0.8, z]); }
  }
  // the library: tall shelves round the back of the cave, packed with books
  const Rn = A.R;
  for (let s = 0; s < 6; s++) {
    const a = back + (s - 2.5) * 0.32, R = GROTTO.r - 2.4, x = gx + cos(a) * R, z = gz + sin(a) * R, yaw = -a - PI / 2, W = 2.5, Hs = 4.2, D = 0.55;
    const M = new THREE.Matrix4().compose(V3(x, floorY - 0.05, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), yaw), V3(1, 1, 1));
    const g0 = A.solid.length, f0 = A.flames.length, s0 = A.smokes.length, wood = v => mix(WALNUT[0], WALNUT[2], 0.25 + 0.45 * n3(v.x * 30, v.y * 4, v.z * 30));
    for (const sx of [-1, 1]) A.add(block(0.12, Hs, D, { bevel: 0.015, rough: 0.004, seed: s * 3 + sx, seg: 0.1 }), wood, 0, [sx * (W / 2 - 0.06), Hs / 2, 0]);
    A.add(block(W, 0.1, D + 0.04, { bevel: 0.015, rough: 0.004, seed: s, seg: 0.1 }), wood, 0, [0, Hs - 0.05, 0]);
    A.add(new THREE.BoxGeometry(W - 0.2, Hs - 0.1, 0.04), '#1e1410', 0, [0, Hs / 2, -D / 2 + 0.02]);
    for (let L = 0; L < 6; L++) { const y = 0.12 + L * 0.7; A.add(new THREE.BoxGeometry(W - 0.22, 0.05, D - 0.06), wood, 0, [0, y, 0.02]);
      let bx = -W / 2 + 0.16; while (bx < W / 2 - 0.2) { const bw = 0.04 + Rn() * 0.05, bh = 0.34 + Rn() * 0.22, lean = Rn() < 0.06 ? 0.25 : 0; if (Rn() < 0.05) { bx += 0.15; continue; }
        const c = ['#4a1c30', '#1c2a4a', '#2a3a1c', '#5a3a1a', '#3a1c4a', '#6a5a3a', '#2a1c24'][floor(Rn() * 7)];
        A.add(new THREE.BoxGeometry(bw, bh, D * 0.75), v => abs(v.y) > bh / 2 - 0.02 ? GOLD : c, 0, [bx + bw / 2, y + 0.025 + bh / 2, 0.04], [0, 0, lean]); bx += bw + 0.004; } }
    if (s % 2 === 0) candle(A, (Rn() - 0.5) * 1.6, 0.12 + 5 * 0.7 + 0.03, 0.1, 0.16, 0.04, WAX.bone, { drips: 4 });
    for (let i = g0; i < A.solid.length; i++) A.solid[i].applyMatrix4(M);
    for (let i = f0; i < A.flames.length; i++) moveFx(A.flames[i], M);
    for (let i = s0; i < A.smokes.length; i++) moveFx(A.smokes[i], M);
    K.box(W, Hs, D, [x, floorY + Hs / 2, z], [0, yaw, 0]);
  }
  // a rolling ladder, the reading desk with an open book, candles, an oath lamp, a star globe
  { const a = back + 0.48, R = GROTTO.r - 3.4, x = gx + cos(a) * R, z = gz + sin(a) * R, yaw = -a - PI / 2;
    for (const sx of [-0.25, 0.25]) A.add(tube([V3(x + cos(yaw) * sx, floorY, z - sin(yaw) * sx), V3(x + cos(yaw) * sx + cos(a) * 0.9, floorY + 4.0, z - sin(yaw) * sx + sin(a) * 0.9)], 0.03, 2, 6), WALNUT[1], 0);
    for (let k = 1; k < 12; k++) { const t = k / 12; A.add(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), WALNUT[2], 0, [x + cos(a) * 0.9 * t, floorY + 4 * t, z + sin(a) * 0.9 * t], [0, -yaw, PI / 2]); } }
  { const a = back, R = GROTTO.r - 7.5, x = gx + cos(a) * R, z = gz + sin(a) * R, yaw = -a - PI / 2, dy = floorY;
    const M = new THREE.Matrix4().compose(V3(x, dy, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), yaw), V3(1, 1, 1));
    const g0 = A.solid.length, f0 = A.flames.length, s0 = A.smokes.length, wood = v => mix(WALNUT[0], WALNUT[2], 0.3 + 0.4 * n3(v.x * 25, v.y * 25, v.z * 6));
    A.add(block(1.9, 0.09, 0.95, { bevel: 0.02, rough: 0.005, seed: 3, seg: 0.08 }), wood, 0, [0, 0.86, 0]);
    for (const [lx, lz] of [[-0.85, -0.38], [0.85, -0.38], [-0.85, 0.38], [0.85, 0.38]]) A.add(lathe([[0.05, 0], [0.04, 0.2], [0.06, 0.4], [0.035, 0.6], [0.05, 0.82]], 10), wood, 0, [lx, 0, lz]);
    // the open book on a little lectern
    A.add(new THREE.BoxGeometry(0.62, 0.05, 0.42), WALNUT[0], 0, [0, 0.95, -0.05], [-0.25, 0, 0]);
    for (const sd of [-1, 1]) A.add(warp(new THREE.BoxGeometry(0.28, 0.025, 0.38, 6, 1, 2), v => { v.y += 0.04 * sin((v.x * sd + 0.14) / 0.28 * PI) ; }), v => mix('#d8ccb4', '#f6ecd8', 0.6), -0.15, [sd * 0.145, 1.0, -0.05], [-0.25, 0, sd * 0.06]);
    for (let k = 0; k < 6; k++) A.add(new THREE.BoxGeometry(0.2, 0.004, 0.012), '#3a2a4a', 0, [-0.15 + (k % 2) * 0.3, 1.025, -0.17 + floor(k / 2) * 0.07], [-0.25, 0, 0]);
    candle(A, -0.72, 0.9, 0.2, 0.28, 0.05, WAX.bone, { smoke: 1.6 }); candle(A, -0.58, 0.9, 0.3, 0.14, 0.045, WAX.lilac); candle(A, 0.75, 0.9, 0.25, 0.22, 0.05, WAX.bone);
    oathLamp(A, 0.62, 0.9, -0.28, 1.0);
    A.galaxy(new THREE.SphereGeometry(0.16, 24, 16).translate(0.35, 1.13, 0.28), [0.35, 1.13, 0.28], 0.16);
    A.add(new THREE.TorusGeometry(0.19, 0.008, 5, 40), GOLD, 0.3, [0.35, 1.13, 0.28], [0.4, 0, 0.3]);
    A.add(lathe([[0.001, 0], [0.06, 0], [0.04, 0.03], [0.02, 0.07], [0.04, 0.09]], 12), GOLD, 0.2, [0.35, 0.9, 0.28]);
    for (let i = g0; i < A.solid.length; i++) A.solid[i].applyMatrix4(M);
    for (let i = f0; i < A.flames.length; i++) moveFx(A.flames[i], M);
    for (let i = s0; i < A.smokes.length; i++) moveFx(A.smokes[i], M);
    for (let i = 0; i < A.gal.length; i++) if (!A.gal[i].userData.moved) { moveFx(A.gal[i], M, 'ctr'); A.gal[i].userData.moved = true; }
    K.box(1.9, 0.95, 0.95, [x, dy + 0.47, z], [0, yaw, 0]);
    // a reading chair of roots
    A.add(rock(0.45, 0.35, 0.4, 7, 2.2, 0.2), stoneCol(STONE, 0.9, 7), 0, [x + cos(a) * -1.1, dy + 0.3, z + sin(a) * -1.1]);
  }
  // crystal formations
  for (const [ang, rr, s, colr] of [[back + 1.5, 8, 2.2, '#8ad8ff'], [back - 1.45, 9, 2.6, '#b88cff'], [back + 0.9, 11.5, 1.4, '#ff9ad8'], [back - 0.8, 11.8, 1.6, '#8ad8ff'], [back + 2.3, 6, 1.2, '#b88cff']]) {
    const cx = gx + cos(ang) * rr, cz = gz + sin(ang) * rr;
    for (let k = 0; k < 9; k++) { const h = (0.5 + Rn() * 1.2) * s * (k ? 0.8 : 1.4), r = (0.08 + Rn() * 0.08) * s; const cg = new THREE.CylinderGeometry(r * 0.7, r, h, 6, 1); cg.translate(0, h / 2, 0); const tip = new THREE.ConeGeometry(r * 0.7, r * 2, 6).translate(0, h + r, 0);
      const pos = [cx + (Rn() - 0.5) * 0.9 * s * (k ? 1 : 0), floorY - 0.1, cz + (Rn() - 0.5) * 0.9 * s * (k ? 1 : 0)], rot = k ? [(Rn() - 0.5) * 0.9, Rn() * 3, (Rn() - 0.5) * 0.9] : [0, 0, 0];
      A.add(cg, v => [mix('#22183a', colr, sst(0, h, v.y)), -0.4 - 1.2 * sst(0, h, v.y)], 0, pos, rot); A.add(tip, mix(colr, '#ffffff', 0.4), -1.8, pos, rot); }
    K.cyl(0.6 * s, 0.4 * s, 1.5 * s, [cx, floorY, cz], 8);
  }
  // hanging lanterns on chains, glowcaps and moss on the floor
  for (let k = 0; k < 5; k++) { const a = back + (k - 2) * 0.55, r = GROTTO.r - 6 + (k % 2) * 2, x = gx + cos(a) * r, z = gz + sin(a) * r, y = floorY + 6 + (k % 3) * 1.5;
    A.add(wire([V3(x, lidY - 3.4, z), V3(x, y + 0.3, z)], 0.02, IRON, 0, 4, 4));
    A.add(lathe([[0.001, 0], [0.13, 0], [0.16, 0.07], [0.15, 0.32], [0.09, 0.38], [0.001, 0.4]], 6), v => v.y > 0.05 && v.y < 0.3 ? ['#ffd8a0', -1.0] : IRON, 0, [x, y - 0.1, z]);
    A.flames.push(KIT.flameGeo(x, y - 0.02, z, 1.8)); }
  for (let k = 0; k < 9; k++) { const a = Rn() * TAU, r = 3 + Rn() * (GROTTO.r - 4), x = gx + cos(a) * r, z = gz + sin(a) * r; if ((x - fx) * dx + (z - fz) * dz > -4) continue; glowcapCluster(A, x, floorY, z, 5, 1.2, k % 2 ? CAP.teal : CAP.violet); }
  // the falls sheet, a pool of foam and the mist (these use their own materials; built in build())
}
function moveFx(g, M, attr = 'base') { g.applyMatrix4(M); const b = g.attributes[attr]; if (!b) return; const v = new THREE.Vector3(); for (let i = 0; i < b.count; i++) { v.set(b.getX(i), b.getY(i), b.getZ(i)).applyMatrix4(M); b.setXYZ(i, v.x, v.y, v.z); } }

// ================================================================= the islet's stone ring and the mesas' lanterns
function isletRing(A) {
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.3, x = cos(a) * 7, z = sin(a) * 7, h = 1.1 + (k % 2) * 0.5; A.add(rock(0.35, h, 0.24, 50 + k, 4.4, 0.24, 18, 16, 0.42), stoneCol(STONE, 0.7, k), 0, [x, h * 0.7, z], [0, -a, 0]); }
  glowcap(A, 1.5, 0, -1.2, 1.6, 0.8, CAP.teal, [0.1, 0], { warts: 12 }); glowcapCluster(A, -2, 0, 1.4, 6, 1.4, CAP.violet);
  for (let k = 0; k < 14; k++) { const a = A.R() * TAU, d = 2 + A.R() * 6; flower(A, cos(a) * d, 0, sin(a) * d, 0.1 + A.R() * 0.2, { s: 1.3, col: A.R() < 0.5 ? '#f3e2f4' : '#e2ccf2' }); }
}
function beacon(A, K) {
  A.add(tube([V3(0, -0.3, 0), V3(0.05, 3, 0.02), V3(0, 6, 0)], u => 0.16 * (1 - u * 0.5), 12, 8), v => mix(IRON, '#4a3a5a', 0.5 + 0.4 * n3(v.x * 9, v.y, v.z * 9)), 0);
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU; A.add(wire([V3(0, 5.6, 0), V3(cos(a) * 0.7, 6.3, sin(a) * 0.7), V3(cos(a) * 0.4, 7.2, sin(a) * 0.4)], 0.03, GOLD, 0.2, 8, 4)); }
  A.galaxy(new THREE.SphereGeometry(0.55, 32, 20).translate(0, 6.6, 0), [0, 6.6, 0], 0.55);
  A.add(new THREE.TorusGeometry(0.75, 0.03, 6, 48), GOLD, -0.8, [0, 6.6, 0], [0.4, 0, 0.2]);
  A.add(polySlab(1.1, 0.4, 6, 2, 0.03), stoneCol(STONE, 0.6, 2), 0, [0, 0, 0]);
  K.cyl(0.2, 0.2, 6, [0, 0, 0], 8);
}


// ================================================================= second wave: Elderhollow, Thimble Cottage, Wellstair, Starfall Observatory
// remove the triangles inside an arched doorway (angle a0 ± half, below an arch of height h), from a non-indexed geometry
function cutArch(g, a0, half, h) {
  const n = g.index ? g.toNonIndexed() : g, p = n.attributes.position, keep = [];
  for (let i = 0; i < p.count; i += 3) {
    let cx = 0, cy = 0, cz = 0; for (let k = 0; k < 3; k++) { cx += p.getX(i + k) / 3; cy += p.getY(i + k) / 3; cz += p.getZ(i + k) / 3; }
    let da = atan2(cz, cx) - a0; da = ((da + PI) % TAU + TAU) % TAU - PI; const lim = h - 1.1 + 1.1 * cos(min(1, abs(da) / half) * PI / 2);
    if (abs(da) < half && cy < lim) continue; for (let k = 0; k < 3; k++) keep.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k));
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); o.computeVertexNormals(); return o;
}
// a ring of wall boxes (for collision), leaving a gap at angle gapA ± gapHalf below gapH
function wallRing(K, r, y0, y1, n, thick, gapA = null, gapHalf = 0, gapH = 0) {
  for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * TAU, w = TAU * r / n + 0.1; let da = a - (gapA ?? 0); da = ((da + PI) % TAU + TAU) % TAU - PI;
    const p = [cos(a) * r, 0, sin(a) * r], rot = [0, -a + PI / 2, 0];
    if (gapA !== null && abs(da) < gapHalf) { if (y1 > gapH) K.box(w, y1 - gapH, thick, [p[0], (gapH + y1) / 2, p[2]], rot); continue; }
    K.box(w, y1 - y0, thick, [p[0], (y0 + y1) / 2, p[2]], rot); }
}

function elderhollow(A, K, o) {
  const H = 34, door = o.door, ro = y => 4.9 + 2.6 * sst(3.5, 0, y) - 0.6 * sst(4, 30, y) + 0.5 * sst(30, 36, y), ri = y => ro(y) - 1.05 - 1.2 * sst(3, 0, y);
  const bark = (v, n) => { const a = atan2(v.z, v.x), ridge = 0.5 + 0.5 * sin(a * 13 + v.y * 0.21 + 2 * fbm(v.x * 0.4, v.y * 0.1, v.z * 0.4));
    return mix('#2a1e1a', '#6a5040', 0.25 + 0.5 * ridge * (0.6 + 0.4 * fbm(v.x * 2, v.y * 0.6, v.z * 2))).lerp(C(MOSS), 0.65 * sst(0.2, 0.9, n.y + 0.3) * sst(8, 0, v.y) + 0.35 * sst(0.55, 0.8, fbm(v.x * 0.5, v.y * 0.4, v.z * 0.5))); };
  // the outer bark, flaring into roots, with the doorway cut through it
  const op = []; for (let i = 0; i <= 90; i++) { const y = -0.6 + i / 90 * (H + 0.6); op.push([ro(y), y]); }
  let outer = lathe(op, 120); warp(outer, v => { const a = atan2(v.z, v.x), k = 1 + 0.07 * sin(a * 13 + v.y * 0.21) + 0.12 * sst(4, 0, v.y) * max(0, sin(a * 6 + 1.3)) + 0.04 * fbm(v.x * 0.5, v.y * 0.3, v.z * 0.5); v.x *= k; v.z *= k; });
  A.add(cutArch(outer, door, 0.36, 3.6), bark);
  // the inner wall, darker, with glow-worms; its faces turned inward
  const ip = []; for (let i = 0; i <= 80; i++) { const y = H - i / 80 * H; ip.push([ri(y), y]); }
  let inner = lathe(ip, 96); warp(inner, v => { const a = atan2(v.z, v.x), k = 1 + 0.05 * sin(a * 9 + v.y * 0.3); v.x *= k; v.z *= k; });
  A.add(cutArch(inner, door, 0.42, 3.6), v => n3(v.x * 9, v.y * 9, v.z * 9) > 0.82 ? ['#9ad8ff', -1.8] : mix('#1a1214', '#3a2a24', 0.4 + 0.4 * fbm(v.x * 1.3, v.y * 0.8, v.z * 1.3)));
  // the doorway's rim and a moss carpet inside
  { const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24, da = (t - 0.5) * 2 * 0.36, y = 3.6 - 1.1 + 1.1 * cos(min(1, abs(da) / 0.36) * PI / 2); const r = ro(min(y, 3)) - 0.55; pts.push(V3(cos(door + da) * r, i === 0 || i === 24 ? 0 : y, sin(door + da) * r)); }
    A.add(tube(pts, 0.42, 48, 8), bark); }
  A.add(new THREE.CircleGeometry(ri(0.5) - 0.2, 48).rotateX(-PI / 2), v => mix('#2a3a22', '#4a6a32', 0.5 + 0.5 * fbm(v.x * 2, 0, v.z * 2)), 0, [0, 0.04, 0]);
  wallRing(K, ro(12) - 0.5, -0.5, H, 28, 1.1, door, 0.36, 3.5);
  wallRing(K, ro(1.5) - 0.2, -0.5, 4, 28, 1.2, door, 0.36, 3.5);
  // shelf-fungus steps spiralling up the inside, glowing at the rims
  const N = 104, turns = 3.1, a0 = door + 0.9;
  for (let k = 0; k < N; k++) { const a = a0 + k / N * turns * TAU, y = 0.32 * (k + 1), r = ri(y) - 0.7, s = 0.85 + 0.15 * sin(k * 1.7);
    const fg = lathe([[0.001, -0.18], [0.7 * s, -0.12], [1.0 * s, -0.02], [1.02 * s, 0.04], [0.85 * s, 0.07], [0.001, 0.08]], 16, 0, PI);
    A.add(fg, v => { const rr = hypot(v.x, v.z) / s; return v.y < 0 ? ['#cfe8ff', -0.9 * sst(0.6, 1, rr)] : [mix('#8a6a5a', '#e8d0b0', 0.3 + 0.5 * sst(0.2, 1, rr)), rr > 0.9 ? -0.8 : 0]; }, 0, [cos(a) * (ri(y) - 0.05), y - 0.07, sin(a) * (ri(y) - 0.05)], [0, PI - a, 0], [1.4, 1, 0.75]);
    K.box(1.5, 0.22, 0.95, [cos(a) * r, y - 0.11, sin(a) * r], [0, -a, 0]); }
  // the crown: a deck of woven branches around the top, with a hatch where the steps arrive
  const top = H + 0.1, aTop = a0 + turns * TAU;
  { const ring = new THREE.CylinderGeometry(8.5, 8.0, 0.5, 72, 2, false, PI / 2 - (aTop - 0.15), TAU - 1.45); A.add(ring, v => mix('#3a2a1e', '#7a5a3a', 0.4 + 0.4 * sin(atan2(v.z, v.x) * 60) * 0.5 + 0.3 * n3(v.x * 3, 0, v.z * 3)), 0, [0, top - 0.25, 0]);
    const c = new THREE.CylinderGeometry(8.5, 8.5, 0.5, 30, 1, false, PI / 2 - (aTop - 0.15), TAU - 1.45); c.translate(0, top - 0.25, 0); K.geo(c);
    for (let k = 0; k < 40; k++) { const a = k / 40 * TAU; let da = ((a - aTop + 1.3) % TAU + TAU) % TAU; if (da < 1.45) continue; A.add(wire([V3(cos(a) * 8.2, top, sin(a) * 8.2), V3(cos(a) * 8.2, top + 1.0, sin(a) * 8.2)], 0.05, '#5a4030', 0, 2, 5)); }
    const rail = []; for (let k = 0; k <= 60; k++) { const a = aTop - 0.15 + 1.45 + k / 60 * (TAU - 1.45); rail.push(V3(cos(a) * 8.2, top + 1.0, sin(a) * 8.2)); } A.add(tube(rail, 0.06, 90, 6), '#5a4030', 0);
    for (let k = 0; k < 59; k++) { const a = rail[k], b = rail[k + 1]; K.box(0.15, 1.0, a.distanceTo(b) + 0.05, [(a.x + b.x) / 2, top + 0.5, (a.z + b.z) / 2], [0, atan2(b.x - a.x, b.z - a.z), 0]); } }
  // great boughs rising into a broad canopy, hung with lanterns and pale blossoms
  const Rn = A.R;
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + 0.2, L = 10 + Rn() * 6, rise = 7 + Rn() * 6;
    const pts = [V3(cos(a) * 3, H - 3, sin(a) * 3), V3(cos(a) * (5 + L * 0.3), H + rise * 0.5, sin(a) * (5 + L * 0.3)), V3(cos(a) * (6 + L * 0.7), H + rise, sin(a) * (6 + L * 0.7)), V3(cos(a + 0.2) * (6 + L), H + rise + 2, sin(a + 0.2) * (6 + L))];
    const g = bough(A, pts, u => 1.1 * (1 - u * 0.8), 70 + k, 40, 10, { pal: ['#2a1e1a', '#5a4434', '#7a6050'], moss: 0.4 });
    leavesAlong(A, g.userData.curve, 300, 0.55, ['#2e5a3a', '#7aa85a']); leavesAlong(A, g.userData.curve, 70, 0.4, ['#c890d8', '#f4d0f0']);
    if (k % 2 === 0) { const p = g.userData.curve.getPointAt(0.75); A.add(wire([p, V3(p.x, p.y - 2.2, p.z)], 0.02, IRON, 0, 2, 4)); A.add(lathe([[0.001, 0], [0.16, 0], [0.19, 0.08], [0.18, 0.36], [0.1, 0.44], [0.001, 0.46]], 6), v => v.y > 0.06 && v.y < 0.34 ? ['#ffd8a0', -1.0] : IRON, 0, [p.x, p.y - 2.65, p.z]); A.flames.push(KIT.flameGeo(p.x, p.y - 2.55, p.z, 2)); } }
  // leaf clusters to fill the crown
  for (let k = 0; k < 26; k++) { const a = Rn() * TAU, r = 5 + Rn() * 11, y = H + 6 + Rn() * 10 - r * 0.25; const g = ell(2.2 + Rn() * 1.6, 1.4 + Rn(), 2.2 + Rn() * 1.6, 14, 10); warp(g, v => { const k2 = 1 + 0.35 * fbm(v.x * 0.9 + k, v.y * 0.9, v.z * 0.9); v.multiplyScalar(k2); });
    A.add(g, v => mix('#24482e', '#6a9a4a', 0.3 + 0.5 * fbm(v.x * 0.7, v.y * 0.7, v.z * 0.7)).lerp(C('#d8a8e8'), 0.25 * sst(0.55, 0.8, n3(v.x * 1.5, v.y * 1.5, v.z * 1.5))), 0, [cos(a) * r, y, sin(a) * r]); }
  // roots across the ground, glowcaps and ferns about the foot
  for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + 0.35; let da = ((a - door + PI) % TAU + TAU) % TAU - PI; if (abs(da) < 0.5) continue;
    A.add(tube([V3(cos(a) * 5.5, 1.2, sin(a) * 5.5), V3(cos(a) * 8, 0.4, sin(a) * 8), V3(cos(a + 0.15) * 11, -0.2, sin(a + 0.15) * 11)], u => 0.9 * (1 - u * 0.7), 16, 8), bark); }
  for (let k = 0; k < 6; k++) { const a = door + (k - 2.5) * 0.5, r = 9 + Rn() * 3; glowcapCluster(A, cos(a) * r, 0, sin(a) * r, 5, 1.4, [CAP.teal, CAP.violet, CAP.pink][k % 3]); }
  for (let k = 0; k < 8; k++) { const a = Rn() * TAU, r = 10 + Rn() * 6; fern(A, cos(a) * r, 0, sin(a) * r, 1 + Rn() * 0.6); }
  for (let k = 0; k < 4; k++) { const a = door + (k - 1.5) * 0.4; candle(A, cos(a) * (ri(0.5) - 0.8), 0, sin(a) * (ri(0.5) - 0.8), 0.2 + 0.1 * k, 0.05, WAX.bone, { drips: 4 }); }
}

function cottage(A, K) {
  const W = 7.2, D = 5.6, Hw = 3.0, wood = v => mix(WALNUT[0], WALNUT[1], 0.3 + 0.4 * n3(v.x * 20, v.y * 3, v.z * 20)), Rn = A.R;
  // foundation, floor
  A.add(hewn(W + 0.8, 0.5, D + 0.8, { seed: 2, chamfer: 0.3, rough: 0.03 }), stoneCol(STONE, 0.7, 2), 0, [0, 0.1, 0]);
  A.add(new THREE.BoxGeometry(W - 0.3, 0.06, D - 0.3), v => mix('#4a3020', '#7a5a3a', 0.5 + 0.5 * sin(v.x * 14)), 0, [0, 0.38, 0]);
  K.box(W + 0.8, 0.4, D + 0.8, [0, 0.15, 0]);
  // walls: cream plaster between dark beams; a doorway in front, windows that glow
  const plaster = v => mix('#cbbfa8', '#efe4cc', 0.5 + 0.4 * fbm(v.x * 2, v.y * 2, v.z * 2)).lerp(C('#8a7a6a'), 0.3 * sst(1.2, 0.3, v.y));
  const wall = (len, cx, cz, ry, doorAt = null, windows = []) => {
    const s = new THREE.Shape(); s.moveTo(-len / 2, 0); s.lineTo(len / 2, 0); s.lineTo(len / 2, Hw); s.lineTo(-len / 2, Hw); s.closePath();
    if (doorAt !== null) { const h = new THREE.Path(); h.moveTo(doorAt - 0.6, 0.01); h.lineTo(doorAt + 0.6, 0.01); h.lineTo(doorAt + 0.6, 1.9); h.absarc(doorAt, 1.9, 0.6, 0, PI, false); h.closePath(); s.holes.push(h); }
    for (const wx of windows) { const h = new THREE.Path(); h.moveTo(wx - 0.45, 1.2); h.lineTo(wx + 0.45, 1.2); h.lineTo(wx + 0.45, 2.1); h.lineTo(wx - 0.45, 2.1); h.closePath(); s.holes.push(h); }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false, curveSegments: 12 }); g.translate(0, 0, -0.11); g.deleteAttribute('uv');
    A.add(g, plaster, 0, [cx, 0.4, cz], [0, ry, 0]);
    for (const bx of [-len / 2 + 0.1, len / 2 - 0.1, ...(len > 6 ? [-len / 6, len / 6] : [0])]) { if (doorAt !== null && abs(bx - doorAt) < 0.8) continue; A.add(new THREE.BoxGeometry(0.18, Hw, 0.26), wood, 0, [cx + cos(ry) * bx, 0.4 + Hw / 2, cz - sin(ry) * bx], [0, ry, 0]); }
    A.add(new THREE.BoxGeometry(len, 0.2, 0.28), wood, 0, [cx, 0.4 + Hw - 0.1, cz], [0, ry, 0]);
    for (const wx of windows) { A.add(new THREE.BoxGeometry(0.9, 0.9, 0.04), v => ['#ffcf8a', -1.1], 0, [cx + cos(ry) * wx, 0.4 + 1.65, cz - sin(ry) * wx], [0, ry, 0]);
      A.add(new THREE.BoxGeometry(0.06, 0.92, 0.1), wood, 0, [cx + cos(ry) * wx, 0.4 + 1.65, cz - sin(ry) * wx], [0, ry, 0]); A.add(new THREE.BoxGeometry(0.92, 0.06, 0.1), wood, 0, [cx + cos(ry) * wx, 0.4 + 1.65, cz - sin(ry) * wx], [0, ry, 0]);
      A.add(new THREE.BoxGeometry(1.1, 0.08, 0.3), wood, 0, [cx + cos(ry) * wx, 0.4 + 1.16, cz - sin(ry) * wx], [0, ry, 0]); }
    // collision: wall pieces either side of a doorway
    if (doorAt !== null) { for (const [a, b] of [[-len / 2, doorAt - 0.62], [doorAt + 0.62, len / 2]]) { const m = (a + b) / 2; K.box(b - a, Hw, 0.3, [cx + cos(ry) * m, 0.4 + Hw / 2, cz - sin(ry) * m], [0, ry, 0]); } K.box(1.3, Hw - 2.45, 0.3, [cx + cos(ry) * doorAt, 0.4 + 2.45 + (Hw - 2.45) / 2, cz - sin(ry) * doorAt], [0, ry, 0]); }
    else K.box(len, Hw, 0.3, [cx, 0.4 + Hw / 2, cz], [0, ry, 0]);
  };
  wall(W, 0, D / 2, 0, -1.2, [1.6]); wall(W, 0, -D / 2, 0, null, [-1.8, 1.8]); wall(D, W / 2, 0, PI / 2, null, [0]); wall(D, -W / 2, 0, PI / 2, null, []);
  // a steep crooked roof of mossy shingles, its ridge bending like a witch's hat at one end
  const RH = 3.4, ry0 = 0.4 + Hw;
  for (const sd of [-1, 1]) {
    const rows = 14; for (let r = 0; r < rows; r++) { const t = r / rows, y = ry0 - 0.15 + t * RH, z = sd * (D / 2 + 0.7) * (1 - t), tilt = atan2(RH, D / 2 + 0.7);
      for (let c = 0; c < 18; c++) { const x = -W / 2 - 0.6 + (c + (r % 2) * 0.5) * (W + 1.2) / 18; if (x > W / 2 + 0.6) continue; const sag = 0.18 * sin((x + W / 2) / W * PI) * (1 - t);
        A.add(new THREE.BoxGeometry((W + 1.2) / 18 * 0.96, 0.05, 0.5), v => mix('#3a2e44', '#6a5a7a', Rn()).lerp(C(MOSS), 0.45 * Rn() * Rn()), 0, [x, y - sag + 0.02 * Rn(), z], [sd * tilt, 0, (Rn() - 0.5) * 0.08]); } }
    const tilt = atan2(RH, D / 2 + 0.7), L = hypot(RH, D / 2 + 0.7); K.box(W + 1.2, 0.3, L, [0, ry0 + RH / 2, sd * (D / 2 + 0.7) / 2], [sd * tilt, 0, 0]);
  }
  A.add(tube([V3(-W / 2 - 0.6, ry0 + RH, 0), V3(0, ry0 + RH + 0.05, 0), V3(W / 2 + 0.3, ry0 + RH + 0.3, 0), V3(W / 2 + 0.9, ry0 + RH + 1.6, -0.2), V3(W / 2 + 0.6, ry0 + RH + 2.4, -0.7)], u => 0.16 * (1 - u * 0.75), 30, 8), '#3a2e44', 0);
  for (const sd of [-1, 1]) { const tri = new THREE.Shape(); tri.moveTo(-D / 2 - 0.1, 0); tri.lineTo(D / 2 + 0.1, 0); tri.lineTo(0, RH); tri.closePath(); const g = new THREE.ExtrudeGeometry(tri, { depth: 0.2, bevelEnabled: false }); g.deleteAttribute('uv'); A.add(g, plaster, 0, [sd * W / 2 - (sd > 0 ? 0.2 : 0), ry0, 0], [0, PI / 2, 0]); }
  // a leaning stone chimney with smoke
  A.add(hewn(0.9, 4.4, 0.9, { seed: 9, chamfer: 0.1, rough: 0.04 }), stoneCol(STONE, 0.5, 9), 0, [-W / 2 + 1.1, ry0 + 1.6, -0.9], [0.06, 0, -0.05]);
  for (let k = 0; k < 3; k++) A.smokes.push(KIT.smokeGeo(-W / 2 + 1.25 + (k - 1) * 0.12, ry0 + 3.9, -0.85, A.R, 5.5, 0.16));
  // inside: a cauldron over embers, a cot, shelves of bottles, a table with a journal
  vessel(A, -2.0, 0.42, -1.3, 1.3, 'pot');
  for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; A.add(rock(0.14, 0.1, 0.12, 80 + k, 2.4, 0.2), stoneCol(BASALT, 0.2, k), 0, [-2.0 + cos(a) * 0.55, 0.45, -1.3 + sin(a) * 0.55]); }
  A.add(block(1.9, 0.45, 0.95, { bevel: 0.05, rough: 0.01, seed: 4, seg: 0.1 }), v => mix('#6a4a6a', '#a888b0', 0.5), 0, [2.3, 0.65, -1.9]);
  A.add(block(1.0, 0.08, 1.8, { bevel: 0.02, rough: 0.004, seed: 5, seg: 0.1 }), wood, 0, [1.4, 1.2, 0.4]);
  for (const [lx, lz] of [[0.98, -0.4], [1.82, -0.4], [0.98, 1.2], [1.82, 1.2]]) A.add(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8), wood, 0, [lx, 0.8, lz]);
  candle(A, 1.25, 1.24, 0.0, 0.2, 0.045, WAX.bone, { drips: 4 }); A.add(new THREE.BoxGeometry(0.3, 0.05, 0.22), '#4a1c30', 0, [1.55, 1.27, 0.6], [0, 0.4, 0]);
  for (let s2 = 0; s2 < 3; s2++) { A.add(new THREE.BoxGeometry(2.0, 0.06, 0.3), wood, 0, [0.2, 1.3 + s2 * 0.55, -D / 2 + 0.32]); for (let k = 0; k < 7; k++) { const x = -0.65 + k * 0.28; A.add(lathe([[0.001, 0], [0.05, 0.004], [0.06, 0.06], [0.04, 0.12], [0.018, 0.15], [0.02, 0.19]], 10), v => [mix(['#ff8ad8', '#ffe08a', '#6ad8c8', '#a070ff'][(k + s2) % 4], '#ffffff', 0.15), -0.4], 0, [x, 1.33 + s2 * 0.55, -D / 2 + 0.3]); } }
  for (let k = 0; k < 6; k++) A.add(tube([V3(-1 + k * 0.35, ry0 - 0.05, 0.6), V3(-1 + k * 0.35, ry0 - 0.5, 0.62)], 0.05, 3, 5), k % 2 ? '#6a8a4a' : '#a07a4a', 0);
  // the garden: a crooked picket fence, pumpkins, herb beds, a lantern on a post, a broom by the door, stepping stones
  const fr = (x0, z0, x1, z1) => { const L = hypot(x1 - x0, z1 - z0), n = floor(L / 0.32); for (let k = 0; k <= n; k++) { const t = k / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; A.add(new THREE.BoxGeometry(0.09, 0.9 + 0.12 * sin(k * 2.3), 0.04), wood, 0, [x, 0.45, z], [0, atan2(x1 - x0, z1 - z0) + PI / 2, (Rn() - 0.5) * 0.12]); }
    for (const y of [0.3, 0.7]) A.add(new THREE.BoxGeometry(L, 0.06, 0.03), wood, 0, [(x0 + x1) / 2, y, (z0 + z1) / 2], [0, atan2(x1 - x0, z1 - z0) + PI / 2, 0]); K.box(L, 0.9, 0.15, [(x0 + x1) / 2, 0.45, (z0 + z1) / 2], [0, atan2(x1 - x0, z1 - z0) + PI / 2, 0]); };
  fr(-8, 9, -2.2, 9); fr(-0.2, 9, 8, 9); fr(-8, 9, -8, 4); fr(8, 9, 8, 4);
  for (let k = 0; k < 9; k++) { const x = -6.5 + (k % 3) * 1.1 + Rn() * 0.3, z = 5.4 + floor(k / 3) * 1.1, s = 0.22 + Rn() * 0.14;
    A.add(warp(ell(s, s * 0.78, s, 18, 10), v => { const a = atan2(v.z, v.x); const k2 = 1 + 0.08 * abs(sin(a * 5)); v.x *= k2; v.z *= k2; }), v => mix('#c0501a', '#ff9a3a', 0.4 + 0.4 * abs(sin(atan2(v.z, v.x) * 5))), 0, [x, s * 0.7, z]); A.add(new THREE.CylinderGeometry(0.02, 0.03, 0.12, 6), '#4a6a2a', 0, [x, s * 1.45, z]); }
  for (let k = 0; k < 10; k++) { const x = 3 + (k % 5) * 0.9, z = 5.2 + floor(k / 5) * 1.4; fern(A, x, 0, z, 0.5 + Rn() * 0.2); flower(A, x + 0.3, 0, z + 0.4, 0.15, { s: 1.2, col: Rn() < 0.5 ? '#f3e2f4' : '#c8a8f0' }); }
  A.add(tube([V3(-2.6, 0, 8.6), V3(-2.6, 2.2, 8.6)], 0.06, 2, 6), wood, 0); A.add(lathe([[0.001, 0], [0.13, 0], [0.16, 0.06], [0.15, 0.3], [0.08, 0.38], [0.001, 0.4]], 6), v => v.y > 0.05 && v.y < 0.28 ? ['#ffd8a0', -1.0] : IRON, 0, [-2.6, 2.2, 8.6]); A.flames.push(KIT.flameGeo(-2.6, 2.3, 8.6, 1.7));
  A.add(tube([V3(-0.4, 0.4, D / 2 + 0.35), V3(-0.1, 1.8, D / 2 + 0.3)], 0.025, 2, 6), wood, 0); A.add(warp(ell(0.16, 0.36, 0.08, 10, 8), v => { v.x *= 1 + 0.8 * sst(0.3, -0.3, v.y); }), '#b89a5a', 0, [-0.44, 0.38, D / 2 + 0.36], [0, 0, -0.2]);
  for (let k = 0; k < 6; k++) A.add(polySlab(0.42 + Rn() * 0.12, 0.08, 7, k, 0.05), stoneCol(STONE, 0.4, k), 0, [-1.2 + (Rn() - 0.5) * 0.3, 0.02, D / 2 + 1.0 + k * 0.85]);
}

function wellstair(A, K, o) {
  const R = 6, Dp = o.depth, wood = v => mix(WALNUT[0], WALNUT[1], 0.4 + 0.4 * n3(v.x * 20, v.y * 3, v.z * 20)), Rn = A.R, a0 = o.a0;
  // the shaft's masonry lining (faces turned inward), wet and mossy low down
  const prof = []; for (let y = 0.6; y > -Dp - 0.5; y -= 0.5) { prof.push([R, y], [R + 0.03, y - 0.05]); }
  const lin = lathe(prof, 120); A.add(lin, v => { const a = atan2(v.z, v.x), row = floor((v.y + 40) / 0.5), u = a * R + (row % 2) * 0.5, c2 = floor(u / 1.0), fu = u / 1.0 - c2, fy = (v.y + 40) / 0.5 - row;
    if (fy < 0.08 || fu < 0.04) return '#1e1a24'; return mix('#3e3a4c', '#7a7490', 0.3 + 0.5 * hash(row, c2)).lerp(C(MOSS), 0.6 * sst(-Dp + 4, -Dp, v.y) * sst(0.3, 0.7, n3(v.x, v.y, v.z))); });
  K.cyl(R + 0.4, R + 0.4, Dp + 1.6, [0, -Dp - 0.5, 0], 32, true);
  // the collar: flagstones round the mouth and a low wall with a gap where the stair begins
  A.add(new THREE.RingGeometry(R, R + 4.4, 64, 3).rotateX(-PI / 2), v => mix(STONE[0], STONE[1], 0.3 + 0.5 * hash(floor(atan2(v.z, v.x) * 8), floor(hypot(v.x, v.z) * 1.4))).lerp(C(MOSS), 0.3 * sst(0.4, 0.8, n3(v.x * 0.5, 0, v.z * 0.5))), 0, [0, 0.12, 0]);
  { const c = new THREE.RingGeometry(R, R + 4.4, 24, 1).rotateX(-PI / 2); c.translate(0, 0.12, 0); K.geo(c); }
  for (let k = 0; k < 30; k++) { const a = k / 30 * TAU; let da = ((a - a0 + PI) % TAU + TAU) % TAU - PI; if (abs(da) < 0.3) continue; const p = [cos(a) * (R + 0.45), 0.55, sin(a) * (R + 0.45)];
    A.add(hewn(0.85, 0.85, 1.3, { seed: k, chamfer: 0.08 }), stoneCol(STONE, 0.5, k), 0, p, [0, -a, 0]); K.box(0.9, 0.85, TAU * (R + 0.45) / 30 + 0.05, p, [0, -a + PI / 2 - PI / 2, 0]); }
  // the stair, winding down the wall
  const N = Math.round(Dp / 0.3), turns = 1.6;
  for (let k = 0; k < N; k++) { const a = a0 + (k + 0.5) / N * turns * TAU, y = -(k + 1) * Dp / N + 0.25, p = [cos(a) * (R - 0.85), y - 0.13, sin(a) * (R - 0.85)];
    A.add(hewn(1.75, 0.26, 1.15, { seed: 50 + k, chamfer: 0.05 }), stoneCol(STONE, 0.4, k), 0, p, [0, -a, 0]); K.box(1.75, 0.26, 1.22, p, [0, -a, 0]);
    if (k % 6 === 3) { A.add(lathe([[0.001, 0], [0.09, 0], [0.11, 0.05], [0.1, 0.2], [0.06, 0.24], [0.001, 0.26]], 6), v => v.y > 0.03 && v.y < 0.19 ? ['#ffd8a0', -1.0] : IRON, 0, [cos(a) * (R - 0.15), y + 1.1, sin(a) * (R - 0.15)]); A.flames.push(KIT.flameGeo(cos(a) * (R - 0.15), y + 1.17, sin(a) * (R - 0.15), 1.4)); } }
  // the floor: a mosaic of moon phases round a pool that holds a galaxy, with a pedestal and candles
  const fy = -Dp + 0.05;
  A.add(new THREE.CircleGeometry(R + 0.1, 96).rotateX(-PI / 2), v => { const r = hypot(v.x, v.z), a = atan2(v.z, v.x); if (r < 2.7) return '#20202e'; if (abs(r - 4.4) < 0.08 || abs(r - 2.9) < 0.06) return [GOLD, -0.6];
    return mix('#3a3650', '#8a84a8', 0.35 + 0.45 * hash(floor(a * 18), floor(r * 4))).lerp(C('#c8b8ff'), 0.35 * (abs(sin(a * 6)) > 0.96 ? 1 : 0)); }, 0, [0, fy, 0]);
  { const c = new THREE.CircleGeometry(R + 0.2, 24).rotateX(-PI / 2); c.translate(0, fy, 0); K.geo(c); }
  A.galaxy(new THREE.CircleGeometry(2.6, 64).rotateX(-PI / 2).translate(0, fy + 0.04, 0), [0, fy + 0.04, 0], 2.6);
  A.add(lathe([[2.6, -0.05], [2.85, 0.12], [2.75, 0.28], [2.6, 0.2]], 64), stoneCol(STONE, 0.3, 4), 0, [0, fy, 0]);
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + 0.2; candle(A, cos(a) * 3.6, fy, sin(a) * 3.6, 0.15 + (k % 3) * 0.1, 0.05, k % 2 ? WAX.lilac : WAX.bone, { drips: 4 }); }
  // overhead: a crossbeam with a chain and a bucket hanging down into the pool
  for (const sd of [-1, 1]) A.add(tube([V3(sd * (R + 1.0), 0, 0.3), V3(sd * (R + 1.0), 3.4, 0.3)], 0.13, 2, 8), wood, 0);
  A.add(tube([V3(-R - 1.3, 3.3, 0.3), V3(R + 1.3, 3.3, 0.3)], 0.12, 2, 8), wood, 0);
  A.add(wire([V3(0, 3.2, 0.3), V3(0, fy + 1.6, 0.3)], 0.025, IRON, 0, 2, 4));
  A.add(lathe([[0.001, 0], [0.3, 0], [0.36, 0.5], [0.34, 0.52], [0.28, 0.04], [0.001, 0.04]], 16), wood, 0, [0, fy + 1.05, 0.3]);
  for (let k = 0; k < 140; k++) { const a = Rn() * TAU, y = -Rn() * Dp; A.add(new THREE.OctahedronGeometry(0.03, 0), '#9ad8ff', -2.0, [cos(a) * (R - 0.04), y, sin(a) * (R - 0.04)]); }
  for (let k = 0; k < 5; k++) { const a = Rn() * TAU, r = 4.2 + Rn() * 1.5; glowcapCluster(A, cos(a) * r, fy, sin(a) * r, 4, 0.8, CAP.teal); }
}

function observatory(A, K) {
  const R = 7.5, Hw = 4.6, Rn = A.R;
  // floor of tiles with a zodiac ring
  A.add(new THREE.CircleGeometry(R + 0.4, 96).rotateX(-PI / 2), v => { const r = hypot(v.x, v.z), a = atan2(v.z, v.x); if (abs(r - 5.2) < 0.06 || abs(r - 3.0) < 0.05) return [GOLD, -0.4]; if (r > 3 && r < 5.2 && abs(sin(a * 6)) > 0.985) return [GOLD, -0.4];
    return mix('#4a4660', '#8a84a8', 0.3 + 0.4 * hash(floor(v.x / 0.8), floor(v.z / 0.8))).lerp(C(MOSS), 0.35 * sst(0.5, 0.8, n3(v.x * 0.4, 0, v.z * 0.4))); }, 0, [0, 0.06, 0]);
  { const c = new THREE.CircleGeometry(R + 0.4, 24).rotateX(-PI / 2); c.translate(0, 0.06, 0); K.geo(c); }
  // the round wall, broken in places, with tall arched windows
  for (let k = 0; k < 36; k++) { const a = k / 36 * TAU, broken = [5, 6, 7, 19, 20, 28].includes(k), h = broken ? 0.6 + Rn() * 1.6 : Hw, win = k % 6 === 2 && !broken, p = [cos(a) * R, h / 2, sin(a) * R];
    if (k === 33 || k === 34) continue; // the doorway
    if (win) { A.add(hewn(0.9, 1.0, 1.34, { seed: k, chamfer: 0.08 }), stoneCol(STONE, 0.4, k), 0, [p[0], 0.5, p[2]], [0, -a, 0]); A.add(hewn(0.9, 0.9, 1.34, { seed: k + 9, chamfer: 0.08 }), stoneCol(STONE, 0.4, k), 0, [p[0], Hw - 0.45, p[2]], [0, -a, 0]); K.box(0.9, Hw, 1.34, [p[0], Hw / 2, p[2]], [0, -a, 0]); continue; }
    A.add(hewn(0.9, h, 1.34, { seed: k, chamfer: 0.08, rough: 0.03 }), stoneCol(STONE, broken ? 0.8 : 0.45, k), 0, p, [0, -a, 0]); K.box(0.9, h, 1.34, p, [0, -a, 0]); }
  A.add(new THREE.TorusGeometry(R, 0.18, 6, 96, TAU * 0.62).rotateX(PI / 2), stoneCol(STONE, 0.3, 2), 0, [0, Hw + 0.1, 0], [0, 0.5, 0]);
  // the dome's broken ribs, a few green copper plates still clinging
  for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, broken = k % 4 === 1, n = broken ? 5 : 10, pts = []; for (let i = 0; i <= n; i++) { const t = i / 10 * PI / 2; pts.push(V3(cos(a) * R * cos(t), Hw + R * 0.85 * sin(t), sin(a) * R * cos(t))); }
    A.add(tube(pts, 0.13, n * 4, 6), v => mix('#5a4a3a', '#8a7a5a', 0.5), 0); }
  for (let k = 0; k < 5; k++) { const a = (k + 0.5) / 12 * TAU + 0.1, g = new THREE.SphereGeometry(R, 8, 6, a - 0.25, 0.5, 0.25 + k * 0.08, 0.45); A.addThin(g, v => mix('#3a7a6a', '#7ab8a0', 0.5 + 0.4 * n3(v.x, v.y, v.z)), 0, [0, Hw - 0.2, 0], [0, 0, 0], [1, 0.85, 1]); }
  // the great telescope on its fork, tilted at the sky
  const tel = [0, 0, 0];
  A.add(lathe([[0.001, 0], [1.4, 0], [1.3, 0.35], [0.7, 0.6], [0.55, 1.6], [0.7, 1.8], [0.001, 1.8]], 32), stoneCol(STONE, 0.2, 7), 0, [tel[0], 0.06, tel[2]]); K.cyl(1.4, 0.6, 1.8, [0, 0, 0], 12);
  for (const sd of [-1, 1]) A.add(block(0.18, 1.8, 0.5, { bevel: 0.03, rough: 0.004, seed: 2 + sd, seg: 0.08 }), '#a07a3a', 0.2, [sd * 0.75, 2.6, 0]);
  { const M = new THREE.Matrix4().compose(V3(0, 3.2, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.65, 0.4, 0, 'YXZ')), V3(1, 1, 1)), g0 = A.solid.length;
    A.add(lathe([[0.38, -3.2], [0.46, -3.0], [0.46, -1.0], [0.52, -0.95], [0.52, 1.5], [0.6, 1.6], [0.6, 4.6], [0.7, 4.7], [0.7, 5.2], [0.62, 5.25], [0.001, 5.0]], 40).rotateX(PI / 2), v => abs((v.z + 40) % 1.2 - 0.6) < 0.05 ? GOLD : mix('#8a5a24', '#e0b070', 0.5 + 0.3 * sin(atan2(v.y, v.x) * 2)), -0.1);
    for (const z of [-2.9, 1.55, 4.65]) A.add(new THREE.TorusGeometry(0.55, 0.06, 6, 40), GOLD, 0.3, [0, 0, z]);
    A.add(new THREE.CircleGeometry(0.6, 32), () => ['#a8d8ff', -1.4], 0, [0, 0, 5.21]); A.add(new THREE.CylinderGeometry(0.08, 0.06, 0.5, 10).rotateX(PI / 2), '#2a2a3a', 0, [0, 0, -3.4]);
    for (let i = g0; i < A.solid.length; i++) A.solid[i].applyMatrix4(M); }
  // charts, a small orrery, books and fallen stones
  for (const [a, k] of [[1.2, 0], [2.3, 1], [-2.6, 2]]) { const x = cos(a) * 5.5, z = sin(a) * 5.5; board(A, x, 0.06, z, 1.2, 1.2, 'oct', [TILE.pOrrery, TILE.pTree, TILE.pMoth][k], { rot: [0, -a - PI / 2, 0], frame: 0.03 }); A.add(tube([V3(x, 0, z), V3(x, 0.7, z)], 0.04, 2, 6), '#5a4a3a', 0); }
  for (let k = 0; k < 14; k++) { const a = Rn() * TAU, r = R + 1 + Rn() * 6; A.add(hewn(0.7 + Rn() * 0.5, 0.5 + Rn() * 0.4, 1.0 + Rn() * 0.4, { seed: 200 + k, chamfer: 0.08, rough: 0.04 }), stoneCol(STONE, 0.7, k), 0, [cos(a) * r, 0.2, sin(a) * r], [Rn() * 0.4, Rn() * 3, Rn() * 0.4]); }
  for (let k = 0; k < 3; k++) { const a = -0.8 + k * 0.4; vessel(A, cos(a) * 4, 0.06, sin(a) * 4, 0.7 + k * 0.15, k % 2 ? 'jar' : 'pot'); }
  for (let k = 0; k < 6; k++) { const a = Rn() * TAU, r = 2 + Rn() * 4; glowcapCluster(A, cos(a) * r, 0.06, sin(a) * r, 4, 0.9, [CAP.teal, CAP.violet][k % 2]); }
}

// ================================================================= putting them in the world
export class Landmarks {
  constructor(scene, world, solids) { this.scene = scene; this.world = world; this.solids = solids; this.M = kitMaterials({ value: 1 }); this.parts = []; this.spins = []; this.tris = 0; this.wells = []; this.marks = []; this.found = new Set(); }
  place(build, pos, rotY = 0, seed = 1, opts = {}) {
    const K = new Col(), G = pieceGeometry((A) => build(A, K, opts), seed), inst = pieceInstance(G, this.M);
    inst.grp.position.set(...pos); inst.grp.rotation.y = rotY; this.scene.add(inst.grp);
    for (const m of inst.grp.children) { m.castShadow = m.receiveShadow = false; }
    K.into(this.solids, pos, rotY); this.parts.push({ grp: inst.grp, x: pos[0], z: pos[2], r: opts.cull || 400 }); this.spins.push(...inst.spins); this.tris += G.tris; return inst;
  }
  async build(progress) {
    const W = this.world, h = (x, z) => W.h(x, z);
    await progress('Raising the Moonstair', 0.935);
    { const gy = h(MOONSTAIR.x, MOONSTAIR.z); this.place(moonstair, [MOONSTAIR.x, gy, MOONSTAIR.z], 0, 5, { h: MOONSTAIR.h, turns: MOONSTAIR.turns, a0: Math.atan2(-525 - MOONSTAIR.z, 0 - MOONSTAIR.x), lite: this.lite });
      this.marks.push({ x: MOONSTAIR.x, z: MOONSTAIR.z, name: MOONSTAIR.name }); this.tops = [{ x: MOONSTAIR.x, z: MOONSTAIR.z, y: gy + MOONSTAIR.h }]; }
    await progress('Raising the Windneedle', 0.94);
    { const gy = h(NEEDLE.x, NEEDLE.z); this.place(needle, [NEEDLE.x, gy, NEEDLE.z], 0, 9, { h: NEEDLE.h }); this.marks.push({ x: NEEDLE.x, z: NEEDLE.z, name: NEEDLE.name }); }
    await progress('Setting the wind wells', 0.945);
    const windMat = WIND();
    for (const w of WELLS) {
      const gy = h(w.x, w.z); this.place(well, [w.x, gy, w.z], 0, 3);
      const H = w.lift - gy, col = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, H, 32, 1, true).translate(0, H / 2, 0), windMat.clone()); col.material.uniforms.uTime = U.uTime; col.material.uniforms.uH.value = H;
      col.position.set(w.x, gy, w.z); col.frustumCulled = false; this.scene.add(col);
      this.wells.push({ x: w.x, z: w.z, y0: gy, top: w.lift, mesh: col });
    }
    await progress('Lifting the Drift', 0.95);
    const D = W.Q.detail, treeGeo = { oak: GEO.oakLODs(D, 31)[0].build(), birch: GEO.birchLODs(D, 47)[0].build() };
    DRIFT.forEach((d, i) => {
      const trees = d.garden ? [['birch', -12, 6, 0.75, 0.3], ['oak', 10, 10, 0.6, 1.2], ['birch', 13, -7, 0.65, 2.0], ['birch', -6, -14, 0.7, 4.1], ['oak', -15, -4, 0.55, 5.2]]
        : [[i % 2 ? 'oak' : 'birch', d.r * 0.3, -d.r * 0.25, 0.42 + (i % 3) * 0.06, i]];
      this.place(island, [d.x, d.y, d.z], i * 0.7, 20 + i, { r: d.r, garden: d.garden, seed: i * 13, trees, treeGeo }); if (d.name) this.marks.push({ x: d.x, z: d.z, name: d.name }); });
    // the garden's stream, spilling off its edge into mist
    { const g = DRIFT[DRIFT.length - 1], a = 0.9, ex = g.x + cos(a) * g.r, ez = g.z + sin(a) * g.r, H = 60;
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1.6, H, 2, 40).translate(0, -H / 2, 0), WATERFALL()); sheet.position.set(ex, g.y, ez); sheet.rotation.y = -a + PI / 2; sheet.frustumCulled = false; this.scene.add(sheet); }
    await progress('Pouring the Veilfall', 0.955);
    { const { x: fx, z: fz, dx, dz } = FALLS, lidY = PLATEAU.h;
      this.place(library, [0, 0, 0], 0, 31, { fx, fz, gx: GROTTO.x, gz: GROTTO.z, lidY, dx, dz, cull: 1e9, h });
      const H = lidY + 0.4 - WL, sheet = new THREE.PlaneGeometry(FALLS.width, H, 16, 60), p = sheet.attributes.position;
      for (let i = 0; i < p.count; i++) { const t = Math.min(1, Math.max(0, (H / 2 - p.getY(i)) / H)); p.setZ(i, 2.2 * Math.sqrt(t) - 0.4 * t + 0.15 * sin(p.getX(i) * 2 + t * 4)); }
      sheet.translate(0, -H / 2 + lidY + 0.4, 0);
      const fall = new THREE.Mesh(sheet, WATERFALL()); fall.position.set(fx + dx * 0.2, 0, fz + dz * 0.2); fall.rotation.y = atan2(dx, dz); fall.frustumCulled = false; this.scene.add(fall);
      const mm = MIST(); for (let k = 0; k < 5; k++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(14 + k * 2, 9 + k), mm); q.position.set(fx + dx * (2.5 + k * 0.8) + (-dz) * (k - 2) * 1.2, WL + 2.5 + k * 0.6, fz + dz * (2.5 + k * 0.8) + dx * (k - 2) * 1.2); q.rotation.y = atan2(dx, dz) + (k - 2) * 0.25; this.scene.add(q); }
      this.marks.push({ x: fx, z: fz, name: 'Veilfall' }); this.library = { x: GROTTO.x, z: GROTTO.z, r: GROTTO.r, name: GROTTO.name };
      // a warm light by the desk and a cool one among the crystals
      const back = atan2(-dz, -dx); for (const [r, colr, inten, dist] of [[GROTTO.r - 7.5, '#ffc08a', 6, 14], [4, '#8ad0ff', 4, 22]]) { const l = new THREE.PointLight(colr, inten, dist, 1.4); l.position.set(GROTTO.x + cos(back) * r, GROTTO.floor + 2.5, GROTTO.z + sin(back) * r); this.scene.add(l); }
    }
    await progress('Growing Elderhollow', 0.958);
    { const p = ELDERHOLLOW, gy = h(p.x, p.z); this.place(elderhollow, [p.x, gy, p.z], 0, 61, { door: atan2(-p.z, -p.x) }); this.marks.push({ x: p.x, z: p.z, name: p.name }); }
    { const p = COTTAGE, gy = h(p.x, p.z); this.place(cottage, [p.x, gy, p.z], -PI / 2, 62); this.marks.push({ x: p.x, z: p.z, name: p.name }); }
    { const p = WELLSTAIR, gy = h(p.x, p.z + WELLSTAIR.r + 8); this.place(wellstair, [p.x, gy, p.z], 0, 63, { depth: WELLSTAIR.depth, a0: atan2(-p.z, -p.x) }); this.marks.push({ x: p.x, z: p.z, name: p.name }); }
    { const p = OBSERVATORY, gy = h(p.x, p.z); this.place(observatory, [p.x, gy, p.z], 5.85 - PI, 64); this.marks.push({ x: p.x, z: p.z, name: p.name }); }
    await progress('Setting the stones on the islet', 0.96);
    this.place(isletRing, [ISLET.x, h(ISLET.x, ISLET.z), ISLET.z], 0, 44);
    { const m = MESAS[2]; this.place(beacon, [m.x, h(m.x, m.z), m.z], 0, 7); }
    for (const m of MESAS) this.marks.push({ x: m.x, z: m.z, name: m.name });
    this.marks.push({ x: ISLET.x, z: ISLET.z, name: 'Islet' });
  }
  // the first time she comes near a landmark, a line about it
  discover(player) {
    if (!this.lines) { const L = { Moonstair: 'Moonstair. Its stair winds up toward the moon.', Windneedle: 'The Windneedle. The wells at its foot can carry you to its crown.', 'Sky Garden': 'The Sky Garden: a quiet place above the valley.',
      Elderhollow: 'Elderhollow. Its hollow heart climbs to the canopy.', 'Thimble Cottage': 'Thimble Cottage. Someone left in a hurry.', Wellstair: 'The Wellstair winds down to a pool of stars.',
      'Starfall Observatory': 'Starfall Observatory. The telescope still points at something.', Veilfall: 'The Veilfall. Something glows behind the water.', Islet: 'A ring of stones on the Islet.', 'Lantern Mesa': 'Lantern Mesa. Its beacon can be seen from everywhere.' };
      this.lines = this.marks.filter(m => L[m.name]).map(m => ({ ...m, say: L[m.name], r: m.name === 'Sky Garden' ? 26 : 18 })); }
    for (const l of this.lines) if (!this.found.has(l.name) && hypot(player.x - l.x, player.z - l.z) < l.r && (l.name !== 'Sky Garden' || player.y > 80)) { this.found.add(l.name); return l.say; }
    return null;
  }
  // the wind: how hard a well pushes up at p (0 outside)
  updraft(p) {
    for (const w of this.wells) { const d = hypot(p.x - w.x, p.z - w.z); if (d < 2.1 && p.y < w.top && p.y > w.y0 - 1) return { k: 1 - sst(1.2, 2.1, d), top: w.top, x: w.x, z: w.z }; }
    return null;
  }
  update(dt, cam, player) {
    for (const p of this.parts) p.grp.visible = hypot(cam.x - p.x, cam.z - p.z) < p.r + 300;
    animateSpins(this.spins, dt, 1);
    if (this.library && !this.found.has('library') && hypot(player.x - this.library.x, player.z - this.library.z) < this.library.r - 1 && player.y < PLATEAU.h - 6) { this.found.add('library'); const vf = this.marks.find(m => m.name === 'Veilfall'); if (vf) vf.name = 'Veilfall · Hidden Library'; return 'library'; }
    return null;
  }
}
