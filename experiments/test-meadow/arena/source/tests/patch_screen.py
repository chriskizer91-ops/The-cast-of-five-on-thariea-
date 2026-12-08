# patch_screen.py: applies the camera pass's changes to the COPY of Coven's game/battle/screen.js (every change marked "Experiment:").
# Run once on a pristine copy; it stops if a piece of text it expects is not there.
import sys, io
P = '/home/claude/work/arena/coven/game/battle/screen.js'
ORIG = '/home/claude/chriskizer91-ops/coven-of-the-moon-faire/game/battle/screen.js'   # read only
s = io.open(ORIG, encoding='utf-8').read()
n = [0]
def rep(old, new, count=1):
    global s
    if s.count(old) < 1: print('MISSING:', old[:90]); sys.exit(1)
    if count == 1 and s.count(old) != 1: print('NOT UNIQUE (%d):' % s.count(old), old[:90]); sys.exit(1)
    s = s.replace(old, new); n[0] += 1

# ---- 1. the settings ----
rep("""    const upright = () => view.w < view.h * FRAMING.upright, framing = () => (upright() ? FRAMING.tall : FRAMING);
""", """    const upright = () => view.w < view.h * FRAMING.upright, framing = () => (upright() ? FRAMING.tall : FRAMING);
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
    const STAGED = {
      on: !!AF && window.ARENA_CAMERA === 'new', look: 0.8, least: 0.7, eye: -3, scan: 0.1, pad: 0.25, back: 120, turnHome: true,
      pre: window.ARENA_CAMERA_PRE || {},        // { tall: { move: { r: [8 reaches], h } }, wide: { ... } }: an upright phone's and a wide screen's (the page's camera-pre.js)
    };
""")

# ---- 2. the director ----
# the close-up on a witch: from a little below level
rep("""          c = place(dirOf(face, A.side, turn, K.rise), new V3(p.x, f ? eff / 2 : y, p.z), pts, K.fov, Math.max(1.6, d));""",
"""          // Experiment: (staged camera) a witch is looked at from a little below level (STAGED.eye), so her eyes show under her brim; was K.rise for all
          c = place(o.dir ? o.dir : dirOf(face, A.side, turn, STAGED.on && f && f.side === 'hero' ? STAGED.eye : K.rise), new V3(p.x, f ? eff / 2 : y, p.z), pts, K.fov, Math.max(1.6, d)); // (o.dir: a direction given outright, for Kore's casts: see T.beat)""")
# shots asked for while a move plays
rep("""      const later = (fn) => function () { const a = arguments; if (held()) { B.pending = () => fn.apply(null, a); return undefined; } return fn.apply(null, a); };""",
"""      // Experiment: (staged camera) while a move plays, the shots its own choreography asks for are not taken (the staged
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
        for (const p of pts) { q.copy(p).project(tmp); if (q.z > 1 || Math.abs(q.x) > E + 0.005 || Math.abs(q.y) > U.yLim * 0.9 + 0.005) return false; } return true; };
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
      T.staged = () => ({ on: STAGED.on, id: X.id, phase: B.phase, cells: X.cells.size, shots: X.shots.map((x) => ({ kind: x.kind, move: x.move, sec: +((x.end || T.now) - x.start).toFixed(2), open: !x.end })), pts: B.on ? stagedPts().map((p) => p.toArray()) : [] });""")
rep("""      T.beat = (actor, o) => {
        if (!T.free || !C.on || !actor || !actor.m.root.visible) return;
        o = o || {};""",
"""      T.beat = (actor, o) => {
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
            if (tg) { const to = flat(new V3(tg.pos.x - actor.pos.x, 0, tg.pos.z - actor.pos.z)), front = new V3(-to.z, 0, to.x); c = closePlan(actor.pos, { f: actor, dir: dirOf(front, to, 38, STAGED.eye) }); if (blocked(c, c.subjects)) c = null; }
          }
          if (!c && actor && actor.m && actor.m.root.visible && !o.noLook) { c = closeOn(actor, false); if (blocked(c, c.subjects)) { c = closeOn(actor, true); if (blocked(c, c.subjects)) c = null; } }
          if (c) { go('look', c, 3, { cut: true, push: C.push, subject: actor, track: actor.pos }); B.act = 'look'; B.subjects = c.subjects; logShot('look'); phase('act'); }
          else { phase('work'); stagedShot(); }
          return;
        }
        if (!T.free || !C.on || !actor || !actor.m.root.visible) return;""")
rep("""      T.endBeat = () => { if (!B.on) return; B.ended = true; if (!held()) { B.on = false; B.pending = null; } };""",
"""      T.endBeat = () => { if (!B.on) return; B.ended = true; if (STAGED.on) return; /* Experiment: (staged camera) stagedStep ends it, once the shot has had its time */ if (!held()) { B.on = false; B.pending = null; } };""")
rep("""        T.now += rdt * clock.turbo; if (B.on) beatStep(); // fight-camera""",
"""        T.now += rdt * clock.turbo; if (B.on) { if (STAGED.on) stagedStep(); else beatStep(); } // fight-camera (Experiment: the staged camera's own step)""")
rep("""      T.info = () => ({ n: B.n,""", """      T.info = () => ({ id: X.id, t0: X.t0 || 0, n: B.n,""")
# the bow ends a beat: close the shot log too
rep("""      T.bow = () => { B.on = false; B.pending = null; const A = axes()""", """      T.bow = () => { B.on = false; B.pending = null; if (X.cur) { X.cur.end = T.now; X.cur = null; } const A = axes()""")
# the backdrop's own objects are not effects
rep("""      T.debug = () => ({ back: !!back,""", """      T.ambient = () => (B.on ? { skip: X.ambient, roots: !X.strike } : null);
      T.stageObjs = () => [back, mirror, ring, sky].filter(Boolean); // Experiment: (staged camera) the far backdrop's pieces, which fxBox leaves out
      T.debug = () => ({ back: !!back,""")
rep("""        const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh); T.ringTufts = n;""",
"""        const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.visible = false; mesh.userData.noFx = true; scene.add(mesh); T.ringTufts = n; // Experiment: noFx (the ground is not an effect: fxBox)""")

# ---- 3. the moves tell the director what they are; a Trance and a summon's blow are moves too ----
rep("""          DIR.beat(F[hd.who], { targets: ts });
        }""", """          DIR.beat(F[hd.who], { targets: ts, id: hd.t === 'move' ? hd.move : hd.t }); // Experiment: (staged camera) and which move it is (id)
        }
        // Experiment: (staged camera) a Trance beginning and a summoned friend's blow are staged as moves are (they had only their own shots)
        else if (STAGED.on && hd.t === 'trance' && F[hd.who]) DIR.beat(F[hd.who], { targets: [], id: 'trance-' + hd.who });
        else if (STAGED.on && hd.t === 'strike') { const ts = []; for (const e of part) { const f = (e.t === 'hit' || e.t === 'heal' || e.t === 'miss') && e.to ? F[e.to] : null; if (f && !ts.includes(f)) ts.push(f); } DIR.beat(null, { targets: ts, id: 'strike-' + hd.who, noLook: true }); }""")

# ---- 4. the witches face the foes ----
rep("""        const m = h.m, A = m.ACTIONS.garden; h.tyaw = 0.3; shotField(2.5);""",
"""        const m = h.m, A = m.ACTIONS.garden; if (!STAGED.on) h.tyaw = 0.3; shotField(2.5); // Experiment: (the witches face the foes) she keeps facing the foes; was turned to a set angle (0.3), which in this arena is side-on to them""")
rep("""      h.tyaw = faceYaw(h.pos, LUN); shotAt(h.pos, 1.7, 2.4);""",
"""      if (!STAGED.on) h.tyaw = faceYaw(h.pos, LUN); shotAt(h.pos, 1.7, 2.4); // Experiment: (the witches face the foes) she calls Lunara facing the foes; was turned to the Moonwell""")
rep("""      h.tyaw = faceYaw(h.pos, EN.pos); shotAt(h.pos, 1.7, 2.4);""",
"""      if (!STAGED.on) h.tyaw = faceYaw(h.pos, EN.pos); shotAt(h.pos, 1.7, 2.4); // Experiment: (the witches face the foes) she calls Envoi facing the foes; was turned to where Envoi lands""")

# ---- 5. the main loop in two parts, so a check can step the clock by hand; the witches' resting turn; fxBox ----
rep("""    function frame(now) {
      if (S.dead) return;
      if (pace(now)) { requestAnimationFrame(frame); return; }
      const rdt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 0.016; last = now;
      countFrame(now);
      if (clock.slowT > 0)""", """    function frame(now) {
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
      if (clock.slowT > 0)""")
rep("""      for (const f of heroes.concat(foes)) {
        const mv = stepActor(f, dt);""", """      // Experiment: (the witches face the foes) a witch at rest faces the middle of the foes still standing, not the middle
      // of where they all stood when the fight began (so when one of two falls she turns to the one that is left)
      if (STAGED.on) { const fs = living('foe').filter((f) => f.m.root.visible); if (fs.length) { const c = centerOf(fs.map((f) => f.pos)); for (const h of heroes) { const y = faceYaw(h.home, c); if (Math.abs(y - h.home.yaw) > 1e-4) { if (h.tyaw === h.home.yaw) h.tyaw = y; h.home.yaw = y; } } } }
      for (const f of heroes.concat(foes)) {
        const mv = stepActor(f, dt);""")
rep("""      if (FLIP) FLIP.render(scene, camera); else renderer.render(scene, camera);
      requestAnimationFrame(frame);
    }""", """      if (draw === false) return; // Experiment: (a check stepping the clock draws only its last step)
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
    }""")

# ---- 6. the checks' hooks ----
rep("""        get F() { return F; }, get DIR() { return DIR; },""", """        get F() { return F; }, get DIR() { return DIR; },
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
          return heroes.map((h) => ({ key: h.key, yaw: +h.yaw.toFixed(3), toFoes: c ? deg(h.yaw - faceYaw(h.pos, c)) : null, action: h.m.action || '', busy: !!h.m.busy, aim: h.aim ? h.aim.key : null })); },
        screenOf(x, y, z) { camera.updateMatrixWorld(); return toScreen(new THREE.Vector3(x, y, z)).map((q) => Math.round(q)); },""")

# ---- 7. the menus: the shots keep clear of the tallest menu seen so far ----
rep("""      const usable = () => { const ui = Math.max(0, Math.min(view.h * 0.6, view.uiH || 0)), Fr = framing(),""",
"""      // Experiment: (staged camera) the room above the menus is counted from the tallest the menus have been in this fight
      // (view.uiMax: Io's list of seven commands is taller than the "Waiting" box), so a witch choosing a move is not
      // covered to the knees by her own menu and the picture does not shift each time a menu opens. `now`: true for the
      // frame being drawn (it eases to a new height: view.uiEase), nothing for a shot being fitted (the height it will have)
      const usable = (now) => { const ui = Math.max(0, Math.min(view.h * 0.6, STAGED.on ? (now && view.uiEase ? view.uiEase : Math.max(view.uiH || 0, view.uiMax || 0)) : view.uiH || 0)), Fr = framing(),""")
rep("""        backdrop();
        const U = usable();
        camera.fov = T.fov;""", """        backdrop();
        if (STAGED.on) { const want = Math.max(view.uiH || 0, view.uiMax || 0); view.uiEase = view.uiEase ? view.uiEase + (want - view.uiEase) * Math.min(1, rdt * 4) : want; } // Experiment: (see usable)
        const U = usable(true);
        camera.fov = T.fov;""")
rep("""uiRo = new ResizeObserver(() => { view.uiNow = ui.hidden ? 0 : ui.offsetHeight + 12; });""",
"""uiRo = new ResizeObserver(() => { view.uiNow = ui.hidden ? 0 : ui.offsetHeight + 12;
        if (STAGED.on && view.uiNow > (view.uiMax || 0) + 2) { view.uiMax = view.uiNow; if (DIR.free && DIR.last === 'wide' && !DIR.info().on) DIR.wide(2); } /* Experiment: (staged camera) the resting shot is fitted again above a taller menu (see usable) */ });""")

# ---- 8. the black bars of a big move (a summons, a Trance, Curtain Call) cover the top of the picture: the staged shots keep under them ----
rep("""        const ok = (d) => { tmp.position.copy(look).addScaledVector(dir, d); tmp.lookAt(look); tmp.updateMatrixWorld(); for (const p of pts) { q.copy(p).project(tmp); if (q.z > 1 || Math.abs(q.x) > E || Math.abs(q.y) > U.yLim * 0.9) return false; } return true; };""",
"""        const yTop = topLimit(U); // Experiment: (staged camera) the top of the room, under the black bar when one is up (was U.yLim * 0.9 above as below)
        const ok = (d) => { tmp.position.copy(look).addScaledVector(dir, d); tmp.lookAt(look); tmp.updateMatrixWorld(); for (const p of pts) { q.copy(p).project(tmp); if (q.z > 1 || Math.abs(q.x) > E || q.y > yTop || q.y < -U.yLim * 0.9) return false; } return true; };""")
rep("""      // the distance along a direction at which every point fits (a little in from the edges)
""", """      // Experiment: (staged camera) how high in the picture a shot may reach: a little in from the top of the room above the menus, and,
      // while a big move's black bars are up (9% of the screen's height, screen.css), under the top bar with 6 px to spare
      const topLimit = (U) => { let y = U.yLim * 0.9; if (STAGED.on && stage.classList.contains('cine')) y = Math.min(y, 1 - 2 * U.off / U.H - 2 * (0.09 * view.h + 6) / U.H); return y; };
      // the distance along a direction at which every point fits (a little in from the edges)
""")
rep("""for (const p of pts) { q.copy(p).project(tmp); if (q.z > 1 || Math.abs(q.x) > E + 0.005 || Math.abs(q.y) > U.yLim * 0.9 + 0.005) return false; } return true; };""",
"""const yTop = topLimit(U); for (const p of pts) { q.copy(p).project(tmp); if (q.z > 1 || Math.abs(q.x) > E + 0.005 || q.y > yTop + 0.005 || q.y < -U.yLim * 0.9 - 0.005) return false; } return true; };""")
io.open(P, 'w', encoding='utf-8').write(s)
print('patched', n[0], 'places; size', len(s))
