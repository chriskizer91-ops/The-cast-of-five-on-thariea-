// encounter.js (3D lands): touch a beast and a fight starts. Step 2 of docs/eleven-altars/plan.md.
//
// Chris (Dec 5, docs/decisions.md): "Touch a beast you see." Beasts roam in plain sight; walking into a corrupted one,
// or being caught by it, starts a fight; fights can be avoided.
//
//   Walking: corrupted beasts (Eleven Altars' own cursed state) notice Kore at a short range (8 m in front of them,
//   4.5 m behind), give their alert burst and come at her a little slower than she runs. They give up after 7 s or
//   16 m. Peaceful beasts stay peaceful. Touching a corrupted beast (any of the three heroes) starts the fight.
//   The start: the picture on screen twists into a swirl with a gold ring and a pale flash (ours), then the fight
//   happens on the spot: the flattest open ground near where they met (no trees, rocks, water or slopes), the party
//   in a line on one side, the beast (and up to two of its kind close by) on the other, a camera sweep, then a fixed
//   camera checked clear of rock, trees and the hillside.
//   The stand-in fight: one big Attack button, a Flee button and small health bars. Each Attack makes the next hero
//   (Kore, Io, Pip) play her plain attack and the beast its flinch; every second turn the beast strikes back.
//   Won: the beast plays calmed (its curse pulled out), thanks, then wild, and wanders off peaceful. The party is back
//   walking where they were, with 4 s of safety. Fled: back walking; the beast stays corrupted and keeps away 6 s.
//
// The beasts' moves (idle, walk, run, attack, flinch, calmed, thanks, wild) are Eleven Altars' own, from its
// creatures2 Animator (game/ea/creatures2/common/anim.js, copied unchanged), played on the home valley's M7 beasts.
// The heroes' moves are their own clips (assets/3d/anims/*.anims.json): battle stance, plain attack, hurt and win.
import * as THREE from 'three';
import { Animator } from '../ea/creatures2/common/anim.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const RULES = { notice: 8, noticeBehind: 4.5, chaseSpeed: 3.0, giveUpT: 7, giveUpD: 16, safeT: 4, keepAwayT: 6, joinR: 12, maxFoes: 3 };

// Eleven Altars' M7 bones, named the way its creatures2 Animator names them (its catalog's own map, creatures2/catalog.js)
const M7MAP = { neck0: 'neck_base', neck1: 'neck', tail0: 'tail_root', tail1: 'tail', tail2: 'tail2', l_fu: 'fl_upper', l_fl: 'fl_lower', l_ff: 'fl_paw', r_fu: 'fr_upper', r_fl: 'fr_lower', r_ff: 'fr_paw', l_bu: 'bl_upper', l_bl: 'bl_lower', l_bf: 'bl_paw', r_bu: 'br_upper', r_bl: 'br_lower', r_bf: 'br_paw' };
const HOUNDMAP = { ...M7MAP, tail1: 'tail1', l_ff: 'fl_foot', r_ff: 'fr_foot', l_bf: 'bl_foot', r_bf: 'br_foot' };
// stand-in numbers (the real foe table comes with step 3); P: the Animator's body settings, from the nearest catalog row
export const FOES = {
  stag: { hp: 140, dmg: 16, plan: 'quad', P: { map: M7MAP, height: 1.9, stride: 0.9, walkF: 3.4, runF: 7, flex: 0.5, attack: 'strike', thanks: 'bow', wild: 'graze', graze: 1, legLen: 0.95 } },
  hound: { hp: 80, dmg: 10, plan: 'quad', P: { map: HOUNDMAP, height: 0.62, stride: 1.0, walkF: 4.2, runF: 9.5, flex: 1.0, attack: 'lunge', thanks: 'bow', wild: 'sniff', legLen: 0.3 } },
  stoat: { hp: 80, dmg: 9, plan: 'quad', P: { map: M7MAP, height: 0.45, stride: 1.1, walkF: 5, runF: 11, flex: 1.6, attack: 'lunge', thanks: 'stand', standK: 0.55, wild: 'sniff', legLen: 0.12 } },
  cap: { hp: 80, dmg: 8, plan: 'cap', P: { height: 0.78 } },
};
// each hero's plain attack (docs/fights.md: Kore's is Gilded Rebuke; Io has none, so her simplest thrown spell, Starbolt)
export const HERO_FIGHT = {
  Kore: { atk: 'g_rebuke', hurt: 'hurt_dust', win: 'win', hp: 220, dmg: 34 },
  Io: { atk: 'starbolt', hurt: 'hurt', win: 'win', hp: 90, dmg: 26, bolt: true },
  Pip: { atk: 'attack', hurt: 'hurt', win: 'win', hp: 120, dmg: 30, melee: true },
};

export function makeEncounter(d) {
  const { world, solids, creatures, party, parts, COL, renderer, camera, controls, SPECIES, WL, edgeD, S } = d;
  const M = party.members;
  // the beasts come at Kore a little slower than she runs, so a corrupted beast can be outrun; they never lunge
  for (const k of Object.keys(FOES)) { SPECIES[k].run = RULES.chaseSpeed; SPECIES[k].reach = 0.2; }

  const E = {
    mode: 'walk', t: 0, safety: 0, foes: [], log: [], taps: 0, turn: 0, heroTurn: 0, arena: null, cam: null, overlay: null,
    ready: false, wins: 0, flees: 0, fights: 0, heroMoves: [], hp: {}, saved: null, enabled: true,
  };
  const log = (what, extra) => { E.log.push({ t: +E.t.toFixed(2), what, ...extra }); if (E.log.length > 400) E.log.shift(); };
  const KT = { pos: party.lead.pos };          // what a beast chases: Kore
  for (const m of M) E.hp[m.name] = { hp: HERO_FIGHT[m.name].hp, max: HERO_FIGHT[m.name].hp };

  // ------------------------------------------------------------------ the screen: fight buttons, bars, the fades
  const css = `
#fight{position:fixed;inset:0;pointer-events:none;z-index:9;font-family:Georgia,serif;color:#efe2cb;opacity:0;transition:none}
#fight .f-foes{position:absolute;left:50%;top:calc(20px + env(safe-area-inset-top,0px));transform:translateX(-50%);display:flex;gap:8px}
#fight .f-bar{width:110px;height:6px;border-radius:3px;background:rgba(13,10,22,.6);border:1px solid rgba(243,232,214,.28);overflow:hidden}
#fight .f-bar i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#b52fd0,#ff63d8);transition:width .25s}
#fight .f-bar.free i{background:#e7b96a}
#fight .f-party{position:absolute;left:0;right:0;bottom:calc(110px + env(safe-area-inset-bottom,0px));display:flex;justify-content:center;gap:16px}
#fight .f-hero{width:96px;font-size:12px;letter-spacing:.04em;color:rgba(239,226,203,.78);text-shadow:0 1px 2px #000}
#fight .f-hero.next{color:#f2c879}
#fight .f-hero .f-bar{width:96px;height:5px;margin-top:3px}
#fight .f-hero .f-bar i{background:linear-gradient(90deg,#6fbf73,#b9e58a)}
#fight .f-btn{position:absolute;bottom:calc(30px + env(safe-area-inset-bottom,0px));height:64px;border-radius:32px;display:flex;align-items:center;justify-content:center;
  pointer-events:auto;touch-action:none;-webkit-user-select:none;user-select:none;transition:opacity .2s, transform .08s;text-shadow:0 1px 2px #000}
#fight .f-attack{left:104px;right:calc(22px + env(safe-area-inset-right,0px));max-width:320px;margin-left:auto;font-size:21px;letter-spacing:.08em;
  border:2px solid #e7b96a;background:radial-gradient(circle at 40% 30%,rgba(90,66,110,.82),rgba(29,22,38,.82));box-shadow:0 0 18px rgba(231,185,106,.4)}
#fight .f-flee{left:calc(20px + env(safe-area-inset-left,0px));width:68px;height:44px;bottom:calc(40px + env(safe-area-inset-bottom,0px));font-size:15px;
  border:1.5px solid rgba(243,232,214,.38);background:rgba(29,22,38,.6);color:rgba(239,226,203,.85)}
#fight .f-btn.wait{opacity:.38}
#fight .f-btn.down{transform:scale(.94)}
#encFade{position:fixed;inset:0;background:#0d0a16;opacity:0;pointer-events:none;z-index:10}
#encFlash{position:fixed;inset:0;background:#f4eefc;opacity:0;pointer-events:none;z-index:10}
@media (orientation:landscape){#fight .f-party{bottom:calc(24px + env(safe-area-inset-bottom,0px));left:calc(110px + env(safe-area-inset-left,0px));right:auto;justify-content:flex-start}
  #fight .f-attack{left:auto;width:240px}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const ui = document.createElement('div'); ui.id = 'fight'; ui.style.display = 'none';
  ui.innerHTML = '<div class="f-foes"></div><div class="f-party"></div><div class="f-btn f-flee" role="button" aria-label="Flee">Flee</div><div class="f-btn f-attack" role="button" aria-label="Attack">Attack</div>';
  const fade = document.createElement('div'); fade.id = 'encFade';
  const flash = document.createElement('div'); flash.id = 'encFlash';
  document.body.append(ui, fade, flash);
  const foeBarsEl = ui.querySelector('.f-foes'), partyEl = ui.querySelector('.f-party'), atkBtn = ui.querySelector('.f-attack'), fleeBtn = ui.querySelector('.f-flee');
  partyEl.innerHTML = M.map((m) => `<div class="f-hero" data-n="${m.name}">${m.name}<div class="f-bar"><i></i></div></div>`).join('');
  const heroRows = Object.fromEntries([...partyEl.children].map((el) => [el.dataset.n, el]));
  const btnPress = (el, f) => el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); el.classList.add('down'); setTimeout(() => el.classList.remove('down'), 110); f(); });
  btnPress(atkBtn, () => attack());
  btnPress(fleeBtn, () => flee());
  addEventListener('keydown', (e) => { if (E.mode !== 'fight') return; if (e.code === 'KeyF' || e.code === 'Escape') { flee(); e.preventDefault(); } if (e.code === 'KeyA') attack(); });
  function drawUI() {
    foeBarsEl.innerHTML = E.foes.map(() => '<div class="f-bar"><i></i></div>').join('');
    foeBarsEl.querySelectorAll('.f-bar').forEach((b) => { b.style.width = (E.foes.length > 2 ? 86 : 110) + 'px'; });
    refreshUI();
  }
  function refreshUI() {
    const bars = foeBarsEl.children;
    E.foes.forEach((f, i) => { const b = bars[i]; if (!b) return; b.firstChild.style.width = Math.max(0, f.hp / f.max * 100) + '%'; b.classList.toggle('free', f.hp <= 0); });
    for (const m of M) { const h = E.hp[m.name]; heroRows[m.name].querySelector('i').style.width = (h.hp / h.max * 100) + '%'; heroRows[m.name].classList.toggle('next', M[E.heroTurn % M.length] === m); }
    atkBtn.classList.toggle('wait', !E.ready); fleeBtn.classList.toggle('wait', E.mode !== 'fight');
  }
  const ctlHint = () => document.querySelector('.wc-hint');
  function showWalkUI(on) {
    controls.enabled = on; controls.button.style.display = on ? '' : 'none';
    const h = ctlHint(); if (h) h.style.display = on ? '' : 'none';
    const nm = document.getElementById('name'); if (nm) nm.style.visibility = on ? '' : 'hidden';
  }

  // ------------------------------------------------------------------ the swirl: the frozen picture twisted, a gold ring, a pale flash
  const swirl = (() => {
    const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const mat = new THREE.ShaderMaterial({
      uniforms: { tFrame: { value: null }, uT: { value: 0 }, uAspect: { value: 1 } }, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D tFrame; uniform float uT, uAspect; varying vec2 vUv;
        mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
        void main(){
          vec2 p = vUv - 0.5; p.x *= uAspect; float r = length(p);
          float k = smoothstep(0.0, 1.0, uT);
          float ang = k * 7.5 * pow(max(0.0, 1.0 - r / 1.1), 1.7) + k * 0.9;
          vec2 q = rot(ang) * p * (1.0 - 0.38 * k); q.x /= uAspect;
          vec3 col = texture2D(tFrame, clamp(q + 0.5, 0.001, 0.999)).rgb;
          float L = dot(col, vec3(0.3, 0.59, 0.11));
          col = mix(col, vec3(L) * vec3(0.62, 0.5, 1.0) + vec3(0.03, 0.0, 0.06), k * 0.55);
          float ringR = 0.05 + k * 0.95, ring = exp(-pow((r - ringR) / (0.025 + 0.02 * k), 2.0));
          col += vec3(1.0, 0.8, 0.45) * ring * (1.0 - 0.6 * k) * 1.4;
          float a = atan(p.y, p.x);
          float arms = pow(0.5 + 0.5 * sin(a * 3.0 - r * 16.0 + uT * 9.0), 10.0) * k * smoothstep(0.8, 0.05, r);
          col += vec3(0.85, 0.75, 1.0) * arms * 0.55;
          float stars = pow(max(0.0, sin(a * 23.0 + r * 41.0) * sin(a * 17.0 - r * 29.0 + uT * 6.0)), 30.0) * k;
          col += vec3(1.0, 0.95, 0.8) * stars;
          col = mix(col, vec3(0.957, 0.933, 0.988), smoothstep(0.72, 1.0, uT));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; scene.add(quad);
    let tex = null;
    return {
      scene, cam, mat,
      capture() {   // the frame just drawn, copied before the browser shows it
        const s = renderer.getDrawingBufferSize(new THREE.Vector2());
        if (!tex || tex.image.width !== s.x || tex.image.height !== s.y) { if (tex) tex.dispose(); tex = new THREE.FramebufferTexture(s.x, s.y); }
        renderer.copyFramebufferToTexture(tex);
        mat.uniforms.tFrame.value = tex; mat.uniforms.uAspect.value = s.x / s.y;
      },
    };
  })();
  const SWIRL_T = 1.0, SWEEP_T = 2.0, FIGHT_FOV = 42, WALK_FOV = camera.fov;   // a narrower lens in the fight: the beast reads bigger beside the party

  // ------------------------------------------------------------------ finding flat open ground for the fight
  const probe = { x: 0, z: 0 }, p3 = V3();
  function blocked(x, z, r) {          // a trunk, a rock, a wall, or a structure floor here?
    probe.x = x; probe.z = z; world.collide(probe, r);
    if (Math.abs(probe.x - x) + Math.abs(probe.z - z) > 1e-3) return true;
    const h = world.h(x, z); p3.set(x, h, z); solids.push(p3, r, 1.6);
    if (Math.abs(p3.x - x) + Math.abs(p3.z - z) > 1e-3) return true;
    const f = solids.floor(x, h + 6, z, 0, 12); if (f !== null && f > h + 0.25) return true;
    return false;
  }
  // the layout for a centre C and a direction a (the party's side): spots for the heroes and the foes
  function layout(C, a, foes) {
    const f = { x: Math.sin(a), z: Math.cos(a) }, l = { x: Math.cos(a), z: -Math.sin(a) };
    const at = (fw, lt) => ({ x: C.x + f.x * fw + l.x * lt, z: C.z + f.z * fw + l.z * lt });
    const heroes = [at(2.4, 0), at(3.0, -1.4), at(3.0, 1.4)];                   // Kore in front, Io left, Pip right
    const back = 1.9 + Math.max(...foes.map((c) => c.radius));
    const lat = foes.length === 1 ? [0] : foes.length === 2 ? [-1.2, 1.2] : [0, -2.0, 2.0];
    const foeSpots = foes.map((c, i) => at(-(back + (i ? 0.5 : 0)), lat[i]));
    return { f, l, heroes, foes: foeSpots, back };
  }
  function checkArena(C, a, foes, strict) {
    const L = layout(C, a, foes), hs = [];
    // the ground over the whole fight: dry, inside the valley, and its highest and lowest point close together
    for (let fw = -(L.back + 1.4); fw <= 4.6; fw += 1.2) for (let lt = -3.0; lt <= 3.01; lt += 1.5) {
      const x = C.x + L.f.x * fw + L.l.x * lt, z = C.z + L.f.z * fw + L.l.z * lt, h = world.h(x, z);
      if (h < WL + 0.2 || edgeD(x, z) > 0.88) return null;
      hs.push([x, z, h]);
    }
    let lo = 1e9, hi = -1e9; for (const p of hs) { lo = Math.min(lo, p[2]); hi = Math.max(hi, p[2]); }
    const range = hi - lo;
    if (range > (strict ? 0.8 : 1.6)) return null;
    for (const p of hs) if (blocked(p[0], p[1], 0.5)) return null;               // no trees or rocks in the ring
    for (const s of [...L.heroes, ...L.foes]) if (blocked(s.x, s.z, 0.75)) return null;
    return { L, range, lo, hi, samples: hs.length };
  }
  function findArena(meet, a0, foes) {
    const cands = [];
    for (const r of [0, 1.5, 3, 4.5, 6, 8, 10, 12]) {
      const n = r ? 10 : 1;
      for (let i = 0; i < n; i++) for (const da of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, Math.PI]) {
        const ang = i / n * Math.PI * 2;
        cands.push({ C: { x: meet.x + Math.cos(ang) * r, z: meet.z + Math.sin(ang) * r }, a: a0 + da, pen: r * 0.25 + Math.abs(da) * 1.2 });
      }
    }
    cands.sort((p, q) => p.pen - q.pen);
    let best = null, tried = 0;
    for (const strict of [true, false]) {
      for (const c of cands) {
        if (best && c.pen > best.score) break;
        tried++;
        const A = checkArena(c.C, c.a, foes, strict); if (!A) continue;
        const score = c.pen + A.range * 4;
        if (best && score >= best.score) continue;
        const cam = fightCamera(c.C, A.L, foes); if (!cam.ok) continue;
        best = { C: c.C, a: c.a, ...A, score, cam, moved: Math.hypot(c.C.x - meet.x, c.C.z - meet.z), turned: wrapA(c.a - a0), strict };
      }
      if (best) break;
    }
    if (!best) {   // nowhere good: fight where they met (has not happened in the tests; logged if it does)
      const L = layout(meet, a0, foes); best = { C: meet, a: a0, L, range: -1, score: 99, cam: fightCamera(meet, L, foes), moved: 0, turned: 0, fallback: true };
    }
    best.tried = tried;
    return best;
  }

  // ------------------------------------------------------------------ the fight camera: fixed, behind the party, clear of rock and trees
  function lineClear(T, P) {
    for (let i = 1; i <= 16; i++) { const t = i / 16, x = T.x + (P.x - T.x) * t, y = T.y + (P.y - T.y) * t, z = T.z + (P.z - T.z) * t; if (y < world.h(x, z) + 0.45) return false; }
    if (solids.clear(T, P) < 0.999) return false;
    const D = Math.hypot(P.x - T.x, P.z - T.z);
    for (let s = 2.5; s < D; s += 1.0) {                                           // tree trunks in the way (below crown height)
      const t = s / D, x = T.x + (P.x - T.x) * t, z = T.z + (P.z - T.z) * t, y = T.y + (P.y - T.y) * t;
      if (y - world.h(x, z) < 10 && blocked(x, z, 0.55)) return false;
    }
    return true;
  }
  // a camera looking along yaw, down by pitch, far enough back that every point fits on screen
  function fit(pts, yaw, pitch, margin = 1.18) {
    const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length, a[2] + p[2] / pts.length], [0, 0, 0]);
    const dv = [Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], r = [-Math.cos(yaw), 0, Math.sin(yaw)];
    const u = [r[1] * dv[2] - r[2] * dv[1], r[2] * dv[0] - r[0] * dv[2], r[0] * dv[1] - r[1] * dv[0]];
    const tv = Math.tan(FIGHT_FOV * Math.PI / 360), th = tv * camera.aspect;
    let dist = 4;
    for (const p of pts) {
      const v = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], x = v[0] * r[0] + v[1] * r[1] + v[2] * r[2], y = v[0] * u[0] + v[1] * u[1] + v[2] * u[2], z = v[0] * dv[0] + v[1] * dv[1] + v[2] * dv[2];
      dist = Math.max(dist, Math.abs(x) * margin / th - z, Math.abs(y) * margin / tv - z);
    }
    return { T: V3(c[0], c[1], c[2]), dist, dir: V3(...dv) };
  }
  function arenaPoints(L, foes) {
    const pts = [];
    for (const s of L.heroes) { const h = world.h(s.x, s.z); pts.push([s.x, h, s.z], [s.x, h + 1.8, s.z]); }
    foes.forEach((c, i) => { const s = L.foes[i], h = world.h(s.x, s.z), top = c.m7 ? c.m7.sh.height * c.S.scale : 1; pts.push([s.x, h, s.z], [s.x, h + top + 0.2, s.z]); });
    return pts;
  }
  function fightCamera(C, L, foes) {
    const pts = arenaPoints(L, foes), look = Math.atan2(-L.f.x, -L.f.z);           // from the party toward the foes
    for (const pitch of [0.42, 0.55, 0.7, 0.85]) for (const side of [0.42, -0.42, 0.7, -0.7, 0.2, -0.2, 1.0, -1.0]) {
      const yaw = look + side, F = fit(pts, yaw, pitch), dist = Math.min(24, Math.max(8, F.dist));
      const P = F.T.clone().addScaledVector(F.dir, -dist);
      if (lineClear(F.T, P)) return { ok: true, p: P, l: F.T, yaw, pitch, dist, side };
    }
    const F = fit(pts, look + 0.42, 0.9), P = F.T.clone().addScaledVector(F.dir, -Math.min(24, F.dist));
    P.y = Math.max(P.y, world.h(P.x, P.z) + 2);
    return { ok: false, p: P, l: F.T, yaw: look + 0.42, pitch: 0.9, dist: F.dist };
  }
  // the sweep: round from the foes' flank, low, into the fixed camera
  function sweepCam(t) {
    const A = E.arena, K = A.cam, k = sst(0, 1, t);
    const yaw = K.yaw + (1 - k) * 1.6 * Math.sign(K.side || 1), pitch = K.pitch * k + 0.3 * (1 - k), dist = K.dist * (0.7 + 0.3 * k);
    const dir = V3(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const P = K.l.clone().addScaledVector(dir, -dist);
    P.y = Math.max(P.y, world.h(P.x, P.z) + 0.9, WL + 0.5);
    const cf = solids.clear(K.l, P); if (cf < 1) P.lerpVectors(K.l, P, Math.max(0.2, cf));
    return { p: P, l: K.l };
  }

  // ------------------------------------------------------------------ heroes' fight moves (on their own mixers; hero.js is not changed)
  function heroFight(m) {
    const h = m.hero, C = h.clips, F = HERO_FIGHT[m.name];
    const mk = (k, loop) => { const a = h.mixer.clipAction(C[k]); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; return a; };
    const hand = h.model.getObjectByName('hand_R') || h.model;
    return { battle: mk('battle', true), atk: mk(F.atk, false), hurt: mk(F.hurt, false), win: mk(F.win, false), cur: null, jog: 0, hand, F };
  }
  const fx = new Map();     // member -> fight moves
  function heroPlay(m, which) {
    const H = fx.get(m); if (H.cur) H.cur.a.stop();
    const a = H[which]; a.reset(); a.setEffectiveWeight(0); a.play();
    H.cur = { a, t: 0, dur: a.getClip().duration, which };
    E.heroMoves.push({ hero: m.name, move: a.getClip().name, t: +E.t.toFixed(2) });
  }
  function heroTick(m, dt) {
    const H = fx.get(m), act = m.hero.act;
    let w = 0;
    if (H.cur) {
      H.cur.t += dt; const { t, dur } = H.cur;
      w = Math.max(0, Math.min(1, t / 0.15, (dur - t) / 0.3));
      if (H.cur.which === 'win' && t > dur * 0.5) w = 1;                         // the win pose is held to the end
      H.cur.a.setEffectiveWeight(w);
      if (t >= dur && H.cur.which !== 'win') { H.cur.a.stop(); H.cur = null; w = 0; }
    }
    const j = H.jog;
    act.idle.setEffectiveWeight(0); act.walk.setEffectiveWeight(0); act.jog.setEffectiveWeight(j * (1 - w));
    H.battle.setEffectiveWeight(Math.max(0, (1 - w) * (1 - j)));
    m.hero.mixer.update(dt);
    m.hero.springs.update(dt);
  }
  function heroLeave(m) {
    const H = fx.get(m); if (!H) return;
    for (const k of ['battle', 'atk', 'hurt', 'win']) { H[k].stop(); H[k].setEffectiveWeight(0); }
    m.hero.act.jog.timeScale = 1; H.cur = null; H.jog = 0;
  }
  function setHero(m, x, z, yaw) {
    const h = world.h(x, z);
    m.pos.set(x, h, z); m.y = h; m.vy = 0; m.hero.state.yaw = yaw; m.hero.root.rotation.y = yaw; m.hero.state.speed = 0;
  }
  const face = (m, tx, tz, dt, k = 10) => { const want = Math.atan2(tx - m.pos.x, tz - m.pos.z); m.hero.state.yaw += wrapA(want - m.hero.state.yaw) * Math.min(1, dt * k); m.hero.root.rotation.y = m.hero.state.yaw; };

  // ------------------------------------------------------------------ the beasts' fight moves: Eleven Altars' creatures2 Animator on its M7 beasts
  function foeAnim(c) {
    const F = FOES[c.sp];
    if (!c.holder) {           // the Animator moves the body as a whole too (lunges, kneels): give it a holder that keeps the size
      const hold = new THREE.Group(); hold.scale.setScalar(c.m7.mesh.scale.x); c.root.add(hold); hold.add(c.m7.mesh); c.m7.mesh.scale.setScalar(1); c.holder = hold;
      c.m7.mesh.rotation.order = 'YXZ';
      for (const b of Object.values(c.m7.bones)) if (!b.userData.s0) b.userData.s0 = V3(1, 1, 1);
    }
    c.fanim = new Animator({ bones: c.m7.bones, mesh: c.m7.mesh }, F.plan, { ...F.P, rootMotion: true, seed: Math.random() * 9 });
    c.fmoves = ['idle']; c.fanimMove = 'idle';
  }
  function foePlay(f, move) { f.c.fanim.play(move, { restart: true }); f.c.fanim.speed = 1; }
  function foeRelease(c) {
    c.fanim = null;
    for (const b of Object.values(c.m7.bones)) { if (!b.userData.p0) continue; b.position.copy(b.userData.p0); b.rotation.copy(b.userData.r0); b.scale.set(1, 1, 1); }
    c.m7.mesh.position.set(0, 0, 0); c.m7.mesh.rotation.set(0, 0, 0); c.m7.mesh.scale.setScalar(1);
  }
  function placeFoe(c, x, z, yaw) { c.x = x; c.z = z; c.y = world.h(x, z); c.yaw = yaw; c.speed = 0; c.root.position.set(c.x, c.y, c.z); c.root.rotation.y = yaw; }
  const foePoint = (c) => V3(c.x, c.y + (c.m7 ? c.m7.sh.height * c.S.scale * 0.55 : 0.6), c.z);

  // ------------------------------------------------------------------ walking: who notices Kore, who touches whom
  const ground = (c) => c.active && !c.S.fly && c.m7 && FOES[c.sp];
  function brain(dt) {
    E.t += dt;
    if (E.safety > 0) E.safety = Math.max(0, E.safety - dt);
    const k = party.lead.pos;
    for (const c of creatures.list) {
      if (c.keepAway > 0) c.keepAway -= dt;
      if (!ground(c) || !c.cursed) continue;
      const dx = k.x - c.x, dz = k.z - c.z, dist = Math.hypot(dx, dz);
      const hunting = c.state === 'alert' || c.state === 'chase' || c.state === 'windup' || c.state === 'attack';
      if (E.safety > 0 || c.keepAway > 0 || !E.enabled) {                        // safe time: they lose interest and keep away
        if (hunting || (c.keepAway > 0 && dist < 10 && c.state !== 'search')) {
          const d = dist || 1; c.state = 'search'; c.lastSeen = { x: c.x - dx / d * 12, z: c.z - dz / d * 12 }; c.t = 3; c.tgt = null;
        }
        continue;
      }
      if (c.state === 'wander' || c.state === 'search') {
        const ang = Math.abs(wrapA(Math.atan2(dx, dz) - c.yaw));
        if (dist < RULES.noticeBehind || (dist < RULES.notice && ang < c.S.fov / 2)) {
          if (creatures.los(V3(c.x, c.y + c.S.leg + c.S.R, c.z), V3(k.x, k.y + 1.2, k.z))) {
            c.state = 'alert'; c.t = 0.6; c.tgt = KT; c.chaseT = 0; c.lostT = 0;
            parts.burst(V3(c.x, c.y + c.S.leg + c.S.R * 2 + 0.6, c.z), COL.curseB, 12, 2, 0.4, 0.6, 1);
            log('noticed', { sp: c.sp, dist: +dist.toFixed(1) });
          }
        }
      } else if (hunting) {
        c.tgt = KT; c.lostT = 0; c.chaseT = (c.chaseT || 0) + dt;
        if (c.state === 'windup' || c.state === 'attack') c.state = 'chase';
        if (c.chaseT > RULES.giveUpT || dist > RULES.giveUpD) { c.state = 'search'; c.lastSeen = { x: c.x, z: c.z }; c.t = 2.5; c.tgt = null; c.keepAway = 2.5; log('gave up', { sp: c.sp }); }
      }
    }
  }
  // after the beasts and the party have moved: a corrupted beast touching any hero starts the fight
  function contact() {
    if (E.safety > 0 || !E.enabled || E.mode !== 'walk') return null;
    for (const c of creatures.list) {
      if (!ground(c) || !c.cursed || c.keepAway > 0) continue;
      for (const m of M) if (Math.hypot(m.pos.x - c.x, m.pos.z - c.z) < c.radius + 0.5) { c.stateBefore = c.state; start(c, m); return c; }
    }
    return null;
  }

  // ------------------------------------------------------------------ the fight: start, turns, freed, flee, back
  let seq = null;                      // the running timeline: phases of { T, start, tick(t, dt), end }
  function run(phases, done) { seq = { phases, i: 0, t: 0, done }; if (phases[0].start) phases[0].start(); }
  function seqTick(dt) {
    if (!seq) return;
    const s = seq, ph = s.phases[s.i]; s.t += dt;
    if (ph.tick) ph.tick(Math.min(s.t, ph.T), dt);
    if (s.t >= ph.T) {
      if (ph.end) ph.end();
      if (seq !== s) return;
      s.i++; s.t = 0;
      if (s.i >= s.phases.length) { seq = null; if (s.done) s.done(); } else if (s.phases[s.i].start) s.phases[s.i].start();
    }
  }

  function start(c, toucher) {
    E.fights++; E.mode = 'swirl'; E.t0 = E.t; E.ready = false; E.turn = 0; E.heroTurn = 0; E.winning = false;
    // the foes: the one touched, plus up to two corrupted beasts of its kind close by
    const foes = [c];
    for (const o of creatures.list) {
      if (foes.length >= RULES.maxFoes) break;
      if (o === c || !ground(o) || !o.cursed || o.sp !== c.sp || o.keepAway > 0) continue;
      if (Math.hypot(o.x - c.x, o.z - c.z) < RULES.joinR) foes.push(o);
    }
    const k = party.lead;
    E.saved = {
      members: M.map((m) => ({ x: m.pos.x, z: m.pos.z, y: m.y, yaw: m.hero.state.yaw })), trail: party.trail.map((p) => ({ ...p })),
      camYaw: S.camYaw, camPitch: S.camPitch, foes: foes.map((f) => ({ x: f.x, z: f.z, yaw: f.yaw })),
    };
    E.foes = foes.map((f) => ({ c: f, sp: f.sp, name: f.S.name, hp: FOES[f.sp].hp, max: FOES[f.sp].hp, freeT: -1, start: { x: f.x, z: f.z } }));
    for (const f of foes) { f.inFight = true; f.state = 'fight'; f.speed = 0; f.bar.visible = false; }
    const meet = { x: (k.pos.x + c.x) / 2, z: (k.pos.z + c.z) / 2 };
    E.meet = meet; E.toucher = toucher.name;
    log('touch', { sp: c.sp, foes: foes.length, by: toucher.name, state: c.stateBefore });
    // the arena is found now (the picture is frozen while it twists, so nobody sees the work)
    const t0 = performance.now();
    E.arena = findArena(meet, Math.atan2(k.pos.x - c.x, k.pos.z - c.z), foes);
    E.arena.ms = +(performance.now() - t0).toFixed(1);
    E.capture = true;                       // the next drawn frame is copied for the swirl
    showWalkUI(false);
    E.swirlT = 0;
  }
  function setupArena() {
    const A = E.arena, L = A.L, C = A.C;
    // the party on their spots, facing the foes; the foes on theirs, facing the party
    const foesC = { x: L.foes.reduce((s, p) => s + p.x, 0) / L.foes.length, z: L.foes.reduce((s, p) => s + p.z, 0) / L.foes.length };
    M.forEach((m, i) => { const s = L.heroes[i]; setHero(m, s.x, s.z, Math.atan2(foesC.x - s.x, foesC.z - s.z)); fx.set(m, fx.get(m) || heroFight(m)); fx.get(m).battle.reset().play(); fx.get(m).home = s; });
    const partyC = { x: L.heroes.reduce((s, p) => s + p.x, 0) / 3, z: L.heroes.reduce((s, p) => s + p.z, 0) / 3 };
    E.foes.forEach((f, i) => { const s = L.foes[i]; placeFoe(f.c, s.x, s.z, Math.atan2(partyC.x - s.x, partyC.z - s.z)); foeAnim(f.c); f.home = s; });
    // everything else within 30 m steps out of sight for the fight
    E.hidden = [];
    for (const o of creatures.list) if (!o.inFight && o.root.visible && Math.hypot(o.x - C.x, o.z - C.z) < 30) { o.root.visible = false; E.hidden.push(o); }
    camera.fov = FIGHT_FOV; camera.updateProjectionMatrix();
    for (const m of M) heroTick(m, 0);
    log('arena', { moved: +A.moved.toFixed(1), turned: +A.turned.toFixed(2), range: +A.range.toFixed(2), camOk: A.cam.ok, ms: A.ms, tried: A.tried });
    drawUI();
  }

  // one Attack: the next hero plays her plain attack, the foe flinches at the moment it lands
  function attack() {
    if (E.mode !== 'fight' || !E.ready) return false;
    const target = E.foes.find((f) => f.hp > 0); if (!target) return false;
    E.taps++; E.ready = false;
    const m = M[E.heroTurn % M.length], H = fx.get(m), F = HERO_FIGHT[m.name];
    E.heroTurn++;
    refreshUI();
    const clip = H.atk.getClip(), dur = clip.duration, hitT = (clip.userData.hits[0] ?? 0.55) * dur, cueT = (clip.userData.cues[0] ?? 0.2) * dur;
    const home = H.home, tc = target.c;
    let landed = false;
    const land = () => {
      if (landed) return; landed = true;
      target.hp = Math.max(0, target.hp - F.dmg);
      const p = foePoint(tc);
      parts.burst(p, COL.free, 26, 5, 0.35, 0.6); parts.burst(p, m.name === 'Kore' ? COL.kore : COL.ioB, 14, 3, 0.3, 0.5);
      log('hit', { hero: m.name, foe: target.sp, hp: target.hp });
      if (target.hp <= 0) freeFoe(target); else { foePlay(target, 'flinch'); log('foe move', { foe: target.sp, move: 'flinch' }); }
      refreshUI();
    };
    const phases = [];
    if (F.melee) {               // Pip runs in, cuts, and runs back
      const to = { x: tc.x + (home.x - tc.x) / Math.hypot(home.x - tc.x, home.z - tc.z) * (tc.radius + 0.9), z: tc.z + (home.z - tc.z) / Math.hypot(home.x - tc.x, home.z - tc.z) * (tc.radius + 0.9) };
      phases.push({ T: 0.45, start: () => { H.jog = 1; m.hero.act.jog.timeScale = 1.3; }, tick: (t, dt) => { const k = sst(0, 0.45, t); m.pos.x = home.x + (to.x - home.x) * k; m.pos.z = home.z + (to.z - home.z) * k; m.pos.y = m.y = world.h(m.pos.x, m.pos.z); face(m, tc.x, tc.z, dt); } });
      phases.push({ T: dur, start: () => { H.jog = 0; heroPlay(m, 'atk'); }, tick: (t, dt) => { face(m, tc.x, tc.z, dt); if (t >= hitT) land(); } });
      phases.push({ T: 0.5, start: () => { H.jog = 1; m.hero.act.jog.timeScale = -1.3; }, tick: (t, dt) => { const k = sst(0, 0.5, t); m.pos.x = to.x + (home.x - to.x) * k; m.pos.z = to.z + (home.z - to.z) * k; m.pos.y = m.y = world.h(m.pos.x, m.pos.z); face(m, tc.x, tc.z, dt); },
        end: () => { H.jog = 0; m.hero.act.jog.timeScale = 1; } });
    } else {                     // Kore and Io strike from where they stand (Io's star flies to the foe)
      phases.push({ T: dur, start: () => heroPlay(m, 'atk'), tick: (t, dt) => {
        face(m, tc.x, tc.z, dt);
        if (F.bolt && t > cueT + 0.15 && t < hitT) { const from = H.hand.getWorldPosition(V3()), to = foePoint(tc), k = (t - cueT - 0.15) / (hitT - cueT - 0.15), p = from.lerp(to, k);
          for (let i = 0; i < 3; i++) parts.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, i ? COL.ioB : COL.free, 0.35, 0.35); }
        if (!F.bolt && t > cueT && t < hitT && Math.random() < 0.6) { const p = H.hand.getWorldPosition(V3()); parts.emit(p.x, p.y, p.z, 0, 0.6, 0, COL.free, 0.25, 0.5); }
        if (t >= hitT) land();
      } });
    }
    run(phases, () => afterTurn());
    return true;
  }
  // between turns: now and then the beast strikes back (every second hero turn); then Attack is ready again
  function afterTurn() {
    E.turn++;
    const alive = E.foes.filter((f) => f.hp > 0);
    if (!alive.length) return win();
    if (E.turn % 2 === 0) return foeTurn(alive[(E.turn / 2) % alive.length]);
    E.ready = true; refreshUI();
  }
  const TARGET_ORDER = [0, 0, 2, 1];   // Kore takes most of the blows (the tank), then Pip, then Io
  function foeTurn(f) {
    const c = f.c, home = f.home, m = M[TARGET_ORDER[Math.floor(E.turn / 2) % TARGET_ORDER.length]], dmg = FOES[c.sp].dmg;
    const dx = m.pos.x - home.x, dz = m.pos.z - home.z, D = Math.hypot(dx, dz), reach = c.radius + 0.75;
    const to = { x: home.x + dx / D * (D - reach), z: home.z + dz / D * (D - reach) };
    const yawTo = Math.atan2(dx, dz);
    let struck = false;
    run([
      { T: 0.55, start: () => foePlay(f, 'run'), tick: (t) => { const k = sst(0, 0.55, t); placeFoe(c, home.x + (to.x - home.x) * k, home.z + (to.z - home.z) * k, yawTo); } },
      { T: 1.1, start: () => { foePlay(f, 'attack'); log('foe move', { foe: c.sp, move: 'attack' }); }, tick: (t) => {
        if (!struck && t > 0.55) {
          struck = true; const h = E.hp[m.name]; h.hp = Math.max(1, h.hp - dmg);       // the stand-in fight can't be lost
          heroPlay(m, 'hurt'); parts.burst(V3(m.pos.x, m.pos.y + 1.1, m.pos.z), COL.curseB, 18, 3, 0.3, 0.5); log('foe hit', { hero: m.name, hp: h.hp }); refreshUI();
        } } },
      { T: 0.7, start: () => { foePlay(f, 'walk'); c.fanim.speed = -1.2; }, tick: (t) => { const k = sst(0, 0.7, t); placeFoe(c, to.x + (home.x - to.x) * k, to.z + (home.z - to.z) * k, yawTo); }, end: () => { foePlay(f, 'idle'); } },
    ], () => { E.ready = true; refreshUI(); });
  }
  // a foe's health runs out: calmed (its curse pulled out), then thanks, then wild
  function freeFoe(f) {
    f.freeT = 0; foePlay(f, 'calmed'); log('foe move', { foe: f.sp, move: 'calmed' });
  }
  function foeTick(f, dt) {
    const c = f.c; if (!c.fanim) return;
    const ended = c.fanim.update(dt);
    if (c.fanim.move !== c.fanimMove) { c.fanimMove = c.fanim.move; c.fmoves.push(c.fanim.move); }
    if (f.freeT >= 0) {
      const was = f.freeT; f.freeT += dt;
      if (was < 1.7 && f.freeT >= 1.7) { creatures.hit(c, 1e9, null); c.state = 'fight'; log('freed', { foe: f.sp }); }   // its own unweaving: the colours come back, the motes burst
      if (ended === 'calmed') { foePlay(f, 'thanks'); log('foe move', { foe: f.sp, move: 'thanks' }); }
      if (ended === 'thanks') log('foe move', { foe: f.sp, move: 'wild' });
    }
    if (!c.cursed && c.aura.material.opacity > 0) c.aura.material.opacity = Math.max(0, c.aura.material.opacity - dt * 0.4);
    else if (c.cursed) c.aura.material.opacity = 0.05 + 0.03 * Math.sin(E.t * 4) + (c.fanim.move === 'flinch' ? 0.3 * Math.max(0, 1 - c.fanim.t * 2) : 0);
    if (c.cursed && Math.random() < dt * 8) parts.emit(c.x + (Math.random() - 0.5) * c.S.R * 2, c.y + c.S.leg + c.S.R * 1.2, c.z + (Math.random() - 0.5) * c.S.L * 2, 0, 0.8 + Math.random(), 0, Math.random() < 0.5 ? COL.curse : COL.curseB, 0.35, 1.3, 0.6);
  }
  function win() {
    E.winning = true; E.ready = false; E.mode = 'won'; refreshUI();
    run([
      { T: 0.6, tick: (t) => { ui.style.opacity = String(1 - t / 0.6); } },
      { T: 0.01, start: () => { ui.style.display = 'none'; for (const m of M) heroPlay(m, 'win'); } },
      // wait until every freed beast has thanked the party and gone back to its wild life for a moment
      { T: 30, tick: () => { if (E.foes.every((f) => f.c.fanim && f.c.fanim.move === 'wild' && f.c.fanim.t > 2.2)) seq.t = 1e9; } },
      { T: 0.45, tick: (t) => { fade.style.opacity = String(t / 0.45); } },
    ], () => { E.wins++; log('won', { taps: E.taps }); back(true); });
  }
  function flee() {
    if (E.mode !== 'fight') return false;
    E.flees++; E.mode = 'flee'; E.ready = false; seq = null; refreshUI(); log('flee');
    for (const f of E.foes) if (f.c.fanim) foePlay(f, 'idle');
    const away = { x: E.arena.L.f.x, z: E.arena.L.f.z };
    run([
      { T: 0.75, start: () => { for (const m of M) { const H = fx.get(m); if (H.cur) { H.cur.a.stop(); H.cur = null; } H.jog = 1; m.hero.act.jog.timeScale = 1.4; } },
        tick: (t, dt) => { ui.style.opacity = String(1 - t / 0.4); fade.style.opacity = String(sst(0.3, 0.75, t));
          for (const m of M) { face(m, m.pos.x + away.x, m.pos.z + away.z, dt, 12); m.pos.x += away.x * 2.6 * dt * sst(0.1, 0.3, t); m.pos.z += away.z * 2.6 * dt * sst(0.1, 0.3, t); m.pos.y = m.y = world.h(m.pos.x, m.pos.z); } } },
    ], () => back(false));
    return true;
  }
  // back to walking, where they were
  function back(won) {
    const s = E.saved;
    for (const m of M) heroLeave(m);
    M.forEach((m, i) => { const p = s.members[i]; m.pos.set(p.x, p.y, p.z); m.y = p.y; m.vy = 0; m.hero.state.yaw = p.yaw; m.hero.root.rotation.y = p.yaw; m.hero.state.speed = 0; m.hero.state.vx = Math.sin(p.yaw); m.hero.state.vz = Math.cos(p.yaw); m.hero.springs.reset(); });
    party.trail.length = 0; for (const p of s.trail) party.trail.push(p);
    const k = party.lead.pos;
    E.foes.forEach((f, i) => {
      const c = f.c; foeRelease(c); c.inFight = false; c.bar.visible = false;
      if (won) {         // freed: it wanders off, away from the party, peaceful from now on
        const dx = c.x - k.x, dz = c.z - k.z, d = Math.hypot(dx, dz) || 1;
        c.state = 'search'; c.lastSeen = { x: c.x + dx / d * 14, z: c.z + dz / d * 14 }; c.t = 6; c.tgt = null;
      } else {           // fled: back where it was (at least 3.5 m from Kore), still corrupted, and it keeps its distance a while
        const p = s.foes[i]; let x = p.x, z = p.z; const dx = x - k.x, dz = z - k.z, d = Math.hypot(dx, dz) || 1;
        if (d < 3.5) { x = k.x + dx / d * 3.5; z = k.z + dz / d * 3.5; const q = { x, z }; world.collide(q, c.S.R * 0.6); x = q.x; z = q.z; }
        placeFoe(c, x, z, Math.atan2(dx, dz));
        c.state = 'search'; c.lastSeen = { x: x + dx / d * 12, z: z + dz / d * 12 }; c.t = 4; c.tgt = null; c.keepAway = RULES.keepAwayT;
      }
    });
    E.lastFoes = E.foes.map((f) => ({ c: f.c, sp: f.sp, moves: f.c.fmoves.slice(), cursed: f.c.cursed, at: { x: f.c.x, z: f.c.z } }));
    for (const o of E.hidden || []) o.root.visible = true;
    S.camYaw = s.camYaw; S.camPitch = s.camPitch; S.snap = true; camera.fov = WALK_FOV; camera.updateProjectionMatrix();
    E.cam = null; E.mode = 'walk'; E.safety = RULES.safeT; E.backT = 0; E.ready = false;
    ui.style.display = 'none'; ui.style.opacity = '0';
    showWalkUI(true);
    log('back', { won });
  }

  // ------------------------------------------------------------------ each frame while a fight is on (the land is not walked)
  function update(dt) {
    E.t += dt;
    if (E.mode === 'swirl') {
      E.swirlT += dt;
      swirl.mat.uniforms.uT.value = Math.min(1, E.swirlT / SWIRL_T);
      E.overlay = swirl;
      if (E.swirlT >= SWIRL_T) {          // under the flash: set the fight up, and open on the sweep
        E.overlay = null; setupArena(); E.mode = 'intro'; E.introT = 0; flash.style.opacity = '1'; E.cam = sweepCam(0);
      }
      return;
    }
    for (const m of M) heroTick(m, dt);
    for (const f of E.foes) foeTick(f, dt);
    seqTick(dt);
    if (E.mode === 'intro') {
      E.introT += dt;
      flash.style.opacity = String(Math.max(0, 1 - E.introT / 0.55));
      E.cam = sweepCam(E.introT / SWEEP_T);
      if (E.introT > SWEEP_T - 0.4) { ui.style.display = ''; ui.style.opacity = String(Math.min(1, (E.introT - SWEEP_T + 0.4) / 0.4)); }
      if (E.introT >= SWEEP_T) { E.mode = 'fight'; E.ready = true; E.cam = { p: E.arena.cam.p.clone(), l: E.arena.cam.l.clone() }; ui.style.opacity = '1'; refreshUI(); log('fight'); }
      return;
    }
    if (E.mode === 'fight' || E.mode === 'won' || E.mode === 'flee') E.cam = { p: E.arena.cam.p, l: E.arena.cam.l };
  }
  // each frame while walking: the fade back in after a fight
  function walkTick(dt) {
    if (E.backT !== undefined && E.backT < 0.5) { E.backT += dt; fade.style.opacity = String(Math.max(0, 1 - E.backT / 0.45)); }
  }
  function afterRender() { if (E.capture) { swirl.capture(); E.capture = false; } }

  Object.assign(E, {
    brain, contact, update, walkTick, afterRender, attack, flee, findArena, checkArena, blocked, lineClear, layout,
    ui: { root: ui, attack: atkBtn, flee: fleeBtn, fade, flash },
  });
  Object.defineProperty(E, 'busy', { get: () => E.mode !== 'walk' });
  return E;
}
