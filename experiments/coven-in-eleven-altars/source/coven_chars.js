// The experiment (Dec 6, 2026): Coven of the Moon Faire's Io and Kore, at full detail, walking in Eleven Altars' world.
// This file stands in for Eleven Altars' chars.js: the game asks it for the same two things (makeWitch, animateWitch),
// and gets Coven's witches instead. Coven's code is loaded as it is, unchanged, from copies of its files.
// Coven was built on three.js r128 and Eleven Altars on r187; the few names that changed between them are bridged below.
//
// ?detail=full      both witches at full detail (the default)
// ?detail=mixed     the one you play at full detail, the one following at the light level
// ?detail=light     both at the light level
// ?detail=lightest  both at the lightest level (what Coven's own land uses)
// ?detail=ea        Eleven Altars' own witches, unchanged (for comparing the frame counts)
import * as THREE from 'three';
import * as EA from '/home/claude/exp/ea/src/chars.js';
import SRC_MESHOPT from '/home/claude/exp/coven/meshopt_simplifier.js';
import SRC_PALETTE from '/home/claude/exp/coven/palette.js';
import SRC_IO_TEX from '/home/claude/exp/coven/io_tex.js';
import SRC_IO from '/home/claude/exp/coven/io_plus.js';
import SRC_J_TEX from '/home/claude/exp/coven/jester_tex.js';
import SRC_J from '/home/claude/exp/coven/jester_kit.js';
import SRC_J_LOD from '/home/claude/exp/coven/lod.js';
import SRC_LEVELS from '/home/claude/exp/coven/witch_levels.js';
import SRC_MOON_IO from '/home/claude/exp/coven/moon-io.js';

const Q = new URLSearchParams(location.search);
const DETAIL = ['full', 'mixed', 'light', 'lightest', 'ea'].includes(Q.get('detail')) ? Q.get('detail') : 'full';
const USE_EA = DETAIL === 'ea';

// ---------------------------------------------------------------- the r128 -> r187 bridge
if (!USE_EA) {
  const T = Object.assign({}, THREE, { sRGBEncoding: 3001, LinearEncoding: 3000 });
  // r128 said texture.encoding = sRGBEncoding; r187 says texture.colorSpace = 'srgb'
  if (!Object.getOwnPropertyDescriptor(THREE.Texture.prototype, 'encoding')) {
    Object.defineProperty(THREE.Texture.prototype, 'encoding', {
      get() { return this.colorSpace === THREE.SRGBColorSpace ? 3001 : 3000; },
      set(v) { this.colorSpace = v === 3001 ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace; },
    });
  }
  window.THREE = T;
  const run = (0, eval);                       // run each of Coven's files as a page would: in the global scope
  for (const s of [SRC_MESHOPT, SRC_PALETTE, SRC_IO_TEX, SRC_IO, SRC_J_TEX, SRC_J, SRC_J_LOD, SRC_LEVELS, SRC_MOON_IO]) run(s);
}

// Coven's face shaders (the soft side of a face, painted on) read the old names: vUv (r187: vMapUv) and
// mapTexelToLinear (r187 reads colour pictures as sRGB by itself). Each such material gets the new names as it compiles.
const BASE_OBC = THREE.Material.prototype.onBeforeCompile;
function bridgeMats(root) {
  if (!root) return;
  root.traverse((o) => {
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) {
      if (!m || m.__cv || m.isShaderMaterial || m.isRawShaderMaterial) continue;
      m.__cv = true;
      const ob = m.onBeforeCompile;
      if (typeof ob !== 'function' || ob === BASE_OBC) continue;
      m.onBeforeCompile = function (sh, r) {
        ob.call(this, sh, r);
        sh.fragmentShader = '#define mapTexelToLinear(x) (x)\n' + sh.fragmentShader.replace(/\bvUv\b/g, 'vMapUv');
      };
      m.needsUpdate = true;
    }
  });
}

// ---------------------------------------------------------------- the spells (Coven's battle lists, battle/rules.js)
// Each spell plays on her own model, with her own model's effects. "anim" is the move her model plays for it,
// as Coven's battle screen does (battle/screen.js).
const SPELLS = {
  io: [
    { name: 'Harvest Crescent', anim: 'crescent' },
    { name: 'Flame Bolt', anim: 'e_throw' },
    { name: 'Crescent Blades', anim: 'e_raise' },
    { name: 'Nightbloom Briars', anim: 'e_grasp' },
    { name: 'Lunar Mend', anim: 'e_bless' },
    { name: 'Waxing Light', anim: 'e_bless' },
    { name: 'Moonsteel', anim: 'e_bless' },
    { name: 'Harvest Moon', anim: 'e_bless' },
    { name: 'Thornwake', anim: 'thorn' },
    { name: 'Silverleaf Salve', anim: 'salve' },
    { name: 'Moonflower Garden', anim: 'garden' },
    { name: 'Rootbound Return', anim: 'revive' },
    { name: 'Bramble Cradle', anim: 'cradle' },
    { name: 'Elderwood Guardian', anim: 'guardian', great: true },
    { name: 'Moonlight (her trance)', anim: 'e_moon' },
  ],
  kore: [
    { name: 'Gilded Rebuke', anim: 'g_rebuke' },
    { name: 'Attack Taunt: Gravity', anim: 'taunt_attack' },
    { name: 'Heal Taunt: Against All Odds', anim: 'taunt_heal' },
    { name: 'Sealed Fate', anim: 'g_seal', great: true },
    { name: 'Curtain Call', anim: 'g_curtain' },
    { name: 'Doom Dance (her trance)', anim: 'dance' },
  ],
};

// ---------------------------------------------------------------- building one witch
const made = [];
let built = 0;
function weightFor(kind) {
  if (DETAIL === 'mixed') return built === 0 ? 'full' : 'light';      // the game makes Io first, and plays her first
  return DETAIL;
}
function findBone(root, name) { let b = null; root.traverse((o) => { if (!b && o.isBone && o.name === name) b = o; }); return b; }

function makeCoven(kind) {
  const weight = weightFor(kind); built++;
  const t0 = performance.now();
  let C, phased;
  if (kind === 'io') { C = window.makeMoonIo({ weight, practice: false }); phased = false; }
  else { C = window.MF_WITCHES.jester.raw(weight); phased = true; }
  const model = phased ? C : C.model;
  const croot = C.root;
  const root = new THREE.Group(); root.name = kind + '-coven';
  const body = new THREE.Group(); body.name = 'turn'; root.add(body); body.add(croot);
  // Kore's cloth and spell effects live in her `fx` group, worked out in world space: it sits beside her, in whatever holds her
  const fx = model.fx || (C.model && C.model.spellFx && C.model.spellFx.group) || null;
  if (phased && model.fx) {
    root.addEventListener('added', () => { const p = root.parent; if (p && model.fx.parent !== p) p.add(model.fx); if (model.reset) model.reset(); });
  }
  croot.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  const R = (n) => findBone(croot, n);
  const dummy = (n) => { const g = new THREE.Group(); g.name = n; return g; };
  // Eleven Altars asks for these parts by name. The hands are real (spells and blades come from them); the rest are
  // stand-ins the game may turn, which her own animation ignores.
  const handL = R('handL'), handR = R('handR'), head = R('head');
  const mk = (bone) => { const o = new THREE.Object3D(); (bone || croot).add(o); return o; };
  const arms = [{ sh: dummy('sh0'), el: dummy('el0'), hand: mk(handR) }, { sh: dummy('sh1'), el: dummy('el1'), hand: mk(handL) }];
  const legs = [{ hp: dummy('hp0'), kn: dummy('kn0') }, { hp: dummy('hp1'), kn: dummy('kn1') }];
  const glow = new THREE.PointLight(kind === 'io' ? '#ffb070' : '#ff70e0', 0, 6, 2); arms[1].hand.add(glow);
  // a soft light that walks with her, so the Coven materials read in Eleven Altars' night (they were lit by Coven's own scenes)
  const fill = new THREE.PointLight('#fff0e0', 1.6, 6, 1.6); fill.position.set(0.6, 2.0, 1.8); root.add(fill);
  let tris = 0; croot.traverse((o) => { if (o.isMesh && o.geometry) { const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  const w = {
    root, hips: dummy('hips'), torso: dummy('torso'), head: head || dummy('head'), arms, legs, skirt: dummy('skirt'), cloak: dummy('cloak'),
    glow, phase: 0, cast: 0, kind, tris: Math.round(tris), x: {}, mats: {}, atlasUsed: 0, swatches: 0,
    coven: C, model, phased, body, fx, weight, ms: Math.round(performance.now() - t0),
    wb: 0, rb: 0, cphase: 0, cur: '', air: false, spell: 0, spin: 0, castYaw: 0,
  };
  if (model.camera !== undefined && window.__EA) model.camera = window.__EA.camera;
  bridgeMats(croot); if (fx) bridgeMats(fx);
  made.push(w);
  return w;
}

export let witchReady = USE_EA ? EA.witchReady : Promise.resolve();
export function buildWitch(kind) { return EA.buildWitch(kind); }
export function makeWitch(kind) {
  if (USE_EA) { const w = EA.makeWitch(kind); made.push(w); return w; }
  return makeCoven(kind);
}

// ---------------------------------------------------------------- moving her each frame
const STEP = { walk: 1.3 / 0.131, run: 3.0 / 0.292 };       // Kore's steps, radians a second (Coven's walkers.js)
export function animateWitch(w, dt, speed, airborne, t) {
  if (USE_EA) return EA.animateWitch(w, dt, speed, airborne, t);
  const C = w.coven, busy = !!C.busy;
  if (w.model.camera !== undefined && window.__EA && w.model.camera !== window.__EA.camera) w.model.camera = window.__EA.camera;
  const walking = speed > 0.15 && !airborne && !busy, running = speed > 3.6;
  // in the air: Kore plays her own jump as she leaves the ground; Io floats in her hover
  if (airborne && !w.air && !busy) { if (w.phased) { if (C.hasAction && C.hasAction('jump')) C.play('jump', true); } else C.stance = 'hover'; }
  if (!airborne && w.air && !w.phased) C.stance = null;
  w.air = airborne;
  // while she casts, Kore turns her casting side (her left) to where she aims, as in Coven's fights
  const want = busy && w.phased ? -Math.PI / 2 : 0;
  w.castYaw += (want - w.castYaw) * Math.min(1, dt * 8);
  w.body.rotation.y = w.castYaw + (w.phased && C.spin ? C.spin : 0);
  if (w.phased) {
    const k = Math.min(1, dt * 7);
    w.wb += ((walking ? 1 : 0) - w.wb) * k; w.rb += ((walking && running ? 1 : 0) - w.rb) * k;
    if (w.wb > 0.01) w.cphase += dt * (STEP.walk + (STEP.run - STEP.walk) * w.rb);
    C.animate(w.cphase, w.wb, t, dt, w.rb * w.wb);
  } else {
    C.walkRun = running;
    C.animate(0, walking ? 1 : 0, t, dt);
  }
  if ((w.bridgeT = (w.bridgeT || 0) + dt) > 1) { w.bridgeT = 0; bridgeMats(w.coven.root); if (w.fx) bridgeMats(w.fx); }
  w.cast = Math.max(0, w.cast - dt * 2.2);
  w.glow.intensity = Math.min(1, w.cast) * 6;
}

// ---------------------------------------------------------------- the spell bar (Cast plays it, Spell picks the next one)
const pick = { io: 0, kore: 0 };
let bar = null;
function ui() {
  if (bar) return bar;
  bar = document.createElement('div');
  bar.id = 'covenBar';
  bar.style.cssText = 'position:fixed;left:50%;top:58px;transform:translateX(-50%);z-index:30;display:flex;align-items:center;gap:8px;' +
    'padding:6px 12px;border-radius:18px;background:rgba(20,12,36,.62);color:#f1e2c0;font:600 14px Georgia,serif;pointer-events:auto;user-select:none;';
  bar.innerHTML = '<span id="cvName"></span><button id="cvNext" style="all:unset;cursor:pointer;padding:0 6px;font-size:18px;color:#e9c46a">›</button>' +
    '<span id="cvFps" style="font:500 11px system-ui;color:#b9a9d8;margin-left:6px"></span>';
  document.body.appendChild(bar);
  bar.querySelector('#cvNext').addEventListener('click', (e) => { e.stopPropagation(); next(); });
  addEventListener('keydown', (e) => {
    const n = +e.key; if (n >= 1 && n <= 9) { const k = who(); if (k && SPELLS[k][n - 1]) { pick[k] = n - 1; show(); } }
    if (e.code === 'KeyF') next();
  });
  return bar;
}
const who = () => (window.__EA && window.__EA.player ? window.__EA.player.kind : 'io');
function show() {
  ui(); const k = who(), s = SPELLS[k][pick[k]];
  bar.querySelector('#cvName').textContent = (pick[k] + 1) + '. ' + s.name;
}
function next() { const k = who(); pick[k] = (pick[k] + 1) % SPELLS[k].length; show(); }

// Eleven Altars calls these instead of its own cast (patched in at build time). True means "done, skip the game's own".
window.COVEN = {
  detail: DETAIL, spells: SPELLS, made,
  select(i) { pick[who()] = i; show(); },
  cast(w, kind) {
    if (USE_EA || !w || !w.m || !w.m.coven) return false;
    const C = w.m.coven, me = window.__EA && w === window.__EA.player;
    if (kind === 'special') { if (me) next(); return true; }         // the Spell button picks the next spell
    if (C.busy) return true;
    const list = SPELLS[w.kind];
    let s = list[0];
    if (me) s = kind === 'great' ? (list.find((x) => x.great) || list[0]) : list[pick[w.kind]];
    if (C.model && C.model.spells === undefined && false) return true;
    if (w.kind === 'kore') {
      C.targetDist = 2.6;
      if (C.game) { C.game.others = C.game.others || []; C.game.friends = C.game.friends || []; }
    }
    const ok = C.play(s.anim, true);
    if (ok !== false) { w.m.cast = 1.3; if (me) show(); }
    return true;
  },
};

// frames per second, shown beside the spell's name
let frames = 0, last = performance.now();
function tick() {
  frames++; const now = performance.now();
  if (now - last >= 1000) {
    const fps = Math.round(frames * 1000 / (now - last)); frames = 0; last = now; window.COVEN.fps = fps;
    if (bar) bar.querySelector('#cvFps').textContent = fps + ' fps · ' + (USE_EA ? "Eleven Altars' own witches" : DETAIL + ' detail');
    else if (window.__EA && window.__EA.player) show();
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
