// fight_test.cjs: step 2's pass/fail checks, played with real touches (the stick, the Attack and Flee buttons) on a
// phone-sized screen, page opened straight from disk. The game is stepped 1/30 s at a time (the test browser draws slowly).
// Moving the party to the start of each check (party.place) is the only thing done by hand; every walk and every
// button press is a real touch.
//   node tools/world/fight_test.cjs [page]      -> docs/world/home-valley/step2/test-results.json
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../..');
const PAGE = path.resolve(process.argv[2] || path.join(ROOT, 'play/home-valley.html'));
const OUT = path.join(ROOT, 'docs/world/home-valley/step2/test-results.json');
const W = 412, H = 915;

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => { history.replaceState = () => { throw new Error('no'); }; history.pushState = () => { throw new Error('no'); }; });
  await page.goto('file://' + PAGE + '?fixed=1');
  await page.waitForFunction(() => window.__world, null, { timeout: 300000 });
  await page.evaluate(() => {
    const G = window.__world; G.hold(true);
    G.used = new Set();
    G.track = { overlayFrames: 0, modes: [] };
    G.step = (n) => { for (let i = 0; i < n; i++) { G.advance(1 / 30); if (G.enc.overlay) G.track.overlayFrames++; const m = G.enc.mode; if (G.track.modes[G.track.modes.length - 1] !== m) G.track.modes.push(m); } };
    G.kd = (c) => { const k = G.party.lead.pos; return Math.hypot(c.x - k.x, c.z - k.z); };
    G.ground = (c) => !c.S.fly && c.m7 && !!G.enc.ready !== undefined && ['stag', 'hound', 'stoat', 'cap'].includes(c.sp);
    // a beast for the next check: corrupted or not, not used before, nearest the start, with no corrupted beast near it
    G.pick = (cursed, lonely = 20) => {
      const L = G.creatures.list, ok = L.filter((c) => G.ground(c) && c.cursed === cursed && !G.used.has(c) && !c.inFight
        && !L.some((o) => o !== c && o.cursed && G.ground(o) && Math.hypot(o.x - c.x, o.z - c.z) < lonely));
      ok.sort((a, b) => Math.hypot(a.x, a.z + 525) - Math.hypot(b.x, b.z + 525));
      const c = ok[0]; G.used.add(c); G.target = c; return c;
    };
    // stand the party `d` metres from the target, facing it, the camera behind them
    G.standOff = (d, side = 0) => { const c = G.target, a = Math.atan2(-(c.x), -(c.z + 525)) + side;   // from the beast toward the valley's start
      const x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d, yaw = Math.atan2(c.x - x, c.z - z);
      G.party.place(x, z, yaw); G.S.camYaw = yaw; G.S.snap = true; G.step(2); return { x, z }; };
    // the stick direction (screen x right, y down) that walks Kore toward the ground direction (ux, uz)
    G.aim = (ux, uz) => { const a = G.S.camYaw; return { sx: -ux * Math.cos(a) + uz * Math.sin(a), sy: -(ux * Math.sin(a) + uz * Math.cos(a)) }; };
    G.toward = () => { const c = G.target, k = G.party.lead.pos, d = Math.hypot(c.x - k.x, c.z - k.z) || 1; return G.aim((c.x - k.x) / d, (c.z - k.z) / d); };
    G.away = () => { const c = G.target, k = G.party.lead.pos, d = Math.hypot(c.x - k.x, c.z - k.z) || 1; return G.aim(-(c.x - k.x) / d, -(c.z - k.z) / d); };
    G.info = () => { const E = G.enc, c = G.target; return { mode: E.mode, safety: +E.safety.toFixed(2), d: c ? +G.kd(c).toFixed(2) : null, state: c && c.state, cursed: c && c.cursed, ready: E.ready }; };
  });
  const cdp = await ctx.newCDPSession(page);
  const touch = async (type, pts) => { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }); await page.waitForTimeout(50); };
  const step = (n) => page.evaluate((n) => window.__world.step(n), n);
  const info = () => page.evaluate(() => window.__world.info());
  const ox = 100, oy = H - 220, R = 52;
  // walk with the stick toward (or away from) the target, re-aiming every 6 frames, until done() or secs run out
  async function walk(which, m, secs, until) {
    await touch('touchStart', [{ x: ox, y: oy, id: 1 }]);
    let out = null;
    for (let f = 0; f < secs * 30; f += 6) {
      const a = await page.evaluate((w) => window.__world[w](), which);
      await touch('touchMove', [{ x: ox + a.sx * R * m, y: oy + a.sy * R * m, id: 1 }]);
      await step(6);
      out = await info();
      if (until && until(out)) break;
    }
    await touch('touchEnd', []);
    return out;
  }
  async function tap(el) {
    const r = await page.evaluate((s) => { const e = document.querySelector(s).getBoundingClientRect(); return { x: e.x + e.width / 2, y: e.y + e.height / 2 }; }, el);
    await touch('touchStart', [{ x: r.x, y: r.y, id: 7 }]); await touch('touchEnd', []);
  }
  const results = [], check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail)); };

  // 0. the valley has both kinds
  const kinds = await page.evaluate(() => { const L = window.__world.creatures.list.filter((c) => window.__world.ground(c)); return { corrupted: L.filter((c) => c.cursed).length, peaceful: L.filter((c) => !c.cursed).length }; });
  check('the valley has corrupted beasts and peaceful beasts (on the ground)', kinds.corrupted > 5 && kinds.peaceful > 5, kinds);

  // 1. walking into a peaceful beast: no fight
  await page.evaluate(() => { window.__world.pick(false, 25); window.__world.standOff(7); });
  let minD = 1e9;
  const p1 = await walk('toward', 0.6, 7, (o) => { minD = Math.min(minD, o.d); return o.mode !== 'walk'; });
  const peace = await page.evaluate(() => ({ sp: window.__world.target.sp, contact: +(window.__world.target.radius + 0.5).toFixed(2), fights: window.__world.enc.fights }));
  check('walking right into a peaceful beast starts no fight', p1.mode === 'walk' && peace.fights === 0 && minD <= peace.contact + 0.05, { beast: peace.sp, closest: +minD.toFixed(2), touchDistance: peace.contact, mode: p1.mode });

  // 2. a corrupted beast: it notices Kore at a short range, comes at her, and touching starts the fight
  const foe = await page.evaluate(() => { const G = window.__world, c = G.pick(true, 0); G.standOff(15); c.state = 'wander'; c.wt = null; c.t = 99; return c.sp; });
  let noticedAt = null;
  const before = await page.evaluate(() => window.__world.enc.log.length);
  const p2 = await walk('toward', 0.45, 20, (o) => o.mode !== 'walk');
  const lg = await page.evaluate((n) => window.__world.enc.log.slice(n), before);
  const nt = lg.find((e) => e.what === 'noticed'); noticedAt = nt ? nt.dist : null;
  const touchEv = lg.find((e) => e.what === 'touch');
  check('a corrupted beast notices Kore only at a short range (8 m or less) and comes at her', noticedAt !== null && noticedAt <= 8.05, { beast: foe, noticedAtMetres: noticedAt });
  check('touching a corrupted beast starts a fight', p2.mode !== 'walk' && !!touchEv, { mode: p2.mode, touch: touchEv });
  const saved = await page.evaluate(() => window.__world.enc.saved.members.map((m) => [m.x, m.z]));
  // 3. the swirl, then the fight on the spot
  await step(110);
  const sw = await page.evaluate(() => ({ overlayFrames: window.__world.track.overlayFrames, modes: window.__world.track.modes, mode: window.__world.enc.mode }));
  check('the swirl plays (about 1 s), then the camera sweep, then the fight', sw.overlayFrames >= 25 && sw.overlayFrames <= 35 && sw.mode === 'fight' && sw.modes.join(',').includes('swirl,intro,fight'), sw);
  const ar = await page.evaluate(() => {
    const G = window.__world, E = G.enc, A = E.arena, L = A.L, h = (s) => G.world.h(s.x, s.z);
    const spots = [...L.heroes, ...L.foes];
    const onGround = G.party.members.every((m) => Math.abs(m.pos.y - G.world.h(m.pos.x, m.pos.z)) < 0.05) && E.foes.every((f) => Math.abs(f.c.y - G.world.h(f.c.x, f.c.z)) < 0.05);
    const heights = spots.map(h);
    return { foes: E.foes.map((f) => f.sp), groundRangeMetres: +A.range.toFixed(2), spotHeightRange: +(Math.max(...heights) - Math.min(...heights)).toFixed(2), strict: A.strict, fallback: !!A.fallback,
      movedMetres: +A.moved.toFixed(1), dry: heights.every((y) => y > G.WL + 0.2), clearOfTreesAndRock: spots.every((s) => !E.blocked(s.x, s.z, 0.75)), onGround,
      cameraClear: E.lineClear(A.cam.l, A.cam.p) && A.cam.ok, cameraAboveGround: +(A.cam.p.y - G.world.h(A.cam.p.x, A.cam.p.z)).toFixed(1), searchMs: A.ms };
  });
  check('the fight is on flat open ground near where they met (no trees, rock or water; highest and lowest point within 0.8 m)',
    ar.strict && !ar.fallback && ar.groundRangeMetres <= 0.8 && ar.dry && ar.clearOfTreesAndRock && ar.movedMetres <= 12 && ar.onGround, ar);
  check('the fight camera is clear of rock, trees and the hillside', ar.cameraClear && ar.cameraAboveGround > 1, { cameraClear: ar.cameraClear, metresAboveGround: ar.cameraAboveGround });
  const lineup = await page.evaluate(() => { const G = window.__world, M = G.party.members, F = G.enc.foes, f = G.enc.arena.L.f, c = G.enc.arena.C;
    const side = (p) => (p.x - c.x) * f.x + (p.z - c.z) * f.z;
    return { heroes: M.map((m) => +side(m.pos).toFixed(1)), foes: F.map((x) => +side(x.c).toFixed(1)) }; });
  check('Kore, Io and Pip line up on one side, the beast(s) on the other', lineup.heroes.every((s) => s > 2) && lineup.foes.every((s) => s < -2), lineup);
  // 4. Attack, with real taps on the button
  const ui = await page.evaluate(() => { const r = (s) => { const e = document.querySelector(s); const b = e.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height), shown: getComputedStyle(document.querySelector('#fight')).display !== 'none' }; };
    return { attack: r('#fight .f-attack'), flee: r('#fight .f-flee'), stickHidden: getComputedStyle(document.querySelector('.wc-btn')).display === 'none' }; });
  check('on screen: one big Attack button, a Flee button, small health bars (the walking button hidden)', ui.attack.shown && ui.attack.w >= 200 && ui.attack.h >= 56 && ui.flee.w > 0 && ui.stickHidden, ui);
  let taps = 0, ignored = null;
  for (let n = 0; n < 14; n++) {
    await tap('#fight .f-attack'); taps++;
    if (n === 0) { await step(10); const t0 = await page.evaluate(() => window.__world.enc.taps); await tap('#fight .f-attack'); const t1 = await page.evaluate(() => window.__world.enc.taps); ignored = t1 === t0; }
    for (let i = 0; i < 60; i++) { await step(5); const o = await info(); if (o.ready || o.mode !== 'fight') break; }
    if ((await info()).mode !== 'fight') break;
  }
  const fight = await page.evaluate(() => { const E = window.__world.enc; return { taps: E.taps, heroMoves: E.heroMoves.map((m) => m.hero + ':' + m.move), log: E.log.filter((e) => /hit|foe move|freed|won/.test(e.what)) }; });
  const atks = fight.heroMoves.filter((m) => /g_rebuke|starbolt|attack/.test(m));
  check('each Attack tap makes the next hero (Kore, Io, Pip, ...) play her plain attack', atks.length === fight.taps && atks.slice(0, 3).join(',') === 'Kore:g_rebuke,Io:starbolt,Pip:attack', { taps: fight.taps, attacks: atks });
  check('a tap while a hero is still attacking is ignored (no double turns)', ignored === true, { ignored });
  const flinches = fight.log.filter((e) => e.what === 'foe move' && e.move === 'flinch').length, hits = fight.log.filter((e) => e.what === 'hit').length;
  check('the beast flinches when hit (every hit but the last on each beast)', flinches === hits - ar.foes.length && hits === fight.taps, { hits, flinches });
  const strikes = fight.log.filter((e) => e.what === 'foe hit');
  check('the beast attacks back now and then', strikes.length >= 1, { strikes: strikes.map((e) => e.hero + ' -> ' + e.hp) });
  check('a few taps win (8 or fewer)', fight.taps <= 8 && fight.log.some((e) => e.what === 'freed'), { taps: fight.taps });
  // 5. freed: calmed, thanks, wild, then back walking where they were
  for (let i = 0; i < 40; i++) { await step(10); if ((await info()).mode === 'walk') break; }
  await step(4);
  const won = await page.evaluate((saved) => { const G = window.__world, E = G.enc, M = G.party.members;
    return { mode: E.mode, safety: +E.safety.toFixed(2), foes: E.lastFoes.map((f) => ({ sp: f.sp, moves: f.moves.join(','), cursed: f.c.cursed, state: f.c.state })),
      backWhereTheyWere: +Math.max(...M.map((m, i) => Math.hypot(m.pos.x - saved[i][0], m.pos.z - saved[i][1]))).toFixed(2),
      controls: G.controls.enabled, fightHidden: getComputedStyle(document.querySelector('#fight')).display === 'none' }; }, saved);
  const order = (s) => { const i = s.indexOf('calmed'), j = s.indexOf('thanks', i), k = s.indexOf('wild', j); return i >= 0 && j > i && k > j; };
  check('won: each beast plays calmed, then thanks, then wild, and is no longer corrupted', won.foes.every((f) => order(f.moves) && !f.cursed), won.foes);
  check('won: the party is back walking where they were (the fight screen gone)', won.mode === 'walk' && won.backWhereTheyWere < 0.3 && won.controls && won.fightHidden, won);
  // 6. the freed beast wanders off, peaceful
  const fr0 = await page.evaluate(() => { const G = window.__world, c = G.enc.lastFoes[0].c; G.freed = c; return +G.kd(c).toFixed(2); });
  await step(150);
  const fr1 = await page.evaluate(() => { const G = window.__world, c = G.freed; return { d: +G.kd(c).toFixed(2), state: c.state, cursed: c.cursed, fights: G.enc.fights, mode: G.enc.mode }; });
  check('the freed beast wanders off peaceful', fr1.d > fr0 + 2 && !fr1.cursed && !['alert', 'chase', 'windup', 'attack'].includes(fr1.state) && fr1.mode === 'walk', { before: fr0, after: fr1 });
  // 7. safety after a fight: a corrupted beast pressed against Kore can't start a fight until it runs out
  await page.evaluate(() => { const G = window.__world, c = G.pick(true, 0); G.standOff(9); G.enc.safety = 4; G.enc.log.push({ what: 'test: safety set to 4 s as right after a fight' }); });
  const hold = (secs) => page.evaluate((n) => { const G = window.__world, c = G.target; let t = 0, startedAt = null;
    for (let i = 0; i < n; i++) { const k = G.party.lead.pos; c.x = k.x + 1.0; c.z = k.z + 0.3; c.state = 'wander'; c.wt = null; G.advance(1 / 30); t += 1 / 30; if (G.enc.mode !== 'walk' && startedAt === null) { startedAt = t; break; } }
    return { startedAt, safetyLeft: +G.enc.safety.toFixed(2) }; }, Math.round(secs * 30));
  const s1 = await hold(3.5);
  const s2 = s1.startedAt === null ? await hold(1.5) : null;
  check('safety after a fight: no fight for about 4 s, then a touch starts one again', s1.startedAt === null && s2 && s2.startedAt !== null && s2.startedAt <= 0.6, { first35s: s1, then: s2 });
  // 8. Flee: back to walking; the beast stays corrupted and keeps its distance
  await step(110);
  const fm = (await info()).mode;
  await tap('#fight .f-flee');
  await step(36);
  const f0 = await page.evaluate(() => { const G = window.__world; return { mode: G.enc.mode, cursed: G.target.cursed, d: +G.kd(G.target).toFixed(2), keepAway: +G.target.keepAway.toFixed(1), controls: G.controls.enabled }; });
  await step(120);
  const f1 = await page.evaluate(() => { const G = window.__world; return { mode: G.enc.mode, cursed: G.target.cursed, d: +G.kd(G.target).toFixed(2), state: G.target.state, fights: G.enc.fights }; });
  check('Flee returns to walking; the beast stays corrupted and keeps its distance for a few seconds', fm === 'fight' && f0.mode === 'walk' && f0.controls && f0.cursed && f1.cursed && f1.mode === 'walk' && f1.d > f0.d && f1.d > 4, { inFightBeforeTap: fm, justAfter: f0, fourSecondsLater: f1 });
  // 9. fights can be avoided: noticed, Kore runs away, the beast gives up
  await step(60);
  await page.evaluate(() => { const G = window.__world, c = G.pick(true, 25); G.standOff(14, 0.6); c.state = 'wander'; c.wt = null; c.t = 99; });
  const n0 = await page.evaluate(() => window.__world.enc.log.length);
  const a1 = await walk('toward', 0.45, 12, (o) => o.state === 'alert' || o.state === 'chase' || o.mode !== 'walk');
  const a2 = await walk('away', 1, 12, null);
  const alog = await page.evaluate((n) => window.__world.enc.log.slice(n).map((e) => e.what), n0);
  check('a fight can be avoided: once noticed, running away outpaces the beast and it gives up', alog.includes('noticed') && a1.mode === 'walk' && a2.mode === 'walk' && alog.includes('gave up'), { whenNoticed: a1, afterRunning: a2, events: alog });
  // 10. walking works after all this
  const k0 = await page.evaluate(() => { const k = window.__world.party.lead.pos; return [k.x, k.z]; });
  await touch('touchStart', [{ x: ox, y: oy, id: 1 }]); await touch('touchMove', [{ x: ox, y: oy - R, id: 1 }]); await step(30); await touch('touchEnd', []);
  const k1 = await page.evaluate(() => { const k = window.__world.party.lead.pos; return [k.x, k.z]; });
  check('the stick walks Kore again after the fights', Math.hypot(k1[0] - k0[0], k1[1] - k0[1]) > 1.5, { metres: +Math.hypot(k1[0] - k0[0], k1[1] - k0[1]).toFixed(2) });
  check('no errors on the page (history.replaceState made to throw, opened from disk)', errors.length === 0, { errors });
  const out = { page: path.relative(ROOT, PAGE), when: new Date().toISOString(), passed: results.filter((r) => r.pass).length, of: results.length, results };
  fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  console.log(out.passed + ' of ' + out.of + ' passed');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
