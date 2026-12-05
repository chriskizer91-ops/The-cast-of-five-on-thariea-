// Painted pieces for the Astra-style altar sites: enamel roundels and painted retable panels.
// Everything is drawn here in code on one 2048 x 2048 canvas, a 4 x 4 grid of 512 px tiles.
//   tiles 0-5   roundels (round enamel medallions with a gold rim)
//   tiles 6-11  panels (the painted boards behind each altar)
//   tile 12     a plain warm enamel for small plaques
import * as THREE from 'three';

export const TILE = {
  flame: 0, bell: 1, moth: 2, loom: 3, orrery: 4, tree: 5,
  pFlame: 6, pBell: 7, pMoth: 8, pLoom: 9, pOrrery: 10, pTree: 11, plain: 12,
};
const S = 512, TAU = Math.PI * 2;
const GOLD = '#e2b86e', GOLD2 = '#fbe0a2', IVORY = '#f4e6cc', DARK = '#140e1c';

function rng(seed) { let s = seed | 0 || 1; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

function stars(c, n, seed, x0 = 0, y0 = 0, w = S, h = S, big = 1) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = x0 + R() * w, y = y0 + R() * h, r = (R() < 0.08 ? 2.6 : R() < 0.3 ? 1.5 : 0.9) * big;
    c.fillStyle = R() < 0.25 ? '#ffe9b8' : R() < 0.5 ? '#e7d8ff' : '#ffffff'; c.globalAlpha = 0.45 + R() * 0.55;
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    if (r > 2) { c.globalAlpha = 0.35; c.fillRect(x - r * 3, y - 0.5, r * 6, 1); c.fillRect(x - 0.5, y - r * 3, 1, r * 6); }
  }
  c.globalAlpha = 1;
}
function star4(c, x, y, r, col = GOLD2) {
  c.fillStyle = col; c.beginPath();
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU - Math.PI / 2, rr = i % 2 ? r * 0.28 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.closePath(); c.fill();
}
function glow(c, x, y, r, col, a = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.globalAlpha = a; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.globalAlpha = 1;
}
// fine brush texture: thin translucent strokes so flat colour reads as paint
function brush(c, seed, n = 900, a = 0.05) {
  const R = rng(seed); c.lineWidth = 1.2;
  for (let i = 0; i < n; i++) {
    const x = R() * S, y = R() * S, l = 6 + R() * 18, an = (R() - 0.5) * 0.8;
    c.strokeStyle = R() < 0.5 ? `rgba(255,240,220,${a})` : `rgba(0,0,0,${a * 1.4})`;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); c.stroke();
  }
}
function weave(c, seed, a = 0.09) { // horizontal weft lines and faint warp, for tapestry
  const R = rng(seed);
  for (let y = 0; y < S; y += 3) { c.fillStyle = `rgba(0,0,0,${a * (0.6 + R() * 0.8)})`; c.fillRect(0, y, S, 1); }
  for (let x = 0; x < S; x += 4) { c.fillStyle = `rgba(255,235,210,${a * 0.5})`; c.fillRect(x, 0, 1, S); }
}

// ---------------------------------------------------------------- roundels
function roundelBase(c, inner, outer, seed) {
  const g = c.createRadialGradient(S * 0.45, S * 0.4, 20, S / 2, S / 2, S * 0.5);
  g.addColorStop(0, inner); g.addColorStop(1, outer); c.fillStyle = g; c.fillRect(0, 0, S, S);
  stars(c, 90, seed, 40, 40, S - 80, S - 80, 0.9);
  // gold rims: outer band with beads, inner fine ring
  c.strokeStyle = GOLD; c.lineWidth = 26; c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 15, 0, TAU); c.stroke();
  c.strokeStyle = GOLD2; c.lineWidth = 3; c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 6, 0, TAU); c.stroke();
  c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 26, 0, TAU); c.stroke();
  c.fillStyle = '#8a5a2a'; for (let k = 0; k < 36; k++) { const a = k / 36 * TAU; c.beginPath(); c.arc(S / 2 + Math.cos(a) * (S / 2 - 15), S / 2 + Math.sin(a) * (S / 2 - 15), 4.5, 0, TAU); c.fill(); }
  c.strokeStyle = GOLD; c.lineWidth = 2.5; c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 48, 0, TAU); c.stroke();
  // tiny dots around the inner ring
  c.fillStyle = GOLD2; for (let k = 0; k < 60; k++) { const a = k / 60 * TAU; c.beginPath(); c.arc(S / 2 + Math.cos(a) * (S / 2 - 60), S / 2 + Math.sin(a) * (S / 2 - 60), 1.6, 0, TAU); c.fill(); }
}
const R0 = {
  flame(c) { // a candle flame between two curling ram horns
    roundelBase(c, '#6a1830', '#2a0814', 11); glow(c, 256, 230, 150, 'rgba(255,190,110,0.55)');
    for (const sd of [-1, 1]) {
      c.save(); c.translate(256, 250); c.scale(sd, 1);
      const g = c.createLinearGradient(30, -120, 150, 80); g.addColorStop(0, IVORY); g.addColorStop(1, '#a08060'); c.fillStyle = g;
      c.beginPath(); c.moveTo(30, -40); c.bezierCurveTo(60, -150, 190, -130, 170, -20); c.bezierCurveTo(160, 60, 80, 80, 70, 20); c.bezierCurveTo(65, -10, 100, -20, 110, 0);
      c.bezierCurveTo(120, 10, 125, -40, 100, -60); c.bezierCurveTo(70, -80, 50, -30, 50, 0); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(80,50,30,0.6)'; c.lineWidth = 2; for (let k = 0; k < 7; k++) { c.beginPath(); c.arc(115, -30, 30 + k * 9, -2.6 + k * 0.08, -0.3); c.stroke(); }
      c.restore();
    }
    c.fillStyle = '#f1e6d8'; c.fillRect(236, 250, 40, 110); c.fillStyle = '#d8c8b8'; c.fillRect(236, 250, 12, 110);
    c.fillStyle = '#e8dccc'; c.beginPath(); c.ellipse(256, 250, 20, 6, 0, 0, TAU); c.fill();
    glow(c, 256, 205, 60, 'rgba(255,230,160,0.9)');
    c.fillStyle = '#ffd27a'; c.beginPath(); c.moveTo(256, 140); c.bezierCurveTo(290, 200, 280, 240, 256, 246); c.bezierCurveTo(232, 240, 222, 200, 256, 140); c.fill();
    c.fillStyle = '#fff6dc'; c.beginPath(); c.moveTo(256, 180); c.bezierCurveTo(270, 215, 266, 236, 256, 240); c.bezierCurveTo(246, 236, 242, 215, 256, 180); c.fill();
    for (let k = 0; k < 5; k++) star4(c, 150 + k * 53, 410 - Math.abs(k - 2) * 12, 9);
  },
  bell(c) { // a bell under a crescent, with three sound rings
    roundelBase(c, '#2f3d6c', '#10142c', 12); glow(c, 256, 270, 170, 'rgba(240,190,120,0.3)');
    c.fillStyle = '#f0dcb0'; c.beginPath(); c.arc(256, 120, 50, 0.6, TAU - 0.6); c.arc(282, 112, 40, TAU - 0.9, 0.9, true); c.fill();
    const g = c.createLinearGradient(170, 0, 340, 0); g.addColorStop(0, '#8a5a2c'); g.addColorStop(0.45, '#f4c47c'); g.addColorStop(1, '#7a4a20');
    c.fillStyle = g; c.beginPath(); c.moveTo(225, 190); c.bezierCurveTo(225, 165, 287, 165, 287, 190); c.bezierCurveTo(295, 260, 300, 300, 345, 345); c.lineTo(167, 345); c.bezierCurveTo(212, 300, 217, 260, 225, 190); c.fill();
    c.fillStyle = '#5a3418'; c.fillRect(160, 340, 192, 14); c.beginPath(); c.arc(256, 372, 16, 0, TAU); c.fill(); c.fillStyle = GOLD; c.fillRect(246, 160, 20, 24);
    c.strokeStyle = 'rgba(250,220,160,0.6)'; c.lineWidth = 4; for (let k = 1; k <= 3; k++) for (const sd of [-1, 1]) { c.beginPath(); c.arc(256, 280, 110 + k * 24, sd < 0 ? Math.PI - 0.5 : -0.5, sd < 0 ? Math.PI + 0.5 : 0.5); c.stroke(); }
  },
  moth(c) { // a luna moth
    roundelBase(c, '#1f5a5a', '#08201f', 13); glow(c, 256, 250, 180, 'rgba(180,255,230,0.3)');
    for (const sd of [-1, 1]) {
      c.save(); c.translate(256, 250); c.scale(sd, 1);
      const g = c.createLinearGradient(0, -150, 160, 120); g.addColorStop(0, '#e8f4c8'); g.addColorStop(1, '#8fd0b0'); c.fillStyle = g;
      c.beginPath(); c.moveTo(6, -20); c.bezierCurveTo(60, -170, 190, -150, 160, -50); c.bezierCurveTo(140, 0, 60, 10, 8, 0); c.fill();
      c.beginPath(); c.moveTo(6, 10); c.bezierCurveTo(90, 10, 140, 60, 110, 120); c.bezierCurveTo(90, 160, 70, 200, 40, 215); c.bezierCurveTo(50, 150, 20, 90, 6, 40); c.fill();
      c.strokeStyle = '#c08a58'; c.lineWidth = 4; c.beginPath(); c.moveTo(10, -18); c.bezierCurveTo(60, -150, 180, -140, 158, -52); c.stroke();
      c.fillStyle = '#f6d890'; c.beginPath(); c.arc(95, -60, 18, 0, TAU); c.fill(); c.fillStyle = '#6a3a2a'; c.beginPath(); c.arc(95, -60, 8, 0, TAU); c.fill();
      c.fillStyle = '#f6d890'; c.beginPath(); c.arc(70, 70, 12, 0, TAU); c.fill();
      c.restore();
    }
    c.fillStyle = '#f2ead8'; c.beginPath(); c.ellipse(256, 250, 13, 70, 0, 0, TAU); c.fill();
    c.strokeStyle = '#e8d8b8'; c.lineWidth = 3; c.beginPath(); c.moveTo(250, 185); c.quadraticCurveTo(220, 130, 200, 128); c.moveTo(262, 185); c.quadraticCurveTo(292, 130, 312, 128); c.stroke();
    c.fillStyle = '#f4f0dc'; c.beginPath(); c.arc(256, 95, 22, 0, TAU); c.fill();
  },
  loom(c) { // a shuttle crossing four coloured threads
    roundelBase(c, '#4c2a5a', '#1a0c22', 14);
    const cols = ['#9fc07a', '#f0c870', '#7ac0c8', '#d890c8'];
    for (let k = 0; k < 4; k++) { c.strokeStyle = cols[k]; c.lineWidth = 10; c.beginPath(); c.moveTo(130 + k * 84, 110); c.bezierCurveTo(130 + k * 84, 230, 382 - k * 84, 280, 382 - k * 84, 400); c.stroke(); }
    c.save(); c.translate(256, 256); c.rotate(-0.5);
    const g = c.createLinearGradient(0, -30, 0, 30); g.addColorStop(0, '#d8a060'); g.addColorStop(1, '#6a3a1a'); c.fillStyle = g;
    c.beginPath(); c.moveTo(-170, 0); c.bezierCurveTo(-90, -38, 90, -38, 170, 0); c.bezierCurveTo(90, 38, -90, 38, -170, 0); c.fill();
    c.fillStyle = '#2a1408'; c.beginPath(); c.ellipse(0, 0, 60, 13, 0, 0, TAU); c.fill(); c.fillStyle = IVORY; c.beginPath(); c.ellipse(0, 0, 46, 8, 0, 0, TAU); c.fill();
    c.restore(); star4(c, 256, 92, 20); star4(c, 256, 424, 14);
  },
  orrery(c) { // a ringed planet and three stars on a transit line
    roundelBase(c, '#28306a', '#0a0c24', 15);
    c.strokeStyle = GOLD; c.lineWidth = 3; c.beginPath(); c.arc(256, 256, 150, 0, TAU); c.stroke(); c.setLineDash([6, 10]); c.beginPath(); c.arc(256, 256, 120, 0, TAU); c.stroke(); c.setLineDash([]);
    const g = c.createRadialGradient(230, 230, 10, 256, 256, 80); g.addColorStop(0, '#c8c0ff'); g.addColorStop(1, '#3a3a8a'); c.fillStyle = g; c.beginPath(); c.arc(256, 256, 72, 0, TAU); c.fill();
    c.strokeStyle = GOLD2; c.lineWidth = 9; c.beginPath(); c.ellipse(256, 256, 135, 34, -0.35, 0.1, Math.PI - 0.1, true); c.stroke();
    c.beginPath(); c.ellipse(256, 256, 135, 34, -0.35, Math.PI + 0.05, TAU - 0.05, false); c.globalAlpha = 0.45; c.stroke(); c.globalAlpha = 1;
    for (const [a, r] of [[0.6, 18], [2.4, 14], [4.1, 16]]) star4(c, 256 + Math.cos(a) * 150, 256 + Math.sin(a) * 150, r);
    c.strokeStyle = '#f0e0ff'; c.lineWidth = 2; c.beginPath(); c.moveTo(256, 60); c.lineTo(256, 452); c.stroke();
  },
  tree(c) { // a tree of life whose roots mirror its crown
    roundelBase(c, '#3a5a2a', '#101c0c', 16); glow(c, 256, 220, 160, 'rgba(240,230,140,0.35)');
    const R = rng(77); c.strokeStyle = '#d8b070'; c.lineCap = 'round';
    const branch = (x, y, a, l, w, d, dir) => { if (d === 0) return; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l * dir; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
      if (dir < 0 && d < 3) { c.fillStyle = R() < 0.5 ? '#c8e080' : '#f0d070'; c.beginPath(); c.arc(x2, y2, 6 + R() * 6, 0, TAU); c.fill(); }
      branch(x2, y2, a - 0.45 - R() * 0.2, l * 0.72, w * 0.66, d - 1, dir); branch(x2, y2, a + 0.45 + R() * 0.2, l * 0.72, w * 0.66, d - 1, dir); };
    c.lineWidth = 26; c.beginPath(); c.moveTo(256, 330); c.lineTo(256, 230); c.stroke();
    branch(256, 235, -Math.PI / 2, 70, 16, 6, 1); branch(256, 330, Math.PI / 2, 50, 12, 5, 1);
    c.strokeStyle = '#d8b070'; c.lineWidth = 4; c.beginPath(); c.moveTo(110, 330); c.lineTo(402, 330); c.stroke();
  },
};

// ---------------------------------------------------------------- panels
function frameEdge(c, col = GOLD, w = 14) {
  c.strokeStyle = col; c.lineWidth = w; c.strokeRect(w / 2, w / 2, S - w, S - w);
  c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 3; c.strokeRect(w + 4, w + 4, S - 2 * w - 8, S - 2 * w - 8);
}
function sky(c, top, bot, seed, n = 160) { const g = c.createLinearGradient(0, 0, 0, S); g.addColorStop(0, top); g.addColorStop(1, bot); c.fillStyle = g; c.fillRect(0, 0, S, S); stars(c, n, seed); }
const P0 = {
  pFlame(c) { // oxblood board: gilt antlers branching round a lit candle, sunburst behind
    sky(c, '#5a1426', '#260810', 21, 60);
    c.save(); c.translate(256, 250);
    for (let k = 0; k < 48; k++) { const a = k / 48 * TAU; c.strokeStyle = k % 2 ? 'rgba(240,200,120,0.35)' : 'rgba(240,200,120,0.6)'; c.lineWidth = k % 2 ? 2 : 4; c.beginPath(); c.moveTo(Math.cos(a) * 70, Math.sin(a) * 70); c.lineTo(Math.cos(a) * (k % 2 ? 150 : 190), Math.sin(a) * (k % 2 ? 150 : 190)); c.stroke(); }
    c.restore(); glow(c, 256, 240, 120, 'rgba(255,210,140,0.7)');
    c.strokeStyle = GOLD; c.lineCap = 'round';
    const tine = (x, y, a, l, w, d) => { if (!d) return; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + x2) / 2 + Math.sin(a) * 10, (y + y2) / 2, x2, y2); c.stroke(); tine(x2, y2, a - 0.38, l * 0.75, w * 0.7, d - 1); if (d > 2) tine(x2, y2, a + 0.55, l * 0.55, w * 0.6, d - 2); };
    for (const sd of [-1, 1]) { tine(256 + sd * 40, 380, -Math.PI / 2 + sd * 0.55, 90, 16, 5); }
    c.fillStyle = '#f1e6d8'; c.fillRect(240, 250, 32, 150); glow(c, 256, 210, 50, 'rgba(255,240,190,1)');
    c.fillStyle = '#ffd27a'; c.beginPath(); c.moveTo(256, 160); c.bezierCurveTo(284, 210, 276, 244, 256, 248); c.bezierCurveTo(236, 244, 228, 210, 256, 160); c.fill();
    for (let k = 0; k < 9; k++) { const x = 40 + k * 54; c.fillStyle = k % 2 ? '#a04048' : '#d89a5a'; c.beginPath(); c.arc(x, 470, 10, 0, TAU); c.fill(); }
    for (let k = 0; k < 7; k++) star4(c, 60 + k * 66, 46 + (k % 2) * 14, 10);
    brush(c, 21); frameEdge(c);
  },
  pBell(c) { // chapel wall: indigo, briars climbing, a great crescent, little bells hanging
    sky(c, '#1c2450', '#0a0c20', 22, 200);
    glow(c, 256, 150, 120, 'rgba(240,230,190,0.35)'); c.fillStyle = '#f2e6c0'; c.beginPath(); c.arc(256, 150, 70, 0.5, TAU - 0.5); c.arc(290, 140, 58, TAU - 0.85, 0.85, true); c.fill();
    const R = rng(5); c.strokeStyle = '#4a6a3a'; c.lineWidth = 6;
    for (const x0 of [30, 482]) { c.beginPath(); let x = x0, y = S; c.moveTo(x, y); for (let k = 0; k < 14; k++) { x = x0 + Math.sin(k * 0.9) * 30; y -= 34; c.lineTo(x, y); } c.stroke();
      for (let k = 0; k < 10; k++) { const yy = S - 40 - k * 44, xx = x0 + Math.sin(k * 1.2) * 30; c.fillStyle = R() < 0.5 ? '#e8a0c0' : '#f4d0e0'; c.beginPath(); c.arc(xx + (R() - 0.5) * 30, yy, 9, 0, TAU); c.fill(); c.fillStyle = '#5a8a4a'; c.beginPath(); c.ellipse(xx + 14, yy + 10, 10, 5, 0.6, 0, TAU); c.fill(); } }
    for (let k = 0; k < 5; k++) { const x = 110 + k * 73, y = 300 + Math.abs(k - 2) * 26; c.strokeStyle = 'rgba(230,200,140,0.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 230); c.lineTo(x, y - 26); c.stroke();
      c.fillStyle = '#c89050'; c.beginPath(); c.moveTo(x - 14, y - 26); c.quadraticCurveTo(x, y - 40, x + 14, y - 26); c.lineTo(x + 22, y + 4); c.lineTo(x - 22, y + 4); c.closePath(); c.fill(); }
    brush(c, 22); frameEdge(c, '#8a8aa0', 12);
  },
  pLoom(c) { // a tapestry: a pale hand reaching to a star, on bands of weft
    const bands = ['#3a1c4a', '#5a2a5a', '#2a1a40', '#6a3050', '#3a1c4a'];
    for (let k = 0; k < bands.length; k++) { c.fillStyle = bands[k]; c.fillRect(0, k * S / bands.length, S, S / bands.length + 1); }
    stars(c, 120, 24); glow(c, 256, 120, 110, 'rgba(255,230,170,0.6)'); star4(c, 256, 120, 46);
    { // a pale open hand reaching up: wrist, palm, four fingers and a thumb as soft capsules
      const cap = (x1, y1, x2, y2, w) => { c.lineCap = 'round'; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
      c.strokeStyle = '#e8d2bc'; cap(262, S + 20, 262, 380, 92); c.fillStyle = '#e8d2bc'; c.beginPath(); c.ellipse(262, 330, 62, 70, 0, 0, TAU); c.fill();
      for (const [x1, x2, y2, w] of [[222, 214, 228, 24], [248, 246, 200, 26], [274, 280, 206, 25], [298, 312, 236, 22]]) cap(x1, 300, x2, y2, w);
      cap(208, 350, 168, 300, 26);
      c.strokeStyle = 'rgba(120,80,70,0.35)'; c.lineWidth = 2; for (const x of [235, 261, 287]) { c.beginPath(); c.moveTo(x, 300); c.lineTo(x, 330); c.stroke(); }
    }
    c.strokeStyle = GOLD; c.lineWidth = 4; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(256, 120); c.lineTo(222 + k * 26, 205 + Math.abs(k - 1.5) * 10); c.stroke(); }
    for (let x = 18; x < S; x += 32) { c.fillStyle = x % 64 < 32 ? '#d8a060' : '#9fc07a'; c.fillRect(x, 16, 14, 10); c.fillRect(x, S - 26, 14, 10); }
    weave(c, 24, 0.12);
  },
  pOrrery(c) { // a star chart: zodiac ring, constellations, gilt circles
    sky(c, '#14206a', '#060a2a', 25, 240);
    c.strokeStyle = GOLD; c.lineWidth = 3; for (const r of [230, 200, 120, 60]) { c.beginPath(); c.arc(256, 256, r, 0, TAU); c.stroke(); }
    for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; c.lineWidth = k % 2 ? 1.5 : 3; c.beginPath(); c.moveTo(256 + Math.cos(a) * 200, 256 + Math.sin(a) * 200); c.lineTo(256 + Math.cos(a) * 230, 256 + Math.sin(a) * 230); c.stroke(); }
    const R = rng(9); c.strokeStyle = 'rgba(220,220,255,0.7)'; c.lineWidth = 1.5;
    for (let q = 0; q < 6; q++) { const a = q / 6 * TAU + 0.3, cx = 256 + Math.cos(a) * 160, cy = 256 + Math.sin(a) * 160; let x = cx, y = cy; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (R() - 0.5) * 50; y += (R() - 0.5) * 50; c.lineTo(x, y); } c.stroke(); }
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + 0.13; star4(c, 256 + Math.cos(a) * 215, 256 + Math.sin(a) * 215, 7); }
    glow(c, 256, 256, 60, 'rgba(255,230,170,0.8)'); star4(c, 256, 256, 34);
    brush(c, 25, 500, 0.04);
  },
  pTree(c) { // tree of life: gold-green crown in a warm dusk, roots in the dark below
    sky(c, '#3a4a20', '#121808', 26, 80); glow(c, 256, 200, 220, 'rgba(250,230,140,0.4)');
    const g = c.createRadialGradient(256, 210, 10, 256, 210, 70); g.addColorStop(0, '#fff2b0'); g.addColorStop(1, '#d89a3a'); c.fillStyle = g; c.beginPath(); c.arc(256, 210, 60, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,240,180,0.5)'; c.lineWidth = 3; for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; c.beginPath(); c.moveTo(256 + Math.cos(a) * 70, 210 + Math.sin(a) * 70); c.lineTo(256 + Math.cos(a) * 95, 210 + Math.sin(a) * 95); c.stroke(); }
    const R = rng(31); c.lineCap = 'round';
    const br = (x, y, a, l, w, d, leaf) => { if (!d) return; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; c.strokeStyle = leaf ? '#a07a3a' : '#5a3a1a'; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
      if (leaf && d < 3) for (let k = 0; k < 3; k++) { c.fillStyle = ['#c8d878', '#88b048', '#e8c860'][Math.floor(R() * 3)]; c.beginPath(); c.ellipse(x2 + (R() - 0.5) * 20, y2 + (R() - 0.5) * 20, 9, 5, R() * 3, 0, TAU); c.fill(); }
      br(x2, y2, a - 0.4 - R() * 0.25, l * 0.76, w * 0.68, d - 1, leaf); br(x2, y2, a + 0.4 + R() * 0.25, l * 0.76, w * 0.68, d - 1, leaf); };
    c.strokeStyle = '#6a4420'; c.lineWidth = 34; c.beginPath(); c.moveTo(256, 400); c.lineTo(256, 290); c.stroke();
    br(256, 300, -Math.PI / 2 - 0.5, 80, 18, 6, true); br(256, 300, -Math.PI / 2 + 0.5, 80, 18, 6, true); br(256, 400, Math.PI / 2 - 0.6, 50, 14, 5, false); br(256, 400, Math.PI / 2 + 0.6, 50, 14, 5, false);
    brush(c, 26); frameEdge(c, '#a07a3a', 12);
  },
};

let TEX = null;
export function paintingsTexture() {
  if (TEX) return TEX;
  const cv = document.createElement('canvas'); cv.width = cv.height = S * 4; const c = cv.getContext('2d');
  const at = (i, fn) => { c.save(); c.translate((i % 4) * S, Math.floor(i / 4) * S); c.beginPath(); c.rect(0, 0, S, S); c.clip(); fn(c); c.restore(); };
  for (const k of Object.keys(R0)) at(TILE[k], R0[k]);
  // the moth panel draws its own moth (the roundel moth, scaled up, without the roundel)
  at(TILE.pMoth, c2 => {
    c2.fillStyle = '#062024'; c2.fillRect(0, 0, S, S); sky(c2, '#0f3a40', '#062024', 23, 170); glow(c2, 256, 120, 150, 'rgba(220,255,240,0.4)');
    c2.fillStyle = '#eef6e0'; c2.beginPath(); c2.arc(256, 104, 46, 0, TAU); c2.fill();
    c2.save(); c2.translate(256, 300); c2.scale(1.05, 1.05); c2.translate(-256, -250);
    for (const sd of [-1, 1]) {
      c2.save(); c2.translate(256, 250); c2.scale(sd, 1);
      const g = c2.createLinearGradient(0, -150, 160, 120); g.addColorStop(0, '#e8f4c8'); g.addColorStop(1, '#8fd0b0'); c2.fillStyle = g;
      c2.beginPath(); c2.moveTo(6, -20); c2.bezierCurveTo(60, -170, 190, -150, 160, -50); c2.bezierCurveTo(140, 0, 60, 10, 8, 0); c2.fill();
      c2.beginPath(); c2.moveTo(6, 10); c2.bezierCurveTo(90, 10, 140, 60, 110, 120); c2.bezierCurveTo(90, 160, 70, 200, 40, 215); c2.bezierCurveTo(50, 150, 20, 90, 6, 40); c2.fill();
      c2.strokeStyle = '#c08a58'; c2.lineWidth = 4; c2.beginPath(); c2.moveTo(10, -18); c2.bezierCurveTo(60, -150, 180, -140, 158, -52); c2.stroke();
      c2.fillStyle = '#f6d890'; c2.beginPath(); c2.arc(95, -60, 18, 0, TAU); c2.fill(); c2.fillStyle = '#6a3a2a'; c2.beginPath(); c2.arc(95, -60, 8, 0, TAU); c2.fill();
      c2.restore();
    }
    c2.fillStyle = '#f2ead8'; c2.beginPath(); c2.ellipse(256, 250, 13, 70, 0, 0, TAU); c2.fill(); c2.restore();
    c2.strokeStyle = '#2a4a30'; c2.lineWidth = 4; const R = rng(4); for (let k = 0; k < 40; k++) { const x = R() * S; c2.beginPath(); c2.moveTo(x, S); c2.quadraticCurveTo(x + (R() - 0.5) * 30, S - 60, x + (R() - 0.5) * 40, S - 70 - R() * 90); c2.stroke(); }
    brush(c2, 23); frameEdge(c2, '#b8c8c0', 12);
  });
  for (const k of ['pFlame', 'pBell', 'pLoom', 'pOrrery', 'pTree']) at(TILE[k], P0[k]);
  at(TILE.plain, c2 => { const g = c2.createLinearGradient(0, 0, S, S); g.addColorStop(0, '#5a2a40'); g.addColorStop(1, '#2a1420'); c2.fillStyle = g; c2.fillRect(0, 0, S, S); stars(c2, 60, 3); frameEdge(c2); });
  TEX = new THREE.CanvasTexture(cv); TEX.colorSpace = THREE.SRGBColorSpace; TEX.anisotropy = 8; TEX.generateMipmaps = true; TEX.needsUpdate = true;
  return TEX;
}
// move a geometry's 0..1 uvs into a tile (with a small inset against bleeding)
export function toTile(g, tile) {
  const uv = g.attributes.uv, u0 = (tile % 4) / 4, v0 = 1 - (Math.floor(tile / 4) + 1) / 4, k = 0.25, e = 0.002;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + e + uv.getX(i) * (k - 2 * e), v0 + e + uv.getY(i) * (k - 2 * e));
  return g;
}
