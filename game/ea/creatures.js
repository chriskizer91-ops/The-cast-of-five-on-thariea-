// Creatures of the Moonwood. Cursed ones see, chase and lunge at the witches;
// unweave the curse and they go back to being themselves.
import * as THREE from 'three';
import { WL, edgeD } from './world.js';
import { COL } from './magic.js';
import { makeM7 } from './m7.js';
import { V3 as KV, T, paint, prep, tube, ell, warp, tufts, glowMat } from './kit.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const A = (p, c) => { p.add(c); return c; };
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
const SPH = new THREE.SphereGeometry(1, 14, 10), CYL = (() => { const g = new THREE.CylinderGeometry(1, 1, 1, 8); g.translate(0, -0.5, 0); return g; })();
const CONE = new THREE.ConeGeometry(1, 1, 8); CONE.translate(0, 0.5, 0);
const THORN = new THREE.ConeGeometry(1, 1, 5); THORN.translate(0, 0.5, 0);

export const SPECIES = {
  stag: { name: 'Rot-Stag', m7: 'rotstag', scale: 1.15, R: 0.45, L: 0.8, leg: 0.95, walk: 1.8, run: 8.5, sight: 34, fov: 2.2, reach: 3.2, windup: 0.55, dash: 15, dashT: 0.55, dmg: 20, curse: 90 },
  hound: { name: 'Thornhound', m7: 'thornhound', scale: 1.55, R: 0.3, L: 0.65, leg: 0.5, walk: 2.4, run: 10, sight: 36, fov: 2.8, reach: 2.6, windup: 0.3, dash: 13, dashT: 0.32, dmg: 11, curse: 55 },
  stoat: { name: 'Wickstoat', m7: 'wickstoat', scale: 1.7, R: 0.25, L: 0.9, leg: 0.32, walk: 2.6, run: 9, sight: 28, fov: 2.4, reach: 2.4, windup: 0.4, dash: 13, dashT: 0.4, dmg: 12, curse: 60 },
  cap: { name: 'Glowcap', m7: 'glowcap', scale: 1.7, R: 0.32, L: 0.32, leg: 0.4, walk: 1.4, run: 6, sight: 24, fov: 2.6, reach: 2.2, windup: 0.6, dash: 10, dashT: 0.4, dmg: 10, curse: 50, biped: true },
  moth: { name: 'Gloam Moth', L: 0.4, R: 0.16, leg: 0, walk: 2.6, run: 7.5, sight: 42, fov: 3.6, reach: 7, windup: 0.5, dash: 14, dashT: 0.6, dmg: 9, curse: 45, fly: true },
};

// ---- the Gloam Moth: painted wings (luna-moth when free, bruised violet when cursed), fuzzy body ----
function wingTex(cursed, hind) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
  const base = cursed ? ['#1a0b24', '#3a1450'] : ['#cdf2d2', '#8fd8b0'];
  const g = x.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, base[0]); g.addColorStop(1, base[1]); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = cursed ? '#ff40d8' : '#6a8a70'; x.lineWidth = 2;
  for (let k = 0; k < 9; k++) { x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(90 + k * 8, 30 + k * 18, 256, k * 30 + 10); x.stroke(); }
  x.lineWidth = 10; x.strokeStyle = cursed ? '#8a10a0' : '#e88ac8'; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(120, -10, 256, 30); x.stroke();
  const ex = hind ? 150 : 170, ey = hind ? 150 : 110;
  for (const [r, col] of [[34, cursed ? '#ff30e0' : '#f6d070'], [24, cursed ? '#100410' : '#6a3a8a'], [14, cursed ? '#ff9af0' : '#f8f0e0'], [6, '#100810']]) { x.fillStyle = col; x.beginPath(); x.arc(ex, ey, r, 0, 7); x.fill(); }
  for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.12})`; x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const MOTH = {};
function mothParts() {
  if (MOTH.ready) return MOTH;
  const bodyGeo = (cursed) => {
    const fur = cursed ? ['#2a1036', '#5a1870'] : ['#f4f0e0', '#c8e8c8'];
    const thorax = ell(0.12, 0.12, 0.16, 20, 14), abd = T(warp(ell(0.09, 0.09, 0.32, 20, 16), v => { v.x *= 1 + 0.12 * Math.sin(v.z * 40); v.y *= 1 + 0.12 * Math.sin(v.z * 40); }), [0, -0.01, -0.3]), head = T(ell(0.08, 0.08, 0.08, 16, 12), [0, 0.01, 0.17]);
    const parts = [paint(thorax, fur[0]), paint(abd, fur[1], 0, 0.2), paint(head, fur[0])];
    parts.push(tufts(T(ell(0.13, 0.13, 0.17, 16, 12), [0, 0, 0]), 900, 0.05, (p, r) => [r < 0.5 ? fur[0] : fur[1], 0], (p, n) => n.clone().add(V3(0, 0, -0.8)), 3));
    for (const s of [-1, 1]) {
      parts.push(paint(T(ell(0.035, 0.035, 0.03, 12, 8), [s * 0.055, 0.03, 0.22]), cursed ? '#ff30d0' : '#ffe8a0', cursed ? 3 : 1.2));
      const ant = tube([V3(s * 0.03, 0.07, 0.2), V3(s * 0.09, 0.2, 0.3), V3(s * 0.16, 0.26, 0.34)], 0.006, 12, 5);
      parts.push(paint(ant, '#c8b080'));
      for (let k = 0; k < 10; k++) { const c = ant.userData.curve.getPointAt(0.2 + k / 12); parts.push(paint(T(new THREE.BoxGeometry(0.004, 0.05, 0.004), [c.x + s * 0.02, c.y, c.z], [0, 0, s * 0.8]), '#d8c090')); }
    }
    for (let k = 0; k < 4; k++) { const z = 0.08 - k * 0.07; for (const s of [-1, 1]) parts.push(paint(tube([V3(s * 0.08, -0.06, z), V3(s * 0.16, -0.12, z), V3(s * 0.18, -0.2, z + 0.03)], 0.008, 6, 4), '#3a2a30')); }
    return mergeGeometries(parts.map(prep));
  };
  const wingGeo = (fwd) => {
    const s = new THREE.Shape(); s.moveTo(0, 0);
    if (fwd) { s.bezierCurveTo(0.4, 0.5, 1.0, 0.5, 1.15, 0.12); s.bezierCurveTo(1.05, -0.2, 0.5, -0.3, 0, 0); }
    else { s.bezierCurveTo(0.5, -0.05, 0.95, -0.4, 0.8, -0.95); s.bezierCurveTo(0.75, -1.4, 0.62, -1.7, 0.55, -1.75); s.bezierCurveTo(0.5, -1.2, 0.25, -0.35, 0, 0); }
    const g = new THREE.ShapeGeometry(s, 80); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { uv.setXY(i, p.getX(i) / 1.2, (p.getZ(i) + 0.5) / (fwd ? 1 : 1.8) + (fwd ? 0 : 0.6)); p.setY(i, Math.sin(p.getX(i) * 2.5) * 0.05); }
    g.computeVertexNormals(); return g;
  };
  MOTH.body = { cursed: bodyGeo(true), free: bodyGeo(false) };
  MOTH.wing = { f: wingGeo(true), h: wingGeo(false) };
  const wm = (cursed, hind) => new THREE.MeshStandardMaterial({ map: wingTex(cursed, hind), side: THREE.DoubleSide, roughness: 0.7, emissive: cursed ? '#ff40e0' : '#8affc0', emissiveMap: wingTex(cursed, hind), emissiveIntensity: cursed ? 0.35 : 0.18 });
  MOTH.wm = { cursed: [wm(true, false), wm(true, true)], free: [wm(false, false), wm(false, true)] };
  MOTH.bm = glowMat({ roughness: 0.9, emissive: '#3a3046' });
  MOTH.ready = true; return MOTH;
}

function build(sp, S) {
  const root = new THREE.Group();
  const o = { root };
  if (S.fly) {
    const M = mothParts();
    const b = A(root, new THREE.Group()); o.body = b;
    o.bodyMesh = A(b, new THREE.Mesh(M.body.cursed, M.bm));
    o.wings = [];
    for (const s of [-1, 1]) for (const fwd of [1, 0]) {
      const piv = A(b, new THREE.Group()); piv.position.set(s * 0.08, 0.04, fwd ? 0.06 : -0.04);
      const w = A(piv, new THREE.Mesh(fwd ? M.wing.f : M.wing.h, M.wm.cursed[fwd ? 0 : 1]));
      if (s < 0) w.scale.x = -1;
      w.rotation.y = fwd ? 0.25 * s : -0.35 * s;
      o.wings.push({ piv, s, w, fwd });
    }
    b.scale.setScalar(1.3); for (const w of o.wings) w.w.scale.multiplyScalar(0.55);
  } else {
    const m = makeM7(S.m7, S.scale);
    o.m7 = m; root.add(m.mesh);
  }
  o.aura = A(root, mesh(SPH, new THREE.MeshBasicMaterial({ color: '#b020ff', transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false })));
  o.aura.scale.set(S.R * 2.6 + 0.2, (S.fly ? S.R * 2.6 : S.leg + S.R) + 0.3, S.L * 1.6 + 0.3);
  o.aura.position.y = S.fly ? 0 : (S.leg + S.R) * 0.6;
  const bar = new THREE.Group(); bar.visible = false;
  A(bar, mesh(new THREE.PlaneGeometry(1, 0.08), new THREE.MeshBasicMaterial({ color: '#120818', transparent: true, opacity: 0.7, depthWrite: false })));
  o.fill = A(bar, mesh(new THREE.PlaneGeometry(1, 0.06), new THREE.MeshBasicMaterial({ color: '#ff50e0', depthWrite: false })));
  o.fill.position.z = 0.001; o.fill.geometry.translate(0.5, 0, 0); o.fill.position.x = -0.5;
  o.bar = bar; root.add(bar);
  bar.position.y = (S.fly ? 0.6 : (o.m7 ? o.m7.sh.height * S.scale : S.leg + S.R * 2)) + 0.35;
  root.traverse(m => { if (m.isMesh) m.frustumCulled = false; });
  return o;
}

// procedural motion on the M7 bones (walk/trot, grazing, wind-up, tail)
const LEGS = [['fl', 0, 1], ['fr', Math.PI, 1], ['bl', Math.PI, 0], ['br', 0, 0]];
function poseM7(c, dt, time, run) {
  const b = c.m7.bones, S = c.S, amp = 0.12 + run * 0.6;
  const rz = (bn, k, v) => { if (b[bn]) b[bn].rotation[k] = v; };
  if (S.biped) {
    const s = Math.sin(c.gait);
    rz('r_thigh', 'x', s * amp); rz('l_thigh', 'x', -s * amp); rz('r_foot', 'x', Math.max(0, -s) * amp); rz('l_foot', 'x', Math.max(0, s) * amp);
    rz('r_arm', 'x', -s * amp * 0.8); rz('l_arm', 'x', s * amp * 0.8);
    if (b.body) { b.body.rotation.z = Math.sin(c.gait) * 0.08 * run + Math.sin(time * 2) * 0.03; b.body.position.y = b.body.userData.p0.y + Math.abs(Math.cos(c.gait)) * 0.04 * run; }
    if (b.head) b.head.rotation.x = c.state === 'windup' ? 0.35 : Math.sin(time * 1.5) * 0.05;
    return;
  }
  for (const [leg, ph, front] of LEGS) {
    const s = Math.sin(c.gait + ph), co = Math.cos(c.gait + ph);
    rz(leg + '_upper', 'x', -s * amp);
    rz(leg + '_lower', 'x', (front ? -1 : 1) * Math.max(0, co) * amp * 1.1);
    rz(leg + '_paw', 'x', (front ? 1 : -1) * Math.max(0, co) * amp * 0.6);
  }
  if (b.hips) { b.hips.position.y = b.hips.userData.p0.y + Math.abs(Math.sin(c.gait)) * 0.03 * run * c.S.scale; b.hips.rotation.x = c.state === 'windup' ? -0.12 : c.state === 'attack' ? 0.06 : 0; }
  const graze = (c.state === 'wander' || c.state === 'peace') && c.speed < 0.3 && Math.sin(time * 0.3 + c.gait) > 0.3;
  c.neckX = (c.neckX || 0) + ((graze ? 0.55 : c.state === 'windup' ? 0.35 : c.state === 'alert' ? -0.15 : 0) - (c.neckX || 0)) * Math.min(1, dt * 3);
  rz('neck_base', 'x', c.neckX * 0.6); rz('neck', 'x', c.neckX * 0.5); rz('head', 'x', c.neckX * 0.3);
  rz('jaw', 'x', c.state === 'attack' ? 0.3 : Math.max(0, Math.sin(time * 0.7 + c.gait)) * 0.05);
  const wag = Math.sin(time * (c.cursed ? 3 : 7) + c.gait) * (c.cursed ? 0.15 : 0.4);
  rz('tail_root', 'y', wag); rz('tail1', 'y', wag * 0.6); rz('tail2', 'y', wag * 0.6); rz('tail', 'y', wag * 0.6);
  rz('ear_l', 'z', c.state === 'chase' ? -0.3 : Math.sin(time * 2 + c.gait) * 0.08); rz('ear_r', 'z', c.state === 'chase' ? 0.3 : -Math.sin(time * 2.3 + c.gait) * 0.08);
  if (b.spine) b.spine.rotation.z = Math.sin(c.gait) * 0.03 * run;
}

export class Creatures {
  constructor(scene, world, parts) { this.scene = scene; this.world = world; this.parts = parts; this.list = []; this.freedCount = 0; this.tmp = V3(0, 0, 0); }

  spawn(sp, x, z, cursed, home) {
    const S = SPECIES[sp], o = build(sp, S);
    const c = {
      sp, S, ...o, x, z, y: this.world.h(x, z), yaw: Math.random() * 6.28, speed: 0, state: cursed ? 'wander' : 'peace',
      curse: cursed ? S.curse : 0, cursed, home: home || { x, z }, tgt: null, t: Math.random() * 3, gait: Math.random() * 6, wt: { x, z }, hitT: 0, barT: 0, lastSeen: null, flyH: 3 + Math.random() * 3,
      radius: S.R + (S.fly ? 0.6 : 0.5),
    };
    c.alive = () => c.cursed && c.active;
    c.point = () => this.tmp.set(c.x, c.y + (S.fly ? 0 : S.leg + S.R * 0.6), c.z).clone();
    if (!cursed) this.setFree(c, true);
    this.scene.add(c.root); this.list.push(c);
    return c;
  }
  setFree(c, silent) {
    c.cursed = false; c.state = 'peace'; c.curse = 0; c.aura.material.color.set('#ffd070'); c.aura.material.opacity = silent ? 0 : 0.6;
    if (c.m7) c.m7.mesh.material = c.m7.sh.free;
    else { const M = mothParts(); c.bodyMesh.geometry = M.body.free; for (const w of c.wings) w.w.material = M.wm.free[w.fwd ? 0 : 1]; }
    c.bar.visible = false;
  }
  hit(c, power, from) {
    if (!c.cursed) return false;
    c.curse -= power; c.hitT = 0.25; c.barT = 3;
    if (c.state === 'wander' || c.state === 'search') { c.state = 'alert'; c.t = 0.4; c.tgt = from; }
    if (c.curse <= 0) {
      this.setFree(c, false); this.freedCount++;
      const p = c.point();
      this.parts.burst(p, COL.free, 60, 7, 0.5, 1.4, 2);
      this.parts.burst(p, COL.curseB, 40, 5, 0.45, 1.0, 3);
      for (let k = 0; k < 30; k++) this.parts.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 2, 3 + Math.random() * 4, (Math.random() - 0.5) * 2, COL.curse, 0.6, 1.8, 0.5);
      return true;
    }
    return false;
  }
  los(a, b) {
    const W = this.world;
    for (let k = 1; k < 10; k++) { const t = k / 10, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = a.y + (b.y - a.y) * t; if (W.h(x, z) > y) return false; }
    return true;
  }
  update(dt, time, ctx) {
    const W = this.world, P = this.parts, cam = ctx.camera;
    // nearest 34 within range are active
    const pp = ctx.player.pos;
    for (const c of this.list) c.d = Math.hypot(c.x - pp.x, c.z - pp.z);
    const act = this.list.filter(c => c.d < 170).sort((a, b) => a.d - b.d).slice(0, ctx.maxCreatures);
    for (const c of this.list) c.active = false;
    for (const c of act) c.active = true;
    for (const c of this.list) c.root.visible = c.active;
    this.activeCount = act.length;
    for (const c of act) {
      const S = c.S; c.t -= dt; c.hitT -= dt; c.barT -= dt;
      let want = 0, face = null;
      // choose target: nearest witch or decoy in view
      const targets = ctx.targets();
      if (c.cursed) {
        const eyeP = V3(c.x, c.y + (S.fly ? 0 : S.leg + S.R), c.z);
        let best = null, bd = 1e9;
        for (const t of targets) {
          const dx = t.pos.x - c.x, dz = t.pos.z - c.z, d = Math.hypot(dx, dz);
          const sight = S.sight * (t.decoy ? 1.4 : 1) * (t.dimmed ? 0.6 : 1);
          if (d > sight) continue;
          let ang = Math.abs(((Math.atan2(dx, dz) - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
          const seen = d < 7 || ang < S.fov / 2 || c.state === 'chase' || c.state === 'attack';
          if (!seen) continue;
          if (!this.los(eyeP, V3(t.pos.x, t.pos.y + 1.2, t.pos.z))) continue;
          const score = d * (t.decoy ? 0.4 : 1);
          if (score < bd) { bd = score; best = t; }
        }
        if (best) { c.lastSeen = { x: best.pos.x, z: best.pos.z }; c.lostT = 0; if (c.state === 'wander' || c.state === 'search') { c.state = 'alert'; c.t = 0.6; P.burst(V3(c.x, c.y + 2.2, c.z), COL.curseB, 12, 2, 0.4, 0.6, 1); } c.tgt = best; }
        else if (c.state === 'chase') { c.lostT = (c.lostT || 0) + dt; if (c.lostT > 3) { c.state = 'search'; c.t = 6; } }
        if (Math.random() < dt * 8) P.emit(c.x + (Math.random() - 0.5) * S.R * 2, c.y + (S.fly ? 0 : S.leg + S.R * 1.2), c.z + (Math.random() - 0.5) * S.L * 2, 0, 0.8 + Math.random(), 0, Math.random() < 0.5 ? COL.curse : COL.curseB, 0.35, 1.3, 0.6);
      }
      const tg = c.tgt && c.tgt.pos;
      switch (c.state) {
        case 'wander':
        case 'peace': {
          if (c.t <= 0) {
            c.t = 3 + Math.random() * 6;
            if (Math.random() < 0.35) c.wt = null; else { const a = Math.random() * 6.28, r = Math.random() * 30; c.wt = { x: c.home.x + Math.cos(a) * r, z: c.home.z + Math.sin(a) * r }; }
          }
          if (c.state === 'peace' && c.d < 14 && c.d > 3.5 && ctx.player.speed < 3) c.wt = { x: pp.x, z: pp.z }, c.friendly = true; else c.friendly = false;
          if (c.wt) { const dx = c.wt.x - c.x, dz = c.wt.z - c.z; if (Math.hypot(dx, dz) > 1.5) { face = Math.atan2(dx, dz); want = S.walk * (c.friendly ? 1.4 : 1); } }
          if (c.state === 'peace' && Math.random() < dt * 0.8) P.emit(c.x, c.y + (S.fly ? 0.2 : S.leg + S.R * 2), c.z, 0, 1, 0, COL.free, 0.25, 1.4, 1);
          break;
        }
        case 'alert': if (tg) face = Math.atan2(tg.x - c.x, tg.z - c.z); if (c.t <= 0) c.state = 'chase'; break;
        case 'chase': {
          if (!tg) { c.state = 'wander'; break; }
          const dx = tg.x - c.x, dz = tg.z - c.z, d = Math.hypot(dx, dz);
          face = Math.atan2(dx, dz); want = S.run;
          if (d < S.reach + (S.fly ? 2 : 0) && (c.cd || 0) <= 0) { c.state = 'windup'; c.t = S.windup; }
          if (d < S.reach * 0.5) want = 0;
          break;
        }
        case 'windup': if (tg) face = Math.atan2(tg.x - c.x, tg.z - c.z); want = -0.6; if (c.t <= 0) { c.state = 'attack'; c.t = S.dashT; c.hitDone = false; } break;
        case 'attack': {
          want = S.dash; face = null;
          for (const t of targets) if (!c.hitDone && !t.decoy && Math.hypot(t.pos.x - c.x, t.pos.z - c.z) < c.radius + 0.8 && Math.abs(t.pos.y + 1 - (c.y + (S.fly ? 0 : 1))) < 2.2) { c.hitDone = true; ctx.taint(t, S.dmg, c); }
          if (c.t <= 0) { c.state = 'chase'; c.cd = 1.4 + Math.random(); }
          break;
        }
        case 'search': {
          if (c.lastSeen) { const dx = c.lastSeen.x - c.x, dz = c.lastSeen.z - c.z; if (Math.hypot(dx, dz) > 2) { face = Math.atan2(dx, dz); want = S.walk * 1.6; } }
          if (c.t <= 0) { c.state = 'wander'; c.t = 0; }
          break;
        }
      }
      c.cd = (c.cd || 0) - dt;
      if (c.hitT > 0) want *= 0.2;
      if (face !== null) { let d = ((face - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; c.yaw += Math.max(-dt * 4.5, Math.min(dt * 4.5, d)); }
      c.speed += (want - c.speed) * Math.min(1, dt * (c.state === 'attack' ? 10 : 4));
      const nx = c.x + Math.sin(c.yaw) * c.speed * dt, nz = c.z + Math.cos(c.yaw) * c.speed * dt;
      const gh = W.h(nx, nz);
      if (S.fly || gh > WL - 0.5) { c.x = nx; c.z = nz; } else { c.yaw += 1.5 * dt * 3; c.t = Math.min(c.t, 0.2); c.wt = null; }
      { const ed = edgeD(c.x, c.z); if (ed > 0.95) { c.x *= 0.95 / ed; c.z *= 0.95 / ed; } }
      if (!S.fly) { const p = { x: c.x, z: c.z }; W.collide(p, S.R * 0.6); c.x = p.x; c.z = p.z; }
      const g = Math.max(W.h(c.x, c.z), S.fly ? WL : -99);
      if (S.fly) {
        let fh = c.flyH + Math.sin(time * 1.3 + c.gait) * 0.6;
        if (c.state === 'attack' && tg) fh = Math.max(0.8, (tg.y - g) + 1.2);
        c.y += (g + fh - c.y) * Math.min(1, dt * (c.state === 'attack' ? 6 : 2));
      } else c.y = g;
      // pose
      c.root.position.set(c.x, c.y, c.z); c.root.rotation.y = c.yaw;
      c.gait += dt * (2 + Math.abs(c.speed) * 1.4);
      const run = Math.min(1, Math.abs(c.speed) / S.run);
      if (S.fly) {
        const f = Math.sin(time * (c.state === 'attack' ? 22 : 11) + c.gait) * (0.55 + run * 0.4);
        for (const w of c.wings) { w.piv.rotation.z = w.s * (0.15 + f) ; w.piv.rotation.x = w.fwd ? 0 : 0.1 * f; }
        c.body.rotation.x = c.state === 'attack' ? 0.4 : -run * 0.1 + Math.sin(time * 1.3 + c.gait) * 0.05;
      } else poseM7(c, dt, time, run);
      // aura + flash
      if (c.cursed) { c.aura.material.opacity = 0.04 + 0.03 * Math.sin(time * 4 + c.gait) + (c.hitT > 0 ? 0.4 : 0) + (c.state === 'windup' ? 0.15 : 0); }
      else if (c.aura.material.opacity > 0) c.aura.material.opacity = Math.max(0, c.aura.material.opacity - dt * 0.4);
      c.bar.visible = c.cursed && c.barT > 0;
      if (c.bar.visible) { c.bar.quaternion.copy(cam.quaternion).premultiply(c.root.quaternion.clone().invert()); c.fill.scale.x = Math.max(0.001, c.curse / S.curse); }
    }
  }
  populate(SPIRES, rngf) {
    const W = this.world, R = rngf;
    const ok = (x, z) => W.h(x, z) > WL + 0.5 && edgeD(x, z) < 0.9;
    const pickSp = () => { const r = R(); return r < 0.28 ? 'hound' : r < 0.48 ? 'stag' : r < 0.66 ? 'moth' : r < 0.84 ? 'stoat' : 'cap'; };
    for (const s of SPIRES) for (let k = 0; k < 7; k++) { const a = R() * 6.28, r = 22 + R() * 40, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; if (ok(x, z) || true) this.spawn(k < 3 ? 'hound' : pickSp(), x, z, true, { x: s.x, z: s.z }); }
    for (let k = 0; k < 14; k++) { const a = k / 14 * 6.28, r = 140 + R() * 80, x = Math.cos(a) * r, z = Math.sin(a) * r; if (ok(x, z)) this.spawn(pickSp(), x, z, true); }
    let n = 0;
    while (n < 110) {
      const x = (R() - 0.5) * 1440, z = (R() - 0.5) * 1440;
      if (!ok(x, z) || Math.hypot(x, z + 525) < 60) continue;
      const cursed = W.curse(x, z) > 0.15 || R() < 0.55;
      const sp = pickSp();
      this.spawn(sp, x, z, cursed);
      if (sp === 'hound' && cursed) for (let j = 0; j < 2; j++) this.spawn('hound', x + R() * 6, z + R() * 6, true, { x, z });
      n++;
    }
    // a few gentle ones right near the start so the first thing you meet is friendly
    for (let k = 0; k < 4; k++) this.spawn(['stag', 'moth', 'cap', 'stoat'][k], 15 + k * 6, -505 + k * 4, false);
    this.spawn('hound', -30, -470, true); this.spawn('stag', 45, -455, true);
  }
}
