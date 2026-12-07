// fights.js: every fight in the game as a battle screen config (src/battle/screen.js, in its game mode). The story's set
// fights carry the words and settings of their demo pages (first-fight, great-wraith, dawnroost, halcyon-ambush,
// finale); wild fights roll a pack from the band (BattleSim.wildPack: the band's packs, the Bramble Horror among them,
// and in the last band, now and then, the Bramble Colossus) at levels in the band's range and play on the band's painting. The party comes in as it stands: its level, HP, MP and the story's
// flags, with one of each herb it carries to use (the menu shows how many it carries). GameFights.config(kind, party,
// opts) -> the cfg for BattleScreen.start, without `game` (the game adds it).
//   kind: 'first' | 'wild' | 'greatWraith' | 'dawnroost' | 'story' (Coven (tidy): 'finale' taken out; Coven (knight): 'halcyon' taken out)
//   party: { level, xp, hp: { io, sol }, mp, herbs, flags, items } (hp and mp null mean full; items: the keepsakes found
//            and who wears each, keepsakes.js)
//   opts: { band, scene, seen, pack } for a wild fight (seen: the band's wild fights so far; pack: a set pack, for tests)
// Needs rules.js, sim.js, the models and the stage scenes. Defines window.GameFights.
// The new battles (ARENA below): opts also takes, for any fight, arena (true or false: fought in its arena or on its flat
// painting, whatever ARENA says) and weather (in an arena: 'clear', 'rain' or 'storm'; by default the wilds roll it).
(function () {
  'use strict';
  const RL = () => window.BattleRules, SIM = () => window.BattleSim;
  // where the party and the foes stand on each painting (painting pixels)
  const PLACES = {
    'night-square': { io: [560, 812], sol: [650, 868], slots: [[860, 805], [950, 765], [925, 885]] },
    'thornwood-bridge': { io: [600, 760], sol: [690, 815], slots: [[880, 690], [970, 650], [950, 770]] },
    'gloamwood-road': { io: [560, 800], sol: [650, 860], slots: [[860, 690], [950, 650], [930, 770]] },
    'warm-road': { io: [560, 800], sol: [650, 860], slots: [[860, 690], [950, 650], [930, 770]] },
    'northern-crossroads': { io: [560, 690], sol: [645, 752], slots: [[870, 640], [955, 600], [945, 705]] },
    'frozen-road': { io: [560, 800], sol: [650, 860], slots: [[860, 690], [950, 650], [930, 770]] },
  };
  // Moon Faire witches (November 15, 2026): Moon Faire's Io in Io's place and the Jester in Sol's, at their lightest. They rest
  // facing the foes, and the foes face them (Chris, November 16), as in Moon Faire's fights
  // Experiment: (the arena test, Dec 7, 2026) the witches at the weight the page asks for (window.ARENA_WEIGHT: 'full' in the
  // arena: Coven's detailed Io and Kore), and dressed by the page after they are made (window.ARENA_DRESS: Io's 58 cm hat,
  // Kore's face veil). Was 'lightest', and nothing added
  const WEIGHT = () => window.ARENA_WEIGHT || 'lightest', DRESS = (id, m) => (window.ARENA_DRESS ? window.ARENA_DRESS(id, m) || m : m);
  const hero = (id, at) => (id === 'io'
    ? { id: 'io', make: () => { const m = makeMoonIo({ weight: WEIGHT() }); m.walkRun = true; return DRESS('io', m); }, home: at, yawBias: 0, shadow: 0.55, tall: 2.0, kind: 'io' }
    // Coven: Europa (the Fox) and Callisto (the Ranger), at their lightest
    : id === 'fox' ? { id: 'fox', make: () => makeMoonFox({ weight: 'lightest' }), home: at, yawBias: 0, shadow: 0.5, tall: 1.8, kind: 'fox', stop: 0.9 }
    : id === 'ranger' ? { id: 'ranger', make: () => makeMoonRanger({ weight: 'lightest' }), home: at, yawBias: 0, shadow: 0.5, tall: 1.85, kind: 'ranger' }
    : { id: 'jester', make: () => DRESS('jester', makeMoonJester({ weight: WEIGHT() })), home: at, yawBias: 0, shadow: 0.5, tall: 1.9, kind: 'jester', stop: 0.9 });
  // Coven: where Europa and Callisto stand: a step behind Io and Kore, nearer the camera and a little to the left, so all
  // four face the foes. In an arena (metres) and on a painting (its pixels)
  const BEHIND = { arena: [-1.5, 1.7], paint: [-80, 60] };
  function placeFour(c) {
    const [dx, dz] = c.arena ? BEHIND.arena : BEHIND.paint, at = (h) => [h.home[0] + dx, h.home[1] + dz];
    const io = c.heroes.find((h) => h.id === 'io'), j = c.heroes.find((h) => h.id === 'jester');
    for (const h of c.heroes) { if (h.id === 'fox' && io) h.home = at(io); if (h.id === 'ranger' && j) h.home = at(j); }
    return c;
  }
  const VARIANT = { bramble: 'classic', brambleAmbush: 'ambush', brambleTowering: 'towering', brambleAncient: 'ancient' };
  const bram = (tall, reach, shadow, halfW) => ({ kind: 'bramble', tall, reach, shadow, halfW, yawBias: 0, glow: [shadow * 1.1, 0xff3d8a], appearColor: [0.95, 0.35, 0.5] });
  const FOE_LOOK = {
    wraith: { kind: 'wraith', shadow: 0.75, tall: 2.3, yawBias: 0, glow: [1.6, 0x2cff7a] },
    wisp: { kind: 'wisp', shadow: 0.3, tall: 1.0, yawBias: 0, glow: [0.9, 0xb070ff], state: (u) => ({ level: u.level }) },
    frostWisp: { kind: 'wisp', shadow: 0.3, tall: 1.0, yawBias: 0, glow: [0.9, 0x9fd8ff], state: (u) => ({ level: u.level }) },
    bramble: bram(1.9, 1.0, 1.6, 1.9), brambleAmbush: bram(1.6, 1.0, 1.7, 1.9), brambleTowering: bram(2.3, 1.1, 1.4, 2.2), brambleAncient: bram(2.7, 1.5, 2.1, 2.9),
    greatWraith: { kind: 'wraith', shadow: 1.9, tall: 7.4, yawBias: 0, glow: [3.6, 0xffa24a], reach: 1.6, near: 3.6, fxScale: 2.8, lights: true },
    // Coven (knight): old Envoi's Halcyon look is gone with her model (was: halcyon: { kind: 'halcyon', shadow: 0.62, tall: 2.11,
    // yawBias: 0, glow: [1.4, 0x6f9cff], appearColor: [0.45, 0.55, 0.95], stop: 0.95 }); the knight of light carries her own look
    // Coven (tidy): Noctara's look is gone with her model (old Envoi's finale; nothing in this game draws her)
    // the Bramble Colossus: about 8 m tall and 11 m across; the heroes stop well short of its mound, and the camera frames
    // it by its width
    colossus: { kind: 'colossus', tall: 7.8, reach: 3.2, shadow: 3.6, halfW: 5.4, yawBias: 0, glow: [3.8, 0xff3d8a], appearColor: [0.95, 0.35, 0.5], fxScale: 2.2 },
  };
  // where the party stands against the Colossus on each painting: about 8.5 m from it, as on its bench (its arms reach 9 m)
  const COLOSSUS_AT = { 'frozen-road': { io: [638, 704], sol: [712, 738], slot: [974, 557] } };

  // ---------- the new battles: every fight in an arena (src/fx/arena.js, src/stage/arena-*.js) ----------
  // ARENA is the switch for the game. false: its fights are fought on the flat paintings, as they always have been. true:
  // each is fought in its place's arena, Chris's painting far off behind live 3D ground, as in Colossus in the Meadow.
  // On since October 5, at Chris's yes ("Yes, switch them on"; docs/design-decisions.md); false and the nine script lines
  // out of game.html bring the flat paintings back. To switch, set it here, and keep the arena's scripts in
  // putting-it-all-together/game.html after
  // battlefield.js (src/fx/arena.js, then the eight src/stage/arena-*.js); envoi-final-draft/arena/README.md has the
  // lines. Without them the switch does nothing. The arena demo (demos/arena.html) asks for arenas itself (opts.arena),
  // whatever ARENA says. The first fight keeps the Night square's painting either way (October 3, question 23): its
  // camera looks down on the square from high above, and no ground of ours could stand in front of it.
  const ARENA = true;
  // which arena each fight is fought in: each band's wilds and each gate's place (art request 11)
  const ARENA_OF = { wild: { 1: 'river-glade', 2: 'warm-roads-moor', 3: 'eldergrove', 4: 'frostmere' }, colossus: 'frostmere', greatWraith: 'bogmire', dawnroost: 'dawnroost', halcyon: 'crossroads', finale: 'dead-moonwell' };
  // where the party and the foes stand in an arena, in metres (x across; z toward the camera, which stands at z 18, so
  // a negative z is farther away): the heroes lower left and the foes upper right, as on the paintings
  const ARENA_AT = {
    pack: { io: [-2.6, -0.6], sol: [-1.2, 0.6], slots: [[2.0, -4.6], [4.2, -7.2], [4.4, -3.0]] },
    // the Bramble Horror alone: the party a little nearer, as on the paintings
    lone: { io: [-2.2, -1.4], sol: [-0.8, -0.2], slots: [[2.6, -5.6]] },
    great: { io: [-2.6, -0.6], sol: [-1.2, 0.6], slots: [[3.0, -8.0]] },
    // the Bramble Colossus: about 9 m from the party, as on its bench
    colossus: { io: [-2.2, -2.2], sol: [-0.8, -1.0], slots: [[3.2, -10.6]] },
    knight: { io: [-2.6, -0.6], sol: [-1.2, 0.6], slots: [[2.6, -4.4]] },
    finale: { io: [-2.6, -0.6], sol: [-1.2, 0.6], slots: [[1.6, -3.6], [3.6, -5.6]] },
  };
  // a fight's config moved into its arena: the place, the party and the foes where they stand there, and the weather
  // (opts.weather, or in the wilds now and then rain or a storm, as the place says)
  function inArena(c, place, at, opts) {
    const A = window.ARENAS && window.ARENAS[place]; if (!A || !window.makeArenaField) return c;
    c.arena = place; c.heroes[0].home = at.io; if (c.heroes[1]) c.heroes[1].home = at.sol; c.slots = at.slots;
    c.weather = opts.weather || (opts.wilds && A.wild && Math.random() < A.wild ? (Math.random() < 0.5 ? 'rain' : 'storm') : 'clear');
    return c;
  }
  // Coven (step 4): foes that are not the battle's own (the slots' creatures, the big fights' foes): what draws each is
  // data (window.COVEN_FOE_LOOKS: game/encounters/slots.js and foes.js). `make` names a model's maker and `opts` is
  // handed to it; or `wears` names one of the battle's own foes, whose model and look it borrows as a stand-in
  const EXTRA = () => window.COVEN_FOE_LOOKS || {};
  function lookOf(id) {
    const x = EXTRA()[id]; if (!x) return FOE_LOOK[id];
    return Object.assign({}, x.wears ? FOE_LOOK[x.wears] : {}, x.look || {});
  }
  function looks() { const L = Object.assign({}, FOE_LOOK); for (const id in EXTRA()) L[id] = lookOf(id); return L; }
  function makeFoe(id, level, i) {
    const x = EXTRA()[id];
    if (x && x.wears) return makeFoe(x.wears, level, i);
    if (x && x.make) { const mk = window[x.make]; if (typeof mk !== 'function') throw new Error('no model maker ' + x.make + ' for ' + id); return mk(Object.assign({ level, seed: i + 1 }, x.opts || {})); }
    if (id === 'wraith') return makeWraith({ level });
    if (id === 'greatWraith') return makeWraith({ level, great: true });
    if (id === 'wisp' || id === 'frostWisp') return makeWisp({ seed: i + 1, frost: id === 'frostWisp' });
    if (VARIANT[id]) return makeBramble({ variant: VARIANT[id], level });
    if (id === 'colossus') return makeBrambleColossus({ level });
    // Coven (knight): was: if (id === 'halcyon') return makeHalcyon({}); (old Envoi's Gloam Knight: nothing draws her now)
    throw new Error('no foe ' + id);
  }
  // the party as the engine takes it: each hero's level, HP and MP as they stand, and what the keepsakes she wears add
  // (keepsakes.js; the balance never counts on them)
  const K = () => window.Keepsakes;
  // Coven: P.hp and P.mp may give each witch's own (P.mp a number is Io's alone, as in Envoi)
  const mpOf = (P, id) => (P.mp == null ? null : typeof P.mp === 'number' ? (id === 'io' ? P.mp : null) : P.mp[id]);
  function partyOf(P, solo) {
    const p = [{ id: 'io', level: P.level }];
    if (P.hp && P.hp.io != null) p[0].hp = P.hp.io;
    if (mpOf(P, 'io') != null) p[0].mp = mpOf(P, 'io');
    if (K()) wearing(p[0], K().gear(P, 'io'));
    if (!solo && P.flags && P.flags.party) {
      const s = { id: 'jester', level: P.level }; if (P.hp && P.hp.jester != null) s.hp = P.hp.jester;
      if (mpOf(P, 'jester') != null) s.mp = mpOf(P, 'jester');
      if (K()) wearing(s, K().gear(P, 'sol'));
      p.push(s);
      // Coven: Europa and Callisto, with all four from the start (Chris, November 18)
      // Experiment: not in the arena (window.ARENA_TWO): Altars of Thariea's party is Io and Kore only
      if (!window.ARENA_TWO) for (const id of ['fox', 'ranger']) { const w = { id, level: P.level }; if (P.hp && P.hp[id] != null) w.hp = P.hp[id]; if (mpOf(P, id) != null) w.mp = mpOf(P, id); p.push(w); }
    }
    return p;
  }
  // a hero's keepsakes in the engine's terms (engine.js, its heroes): items.js gives them in percent
  function wearing(h, g) {
    const pc = (x) => 1 + x / 100;
    if (g.heal) h.healMul = pc(g.heal);
    if (g.hp) h.hpMul = pc(g.hp);
    if (g.might) h.dmgMul = pc(g.might);
    if (g.mp) h.mpMul = pc(g.mp);
    if (g.trance) h.tranceMul = pc(g.trance);
    if (g.heat) h.heat = Math.min(100, g.heat);
    if (g.herbHeal) h.herbMul = pc(g.herbHeal);
    if (g.regen) h.regen = g.regen / 100;
    if (g.sunder) h.sunderPlus = g.sunder;
    if (g.stoop) h.stoopMul = pc(g.stoop);
    if (g.bigBlows) h.warnedMul = 1 - g.bigBlows / 100;
    if (g.frost) h.frostCut = g.frost / 100;
    return h;
  }
  // running from a pack: how often it works with the party's keepsakes (the Bogstriders), else the engine's one in two
  const fleeOf = (P) => (K() && K().party(P).flee) || undefined;
  const base = (scene, P, solo) => {
    const at = PLACES[scene] || PLACES['gloamwood-road'];
    const heroes = [hero('io', at.io)]; if (!solo && P.flags.party) { heroes.push(hero('jester', at.sol)); if (!window.ARENA_TWO) heroes.push(hero('fox', at.io), hero('ranger', at.sol)); }       // Experiment: Io and Kore only in the arena (window.ARENA_TWO)
    return {
      scene, level: P.level, xp: P.xp || 0, heroes, slots: at.slots, foeLook: looks(), makeFoe, // (Coven: with the foes added as data)
      makeLunara: () => makeLunara({}), makeEnvoi: P.flags.envoi ? () => makeEnvoi({}) : undefined,
    };
  };
  const flagsOf = (P, extra) => Object.assign({}, P.flags, extra || {});
  // a fight may use each herb once (rules.js BATTLE_USE), whatever the party carries; the menu shows what it carries
  const bagOf = (P) => {
    const herbs = {}, have = P.herbs || {};
    for (const id in have) if (have[id] > 0) herbs[id] = Math.min(have[id], window.BattleRules.BATTLE_USE);
    return { herbs, carried: Object.assign({}, have) };
  };

  // Coven: a fight's words, from data (game/encounters/words.js), in the screen's own names for them
  function worded(w) {
    if (!w) return {};
    const o = {};
    if (w.intro) { o.introMsg = w.intro; o.quickIntro = false; }
    if (w.after) o.introAfter = w.after;
    if (w.attack) o.attackText = (fs) => (fs.length > 1 && w.attackMany ? w.attackMany : w.attack);
    if (w.moth) o.winMoth = w.moth;
    if (w.win) o.winText = w.win;
    if (w.lose) o.loseText = w.lose;
    if (w.retreat) o.retreatLines = w.retreat.slice();
    if (w.tip) o.tips = { menu: w.tip };
    o.endTexts = {}; if (w.win) o.endTexts.retreat = w.win; if (w.fled) o.endTexts.fled = w.fled;
    if (w.endTitle) o.endTitles = { retreat: w.endTitle, win: w.endTitle };
    return o;
  }
  function config(kind, P, opts) { return placeFour(config0(kind, P, opts)); }
  function config0(kind, P, opts) {
    opts = opts || {};
    const S = SIM();
    // in an arena (the switch above, or opts.arena from the arena demo)
    const arena = opts.arena != null ? !!opts.arena : ARENA, wilds = Object.assign({ wilds: true }, opts);
    if (kind === 'wild') {
      // opts.seen: how many of the band's wild fights the party has had (the Colossus never comes in the first few)
      const band = opts.band || 1, rand = Math.random;
      const pack = opts.pack || S.wildPack(band, rand, opts.seen);
      // Coven: opts.foeLevel (a level, or [lowest, highest]) in place of the band's range, and opts.place (an arena) in
      // place of the band's (the land's start() asks for both)
      const FL = opts.foeLevel, lvl = () => (FL == null ? S.wildLevel(band, rand) : Array.isArray(FL) ? FL[0] + Math.floor(rand() * (FL[1] - FL[0] + 1)) : FL);
      const foes = pack.map((id) => ({ id: S.formOf(id, band, rand), level: lvl() }));
      if (foes[0].id === 'colossus') return colossus(P, foes, opts);
      const scene = opts.scene || 'gloamwood-road';
      const c = base(scene, P);
      const bram0 = foes[0].id.startsWith('bramble');
      // Coven (step 4): any foe that is always met alone stands as the Bramble Horror does (rules.js: `alone`)
      const lone = bram0 || !!(window.BattleRules.FOES[foes[0].id] || {}).alone;
      if (lone) { const at = PLACES[scene]; c.heroes[0].home = [at.io[0] + 40, at.io[1] - 50]; if (c.heroes[1]) c.heroes[1].home = [at.sol[0] + 40, at.sol[1] - 50]; c.slots = [at.slots[0]]; }
      if (arena) inArena(c, opts.place || ARENA_OF.wild[band], lone ? ARENA_AT.lone : ARENA_AT.pack, wilds);
      return Object.assign(c, {
        fight: () => ({ party: partyOf(P), foes, flags: flagsOf(P), ...bagOf(P), ends: { canFlee: true }, flee: fleeOf(P), reward: window.BattleRules.WILD_REWARD }),
        introMsg: bram0 ? (fs) => (fs[0].id === 'brambleAmbush' ? 'A low blackberry thicket grows over the road, heavy with fruit.' : 'A blackberry thicket stands by the road, lusher than it should be, and heavy with fruit.') : undefined,
        introAfter: bram0 ? (fs) => (fs[0].id === 'brambleAmbush' ? 'It was never a thicket. It strikes before anyone can move.' : fs[0].id === 'brambleAncient' ? 'The ground heaves. Old woody horns rise out of its crown: an Ancient Crown.' : 'The ground heaves, its roots flare, and its canes rise toward the party.') : undefined,
        quickIntro: !bram0,
        attackText: (fs) => (bram0 ? 'The ' + fs[0].def.form + ' attacks!' : fs.length > 1 ? 'The foes close in!' : 'The ' + fs[0].name + ' attacks!'),
        winMoth: bram0 ? 'It thrashes once more, then collapses flat, drops its fruit, withers brown and crumbles away.' : undefined,
        winText: bram0 ? 'The thicket is only dead canes and fallen fruit now.' : 'The souls go home as pale moths, and the road is quiet again.',
        loseText: 'The party falls. They wake at the last rest with everything they had.',
      }, worded(opts.words)); // (Coven: a meeting may bring its own words: the slots' stand-ins, a fight by a thing)
    }
    // Coven: a big fight given as data (game/encounters/zone-N.js: a zone's gate, its other big fights, each form of the
    // last one). opts.story = { arena, stand, scene, foes: [{ id, level, hpMul, dmgMul }], ends, canFlee, reward, alias,
    // fanfare, flags, words: { intro, after, attack, moth, win, lose, fled, retreat: [..], tip, name } }
    if (kind === 'story') {
      const st = opts.story || {}, c = base(st.scene || 'gloamwood-road', P);
      if (arena) inArena(c, st.arena || ARENA_OF.wild[opts.band || 1], ARENA_AT[st.stand] || ARENA_AT.great, opts);
      // last-foe: a fight's first foe that says in its look where it stands in an arena (`stand`, metres: the fire, where
      // Moon Faire stands it) stands there, whatever the fight's own stand says, and the foes with it where its look's
      // `with` says (the last fight's helpers)
      const own = (st.foes || []).length ? (EXTRA()[st.foes[0].id] || {}).look || {} : {};
      if (c.arena && own.stand) c.slots = [own.stand.slice()].concat((own.with || []).map((p) => p.slice()));
      const ends =Object.assign({}, st.ends || {}); if (st.canFlee) ends.canFlee = true;
      const foes = (st.foes || []).map((f) => Object.assign({}, f));
      if (st.alias) c.alias = st.alias;
      return Object.assign(c, {
        fight: () => { const f = { party: partyOf(P), foes: foes.map((x) => Object.assign({}, x)), flags: flagsOf(P, st.flags), ...bagOf(P), ends: Object.assign({}, ends) }; if (st.reward != null) f.reward = st.reward; if (st.canFlee) f.flee = fleeOf(P); return f; },
        fanfare: !!st.fanfare,
      }, worded(st.words));
    }
    if (kind === 'first') {
      const c = base('night-square', P, true);
      c.slots = [[860, 800]]; c.foeLook = { wraith: Object.assign({}, FOE_LOOK.wraith, { shadow: 0.8, yawBias: 0 }) };
      return Object.assign(c, {
        bridge: true,
        // the first battle's tips, once each (handoff, section 5)
        tips: {
          menu: 'Io’s Turn gauge is full: pick a command, then its target. While anyone acts or chooses, every gauge waits.',
          trance: 'On her next turn her power wakes: Moonlore costs half, and Moonlight strikes with all of it.',
        },
        fight: () => ({ party: [Object.assign(partyOf(P, true)[0], { atb: 0.6 })], foes: [{ id: 'wraith', level: 1, atb: 0.15 }], flags: {}, ...bagOf(P) }),
        attackText: () => 'The Shadow Wraith attacks!',
        winMoth: 'A pale moth rises from the empty robe and drifts down into the Moonwell.',
        winText: 'The wraith’s robe falls empty, and its soul goes home at last as a pale moth. The Moonwell shines again.',
        loseText: 'The wraith’s shadow swallows the square. Io wakes by the Moonwell; the wraith still waits on the bridge.',
      });
    }
    if (kind === 'greatWraith') {
      const c = base('bogmire-boardwalk', P);
      c.heroes[0].home = [590, 790]; if (c.heroes[1]) c.heroes[1].home = [680, 852]; c.slots = [[920, 645]];
      if (arena) inArena(c, ARENA_OF.greatWraith, ARENA_AT.great, opts);
      return Object.assign(c, {
        fight: () => ({ party: partyOf(P), foes: [{ id: 'greatWraith', level: 5 }], flags: flagsOf(P), ...bagOf(P) }),
        introMsg: 'Every lamp and window in Bogmire has gone dark…',
        introAfter: 'The great wraith rises out of the fen, the town’s stolen lamplight burning in its ribs.',
        attackText: () => 'The great wraith attacks!',
        winMoth: 'The great wraith comes apart, and a great pale moth rises out of the empty robe.',
        winLights: true, winLightsText: 'The stolen lamplight flies home, and Bogmire’s windows glow again.', fanfare: true,
        winText: 'Bogmire has its lights back.',
        loseText: 'The party falls on the boardwalk. They wake at the last rest with everything they had, and the great wraith waits.',
      });
    }
    if (kind === 'dawnroost') {
      const c = base('dawnroost-node', P);
      c.heroes[0].home = [530, 700]; c.heroes[1].home = [615, 760]; c.slots = [[805, 645], [880, 600], [875, 722]];
      if (arena) inArena(c, ARENA_OF.dawnroost, ARENA_AT.pack, opts);
      c.makeEnvoi = () => makeEnvoi({});
      return Object.assign(c, {
        fight: () => ({ party: partyOf(P), foes: [{ id: 'wraith', level: 12 }, { id: 'wraith', level: 12 }, { id: 'wraith', level: 12 }], flags: flagsOf(P), ...bagOf(P) }),
        introMsg: 'Dawnroost’s living node still burns, and its light has drawn the wraiths.',
        introAfter: 'Three wraiths, stronger than any the party has met, rise around the node.',
        attackText: () => 'The wraiths close in!',
        winMoth: 'Three pale moths rise from the empty robes and drift into the light of the node.',
        winEnvoi: true, fanfare: true,
        envoiLines: [
          'Io takes out the letters she was meant to burn, her letters to the dead, and admits she never could.',
          'She folds them into a wyrm, and Sol lights its heart from the living node.',
          'Envoi is made. It folds away until Io calls it.',
        ],
        winText: 'Envoi is made. From now on Io can call it once a battle, while Sol stands with 70 Heat or more.',
        loseText: 'The party falls in the courtyard. They wake at the last rest with everything they had, and the wraiths still circle the node.',
      });
    }
    // Coven (knight): old Envoi's Halcyon fight (her ambush at the crossroads, kind 'halcyon') is gone: no page asks for it,
    // and its foe's model (halcyon.js, the Gloam Knight) is no longer in the game. Zone 3's knight of light, played as
    // Halcyon, is a 'story' fight and wears the new Halcyon (game/encounters/foes.js). Its rules and sums in rules.js and
    // sim.js stay (battle-balance.mjs uses them).
    // Coven (tidy): old Envoi's finale (Noctara and Halcyon at the dead Moonwell) is gone: no page asks for it, and
    // its foe's model is no longer loaded. This game's last fight is the fire's (zone 4's gate, a 'story' fight)
    throw new Error('no fight ' + kind);
  }
  // the Bramble Colossus, the last band's great wild foe: always alone, rooted (the party can always flee), and worth three
  // times a wild fight. Its lines are placeholders for the lore conversation
  function colossus(P, foes, opts) {
    const scene = COLOSSUS_AT[opts.scene] ? opts.scene : 'frozen-road', at = COLOSSUS_AT[scene], c = base(scene, P);
    c.heroes[0].home = at.io; if (c.heroes[1]) c.heroes[1].home = at.sol; c.slots = [at.slot];
    if (opts.arena != null ? opts.arena : ARENA) inArena(c, opts.place || ARENA_OF.colossus, ARENA_AT.colossus, Object.assign({ wilds: true }, opts));
    return Object.assign(c, {
      fight: () => ({ party: partyOf(P), foes, flags: flagsOf(P), ...bagOf(P), ends: { canFlee: true }, flee: fleeOf(P), reward: window.BattleRules.WILD_REWARD }),
      introMsg: 'Beside the frozen road stands a thicket as big as a house, green where nothing else is. The snow round it has melted.',
      introAfter: 'The ground splits. It heaves itself up out of the earth, and a great thorned bud opens on a glowing heart: a Bramble Colossus.',
      attackText: () => 'The Bramble Colossus attacks!',
      winMoth: 'Its spire cracks at the foot and topples like a tree. Its heart beats once more, and goes dark.',
      winText: 'The Bramble Colossus is felled. Where it stood, its fallen fruit is melting the snow.',
      loseText: 'The party falls among its thorns. They wake at the last rest with everything they had.',
      endTexts: { fled: 'The party backs away down the road. It can’t follow: it is rooted.' },
      fanfare: true,
    });
  }
  // the painting each band's wild fights play on: the Thornwood's own map has its bridge
  const WILD_SCENE = { 1: 'gloamwood-road', 2: 'warm-road', 3: 'northern-crossroads', 4: 'frozen-road' };
  window.GameFights = { config, WILD_SCENE, PLACES, ARENA, ARENA_OF, ARENA_AT };
})();
