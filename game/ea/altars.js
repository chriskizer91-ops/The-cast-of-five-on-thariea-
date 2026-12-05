// Witch altars of the Moonwood (v2), after Chris's painting: a horned skull with a glowing seven-point star,
// dripping candles trailing violet smoke, a vessel that holds a galaxy, roots, glowcaps, pale flowers, a crescent moon.
// Five altars, one shared skull (src/skull.js, baked from a 3.9-million-triangle source model), five different places:
//   moon     a dolmen table in a ring of rune stones, with a standing stone crescent and a galaxy jar
//   root     a mound cradled by great roots under a root arch hung with charms, with the painting's round pot
//   stump    a huge hollow stump whose hollow holds the galaxy, with shelf fungi, a spellbook and a splinter back
//   glowcap  a giant mushroom for a table under bigger mushrooms, with a three-legged cauldron and a fairy ring
//   thorn    a stepped cairn under an arch of briars, with banners, crystals and a hanging galaxy flask
// Cast at a dormant altar to kindle it: candles light, smoke rises, the star blazes, and it becomes a place
// that restores your light and where you wake if the curse overwhelms you.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V3, T, tube, lathe, ell, warp, tufts, seeded } from './kit.js';
import { U, ALTARS } from './world.js';
import { COL } from './magic.js';
import { skullGeometry, skullMaterial, SKULL_META } from './skull.js';
import { TILE, toTile, paintingsTexture } from './paintings.js';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, atan2, PI } = Math;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const CC = new Map(), C = h => { if (h.isColor) return h; let c = CC.get(h); if (!c) CC.set(h, c = new THREE.Color(h)); return c; };
const mix = (a, b, t) => C(a).clone().lerp(C(b), clamp(t));
// cheap 3D value noise, -1..1
function h3(x, y, z) { let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1440662683)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16; return (n >>> 0) / 4294967296; }
function n3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let fx = x - xi, fy = y - yi, fz = z - zi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h3(xi, yi, zi), h3(xi + 1, yi, zi), fx), L(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), fx), fy), L(L(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), fx), L(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), fx), fy), fz) * 2 - 1;
}
const fbm = (x, y, z) => n3(x, y, z) * 0.57 + n3(x * 2.1 + 5, y * 2.1 + 3, z * 2.1 + 9) * 0.29 + n3(x * 4.3 + 1, y * 4.3 + 7, z * 4.3 + 2) * 0.14;

// ---------------------------------------------------------------- painting and merging
// Colour a piece: col is a colour, or a function (position, normal) -> colour | [colour, glow].
// glow > 0 always glows; glow < 0 is "kindled glow": faint while the altar sleeps, bright once it is lit.
const _v = V3(), _n = V3();
function pt(g, col, glow = 0) {
  if (!g.attributes.normal) g.computeVertexNormals();
  const p = g.attributes.position, nr = g.attributes.normal, n = p.count, c = new Float32Array(n * 3), gl = new Float32Array(n);
  if (typeof col === 'function') {
    for (let i = 0; i < n; i++) { _v.fromBufferAttribute(p, i); _n.fromBufferAttribute(nr, i); let r = col(_v, _n, i), gw = glow; if (Array.isArray(r)) { gw = r[1]; r = r[0]; } r = C(r); c[i * 3] = r.r; c[i * 3 + 1] = r.g; c[i * 3 + 2] = r.b; gl[i] = gw; }
  } else { const r = C(col); for (let i = 0; i < n; i++) { c[i * 3] = r.r; c[i * 3 + 1] = r.g; c[i * 3 + 2] = r.b; gl[i] = glow; } }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('glow', new THREE.BufferAttribute(gl, 1));
  return g;
}
function fin(g) { // same attributes on every piece, indexed, so they can merge into one mesh
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'glow', 'base', 'ctr', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.index) { const n = g.attributes.position.count, ix = new Uint32Array(n); for (let i = 0; i < n; i++) ix[i] = i; g.setIndex(new THREE.BufferAttribute(ix, 1)); }
  g.morphAttributes = {}; return g;
}
function merged(list, keepUv = false) { if (!list.length) return null; for (const g of list) { fin(g); if (!keepUv) g.deleteAttribute('uv'); } const g = mergeGeometries(list, false); g.computeBoundingSphere(); return g; }
// loose triangles (petals, leaves, tassels): collected and turned into one piece
class Soup {
  constructor() { this.p = []; this.c = []; this.g = []; }
  tri(a, b, c, col, glow = 0) { const k = C(col); this.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); for (let i = 0; i < 3; i++) { this.c.push(k.r, k.g, k.b); this.g.push(glow); } }
  quad(a, b, c, d, col, glow = 0) { this.tri(a, b, c, col, glow); this.tri(a, c, d, col, glow); }
  geo() { if (!this.p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('glow', new THREE.Float32BufferAttribute(this.g, 1)); g.computeVertexNormals(); return g; }
}

// ---------------------------------------------------------------- colours, lifted from the painting
const STONE = ['#57526e', '#a39cbc'], BASALT = ['#383444', '#77708e'], MOSS = '#6a8c56', MOSS2 = '#98b46c';
const BARK = ['#4a3a42', '#9a828c'], HEART = ['#7a6274', '#b9a0b0'], GOLD = '#d2a955', IRON = '#1c1824', MOON = '#eef0dc';
const WAX = { lilac: ['#8f7cc0', '#e6dcf8'], bone: ['#b09c98', '#f2e8dc'], plum: ['#43285a', '#9470b4'], green: ['#84a684', '#e0f2d6'] };
const CAP = { green: '#a6f078', teal: '#66e8cf', pink: '#ff9ad8', violet: '#b98cff' };
const stoneCol = (pal = STONE, moss = 0.8, seed = 0) => (v, n) => {
  const c = mix(pal[0], pal[1], 0.5 + 0.7 * fbm(v.x * 1.7 + seed, v.y * 1.7, v.z * 1.7) + 0.12 * n.y);
  const m = sst(0.3, 0.85, n.y) * sst(-0.25, 0.3, fbm(v.x * 2.6 + 7 + seed, v.y * 2.6, v.z * 2.6)) * moss;
  return m > 0.01 ? c.lerp(mix(MOSS, MOSS2, 0.5 + 0.5 * n3(v.x * 9, v.y * 9, v.z * 9)), m) : c;
};
const barkCol = (seed = 0) => (v) => mix(BARK[0], BARK[1], 0.45 + 0.75 * fbm(v.x * 5 + seed, v.y * 1.6, v.z * 5) + 0.2 * n3(v.x * 23, v.y * 5, v.z * 23));

// ---------------------------------------------------------------- shapes
// a block of stone: box with rounded, chipped edges
function block(w, h, d, o = {}) {
  const b = min(o.bevel ?? 0.035, w / 2, h / 2, d / 2), s = o.seg ?? 0.085, r = o.rough ?? 0.022, sd = o.seed ?? 1;
  let g = new THREE.BoxGeometry(w, h, d, max(2, Math.round(w / s)), max(2, Math.round(h / s)), max(2, Math.round(d / s)));
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4);
  const X = w / 2 - b, Y = h / 2 - b, Z = d / 2 - b;
  return warp(g, v => {
    const qx = clamp(v.x, -X, X), qy = clamp(v.y, -Y, Y), qz = clamp(v.z, -Z, Z); let dx = v.x - qx, dy = v.y - qy, dz = v.z - qz; const l = hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    const k = b + r * (fbm(v.x * 1.9 + sd, v.y * 1.9, v.z * 1.9) * 1.1 - 1.5 * Math.pow(1 - abs(n3(v.x * 4.2 + sd, v.y * 4.2, v.z * 4.2)), 5) + 0.35 * n3(v.x * 13 + sd, v.y * 13, v.z * 13));
    v.set(qx + dx * k, qy + dy * k, qz + dz * k);
  });
}
// a boulder: a squared-off ball with lumps
function rock(rx, ry, rz, seed = 1, e = 2.8, rough = 0.16, sw = 16, sh = 11, taper = 0) {
  let g = new THREE.SphereGeometry(1, sw, sh); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4);
  return warp(g, v => {
    const k = Math.pow(Math.pow(abs(v.x), e) + Math.pow(abs(v.y), e) + Math.pow(abs(v.z), e), -1 / e), n = 1 + rough * (fbm(v.x * 1.6 + seed, v.y * 1.6 + seed * 0.7, v.z * 1.6) * 1.5 + 0.4 * n3(v.x * 5 + seed, v.y * 5, v.z * 5));
    const tp = 1 - taper * (v.y * k * 0.5 + 0.5); v.set(v.x * k * n * rx * tp, v.y * k * n * ry, v.z * k * n * rz * tp);
  });
}
// crescent moon, opening toward +x, lying in the xy plane
function crescent(R, depth = 0.08, bevel = 0.02) {
  const r2 = R * 0.83, dx = R * 0.42, x = (R * R - r2 * r2 + dx * dx) / (2 * dx), y = Math.sqrt(R * R - x * x), a1 = atan2(y, x), a2 = atan2(y, x - dx), s = new THREE.Shape();
  s.absarc(0, 0, R, a1, TAU - a1, false); s.absarc(dx, 0, r2, TAU - a2, a2, true);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 36 }).translate(-R * 0.18, 0, -depth / 2);
}
function star5(R, depth = 0.02, n = 5, inner = 0.42) {
  const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = i * PI / n, r = i % 2 ? R * inner : R; s[i ? 'lineTo' : 'moveTo'](sin(a) * r, cos(a) * r); } s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}
const wire = (pts, r, col, glow = 0, tub = 12, rad = 5) => pt(tube(pts, r, tub, rad), col, glow);

// ---------------------------------------------------------------- one altar being built
// Sections: each altar names its parts as it builds them (A.sec('candles') ...). The game builds everything;
// the Altar Workshop builds only the parts it asks for (A.only), so one altar's table or arch can be a piece on its own.
const BINS = ['solid', 'thin', 'flames', 'smokes', 'gal', 'emb', 'spin'];
class Build {
  constructor(seed, only = null) {
    this.R = seeded(seed); this.only = only; this.cur = 'table'; this.bins = {}; this.trash = {}; for (const k of BINS) { this.bins[k] = []; this.trash[k] = []; }
    this._soup = new Soup(); this._trashSoup = new Soup(); this._skull = null; this.top = 0.95; this.light = [0, 2, 1]; this.smokeN = 0;
  }
  sec(name) { this.cur = name; }
  get live() { return !this.only || this.only.has(this.cur); }
  get solid() { return (this.live ? this.bins : this.trash).solid; } get thin() { return (this.live ? this.bins : this.trash).thin; }
  get flames() { return (this.live ? this.bins : this.trash).flames; } get smokes() { return (this.live ? this.bins : this.trash).smokes; }
  get gal() { return (this.live ? this.bins : this.trash).gal; } get emb() { return (this.live ? this.bins : this.trash).emb; } get spin() { return (this.live ? this.bins : this.trash).spin; }
  get soup() { return this.live ? this._soup : this._trashSoup; }
  get skull() { return this._skull; } set skull(v) { if (this.live) this._skull = v; }
  add(g, col, glow = 0, p, r, s) { if (col != null) pt(g, col, glow); if (p || r || s) T(g, p || [0, 0, 0], r || [0, 0, 0], s || 1); this.solid.push(g); return g; }
  addThin(g, col, glow = 0, p, r, s) { if (col != null) pt(g, col, glow); if (p || r || s) T(g, p || [0, 0, 0], r || [0, 0, 0], s || 1); this.thin.push(g); return g; }
  // the galaxy: any shape, shaded as swirling stars around its own centre
  // a painted piece: uvs from its own outline (centred, aspect kept), moved into its tile of the painting atlas
  emblem(g, tile, p, r) {
    g.computeBoundingBox(); const b = g.boundingBox, pos = g.attributes.position, uv = new Float32Array(pos.count * 2), w = b.max.x - b.min.x || 1, h = b.max.y - b.min.y || 1, m = Math.max(w, h);
    for (let i = 0; i < pos.count; i++) { uv[i * 2] = 0.5 + (pos.getX(i) - (b.min.x + b.max.x) / 2) / m; uv[i * 2 + 1] = 0.5 + (pos.getY(i) - (b.min.y + b.max.y) / 2) / m; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); toTile(g, tile); if (!g.attributes.normal) g.computeVertexNormals();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (p || r) T(g, p || [0, 0, 0], r || [0, 0, 0]); this.emb.push(g); return g;
  }
  galaxy(g, c, rad) { const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([c[0], c[1], c[2], rad / 0.3], i * 4); g.setAttribute('ctr', new THREE.BufferAttribute(a, 4)); this.gal.push(g); return g; }
}

// --- the skull's pose: propped nose-down so the forehead and its star face whoever walks up
const SKULL_TILT = 0.72;
let SKB = null;
function skullBase() {
  if (SKB) return SKB; const p = skullGeometry().attributes.position, c = cos(SKULL_TILT), s = sin(SKULL_TILT); let minY = 1e9;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) * c - p.getZ(i) * s; if (y < minY) minY = y; }
  return (SKB = { minY });
}
function placeSkull(A, x, y, z, S = 1.2, yaw = 0) {
  const b = skullBase(), c = cos(SKULL_TILT), s = sin(SKULL_TILT), o = [x, y - b.minY * S - 0.012, z];
  // sk(): a point given in skull space -> altar space (for building whatever the skull rests on)
  const sk = (px, py, pz) => { const yy = (py * c - pz * s) * S, zz = (py * s + pz * c) * S, xx = px * S; return V3(o[0] + xx * cos(yaw) + zz * sin(yaw), o[1] + yy, o[2] - xx * sin(yaw) + zz * cos(yaw)); };
  A.skull = { pos: o, S, yaw, sk }; A.light = [x, o[1] + 0.25 * S, z + 1.25]; return sk;
}

// --- candles
function flameGeo(x, y, z, k) {
  const g = lathe([[0.0001, 0], [0.016, 0.012], [0.02, 0.03], [0.013, 0.058], [0.0001, 0.09]].map(([a, b]) => [a * k, b * k]), 12);
  g.translate(x, y, z);
  const n = g.attributes.position.count, base = new Float32Array(n * 4), ph = (x * 7.3 + z * 3.1 + y) % 10;
  for (let i = 0; i < n; i++) base.set([x, y, z, ph], i * 4);
  g.setAttribute('base', new THREE.BufferAttribute(base, 4)); return g;
}
function smokeGeo(x, y, z, R, H = 2.4, w = 0.058) {
  const pts = [], ph = R() * 6, k1 = 3.2 + R() * 2.2, amp = 0.2 + R() * 0.14;
  for (let k = 0; k <= 12; k++) { const t = k / 12, e = Math.pow(t, 0.75); pts.push(V3(x + (sin(t * k1 + ph) - sin(ph)) * amp * e + sin(t * 10 + ph) * 0.035 * e, y + t * H, z + (cos(t * k1 * 0.8 + ph) - cos(ph)) * amp * 0.7 * e)); }
  return tube(pts, u => 0.005 + w * Math.pow(sin(min(1, u * 1.08) * PI), 0.6) * (0.7 + 0.3 * sin(u * 17 + ph)), 56, 6);
}
// h: height, r: radius. o.smoke: this candle trails a plume when lit. Returns the flame's base point.
function candle(A, x, y, z, h, r, wax = WAX.lilac, o = {}) {
  const R = A.R, [c0, c1] = wax, ph = R() * 6;
  const body = lathe([[r * 1.04, 0], [r, h * 0.25], [r * 0.97, h - r * 0.55], [r * 0.9, h - r * 0.15], [r * 0.62, h - r * 0.22], [0.004, h - r * 0.45]], 14);
  warp(body, v => { if (v.y > h - r * 0.7) { const a = atan2(v.x, v.z); v.y += r * 0.2 * sin(a * 2 + ph) + r * 0.1 * sin(a * 5 + ph * 2); } });
  A.add(body, v => [mix(c0, c1, 0.15 + 0.85 * v.y / h), v.y > h - r * 1.6 ? -0.5 * sst(h - r * 1.6, h, v.y) : 0], 0, [x, y, z]);
  const nd = o.drips ?? (4 + Math.floor(R() * 4));
  for (let k = 0; k < nd; k++) {
    const a = R() * TAU, len = min(h * 0.95, 0.03 + R() * h * 0.8), dx = sin(a) * r * 0.97, dz = cos(a) * r * 0.97, rr = r * (0.13 + R() * 0.1);
    A.add(tube([V3(dx * 0.9, h - r * 0.25, dz * 0.9), V3(dx, h - r * 0.5 - len * 0.3, dz), V3(dx * 1.02, h - r * 0.5 - len, dz * 1.02)], u => rr * (0.7 + 1.0 * sst(0.55, 1, u) * (1 - sst(0.93, 1, u) * 0.5)), 7, 6), mix(c0, c1, 0.8), 0, [x, y, z]);
  }
  A.add(warp(ell(r * 1.75, r * 0.2, r * 1.6, 12, 6), v => { const a = atan2(v.x, v.z); const k = 1 + 0.22 * sin(a * 3 + ph) + 0.12 * sin(a * 7); v.x *= k; v.z *= k; }), mix(c0, c1, 0.55), 0, [x, y + 0.004, z]);
  A.add(new THREE.CylinderGeometry(0.003, 0.004, r * 0.7, 4), '#120a0e', 0, [x, y + h - r * 0.12, z]);
  const fy = y + h - r * 0.45 + r * 0.55;
  A.flames.push(flameGeo(x, fy, z, 1.7 + h * 1.4 + r * 6));
  if (o.smoke) { A.smokes.push(smokeGeo(x, fy + 0.1, z, R, o.smoke === true ? 2.4 : o.smoke)); }
  return [x, fy, z];
}

// --- plants
// glowcap mushroom. cr: cap radius, hh: height, lean: [x, z] offset of the cap
function glowcap(A, x, y, z, hh, cr, col = CAP.green, lean = [0, 0], o = {}) {
  const seg = o.seg ?? (cr > 0.3 ? 28 : cr > 0.1 ? 16 : 10), glow = o.glow ?? 1.1, sr = o.stem ?? cr * 0.2;
  A.add(tube([V3(x, y - 0.04, z), V3(x + lean[0] * 0.35, y + hh * 0.5, z + lean[1] * 0.35), V3(x + lean[0], y + hh - cr * 0.1, z + lean[1])], u => sr * (1.35 - 0.55 * u + 0.25 * sst(0.9, 1, u)), cr > 0.3 ? 16 : 6, cr > 0.3 ? 12 : 6),
    v => [mix('#b8ad9c', '#efe8d8', (v.y - y) / hh), 0.1], 0);
  // cap: underside (pale gills, brightest), rim, then the dome. o.flat: a broad table-top cap
  const f = o.flat ? 0.3 : 1, prof = [[cr * 0.16, cr * 0.02], [cr * 0.6, -cr * 0.03], [cr * 0.93, -cr * 0.02], [cr, cr * 0.05 * f], [cr * 0.97, cr * 0.17 * f], [cr * 0.8, cr * 0.36 * f], [cr * 0.5, cr * 0.52 * f], [cr * 0.2, cr * 0.6 * f], [0.001, cr * 0.62 * f]];
  const cap = lathe(prof, seg), cc = C(col), gl = mix(col, '#ffffff', 0.55);
  A.add(cap, (v) => {
    const r = hypot(v.x, v.z), a = atan2(v.x, v.z);
    if (v.y < cr * 0.045 * f && r < cr * 0.97) return [gl, glow * 1.5 * (0.55 + 0.45 * (Math.round(a / TAU * seg) % 2))]; // gills
    const k = 0.5 + 0.5 * n3(v.x * 3 / cr + x, v.y * 3 / cr, v.z * 3 / cr + z), streak = 0.5 + 0.5 * sin(a * 23 + 3 * k);
    return [mix(mix(cc, '#2a3a4a', 0.28 * sst(cr * 0.3, cr, r) * streak + 0.12 * k), '#ffffff', 0.25 * sst(cr * 0.45, 0, r)), glow * (0.3 + 0.5 * sst(cr * 0.8, cr * 0.1, r)) * (o.flat ? 0.6 : 1)];
  }, 0, [x + lean[0], y + hh - cr * 0.1, z + lean[1]]);
  // pale warts on the bigger caps, as real little bumps
  if (o.warts) { const R = A.R, H = r => { for (let i = 3; i < prof.length - 1; i++) { const a = prof[i], b = prof[i + 1]; if (r <= a[0] && r >= b[0]) return b[1] + (a[1] - b[1]) * (r - b[0]) / (a[0] - b[0] || 1); } return prof[prof.length - 1][1]; };
    for (let k = 0; k < o.warts; k++) { const a = R() * TAU, r = cr * (0.2 + 0.72 * Math.sqrt(R())), w = cr * (0.035 + R() * 0.045); A.add(ell(w, w * 0.32, w * (0.8 + R() * 0.4), 8, 5), '#f4efdc', glow * 0.5, [x + lean[0] + sin(a) * r, y + hh - cr * 0.1 + H(r) - w * 0.08, z + lean[1] + cos(a) * r], [0, a, 0]); } }
  return [x + lean[0], y + hh - cr * 0.1 + cr * 0.62 * f, z + lean[1]];
}
function glowcapCluster(A, x, y, z, n, s = 1, col) {
  const R = A.R; for (let k = 0; k < n; k++) { const a = R() * TAU, d = R() * 0.22 * s; glowcap(A, x + cos(a) * d, y, z + sin(a) * d, (0.08 + R() * 0.2) * s, (0.035 + R() * 0.055) * s, col || (R() < 0.7 ? CAP.green : R() < 0.5 ? CAP.pink : CAP.teal), [(R() - 0.5) * 0.08 * s, (R() - 0.5) * 0.08 * s]); }
}
// pale five-petal flower on a leafy stem (o.rose: sits on a briar, no stem)
function flower(A, x, y, z, fh, o = {}) {
  const R = A.R, S = A.soup, s = o.s ?? 1, top = V3(x + (R() - 0.5) * 0.04, y + fh, z + (R() - 0.5) * 0.04), col = o.col || (R() < 0.5 ? '#f3e2f4' : '#e2ccf2'), tilt = o.tilt ?? 0.35;
  if (!o.rose) {
    const g = '#3f6e40', b = V3(x, y - 0.02, z), m = V3((x + top.x) / 2 + 0.01, y + fh * 0.5, (z + top.z) / 2), w = 0.006 * s;
    S.quad(V3(b.x - w, b.y, b.z), V3(b.x + w, b.y, b.z), V3(top.x + w, top.y, top.z), V3(top.x - w, top.y, top.z), g); S.quad(V3(b.x, b.y, b.z - w), V3(b.x, b.y, b.z + w), V3(top.x, top.y, top.z + w), V3(top.x, top.y, top.z - w), g);
    for (let l = 0; l < 2; l++) { const a = R() * TAU, L = 0.07 * s, e = V3(m.x + cos(a) * L, m.y + 0.02 + l * fh * 0.15, m.z + sin(a) * L), sx = -sin(a) * 0.018 * s, sz = cos(a) * 0.018 * s, mm = V3((m.x + e.x) / 2, m.y + l * fh * 0.15, (m.z + e.z) / 2); S.quad(V3(m.x, m.y + l * fh * 0.15 - 0.01, m.z), V3(mm.x + sx, mm.y, mm.z + sz), e, V3(mm.x - sx, mm.y, mm.z - sz), R() < 0.5 ? '#4c8548' : '#5d7a4c'); }
  }
  const a0 = R() * TAU, pl = 0.042 * s, pw = 0.02 * s;
  for (let p = 0; p < 5; p++) {
    const a = a0 + p / 5 * TAU, ca = cos(a), sa = sin(a), tip = V3(top.x + ca * pl, top.y + pl * tilt, top.z + sa * pl), mx = top.x + ca * pl * 0.55, mz = top.z + sa * pl * 0.55, my = top.y + pl * tilt * 0.3;
    S.quad(top, V3(mx + sa * pw, my, mz - ca * pw), tip, V3(mx - sa * pw, my, mz + ca * pw), col, 0.35);
  }
  A.add(new THREE.OctahedronGeometry(0.011 * s, 1), '#ffe08a', 1.0, [top.x, top.y + 0.006 * s, top.z]);
}
function fern(A, x, y, z, s = 1, col = '#3d6b45') {
  const R = A.R, S = A.soup, nf = 4 + Math.floor(R() * 3);
  for (let f = 0; f < nf; f++) {
    const a = R() * TAU, L = (0.35 + R() * 0.3) * s, ca = cos(a), sa = sin(a), n = 7; let prev = V3(x, y, z);
    for (let k = 1; k <= n; k++) {
      const t = k / n, p = V3(x + ca * L * t, y + L * 0.75 * sin(t * 2.2) * 0.6, z + sa * L * t), w = 0.09 * s * (1 - t * 0.85) * (0.6 + 0.4 * sin(t * PI));
      const c = mix(col, '#6f9a58', t * 0.7 + R() * 0.2);
      S.tri(prev, V3(p.x - sa * w, p.y - 0.01, p.z + ca * w), p, c); S.tri(prev, p, V3(p.x + sa * w, p.y - 0.01, p.z - ca * w), c); prev = p;
    }
  }
}
// scatter small plants on the ground around the altar. keep(x, z) = false where something stands
function meadow(A, rad0, rad1, n, keep, mixk = [0.45, 0.85]) {
  const R = A.R;
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, d = rad0 + (rad1 - rad0) * Math.sqrt(R()), x = cos(a) * d, z = sin(a) * d, k = R(); if (keep && !keep(x, z)) continue;
    if (k < mixk[0]) flower(A, x, 0, z, 0.1 + R() * 0.2, { s: 1 + R() * 0.5 });
    else if (k < mixk[1]) glowcapCluster(A, x, 0, z, 2 + Math.floor(R() * 4));
    else fern(A, x, 0, z, 0.8 + R() * 0.6);
  }
}
// a root or bough along points, with bark: ridges that twist along it, knots, and paler ridge tops.
// rad(u): radius along it. o.pal: [dark, light, ridge highlight]; o.ridges; o.twist
const WOOD = ['#3a2c34', '#86707a', '#bcaab2'];
function bough(A, pts, rad, seed = 1, tub = 40, radial = 8, o = {}) {
  const rf = typeof rad === 'function' ? rad : () => rad, g = tube(pts, 1, tub, radial), curve = g.userData.curve, p = g.attributes.position, c = V3(), v = V3();
  const pal = o.pal || WOOD, nr = o.ridges ?? (radial >= 10 ? 5 : radial >= 8 ? 4 : 3), tw = o.twist ?? 5, col = new Float32Array(p.count * 3), gl = new Float32Array(p.count);
  for (let i = 0; i <= tub; i++) {
    const u = i / tub; curve.getPointAt(u, c); const r0 = rf(u), knot = 1 + 0.3 * Math.pow(max(0, n3(u * 9 + seed * 3.1, seed, 2)), 2) * 2 - 0.12 * max(0, n3(u * 6 + seed, 4, seed * 1.3));
    for (let j = 0; j <= radial; j++) {
      const id = i * (radial + 1) + j, th = (j % radial) / radial * TAU, rd = sin(th * nr + u * tw + seed) * 0.6 + 0.4 * sin(th * nr * 2 + u * tw * 1.7 + seed * 2);
      const r = r0 * knot * (1 + 0.2 * rd + 0.14 * n3(c.x * 7 + cos(th) * 2 + seed, c.y * 7, c.z * 7 + sin(th) * 2));
      v.fromBufferAttribute(p, id).sub(c).multiplyScalar(r).add(c); p.setXYZ(id, v.x, v.y, v.z);
      const k = mix(pal[0], pal[1], 0.35 + 0.4 * rd + 0.4 * n3(c.x * 4 + seed, c.y * 4 + th, c.z * 4)).lerp(C(pal[2]), sst(0.55, 1, rd) * 0.6).lerp(C(MOSS), o.moss ? o.moss * sst(0.1, 0.6, n3(c.x * 2 + 5, c.y * 2, c.z * 2 + seed)) * sst(-0.3, 0.6, -cos(th)) : 0);
      col[id * 3] = k.r; col[id * 3 + 1] = k.g; col[id * 3 + 2] = k.b;
    }
  }
  g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('glow', new THREE.BufferAttribute(gl, 1)); A.solid.push(g); return g;
}
function groundRoots(A, n, from, spread, thick, seed = 0) {
  const R = A.R;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + R() * 0.5, L = spread * (0.6 + R() * 0.6), p0 = from(a), pts = [p0], w = 0.25 + R() * 0.3;
    for (let k = 1; k <= 5; k++) { const t = k / 5, aa = a + sin(t * 4 + i) * w; pts.push(V3(p0.x + cos(aa) * L * t, p0.y * Math.pow(1 - t, 1.6) - t * 0.12 + 0.05 * sin(t * PI), p0.z + sin(aa) * L * t)); }
    bough(A, pts, u => thick * (1 - u * 0.85) * (1 + 0.14 * sin(u * 23 + i)), i + seed, 36, 8);
    if (R() < 0.6) { const m = new THREE.CatmullRomCurve3(pts).getPointAt(0.45); bough(A, [m, V3(m.x + (R() - 0.5) * 0.7, m.y * 0.4, m.z + (R() - 0.5) * 0.7), V3(m.x + (R() - 0.5) * 1.3, -0.1, m.z + (R() - 0.5) * 1.3)], u => thick * 0.45 * (1 - u * 0.8), i + 40, 14, 6); }
  }
}
function mossOn(A, src, n, len = 0.05, seed = 3) { A.solid.push(tufts(src.index ? src.toNonIndexed() : src, n, len, (p, r) => [r < 0.55 ? MOSS : r < 0.9 ? MOSS2 : '#7a5a8a', 0], (p, nn) => nn.clone().add(V3(0, 1, 0)), seed, 0.5)); }

// --- vessels
// round glass vessel full of stars. kind 'jar' (corked apothecary jar) or 'pot' (the painting's dark-rimmed pot)
function vessel(A, x, y, z, s, kind) {
  const P = (list) => list.map(([a, b]) => [a * s, b * s]);
  if (kind === 'jar') {
    A.galaxy(T(lathe(P([[0.001, 0.012], [0.13, 0.012], [0.2, 0.07], [0.245, 0.17], [0.25, 0.26], [0.215, 0.36], [0.15, 0.42], [0.118, 0.45], [0.112, 0.5]]), 40), [x, y, z]), [x, y + 0.24 * s, z], 0.25 * s);
    A.add(lathe(P([[0.001, 0], [0.14, 0], [0.145, 0.02], [0.13, 0.03]]), 28), IRON, 0, [x, y, z]);
    A.add(lathe(P([[0.108, 0.49], [0.135, 0.495], [0.14, 0.52], [0.125, 0.535], [0.1, 0.53]]), 28), '#2a2034', 0, [x, y, z]);
    A.add(lathe(P([[0.1, 0.52], [0.105, 0.6], [0.09, 0.615], [0.001, 0.62]]), 20), v => mix('#6a4a3c', '#b08a62', 0.5 + 0.5 * n3(v.x * 60, v.y * 60, v.z * 60)), 0, [x, y, z]);
    A.add(new THREE.TorusGeometry(0.13 * s, 0.009 * s, 6, 30), GOLD, 0.3, [x, y + 0.455 * s, z], [PI / 2, 0, 0]);
    // paper tag on a cord
    A.add(wire([V3(0.13 * s, 0.455 * s, 0), V3(0.2 * s, 0.4 * s, 0.05 * s), V3(0.22 * s, 0.3 * s, 0.06 * s)], 0.003, GOLD, 0.2, 6, 4), null, 0, [x, y, z]);
    A.addThin(new THREE.PlaneGeometry(0.07 * s, 0.1 * s), '#e8dcc8', 0.12, [x + 0.225 * s, y + 0.25 * s, z + 0.062 * s], [0, 0.5, 0.15]);
  } else if (kind === 'pot') {
    A.galaxy(T(lathe(P([[0.001, 0.02], [0.12, 0.02], [0.22, 0.08], [0.28, 0.2], [0.285, 0.3], [0.24, 0.4], [0.19, 0.44]]), 44), [x, y, z]), [x, y + 0.25 * s, z], 0.29 * s);
    A.add(lathe(P([[0.001, 0], [0.13, 0], [0.15, 0.02], [0.13, 0.045], [0.11, 0.04]]), 30), '#15101c', 0, [x, y, z]);
    // heavy dark lip with a look down into the dark inside
    A.add(lathe(P([[0.185, 0.425], [0.215, 0.43], [0.235, 0.46], [0.23, 0.5], [0.2, 0.515], [0.17, 0.5], [0.16, 0.44], [0.12, 0.4], [0.001, 0.39]]), 36), v => mix('#120c18', '#3a2e48', sst(0.4 * s, 0.52 * s, v.y)), 0, [x, y, z]);
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; A.add(new THREE.OctahedronGeometry(0.012 * s, 0), GOLD, -0.8, [x + cos(a) * 0.236 * s, y + 0.465 * s, z + sin(a) * 0.236 * s], [0, -a, 0], [0.5, 1.3, 0.8]); }
  }
}

// --- cloth
// a runner lying on a table and falling over its front edge. Returns the z of the hanging face.
function runner(A, o) {
  const { w, back, drop, x = 0, top, edge, cols = ['#3c1246', '#7a2c78'], trim = GOLD } = o, L = back + drop, nu = 26, nv = 54, g = new THREE.PlaneGeometry(w, L, nu, nv);
  const pos = g.attributes.position, c = new Float32Array(pos.count * 3), gl = new Float32Array(pos.count), cr = 0.035;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), t = L / 2 - pos.getY(i), e = abs(px) / (w / 2); let y, z;
    if (t < back - cr) { y = top + 0.008 + 0.004 * sin(px * 31 + t * 9); z = edge - back + t; }
    else if (t < back + cr) { const a = (t - back + cr) / (2 * cr) * PI / 2; y = top + 0.008 - cr + cos(a) * cr; z = edge - cr + sin(a) * cr + 0.012; }
    else { const h = t - back - cr; y = top + 0.008 - cr - h; z = edge + 0.012 + 0.016 * sin(px * 19 + 1) * sst(0, 0.5, h / drop) * sst(0.55, 1, e) + 0.006 * sin(px * 43) * sst(0.6, 1, h / drop); }
    // pointed hem
    if (t > L - 0.001) y -= 0.05 * abs(sin(px / w * PI * 5));
    pos.setXYZ(i, x + px, y, z);
    const border = e > 0.86 || (t > L - 0.09 && t < L - 0.05), k = border ? C(trim) : mix(cols[0], cols[1], 0.5 + 0.5 * sin(px * 26) * 0.6 + 0.25 * n3(px * 9, t * 9, 1));
    c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; gl[i] = border ? 0.22 : 0;
  }
  g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('glow', new THREE.BufferAttribute(gl, 1)); A.thin.push(g);
  // tassels
  for (let k = 0; k < 11; k++) { const px = x - w / 2 + w * (k + 0.5) / 11, y0 = top + 0.008 - drop - 0.05 * abs(sin((px - x) / w * PI * 5)); A.soup.tri(V3(px - 0.006, y0, edge + 0.014), V3(px + 0.006, y0, edge + 0.014), V3(px, y0 - 0.07, edge + 0.016), trim, 0.25); }
  return edge + 0.018;
}
// the phases of the moon in thread: n discs, new -> full -> new, on a vertical face at z
function moonPhases(A, x, y, z, r, gap, glow = -0.9) {
  for (let k = 0; k < 5; k++) {
    const cx = x + (k - 2) * gap, ph = [0.12, 0.5, 1, 0.5, 0.12][k], side = k < 2 ? 1 : -1;
    A.add(new THREE.TorusGeometry(r, r * 0.07, 4, 28), GOLD, 0.3, [cx, y, z]);
    if (k === 2) A.add(new THREE.CircleGeometry(r * 0.9, 24), MOON, glow, [cx, y, z + 0.001]);
    else { const g = crescent(r * 0.9, 0.002, 0.0005); A.add(g, MOON, glow, [cx, y, z + 0.001], [0, 0, side > 0 ? 0 : PI], [ph < 0.3 ? 0.8 : 1, 1, 1]); }
  }
}
// rune strokes along a line on a vertical face (kindled glow)
function runeRow(A, x0, x1, y, z, n, h = 0.1, seed = 1, ry = 0) {
  const R = seeded(seed + 7);
  for (let k = 0; k < n; k++) {
    const cx = x0 + (x1 - x0) * (k + 0.5) / n, strokes = 2 + Math.floor(R() * 2);
    A.add(new THREE.BoxGeometry(0.013, h, 0.008), '#d9a8ff', -1.6, [cx, y, z]);
    for (let s = 0; s < strokes; s++) { const yy = (R() - 0.5) * h * 0.8, sd = R() < 0.5 ? -1 : 1, an = (R() - 0.5) * 1.6; A.add(new THREE.BoxGeometry(h * 0.42, 0.012, 0.008), '#d9a8ff', -1.6, [cx + sd * h * 0.17 * cos(an), y + yy, z], [0, 0, an * sd]); }
  }
  void ry;
}

// ================================================================= the five altars
function altarMoon(A) {
  const R = A.R, top = A.top = 0.98;
  A.sec('table');
  // dolmen: a thick slab on three squat stones
  A.add(block(2.75, 0.24, 1.24, { bevel: 0.04, rough: 0.028, seed: 3, seg: 0.07 }), stoneCol(STONE, 0.9, 1), 0, [0, top - 0.12, 0]);
  const slabTop = new THREE.PlaneGeometry(2.6, 1.1, 12, 6).rotateX(-PI / 2).translate(0, top, 0);
  for (const [x, z, s] of [[-0.92, 0.05, 1], [0.92, 0.02, 1.05], [0, -0.3, 0.9]]) A.add(rock(0.36 * s, 0.46, 0.44 * s, 5 + x * 3, 4.5, 0.2, 18, 12, -0.15), stoneCol(STONE, 0.5, 4 + x), 0, [x, 0.4, z], [0, x, 0]);
  runeRow(A, -1.28, -0.52, top - 0.12, 0.632, 5, 0.11, 2); runeRow(A, 0.52, 1.28, top - 0.12, 0.632, 5, 0.11, 5);
  A.sec('skull');
  // skull, resting on a little cairn
  const sk = placeSkull(A, 0, top, -0.1, 1.6);
  { const p = sk(0, -0.11, -0.25); let y = top; for (let k = 0; k < 4; k++) { const hh = (p.y - top) / 4, w = 0.3 - k * 0.035; A.add(block(w * (1.1 + R() * 0.2), hh * 0.98, w * 0.8, { bevel: 0.035, rough: 0.02, seed: 9 + k, seg: 0.06 }), stoneCol(STONE, 0.3, k * 3), 0, [p.x + (R() - 0.5) * 0.03, y + hh / 2, p.z - 0.02 + (R() - 0.5) * 0.03], [0, R() * 0.5, 0]); y += hh; } }
  A.sec('runner');
  // runner with the moon's phases
  const fz = runner(A, { w: 0.92, back: 1.18, drop: 0.6, top, edge: 0.63 }); moonPhases(A, 0, top - 0.3, fz + 0.004, 0.066, 0.165);
  A.sec('candles');
  // candles: a tall group on the left as in the painting, one on the right
  for (const [x, z, h, r, sm] of [[-0.98, -0.02, 0.56, 0.07, 1], [-0.74, -0.3, 0.38, 0.06, 0], [-1.16, -0.28, 0.27, 0.052, 0], [-0.7, 0.28, 0.2, 0.048, 1], [-1.14, 0.3, 0.14, 0.042, 0], [1.18, 0.34, 0.22, 0.048, 0]]) candle(A, x, top, z, h, r, WAX.lilac, { smoke: sm ? 2.2 + h * 1.6 : 0 });
  A.sec('jar');
  // galaxy jar and a bowl of moonstones
  vessel(A, 0.86, top, -0.08, 1.12, 'jar');
  A.sec('moonbowl');
  A.add(lathe([[0.001, 0.012], [0.07, 0.012], [0.09, 0.02], [0.15, 0.07], [0.158, 0.085], [0.145, 0.083], [0.09, 0.04], [0.001, 0.032]], 24), v => mix('#6a6a80', '#c8c8d8', 0.5 + 0.5 * n3(v.x * 30, v.y * 30, v.z * 30)), 0, [0.66, top, 0.4]);
  for (let k = 0; k < 8; k++) { const a = k * 2.4, d = k ? 0.05 + (k % 3) * 0.022 : 0; A.add(ell(0.03, 0.024, 0.027, 8, 6), k % 3 ? MOON : '#cfc0ff', -1.2, [0.66 + cos(a) * d, top + 0.06 + (k % 2) * 0.012, 0.4 + sin(a) * d], [k, k * 2, 0]); }
  A.sec('crescent');
  // the standing stone crescent, behind and to the right like the moon in the painting
  A.add(crescent(0.82, 0.16, 0.035), v => [mix('#b9bbb0', MOON, 0.5 + 0.5 * fbm(v.x * 3, v.y * 3, v.z * 3)), -0.5], 0, [1.5, 1.72, -1.28], [0, -0.38, 0.9]);
  A.add(rock(0.34, 0.5, 0.3, 21, 3, 0.14), stoneCol(STONE, 0.6, 9), 0, [1.38, 0.42, -1.26]);
  A.sec('ring');
  // ring of rune stones, each with a low candle at its foot
  for (let k = 0; k < 7; k++) {
    const a = PI / 2 + (k + 1) / 8 * TAU, d = 3.3 + (R() - 0.5) * 0.3, x = cos(a) * d, z = sin(a) * d, h = 0.42 + R() * 0.36, ry = -a - PI / 2 + (R() - 0.5) * 0.3, rz = 0.17 + R() * 0.05;
    A.add(rock(0.27 + R() * 0.08, h, rz, 30 + k, 4.5, 0.24, 16, 14, 0.42), stoneCol(STONE, 0.7, k * 2), 0, [x, h * 0.72, z], [(R() - 0.5) * 0.14, ry, (R() - 0.5) * 0.14]);
    const m = new THREE.Matrix4().makeRotationY(ry); const g0 = A.solid.length; runeRow(A, -0.06, 0.06, 0, 0, 1, 0.2, 40 + k);
    for (let i = g0; i < A.solid.length; i++) A.solid[i].applyMatrix4(new THREE.Matrix4().makeTranslation(0, h * 0.95, rz + 0.012).premultiply(m)).translate(x, 0, z);
    const cx = x - cos(a) * 0.5, cz = z - sin(a) * 0.5; candle(A, cx, 0, cz, 0.12 + R() * 0.16, 0.045, WAX.lilac, { drips: 3, smoke: k % 3 === 1 ? 1.8 : 0 });
  }
  A.sec('table');
  mossOn(A, slabTop, 900, 0.045, 3);
  A.sec('meadow');
  meadow(A, 1.7, 3.7, 46, (x, z) => !(abs(x) < 1.6 && abs(z) < 0.9) && !(hypot(x - 1.4, z + 1.25) < 0.6));
}

function altarRoot(A) {
  const R = A.R, top = A.top = 0.84;
  A.sec('table');
  // a mossy mound, flat on top; moundY(r) gives its height so things can sit on it
  const prof = [[2.05, -0.08], [1.75, 0.05], [1.45, 0.28], [1.15, 0.56], [0.95, 0.74], [0.8, 0.82], [0.6, top], [0.3, top], [0.001, top]];
  const moundY = r => { for (let i = 0; i < prof.length - 1; i++) { const a = prof[i], b = prof[i + 1]; if (r <= a[0] && r >= b[0]) return b[1] + (a[1] - b[1]) * (r - b[0]) / (a[0] - b[0] || 1); } return r > 2 ? 0 : top; };
  const mound = lathe(prof, 56); warp(mound, v => { const r = hypot(v.x, v.z); if (r > 0.7) { const k = 1 + 0.07 * fbm(v.x * 1.5, v.y * 1.5, v.z * 1.5) + 0.04 * sin(atan2(v.x, v.z) * 7); v.x *= k; v.z *= k; } });
  A.add(mound, (v, n) => { const m = sst(-0.2, 0.3, fbm(v.x * 2.2, v.y * 2.2, v.z * 2.2)) * sst(0.2, 0.7, n.y); return mix(mix('#3e3440', '#6a5a66', 0.5 + 0.5 * n3(v.x * 6, v.y * 6, v.z * 6)), mix(MOSS, MOSS2, 0.5 + 0.5 * n3(v.x * 11, v.y * 11, v.z * 11)), m * 0.85); });
  mossOn(A, mound, 2600, 0.06, 5);
  // great roots gripping the mound: over its rim, down its flank and away into the ground
  for (let i = 0; i < 15; i++) {
    const a = i / 15 * TAU + (R() - 0.5) * 0.35, w = 0.35 + R() * 0.55, pts = [], L = 2.2 + R() * 1.5, r0 = 0.5 + R() * 0.14;
    for (let k = 0; k <= 8; k++) { const t = k / 8, r = r0 + (L - r0) * t, aa = a + (sin(t * 4 + i * 1.7) * w + 0.25 * sin(t * 9 + i)) * t; pts.push(V3(cos(aa) * r, moundY(r) + 0.04 + (0.06 + 0.1 * R()) * sin(t * PI) - (t > 0.7 ? (t - 0.7) * 0.8 : 0), sin(aa) * r)); }
    if (i % 3 === 0) { const m = pts[4], e = a + (R() - 0.5) * 1.6; bough(A, [m.clone(), V3(m.x + cos(e) * 0.5, m.y - 0.15, m.z + sin(e) * 0.5), V3(m.x + cos(e) * 1.1, -0.08, m.z + sin(e) * 1.1)], u => 0.04 * (1 - u * 0.75), i + 30, 16, 6); }
    const th = i % 2 ? 0.05 + R() * 0.03 : 0.085 + R() * 0.06; bough(A, pts, u => th * (1.15 - u * 0.9) * (1 + 0.13 * sin(u * 19 + i)), i, 44, 10, { moss: 0.7 });
  }
  // a woven rim around the cradle
  for (let s = 0; s < 3; s++) { const pts = []; for (let k = 0; k <= 18; k++) { const a = k / 18 * TAU; pts.push(V3(cos(a) * (0.66 + 0.035 * sin(a * 6 + s * 2.1)), top + 0.05 + 0.035 * cos(a * 6 + s * 2.1), sin(a) * (0.66 + 0.035 * sin(a * 6 + s * 2.1)))); } bough(A, pts, 0.04, 60 + s, 72, 6); }
  A.sec('arch');
  // the arch: two boughs rising behind and twisting together overhead
  for (const sd of [-1, 1]) {
    const pts = [V3(sd * 1.5, -0.1, -1.0), V3(sd * 1.75, 0.9, -1.05), V3(sd * 1.55, 2.0, -0.95), V3(sd * 0.95, 2.95, -0.75), V3(sd * 0.12, 3.42, -0.6), V3(-sd * 0.75, 3.5 + sd * 0.08, -0.5), V3(-sd * 1.3, 3.15, -0.42)];
    bough(A, pts, u => 0.17 * (1 - u * 0.8) * (1 + 0.1 * sin(u * 31)), 70 + sd, 80, 10);
    bough(A, [V3(sd * 1.72, 1.3, -1.03), V3(sd * 2.1, 1.8, -0.8), V3(sd * 2.2, 2.4, -0.5)], u => 0.05 * (1 - u * 0.8), 75 + sd, 14, 6);
    for (let k = 0; k < 16; k++) { const c = new THREE.CatmullRomCurve3(pts).getPointAt(0.25 + R() * 0.7); const a = R() * TAU, L = 0.12 + R() * 0.08, e = V3(c.x + cos(a) * L, c.y - L * 0.8, c.z + sin(a) * L), m = c.clone().lerp(e, 0.5); A.soup.quad(c, V3(m.x + 0.04, m.y, m.z + 0.03), e, V3(m.x - 0.04, m.y, m.z - 0.03), R() < 0.5 ? '#4c8548' : MOSS2); }
  }
  A.sec('skull');
  // skull in the cradle, its head in a fork of two roots
  const sk = placeSkull(A, 0, top, -0.06, 1.6);
  for (const sd of [-1, 1]) { const p = sk(sd * 0.11, -0.12, -0.28); bough(A, [V3(sd * 0.5, top - 0.1, -0.75), V3(sd * 0.3, p.y * 0.72, -0.66), V3(p.x, p.y - 0.03, p.z), V3(p.x + sd * 0.14, p.y + 0.2, p.z - 0.08)], u => 0.075 * (1 - u * 0.6), 80 + sd, 24, 8); }
  A.sec('pot');
  // the painting's pot, on a flat stone on the mound's shoulder
  A.add(block(0.62, 0.12, 0.56, { bevel: 0.05, seed: 4 }), stoneCol(STONE, 0.8, 2), 0, [0.98, moundY(1.1) + 0.16, 0.5], [0.04, 0.4, -0.05]);
  vessel(A, 0.98, moundY(1.1) + 0.215, 0.5, 1.05, 'pot');
  A.sec('candles');
  // candles on the cradle and on root knuckles down the mound
  for (const [x, z, h, r, sm] of [[-0.44, 0.1, 0.5, 0.062, 1], [-0.58, -0.22, 0.32, 0.055, 0], [-0.34, 0.42, 0.2, 0.048, 0], [0.5, 0.36, 0.16, 0.045, 0], [-1.05, 0.55, 0.3, 0.055, 1], [-1.4, -0.1, 0.2, 0.05, 0], [0.3, 1.25, 0.18, 0.05, 0], [1.5, -0.35, 0.26, 0.052, 1], [-0.6, 1.5, 0.14, 0.045, 0]]) {
    const r0 = hypot(x, z), y = r0 < 0.62 ? top : moundY(r0) + 0.02; if (r0 > 0.7) A.add(rock(0.1, 0.05, 0.1, 3 + x * 5, 2.6, 0.2, 10, 6), barkCol(x * 3), 0, [x, y, z]);
    candle(A, x, y + (r0 > 0.7 ? 0.03 : 0), z, h, r, WAX.bone, { smoke: sm ? 2.0 + h * 1.5 : 0 });
  }
  A.sec('nest');
  // a nest with three pale eggs
  { const x = -0.95, z = 1.0, y = moundY(hypot(x, z)) + 0.05; for (let s = 0; s < 5; s++) { const pts = []; for (let k = 0; k <= 12; k++) { const a = k / 12 * TAU + s; pts.push(V3(x + cos(a) * (0.17 + 0.02 * sin(a * 5 + s)), y + 0.02 + s * 0.016 + 0.012 * sin(a * 4 + s * 2), z + sin(a) * (0.17 + 0.02 * sin(a * 5 + s)))); } A.add(tube(pts, 0.013, 36, 4), mix('#5a4636', '#8a735a', s / 5)); }
    for (let k = 0; k < 3; k++) A.add(ell(0.045, 0.058, 0.045, 10, 8), k === 1 ? '#d8ccf0' : '#eee6da', -0.5, [x + cos(k * 2.1) * 0.06, y + 0.06, z + sin(k * 2.1) * 0.06], [0.5 * k, 0, 0.4]); }
  A.sec('arch');
  // hanging from the arch: a brass crescent between the horns, and little bottles of glowing motes
  A.add(wire([V3(0, 3.38, -0.6), V3(0, 3.0, -0.52)], 0.004, GOLD, 0.3, 3, 4)); A.add(crescent(0.2, 0.03, 0.012), MOON, -1.1, [0, 2.82, -0.52], [0, 0, 0.6]);
  for (const [x, y0, len, col] of [[-1.0, 2.92, 0.75, CAP.teal], [0.95, 2.95, 0.55, CAP.pink], [-1.28, 2.72, 0.42, CAP.green], [1.45, 2.2, 0.6, CAP.violet], [-1.52, 2.05, 0.5, '#ffe08a']]) {
    const z = -0.72 + abs(x) * 0.1, y = y0 - len; A.add(wire([V3(x, y0, z), V3(x, y + 0.14, z)], 0.003, '#8a735a', 0, 3, 4));
    A.add(lathe([[0.001, 0], [0.04, 0.005], [0.055, 0.05], [0.04, 0.1], [0.018, 0.12], [0.02, 0.145], [0.001, 0.15]], 12), v => [mix(col, '#ffffff', 0.2), 0.55 + 0.6 * sst(0.1, 0.0, v.y)], 0, [x, y, z]);
  }
  A.sec('plants');
  // plants: thick with flowers and ferns
  for (let k = 0; k < 9; k++) { const a = R() * TAU, d = 2.0 + R() * 0.9; fern(A, cos(a) * d, 0, sin(a) * d, 1.2 + R() * 0.6); }
  for (let k = 0; k < 16; k++) { const a = R() * TAU, d = 0.9 + R() * 0.9; flower(A, cos(a) * d, moundY(d), sin(a) * d, 0.1 + R() * 0.16, { s: 1.2 }); }
  A.sec('meadow');
  meadow(A, 2.1, 3.7, 44, null, [0.6, 0.9]);
}

function altarStump(A) {
  const R = A.R, top = A.top = 0.96, RT = 1.02;
  A.sec('table');
  // the stump: flared, deeply ridged bark, growth rings on top, and a hollow in the front that goes right in
  const prof = [[1.5, -0.12], [1.38, 0.02], [1.2, 0.18], [1.1, 0.4], [1.05, 0.65], [RT + 0.01, 0.88], [RT, 0.94], [RT - 0.04, top]]; for (let r = 0.9; r > 0.05; r -= 0.09) prof.push([r, top + 0.006 * sin(r * 40)]); prof.push([0.001, top]);
  const st = lathe(prof, 132), HW = 0.42, HH = 0.7;
  const dent = (a, y) => { if (abs(a) > 0.7 || y > HH + 0.1) return 0; const w = HW * Math.sqrt(max(0, 1 - Math.pow(max(0, y) / HH, 2.2))); return sst(w + 0.03, w - 0.05, abs(a) * 1.05) * sst(HH + 0.02, HH - 0.12, y); };
  warp(st, v => {
    const a = atan2(v.x, v.z), r = hypot(v.x, v.z); if (v.y < top - 0.01 || r > RT - 0.05) {
      const flare = sst(0.5, -0.1, v.y), k = 1 + (0.045 + 0.1 * flare) * sin(a * 9 + 2 * sin(v.y * 3)) * (0.6 + 0.4 * sin(a * 3 + 1)) + 0.035 * sin(a * 31 + v.y * 6) + 0.03 * fbm(v.x * 3, v.y * 3, v.z * 3);
      const d = dent(a, v.y), rr = r * k - d * 0.62; v.x = sin(a) * rr; v.z = cos(a) * rr;
    }
  });
  A.add(st, (v, n) => {
    const r = hypot(v.x, v.z), a = atan2(v.x, v.z);
    if (v.y > top - 0.012 && r < RT) return [mix(HEART[0], HEART[1], 0.5 + 0.5 * sin(r * 58 + 2 * n3(v.x * 3, 0, v.z * 3))), sin(r * 58) > 0.9 ? -0.25 : 0];
    const d = dent(a, v.y); if (d > 0.25) return mix('#3a2c3a', '#0c0710', sst(0.25, 0.8, d));
    const c = mix(BARK[0], BARK[1], 0.45 + 0.5 * sin(a * 9 + 2 * sin(v.y * 3)) * 0.6 + 0.35 * fbm(v.x * 6, v.y * 2, v.z * 6));
    return c.lerp(C(MOSS), 0.7 * sst(0.2, 0.8, n.y) * sst(0.5, 0.1, v.y));
  });
  // lip of bark around the hollow, and the galaxy inside it
  { const pts = []; for (let k = 0; k <= 16; k++) { const t = k / 16 * 2 - 1, y = HH * Math.pow(1 - Math.pow(abs(t), 2.2), 1 / 2.2), a = t * HW / 1.05, r = 1.07 + 0.09 * sst(0.5, 0.0, y) + (y < 0.05 ? 0.1 : 0); pts.push(V3(sin(a) * r, max(-0.05, y), cos(a) * r)); } bough(A, pts, u => 0.05 + 0.02 * sin(u * 9), 5, 40, 7); }
  A.galaxy(new THREE.SphereGeometry(0.3, 28, 20).translate(0, 0.32, 0.72), [0, 0.32, 0.72], 0.3);
  for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; A.add(new THREE.OctahedronGeometry(0.014, 0), '#e0d0ff', 1.6, [cos(a) * (0.34 + 0.03 * (k % 2)), 0.32 + sin(a) * (0.34 + 0.03 * (k % 2)) * 0.9, 0.78 + 0.05 * sin(k * 2.3)]); }
  A.sec('shards');
  // splintered back: the trunk snapped here, leaving shards the skull leans on
  for (const [a, h, w, lean] of [[PI - 0.05, 1.62, 0.2, 0.05], [PI + 0.42, 1.1, 0.17, -0.1], [PI - 0.5, 0.86, 0.16, 0.12], [PI + 0.85, 0.5, 0.13, -0.1], [PI - 0.93, 0.6, 0.14, 0.1]]) {
    const g = lathe([[w, 0], [w * 0.92, h * 0.35], [w * 0.55, h * 0.75], [w * 0.2, h * 0.95], [0.004, h]], 7); warp(g, v => { v.z *= 0.42; v.x += sin(v.y * 7 + a) * 0.02 + (v.y / h) ** 2 * lean; });
    A.add(g, v => mix(HEART[0], HEART[1], 0.3 + 0.7 * v.y / h + 0.3 * n3(v.x * 30, v.y * 4, v.z * 30)), 0, [sin(a) * (RT - 0.16), top - 0.05, cos(a) * (RT - 0.16)], [0, a, 0]);
  }
  A.sec('skull');
  const sk = placeSkull(A, 0, top, -0.1, 1.6);
  { const p = sk(0, -0.11, -0.27); A.add(block(0.34, p.y - top, 0.24, { bevel: 0.05, rough: 0.03, seed: 6, seg: 0.07 }), barkCol(9), 0, [p.x, (p.y + top) / 2, p.z - 0.02]); }
  A.sec('cloth');
  // moss-green cloth with a scalloped edge, slumping over the front rim
  {
    const rg = new THREE.RingGeometry(0.02, 0.74, 56, 14).rotateX(-PI / 2), cz = 0.42;
    A.addThin(warp(rg, v => {
      const r0 = hypot(v.x, v.z), a = atan2(v.x, v.z), s = r0 > 0.7 ? 1 + 0.06 * cos(a * 14) : 1; let x = v.x * s, z = v.z * s + cz; const rr = hypot(x, z), over = rr - (RT - 0.02);
      let y = top + 0.012 + 0.004 * sin(a * 9) * r0;
      if (over > 0) { const k = (RT - 0.02 + 0.035 + over * 0.12 + 0.02 * sin(atan2(x, z) * 16) * min(1, over * 5)) / rr; x *= k; z *= k; y -= over * 1.05 - 0.01; }
      v.set(x, y, z);
    }), v => { const r0 = hypot(v.x, v.z - cz); return r0 > 0.62 || abs(r0 - 0.46) < 0.02 ? [GOLD, 0.22] : mix('#2c5a40', '#5c9468', 0.5 + 0.5 * sin(atan2(v.x, v.z - cz) * 24) * 0.5 + 0.3 * n3(v.x * 8, v.y * 8, v.z * 8)); });
  }
  A.sec('fungi');
  // shelf fungi climbing the left flank
  for (let k = 0; k < 7; k++) {
    const a = -0.95 - k * 0.19 - (R() - 0.5) * 0.08, y = 0.16 + k * 0.105, r = 0.2 + R() * 0.14, rs = 1.12 - y * 0.08;
    const g = lathe([[0.001, -0.05], [r * 0.6, -0.035], [r * 0.97, -0.012], [r, 0.012], [r * 0.85, 0.04], [r * 0.4, 0.062], [0.001, 0.07]], 16, 0, PI);
    warp(g, v => { const rr = hypot(v.x, v.z); v.y += 0.012 * sin(rr * 40) * (rr / r); });
    A.add(g, v => { const rr = hypot(v.x, v.z) / r; return v.y < 0.0 ? [mix('#e8f6d8', CAP.teal, 0.45), 0.8] : [mix('#8a6a86', '#d8c2b0', sst(0.2, 1, rr) * 0.8 + 0.2 * sin(rr * 26)), rr > 0.88 ? 0.7 : 0.03]; }, 0, [sin(a) * rs, y, cos(a) * rs], [0, a - PI / 2, 0]);
    if (k === 2 || k === 5) candle(A, sin(a) * (rs + r * 0.45), y + 0.06, cos(a) * (rs + r * 0.45), 0.12 + R() * 0.08, 0.04, WAX.plum, { drips: 3 });
  }
  A.sec('candles');
  // candles melting over the rim
  for (const [x, z, h, r, sm] of [[-0.66, 0.34, 0.46, 0.062, 1], [-0.78, -0.05, 0.3, 0.055, 0], [-0.5, 0.66, 0.2, 0.048, 0], [0.82, -0.2, 0.36, 0.055, 1], [0.34, 0.8, 0.13, 0.044, 0]]) candle(A, x, top, z, h, r, WAX.plum, { smoke: sm ? 2.1 + h * 1.5 : 0, drips: 7 });
  A.sec('book');
  // an open spellbook, its lines of writing lit
  {
    const bx = 0.6, bz = 0.34, ry = -0.5, M = new THREE.Matrix4().makeRotationY(ry).setPosition(bx, top + 0.012, bz), g0 = A.solid.length;
    A.add(new THREE.BoxGeometry(0.5, 0.022, 0.34), '#3a1c40', 0, [0, 0.011, 0]);
    for (const sd of [-1, 1]) {
      const pg = new THREE.BoxGeometry(0.225, 0.04, 0.31, 8, 1, 1); warp(pg, v => { v.y += 0.02 * sin((v.x / 0.225 + 0.5) * PI) * (v.y > 0 ? 1 : 0.2); });
      A.add(pg, v => mix('#cdbfae', '#f2e8d8', sst(-0.02, 0.03, v.y)), 0, [sd * 0.118, 0.042, 0]);
      for (let l = 0; l < 7; l++) A.add(new THREE.BoxGeometry(0.15 - (l % 3) * 0.03, 0.004, 0.012), '#b070ff', -1.5, [sd * 0.118 - (l % 3) * 0.012, 0.079 + 0.004 * (l % 2), -0.12 + l * 0.038], [0, 0, 0]);
    }
    A.add(new THREE.TorusGeometry(0.032, 0.006, 5, 7), '#b070ff', -1.5, [0.118, 0.084, 0.118], [PI / 2, 0, 0]);
    for (let i = g0; i < A.solid.length; i++) A.solid[i].applyMatrix4(M);
    // a quill laid across it
    const q0 = V3(bx - 0.1, top + 0.11, bz + 0.05), q1 = V3(bx + 0.32, top + 0.16, bz - 0.2); A.add(wire([q0, q1], 0.004, '#e8dcc8', 0, 4, 4));
    const m = q0.clone().lerp(q1, 0.55); A.soup.quad(m, V3(m.x + 0.05, m.y + 0.05, m.z + 0.06), q1, V3(m.x + 0.1, m.y - 0.01, m.z - 0.02), '#d8ccf0', 0.1);
  }
  A.sec('shards');
  // crescent charm from the tallest shard
  { const x = -0.05 + 0.04, y = top + 1.5, z = -(RT - 0.16) + 0.12; A.add(wire([V3(x, y, z - 0.08), V3(x + 0.02, y + 0.08, z + 0.1), V3(x + 0.02, y - 0.22, z + 0.14)], 0.004, GOLD, 0.3, 8, 4)); A.add(crescent(0.14, 0.024, 0.01), MOON, -1.1, [x + 0.02, y - 0.36, z + 0.14], [0, 0, 0.6]); }
  A.sec('table');
  groundRoots(A, 14, a => V3(cos(a) * 1.2, 0.3, sin(a) * 1.2), 2.1, 0.115, 3);
  A.sec('plants');
  for (let k = 0; k < 5; k++) { const a = 0.9 + k * 0.5 + R() * 0.2; glowcapCluster(A, sin(a) * 1.55, 0, cos(a) * 1.55, 4 + Math.floor(R() * 3), 1.5, k % 2 ? CAP.teal : CAP.green); }
  A.sec('meadow');
  meadow(A, 1.9, 3.7, 40, null, [0.4, 0.75]);
}

function altarGlowcap(A) {
  const R = A.R, top = A.top = 1.0;
  A.sec('table');
  // the table is a giant flat-topped mushroom
  { const g = lathe([[0.55, -0.06], [0.5, 0.08], [0.4, 0.3], [0.33, 0.55], [0.31, 0.72], [0.36, 0.84]], 26); warp(g, v => { const a = atan2(v.x, v.z), k = 1 + 0.05 * sin(a * 7 + v.y * 4) + 0.04 * fbm(v.x * 4, v.y * 4, v.z * 4); v.x *= k; v.z *= k; }); A.add(g, v => [mix('#a79c94', '#efe6d6', v.y / 0.84 + 0.2 * n3(v.x * 12, v.y * 4, v.z * 12)), 0.08]); }
  { // cap: gilled underside, thick rim, gently domed top with pale spots
    const cr = 1.3, prof = [[0.34, 0.8], [0.7, 0.74], [1.1, 0.72], [cr - 0.05, 0.76], [cr, 0.84], [cr - 0.03, 0.92], [cr - 0.16, 0.97]]; for (let r = cr - 0.3; r > 0.05; r -= 0.14) prof.push([r, top - 0.03 * (r / cr) ** 2]); prof.push([0.001, top]);
    const g = lathe(prof, 96); warp(g, v => { const a = atan2(v.x, v.z), r = hypot(v.x, v.z), k = 1 + 0.035 * sin(a * 5 + 1) * (r / cr) + 0.02 * sin(a * 11); v.x *= k; v.z *= k; if (v.y < 0.9) v.y += 0.03 * sin(a * 5 + 2) * (r / cr); });
    A.add(g, (v, n) => {
      const r = hypot(v.x, v.z), a = atan2(v.x, v.z);
      if (n.y < -0.3) return [mix('#e6ffe0', CAP.teal, 0.35), 1.5 * (0.5 + 0.5 * (Math.round(a / TAU * 96) % 2)) * sst(0.36, 0.6, r)];
      const streak = 0.5 + 0.5 * sin(a * 31 + 2 * n3(v.x * 2, 1, v.z * 2));
      return [mix(mix('#4f7c52', CAP.green, 0.3 + 0.45 * r / cr), '#2a4a40', 0.3 * streak * sst(0.4, 1.2, r)), 0.12 + 0.35 * sst(1.0, 1.3, r)];
    });
    for (let k = 0; k < 30; k++) { const a = R() * TAU, r = 0.55 + R() * 0.68, w = 0.035 + R() * 0.05; if (abs(sin(a) * r) < 0.3 && cos(a) * r < 0.5 && cos(a) * r > -0.6) continue; A.add(ell(w, w * 0.3, w * (0.8 + R() * 0.4), 8, 5), '#f4efdc', 0.3, [sin(a) * r * (1 + 0.035 * sin(a * 5 + 1) * r / cr), top - 0.03 * (r / cr) ** 2 - w * 0.06, cos(a) * r * (1 + 0.035 * sin(a * 5 + 1) * r / cr)], [0, a, 0]); }
  }
  A.sec('skull');
  // skull, propped on a fat little mushroom growing out of the cap
  const sk = placeSkull(A, 0, top, -0.1, 1.6);
  { const p = sk(0, -0.13, -0.26); glowcap(A, p.x, top - 0.02, p.z - 0.03, p.y - top - 0.04, 0.27, CAP.pink, [0, 0], { seg: 22, stem: 0.11, glow: 0.7, warts: 8 }); }
  A.sec('giants');
  // the giants: one arching over from behind, others crowding round
  glowcap(A, -0.5, 0, -1.9, 4.0, 1.35, CAP.green, [0.55, 0.5], { seg: 56, stem: 0.24, glow: 0.8, warts: 26 });
  glowcap(A, -2.05, 0, -0.55, 1.75, 0.72, CAP.teal, [-0.1, 0.2], { seg: 40, stem: 0.15, glow: 0.8, warts: 16 });
  glowcap(A, 1.95, 0, -0.95, 2.25, 0.85, CAP.violet, [0.2, 0.15], { seg: 44, stem: 0.17, glow: 0.8, warts: 18 });
  glowcap(A, -1.55, 0, 0.95, 0.72, 0.42, CAP.green, [-0.08, 0.05], { seg: 30, glow: 0.9, warts: 10 });
  glowcap(A, 2.25, 0, 0.35, 1.05, 0.5, CAP.pink, [0.1, 0.1], { seg: 30, glow: 0.8, warts: 12 });
  glowcap(A, -2.5, 0, -1.6, 1.1, 0.5, CAP.green, [0, 0.1], { seg: 28, glow: 0.8, warts: 12 });
  A.sec('candles');
  // candles: on the cap, and on stepping-stone mushrooms out front
  for (const [x, z, h, r, sm] of [[-0.8, 0.1, 0.5, 0.065, 1], [-0.98, -0.28, 0.32, 0.055, 0], [-0.6, 0.5, 0.2, 0.048, 0], [-0.3, 0.86, 0.13, 0.042, 0], [0.98, -0.3, 0.26, 0.05, 1]]) candle(A, x, top - 0.03 * (hypot(x, z) / 1.3) ** 2, z, h, r, WAX.green, { smoke: sm ? 2.0 + h * 1.5 : 0 });
  A.sec('stepcaps');
  for (const [x, z, hh, cr] of [[-1.25, 1.75, 0.34, 0.2], [-0.45, 2.15, 0.22, 0.17], [0.45, 2.2, 0.3, 0.19]]) { const p = glowcap(A, x, 0, z, hh, cr, CAP.teal, [0, 0], { seg: 18, glow: 0.7, flat: true }); candle(A, p[0], p[1] - 0.012, p[2], 0.13 + R() * 0.1, 0.042, WAX.green, { drips: 3 }); }
  A.sec('bottles');
  // three little bottles on the cap
  for (const [x, z, col, s] of [[0.62, 0.52, CAP.pink, 1], [0.8, 0.3, '#ffe08a', 0.8], [0.46, 0.74, CAP.teal, 0.7]]) {
    A.add(lathe([[0.001, 0], [0.05, 0.004], [0.062, 0.06], [0.05, 0.12], [0.02, 0.15], [0.022, 0.19]].map(([a, b]) => [a * s, b * s]), 14), v => [mix(col, '#ffffff', 0.15), 0.35 + 0.7 * sst(0.11 * s, 0.02 * s, v.y)], 0, [x, top - 0.01, z]);
    A.add(new THREE.CylinderGeometry(0.018 * s, 0.021 * s, 0.035 * s, 8), '#8a6a4a', 0, [x, top - 0.01 + 0.2 * s, z]);
  }
  A.sec('cauldron');
  // cauldron of stars on three legs, out front to the right
  {
    const x = 1.2, z = 1.45;
    A.add(lathe([[0.001, 0.14], [0.2, 0.15], [0.36, 0.26], [0.43, 0.42], [0.42, 0.56], [0.36, 0.66], [0.4, 0.69], [0.42, 0.72], [0.37, 0.735], [0.33, 0.7], [0.33, 0.64]], 36), v => mix('#0f0c16', '#3a3448', 0.3 + 0.5 * n3(v.x * 9, v.y * 9, v.z * 9) + 0.4 * sst(0.6, 0.74, v.y)), 0, [x, 0, z]);
    A.galaxy(lathe([[0.34, 0.645], [0.25, 0.655], [0.12, 0.662], [0.001, 0.665]], 30).translate(x, 0, z), [x, 0.5, z], 0.32);
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + 0.5; A.add(wire([V3(x + cos(a) * 0.26, 0.26, z + sin(a) * 0.26), V3(x + cos(a) * 0.36, 0.1, z + sin(a) * 0.36), V3(x + cos(a) * 0.4, -0.04, z + sin(a) * 0.4)], 0.035, IRON, 0, 6, 6)); }
    for (const sd of [-1, 1]) A.add(new THREE.TorusGeometry(0.07, 0.013, 5, 12), IRON, 0, [x + sd * 0.43, 0.62, z], [0, 0, 0]);
    A.add(wire([V3(x - 0.1, 0.68, z + 0.05), V3(x + 0.2, 0.95, z - 0.25), V3(x + 0.34, 1.12, z - 0.4)], 0.014, '#6a5a48', 0, 6, 5));
    for (let k = 0; k < 6; k++) A.add(new THREE.SphereGeometry(0.02 + 0.012 * (k % 3), 8, 6), k % 2 ? '#d8c0ff' : CAP.teal, 1.4, [x + cos(k * 2.3) * 0.2, 0.68 + 0.01 * k, z + sin(k * 2.3) * 0.2]);
    for (let k = 0; k < 5; k++) { const a = k * 1.3; A.add(rock(0.1, 0.07, 0.09, k + 2, 2.6, 0.2, 9, 6), stoneCol(BASALT, 0.3, k), 0, [x + cos(a) * 0.52, 0.03, z + sin(a) * 0.52]); }
  }
  A.sec('staff');
  // crescent staff, planted to the left
  { const x = -1.3, z = 1.3; bough(A, [V3(x, -0.1, z), V3(x + 0.04, 0.9, z + 0.02), V3(x - 0.02, 1.95, z)], u => 0.035 * (1 - u * 0.3), 4, 20, 6); A.add(crescent(0.22, 0.035, 0.012), MOON, -1.1, [x - 0.02, 2.14, z], [0, 0.3, PI / 2 + 0.15]);
    for (const sd of [-1, 1]) { const a = V3(x - 0.02 + sd * 0.03, 1.9, z), b = V3(x + sd * 0.16, 1.5, z + 0.05), c = V3(x + sd * 0.1, 1.2, z + 0.02); A.soup.quad(a, V3(a.x + 0.03, a.y, a.z), V3(b.x + 0.035, b.y, b.z), b, sd > 0 ? '#7a2c78' : '#3c6a4a'); A.soup.tri(b, V3(b.x + 0.035, b.y, b.z), c, sd > 0 ? '#7a2c78' : '#3c6a4a'); } }
  A.sec('fairyring');
  // fairy ring
  for (let k = 0; k < 26; k++) { const a = k / 26 * TAU + (R() - 0.5) * 0.08, d = 3.25 + (R() - 0.5) * 0.14; if (abs(a - 0.7) < 0.2) continue; glowcap(A, cos(a) * d, 0, sin(a) * d, 0.12 + R() * 0.16, 0.06 + R() * 0.05, k % 4 === 0 ? CAP.pink : CAP.green, [(R() - 0.5) * 0.05, (R() - 0.5) * 0.05]); }
  A.sec('meadow');
  meadow(A, 1.7, 3.0, 34, (x, z) => hypot(x - 1.2, z - 1.45) > 0.75 && hypot(x, z + 0.2) > 0.8, [0.2, 0.85]);
}

function altarThorn(A) {
  const R = A.R, top = A.top = 1.02, S = A.soup;
  A.sec('table');
  // stepped cairn of dark stone
  const stone = (w, h, d, x, y, z, ry, sd) => A.add(block(w, h, d, { bevel: 0.035, rough: 0.03, seed: sd, seg: 0.075 }), stoneCol(BASALT, 0.55, sd), 0, [x, y, z], [(R() - 0.5) * 0.04, ry, (R() - 0.5) * 0.04]);
  for (const [x, z, w, d] of [[-0.88, 0.52, 0.95, 0.8], [0.02, 0.6, 0.85, 0.78], [0.9, 0.5, 0.92, 0.84], [-0.92, -0.38, 0.9, 0.95], [0.0, -0.4, 0.95, 1.0], [0.92, -0.4, 0.88, 0.95]]) stone(w, 0.38, d, x, 0.17, z, (R() - 0.5) * 0.2, 3 + x * 7 + z);
  for (const [x, z, w, d] of [[-0.5, 0.2, 0.95, 0.72], [0.48, 0.22, 0.95, 0.7], [-0.46, -0.45, 1.0, 0.66], [0.5, -0.45, 0.95, 0.68]]) stone(w, 0.34, d, x, 0.52, z, (R() - 0.5) * 0.16, 11 + x * 5 + z);
  stone(1.5, 0.34, 1.26, 0, 0.855, -0.2, 0.03, 17);
  runeRow(A, -0.6, 0.6, 0.86, 0.425, 7, 0.1, 9);
  A.sec('skull');
  const sk = placeSkull(A, 0, top, -0.2, 1.6);
  { const p = sk(0, -0.11, -0.26); A.add(rock(0.19, (p.y - top) * 0.56, 0.16, 5, 3.2, 0.14, 12, 10), stoneCol(BASALT, 0.2, 3), 0, [p.x, top + (p.y - top) * 0.5, p.z - 0.02]); }
  // briars: every stem carries thorns, some leaves, here and there a pale five-petal rose
  const briar = (pts, rad, seed, tub = 60, flowers = 0.12) => {
    bough(A, pts, rad, seed, tub, 7, { pal: ['#2c2028', '#6a5464', '#92798a'], ridges: 3, twist: 9 });
    const c = new THREE.CatmullRomCurve3(pts), L = c.getLength(), n = Math.floor(L / 0.11), p = V3(), t = V3(), up = V3();
    for (let k = 1; k < n; k++) {
      const u = k / n; c.getPointAt(u, p); c.getTangentAt(u, t); const r = (typeof rad === 'function' ? rad(u) : rad), a = k * 2.4 + seed;
      up.set(cos(a), sin(a) * 0.6 + 0.3, sin(a * 1.7)).addScaledVector(t, -up.dot(t)).normalize();
      const len = r * 1.2 + 0.035, q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), up.clone().addScaledVector(t, 0.5).normalize());
      const g = new THREE.ConeGeometry(r * 0.42 + 0.006, len, 4, 1); g.translate(0, len / 2, 0).applyQuaternion(q).translate(p.x + up.x * r * 0.8, p.y + up.y * r * 0.8, p.z + up.z * r * 0.8); A.add(g, '#3a2a40');
      const rr = R(); if (rr < 0.3) { const e = p.clone().addScaledVector(up, 0.13).add(V3(0, -0.03, 0)), m = p.clone().lerp(e, 0.5), sd = V3().crossVectors(up, t).multiplyScalar(0.035); S.quad(p.clone(), m.clone().add(sd), e, m.clone().sub(sd), rr < 0.15 ? '#31503a' : '#4a6a44'); }
      else if (rr < 0.3 + flowers) flower(A, p.x + up.x * (r + 0.02), p.y + up.y * (r + 0.02), p.z + up.z * (r + 0.02), 0.0, { rose: true, s: 1.5, tilt: 0.5, col: R() < 0.5 ? '#f6e6f2' : '#ecd0ea' });
    }
  };
  A.sec('arch');
  // the arch
  for (const sd of [-1, 1]) {
    briar([V3(sd * 1.85, -0.1, -0.7), V3(sd * 2.02, 0.95, -0.72), V3(sd * 1.7, 2.15, -0.66), V3(sd * 0.95, 3.05, -0.6), V3(sd * 0.08, 3.5, -0.56), V3(-sd * 0.62, 3.62, -0.5), V3(-sd * 1.0, 3.4, -0.4)], u => 0.125 * (1 - u * 0.78), 3 + sd, 90, 0.1);
    briar([V3(sd * 2.25, -0.1, -0.2), V3(sd * 2.05, 0.7, -0.5), V3(sd * 1.85, 1.6, -0.66), V3(sd * 1.5, 2.3, -0.7)], u => 0.06 * (1 - u * 0.6), 9 + sd, 40, 0.14);
  }
  A.sec('table');
  // briars winding up the cairn
  for (let s = 0; s < 3; s++) { const pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12, a = s * 2.1 + t * 3.6, y = 0.05 + t * 0.95, r = (y < 0.38 ? 1.52 : y < 0.72 ? 1.12 : 0.86) + 0.06 * sin(k * 2); pts.push(V3(cos(a) * r, y + 0.05 * sin(k * 1.7), sin(a) * r * 0.82)); } briar(pts, u => 0.04 * (1 - u * 0.5), 20 + s, 70, 0.16); }
  A.sec('arch');
  // silver crescent and star charms at the crown of the arch
  A.add(wire([V3(0, 3.46, -0.56), V3(0, 3.24, -0.52)], 0.004, '#c8c8d8', 0.3, 3, 4)); A.add(crescent(0.24, 0.034, 0.012), MOON, -1.1, [0, 3.0, -0.52], [0, 0, 0.6]);
  for (const [x, len] of [[-1.0, 0.36], [1.02, 0.26], [-1.36, 0.5], [1.34, 0.22]]) { const y0 = 3.52 - 0.5 * x * x; A.add(wire([V3(x, y0, -0.56), V3(x, y0 - len, -0.54)], 0.003, '#c8c8d8', 0.2, 3, 4)); A.add(star5(0.055, 0.012), MOON, -1.2, [x, y0 - len - 0.05, -0.54], [0, 0, x * 3]); }
  A.sec('flask');
  // galaxy flask on a chain, right
  { const x = 1.52, z = -0.5, y1 = 2.2, y = 1.36; for (let k = 0; k < 7; k++) A.add(new THREE.TorusGeometry(0.022, 0.006, 4, 8), IRON, 0, [x, y1 - 0.03 - k * 0.052, z], [0, k % 2 ? PI / 2 : 0, 0]);
    A.galaxy(lathe([[0.001, 0], [0.1, 0.02], [0.2, 0.1], [0.235, 0.21], [0.2, 0.32], [0.11, 0.4], [0.055, 0.46], [0.05, 0.5]], 32).translate(x, y, z), [x, y + 0.2, z], 0.235);
    A.add(lathe([[0.048, 0.49], [0.07, 0.5], [0.07, 0.53], [0.03, 0.55], [0.001, 0.55]], 14), IRON, 0, [x, y, z]); for (const sd of [-1, 1]) A.add(wire([V3(x + sd * 0.06, y + 0.52, z), V3(x + sd * 0.05, y + 0.62, z), V3(x, y + 0.68, z)], 0.005, IRON, 0, 5, 4)); }
  A.sec('banners');
  // tattered banners, left
  const banner = (x, y, z, w, h, ry, cols, stake) => {
    const g = new THREE.PlaneGeometry(w, h, 12, 26), ph = R() * 6;
    A.addThin(warp(g, v => { const t = 0.5 - v.y / h; v.z += (0.05 * sin(v.x * 9 + t * 5 + ph) + 0.03 * sin(t * 13 + ph)) * sst(0.45, 0.9, t); if (t > 0.999) v.y += h * (0.03 + 0.16 * max(0, n3(v.x * 9 + ph, 2, 5)) + 0.1 * abs(sin(v.x / w * PI * 3))); }),
      v => { const e = abs(v.x) / (w / 2), t = 0.5 - v.y / h; return e > 0.84 || (t < 0.06) ? [GOLD, 0.2] : mix(cols[0], cols[1], 0.5 + 0.4 * sin(v.x * 30) + 0.3 * n3(v.x * 6, v.y * 6, ph) - t * 0.25); }, 0, [x, y - h / 2, z], [0, ry, 0]);
    A.add(wire([V3(-w / 2 - 0.05, 0, 0), V3(w / 2 + 0.05, 0, 0)], 0.016, '#2a2030', 0, 2, 5), null, 0, [x, y, z], [0, ry, 0]);
    A.add(crescent(w * 0.2, 0.004, 0.001), MOON, -0.9, [x + sin(ry) * 0.008, y - h * 0.3, z + cos(ry) * 0.008], [0, ry, PI / 2], 1); A.add(star5(w * 0.075, 0.004), MOON, -0.9, [x + sin(ry) * 0.008, y - h * 0.3 + w * 0.05, z + cos(ry) * 0.008], [0, ry, 0], 1);
    if (stake) briar([V3(x - cos(ry) * (w / 2 + 0.12), -0.1, z + sin(ry) * (w / 2 + 0.12)), V3(x - cos(ry) * (w / 2 + 0.16), y * 0.6, z + sin(ry) * (w / 2 + 0.1)), V3(x - cos(ry) * (w / 2 + 0.06), y + 0.02, z + sin(ry) * (w / 2 + 0.06)), V3(x - cos(ry) * (w / 2 - 0.1), y + 0.3, z + sin(ry) * (w / 2 - 0.1) - 0.1)], u => 0.05 * (1 - u * 0.6), 31, 30, 0.05);
    else for (const sd of [-1, 1]) A.add(wire([V3(sd * w / 2, 0, 0), V3(sd * w / 2 * 0.9, 0.3, -0.16)], 0.005, '#8a735a', 0, 2, 4), null, 0, [x, y, z], [0, ry, 0]);
  };
  banner(-1.62, 1.98, -0.42, 0.62, 1.3, 0.28, ['#3a1448', '#8a3088']); banner(-2.2, 1.5, 0.55, 0.42, 0.86, 0.6, ['#1f3a3a', '#3c7a66'], true);
  A.sec('candles');
  // candles on the steps (dark plum wax in iron dishes)
  for (const [x, y, z, h, r, sm] of [[-1.12, 0.36, 0.62, 0.46, 0.06, 1], [-0.84, 0.36, 0.8, 0.26, 0.05, 0], [1.14, 0.36, 0.66, 0.3, 0.055, 1], [-0.82, 0.69, 0.2, 0.38, 0.055, 0], [-0.6, 0.69, 0.42, 0.18, 0.045, 0], [0.86, 0.69, 0.3, 0.22, 0.05, 0], [-0.58, top, 0.22, 0.3, 0.05, 1], [0.6, top, 0.26, 0.15, 0.044, 0]]) {
    A.add(lathe([[0.001, 0], [r * 1.5, 0.004], [r * 2.3, 0.02], [r * 2.4, 0.03], [r * 2.1, 0.026], [0.001, 0.014]], 14), IRON, 0, [x, y, z]); candle(A, x, y + 0.014, z, h, r, WAX.plum, { smoke: sm ? 2.1 + h * 1.5 : 0 });
  }
  A.sec('amethyst');
  // amethyst clusters
  for (const [x, y, z, s] of [[0.86, 0.36, 0.72, 1.2], [1.12, 0.69, -0.12, 0.9], [-1.2, 0.36, -0.2, 1.0], [0.28, 0.36, 0.86, 0.7]]) for (let k = 0; k < 6; k++) {
    const h = (0.12 + R() * 0.2) * s, r = (0.025 + R() * 0.02) * s, g = new THREE.CylinderGeometry(r * 0.75, r, h, 6, 1); g.translate(0, h / 2, 0); const tip = new THREE.ConeGeometry(r * 0.75, r * 1.5, 6, 1).translate(0, h + r * 0.75, 0);
    const rot = [(R() - 0.5) * 0.9, R() * 3, (R() - 0.5) * 0.9], pos = [x + (R() - 0.5) * 0.12 * s, y - 0.01, z + (R() - 0.5) * 0.12 * s], col = R() < 0.7 ? '#a070ff' : '#6ad8f0';
    A.add(g.toNonIndexed(), v => [mix('#3a2060', col, v.y / h), 0.25 + 0.9 * v.y / h], 0, pos, rot); A.add(tip.toNonIndexed(), mix(col, '#ffffff', 0.3), 1.2, pos, rot);
  }
  A.sec('plants');
  for (let k = 0; k < 7; k++) { const a = R() * TAU, d = 2.3 + R() * 1.1; fern(A, cos(a) * d, 0, sin(a) * d, 1 + R() * 0.5, '#2f5040'); }
  A.sec('meadow');
  meadow(A, 2.0, 3.7, 26, (x, z) => hypot(x, z) > 2.0, [0.3, 0.8]);
}

// ================================================================= six more altars, in the style of the Hollow Weir sites
// Dressed stone tables with chamfered corners and a trim band, enamel roundels set in the front, painted boards
// behind, and one working centrepiece each:
//   votive   Borrowed Flame: a gabled triptych over the skull, three oath-lamps, a sunburst roundel
//   bell     Briar Bell: a pointed stone arch wrapped in briars, three bronze bells that swing once kindled
//   basin    Glasswater: a celadon scrying basin whose water holds a galaxy, a shell ewer, the moth painting
//   loom     Weaver's: a walnut loom with a painted tapestry, four crossing silks and their bobbins
//   orrery   Star Orrery: an armillary sphere on a geared base whose rings turn once kindled, a star chart
//   graft    Alderroot: a living stump with three glowing grafts under an arch of boughs and a tree painting
const ASTONE = ['#4e4b5e', '#928ea8'], SLATE = ['#3e4450', '#8a92a2'], WARM = ['#5a4c56', '#a8968e'];
const ATRIM = '#745f78', BRONZE = ['#5e3414', '#efb874'], BRASS = '#dcb462', SILVER = '#c8ccd8', CELADON = ['#3f7a72', '#a8e0cc'];
const WALNUT = ['#2e1c14', '#7a4e32', '#a87a54'], LEAF = ['#3a6a34', '#8fbe5a'];

// stone block with its four upright corners cut back (dressed altar stone)
function hewn(w, h, d, o = {}) {
  const c = o.chamfer ?? min(w, d) * 0.18;
  const g = block(w, h, d, { bevel: o.bevel ?? 0.03, rough: o.rough ?? 0.018, seed: o.seed ?? 1, seg: o.seg ?? 0.08 });
  return warp(g, v => { const ax = abs(v.x), az = abs(v.z), s = ax + az - (w / 2 + d / 2 - c); if (s > 0) { v.x -= Math.sign(v.x) * s / 2; v.z -= Math.sign(v.z) * s / 2; } });
}
// a flat slab whose outline is a regular n-gon (n sides), rough-edged
function polySlab(r, h, n, seed = 1, rough = 0.03, teeth = 0) {
  const side = new THREE.CylinderGeometry(1, 1, h, n * 12, 4, true), cap = new THREE.RingGeometry(0.001, 1, n * 12, 10).rotateX(-PI / 2).translate(0, h / 2, 0);
  for (const g of [side, cap]) { g.deleteAttribute('normal'); g.deleteAttribute('uv'); }
  let g = mergeVertices(mergeGeometries([side, cap], false), 1e-4);
  return warp(g, v => {
    const a = atan2(v.z, v.x), rr = hypot(v.x, v.z); if (rr < 1e-4) return;
    const seg = TAU / n, m = ((a % seg) + seg) % seg - seg / 2, poly = cos(PI / n) / cos(m);
    let k = r * poly * (1 + rough * (fbm(v.x * 2 + seed, v.y * 4, v.z * 2) - 0.2));
    if (teeth) k *= 1 + 0.06 * (sin(a * teeth) > 0.2 ? 1 : 0) * sst(0.85, 1.0, rr);
    v.x *= k; v.z *= k;
  });
}
// one enamel roundel: painted disc, gold rim, dark backing. ry turns it about the upright
function medallion(A, x, y, z, r, tile, ry = 0, glow = 0.25) {
  const sx = sin(ry), cz = cos(ry);
  A.emblem(new THREE.CircleGeometry(r, 44), tile, [x + sx * 0.012, y, z + cz * 0.012], [0, ry, 0]);
  A.add(new THREE.TorusGeometry(r * 1.02, r * 0.085, 6, 44), GOLD, glow, [x + sx * 0.012, y, z + cz * 0.012], [0, ry, 0]);
  A.add(new THREE.CylinderGeometry(r * 1.07, r * 1.1, 0.03, 44), '#22182a', 0, [x - sx * 0.01, y, z - cz * 0.01], [PI / 2, ry, 0, 'YXZ']);
}
// a painted board: shape in the xy plane (from shapeFn), a dark backing slab and a frame.
// kind: 'gable' | 'arch' | 'oct' | 'disc'. Returns nothing; (x, y) is the bottom centre, z the face.
function board(A, x, y, z, w, h, kind, tile, o = {}) {
  const s = new THREE.Shape(), hw = w / 2, out = [];
  if (kind === 'gable') { const k = o.peak ?? 0.32 * w; out.push([-hw, 0], [hw, 0], [hw, h - k], [0, h], [-hw, h - k]); }
  else if (kind === 'arch') { out.push([-hw, 0], [hw, 0]); const yc = h - hw; for (let i = 0; i <= 24; i++) { const a = i / 24 * PI; out.push([cos(a) * hw, yc + sin(a) * hw]); } }
  else if (kind === 'pointed') { out.push([-hw, 0], [hw, 0]); const yc = o.spring ?? h * 0.55, R = o.R ?? w * 0.72, cx = R - hw; // two arcs meeting at the apex
    const top = Math.acos(cx / R); for (let i = 0; i <= 12; i++) { const a = top * i / 12; out.push([-cx + cos(a) * R, yc + sin(a) * R]); } for (let i = 11; i >= 0; i--) { const a = top * i / 12; out.push([cx - cos(a) * R, yc + sin(a) * R]); } }
  else if (kind === 'oct') { for (let i = 0; i < 8; i++) { const a = PI / 8 + i / 8 * TAU; out.push([cos(a) * hw, h / 2 + sin(a) * hw]); } }
  else { for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; out.push([cos(a) * hw, h / 2 + sin(a) * hw]); } }
  out.forEach(([px, py], i) => s[i ? 'lineTo' : 'moveTo'](px, py)); s.closePath();
  const face = new THREE.ShapeGeometry(s, 24); A.emblem(face, tile, [x, y, z + 0.004], o.rot || [0, 0, 0]);
  const back = new THREE.ExtrudeGeometry(s, { depth: o.depth ?? 0.07, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, curveSegments: 16 }).translate(0, 0, -(o.depth ?? 0.07) - 0.013);
  back.deleteAttribute('uv'); A.add(back, o.back || (v => mix(WALNUT[0], WALNUT[1], 0.4 + 0.5 * n3(v.x * 6, v.y * 30, v.z * 6))), 0, [x, y, z], o.rot || [0, 0, 0]);
  const pts = []; for (let i = 0; i < out.length; i++) { const [ax, ay] = out[i], [bx, by] = out[(i + 1) % out.length], n = Math.max(1, Math.ceil(hypot(bx - ax, by - ay) / 0.08)); for (let k = 0; k < n; k++) pts.push(V3(ax + (bx - ax) * k / n, ay + (by - ay) * k / n, 0.012)); } pts.push(pts[0].clone());
  const fr = tube(pts, o.frame ?? 0.03, pts.length * 4, 6); A.add(fr, o.frameCol || GOLD, o.frameGlow ?? 0.18, [x, y, z], o.rot || [0, 0, 0]);
}
// pull what a builder adds into a moving part (turns about its pivot, or swings)
function movingPart(A, pivot, o, fn) {
  const n0 = A.solid.length; fn(); const list = A.solid.splice(n0);
  for (const g of list) g.translate(-pivot[0], -pivot[1], -pivot[2]);
  A.spin.push({ list, pivot, axis: o.axis || 'y', speed: o.speed ?? 0.3, swing: o.swing || 0, ph: o.ph || 0 });
}
// the shared dressed-stone table: footing, body, top slab, trim band, three roundels in the front
function plinth(A, o = {}) {
  const { w = 2.7, d = 1.3, h = 0.95, seed = 1, pal = ASTONE, tile = null } = o; A.top = h;
  A.add(hewn(w + 0.4, 0.2, d + 0.38, { seed, chamfer: 0.34, rough: 0.026 }), stoneCol(pal, 0.85, seed), 0, [0, 0.04, 0]);
  const bh = h - 0.34; A.add(hewn(w * 0.84, bh, d * 0.78, { seed: seed + 1, chamfer: 0.2 }), stoneCol(pal, 0.3, seed + 1), 0, [0, 0.14 + bh / 2, 0]);
  A.add(hewn(w, 0.2, d, { seed: seed + 2, chamfer: 0.28 }), stoneCol(pal, 0.2, seed + 2), 0, [0, h - 0.1, 0]);
  A.add(hewn(w * 0.93, 0.075, d * 0.92, { seed: seed + 3, chamfer: 0.24, bevel: 0.015 }), v => mix(ATRIM, '#b394b4', 0.35 + 0.45 * n3(v.x * 9, v.y * 9, v.z * 9)), 0, [0, h - 0.235, 0]);
  // a gold bead line under the trim band
  for (let k = 0; k < 23; k++) A.add(new THREE.SphereGeometry(0.014, 6, 4), GOLD, 0.25, [-w * 0.42 + k * w * 0.84 / 22, h - 0.29, d * 0.462]);
  const fz = d * 0.39;
  if (tile != null) for (const [x, r] of [[-w * 0.29, 0.1], [0, 0.145], [w * 0.29, 0.1]]) medallion(A, x, 0.14 + bh * 0.52, fz, r, x === 0 ? tile : TILE.plain);
  // flagstones in front where people stand
  A.sec('flags');
  for (let k = 0; k < 7; k++) { const a = PI / 2 + (k - 3) * 0.32, d0 = d / 2 + 0.85 + (k % 2) * 0.25; A.add(hewn(0.5 + A.R() * 0.25, 0.07, 0.42 + A.R() * 0.2, { seed: 50 + k, chamfer: 0.08 }), stoneCol(pal, 0.6, 40 + k), 0, [cos(a) * d0 * 1.4, 0.0, sin(a) * d0], [0, A.R() * 0.6, 0]); }
  return { top: h, edge: d / 2 };
}
// a little brass oath-lamp: a shallow dish on a stem with a flame
function oathLamp(A, x, y, z, s = 1) {
  A.add(lathe([[0.001, 0], [0.07 * s, 0], [0.08 * s, 0.012], [0.03 * s, 0.03], [0.022 * s, 0.09 * s], [0.03 * s, 0.1 * s], [0.1 * s, 0.12 * s], [0.12 * s, 0.15 * s], [0.105 * s, 0.155 * s], [0.06 * s, 0.13 * s], [0.001, 0.128 * s]], 24), v => mix('#8a6028', BRASS, 0.5 + 0.5 * sin(v.y * 90)), -0.25, [x, y, z]);
  A.add(new THREE.CylinderGeometry(0.03 * s, 0.03 * s, 0.012, 16), '#f0d890', -0.8, [x, y + 0.135 * s, z]);
  A.flames.push(flameGeo(x, y + 0.14 * s, z, 2.6 * s));
}
// briar: a thorny cane along points, with pale roses
function briar(A, pts, r = 0.025, roses = 4, seed = 1) {
  const g = bough(A, pts, u => r * (1 - u * 0.5), seed, 40, 6, { pal: ['#2e3a22', '#5a6a3a', '#8a9a5a'], ridges: 3 });
  const R = A.R, curve = g.userData.curve, p = V3(), t = V3();
  for (let k = 0; k < 26; k++) { const u = (k + R()) / 26; curve.getPointAt(u, p); curve.getTangentAt(u, t); const a = R() * TAU, n = V3(cos(a), sin(a) * 0.6, sin(a)).cross(t).normalize();
    A.soup.tri(p.clone().addScaledVector(n, r * 0.6).addScaledVector(t, -0.012), p.clone().addScaledVector(n, r * 0.6).addScaledVector(t, 0.012), p.clone().addScaledVector(n, r + 0.04), '#6a5a3a'); }
  for (let k = 0; k < roses; k++) { curve.getPointAt((k + 0.5) / roses, p); flower(A, p.x, p.y + 0.02, p.z + 0.03, 0, { rose: true, s: 1.8 + R() * 0.8, col: R() < 0.5 ? '#f2c6d8' : '#f8e4ec', tilt: 0.6 });
    A.soup.quad(V3(p.x, p.y, p.z), V3(p.x + 0.05, p.y + 0.02, p.z + 0.04), V3(p.x + 0.09, p.y - 0.02, p.z + 0.02), V3(p.x + 0.04, p.y - 0.03, p.z), LEAF[0]); }
}
function leavesAlong(A, curve, n, size = 0.09, cols = LEAF) {
  const R = A.R, p = V3();
  for (let k = 0; k < n; k++) { curve.getPointAt(R(), p); const a = R() * TAU, b = (R() - 0.3) * 1.2, d = V3(cos(a) * cos(b), sin(b), sin(a) * cos(b)), s = V3(-sin(a), 0, cos(a)), L = size * (0.7 + R() * 0.6), w = L * 0.35;
    const tip = p.clone().addScaledVector(d, L), mid = p.clone().addScaledVector(d, L * 0.5), c = mix(cols[0], cols[1], R());
    A.soup.quad(p, mid.clone().addScaledVector(s, w), tip, mid.clone().addScaledVector(s, -w), c, 0.05); }
}

// ----------------------------------------------------------------- 1. Borrowed Flame (the votive reliquary)
function altarVotive(A) {
  const R = A.R, { top, edge } = plinth(A, { w: 2.7, d: 1.3, h: 0.95, seed: 3, tile: TILE.flame });
  A.sec('boards');
  // the triptych behind: a gabled centre board and two side wings turned toward the front
  board(A, 0, top, -0.56, 1.36, 1.86, 'gable', TILE.pFlame, { peak: 0.42, frame: 0.032 });
  for (const sd of [-1, 1]) board(A, sd * 1.02, top, -0.44, 0.62, 1.34, 'gable', TILE.plain, { peak: 0.2, rot: [0, -sd * 0.42, 0], frame: 0.024 });
  for (const sd of [-1, 1]) medallion(A, sd * 1.0, top + 0.86, -0.4, 0.13, TILE.moth, -sd * 0.42, 0.2);
  A.sec('boards');
  // the sunburst roundel over the skull
  { const cy = top + 1.42, cz = -0.47; medallion(A, 0, cy, cz, 0.24, TILE.flame, 0, 0.35);
    for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, L = k % 2 ? 0.1 : 0.17; A.add(new THREE.ConeGeometry(0.018, L, 4), GOLD, -0.6, [sin(a) * (0.27 + L / 2), cy + cos(a) * (0.27 + L / 2), cz + 0.01], [0, 0, -a]); } }
  // the skull on a little dressed pedestal, and three oath-lamps before it
  A.sec('pedestal');
  A.add(hewn(0.56, 0.17, 0.42, { seed: 8, chamfer: 0.1 }), stoneCol(ASTONE, 0.1, 8), 0, [0, top + 0.085, -0.2]);
  A.add(hewn(0.6, 0.03, 0.46, { seed: 9, chamfer: 0.11, bevel: 0.01 }), GOLD, 0.15, [0, top + 0.175, -0.2]);
  A.sec('skull');
  placeSkull(A, 0, top + 0.19, -0.22, 1.42);
  A.sec('lamps');
  for (const x of [-0.46, 0, 0.46]) oathLamp(A, x, top, 0.32 - abs(x) * 0.1, 1.05);
  A.sec('runner');
  // runner with the oxblood stripes, candles, the cauldron
  runner(A, { w: 0.98, back: 1.12, drop: 0.6, top, edge, cols: ['#4a0c24', '#8a2840'] });
  A.sec('candles');
  for (const [x, z, h, r, sm] of [[-1.08, -0.18, 0.62, 0.07, 1], [-0.84, -0.32, 0.44, 0.06, 0], [-1.2, 0.18, 0.3, 0.055, 0], [-0.9, 0.3, 0.18, 0.05, 1], [1.16, 0.32, 0.24, 0.05, 0], [1.22, -0.3, 0.4, 0.056, 1]]) candle(A, x, top, z, h, r, WAX.lilac, { smoke: sm ? 2.2 : 0 });
  A.sec('pot');
  vessel(A, 0.9, top, -0.02, 1.0, 'pot');
  A.sec('plants');
  // glowcaps crowding the sides as at the Wick Shrine
  glowcap(A, -1.85, 0, 0.25, 0.62, 0.36, CAP.violet, [0.06, 0], { warts: 9 }); glowcap(A, -1.6, 0, 0.7, 0.32, 0.2, CAP.pink, [0.02, 0.03]);
  glowcap(A, 1.82, 0, 0.3, 0.52, 0.32, CAP.green, [-0.05, 0], { warts: 7 }); glowcapCluster(A, 1.55, 0, 0.78, 5, 1.4, CAP.green);
  A.sec('meadow');
  meadow(A, 2.1, 3.8, 40, (x, z) => !(abs(x) < 1.0 && z > 0.6), [0.45, 0.85]);
}

// ----------------------------------------------------------------- 2. Briar Bell
function bellGeo(s) { // a bronze bell: crown, waist, flared lip; open underneath
  const prof = [[0.001, 1.0], [0.18, 0.99], [0.3, 0.95], [0.36, 0.85], [0.37, 0.6], [0.4, 0.38], [0.48, 0.18], [0.58, 0.05], [0.62, 0.0], [0.6, -0.02], [0.52, 0.02], [0.42, 0.12], [0.34, 0.38], [0.31, 0.6], [0.29, 0.85], [0.001, 0.9]];
  return lathe(prof.map(([r, y]) => [r * s, y * s * 1.15]), 36);
}
function altarBell(A) {
  const R = A.R, { top, edge } = plinth(A, { w: 2.5, d: 1.2, h: 0.92, seed: 11, pal: SLATE, tile: TILE.bell });
  const PX = 1.5, PZ = -0.38, SPRING = 2.45;
  A.sec('arch');
  // two stacked-stone pillars
  for (const sd of [-1, 1]) { let y = 0; for (let k = 0; k < 7; k++) { const hh = 0.3 + R() * 0.08, w = 0.42 - k * 0.012; A.add(hewn(w, hh, w * 0.9, { seed: 20 + k + sd * 7, chamfer: 0.06, rough: 0.024 }), stoneCol(SLATE, 0.55, k + sd * 3), 0, [sd * PX + (R() - 0.5) * 0.03, y + hh / 2, PZ], [0, (R() - 0.5) * 0.12, 0]); y += hh; if (y >= SPRING) break; } }
  // pointed arch of dressed voussoirs: two arcs, each centred near the opposite pillar
  const AR = 1.95, ACX = AR - PX, topA = Math.acos(-ACX / AR), n = 7;
  for (const sd of [-1, 1]) for (let k = 0; k < n; k++) {
    const a0 = PI - (PI - topA) * k / n, a1 = PI - (PI - topA) * (k + 1) / n, am = (a0 + a1) / 2, cx = sd < 0 ? ACX : -ACX;
    const px = cx + cos(am) * AR * (sd < 0 ? 1 : -1), py = SPRING + sin(am) * AR;
    A.add(hewn(0.36, (a0 - a1) * AR * 0.96, 0.4, { seed: 60 + k + sd * 9, chamfer: 0.05 }), stoneCol(SLATE, 0.45, 60 + k), 0, [px, py, PZ], [0, 0, sd < 0 ? am : -am]);
  }
  const apex = SPRING + sin(topA) * AR; A.add(hewn(0.3, 0.34, 0.44, { seed: 77, chamfer: 0.06 }), stoneCol(SLATE, 0.3, 77), 0, [0, apex + 0.05, PZ]);
  medallion(A, 0, apex - 0.14, PZ + 0.23, 0.2, TILE.bell, 0, 0.3);
  // the painted chapel wall in the arch
  board(A, 0, top, PZ - 0.16, 2.3, apex - top - 0.15, 'pointed', TILE.pBell, { spring: SPRING - top - 0.1, R: AR - 0.18, frame: 0.02, frameCol: '#9a96aa', back: stoneCol(SLATE, 0, 3) });
  // the bell beam and three bells, each its own swinging part
  A.add(block(2.6, 0.13, 0.15, { bevel: 0.02, rough: 0.01, seed: 5, seg: 0.06 }), v => mix(WALNUT[0], WALNUT[2], 0.3 + 0.5 * n3(v.x * 3, v.y * 40, v.z * 40)), 0, [0, SPRING - 0.1, PZ + 0.08]);
  for (const [i, x, s] of [[0, -0.74, 0.25], [1, 0, 0.31], [2, 0.74, 0.25]]) {
    const hy = SPRING - 0.17, pz = PZ + 0.08;
    A.add(new THREE.TorusGeometry(0.035, 0.01, 5, 12), IRON, 0, [x, hy, pz], [0, PI / 2, 0]);
    movingPart(A, [x, hy, pz], { axis: 'z', swing: 0.22 + i * 0.03, speed: 2.1 + i * 0.37, ph: i * 1.7 }, () => {
      const by = hy - 0.12 - s * 1.15;
      A.add(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 5), IRON, 0, [x, hy - 0.06, pz]);
      A.add(bellGeo(s), v => [mix(BRONZE[0], BRONZE[1], 0.35 + 0.5 * sin(v.y * 40) * 0.5 + 0.4 * n3(v.x * 12, v.y * 12, v.z * 12)), -0.15], 0, [x, by, pz]);
      for (const yy of [0.12, 0.2]) A.add(new THREE.TorusGeometry(s * (0.6 - yy * 0.5), 0.006, 4, 36), GOLD, -0.5, [x, by + yy * s, pz], [PI / 2, 0, 0]);
      A.add(new THREE.SphereGeometry(0.045 * s / 0.25, 10, 8), IRON, 0, [x, by + 0.05, pz]);
      // the pull cord with its ring
      A.add(wire([V3(x, by + 0.05, pz), V3(x + 0.01, by - 0.25, pz + 0.02), V3(x, by - 0.5 - i * 0.06, pz + 0.03)], 0.006, '#d8c8a0', 0, 8, 4));
      A.add(new THREE.TorusGeometry(0.05, 0.009, 5, 16), BRASS, 0.2, [x, by - 0.55 - i * 0.06, pz + 0.03]);
    });
  }
  // briars climbing both pillars and along the arch, with pale roses
  for (const sd of [-1, 1]) {
    const pts = []; for (let k = 0; k <= 10; k++) { const t = k / 10, a = t * 7 + sd; pts.push(V3(sd * PX + cos(a) * 0.27, t * SPRING, PZ + sin(a) * 0.27)); }
    for (let k = 1; k <= 6; k++) { const a = PI - (PI - topA) * k / 6, cx = sd < 0 ? ACX : -ACX; pts.push(V3(cx + cos(a) * (AR + 0.05) * (sd < 0 ? 1 : -1), SPRING + sin(a) * (AR + 0.05), PZ + 0.22 * sin(k * 1.3))); }
    briar(A, pts, 0.026, 9, 4 + sd);
  }
  A.sec('runner');
  runner(A, { w: 0.85, back: 1.05, drop: 0.58, top, edge, cols: ['#2c2050', '#5a4a8a'] });
  A.sec('handbells');
  // two handbells and a muffled clapper wrapped in moss on the table, candles on the corners
  for (const [x, z, s] of [[-0.56, 0.18, 0.08], [0.56, 0.16, 0.07]]) { A.add(bellGeo(s), v => mix(BRONZE[0], BRONZE[1], 0.5 + 0.4 * n3(v.x * 30, v.y * 30, v.z * 30)), 0, [x, top + 0.01, z]); A.add(wire([V3(x, top + s * 1.1, z), V3(x, top + s * 1.1 + 0.09, z)], 0.012, WALNUT[1], 0, 2, 6)); A.add(new THREE.SphereGeometry(0.018, 8, 6), WALNUT[2], 0, [x, top + s * 1.1 + 0.1, z]); }
  A.add(ell(0.09, 0.05, 0.07, 12, 8), MOSS, 0, [0, top + 0.04, 0.12]); mossOn(A, ell(0.09, 0.05, 0.07, 12, 8).translate(0, top + 0.04, 0.12), 200, 0.03, 9);
  A.sec('candles');
  for (const [x, z, h, sm] of [[-1.05, 0.3, 0.32, 1], [1.05, 0.3, 0.26, 0], [-1.0, -0.25, 0.5, 0], [1.02, -0.22, 0.44, 1]]) candle(A, x, top, z, h, 0.055, WAX.bone, { smoke: sm ? 2 : 0 });
  A.light = [0, top + 1.1, 1.0];
  A.sec('meadow');
  meadow(A, 2.0, 3.8, 42, (x, z) => !(abs(x) < 1.0 && z > 0.6), [0.55, 0.85]);
}

// ----------------------------------------------------------------- 3. Glasswater
function altarBasin(A) {
  const R = A.R;
  A.sec('table');
  // a hexagonal stone floor in two steps
  A.add(polySlab(2.05, 0.2, 6, 3, 0.03), stoneCol(ASTONE, 0.9, 2), 0, [0, 0.02, 0]);
  A.add(polySlab(1.62, 0.14, 6, 5, 0.02), stoneCol(ASTONE, 0.4, 3), 0, [0, 0.19, 0], [0, PI / 6, 0]);
  const FL = 0.26, RIM = 1.22, BR = 0.92;
  A.sec('basin');
  // three curved celadon legs with gold feet
  for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + PI / 2, c = cos(a), s = sin(a);
    A.add(tube([V3(c * 0.72, FL, s * 0.72), V3(c * 0.82, FL + 0.3, s * 0.82), V3(c * 0.6, FL + 0.6, s * 0.6), V3(c * 0.4, RIM - 0.34, s * 0.4)], u => 0.07 * (1 - 0.35 * u), 24, 10), v => mix(CELADON[0], CELADON[1], 0.4 + 0.4 * n3(v.x * 8, v.y * 8, v.z * 8)), 0);
    A.add(ell(0.11, 0.06, 0.11, 14, 8), GOLD, 0.2, [c * 0.72, FL + 0.02, s * 0.72]); }
  // the basin: a broad celadon bowl, the galaxy for water, silver measure marks inside the rim
  A.add(lathe([[0.001, RIM - 0.42], [0.3, RIM - 0.42], [0.62, RIM - 0.32], [0.82, RIM - 0.18], [BR, RIM - 0.04], [BR + 0.04, RIM], [BR + 0.02, RIM + 0.03], [BR - 0.04, RIM + 0.02], [BR - 0.08, RIM - 0.06], [0.7, RIM - 0.22], [0.36, RIM - 0.32], [0.001, RIM - 0.33]], 64),
    (v, nn) => { const r = hypot(v.x, v.z); return r > BR - 0.01 && v.y > RIM - 0.01 ? [GOLD, 0.25] : mix(CELADON[0], CELADON[1], 0.45 + 0.35 * sin(atan2(v.x, v.z) * 18) * sst(0.5, 0.9, r) + 0.2 * n3(v.x * 6, v.y * 6, v.z * 6)); }, 0);
  A.galaxy(new THREE.CircleGeometry(BR - 0.1, 56).rotateX(-PI / 2).translate(0, RIM - 0.1, 0), [0, RIM - 0.1, 0], 0.85);
  for (let k = 0; k < 5; k++) { const a = PI * 0.55 + k * 0.22; A.add(new THREE.BoxGeometry(0.012, 0.05, 0.004), SILVER, k === 3 ? -1.6 : 0.3, [sin(a) * (BR - 0.1), RIM - 0.04 - k * 0.012, cos(a) * (BR - 0.1)], [0, a, 0]); }
  // petals and a few moonstones floating on the water
  for (let k = 0; k < 9; k++) { const a = R() * TAU, d = R() * 0.6, x = cos(a) * d, z = sin(a) * d; A.soup.quad(V3(x, RIM - 0.095, z), V3(x + 0.03, RIM - 0.095, z + 0.015), V3(x + 0.05, RIM - 0.094, z), V3(x + 0.02, RIM - 0.095, z - 0.015), '#f4e4f0', 0.3); }
  medallion(A, 0, RIM - 0.2, 0.81, 0.12, TILE.moth, 0, 0.3);
  A.sec('mothboard');
  // the moth painting on a curved celadon arm rising behind
  { const pts = [V3(0, FL, -0.95), V3(0.05, 1.2, -1.15), V3(0, 2.0, -1.05), V3(0, 2.45, -0.98)]; A.add(tube(pts, u => 0.07 * (1 - 0.3 * u), 28, 10), v => mix(CELADON[0], CELADON[1], 0.5 + 0.3 * n3(v.x * 9, v.y * 9, v.z * 9)), 0);
    board(A, 0, 1.92, -0.93, 1.3, 1.3, 'disc', TILE.pMoth, { frame: 0.04, frameCol: SILVER, frameGlow: 0.25, back: v => mix(CELADON[0], '#1a3a36', 0.6) });
    A.add(new THREE.TorusGeometry(0.73, 0.022, 6, 64), GOLD, 0.3, [0, 2.57, -0.9]);
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; A.add(new THREE.OctahedronGeometry(0.035, 0), '#dff8f0', -1.4, [cos(a) * 0.8, 2.57 + sin(a) * 0.8, -0.88]); } }
  A.sec('ewer');
  // the shell-spouted ewer on its own little stand
  { const ex = -1.3, ez = 0.15; A.add(hewn(0.34, 0.62, 0.34, { seed: 31, chamfer: 0.07 }), stoneCol(ASTONE, 0.3, 31), 0, [ex, FL + 0.31, ez]); const ey = FL + 0.62;
    A.add(lathe([[0.001, 0], [0.09, 0], [0.13, 0.05], [0.15, 0.14], [0.13, 0.24], [0.08, 0.3], [0.07, 0.36], [0.095, 0.4], [0.08, 0.41], [0.001, 0.4]], 32), v => mix(CELADON[0], CELADON[1], 0.4 + 0.5 * sst(0.0, 0.4, v.y - ey) + 0.15 * n3(v.x * 20, v.y * 20, v.z * 20)), 0, [ex, ey, ez]);
    A.add(new THREE.TorusGeometry(0.15, 0.012, 5, 30), GOLD, 0.3, [ex, ey + 0.14, ez], [PI / 2, 0, 0]);
    A.add(tube([V3(ex + 0.12, ey + 0.18, ez), V3(ex + 0.24, ey + 0.3, ez), V3(ex + 0.33, ey + 0.38, ez)], u => 0.03 * (1 - 0.4 * u), 10, 8), CELADON[1], 0);
    A.add(lathe([[0.001, 0], [0.05, 0.005], [0.07, 0.03], [0.001, 0.025]], 10, 0, PI), '#f4e8d8', 0.15, [ex + 0.35, ey + 0.39, ez], [0, 0, -0.6]);
    A.add(tube([V3(ex - 0.12, ey + 0.32, ez), V3(ex - 0.26, ey + 0.28, ez), V3(ex - 0.24, ey + 0.1, ez), V3(ex - 0.13, ey + 0.08, ez)], 0.016, 12, 6), GOLD, 0.2); }
  A.sec('candles');
  // candles on the hexagon's corners, reeds and cattails, a moon-dish of moonstones
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + PI / 6; if (k === 1) continue; candle(A, cos(a) * 1.42, 0.26, sin(a) * 1.42, 0.12 + R() * 0.24, 0.045, k % 2 ? WAX.green : WAX.bone, { drips: 3, smoke: k === 4 ? 1.8 : 0 }); }
  A.sec('reeds');
  for (let k = 0; k < 26; k++) { const a = PI * 0.8 + R() * PI * 1.4, d = 2.2 + R() * 1.2, x = cos(a) * d, z = sin(a) * d, h = 0.6 + R() * 0.7, lean = (R() - 0.5) * 0.3;
    A.soup.quad(V3(x - 0.012, 0, z), V3(x + 0.012, 0, z), V3(x + lean + 0.004, h, z), V3(x + lean - 0.004, h, z), mix(LEAF[0], '#a8b878', R()));
    if (R() < 0.35) { A.add(wire([V3(x, 0, z), V3(x + lean * 0.5, h * 0.6, z), V3(x + lean * 0.9, h * 0.92, z)], 0.006, '#5a6a3a', 0, 6, 4)); A.add(ell(0.022, 0.08, 0.022, 8, 6), '#5a3a24', 0, [x + lean * 0.9, h * 0.92 + 0.04, z]); } }
  A.top = RIM; A.light = [0, 2.1, 1.3];
  A.sec('meadow');
  meadow(A, 2.2, 3.8, 32, (x, z) => hypot(x, z) > 2.15, [0.5, 0.75]);
}

// ----------------------------------------------------------------- 4. Weaver's
function altarLoom(A) {
  const R = A.R, { top, edge } = plinth(A, { w: 2.6, d: 1.25, h: 0.92, seed: 17, pal: WARM, tile: TILE.loom });
  const LZ = -0.3, PX = 0.98, H = 1.95, wood = v => mix(WALNUT[0], WALNUT[2], 0.25 + 0.45 * n3(v.x * 40, v.y * 3, v.z * 40) + 0.2 * sin(v.y * 60 + v.x * 20));
  A.sec('loom');
  // the loom frame: two posts on feet, the cloth beam on top, the breast beam low, a heddle bar between
  for (const sd of [-1, 1]) { A.add(block(0.12, H, 0.12, { bevel: 0.02, rough: 0.006, seed: 3 + sd, seg: 0.05 }), wood, 0, [sd * PX, top + H / 2, LZ]); A.add(block(0.16, 0.1, 0.5, { bevel: 0.02, rough: 0.006, seed: 9 + sd, seg: 0.05 }), wood, 0, [sd * PX, top + 0.05, LZ]);
    A.add(new THREE.SphereGeometry(0.075, 14, 10), BRASS, 0.2, [sd * PX, top + H + 0.06, LZ]); }
  A.add(new THREE.CylinderGeometry(0.06, 0.06, PX * 2 + 0.2, 20), wood, 0, [0, top + H - 0.08, LZ], [0, 0, PI / 2]);
  A.add(new THREE.CylinderGeometry(0.045, 0.045, PX * 2 + 0.1, 16), wood, 0, [0, top + 0.42, LZ + 0.06], [0, 0, PI / 2]);
  A.add(block(PX * 2, 0.06, 0.05, { bevel: 0.015, rough: 0.004, seed: 12, seg: 0.05 }), wood, 0, [0, top + 0.78, LZ + 0.02]);
  // the painted tapestry hanging from the cloth beam, gently rippled
  { const w = 1.72, h = 1.02, g = new THREE.PlaneGeometry(w, h, 24, 14); warp(g, v => { v.z += 0.015 * sin(v.x * 9) * (0.5 - v.y / h); }); A.emblem(g, TILE.pLoom, [0, top + H - 0.14 - h / 2, LZ + 0.02]);
    for (let k = 0; k < 9; k++) A.soup.tri(V3(-w / 2 + (k + 0.2) * w / 9, top + H - 0.14 - h, LZ + 0.03), V3(-w / 2 + (k + 0.8) * w / 9, top + H - 0.14 - h, LZ + 0.03), V3(-w / 2 + (k + 0.5) * w / 9, top + H - 0.22 - h, LZ + 0.03), GOLD, 0.2); }
  // the warp: pale threads from the cloth down to the breast beam
  { const yb = top + 0.44, yt = top + H - 1.18; for (let k = 0; k < 56; k++) { const x = -0.84 + k * 1.68 / 55; A.soup.quad(V3(x - 0.0025, yb, LZ + 0.05), V3(x + 0.0025, yb, LZ + 0.05), V3(x + 0.0025, yt, LZ + 0.025), V3(x - 0.0025, yt, LZ + 0.025), k % 7 === 3 ? '#e8c880' : '#e8dcc8', 0.08); } }
  // four silks crossing down from the heddle to their bobbins on the table
  const SILK = ['#94b26e', '#ecc06a', '#6cb8c4', '#d48cc4'], bx = [-0.48, -0.16, 0.16, 0.48];
  for (let k = 0; k < 4; k++) { const from = V3(-0.6 + k * 0.4, top + 0.78, LZ + 0.06), to = V3(bx[3 - k], top + 0.14, 0.26);
    A.add(tube([from, V3(from.x * 0.7, top + 0.6, LZ + 0.2), V3((from.x + to.x) / 2, top + 0.4, 0.05), V3(to.x * 0.9, top + 0.22, 0.2), to], 0.008, 28, 5), SILK[k], -0.8); }
  for (let k = 0; k < 4; k++) { const x = bx[k], z = 0.26; A.add(lathe([[0.001, 0], [0.05, 0], [0.05, 0.02], [0.025, 0.03], [0.025, 0.11], [0.05, 0.12], [0.05, 0.14], [0.001, 0.14]], 18), wood, 0, [x, top, z]);
    A.add(new THREE.CylinderGeometry(0.04, 0.042, 0.075, 18, 3), SILK[3 - k], -0.4, [x, top + 0.07, z]); A.add(new THREE.CylinderGeometry(0.022, 0.03, 0.03, 10), '#e8dcc8', 0, [x - 0.04, top + 0.015, z + 0.085]); }
  // the shuttle laid across the table, the roundel on the cloth beam, dye cups, a basket of yarn
  A.add(warp(ell(0.26, 0.035, 0.05, 20, 8), v => { v.x *= 1; v.y *= 1 - 0.3 * Math.pow(abs(v.x) / 0.26, 2); }), wood, 0, [0.72, top + 0.035, -0.06], [0, 0.5, 0]);
  medallion(A, 0, top + H + 0.15, LZ + 0.02, 0.17, TILE.loom, 0, 0.3);
  A.sec('dyecups');
  for (let k = 0; k < 3; k++) { const x = -0.95 + k * 0.17, z = 0.16 + (k % 2) * 0.12; A.add(lathe([[0.001, 0], [0.05, 0], [0.06, 0.07], [0.055, 0.075], [0.045, 0.01], [0.001, 0.01]], 18), '#c8b8a8', 0, [x, top, z]); A.add(new THREE.CircleGeometry(0.047, 18).rotateX(-PI / 2), SILK[k], -0.9, [x, top + 0.06, z]); }
  A.sec('basket');
  { const bxk = 1.85, bzk = 0.78; A.add(lathe([[0.001, 0], [0.24, 0], [0.32, 0.25], [0.33, 0.27], [0.3, 0.27], [0.22, 0.03], [0.001, 0.03]], 24), v => mix('#6a4a2a', '#c09a5a', 0.5 + 0.5 * sin(v.y * 120) * sin(atan2(v.x, v.z) * 24)), 0, [bxk, 0, bzk]);
    for (let k = 0; k < 4; k++) { const a = k * 1.7, x = bxk + cos(a) * 0.13 * (k ? 1 : 0), z = bzk + sin(a) * 0.13 * (k ? 1 : 0), y = 0.22 + (k ? 0 : 0.06); A.add(ell(0.11, 0.1, 0.11, 18, 12), SILK[k], -0.3, [x, y, z]);
      const pts = []; for (let q = 0; q < 40; q++) { const t = q / 40 * TAU * 3, u = q / 40; pts.push(V3(x + cos(t) * 0.112 * sin(u * PI + 0.2), y + (u - 0.5) * 0.2, z + sin(t) * 0.112 * sin(u * PI + 0.2))); } A.add(tube(pts, 0.004, 60, 3), mix(SILK[k], '#ffffff', 0.3), -0.3); } }
  A.sec('runner');
  runner(A, { w: 0.7, back: 0.5, drop: 0.6, top, edge, x: 0, cols: ['#3a1c4a', '#7a3a6a'] });
  A.sec('candles');
  for (const [x, z, h, sm] of [[-1.12, -0.3, 0.56, 1], [-1.1, 0.32, 0.26, 0], [1.12, -0.32, 0.48, 0], [1.14, 0.3, 0.3, 1]]) candle(A, x, top, z, h, 0.058, WAX.bone, { smoke: sm ? 2.1 : 0 });
  A.light = [0, top + 1.0, 1.1];
  A.sec('meadow');
  meadow(A, 2.1, 3.8, 40, (x, z) => !(abs(x) < 1.0 && z > 0.6) && hypot(x - 1.85, z - 0.78) > 0.5, [0.45, 0.85]);
}

// ----------------------------------------------------------------- 5. Star Orrery
function altarOrrery(A) {
  const R = A.R;
  A.sec('table');
  // a geared round base in two steps, studded with gold stars
  A.add(polySlab(1.85, 0.22, 24, 1, 0.012, 48), v => mix('#3a3a5a', '#7a7aa0', 0.45 + 0.4 * fbm(v.x * 2, v.y * 4, v.z * 2)), 0, [0, 0.05, 0]);
  A.add(polySlab(1.38, 0.2, 12, 4, 0.01), stoneCol(['#3e3c56', '#8a88aa'], 0.25, 6), 0, [0, 0.26, 0]);
  for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; A.add(star5(0.05, 0.01, 4, 0.35), GOLD, -0.9, [sin(a) * 1.35, 0.26, cos(a) * 1.35], [0, a, 0]); }
  A.sec('pedestal');
  // the pedestal: a turned column with a brass cup
  A.add(lathe([[0.001, 0.36], [0.42, 0.36], [0.4, 0.44], [0.26, 0.5], [0.2, 0.62], [0.17, 0.95], [0.19, 1.05], [0.28, 1.12], [0.34, 1.2], [0.36, 1.26], [0.3, 1.28], [0.001, 1.27]], 40),
    v => v.y > 1.08 ? [mix('#8a6028', BRASS, 0.5 + 0.5 * sin(v.y * 160)), -0.2] : mix('#3e3c56', '#9a98ba', 0.4 + 0.4 * sin(atan2(v.x, v.z) * 16) * sst(0.6, 0.9, v.y) + 0.2 * n3(v.x * 9, v.y * 9, v.z * 9)), 0);
  medallion(A, 0, 0.78, 0.19, 0.12, TILE.orrery, 0, 0.3);
  const C0 = [0, 2.12, 0];
  A.sec('orrery');
  // fixed frame: two curved brass arms holding the meridian ring, the horizon ring with ticks
  for (const sd of [-1, 1]) A.add(tube([V3(sd * 0.25, 1.25, 0), V3(sd * 0.62, 1.4, 0), V3(sd * 0.88, 1.85, 0), V3(sd * 0.92, 2.12, 0)], u => 0.03 * (1 - 0.3 * u), 20, 8), BRASS, 0.15);
  A.add(new THREE.TorusGeometry(0.92, 0.024, 8, 96), BRASS, 0.25, C0);
  A.add(new THREE.TorusGeometry(0.96, 0.03, 8, 96), BRASS, 0.2, C0, [PI / 2, 0, 0]);
  for (let k = 0; k < 36; k++) { const a = k / 36 * TAU; A.add(new THREE.BoxGeometry(0.008, 0.012, k % 3 ? 0.05 : 0.09), '#f4e0a8', 0.4, [sin(a) * 0.98, C0[1] + 0.032, cos(a) * 0.98], [0, a, 0]); }
  A.add(new THREE.SphereGeometry(0.05, 12, 8), BRASS, 0.3, [0, C0[1] + 0.95, 0]);
  // the heart: a small sphere of galaxy at the centre (static: it swirls by itself)
  A.galaxy(new THREE.SphereGeometry(0.24, 28, 20).translate(...C0), C0, 0.24);
  // turning rings: the ecliptic, two inner orbits with their planets, and the transit hand
  movingPart(A, C0, { axis: 'y', speed: 0.35 }, () => {
    A.add(new THREE.TorusGeometry(0.76, 0.02, 6, 90), v => [mix('#9a7a3a', BRASS, 0.6), -0.5], 0, C0, [PI / 2 - 0.41, 0, 0]);
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, p = V3(cos(a) * 0.76, 0, sin(a) * 0.76).applyAxisAngle(V3(1, 0, 0), -0.41); A.add(new THREE.OctahedronGeometry(0.018, 0), '#e8e0ff', -1.4, [C0[0] + p.x, C0[1] + p.y, C0[2] + p.z]); }
    for (const [r, tilt, col, pr, pa] of [[0.58, 0.9, '#7ac0c8', 0.06, 0.8], [0.44, -0.6, '#e8a0c0', 0.05, 2.6]]) {
      A.add(new THREE.TorusGeometry(r, 0.012, 6, 72), SILVER, -0.4, C0, [PI / 2, 0, tilt, 'ZYX']);
      const p = V3(cos(pa) * r, 0, sin(pa) * r).applyAxisAngle(V3(0, 0, 1), tilt); A.add(new THREE.SphereGeometry(pr, 14, 10), col, -0.9, [C0[0] + p.x, C0[1] + p.y, C0[2] + p.z]);
    }
  });
  movingPart(A, C0, { axis: 'y', speed: -0.9 }, () => {
    A.add(new THREE.BoxGeometry(0.012, 0.012, 0.86), '#f4f0ff', -0.8, [0, C0[1], 0.43]);
    A.add(new THREE.ConeGeometry(0.035, 0.09, 4), '#f4f0ff', -1.0, [0, C0[1], 0.9], [PI / 2, 0, 0]);
    A.add(new THREE.SphereGeometry(0.028, 10, 8), BRASS, 0.3, C0);
  });
  A.sec('chart');
  // the star chart behind, on a stand
  A.add(tube([V3(0, 0.36, -1.12), V3(0, 1.2, -1.15), V3(0, 1.6, -1.12)], 0.05, 10, 8), BRASS, 0.1);
  board(A, 0, 1.2, -1.08, 2.4, 2.4, 'oct', TILE.pOrrery, { frame: 0.04, back: v => mix('#20204a', '#40406a', 0.5 + 0.5 * n3(v.x * 5, v.y * 5, v.z * 5)) });
  A.sec('candles');
  // violet crystals and candles round the lower step
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + 0.2, d = 1.62, x = sin(a) * d, z = cos(a) * d;
    if (k % 2) candle(A, x, 0.16, z, 0.14 + R() * 0.24, 0.048, WAX.plum, { drips: 3, smoke: k === 3 ? 2 : 0 });
    else { const h = 0.18 + R() * 0.2; A.add(new THREE.OctahedronGeometry(1, 0), v => [mix('#5a3a9a', '#d8c0ff', 0.4 + v.y), -1.0], 0, [x, 0.16 + h * 0.5, z], [R() * 0.3, R() * 3, R() * 0.3], [0.06, h, 0.06]); } }
  A.top = 1.28; A.light = [0, 2.3, 1.3];
  A.sec('meadow');
  meadow(A, 2.1, 3.8, 36, (x, z) => hypot(x, z) > 2.0 && !(abs(x) < 1.3 && z < -0.8), [0.5, 0.85]);
}

// ----------------------------------------------------------------- 6. Alderroot
function altarGraft(A) {
  const R = A.R, top = A.top = 0.86, RT = 1.0;
  A.sec('table');
  // the living stump: flared, ridged, cut flat with growth rings
  const prof = [[1.4, -0.12], [1.28, 0.02], [1.14, 0.2], [1.05, 0.45], [RT + 0.01, 0.78], [RT, 0.84], [RT - 0.04, top]]; for (let r = 0.9; r > 0.05; r -= 0.08) prof.push([r, top + 0.004 * sin(r * 40)]); prof.push([0.001, top]);
  const st = lathe(prof, 120);
  warp(st, v => { const a = atan2(v.x, v.z), r = hypot(v.x, v.z); if (v.y < top - 0.01 || r > RT - 0.05) { const flare = sst(0.5, -0.1, v.y), k = 1 + (0.05 + 0.12 * flare) * sin(a * 8 + 2 * sin(v.y * 3)) + 0.03 * sin(a * 29 + v.y * 5) + 0.03 * fbm(v.x * 3, v.y * 3, v.z * 3); v.x *= k; v.z *= k; } });
  A.add(st, (v, n) => { const r = hypot(v.x, v.z), a = atan2(v.x, v.z);
    if (v.y > top - 0.012 && r < RT) return [mix('#8a6a4a', '#d8b888', 0.5 + 0.5 * sin(r * 62 + 2 * n3(v.x * 3, 0, v.z * 3))), 0];
    return mix('#3a3024', '#8a7a5a', 0.45 + 0.5 * sin(a * 8 + 2 * sin(v.y * 3)) * 0.6 + 0.3 * fbm(v.x * 6, v.y * 2, v.z * 6)).lerp(C(MOSS), 0.75 * sst(0.2, 0.8, n.y) * sst(0.5, 0.1, v.y)); });
  groundRoots(A, 13, a => V3(cos(a) * 1.15, 0.3, sin(a) * 1.15), 2.0, 0.12, 5);
  A.sec('grafts');
  // the spring on the left, the dry bud on the right, three grafts between
  A.add(lathe([[0.001, 0], [0.2, 0], [0.24, 0.05], [0.25, 0.09], [0.22, 0.09], [0.18, 0.04], [0.001, 0.04]], 28), stoneCol(ASTONE, 0.4, 4), 0, [-0.68, top, 0.12]);
  A.add(new THREE.CircleGeometry(0.2, 28).rotateX(-PI / 2), '#6ad8b0', -1.6, [-0.68, top + 0.075, 0.12]);
  { const bxp = 0.7, bz = 0.14; A.add(wire([V3(bxp, top, bz), V3(bxp + 0.03, top + 0.14, bz), V3(bxp - 0.02, top + 0.26, bz + 0.02)], 0.014, '#5a4a30', 0, 8, 6));
    A.add(warp(ell(0.045, 0.08, 0.045, 12, 10), v => { v.x *= 1 - 0.5 * sst(0, 0.08, v.y); v.z *= 1 - 0.5 * sst(0, 0.08, v.y); }), v => [mix('#7a9a4a', '#e8a0b8', sst(-0.02, 0.06, v.y - top - 0.27)), -0.6], 0, [bxp - 0.02, top + 0.3, bz + 0.02]);
    for (const sd of [-1, 1]) A.soup.quad(V3(bxp, top + 0.12, bz), V3(bxp + sd * 0.05, top + 0.16, bz + 0.03), V3(bxp + sd * 0.1, top + 0.14, bz), V3(bxp + sd * 0.05, top + 0.11, bz - 0.02), LEAF[1], 0.05); }
  for (let k = 0; k < 3; k++) { const x = -0.3 + k * 0.3, z = 0.2;
    A.add(new THREE.CylinderGeometry(0.13, 0.14, 0.05, 28, 1), v => mix('#6a4a2a', '#b08a5a', 0.5 + 0.5 * sin(hypot(v.x - x, v.z - z) * 120)), 0, [x, top + 0.025, z]);
    const pts = []; for (let q = 0; q <= 8; q++) { const t = q / 8; pts.push(V3(x + (t - 0.5) * 0.2, top + 0.056, z + sin(t * PI * 2 + k) * 0.05)); } A.add(tube(pts, 0.012, 16, 5), '#a8f070', -1.6);
    A.add(new THREE.CylinderGeometry(0.012, 0.016, 0.07, 8), '#e8d8b8', 0.1, [x + 0.09, top + 0.085, z + 0.06]); A.add(new THREE.SphereGeometry(0.022, 10, 8), '#f4ecdc', 0.2, [x + 0.09, top + 0.125, z + 0.06]); }
  A.sec('boughs');
  // the living arch: two boughs rising behind the stump and twining at the top, in leaf
  const ap = sd => [V3(sd * 0.95, 0.3, -0.5), V3(sd * 1.12, 1.2, -0.62), V3(sd * 1.0, 2.2, -0.7), V3(sd * 0.55, 2.95, -0.7), V3(sd * 0.05, 3.15, -0.7), V3(-sd * 0.25, 3.05, -0.68)];
  for (const sd of [-1, 1]) { const g = bough(A, ap(sd), u => 0.11 * (1 - u * 0.7), 3 + sd, 60, 10, { moss: 0.6 }); leavesAlong(A, g.userData.curve, 260, 0.17); }
  // the tree painting framed inside the arch, and the tree roundel hung from the crown
  A.sec('archboard');
  board(A, 0, top - 0.02, -0.62, 1.6, 2.2, 'arch', TILE.pTree, { frame: 0.035, frameCol: '#a8844a' });
  A.sec('boughs');
  A.add(wire([V3(0, 3.08, -0.62), V3(0, 2.92, -0.55), V3(0, 2.82, -0.52)], 0.005, GOLD, 0.2, 6, 4));
  medallion(A, 0, 2.62, -0.5, 0.2, TILE.tree, 0, 0.35);
  A.sec('candles');
  // beeswax candles on the root knees, teal shelf fungi, ferns
  for (let k = 0; k < 6; k++) { const a = -1.5 + k * 0.6, d = 1.25; candle(A, sin(a) * d, 0.1, cos(a) * d, 0.12 + R() * 0.2, 0.045, WAX.bone, { drips: 3, smoke: k === 2 ? 2 : 0 }); }
  A.sec('fungi');
  for (let k = 0; k < 6; k++) { const a = -1.2 - k * 0.16, y = 0.2 + k * 0.09, r = 0.16 + R() * 0.1, rs = 1.08 - y * 0.08;
    const g = lathe([[0.001, -0.04], [r * 0.6, -0.03], [r, 0.01], [r * 0.8, 0.035], [0.001, 0.05]], 14, 0, PI); A.add(g, v => v.y < 0 ? [mix('#e8f6d8', CAP.teal, 0.5), 0.8] : mix('#7a8a6a', '#d8d0b0', 0.6), 0, [sin(a) * rs, y, cos(a) * rs], [0, a - PI / 2, 0]); }
  A.sec('plants');
  for (let k = 0; k < 8; k++) { const a = R() * TAU, d = 2.0 + R() * 1.2; fern(A, cos(a) * d, 0, sin(a) * d, 1 + R() * 0.5); }
  A.light = [0, 1.8, 1.2];
  A.sec('meadow');
  meadow(A, 2.0, 3.8, 32, (x, z) => hypot(x, z) > 1.9, [0.4, 0.8]);
}

const KINDS = { moon: altarMoon, root: altarRoot, stump: altarStump, glowcap: altarGlowcap, thorn: altarThorn, stone: altarMoon,
  votive: altarVotive, bell: altarBell, basin: altarBasin, loom: altarLoom, orrery: altarOrrery, graft: altarGraft };

// ---------------------------------------------------------------- materials
// everything solid on an altar: vertex colour + glow, where negative glow answers to the altar being kindled
function altarMat(lit, side = THREE.FrontSide) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side });
  m.onBeforeCompile = sh => {
    sh.uniforms.uLit = lit;
    sh.vertexShader = 'attribute float glow;\nvarying float vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    sh.fragmentShader = 'uniform float uLit;\nvarying float vGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * (vGlow >= 0.0 ? vGlow : -vGlow * (0.1 + 0.9 * uLit));')
      // a cool rim and a little self-light, so the altar reads against the bright night meadow
      .replace('#include <opaque_fragment>', 'outgoingLight += vec3(0.5, 0.55, 1.0) * pow(1.0 - saturate(abs(dot(normalize(normal), normalize(vViewPosition)))), 2.6) * 0.22 + diffuseColor.rgb * 0.2;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'altar2b';
  return m;
}
// the painted boards and roundels: the painting atlas, faintly self-lit so it reads at night, brighter when kindled
function paintedMat() { const tex = paintingsTexture(); return new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.16, roughness: 0.6, metalness: 0.05, side: THREE.DoubleSide }); }
const FLAME = (lit) => new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime, uLit: lit }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `attribute vec4 base; uniform float uTime,uLit; varying float vH; varying float vR;
    void main(){ vec3 p=position-base.xyz; float h=clamp(p.y/0.2,0.,1.); vH=h; vR=length(p.xz)/0.03;
      float f=sin(uTime*13.+base.w)*0.5+sin(uTime*23.+base.w*3.)*0.3; p.x+=f*0.008*h*h; p.z+=cos(uTime*11.+base.w)*0.006*h*h; p.y*=1.+0.12*f;
      p*=uLit; gl_Position=projectionMatrix*modelViewMatrix*vec4(base.xyz+p,1.); }`,
  fragmentShader: `varying float vH; varying float vR; void main(){ vec3 core=vec3(1.,0.95,0.85), edge=vec3(0.85,0.45,1.);
    vec3 c=mix(core,edge,smoothstep(0.15,0.8,vH)+vR*0.4); gl_FragColor=vec4(c*2.6,1.); }`,
});
// violet smoke: soft-edged ribbons that sway, fade in above the flame and thin out at the top
const SMOKE = (lit) => new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime, uLit: lit }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: `uniform float uTime; varying float vU; varying float vA;
    void main(){ vU=uv.x; vec3 p=position; float s=vU*vU; p.x+=(sin(uTime*0.8+p.y*2.1+p.z*3.)*0.13+sin(uTime*1.7+p.y*5.)*0.04)*s; p.z+=cos(uTime*0.6+p.y*1.7+p.x*2.)*0.11*s;
      vec4 mv=modelViewMatrix*vec4(p,1.); vA=abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz))); gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform float uTime,uLit; varying float vU; varying float vA;
    void main(){ float a=smoothstep(0.,0.1,vU)*(1.-smoothstep(0.55,1.,vU))*(0.62+0.38*sin(vU*22.-uTime*1.6))*pow(vA,1.6);
      gl_FragColor=vec4(mix(vec3(0.78,0.5,1.),vec3(0.42,0.24,0.9),vU)*a*0.46*uLit,1.); }`,
});
const GALAXY = new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime },
  vertexShader: `attribute vec4 ctr; varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP=(position-ctr.xyz)/ctr.w; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform float uTime; varying vec3 vP; varying vec3 vN; varying vec3 vV;
    float h(vec3 p){ p=fract(p*0.3183+.1)*17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
    void main(){ vec3 p=vP*9.; float a=atan(p.z,p.x)+uTime*0.15+length(p.xz)*0.4; vec3 q=vec3(cos(a),p.y*0.4,sin(a))*length(p.xz);
      float neb=n3(q*1.3)*0.6+n3(q*3.1)*0.3+n3(q*7.)*0.1; float arm=pow(0.5+0.5*sin(a*2.-length(p.xz)*1.5),3.);
      vec3 c=vec3(0.02,0.01,0.05)+mix(vec3(0.45,0.06,0.8),vec3(0.2,0.8,0.85),neb)*neb*arm*2.2+vec3(0.9,0.7,1.)*smoothstep(0.55,0.,length(p.xz))*0.25*arm;
      float st=step(0.975,h(floor(vP*90.)))*(0.6+0.4*sin(uTime*3.+h(floor(vP*90.))*40.)); c+=st*vec3(1.,0.95,1.)*1.8;
      float fr=pow(1.-abs(dot(normalize(vN),normalize(vV))),3.); c+=fr*vec3(0.55,0.35,1.)*0.45;
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

const triCount = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
export class Altars {
  constructor(scene, world, parts) {
    this.parts = parts; this.world = world;
    this.list = ALTARS.map((def, i) => {
      const A = new Build(101 + i * 17); (KINDS[def.kind] || altarMoon)(A); A.sec('table');
      const sg = A._soup.geo(); if (sg) A.bins.thin.push(sg);
      const y = world.h(def.x, def.z);
      const grp = new THREE.Group(); grp.position.set(def.x, y - 0.04, def.z); grp.rotation.y = def.rot || 0; scene.add(grp);
      const lit = { value: 0 }; let tris = 0, draws = 0;
      const add = (g, m) => { if (!g) return null; const ms = new THREE.Mesh(g, m); ms.frustumCulled = false; grp.add(ms); tris += triCount(g); draws++; return ms; };
      add(merged(A.solid), altarMat(lit)); add(merged(A.thin), altarMat(lit, THREE.DoubleSide));
      add(merged(A.flames), FLAME(lit)); add(merged(A.smokes, true), SMOKE(lit)); add(merged(A.gal), GALAXY);
      const embMat = A.emb.length ? paintedMat() : null; if (embMat) add(merged(A.emb, true), embMat);
      // the shared skull (not every altar has one)
      let skMat = null;
      if (A.skull) { skMat = skullMaterial(); const sk = add(skullGeometry(), skMat); sk.position.set(...A.skull.pos); sk.rotation.set(SKULL_TILT, A.skull.yaw, 0, 'YXZ'); sk.scale.setScalar(A.skull.S); }
      // parts that move once the altar is kindled (bells, orrery rings)
      const spins = A.spin.map(s => { const m = add(merged(s.list), altarMat(lit)); m.position.set(...s.pivot); return { ...s, m }; });
      const light = new THREE.PointLight('#ffc0e8', 0, 13, 1.2); light.position.set(...A.light); grp.add(light);
      const o = { ...def, i, y, grp, lit, skMat, embMat, spins, light, kindled: false, top: A.top, tris, draws, skullTris: A.skull ? SKULL_META.tris : 0, radius: 1.4 };
      o.alive = () => !o.kindled;
      o.point = () => new THREE.Vector3(def.x, y + A.top + 0.55, def.z);
      o.altar = true;
      return o;
    });
  }
  kindle(o) {
    if (o.kindled) return false;
    o.kindled = true;
    const p = o.point();
    this.parts.burst(p, COL.free, 120, 6, 0.5, 1.6, 2);
    this.parts.burst(p, [0.8, 0.5, 1], 80, 4, 0.45, 1.4, 3);
    return true;
  }
  update(dt, t, playerPos, heal) {
    for (const o of this.list) {
      const d = Math.hypot(playerPos.x - o.x, playerPos.z - o.z);
      o.grp.visible = d < 260;
      const target = o.kindled ? 1 : 0;
      o.lit.value += (target - o.lit.value) * Math.min(1, dt * 2.5);
      if (o.skMat) o.skMat.userData.glow.value = 0.3 + o.lit.value * (2.5 + 0.45 * Math.sin(t * 2 + o.i));
      if (o.embMat) o.embMat.emissiveIntensity = 0.16 + 0.5 * o.lit.value;
      if (d < 120) for (const s of o.spins) { const k = 0.08 + 0.92 * o.lit.value; if (s.swing) { s.ph += dt * s.speed; s.m.rotation[s.axis] = Math.sin(s.ph) * s.swing * k; } else s.m.rotation[s.axis] += dt * s.speed * k; }
      o.light.intensity = o.lit.value * (3.2 + Math.sin(t * 9 + o.i) * 0.25 + Math.sin(t * 17) * 0.12) * (d < 60 ? 1 : 0);
      if (o.kindled && d < 5) heal(dt);
      if (!o.kindled && d < 30 && Math.random() < dt * 3) this.parts.emit(o.x + (Math.random() - 0.5) * 2, o.y + o.top + 0.5, o.z + (Math.random() - 0.5), 0, 0.4, 0, [0.6, 0.4, 0.9], 0.25, 1.5, 0.5);
    }
  }
  get tris() { return this.list.reduce((a, o) => a + o.tris, 0); }
}

// ================================================================= the kit, shared with the Altar Workshop
// Build a piece once into merged geometry (pieceGeometry), then make as many placed copies as you like (pieceInstance).
export function kitMaterials(lit) {
  return { solid: altarMat(lit), thin: altarMat(lit, THREE.DoubleSide), flame: FLAME(lit), smoke: SMOKE(lit), galaxy: GALAXY, painted: paintedMat(), skull: skullMaterial(), lit };
}
// build(A, opts) adds the parts; only = a Set of section names to keep (or null for all).
// center: { xz: true } moves the piece so its middle is over the origin; y: 'min' sets its lowest point on the origin.
export function pieceGeometry(build, seed = 1, opts = {}, only = null, center = null) {
  const A = new Build(seed, only); build(A, opts); A.only = null;
  const B = A.bins, sg = A._soup.geo(); if (sg) B.thin.push(sg);
  const out = { solid: merged(B.solid), thin: merged(B.thin), flames: merged(B.flames), smoke: merged(B.smokes, true), galaxy: merged(B.gal), painted: B.emb.length ? merged(B.emb, true) : null,
    skull: A._skull ? { pos: A._skull.pos.slice(), S: A._skull.S, yaw: A._skull.yaw } : null, top: A.top, meta: A.meta || null,
    spins: B.spin.map(s => ({ geo: merged(s.list), pivot: s.pivot.slice(), axis: s.axis, speed: s.speed, swing: s.swing, ph: s.ph })) };
  // where its bounds are, so it can be centred and framed
  const box = new THREE.Box3(), gb = new THREE.Box3();
  for (const k of ['solid', 'thin', 'galaxy', 'painted']) if (out[k]) { out[k].computeBoundingBox(); box.union(out[k].boundingBox); }
  for (const s of out.spins) if (s.geo) { s.geo.computeBoundingBox(); gb.copy(s.geo.boundingBox).translate(V3(...s.pivot)); box.union(gb); }
  if (out.skull) { const g = skullGeometry(); gb.copy(g.boundingBox); const m = new THREE.Matrix4().compose(V3(...out.skull.pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(SKULL_TILT, out.skull.yaw, 0, 'YXZ')), V3(out.skull.S, out.skull.S, out.skull.S)); gb.applyMatrix4(m); box.union(gb); }
  if (center && !box.isEmpty()) {
    const c = box.getCenter(V3()), d = V3(center.xz ? -c.x : 0, center.y === 'min' ? -box.min.y : typeof center.y === 'number' ? -center.y : 0, center.xz ? -c.z : 0);
    for (const k of ['solid', 'thin', 'flames', 'smoke', 'galaxy', 'painted']) { const g = out[k]; if (!g) continue; g.translate(d.x, d.y, d.z);
      for (const an of ['base', 'ctr']) { const a = g.attributes[an]; if (a) for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) + d.x, a.getY(i) + d.y, a.getZ(i) + d.z); } g.computeBoundingSphere(); }
    for (const s of out.spins) { s.pivot[0] += d.x; s.pivot[1] += d.y; s.pivot[2] += d.z; }
    if (out.skull) { out.skull.pos[0] += d.x; out.skull.pos[1] += d.y; out.skull.pos[2] += d.z; }
    box.translate(d); out.shift = d; if (out.meta) { if (out.meta.top != null) out.meta.top += d.y; if (out.meta.front != null) out.meta.front += d.z; }
  }
  out.box = box;
  const fl = out.flames; out.lights = []; if (fl) { const b = fl.attributes.base, seen = new Set(); for (let i = 0; i < b.count; i++) { const key = b.getX(i).toFixed(3) + b.getY(i).toFixed(3) + b.getZ(i).toFixed(3); if (!seen.has(key)) { seen.add(key); out.lights.push([b.getX(i), b.getY(i), b.getZ(i)]); } } }
  let tris = 0; for (const k of ['solid', 'thin', 'flames', 'smoke', 'galaxy', 'painted']) if (out[k]) tris += triCount(out[k]);
  for (const s of out.spins) if (s.geo) tris += triCount(s.geo); if (out.skull) tris += SKULL_META.tris; out.tris = tris;
  return out;
}
// surfaces: the meshes you can place things on. Returns the group, plus its moving parts for the animation loop.
export function pieceInstance(G, M) {
  const grp = new THREE.Group(), surfaces = [], spins = [];
  const add = (g, m, surf, shadow = true) => { if (!g) return null; const ms = new THREE.Mesh(g, m); ms.castShadow = shadow; ms.receiveShadow = shadow; grp.add(ms); if (surf) surfaces.push(ms); return ms; };
  add(G.solid, M.solid, true); add(G.thin, M.thin, true); add(G.flames, M.flame, false, false); add(G.smoke, M.smoke, false, false); add(G.galaxy, M.galaxy, true, false); add(G.painted, M.painted, true);
  if (G.skull) { const sk = add(skullGeometry(), M.skull, true); sk.position.set(...G.skull.pos); sk.rotation.set(SKULL_TILT, G.skull.yaw, 0, 'YXZ'); sk.scale.setScalar(G.skull.S); }
  for (const s of G.spins) { const m = add(s.geo, M.solid, true); if (m) { m.position.set(...s.pivot); spins.push({ ...s, m, ph: s.ph || 0 }); } }
  return { grp, surfaces, spins };
}
export function animateSpins(spins, dt, lit) {
  const k = 0.08 + 0.92 * lit; for (const s of spins) { if (s.swing) { s.ph += dt * s.speed; s.m.rotation[s.axis] = Math.sin(s.ph) * s.swing * k; } else s.m.rotation[s.axis] += dt * s.speed * k; }
}
export const KIT = {
  THREE, Build, pt, merged, block, rock, crescent, star5, wire, placeSkull, candle, glowcap, glowcapCluster, flower, fern, meadow, bough, groundRoots, mossOn, vessel, runner, moonPhases, runeRow,
  hewn, polySlab, medallion, board, movingPart, plinth, oathLamp, briar, leavesAlong, bellGeo, stoneCol, barkCol, mix, n3, fbm, sst, C, flameGeo, smokeGeo,
  STONE, BASALT, MOSS, MOSS2, BARK, HEART, WOOD, GOLD, IRON, MOON, WAX, CAP, ASTONE, SLATE, WARM, ATRIM, BRONZE, BRASS, SILVER, CELADON, WALNUT, LEAF, TILE, KINDS,
};
