// pip.js: Pip's spell lights and the sounds of his moves, for the moves viewer and the fight. ES module; three.js is the only
// outside import (and the battle kit, battle.js, a port of Coven's battle-fx.js).
//   const fx = makePipFx({ hero, scene, camera, clips }); fx.play('attack'); each frame: fx.update(dt); fx.reset(); fx.dispose()
//   PIP_SOUNDS: which sound (game/sound/sound.js) each move plays, and when.
// Pip's foe stands 1.15 m to his left (+x), near enough for his sword. Places are in Moon Faire metres: the viewer and the fight draw him at
// Moon Faire's size (his model is wrapped in a group scaled up by 1 / his clip file's scale).
import * as THREE from 'three';
import { makeBattleFX } from './battle.js';
import { textures, makePoints, makeSprite, show, makeShocks, heroGlow, glowOnly, sm, win, lerp, rs, TAU } from './kit.js';
const PI = Math.PI;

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
  win: [[0.3, 'swish']],
  flurry: [[0.6, 'swish'], [1.14, 'bladeSwing'], [1.22, 'bladeHit', 0.8], [1.42, 'swish'], [1.49, 'bladeHit', 0.8], [2.52, 'bladeSwing'], [2.60, 'bladeHit', 1.1], [2.60, 'strike', 1.0]],
  ember: [[0.45, 'blade'], [0.7, 'witchfire'], [1.62, 'bladeSwing'], [1.70, 'bladeHit', 1.0], [1.70, 'witchfireBurst']],
  tide: [[0.45, 'blade'], [0.7, 'wellSurge', 0.8], [1.62, 'bladeSwing'], [1.70, 'bladeHit', 1.0], [1.70, 'moonBladeHit']],
  starfall: [[0.3, 'swish'], [0.55, 'lanternSpark'], [0.5, 'moonfallDrop'], [1.87, 'bladeSwing'], [1.95, 'bladeHit', 1.2], [1.95, 'moonfallImpact', 0.8]],
  chart: [[0.7, 'fateWrite'], [1.3, 'swish'], [2.1, 'sealToll'], [2.47, 'shardHit'], [2.55, 'shardHit', 0.7]],
  pilfer: [[1.34, 'swish'], [1.6, 'wispSip'], [1.88, 'lanternSpark']],
  true_north: [[0.95, 'tranceBegin'], [1.5, 'tranceShine'], [4.96, 'tranceBurst']]
};

// ---------- pictures drawn once on a canvas: his compass rose (the floor under his Hour, the pane of Chart), a clock ring
// (Kore's Stop), a falling star ----------
const cvs = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
const ctex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
let PTEX = null;
function pipTextures() {
  if (PTEX) return PTEX;
  const GOLD = 'rgba(255,214,120,1)', GOLD2 = 'rgba(214,150,48,1)', TEAL = 'rgba(96,226,214,1)', STAR = 'rgba(255,240,196,1)';
  // a compass rose: two rings with 32 ticks, eight points (the four long ones gold and pale, the four short ones teal), a star at north.
  // map: drawn on a round pane of glass with lines of latitude and longitude and a coast, for Chart
  const rose = (map) => {
    const S = 768, c = cvs(S), g = c.getContext('2d'), m = S / 2, R = m * 0.9; g.translate(m, m); g.lineCap = 'round'; g.lineJoin = 'round';
    if (map) {
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, R); gr.addColorStop(0, 'rgba(30,110,120,0.30)'); gr.addColorStop(0.8, 'rgba(20,70,90,0.22)'); gr.addColorStop(1, 'rgba(40,140,150,0.45)');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
      g.save(); g.beginPath(); g.arc(0, 0, R * 0.98, 0, TAU); g.clip();
      g.strokeStyle = 'rgba(110,230,220,0.42)'; g.lineWidth = 2;
      for (let k = -3; k <= 3; k++) { g.beginPath(); g.ellipse(0, 0, Math.abs(Math.cos(k / 3.6 * PI / 2)) * R + 1, R, 0, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(-R, k * R / 3.6); g.lineTo(R, k * R / 3.6); g.stroke(); }
      // a coast: an island, a long shore and a few rocks, wandering lines seeded the same every time
      let sd = 7; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
      g.strokeStyle = 'rgba(255,226,150,0.85)'; g.fillStyle = 'rgba(255,214,120,0.10)'; g.lineWidth = 3;
      for (const [cx, cy, r0, n] of [[-0.38, -0.30, 0.22, 26], [0.36, 0.34, 0.15, 20], [0.48, -0.42, 0.06, 10], [-0.5, 0.42, 0.05, 9]]) {
        g.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * TAU, r = r0 * (0.7 + 0.5 * rnd()) * R; const x = cx * R + Math.cos(a) * r, y = cy * R + Math.sin(a) * r * 0.8; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
        g.closePath(); g.fill(); g.stroke(); }
      g.setLineDash([10, 12]); g.strokeStyle = 'rgba(255,240,196,0.7)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-R * 0.3, -R * 0.12); g.quadraticCurveTo(0, R * 0.25, R * 0.30, R * 0.28); g.stroke(); g.setLineDash([]);
      g.restore();
    }
    g.shadowColor = GOLD; g.shadowBlur = 14;
    g.strokeStyle = GOLD; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R * 0.86, 0, TAU); g.stroke();
    for (let k = 0; k < 32; k++) { const a = k / 32 * TAU; g.lineWidth = k % 4 ? 2 : 5; g.beginPath(); g.moveTo(Math.sin(a) * R * (k % 4 ? 0.90 : 0.87), -Math.cos(a) * R * (k % 4 ? 0.90 : 0.87)); g.lineTo(Math.sin(a) * R * 0.97, -Math.cos(a) * R * 0.97); g.stroke(); }
    const point = (a, len, wid, c1, c2) => { const tx = Math.sin(a) * len, ty = -Math.cos(a) * len, sx = Math.cos(a) * wid, sy = Math.sin(a) * wid;
      g.fillStyle = c1; g.beginPath(); g.moveTo(0, 0); g.lineTo(tx, ty); g.lineTo(sx, sy); g.closePath(); g.fill();
      g.fillStyle = c2; g.beginPath(); g.moveTo(0, 0); g.lineTo(tx, ty); g.lineTo(-sx, -sy); g.closePath(); g.fill(); };
    g.shadowColor = TEAL; for (let k = 0; k < 4; k++) point((k + 0.5) / 4 * TAU, R * 0.50, R * 0.07, TEAL, 'rgba(40,150,150,1)');
    g.shadowColor = GOLD; for (let k = 0; k < 4; k++) point(k / 4 * TAU, R * 0.80, R * 0.10, k ? GOLD : STAR, GOLD2);
    g.strokeStyle = STAR; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R * 0.16, 0, TAU); g.stroke(); g.fillStyle = STAR; g.beginPath(); g.arc(0, 0, R * 0.05, 0, TAU); g.fill();
    // the star at north, outside the ring
    g.save(); g.translate(0, -R * 0.995); g.fillStyle = STAR; g.shadowColor = STAR; g.shadowBlur = 18; g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? m * 0.025 : m * 0.075; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } g.closePath(); g.fill(); g.restore();
    return ctex(c);
  };
  // Kore's clock ring (Stop): a ring, a finer ring, twelve spokes, sixty ticks; white, tinted by the sprite
  const clock = (() => {
    const S = 512, c = cvs(S), g = c.getContext('2d'), m = S / 2; g.translate(m, m); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 12;
    g.lineWidth = 8; g.beginPath(); g.arc(0, 0, m * 0.88, 0, TAU); g.stroke();
    g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, m * 0.78, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, m * 0.20, 0, TAU); g.stroke();
    for (let k = 0; k < 12; k++) { g.lineWidth = k % 3 === 0 ? 4.5 : 2; g.beginPath(); g.moveTo(0, -m * (k % 3 === 0 ? 0.22 : 0.44)); g.lineTo(0, -m * 0.76); g.stroke(); g.rotate(TAU / 12); }
    for (let k = 0; k < 60; k++) { g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -m * 0.80); g.lineTo(0, -m * 0.86); g.stroke(); g.rotate(TAU / 60); }
    g.beginPath(); g.arc(0, 0, m * 0.045, 0, TAU); g.fill();
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  })();
  // a falling star for Starfall Cut: a gold four-pointed star in a soft glow
  const star = (() => {
    const S = 256, c = cvs(S), g = c.getContext('2d'), m = S / 2; const gr = g.createRadialGradient(m, m, 0, m, m, m); gr.addColorStop(0, 'rgba(255,236,170,0.9)'); gr.addColorStop(0.3, 'rgba(255,200,90,0.35)'); gr.addColorStop(1, 'rgba(255,180,60,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S); g.translate(m, m); g.fillStyle = '#fff8e0'; g.shadowColor = '#ffd070'; g.shadowBlur = 16; g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? m * 0.14 : m * 0.62; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } g.closePath(); g.fill();
    return ctex(c);
  })();
  PTEX = { rose: rose(false), map: rose(true), clock, star };
  return PTEX;
}

export function makePipFx(opts) {
  const { hero, scene } = opts;
  const camNow = () => opts.camera;
  const fx = new THREE.Group(); fx.name = 'pip-fx'; scene.add(fx);
  const B = {}; hero.traverse((o) => { if (o.isBone) B[o.name] = o; });
  const BF = makeBattleFX(); fx.add(BF.grp);
  const tex = textures(), ptex = pipTextures(), P = makePoints(fx, 900), SH = makeShocks(fx, 10), glow = heroGlow(hero);
  const { emit, burst } = P, shock = SH.shock;
  const V = () => new THREE.Vector3();
  const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), UP = new THREE.Vector3(0, 1, 0);
  // ---- light on him (a tint in his material: he is unlit), the lights going down, a shake ----
  const light = (p, k, hex) => glow.light(p, 0.3 * k, hex == null ? 0xffc860 : hex);      // he is small and close to his lights: a gentler tint than Kore's
  let dimK = 0, darkNow = 0, shakeNow = 0, trK = 0;
  const dim = (k) => { if (k > dimK) dimK = k; };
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
      case 'tip': return bladeAt(BLADE[1], out);
      case 'bladeMid': return bladeAt(0.5 * (BLADE[0] + BLADE[1]), out);
      default: return out.set(0, 0.02, 0.08).applyMatrix4(B.chest.matrixWorld);
    }
  }
  // his frame: his root's place and turn (he faces +z, his foe stands at +x)
  const _rq = new THREE.Quaternion(), _rp = V();
  function frame() { hero.parent.getWorldQuaternion(_rq); hero.parent.getWorldPosition(_rp); }
  const at0 = (out, x, y, z) => out.set(x, y, z).applyQuaternion(_rq).add(_rp);
  const dir0 = (out, x, y, z) => out.set(x, y, z).applyQuaternion(_rq);
  const FOE = [1.15, 0, 0];
  const foeChest = (out) => at0(out || V(), FOE[0] - 0.34, 1.05, FOE[2] + 0.12);      // the front of his foe's chest, on his side
  const foeMid = (out, y) => at0(out || V(), FOE[0], y == null ? 1.05 : y, FOE[2]);
  const cue = (a, t) => { if (a.t >= t && !a.fired[t]) { a.fired[t] = true; return true; } return false; };
  // the battle screen's blow landing on a foe (Coven's strikeFx): the slash across it, a burst of sparks, a flash of light, a shake
  function strikeFx(big, color, rot, sparks) {
    const p = foeChest();
    BF.slash(p, color || 0xffffff, rot === undefined ? 0.5 : rot, big ? 1.3 : 1.05, 0.3); BF.burst(p, sparks || [1, 0.95, 0.8], big ? 40 : 26, big ? 4 : 3.2); BF.flashLight(p, 0xfff1d0, big ? 3 : 2, 0.2);
    shakeNow = Math.max(shakeNow, big ? 0.5 : 0.3);
  }

  // ---- his blade: its bone sits at the middle of the grip, the blade runs toward its tip along TIP (Pip.glb, rest) ----
  const TIP = V().set(0.134, -0.981, 0.142).normalize(), BLADE = [0.07, 0.235];       // from the grip: where the blade starts and ends
  function bladeAt(d, out) { hero.updateMatrixWorld(true); return (out || V()).copy(TIP).multiplyScalar(d).applyMatrix4(B.blade.matrixWorld); }
  // a crescent left by the blade as it cuts (Callisto's cut leaves one), fading from its edge inward
  const NT = 24, trailG = new THREE.BufferGeometry(), trailP = new Float32Array(NT * 2 * 3), trailC = new Float32Array(NT * 2 * 3);
  trailG.setAttribute('position', new THREE.BufferAttribute(trailP, 3)); trailG.setAttribute('color', new THREE.BufferAttribute(trailC, 3));
  { const ix = []; for (let j = 0; j < NT - 1; j++) { const a = j * 2, b = a + 2; ix.push(a, a + 1, b, a + 1, b + 1, b); } trailG.setIndex(ix); }
  const trailM = new THREE.Mesh(trailG, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }));
  trailM.frustumCulled = false; trailM.visible = false; trailM.renderOrder = 8; fx.add(trailM);
  const hist = [];      // [{ a, b, t }]: the blade's foot and tip, newest first
  function trail(on, col, life) {
    if (on) hist.unshift({ a: bladeAt(BLADE[0]), b: bladeAt(BLADE[1]), t: bt });
    while (hist.length > NT || (hist.length && bt - hist[hist.length - 1].t > life)) hist.pop();
    trailM.visible = hist.length > 2; if (!trailM.visible) return;
    for (let j = 0; j < NT; j++) {
      const h = hist[Math.min(j, hist.length - 1)], w = j < hist.length ? Math.pow(Math.max(0, 1 - (bt - h.t) / life), 1.6) : 0;
      h.a.toArray(trailP, j * 6); h.b.toArray(trailP, j * 6 + 3);
      for (let k = 0; k < 3; k++) { trailC[j * 6 + k] = 0; trailC[j * 6 + 3 + k] = col[k] * w; }
    }
    trailG.attributes.position.needsUpdate = true; trailG.attributes.color.needsUpdate = true; trailG.computeBoundingSphere();
  }
  // a thread of light from his left hand (Europa's thread, white and gold): the last half second of where his hand has been
  const NH = 28, thrG = new THREE.BufferGeometry(), thrP = new Float32Array(NH * 2 * 3), thrC = new Float32Array(NH * 2 * 3);
  thrG.setAttribute('position', new THREE.BufferAttribute(thrP, 3)); thrG.setAttribute('color', new THREE.BufferAttribute(thrC, 3));
  { const ix = []; for (let j = 0; j < NH - 1; j++) { const a = j * 2, b = a + 2; ix.push(a, a + 1, b, a + 1, b + 1, b); } thrG.setIndex(ix); }
  const thrM = new THREE.Mesh(thrG, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }));
  thrM.frustumCulled = false; thrM.visible = false; thrM.renderOrder = 8; fx.add(thrM);
  const thrH = [];
  function thread(on, life) {
    if (on) thrH.unshift({ p: anchor('handL'), t: bt });
    while (thrH.length > NH || (thrH.length && bt - thrH[thrH.length - 1].t > life)) thrH.pop();
    thrM.visible = thrH.length > 2; if (!thrM.visible) return;
    const cam = camNow(), side = _e;
    for (let j = 0; j < NH; j++) {
      const i = Math.min(j, thrH.length - 1), h = thrH[i], n = thrH[Math.min(i + 1, thrH.length - 1)], pv = thrH[Math.max(i - 1, 0)], u = j / (NH - 1);
      side.subVectors(pv.p, n.p); if (cam) side.cross(_d.subVectors(cam.position, h.p)); else side.cross(UP); if (side.lengthSq() < 1e-10) side.set(0, 1, 0); side.normalize().multiplyScalar(0.02 * (1 - 0.6 * u));
      const w = j < thrH.length ? Math.pow(Math.max(0, 1 - (bt - h.t) / life), 1.3) : 0;
      _d.copy(h.p).add(side).toArray(thrP, j * 6); _d.copy(h.p).sub(side).toArray(thrP, j * 6 + 3);
      const c = [lerp(1, 1, u), lerp(1, 0.80, u), lerp(1, 0.40, u)];      // white at his hand, gold along it
      for (let k = 0; k < 3; k++) thrC[j * 6 + k] = thrC[j * 6 + 3 + k] = c[k] * w * 1.4;
    }
    thrG.attributes.position.needsUpdate = true; thrG.attributes.color.needsUpdate = true; thrG.computeBoundingSphere();
  }
  // sparks strewn over the strip the blade swept since the last frame (Europa's bladeTrail), so a fast cut leaves an unbroken arc
  const prevB = { tip: V(), mid: V(), on: false };
  function bladeSparks(k, dt, c1, c2) {
    const tip = anchor('tip', _a), mid = anchor('bladeMid', _b);
    if (prevB.on && k > 0.01) { const sp = tip.distanceTo(prevB.tip) / Math.max(dt, 1e-3), n = Math.min(40, (10 + sp * 14) * k * dt * 60 / 2.2);
      for (let i = 0; i < n || (i === 0 && Math.random() < n); i++) { const u = Math.random(), v = Math.pow(Math.random(), 0.6); _c.copy(prevB.mid).lerp(prevB.tip, v); _d.copy(mid).lerp(tip, v); _c.lerp(_d, u);
        emit(_c.x, _c.y, _c.z, rs() * 0.05, 0.03 + rs() * 0.05, rs() * 0.05, 0.16 + Math.random() * 0.22, 0.022 + 0.034 * v, Math.random() < 0.3 ? c2 : c1, 0.1, 0.6); } }
    prevB.tip.copy(tip); prevB.mid.copy(mid); prevB.on = true; return tip;
  }
  // flame along the blade, licking upward (Io's witchfire, Europa's foxfire)
  function bladeFlame(k, dt, cBody, cTip, rate, up) {
    if (k < 0.02) return; const n = rate * k * dt;
    for (let i = 0; i < n || (i === 0 && Math.random() < n); i++) { const d = lerp(BLADE[0], BLADE[1] * 1.05, Math.random()); bladeAt(d, _c);
      emit(_c.x + rs() * 0.012, _c.y + rs() * 0.012, _c.z + rs() * 0.012, rs() * 0.05, (up || 0.25) * (0.5 + Math.random()), rs() * 0.05, 0.22 + Math.random() * 0.25, 0.03 + 0.035 * Math.random(), Math.random() < 0.35 ? cTip : cBody, -0.2, 0.9); }
  }

  // ---- glows and pictures: sprites (added light), the pane, the floor rose, the nine tails ----
  const auto = [];
  const spriteA = (t, c, order) => { const s = makeSprite(fx, t, c, order); auto.push(s); return s; };
  const gBlade = spriteA(tex.glow, PIP_COL.gold), gBlade2 = spriteA(tex.glow, PIP_COL.gold), gHand = spriteA(tex.glow, PIP_COL.star), gFoe = spriteA(tex.glow, PIP_COL.gold);
  const clockA = spriteA(ptex.clock, PIP_COL.gold, 29), clockB = spriteA(ptex.clock, PIP_COL.teal, 29);
  const plane = (t, order, flat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowOnly(new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide, toneMapped: false })));
    if (flat) m.rotation.x = -PI / 2; m.renderOrder = order; m.frustumCulled = false; m.visible = false; fx.add(m); auto.push(m); return m; };
  const pane = plane(ptex.map, 26), floorA = plane(ptex.rose, 25, true), floorB = plane(ptex.rose, 25, true);
  function floorRose(c, R, op, t) { [floorA, floorB].forEach((m, i) => { m.visible = op > 0.003; if (!m.visible) return; m.position.set(c.x, c.y + 0.014 + i * 0.004, c.z); m.scale.setScalar(2 * R * (i ? 0.55 : 1)); m.rotation.set(-PI / 2, 0, (i ? -1.6 : 1) * t * 0.25); m.material.opacity = op * (i ? 0.45 : 0.9); }); }
  // nine tails of foxfire in a fan from one point behind him (Europa's TAILS), gold: each a flat strip worked out afresh every frame,
  // always turned to face whoever is looking
  const TAILS = (function () {
    const NTL = 9, NS = 22, NP = NS + 1, NV = NTL * NP * 2, pos = new Float32Array(NV * 3), uvw = new Float32Array(NV * 3), idx = [];
    for (let i = 0; i < NTL; i++) for (let k = 0; k < NP; k++) for (let s = 0; s < 2; s++) { const v = (i * NP + k) * 2 + s; uvw[v * 3] = k / NS; uvw[v * 3 + 1] = s ? 1 : -1; uvw[v * 3 + 2] = i / (NTL - 1); if (k < NS && !s) { const a = (i * NP + k) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const geo = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(pos, 3); pa.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', pa); geo.setAttribute('aU', new THREE.BufferAttribute(uvw, 3)); geo.setIndex(idx);
    const mat = glowOnly(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uOp: { value: 0 } },
      vertexShader: 'attribute vec3 aU; varying vec3 vU; void main() { vU = aU; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uT; uniform float uOp; varying vec3 vU;
void main() { float u = vU.x, w = 1.0 - abs(vU.y), ph = vU.z * 37.0;
  float lick = 0.72 + 0.28 * sin(u * 26.0 - uT * 8.0 + ph) * sin(u * 9.0 + vU.y * 3.0 + uT * 4.0 + ph);
  float a = smoothstep(0.05, 0.75, w * lick) * smoothstep(0.0, 0.05, u);
  vec3 body = mix(vec3(0.85, 0.36, 0.02), vec3(1.0, 0.88, 0.50), pow(w, 3.0) * (1.0 - 0.5 * u));
  vec3 tip = mix(vec3(0.20, 0.80, 0.78), vec3(1.0, 0.95, 0.75), smoothstep(0.90, 1.0, u));
  vec3 c = mix(body, tip, smoothstep(0.76, 0.93, u) * (1.0 - 0.5 * pow(w, 3.0)));
  gl_FragColor = vec4(c * a * uOp * (0.55 + 0.35 * u), 1.0); }` }), true);
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 26; mesh.visible = false; fx.add(mesh); auto.push(mesh);
    const _p = V();
    return { shape(base, right, back, open, len, spread, op, t) {
      mesh.visible = op > 0.004 && open > 0.004; if (!mesh.visible) return; mat.uniforms.uOp.value = op; mat.uniforms.uT.value = t;
      for (let i = 0; i < NTL; i++) { const k = (i - 4) / 4, a0 = k * spread * open, L = len * (1 - 0.14 * Math.abs(k)) * (0.25 + 0.75 * open), sgn = k === 0 ? 0 : Math.sign(k); let px = 0, py = 0;
        for (let j = 0; j < NP; j++) { const s = j / NS, th = a0 * (0.30 + 0.70 * sm(0, 0.55, s)) + (sgn * 1.25 + (k === 0 ? 0.5 : 0)) * sm(0.72, 1, s) * open + 0.20 * Math.sin(s * 7 - t * 2.4 + i * 1.7) * Math.sin(PI * s);
          const w = 0.135 * len * Math.max(0, Math.sin(PI * Math.pow(s, 0.80))) * (0.4 + 0.6 * open), sn = Math.sin(th), cs = Math.cos(th);
          for (let e = 0; e < 2; e++) { const q = e ? 1 : -1, v = (i * NP + j) * 2 + e; _p.copy(base).addScaledVector(right, px + q * cs * w).addScaledVector(back, 0.10 + 0.22 * s * L); pos[v * 3] = _p.x; pos[v * 3 + 1] = _p.y + py - q * sn * w; pos[v * 3 + 2] = _p.z; }
          px += sn * L / NS; py += cs * L / NS; } }
      pa.needsUpdate = true;
    } };
  })();
  // his tails behind him as whoever is looking sees him: RT runs across their view, BK away from them
  const RT = V(), BK = V();
  function fan(open, len, spread, op, t) {
    const h = anchor('hips', _a); dir0(BK, 0, 0, -1); const cam = camNow();
    if (cam) { _b.subVectors(h, cam.position); _b.y = 0; if (_b.lengthSq() > 0.04) BK.copy(_b).normalize(); }
    RT.set(-BK.z, 0, BK.x); h.addScaledVector(BK, 0.12); h.y -= 0.02; TAILS.shape(h, RT, BK, open, len, spread, op, t); return h;
  }

  // ---- his moves ----
  const MOVES = {};
  const G = PIP_COL.gold, TEAL = PIP_COL.teal, STAR = PIP_COL.star, WHITE = [1, 1, 1];
  const TRAIL = [1.0, 0.86, 0.52];      // his blade's light: pale gold
  // a cut: the crescent behind the blade just before the blow, and the blow landing
  const cut = (hit, o) => (a) => { o = o || {};
    a.trail = a.t > hit - 0.16 && a.t < hit + 0.08 ? (o.col || TRAIL) : null;
    if (cue(a, hit)) strikeFx(o.big, o.color || 0xffe2a0, o.rot, o.sparks); };
  // Attack: Callisto's sword move from the draw to the end of the cut, back on guard; the blow lands at 1.70 s
  MOVES.attack = cut(1.70);
  // Counter: he slips aside (Callisto's dodge), then cuts back from his guard
  MOVES.counter = cut(1.95, { big: true });

  // Flurry: Europa's two cuts (her right hand high to low, her left hand down across it; in his left hand a thread of light), then
  // Callisto's cut. Three blows: 1.22, 1.49, 2.60
  const flurryEnd = cut(2.60, { big: true });
  MOVES.flurry = (a, dt) => { const T = a.t;
    const k1 = win(T, 0.92, 1.30, 0.08), k2 = win(T, 1.18, 1.58, 0.08), kr = win(T, 1.55, 1.75, 0.08);
    if (T > 0.3 && T < 1.95) { const tip = bladeSparks(Math.max(k1, 0.5 * kr, 0.12), dt, STAR, WHITE); if (k1 > 0.2) light(tip, 0.9 * k1, 0xffd890); } else prevB.on = false;
    a.thread = T > 1.12 && T < 1.62;
    if (T < 1.4) a.trail = T > 1.06 && T < 1.30 ? [1.0, 0.95, 0.85] : null;
    const X = foeChest(_c);
    if (cue(a, 1.22)) { burst(X, 60, 2.2, 0.55, 0.04, G, 0.5, 1.4, 0.3); shock(X, 0.05, 0.42, 0.30, STAR); BF.slash(X, 0xfff0c0, 0.9, 1.0, 0.28); shakeNow = 0.2; }
    if (cue(a, 1.49)) { burst(X, 46, 1.8, 0.5, 0.04, WHITE, 0.5, 1.4, 0.3); shock(X, 0.04, 0.34, 0.26, G); BF.slash(X, 0xffe2a0, -0.7, 1.0, 0.28); shakeNow = 0.25; }
    if (cue(a, 1.221) || cue(a, 1.491)) BF.flashLight(X, 0xffe0a0, 1.6, 0.2);      // a flash on his foe at each blow
    if (cue(a, 1.72)) { const c = anchor('hips', _d); c.y += 0.14; shock(c, 0.22, 0.95, 0.55, G, true); }
    if (T > 1.9) flurryEnd(a, dt);
  };

  // Ember Edge: Callisto's cut with his blade on fire (Io's witchfire, as her hand burns before she throws): it catches as he draws,
  // burns on guard, and bursts on the blow (embers, fire)
  const FIRE = [1.0, 0.45, 0.10], FIRE2 = [1.0, 0.82, 0.35];
  const emberCut = cut(1.70, { color: 0xffa040, col: [1.0, 0.55, 0.15], sparks: [1, 0.6, 0.2] });
  MOVES.ember = (a, dt) => { const T = a.t, k = sm(0.55, 0.95, T) * (1 - sm(2.1, 2.7, T)), flare = win(T, 1.55, 1.95, 0.1);
    bladeFlame(k, dt, FIRE, FIRE2, 70 + 120 * flare, 0.35);
    if (k > 0.01) { const m = anchor('bladeMid', _a); show(gBlade, m, 0.30 + 0.25 * flare + 0.03 * Math.sin(T * 23), 0.9 * k); gBlade.material.color.setRGB(1.0, 0.5, 0.15); light(m, 1.2 * k + flare, 0xff8030); }
    if (cue(a, 0.6)) { const tp = anchor('tip', _b); burst(tp, 18, 0.8, 0.45, 0.03, FIRE2, 0.2, 1.2, 0.4); }
    emberCut(a, dt);
    if (cue(a, 1.701)) { const X = foeChest(_c); burst(X, 70, 2.4, 0.7, 0.045, FIRE, 0.4, 1.3, 0.4); burst(X, 30, 1.2, 0.9, 0.05, FIRE2, -0.3, 1.0, 0.8); BF.embers.emit(X, [1, 0.55, 0.15], 60, { speed: 1.2, life: 1.4, spread: 0.2, grav: 0.6, up: 1 }); BF.flashLight(X, 0xff9040, 3.2, 0.35); shock(X, 0.05, 0.5, 0.35, FIRE2); }
    const ab = win(T, 1.70, 2.6, 0.15); if (ab > 0.01) { const X = foeMid(_d, 0.9); if (Math.random() < 30 * dt * ab) BF.embers.emit(X, [1, 0.5, 0.12], 2, { speed: 0.3, life: 1.1, spread: 0.25, grav: 0.8, up: 1 }); }
  };

  // Tide Edge: Callisto's cut with his blade in Europa's cold blue foxfire; it breaks over his foe like a wave
  const FOX = [0.36, 0.78, 1.0], FOXP = [0.84, 0.95, 1.0];
  const tideCut = cut(1.70, { color: 0x8fd8ff, col: [0.45, 0.85, 1.0], sparks: [0.6, 0.9, 1] });
  MOVES.tide = (a, dt) => { const T = a.t, k = sm(0.55, 0.95, T) * (1 - sm(2.1, 2.7, T)), flare = win(T, 1.55, 1.95, 0.1);
    bladeFlame(k, dt, FOX, FOXP, 60 + 110 * flare, 0.18);
    if (T > 1.4 && T < 1.9) bladeSparks(0.9, dt, FOX, FOXP); else if (T < 1.4) prevB.on = false;
    if (k > 0.01) { const m = anchor('bladeMid', _a); show(gBlade, m, 0.30 + 0.25 * flare + 0.03 * Math.sin(T * 17), 0.9 * k); gBlade.material.color.setRGB(0.36, 0.78, 1.0); light(m, 1.2 * k + flare, 0x4f9cff); }
    if (cue(a, 0.6)) { const tp = anchor('tip', _b); burst(tp, 18, 0.7, 0.45, 0.03, FOXP, 0.2, 1.2, 0.3); }
    tideCut(a, dt);
    if (cue(a, 1.701)) { const X = foeChest(_c); burst(X, 70, 2.2, 0.6, 0.045, FOX, 0.9, 1.2, 0.6); burst(X, 40, 1.4, 0.7, 0.04, FOXP, 1.4, 1.0, 0.9);
      shock(X, 0.05, 0.55, 0.35, FOXP); const f = foeMid(_d, 0); shock(f, 0.15, 0.9, 0.6, FOX, true); BF.flashLight(X, 0x66c8ff, 3, 0.35); }
    const sp = win(T, 1.70, 2.3, 0.1); if (sp > 0.01 && Math.random() < 40 * dt * sp) { const f = foeMid(_d, 0.15); emit(f.x + rs() * 0.3, f.y, f.z + rs() * 0.3, rs() * 0.3, 1.2 + Math.random(), rs() * 0.3, 0.6, 0.04, Math.random() < 0.5 ? FOX : FOXP, 3.0, 0.3); }
  };

  // Starfall Cut: he leaps (Kore's jump), his blade throws a canopy of sparks over his foe (Kore's Curtain Call), it falls as rain,
  // a star comes down on his foe, and he lands into Callisto's cut as it strikes (1.95 s)
  const starCut = cut(1.95, { big: true, color: 0xfff0c0 });
  MOVES.starfall = (a, dt) => { const T = a.t;
    dim(0.35 * win(T, 0.4, 2.4, 0.3));
    const up = win(T, 0.42, 1.15, 0.08);
    if (up > 0.01) { const tp = anchor('tip', _a), top = foeMid(_b, 2.35), n = 90 * dt * up;
      for (let i = 0; i < n || (i === 0 && Math.random() < n); i++) { const u = Math.random() * sm(0.42, 1.0, T), p = _c.copy(tp).lerp(top, u); p.y += 0.5 * Math.sin(u * PI) + rs() * 0.06; p.x += rs() * 0.12 * u; p.z += rs() * 0.25 * u;
        emit(p.x, p.y, p.z, rs() * 0.06, rs() * 0.06, rs() * 0.06, 0.7 + Math.random() * 0.6, 0.03 + Math.random() * 0.04, Math.random() < 0.5 ? STAR : G, 0, 1.2); }
      show(gHand, tp, 0.25, 0.8 * up); light(tp, 1.2 * up, 0xffd070); }
    const rain = win(T, 1.05, 2.1, 0.12);
    if (rain > 0.01) { const n = 110 * dt * rain, c = foeMid(_b, 2.3);
      for (let i = 0; i < n; i++) emit(c.x + rs() * 0.55, c.y + rs() * 0.15, c.z + rs() * 0.45, rs() * 0.05, -1.8 - Math.random(), rs() * 0.05, 0.75, 0.03 + Math.random() * 0.03, Math.random() < 0.4 ? TEAL : (Math.random() < 0.5 ? STAR : G), 1.5, 0.2);
      light(foeMid(_d, 1.6), 1.0 * rain, 0xffe0a0); }
    if (cue(a, 1.2)) BF.moonfall(foeChest(), ptex.star, 0.75);
    starCut(a, dt);
    if (cue(a, 1.951)) { const X = foeChest(_c); BF.ring(foeMid(_d, 0), 0xffd890, 0.2, 1.8, 0.7, 0.9); burst(X, 90, 2.6, 0.8, 0.05, G, 0.6, 1.2, 0.5); burst(X, 50, 1.6, 0.9, 0.04, TEAL, 0.6, 1.2, 0.6); shock(X, 0.1, 0.9, 0.45, STAR); shakeNow = 0.7; }
  };

  // Chart: he holds up a pane (Callisto's Silverglass), and on it his map and compass; a clock ring (Kore's Stop) turns before it,
  // slows and stills, flies out and locks round his foe (2.1 s): he has its measure. The pane breaks into shards (2.47 s)
  const PN = V(), PS = V();
  MOVES.chart = (a, dt) => { const T = a.t;
    dim(0.35 * win(T, 0.5, 3.0, 0.3));
    const form = sm(0.68, 1.2, T), brk = sm(2.47, 2.6, T), alive = form * (1 - brk), grow = form < 1 ? form * (1 + 0.35 * Math.sin(PI * form) * (1 - form)) : 1;
    dir0(PN, 0.6, 0, 0.8).normalize(); dir0(PS, 0.8, 0, -0.6);      // turned a little more toward us than Callisto's, so the map reads
    const C = anchor('handL', _a).addScaledVector(PN, 0.14); C.y -= 0.06; if (!a.C) a.C = V(); if (T < 2.47) a.C.copy(C); else C.copy(a.C);
    const R = 0.48;
    pane.visible = alive > 0.01; if (pane.visible) { pane.position.copy(C); pane.quaternion.setFromUnitVectors(_b.set(0, 0, 1), PN).multiply(new THREE.Quaternion().setFromAxisAngle(_d.set(0, 0, 1), 0.9 * (1 - form) + 0.05 * Math.sin(T * 1.7))); pane.scale.setScalar(2 * R / 0.9 * Math.max(0.02, grow)); pane.material.opacity = alive * (0.86 + 0.14 * Math.sin(T * 13)); light(C, 0.8 * alive, 0x80e0d0); }
    for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + T * 0.5, on = sm(0.9, 1.2, T) * (1 - brk); if (Math.random() < 6 * dt * on) { _d.copy(C).addScaledVector(PS, Math.cos(an) * R * grow).addScaledVector(UP, Math.sin(an) * R * grow); emit(_d.x, _d.y, _d.z, 0, 0.05, 0, 0.5, 0.035, i % 2 ? STAR : TEAL, 0, 1); } }
    if (cue(a, 0.75)) burst(C, 20, 0.6, 0.5, 0.03, STAR, 0, 1.2, 0);
    // the clock ring: turns fast, slows, stills (1.8 s), flies to his foe and locks round it (2.1 s), hangs, breaks into points (2.9 s)
    if (a.rot == null) a.rot = 0; const w = 5.2 * (1 - sm(1.3, 1.8, T)); a.rot -= w * dt;
    const k = sm(0.95, 1.1, T) * (1 - sm(2.88, 2.93, T));
    if (k > 0.01) {
      const go = sm(1.8, 2.1, T), near = _b.copy(C).addScaledVector(PN, 0.05), tgt = foeMid(_c, 1.0); const p = near.lerp(tgt, go * go * (3 - 2 * go));
      const size = lerp(0.62 * sm(0.95, 1.3, T), 1.15, go);
      show(clockA, p, size, k, a.rot); show(clockB, p, size * 0.46, 0.7 * k, -a.rot * 0.5); show(gFoe, p, size * 1.4, 0.3 * k); light(p, 0.6 * k, 0xffd070);
      if (w > 0.4 && Math.random() < 6 * w * dt) { const an = Math.random() * TAU, r = size * 0.44; emit(p.x + r * Math.cos(an) * PS.x, p.y + r * Math.sin(an), p.z + r * Math.cos(an) * PS.z, 0, 0, 0, 0.5, 0.03, Math.random() < 0.5 ? STAR : TEAL, 0, 0.8); }
      a.at = (a.at || V()).copy(p); }
    if (cue(a, 1.8)) shock(a.at || C, 0.30, 0.05, 0.35, STAR);
    if (cue(a, 2.1)) { const p = foeMid(_c, 1.0); shock(p, 0.95, 0.42, 0.22, STAR); shock(p, 0.2, 0.9, 0.5, G); BF.flashLight(p, 0xffe0a0, 2, 0.3); }
    if (cue(a, 2.47)) { burst(a.C, 50, 1.4, 0.7, 0.045, TEAL, 0.8, 1.2, 0.2); burst(a.C, 30, 1.0, 0.7, 0.04, STAR, 0.8, 1.2, 0.2); shock(a.C, 0.2, 0.6, 0.3, TEAL); }
    if (cue(a, 2.9)) { const p = foeMid(_c, 1.0), R2 = 0.5; for (let i = 0; i < 60; i++) { const an = i / 60 * TAU; emit(p.x + R2 * Math.cos(an) * PS.x, p.y + R2 * Math.sin(an), p.z + R2 * Math.cos(an) * PS.z, 0, 0, 0, 0.75 + 0.35 * Math.random(), 0.04, i % 3 ? G : STAR, 0, 0); } }
    const hang = win(T, 2.1, 3.4, 0.2); if (hang > 0.01) { show(gFoe, foeMid(_d, 1.0), 1.1, 0.25 * hang); }
  };

  // Pilfer: he pounces like a fox on a mouse (Europa's pounce); as he lands, something bright flies off his foe into his cupped hands
  MOVES.pilfer = (a, dt) => { const T = a.t;
    if (cue(a, 1.45)) { const X = foeChest(_c); burst(X, 14, 0.5, 0.4, 0.03, STAR, 0, 1.2, 0.2); }
    if (cue(a, 1.58)) BF.projectile({ from: foeChest(), to: () => anchor('handL', V()).lerp(anchor('handR', V()), 0.5), dur: 0.3, size: 0.09, color: 0xffe9a8, halo: 0xffc860, arc: 0.35, tex: BF.T.star, spin: 9, trail: [0.3, 0.86, 0.84] });
    if (cue(a, 1.88)) { const h = anchor('handL', _c).lerp(anchor('handR', _d), 0.5); burst(h, 30, 0.9, 0.5, 0.035, G, 0.3, 1.3, 0.4); shock(h, 0.03, 0.28, 0.25, STAR); BF.flashLight(h, 0xffe0a0, 1.6, 0.25); }
    const keep = win(T, 1.88, 2.75, 0.12); if (keep > 0.01) { const h = anchor('handL', _c).lerp(anchor('handR', _d), 0.5); show(gHand, h, 0.2 + 0.03 * Math.sin(T * 9), keep); light(h, 0.6 * keep, 0xffd890); if (Math.random() < 10 * dt * keep) emit(h.x, h.y, h.z, rs() * 0.05, 0.12, rs() * 0.05, 0.5, 0.025, Math.random() < 0.5 ? STAR : TEAL, 0, 1); }
  };

  // True North, his Hour (Europa's When the Bell Falls Silent): two fingers to his collar, the lights go down, nine tails of gold
  // foxfire open behind him like a fan, a compass rose turns under him, flame lies along his shoulders. Then it lets go (4.9 s).
  MOVES.true_north = (a, dt) => { const T = a.t;
    const open = sm(1.5, 2.8, T) * (1 - sm(4.4, 5.15, T)), hush = win(T, 0.95, 5.2, 0.5), rose = sm(1.0, 1.9, T) * (1 - sm(4.6, 5.3, T));
    dim(0.55 * hush); trK = Math.max(trK, 0.35 * open);
    const h = fan(open, 1.45, 1.22, Math.min(1, open * 1.4), bt);
    floorRose(anchor('feet', _b), 0.95, rose, T);
    if (open > 0.02) { _c.copy(h); _c.y += 0.6; light(_c, 1.5 * open, 0xffb040);
      const n = 22 * open * dt; for (let i = 0; i < n || (i === 0 && Math.random() < n); i++) { _c.copy(h).addScaledVector(RT, rs() * 1.0 * open); _c.y += 0.3 + Math.random() * 1.3; emit(_c.x + rs() * 0.05, _c.y, _c.z + rs() * 0.05, rs() * 0.06, 0.15 * (0.5 + Math.random()), rs() * 0.06, 0.3 + Math.random() * 0.35, 0.03 * (0.6 + 0.7 * Math.random()), Math.random() < 0.3 ? STAR : G, -0.2, 0.9); }
      // a mantle of flame along his shoulders
      B.upperArm_R.getWorldPosition(_d); B.upperArm_L.getWorldPosition(_e); const m = 40 * open * dt;
      for (let i = 0; i < m || (i === 0 && Math.random() < m); i++) { _c.lerpVectors(_d, _e, Math.random()); _c.y += 0.03; emit(_c.x + rs() * 0.03, _c.y, _c.z + rs() * 0.03, rs() * 0.06, 0.22 * (0.5 + Math.random()), rs() * 0.06, 0.3 + Math.random() * 0.35, 0.025 * (0.6 + 0.7 * Math.random()), Math.random() < 0.3 ? STAR : G, -0.2, 0.9); } }
    if (rose > 0.02 && Math.random() < 30 * dt * rose) { const f = anchor('feet', _c), an = Math.random() * TAU, r = 0.9 * Math.random(); emit(f.x + Math.cos(an) * r, f.y + 0.03, f.z + Math.sin(an) * r, 0, 0.25, 0, 0.8, 0.03, Math.random() < 0.5 ? TEAL : STAR, 0, 0.5); }
    if (cue(a, 0.95)) burst(anchor('handR', _b), 12, 0.35, 0.5, 0.02, STAR, -0.1, 1.6, 0.1);
    if (cue(a, 4.96)) { const p = anchor('handR', _b); burst(p, 26, 0.9, 0.5, 0.028, G, 0.2, 1.3, 0.3); shock(p, 0.02, 0.22, 0.35, G); shock(anchor('feet', _c), 0.3, 1.3, 0.6, STAR, true); }
  };

  let act = null, bt = 0;
  function update(dt) {
    bt += dt; frame();
    for (const s of auto) s.visible = false;
    glow.begin(); dimK = 0; trK = 0;
    shakeNow = Math.max(0, shakeNow - dt * 2.5);
    if (act) { act.t += dt; act.trail = null; act.thread = false; if (act.fn) act.fn(act, dt); }
    trail(!!(act && act.trail), (act && act.trail) || PIP_COL.star, 0.13);
    thread(!!(act && act.thread), 0.45);
    darkNow += (0.8 * dimK - darkNow) * Math.min(1, dt * 10 + (dt === 0 ? 1 : 0));
    glow.trance(trK, 0xffc060);
    glow.update(dt); SH.step(dt); P.step(dt, bt);
    BF.update(dt, bt, 0);
  }
  return {
    fx, anchor, update, state: {},
    play(name) { act = { name, t: 0, fired: {}, fn: MOVES[name] || null }; prevB.on = false; return !!MOVES[name]; },
    stop() { act = null; },
    has: (name) => !!MOVES[name],
    moves: Object.keys(MOVES),
    get dark() { return darkNow; }, get shake() { return shakeNow; },
    reset() { act = null; BF.shield(false); BF.clear && BF.clear(); hist.length = 0; thrH.length = 0; trailM.visible = thrM.visible = false; shakeNow = 0; darkNow = 0; P.clear(); SH.clear(); glow.clear(); for (const s of auto) s.visible = false; prevB.on = false; },
    dispose() { this.reset(); scene.remove(fx); }
  };
}
