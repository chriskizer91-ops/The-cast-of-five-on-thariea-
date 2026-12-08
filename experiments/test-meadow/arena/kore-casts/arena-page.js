// arena-page.js: the arena page's own code (Altars of Thariea's test meadow, step 2, Dec 7, 2026).
// Coven of the Moon Faire's staged fight (CovenBattle.start, game/battle/start.js), cut down to what this test needs:
//   - the party is Io and Kore only, at full detail: Io with her 58 cm hat (io_brim.js), Kore with her face veil
//     (kore_face_veil.js) set half see-through in a fight;
//   - every move of theirs from the first turn, at level 10 (a mid-game level);
//   - three fights against zone 1's beasties, on zone 1's meadow stage (Wickhollow's river glade).
//
// How another page uses it (for example the meadow, with this page in an <iframe>):
//   arena.html?fight=pair          starts that fight at once ('pair', 'mixed' or 'tough'); no fight: the choice of three
//   frame.contentWindow.postMessage({ type: 'arena-start', fight: 'mixed' }, '*')    starts (or restarts) a fight
//   window.addEventListener('message', (e) => { if (e.data && e.data.type === 'arena-result') ... })
//       e.data = { type: 'arena-result', result: 'won' | 'lost' | 'fled', fight: 'mixed' }, sent when the player leaves
//       the fight's end card (so the page around it can close the frame then)
//   It also sends { type: 'arena-ready' } once it has loaded, so the page around it knows it can send 'arena-start'.
// Before a fight and after one, nothing is drawn: Coven's battle makes its 3D only when a fight starts and lets it go
// when the fight ends.
// window.__arena is for the checks: FIGHTS, start(name, { auto }), state, last.
(function () {
  'use strict';
  const W = window.ARENA_WORDS, $ = (id) => document.getElementById(id);
  const LEVEL = 10;                    // a mid-game level of Coven's 1 to 20
  const VEIL_IN_FIGHT = 0.5;           // Kore's veil in a fight: Christopher's "talking" setting, half see-through
  // the three fights. The foes are zone 1's (game/encounters/slots.js: the Glowcap is `swarmling`, the Rotwarden
  // `heavyOne`; Coven's own wisp and wraith). hpMul and dmgMul: how much more Life and harder blows than Coven gives them
  // at this level, so a fight lasts a few turns against two witches (set with the simulator: see REPORT.md)
  const FIGHTS = {
    pair: { stand: 'pack', foes: [{ id: 'swarmling', hpMul: 2 }, { id: 'swarmling', hpMul: 2 }] },
    mixed: { stand: 'pack', foes: [{ id: 'swarmling' }, { id: 'wraith' }, { id: 'wisp' }] },
    tough: { stand: 'lone', foes: [{ id: 'heavyOne', hpMul: 1.6, dmgMul: 2 }] },
  };
  const ORDER = ['pair', 'mixed', 'tough'];

  // ---- the witches as this game has them (fights.js, marked "Experiment", calls these) ----
  // (the camera pass, Dec 7, 2026) two switches in the page's address, both for trying things, neither a decision:
  //   ?witches=light   both witches at Coven's own next-lighter level (hat and veil still on). Left out: full detail, as before
  //   ?camera=old      the camera as it was before the camera pass. Left out: the staged camera (screen.js, "STAGED")
  const ASK = (k) => { const m = new RegExp('[?&]' + k + '=([a-z]+)').exec(location.search); return m ? m[1] : ''; };
  window.ARENA_WEIGHT = ASK('witches') === 'light' ? 'light' : 'full';
  window.ARENA_CAMERA = ASK('camera') === 'old' ? 'old' : 'new';
  // Experiment: (Kore faces her target, Dec 8, 2026)  ?kore=old   Kore casts side-on to her target, as before. Left out: her body faces the foe she casts at
  window.ARENA_KORE = ASK('kore') === 'old' ? 'old' : 'new';
  window.ARENA_TWO = true;
  window.ARENA_DRESS = (id, m) => {
    if (id === 'io') { m.brim = window.IO_BRIM.attach(m.model); return m; }
    if (id === 'jester') {
      const J = m.raw, veil = window.addKoreFaceVeil(J, { sheer: VEIL_IN_FIGHT });
      m.veil = veil;
      // the battle gives Kore its camera (screen.js); the veil needs it to know which of her cloth it lies over
      let cam = null;
      Object.defineProperty(m, 'camera', { configurable: true, get() { return cam; }, set(c) { cam = c; J.camera = c; veil.camera = c; } });
      return m;
    }
    return m;
  };

  // ---- the page ----
  const inFrame = (() => { try { return window.parent && window.parent !== window; } catch (e) { return true; } })();
  const tell = (msg) => { if (inFrame) try { window.parent.postMessage(msg, '*'); } catch (e) { /* the page around it is gone */ } };
  const st = { state: 'idle', fight: null, last: null, gen: 0, results: [] };
  // (one screen only: the choice. While a fight runs, Coven's battle covers it)
  function show(line) { if (line != null) $('last').textContent = line; }
  // the choice of three: one plain button each
  const list = $('fights');
  for (const id of ORDER) {
    const f = W.fights[id], b = document.createElement('button');
    b.type = 'button'; b.dataset.fight = id; b.innerHTML = '<b></b><small></small>';
    b.querySelector('b').textContent = f.name; b.querySelector('small').textContent = f.note;
    b.addEventListener('click', () => start(id));
    list.appendChild(b);
  }
  $('title').textContent = W.title; $('lead').textContent = W.lead; $('hint').textContent = W.pickHint;

  async function start(id, o) {
    o = o || {};
    if (!FIGHTS[id]) return null;
    const gen = ++st.gen;
    if (window.CovenBattle.running) { st.restarting = true; window.CovenBattle.stop(); await new Promise((r) => setTimeout(r, 60)); st.restarting = false; }
    st.state = 'fight'; st.fight = id; show(W.starting);
    const F = FIGHTS[id], w = W.fights[id];
    const story = {
      arena: 'river-glade', stand: F.stand, canFlee: true,
      foes: F.foes.map((f) => Object.assign({ level: LEVEL }, f)),
      words: { intro: w.intro, attack: w.attack, attackMany: w.attack, win: w.win, lose: w.lose, fled: w.fled },
    };
    let r = null;
    try {
      if (window.M7) await window.M7.ready;       // the Glowcap and the Rotwarden are unpacked once, after the page loads
      if (gen !== st.gen) return null;
      r = await window.CovenBattle.start({
        kind: 'story', story, canFlee: true, partyLevel: LEVEL, reward: 1,
        // every move from the first turn: the story flags that Coven unlocks them with, all on
        flags: { party: true, refit: true, envoi: true, charge: true, stoop: true, lights: true, magpie: true },
        auto: o.auto || undefined, tag: id,
      });
    } catch (e) {
      console.error(e); window.__arenaErr = String((e && e.stack) || e);
      if (gen === st.gen) { st.state = 'idle'; show(W.noStart.replace('{why}', (e && e.message) || e)); }
      return null;
    }
    if (gen !== st.gen) return r;                // a newer fight took its place: say nothing about this one
    st.state = 'over'; st.last = { fight: id, result: r.result };
    st.results.push({ fight: id, result: r.result });
    const line = W.last.replace('{name}', w.name).replace('{result}', W.results[r.result].toLowerCase());
    tell({ type: 'arena-result', result: r.result, fight: id });
    show(line);
    return r;
  }

  window.addEventListener('message', (e) => {
    const d = e.data;
    if (d && d.type === 'arena-start' && FIGHTS[d.fight]) start(d.fight, { auto: d.auto });
  });

  window.__arena = { FIGHTS, ORDER, LEVEL, VEIL_IN_FIGHT, start, get state() { return st.state; }, get last() { return st.last; }, get results() { return st.results.slice(); }, inFrame };

  const q = /[?&]fight=([a-z]+)/.exec(location.search);
  if (q && FIGHTS[q[1]]) start(q[1]);
  tell({ type: 'arena-ready' });
})();
