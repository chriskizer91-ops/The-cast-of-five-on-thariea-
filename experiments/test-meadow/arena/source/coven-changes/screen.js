// screen.js: the battle screen (plan steps 12 and 13). The Night square demo's battle (reference/demos/night-square-shadow-wraith.html)
// rebuilt on the finished models, the shared effects (src/fx/battle-fx.js, io-spells.js) and the battle engine
// Moon Faire witches copy (moon-faire-witches/src/battle/screen.js, November 15, 2026): Moon Faire's Io and the Jester in
// place of Io and Sol; the Jester's Fate, taunts, Sealed Fate and Curtain Call; Io's Herbcraft and her Elderwood Guardian; the
// witches' own look (src/witch-look.js), their trance glows (src/trance.js) and the Flipbook look (src/flipbook.js). The
// original notes follow.
// (src/battle/engine.js), for a party of one or two (Io, Sol) against up to three foes (wraiths, wisps, frost wisps).
// The engine decides every number and every turn; this file plays each turn's log in the painted square: the models'
// own motions, the effects at their hit and cue times, the camera director, the music and sound (sound.js), and the
// numbers rising as each blow lands. The windows, menus, intro, Trance, Lunara and the ending follow the demo; Lunara
// has her Embrace and Silver Requiem from her finished model, Sol her Heat, Sword Arts and Dawnbreaker, and the ending
// adds experience, sunstone shards and the level-up. The page holds the markup and the fight's config
// (demos/first-fight.html, demos/party.html). three.js r128 (global THREE). Defines window.BattleScreen = { start(cfg), markup() }.
// In the game (cfg.game = { onEnd(result) }) the fight begins as soon as its painting loads, the end card's button says
// Continue and hands the result back, and start() returns { stop() }, which shuts the fight down (its loop, listeners,
// renderer and models) so the next fight can start on the same page; markup() gives the stage's inner markup to build it.
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const faceYaw = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
  // Coven: an element of the battle's, by its id: looked for inside the battle's own stage first. On the land the battle is a
  // layer over the land's page, whose own ids (its frame rate, its numbers button) must not be taken for the battle's;
  // there, nothing outside the layer is the battle's
  let SCOPE = null;
  const $ = (id) => (SCOPE && (SCOPE.id === id ? SCOPE : SCOPE.querySelector('#' + id))) || (SCOPE && SCOPE.closest('.coven-battle') ? null : document.getElementById(id));
  const nf = (n) => Math.round(n).toLocaleString('en-US');
  function el(tag, attrs, parent, text) { const e = document.createElement(tag); if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; if (parent) parent.appendChild(e); return e; }

  // The 3D layer is a transparent canvas over the painting: additive effects must add light only, not alpha (bench.js)
  function lightOnly(obj) {
    obj.traverse((o) => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (m.blending !== THREE.AdditiveBlending) continue;
        m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneFactor;
        m.blendEquationAlpha = THREE.AddEquation; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; m.needsUpdate = true;
      }
    });
  }
  function dispose(m) {
    for (const g of [m.root, m.fx]) if (g) g.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((mt) => mt.dispose());
    });
  }

  function start(cfg) {
    const RL = window.BattleRules, BE = window.BattleEngine;
    // the new battles: when the config names an arena (cfg.arena, a place in src/stage/arena-*.js) and the page has the
    // arena field (src/fx/arena.js), the fight is fought there, as Colossus in the Meadow is: the place's painting far off,
    // drawn sharp behind the 3D layer as a flat battle's is, brought to life by a sheet over it, and live 3D ground in
    // front that answers every blow. The camera is the arena's locked one and a shot is a crop of its frame, so every
    // shot, move and window below works the same in both. Without an arena, the flat painting, as before
    const ARENA = cfg.arena && window.ARENAS && window.ARENAS[cfg.arena] && window.makeArenaField ? window.ARENAS[cfg.arena] : null;
    const AF = ARENA ? window.makeArenaField(ARENA) : null;
    const SC = ARENA ? { id: ARENA.id, name: ARENA.name, image: ARENA.image, width: AF.frame[0], height: AF.frame[1], fov: AF.camera.fov, lamps: [], layout: { lights: [], occ: [] }, summonFrom: ARENA.summonFrom }
      : window.SCENES[cfg.scene || 'night-square'];
    const IW = SC.width, IH = SC.height, A = IW / IH, FOV = SC.fov, PITCH = (SC.pitch || 0) * Math.PI / 180, PXM = SC.ppm || 54;
    const DIST = (IH / 2) / (PXM * Math.tan(FOV / 2 * Math.PI / 180));
    const DPR = Math.min(window.devicePixelRatio || 1, 2);
    // the 3D layer draws at 3/4 of that (Chris, October 3: he could hardly tell it from full, and it spares the phone's
    // drawing); the painting behind it stays at full sharpness, which costs one picture a camera move. The 3D's sharpness
    // is a setting, kept in this browser as the frame rate is ('envoi.sharp': 1 full, 0.75 or 0.5 half; 3/4 unless
    // another is picked, in the game's Settings or on a page's Sharpness button, which hands it in as cfg.sharp)
    const SHARPS = [1, 0.75, 0.5];
    let SHARP = 0.75;
    try { const v = +localStorage.getItem('envoi.sharp'); if (SHARPS.includes(v)) SHARP = v; } catch (e) { /* storage blocked: 3/4 */ }
    if (SHARPS.includes(cfg.sharp)) SHARP = cfg.sharp;
    // the frame rate: the screen's own (measured), or a cap of 60, 45 or 30 frames a second for phones that stutter in
    // the busiest moments. Frames are paced to the screen's refreshes, so 45 and 30 stay even on a 90 Hz phone. The
    // choice is kept in this browser; fps counts the fight's frames for the end card
    const PACE = { cap: 0, due: 0, hz: 0, deltas: [], prev: 0, fps: { n: 0, t: 0, secN: 0, secT: 0, low: 0 } };
    // 30 by default (Chris, October 3): steady on any phone, and it suits the retro look
    PACE.cap = 30;
    try { const v = localStorage.getItem('envoi.fps'); if (v !== null) PACE.cap = +v || 0; } catch (e) { /* storage blocked: 30 */ }
    const REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    SCOPE = null; SCOPE = $('stage'); // Coven: see $ above
    const stage = $('stage'), paintCv = $('paint'), paintCtx = paintCv.getContext('2d'), glCanvas = $('gl');
    const paintImg = new Image();
    const PICK = { level: cfg.level || 1, pack: cfg.pack || 0 }; // the fight chosen on the start card (the party page)

    // ---------- the painting's camera, exactly as the battle builds it (in an arena, the arena's locked camera) ----------
    const fullCam = AF ? AF.camera.clone() : new THREE.PerspectiveCamera(FOV, A, DIST * 0.6, DIST * 1.6);
    if (!AF) { fullCam.position.set(0, DIST * Math.sin(PITCH), DIST * Math.cos(PITCH)); fullCam.lookAt(0, 0, 0); }
    fullCam.updateMatrixWorld(); fullCam.updateProjectionMatrix();
    const camera = fullCam.clone();
    const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), hitP = new THREE.Vector3(), tmpV = new THREE.Vector3();
    const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    function rayAt(u, v) { ndc.set(u / IW * 2 - 1, 1 - v / IH * 2); raycaster.setFromCamera(ndc, fullCam); return raycaster.ray; }
    function g(u, v) { rayAt(u, v).intersectPlane(floorPlane, hitP); return { x: hitP.x, z: hitP.z }; }
    function toPx(p) { tmpV.copy(p).project(fullCam); return [(tmpV.x + 1) / 2 * IW, (1 - tmpV.y) / 2 * IH]; }
    function cutout(poly, base) {
      const a = g(base[0][0], base[0][1]), b = g(base[1][0], base[1][1]);
      const dir = new THREE.Vector3(b.x - a.x, 0, b.z - a.z); if (dir.lengthSq() < 1e-8) dir.set(1, 0, 0); dir.normalize();
      const n = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, new THREE.Vector3(a.x, 0, a.z));
      const pos = [];
      for (const p of poly) { const r = rayAt(p[0], p[1]), q = new THREE.Vector3(); if (!r.intersectPlane(plane, q)) r.at(DIST, q); pos.push(q.x, q.y, q.z); }
      const tri = THREE.ShapeUtils.triangulateShape(poly.map((p) => new THREE.Vector2(p[0], -p[1])), []);
      const idx = []; for (const t of tri) idx.push(t[0], t[1], t[2]);
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
      return geo;
    }
    function lampPos(base, at) {
      const b = g(base[0], base[1]);
      const p0 = new THREE.Vector3(b.x, 0, b.z).project(fullCam), p1 = new THREE.Vector3(b.x, 1, b.z).project(fullCam), p2 = new THREE.Vector3(b.x + 1, 0, b.z).project(fullCam);
      const vpm = (p1.y - p0.y) / 2 * IH, hpm = (p2.x - p0.x) / 2 * IW;
      return new THREE.Vector3(b.x + (at[0] - base[0]) / hpm, (base[1] - at[1]) / vpm, b.z);
    }
    function radialTex(inner, mid, outer) {
      const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, inner); gr.addColorStop(0.45, mid); gr.addColorStop(1, outer || 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    }

    // a place on the floor: painting pixels on a flat battle's painting, metres in an arena
    const spot = (p) => (AF ? { x: p[0], z: p[1] } : g(p[0], p[1]));
    // the wraith's route in from the bridge (the first fight), and the Moonwell, where Lunara rises
    const ROUTE = AF ? [] : [[1185, 452], [1120, 520], [1000, 690], [860, 800]].map((p) => g(p[0], p[1]));
    const WELL = AF ? spot(ARENA.summon) : g(...(SC.summon || [712, 725])), LUN = { x: WELL.x, z: WELL.z - 0.9 };
    const SUMMON_FROM = SC.summonFrom || 'the Moonwell';
    // an arena's frame shows the fight bigger than a flat painting does (the camera is near, at eye height): every zoom
    // asked for below is in a flat painting's terms, and is scaled by how much bigger (ZK; 1 on a flat painting), a little
    // wider still, to keep the place in view. And an arena's shot never zooms in more than half as far again as its
    // widest, so the painting behind is never blown up blurred (ZMAX)
    // (A cutscene that ends on its fight's opening frame works that frame out as shotField, shotFit and applyCam below
    // do, with ZK, ZMAX and BELOW: arenaFrame in envoi-final-draft/cutscenes/*/src/player.js. A change to any of them is
    // a change there too, in both, and both modules rebuilt; tools/game-test.mjs's colossus and finale steps compare the
    // two crops once the arenas are on)
    const ZK = AF ? AF.ppm / 54 * 1.2 : 1, ZMAX = 1.5;
    // an arena's fight stands low in its frame (the camera is at eye height), so on a phone a tall menu (Io's seven
    // commands) would hide it: there a shot may slide down past the painting's bottom edge, up to this many of its
    // pixels, and the strip below is the painting's own nearest ground again, mirrored and in shadow (BELOW; 0 when flat)
    const BELOW = AF ? Math.round(IH * 0.14) : 0;

    // ---------- camera director: every shot is a point on the painting plus a zoom ----------
    const view = { w: 1, h: 1, uiH: 0 };
    const cam = { cx: 1185, cy: 430, s: 1.4, tx: 1185, ty: 430, ts: 1.4, k: 3, follow: null, fs: 1.5, lift: 0 };
    const shake = { amp: 0, x: 0, y: 0 };
    let renderer = null, lastTf = '';
    function layoutView() {
      view.w = stage.clientWidth; view.h = stage.clientHeight;
      const ui = $('ui'); view.uiH = ui.hidden ? 0 : ui.offsetHeight + 12;
      stage.style.setProperty('--uih', (ui.hidden ? 0 : ui.offsetHeight + 8) + 'px');
      if (renderer) renderer.setSize(view.w, view.h);
      paintCv.width = Math.round(view.w * DPR); paintCv.height = Math.round(view.h * DPR); lastTf = '';
    }
    function shot(cx, cy, s, k) { DIR.followF = null; cam.follow = null; cam.tx = cx; cam.ty = cy; cam.ts = s; cam.k = k || 3; }
    // a giant foe (the great wraith) is framed by its whole height: close-ups on it aim higher and pull back
    const bigAt = (p) => foes.find((f) => f.pos === p && f.tall > 3);
    function shotAt(p, s, k, lift) {
      if (DIR.free) return DIR.at(p, s, k, lift);
      const big = lift === undefined && bigAt(p);
      if (big) { lift = big.tall * 0.45; s /= 1.7; }
      const q = toPx(tmpV.set(p.x, lift === undefined ? 1.1 : lift, p.z)); shot(q[0], q[1], s / ZK, k);
    }
    function followShot(getPos, s, k) { if (DIR.free) return DIR.follow(getPos, s, k); cam.follow = getPos; cam.fs = s / ZK; cam.k = k || 3; }
    function shotBoth(a, b, zoom, k) {
      if (DIR.free) return DIR.both(a, b, zoom, k);
      if (bigAt(a) || bigAt(b)) { const pts = []; for (const p of [a, b]) { const f = bigAt(p); pts.push({ x: p.x, y: 0, z: p.z }, { x: p.x, y: f ? f.tall : 2.2, z: p.z }); } shotFit(pts, Math.min(1, zoom), k); return; }
      const pa = toPx(tmpV.set(a.x, 1.1, a.z)), pb = toPx(tmpV.set(b.x, 1.1, b.z));
      const needW = Math.abs(pa[0] - pb[0]) + 175 * ZK, needH = 250 * ZK;
      const availH = Math.max(120, view.h - view.uiH - 50);
      const s = Math.min((view.w - 16) / needW, availH / needH) * (zoom || 1);
      shot((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2 - 18, s, k);
    }
    // the wide shot: every point (with a height) in frame, for summons, big attacks and the whole field
    function shotFit(pts, zoom, k) {
      if (DIR.free) return DIR.fit(pts, zoom, k);
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const p of pts) { const q = toPx(tmpV.set(p.x, p.y || 0, p.z)); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
      const availH = Math.max(120, view.h - view.uiH - 40), s = Math.min((view.w - 16) / (x1 - x0 + 120 * ZK), availH / (y1 - y0 + 70 * ZK)) * (zoom || 1);
      // an arena's frame is only so tall: when a giant won't fit above the menus, its head goes out of the top rather
      // than everyone's feet out of the bottom
      let cy = (y0 + y1) / 2;
      if (AF) { const sMin = Math.max(view.w / IW, view.h / IH), sE = Math.min(Math.max(s, sMin), sMin * ZMAX); if ((y1 - y0 + 70 * ZK) * sE > availH) cy = y1 + 20 * ZK - availH / 2 / sE; }
      shot((x0 + x1) / 2, cy, s, k);
    }
    // everyone still standing, heads included
    function shotField(k) {
      if (DIR.free) return DIR.wide(k);
      const pts = [];
      for (const f of standing()) {
        pts.push({ x: f.pos.x, y: 0, z: f.pos.z }, { x: f.pos.x, y: f.tall, z: f.pos.z });
        const w = (f.look && f.look.halfW) || 0; // a sprawling foe (the Bramble Horror's canes) is framed by its width too
        if (w) pts.push({ x: f.pos.x + w, y: 0, z: f.pos.z }, { x: f.pos.x - w, y: 0, z: f.pos.z });
      }
      if (pts.length) shotFit(pts, 1, k || 2);
    }
    // ---------- Moon Faire's camera (Chris, November 16: "the hero party facing the foes and the foes facing the hero's
    // party, and use the camera technique from Moon Faire") ----------
    // As Moon Faire's fight does it (its game/fight/README.md, "The director camera"; read-only): the fight opens on the
    // painting, sharp, from the painter's own camera while the foes rise; then the camera really moves. Its rest is wide and
    // behind the party, round to the audience's side, the party with their backs to us and every foe beyond them; a
    // witch's move is seen over her shoulder at whoever she aims at, or from the side, or close and low in front of her,
    // never the same angle twice running; a move at everyone is seen from above; a won fight ends on the party's bow, seen
    // from the foes' side. Every shot is fitted so that everyone it is about is whole above the menus (Moon Faire's framing
    // guard, in short). Behind a moved camera the painting stands far off, out of focus, as Moon Faire's does: here it is a
    // backdrop in the 3D, where the arena's own sheet over the painting stands, so it keeps its place as the camera moves;
    // a second, mirrored copy stands behind the painter for the shots that look back. Every choreography below still asks
    // for its shots by shotAt, shotBoth, shotFit and shotField: the director turns each into a camera place.
    // fights-polish: the director's framing numbers, in one place. `wide` is the resting shot (everyone, from behind the
    // party, round to the audience's side) and `fit` the wide shot of a summons or a big attack: turn (degrees round from
    // straight behind the party toward the audience), rise (degrees up from level), fov (the lens, degrees top to bottom).
    // `centre`: how many times a wide shot is moved onto the middle of what it frames and fitted again (0: it looks at the
    // middle between the party and the foes, as before). `clearTop`: on a screen that keeps the foes' name box clear, the
    // pixels left under that box. `edge`: how far out to the side a shot may reach, as a share of half the screen's width
    // (0.9 leaves a twentieth of the width at each side). A screen is upright when it is narrower than `upright` times its height (a phone held
    // upright): there the `tall` numbers are used. Before, an upright phone used the laptop's numbers, and a witch stood
    // about 45 to 75 px tall in a thin band across the middle of an 880 px screen; now the shot comes round nearer
    // behind the party and looks down more, so the party stands big near the bottom and the foes beyond them higher up.
    // A laptop and a phone on its side keep the numbers they had
    //
    // fight-camera: (Chris, November 25: "I want it to get close-ups on the person attacking ... the camera zooms in on them,
    // and then the camera backs out"; "based off size we need to maybe work camera angles") everything from `loom` down is
    // this job's. Each line is one thing a person can change:
    // `loom`: a foe taller than `tall` metres, or reaching more than `halfW` metres to each side, is a giant. A shot that is
    //   not about the giant alone frames it as if it were only that big, so its top or its side may leave the picture and
    //   the party is never pulled back into specks to fit it (my call: it looms, cut by the edge, rather than fits).
    //   `wide`: how much of it the resting shot and the other wide shots must hold (more than a close shot does).
    // `giant`: the shots of a fight with a giant in it (not on an upright phone). `wide` and `fit` as above; `centre` as
    //   above; `foot`: the party's feet stand this far down the room above the menus (1: at its very bottom), so no empty
    //   ground lies under them; a close-up on the giant itself is taken from `eye` metres above the ground, looking up,
    //   through a `fov` degree lens, and holds the top `part` of its height.
    // `close`: a close-up on one fighter. It stands `share` of the picture's height tall (a creature under `least` metres is
    //   framed as if it were that tall, so a small one is not blown up to a giant); `fov` its lens; `turns`: the angles
    //   round from straight in front of it (toward the audience; below zero: the far side), the first two taken in turn
    //   and the rest tried when another fighter would stand nearer the camera than the one the shot is on (by more than
    //   `ahead` metres); `rise` degrees up; `profile`: the angles of the side-on one, tried the same way.
    // `over`: over a witch's shoulder at whoever she faces: the camera stands `back` metres behind her (the first of the
    //   two; the second, nearer one when another witch would stand in front of the first) and `aside` to the audience's
    //   side, at `eye` of her height, through a `fov` degree lens, and looks up no more than `pitch` degrees (more, and
    //   she would drop out of the bottom of the picture).
    // `pair`: a witch and a foe who stand more than this many metres apart are seen over her shoulder, not from the side
    //   (from the side, both would be small).
    // `all`: a move landing on several at once: seen from `turn` degrees round and `rise` up, through a `fov` degree lens.
    // `see`: when a blow lands, the camera cuts to whoever it lands on unless the shot already shows them at least this big
    //   (as a share of the picture's height a witch would stand there): `one` for a blow on one, `many` for a blow on several
    //   at once (so a move that hits everyone is seen in a wide shot, and a blow on one is seen close). A giant also
    //   counts as seen when it stands `giant` of the picture's height or more (it need not be nearer than that).
    // `cuts`: how the camera goes from shot to shot. `on`: false and there are no close-ups at all (the camera as it was).
    //   `into`: 'cut' (my call: a close-up begins at once) or 'glide' (it flies there, `glide` fast: bigger is faster).
    //   Why a cut: a fast glide from behind the party to in front of one witch swings the picture through whoever stands
    //   between, and at 30 frames a second it is a smear of five or six pictures. After a cut the camera still moves: it
    //   lands `push` (a share of its distance) short of a close-up and eases in, and `pull` nearer than a wide shot and
    //   backs out (`ease`: how fast; 0 for push and pull: no easing). `swing`: any change of shot that would turn the
    //   camera more than this many degrees is a cut, as before. `hold`: seconds a move's opening close-up is held before
    //   the move's own shot takes over (the move does not wait for it); `hit`: seconds the shot of a blow landing is held.
    // `ground`: the live ground round the fight, for a camera that looks where the painter's never did. `reach`: metres
    //   out from the middle of the fight that it grows; from `fade` of that it pales into the far ground, which is the
    //   colour of the painting's own far ground, so the ground runs on into the painted place; `density`: how thick
    //   against the painter's own ground (1: the same); `height`: how tall against it; `phone`: on a touch screen it
    //   reaches and is as thick as this share of that (a phone draws less). 0 for reach: none.
    // `nums`: damage numbers and words: `gap` pixels kept between two, `edge` pixels kept from the picture's edge.
    const FRAMING = {
      upright: 0.9,
      wide: { turn: 50, rise: 7, fov: 36 }, fit: { turn: 48, rise: 9, fov: 36 }, centre: 0, clearTop: 0, edge: 0.9,
      tall: { wide: { turn: 10, rise: 22, fov: 40 }, fit: { turn: 12, rise: 24, fov: 40 }, centre: 3, clearTop: 8, edge: 0.84 },
      loom: { tall: 3.2, halfW: 2.2, wide: { tall: 5.4, halfW: 2.4 } },
      giant: { wide: { turn: 38, rise: 4, fov: 38 }, fit: { turn: 38, rise: 5, fov: 38 }, centre: 3, foot: 0.96, eye: 1.3, fov: 46, part: 0.82 },
      close: { share: 0.5, least: 1.15, fov: 42, turns: [35, 55, 15, -15], rise: 5, profile: [80, 100, -80], ahead: 0.25 },
      over: { back: [3.4, 2.2], aside: 0.75, eye: 0.75, fov: 40, pitch: 7 },
      pair: 7,
      all: { turn: 28, rise: 8, fov: 32 },
      see: { one: 0.3, many: 0.17, giant: 0.9 },
      cuts: { on: true, into: 'cut', glide: 9, swing: 40, push: 0.1, pull: 0.08, ease: 1.6, hold: 0.9, hit: 0.8 },
      ground: { reach: 44, fade: 0.6, density: 0.5, height: 0.75, phone: 0.75 },
      nums: { gap: 3, edge: 8 },
    };
    const upright = () => view.w < view.h * FRAMING.upright, framing = () => (upright() ? FRAMING.tall : FRAMING);
    // Experiment: (Altars of Thariea's test meadow, the camera pass, Dec 7, 2026. Chris: "the camera angles need to be worked
    // on so that it encompasses the entirety of each move ... the witches should be facing the foes And the camera can look
    // at them as they cast") the staged camera, on when the page asks for it (window.ARENA_CAMERA === 'new'; Coven's own
    // pages never set it, so they keep the camera they had). A move is then seen in two shots and no more:
    //   1. a short look at whoever makes the move, from the other side's place so the face is seen (`look` seconds; a
    //      witch from `eye` degrees below level, so Io's eyes show under her hat's brim);
    //   2. the whole move: who makes it (where she stands and where she started from), everyone it lands on, and the box
    //      round the effect itself, measured as it plays (fxBox, every `scan` seconds) and started from the sizes measured
    //      beforehand (`pre`, metres: what the effect reaches at its biggest, so the shot does not have to back out as it grows).
    //      It is held until the move is over, at least `least` seconds, and only ever backs out (never swings round).
    // The move's own shots (shotAt, shotBoth, shotFit, shotField) are not taken while a move plays, and a blow landing no
    // longer cuts in close. `pad`: metres kept clear round the effect. `back`: the farthest the camera may stand.
    // `pre` (measured in this page by source/tests/camera_test.py and written to source/camera-pre.js by tests/make_pre.py):
    // for each move, how far its effect reaches in eight directions round whoever it lands on (or whoever makes it, when
    // it lands on nobody), along the line from the party to the foes, and how high. One table for an upright phone and
    // one for a wide screen, because some effects (Curtain Call's black moon) stand where the camera looks from.
    // Experiment: (Kore faces her target, Dec 8, 2026) on when the page asks for it (window.ARENA_KORE === 'new'; the arena's ?kore=old
    // and Coven's own pages leave it off): see koreTurn
    const KORE_FACES = window.ARENA_KORE === 'new';
    const STAGED = {
      on: !!AF && window.ARENA_CAMERA === 'new', look: 0.8, least: 0.7, eye: -3, scan: 0.1, pad: 0.25, back: 120, turnHome: true,
      pre: window.ARENA_CAMERA_PRE || {},        // { tall: { move: { r: [8 reaches], h } }, wide: { ... } }: an upright phone's and a wide screen's (the page's camera-pre.js)
    };
    const DIR = (() => {
      const V3 = THREE.Vector3, T = {
        on: !!AF && cfg.director !== false, free: false, pos: new V3(), look: new V3(), fov: 32, to: { pos: new V3(), look: new V3(), fov: 32 }, k: 3, last: '', n: 0, followF: null, cutNext: false,
        subject: null, trackF: null, trackP: null, freezeOn: null, frozen: null, now: 0, // fight-camera: who a close-up is on; the one it keeps pace with; the checks' stop (below); and the director's own clock, in real seconds (a hold is not stretched by a blow's slow motion)
      };
      const tmp = new THREE.PerspectiveCamera(32, 1, 0.1, 400), q = new V3(), u = new V3(), w = new V3();
      const rad = Math.PI / 180, flat = (v) => { v.y = 0; return v.lengthSq() > 1e-9 ? v.normalize() : v.set(1, 0, 0); };
      const center = (list) => { const c = new V3(); let n = 0; for (const f of list) { c.x += f.pos.x; c.z += f.pos.z; n++; } return n ? c.multiplyScalar(1 / n) : c; };
      const party = () => { const l = heroes.filter((h) => !h.out && h.m.root.visible); return l.length ? l : heroes; };
      const enemies = () => { const l = foes.filter((f) => !f.out && f.m.root.visible); return l.length ? l : foes; };
      const who = (p) => heroes.concat(foes).find((f) => f.pos === p) || null;
      const L = FRAMING.loom, G = FRAMING.giant, C = FRAMING.cuts; // fight-camera
      // the way from the party to the foes, and the side the audience (the painter's camera) is on
      function axes() {
        const P = center(party()), Fc = center(enemies()), ax = flat(new V3().subVectors(Fc, P));
        const side = new V3(-ax.z, 0, ax.x); if (side.dot(new V3(fullCam.position.x - P.x, 0, fullCam.position.z - P.z)) < 0) side.negate();
        return { P, F: Fc, ax, side };
      }
      // fight-camera: how far a fighter reaches to each side, and whether it is a giant (FRAMING.loom)
      const halfOf = (f) => (f.look && f.look.halfW) || (f.tall > 3 ? f.tall * 0.35 : 0.45);
      const giant = (f) => !!f && f.side === 'foe' && (f.tall > L.tall || halfOf(f) > L.halfW);
      // a fighter's whole body as points: feet and head, and a wide foe's reach to either side
      // fight-camera: a giant only as far as FRAMING.loom, unless `whole` (was: always whole, so a shot with the Great
      // bramble in it stood so far off that a witch was a twentieth of the picture's height)
      function body(f, out, whole) { // whole: true (all of it), 'wide' (as far as FRAMING.loom.wide) or nothing (as far as FRAMING.loom)
        let r = halfOf(f), top = f.tall * 1.05; if (whole !== true && giant(f)) { const M = whole === 'wide' ? L.wide : L; r = Math.min(r, M.halfW); top = Math.min(top, M.tall); }
        for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) out.push(new V3(f.pos.x + dx, 0, f.pos.z + dz)); out.push(new V3(f.pos.x, top, f.pos.z)); return out;
      }
      const bodies = (list, whole) => { const out = []; for (const f of list) body(f, out, whole); return out; };
      // the usable part of the screen: above the menus. The frame is made taller by the menus' height and its bottom shown,
      // so the middle of what is left above them is the middle of the shot
      // fights-polish: on an upright phone the top is kept clear of the foes' name box too (FRAMING.clearTop): the frame is
      // then made taller by the menus less that box, and shown from that far down (off), so its middle is the middle of
      // the strip between the box and the menus
      // Experiment: (staged camera) the room above the menus is counted from the tallest the menus have been in this fight
      // (view.uiMax: Io's list of seven commands is taller than the "Waiting" box), so a witch choosing a move is not
      // covered to the knees by her own menu and the picture does not shift each time a menu opens. `now`: true for the
      // frame being drawn (it eases to a new height: view.uiEase), nothing for a shot being fitted (the height it will have)
      const usable = (now) => { const ui = Math.max(0, Math.min(view.h * 0.6, STAGED.on ? (now && view.uiEase ? view.uiEase : Math.max(view.uiH || 0, view.uiMax || 0)) : view.uiH || 0)), Fr = framing(), top = Fr.clearTop && view.enemyH ? Math.min(view.h * 0.3, view.enemyH + Fr.clearTop) : 0;
        return { H: view.h + ui - top, ui, off: ui - top, yLim: (view.h - ui - top) / (view.h + ui - top) }; };
      // Experiment: (staged camera) how high in the picture a shot may reach: a little in from the top of the room above the menus, and,
      // while a big move's black bars are up (9% of the screen's height, screen.css), under the top bar with 6 px to spare
      const topLimit = (U) => { let y = U.yLim * 0.9; if (STAGED.on && stage.classList.contains('cine')) y = Math.min(y, 1 - 2 * U.off / U.H - 2 * (0.09 * view.h + 6) / U.H); return y; };
      // the distance along a direction at which every point fits (a little in from the edges)
      function fitDist(dir, look, pts, fov, min) {
        const U = usable(); tmp.fov = fov; tmp.aspect = view.w / Math.max(1, U.H); tmp.updateProjectionMatrix();
        const E = framing().edge; // fights-polish: FRAMING.edge (was 0.9 written here)
        const yTop = topLimit(U); // Experiment: (staged camera) the top of the room, under the black bar when one is up (was U.yLim * 0.9 above as below)
        const ok = (d) => { tmp.position.copy(look).addScaledVector(dir, d); tmp.lookAt(look); tmp.updateMatrixWorld(); for (const p of pts) { q.copy(p).project(tmp); if (q.z > 1 || Math.abs(q.x) > E || q.y > yTop || q.y < -U.yLim * 0.9) return false; } return true; };
        let lo = min || 1.6, hi = 90; if (ok(lo)) return lo;
        for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; }
        return hi;
      }
      // a direction: round from a way along the ground by an angle (toward the audience when positive), raised by another
      function dirOf(base, side, turn, rise) { const d = new V3().copy(base).multiplyScalar(Math.cos(turn * rad)).addScaledVector(side, Math.sin(turn * rad)); flat(d); d.multiplyScalar(Math.cos(rise * rad)); d.y = Math.sin(rise * rad); return d.normalize(); }
      // fights-polish: the name box's height as it is now (its watcher tells only after the next layout, and a frame of
      // another height is a narrower view across: a foe at the side went out of the picture)
      const nameBox = () => { if (FRAMING.tall.clearTop) { const en = $('enemy'); view.enemyH = en && !en.hidden ? en.offsetTop + en.offsetHeight : 0; } };
      // fight-camera: where a shot stands: along `dir` from `look`, as near as holds every point (and no nearer than `min`).
      // (This was the first half of set(): a shot can now be worked out, and looked over, before the camera is sent there)
      function place(dir, look0, pts, fov, min, centre, foot) {
        nameBox();
        const look = look0.clone(); let d = fitDist(dir, look, pts, fov, min);
        // fights-polish: a wide shot may be moved onto the middle of what it frames, across and up and down, and fitted
        // again (FRAMING.centre): so the one farthest out at one side no longer sets how far off the camera stands
        // fight-camera: with `foot`, up and down it is moved until the lowest point stands that far down the room above
        // the menus instead (FRAMING.giant.foot): the party at the bottom, the giant free to rise above them
        for (let i = 0; i < (centre || 0); i++) {
          tmp.position.copy(look).addScaledVector(dir, d); tmp.lookAt(look); tmp.updateMatrixWorld(); tmp.updateProjectionMatrix();
          let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { q.copy(p).project(tmp); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
          const ty = Math.tan(fov / 2 * rad), tx = ty * tmp.aspect, sy = foot ? y0 + usable().yLim * 0.9 * foot : (y0 + y1) / 2;
          look.addScaledVector(u.setFromMatrixColumn(tmp.matrixWorld, 0), (x0 + x1) / 2 * d * tx).addScaledVector(u.setFromMatrixColumn(tmp.matrixWorld, 1), sy * d * ty);
          d = fitDist(dir, look, pts, fov, min);
        }
        return { pos: new V3().copy(look).addScaledVector(dir, d), look, fov };
      }
      // fight-camera: the camera is sent to a shot (the second half of set()). o: { cut: a beat's shot (FRAMING.cuts.into),
      // push: after a cut it lands this share of its distance short and eases in (below zero: nearer, and backs out),
      // subject: who the shot is on, track: a place it keeps pace with }
      function go(kind, c, k, o) {
        o = o || {};
        const dir = new V3().subVectors(c.pos, c.look).normalize();
        // a cut when the camera would swing far; a glide when it is near
        const old = new V3().subVectors(T.to.pos, T.to.look).normalize(), turn = old.angleTo(dir) / rad;
        T.to.pos.copy(c.pos); T.to.look.copy(c.look); T.to.fov = c.fov; T.k = k || 3;
        if (T.cutNext || turn > C.swing || !T.n || (o.cut && C.into === 'cut')) {
          const ease = REDUCED || !T.n || T.cutNext ? 0 : o.push || 0;
          T.pos.copy(c.pos).addScaledVector(dir, c.pos.distanceTo(c.look) * ease); T.look.copy(c.look); T.fov = c.fov; T.cutNext = false;
          if (ease) T.k = C.ease;
        } else if (o.cut) T.k = C.glide;
        T.last = kind; T.n++; T.followF = null; T.subject = o.subject || null;
        T.trackF = o.track || null; T.trackP = o.track ? { x: o.track.x, z: o.track.z } : null;
      }
      function set(kind, dir, look, pts, fov, k, min, centre, o) { go(kind, place(dir, look, pts, fov, min, centre, o && o.foot), k, o); }

      // ---- fight-camera: the kinds of shot, each worked out as a place for the camera (and who it is about) ----
      // close on one: from in front of it, round to the audience's side (a witch from the foes' side, so her face is seen;
      // a foe from the party's side). A giant: from low down, looking up at the top of it. o: { f, turn, lift }
      function closePlan(p, o) {
        o = o || {}; nameBox();
        const f = o.f !== undefined ? o.f : who(p), A = axes(), K = FRAMING.close;
        const face = f && f.side === 'foe' ? A.ax.clone().negate() : A.ax.clone(), turn = o.turn !== undefined ? o.turn : K.turns[T.n % 2];
        let c = null;
        if (f && giant(f)) {
          const top = f.tall * 1.03, low = f.tall * (1 - G.part), look = new V3(f.pos.x, (top + low) / 2, f.pos.z), pts = [new V3(f.pos.x, low, f.pos.z), new V3(f.pos.x, top, f.pos.z)];
          let rise = -10;
          for (let i = 0; i < 3; i++) { c = place(dirOf(face, A.side, turn, rise), look, pts, G.fov, 3); rise = Math.asin(clamp((G.eye - look.y) / c.pos.distanceTo(c.look), -0.9, 0.9)) / rad; }
        } else {
          const eff = Math.max((f ? f.tall : 2) * 1.05, K.least), U = usable(), y = o.lift === undefined ? 1.1 : o.lift;
          const pts = f ? body(f, [], true) : [new V3(p.x, Math.max(0, y - 1), p.z), new V3(p.x, y + 1, p.z)];
          const d = eff * U.H / (2 * Math.tan(K.fov / 2 * rad) * K.share * view.h);
          // Experiment: (staged camera) a witch is looked at from a little below level (STAGED.eye), so her eyes show under her brim; was K.rise for all
          c = place(o.dir ? o.dir : dirOf(face, A.side, turn, STAGED.on && f && f.side === 'hero' ? STAGED.eye : K.rise), new V3(p.x, f ? eff / 2 : y, p.z), pts, K.fov, Math.max(1.6, d)); // (o.dir: a direction given outright, for Kore's casts: see T.beat)
        }
        c.subjects = f ? [f] : []; c.near = f; return c;
      }
      // over the shoulder of the witch in front, at the one beyond her
      function overPlan(front, beyond, back) {
        const A = axes(), K = FRAMING.over, a = new V3(front.pos.x, 0, front.pos.z), b = new V3(beyond.pos.x, 0, beyond.pos.z), line = flat(new V3().subVectors(b, a));
        const sd = new V3(-line.z, 0, line.x); if (sd.dot(A.side) < 0) sd.negate();
        const pos = a.clone().addScaledVector(line, -(back || K.back[0])).addScaledVector(sd, Math.max(K.aside, halfOf(front) * 1.5)); pos.y = front.tall * K.eye;
        const look = b.clone().lerp(a, 0.15), far = Math.hypot(look.x - pos.x, look.z - pos.z);
        look.y = Math.min(beyond.tall * (giant(beyond) ? 0.5 : 0.55), pos.y + Math.tan(K.pitch * rad) * far);
        const dir = new V3().subVectors(pos, look), d0 = dir.length(); dir.normalize();
        const c = place(dir, look, giant(beyond) ? [look] : body(beyond, []), K.fov, d0); c.subjects = [front, beyond]; c.fore = front; return c; // (a giant beyond her is not fitted: it looms)
      }
      // two places: over a shoulder (both whole), from the side, or from low at the side. (T.both's own three, as they were)
      function bothPlan(a, b, fa, fb, kind) {
        const A = axes(), hero = fa && fa.side === 'hero' ? fa : fb && fb.side === 'hero' ? fb : null, other = hero === fa ? fb : fa;
        const pa = new V3(a.x, 0, a.z), pb = new V3(b.x, 0, b.z), line = flat(new V3().subVectors(pb, pa));
        const side = new V3(-line.z, 0, line.x); if (side.dot(A.side) < 0) side.negate();
        const pts = []; for (const f of [fa, fb]) if (f) body(f, pts); if (!fa) pts.push(pa, pa.clone().setY(2)); if (!fb) pts.push(pb, pb.clone().setY(2));
        const mid = new V3().lerpVectors(pa, pb, 0.5); mid.y = 1.1;
        let c;
        if (kind === 'shoulder' && hero && other) {
          const away = flat(new V3().subVectors(hero.pos === a ? pa : pb, hero.pos === a ? pb : pa)), look = new V3().lerpVectors(new V3(hero.pos.x, 0, hero.pos.z), new V3(other.pos.x, 0, other.pos.z), 0.62); look.y = 1.15;
          c = place(dirOf(away, side, upright() ? (T.n % 2 ? 14 : -14) : 24, giant(other) ? 6 : 12), look, pts, 30, 2.2); // fight-camera: lower behind her when she faces a giant (was 12 always)
        } else if (kind === 'low') c = place(dirOf(side, line, 18, 3), mid, pts, 30, 2.2);
        else c = place(dirOf(side, line, -6, 9), mid, pts, 30, 2.2);
        c.subjects = [fa, fb].filter(Boolean); return c;
      }
      // several at once: their faces from the other side; or from the audience's side; or from behind and above them
      function allPlan(ts, variant) {
        const A = axes(), K = FRAMING.all, base = ts[0].side === 'hero' ? A.ax.clone() : A.ax.clone().negate();
        const dir = variant === 'flank' ? dirOf(A.side, base, 14, K.rise) : variant === 'behind' ? dirOf(base.clone().negate(), A.side, 42, 14) : dirOf(base, A.side, K.turn, K.rise);
        const look = center(ts); look.y = clamp(Math.max.apply(null, ts.map((f) => Math.min(f.tall, L.tall))) * 0.5, 0.6, 1.6);
        const c = place(dir, look, bodies(ts), K.fov, 2.6, 2); c.subjects = ts.slice(); return c;
      }
      // would the camera stand inside someone, or someone stand between it and what it looks at? (never the ones the shot is about)
      // (and, for a shot over a shoulder, nobody else nearer the camera than the witch in front, inside the picture)
      function blocked(c, subjects) {
        for (const g of heroes.concat(foes)) {
          if (!g.m.root.visible || g.out || (subjects && subjects.includes(g))) continue;
          const bulk = Math.max(halfOf(g), g.tall * 0.3); // (a broad creature with no stated reach, such as the Rotwarden, is as broad as three tenths of its height)
          if (Math.hypot(c.pos.x - g.pos.x, c.pos.z - g.pos.z) < Math.min(bulk, 3) + (giant(g) ? 0.35 : 0.2) && c.pos.y < g.tall + 0.3) return true;
          const lx = c.look.x - c.pos.x, lz = c.look.z - c.pos.z, L2 = lx * lx + lz * lz; if (L2 < 1e-6) continue;
          const gx = g.pos.x - c.pos.x, gz = g.pos.z - c.pos.z, gd = Math.hypot(gx, gz), inView = (gx * lx + gz * lz) / (gd * Math.sqrt(L2));
          // nor right beside the camera and in its view: it would fill a side of the picture, out of focus
          if (gd < 2.4 + bulk && inView > 0.45 && c.pos.y < g.tall + 0.5) return true;
          if (c.fore && gd < Math.hypot(c.fore.pos.x - c.pos.x, c.fore.pos.z - c.pos.z) + 0.4 && inView > 0.72) return true;
          // (and, for a close-up, nobody in the picture standing nearer the camera than the one it is on: she would be the bigger)
          if (c.near && gd < Math.hypot(c.near.pos.x - c.pos.x, c.near.pos.z - c.pos.z) - FRAMING.close.ahead && inView > 0.8) return true;
          const t = ((g.pos.x - c.pos.x) * lx + (g.pos.z - c.pos.z) * lz) / L2; if (t < 0.05 || t > 0.9) continue;
          if (Math.hypot(c.pos.x + lx * t - g.pos.x, c.pos.z + lz * t - g.pos.z) < Math.min(halfOf(g), 1.2) * 0.9 + 0.1 && c.pos.y + (c.look.y - c.pos.y) * t < g.tall + 0.1) return true;
        }
        return false;
      }
      // does the shot the camera is going to already show this fighter, big enough? (FRAMING.see)
      function shown(f, many) {
        const U = usable(); tmp.fov = T.to.fov; tmp.aspect = view.w / Math.max(1, U.H); tmp.updateProjectionMatrix(); tmp.position.copy(T.to.pos); tmp.lookAt(T.to.look); tmp.updateMatrixWorld();
        const h = Math.min(f.tall, L.tall);
        q.set(f.pos.x, h / 2, f.pos.z).project(tmp); if (q.z > 1 || Math.abs(q.x) > 0.86 || q.y < -U.yLim || q.y > 0.92) return false;
        const y0 = q.set(f.pos.x, 0, f.pos.z).project(tmp).y, y1 = q.set(f.pos.x, 1, f.pos.z).project(tmp).y, ppm = Math.abs(y1 - y0) * U.H / 2;
        return ppm * 1.7 >= (many ? FRAMING.see.many : FRAMING.see.one) * view.h || (giant(f) && ppm * f.tall >= FRAMING.see.giant * view.h);
      }

      // ---- fight-camera: a move's beat: close on whoever begins it, then the blow landing, then back out ----
      // (playLog tells the director when a move begins and ends, and apply() tells it of every blow.) While a beat's
      // close-up or its blow is held, a shot the move's own choreography asks for waits its turn (B.pending) and is taken
      // when the hold is over: the move itself never waits for the camera
      const B = { on: false, n: 0, phase: '', actor: null, targets: [], seen: [], blows: [], pending: null, ended: false, until: 0, hitUntil: 0, act: '', hit: '', lastAct: '', lastHit: '', mem: {}, subjects: [] };
      const held = () => B.on && ((B.phase === 'act' && T.now < B.until) || (B.phase === 'hit' && T.now < B.hitUntil));
      // (for the checks, which cannot see motion: T.freezeOn = ['act', 'hit', 'out', 'rest'] stops the battle's clock the moment
      // a beat comes to one of these, and T.frozen says which; the check takes its picture and sets the clock going again)
      const mark = (p) => { if (T.freezeOn && T.freezeOn.includes(p)) { clock.turbo = 0; T.frozen = { n: B.n, phase: p, t: +clock.t.toFixed(2) }; } };
      const phase = (p) => { if (B.phase !== p) { B.phase = p; mark(p); } };
      const flush = () => { const f = B.pending; B.pending = null; if (f) f(); return !!f; };
      // Experiment: (staged camera) while a move plays, the shots its own choreography asks for are not taken (the staged
      // camera holds the whole move); one asked for after the move has ended waits until its shot has had its time
      const later = (fn) => function () { const a = arguments;
        if (STAGED.on && B.on) { if (B.ended) B.pending = () => fn.apply(null, a); return undefined; }
        if (held()) { B.pending = () => fn.apply(null, a); return undefined; } return fn.apply(null, a); };
      // Experiment: (staged camera) the shot that holds a whole move. X.box: the box round its effect so far (fxBox)
      const X = { cells: new Map(), ambient: new Set(), since: 0, scanAt: 0, id: '', shots: [], cur: null };
      const logShot = (kind) => { if (X.cur) X.cur.end = T.now; X.cur = { kind, move: X.id, start: T.now, end: 0 }; X.shots.push(X.cur); if (X.shots.length > 400) X.shots.shift(); };
      // a foe with no stated reach is as broad as three tenths of its height (as `blocked` counts it)
      const wideBody = (f, out) => { body(f, out, f.side === 'hero' ? true : undefined); if (f.side === 'foe') { const r = Math.min(Math.max(halfOf(f), f.tall * 0.3), L.wide.halfW); for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) out.push(new V3(f.pos.x + dx, 0, f.pos.z + dz), new V3(f.pos.x + dx, Math.min(f.tall, L.wide.tall) * 0.8, f.pos.z + dz)); } return out; };
      // where a move's measured size is counted from: whoever it lands on (the middle of them), or else whoever makes it (where she started)
      function anchorOf() { const a = B.actor, ts = B.targets.filter((f) => f.m.root.visible); if (ts.length) return center(ts); if (a && a.home) return new V3(a.home.x, 0, a.home.z); return center(party().concat(enemies())); }
      function stagedPts() {
        const out = [], a = B.actor;
        for (const h of party()) wideBody(h, out);               // both witches, always: the steady battle view
        if (a && a.pos) { wideBody(a, out); if (a.home) { out.push(new V3(a.home.x, 0, a.home.z), new V3(a.home.x, Math.min(a.tall, L.tall) * 1.05, a.home.z)); } }
        for (const f of B.targets) if (f.m.root.visible) wideBody(f, out);
        // the effect at its biggest, as measured beforehand (STAGED.pre): eight reaches round the anchor, along the fight's own axes, and a height
        const pre = (STAGED.pre[upright() ? 'tall' : 'wide'] || {})[X.id];
        if (pre) { const A = axes(), c = anchorOf(), toP = new V3(A.P.x - c.x, 0, A.P.z - c.z), dP = toP.length(); if (dP > 0.01) toP.multiplyScalar(1 / dP);
          for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2, ux = A.ax.x * Math.cos(an) + A.side.x * Math.sin(an), uz = A.ax.z * Math.cos(an) + A.side.z * Math.sin(an), along = ux * toP.x + uz * toP.z;
            // (toward the party it reaches no farther than the party stands, and a step more: it was measured in a fight where they may have stood farther off)
            let r = pre.r[i] || 0; if (dP > 0.01 && along > 0.3 && r * along > dP + 1.5) r = (dP + 1.5) / along; const x = c.x + ux * r, z = c.z + uz * r; out.push(new V3(x, 0, z)); if (pre.h) out.push(new V3(x, pre.h, z)); } }
        for (const p of X.cells.values()) out.push(p);          // the effect itself, as measured so far (one point kept for each half-metre of space it has reached)
        return out;
      }
      // for the checks: this move's effect as measured (X.cells), in the form STAGED.pre keeps
      T.stagedCloud = () => { const A = axes(), c = anchorOf(), r = [0, 0, 0, 0, 0, 0, 0, 0]; let h = 0;
        // (what is within arm's reach of a witch is left out: both witches are always in the shot, and how far off they stand is not the effect's size)
        const near = (p) => p.y < 2.6 && party().some((f) => Math.hypot(p.x - f.pos.x, p.z - f.pos.z) < 1.6 || Math.hypot(p.x - f.home.x, p.z - f.home.z) < 1.6);
        for (const p of X.cells.values()) { if (near(p)) continue; const dx = p.x - c.x, dz = p.z - c.z, al = dx * A.ax.x + dz * A.ax.z, sd = dx * A.side.x + dz * A.side.z, d = Math.hypot(al, sd); h = Math.max(h, p.y); if (d < 0.05) continue;
          const i0 = ((Math.round(Math.atan2(sd, al) / (Math.PI / 4)) % 8) + 8) % 8; r[i0] = Math.max(r[i0], d / Math.cos(Math.PI / 8)); }
        return { id: X.id, shape: upright() ? 'tall' : 'wide', n: X.cells.size, r: r.map((v) => +v.toFixed(1)), h: +h.toFixed(1) }; };
      const fitsNow = (pts) => { const U = usable(), E = framing().edge; tmp.fov = T.to.fov; tmp.aspect = view.w / Math.max(1, U.H); tmp.updateProjectionMatrix(); tmp.position.copy(T.to.pos); tmp.lookAt(T.to.look); tmp.updateMatrixWorld();
        const yTop = topLimit(U); for (const p of pts) { q.copy(p).project(tmp); if (q.z > 1 || Math.abs(q.x) > E + 0.005 || q.y > yTop + 0.005 || q.y < -U.yLim * 0.9 - 0.005) return false; } return true; };
      function stagedShot(k) {
        const A = axes(), Fr = framing(), S = Fr.fit, pts = stagedPts(), c = new V3(); for (const p of pts) c.add(p); c.multiplyScalar(1 / Math.max(1, pts.length)); c.y = 1.0;
        const pl = place(dirOf(A.ax.clone().negate(), A.side, S.turn, S.rise), c, pts, S.fov, undefined, 3);
        // (from the look at the caster it is always a cut, never a glide: a glide would show the effect cut off on its way out)
        const first = !X.cur || X.cur.kind !== 'whole'; if (first) T.cutNext = true;
        go('whole', pl, k || 2.6, {}); if (first) { X.since = T.now; logShot('whole'); }
      }
      function scanFx() {
        if (T.now < X.scanAt) return false; X.scanAt = T.now + STAGED.scan;
        let grew = false;
        fxBox(false, (x, y, z) => { const k = Math.round(x * 2) + ',' + Math.round(y * 2) + ',' + Math.round(z * 2); if (!X.cells.has(k) && X.cells.size < 1500) { X.cells.set(k, new V3(x, y, z)); grew = true; } }, { skip: X.ambient, roots: !X.strike });
        return grew;
      }
      function stagedStep() {
        const grew = scanFx();
        if (B.blows.length) { for (const f of B.blows) if (!B.seen.includes(f)) B.seen.push(f); B.blows.length = 0; if (B.phase === 'work') phase('hit'); else mark('hit'); }
        if (B.phase === 'act') { if (T.now >= B.until) { if (B.ended) { finishStaged(); return; } phase('work'); stagedShot(); } return; }
        if (grew && !fitsNow(stagedPts())) stagedShot(7);          // the effect has outgrown the shot: it backs out, briskly
        if (B.ended && T.now >= X.since + STAGED.least) finishStaged();
      }
      function finishStaged() { B.on = false; phase('out'); if (X.cur) X.cur.end = T.now; X.cur = null; if (!flush()) wide_(2.2); logShot('rest'); }
      T.staged = () => ({ on: STAGED.on, id: X.id, phase: B.phase, cells: X.cells.size, shots: X.shots.map((x) => ({ kind: x.kind, move: x.move, sec: +((x.end || T.now) - x.start).toFixed(2), open: !x.end })), pts: B.on ? stagedPts().map((p) => p.toArray()) : [] });
      function actPlan(kind, actor, other) {
        if (kind === 'shoulder' || kind === 'victim') { const a = kind === 'shoulder' ? actor : other, b = kind === 'shoulder' ? other : actor; let c = null; for (const back of FRAMING.over.back) { c = overPlan(a, b, back); if (!blocked(c, c.subjects)) break; } return c; }
        return closeOn(actor, kind === 'profile');
      }
      // close on one, from the first of its angles that leaves it the nearest to the camera (the first two angles in turn)
      function closeOn(f, profile) {
        const K = FRAMING.close; let turns = profile ? K.profile : K.turns; if (!profile && T.n % 2) turns = [turns[1], turns[0]].concat(turns.slice(2));
        let c = null; for (const turn of turns) { c = closePlan(f.pos, { f, turn }); if (!blocked(c, c.subjects)) break; }
        return c;
      }
      // a move begins: which close-up? By who acts (a witch is seen from the foes' side, a foe from the party's), what kind
      // of move it is (at one of the other side: over a shoulder too; at her own side, herself or everyone: on her alone)
      // and how big the other is (a witch at a giant: over her shoulder first, so it looms over her; a giant at a witch:
      // over the witch's shoulder first). Each list is gone through in turn, never the kind the last close-up was, and
      // never one where somebody stands in the way
      T.beat = (actor, o) => {
        o = o || {};
        X.id = o.id || ''; X.t0 = clock.t; // Experiment: which move this is and when it began (for the checks: DIR.info)
        // Experiment: (staged camera) the look at whoever makes the move, then the whole move (stagedStep, each frame)
        if (STAGED.on) {
          if (!T.free) return;
          if (B.on) { B.on = false; B.pending = null; }
          const ts0 = (o.targets || []).filter((f) => f && f !== actor && f.pos);
          Object.assign(B, { on: true, n: B.n + 1, phase: '', actor: actor || null, targets: ts0, seen: [], pending: null, ended: false, until: T.now + STAGED.look, hitUntil: 0, act: '', hit: '', subjects: [] }); B.blows.length = 0;
          // what is on the field already (a standing shield, a Trance's glow, a summoned friend waiting) is not this move's effect; a summoned friend's own blow counts her in
          X.cells.clear(); X.scanAt = 0; X.ambient.clear(); X.strike = /^strike-/.test(X.id); if (!X.strike) fxBox(false, null, { seen: X.ambient, roots: true }); if (X.cur) X.cur.end = T.now; X.cur = null;
          let c = null;
          // Kore casts with her left side to her target (her own model's way: jester_kit.js), so from straight in front of the
          // party the look would show the side of her head. For her casts the look is taken from between where she will face
          // and where her target stands: her face three-quarters on, her casting arm toward the foe
          if (actor && actor.key === 'jester' && actor.m.root.visible && !o.noLook && /^(rebuke|jab|hheal|seal|curtain)$/.test(X.id)) {
            const tg = ts0.find((f) => f.side === 'foe') || enemies()[0];
            // Experiment: (Kore faces her target, Dec 8, 2026) her body now faces the foe she casts at (or the middle of the foes), so she is
            // looked at as Io is: from the foes' side, a little below eye height, 35 degrees round to the side the fight is watched
            // from. It is measured from her own line to her target, so her face is three-quarters on wherever her target stands.
            // (The old side-on casting, ?kore=old, keeps the camera pass's look: from between where she faces and her target)
            if (tg && KORE_FACES) { const one = ts0.find((f) => f.side === 'foe'), at = one ? one.pos : center(enemies()), to = flat(new V3(at.x - actor.pos.x, 0, at.z - actor.pos.z)); c = closePlan(actor.pos, { f: actor, dir: dirOf(to, axes().side, 35, STAGED.eye) }); if (blocked(c, c.subjects)) c = null; }
            else if (tg) { const to = flat(new V3(tg.pos.x - actor.pos.x, 0, tg.pos.z - actor.pos.z)), front = new V3(-to.z, 0, to.x); c = closePlan(actor.pos, { f: actor, dir: dirOf(front, to, 38, STAGED.eye) }); if (blocked(c, c.subjects)) c = null; }
          }
          if (!c && actor && actor.m && actor.m.root.visible && !o.noLook) { c = closeOn(actor, false); if (blocked(c, c.subjects)) { c = closeOn(actor, true); if (blocked(c, c.subjects)) c = null; } }
          if (c) { go('look', c, 3, { cut: true, push: C.push, subject: actor, track: actor.pos }); B.act = 'look'; B.subjects = c.subjects; logShot('look'); phase('act'); }
          else { phase('work'); stagedShot(); }
          return;
        }
        if (!T.free || !C.on || !actor || !actor.m.root.visible) return;
        const ts = (o.targets || []).filter((f) => f && f !== actor && f.pos), one = ts.length === 1 ? ts[0] : null, other = one && one.side !== actor.side ? one : null;
        Object.assign(B, { on: true, n: B.n + 1, phase: '', actor, targets: ts, seen: [], pending: null, ended: false, until: T.now + C.hold, hitUntil: 0, act: '', hit: '', subjects: [] }); B.blows.length = 0;
        let kinds = upright() ? ['front', 'profile']
          : actor.side === 'hero' ? (other ? (giant(other) ? ['shoulder', 'front', 'profile'] : ['front', 'shoulder', 'profile']) : ['front', 'profile'])
            : other ? (giant(actor) ? ['victim', 'front'] : ['front', 'victim', 'profile']) : ['front', 'profile'];
        const key = actor.side + kinds.join(), i = kinds.indexOf(B.mem[key]); if (i >= 0) kinds = kinds.slice(i + 1).concat(kinds.slice(0, i + 1));
        if (kinds.length > 1 && kinds[0] === B.lastAct) kinds.push(kinds.shift());
        for (const kind of kinds) {
          const c = actPlan(kind, actor, other); if (blocked(c, c.subjects)) continue;
          go(kind, c, 3, { cut: true, push: C.push, subject: actor, track: kind === 'victim' ? null : actor.pos });
          B.act = B.lastAct = B.mem[key] = kind; B.subjects = c.subjects; phase('act'); return;
        }
        phase('work'); // nowhere clear to stand: the move's own shots, as before
      };
      T.endBeat = () => { if (!B.on) return; B.ended = true; if (STAGED.on) return; /* Experiment: (staged camera) stagedStep ends it, once the shot has had its time */ if (!held()) { B.on = false; B.pending = null; } };
      T.blow = (f) => { if (B.on && !B.ended && T.free && f && f.pos && f.m && f.m.root.visible) B.blows.push(f); };
      // a blow has landed (or several at once): is whoever it landed on in the shot, big enough to see? If not, cut to
      // them: one from close (or, when the two are at grips, both from the side); several from where they are all seen
      function hitShot() {
        const ts = B.seen.filter((f) => f.m.root.visible && !f.inside); if (!ts.length) return;
        B.hitUntil = T.now + C.hit;
        let c = null, kind = '';
        // a move with its own film (the black bars are on: a summons, a Trance, a finishing blow) keeps its own shots
        if (!stage.classList.contains('cine') && !ts.every((f) => shown(f, ts.length > 1))) {
          if (ts.length > 1) { for (const v of ['faces', 'flank', 'behind']) { c = allPlan(ts, v); if (!blocked(c, c.subjects)) break; } kind = 'all'; }
          else {
            const t = ts[0], a = B.actor, reach = (f) => (f.look && f.look.reach) || 0;
            const near = a && a !== t && a.m.root.visible && Math.hypot(a.pos.x - t.pos.x, a.pos.z - t.pos.z) < 3 + reach(a) + reach(t);
            const kinds = !near || upright() ? ['target'] : B.lastHit === 'clash' ? ['target', 'clash'] : ['clash', 'target'];
            for (const k2 of kinds) {
              const cc = k2 === 'clash' ? bothPlan(a.pos, t.pos, a, t, B.n % 2 ? 'side' : 'low') : closeOn(t, false);
              if (!blocked(cc, cc.subjects)) { c = cc; kind = k2; break; }
            }
            if (!c) { c = closeOn(t, true); kind = 'target'; if (blocked(c, c.subjects)) c = null; }
          }
        }
        if (c) { go(kind, c, 3, { cut: true, push: C.push * 0.6, subject: c.subjects.length === 1 ? c.subjects[0] : null }); B.hit = B.lastHit = kind; B.subjects = c.subjects; }
        if (B.phase !== 'hit') phase('hit'); else mark('hit');
      }
      function beatStep() {
        if (B.blows.length) { for (const f of B.blows) if (!B.seen.includes(f)) B.seen.push(f); B.blows.length = 0; hitShot(); }
        if (B.phase === 'act' && (T.now >= B.until || blocked({ pos: T.to.pos, look: T.to.look }, B.subjects))) { phase('work'); flush(); }
        // the blow has been seen: the move's own next shot if it asked for one, else the camera backs out to the resting shot
        // while the move finishes (a move with its own film keeps its shot)
        else if (B.phase === 'hit' && T.now >= B.hitUntil) { phase('out'); if (!flush() && !stage.classList.contains('cine')) wide_(2.2); }
        if (B.ended && !held()) { B.on = false; B.pending = null; }
      }

      // ---- the shots the choreography asks for (shotField, shotFit, shotBoth, shotAt, followShot) ----
      // fights-polish: their angles and lens are FRAMING's (wide: was 50, 7 and 36; fit: 48, 9 and 36, as a laptop's still are)
      // fight-camera: with a giant among the foes (and not on an upright phone) the resting shot is FRAMING.giant's: the party
      // whole and at the bottom of the picture, the giant as far as FRAMING.loom.wide; and a cut to it backs out (FRAMING.cuts.pull).
      // (An upright phone keeps its own angles, and holds a giant only as far as FRAMING.loom: it has little room across)
      const bigFight = () => !upright() && enemies().some(giant);
      const wide_ = (k) => { const A = axes(), all = party().concat(enemies()), Fr = framing(), big = bigFight(), S = big ? G.wide : Fr.wide; const look = new V3().lerpVectors(A.P, A.F, 0.5); look.y = 1.4;
        set('wide', dirOf(A.ax.clone().negate(), A.side, S.turn, S.rise), look, bodies(all, upright() ? undefined : 'wide'), S.fov, k, undefined, big ? G.centre : Fr.centre, { foot: big ? G.foot : 0, push: -C.pull }); mark('rest'); };
      // fight-camera: a point the choreography gives at a giant foe's place counts only as high as FRAMING.loom.wide.tall
      const fit_ = (pts, zoom, k) => { const A = axes(), c = new V3(), Fr = framing(), big = bigFight(), S = big ? G.fit : Fr.fit; for (const p of pts) c.add(new V3(p.x, 0, p.z)); c.multiplyScalar(1 / Math.max(1, pts.length)); c.y = 1.0;
        const P = pts.map((p) => { const g = foes.find((f) => giant(f) && Math.hypot(f.pos.x - p.x, f.pos.z - p.z) < 0.6); return new V3(p.x, g ? Math.min(p.y || 0, L.wide.tall) : p.y || 0, p.z); });
        set('fit', dirOf(A.ax.clone().negate(), A.side, S.turn, S.rise), c, P.concat(bodies(party())), S.fov, k, undefined, big ? G.centre : Fr.centre, { foot: big ? G.foot : 0 }); };
      // two places: a witch at a foe (over her shoulder, or from the side), a foe at a witch, a witch at a friend
      const angles = ['shoulder', 'side', 'low'];
      const both_ = (a, b, zoom, k) => {
        const fa = who(a), fb = who(b), hero = fa && fa.side === 'hero' ? fa : fb && fb.side === 'hero' ? fb : null, other = hero === fa ? fb : fa;
        let kind = angles[T.n % angles.length]; if (kind === T.last) kind = angles[(T.n + 1) % angles.length];
        // a phone held upright has no room across: two who are apart are seen one behind the other, over a shoulder
        if (upright() && hero && other) kind = 'shoulder'; // fights-polish: FRAMING.upright (was 0.9 written here)
        if (kind === 'shoulder' && !(hero && other)) kind = 'side';
        // fight-camera: the same one twice (a foe that strikes itself): close on it. And two far apart (an arrow, a spell, a
        // giant's long arm): over the witch's shoulder, where both stay big (FRAMING.pair)
        if (fa && fa === fb) return at_(a, 1, k);
        if (hero && other && !upright() && Math.hypot(a.x - b.x, a.z - b.z) > FRAMING.pair) kind = 'shoulder';
        const c = bothPlan(a, b, fa, fb, kind); go(kind, c, k, { subject: null });
      };
      // one place, close: low in front of whoever stands there, on the audience's side
      // fight-camera: as big as FRAMING.close.share says (was: as near as held the whole body, never nearer than 2 m)
      const at_ = (p, s, k, lift) => { const c = closePlan(p, { lift }); go('close', c, k, { subject: c.subjects[0] || null }); };
      T.wide = later(wide_); T.fit = later(fit_); T.both = later(both_); T.at = later(at_);
      // (fight-camera: a place followed high up, such as the great bramble's flower, is looked at where it is: was at 1.1 m)
      T.follow = later((getPos, s, k) => { const p = getPos(); at_(p, s, k, p.y > 2.4 ? p.y : undefined); T.followF = getPos; });
      // the bow: from the foes' side, looking back at the party
      T.bow = () => { B.on = false; B.pending = null; if (X.cur) { X.cur.end = T.now; X.cur = null; } const A = axes(), look = A.P.clone(); look.y = 1.0; set('bow', dirOf(A.ax, A.side, 20, 8), look, bodies(party()), 30, 1.6, 3); return T.to.pos; };
      T.bowYaw = (h) => Math.atan2(T.to.pos.x - h.pos.x, T.to.pos.z - h.pos.z);
      // fight-camera, for the checks: where the beat stands; and any named shot, taken at once (for stills): 'rest', 'fit',
      // 'front', 'profile', 'shoulder', 'victim', 'target', 'clash', 'all'. a and b: the fighter it is on and the other one
      T.info = () => ({ id: X.id, t0: X.t0 || 0, n: B.n, on: B.on, phase: B.phase, act: B.act, hit: B.hit, actor: B.actor ? B.actor.key : null, targets: B.targets.map((f) => f.key), ended: B.ended, last: T.last, subject: T.subject ? T.subject.key : null });
      T.test = (kind, a, b) => {
        B.on = false; B.pending = null; T.cutNext = true; let c = null;
        if (kind === 'rest') { wide_(2); return { kind, blocked: false }; }
        if (kind === 'fit') { fit_(bodies(enemies()), 1, 2); return { kind, blocked: false }; }
        if (kind === 'front' || kind === 'profile' || kind === 'target') c = closeOn(a, kind === 'profile');
        else if (kind === 'shoulder' || kind === 'victim') c = actPlan(kind, a, b);
        else if (kind === 'clash') c = bothPlan(a.pos, b.pos, a, b, 'side'); else if (kind === 'clash-low') c = bothPlan(a.pos, b.pos, a, b, 'low');
        else if (kind === 'all') { const ts = a.side === 'hero' ? party() : enemies(); for (const v of ['faces', 'flank', 'behind']) { c = allPlan(ts, v); c.variant = v; if (!blocked(c, c.subjects)) break; } }
        if (!c) return null;
        go(kind, c, 3, { subject: a }); return { kind, blocked: blocked(c, c.subjects), variant: c.variant || '', d: +c.pos.distanceTo(c.look).toFixed(2), pos: c.pos.toArray().map((v) => +v.toFixed(2)) };
      };
      // ---- each frame: glide toward the shot, then stand the camera there ----
      let back = null, mirror = null, ring = null, sky = null, FRAMERS = null;
      const REACH = FRAMING.ground.reach * (coarse ? FRAMING.ground.phone : 1); // fight-camera: how far the live ground grows on this screen
      // the tree that frames the painter's shot stands at the frame's edge, right where a moved camera looks: it steps out
      function framers() {
        if (FRAMERS) return FRAMERS; FRAMERS = [];
        const TR = AF && AF.place && AF.place.tree; if (!TR) return FRAMERS;
        const at = g(TR.u * IW, TR.v * IH);
        for (const o of AF.root.children) { if (!o.isMesh || !o.material || o.material.type !== 'MeshLambertMaterial' || !o.geometry) continue; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const c = o.geometry.boundingSphere.center; if (Math.hypot(c.x - at.x, c.z - at.z) < 7) FRAMERS.push(o); }
        return FRAMERS;
      }
      // the arena's sheet over the painting shows only what changes, through the 3D's see-through: it is set aside while the
      // camera moves (the painting it changes is not drawn then)
      let SHEET = null;
      function backdrop() {
        if (back || !AF || !paintImg.complete || !paintImg.naturalWidth) return;
        SHEET = AF.root.children.find((o) => o.isMesh && o.renderOrder === -100); if (!SHEET) return;
        // a small copy, softened (out of focus), its sides and top and bottom met again in a mirror, as Moon Faire's is
        const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
        const x = c.getContext('2d'); x.filter = 'blur(3px)'; x.drawImage(paintImg, 0, 0, c.width, c.height);
        const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;       // its colours as they are, as the painting is drawn below the 3D
        // the painting all the way round: a ring far off, the painting where the painter sees it, met again mirrored on
        // either side and behind, so a camera turned any way sees the place out of focus behind the fight
        const R = 700, vf = fullCam.fov * rad, hf = 2 * Math.atan(Math.tan(vf / 2) * fullCam.aspect), cp = fullCam.position;
        const fwd = new V3(0, 0, -1).applyQuaternion(fullCam.quaternion), yawF = Math.atan2(fwd.x, -fwd.z), pitF = Math.asin(Math.max(-1, Math.min(1, fwd.y)));
        const geo = new THREE.CylinderGeometry(R, R, 2 * R * Math.tan(vf / 2) * 2.2, 128, 1, true), P = geo.attributes.position, UV = geo.attributes.uv;
        for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); let th = Math.atan2(x, -z) - yawF; th = Math.atan2(Math.sin(th), Math.cos(th));
          UV.setXY(i, 0.5 + th / hf, 0.5 + (Math.atan2(y, R) - pitF) / vf); }
        UV.needsUpdate = true;
        back = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(0.86, 0.86, 0.9), depthWrite: false, fog: false, side: THREE.DoubleSide }));
        back.position.set(cp.x, cp.y, cp.z); back.renderOrder = -200; back.frustumCulled = false; scene.add(back);
        // and the ground beyond the live ground, in the painting's own ground colour, so its edge doesn't show
        const gs = document.createElement('canvas'); gs.width = gs.height = 1; const gx = gs.getContext('2d'); gx.drawImage(paintImg, paintImg.naturalWidth * 0.2, paintImg.naturalHeight * 0.8, paintImg.naturalWidth * 0.6, paintImg.naturalHeight * 0.2, 0, 0, 1, 1);
        let gc = [40, 36, 50]; try { gc = Array.from(gx.getImageData(0, 0, 1, 1).data).slice(0, 3); } catch (e) { /* a painting from elsewhere */ }
        // fight-camera: that ground was one dark colour out to the horizon, under the haze: a dark band lay between the live
        // ground and the painting. Now it is dark only under the live ground (between its tufts, as before); from
        // FRAMING.ground.fade of the live ground's reach outward it pales into the colour of the painting's own far ground
        // (where its clearing begins), and the live ground's rim pales into the same, so the ground runs on into the painting
        const near = new THREE.Color(gc[0] / 255 * 0.55, gc[1] / 255 * 0.55, gc[2] / 255 * 0.6), GLs = (AF.place && AF.place.ground) || [[0, 0.65]], gl = GLs.reduce((a, p2) => a + p2[1], 0) / GLs.length;
        gx.clearRect(0, 0, 1, 1); gx.drawImage(paintImg, paintImg.naturalWidth * 0.05, paintImg.naturalHeight * (gl - 0.035), paintImg.naturalWidth * 0.9, paintImg.naturalHeight * 0.05, 0, 0, 1, 1);
        let fc = gc; try { fc = Array.from(gx.getImageData(0, 0, 1, 1).data).slice(0, 3); } catch (e) { /* a painting from elsewhere */ }
        const far = new THREE.Color(fc[0] / 255 * 0.86, fc[1] / 255 * 0.86, fc[2] / 255 * 0.9), css = (c3) => 'rgb(' + [c3.r, c3.g, c3.b].map((v) => Math.round(clamp(v, 0, 1) * 255)).join(',') + ')';
        const CLR = window.makeArenaField.view(AF.place || {}).clear, DR = 600, gcv = document.createElement('canvas'); gcv.width = gcv.height = 1024;
        const g2 = gcv.getContext('2d'), rg = g2.createRadialGradient(512, 512, 0, 512, 512, 512), r0 = REACH * FRAMING.ground.fade / DR, r1 = REACH / DR;
        rg.addColorStop(0, css(near)); rg.addColorStop(Math.min(0.5, r0), css(near)); rg.addColorStop(Math.min(0.9, Math.max(r1, r0 + 0.01)), css(far)); rg.addColorStop(1, css(far)); g2.fillStyle = rg; g2.fillRect(0, 0, 1024, 1024);
        mirror = new THREE.Mesh(new THREE.CircleGeometry(DR, 48), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gcv), fog: false }));
        mirror.rotation.x = -Math.PI / 2; mirror.position.set(CLR[0], -0.04, CLR[1]); mirror.renderOrder = -150; scene.add(mirror);
        ring = groundRing(far);
        // fight-camera: above the painting's top edge the backdrop is the painting again in a mirror (a second moon, upside
        // down), and a camera that looks up at a giant now sees it. A dome of plain night sky stands in front of that: the
        // colour of the painting's top edge, coming in over the painting's last five degrees
        gx.clearRect(0, 0, 1, 1); gx.drawImage(paintImg, 0, 0, paintImg.naturalWidth, paintImg.naturalHeight * 0.03, 0, 0, 1, 1);
        let sc = [14, 12, 30]; try { sc = Array.from(gx.getImageData(0, 0, 1, 1).data).slice(0, 3); } catch (e) { /* a painting from elsewhere */ }
        const e0 = pitF + vf / 2 - 5 * rad, span = Math.PI / 2 - e0, al = document.createElement('canvas'); al.width = 1; al.height = 64;
        const ax2 = al.getContext('2d'), gr = ax2.createLinearGradient(0, 64, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(Math.min(0.9, 5 * rad / span), 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); ax2.fillStyle = gr; ax2.fillRect(0, 0, 1, 64);
        sky = new THREE.Mesh(new THREE.SphereGeometry(R * 0.985, 48, 10, 0, Math.PI * 2, 0, span), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(al), color: new THREE.Color(sc[0] / 255 * 0.86, sc[1] / 255 * 0.86, sc[2] / 255 * 0.9), transparent: true, depthWrite: false, fog: false, side: THREE.BackSide,
          blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
        sky.position.set(cp.x, cp.y, cp.z); sky.renderOrder = -190; sky.frustumCulled = false; scene.add(sky);
      }
      // fight-camera: the live ground, all the way round the fight. The arena grows its ground only where the painter's own
      // camera sees it: a wedge, which a camera standing anywhere else saw as an island with hard edges in the dark (Chris's
      // photographs, November 25). This grows the same tufts, in the arena's own grass (its picture, its wind, its marks
      // and its lights: its own material, with two lines added), over the rest of a disc FRAMING.ground.reach metres
      // across the middle of the fight, thinner and lower than the painter's, paling into the far ground toward its rim,
      // so no edge is left to see. Shown only while the camera is the director's. (An arena whose ground grows only round
      // water, Bogmire, is left as it is.)
      function groundRing(farColor) {
        const GR = Object.assign({}, FRAMING.ground, { reach: REACH, density: FRAMING.ground.density * (coarse ? FRAMING.ground.phone : 1) }), P = AF.place || {}, FLo = Object.assign({ density: 1, short: [0.07, 0.2], tall: [0.62, 1.3], cells: [0.04, 0.08, 0.12] }, P.floor || {}); // (the arena's own numbers when the place gives none: arena.js)
        const grass = AF.root.children.find((o) => o.isMesh && o.material && o.material.customProgramCacheKey && o.material.customProgramCacheKey() === 'arena-grass');
        if (!GR.reach || !grass || FLo.where) return null;
        const V = window.makeArenaField.view(P), CL = V.clear, cam0 = AF.camera, cx = CL[0], cz = CL[1];
        let seed = 9173; const rnd2 = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, rr = (a, b) => a + rnd2() * (b - a), sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
        const tallAt = (x, z) => { const dz = z - CL[1], r = Math.hypot((x - CL[0]) / CL[2], dz / (dz > 0 ? CL[3] : CL[4])); return sm(0.85, 1.3, r); };
        // where the painter's own ground already grows: what its camera sees, from 3.5 m to its far end
        const live = P.live || 40, cp = cam0.position, seen = (x, z, h) => { const d = Math.hypot(x - cp.x, z - cp.z); if (d > live || d < 3.5) return false;
          for (const f of [0, 0.5, 1]) { q.set(x, h * f, z).project(cam0); if (q.z < 1 && q.z > -1 && Math.abs(q.x) <= 1.02 && Math.abs(q.y) <= 1.02) return true; } return false; };
        const Pp = [], UV = [], N = [], R = [], Hh = [], I = [], step = 0.24;
        let n = 0;
        for (let x = cx - GR.reach; x < cx + GR.reach; x += step) for (let z = cz - GR.reach; z < cz + GR.reach; z += step) {
          const px = x + rr(0, step), pz = z + rr(0, step), r = Math.hypot(px - cx, pz - cz); if (r > GR.reach) continue;
          const t0 = tallAt(px, pz), keep = (t0 < 0.5 ? 0.45 : 1) * FLo.density * GR.density * (1 - 0.55 * sm(GR.reach * 0.35, GR.reach, r));
          if (rnd2() > keep) continue;
          const fl = rnd2(), Cw = FLo.cells, H = (FLo.short[0] + rnd2() * (FLo.short[1] - FLo.short[0])) * (1 - t0) + rr(FLo.tall[0], FLo.tall[1]) * t0 * GR.height;
          if (seen(px, pz, H)) continue;
          const W = (H * rr(0.9, 1.5) + 0.12) * 1.25, cell = fl < Cw[0] ? 2 : fl < Cw[0] + Cw[1] ? 1 : fl < (Cw[0] + Cw[1] + Cw[2]) * (1 - 0.5 * t0) + 0.05 ? 3 : 0;
          const ang = rr(0, Math.PI), dx = Math.cos(ang) * W / 2, dz = -Math.sin(ang) * W / 2, b = Pp.length / 3, S = r > 14 ? 1 : 2;
          for (let j = 0; j <= S; j++) for (let s = 0; s <= 1; s++) { const h = j / S; Pp.push(px + (s ? dx : -dx), H * h, pz + (s ? dz : -dz)); UV.push((cell + s) * 0.25, h); N.push(0, 1, 0); R.push(px, pz, H, 0); Hh.push(h); }
          for (let j = 0; j < S; j++) { const c2 = b + j * 2; I.push(c2, c2 + 1, c2 + 2, c2 + 1, c2 + 3, c2 + 2); }
          n++;
        }
        if (!n) return null;
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(Pp, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
        geo.setAttribute('aRoot', new THREE.Float32BufferAttribute(R, 4)); geo.setAttribute('aH', new THREE.Float32BufferAttribute(Hh, 1)); geo.setIndex(I);
        // the arena's grass, and two things more: a tuft behind the painter takes the colour of the painting's nearest
        // ground (the painter's camera cannot say what is behind it), and toward the rim every tuft pales into the
        // far ground's colour
        const gm = grass.material, m = new THREE.MeshBasicMaterial({ map: gm.map, side: THREE.DoubleSide, alphaTest: 0.45, fog: false });
        m.onBeforeCompile = (sh) => {
          gm.onBeforeCompile(sh);
          Object.assign(sh.uniforms, { uRing: { value: new V3(cx, cz, GR.reach) }, uRingFade: { value: GR.fade }, uRingC: { value: farColor } });
          sh.vertexShader = sh.vertexShader.replace('vSh = cshade(aRoot.xy);', 'vSh = cshade(aRoot.xy); if (f.w < 1.) vPu = vec2(clamp(.5 + aRoot.x * .03, .001, .999), .004);');
          sh.fragmentShader = 'uniform vec3 uRing, uRingC; uniform float uRingFade;\n' + sh.fragmentShader.replace(' vec3 vdir = normalize(vGw - cameraPosition);',
            ' diffuseColor.rgb = mix(diffuseColor.rgb, uRingC, smoothstep(uRing.z * uRingFade, uRing.z * .97, distance(vGw.xz, uRing.xy)));\n vec3 vdir = normalize(vGw - cameraPosition);');
        };
        m.customProgramCacheKey = () => 'arena-grass-ring';
        const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.visible = false; mesh.userData.noFx = true; scene.add(mesh); T.ringTufts = n; // Experiment: noFx (the ground is not an effect: fxBox)
        return mesh;
      }
      // fight-camera, for the checks: what ground the camera sees. The lower part of the picture is looked through at 45
      // places; each place where the look lands on the ground within 30 m of the camera is counted (`looked`), and counted
      // `bare` if no live ground grows there (neither the painter's wedge nor the ground grown round it)
      T.ground = () => {
        const out = { looked: 0, bare: 0, far: 0, ring: T.ringTufts || 0, live: AF ? AF.stats.liveTufts : 0 }; if (!AF || !T.free) return out;
        const P = AF.place || {}, CL = window.makeArenaField.view(P).clear, cam0 = AF.camera, cp = cam0.position, live = P.live || 40, U = usable();
        const inWedge = (x, z) => { const d = Math.hypot(x - cp.x, z - cp.z); if (d > live || d < 3.5) return false; q.set(x, 0, z).project(cam0); return q.z < 1 && q.z > -1 && Math.abs(q.x) <= 1.02 && Math.abs(q.y) <= 1.02; };
        for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) {
          const sx = (i + 0.5) / 9 * view.w, sy = view.h - U.ui - 4 - j / 4 * (view.h - U.ui) * 0.45;
          ndc.set(sx / view.w * 2 - 1, 1 - sy / view.h * 2); raycaster.setFromCamera(ndc, camera); if (!raycaster.ray.intersectPlane(floorPlane, hitP)) continue;
          if (hitP.distanceTo(camera.position) > 30) { out.far++; continue; }
          out.looked++; if (!(inWedge(hitP.x, hitP.z) || (ring && Math.hypot(hitP.x - CL[0], hitP.z - CL[1]) < REACH * 0.97))) out.bare++;
        }
        return out;
      };
      T.frame = (rdt) => {
        T.now += rdt * clock.turbo; if (B.on) { if (STAGED.on) stagedStep(); else beatStep(); } // fight-camera (Experiment: the staged camera's own step)
        if (T.followF) { const p = T.followF(); T.to.look.x = p.x; T.to.look.z = p.z; }
        // fight-camera: a close-up keeps pace with the one it is on (a witch running in to strike): the camera goes with her
        if (T.trackF) { const p = T.trackF, dx = p.x - T.trackP.x, dz = p.z - T.trackP.z; if (dx || dz) { for (const v of [T.pos, T.look, T.to.pos, T.to.look]) { v.x += dx; v.z += dz; } T.trackP.x = p.x; T.trackP.z = p.z; } }
        const k = REDUCED ? 1 : 1 - Math.exp(-rdt * T.k);
        T.pos.lerp(T.to.pos, k); T.look.lerp(T.to.look, k); T.fov += (T.to.fov - T.fov) * k;
        backdrop();
        if (STAGED.on) { const want = Math.max(view.uiH || 0, view.uiMax || 0); view.uiEase = view.uiEase ? view.uiEase + (want - view.uiEase) * Math.min(1, rdt * 4) : want; } // Experiment: (see usable)
        const U = usable(true);
        camera.fov = T.fov; camera.aspect = view.w / Math.max(1, U.H); camera.near = 0.1; camera.far = 2500;
        camera.setViewOffset(view.w, U.H, 0, U.off, view.w, view.h); // fights-polish: U.off (was U.ui; the same unless the name box is kept clear)
        shake.amp *= Math.exp(-rdt * 7); const sx = (Math.random() - 0.5) * 2 * shake.amp * 0.004, sy = (Math.random() - 0.5) * 2 * shake.amp * 0.004;
        camera.position.copy(T.pos); camera.lookAt(w.copy(T.look).add(u.set(sx, sy, 0))); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
        if (back) { back.visible = true; mirror.visible = true; if (ring) ring.visible = true; if (sky) sky.visible = true; } if (SHEET) SHEET.visible = false;
        for (const m of framers()) m.visible = false;
        view.s2 = view.h * Math.tan(FOV / 2 * rad) / (IH * Math.tan(T.fov / 2 * rad)) * (view.h / U.H);
        if (lastTf !== 'free') { paintCtx.fillStyle = '#07050c'; paintCtx.fillRect(0, 0, paintCv.width, paintCv.height); lastTf = 'free'; }
      };
      // back to the painter's own camera (the opening; a fight that ends)
      T.fixed = () => { T.free = false; T.followF = null; T.trackF = null; B.on = false; B.pending = null; if (back) { back.visible = false; mirror.visible = false; if (ring) ring.visible = false; if (sky) sky.visible = false; } if (SHEET) SHEET.visible = true; for (const m of framers()) m.visible = true; camera.fov = fullCam.fov; camera.aspect = fullCam.aspect; camera.near = fullCam.near; camera.far = fullCam.far; camera.position.copy(fullCam.position); camera.quaternion.copy(fullCam.quaternion); camera.updateMatrixWorld(); camera.updateProjectionMatrix(); lastTf = ''; };
      T.ambient = () => (B.on ? { skip: X.ambient, roots: !X.strike } : null);
      T.stageObjs = () => [back, mirror, ring, sky].filter(Boolean); // Experiment: (staged camera) the far backdrop's pieces, which fxBox leaves out
      T.debug = () => ({ back: !!back, sheet: !!(AF && AF.root.children.find((o) => o.isMesh && o.renderOrder === -100)), img: paintImg.naturalWidth, kids: AF ? AF.root.children.length : 0, pos: T.pos.toArray().map((v) => +v.toFixed(2)), look: T.look.toArray().map((v) => +v.toFixed(2)), fov: T.fov, bpos: back ? back.position.toArray().map((v) => +v.toFixed(1)) : null, cam: fullCam.position.toArray().map((v) => +v.toFixed(2)), ring: T.ringTufts || 0, live: AF ? AF.stats.liveTufts : 0 });
      // fights-polish: started again when already moving (an upright phone's intro), it glides on instead of cutting
      T.start = (glide) => { if (!T.on) return; const was = T.free; T.free = true; B.on = false; B.pending = null; if (!(glide && was)) { T.n = 0; T.cutNext = true; } };
      return T;
    })();
    function addShake(px) { if (!REDUCED) shake.amp = Math.max(shake.amp, px); if (BF) BF.shake(px); }
    function applyCam(rdt) {
      if (DIR.free) { DIR.frame(rdt); return; }
      if (cam.follow) { const p = cam.follow(); const q = toPx(tmpV.set(p.x, 1.1, p.z)); cam.tx = q[0]; cam.ty = q[1]; cam.ts = cam.fs; }
      const k = REDUCED ? 1 : 1 - Math.exp(-rdt * cam.k);
      cam.cx += (cam.tx - cam.cx) * k; cam.cy += (cam.ty - cam.cy) * k; cam.s += (cam.ts - cam.s) * k;
      const sMin = Math.max(view.w / IW, view.h / IH), S2 = AF ? Math.min(Math.max(sMin, cam.s), sMin * ZMAX) : Math.max(sMin, cam.s);
      const midY = (view.h - view.uiH) / 2 + 20;
      shake.amp *= Math.exp(-rdt * 7);
      shake.x = (Math.random() - 0.5) * 2 * shake.amp; shake.y = (Math.random() - 0.5) * 2 * shake.amp;
      let ox = cam.cx * S2 - view.w / 2 + shake.x, oy = cam.cy * S2 - midY + shake.y;
      // in an arena, while a command is chosen, the view slides down (past the painting's edge if it must) until
      // everyone's feet are above the menus, however tall they have grown
      if (AF) {
        let need = 0;
        if (UI.menuOpen && view.uiNow) {
          let low = 0; for (const f of standing()) low = Math.max(low, toPx(tmpV.set(f.pos.x, 0, f.pos.z))[1]);
          need = Math.max(0, low * S2 - (view.h - view.uiNow - 14) - oy);
        }
        cam.lift += (need - cam.lift) * k; oy += cam.lift;
      }
      ox = clamp(ox, 0, IW * S2 - view.w); oy = clamp(oy, 0, IH * S2 - view.h + BELOW * S2);
      ox = Math.round(ox * DPR) / DPR; oy = Math.round(oy * DPR) / DPR;
      camera.setViewOffset(IW * S2, IH * S2, ox, oy, view.w, view.h); view.s2 = S2;
      // the painting is drawn into a canvas the size of the stage, only the part the camera shows (bench.js)
      const tf = ox + ',' + oy + ',' + S2.toFixed(5) + ',' + view.w + ',' + view.h + ',' + TOWN.ver;
      if (tf !== lastTf && paintImg.complete && paintImg.naturalWidth) {
        paintCtx.imageSmoothingEnabled = true; paintCtx.imageSmoothingQuality = 'high';
        const sy = oy / S2, sh = view.h / S2, on = Math.min(sh, IH - sy), k = paintCv.height / sh;
        if (FLIP && FLIP.on) FLIP.paint(paintCtx, paintImg, ox / S2, Math.min(oy / S2, IH - view.h / S2), view.w / S2, view.h / S2, paintCv.width, paintCv.height);
        else if (!BELOW || on > sh - 0.5) paintCtx.drawImage(paintImg, ox / S2, oy / S2, view.w / S2, view.h / S2, 0, 0, paintCv.width, paintCv.height);
        else {
          // an arena's shot below the painting's edge: the painting down to it, then its last rows mirrored, darkening
          const y0 = on * k, ex = sh - on;
          paintCtx.drawImage(paintImg, ox / S2, sy, view.w / S2, on, 0, 0, paintCv.width, y0);
          paintCtx.save(); paintCtx.translate(0, 2 * y0); paintCtx.scale(1, -1);
          paintCtx.drawImage(paintImg, ox / S2, IH - ex, view.w / S2, ex, 0, y0 - ex * k, paintCv.width, ex * k);
          paintCtx.restore();
          const sh2 = paintCtx.createLinearGradient(0, y0, 0, y0 + BELOW * k);
          sh2.addColorStop(0, 'rgba(6,4,14,0.15)'); sh2.addColorStop(1, 'rgba(6,4,14,0.6)');
          paintCtx.fillStyle = sh2; paintCtx.fillRect(0, y0, paintCv.width, paintCv.height - y0);
        }
        drawTown(ox, oy, S2);
        lastTf = tf;
      }
    }
    // the red storm over the painting's sky in a boss's second phase (the Colossus's Wrath): a red wash down to the
    // painting's skyline, wherever the camera is, and red lightning now and then
    const SKY = { v: 0, to: 0, bolt: 0 };
    const skyTo = (v) => { SKY.to = v; };
    function lightning(k) {
      if (SKY.v < 0.3) return;
      SKY.bolt = k; UI.flash('#ff7a5a', 0.28 * k, 0.3); addShake(5 * k);
      setTimeout(() => SND.sfx.thunder(0.5 + 0.5 * k), 350 + Math.random() * 500);
    }
    function stepSky(rdt) {
      SKY.v += (SKY.to - SKY.v) * Math.min(1, rdt * 0.6); SKY.bolt = Math.max(0, SKY.bolt - rdt * 3);
      const el2 = $('sky'); if (!el2 || AF) return; // an arena turns its own sky red, over the painting
      const a = Math.min(1, SKY.v * 0.85 + SKY.bolt * 0.5);
      el2.style.opacity = a > 0.003 ? a.toFixed(3) : '0';
      // the painting's skyline on screen: its row, through the camera as it stands
      if (a > 0.003) { const q = g(IW / 2, (BF && BF.air.sky) || 190), y = toScreen(tmpV.set(q.x, 0, q.z))[1]; el2.style.setProperty('--skyline', Math.max(40, y + 50).toFixed(0) + 'px'); }
    }
    // the painted windows that light again when a scene's stolen lamplight comes home (Bogmire): warm glows drawn over
    // the painting, each fading in when its light arrives
    // (an arena gives its windows in fractions of its painting; here they are in its pixels, as a flat painting's)
    if (AF && ARENA.windows) SC.windows = ARENA.windows.map(([u, v]) => [u * IW, v * IH]);
    const TOWN = { a: (SC.windows || []).map(() => 0), to: (SC.windows || []).map(() => 0), ver: 0, stars: 0, starsTo: 0, field: null };
    function stepTown(rdt) {
      let changed = false;
      if (Math.abs(TOWN.starsTo - TOWN.stars) > 0.003) { TOWN.stars += (TOWN.starsTo - TOWN.stars) * Math.min(1, rdt * 0.8); changed = true; }
      for (let i = 0; i < TOWN.a.length; i++) { const d = TOWN.to[i] - TOWN.a[i]; if (Math.abs(d) > 0.004) { TOWN.a[i] += d * Math.min(1, rdt * 2.4); changed = true; } else if (d) { TOWN.a[i] = TOWN.to[i]; changed = true; } }
      if (changed) TOWN.ver++;
      // an arena's painted lamps are dark while the stolen lamplight is out, and light as it comes home
      if (AF && cfg.winLights && TOWN.a.length) AF.setLamps(TOWN.a.reduce((s, a) => s + a, 0) / TOWN.a.length);
    }
    // the stars coming back over the painted sky at the end (the scene's `sky` box), brighter ones with a soft glow
    function drawStars(ox, oy, S2) {
      const sk = AF ? (ARENA.stars ? [0, 0, IW, IH] : null) : SC.sky; if (!sk || TOWN.stars < 0.01) return;
      if (!TOWN.field) {
        TOWN.field = [];
        // in an arena, only over the painting's sky: above its traced skyline, fading toward it
        for (let i = 0; TOWN.field.length < 260 && i < 4000; i++) {
          const u = Math.random(), top = AF ? (AF.skyV(u) - 0.03) * IH : sk[3], v = sk[1] + Math.pow(Math.random(), 1.3) * (top - sk[1]);
          if (AF && Math.hypot(u * IW - 0.31 * IW, v - 0.17 * IH) < 0.1 * IH) continue; // not on the moon
          TOWN.field.push([sk[0] + u * (sk[2] - sk[0]), v, Math.random()]);
        }
      }
      const c = paintCtx; c.save(); c.globalCompositeOperation = 'lighter';
      for (const [u, v, b] of TOWN.field) {
        const x = (u * S2 - ox) * DPR, y = (v * S2 - oy) * DPR, a = TOWN.stars * (0.35 + 0.65 * b), r = (0.6 + 1.6 * b * b) * DPR * Math.max(1, S2 * 0.8);
        if (b > 0.8) { const g = c.createRadialGradient(x, y, 0, x, y, r * 5); g.addColorStop(0, 'rgba(220,230,255,' + (0.35 * a).toFixed(3) + ')'); g.addColorStop(1, 'rgba(220,230,255,0)'); c.fillStyle = g; c.fillRect(x - r * 5, y - r * 5, r * 10, r * 10); }
        c.fillStyle = 'rgba(245,248,255,' + a.toFixed(3) + ')'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      }
      c.restore();
    }
    function drawTown(ox, oy, S2) {
      drawStars(ox, oy, S2);
      if (!TOWN.a.some((a) => a > 0.01)) return;
      const c = paintCtx; c.save(); c.globalCompositeOperation = 'lighter';
      SC.windows.forEach(([u, v], i) => {
        const a = TOWN.a[i]; if (a <= 0.01) return;
        const x = (u * S2 - ox) * DPR, y = (v * S2 - oy) * DPR, r = 13 * S2 * DPR;
        let g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(255,236,190,' + (0.95 * a).toFixed(3) + ')'); g.addColorStop(0.45, 'rgba(255,176,90,' + (0.6 * a).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,140,60,0)');
        c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
        const R = r * 3.2; g = c.createRadialGradient(x, y, 0, x, y, R);
        g.addColorStop(0, 'rgba(255,170,80,' + (0.22 * a).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,150,60,0)');
        c.fillStyle = g; c.fillRect(x - R, y - R, R * 2, R * 2);
      });
      c.restore();
    }
    function toScreen(p) { tmpV.copy(p).project(camera); return [(tmpV.x + 1) / 2 * view.w, (1 - tmpV.y) / 2 * view.h, tmpV.z]; }

    // ---------- effects and sound ----------
    let FLIP = null, WLOOK = null; const TRANCE_FX = {};      // the Flipbook look, the witches' own look, their glows (made in init)
    const FX = window.makeBattleFX();
    const IOS = window.makeIoSpells ? window.makeIoSpells(FX) : null;
    const SND = cfg.sound || window.makeBattleSound();
    // listeners on the window, kept so stop() can take them off again
    const offs = []; let ro = null, uiRo = null, enRo = null; // fights-polish: enRo
    const on = (t, ty, fn) => { t.addEventListener(ty, fn); offs.push([t, ty, fn]); };

    // ---------- the fighters and the battle's state ----------
    const F = {};                 // fighter by the engine's unit key
    let heroes = [], foes = [];
    let LU = null;                // Lunara
    let EN = null;                // Envoi, when the page has it (from Dawnroost on)
    let BF = null;                // the living battlefield (battlefield.js): the painting's air, and how it answers the fight
    const LIT = {};               // the night's lights (an arena's field shades them as its weather changes)
    let E = null;                 // the engine
    const D = {};                 // what the player has been shown so far, per unit
    const S = { trace: [], state: 'boot', acting: false, t0: 0, skip: false, auto: cfg.auto || null, rand: null, result: null, dealt: 0, guard: {}, rime: 0, rimeOn: false, choosing: null, known: false };
    const standing = () => heroes.concat(foes).filter((f) => !f.out && f.m.root.visible);
    const living = (side) => (side === 'hero' ? heroes : foes).filter((f) => D[f.key] && D[f.key].hp > 0 && !f.out);
    // the heroes the foes can reach: Sol is out of reach while she hovers for Kestrel Stoop
    const reach = () => living('hero').filter((h) => !D[h.key].aloft);
    // a foe the party doesn't know yet goes by what they see (the ambush: the Gloam Knight, until Sol knows her stance)
    const shownName = (u) => (cfg.alias && cfg.alias[u.id] && !S.known ? cfg.alias[u.id] : u.name);

    // ---------- interface: the demo's windows and menus, for a party ----------
    const UI = (() => {
      const cmdEl = $('cmd'), bannerEl = $('banner'), msgEl = $('msg'), numsEl = $('nums'), flashEl = $('flash'), vigEl = $('vignette'), markEl = $('marker');
      const HAND = '<svg class="hand" viewBox="0 0 26 16" aria-hidden="true"><path d="M1 5.5h10.5c.9 0 1.6.7 1.6 1.6v.1h9.3a1.6 1.6 0 0 1 0 3.2h-9.3v.3c0 .9-.7 1.6-1.6 1.6H11v.2c0 .9-.7 1.6-1.6 1.6H4.2A3.2 3.2 0 0 1 1 10.9Z" fill="#fff" stroke="#2c3160" stroke-width="1.2"/></svg>';
      let items = [], sel = 0, cb = null, onSel = null, bannerTO = 0, flashA = 0, flashDur = 0.3, markOn = null;
      function render(list, title) {
        items = list; cmdEl.innerHTML = '';
        if (title) el('div', { class: 'title' }, cmdEl, title);
        list.forEach((it, i) => {
          const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem');
          b.innerHTML = HAND + '<span class="lb"></span>' + (it.tag ? '<span class="mp"></span>' : '');
          b.querySelector('.lb').textContent = it.label; if (it.tag) b.querySelector('.mp').textContent = it.tag;
          if (it.hot) b.classList.add('hot'); if (it.disabled) b.disabled = true;
          b.addEventListener('click', () => pick(i));
          b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !it.disabled) setSel(i); });
          cmdEl.appendChild(b);
        });
        let first = list.findIndex((it) => it.first && !it.disabled);
        if (first < 0) first = Math.max(0, list.findIndex((it) => !it.disabled));
        setSel(first);
        if (!coarse) { const bs = cmdEl.querySelectorAll('button'); if (bs[sel]) bs[sel].focus({ preventScroll: true }); }
      }
      function setSel(i) { sel = i; cmdEl.querySelectorAll('button').forEach((b, k) => b.classList.toggle('sel', k === i)); if (onSel) onSel(items[i]); }
      function move(d) {
        if (!cb || !items.length) return; let i = sel;
        for (let k = 0; k < items.length; k++) { i = (i + d + items.length) % items.length; if (!items[i].disabled) break; }
        setSel(i); const b = cmdEl.querySelectorAll('button')[i]; if (b && !coarse) b.focus({ preventScroll: true }); SND.sfx.menu();
      }
      function pick(i) { const it = items[i]; if (!it || it.disabled || !cb) return; const f = cb; SND.sfx.select(); f(it.id); }
      function open(list, title, fn, selFn) { cb = fn; onSel = selFn || null; render(list, title); }
      function waitMenu() { cb = null; onSel = null; items = []; cmdEl.innerHTML = '<div class="wait">Waiting…</div>'; mark(null); }
      on(window, 'keydown', (e) => {
        if (!cb) return;
        if (e.key === 'ArrowDown') { move(1); e.preventDefault(); }
        else if (e.key === 'ArrowUp') { move(-1); e.preventDefault(); }
        else if (e.key === 'Enter' || e.key === ' ') { if (document.activeElement && document.activeElement.tagName === 'BUTTON' && cmdEl.contains(document.activeElement)) return; pick(sel); e.preventDefault(); }
        else if (e.key === 'Escape' || e.key === 'Backspace') { if (items.some((it) => it.id === 'back')) { SND.sfx.menuBack(); cb('back'); e.preventDefault(); } }
      });
      function banner(text, dur) { bannerEl.textContent = text; bannerEl.classList.add('on'); clearTimeout(bannerTO); bannerTO = setTimeout(() => bannerEl.classList.remove('on'), (dur || 1.4) * 1000); }
      function msg(text, low) { msgEl.textContent = text; msgEl.classList.toggle('low', !!low); msgEl.classList.add('on'); }
      function hideMsg() { msgEl.classList.remove('on'); }
      let noteTO = 0;
      function note(text, sec) { msg(text, true); clearTimeout(noteTO); noteTO = setTimeout(hideMsg, (sec || 1.5) * 1000); }
      // a number is placed as soon as it is made, so it never shows for a frame in the corner
      const nums = [];
      // fight-camera: numbers and words that are up at the same moment never lie on one another, and none is cut by the
      // picture's edge (Chris's photograph, November 25: four numbers in a heap, and "Fate" half off the top). Each is
      // first put where it wants to be (over its fighter, rising); then, oldest first, one that would touch an earlier one
      // is moved up clear of it (down, when there is no room above), and all are kept inside the picture, above the
      // menus (FRAMING.nums: the gap between two, and the gap from the edge). Before: each was drawn where it wanted
      function place(n, taken) {
        const u = n.t / n.dur, s = toScreen(n.p), rise = 44 * (1 - Math.pow(1 - Math.min(1, u * 1.6), 3)), pop = u < 0.12 ? 1.4 - u * 3.3 : 1;
        const N = FRAMING.nums, w2 = n.w / 2, h2 = n.h / 2, yMax = Math.max(h2 + N.edge, view.h - (view.uiH || 0) - h2), fit = (v) => clamp(v, h2 + N.edge, yMax);
        const x = clamp(s[0] + n.dx, w2 + N.edge, Math.max(w2 + N.edge, view.w - w2 - N.edge)), y0 = fit(s[1] - 34 - rise - n.dy);
        let y = y0, up = true;
        for (let i = 0; i < 16; i++) {
          const o = taken.find((r) => Math.abs(r.x - x) < r.w2 + w2 + N.gap && Math.abs(r.y - y) < r.h2 + h2 + N.gap); if (!o) break;
          if (up) { y = o.y - o.h2 - h2 - N.gap - 0.5; if (y < h2 + N.edge) { up = false; y = y0; i--; } }
          else y = Math.min(yMax, o.y + o.h2 + h2 + N.gap + 0.5);
        }
        taken.push({ x, y, w2, h2 }); n.x = x; n.y = y;
        n.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-50%) scale(' + pop.toFixed(3) + ')';
        n.el.style.opacity = String(u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1);
      }
      function placeAll() { const taken = []; for (const n of nums) place(n, taken); }
      function number(p, text, cls, dy) {
        const e = document.createElement('div'); e.className = 'num' + (cls ? ' ' + cls : ''); e.textContent = String(text);
        const n = { el: e, p: new THREE.Vector3(p.x, p.y, p.z), t: 0, dur: 1.2, dx: rnd(-16, 16), dy: dy || 0, w: 60, h: 28, text: String(text) };
        e.style.opacity = '0'; numsEl.appendChild(e); n.w = e.offsetWidth || 60; n.h = (e.offsetHeight || 28) * 0.8; // (its size, read once; a line's height is taller than its letters)
        nums.push(n); placeAll();
      }
      // the arrow over the fighter a menu is pointing at
      function mark(f) { markOn = f; markEl.hidden = !f; }
      function flash(color, peak, dur) { if (REDUCED) peak *= 0.3; flashEl.style.background = color; flashA = Math.max(flashA, peak); flashDur = dur; }
      function vignette(v) { vigEl.style.opacity = String(v); }
      function tint(v) { $('tint').style.opacity = String(v); }
      function cinematic(on) { stage.classList.toggle('cine', !!on); }
      // the party's window: each hero's HP, MP or Heat, turn gauge and Trance; the foes' window: each name and HP
      const rows = {};
      function buildWindows() {
        for (const k in rows) delete rows[k];
        const st = $('status'); st.textContent = ''; st.classList.toggle('solo', heroes.length === 1); st.classList.toggle('four', heroes.length > 2); // Coven: four witches, two by two
        for (const h of heroes) {
          const u = E.unit(h.key), r = el('div', { class: 'hero' }, st);
          const nm = el('div', { class: 'name' }, r); el('span', null, nm, u.name); const lv = el('small', null, nm, 'Level ' + u.level); const tg = el('span', { class: 'ttag' }, nm, 'Trance');
          const line = el('div', { class: 'stat' }, r);
          el('span', { class: 'lbl' }, line, 'HP'); const hp = el('span', { class: 'v' }, line); const hpm = el('span', { class: 'm' }, line);
          const second = el('span', { class: 'sec' }, line); el('span', { class: 'lbl' }, second, h.key === 'sol' ? 'Heat' : h.key === 'ranger' ? 'Gem' : 'MP'); const sv = el('span', { class: 'sv' }, second);
          const gs = el('div', { class: 'gs' }, r);
          const ga = el('div', { class: 'gw' }, gs); el('span', null, ga, 'Turn'); const atb = el('div', { class: 'gauge atb' }, ga); el('i', null, atb);
          const gb = el('div', { class: 'gw' }, gs); el('span', null, gb, 'Trance'); const tr = el('div', { class: 'gauge tr' }, gb); el('i', null, tr);
          if (u.def.noTrance) gb.style.visibility = 'hidden'; // Coven: Europa and Callisto have no trance yet
          rows[h.key] = { r, lv, tg, hp, hpm, sv, atb, tr, last: {} };
        }
        const en = $('enemy'); en.textContent = '';
        for (const f of foes) {
          const u = E.unit(f.key), r = el('div', { class: 'foe' }, en);
          const nm = el('div', { class: 'ename' }, r), label = el('span', null, nm, shownName(u)); el('small', null, nm, 'Level ' + u.level);
          const cold = u.def.rage ? el('small', { class: 'cold' }, nm, '') : null;
          // a boss with a second phase (the Colossus's Wrath at half its HP): a mark on its bar, and its phase and heart
          const two = !!u.def.moves.enrage, phase = two ? el('small', { class: 'phase' }, nm, '') : null;
          const ga = el('div', { class: 'gauge' }, r), i = el('i', { class: 'ehp' }, ga), fi = el('i', { class: 'efate' }, ga);
          if (two) { el('b', { class: 'wmark', 'aria-hidden': 'true' }, ga); r.classList.add('boss'); }
          const heart = u.def.heart ? el('div', { class: 'heart', hidden: '' }, r, 'Heart bare: blows land double') : null;
          rows[f.key] = { r, i, fi, label, cold, phase, heart, last: {} };
        }
      }
      const set = (row, k, v, fn) => { if (row.last[k] !== v) { row.last[k] = v; fn(v); } };
      function status() {
        if (!E) return;
        for (const h of heroes) {
          const u = E.unit(h.key), d = D[h.key], R = rows[h.key]; if (!R || !u) continue;
          set(R, 'hp', d.hp, (v) => { R.hp.textContent = nf(v); R.hp.classList.toggle('low', v < u.maxHp * 0.5 && v >= u.maxHp * 0.25); R.hp.classList.toggle('crit', v < u.maxHp * 0.25); R.r.classList.toggle('down', v <= 0); });
          set(R, 'hpm', u.maxHp, (v) => { R.hpm.textContent = '/' + nf(v); });
          if (h.key === 'sol') set(R, 'heat', d.heat + (d.inTrance ? 1000 : 0), () => { R.sv.textContent = d.heat; R.sv.classList.toggle('burn', d.heat >= 70 || d.inTrance); });
          else if (h.key === 'ranger') set(R, 'gem', (u.rest && u.rest.gem) || 0, (v) => { R.sv.textContent = v > 0 ? 'in ' + v : 'lit'; }); // Coven
          else set(R, 'mp', d.mp, (v) => { R.sv.textContent = v; });
          set(R, 'lv', u.level, (v) => { R.lv.textContent = 'Level ' + v; });
          const atb = S.state !== 'battle' || d.hp <= 0 ? 0 : (S.choosing === h.key ? 1 : Math.min(1, u.atb));
          set(R, 'atb', Math.round(atb * 200), () => { R.atb.firstChild.style.width = (atb * 100).toFixed(1) + '%'; R.atb.classList.toggle('full', atb >= 1); });
          set(R, 'tr', Math.round(d.tr * 200) + (d.inTrance ? 1000 : 0), () => { R.tr.firstChild.style.width = (Math.min(1, d.tr) * 100).toFixed(1) + '%'; R.tr.classList.toggle('full', d.inTrance); });
          set(R, 'tag', d.inTrance, (v) => R.tg.classList.toggle('on', v));
          set(R, 'turn', S.choosing === h.key, (v) => R.r.classList.toggle('turn', v));
        }
        for (const f of foes) {
          const u = E.unit(f.key), d = D[f.key], R = rows[f.key]; if (!R || !u) continue;
          set(R, 'hp', Math.round(d.hp / u.maxHp * 400), () => { R.i.style.width = (d.hp / u.maxHp * 100).toFixed(1) + '%'; R.r.classList.toggle('down', d.hp <= 0); });
          // its Fate: gold over its Life, from the left; sealed when it meets the Life left (Moon Faire's bars)
          if (R.fi) set(R, 'fate', Math.round(Math.min(d.fate || 0, d.hp) / u.maxHp * 400) + (d.hp <= 0 ? 9999 : 0), () => { const k = d.hp > 0 ? Math.min(d.fate || 0, d.hp) / u.maxHp : 0; R.fi.style.width = (k * 100).toFixed(1) + '%'; R.r.classList.toggle('sealed', d.hp > 0 && (d.fate || 0) >= d.hp); });
          // the finale's deepening cold: how much harder her blows (and Halcyon's) land now
          if (R.phase) set(R, 'wrath', !!f.wrathShown, (v) => { R.phase.textContent = v ? 'Wrath' : ''; R.r.classList.toggle('wrath', v); });
          if (R.heart) set(R, 'heart', !!f.openShown && d.hp > 0, (v) => { R.heart.hidden = !v; });
          if (R.cold) set(R, 'cold', u.acted, (v) => { R.cold.textContent = v ? 'Cold +' + Math.round(u.rage * v * 100) + '%' : ''; const c = $('cold'); if (c) c.style.opacity = String(Math.min(0.95, 0.07 * v)); });
        }
      }
      function update(rdt) {
        for (let i = nums.length - 1; i >= 0; i--) {
          const n = nums[i]; n.t += clock.turbo ? rdt : 0; // fight-camera: (a check that has stopped the clock stops the numbers too)
          if (n.t >= n.dur) { n.el.remove(); nums.splice(i, 1); }
        }
        placeAll(); // fight-camera (was place(n) for each, where it wanted to be)
        if (flashA > 0) { flashA = Math.max(0, flashA - rdt / flashDur); flashEl.style.opacity = String(flashA); }
        if (markOn) {
          const s = toScreen(tmpV.set(markOn.pos.x, markOn.tall + 0.2 + (markOn.m.lift || 0), markOn.pos.z));
          markEl.style.transform = 'translate(' + s[0].toFixed(1) + 'px,' + s[1].toFixed(1) + 'px) translate(-50%,-100%)';
        }
      }
      function showBattle(on) { $('ui').hidden = !on; $('enemy').hidden = !on; }
      return {
        open, waitMenu, banner, msg, hideMsg, note, number, mark, flash, vignette, tint, cinematic, status, update, showBattle, buildWindows,
        rename(key, text) { if (rows[key] && rows[key].label) rows[key].label.textContent = text; },
        // fight-camera, for the checks: the numbers and words on the screen now, each with the box it is drawn in
        get numbers() { return nums.map((n) => ({ text: n.text, box: [n.x - n.w / 2, n.y - n.h / 2, n.x + n.w / 2, n.y + n.h / 2].map((v) => Math.round(v)) })); },
        hideEnemy() { $('enemy').hidden = true; }, get menuOpen() { return !!cb; },
        pickId(id) { const i = items.findIndex((it) => it.id === id); if (i >= 0) pick(i); return i >= 0; },
      };
    })();

    // ---------- game clock: hit-stop, slow motion, awaitable waits ----------
    const clock = { t: 0, scale: 1, stop: 0, slowT: 0, turbo: 1 };
    const waits = [];
    const wait = (sec) => new Promise((res) => waits.push({ at: clock.t + sec, res }));
    const until = (fn) => new Promise((res) => waits.push({ fn, res }));
    function tickWaits() { for (let i = waits.length - 1; i >= 0; i--) { const w = waits[i]; if (w.fn ? w.fn() : clock.t >= w.at) { waits.splice(i, 1); w.res(); } } }
    const hitStop = (sec) => { if (!REDUCED) clock.stop = Math.max(clock.stop, sec); };
    const untilP = (m, u) => until(() => m.progress < 0 || m.progress >= u);
    const V = () => new THREE.Vector3();

    // ---------- fighters ----------
    let scene = null;
    function fighter(key, m, look, home) {
      return {
        key, m, look, kind: look.kind, tall: look.tall || 2, pos: { x: home.x, z: home.z }, home, yaw: home.yaw, tyaw: home.yaw,
        phase: 0, wb: 0, target: null, speed: 0, res: null, spin: 0, aim: null, aimAt: null, stop: look.stop || 0.9, out: false, trance: 0,
      };
    }
    function moveTo(a, x, z, speed) { return new Promise((res) => { if (a.res) a.res(); a.target = { x, z }; a.speed = speed; a.res = res; }); }
    function stepActor(a, dt) {
      let moved = 0;
      if (a.target) {
        const dx = a.target.x - a.pos.x, dz = a.target.z - a.pos.z, d = Math.hypot(dx, dz), st = Math.min(d, a.speed * dt);
        if (d > 1e-4) { a.pos.x += dx / d * st; a.pos.z += dz / d * st; a.tyaw = Math.atan2(dx, dz); moved = st; }
        if (d - st < 1e-3) { a.target = null; const r = a.res; a.res = null; if (r) r(); }
      }
      // a model's own lunges and knockbacks move it; a lunge at a foe runs along the line to it and stops short of it
      if (a.m.busy && a.m.dash && dt > 0) {
        let d = a.m.dash * dt, dx = Math.sin(a.yaw), dz = Math.cos(a.yaw);
        if (a.aim && d > 0) { const ex = a.aim.pos.x - a.pos.x, ez = a.aim.pos.z - a.pos.z, r = Math.hypot(ex, ez); if (r > 1e-3) { dx = ex / r; dz = ez / r; } d = Math.min(d, Math.max(0, r - a.stop - ((a.aim.look && a.aim.look.reach) || 0))); }
        a.pos.x += dx * d; a.pos.z += dz * d;
      }
      if (a.spin > 0) { const s = Math.min(a.spin, dt * 9); a.yaw += s; a.spin -= s; }
      else { let dy = a.tyaw - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.yaw += dy * Math.min(1, dt * 10); }
      return moved;
    }
    const chest = (f) => f.m.anchor('chest', V());
    const head = (f) => f.m.anchor('head', V());
    function toward(from, to, dist) { const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz) || 1; return { x: to.x - dx / d * dist, z: to.z - dz / d * dist }; }
    const mid = (a, b) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
    const io = () => F.io;
    const firstFoe = () => living('foe')[0] || foes[0];
    function faceTo(a, b) { a.tyaw = faceYaw(a.pos, b.pos); }
    async function runUp(a, t, dist, speed) {
      const spot = toward(a.pos, t.pos, dist + ((t.look && t.look.reach) || 0));
      await moveTo(a, spot.x, spot.z, speed || 4.2);
      faceTo(a, t); await wait(0.12);
    }
    async function goHome(a, speed) { if (Math.hypot(a.pos.x - a.home.x, a.pos.z - a.home.z) > 0.05) await moveTo(a, a.home.x, a.home.z, speed || 4.2); a.tyaw = a.home.yaw; }

    // ---------- the engine, and the numbers shown so far ----------
    // The engine resolves each action at once; D holds what the player has been shown, and catches up blow by blow
    function newEngine() {
      const seed = cfg.seed || (1 + Math.floor(Math.random() * 1e9));
      S.rand = BE.rng(seed * 2654435761 + 97);
      E = BE.create(Object.assign({ seed }, cfg.fight(PICK.level, PICK.pack)));
      for (const k in D) delete D[k];
      for (const u of E.units) D[u.key] = { hp: u.hp, mp: u.mp, heat: u.heat || 0, tr: u.trance || 0, inTrance: false, fate: 0 };
      S.dealt = 0; S.guard = {}; S.choosing = null;
    }
    function sync() {
      for (const u of E.units) { const d = D[u.key]; d.hp = u.hp; d.mp = u.mp; d.heat = u.heat || 0; d.tr = u.inTrance ? 1 : u.trance; d.inTrance = u.inTrance; }
    }

    // A move's events in order: show() brings on the next blow or heal (and whatever it caused), rest() the remainder
    function events(list) {
      let i = 0;
      const isBlow = (e) => e.t === 'hit' || e.t === 'heal' || e.t === 'miss' || e.t === 'revive' || e.t === 'ward';
      return {
        has() { for (let k = i; k < list.length; k++) if (isBlow(list[k])) return true; return false; },
        peek() { for (let k = i; k < list.length; k++) if (isBlow(list[k])) return list[k]; return null; },
        show(o) {
          while (i < list.length && !isBlow(list[i])) apply(list[i++], o);
          if (i < list.length) apply(list[i++], o);
          while (i < list.length && !isBlow(list[i])) apply(list[i++], o);
        },
        // a blow on everyone at once: every blow of the same kind in a row
        showAll(o) { const e = this.peek(); if (!e) return; const t = e.t; while (this.peek() && this.peek().t === t) this.show(o); },
        rest(o) { while (i < list.length) apply(list[i++], o); },
        get list() { return list; },
      };
    }
    const word = (f, text, cls) => UI.number(head(f), text, cls || 'word', 18);
    // the music follows the fight (Chris's plan, November 17): a fight going badly (a witch beaten, or one under a third
    // of her Life) turns to the plan's peril piece (Frenzy) at the next bar, and back to the fight's own piece when it
    // recovers. The sound file keeps the plan (SND.plan), so a piece can be moved without touching the battle
    const MP = SND.plan || { battle: 'battle', boss: 'boss' };
    function musicMood() {
      if (!MP.peril || !SND.setMood || !SND.musicOn || S.result || !S.musicBase) return;
      const bad = heroes.some((h) => { const d = D[h.key], u = E.unit(h.key); return d && u && (d.hp <= 0 || d.hp < u.maxHp / 3); });
      SND.setMood(bad ? MP.peril : S.musicBase);
    }
    function apply(e, o) {
      o = o || {};
      if (e.t === 'hit' || e.t === 'heal' || e.t === 'revive') queueMicrotask(musicMood);
      const to = e.to ? F[e.to] : null, who = e.who ? F[e.who] : null;
      // fight-camera: the director is told of every blow, heal and miss as it is shown (DIR.blow: it may cut to whoever it lands on)
      if (e.t === 'hit' || e.t === 'heal' || e.t === 'miss') DIR.blow(to); else if (e.t === 'revive') DIR.blow(who);
      if (e.t === 'hit') {
        const from = E.unit(e.from), d = D[e.to], u = E.unit(e.to);
        d.hp = Math.max(0, d.hp - e.n);
        const big = o.big || e.n >= 300 * RL.scale(from ? from.level : 1);
        if (u.side === 'foe') {
          S.dealt += e.n;
          // the Colossus's bare heart: the blow lands there, double
          if (e.weak) {
            const hp = to.m.anchor('heart', V()); UI.number(hp, nf(e.n), 'big weak'); word(to, 'Weak point!', 'weak');
            FX.ring(hp, 0xff7aa8, 0.1, 1.2, 0.35, 1); FX.flashLight(hp, 0xff5a8a, 3, 0.25);
            if (!S.heartSeen) { S.heartSeen = true; UI.note('Its heart is bare: every blow lands double while its flower is open.', 2.6); }
          } else UI.number(chest(to), nf(e.n), big ? 'big' : '');
          if (d.hp > 0 && !(u.vow > 0) && !u.charging) to.m.play('hurt');
          const df = D[e.from]; if (df && !df.inTrance && from && from.side === 'hero') df.tr = Math.min(0.99, df.tr + RL.TRANCE.dealt * (from.tranceMul || 1));
        } else {
          if (E.lunara === 1) FX.burst(chest(to), [0.8, 0.88, 1], 18, 2.2);
          UI.number(chest(to), nf(e.n), e.guard ? 'small' : '');
          if (d.hp <= 0) to.m.play('kneel', true); else to.m.play(e.guard ? 'block' : 'hurt', true);
          if (e.guard && to.key === 'io') FX.shieldHit();
          if (to.key === 'sol' && !d.inTrance) d.heat = Math.min(100, d.heat + 10);
          if (!d.inTrance && d.hp > 0) d.tr = Math.min(1, d.tr + e.n / u.maxHp * RL.TRANCE.taken * (u.tranceMul || 1));
        }
        // in an arena every blow ripples the ground round whoever it lands on, and throws up a little of it
        if (AF && to && to.pos) AF.impact(to.pos.x, to.pos.z, big ? 0.42 : 0.2);
      } else if (e.t === 'heal') {
        const u = E.unit(e.to), d = D[e.to];
        d.hp = Math.min(u.maxHp, d.hp + e.n);
        UI.number(chest(to), nf(e.n), 'heal');
      } else if (e.t === 'revive') {
        D[e.who].hp = e.n; who.m.play('rise', true); UI.number(chest(who), nf(e.n), 'heal'); word(who, 'Back up', 'heal');
      } else if (e.t === 'miss') word(to, e.aloft ? 'Out of reach' : 'Miss');
      else if (e.t === 'hover') D[e.who].aloft = true;
      else if (e.t === 'ward') wardHit();
      else if (e.t === 'tranceReady') {
        D[e.who].tr = 1; SND.sfx.tranceReady(e.who); FX.burst(chest(who), [1, 0.92, 1], 30, 2.5);
        UI.note(E.unit(e.who).name + '’s Trance gauge is full.' + (cfg.tips && cfg.tips.trance && !S.tipTrance ? ' ' + cfg.tips.trance : ''), cfg.tips && cfg.tips.trance && !S.tipTrance ? 4.2 : 1.5); S.tipTrance = true;
      } else if (e.t === 'bound') word(to, 'Bound');
      else if (e.t === 'sundered') word(to, 'Sundered');
      else if (e.t === 'sever') word(to, 'Severed');
      else if (e.t === 'severed') word(to, 'Can’t be healed');
      else if (e.t === 'cover') word(who, 'Guard');
      else if (e.t === 'counter') word(who, 'Counter');
      else if (e.t === 'scorch') {
        who.m.play(e.heart ? 'hurt' : 'burn', true);
        if (e.broke && who.kind === 'colossus') { who.charged = false; who.openShown = false; word(who, 'Bloom broken'); UI.note(e.heart ? 'A great blow to its bare heart: it shuts its flower, and the bloom is broken.' : 'The fire makes it recoil and shut its flower: the bloom is broken.', 2.4); }
        else if (e.broke) { who.charged = false; word(who, 'Lure broken'); UI.note('The flame breaks the lure. Its prey is free.', 2); }
        else { word(who, 'Recoils'); if (!S.scorchSeen) { S.scorchSeen = true; UI.note('It fears fire: the flame makes it recoil, and its next turn comes later.', 2.4); } }
      } else if (e.t === 'cane') {
        if (who.m.sever) who.m.sever();
        word(who, 'Cane severed');
        if (!S.caneSeen) { S.caneSeen = true; UI.note('A heavy blade blow severs a cane. Every cane it loses takes some force from its blows.', 2.6); }
      } else if (e.t === 'held') { word(to, 'Held'); UI.note(E.unit(e.to).name + ' is dragged to its crown. Her turn starts over.', 2.2); }
      else if (e.t === 'sap') {
        if (e.what === 'heat') { D[e.to].heat = Math.max(0, D[e.to].heat - e.n); if (e.n) word(to, '−' + e.n + ' Heat', 'heat'); }
        else { D[e.to].mp = Math.max(0, D[e.to].mp - e.n); if (e.n) word(to, '−' + e.n + ' MP'); }
      }
      else if (e.t === 'oath') word(who, 'Warden’s Oath');
      // ---- the Jester's Fate (Moon Faire's rules) ----
      else if (e.t === 'fate') { D[e.to].fate = e.fate; if (e.why === 'peril' && !S.perilSaid) { S.perilSaid = true; UI.note('A friend falls under half: every foe gains Fate.', 2); } else if (e.why === 'halved') word(to, 'Fate halved'); else if (e.n > 0 && e.why !== 'peril') word(to, 'Fate', 'heat'); }
      else if (e.t === 'sealed') { D[e.to].sealedShown = true; word(to, 'SEALED', 'weak'); SND.sfx.sealToll(); FX.ring(to.pos, 0xffd27a, 0.2, 1.8, 0.6, 1); if (!S.sealTip) { S.sealTip = true; UI.note('Its Fate has met its Life: it is sealed. The Jester’s Sealed Fate can end it.', 3); } }
      else if (e.t === 'catch') { word(who, 'Caught!', 'heat'); }
      else if (e.t === 'taunt') { word(who, 'Taunt ×' + e.n, 'heat'); }
      else if (e.t === 'buff') { word(to, e.name, 'heat'); }
      // Coven (step 4): a word over a fighter (or over every witch) for a rule the new foes bring: the words are data (game/encounters/words.js)
      else if (e.t === 'say') { const w = ((window.COVEN_FIGHT_WORDS || {}).battle || {})[e.key]; if (w) { if (e.all) { for (const f of living('hero')) word(f, w.word, w.cls); } else if (to || who) word(to || who, w.word, w.cls); if (w.note && !S['said-' + e.key]) { S['said-' + e.key] = true; UI.note(w.note, 2.8); } } }
      else if (e.t === 'cradle') { word(who, 'Bramble Cradle'); }
      // ---- Coven: Europa's chaos ----
      else if (e.t === 'cloth') { /* her move shows it */ }
      else if (e.t === 'quilt') { if (to) word(to, 'Lost in the quilt', 'heat'); }
      else if (e.t === 'lost') { if (who) word(who, e.to ? 'Lost: it strikes its own' : 'Lost: it strikes nothing'); }
      else if (e.t === 'decoy') { if (e.made) { word(who, 'Borrowed Face ×' + e.left, 'heat'); if (!S.decoyTip) { S.decoyTip = true; UI.note('A ghost of Europa will take the next blows aimed at one of the party.', 2.4); } } else { word(F[e.to] || who, 'The ghost takes it', 'heat'); } }
      else if (e.t === 'curtain') { /* her Curtain Call plays it */ }
      else if (e.t === 'open') { who.openShown = true; }
      else if (e.t === 'shut') { who.openShown = false; }
      else if (e.t === 'charmed') word(to, 'Charmed');
      else if (e.t === 'wrath') { who.wrathShown = true; if (who.m.state) who.m.state.wrath = 1; if (BF) { BF.storm(1); BF.roar(1.2); } skyTo(1); }
      else if (e.t === 'heat') { D[e.to].heat = Math.min(100, D[e.to].heat + e.n); word(to, '+' + e.n + ' Heat', 'heat'); }
      else if (e.t === 'mp') { D[e.to].mp = Math.min(E.unit(e.to).maxMp, D[e.to].mp + e.n); word(to, '+' + e.n + ' MP', 'heal'); }
      else if (e.t === 'burn') { D[e.to].hp = Math.max(1, D[e.to].hp - e.n); UI.number(chest(to), nf(e.n), 'burn'); }
      else if (e.t === 'might') { for (const f of living('hero')) word(f, 'Blows +' + Math.round(e.n * 100) + '%', 'heat'); UI.note('Every blow the party lands is ' + Math.round(e.n * 100) + '% harder for the rest of the fight.', 2.2); }
      else if (e.t === 'frost') { S.rimeOn = true; }
      else if (e.t === 'frostEnds') { S.rimeOn = false; if (e.by === 'envoi') UI.note('Envoi’s fire ends the frost’s slow.', 1.8); }
      else if (e.t === 'down') {
        const u = E.unit(e.who);
        if (u.side === 'foe') {
          D[e.who].hp = 0; who.out = true; const da = who.look.downAct || 'die'; if (da !== 'none') who.m.play(da, true); SND.sfx.release(who.kind);
          // its Wrath's red storm clears as it falls
          if (who.wrathShown) { if (BF) BF.storm(0); skyTo(0); }
          if (who.look.downNote) UI.note(who.look.downNote, 2.6);
          if (!living('foe').length) { clock.scale = 0.25; clock.slowT = 1.2; UI.cinematic(true); }
        } else { D[e.who].hp = 0; D[e.who].inTrance = false; D[e.who].tr = 0; who.trance = 0; if (who.m.action !== 'kneel') who.m.play('kneel', true); }
      } else if (e.t === 'tranceEnds') {
        D[e.who].inTrance = false; D[e.who].tr = 0;
        if (!o.quiet) UI.note(E.unit(e.who).name + '’s Trance fades.', 1.3);
      }
    }

    // ---------- melee: a blow lands on a foe ----------
    function strikeFx(t, big, color, rot) {
      const p = chest(t);
      FX.slash(p, color || 0xffffff, rot === undefined ? rnd(-0.6, 2.6) : rot, big ? 1.3 : 1.05, 0.3); FX.burst(p, [1, 0.95, 0.8], big ? 40 : 26, big ? 4 : 3.2); FX.flashLight(p, 0xfff1d0, big ? 3 : 2, 0.2);
      SND.sfx.strike(big ? 1.2 : 0.9, color); addShake(big ? 9 : 5); hitStop(big ? 0.11 : 0.06);
      if (big && BF && t.pos) BF.impact(t.pos, 0.55);
    }
    // a hero's move that runs up to its foe, plays its motion, lands each blow at the motion's hit times, and runs back
    async function melee(h, t, ev, act, dist, o) {
      o = o || {};
      shotBoth(h.pos, t.pos, 1.12, 2.5);
      await runUp(h, t, dist);
      // fight-camera: with the moving camera, a blow at a giant is seen as any two at grips are (the witch whole, the giant as
      // far as FRAMING.loom); it was a wide shot of the whole party and three quarters of the giant's height
      if (t.tall > 3 && DIR.free) shotBoth(h.pos, t.pos, 1.1, 3);
      else if (t.tall > 3) shotFit([{ x: h.pos.x, y: 0, z: h.pos.z }, { x: h.pos.x, y: 2.2, z: h.pos.z }, { x: t.pos.x, y: 0, z: t.pos.z }, { x: t.pos.x, y: t.tall * 0.75, z: t.pos.z }], 1.1, 3);
      else shotAt(mid(h.pos, t.pos), o.zoom || 1.8, 3);
      h.aim = t; const m = h.m; m.play(act, true);
      const H = m.ACTIONS[act].hits;
      for (let k = 0; k < H.length; k++) {
        await untilP(m, H[k] - 0.04); SND.sfx.swing(h.key);
        await untilP(m, H[k]);
        if (!ev.has() || countering(ev)) continue;
        if (ev.peek().t === 'miss') { ev.show(); continue; }
        const tgt = F[ev.peek().to] || t, big = k === H.length - 1 && (o.bigLast || H.length > 1);
        strikeFx(tgt, big || o.big, o.color, o.rots ? o.rots[k] : undefined);
        ev.show({ big: big || o.big });
      }
      await until(() => !m.busy);
      h.aim = null;
      await counterBlow(h, ev);
      ev.rest();
      if (E.over === 'win') return;
      await goHome(h);
    }
    // Warden's Vow: a physical blow on Halcyon in her stance brings her counter, after the hero's own blows
    const countering = (ev) => ev.list.some((e) => e.t === 'counter') && ev.peek() && ev.peek().t === 'hit' && E.unit(ev.peek().to).side === 'hero';
    async function counterBlow(h, ev) {
      const c = ev.list.find((e) => e.t === 'counter'); if (!c || !ev.has()) return;
      const f = F[c.who]; if (!f) return;
      UI.banner('Warden’s Vow: Counter', 1.4);
      faceTo(f, h); shotAt(mid(h.pos, f.pos), 1.7, 3);
      f.aim = h; f.m.play('counter', true); SND.sfx.bladeSwing();
      await untilP(f.m, f.m.ACTIONS.counter.hits[0]);
      const p = chest(h);
      FX.slash(p, 0x9ec4ff, rnd(-0.6, 2.6), 1.2, 0.3); FX.burst(p, [0.6, 0.75, 1], 32, 3.4); FX.flashLight(p, 0x8fb8ff, 3, 0.3);
      SND.sfx.bladeHit(1.1); addShake(9); hitStop(0.09);
      ev.show();
      await until(() => !f.m.busy); f.aim = null;
      if (E.unit(f.key).vow > 0 && !E.over) f.m.play('vowStance', true);
    }

    // ---------- Io ----------
    const IO_MOVES = {
      // her plain attack is her own Harvest Crescent: the sickle's cut lands 1.4 m in front of her
      attack: (h, t, ev) => melee(h, t, ev, 'combo', 1.4, { rots: [-0.5, 2.5, 0.15] }),
      async flame(h, t, ev) {
        faceTo(h, t); shotBoth(h.pos, t.pos, 1.05, 2.5); await wait(0.15);
        const m = h.m; m.play('throw', true); SND.sfx.witchfire();
        await untilP(m, m.ACTIONS.throw.cues[0]);
        const proj = { from: m.flamePos(V()), dur: 0.5, arc: 0.45, color: 0xe08cff, halo: 0x9a3cff, size: 0.34, trail: [0.8, 0.35, 1], light: 0xb455ff, lightI: 3 };
        if (ev.peek() && ev.peek().t === 'miss') { FX.projectile(Object.assign(proj, { to: () => chest(t).add(new THREE.Vector3(0.9, 0.4, 0.6)) })); await wait(0.45); ev.show(); }
        else {
          await FX.projectile(Object.assign(proj, { to: () => chest(t) }));
          const p = chest(t);
          FX.burst(p, [0.85, 0.4, 1], 60, 4.2); FX.ring(t.pos, 0xc060ff, 0.2, 1.9, 0.6, 0.9); FX.flashLight(p, 0xc070ff, 4, 0.4, 7);
          SND.sfx.witchfireBurst(0.8); addShake(10); hitStop(0.1); ev.show({ big: true });
        }
        await until(() => !m.busy); ev.rest();
      },
      async crescent(h, t, ev) {
        faceTo(h, t); shotAt(h.pos, 1.55, 2.5);
        const m = h.m, C = m.ACTIONS[m.witch ? 'e_raise' : 'crescent'].cues; m.play(m.witch ? 'e_raise' : 'crescent', true); SND.sfx.moonBlades();
        await untilP(m, C[0]);
        const list = FX.blades(() => chest(h), 5);
        await untilP(m, C[1]); shotBoth(h.pos, t.pos, 1.05, 3);
        const hits = [];
        for (let i = 0; i < 5; i++) {
          SND.sfx.moonBladeFly();
          hits.push(FX.launchBlade(list[i], () => chest(t), 0.32).then(() => {
            if (!ev.has()) return;
            if (ev.peek().t === 'miss') { ev.show(); return; }
            const p = chest(t); FX.slash(p, 0xcfe0ff, rnd(0, TAU), 0.9, 0.25); FX.burst(p, [0.7, 0.8, 1], 18, 2.8);
            SND.sfx.moonBladeHit(0.7); addShake(4); hitStop(0.04); ev.show();
          }));
          await wait(0.13);
        }
        await Promise.all(hits); await until(() => !m.busy); ev.rest();
      },
      async briars(h, t, ev) {
        faceTo(h, t); shotBoth(h.pos, t.pos, 1.05, 2.5); await wait(0.12);
        const m = h.m; m.play('briar', true); SND.sfx.rootCast();
        await untilP(m, m.ACTIONS.briar.cues[0]);
        shotAt(t.pos, 1.45, 3.2);
        FX.sigil(t.pos, 0xc070ff, 2.4, 1.8, 2); FX.briars(t.pos, 1.7);
        FX.burst(new THREE.Vector3(t.pos.x, 0.25, t.pos.z), [0.75, 0.35, 1], 50, 3, { up: 1 });
        SND.sfx.briarsRise(); await untilP(m, m.ACTIONS.briar.hits[0]);
        FX.flashLight(chest(t), 0xb455ff, 3, 0.4); SND.sfx.thornHit(1.1); addShake(10); hitStop(0.08);
        ev.show();
        await until(() => !m.busy); ev.rest();
      },
      // in her Trance (Twin Moons) the heal lands on both
      async mend(h, t, ev) {
        const all = healed(ev);
        if (all.length > 1) shotField(2.5); else shotAt(t.pos, 1.8, 2.5);
        const m = h.m; m.play('mend', true); SND.sfx.mend();
        for (const f of all) { FX.rise(() => f.pos, [0.6, 1, 0.75], 1.5, 40, 0.55); FX.sigil(f.pos, 0xb8ffd0, 1.8, 1.8, 1.5); }
        await untilP(m, m.ACTIONS.mend.hits[0]);
        while (ev.peek() && ev.peek().t === 'heal') { FX.burst(chest(F[ev.peek().to]), [0.6, 1, 0.75], 30, 2, { up: 1 }); ev.show(); }
        await until(() => !m.busy); ev.rest();
      },
      async waxing(h, t, ev) {
        const W2 = IOS.SPELLS.waxing, m = h.m, mv = m.witch ? 'summon' : 'mend', dur = m.ACTIONS[mv].dur;
        shotField(2.5);
        m.play(mv, true); SND.sfx.waxingLight();
        const allies = living('hero');
        await untilP(m, W2.cues[0]);
        const p = allies.length > 1 ? mid(allies[0].pos, allies[1].pos) : h.pos;
        IOS.waxingLight({ sky: () => V().set(p.x, 2.9, p.z), allies: allies.map((f) => () => chest(f)), landIn: (W2.hits[0] - W2.cues[0]) * dur });
        await untilP(m, W2.hits[0]);
        while (ev.peek() && ev.peek().t === 'heal') ev.show();
        await until(() => !m.busy); ev.rest();
      },
      async moonsteel(h, t, ev) {
        const M2 = IOS.SPELLS.moonsteel, m = h.m, dur = m.ACTIONS.cast.dur;
        faceTo(h, t); shotBoth(h.pos, t.pos, 1.05, 2.5);
        m.play('cast', true); SND.sfx.blessCast();
        await untilP(m, M2.cues[0]);
        const T1 = V(), blade = t.key === 'jester' ? (A2, B2) => { t.m.anchor('handR', B2); t.m.anchor('bells', A2); A2.sub(B2).multiplyScalar(1.6).add(B2); } : (A2, B2) => { t.m.anchor('blade', T1); t.m.anchor('hit', B2); A2.copy(T1).sub(B2).multiplyScalar(0.8172).add(T1); };
        IOS.moonsteel({ palm: () => h.m.flamePos(V()), blade, releaseIn: (M2.cues[1] - M2.cues[0]) * dur, landIn: (M2.hits[0] - M2.cues[0]) * dur, glowFor: M2.glow });
        await untilP(m, M2.hits[0]);
        SND.sfx.moonsteel(); ev.rest();
        await until(() => !m.busy);
      },
      // Harvest Moon: a warm full moon swells over her palm and sinks into Sol; her blade glows amber
      async harvest(h, t, ev) {
        const M2 = IOS.SPELLS.harvest, m = h.m, dur = m.ACTIONS.cast.dur;
        faceTo(h, t); shotBoth(h.pos, t.pos, 1.05, 2.5);
        m.play('cast', true); SND.sfx.blessCast();
        await untilP(m, M2.cues[0]);
        const T1 = V(), blade = t.key === 'jester' ? (A2, B2) => { t.m.anchor('handR', B2); t.m.anchor('bells', A2); A2.sub(B2).multiplyScalar(1.6).add(B2); } : (A2, B2) => { t.m.anchor('blade', T1); t.m.anchor('hit', B2); A2.copy(T1).sub(B2).multiplyScalar(0.8172).add(T1); };
        IOS.harvestMoon({ palm: () => h.m.flamePos(V()), chest: () => chest(t), feet: () => t.pos, blade, releaseIn: (M2.cues[1] - M2.cues[0]) * dur, landIn: (M2.hits[0] - M2.cues[0]) * dur, glowFor: M2.glow });
        await untilP(m, M2.hits[0]);
        SND.sfx.harvestMoon(); ev.rest();
        await until(() => !m.busy);
      },
      async defend(h, t, ev) {
        UI.banner('Defend'); h.m.guard(true); S.guard[h.key] = true; SND.sfx.ioGuard();
        const f = firstFoe(); if (f) faceTo(h, f);
        FX.shield(true, h.pos, f ? faceYaw(h.pos, f.pos) : h.yaw);
        await wait(0.6); ev.rest();
      },
      async moonlight(h, t, ev) {
        UI.cinematic(true); UI.vignette(0.55);
        shotAt(h.pos, 1.5, 2);
        const m = h.m, A2 = m.ACTIONS.moon; m.play('moon', true); SND.sfx.moonlight();
        await untilP(m, A2.cues[0]);
        shotAt(t.pos, 1.3, 3.2);
        await untilP(m, A2.cues[1]);
        FX.beam(t.pos, 0xe6eeff, 3.4, 14, 1.9); FX.sigil(t.pos, 0xdfe9ff, 3.4, 2.1, 3);
        for (let k = 0; k < A2.hits.length; k++) {
          await untilP(m, A2.hits[k]);
          if (!ev.has()) break;
          const p = chest(t);
          FX.burst(p, [0.85, 0.92, 1], 70, 5, { spread: 0.3 }); FX.ring(t.pos, 0xe6eeff, 0.3, 3.2, 0.7, 1); FX.flashLight(p, 0xe8f0ff, 6, 0.5, 9);
          UI.flash('#ffffff', 0.75 - k * 0.2, 0.35); SND.sfx.moonlightHit(1.1); addShake(14); hitStop(0.12);
          ev.show({ big: true, quiet: true });
        }
        await until(() => !m.busy);
        ev.rest({ quiet: true });
        UI.vignette(0); if (!E.over) UI.cinematic(false);
      },
      // ---- Herbcraft: her own Moon Faire spells, each built to land a set distance in front of her (her model's near) ----
      async thorn(h, t, ev) {
        const m = h.m, A = m.ACTIONS.thorn;
        await runUp(h, t, A.near || 1.4, 3.2); await wait(0.15); shotBoth(h.pos, t.pos, 1.2, 2.5);
        m.play('thorn', true); SND.sfx.thornwakeCast();
        await untilP(m, A.cues[0]); SND.sfx.briarsRise();
        await untilP(m, A.hits[0]);
        if (ev.has()) { const p = chest(t); FX.burst(p, [0.75, 0.35, 1], 50, 3.5); FX.flashLight(p, 0xb455ff, 4, 0.4); SND.sfx.thornHit(1.1); addShake(10); hitStop(0.08); ev.show({ big: true }); }
        await until(() => !m.busy || m.progress > 0.62); ev.rest(); await goHome(h);
      },
      async salve(h, t, ev) {
        const m = h.m, A = m.ACTIONS.salve;
        if (t && t !== h) { await runUp(h, t, A.near || 1.3, 3.2); await wait(0.15); shotBoth(h.pos, t.pos, 1.2, 2.5); } else shotAt(h.pos, 1.6, 2.5);
        m.play('salve', true); SND.sfx.salveOpen();
        await untilP(m, A.hits[0]); SND.sfx.salve(); ev.show();
        await until(() => !m.busy); ev.rest(); await goHome(h);
      },
      async garden(h, t, ev) {
        const m = h.m, A = m.ACTIONS.garden; if (!STAGED.on) h.tyaw = 0.3; shotField(2.5); // Experiment: (the witches face the foes) she keeps facing the foes; was turned to a set angle (0.3), which in this arena is side-on to them
        m.play('garden', true); SND.sfx.seedSow();
        await untilP(m, A.hits[0]); SND.sfx.gardenBloom(); while (ev.peek() && ev.peek().t === 'heal') ev.show();
        await until(() => !m.busy); ev.rest(); h.tyaw = h.home.yaw;
      },
      async revive(h, t, ev) {
        const m = h.m, A = m.ACTIONS.revive;
        if (t && t !== h) { await runUp(h, t, A.near || 1.3, 3.2); await wait(0.15); }
        shotAt(h.pos, 1.5, 2.5);
        m.play('revive', true); SND.sfx.rootCall();
        await untilP(m, A.hits[0]); SND.sfx.rootboundReturn(); ev.show();
        await until(() => !m.busy); ev.rest(); await goHome(h);
      },
      async cradle(h, t, ev) {
        UI.banner('Bramble Cradle'); const m = h.m; const f = firstFoe(); if (f) faceTo(h, f);
        shotAt(h.pos, 1.5, 2.5); m.play('cradle', true); SND.sfx.brambleCradle();
        await untilP(m, 0.4); ev.rest();
      },
      // her own summon: a seed becomes a stag of living wood that charges the foe and bursts into vines
      async guardian(h, t, ev) {
        UI.banner('Summon: Elderwood Guardian', 2.8); UI.cinematic(true); UI.vignette(0.45);
        const m = h.m, A = m.ACTIONS.guardian;
        await runUp(h, t, A.near || 1.8, 3.2); await wait(0.2);
        shotFit([h.pos, t.pos, { x: h.pos.x, y: 3, z: h.pos.z }], 1, 2);
        m.play('guardian', true); SND.sfx.prayer('guardian');
        await untilP(m, A.cues[0]); SND.sfx.guardianGrow(); shotAt(h.pos, 1.5, 2);
        await untilP(m, A.cues[1]); SND.sfx.guardianCharge(); shotBoth(h.pos, t.pos, 1.15, 3);
        await untilP(m, A.hits[0]);
        if (ev.has()) { const p = chest(t); FX.burst(p, [0.7, 1, 0.6], 80, 5); FX.flashLight(p, 0xb8ffb0, 6, 0.5, 8); UI.flash('#e8ffd8', 0.4, 0.4); SND.sfx.guardianBurst(1.3); addShake(16); hitStop(0.12); ev.show({ big: true }); }
        await until(() => !m.busy); ev.rest(); UI.vignette(0); UI.cinematic(false); await goHome(h);
      },
      lunara: (h, t, ev) => summonLunara(h, t, ev),
      envoi: (h, t, ev) => summonEnvoi(h, t, ev),
      flee: (h, t, ev) => flee(h, t, ev),
    };
    // whoever a move heals, from its events
    const healed = (ev) => { const ks = new Set(ev.list.filter((e) => e.t === 'heal').map((e) => e.to)); const out = [...ks].map((k) => F[k]).filter(Boolean); return out.length ? out : [io()]; };

    // ---------- the Jester (Moon Faire's moves, on her own model) ----------
    // She turns her casting side (her left) to her target, as on her own pages; her model knows how far off it stands
    const jAim = (h, t) => { const dx = t.pos.x - h.pos.x, dz = t.pos.z - h.pos.z; h.tyaw = Math.atan2(-dz, dx); h.m.targetDist = Math.hypot(dx, dz); if (KORE_FACES && h.key === 'jester') { h.kfT = faceYaw(h.pos, t.pos); h.kfLive = true; } }; // Experiment: (Kore faces her target) kfT: the way her body is to face while her frame is side-on (koreTurn, below)
    // Experiment: (Kore faces her target, Dec 8, 2026) Christopher: "the witches should be facing the foes"; "Yes kores body Not being
    // side on when she casts". Her model still casts to its left, so her frame (root) is still turned side-on and every effect
    // is placed as before; what is new is that her body is turned back toward her target inside that frame (jester_kit.js,
    // turnPose). Each frame: the way her body faces glides (as fast as her frame turns) to her target while she is aimed, and
    // after the cast to the way her frame is being sent (home); the difference between the two is the turn her model is
    // given. Her frame and her body turn against each other at the same speed, so on the field she simply keeps facing the foe.
    // ARENA_KORE = 'old' (the page's ?kore=old) leaves all of this out: the side-on casting as it was.
    const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    function koreTurn(f, dt) {
      if (!f.kfLive) { f.kfY = f.yaw; return; }                         // (waiting: the way she faces is remembered, to start the next cast's turn from)
      if (f.tyaw === f.home.yaw) f.kfT = null;                         // the cast is over: her frame has been sent home
      if (f.kfB == null) f.kfB = f.kfY != null ? f.kfY : f.yaw;       // her body starts from where she faced before her frame began to turn
      f.kfB += wrapA((f.kfT != null ? f.kfT : f.tyaw) - f.kfB) * Math.min(1, dt * 10);      // (after the cast: straight to where her frame is going, so she does not swing away and back)
      let tau = wrapA(f.kfB - f.yaw);
      if (f.kfT == null && Math.abs(tau) < 0.004) { tau = 0; f.kfB = null; f.kfLive = false; }
      f.m.turn = tau;
    }
    async function jesterCast(h, t, ev, anim, o) {
      o = o || {};
      if (t && t !== h) jAim(h, t); else { h.m.targetDist = 0; const f = firstFoe(); if (f) jAim(h, f); if (h.kfLive) { const fs = living('foe').filter((g) => g.m.root.visible); if (fs.length) h.kfT = faceYaw(h.pos, centerOf(fs.map((g) => g.pos))); } } // Experiment: (Kore faces her target) no single target: her body faces the middle of the foes
      await wait(0.25);
      if (t && t !== h) shotBoth(h.pos, t.pos, 1.1, 2.5); else shotAt(h.pos, 1.6, 2.5);
      const m = h.m, A = m.ACTIONS[anim]; m.play(anim, true); if (o.sfx) SND.sfx[o.sfx]();
      const hits = A.hits.length ? A.hits : [0.5];
      for (let k = 0; k < hits.length; k++) {
        await untilP(m, hits[k]);
        if (!ev.has()) continue;
        if (ev.peek().t === 'miss' || ev.peek().t === 'heal') { ev.show(); continue; }
        const tg = F[ev.peek().to] || t; strikeFx(tg, o.big, 0xffd890); SND.sfx.chainLash(0.9); addShake(6); hitStop(0.05); ev.show({ big: o.big });
      }
      await until(() => !m.busy); ev.rest(); h.tyaw = h.home.yaw;
    }
    // Sealed Fate, and Curtain Call when it leaves no foe standing: the seal closes on the sealed foe, its end runs out along
    // the ground to wound every other foe, and at a Curtain Call the night closes over the show and her fallen friends get up.
    // She glows purple through it (Chris: "the Jester doing Curtain Call ... glowing purple or purple mist or pixel particles")
    async function sealedFate(h, t, ev, curtain) {
      curtain = curtain || ev.list.some((e) => e.t === 'curtain');
      const anim = curtain ? 'g_curtain' : 'g_seal', m = h.m, A = m.ACTIONS[anim];
      m.game.others = foes.filter((f) => f !== t && D[f.key].hp > 0 && !f.out).map((f) => ({ x: f.pos.x, z: f.pos.z, h: f.tall }));
      m.game.friends = heroes.filter((x) => D[x.key].hp <= 0).map((x) => ({ x: x.pos.x, z: x.pos.z }));
      UI.banner(curtain ? 'Curtain Call' : 'Sealed Fate', curtain ? 3.2 : 2.2);
      if (curtain) { UI.cinematic(true); UI.vignette(0.5); h.glowHold = true; SND.sfx.curtainCall(); }
      jAim(h, t); await wait(0.3);
      shotFit(standing().map((f) => ({ x: f.pos.x, y: f.tall, z: f.pos.z })).concat(standing().map((f) => f.pos)), 1, 2);
      m.play(anim, true); SND.sfx.sealBegin(curtain);
      const H = A.hits, at = (i) => H[Math.min(i, H.length - 1)] || 0.5;
      await untilP(m, at(1));                                           // the seal closes: the sealed foe is ended
      if (ev.has()) { UI.flash('#c080ff', 0.45, 0.5); SND.sfx.fateEnds(1.2); addShake(12); hitStop(0.1); ev.show({ big: true }); word(t, 'Ended', 'weak'); }
      await untilP(m, at(2));                                           // its end runs out to every other foe
      while (ev.peek() && ev.peek().t === 'hit') { ev.show(); SND.sfx.fateRipple(0.8); }
      if (curtain) { await untilP(m, at(5)); SND.sfx.curtainBow(); }            // the fallen get up
      ev.rest();
      await until(() => !m.busy);
      h.glowHold = false; if (curtain) { UI.vignette(0); UI.cinematic(false); }
      h.tyaw = h.home.yaw;
    }
    const JESTER_MOVES = {
      rebuke: (h, t, ev) => jesterCast(h, t, ev, 'g_rebuke', { sfx: 'bellFlail' }),
      jab: (h, t, ev) => jesterCast(h, t, ev, 'taunt_attack', { sfx: 'jesterJab' }),
      hheal: (h, t, ev) => jesterCast(h, h, ev, 'taunt_heal', { sfx: 'jesterHeal' }),
      seal: (h, t, ev) => sealedFate(h, t, ev, false),
      curtain: (h, t, ev) => sealedFate(h, t, ev, true),
      flee: (h, t, ev) => flee(h, t, ev),
    };

    // ---------- Coven: Europa, the Fox, and Callisto, the Ranger (Moon Faire's moves, on their own models) ----------
    // Europa turns her casting side to her target as Kore does (her model was made from Kore's), and plays each move of
    // Moon Faire's engine with the move of hers Moon Faire's fight uses (game/fight/actors.js). Two have no move of their own
    // there yet and borrow one, as there: Stitch plays Blue Mischief, Pins and Needles plays the Moon's Little Lie.
    // Their sounds are the battle's own, borrowed (none was made for them): Chris's to change.
    const blowFx = (tg, big, color) => { strikeFx(tg, big, color); };
    async function foxCast(h, t, ev, anim, o) {
      o = o || {};
      const m = h.m;
      if (o.near && t && t !== h) { await runUp(h, t, o.near, 3.4); await wait(0.1); }
      if (t && t !== h) jAim(h, t); else { m.targetDist = 0; const f = firstFoe(); if (f) jAim(h, f); }
      await wait(0.2);
      if (o.field) shotField(2.5); else if (t && t !== h) shotBoth(h.pos, t.pos, 1.1, 2.5); else shotAt(h.pos, 1.6, 2.5);
      const A = m.ACTIONS[anim]; m.play(anim, true); if (o.sfx) SND.sfx[o.sfx]();
      const hits = A.hits.length ? A.hits : [0.55];
      for (let k = 0; k < hits.length; k++) {
        await untilP(m, hits[k]);
        if (o.all) { while (ev.peek() && ev.peek().t === 'hit') { const tg = F[ev.peek().to]; if (tg) blowFx(tg, false, o.color); ev.show(); } continue; }
        if (!ev.has()) continue;
        if (ev.peek().t === 'miss' || ev.peek().t === 'heal') { ev.show(); continue; }
        const tg = F[ev.peek().to] || t; blowFx(tg, o.big, o.color); if (o.hitSfx) SND.sfx[o.hitSfx](1); ev.show({ big: o.big });
      }
      await until(() => !m.busy); ev.rest(); h.tyaw = h.home.yaw;
      if (o.near) await goHome(h);
    }
    const FOX_MOVES = {
      fangs: (h, t, ev) => foxCast(h, t, ev, 'hemline_fangs', { near: 2.3, sfx: 'swing', hitSfx: 'thornHit', color: 0xbfe8ff }),
      stitch: (h, t, ev) => foxCast(h, t, ev, 'blue_mischief', { sfx: 'witchfire', hitSfx: 'witchfireBurst', color: 0x7fb8ff, big: true }),
      needles: (h, t, ev) => foxCast(h, null, ev, 'moons_little_lie', { field: true, sfx: 'moonBlades', color: 0xd8e4ff, all: true }),
      async cloth(h, t, ev) { await foxCast(h, t, ev, 'same_cloth', { sfx: 'moonsteel' }); if (t) word(t, 'Same Cloth', 'heat'); },
      async quilt(h, t, ev) { await foxCast(h, null, ev, 'crazy_quilt', { field: true, sfx: 'harvestMoon' }); },
      async decoy(h, t, ev) { await foxCast(h, h, ev, 'borrowed_face', { sfx: 'blessCast' }); },
      async flee(h, t, ev) { h.m.play('slip_stitch', true); await flee(h, t, ev); },
    };
    // Callisto draws from her back and looses at her left (screen right), as on her own page: she turns her left side to
    // the target. Her own arrow flies a set way from her model; a bolt of light carries it the rest of the way to its foe
    const rAim = (h, t) => { const dx = t.pos.x - h.pos.x, dz = t.pos.z - h.pos.z; h.tyaw = Math.atan2(-dz, dx); };
    async function rangerShot(h, t, ev, anim) {
      const m = h.m, A = m.ACTIONS[anim];
      if (t) rAim(h, t); await wait(0.25);
      if (t) shotBoth(h.pos, t.pos, 1.05, 2.5);
      m.play(anim, true); SND.sfx.swing(h.key);
      for (let k = 0; k < A.hits.length; k++) {
        await untilP(m, A.hits[k] - 0.26 / A.dur);                       // her arrow leaves her bow about a quarter of a second before it lands
        const e = ev.peek(), tg = (e && F[e.to]) || t;
        if (tg) { FX.projectile({ from: m.anchor('handL', V()), to: () => chest(tg), dur: 0.26, arc: 0.15, color: 0xffffff, halo: 0xbfd8ff, size: 0.1, trail: [0.8, 0.88, 1] }); SND.sfx.moonBladeFly(); }
        await untilP(m, A.hits[k]);
        if (!ev.has()) continue;
        if (ev.peek().t === 'miss') { ev.show(); continue; }
        const tg2 = F[ev.peek().to] || t; blowFx(tg2, k === A.hits.length - 1 && A.hits.length > 1, 0xdfe8ff); SND.sfx.moonBladeHit(); ev.show({ big: A.hits.length > 1 });
      }
      await until(() => !m.busy); ev.rest(); h.tyaw = h.home.yaw;
    }
    const RANGER_MOVES = {
      bow: (h, t, ev) => rangerShot(h, t, ev, 'draw'),
      gem: (h, t, ev) => rangerShot(h, t, ev, 'shots'),
      flee: (h, t, ev) => flee(h, t, ev),
    };

    // ---------- Sol ----------
    const SOL_MOVES = {
      attack: (h, t, ev) => melee(h, t, ev, 'combo', 1.3, { rots: [-0.5, 2.5, 0.15], color: 0xffd9a0 }),
      flareCut: (h, t, ev) => melee(h, t, ev, 'flareCut', 1.5, { big: true, color: 0xffb060, zoom: 1.7 }),
      sunder: (h, t, ev) => melee(h, t, ev, 'sunder', 1.4, { big: true, color: 0xffc880 }),
      emberRush: (h, t, ev) => melee(h, t, ev, 'emberRush', 2.7, { color: 0xff9a40, zoom: 1.5, bigLast: true }),
      solarCrest: (h, t, ev) => melee(h, t, ev, 'solarCrest', 2.1, { big: true, color: 0xffe08a, zoom: 1.4 }),
      daybreak: (h, t, ev) => melee(h, t, ev, 'daybreak', 1.4, { color: 0xfff0b0, bigLast: true }),
      async highNoon(h, t, ev) {
        UI.cinematic(true); UI.vignette(0.45);
        await melee(h, t, ev, 'highNoon', 2.6, { color: 0xfff6c8, bigLast: true, zoom: 1.4 });
        UI.flash('#fff3d0', 0.6, 0.5);
        UI.vignette(0); if (!E.over) UI.cinematic(false);
      },
      flee: (h, t, ev) => flee(h, t, ev),
      async guard(h, t, ev) {
        UI.banner('Guard'); SND.sfx.guard();
        const f = firstFoe(); if (f) faceTo(h, f);
        h.m.play('guardStep', true); h.m.guard(true); S.guard[h.key] = true;
        await until(() => !h.m.busy); ev.rest();
      },
      // Kestrel Stoop, turn one: she springs up and hangs in the air; the stoop comes on her next turn
      async stoopRise(h, t, ev) {
        faceTo(h, t); shotFit([h.pos, t.pos, { x: h.pos.x, y: 4.6, z: h.pos.z }], 1, 2.4);
        h.aimAt = t; h.m.play('stoopRise', true); SND.sfx.swish();
        await untilP(h.m, 0.95);
        UI.note('Sol hangs in the air like a kestrel, out of reach. She stoops on her next turn.', 2.2);
        ev.rest();
      },
      async stoop(h, t, ev) {
        D[h.key].aloft = false;
        faceTo(h, t); shotFit([h.pos, t.pos, { x: h.pos.x, y: 4.2, z: h.pos.z }], 1, 3);
        h.aim = t; h.m.play('stoop', true); SND.sfx.swish();
        await untilP(h.m, h.m.ACTIONS.stoop.hits[0]);
        if (ev.has() && !countering(ev)) { const p = chest(t); strikeFx(t, true, 0xffe8a0); FX.ring(t.pos, 0xffd070, 0.3, 3.5, 0.7, 1); FX.flashLight(p, 0xffe0a0, 6, 0.5, 8); UI.flash('#fff1c8', 0.55, 0.35); SND.sfx.boom(1.2); addShake(16); ev.show({ big: true }); }
        await until(() => !h.m.busy); h.aim = null; h.aimAt = null;
        await counterBlow(h, ev); ev.rest();
        if (E.over !== 'win') await goHome(h);
      },
      // the story command in Halcyon's fights: Sol calls to her by the name Halcyon gave her, and Halcyon falters,
      // losing her next turn
      async kestrel(h, t, ev) {
        UI.cinematic(true); UI.vignette(0.4);
        faceTo(h, t); faceTo(t, h); shotBoth(h.pos, t.pos, 1.1, 2.4);
        h.m.play('kestrel', true); SND.sfx.chime();
        UI.msg(cfg.kestrelLine || 'Sol calls to her by the name she gave her: “Kestrel!”', true);
        await untilP(h.m, 0.45);
        t.m.play('stagger', true); word(t, 'Falters'); FX.ring(t.pos, 0xffd9a0, 0.2, 1.8, 0.7, 0.8);
        await until(() => !h.m.busy); await wait(1.4);
        UI.msg(shownName(E.unit(t.key)) + ' falters. She will lose her next turn.', true);
        await wait(1.8); UI.hideMsg();
        ev.rest();
        UI.vignette(0); UI.cinematic(false);
      },
    };

    // ---------- Flee: the party turns and runs; from a pack it can fail ----------
    async function flee(h, t, ev) {
      const e = ev.list.find((x) => x.t === 'flee'), ok = !!(e && e.ok);
      shotField(2); SND.sfx.flee();
      const runners = living('hero');
      for (const f of runners) { const away = { x: f.pos.x + (f.pos.x - firstFoe().pos.x) * 0.25, z: f.pos.z + (f.pos.z - firstFoe().pos.z) * 0.25 }; moveTo(f, away.x, away.z, ok ? 4.5 : 2.5); }
      await wait(ok ? 1.1 : 0.9);
      if (ok) UI.msg('The party gets away.', true);
      else { UI.note('Couldn’t get away!', 1.6); await Promise.all(runners.map((f) => goHome(f, 3))); }
      ev.rest();
    }

    // ---------- herbs, for either hero ----------
    async function useHerb(h, hd, ev) {
      UI.banner(hd.name);
      // Ember-star Lily warms the whole party; the others glow green on whoever they're for
      const warm = hd.herb === 'emberLily';
      const tg = warm ? living('hero') : ev.list.map((e) => F[e.to || e.who]).filter((f) => f && f.side === 'hero');
      if (h.key === 'io') h.m.play('cast', true);
      await wait(0.45);
      for (const t of tg.length ? [...new Set(tg)] : [h]) { FX.rise(() => t.pos, warm ? [1, 0.7, 0.35] : [0.75, 1, 0.8], 0.9, 30, 0.5); FX.sigil(t.pos, warm ? 0xffc070 : 0xd8ffe0, 1.4, 1.2, 1.2); }
      SND.sfx.herb(); await wait(0.4);
      ev.rest(); await wait(0.5);
    }

    // ---------- Trance ----------
    async function transform(h) {
      const isIo = h.key === 'io';
      const isJ = h.key === 'jester';
      UI.banner(isIo ? 'Lunar Trance' : isJ ? 'Doom Dance' : 'Dawnbreaker', 2.8); if (TRANCE_FX[h.key]) h.glowHold = true; UI.cinematic(true); UI.vignette(0.55); UI.tint(isIo ? 0.55 : 0.3);
      shotAt(h.pos, 1.95, 2.4);
      const m = h.m; m.play('transform', true); SND.sfx.tranceBegin(h.key, () => D[h.key].inTrance); if (isIo) SND.sfx.lunarTrance(); else SND.sfx[isJ ? 'doomDance' : 'fire']();
      if (isIo) { FX.sigil(h.pos, 0xdfe9ff, 2.3, 3.0, 2.5); FX.beam(h.pos, 0xe6eeff, 1.5, 12, 2.6); FX.spiral(() => chest(h), [0.8, 0.9, 1], 1.5, 90); }
      else { FX.sigil(h.pos, 0xffd28a, 2.3, 3.0, 2.5); FX.beam(h.pos, 0xffe6a8, 1.5, 12, 2.6); FX.spiral(() => chest(h), [1, 0.85, 0.5], 1.5, 90); }
      const cue = (m.ACTIONS.transform.cues && m.ACTIONS.transform.cues[0]) || 0.55;
      await untilP(m, cue);
      D[h.key].inTrance = true;
      const c = chest(h);
      FX.burst(c, isIo ? [0.85, 0.92, 1] : [1, 0.85, 0.5], 100, 4.8, { spread: 0.25 }); FX.ring(h.pos, 0xffffff, 0.3, 3.2, 0.8, 1);
      FX.flashLight(c, isIo ? 0xe8f0ff : 0xffe0a0, 5, 0.6, 7); UI.flash('#ffffff', 0.6, 0.45); SND.sfx.tranceBurst(0.7); SND.sfx.tranceShine(h.key); addShake(8);
      await until(() => !m.busy);
      h.glowHold = false;
      UI.msg(isIo ? 'The moon answers. She becomes Lunara’s vessel.' : isJ ? 'She dances inside the stars: every blow she lands writes Fate.' : 'Her blade burns white: the sun at its height.', true); await wait(1.2); UI.hideMsg();
      UI.vignette(0); UI.cinematic(false); UI.tint(0);
      h.tyaw = h.home.yaw;
    }

    // ---------- Lunara ----------
    // Io calls her up from the Moonwell; she rises and closes her wings over the party (the Embrace heals, revives
    // and shields), and waits behind the well for her strike on Io's next turn
    async function summonLunara(h, t, ev) {
      UI.banner('Summon: Lunara', 2.8);
      UI.cinematic(true); UI.vignette(0.6); UI.tint(0.6);
      if (!STAGED.on) h.tyaw = faceYaw(h.pos, LUN); shotAt(h.pos, 1.7, 2.4); // Experiment: (the witches face the foes) she calls Lunara facing the foes; was turned to the Moonwell
      const m = h.m; m.play('summon', true); SND.sfx.prayer('lunara');
      FX.sigil(h.pos, 0xd8c8ff, 1.9, 2.6, -2);
      await untilP(m, m.ACTIONS.summon.cues[0]);
      await FX.projectile({ from: m.flamePos(V()), to: new THREE.Vector3(WELL.x, 1.1, WELL.z), dur: 0.7, arc: 1.7, color: 0xffffff, halo: 0xcfe0ff, size: 0.26, trail: [0.85, 0.9, 1], light: 0xe6eeff, lightI: 3 });
      shotAt(WELL, 1.5, 2.6);
      SND.sfx.moonwellWake(); SND.sfx.wellSurge(0.6);
      FX.ring(WELL, 0xe6eeff, 0.2, 2.6, 0.7, 1); FX.ring(WELL, 0xbfd6ff, 0.2, 4.2, 1.2, 0.8); FX.sigil(WELL, 0xdfe9ff, 4.4, 4.8, 1.2);
      FX.geyser(WELL, 2.6, [0.85, 0.9, 1]); FX.beam(WELL, 0xe6eeff, 2.4, 14, 2.4);
      for (const [dx, dz] of [[1.7, 1.0], [-1.7, 1.0], [1.7, -1.0], [-1.7, -1.0]]) FX.beam({ x: WELL.x + dx, z: WELL.z + dz }, 0xcfe0ff, 0.5, 10, 2.6);
      UI.flash('#dfe8ff', 0.5, 0.5); addShake(8);
      await wait(0.4);
      const L = LU.m;
      LU.pos.x = LUN.x; LU.pos.z = LUN.z; LU.yaw = LU.tyaw = 0.3;
      L.root.visible = true; if (L.fx) L.fx.visible = true; LU.shadow.visible = true; LU.on = true;
      L.play('appear', true);
      // the wide shot: the whole of her, the well and everyone in the fight
      shotFit(standing().map((f) => f.pos).concat([{ x: LUN.x, y: 4.6, z: LUN.z }, { x: LUN.x, y: 0, z: LUN.z }]), 1, 0.9);
      await untilP(L, L.ACTIONS.appear.cues[1]);
      FX.burst(L.anchor('head', V()), [0.75, 1, 0.88], 90, 4.5, { spread: 0.9 }); FX.ring(LUN, 0xdfffee, 0.4, 4.6, 0.9, 0.8);
      UI.flash('#ffffff', 0.45, 0.4); SND.sfx.lunaraRise(); SND.sfx.wingBeat(0.5); addShake(5);
      UI.msg('Lunara, the Pale Mother, rises from ' + SUMMON_FROM + '.', true);
      await until(() => !L.busy);
      UI.hideMsg();
      // the Embrace: her wings close over the party, then open: the party heals, the fallen rise, and blows are softened
      L.play('embrace', true); SND.sfx.lunaraEmbrace();
      await untilP(L, L.ACTIONS.embrace.cues[0]);
      FX.converge(() => L.anchor('chest', V()), [0.8, 1, 0.88], 1.0, 90);
      for (const f of heroes) FX.rise(() => f.pos, [0.75, 1, 0.85], 1.2, 40, 0.6);
      await untilP(L, L.ACTIONS.embrace.hits[0]);
      for (const f of heroes) { FX.sigil(f.pos, 0xd8ffe8, 1.7, 2.2, 1.5); FX.ring(f.pos, 0xd8ffe8, 0.2, 1.5, 0.8, 0.9); FX.burst(chest(f), [0.75, 1, 0.85], 30, 2, { up: 1 }); FX.flashLight(chest(f), 0xc8ffdc, 2.2, 0.8, 4); }
      while (ev.has()) ev.show();
      UI.msg(heroes.length > 1 ? 'Pale Mother’s Embrace: the party heals, and takes less harm until Lunara strikes.' : 'Pale Mother’s Embrace: Io heals, and takes less harm until Lunara strikes.', true);
      await until(() => !L.busy); await wait(0.9); UI.hideMsg();
      ev.rest();
      UI.vignette(0); UI.cinematic(false); UI.tint(0);
      h.tyaw = h.home.yaw;
    }
    // Silver Requiem: the moon gathers over her, six moonbeams fall on the foes, then Moonfall on Io's chosen foe
    async function lunaraStrike(ev) {
      const L = LU.m, R = L.ACTIONS.release;
      UI.banner('Lunara: Silver Requiem', 3.2); UI.cinematic(true); UI.vignette(0.75); UI.tint(0.65);
      shotFit(standing().map((f) => f.pos).concat([{ x: LUN.x, y: 5.2, z: LUN.z }]), 1, 2);
      L.play('charge', true); SND.sfx.requiemGather();
      const orbP = () => L.anchor('orb', V());
      FX.converge(orbP, [0.85, 0.9, 1], 1.9, 110); FX.rise(() => LUN, [0.85, 0.9, 1], 1.9, 50, 1.4);
      await until(() => !L.busy);
      L.play('release', true); SND.sfx.requiemRelease(); FX.burst(orbP(), [0.9, 0.95, 1], 50, 3.5);
      await untilP(L, R.cues[0]);
      // the engine lists six beams and then Moonfall; if the foes fell early, the list stops there
      const hits = ev.list.filter((e) => e.t === 'hit'), beams = Math.min(6, hits.length), moonfall = hits.length === 7 ? F[hits[6].to] : null;
      const sky = moonfall || F[(hits[hits.length - 1] || {}).to] || firstFoe();
      FX.projectile({ from: orbP(), to: () => new THREE.Vector3(sky.pos.x, 9.5, sky.pos.z), dur: 0.55, arc: 1.4, tex: L.moonTex, color: 0xffffff, halo: 0xcfe0ff, size: 1.0, trail: [0.8, 0.85, 1], light: 0xe6eeff, lightI: 4 });
      shotField(3);
      for (let k = 0; k < beams; k++) {
        await untilP(L, R.hits[k]);
        const t = F[ev.peek().to] || sky;
        const a = rnd(0, TAU), r = rnd(0.2, 0.8), p = { x: t.pos.x + Math.cos(a) * r, z: t.pos.z + Math.sin(a) * r * 0.8 };
        FX.beam(p, 0xe6eeff, 0.9, 12, 0.55); FX.ring(p, 0xe6eeff, 0.1, 1.2, 0.5, 0.9); FX.burst(new THREE.Vector3(p.x, 0.3, p.z), [0.8, 0.88, 1], 26, 3, { up: 1 });
        SND.sfx.moonbeamHit(0.8); addShake(6); hitStop(0.03); ev.show();
      }
      if (moonfall) {
        const t = moonfall;
        await untilP(L, R.cues[1]);
        UI.banner('Moonfall', 1.6); SND.sfx.moonfallDrop(); shotAt(t.pos, 1.15, 3);
        const dur = (R.hits[6] - R.cues[1]) * R.dur;
        FX.ring(t.pos, 0xdfe8ff, 3.5, 1.0, dur, 0.7); FX.moonfall(t.pos, L.moonTex, dur);
        await untilP(L, R.hits[6]);
        const p = chest(t);
        UI.flash('#ffffff', 1.0, 0.8); SND.sfx.moonfallImpact(1.5); SND.sfx.moonfallRing(1.0); addShake(22); hitStop(0.25);
        FX.beam(t.pos, 0xffffff, 5.4, 16, 1.6); FX.sigil(t.pos, 0xe6eeff, 4.8, 1.9, 3);
        for (const [r1, d, op] of [[5.5, 0.9, 1], [7.5, 1.3, 0.7], [3.5, 0.6, 1]]) FX.ring(t.pos, 0xffffff, 0.3, r1, d, op);
        FX.burst(p, [0.9, 0.95, 1], 160, 6.5, { spread: 0.6 }); FX.flashLight(p, 0xffffff, 10, 0.9, 13);
        ev.show({ big: true });
      }
      ev.rest();
      await wait(1.0);
      L.play('leave', true); FX.burst(L.anchor('head', V()), [0.75, 1, 0.88], 70, 3, { spread: 1.0 });
      if (!E.over) UI.msg('Lunara sinks back into ' + SUMMON_FROM + '.', true);
      await wait(1.6); UI.hideMsg();
      LU.on = false;
      UI.vignette(0); UI.tint(0); if (!E.over) UI.cinematic(false);
    }

    // ---------- Envoi, the Letter Wyrm (from Dawnroost on), after its bench stage (src/bench/stage-envoi.js) ----------
    // Io's letters fold into the wyrm, Sol's blade lights its heart lantern (spending all her Heat), the seal breaks and
    // it coils into the Folding Ward, which takes the next enemy attack whole. When Io's gauge next fills it wraps its
    // foe, burns from tail to head as a ring of fire and drops its heart for the Last Word; Io still takes her turn
    const ENV = { beam: null, beamPos: null, glow: [], sparks: [], ink: [], ward: null, V1: null, V2: null, V3: null };
    const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    function initEnvoi() {
      ENV.V1 = V(); ENV.V2 = V(); ENV.V3 = V();
      // Sol's blade light: a soft amber streak from her blade tip to the heart lantern, with sparks running along it
      const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x = c.getContext('2d');
      const gr = x.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, 'rgba(255,160,60,0)'); gr.addColorStop(0.32, 'rgba(255,190,100,0.55)'); gr.addColorStop(0.5, 'rgba(255,248,224,1)'); gr.addColorStop(0.68, 'rgba(255,190,100,0.55)'); gr.addColorStop(1, 'rgba(255,160,60,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 64, 8);
      const geo = new THREE.BufferGeometry(); ENV.beamPos = new Float32Array(12);
      geo.setAttribute('position', new THREE.BufferAttribute(ENV.beamPos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); geo.setIndex([0, 2, 1, 1, 2, 3]);
      ENV.beam = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: 0xffc070, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      ENV.beam.frustumCulled = false; ENV.beam.visible = false; ENV.beam.renderOrder = 4; scene.add(ENV.beam);
      const amber = radialTex('rgba(255,244,214,1)', 'rgba(255,170,70,0.5)', 'rgba(255,120,30,0)');
      const spr = (col) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: amber, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); q.visible = false; q.renderOrder = 5; scene.add(q); return q; };
      ENV.glow = [spr(0xffd08a), spr(0xffe0a8)];
      for (let i = 0; i < 7; i++) ENV.sparks.push(spr(0xffc070));
      // the dark splash when a blow lands on the ward: drops of the foe's darkness thrown off the paper
      const inkTex = radialTex('rgba(10,4,18,0.96)', 'rgba(26,10,40,0.6)', 'rgba(26,10,40,0)');
      for (let i = 0; i < 40; i++) { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: inkTex, color: i % 5 ? 0xffffff : 0x9dffc0, transparent: true, depthWrite: false, depthTest: false })); q.visible = false; q.renderOrder = 6; scene.add(q); ENV.ink.push({ s: q, v: V(), life: 0, max: 1, r: 0.2 }); }
      // where foes aim while the ward is up: the front of the coiled wall
      ENV.ward = { key: 'envoi', pos: { x: 0, z: 0 }, tall: 3, m: { anchor: (n, o) => EN.m.anchor('ward', o || V()) } };
    }
    function envoiHome() { EN.pos = { x: EN.home.x, z: EN.home.z }; EN.yaw = EN.tyaw = faceYaw(EN.home, firstFoe().pos) - 0.5; }
    function envoiHide() {
      EN.on = false; EN.m.reset(); EN.m.root.visible = false; if (EN.m.fx) EN.m.fx.visible = false; EN.shadow.visible = false;
      ENV.beam.visible = false; for (const q of ENV.glow.concat(ENV.sparks)) q.visible = false;
    }
    function stepEnvoi(dt, rdt) {
      const M = EN.m;
      if (EN.on || M.busy) {
        stepActor(EN, dt);
        M.root.position.set(EN.pos.x, 0, EN.pos.z); M.root.rotation.y = EN.yaw;
        if (M.state) {
          const t = EN.wrap && !EN.wrap.out ? EN.wrap : firstFoe();
          if (t) { const c = chest(t); M.state.target = { x: c.x, y: c.y, z: c.z }; M.state.reach = Math.max(2, Math.hypot(t.pos.x - EN.pos.x, t.pos.z - EN.pos.z)); }
        }
        M.animate(0, 0, clock.t, dt);
        EN.shadow.position.set(EN.pos.x, 0.006, EN.pos.z);
        M.anchor('ward', ENV.V1); ENV.ward.pos.x = ENV.V1.x; ENV.ward.pos.z = ENV.V1.z;
      }
      // the blade light, while the heart is lit
      const a = M.action, p = M.progress, s = F.jester || F.sol;
      const k = EN.on && a === 'summon' && s && !s.out ? smooth(0.405, 0.44, p) * (1 - smooth(0.49, 0.54, p)) : 0, on = k > 0.01;
      ENV.beam.visible = on; for (const q of ENV.glow.concat(ENV.sparks)) q.visible = on;
      if (on) {
        const V1 = s.m.anchor(s.key === 'jester' ? 'bells' : 'hit', ENV.V1), V2 = M.anchor('heart', ENV.V2), V3 = ENV.V3.subVectors(V2, V1);
        const side = V().subVectors(camera.position, V1).cross(V3).normalize().multiplyScalar(0.11 + 0.05 * k), P = ENV.beamPos;
        P[0] = V1.x - side.x; P[1] = V1.y - side.y; P[2] = V1.z - side.z; P[3] = V1.x + side.x; P[4] = V1.y + side.y; P[5] = V1.z + side.z;
        P[6] = V2.x - side.x; P[7] = V2.y - side.y; P[8] = V2.z - side.z; P[9] = V2.x + side.x; P[10] = V2.y + side.y; P[11] = V2.z + side.z;
        ENV.beam.geometry.attributes.position.needsUpdate = true; ENV.beam.material.opacity = k;
        const t = clock.t;
        ENV.glow[0].position.copy(V1); ENV.glow[0].scale.setScalar(0.7 + 0.15 * Math.sin(t * 23)); ENV.glow[0].material.opacity = k;
        ENV.glow[1].position.copy(V2); ENV.glow[1].scale.setScalar(1.6 * k + 0.2 * Math.sin(t * 17)); ENV.glow[1].material.opacity = k;
        ENV.sparks.forEach((q, i) => { const f = (t * 1.6 + i / ENV.sparks.length) % 1; q.position.copy(V1).addScaledVector(V3, f); q.position.y += Math.sin(f * Math.PI) * 0.25 * Math.sin(i * 2.1); q.scale.setScalar(0.22 + 0.1 * Math.sin(t * 31 + i)); q.material.opacity = k * Math.sin(f * Math.PI); });
      }
      // the splash's drops fall to the cobbles
      for (const d of ENV.ink) {
        if (!d.s.visible) continue;
        d.life += rdt; if (d.life >= d.max) { d.s.visible = false; continue; }
        d.v.y -= 7 * rdt; d.s.position.addScaledVector(d.v, rdt);
        if (d.s.position.y < 0.03) { d.s.position.y = 0.03; d.v.set(0, 0, 0); }
        const f = d.life / d.max; d.s.scale.setScalar(d.r * (1 + 1.4 * f)); d.s.material.opacity = 0.92 * (1 - f * f);
      }
      if (!EN.on && !M.busy && M.root.visible) envoiHide();
    }
    // a blow lands on the Folding Ward: it shudders, throws off the foe's darkness, and the party takes nothing
    function wardHit() {
      if (!EN || !EN.on) return;
      const p = EN.m.anchor('ward', V()), c = camera.position, tx = c.x - p.x, tz = c.z - p.z, tl = Math.hypot(tx, tz) || 1;
      EN.m.play('block', true);
      FX.ring(p, 0xffd9a0, 0.2, 2.2, 0.5, 1); FX.flashLight(p, 0xffc070, 3, 0.4);
      for (const d of ENV.ink) {
        const a = Math.random() * TAU, sp = 1.2 + Math.random() * 2.4;
        d.s.position.set(p.x + (Math.random() - 0.5) * 0.3, p.y + (Math.random() - 0.5) * 0.3, p.z + (Math.random() - 0.5) * 0.3);
        d.v.set(Math.cos(a) * sp + tx / tl * 1.8, 0.6 + Math.random() * 2.6, Math.sin(a) * sp + tz / tl * 1.8);
        d.life = 0; d.max = 0.7 + Math.random() * 0.6; d.r = 0.22 + Math.random() * 0.34; d.s.visible = true;
      }
      for (const h of reach()) word(h, 'Warded', 'ward');
      SND.sfx.wardHit(1.0); addShake(8); hitStop(0.08);
    }
    const envoiShot = (extra, k) => shotFit(standing().map((f) => f.pos).concat([{ x: EN.pos.x, y: 6.4, z: EN.pos.z }, { x: EN.pos.x, y: 0, z: EN.pos.z }], extra || []), 1, k || 1);
    async function summonEnvoi(h, t, ev) {
      const M = EN.m, A = M.ACTIONS.summon, s = F.jester || F.sol;
      UI.banner('Summon: Envoi', 2.8);
      UI.cinematic(true); UI.vignette(0.55); UI.tint(0.45);
      envoiHome(); EN.wrap = t;
      if (!STAGED.on) h.tyaw = faceYaw(h.pos, EN.pos); shotAt(h.pos, 1.7, 2.4); // Experiment: (the witches face the foes) she calls Envoi facing the foes; was turned to where Envoi lands
      h.m.play('summon', true); SND.sfx.prayer('envoi');
      FX.sigil(h.pos, 0xffd9a0, 1.9, 2.6, -2);
      await untilP(h.m, h.m.ACTIONS.summon.cues[0]);
      // the letters leave her hand and fold into the wyrm where it will stand
      await FX.projectile({ from: h.m.flamePos(V()), to: () => new THREE.Vector3(EN.pos.x, 1.6, EN.pos.z), dur: 0.6, arc: 1.2, color: 0xfff1d8, halo: 0xffb45a, size: 0.24, trail: [1, 0.85, 0.6], light: 0xffc890, lightI: 3 });
      M.root.visible = true; if (M.fx) M.fx.visible = true; EN.shadow.visible = true; EN.on = true;
      M.play('summon', true); SND.sfx.lettersFold();
      envoiShot(null, 1.2);
      UI.msg('Io’s letters to the dead fold into Envoi, the Letter Wyrm.', true);
      // the Jester's bells (Sol's blade, in Envoi) light the heart lantern as it wakes
      await untilP(M, 0.27);
      if (s && !s.out) { if (s.key === 'jester') { jAim(s, EN); s.m.play('g_rebuke', true); } else { s.tyaw = faceYaw(s.pos, EN.pos); s.m.play('flareCut', true); } SND.sfx.lanternSpark(); }
      await untilP(M, A.cues[0]);
      UI.hideMsg();
      const heat = Math.round(D.sol ? D.sol.heat : 0), u = E.unit('sol');
      if (s && D.sol && !(u && u.inTrance)) { D.sol.heat = 0; if (heat > 0) word(s, '−' + heat + ' Heat', 'heat'); }
      FX.ring(M.anchor('heart', V()), 0xffd08a, 0.2, 2.4, 0.6, 1); SND.sfx.heartLantern(0.6); addShake(5);
      UI.banner('Heart Lantern', 1.2);
      await untilP(M, A.hits[0]);
      FX.ring(M.anchor('seal', V()), 0xfff1c8, 0.2, 3, 0.7, 1); UI.flash('#fff1c8', 0.4, 0.35); SND.sfx.sealBreak(1.0); addShake(9);
      UI.banner('Seal Break', 1.2);
      await untilP(M, A.cues[1]);
      FX.ring(M.anchor('ward', V()), 0xffe0a8, 0.3, 3.6, 0.8, 0.9);
      UI.banner('Folding Ward', 1.6);
      UI.msg('The Folding Ward: Envoi will take the next attack whole.', true);
      await until(() => !M.busy); await wait(0.6); UI.hideMsg();
      ev.rest();
      UI.vignette(0); UI.cinematic(false); UI.tint(0);
      h.tyaw = h.home.yaw;
      if (s && !s.out) await goHome(s);
    }
    // Envoi is made (lore answer 11): after Dawnroost, Io admits she never burned her letters to the dead, folds them
    // into the wyrm, and Sol lights its heart at the living node. Between battles it folds away
    async function envoiMade() {
      const io = F.io, s = F.sol, M = EN.m, A = M.ACTIONS.summon;
      for (const h of heroes) if (D[h.key].hp <= 0) { h.m.play('rise', true); D[h.key].hp = 1; }
      await wait(0.6);
      UI.cinematic(true); UI.vignette(0.45);
      EN.pos = { x: EN.home.x, z: EN.home.z }; EN.yaw = EN.tyaw = faceYaw(EN.home, centerOf(heroes.map((h) => h.pos))) - 0.5;
      io.tyaw = faceYaw(io.pos, EN.pos); if (s) s.tyaw = faceYaw(s.pos, EN.pos);
      shotBoth(io.pos, EN.pos, 1, 2);
      UI.msg(cfg.envoiLines[0], true); await wait(3.2);
      io.m.play('summon', true); SND.sfx.prayer('envoi');
      await untilP(io.m, io.m.ACTIONS.summon.cues[0]);
      await FX.projectile({ from: io.m.flamePos(V()), to: () => new THREE.Vector3(EN.pos.x, 1.6, EN.pos.z), dur: 0.7, arc: 1.2, color: 0xfff1d8, halo: 0xffb45a, size: 0.24, trail: [1, 0.85, 0.6], light: 0xffc890, lightI: 3 });
      M.root.visible = true; if (M.fx) M.fx.visible = true; EN.shadow.visible = true; EN.on = true;
      M.play('summon', true); SND.sfx.lettersFold();
      envoiShot(null, 1.2);
      UI.msg(cfg.envoiLines[1], true);
      await untilP(M, 0.27);
      if (s && D.sol.hp > 0) { s.m.play('flareCut', true); SND.sfx.lanternSpark(); }
      await untilP(M, A.cues[0]);
      FX.ring(M.anchor('heart', V()), 0xffd08a, 0.2, 2.4, 0.6, 1); SND.sfx.heartLantern(0.6); addShake(5);
      await untilP(M, A.hits[0]);
      FX.ring(M.anchor('seal', V()), 0xfff1c8, 0.2, 3, 0.7, 1); UI.flash('#fff1c8', 0.4, 0.35); SND.sfx.sealBreak(1.0); addShake(8);
      await until(() => !M.busy); await wait(1.0);
      UI.msg(cfg.envoiLines[2], true); await wait(2.6);
      EN.on = false; M.play('leave', true);
      await until(() => !M.busy); envoiHide(); await wait(0.4);
      UI.hideMsg(); UI.vignette(0); UI.cinematic(false);
    }
    // the strike: it wraps its foe, eight blows as the ring of fire catches from the tail up, then the Last Word
    async function envoiStrike(ev) {
      const M = EN.m, A = M.ACTIONS.envoi;
      const hits = ev.list.filter((e) => e.t === 'hit'), tgt = F[(hits[0] || {}).to] || firstFoe();
      EN.wrap = tgt;
      UI.banner('Envoi', 2.4); UI.cinematic(true); UI.vignette(0.6); UI.tint(0.4);
      envoiShot([{ x: tgt.pos.x, y: tgt.tall, z: tgt.pos.z }], 1.5);
      io().m.play('cast', true);
      M.play('envoi', true); SND.sfx.envoiWrap();
      // the engine lists eight blows and then the Last Word; if the foes fell early, the list stops there
      for (let k = 0; k < hits.length; k++) {
        const last = k === hits.length - 1 && hits.length === A.hits.length;
        await untilP(M, A.hits[last ? A.hits.length - 1 : Math.min(k, A.hits.length - 2)]);
        const t = F[hits[k].to] || tgt, p = chest(t);
        if (last) {
          UI.banner('Last Word', 1.6); UI.flash('#fff1c8', 0.9, 0.7); SND.sfx.lastWord(1.5); SND.sfx.lettersSent(1.0); addShake(20); hitStop(0.22);
          FX.ring(t.pos, 0xffd08a, 0.3, 5.5, 0.9, 1); FX.burst(p, [1, 0.8, 0.5], 140, 6, { spread: 0.6 }); FX.flashLight(p, 0xffd0a0, 9, 0.8, 12);
          ev.show({ big: true });
        } else {
          if (k === 0) UI.banner('Letting Go', 1.6);
          FX.burst(p, [1, 0.75, 0.4], 26, 3); FX.flashLight(p, 0xffb060, 2.5, 0.25); SND.sfx.letterBurn(0.8); addShake(5); hitStop(0.03);
          ev.show();
        }
      }
      ev.rest();
      await until(() => M.progress < 0 || M.progress >= 1);
      if (!E.over) UI.msg('Envoi has burned away, its letters sent.', true);
      await wait(1.2); UI.hideMsg();
      EN.on = false; EN.wrap = null; envoiHide();
      UI.vignette(0); UI.tint(0); if (!E.over) UI.cinematic(false);
    }

    // ---------- the foes ----------
    const blowTarget = (ev) => (ev.peek() && F[ev.peek().to]) || (EN && EN.on && ev.list.some((e) => e.t === 'ward') ? ENV.ward : null) || reach()[0] || living('hero')[0] || io();
    const WRAITH_MOVES = {
      async sweep(f, ev) {
        const t = blowTarget(ev), W = f.m, spot = toward(f.pos, t.pos, f.look.near || 1.75), k = f.look.fxScale || 1;
        shotBoth(t.pos, f.pos, 1.1, 2.5);
        await moveTo(f, spot.x, spot.z, 3.4);
        faceTo(f, t); await wait(0.15);
        if (f.tall > 3) shotBoth(t.pos, f.pos, 1.1, 3); else shotAt(mid(t.pos, f.pos), 1.65, 3);
        W.play('sweep', true); SND.sfx.wraithCry(0.6);
        await untilP(W, W.ACTIONS.sweep.cues[0]); SND.sfx.wraithSwing();
        await untilP(W, W.ACTIONS.sweep.hits[0]);
        const p = chest(blowTarget(ev));
        FX.slash(p, 0x5dff9d, rnd(2.4, 3.0), 1.5 * Math.sqrt(k), 0.35); FX.burst(p, [0.3, 1, 0.55], 40, 3.6); FX.flashLight(p, 0x4dff90, 3, 0.3);
        SND.sfx.wraithClaw(1.1); addShake(10 * k); hitStop(0.09); ev.show();
        await until(() => !W.busy); ev.rest();
        await goHome(f, 3.2);
      },
      async bolts(f, ev) {
        const t = blowTarget(ev); faceTo(f, t); shotField(2.5);
        const W = f.m; W.play('cast', true); SND.sfx.wraithCry(0.5);
        const aims = ev.list.filter((e) => e.t === 'hit').map((e) => F[e.to]), hits = [];
        for (const u of W.ACTIONS.cast.hits) {
          await untilP(W, u); SND.sfx.wraithBolt();
          const tt = aims[hits.length] || t;
          hits.push(FX.projectile({ from: W.anchor('bolt', V()), to: () => chest(tt), dur: 0.55, arc: rnd(0.3, 0.9), side: rnd(-0.25, 0.25), color: 0x9dffc4, halo: 0x2cff7c, size: 0.2, trail: [0.25, 1, 0.5], light: 0x3cff8a, lightI: 2 }).then(() => {
            if (!ev.has()) return;
            const p = chest(F[ev.peek().to] || tt); FX.burst(p, [0.3, 1, 0.55], 22, 2.6); SND.sfx.wraithBoltHit(0.7); addShake(5); hitStop(0.04); ev.show();
          }));
        }
        await Promise.all(hits); await until(() => !W.busy); ev.rest();
      },
      async grasp(f, ev) {
        const t = blowTarget(ev); faceTo(f, t); shotBoth(t.pos, f.pos, 1.0, 2.5);
        FX.sigil(t.pos, 0x2dff7a, 2.0, 1.9, -2);
        const W = f.m; W.play('grasp', true); SND.sfx.graveGrasp();
        await untilP(W, W.ACTIONS.grasp.cues[0]); shotAt(t.pos, 1.6, 3.5);
        FX.tendrils(t.pos, 1.3); FX.burst(new THREE.Vector3(t.pos.x, 0.2, t.pos.z), [0.2, 0.9, 0.45], 50, 3, { up: 1 });
        await untilP(W, W.ACTIONS.grasp.hits[0]);
        FX.flashLight(chest(blowTarget(ev)), 0x3cff8a, 3, 0.4); SND.sfx.graspHit(1.2); addShake(12); hitStop(0.1); ev.show();
        await until(() => !W.busy); ev.rest();
      },
      async eclipse(f, ev) {
        UI.cinematic(true); UI.vignette(0.9);
        const t = blowTarget(ev); faceTo(f, t); shotAt(f.pos, 1.25, 2);
        const W = f.m, EC = W.ACTIONS.eclipse, k = f.look.fxScale || 1; W.play('eclipse', true); SND.sfx.blackSun(); SND.sfx.wraithCry(1.4);
        FX.blackSun(W.anchor('sun', V()), 2.4 * (EC.dur / 2.8), k > 1 ? k * 0.55 : 1);
        await untilP(W, EC.cues[1]); shotField(3);
        FX.ring(f.pos, 0x2dff7a, 0.3, 6.5 * k, 0.9, 1);
        await untilP(W, EC.hits[0]);
        for (const h of reach()) { const p = chest(h); FX.burst(p, [0.2, 1, 0.5], 80, 5); FX.flashLight(p, 0x3cff8a, 5, 0.5, 8); }
        UI.flash('#0b2a16', 0.7, 0.4); SND.sfx.blackSunFall(1.3); addShake(16); hitStop(0.14);
        ev.showAll({ big: true });
        await until(() => !W.busy); ev.rest();
        UI.vignette(0); UI.cinematic(false);
      },
    };
    // the great wraith's own two: the town's stolen fire breathed on the party, and the lamplight it drinks to heal
    Object.assign(WRAITH_MOVES, {
      async breath(f, ev) {
        const W = f.m, A = W.ACTIONS.breath, tg = reach(), mid = centerOf((tg.length ? tg : living('hero')).map((h) => h.pos));
        f.aimAt = { pos: mid, look: {}, m: { anchor: (n, o) => (o || V()).set(mid.x, 1.1, mid.z) } };
        faceTo(f, { pos: mid }); shotField(2.5);
        W.play('breath', true); SND.sfx.wraithCry(0.8);
        await untilP(W, A.cues[0]); SND.sfx.stolenFire(); addShake(5);
        for (let k = 0; k < A.hits.length; k++) {
          await untilP(W, A.hits[k]);
          for (const h of reach()) { const p = chest(h); FX.burst(p, [1, 0.7, 0.3], k ? 18 : 30, 3); FX.flashLight(p, 0xffa040, 3, 0.4, 6); }
          SND.sfx.stolenFireHit(); addShake(k ? 5 : 9); hitStop(0.06);
          if (k === 0) ev.showAll();
        }
        await until(() => !W.busy); f.aimAt = null; ev.rest();
      },
      async swallow(f, ev) {
        const W = f.m, A = W.ACTIONS.swallow;
        shotAt(f.pos, 0.95, 2.4, f.tall * 0.55);
        W.play('swallow', true); SND.sfx.lampDrink();
        await untilP(W, A.cues[0]);
        FX.converge(() => W.anchor('heart', V()), [1, 0.78, 0.4], 1.3, 90);
        await untilP(W, A.hits[0]);
        FX.burst(W.anchor('heart', V()), [1, 0.82, 0.45], 50, 3.4); FX.flashLight(W.anchor('heart', V()), 0xffb45a, 4, 0.6, 8); SND.sfx.foeHeal('wraith');
        ev.show();
        await until(() => !W.busy); ev.rest();
      },
    });
    const WISP_MOVES = {
      async flicker(f, ev) {
        const t = blowTarget(ev); faceTo(f, t); shotBoth(t.pos, f.pos, 1.0, 2.6);
        f.aim = t; const W = f.m; W.play('flicker', true); SND.sfx.wispFlicker();
        await untilP(W, W.ACTIONS.flicker.hits[0]);
        const p = chest(blowTarget(ev)); FX.burst(p, [0.85, 0.5, 1], 30, 3); FX.flashLight(p, 0xb070ff, 2.5, 0.3); SND.sfx.wispTouch(0.8); addShake(5); hitStop(0.05);
        ev.show();
        await until(() => !W.busy); f.aim = null; ev.rest();
      },
      // it latches on and drinks: each sip a blow on its prey, then a heal on itself
      async cling(f, ev) {
        const t = blowTarget(ev); faceTo(f, t); shotBoth(t.pos, f.pos, 1.15, 2.6);
        f.aim = t; const W = f.m, A2 = W.ACTIONS.cling; W.play('cling', true); SND.sfx.wispCling();
        for (let k = 0; k < A2.hits.length; k++) {
          await untilP(W, A2.hits[k]);
          if (ev.has() && ev.peek().t === 'hit') { const p = chest(blowTarget(ev)); FX.burst(p, [0.75, 0.45, 1], 16, 2); SND.sfx.wispSip(0.6); ev.show(); }
          await untilP(W, A2.cues[k]);
          if (ev.peek() && ev.peek().t === 'heal') ev.show();
        }
        await until(() => !W.busy); f.aim = null; ev.rest();
      },
      async wail(f, ev) {
        shotField(2.5); const W = f.m; W.play('wail', true); SND.sfx.wispWail(0.9);
        await untilP(W, W.ACTIONS.wail.hits[0]);
        for (const h of reach()) FX.burst(chest(h), [0.8, 0.6, 1], 26, 2.6);
        addShake(8); hitStop(0.06); ev.showAll();
        await until(() => !W.busy); ev.rest();
      },
      async breath(f, ev) {
        shotField(2.5); const W = f.m; W.play('breath', true); SND.sfx.frostBreath();
        await untilP(W, W.ACTIONS.breath.hits[0]);
        for (const h of reach()) { const p = chest(h); FX.burst(p, [0.7, 0.9, 1], 30, 2.8); FX.flashLight(p, 0x9fd8ff, 2.5, 0.4); }
        addShake(7); hitStop(0.05); ev.showAll(); ev.rest();
        UI.note('Frost: the party’s turns come slower for a while.', 1.6);
        await until(() => !W.busy);
      },
      async gutter(f, ev) {
        shotAt(f.pos, 1.6, 2.6, 0.5); const W = f.m; W.play('gutter', true);
        await untilP(W, W.ACTIONS.gutter.cues[0]); word(f, 'Guttering');
        await until(() => !W.busy); ev.rest();
      },
    };

    // ---------- Halcyon, the Gloam Knight ----------
    // Her model carries her own effects (the blade's cold trail and sparks, Light-Drinker's streams, Black Noon's black
    // sun and swirls); the screen moves her to her targets and lands the engine's blows at her hit times
    const HAL_BLUE = 0x9ec4ff;
    const warded = (ev) => !!(EN && EN.on && ev.list.some((e) => e.t === 'ward'));
    function halHitFx(t, big) {
      const p = chest(t);
      FX.slash(p, HAL_BLUE, rnd(-0.6, 2.6), big ? 1.4 : 1.15, 0.3); FX.burst(p, [0.6, 0.75, 1], big ? 44 : 30, big ? 4 : 3.2); FX.flashLight(p, 0x8fb8ff, big ? 4 : 3, 0.3);
      SND.sfx.bladeHit(big ? 1.2 : 1.0); addShake(big ? 12 : 9); hitStop(big ? 0.11 : 0.08);
    }
    // a blade blow on one hero: she closes to `dist` (her own lunge carries her the rest), strikes, and walks back
    async function halMelee(f, ev, act, dist, o) {
      o = o || {};
      const t = blowTarget(ev), W = f.m;
      shotBoth(t.pos, f.pos, 1.1, 2.5);
      await runUp(f, t, dist, 4.6);
      shotAt(mid(t.pos, f.pos), 1.6, 3);
      f.aim = t; if (o.drink) f.aimAt = t;
      W.play(act, true); SND.sfx.bladeSwing();
      await untilP(W, W.ACTIONS[act].hits[0]);
      if (ev.has()) { halHitFx(blowTarget(ev), o.big); ev.show(); }
      if (o.drink) {
        // the stolen light streams up into her blade: she heals by what she took, and drinks Sol's Heat or Io's MP
        await untilP(W, 0.62);
        if (ev.peek() && ev.peek().t === 'heal') { FX.converge(() => W.anchor('blade', V()), [0.75, 0.85, 1], 0.6, 50); SND.sfx.lightDrink(); ev.show(); }
      }
      await until(() => !W.busy); f.aim = null; f.aimAt = null; ev.rest();
      await goHome(f, 3.6);
    }
    const HALCYON_MOVES = {
      gloamCleave: (f, ev) => halMelee(f, ev, 'gloamCleave', 2.0, { big: true }),
      // she lunges from a few strides off at whoever is lowest; the cut leaves them Severed
      severance: (f, ev) => halMelee(f, ev, 'severance', 4.2),
      lightDrinker: (f, ev) => halMelee(f, ev, 'lightDrinker', 1.5, { drink: true }),
      // a wide arc of dusk through both heroes
      async duskArc(f, ev) {
        const W = f.m, tg = reach(), c = centerOf((tg.length ? tg : living('hero')).map((h) => h.pos));
        shotField(2.5);
        const spot = toward(f.pos, c, 2.0); await moveTo(f, spot.x, spot.z, 4.6); faceTo(f, { pos: c }); await wait(0.1);
        shotField(3);
        W.play('duskArc', true); SND.sfx.duskArc();
        await untilP(W, W.ACTIONS.duskArc.hits[0]);
        if (warded(ev)) halHitFx(ENV.ward, true); else for (const h of reach()) halHitFx(h);
        FX.ring(c, HAL_BLUE, 0.4, 3.2, 0.6, 0.8);
        ev.showAll();
        await until(() => !W.busy); ev.rest();
        await goHome(f, 3.6);
      },
      // Sol's own stance: until her next turn she counters every physical blow; magic doesn't set it off
      async vowStance(f, ev) {
        const W = f.m; shotAt(f.pos, 1.6, 2.6);
        W.play('vowStance', true); SND.sfx.vowStance();
        await until(() => !W.busy || W.progress >= 0.95);
        word(f, 'Warden’s Vow');
        UI.note(S.vowSeen ? 'Warden’s Vow: she counters any physical blow until her next turn.' : 'Warden’s Vow: until her next turn she counters every physical blow. Magic doesn’t set it off.', 2.4);
        S.vowSeen = true;
        await wait(0.8); ev.rest();
      },
      // the charged blow, released: the black sun falls on the whole party
      async blackNoon(f, ev) {
        const W = f.m, A = W.ACTIONS.blackNoon, tg = reach(), c = centerOf((tg.length ? tg : living('hero')).map((h) => h.pos));
        UI.cinematic(true); UI.vignette(0.85);
        shotField(2.2);
        const spot = toward(f.pos, c, 3.0); await moveTo(f, spot.x, spot.z, 4.6); faceTo(f, { pos: c });
        W.play('blackNoon', true); SND.sfx.blackNoon();
        await untilP(W, A.hits[0] - 0.08); SND.sfx.bladeSwing();
        await untilP(W, A.hits[0]);
        for (const h of warded(ev) ? [ENV.ward] : reach()) { const p = chest(h); FX.burst(p, [0.5, 0.6, 1], 80, 5); FX.flashLight(p, 0x7fa0ff, 5, 0.5, 8); }
        UI.flash('#0a0c1e', 0.8, 0.5); SND.sfx.blackNoonFall(1.5); addShake(20); hitStop(0.18);
        ev.showAll({ big: true });
        await until(() => !W.busy); ev.rest();
        UI.vignette(0); if (!E.over) UI.cinematic(false);
        await goHome(f, 3.6);
      },
    };
    // ---------- Noctara the Starless (the finale, plan step 17), after her bench stage (src/bench/stage-noctara.js) ----------
    // Her model carries its own effects (the crown's shards, the void orb, the frost dust, the light leaving). The screen
    // aims them, darkens the world for Blackout while Halcyon strikes unseen, and lets Frost Dust's blow land as it thaws
    const darkTo = (v, sec) => { const d = $('dark'); if (!d) return; d.style.transition = 'opacity ' + (sec || 0.4) + 's'; d.style.opacity = String(v); };
    const NOCTARA_MOVES = {
      async crownShards(f, ev) {
        const W = f.m, A = W.ACTIONS.crownShards, aims = ev.list.filter((e) => e.t === 'hit').map((e) => F[e.to]);
        f.aimAt = aims[0] || blowTarget(ev); shotField(2.5);
        W.play('crownShards', true); SND.sfx.shardCast();
        for (let k = 0; k < A.hits.length; k++) {
          f.aimAt = aims[k] || f.aimAt;
          await untilP(W, A.hits[k]);
          if (ev.has()) { const p = chest(blowTarget(ev)); FX.burst(p, [0.8, 0.7, 1], 26, 3); FX.flashLight(p, 0xb69cff, 2.5, 0.3); SND.sfx.shardHit(0.8); addShake(6); hitStop(0.04); ev.show(); }
        }
        await until(() => !W.busy); f.aimAt = null; ev.rest();
      },
      // the void orb, gathered a turn ahead: it opens over the party and collapses on everyone
      async voidSphere(f, ev) {
        const W = f.m, A = W.ACTIONS.voidSphere;
        UI.cinematic(true); UI.vignette(0.7); shotField(2.2);
        W.play('voidSphere', true); SND.sfx.voidOpen();
        await untilP(W, A.hits[0]);
        for (const h of warded(ev) ? [ENV.ward] : reach()) { const p = chest(h); FX.burst(p, [0.7, 0.5, 1], 70, 4.6); FX.flashLight(p, 0x9a6cff, 5, 0.5, 8); }
        UI.flash('#1a0830', 0.85, 0.5); SND.sfx.voidCollapse(1.5); addShake(20); hitStop(0.16);
        ev.showAll({ big: true });
        await until(() => !W.busy); ev.rest();
        UI.vignette(0); if (!E.over) UI.cinematic(false);
      },
      // the party slows; the blow waits in the frost and lands as it thaws
      async frostDust(f, ev) {
        const W = f.m; shotField(2.5);
        W.play('frostDust', true); SND.sfx.frostDust();
        await untilP(W, 0.45); ev.rest();
        UI.note('Frost Dust: the party slows. Its blow lands as the frost thaws.', 2.6);
        await until(() => !W.busy);
      },
      // the light leaves; Halcyon strikes out of the dark; the damage shows as the light comes back
      async blackout(f, ev) {
        const W = f.m, bo = ev.list.find((e) => e.t === 'blackout'), h = bo ? F[bo.by] : null, t = blowTarget(ev);
        shotField(2.5); W.play('blackout', true); SND.sfx.blackout();
        await untilP(W, 0.17); darkTo(0.95, 0.5); UI.tint(0.8);
        await untilP(W, 0.36);
        if (h && t && F[t.key] && D[h.key].hp > 0) { const s2 = toward(h.pos, t.pos, 1.4); h.pos = { x: s2.x, z: s2.z }; faceTo(h, t); h.aim = t; h.m.play('severance', true); }
        await untilP(W, 0.6);
        UI.flash('#9cc4ff', 0.3, 0.25); SND.sfx.bladeSwing(); SND.sfx.bladeHit(1.3); addShake(14); hitStop(0.1);
        await untilP(W, 0.8); darkTo(0, 0.6); UI.tint(0);
        if (t && F[t.key]) halHitFx(t, true);
        ev.showAll({ big: true });
        if (h) { h.aim = null; if (h.m.reset) h.m.reset(); h.pos = { x: h.home.x, z: h.home.z }; h.yaw = h.tyaw = h.home.yaw; }
        await until(() => !W.busy); ev.rest();
      },
    };
    // Frost Dust's blow, landing as the frost thaws
    async function thaw(hd, ev) {
      apply(hd); shotField(2.5);
      for (const h of warded(ev) ? [ENV.ward] : reach()) { const p = chest(h); FX.burst(p, [0.8, 0.92, 1], 40, 3.6); FX.flashLight(p, 0xbfe0ff, 3, 0.4, 6); }
      UI.flash('#e6f4ff', 0.45, 0.35); SND.sfx.frostCrack(1.1); addShake(10); hitStop(0.08);
      ev.showAll(); await wait(0.8); ev.rest();
    }

    // ---------- the Bramble Horror (Chris's bench, reference/demos/bramble-horror-bench.html) ----------
    // Rooted: it never moves. Its canes orient on its prey (state.target, from aimAt), lash out, hook and drag; its own model
    // carries the sap, the berry juice, the leaves and the feeding glow. Its prey is carried in its canes while it holds her
    const BERRY = 0xff4d7a;
    function thornFx(t, big) {
      const p = chest(t);
      FX.slash(p, BERRY, rnd(-0.6, 2.6), big ? 1.35 : 1.1, 0.3); FX.burst(p, [0.95, 0.35, 0.5], big ? 40 : 26, big ? 3.8 : 3); FX.flashLight(p, 0xff6080, big ? 3 : 2, 0.3);
      SND.sfx.thornLash(big ? 1.2 : 0.95); addShake(big ? 11 : 7); hitStop(big ? 0.1 : 0.06);
    }
    const BRAMBLE_MOVES = {
      async strike(f, ev) {
        const t = blowTarget(ev), W = f.m; f.aimAt = t;
        shotBoth(t.pos, f.pos, 1.05, 2.6);
        W.play('strike', true); SND.sfx.caneSwing();
        await untilP(W, W.ACTIONS.strike.hits[0]);
        if (ev.has()) { thornFx(blowTarget(ev), true); ev.show(); }
        await until(() => !W.busy); f.aimAt = null; ev.rest();
      },
      async sweep(f, ev) {
        const W = f.m; shotField(2.5);
        W.play('sweep', true); SND.sfx.caneSwing();
        await untilP(W, W.ACTIONS.sweep.hits[0]);
        if (warded(ev)) thornFx(ENV.ward, true); else for (const h of reach()) thornFx(h);
        addShake(9); ev.showAll();
        await until(() => !W.busy); ev.rest();
      },
      // its canes take the lured hero, lift her on each squeeze and drag her to the crown; then it lets her drop
      async grab(f, ev) {
        const t = blowTarget(ev), W = f.m, A = W.ACTIONS.grab, real = !!F[t.key] && t.side === 'hero';
        f.aimAt = t; shotBoth(t.pos, f.pos, 1.0, 2.4);
        if (real) { t.chestH = chest(t).y - (t.y || 0); t.heldBy = f; }
        W.play('grab', true); SND.sfx.caneGrab();
        for (let k = 0; k < A.hits.length; k++) {
          await untilP(W, A.hits[k]);
          if (ev.has()) { thornFx(blowTarget(ev), k === A.hits.length - 1); ev.show(); }
        }
        await until(() => !W.busy); f.aimAt = null; ev.rest();
        if (real) { await until(() => !t.heldBy && !(t.y > 0.01)); if (D[t.key].hp > 0) await goHome(t, 3); }
      },
      // it feeds through its roots: each pulse a blow on its prey, then a heal of what it took
      async consume(f, ev) {
        const t = blowTarget(ev), W = f.m, A = W.ACTIONS.consume;
        f.aimAt = t; shotBoth(t.pos, f.pos, 1.0, 2.4);
        W.play('consume', true); SND.sfx.rootFeed();
        for (let k = 0; k < A.hits.length; k++) {
          await untilP(W, A.hits[k]);
          if (ev.peek() && ev.peek().t !== 'heal') { const p = chest(blowTarget(ev)); FX.burst(p, [0.95, 0.3, 0.55], 22, 2.4); FX.flashLight(p, 0xff3d8a, 2.4, 0.3); SND.sfx.rootPulse(0.8); addShake(5); ev.show(); }
          await untilP(W, A.cues[k]);
          if (ev.peek() && ev.peek().t === 'heal') { FX.burst(W.anchor('hollow', V()), [1, 0.35, 0.6], 20, 2); SND.sfx.foeHeal('bramble'); ev.show(); }
        }
        await until(() => !W.busy); f.aimAt = null; ev.rest();
      },
      // canes stabbed into the soil; thorned shoots burst up round the prey and close over her
      async undergrowth(f, ev) {
        const t = blowTarget(ev), W = f.m, A = W.ACTIONS.undergrowth;
        f.aimAt = t; shotBoth(t.pos, f.pos, 1.0, 2.4);
        W.play('undergrowth', true); SND.sfx.caneStab();
        await untilP(W, A.cues[0]); addShake(9); hitStop(0.05); SND.sfx.groundBreak(0.6);
        if (!warded(ev)) FX.briars(t.pos, 1.9);
        for (let k = 0; k < A.hits.length; k++) {
          await untilP(W, A.hits[k]);
          if (ev.has()) { thornFx(blowTarget(ev), true); FX.burst(new THREE.Vector3(t.pos.x, 0.25, t.pos.z), [0.6, 0.3, 0.35], 40, 3, { up: 1 }); ev.show(); }
        }
        await until(() => !W.busy); f.aimAt = null; ev.rest();
      },
    };
    // the Lure: it holds its fruit out to one hero, who walks a few steps toward it; the Grab comes on its next turn
    async function lureTurn(f, hd, ev) {
      const W = f.m, t = hd.to ? F[hd.to] : null;
      UI.banner('Lure', 2.2); if (t) { f.aimAt = t; shotBoth(t.pos, f.pos, 1.0, 2.2); } else shotAt(f.pos, 1.2, 2.2);
      W.play('lure', true); SND.sfx.lure(); f.charged = true;
      await untilP(W, W.ACTIONS.lure.hits[0]);
      if (t) {
        word(t, 'Lured');
        const fruit = W.anchor('lure', V()), p = { x: t.pos.x + (fruit.x - t.pos.x) * 0.35, z: t.pos.z + (fruit.z - t.pos.z) * 0.35 };
        moveTo(t, p.x, p.z, 0.9);
        UI.note(E.unit(t.key).name + ' is drawn to the fruit, and her turn gauge stops. It will Grab her on its next turn. Fire breaks the lure.', 3.2);
      }
      await until(() => !W.busy); await wait(0.4); ev.rest();
    }

    // ---------- the Bramble Colossus (3d-model-new-character-ideas/bramble-colossus): the last band's great wild foe ----------
    // Rooted, and as big as a house. Its canes reach for their prey (state.target, from aimAt); its own model draws the
    // shockwaves, the split ground, the flung thorns, Thornwood's shoots and the life it drinks. In Devour its prey is
    // carried in its arms (heldBy, as in the Bramble Horror's Grab) and hidden while she is inside its shut bud. Between its
    // turns the engine says whether its bud is open, its heart bare to blows that land double, and the model holds it open
    // (state.open)
    function quake(p, k) {
      FX.ring(p, 0xffd9c8, 0.3, 3.4 * k, 0.8, 0.8);
      FX.burst(new THREE.Vector3(p.x, 0.15, p.z), [0.5, 0.42, 0.36], Math.round(44 * k), 3.2, { up: 1 });
      addShake(12 * k); SND.sfx.quake(0.6 + 0.4 * k);
      if (BF) BF.impact(p, k);
    }
    // the party's middle, for the moves that fall on everyone
    function partyAim() {
      const tg = reach(), c = centerOf((tg.length ? tg : living('hero')).map((h) => h.pos));
      return { pos: c, look: {}, m: { anchor: (n, o) => (o || V()).set(c.x, 1.1, c.z) } };
    }
    // a wave of blows on everyone: the engine tags each hero's blow with its wave
    function showWave(ev, i, o) { while (ev.peek() && (ev.peek().wave === i || ev.peek().t !== 'hit')) ev.show(o); }
    const COLOSSUS_MOVES = {
      // the lead arm draws back high and spears down through its prey into the ground
      async lance(f, ev) {
        const t = blowTarget(ev), W = f.m, A = W.ACTIONS.lance; f.aimAt = t;
        shotBoth(t.pos, f.pos, 1, 2.4);
        W.play('lance', true); SND.sfx.colossusHeave();
        await untilP(W, A.cues[0]); SND.sfx.colossusSwing();
        await untilP(W, A.hits[0]);
        if (ev.has()) { const tt = blowTarget(ev); thornFx(tt, true); quake(tt.pos, 0.7); hitStop(0.12); ev.show({ big: true }); }
        await until(() => !W.busy); f.aimAt = null; ev.rest();
      },
      // Hammerfall: both arms twine into one club and hang while the heart blazes, then fall on the prey; the ground splits
      // and a shockwave runs out over the whole party
      async slam(f, ev) {
        const t = blowTarget(ev), W = f.m, A = W.ACTIONS.slam; f.aimAt = t;
        shotBoth(t.pos, f.pos, 0.95, 2.2);
        W.play('slam', true); SND.sfx.colossusHeave();
        await untilP(W, A.cues[0]); FX.converge(() => W.anchor('heart', V()), [1, 0.35, 0.5], 0.7, 70); SND.sfx.heartBlaze();
        await untilP(W, A.hits[0]);
        if (ev.has()) { const tt = blowTarget(ev); thornFx(tt, true); quake(tt.pos, 1.25); UI.flash('#ffd8c8', 0.35, 0.3); hitStop(0.12); ev.show({ big: true }); }
        await untilP(W, A.hits[1]);
        if (ev.has()) { shotField(3); for (const h of reach()) FX.burst(chest(h), [0.7, 0.58, 0.48], 26, 2.8); addShake(10); SND.sfx.shockwave(0.9); ev.showAll(); }
        await until(() => !W.busy); f.aimAt = null; ev.rest();
      },
      // Maelstrom: it winds round, then every cane whirls round it twice at three heights, four blows on the whole party
      async whirl(f, ev) {
        const W = f.m, A = W.ACTIONS.whirl; f.aimAt = partyAim();
        shotField(2.2);
        W.play('whirl', true); SND.sfx.colossusHeave();
        await untilP(W, A.cues[0]); SND.sfx.maelstrom();
        if (AF) AF.vortex(f.pos.x, f.pos.z, 10, 1); // in an arena, a whirlwind of torn grass and dust round it
        for (let k = 0; k < A.hits.length; k++) {
          await untilP(W, A.hits[k]);
          if (!ev.has()) continue;
          if (warded(ev)) { thornFx(ENV.ward, true); ev.show(); continue; }
          for (const h of reach()) thornFx(h, k === A.hits.length - 1);
          SND.sfx.colossusSwing(); addShake(7 + 2 * k); showWave(ev, k);
        }
        if (AF) AF.vortex(f.pos.x, f.pos.z, 10, 0);
        await until(() => !W.busy); f.aimAt = null; ev.rest();
      },
      // Thorn Volley: two whip-cracks fling its thorns high, and they rain on the party in three waves
      async volley(f, ev) {
        const W = f.m, A = W.ACTIONS.volley; f.aimAt = partyAim();
        shotField(2.4);
        W.play('volley', true); SND.sfx.caneSwing();
        for (const c of A.cues) { await untilP(W, c); SND.sfx.whipCrack(); addShake(4); }
        for (let k = 0; k < A.hits.length; k++) {
          await untilP(W, A.hits[k]);
          if (!ev.has()) continue;
          if (warded(ev)) { thornFx(ENV.ward, true); ev.show(); continue; }
          for (const h of reach()) { thornFx(h, false); FX.burst(new THREE.Vector3(h.pos.x + rnd(-0.8, 0.8), 0.1, h.pos.z + rnd(-0.8, 0.8)), [0.55, 0.45, 0.38], 16, 2, { up: 1 }); }
          showWave(ev, k);
        }
        await until(() => !W.busy); f.aimAt = null; ev.rest();
      },
      // Thornwood: its canes stab the soil, the ground splits toward the prey, and shoots as tall as young trees burst up
      // round her and squeeze
      async briar(f, ev) {
        const t = blowTarget(ev), W = f.m, A = W.ACTIONS.briar; f.aimAt = t;
        shotBoth(t.pos, f.pos, 1, 2.4);
        W.play('briar', true); SND.sfx.caneStab();
        await untilP(W, A.cues[0]); quake(t.pos, 0.6); hitStop(0.05);
        if (!warded(ev)) FX.briars(t.pos, 2.4);
        for (let k = 0; k < A.hits.length; k++) {
          await untilP(W, A.hits[k]);
          if (ev.has()) { const tt = blowTarget(ev); thornFx(tt, true); FX.burst(new THREE.Vector3(tt.pos.x, 0.25, tt.pos.z), [0.6, 0.3, 0.35], 40, 3, { up: 1 }); ev.show({ big: k === A.hits.length - 1 }); }
        }
        await until(() => !W.busy); f.aimAt = null; ev.rest();
      },
      // Devour, the bloom's end: its arms seize the charmed hero and lift her into the flower, which shuts; three gulps,
      // each a blow and then a heal, while ribbons of stolen life spiral down the spire; then it bursts open and sets her
      // back where she stood
      async devour(f, ev) {
        const t = blowTarget(ev), W = f.m, A = W.ACTIONS.devour, real = !!F[t.key] && t.side === 'hero';
        f.aimAt = t; shotBoth(t.pos, f.pos, 0.95, 2.2);
        if (real) { t.chestH = chest(t).y - (t.y || 0); t.heldBy = f; }
        W.play('devour', true); SND.sfx.caneGrab();
        await untilP(W, A.hits[0]);
        if (ev.has()) { thornFx(blowTarget(ev), true); ev.show(); }
        followShot(() => W.anchor('bud', V()), 1.1, 2.4);
        for (let k = 1; k < A.hits.length; k++) {
          await untilP(W, A.hits[k]);
          if (ev.peek() && ev.peek().t !== 'heal') { const p = W.anchor('bloom', V()); FX.burst(p, [0.95, 0.3, 0.55], 26, 2.4); FX.flashLight(p, 0xff3d8a, 3, 0.3); SND.sfx.gulp(0.85); addShake(6); ev.show(); }
          await untilP(W, A.cues[k - 1]);
          if (ev.peek() && ev.peek().t === 'heal') { FX.burst(W.anchor('heart', V()), [1, 0.35, 0.6], 22, 2); SND.sfx.foeHeal('bramble'); ev.show(); }
        }
        await untilP(W, A.cues[A.cues.length - 1]); shotBoth(t.pos, f.pos, 0.95, 2.4); SND.sfx.budBurst(0.6);
        await until(() => !W.busy); f.aimAt = null; ev.rest();
        if (real) { await until(() => !t.heldBy && !(t.y > 0.01)); if (D[t.key].hp > 0) await goHome(t, 3); }
      },
      // Wrath, its second phase at half its HP: it curls in on itself, then bursts open in a ring of red light
      async enrage(f, ev) {
        const W = f.m, A = W.ACTIONS.enrage;
        UI.cinematic(true); shotAt(f.pos, 0.85, 2.2, f.tall * 0.55);
        W.play('enrage', true); SND.sfx.colossusHeave();
        await untilP(W, A.cues[0]);
        W.state.wrath = 1; f.wrathShown = true;
        FX.ring(f.pos, 0xff4a2a, 0.5, 7.5, 1.1, 1); FX.flashLight(W.anchor('heart', V()), 0xff4a2a, 5, 0.8, 14);
        UI.flash('#ff5a3a', 0.45, 0.6); SND.sfx.wrathBurst(); SND.sfx.colossusRoar(1.3); addShake(16); hitStop(0.1);
        UI.note('Its Wrath: it is quicker and hits harder now. Its flower has burst open, and its heart is bare.', 3);
        await until(() => !W.busy); ev.rest();
        UI.cinematic(false);
      },
    };
    // Siren Bloom: the flower opens wide on its heart and pours pollen over the party, who step toward it, charmed. On its
    // next turn it Devours the one it chose. Fire, or a big blow to the bare heart, breaks the bloom
    async function bloomTurn(f, hd, ev) {
      const W = f.m, A = W.ACTIONS.bloom, t = hd.to ? F[hd.to] : null;
      UI.banner(hd.name, 2.4); f.aimAt = partyAim(); shotBoth(t ? t.pos : f.aimAt.pos, f.pos, 0.95, 2.2);
      W.play('bloom', true); SND.sfx.sirenBloom(); f.charged = true;
      await untilP(W, A.cues[0]);
      FX.converge(() => W.anchor('bloom', V()), [1, 0.7, 0.85], 1, 60);
      await untilP(W, A.hits[0]);
      const fl = W.anchor('bloom', V());
      for (const h of reach()) { FX.burst(chest(h), [1, 0.75, 0.9], 20, 1.6); const p = { x: h.pos.x + (fl.x - h.pos.x) * 0.22, z: h.pos.z + (fl.z - h.pos.z) * 0.22 }; moveTo(h, p.x, p.z, 0.8); }
      ev.rest();
      if (t) f.aimAt = t;
      UI.note('Its pollen charms the party: their turns come at half speed. It will Devour ' + (t ? E.unit(t.key).name : 'one of them') + ' on its next turn. Fire, or a big blow to its bare heart, breaks the bloom.', 3.6);
      await until(() => !W.busy); await wait(0.3);
    }

    // ---------- any foe's move, from its model's own motion: how a new mob plays before it has choreography of its own ----------
    // The move's `act` in rules.js names the model's action (the move's own name by default). The foe walks up to its prey
    // first if its look says how near it strikes from (`near`), plays the action, and the engine's blows land at the
    // action's hit times, in its look's colors (`hitColor`, `hitRGB`). A move on the whole party lands wave by wave
    async function anyMove(f, hd, ev) {
      const W = f.m, u = E.unit(f.key), m = u.def.moves[hd.move] || {}, act = m.act || hd.move, A = W.ACTIONS && W.ACTIONS[act];
      if (!A) { await wait(0.8); ev.rest(); return; }
      const k = f.look.fxScale || 1, color = f.look.hitColor || 0xfff1d0, rgb = f.look.hitRGB || [1, 0.9, 0.75];
      const all = m.target === 'all', self = m.target === 'self', t = all || self ? null : blowTarget(ev);
      const fx = (h, big) => { const p = chest(h); FX.slash(p, color, rnd(-0.6, 2.6), (big ? 1.35 : 1.1) * Math.sqrt(k), 0.3); FX.burst(p, rgb, big ? 40 : 26, big ? 3.8 : 3); FX.flashLight(p, color, big ? 3 : 2, 0.3); SND.sfx.hit(big ? 1.2 : 0.9); addShake((big ? 10 : 6) * k); hitStop(big ? 0.1 : 0.05); };
      const walks = !!(f.look.near && t && t.pos);
      if (walks) { const spot = toward(f.pos, t.pos, f.look.near); shotBoth(t.pos, f.pos, 1.1, 2.5); await moveTo(f, spot.x, spot.z, f.look.speed || 3.4); faceTo(f, t); await wait(0.1); }
      if (all) { f.aimAt = partyAim(); shotField(2.4); } else if (self) shotAt(f.pos, 1.2, 2.4); else { f.aimAt = t; shotBoth(t.pos, f.pos, 1.05, 2.5); }
      W.play(act, true); if (!self) SND.sfx.swish();
      const H = A.hits && A.hits.length ? A.hits : [0.5];
      for (let i = 0; i < H.length; i++) {
        await untilP(W, H[i]);
        if (!ev.has()) continue;
        const last = i === H.length - 1;
        if (warded(ev)) { fx(ENV.ward, true); ev.show(); continue; }
        if (self) { const p = chest(f); FX.burst(p, rgb, 30, 2.6); if (ev.peek().t === 'heal') SND.sfx.foeHeal(f.kind); ev.show(); continue; }
        if (all) { for (const h of reach()) fx(h, last); if (H.length > 1) showWave(ev, i); else ev.showAll(); continue; }
        fx(blowTarget(ev), last && H.length > 1); ev.show({ big: last && H.length > 1 });
      }
      await until(() => !W.busy); f.aimAt = null; ev.rest();
      if (walks && D[f.key].hp > 0) await goHome(f, f.look.speed || 3.2);
    }

    // her lost turn after Kestrel: she hesitates, and the moment passes
    async function hesitate(f, ev) {
      UI.banner('Hesitates', 1.6); shotAt(f.pos, 1.5, 2.4);
      f.m.play('stagger', true);
      UI.note(shownName(E.unit(f.key)) + ' hesitates, and her turn passes.', 2);
      await wait(1.8); ev.rest();
    }

    // a foe gathers a charged blow (Black Noon, Void Sphere): it can be seen coming, and lands on the foe's next turn.
    // Its ground glow pulses until then
    async function chargeTurn(f, hd, ev) {
      if (!f) { ev.rest(); return; }
      UI.banner(hd.name, 2.2); shotAt(f.pos, 1.2, 2.4);
      const W = f.m; if (W.ACTIONS && W.ACTIONS.blackNoonCharge) W.play('blackNoonCharge', true); else if (W.ACTIONS && W.ACTIONS.charge) W.play('charge', true); else if (W.ACTIONS && W.ACTIONS.cast) W.play('cast', true);
      FX.ring(f.pos, 0xc49cff, 0.3, 3.2 * (f.look.fxScale || 1), 1.2, 0.9); FX.converge(() => chest(f), [0.8, 0.65, 1], 1.3, 80);
      SND.sfx.darkGather(); f.charged = true;
      UI.note(shownName(E.unit(f.key)) + ' gathers ' + hd.name + '. It falls on its next turn.', 2.6);
      await wait(1.8); ev.rest();
    }

    // ---------- playing a turn's log ----------
    // The log splits into parts, each starting at a move, a strike, a Trance, a herb or a turn; each part plays its
    // own choreography, and the blows inside it are shown at that choreography's hit times
    const OWN_BANNER = { defend: 1, guard: 1, lunara: 1, envoi: 1, guardian: 1, seal: 1, curtain: 1, cradle: 1 };
    async function playLog(log) {
      const parts = [];
      for (const e of log) {
        if (['turn', 'move', 'strike', 'trance', 'charge', 'herb', 'stagger'].includes(e.t) || !parts.length) parts.push([e]);
        else parts[parts.length - 1].push(e);
      }
      for (const part of parts) {
        const hd = part[0], ev = events(part.slice(1));
        // fight-camera: the director is told that a move begins, who makes it and whom its blows will land on, and (below)
        // that it has ended: it cuts in close on whoever acts, shows the blow landing, and backs out (DIR.beat)
        if ((hd.t === 'move' || hd.t === 'herb' || hd.t === 'charge') && F[hd.who]) {
          const ts = []; for (const e of part) { const f = (e.t === 'hit' || e.t === 'heal' || e.t === 'miss') && e.to ? F[e.to] : null; if (f && !ts.includes(f)) ts.push(f); }
          if (!ts.length && hd.target && F[hd.target]) ts.push(F[hd.target]);
          DIR.beat(F[hd.who], { targets: ts, id: hd.t === 'move' ? hd.move : hd.t }); // Experiment: (staged camera) and which move it is (id)
        }
        // Experiment: (staged camera) a Trance beginning and a summoned friend's blow are staged as moves are (they had only their own shots)
        else if (STAGED.on && hd.t === 'trance' && F[hd.who]) DIR.beat(F[hd.who], { targets: [], id: 'trance-' + hd.who });
        else if (STAGED.on && hd.t === 'strike') { const ts = []; for (const e of part) { const f = (e.t === 'hit' || e.t === 'heal' || e.t === 'miss') && e.to ? F[e.to] : null; if (f && !ts.includes(f)) ts.push(f); } DIR.beat(null, { targets: ts, id: 'strike-' + hd.who, noLook: true }); }
        if (hd.t === 'turn') {
          // Defend and Guard last until the hero's next turn
          if (S.guard[hd.who]) { S.guard[hd.who] = false; F[hd.who].m.guard(false); if (hd.who === 'io') FX.shield(false); }
          ev.rest();
        } else if (hd.t === 'trance') { await transform(F[hd.who]); ev.rest(); }
        else if (hd.t === 'strike' && hd.who === 'lunara') await lunaraStrike(ev);
        else if (hd.t === 'strike' && hd.who === 'envoi' && EN) await envoiStrike(ev);
        else if (hd.t === 'herb') await useHerb(F[hd.who], hd, ev);
        else if (hd.t === 'charge') await (F[hd.who] && F[hd.who].kind === 'bramble' ? lureTurn(F[hd.who], hd, ev) : F[hd.who] && F[hd.who].kind === 'colossus' ? bloomTurn(F[hd.who], hd, ev) : chargeTurn(F[hd.who], hd, ev));
        else if (hd.t === 'stagger') await hesitate(F[hd.who], ev);
        else if (hd.t === 'move') {
          const f = F[hd.who], u = E.unit(hd.who), t = hd.target ? F[hd.target] : null;
          if (u.side === 'hero') {
            D[u.key].mp = u.mp;
            const fn = ({ sol: SOL_MOVES, jester: JESTER_MOVES, fox: FOX_MOVES, ranger: RANGER_MOVES }[f.key] || IO_MOVES)[hd.move];
            if (!OWN_BANNER[hd.move]) UI.banner(hd.name, hd.move === 'moonlight' || hd.move === 'highNoon' ? 2.2 : 1.4);
            if (!S.guard[f.key] && f.m.guard && hd.move !== 'defend' && hd.move !== 'cradle') { /* a guard ends when she acts */ }
            if (fn) await fn(f, t || firstFoe(), ev); else { await wait(0.8); ev.rest(); }
            if (f.key === 'sol') D.sol.heat = u.heat;
          } else {
            if (hd.released) f.charged = false;
            UI.banner(hd.name, hd.move === 'eclipse' ? 2.4 : 1.4);
            // each kind of foe with choreography of its own; any other (a new mob) plays its moves from its model (anyMove)
            const table = { wisp: WISP_MOVES, halcyon: HALCYON_MOVES, bramble: BRAMBLE_MOVES, colossus: COLOSSUS_MOVES, noctara: NOCTARA_MOVES, wraith: WRAITH_MOVES }[f.kind], fn = table && table[hd.move];
            if (fn) await fn(f, ev); else await anyMove(f, hd, ev);
          }
        } else if (hd.t === 'frostEnds' && ev.has()) await thaw(hd, ev);
        else { apply(hd); ev.rest(); } // anything between turns, such as the frost wearing off
        DIR.endBeat(); // fight-camera
        if (E.over === 'lose' && !living('hero').length) break;
      }
      sync();
    }

    // ---------- choosing a command, and its target ----------
    function menuMain(s) {
      const h = s.unit, has = (id) => s.options.find((o) => o.id === id), list = [];
      if (h.id === 'io') {
        if (has('moonlight')) list.push({ id: 'moonlight', label: 'Moonlight', hot: true });
        list.push({ id: 'attack', label: 'Attack' }, { id: 'witchcraft', label: 'Witchcraft' }, { id: 'moonlore', label: 'Moonlore' });
        if (['thorn', 'salve', 'garden', 'revive', 'cradle'].some(has)) list.push({ id: 'herbcraft', label: 'Herbcraft' });
        const sums = ['lunara', 'envoi', 'guardian'].map(has).filter(Boolean);
        list.push({ id: 'summon', label: 'Summon', disabled: !sums.some((o) => o.ok) });
      } else if (h.id === 'jester') {
        // Moon Faire's Jester: Sealed Fate (or Curtain Call) when a foe is sealed, her attack, and her two taunts
        const sf = has('curtain') || has('seal');
        if (sf && sf.ok) list.push({ id: sf.id, label: sf.name, hot: true });
        list.push({ id: 'rebuke', label: 'Gilded Rebuke' }, { id: 'taunts', label: 'Taunts' });
        if (sf && !sf.ok) list.push({ id: sf.id, label: sf.name, disabled: true });
      } else if (h.id === 'fox') {
        // Coven: Europa: her cut, and her Chaos
        list.push({ id: 'fangs', label: 'Hemline Fangs' }, { id: 'chaos', label: 'Chaos' });
      } else if (h.id === 'ranger') {
        // Coven: Callisto: her bow, and the Gem when it is lit
        const gm = has('gem'); list.push({ id: 'bow', label: 'Moonsteel Draw' }); if (gm) list.push({ id: 'gem', label: 'The Gem', tag: gm.ok ? '' : gm.why, disabled: !gm.ok, hot: gm.ok });
      } else {
        // Kestrel, once Sol knows the knight
        if (has('kestrel') && has('kestrel').ok) list.push({ id: 'kestrel', label: 'Kestrel', tag: 'Once', hot: true });
        if (has('highNoon')) list.push({ id: 'highNoon', label: 'High Noon', hot: true });
        list.push(has('daybreak') ? { id: 'daybreak', label: 'Daybreak' } : { id: 'attack', label: 'Attack' });
        list.push({ id: 'arts', label: 'Sword Arts' });
      }
      if (s.options.some((o) => o.herb)) list.push({ id: 'item', label: 'Item', disabled: !s.options.some((o) => o.herb && o.ok) });
      if (h.id === 'io') list.push({ id: 'defend', label: 'Defend' }); else if (h.id === 'sol') list.push({ id: 'guard', label: 'Guard' });
      if (has('flee')) list.push({ id: 'flee', label: has('flee').name || 'Flee' });
      return list;
    }
    const tagOf = (o) => (o.mp ? o.mp + ' MP' : o.heat ? (o.id === 'solarCrest' ? 'All' : '−' + o.heat) + ' Heat' : '');
    function menuOf(s, which) {
      const back = { id: 'back', label: 'Back' };
      const item = (id) => { const o = s.options.find((x) => x.id === id); return o ? { id, label: o.name, tag: tagOf(o), disabled: !o.ok } : null; };
      if (which === 'witchcraft') return ['flame', 'crescent', 'briars'].map(item).filter(Boolean).concat([back]);
      if (which === 'moonlore') return ['mend', 'waxing', 'moonsteel', 'harvest'].map(item).filter(Boolean).concat([back]);
      if (which === 'herbcraft') return ['thorn', 'salve', 'garden', 'revive', 'cradle'].map(item).filter(Boolean).concat([back]);
      if (which === 'taunts') return ['jab', 'hheal'].map(item).filter(Boolean).concat([back]);
      if (which === 'chaos') return ['stitch', 'needles', 'cloth', 'quilt', 'decoy'].map((id) => { const it = item(id), o = s.options.find((x) => x.id === id); if (it && o && !o.ok && o.why && o.why !== 'MP') it.tag = o.why; return it; }).filter(Boolean).concat([back]);
      if (which === 'summon') return ['lunara', 'envoi', 'guardian'].map((id) => { const o = s.options.find((x) => x.id === id); return o ? { id, label: o.name, tag: o.ok ? 'Once' : o.why, disabled: !o.ok } : null; }).filter(Boolean).concat([back]);
      if (which === 'arts') return ['flareCut', 'sunder', 'emberRush', 'solarCrest', 'stoopRise'].map(item).filter(Boolean).concat([back]);
      if (which === 'item') return s.options.filter((o) => o.herb).map((o) => ({ id: o.id, label: o.name, tag: o.ok ? '' : o.why, disabled: !o.ok })).concat([back]);
      return menuMain(s);
    }
    const SUB = { witchcraft: 'Witchcraft', moonlore: 'Moonlore', herbcraft: 'Herbcraft', taunts: 'Taunts', chaos: 'Chaos', summon: 'Summon', arts: 'Sword Arts', item: 'Item' };
    // the target list: foes with how hurt they are, or allies with their HP; an arrow marks the one pointed at
    function targetMenu(s, o, done, backTo) {
      const ts = o.targets.map((k) => F[k]).filter(Boolean);
      const list = ts.map((f) => {
        const u = E.unit(f.key), d = D[f.key];
        return { id: f.key, label: shownName(u), tag: u.side === 'foe' ? Math.round(100 * d.hp / u.maxHp) + '%' : nf(d.hp) + ' HP', first: false };
      });
      // the most hurt is pointed at first: the weakest foe, or the ally who needs it most
      let best = 0, bv = Infinity;
      ts.forEach((f, i) => { const v = D[f.key].hp / E.unit(f.key).maxHp; if (v < bv) { bv = v; best = i; } });
      if (list[best]) list[best].first = true;
      list.push({ id: 'back', label: 'Back' });
      UI.open(list, o.name, (id) => { UI.mark(null); if (id === 'back') return backTo(); done(id); }, (it) => UI.mark(it && F[it.id] ? F[it.id] : null));
    }
    function chooseCommand(s) {
      return new Promise((res) => {
        if (S.auto && window.BattleSim) {
          setTimeout(() => { const [id, t] = typeof S.auto === 'function' ? S.auto(E, s, S.rand) : window.BattleSim.POLICIES[S.auto](E, s, S.rand); res([id, t]); }, 250);
          return;
        }
        const main = () => UI.open(menuMain(s), heroes.length > 1 ? s.unit.name : null, onCmd);
        // a first battle's tip (cfg.tips.menu), shown over the first command menu until a command is picked
        let tip = false;
        if (cfg.tips && cfg.tips.menu && !S.tipMenu) { S.tipMenu = true; tip = true; UI.msg(cfg.tips.menu, true); }
        const done = (v) => { if (tip) UI.hideMsg(); res(v); };
        const onCmd = (id) => {
          if (SUB[id]) return UI.open(menuOf(s, id), SUB[id], onCmd);
          if (id === 'back') return main();
          const o = s.options.find((x) => x.id === id);
          if (!o || !o.ok) return;
          if (o.targets.length > 1) return targetMenu(s, o, (t) => done([id, t]), main);
          done([id, o.targets[0]]);
        };
        main();
      });
    }
    async function runTurn() {
      S.acting = true;
      const s = E.turn();
      if (s.type === 'choose') {
        await playLog(s.log);
        if (E.over) return finish();
        // Sol knows the knight: from her third turn, half her HP, or her Warden's Vow (the engine offers Kestrel then)
        if (cfg.alias && !S.known && s.unit.id === 'sol' && s.options.some((o) => o.id === 'kestrel' && o.ok)) await recognize();
        S.choosing = s.unit.key;
        // the whole field while a command and a target are chosen, every foe in frame
        if (foes.length > 1 || heroes.length > 1) shotField(2); else shotBoth(F[s.unit.key].pos, firstFoe().pos, 1, 2);
        const [id, t] = await chooseCommand(s);
        S.choosing = null; UI.waitMenu();
        const log = E.choose(id, t);
        await playLog(log);
      } else await playLog(s.log);
      if (E.over) return finish();
      // anyone knocked out of place walks back (not a fallen hero, and not Sol hanging in the air)
      await Promise.all(standing().filter((f) => D[f.key].hp > 0 && f.m.action !== 'stoopRise' && !(E.unit(f.key) && (E.unit(f.key).lured || E.unit(f.key).charmed))).map((f) => goHome(f, 2.2)));
      shotField(2);
      S.acting = false;
    }
    function updateBattle(dt) {
      if (S.state !== 'battle' || S.acting) return;
      const log = E.tick(dt);
      if (log.length) { S.acting = true; playLog(log).then(() => { if (E.over) finish(); else S.acting = false; }); return; }
      if (E.ready()) runTurn();
    }

    // ---------- the story beats: the foes arrive; the end ----------
    let skipRes = null, skipP = Promise.resolve();
    const ws = (sec) => Promise.race([wait(sec), skipP]);
    async function intro(quick) {
      S.state = 'intro'; S.skip = false;
      skipP = new Promise((r) => { skipRes = r; });
      if (cfg.bridge && foes.length === 1 && !quick) {
        // the first fight: the wraith crosses the bridge from the Thornwood, the camera following it to its place
        const f = foes[0], W = f.m;
        $('skip').hidden = false;
        f.pos = { x: ROUTE[0].x, z: ROUTE[0].z }; f.yaw = f.tyaw = faceYaw(ROUTE[0], ROUTE[1]);
        shotAt(f.pos, 1.45, 1.4); UI.msg('Something stirs in the Thornwood…');
        await ws(1.5);
        W.root.visible = true;
        if (!S.skip) {
          W.play('appear', true); SND.sfx.wraithRise(1.2);
          FX.burst(new THREE.Vector3(f.pos.x, 1.4, f.pos.z), [0.3, 1, 0.55], 60, 3); FX.ring(f.pos, 0x3cff8a, 0.2, 2.2, 0.8, 1);
          await ws(1.7);
        }
        UI.hideMsg();
        if (!S.skip) { followShot(() => f.pos, 1.3, 2.2); for (let i = 1; i < ROUTE.length && !S.skip; i++) await Promise.race([moveTo(f, ROUTE[i].x, ROUTE[i].z, 2.5), skipP]); }
        $('skip').hidden = true;
        if (S.skip) { f.target = null; f.res = null; f.pos = { x: f.home.x, z: f.home.z }; W.reset(); }
      } else {
        // the foes rise where they stand, with a line of story before and after when the page has one
        for (const f of foes) { f.pos = { x: f.home.x, z: f.home.z }; f.yaw = f.tyaw = f.home.yaw; }
        const told = cfg.introMsg && !quick, said = (x) => (typeof x === 'function' ? x(E.foes) : x);
        // fights-polish: on an upright phone the painting's slice is centred on the party (it was its middle, and Io stood
        // outside it at the left); elsewhere the painting's middle, as before
        let cx0 = IW / 2; if (upright() && heroes.length) { let x = 0, z = 0; for (const h of heroes) { x += h.pos.x; z += h.pos.z; } cx0 = toPx(tmpV.set(x / heroes.length, 1, z / heroes.length))[0]; }
        if (told) { $('skip').hidden = false; shot(cx0, IH * 0.4, 0, 1.4); UI.msg(said(cfg.introMsg)); await ws(2.6); }
        // fights-polish: on an upright phone the painter's fixed camera shows only a narrow slice of the wide painting, so
        // the party was cut at the edge while the foes rose: there the moving camera takes over now, not after the intro
        S.dirEarly = upright() && !cfg.standing; if (S.dirEarly) DIR.start();
        shotField(3);
        // after a cutscene (cfg.standing) the foes already stand where it left them, so they don't rise a second time
        for (const f of foes) {
          if (cfg.standing) { f.m.root.visible = true; if (f.m.reset) f.m.reset(); continue; }
          f.m.root.visible = true; f.m.play('appear', true);
          FX.burst(new THREE.Vector3(f.pos.x, f.tall * 0.6, f.pos.z), f.look.appearColor || (f.kind === 'wisp' ? [0.8, 0.6, 1] : [0.3, 1, 0.55]), 40, 2.6);
          await wait(0.25);
        }
        if (!cfg.standing) { SND.sfx.foesAppear(foes[0] && foes[0].kind); if (BF) BF.roar(foes.some((f) => f.tall > 3) ? 1.2 : 0.6); await wait(0.6); }
        if (told && cfg.introAfter && !S.skip) { UI.msg(said(cfg.introAfter), true); await ws(2.6); }
        UI.hideMsg(); $('skip').hidden = true;
      }
      for (const f of foes) { f.m.root.visible = true; f.tyaw = f.home.yaw; }
      for (const h of heroes) h.tyaw = h.home.yaw;
      // after a cutscene, in an arena: the fight opens on the cutscene's last picture (everyone in the field shot, before
      // the menus show: each cutscene's README, "The hand-over") and holds it while that picture fades into it, so
      // nothing moves under the cross-fade; then the menus come. The game is told to fade it (its shown) only once that
      // shot is on the screen: wait(0) carries on after the next frame is drawn, and that frame also builds the new foes'
      // shaders, which can take a second, while the fade (the browser's, off this thread) would have uncovered the
      // frame before it, the close-up on Io. (S.opening: the lens and crop it held, for the game test.) On a flat painting,
      // as it always has
      if (AF && cfg.standing) {
        shotField(50); applyCam(1); await wait(0);
        S.opening = { fov: camera.fov, aspect: camera.aspect, view: Object.assign({}, camera.view) };
        if (cfg.game && cfg.game.shown) cfg.game.shown();
        await wait(1);
      }
      UI.showBattle(true); UI.buildWindows(); UI.status(); layoutView();
      DIR.start(S.dirEarly); S.dirEarly = false; // fights-polish: glides on from the upright intro's shot
      shotField(2);
      io().m.play('cast'); UI.msg(cfg.attackText ? cfg.attackText(E.foes) : 'The foes attack!'); S.musicBase = cfg.finale ? (MP.finale || MP.boss) : cfg.fanfare || foes.some((f) => f.kind === 'halcyon' || f.kind === 'noctara' || f.kind === 'colossus') ? MP.boss : MP.battle; SND.startMusic(S.musicBase);
      await wait(1.4); UI.hideMsg();
      S.state = 'battle'; S.t0 = clock.t;
    }
    // the stolen lamplight flies home: a light from the beaten foe's heart to each dark window, which glows again
    async function relightTown(from) {
      const W = SC.windows; if (!W || !W.length) return;
      shot(IW / 2, IH * 0.42, 0, 1.6);
      UI.msg(cfg.winLightsText || 'The stolen lamplight flies home.', true);
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -2.5), arrivals = [];
      W.forEach(([u, v], i) => {
        // (in an arena the windows are far off beyond the fen: each light flies off toward its own, and is lost in the dark)
        const to = new THREE.Vector3(); if (AF) rayAt(u, v).at(60, to); else if (!rayAt(u, v).intersectPlane(plane, to)) return;
        arrivals.push(wait(i * 0.16).then(() => FX.projectile({ from: from.clone(), to: () => to, dur: 0.85 + Math.random() * 0.35, arc: 1.2 + Math.random(), side: rnd(-0.3, 0.3), color: 0xffe2a8, halo: 0xff9a40, size: 0.2, trail: [1, 0.78, 0.4], light: 0xffb45a, lightI: 2 }))
          .then(() => { TOWN.to[i] = 1; SND.sfx.windowLight(); }));
      });
      await Promise.all(arrivals);
      await wait(1.6); UI.hideMsg();
    }
    async function finish() {
      if (S.state === 'over') return;
      S.state = 'over'; S.acting = true; UI.waitMenu(); S.rimeOn = false;
      const r = E.result(); S.result = r;
      // Envoi still warding when the fight ends: it burns away quietly
      if (EN && EN.on) { EN.on = false; EN.m.play('leave', true); }
      // and Lunara, if she is still up, sinks away
      if (LU && LU.on) { LU.on = false; LU.m.play('leave', true); }
      const mark = (k) => S.trace.push([k, +clock.t.toFixed(2)]);
      mark('finish');
      if (r.outcome === 'win' && cfg.finale) await finaleEnding(mark);
      else if (r.outcome === 'win') {
        UI.cinematic(true); SND.stopMusic(1.2);
        await wait(0.3); clock.scale = 1; clock.slowT = 0;
        // the last foe to fall: the robe falls empty (or the flame goes out), and the soul goes home as a pale moth
        const lastF = foes.filter((f) => f.m.action === 'die').sort((a, b) => a.m.progress - b.m.progress)[0] || foes[0];
        shotAt(lastF.pos, lastF.tall > 3 ? 0.8 : 1.35, 2, lastF.tall * 0.5);
        for (let i = 0; i < 4; i++) { await wait(0.28); const p = chest(lastF); p.x += rnd(-0.3, 0.3); p.y += rnd(-0.4, 0.3); FX.burst(p, lastF.look.appearColor || (lastF.kind === 'wisp' ? [0.8, 0.6, 1] : [0.3, 1, 0.55]), 26, 3); }
        SND.sfx.soulHome(lastF.kind); mark('die');
        await until(() => lastF.m.progress >= 0.7 || lastF.m.progress < 0); mark('moth');
        UI.msg((typeof cfg.winMoth === 'function' ? cfg.winMoth(E.foes) : cfg.winMoth) || 'A pale moth rises and drifts down into the Moonwell: the soul has gone home.', true);
        await until(() => foes.every((f) => f.m.progress >= 0.99 || f.m.progress < 0 || f.m.action !== 'die'));
        mark('released'); UI.hideMsg();
        if (cfg.winLights) { const src = foes.find((f) => f.look.lights) || lastF; await relightTown(src.m.anchor('heart', V())); mark('relit'); }
        if (cfg.winEnvoi && EN) { UI.hideEnemy(); await envoiMade(); mark('envoi'); }
        // the story's set fights and the great foes end on the longer fanfare
        UI.cinematic(false); UI.hideEnemy(); if (cfg.fanfare) SND.sfx.fanfare(); else SND.sfx.victory();
        const up = living('hero');
        if (DIR.free) { DIR.followF = null; DIR.bow(); } else shotField(2);
        for (const h of up) { h.tyaw = DIR.free ? DIR.bowYaw(h) : 0.25; h.spin = TAU; h.m.play('victory', true); }
        await until(() => up.every((h) => h.m.action !== 'victory' || h.m.progress >= 1));
        mark('victory'); await wait(0.9);
      } else if (r.outcome === 'retreat') await retreatEnding(mark);
      else if (r.outcome === 'fled') { SND.stopMusic(1.0); await wait(1.2); UI.hideMsg(); }
      else if (cfg.spared) await sparedEnding(mark);
      else {
        SND.stopMusic(1.0); SND.sfx.defeat();
        // after the defeat piece, the plan's lament (Dirge) plays on under the end card
        if (MP.fallen) setTimeout(() => { if (!S.dead) SND.startMusic(MP.fallen); }, 6800);
        for (const h of heroes) { h.m.guard(false); if (h.m.action !== 'kneel') h.m.play('kneel', true); }
        FX.shield(false); shotField(2); UI.vignette(0.6);
        await wait(2.0);
      }
      mark('card'); showEnd(r);
    }

    // ---------- the ending (lore answer 10): Envoi's last strike is the real sending. The letters burn for good and their
    // light rises; the stars come back; Noctara is not killed but becomes night with stars in it; Halcyon's blade warms,
    // and she goes home as a moth rising ----------
    async function finaleEnding(mark) {
      const L = cfg.endingLines || [], io = F.io, s = F.sol;
      const noc = foes.find((f) => E.unit(f.key).id === 'noctara'), hal = foes.find((f) => E.unit(f.key).id === 'halcyon');
      UI.cinematic(true); UI.hideEnemy(); SND.stopMusic(2);
      await wait(0.4); clock.scale = 1; clock.slowT = 0; darkTo(0, 0.4); UI.tint(0); S.rimeOn = false;
      for (const h of heroes) if (D[h.key].hp <= 0) { h.m.play('rise', true); D[h.key].hp = 1; }
      if (noc) { noc.m.play('hurt', true); shotAt(noc.pos, 1.0, 1.6); }
      if (L[0]) { UI.msg(L[0], true); await wait(3.2); }
      // Io calls Envoi one last time, and it wraps the Starless
      if (EN && noc) {
        const M = EN.m;
        EN.pos = { x: EN.home.x, z: EN.home.z }; EN.yaw = EN.tyaw = faceYaw(EN.home, noc.pos) - 0.5; EN.wrap = noc;
        io.tyaw = faceYaw(io.pos, EN.pos); io.m.play('summon', true); SND.sfx.prayer('envoi');
        await untilP(io.m, io.m.ACTIONS.summon.cues[0]);
        await FX.projectile({ from: io.m.flamePos(V()), to: () => new THREE.Vector3(EN.pos.x, 1.6, EN.pos.z), dur: 0.7, arc: 1.2, color: 0xfff1d8, halo: 0xffb45a, size: 0.26, trail: [1, 0.85, 0.6], light: 0xffc890, lightI: 3 });
        M.root.visible = true; if (M.fx) M.fx.visible = true; EN.shadow.visible = true; EN.on = true;
        M.play('summon', true); SND.sfx.lettersFold(); envoiShot([{ x: noc.pos.x, y: noc.tall, z: noc.pos.z }], 1.2);
        await untilP(M, 0.27); if (s && D.sol.hp > 0) { s.m.play('flareCut', true); SND.sfx.lanternSpark(); }
        await until(() => !M.busy);
        if (L[1]) UI.msg(L[1], true);
        M.play('envoi', true); SND.sfx.envoiWrap();
        const A = M.ACTIONS.envoi;
        for (let k = 0; k < A.hits.length; k++) {
          await untilP(M, A.hits[k]);
          const p = chest(noc), last = k === A.hits.length - 1;
          FX.burst(p, [1, 0.8, 0.5], last ? 140 : 26, last ? 6 : 3); FX.flashLight(p, 0xffd0a0, last ? 9 : 2.5, last ? 0.8 : 0.25, last ? 12 : 6);
          if (last) { UI.flash('#fff1c8', 0.95, 0.9); SND.sfx.lastWord(1.5); addShake(20); } else { SND.sfx.letterBurn(0.7); addShake(4); }
        }
        // the letters' light rises into the sky, and the stars come back
        for (let i = 0; i < 18; i++) { const a = rnd(0, TAU), r = rnd(0.2, 2.2); FX.beam({ x: noc.pos.x + Math.cos(a) * r, z: noc.pos.z + Math.sin(a) * r }, 0xfff0c8, 0.25, 16, 2.4 + rnd(0, 1.2)); }
        FX.rise(() => noc.pos, [1, 0.9, 0.7], 3.2, 90, 2.4);
        await until(() => M.progress < 0 || M.progress >= 1);
        EN.on = false; EN.wrap = null; envoiHide();
      }
      mark('sending');
      TOWN.starsTo = 1; shot(IW / 2, IH * 0.3, 0, 0.9);
      if (L[2]) { UI.msg(L[2], true); await wait(3.6); }
      // Noctara becomes night with stars in it
      if (noc) { shotAt(noc.pos, 0.9, 1.4); noc.m.play('die', true); SND.sfx.starsReturn(); }
      if (L[3]) { UI.msg(L[3], true); await wait(4.2); }
      mark('night');
      // Halcyon's blade warms, and she goes home as a moth rising
      if (hal) { shotAt(hal.pos, 1.3, 1.4); hal.m.play('die', true); SND.sfx.release('halcyon'); }
      if (L[4]) { UI.msg(L[4], true); await wait(5.2); }
      mark('home');
      UI.hideMsg(); SND.sfx.victory();
      const up = living('hero'); if (DIR.free) DIR.bow(); else shotField(1.5);
      for (const h of up) { h.tyaw = DIR.free ? DIR.bowYaw(h) : 0.25; h.m.play('victory', true); }
      if (L[5]) { UI.msg(L[5], true); await wait(3.4); UI.hideMsg(); }
      UI.cinematic(false);
    }

    // ---------- Halcyon's ambush: Sol knows her; she retreats, or spares them; Sol learns Kestrel Stoop ----------
    const knight = () => foes.find((f) => cfg.alias && cfg.alias[E.unit(f.key).id]) || foes[0];
    // Sol knows the stance, not the face (lore answer 2): the knight's name becomes Halcyon, and Kestrel opens
    async function recognize() {
      S.known = true;
      const f = knight(), u = E.unit(f.key), s = F.sol, L = cfg.knowLines || [];
      UI.rename(f.key, u.name);
      UI.cinematic(true); UI.vignette(0.4);
      if (s && D.sol.hp > 0) { faceTo(s, f); shotBoth(s.pos, f.pos, 1.1, 2.2); } else shotAt(f.pos, 1.4, 2.2);
      SND.sfx.chime();
      UI.msg((u.vowed && L.vow) || L[0] || 'Sol knows that stance.', true); await wait(3.2);
      if (L[1]) { UI.msg(L[1], true); await wait(3.4); }
      UI.hideMsg(); UI.vignette(0); UI.cinematic(false);
      if (S.state === 'battle') UI.note('Kestrel: once, Sol can call to her.', 2.2);
    }
    // Sol learns Kestrel Stoop: the fight stirred a memory. She springs up and hangs in the air like a kestrel
    async function learnStoop(mark) {
      const s = F.sol, L = cfg.stoopLines || []; if (!s) return;
      if (D.sol.hp <= 0) { s.m.play('rise', true); D.sol.hp = 1; await wait(1.1); }
      s.m.guard(false); s.tyaw = s.home.yaw; shotFit([s.pos, { x: s.pos.x, y: 4.6, z: s.pos.z }], 1, 1.6);
      if (L[0]) { UI.msg(L[0], true); await wait(3.6); }
      s.m.play('stoopRise', true); SND.sfx.swish();
      FX.ring(s.pos, 0xffd070, 0.3, 2.6, 0.8, 1); FX.rise(() => s.pos, [1, 0.8, 0.45], 1.4, 40, 0.5);
      await untilP(s.m, 0.6); SND.sfx.chime(); UI.banner('Sol learns Kestrel Stoop', 2.8);
      if (L[1]) UI.msg(L[1], true);
      await wait(2.8); UI.hideMsg();
      if (mark) mark('stoop');
    }
    // brought down to 20% of her HP, Halcyon steps back and the dark takes her (her model's retreat)
    async function retreatEnding(mark) {
      const f = knight(), L = cfg.retreatLines || [];
      UI.cinematic(true); SND.stopMusic(1.4);
      await wait(0.4); clock.scale = 1; clock.slowT = 0;
      for (const h of heroes) { h.m.guard(false); }
      FX.shield(false);
      // Coven (tidy): Sol's recognizing ("Sol knows that stance.") only when the fight's own data gives its lines (old
      // Envoi's Halcyon fight did). This game's fights that end by their foe stopping (the knight of light, the fire's
      // first form) give none, and showed old Envoi's words here. Was: if (!S.known) await recognize();
      if (!S.known && cfg.knowLines) await recognize();
      UI.cinematic(true); faceTo(f, { pos: centerOf(heroes.map((h) => h.pos)) });
      shotAt(f.pos, 1.3, 2);
      if (L[0]) { UI.msg(L[0], true); await wait(3.0); }
      f.m.play('retreat', true); SND.sfx.darkRetreat();
      if (L[1]) UI.msg(L[1], true);
      await until(() => !f.m.busy); f.out = true; mark('retreat');
      await wait(1.2); UI.hideMsg(); UI.hideEnemy();
      // Coven (tidy): Sol learns Kestrel Stoop only when the fight's data gives its lines (was: await learnStoop(mark);)
      if (cfg.stoopLines) await learnStoop(mark);
      UI.cinematic(false);
    }
    // the party falls: Sol drags herself up and stands over Io, and Halcyon sees her old squire and leaves (lore answer 2)
    async function sparedEnding(mark) {
      const f = knight(), s = F.sol, i = io(), L = cfg.sparedLines || [];
      SND.stopMusic(1.2); SND.sfx.defeat();
      for (const h of heroes) { h.m.guard(false); if (h.m.action !== 'kneel') h.m.play('kneel', true); }
      FX.shield(false); UI.cinematic(true); UI.vignette(0.45);
      await wait(1.6); clock.scale = 1; clock.slowT = 0;
      // Coven (tidy): as in retreatEnding, only with the fight's own lines (was: if (!S.known) await recognize();)
      if (!S.known && cfg.knowLines) await recognize();
      UI.cinematic(true); UI.vignette(0.45);
      // she walks toward Io, blade low
      shotBoth(i.pos, f.pos, 1, 1.6);
      if (L[0]) UI.msg(L[0], true);
      const near = toward(f.pos, i.pos, 2.3); await moveTo(f, near.x, near.z, 1.5); faceTo(f, i);
      // Sol gets up and stands between them
      if (s) {
        s.m.play('rise', true); D.sol.hp = 1; await wait(0.8);
        if (L[1]) UI.msg(L[1], true);
        const p = toward(f.pos, i.pos, 0.95); await moveTo(s, p.x, p.z, 2.0); faceTo(s, f); s.m.guard(true);
        shotBoth(s.pos, f.pos, 1.2, 2);
        await wait(2.4);
      }
      mark('stand');
      f.m.play('stagger', true);
      if (L[2]) { UI.msg(L[2], true); await wait(3.4); }
      f.m.play('retreat', true); SND.sfx.darkRetreat();
      if (L[3]) UI.msg(L[3], true);
      await until(() => !f.m.busy); f.out = true; mark('retreat');
      await wait(1.2); UI.hideMsg(); UI.hideEnemy(); UI.vignette(0);
      await learnStoop(mark);
      UI.cinematic(false);
    }
    // the end card: the battle time and damage dealt; on a win, the experience, the shards and the level-up
    function showEnd(r) {
      const win = r.outcome === 'win' || r.outcome === 'retreat', T = cfg.endTitles || {}, X = cfg.endTexts || {};
      $('endTitle').textContent = T[r.outcome] || (win ? 'Victory!' : r.outcome === 'fled' ? 'Got away' : 'Defeated');
      $('endText').textContent = X[r.outcome] || (win ? cfg.winText : r.outcome === 'fled' ? 'The party slips away. A fight that is fled gives nothing.' : cfg.loseText);
      const sec = (clock.t - S.t0), m = Math.floor(sec / 60), s = Math.floor(sec % 60);
      $('stTime').textContent = m + ':' + String(s).padStart(2, '0'); $('stDmg').textContent = nf(S.dealt);
      const F = PACE.fps, fl = $('stFps');
      if (fl) fl.textContent = F.t > 2000 ? 'Frame rate: ' + Math.round(F.n * 1000 / F.t) + ' a second on average, ' + Math.round(F.low || F.n * 1000 / F.t) + ' in the slowest second (' + (PACE.cap ? 'capped at ' + PACE.cap : 'no cap') + ').' : '';
      $('xpBox').hidden = !win; $('lvlBox').hidden = true;
      $('again').textContent = cfg.game ? 'Continue' : win || r.outcome === 'fled' ? 'Fight again' : 'Try again';
      if (win) {
        const lead = E.unit(heroes[0].key);
        let lv = lead.level, xp = (cfg.xp || 0) + r.xp, ups = 0;
        while (lv < RL.MAX_LEVEL && xp >= RL.xpNeed(lv)) { xp -= RL.xpNeed(lv); lv++; ups++; }
        $('xpGain').textContent = '+' + nf(r.xp); $('shardGain').textContent = '+' + nf(r.shards);
        $('xpNext').textContent = lv >= RL.MAX_LEVEL ? 'the highest level' : nf(xp) + ' of ' + nf(RL.xpNeed(lv)) + ' to level ' + (lv + 1);
        const bar = $('xpBar'); bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth; bar.style.transition = '';
        setTimeout(() => { bar.style.width = (lv >= RL.MAX_LEVEL ? 100 : 100 * xp / RL.xpNeed(lv)).toFixed(1) + '%'; }, 120);
        if (ups) {
          const k0 = RL.scale(lead.level), k1 = RL.scale(lv), dl = $('lvlList');
          $('lvlTitle').textContent = (heroes.length > 1 ? 'The party is level ' : 'Io is level ') + lv + '!';
          dl.textContent = '';
          for (const h of heroes) { const H = RL.HEROES[h.key]; el('dt', null, dl, H.name + '’s HP'); el('dd', null, dl, nf(H.hp * k0) + ' → ' + nf(H.hp * k1)); }
          el('dt', null, dl, 'Io’s MP'); el('dd', null, dl, Math.round(RL.HEROES.io.mp * RL.mpScale(lead.level)) + ' → ' + Math.round(RL.HEROES.io.mp * RL.mpScale(lv)));
          el('dt', null, dl, 'Flame Bolt'); el('dd', null, dl, nf(330 * k0) + ' → ' + nf(330 * k1));
          $('lvlBox').hidden = false;
          SND.sfx.levelUp();
        }
      }
      $('end').hidden = false; if (!coarse) $('again').focus({ preventScroll: true });
    }

    // ---------- building the fight: the heroes once, the foes for each fight ----------
    let shadowTex = null, lightTex = null;
    const disc = (r, map, color, add2, order) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 36), new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false, blending: add2 ? THREE.AdditiveBlending : THREE.NormalBlending })); m.rotation.x = -Math.PI / 2; m.renderOrder = order; scene.add(m); return m; };
    const addModel = (m) => { scene.add(m.root); if (m.fx) scene.add(m.fx); lightOnly(m.root); if (m.fx) lightOnly(m.fx); return m; };
    function centerOf(list) { let x = 0, z = 0; for (const p of list) { x += p.x; z += p.z; } return { x: x / list.length, z: z / list.length }; }
    function buildFoes() {
      for (const f of foes) { scene.remove(f.m.root); if (f.m.fx) scene.remove(f.m.fx); dispose(f.m); scene.remove(f.shadow); if (f.glow) scene.remove(f.glow); delete F[f.key]; }
      foes = [];
      const units = E.foes, slots = cfg.slots.slice(0, units.length).map(spot);
      const heroC = centerOf(heroes.map((h) => h.home));
      units.forEach((u, i) => {
        const look = cfg.foeLook[u.id], m = addModel(cfg.makeFoe(u.id, u.level, i));
        const home = slots[i]; home.yaw = faceYaw(home, heroC) + (look.yawBias === undefined ? 0.4 : look.yawBias);
        const f = fighter(u.key, m, look, home); f.side = 'foe';
        f.shadow = disc(look.shadow || 0.7, shadowTex, 0xffffff, false, 1); f.shadow.scale.set(1, 0.8, 1);
        if (look.glow) f.glow = disc(look.glow[0], lightTex, look.glow[1], true, 2);
        if (m.state && look.state) Object.assign(m.state, look.state(u));
        m.root.visible = false;
        F[u.key] = f; foes.push(f);
      });
      const foeC = centerOf(foes.map((f) => f.home));
      for (const h of heroes) { h.home.yaw = faceYaw(h.home, foeC) + (h.look.yawBias === undefined ? -0.35 : h.look.yawBias); h.yaw = h.tyaw = h.home.yaw; }
      lightOnly(scene);
    }
    function resetHeroes() {
      for (const h of heroes) {
        if (h.m.reset) h.m.reset();
        h.m.guard(false); h.pos = { x: h.home.x, z: h.home.z }; h.yaw = h.tyaw = h.home.yaw; h.target = null; h.res = null; h.spin = 0; h.aim = null; h.aimAt = null; h.trance = 0; h.out = false; h.heldBy = null; h.y = 0; h.vy = 0;
        if (h.inside) { h.inside = false; h.m.root.visible = true; if (h.m.fx) h.m.fx.visible = true; }
        if (h.m.state) { h.m.state.heat = 0; h.m.state.sunburn = 0; h.m.state.trance = 0; }
      }
      FX.shield(false); S.rimeOn = false;
      if (BF) BF.storm(0); skyTo(0); SKY.v = 0;
      for (let i = 0; i < TOWN.a.length; i++) TOWN.a[i] = TOWN.to[i] = 0; TOWN.stars = TOWN.starsTo = 0; TOWN.ver++;
      darkTo(0, 0.1); { const c = $('cold'); if (c) c.style.opacity = '0'; }
      for (const f of foes) f.charged = false;
      LU.m.reset(); LU.on = false; LU.m.root.visible = false; if (LU.m.fx) LU.m.fx.visible = false; LU.shadow.visible = false;
      if (EN) { envoiHide(); EN.wrap = null; for (const d of ENV.ink) d.s.visible = false; }
    }
    async function begin(quick) {
      $('start').hidden = true; $('end').hidden = true;
      PACE.fps = { n: 0, t: 0, secN: 0, secT: 0, low: 0, prev: 0 };
      UI.vignette(0); UI.cinematic(false); UI.tint(0); UI.showBattle(false);
      newEngine(); resetHeroes(); buildFoes();
      // an arena's weather for this fight (a wild fight's now and then rolls rain or a storm), and its painted lamps,
      // dark while a great wraith has their light
      if (AF) { AF.setWeather(cfg.weather || 'clear'); if (cfg.winLights) AF.setLamps(0, true); }
      S.acting = false; S.state = 'intro';
      await intro(quick);
    }

    // ---------- the start card's choices (the party page): the party's level and the pack ----------
    function buildPicker() {
      const box = $('picker'); if (!box || !cfg.packs) return;
      box.hidden = false;
      const lv = $('pickLevel'), out = $('pickLevelOut'), sel = $('pickPack');
      const note = () => { const n = $('pickNote'); if (n && cfg.pickNote) n.textContent = cfg.pickNote(PICK.level); };
      lv.min = cfg.levels[0]; lv.max = cfg.levels[1]; lv.value = PICK.level; out.textContent = PICK.level;
      lv.addEventListener('input', () => { PICK.level = +lv.value; out.textContent = PICK.level; note(); });
      cfg.packs.forEach((p, i) => el('option', { value: String(i) }, sel, p.name));
      if (cfg.packs.length < 2 && sel.closest('label')) sel.closest('label').hidden = true;
      sel.value = String(PICK.pack); sel.addEventListener('change', () => { PICK.pack = +sel.value; note(); });
      note();
    }

    // ---------- the arena (src/fx/arena.js), answering what a flat battle's living battlefield is asked ----------
    // impact, roar, shake and storm do there what they do over a flat painting, on live ground; and in an arena the
    // effects' flashes also light the ground round them, their rings ripple through the grass, and a Wrath brings red
    // lightning down into the clearing now and then, away from the fighters
    function arenaField() {
      const glows = [0, 1, 2].map(() => ({ p: new THREE.Vector3(), r: 0, c: new THREE.Color(), I: 0, t: 1, dur: 1 }));
      let gi = 0, strikeT = 5;
      const fl = FX.flashLight, rg = FX.ring;
      FX.flashLight = (p, color, I, dur, dist) => { const G = glows[gi++ % 3]; G.p.copy(p); G.r = (dist || 6) * 0.9; G.c.set(color); G.I = Math.min(2.4, I * 0.3); G.t = 0; G.dur = Math.max(0.2, dur); return fl(p, color, I, dur, dist); };
      FX.ring = (p, color, r0, r1, dur, op, tex) => { if (p && r1 >= 1.2) AF.ripple(p.x, p.z, Math.min(0.8, r1 * 0.1) * (op || 1)); return rg(p, color, r0, r1, dur, op, tex); };
      AF.onThunder = (k, near) => { SND.sfx.thunder(near ? 1.3 : 0.4 + 0.4 * k); addShake(near ? 10 : 3); if (near) UI.flash('#ffe0e0', 0.45, 0.35); };
      // somewhere on the ground the camera sees, at least 4 m from everyone in the fight
      const away = () => {
        let best = { x: 0, z: -14 };
        for (let i = 0; i < 30; i++) {
          const p = { x: (Math.random() - 0.5) * 22, z: -2 - Math.random() * 14 };
          if (standing().every((f) => Math.hypot(f.pos.x - p.x, f.pos.z - p.z) > 4)) { best = p; break; }
        }
        return best;
      };
      return {
        grp: AF.root, air: {},
        update(dt, t) {
          for (let i = 0; i < 3; i++) { const G = glows[i]; G.t += dt; const k = G.t < G.dur ? 1 - G.t / G.dur : 0; AF.glow(i, G.p.x, G.p.y, G.p.z, G.r, k > 0 ? G.c : null, G.I * k); }
          if (AF.wrath > 0.7 && dt > 0 && (strikeT -= dt) <= 0) { strikeT = 7 + Math.random() * 7; const p = away(); AF.strike(p.x, p.z); }
          AF.update(t, dt);
        },
        impact(p, k) { AF.impact(p.x, p.z, Math.min(1.3, k)); if (k >= 0.9) AF.decal('crack', p.x, p.z, 2.2 * k, { glow: 0.25 }); if (k >= 1.1) AF.throwDebris(p.x, p.z, k, 16); },
        roar(k) { AF.roar(Math.min(1, k)); },
        shake(px) { if (px >= 12) AF.roar(Math.min(0.5, px / 40)); },
        storm(v) { AF.setWrath(v); },
        dispose() { FX.flashLight = fl; FX.ring = rg; AF.dispose(); },
      };
    }

    // ---------- main loop ----------
    let last = 0, fxKids = -1, glowG = null, rimeEdge = null;
    const heldV = new THREE.Vector3();
    const flameP = new THREE.Vector3();
    function frame(now) {
      if (S.dead) return;
      if (pace(now)) { requestAnimationFrame(frame); return; }
      const rdt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 0.016; last = now;
      countFrame(now);
      advance(rdt, true);
      requestAnimationFrame(frame);
    }
    // Experiment: (staged camera) the frame's work is its own function (advance), so the checks can step the fight's clock
    // by hand on a machine that draws one frame a second (window.__battle.step). Nothing in it changed but the block marked below
    function advance(rdt, draw) {
      if (clock.slowT > 0) { clock.slowT -= rdt; if (clock.slowT <= 0) clock.scale = 1; }
      let dt = rdt;
      if (clock.stop > 0) { clock.stop -= rdt; dt = 0; } else dt *= clock.scale;
      dt *= clock.turbo;
      clock.t += dt;
      tickWaits();
      updateBattle(dt);

      // Experiment: (the witches face the foes) a witch at rest faces the middle of the foes still standing, not the middle
      // of where they all stood when the fight began (so when one of two falls she turns to the one that is left)
      if (STAGED.on) { const fs = living('foe').filter((f) => f.m.root.visible); if (fs.length) { const c = centerOf(fs.map((f) => f.pos)); for (const h of heroes) { const y = faceYaw(h.home, c); if (Math.abs(y - h.home.yaw) > 1e-4) { if (h.tyaw === h.home.yaw) h.tyaw = y; h.home.yaw = y; } } } }
      for (const f of heroes.concat(foes)) {
        const mv = stepActor(f, dt);
        // held in the Bramble Horror's canes: carried to where its canes hold her chest, lifted on each squeeze; dropped, she falls
        if (f.heldBy) {
          const H = f.heldBy.m.holding || 0;
          if (H > 0.01) { f.heldBy.m.anchor('held', heldV); f.pos.x += (heldV.x - f.pos.x) * H; f.pos.z += (heldV.z - f.pos.z) * H; f.y = Math.max(0, heldV.y - (f.chestH || 1.1)) * H; f.vy = 0; }
          else if (!f.heldBy.m.busy) f.heldBy = null;
        }
        if (!f.heldBy && f.y > 0) { f.vy = (f.vy || 0) - 9.8 * dt; f.y = Math.max(0, f.y + f.vy * dt); if (!f.y) f.vy = 0; }
        if ((f.kind === 'bramble' || f.kind === 'colossus') && f.m.state && E) { const u = E.unit(f.key); if (u) f.m.state.wilt = 1 - D[f.key].hp / u.maxHp; }
        // the Colossus holds its bud open while its heart is bare
        if (f.kind === 'colossus' && f.m.state) f.m.state.open += ((f.openShown && !f.out ? 1 : 0) - f.m.state.open) * Math.min(1, dt * 3);
        // inside the Colossus's shut bud, its prey is out of sight
        if (f.side === 'hero') { const inside = !!(f.heldBy && f.heldBy.m.inside > 0.5); if (inside !== !!f.inside) { f.inside = inside; f.m.root.visible = !inside; if (f.m.fx) f.m.fx.visible = !inside; } }
        f.phase += mv * 4.2; f.wb += ((mv > 1e-4 ? 1 : 0) - f.wb) * Math.min(1, dt * 10);
        const d = D[f.key];
        f.trance += (((d && d.inTrance) ? 1 : 0) - f.trance) * Math.min(1, dt * 3);
        if (f.key === 'io') f.m.trance = f.trance;
        if (f.m.state) {
          const t = f.aim || f.aimAt || (f.side === 'hero' ? firstFoe() : io());
          if (t && t !== f) { const c = chest(t); f.m.state.target = { x: c.x, y: c.y, z: c.z }; }
          if (f.key === 'sol' && d) { f.m.state.heat = d.heat / 100; f.m.state.sunburn = d.heat >= 70 || d.inTrance ? 1 : 0; f.m.state.trance = f.trance; }
        }
        f.m.root.position.set(f.pos.x, f.y || 0, f.pos.z); f.m.root.rotation.y = f.yaw;
        if (f.key === 'jester' && KORE_FACES) koreTurn(f, dt); // Experiment: (Kore faces her target)
        if (f.key === 'jester' && f.m.game && E) {
          // Moon Faire's Fate, shown as it shows it: dust falling round each foe like sand, thicker as its Fate grows; locked into a ring once sealed
          f.m.game.fates = foes.map((g2) => { const u = E.unit(g2.key), d2 = D[g2.key]; if (!u || d2.hp <= 0 || g2.out) return null; const fate = d2.fate || 0; return { x: g2.pos.x, y: 0, z: g2.pos.z, r: (g2.look && g2.look.halfW) || 0.6, h: g2.tall, k: fate > 0 ? Math.min(1, fate / Math.max(1, d2.hp)) : 0, sealed: fate > 0 && fate >= d2.hp }; });
          f.m.game.catches = E.taunt || 0;
        }
        if (TRANCE_FX[f.key]) { const d3 = D[f.key]; TRANCE_FX[f.key].set(f.glowHold ? 1 : d3 && d3.inTrance && d3.hp > 0 ? 0.75 : 0); TRANCE_FX[f.key].update(dt, clock.t); }
        f.m.animate(f.phase, f.wb, clock.t, dt);
        const dying = f.m.action === 'die' && f.m.progress >= 0, fade = dying ? 1 - f.m.progress : f.m.root.visible ? 1 : 0;
        f.shadow.position.set(f.pos.x, 0.006, f.pos.z); f.shadow.material.opacity = 0.7 * fade;
        if (f.key === 'io') { f.m.flamePos(flameP); f.glow.position.set(flameP.x, 0.012, flameP.z); f.glow.material.opacity = (0.14 + f.m.flameLight.intensity * 0.1) * (1 - (f.m.moon || 0)) * (d && d.hp > 0 ? 1 : 0.3) * (f.inside ? 0 : 1); }
        else if (f.glow) { f.glow.position.set(f.pos.x, 0.012, f.pos.z); f.glow.material.opacity = (f.charged ? 0.45 + 0.35 * Math.sin(clock.t * 5) : 0.32) * fade; }
      }
      // Lunara, while she is up
      if (LU.on || LU.m.busy) {
        stepActor(LU, dt);
        LU.m.root.position.set(LU.pos.x, 0, LU.pos.z); LU.m.root.rotation.y = LU.yaw;
        if (LU.m.state) { const t = firstFoe(); if (t) { const c = chest(t); LU.m.state.target = { x: c.x, y: c.y, z: c.z }; } }
        LU.m.animate(0, 0, clock.t, dt);
      } else if (LU.m.root.visible && LU.m.gone) { LU.m.root.visible = false; if (LU.m.fx) LU.m.fx.visible = false; LU.shadow.visible = false; }
      LU.shadow.position.set(LU.pos.x, 0.006, LU.pos.z);
      if (EN) stepEnvoi(dt, rdt);
      glowG.material.opacity += ((LU.on ? 0.55 : 0) - glowG.material.opacity) * Math.min(1, rdt * 2);
      stepRime(rdt);
      stepTown(rdt);

      // a point's meters to three.js's point size, under this far, narrow camera at its zoom (the effects and battlefield.js)
      const pointScale = IH * (view.s2 || 1) / (Math.max(1, view.h) * Math.tan(FOV / 2 * Math.PI / 180));
      FX.update(dt, clock.t, pointScale);
      if (BF) BF.update(dt, clock.t, pointScale);
      if (AF) {
        // the night's lights follow the arena's weather: a cloud over the moon, a storm, lightning, a Wrath
        const L = AF.light;
        LIT.hemi.color.copy(L.hemiSky); LIT.hemi.groundColor.copy(L.hemiGround); LIT.hemi.intensity = L.hemiI;
        LIT.moon.position.copy(L.dir).multiplyScalar(30); LIT.moon.color.copy(L.color); LIT.moon.intensity = L.I;
        LIT.fill.color.copy(L.fillC); LIT.fill.intensity = L.fillI;
      }
      stepSky(rdt);
      if (FX.grp.children.length !== fxKids) { lightOnly(FX.grp); fxKids = FX.grp.children.length; }
      applyCam(rdt);
      UI.status();
      UI.update(rdt);
      if (draw === false) return; // Experiment: (a check stepping the clock draws only its last step)
      if (FLIP) FLIP.render(scene, camera); else renderer.render(scene, camera);
    }
    // Experiment: (staged camera) the box, in metres, round every effect on the field now: everything drawn that is not the
    // place, a fighter's own body, a shadow or a ground glow. A summoned friend (Lunara, Envoi) counts as part of her move.
    // Sparks are sampled; anything parked under the ground or far off is left out. detail: true lists what it found
    const fxV = new THREE.Vector3(), fxS = new THREE.Vector3(), fxB = new THREE.Box3();
    function fxBox(detail, sink, o2) {
      if (!scene) return null;
      const skip = new Set(DIR.stageObjs ? DIR.stageObjs() : []);
      // (o2.roots: a fighter's own model is looked through too, for the spells that are part of it: Io's Herbcraft, her
      // Elderwood Guardian. Her body is not counted: what was showing when the move began is passed over (o2.skip))
      for (const f of heroes.concat(foes)) { if (!(o2 && o2.roots)) skip.add(f.m.root); skip.add(f.shadow); if (f.glow) skip.add(f.glow); }
      if (AF) skip.add(AF.root); if (LU) skip.add(LU.shadow); if (glowG) skip.add(glowG);
      const box = new THREE.Box3(), list = detail ? [] : null;
      const put = (ob, x, y, z) => { if (y < -0.4 || y > 80 || Math.abs(x) > 90 || Math.abs(z) > 90) return; ob.expandByPoint(fxV.set(x, Math.max(0, y), z)); if (sink) sink(x, Math.max(0, y), z); };
      const ex = new THREE.Vector3(), ey = new THREE.Vector3(), ec = new THREE.Vector3();
      const one = (o) => {
        const mt = Array.isArray(o.material) ? o.material[0] : o.material; if (!mt || mt.visible === false || mt.colorWrite === false) return;
        if (mt.uniforms && mt.uniforms.uAlpha && mt.uniforms.uAlpha.value < 0.03) return;
        if (mt.opacity !== undefined && mt.transparent && mt.opacity < 0.04) return;
        if (o.isSkinnedMesh) return;                                 // (a body, bent by its bones: where it is cannot be told from here, and it is framed as a fighter anyway)
        if (o2 && o2.skip && o2.skip.has(o)) return;                 // (what was already there when the move began: a standing shield, a Trance's glow, a summoned friend waiting)
        const b = new THREE.Box3(), e = o.matrixWorld.elements;
        if (Math.hypot(e[12] - camera.position.x, e[13] - camera.position.y, e[14] - camera.position.z) < 3.5) return; // (a sheet held up to the lens, such as Curtain Call's closing night, is not out on the field)
        if (o.isSprite) { o.getWorldScale(fxS); const sx = Math.abs(fxS.x), sy = Math.abs(fxS.y); if (Math.max(sx, sy) < 0.02) return;
          if (sy > 2 * sx) { /* a pillar of light (FX.beam), which stands on its foot and fades toward its top: counted to 85% of its height, and half its width */
            const y0 = e[13] - (o.center ? o.center.y : 0.5) * sy, hw = sx * 0.25; put(b, e[12] - hw, y0, e[14]); put(b, e[12] + hw, y0, e[14]); put(b, e[12], y0, e[14] - hw); put(b, e[12], y0, e[14] + hw); put(b, e[12], y0 + sy * 0.85, e[14]); }
          else { const r = Math.max(sx, sy) / 2 * 0.5; /* (a soft glow: counted as far as half-way out, where it has faded to a third) */ put(b, e[12] - r, e[13], e[14]); put(b, e[12] + r, e[13], e[14]); put(b, e[12], e[13] - r, e[14]); put(b, e[12], e[13] + r, e[14]); put(b, e[12], e[13], e[14] - r); put(b, e[12], e[13], e[14] + r); } }
        else if (o.isPoints) {
          if (mt.isShaderMaterial) return; // (sparks moved on the graphics card: where they are is not known here)
          const P = o.geometry.attributes.position; if (!P) return; const n = Math.min(P.count, isFinite(o.geometry.drawRange.count) ? o.geometry.drawRange.count : P.count), st = Math.max(1, Math.ceil(n / 240));
          const C = o.geometry.attributes.color;
          for (let i = 0; i < n; i += st) { if (C && C.getX(i) + C.getY(i) + C.getZ(i) < 0.12) continue; fxV.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); put(b, fxV.x, fxV.y, fxV.z); }
        } else if (o.isMesh && o.geometry) {
          const g = o.geometry; if (!g.attributes.position) return;
          if (!g.boundingBox || (g.attributes.position.count <= 1500 && g.attributes.position.usage !== THREE.StaticDrawUsage)) g.computeBoundingBox();
          const gb = g.boundingBox; if (!gb || gb.isEmpty()) return;
          const corners = (M) => { for (const x of [gb.min.x, gb.max.x]) for (const y of [gb.min.y, gb.max.y]) for (const z of [gb.min.z, gb.max.z]) { fxV.set(x, y, z).applyMatrix4(M); put(b, fxV.x, fxV.y, fxV.z); } };
          if (o.isInstancedMesh) { const M = new THREE.Matrix4(), n = Math.min(o.count, 4000), st = Math.max(1, Math.ceil(n / 60)); for (let i = 0; i < n; i += st) { o.getMatrixAt(i, M); M.premultiply(o.matrixWorld); const me = M.elements; if (Math.abs(me[0]) + Math.abs(me[1]) + Math.abs(me[2]) < 1e-4) continue; corners(M); } }
          else {
            o.getWorldScale(fxS); if (Math.abs(fxS.x) + Math.abs(fxS.y) + Math.abs(fxS.z) < 1e-4) return;
            // a flat square sheet (a ring, a sigil, a black disc: a round picture on a square) reaches as far as the circle inside it, not its corners
            const sx = gb.max.x - gb.min.x, sy = gb.max.y - gb.min.y, sz = gb.max.z - gb.min.z, flat = sz < 1e-3 * Math.max(sx, sy) ? 'z' : sy < 1e-3 * Math.max(sx, sz) ? 'y' : '';
            if (flat) {
              const M = o.matrixWorld; ec.set((gb.min.x + gb.max.x) / 2, (gb.min.y + gb.max.y) / 2, (gb.min.z + gb.max.z) / 2).applyMatrix4(M);
              ex.set(sx / 2, 0, 0).transformDirection(M).multiplyScalar(sx / 2 * fxS.x); if (flat === 'z') ey.set(0, 1, 0).transformDirection(M).multiplyScalar(sy / 2 * fxS.y); else ey.set(0, 0, 1).transformDirection(M).multiplyScalar(sz / 2 * fxS.z);
              const lx = ex.length(), ly = ey.length();
              if (lx > 1e-4 && ly > 1e-4 && Math.abs(lx - ly) < 0.15 * Math.max(lx, ly)) { for (let i = 0; i < 12; i++) { const a2 = i / 12 * Math.PI * 2, c2 = Math.cos(a2), s2 = Math.sin(a2); put(b, ec.x + ex.x * c2 + ey.x * s2, ec.y + ex.y * c2 + ey.y * s2, ec.z + ex.z * c2 + ey.z * s2); } }
              // (and a thin streak of light, which fades toward its ends, as far as half its length)
              else if (lx > 1e-4 && ly > 1e-4 && Math.min(lx, ly) < 0.06 * Math.max(lx, ly)) { const a3 = lx > ly ? ex : ey; put(b, ec.x + a3.x * 0.5, ec.y + a3.y * 0.5, ec.z + a3.z * 0.5); put(b, ec.x - a3.x * 0.5, ec.y - a3.y * 0.5, ec.z - a3.z * 0.5); }
              else corners(M);
            } else corners(o.matrixWorld);
          }
        }
        if (b.isEmpty()) return; box.union(b); if (o2 && o2.seen) o2.seen.add(o);
        if (list) list.push({ name: o.name || (o.parent && o.parent.name) || '', type: o.type, mat: mt.type, min: b.min.toArray().map((v) => +v.toFixed(2)), max: b.max.toArray().map((v) => +v.toFixed(2)) });
      };
      const walk = (o) => { if (!o.visible || o.userData.noFx || o.isLight || /cloth|veil|brim|hair/i.test(o.name)) return; if (o.isMesh || o.isPoints || o.isSprite) one(o); for (const c of o.children) walk(c); };
      for (const top of scene.children) { if (skip.has(top)) continue; top.updateMatrixWorld(true); walk(top); }
      if (list) return { box: box.isEmpty() ? null : [box.min.toArray(), box.max.toArray()], list };
      return box;
    }
    // true when this refresh is skipped to hold the frame-rate cap; it also measures the screen's own rate
    function pace(now) {
      const d = PACE.prev ? now - PACE.prev : 0; PACE.prev = now;
      if (d > 2 && d < 100) {
        PACE.deltas.push(d); if (PACE.deltas.length > 90) PACE.deltas.shift();
        if (PACE.deltas.length >= 30 && (PACE.deltas.length % 30 === 0 || !PACE.hz)) {
          const a = PACE.deltas.slice().sort((x, y) => x - y), f = 1000 / a[a.length >> 1];
          const hz = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 240].find((r) => Math.abs(r - f) < 3) || Math.round(f);
          if (hz !== PACE.hz) { PACE.hz = hz; fpsLabel(); }
        }
      }
      if (!PACE.cap || (PACE.hz && PACE.cap >= PACE.hz - 3)) { PACE.due = 0; return false; }
      const iv = 1000 / PACE.cap;
      if (PACE.due && now < PACE.due - 3) return true;
      PACE.due = PACE.due && now - PACE.due < iv ? PACE.due + iv : now + iv;
      return false;
    }
    function countFrame(now) {
      const F = PACE.fps;
      if (S.state !== 'intro' && S.state !== 'battle' && S.state !== 'over') { F.prev = 0; return; }
      const d = F.prev ? now - F.prev : 0; F.prev = now;
      if (!d || d > 250) return; // a hidden tab or a stall before the first frame
      F.n++; F.t += d; F.secN++; F.secT += d;
      if (F.secT >= 1000) { const f = F.secN * 1000 / F.secT; F.low = F.low ? Math.min(F.low, f) : f; F.secN = 0; F.secT = 0; }
    }
    function fpsOptions() { const o = [0]; if (!PACE.hz || PACE.hz > 66) o.push(60); o.push(45, 30); return o; }
    function fpsLabel() {
      const b = $('fps'); if (!b) return;
      const n = PACE.cap && !(PACE.hz && PACE.cap >= PACE.hz - 3) ? PACE.cap : PACE.hz;
      b.querySelector('span').textContent = n ? n + ' fps' : 'fps';
      b.setAttribute('aria-label', 'Frame rate: ' + (PACE.cap ? 'capped at ' + PACE.cap : 'the screen’s own' + (PACE.hz ? ', ' + PACE.hz : '')) + ' frames a second. Tap to change.');
    }

    // frost at the screen's edges while the party is slowed (Frost Breath), as the wisp's bench drew it
    function stepRime(rdt) {
      const ov = $('rime'); if (!ov) return;
      S.rime += ((S.rimeOn ? 1 : 0) - S.rime) * Math.min(1, rdt * 3);
      if (S.rime < 0.01) { if (ov.style.opacity !== '0') ov.style.opacity = '0'; return; }
      const W = Math.max(2, Math.round(view.w * DPR / 2)), H = Math.max(2, Math.round(view.h * DPR / 2));
      if (!rimeEdge || rimeEdge.width !== W || rimeEdge.height !== H) {
        ov.width = W; ov.height = H; rimeEdge = { width: W, height: H };
        const x = ov.getContext('2d'), gr = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.hypot(W, H) * 0.56);
        gr.addColorStop(0, 'rgba(190,225,255,0)'); gr.addColorStop(0.65, 'rgba(170,215,255,0.14)'); gr.addColorStop(1, 'rgba(225,242,255,0.62)');
        x.fillStyle = gr; x.fillRect(0, 0, W, H);
        const L = Math.min(W, H);
        for (let i = 0; i < 900; i++) {
          const side = i % 4, f = Math.random(), depth = Math.pow(Math.random(), 2.4) * L * 0.14;
          const px = side < 2 ? f * W : side === 2 ? depth : W - depth, py = side === 0 ? depth : side === 1 ? H - depth : f * H;
          const a = Math.random() * Math.PI, len = (2 + Math.random() * 6) * (1 - depth / (L * 0.14) * 0.6), al = 0.12 + 0.4 * (1 - depth / (L * 0.14));
          x.strokeStyle = 'rgba(235,248,255,' + al.toFixed(3) + ')'; x.lineWidth = 0.8;
          x.beginPath(); for (let k = 0; k < 3; k++) { const b = a + k * Math.PI / 3; x.moveTo(px - Math.cos(b) * len, py - Math.sin(b) * len); x.lineTo(px + Math.cos(b) * len, py + Math.sin(b) * len); } x.stroke();
        }
      }
      ov.style.opacity = (S.rime * 0.9).toFixed(3);
    }

    function init() {
      for (const id of ['cold', 'dark']) if (!$(id)) { const d = el('div', { id, class: 'fill', 'aria-hidden': 'true' }); stage.insertBefore(d, $('flash')); }
      if (!$('sky')) stage.insertBefore(el('div', { id: 'sky', class: 'fill', 'aria-hidden': 'true' }), glCanvas);
      renderer = new THREE.WebGLRenderer({ canvas: glCanvas, alpha: true, antialias: true });
      renderer.setPixelRatio(DPR * SHARP); renderer.setClearColor(0x000000, 0);
      scene = new THREE.Scene();
      shadowTex = radialTex('rgba(10,4,16,0.62)', 'rgba(10,4,16,0.3)', 'rgba(10,4,16,0)');
      lightTex = radialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0.28)');
      LIT.hemi = new THREE.HemisphereLight(0x756aa8, 0x33262f, 1.1); scene.add(LIT.hemi);
      const moon = new THREE.DirectionalLight(0xb8c0ff, 0.62); moon.position.set(-5, 9, -12); scene.add(moon); LIT.moon = moon;
      const fill = new THREE.DirectionalLight(0xffdcc0, 0.42); fill.position.set(2, 5, 10); scene.add(fill); LIT.fill = fill;
      for (const i of SC.lamps) { const L = SC.layout.lights[i]; const p = new THREE.PointLight(new THREE.Color(L.c), L.i, L.d, 2); p.position.copy(lampPos(L.base, L.at)); scene.add(p); }
      const depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
      for (const o of SC.layout.occ) for (const poly of o.polys) { const m = new THREE.Mesh(cutout(poly, o.base), depthMat); m.renderOrder = -1; scene.add(m); }
      scene.add(FX.grp);
      if (AF) { BF = arenaField(); scene.add(BF.grp); scene.fog = AF.fog; if (cfg.winLights) AF.setLamps(0, true); }
      else if (window.makeBattlefield) { BF = makeBattlefield({ id: SC.id, g, IW, IH, onLightning: lightning }); scene.add(BF.grp); }
      // the heroes, in their places
      for (const hc of cfg.heroes) {
        const p = spot(hc.home); p.yaw = 0;
        const h = fighter(hc.id, addModel(hc.make()), hc, p);
        h.side = 'hero';
        h.shadow = disc(hc.shadow || 0.6, shadowTex, 0xffffff, false, 1); h.shadow.scale.set(1, 0.8, 1);
        if (hc.id === 'io') h.glow = disc(1.5, lightTex, 0xa845ff, true, 2);
        F[hc.id] = h; heroes.push(h);
      }
      // the Moon Faire witches: their own look, their glows (Io silver-green, the Jester purple), and the Flipbook look
      if (window.makeWitchLook) { WLOOK = makeWitchLook(renderer); for (const h of heroes) if (h.m.witch) WLOOK.add(h.m.root); }
      if (window.makeTrance) for (const h of heroes) if (h.m.witch && !RL.HEROES[h.key].noTrance) TRANCE_FX[h.key] = makeTrance(scene, h, h.key === 'jester' ? { color: 0xa64dff, colors: [0xb05cff, 0x7a2cff, 0xe0a8ff, 0xff6ad5, 0xffffff] } : { color: 0x9fe8c0, colors: [0xbfffe0, 0x9fe8c0, 0xe8f0ff, 0xffe9a8, 0xffffff] });
      if (window.makeFlipbook) { FLIP = makeFlipbook(renderer, { rows: cfg.flipRows || 220 }); let fv = !!cfg.flipbook; try { const v = localStorage.getItem('mfw.flipbook'); if (v !== null) fv = v === '1'; } catch (e) { /* kept while the page is open */ } FLIP.on = fv; }
      for (const h of heroes) { if (h.m.camera !== undefined || h.key === 'jester') h.m.camera = camera; }
      LU = fighter('lunara', addModel(cfg.makeLunara()), { kind: 'lunara', tall: 4.3 }, { x: LUN.x, z: LUN.z, yaw: 0.3 }); LU.on = false;
      LU.shadow = disc(0.9, shadowTex, 0xffffff, false, 1); LU.shadow.scale.set(1, 0.7, 1); LU.shadow.visible = false;
      glowG = disc(3.2, lightTex, 0xcfdcff, true, 2); glowG.position.set(WELL.x, 0.015, WELL.z); glowG.material.opacity = 0;
      if (cfg.makeEnvoi) {
        // as on its bench: between the party and the foes, nudged off Io so its coils keep clear of her
        const ep = AF ? spot(ARENA.envoiAt) : SC.envoiAt ? g(...SC.envoiAt) : g(720, 790); if (!AF && !SC.envoiAt) { ep.x += 0.55; ep.z -= 0.3; } ep.yaw = 0;
        EN = fighter('envoi', addModel(cfg.makeEnvoi()), { kind: 'envoi', tall: 6.4 }, ep); EN.on = false;
        EN.shadow = disc(1.6, shadowTex, 0xffffff, false, 1); EN.shadow.scale.set(1, 0.6, 1); EN.shadow.position.set(ep.x, 0.006, ep.z);
        initEnvoi();
      }
      lightOnly(scene);
      newEngine(); buildFoes();
      layoutView(); shotAt(heroes[0].pos, 1.35, 50); applyCam(1);
      // compile every shader up front (Lunara and the foes included), so the first summon doesn't stutter
      for (const f of foes) f.m.root.visible = true;
      renderer.compile(scene, camera);
      LU.m.root.visible = false; if (LU.m.fx) LU.m.fx.visible = false;
      if (EN) envoiHide();
      for (const f of foes) f.m.root.visible = false;
      requestAnimationFrame(frame);
      buildPicker();

      const beginBtn = $('begin');
      const ready = () => {
        if (cfg.game) { $('start').hidden = true; SND.init(); begin(!!cfg.quickIntro); return; }
        beginBtn.disabled = false; beginBtn.textContent = 'Begin the battle'; if (!coarse) beginBtn.focus({ preventScroll: true }); };
      paintImg.onload = () => { lastTf = ''; if (AF) AF.setPainting(paintImg); ready(); };
      // a painting that can't load: the game carries on without the fight (back to the map), a page says so
      paintImg.onerror = () => { beginBtn.textContent = 'The painting didn’t load. Reload to try again.'; if (cfg.game && cfg.game.onError) cfg.game.onError(new Error('the painting didn’t load: ' + SC.image)); };
      // read from beside the page when the build leaves it there (ART_BASE ''), as every other picture is
      paintImg.src = SC.image.startsWith('data:') ? SC.image : (window.ART_BASE != null ? window.ART_BASE : '../') + SC.image;
      beginBtn.addEventListener('click', () => { SND.init(); begin(!!cfg.quickIntro); });
      $('skipBtn').addEventListener('click', () => { S.skip = true; if (skipRes) skipRes(); });
      $('again').addEventListener('click', () => { if (cfg.game) { cfg.game.onEnd(S.result); return; } SND.init(); begin(true); });
      const change = $('change');
      if (change) { change.hidden = !cfg.packs; change.addEventListener('click', () => { $('end').hidden = true; $('start').hidden = false; UI.showBattle(false); S.state = 'boot'; }); }
      const fpsB = $('fps');
      if (fpsB) {
        fpsLabel();
        fpsB.addEventListener('click', () => {
          const o = fpsOptions(), i = o.indexOf(PACE.cap);
          PACE.cap = o[(i + 1) % o.length]; PACE.due = 0; fpsLabel();
          try { localStorage.setItem('envoi.fps', String(PACE.cap)); } catch (e) { /* not kept */ }
        });
      }
      const snd = $('snd');
      if (snd) snd.addEventListener('click', () => {
        SND.init(); const m = !SND.muted; SND.setMuted(m);
        snd.setAttribute('aria-pressed', String(!m)); snd.querySelector('span').textContent = m ? 'Sound off' : 'Sound on';
      });
      let tmr = 0;
      const onResize = () => { clearTimeout(tmr); tmr = setTimeout(layoutView, 100); };
      if (window.ResizeObserver) { ro = new ResizeObserver(onResize); ro.observe(stage); } else on(window, 'resize', onResize);
      // an arena keeps the fighters' feet above the menus while a command is chosen (applyCam), so it follows their height
      if (AF && window.ResizeObserver) { const ui = $('ui'); uiRo = new ResizeObserver(() => { view.uiNow = ui.hidden ? 0 : ui.offsetHeight + 12;
        if (STAGED.on && view.uiNow > (view.uiMax || 0) + 2) { view.uiMax = view.uiNow; if (DIR.free && DIR.last === 'wide' && !DIR.info().on) DIR.wide(2); } /* Experiment: (staged camera) the resting shot is fitted again above a taller menu (see usable) */ }); uiRo.observe(ui); }
      // fights-polish: and the bottom of the foes' name box at the top left, which an upright phone's shots keep clear (FRAMING.clearTop)
      if (AF && window.ResizeObserver) { const en = $('enemy'); enRo = new ResizeObserver(() => { const was = view.enemyH; view.enemyH = en.hidden ? 0 : en.offsetTop + en.offsetHeight;
        if (was !== view.enemyH && upright() && DIR.free && DIR.last === 'wide') DIR.wide(2); }); enRo.observe(en); } // (and the resting shot is fitted again when it changes)

      // test hooks for headless checks
      window.__battle = {
        get state() { return S.state; }, get engine() { return E; }, get shown() { return D; }, mood() { musicMood(); }, get menuOpen() { return UI.menuOpen; },
        get result() { return S.result; }, get acting() { return S.acting; }, get trace() { return S.trace; }, get pickState() { return PICK; },
        begin() { $('begin').click(); }, skip() { $('skipBtn').click(); }, pick(id) { return UI.pickId(id); }, again() { $('again').click(); },
        set turbo(v) { clock.turbo = v; }, get t() { return clock.t; }, set auto(p) { S.auto = p; }, get pace() { return { cap: PACE.cap, hz: PACE.hz, fps: PACE.fps }; },
        setFight(level, pack) { PICK.level = level; if (pack !== undefined) PICK.pack = pack; },
        // Moon Faire witches' test hooks: the fighters on the field (their models), and a unit charged up: its trance
        // ready, its MP, a foe's Fate (shown and real)
        get F() { return F; }, get DIR() { return DIR; },
        // Experiment: (staged camera) for the checks. step(sec, n, draw): the fight's clock stepped by hand, n steps of sec
        // seconds each (sec no more than 0.05), the page's own clock stopped; only the last step is drawn. fx(detail): the
        // box round the effects now, in metres, and where its corners are on the screen. staged: the staged camera's state
        // and the list of its shots with how long each lasted. facing(): for each witch, the angle (degrees) between where
        // she faces and the middle of the foes still standing, and between her and the one she aims at
        async step(sec, n, draw, raw) { const was = clock.turbo; for (let i = 0; i < (n || 1); i++) { clock.turbo = 1; advance(raw ? Math.min(0.1, sec) : Math.min(0.05, sec), draw !== false && i === (n || 1) - 1); /* raw: a step of up to 0.1 s, longer than the page itself ever takes (it stops at 0.05), for the veil's worst case */ clock.turbo = 0; await new Promise((r) => setTimeout(r, 0)); if (S.dead) break; } clock.turbo = 0; return clock.t; },
        fx(detail) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, behind = false; const v = new THREE.Vector3(); camera.updateMatrixWorld();
          const r = fxBox(true, (x, y, z) => { const p = toScreen(v.set(x, y, z)); if (p[2] > 1) behind = true; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }, DIR.ambient());
          if (!r.box) return { box: null, list: detail ? r.list : undefined }; const b = r.box;
          return { box: b.map((a) => a.map((q) => +q.toFixed(2))), screen: [x0, y0, x1, y1].map((q) => Math.round(q)), behind, list: detail ? r.list : undefined }; },
        draw() { const was = clock.turbo; clock.turbo = 0; advance(0, true); clock.turbo = was; },
        get staged() { return DIR.staged(); }, get stagedCloud() { return DIR.stagedCloud(); }, get stagedSet() { return STAGED; },
        facing() { const fs = living('foe').filter((f) => f.m.root.visible), c = fs.length ? centerOf(fs.map((f) => f.pos)) : null, deg = (a) => Math.round(Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 180 / Math.PI);
          return heroes.map((h) => { const o = { key: h.key, yaw: +h.yaw.toFixed(3), toFoes: c ? deg(h.yaw - faceYaw(h.pos, c)) : null, action: h.m.action || '', busy: !!h.m.busy, aim: h.aim ? h.aim.key : null };
            // Experiment: (Kore faces her target) for the checks: which way her hips, chest and head really point (read from her bones), as degrees off the middle of the foes and off the foe she is aimed at
            const SK = h.m.raw && h.m.raw.debug && h.m.raw.debug.SK;
            if (SK && SK.hips && SK.spine3) { h.m.root.updateMatrixWorld(true); const q = new THREE.Quaternion(), v = new THREE.Vector3(), yw = (b) => { SK[b].getWorldQuaternion(q); v.set(0, 0, 1).applyQuaternion(q); return Math.atan2(v.x, v.z); };
              const aimYaw = h.kfT != null ? h.kfT : h.key === 'jester' && h.tyaw !== h.home.yaw ? h.tyaw + Math.PI / 2 : null;
              o.body = { hips: c ? deg(yw('hips') - faceYaw(h.pos, c)) : null, chest: c ? deg(yw('spine3') - faceYaw(h.pos, c)) : null, head: c ? deg(yw('head') - faceYaw(h.pos, c)) : null, hipsAim: aimYaw != null ? deg(yw('hips') - aimYaw) : null, chestAim: aimYaw != null ? deg(yw('spine3') - aimYaw) : null, headAim: aimYaw != null ? deg(yw('head') - aimYaw) : null, turn: h.m.turn != null ? +(+h.m.turn).toFixed(3) : null }; }
            return o; }); },
        screenOf(x, y, z) { camera.updateMatrixWorld(); return toScreen(new THREE.Vector3(x, y, z)).map((q) => Math.round(q)); },
        // fight-camera, for the checks: the camera sent at once to a named shot (DIR.test: 'rest', 'front', 'profile', 'shoulder',
        // 'victim', 'target', 'clash', 'all', 'fit'), on fighter a (and b, the other one); where a move's beat stands; the
        // battle's clock stopped the moment a beat comes to one of the phases listed ('act', 'hit', 'out', 'rest': DIR.frozen
        // then says which; set turbo again to go on); the numbers on the screen; a number put up over a fighter; and what
        // ground the camera sees: the lower part of the picture is looked through at 45 places, and each place where the
        // look lands on the ground within 30 m of the camera is counted, and counted bare if no live ground grows there
        shot(kind, a, b) { return DIR.test(kind, F[a] || null, F[b] || null); },
        get beat() { return DIR.info(); }, get framing() { return FRAMING; },
        freezeOn(list) { DIR.freezeOn = list && list.length ? list : null; DIR.frozen = null; }, get frozen() { return DIR.frozen; },
        get numbers() { return UI.numbers; }, number(key, text, cls, where) { if (where === 'head') UI.number(head(F[key]), text, cls || 'word', 18); else UI.number(chest(F[key]), text, cls || ''); },
        ground() { return DIR.ground(); },
        charge(key, o) { const u = E.unit(key); o = o || {}; if (o.trance) { u.trance = 1; u.tranceReady = true; } if (o.mp != null) u.mp = o.mp; if (o.fate != null) u.fate = o.fate; if (o.hp != null) u.hp = o.hp; Object.assign(D[key], { mp: u.mp, fate: u.fate || 0, hp: u.hp, tr: u.trance }); },
        flipbook(on) { flipbook(on); },
        // a test shortcut: a unit down to n HP, shown and real (the first foe by default)
        weaken(n, who) { const f = who ? E.unit(who) : E.foes[0]; f.hp = Math.min(f.hp, n); D[f.key].hp = f.hp; },
        // the arena this fight is in (null on a flat painting), and what the last frame cost to draw (frame: its number)
        get arena() { return AF; }, get drawn() { const i = renderer ? renderer.info.render : {}; return { frame: i.frame, calls: i.calls, triangles: i.triangles, points: i.points, lines: i.lines }; },
        // the 3D's sharpness (1, 0.75 or 0.5), and the pixel ratio and the size it is drawn at
        get sharp() { const s = renderer ? renderer.getDrawingBufferSize(new THREE.Vector2()) : null; return { sharp: SHARP, ratio: renderer ? renderer.getPixelRatio() : 0, dpr: DPR, w: s ? s.x : 0, h: s ? s.y : 0 }; },
        // in an arena after a cutscene, the lens and crop the fight held while the cutscene's last picture faded into it
        get opening() { return S.opening || null; },
        // fights-polish: where each fighter stands on the screen, in CSS pixels (for the checks): the box round its body as
        // drawn now (its posed points, every third one; not its glows, shadows and effects), its height on the screen as a
        // person would measure it, and its height in metres. The stage's size, the menus' top and the name box's bottom too
        boxes() {
          const out = [], v = new THREE.Vector3();
          camera.updateMatrixWorld();
          for (const f of heroes.concat(foes)) {
            if (!f.m.root.visible || f.out) continue;
            f.m.root.updateMatrixWorld(true);
            let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, lo = 1e9, hi = -1e9;
            f.m.root.traverseVisible((o) => {
              if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
              const mt = Array.isArray(o.material) ? o.material[0] : o.material;
              if (mt && (mt.blending === THREE.AdditiveBlending || (mt.transparent && !mt.depthWrite) || mt.opacity < 0.05 || mt.colorWrite === false)) return;
              const P = o.geometry.attributes.position, n = P.count, step = n > 3000 ? 3 : 1;
              for (let i = 0; i < n; i += step) {
                if (o.isSkinnedMesh) o.boneTransform(i, v); else v.fromBufferAttribute(P, i);
                v.applyMatrix4(o.matrixWorld); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y);
                const p = toScreen(v); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
              }
            });
            // a creature made with Aethermoor M7's kit is bent on the graphics card in its own way, so its points cannot be
            // posed here: it is measured by where it stands, its stated height and its reach to either side
            const nominal = f.kind === 'm7';
            if (nominal) { x0 = y0 = 1e9; x1 = y1 = -1e9; lo = 0; hi = f.tall; const r = (f.look && f.look.halfW) || Math.max(0.3, f.tall * 0.4);
              for (const [dx, y, dz] of [[r, 0, 0], [-r, 0, 0], [0, 0, r], [0, 0, -r], [r, f.tall, 0], [-r, f.tall, 0]]) { const p = toScreen(v.set(f.pos.x + dx, y, f.pos.z + dz)); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } }
            // fight-camera: and how far it reaches to each side, and where on the screen the place it stands is (a giant may be cut by the edge)
            const foot = toScreen(v.set(f.pos.x, 0, f.pos.z));
            out.push({ key: f.key, side: f.side, kind: f.kind, tall: f.tall, nominal, box: [x0, y0, x1, y1].map((n) => Math.round(n)), hpx: Math.round(y1 - y0), mh: +(hi - Math.max(0, lo)).toFixed(2), halfW: (f.look && f.look.halfW) || 0, foot: [Math.round(foot[0]), Math.round(foot[1])], head: Math.round(toScreen(v.set(f.pos.x, f.tall, f.pos.z))[1]) });
          }
          const ui = $('ui'), en = $('enemy');
          return { w: view.w, h: view.h, shot: DIR.free ? DIR.last : 'painting', uiTop: ui && !ui.hidden ? view.h - ui.offsetHeight : view.h, enemyBottom: en && !en.hidden ? en.offsetTop + en.offsetHeight : 0, fighters: out };
        },
      };
    }
    setTimeout(() => {
      if (S.dead) return;
      try { init(); }
      catch (err) { console.error(err); const b = $('begin'); b.textContent = 'This battle needs WebGL, which isn’t available in this browser.'; if (cfg.game && cfg.game.onError) cfg.game.onError(err); }
    }, 30);
    // the game's teardown: the loop stops, the listeners come off, and the GPU and the models are let go
    function stop() {
      if (BF) { BF.dispose(); BF = null; }
      S.dead = true; SND.stopMusic(0.3);
      for (const [t, ty, fn] of offs) t.removeEventListener(ty, fn);
      if (ro) ro.disconnect();
      if (uiRo) uiRo.disconnect();
      if (enRo) enRo.disconnect(); // fights-polish
      for (const f of heroes.concat(foes)) dispose(f.m);
      if (LU) dispose(LU.m); if (EN) dispose(EN.m);
      if (renderer) { renderer.dispose(); renderer.forceContextLoss(); renderer = null; }
      if (window.__battle && window.__battle.engine === E) window.__battle = null;
    }
    // the 3D's sharpness changed in the middle of a fight (a page's Sharpness button): the 3D layer is drawn at once at
    // the new size, and the stage laid out again. Returns the sharpness in use
    function sharpness(v) {
      if (SHARPS.includes(v) && v !== SHARP) { SHARP = v; if (renderer) { renderer.setPixelRatio(DPR * SHARP); layoutView(); } }
      return SHARP;
    }
    // the Flipbook look, on or off at once (the painting is redrawn on its grid)
    function flipbook(on) { if (FLIP) { FLIP.on = !!on; lastTf = ''; } }
    return { stop, sharpness, flipbook };
  }

  // the stage's inner markup, as the demo pages write it, for the game to build a battle in (cfg.game)
  function markup() {
    return '<canvas id="paint" aria-hidden="true"></canvas><div id="tint" class="fill"></div><canvas id="gl" aria-hidden="true"></canvas>' +
      '<canvas id="rime" aria-hidden="true"></canvas><div id="vignette" class="fill"></div><div id="flash" class="fill"></div>' +
      '<div id="barT" class="bar"></div><div id="barB" class="bar"></div><div id="enemy" class="win" hidden></div>' +
      '<div id="banner" class="win" aria-live="polite"></div><div id="msg" class="win" role="status"></div><div id="nums" aria-hidden="true"></div>' +
      '<div id="marker" aria-hidden="true" hidden><svg viewBox="0 0 22 18"><path d="M2 2h18L11 16Z" fill="currentColor" stroke="#2c3160" stroke-width="1.6" stroke-linejoin="round"/></svg></div>' +
      '<div id="ui" hidden><div id="cmd" class="win" role="menu" aria-label="Commands"></div><div id="status" class="win" aria-label="The party"></div></div>' +
      '<div id="skip" hidden><button type="button" class="skipb" id="skipBtn">Skip intro</button></div>' +
      '<div id="start" class="overlay"><div class="card win"><button type="button" class="go" id="begin" disabled>Setting the scene…</button></div></div>' +
      '<div id="end" class="overlay" hidden><div class="card win"><h2 id="endTitle">Victory!</h2><p id="endText"></p>' +
      '<div class="stats"><div><b id="stTime">0:00</b><span>Battle time</span></div><div><b id="stDmg">0</b><span>Damage dealt</span></div></div>' +
      '<div class="xp" id="xpBox" hidden><div class="stats"><div><b id="xpGain">+0</b><span>Experience</span></div><div><b id="shardGain">+0</b><span>Sunstone shards</span></div></div>' +
      '<div class="row"><span>Next level</span><b id="xpNext"></b></div><div class="gauge"><i id="xpBar"></i></div></div>' +
      '<div class="lvl" id="lvlBox" hidden><h3 id="lvlTitle">Level up!</h3><dl id="lvlList"></dl><p>Every move hits and heals about 20% harder.</p></div>' +
      '<div class="btns"><button type="button" class="go" id="again">Continue</button></div></div></div>';
  }

  window.BattleScreen = { start, markup };
})();
