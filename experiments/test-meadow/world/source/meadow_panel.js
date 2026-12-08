// The test panel (Experiment (panel), Dec 8, 2026). Christopher approved it: "Yes, let's continue with the next step" (a
// test panel in the meadow page: tap the corner numbers and a small hidden panel lets you switch pieces off one at a time).
// Why: his Pixel 7a ran the meadow at 16 to 17 frames a second while jumping and flying (target 30); the cloud machine
// has no graphics card, so only the phone itself can say what each piece of the scene costs on its graphics chip.
//
// Hidden until the corner numbers are tapped. With it closed and untouched the page looks and plays exactly as before:
// its stopwatches only read the clock, and no switch is touched.
//   - live numbers, averaged over the last 3 seconds, refreshed twice a second: frames a second, the milliseconds a frame
//     spends THINKING (posing, cloth, the world) and inside the DRAW call, what is left of the frame, triangles, draw calls,
//     and where the thinking goes
//   - switches, each with one plain line (GROUPS below)
//   - "Run the test": hands off for about two minutes; each piece is switched off in turn, standing and then gliding in a
//     slow circle, and a table of the gains comes back, with "Copy results"
// meadow_play.js calls: begin() at the top of each frame, mark(name, ms) for its sections, draw() for the picture,
// end() after it. Everything the panel changes in the scene is in apply() below.
import * as THREE from 'three';
const $ = (s, r = document) => r.querySelector(s);
const now = () => performance.now();
const r1 = (x) => (x == null || !isFinite(x) ? '–' : x >= 100 ? x.toFixed(0) : x.toFixed(1));
const fmtM = (n) => (n >= 1e6 ? (n / 1e6).toFixed(2) + ' M' : n >= 1e3 ? (n / 1e3).toFixed(0) + ' K' : String(Math.round(n || 0)));
const ON = [['on', 'On'], ['off', 'Off']], FROZEN = [['on', 'On'], ['frozen', 'Frozen']];

// ---------------------------------------------------------------- the switches, in plain words
const GROUPS = [
  { title: 'The witches', items: [
    { k: 'witches', label: 'Witches', line: "Light is Coven's own lighter level (hat and veil stay on). A fight started from here uses it too.", opts: [['full', 'Full'], ['light', 'Light'], ['hidden', 'Hidden']] },
    { k: 'other', label: 'The witch you are not playing', line: 'Hidden: she is not drawn or posed (she still follows you).', opts: [['shown', 'Shown'], ['hidden', 'Hidden']] },
    { k: 'lamps', label: 'Their little lamps', line: 'The soft light each witch carries with her.', opts: ON },
  ] },
  { title: 'How they move', items: [
    { k: 'pose', label: 'All their motion', line: 'Frozen: they slide about like statues. Shows what posing them costs.', opts: FROZEN },
    { k: 'cloth', label: "Kore's cloth", line: 'Her great veil, tiers, falls and skirt swinging. New: worked out the cheaper way. Old: as it was before (a second or two to make, the first time). A fight started from here uses the same.', opts: [['on', 'New'], ['old', 'Old'], ['frozen', 'Frozen']] },
    { k: 'veil', label: "Kore's face veil", line: 'The sheer veil over her face. Off shows her face.', opts: ON },
    { k: 'chains', label: "Io's hair, skirt and sleeves", line: 'Their swing.', opts: FROZEN },
  ] },
  { title: 'The meadow', items: [
    { k: 'trees', label: 'Trees', line: "New: Coven's trees. Old: Eleven Altars' (the page reloads, about as long as starting). Off: none.", opts: [['new', 'New'], ['old', 'Old'], ['off', 'Off']] },
    { k: 'grass', label: 'Grass', line: 'The blades of grass.', opts: ON },
    { k: 'small', label: 'Flowers and small plants', line: 'Flowers, ferns, mushrooms, reeds, lilies and bushes.', opts: ON },
    { k: 'stones', label: 'Rocks and crystals', line: 'The rocks, and the crystals in the blight.', opts: ON },
    { k: 'deer', label: 'The corrupted deer', line: 'Off: not drawn and not moving.', opts: ON },
    { k: 'water', label: 'Water', line: 'The surface of the pond.', opts: ON },
  ] },
  { title: 'Air, light and screen', items: [
    { k: 'haze', label: 'Haze', line: 'The mist that fades the distance.', opts: ON },
    { k: 'sky', label: 'Sky', line: 'Full: stars, moon, star band. Plain: one flat colour.', opts: [['full', 'Full'], ['plain', 'Plain']] },
    { k: 'bloom', label: 'Glow', line: 'The glow round bright things.', opts: ON },
    { k: 'fireflies', label: 'Fireflies', line: 'The little floating lights.', opts: ON },
    { k: 'sparks', label: 'Sparks', line: 'Sparks of jumps, spells and the wind.', opts: ON },
    { k: 'copy', label: 'Last copy to the screen', line: 'The picture is drawn off-screen, then copied onto the screen. Skip: drawn straight onto it (any glow goes too).', opts: [['on', 'On'], ['skip', 'Skip']] },
    { k: 'shadows', label: 'Shadows', line: 'The page draws no shadows, so there is nothing to switch.', opts: [] },
  ] },
  { title: 'Drawing', items: [
    { k: 'sharp', label: 'Sharpness', line: 'How many pixels are drawn. Half: a quarter of the pixels, a softer picture.', opts: [['1', 'Full'], ['0.75', '3/4'], ['0.5', 'Half']] },
    { k: 'view', label: 'View distance', line: 'Short: trees, grass and flowers stop nearer to you.', opts: [['normal', 'Normal'], ['short', 'Short']] },
  ] },
];

// ---------------------------------------------------------------- the test: what is switched off, in turn
// [switch, the "off" value, what the table calls it, extra wait in seconds after the change (a light change rebuilds shaders)]
const STAND = [
  ['witches', 'hidden', 'Both witches hidden'], ['other', 'hidden', 'The other witch hidden'], ['witches', 'light', 'Witches at the light level'],
  ['pose', 'frozen', 'All their motion frozen'], ['cloth', 'frozen', "Kore's cloth frozen"], ['cloth', 'old', "Kore's cloth the OLD way"], ['veil', 'off', "Kore's face veil off"],
  ['chains', 'frozen', "Io's hair and skirt frozen"], ['lamps', 'off', 'Their lamps off', 1.5],
  ['trees', 'off', 'Trees off'], ['grass', 'off', 'Grass off'], ['small', 'off', 'Flowers and small plants off'], ['stones', 'off', 'Rocks and crystals off'],
  ['deer', 'off', 'Deer off'], ['water', 'off', 'Water off'], ['fireflies', 'off', 'Fireflies off'], ['sparks', 'off', 'Sparks off'],
  ['haze', 'off', 'Haze off'], ['sky', 'plain', 'Plain sky'], ['bloom', 'off', 'Glow off'], ['copy', 'skip', 'Last copy skipped'],
  ['sharp', '0.75', 'Sharpness 3/4'], ['sharp', '0.5', 'Sharpness half'], ['view', 'short', 'View distance short'],
];
const GLIDE = [
  ['witches', 'hidden', 'Both witches hidden'], ['other', 'hidden', 'The other witch hidden'], ['witches', 'light', 'Witches at the light level'],
  ['pose', 'frozen', 'All their motion frozen'], ['cloth', 'frozen', "Kore's cloth frozen"], ['cloth', 'old', "Kore's cloth the OLD way"], ['veil', 'off', "Kore's face veil off"],
  ['chains', 'frozen', "Io's hair and skirt frozen"], ['trees', 'off', 'Trees off'], ['grass', 'off', 'Grass off'],
  ['copy', 'skip', 'Last copy skipped'], ['sharp', '0.5', 'Sharpness half'], ['view', 'short', 'View distance short'],
];
const WAIT = 0.8, MEASURE = 2.5;       // seconds: after each change, then measured

const CSS = `
#tp{position:fixed;z-index:7;left:8px;right:8px;top:max(44px,calc(env(safe-area-inset-top) + 40px));max-height:54vh;display:flex;flex-direction:column;
  background:rgba(14,10,26,.93);border:1px solid rgba(240,201,122,.5);border-radius:14px;color:#efe6f7;font:15px/1.35 system-ui,-apple-system,Roboto,sans-serif;
  box-shadow:0 6px 24px rgba(0,0,0,.5);pointer-events:auto;-webkit-user-select:none;user-select:none}
@media (orientation:landscape){#tp{left:auto;right:max(8px,env(safe-area-inset-right));top:8px;bottom:8px;width:min(430px,50vw);max-height:none}}
#tp.gone{display:none}
#tp .hd{display:flex;align-items:center;gap:8px;padding:8px 8px 6px 12px;border-bottom:1px solid rgba(240,201,122,.25)}
#tp .hd b{font-size:16px;color:#f0c97a;flex:1}
#tp .hd small{display:block;font-weight:400;color:#bfb0d4;font-size:12px}
#tp button{font:600 15px system-ui,-apple-system,Roboto,sans-serif;color:#f6ead4;background:rgba(42,30,70,.9);border:1px solid rgba(240,201,122,.45);border-radius:10px;min-height:40px;padding:0 12px;cursor:pointer;touch-action:manipulation}
#tp button.x{min-width:44px;font-size:20px;padding:0}
#tp .body{overflow-y:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:8px 12px 12px;overscroll-behavior:contain}
#tp .nums{display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;margin-bottom:6px}
#tp .nums div{font-size:13px;color:#cbbfe0}#tp .nums div b{display:block;font-size:19px;color:#fff3df;font-variant-numeric:tabular-nums}
#tp .note{font-size:12.5px;color:#b9a9c9;margin:4px 0 8px}
#tp .where{font-size:13px;color:#cbbfe0;margin:2px 0 8px;font-variant-numeric:tabular-nums}
#tp .where span{display:inline-block;margin-right:10px;white-space:nowrap}
#tp .run{display:block;width:100%;min-height:52px;font-size:17px;background:rgba(240,201,122,.28);border-color:#f0c97a;margin:4px 0 2px}
#tp h4{margin:14px 0 4px;font-size:14px;color:#f0c97a;letter-spacing:.02em}
#tp .sw{padding:6px 0;border-top:1px solid rgba(255,255,255,.07)}
#tp .sw .l{font-weight:600}#tp .sw .d{font-size:12.5px;color:#b9a9c9;margin:1px 0 5px}
#tp .seg{display:flex;gap:6px;flex-wrap:wrap}#tp .seg button{flex:1;min-width:64px}
#tp .seg button.on{background:rgba(240,201,122,.55);color:#1a1024;border-color:#f0c97a}
#tp .seg button:disabled{opacity:.35}
#tp .res{margin:8px 0;padding:8px;border:1px solid rgba(240,201,122,.4);border-radius:10px;background:rgba(0,0,0,.25)}
#tp table{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}
#tp th{font-weight:600;color:#f0c97a;text-align:right;padding:2px 3px}#tp th:first-child,#tp td:first-child{text-align:left}
#tp td{text-align:right;padding:3px 3px;border-top:1px solid rgba(255,255,255,.06)}
#tp td.g{color:#9fe3a6;font-weight:700}#tp td.b{color:#ff9fd8}
#tp tr.base td{color:#f6ead4;font-weight:700}
#tp textarea{width:100%;height:120px;margin-top:6px;font:12px/1.3 ui-monospace,Menlo,Consolas,monospace;color:#efe6f7;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.2);border-radius:8px;-webkit-user-select:text;user-select:text;touch-action:auto}
#tp .row{display:flex;gap:8px;margin-top:6px}#tp .row button{flex:1}
#tpRun{position:fixed;z-index:7;left:50%;transform:translateX(-50%);top:max(44px,calc(env(safe-area-inset-top) + 40px));width:min(400px,calc(100vw - 16px));
  display:flex;align-items:center;gap:10px;padding:6px 6px 6px 12px;background:rgba(14,10,26,.9);border:1px solid rgba(240,201,122,.6);border-radius:12px;
  color:#fff3df;font:14px/1.3 system-ui,-apple-system,Roboto,sans-serif;pointer-events:auto}
#tpRun.gone{display:none}#tpRun div{flex:1}#tpRun small{display:block;color:#cbbfe0;font-size:12.5px}
#tpRun button{font:600 15px system-ui,sans-serif;color:#f6ead4;background:rgba(42,30,70,.9);border:1px solid rgba(240,201,122,.45);border-radius:10px;min-height:40px;padding:0 14px}
@media (orientation:landscape){#tpRun{top:8px}}
`;

export function makePanel(G) {
  // G: what the page gives the panel (meadow_play.js: makePanel({...}))
  const { S, Q, world, scene, renderer, composer, bloom, parts, U, TOUCH } = G;
  const PT = window.__PT || (window.__PT = { cloth: 0, springs: 0, veil: 0, chains: 0 });       // the witches' own stopwatches (panel_patches.mjs)
  const PF = window.__PF || (window.__PF = { cloth: true, chains: true });
  const sw = {
    witches: 'full', other: 'shown', lamps: 'on', pose: 'on', cloth: G.koreCloth && G.koreCloth() === 'old' ? 'old' : 'on', veil: 'on', chains: 'on',      // Experiment (cloth): 'on' is the new cloth, 'old' the old one
    trees: G.oldTrees ? 'old' : 'new', grass: 'on', small: 'on', stones: 'on', deer: G.beasts() ? 'on' : 'off', water: world.water ? 'on' : 'off',
    haze: 'on', sky: 'full', bloom: Q.bloom ? 'on' : 'off', fireflies: 'on', sparks: 'on', copy: 'on', sharp: '1', view: 'normal',
  };
  const NA = { bloom: !Q.bloom ? 'Already off on the Phone setting.' : '', deer: !G.beasts() ? 'Off by the address (?creatures=off).' : '', water: !world.water ? 'This meadow has no water.' : '' };
  const P = { sw, open: false, busy: false, results: null };

  // ---------------------------------------------------------------- the scene's pieces, found once
  const TREE = (n) => /^c_/.test(n) || ['oak', 'birch', 'willow', 'pine', 'cap'].includes(n);
  const SMALL = ['fern', 'shroom', 'lily', 'reed', 'bush'], STONES = ['rock', 'crystal'];
  let ff = null, sparkObj = null; scene.traverse((o) => { if (o.material && o.material === world.ffMat) ff = o; if (o.material && o.material === parts.mat) sparkObj = o; });
  const dist0 = {}; for (const [n, k] of Object.entries(world.kinds)) dist0[n] = k.dist.slice();
  const Q0 = { grassR1: Q.grassR1, flowerR: Q.flowerR };
  const prBase = renderer.getPixelRatio();
  let skyFlat = null;
  const plainSky = () => skyFlat || (skyFlat = new THREE.ShaderMaterial({ uniforms: { uFogColor: U.uFogColor }, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'void main(){ vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: 'uniform vec3 uFogColor; void main(){ gl_FragColor=vec4(uFogColor*0.62,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  // the trees and plants that are off are left out of the world's placing (updateKinds) and not drawn
  const kindOff = (n) => (sw.trees === 'off' && TREE(n)) || (sw.small === 'off' && SMALL.includes(n)) || (sw.stones === 'off' && STONES.includes(n));
  const upd0 = world.updateKinds;
  world.updateKinds = function (cam, fr) {
    const all = this.kinds; let some = false; const keep = {};
    for (const n in all) { if (kindOff(n)) some = true; else keep[n] = all[n]; }
    if (!some) return upd0.call(this, cam, fr);
    this.kinds = keep; try { return upd0.call(this, cam, fr); } finally { this.kinds = all; }
  };

  // ---------------------------------------------------------------- what each switch does
  function apply(k) {
    const pl = G.player(), al = G.ally();
    switch (k) {
      case 'witches': if (sw.witches !== 'hidden') G.setWitchLevel(sw.witches); break;       // hidden: the page leaves them undrawn and unposed (hidden())
      case 'lamps': for (const w of [pl, al]) if (w.lamp) w.lamp.visible = sw.lamps === 'on'; break;
      case 'cloth': PF.cloth = sw.cloth !== 'frozen'; if (sw.cloth !== 'frozen') G.setKoreCloth(sw.cloth === 'old' ? 'old' : 'new'); break;      // Experiment (cloth): New / Old swap her model; Frozen stops whichever she wears
      case 'chains': PF.chains = sw.chains === 'on'; break;
      case 'veil': for (const w of [pl, al]) if (w.m.veil) w.m.veil.on = sw.veil === 'on'; break;
      case 'trees': if ((sw.trees === 'old') !== !!G.oldTrees) return reload(); // falls through to show or hide
      case 'small': case 'stones':
        for (const [n, kd] of Object.entries(world.kinds)) for (const m of kd.meshes) m.visible = !kindOff(n);
        if (world.fl) world.fl.mesh.visible = sw.small === 'on';
        S.snap = true; break;
      case 'grass': world.gNear.mesh.visible = world.gFar.mesh.visible = sw.grass === 'on'; break;
      case 'deer': { const b = G.beasts(); if (b) for (const c of b.list) if (c.root) c.root.visible = sw.deer === 'on' && (c.active !== false); break; }
      case 'water': if (world.water) world.water.visible = sw.water === 'on'; if (world.sea) world.sea.visible = sw.water === 'on'; break;
      case 'sky': world.sky.material = sw.sky === 'full' ? world.skyMat : plainSky(); break;      // the same dome, one flat colour: no stars, moon or band to work out per pixel
      case 'bloom': if (bloom) bloom.enabled = Q.bloom && sw.bloom === 'on'; break;
      case 'fireflies': if (ff) ff.visible = sw.fireflies === 'on'; break;
      case 'sparks': if (sparkObj) sparkObj.visible = sw.sparks === 'on'; break;
      case 'sharp': { const pr = prBase * +sw.sharp; renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); break; }
      case 'view': {
        const k2 = sw.view === 'short' ? 0.5 : 1;
        for (const [n, kd] of Object.entries(world.kinds)) kd.dist = dist0[n].map((d) => d * k2);
        Q.grassR1 = sw.view === 'short' ? Math.max(Q.grassR0 + 10, Q0.grassR1 * 0.55) : Q0.grassR1; Q.flowerR = Q0.flowerR * (sw.view === 'short' ? 0.6 : 1);
        S.snap = true; break;
      }
    }
  }
  function set(k, v) { if (sw[k] === v) return; sw[k] = v; apply(k); paintSwitches(); }
  // the Trees switch between new and old reloads the page with every switch kept (in the address, after '#panel:'), and the panel opens again
  function reload() {
    const st = { preset: S.preset, open: true, sw };
    location.hash = '#panel:' + encodeURIComponent(JSON.stringify(st));
    G.toast('Reloading with the other trees…', 4000);
    setTimeout(() => location.reload(), 80);
  }
  // hooks the page asks each frame
  P.hidden = (w) => sw.witches === 'hidden' || (sw.other === 'hidden' && w === G.ally());
  P.skipPose = (w) => sw.pose === 'frozen' || P.hidden(w);
  P.off = (k) => sw[k] === 'off';
  P.afterMood = () => {
    if (sw.haze === 'off') { U.uFogDensity.value = 0; if (scene.fog) scene.fog.density = 0; }
    for (const w of [G.player(), G.ally()]) if (w.m.veil && w.m.veil.on !== (sw.veil === 'on')) w.m.veil.on = sw.veil === 'on';
  };

  // ---------------------------------------------------------------- timing, every frame
  const REC = [];                 // the last few seconds of frames: { t, iv, th, dr, gpu, tris, calls, sec }
  let fStart = 0, lastStart = 0, sec = {}, ptWas = { cloth: 0, springs: 0, veil: 0, chains: 0 };
  P.begin = () => { const t = now(); fStart = t; sec = {}; for (const k in ptWas) { ptWas[k] = PT[k]; } return t; };
  P.mark = (name, ms) => { sec[name] = (sec[name] || 0) + ms; };
  // the graphics chip's own time, where the browser lets a page read it (most phones do not)
  const gl = renderer.getContext(), tq = gl.getExtension && gl.getExtension('EXT_disjoint_timer_query_webgl2'), qs = [];
  let gpuSeen = false;
  P.gpuReadable = () => !!tq;
  P.draw = () => {
    const q = tq && (P.open || P.busy) && qs.length < 6 ? gl.createQuery() : null;
    if (q) gl.beginQuery(tq.TIME_ELAPSED_EXT, q);
    if (sw.copy === 'skip') { renderer.setRenderTarget(null); renderer.render(scene, G.camera); } else composer.render();
    if (q) { gl.endQuery(tq.TIME_ELAPSED_EXT); qs.push(q); }
  };
  let lastGpu = null;
  function pollGpu() {
    while (qs.length) {
      const q = qs[0]; if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      const bad = gl.getParameter(tq.GPU_DISJOINT_EXT); if (!bad) { lastGpu = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gpuSeen = true; }
      gl.deleteQuery(q); qs.shift();
    }
  }
  P.end = (tDraw0, tDraw1) => {
    const t = now(), iv = lastStart ? fStart - lastStart : 0; lastStart = fStart;
    const s = { ...sec }; for (const k in ptWas) s[k] = PT[k] - ptWas[k];
    if (tq && qs.length) pollGpu();
    REC.push({ t, iv, th: tDraw0 - fStart, dr: tDraw1 - tDraw0, gpu: lastGpu, tris: renderer.info.render.triangles, calls: renderer.info.render.calls, sec: s });
    while (REC.length && (REC[0].t < t - 4000 || REC.length > 600)) REC.shift();
    if (P.open && !P.busy && t - uiT > 480) { uiT = t; paintNums(); }
    if (P.busy && t - uiT > 480) { uiT = t; paintRun(); }
  };
  let uiT = 0;
  // averages over frames from `from` to now (default: the last 3 seconds)
  function avg(from = now() - 3000, to = 1e15) {
    const L = REC.filter((r) => r.t >= from && r.t <= to && r.iv > 0); if (!L.length) return null;
    const m = (f) => L.reduce((a, r) => a + f(r), 0) / L.length;
    const ivm = m((r) => r.iv), secK = {}; for (const r of L) for (const k in r.sec) secK[k] = (secK[k] || 0) + r.sec[k] / L.length;
    const g = L.filter((r) => r.gpu != null);
    return { n: L.length, fps: 1000 / ivm, frame: ivm, th: m((r) => r.th), dr: m((r) => r.dr), rest: Math.max(0, ivm - m((r) => r.th) - m((r) => r.dr)),
      gpu: g.length ? g.reduce((a, r) => a + r.gpu, 0) / g.length : null, tris: m((r) => r.tris), calls: m((r) => r.calls), sec: secK };
  }
  P.avg = avg; P.REC = REC;

  // ---------------------------------------------------------------- the panel itself
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'tp'; el.className = 'gone';
  el.innerHTML = `<div class="hd"><b>Test panel<small id="tpWhere"></small></b><button class="x" id="tpX" aria-label="Close">✕</button></div>
    <div class="body" id="tpBody">
      <div class="res gone" id="tpRes"></div>
      <div class="nums">
        <div>Frames a second<b id="tpFps">–</b></div><div>Triangles<b id="tpTri">–</b></div>
        <div>Thinking, ms a frame<b id="tpTh">–</b></div><div>Draw call, ms a frame<b id="tpDr">–</b></div>
        <div>Rest of each frame, ms<b id="tpRest">–</b></div><div>Draw calls<b id="tpCalls">–</b></div>
      </div>
      <p class="note" id="tpGpuNote"></p>
      <div class="where" id="tpSec"></div>
      <button class="run" id="tpGo">Run the test</button>
      <p class="note">Stand somewhere typical, then tap. Hands off for about 2 minutes: she stands still, then glides in a slow circle, while each piece is switched off in turn. Everything is put back at the end.</p>
      <div id="tpSw"></div>
      <div class="row"><button id="tpAll">Put every switch back</button></div>
    </div>`;
  document.body.appendChild(el);
  const bar = document.createElement('div'); bar.id = 'tpRun'; bar.className = 'gone';
  bar.innerHTML = '<div><b id="tpRunWhat">Testing…</b><small id="tpRunLeft"></small></div><button id="tpStop">Stop</button>';
  document.body.appendChild(bar);
  for (const e of [el, bar]) for (const ev of ['touchstart', 'touchmove', 'mousedown', 'wheel', 'keydown']) e.addEventListener(ev, (x) => x.stopPropagation(), { passive: true });
  // switches
  const swBox = $('#tpSw', el);
  for (const g of GROUPS) {
    const h = document.createElement('h4'); h.textContent = g.title; swBox.appendChild(h);
    for (const it of g.items) {
      const d = document.createElement('div'); d.className = 'sw';
      d.innerHTML = `<div class="l">${it.label}</div><div class="d">${it.line}${NA[it.k] ? ' ' + NA[it.k] : ''}</div><div class="seg"></div>`;
      const seg = $('.seg', d);
      for (const [v, t] of it.opts) { const b = document.createElement('button'); b.textContent = t; b.dataset.k = it.k; b.dataset.v = v; if (NA[it.k]) b.disabled = true;
        b.addEventListener('click', () => { if (P.busy) return; if (it.k === 'witches' && v === 'light') { G.toast('Making the lighter witches…', 2500); setTimeout(() => set(it.k, v), 60); } else set(it.k, v); }); seg.appendChild(b); }
      swBox.appendChild(d);
    }
  }
  function paintSwitches() { for (const b of el.querySelectorAll('.seg button')) b.classList.toggle('on', sw[b.dataset.k] === b.dataset.v); }
  paintSwitches();
  const DEF = { ...sw };
  $('#tpAll', el).addEventListener('click', () => { if (P.busy) return; for (const k in DEF) set(k, DEF[k]); });     // DEF.trees is the trees the page loaded with: no reload
  function paintNums() {
    const a = avg(); $('#tpWhere', el).textContent = G.label + ' setting · ' + G.where();
    if (!a) return;
    $('#tpFps', el).textContent = r1(a.fps); $('#tpTh', el).textContent = r1(a.th); $('#tpDr', el).textContent = r1(a.dr);
    $('#tpRest', el).textContent = r1(a.rest); $('#tpTri', el).textContent = fmtM(a.tris); $('#tpCalls', el).textContent = Math.round(a.calls);
    $('#tpGpuNote', el).textContent = a.gpu != null
      ? `Graphics chip, read by the browser: ${r1(a.gpu)} ms a frame. Averaged over the last 3 seconds.`
      : 'Averaged over the last 3 seconds. The graphics chip\'s own time cannot be read here; "rest of each frame" is the waiting, mostly for the graphics chip (only inferred).';
    const s = a.sec, pose = s.pose || 0, b = (v) => `<b>${r1(v || 0)}</b>`;
    const known = (s.witches || 0) + (s.ground || 0) + (s.plants || 0) + (s.deer || 0) + (s.sparks || 0) + (s.camera || 0);
    $('#tpSec', el).innerHTML = '<div style="color:#f0c97a;font-size:13px;margin-bottom:2px">Where the thinking goes (ms a frame)</div>' +
      `<div>Posing the witches ${b(pose)}: Kore's cloth ${b(s.cloth)}, her veil ${b(s.veil)}, her springs ${b(s.springs)}, Io's hair and skirt ${b(s.chains)}</div>` +
      `<div><span>Moving them ${b(Math.max(0, (s.witches || 0) - pose))}</span><span>Ground and grass ${b(s.ground)}</span><span>Placing trees and plants ${b(s.plants)}</span>` +
      `<span>Deer ${b(s.deer)}</span><span>Sparks ${b(s.sparks)}</span><span>Camera and light ${b(s.camera)}</span><span>Everything else ${b(Math.max(0, a.th - known))}</span></div>`;
  }
  function show(on) { P.open = on; el.classList.toggle('gone', !on); if (on) { paintSwitches(); paintNums(); } }
  P.toggle = () => { if (P.busy) return; show(!P.open); };
  $('#tpX', el).addEventListener('click', () => show(false));
  $('#tpGo', el).addEventListener('click', () => run());
  $('#tpStop', bar).addEventListener('click', () => { stopIt = true; });

  // ---------------------------------------------------------------- "Run the test"
  let stopIt = false;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  P.speed = 1;                      // (tests here: a shorter run; never set on the phone)
  // wait ms of real time AND at least n frames (this cloud machine draws about one frame a second)
  async function wait(ms, n = 1) { const t0 = now(), f0 = REC.length ? REC[REC.length - 1].t : 0; let c = 0;
    while (!stopIt) { await sleep(40); c = REC.filter((r) => r.t > t0).length; if (now() - t0 >= ms * P.speed && c >= n) break; } }
  async function measure() { const t0 = now(); await wait(MEASURE * 1000, 2); return avg(t0, now()); }
  let plan = [], step = 0;
  function paintRun(label) {
    if (label) $('#tpRunWhat', bar).textContent = label;
    const left = plan.slice(step).reduce((a, x) => a + x, 0) * P.speed;
    $('#tpRunLeft', bar).textContent = `${Math.min(step + 1, plan.length)} of ${plan.length} · about ${Math.floor(left / 60)}:${String(Math.round(left % 60)).padStart(2, '0')} left · hands off`;
  }
  async function pass(list, label) {
    const rows = [];
    const base = { ...sw };
    const tryIt = list.filter(([k, v]) => !NA[k] && base[k] !== v && !(base.witches === 'hidden' && ['other', 'witches', 'pose', 'cloth', 'veil', 'chains', 'lamps'].includes(k))
      && !(base.pose === 'frozen' && ['cloth', 'chains'].includes(k)) && !(k === 'witches' && v === 'light' && base.witches === 'light'));
    step++; paintRun(label + ': as it is'); await wait(WAIT * 1000 + 600, 1);
    rows.push({ name: 'As it is (nothing off)', base: true, ...(await measure()) });
    for (const [k, v, name, extra] of tryIt) {
      if (stopIt) break;
      step++; paintRun(label + ': ' + name);
      set(k, v); await wait((WAIT + (extra || 0)) * 1000, 1);
      const a = await measure(); rows.push({ name, ...a });
      set(k, base[k]); if (extra) await wait(extra * 1000, 1);
    }
    if (!stopIt) { step++; paintRun(label + ': as it is, again'); await wait(WAIT * 1000, 1); rows.push({ name: 'As it is, again', base: true, again: true, ...(await measure()) }); }
    return rows;
  }
  async function run() {
    if (P.busy || !S.started || S.paused) return;
    P.busy = true; stopIt = false; show(false); bar.classList.remove('gone');
    const pl = G.player(), al = G.ally(), keep = G.hold();       // she stands; inputs and fights are held off
    const t0 = now();
    try {
      // the lighter witches are made once before the clock starts (a few seconds on a phone), so the test only swaps them
      if (sw.witches === 'full') { paintRun('Making the lighter witches ready…'); await sleep(60); G.prepareLevel('light');
        if (sw.cloth === 'on') { paintRun("Making Kore's old cloth ready…"); await sleep(60); G.setKoreCloth('old'); G.setKoreCloth('new'); } }      // Experiment (cloth): made once before the clock starts, so the test only swaps her
      const nS = STAND.length + 2, nG = GLIDE.length + 2;
      plan = [...Array(nS).fill(WAIT + MEASURE), 3, ...Array(nG).fill(WAIT + MEASURE)]; step = 0;
      const stand = await pass(STAND, 'Standing');
      let glide = [];
      if (!stopIt) {
        step++; paintRun('Lifting her into a slow circle…'); G.startGlide(); await wait(3000, 3);
        glide = await pass(GLIDE, 'Gliding');
      }
      G.stopGlide(keep);
      P.results = { stand, glide, when: new Date(), where: G.where(), preset: G.label, secs: (now() - t0) / 1000, stopped: stopIt, gpu: gpuSeen, sw: { ...sw } };
    } catch (e) { console.warn('panel test', e); G.stopGlide(keep); }
    G.release(keep);
    bar.classList.add('gone'); P.busy = false;
    showResults(); show(true); $('#tpBody', el).scrollTop = 0;
  }
  P.run = run;

  // ---------------------------------------------------------------- the results: a small table, and the same as plain text
  function table(rows) {
    const b = rows[0]; if (!b || !b.fps) return { html: '', text: '' };
    const again = rows.find((r) => r.again);
    const items = rows.filter((r) => !r.base).map((r) => ({ ...r, gain: r.fps - b.fps })).sort((x, y) => y.gain - x.gain);
    const L = [b, ...items, ...(again ? [again] : [])];
    const html = '<table><tr><th>Switched off</th><th>fps</th><th>gain</th><th>think</th><th>draw</th></tr>' + L.map((r) =>
      `<tr class="${r.base ? 'base' : ''}"><td>${r.name}</td><td>${r1(r.fps)}</td><td class="${r.base ? '' : r.gain >= 0.5 ? 'g' : r.gain <= -0.5 ? 'b' : ''}">${r.base ? '' : (r.gain >= 0 ? '+' : '') + r1(r.gain)}</td><td>${r1(r.th)}</td><td>${r1(r.dr)}</td></tr>`).join('') + '</table>';
    const pad = (s, n) => (s + ' '.repeat(n)).slice(0, n), lp = (s, n) => (' '.repeat(n) + s).slice(-n);
    const chip = L.some((r) => r.gpu != null);
    const text = [pad('Switched off', 30) + lp('fps', 6) + lp('gain', 7) + lp('think', 7) + lp('draw', 7) + lp('rest', 7) + (chip ? lp('chip', 7) : '') + lp('tris', 8) + lp('calls', 6)]
      .concat(L.map((r) => pad(r.name, 30) + lp(r1(r.fps), 6) + lp(r.base ? '' : (r.gain >= 0 ? '+' : '') + r1(r.gain), 7) + lp(r1(r.th), 7) + lp(r1(r.dr), 7) + lp(r1(r.rest), 7) + (chip ? lp(r1(r.gpu), 7) : '') + lp(fmtM(r.tris).replace(' ', ''), 8) + lp(String(Math.round(r.calls)), 6))).join('\n');
    let warn = '';
    if (again && Math.abs(again.fps - b.fps) > Math.max(1, b.fps * 0.08)) warn = `The frame rate drifted by itself from ${r1(b.fps)} to ${r1(again.fps)} during this part (a warm phone slows down): treat small gains as unsure.`;
    return { html, text, warn };
  }
  function secLine(a) {
    const s = a.sec || {};
    return `Thinking ${r1(a.th)} ms a frame: witches posing ${r1(s.pose || 0)} (Kore's cloth ${r1(s.cloth || 0)}, veil ${r1(s.veil || 0)}, springs ${r1(s.springs || 0)}; Io's hair and skirt ${r1(s.chains || 0)}), witches moving ${r1(Math.max(0, (s.witches || 0) - (s.pose || 0)))}, ground and grass ${r1(s.ground || 0)}, placing trees and plants ${r1(s.plants || 0)}, deer ${r1(s.deer || 0)}, sparks ${r1(s.sparks || 0)}, camera and light ${r1(s.camera || 0)}.`;
  }
  function showResults() {
    const R = P.results, box = $('#tpRes', el); if (!R) return;
    const A = table(R.stand), B = table(R.glide);
    const d = R.when, when = d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ' ' + d.toTimeString().slice(0, 5);
    const head = `Meadow test · ${R.preset} setting · ${when} · ${R.where} · screen ${innerWidth}x${innerHeight} at ${devicePixelRatio}x · ${Math.round(R.secs)} s${R.stopped ? ' · STOPPED EARLY' : ''}`;
    const swNot = Object.entries(R.sw).filter(([k, v]) => v !== DEF[k]).map(([k, v]) => k + '=' + v).join(', ');
    const gpuL = R.gpu ? 'The graphics chip\'s own time was readable on this device: "chip", ms a frame.' : 'The graphics chip\'s own time could not be read; "rest" is the rest of each frame (mostly waiting for it).';
    const text = [head, swNot ? 'Switches already changed before the test: ' + swNot : 'All switches as normal before the test.',
      '', 'STANDING (gain = frames a second more than "as it is"; ms are a frame\'s average)', A.text, A.warn, R.stand[0] ? secLine(R.stand[0]) : '',
      '', 'GLIDING in a slow circle', B.text, B.warn, R.glide[0] ? secLine(R.glide[0]) : '', '', gpuL].filter((x) => x !== undefined).join('\n');
    R.text = text;
    box.innerHTML = `<b style="color:#f0c97a">Results</b><div class="note" style="margin:2px 0 6px">${head}</div>
      <div style="font-weight:600;margin:4px 0">Standing</div>${A.html}${A.warn ? `<p class="note">${A.warn}</p>` : ''}
      ${B.html ? `<div style="font-weight:600;margin:10px 0 4px">Gliding</div>${B.html}${B.warn ? `<p class="note">${B.warn}</p>` : ''}` : ''}
      <p class="note">fps: frames a second with that piece off. gain: against "as it is". think and draw: milliseconds a frame.</p>
      <div class="row"><button id="tpCopy">Copy results</button><button id="tpResX">Close results</button></div>
      <textarea id="tpText" readonly></textarea>`;
    $('#tpText', box).value = text;
    box.classList.remove('gone');
    $('#tpCopy', box).addEventListener('click', () => copy(text));
    $('#tpResX', box).addEventListener('click', () => box.classList.add('gone'));
  }
  function copy(text) {
    const ok = () => G.toast('Copied. Paste it to Claude.', 2200);
    const fall = () => { const t = $('#tpText', el); t.focus(); t.select(); let done = false; try { done = document.execCommand('copy'); } catch (_) { } if (done) ok(); else G.toast('Copy is blocked here: long-press the text box, Select all, Copy.', 4200); };
    try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fall); else fall(); } catch (_) { fall(); }
  }
  P.showResults = showResults;

  // after a reload made by the Trees switch: put the other switches back as they were, and open the panel
  P.restore = (state) => {
    if (!state || !state.sw) return;
    for (const k in state.sw) if (k !== 'trees' && k in sw && state.sw[k] !== sw[k] && !NA[k]) { if (k === 'witches' && state.sw[k] === 'light') G.prepareLevel('light'); set(k, state.sw[k]); }
    if (state.open) show(true);
  };
  P.G = G; P.set = set;            // (for the tests here)
  window.__PANEL = P;
  return P;
}
