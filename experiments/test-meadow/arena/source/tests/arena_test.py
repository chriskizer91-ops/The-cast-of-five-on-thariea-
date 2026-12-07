#!/usr/bin/env python3
"""arena_test.py: plays the arena's fights in a browser with no screen, and checks them by numbers.

    python3 -I arena_test.py <arena.html> <part> [<shots folder>]

Parts (one browser at a time; each part prints one line per check and a summary, and writes results-<part>.json):
  moves      the Rotwarden fight, every one of Io's and Kore's moves chosen in turn (the foe is kept standing until they
             are all done, and MP is topped up), ending with Kore's Curtain Call. Stills of the opening, both witches up
             close, and moves mid-play
  seal       the mixed group: Kore's Sealed Fate on one of three foes first, then Coven's expert player finishes it
  win-<f>    fight <f> (pair, mixed, tough) played by Coven's expert player to its end card: it must be won
  lose       the Rotwarden, both witches at 1 HP: it must be lost
  flee       the two Glowcaps, both witches choosing Flee until it works: it must be fled
  phone      at 412 by 892 (the Pixel 7a's screen in CSS pixels): the choice screen and the opening of a fight
The battle is sped up (turbo) and drawn small, as Coven's own checks do; stills are taken with the clock stopped.
"""
import os, sys, json, time
from playwright.sync_api import sync_playwright

page_file = os.path.abspath(sys.argv[1]); PART = sys.argv[2]
SHOTS = os.path.abspath(sys.argv[3]) if len(sys.argv) > 3 else None
HERE = os.path.dirname(os.path.abspath(__file__))
FLAGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required']
TURBO = int(os.environ.get('TURBO', 60))
errors, checks, t0 = [], [], time.time()
def log(s): print('%5.0fs  %s' % (time.time() - t0, s), flush=True)
def check(name, ok, note=''):
    checks.append({'check': name, 'ok': bool(ok), 'note': note}); log(('ok    ' if ok else 'FAIL  ') + name + ('  (' + note + ')' if note else ''))

# the page side: a player that chooses the moves on a list, in turn, and sets up what a move needs first (a foe sealed,
# a witch down, a trance ready); and a watcher that keeps the most triangles drawn in one frame, and what was on screen then
SCRIPT = r"""
window.__plan = function (plan) {
  const want = { io: plan.io.slice(), jester: plan.jester.slice() }, done = [], skipped = [];
  window.__done = done; window.__want = want;
  let lastCombo = 0;
  return function (E, s) {
    const B = window.__battle, u = s.unit, q = want[u.id] || [], opt = (id) => s.options.find((x) => x.id === id && x.ok);
    // the first menu: the clock is stopped there, so the check can take its stills of the opening (it starts it again)
    if (plan.holdFirst && !window.__held) { window.__held = true; B.turbo = 0; }
    const left = want.io.length + want.jester.length;
    // the foes stay standing until the lists are done (their Life is put back when it gets low)
    if (plan.keepFoe && left) for (const f of E.living('foe')) if (f.hp < f.maxHp * 0.45) B.charge(f.key, { hp: f.maxHp });
    // MP to spare, so every spell can be cast
    if (u.mp != null && u.maxMp) B.charge(u.id, { mp: u.maxMp });
    // the other witch's list waits on this one: Kore stays up while Io still has to bring her back, and so on
    const other = u.id === 'io' ? 'jester' : 'io';
    while (q.length) {
      const id = q[0];
      // Curtain Call ends the fight, so it waits until Io's list is done
      if (id === 'curtain' && want.io.length) { done.push({ who: u.id, id: 'rebuke', why: 'Io still has moves to show' }); return ['rebuke', E.living('foe')[0].key]; }
      if (id === 'moonlight' && !u.inTrance) { if (!u.tranceReady) B.charge('io', { trance: true }); done.push({ who: u.id, id: 'defend', why: 'waiting for her trance' }); return ['defend']; }
      if (id === 'doom' ) {
        if (!u.inTrance) { if (!u.tranceReady) B.charge('jester', { trance: true }); done.push({ who: u.id, id: 'rebuke', why: 'waiting for her trance' }); return ['rebuke', E.living('foe')[0].key]; }
        q.shift(); done.push({ who: u.id, id: 'doom', move: 'rebuke', t: B.t }); return ['rebuke', E.living('foe')[0].key];
      }
      if (id === 'revive' && !opt('revive')) {
        B.charge('io', { hp: u.maxHp });
        // Kore must fall first: she is put at 1 HP and taunts, so the foe's next blow takes her down
        const J = E.hero('jester'); if (J && E.alive(J) && J.hp > 1) B.charge('jester', { hp: 1 });
        done.push({ who: u.id, id: 'defend', why: 'waiting for Kore to fall' }); return ['defend'];
      }
      if ((id === 'seal' || id === 'curtain') && !opt(id)) {
        if (want.io.length && id === 'curtain') { done.push({ who: u.id, id: 'rebuke', why: 'Io still has moves to show' }); return ['rebuke', E.living('foe')[0].key]; }
        const fs = E.living('foe'); const f = id === 'seal' ? fs[fs.length - 1] : fs[0];
        if (fs.length > 1 && id === 'curtain') { B.weaken(1, fs[1].key); done.push({ who: u.id, id: 'rebuke', why: 'one foe left first' }); return ['rebuke', fs[1].key]; }
        B.charge(f.key, { fate: f.hp * 3 + 100000 });
        const s2 = E.options(u).find((x) => x.id === id && x.ok);
        if (!s2) { q.shift(); skipped.push(id); continue; }
        q.shift(); done.push({ who: u.id, id, t: B.t }); return [id, s2.targets[0]];
      }
      if (id === 'flee') { const o = opt('flee'); if (!o) { q.shift(); skipped.push(id); continue; } done.push({ who: u.id, id, t: B.t }); return ['flee']; }   // flee stays on the list until it works
      const o = opt(id);
      if (!o) { if (plan.strict) { q.shift(); skipped.push(id); continue; } done.push({ who: u.id, id: 'defend', why: id + ' not ready' }); return [u.id === 'io' ? 'defend' : 'rebuke', E.living('foe')[0].key]; }
      q.shift(); done.push({ who: u.id, id, t: B.t });
      return [id, o.targets.length ? (o.targets.includes(plan.target) ? plan.target : o.targets[0]) : null];
    }
    // lists done: the expert player finishes the fight
    return window.BattleSim.POLICIES[plan.then || 'expert'](E, s, Math.random);
  };
};
window.__skipped = () => [];
// TEST ONLY: Kore's model moves at most 0.05 s a frame (her kit's own limit, jester_kit.js), so with no graphics card (about
// one frame a second here) her moves take minutes whatever the battle's speed-up. Here each frame's time is given to her in
// steps of 0.05 s, so her moves keep up with the sped-up battle. Nothing in the page changes; a real screen never needs it.
window.__fastKore = function () {
  const B = window.__battle, k = B && B.F.jester && B.F.jester.m.raw; if (!k || k.__fast) return; k.__fast = true;
  const a = k.animate; k.animate = function (ph, wb, t, dt, rb) { const n = Math.max(1, Math.min(12, Math.ceil((dt || 0) / 0.05))); let r; for (let i = 0; i < n; i++) r = a.call(k, ph, wb, t, (dt || 0) / n, rb); return r; };
};
window.__watch = function () {
  const W = window.__tri = { max: 0, at: '', samples: 0, moves: {} };
  clearInterval(window.__triT);
  window.__triT = setInterval(() => {
    const B = window.__battle; if (!B) return; const d = B.drawn; if (!d || !d.triangles) return; W.samples++;
    const b = B.beat || {}, k = b.last || 'rest';
    W.moves[k] = Math.max(W.moves[k] || 0, d.triangles);
    if (d.triangles > W.max) { W.max = d.triangles; W.at = k; }
  }, 200);
};
"""
SETTLED = "() => { const D = window.__battle.DIR; return !D.free || (D.pos.distanceTo(D.to.pos) < 0.02 && D.look.distanceTo(D.to.look) < 0.02); }"

def snap(pg, name, settle=True):
    if not SHOTS: return
    if settle:
        try: pg.wait_for_function(SETTLED, timeout=40000, polling=250)
        except Exception: pass
        pg.wait_for_timeout(700)
    pg.screenshot(path=os.path.join(SHOTS, name + '.png')); log('      picture ' + name)

def open_page(b, w, h, sharp='0.5', query=''):
    ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 600, is_mobile=w < 600, device_scale_factor=1)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
    pg.goto('file://' + page_file + query, wait_until='load', timeout=180000)
    pg.wait_for_function('!!window.__arena', timeout=60000)
    pg.evaluate("(s) => { try { localStorage.setItem('envoi.sharp', s); localStorage.setItem('mfw.flipbook', '0'); } catch (e) {} }", sharp)
    pg.evaluate(SCRIPT)
    return ctx, pg

def begin(pg, fight, plan=None, auto='expert', setup=None):
    pg.evaluate("() => { window.__battle = null; window.__held = false; window.__watch(); }")
    if plan is not None: pg.evaluate("([f, p]) => { window.__arena.start(f, { auto: window.__plan(p) }); }", [fight, plan])
    else: pg.evaluate("([f, a]) => { window.__arena.start(f, { auto: a }); }", [fight, auto])
    pg.wait_for_function('!!window.__battle', timeout=300000)
    pg.evaluate("() => window.__fastKore()")
    if setup: pg.evaluate(setup)
    pg.evaluate("(t) => { window.__battle.turbo = t; }", TURBO)

def to_first_menu(pg):
    # (the plan stops the clock at the first menu: holdFirst)
    pg.wait_for_function("() => !!window.__held", timeout=900000, polling=300)

def to_end(pg, limit=3600000):
    pg.wait_for_function("window.__battle && window.__battle.state === 'over' && !document.getElementById('end').hidden", timeout=limit, polling=1000)
    return pg.evaluate("""() => { const B = window.__battle, E = B.engine;
      return { outcome: B.result.outcome, turns: E.turns, heroes: E.heroes.map((h) => ({ id: h.id, hp: h.hp, max: h.maxHp })), foes: E.foes.map((f) => ({ id: f.id, hp: f.hp, max: f.maxHp, level: f.level })),
               end: { title: (document.querySelector('#end h2') || {}).textContent, text: (document.getElementById('end') || {}).innerText }, tri: window.__tri, trace: B.trace.length }; }""")

def leave(pg):
    pg.evaluate("() => window.__battle.again()")
    pg.wait_for_function("() => window.__arena.state === 'over' && !document.querySelector('.coven-battle')", timeout=60000)
    return pg.evaluate("() => ({ last: window.__arena.last, drawingStopped: !window.__battle && !document.querySelector('.coven-battle canvas') })")

IO_MOVES = ['attack', 'flame', 'crescent', 'briars', 'mend', 'waxing', 'moonsteel', 'harvest', 'thorn', 'salve', 'garden', 'cradle', 'defend', 'lunara', 'envoi', 'guardian', 'moonlight', 'revive']
KORE_MOVES = ['rebuke', 'jab', 'hheal', 'doom', 'curtain']
PICS = {'crescent': 'move-io-crescent-blades', 'thorn': 'move-io-thornwake', 'lunara': 'move-io-summon-lunara', 'envoi': 'move-io-summon-envoi', 'guardian': 'move-io-summon-elderwood-guardian',
        'moonlight': 'move-io-trance-moonlight', 'curtain': 'move-kore-curtain-call', 'jab': 'move-kore-attack-taunt', 'garden': 'move-io-moonflower-garden', 'seal': 'move-kore-sealed-fate'}

result = {'part': PART}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=FLAGS)
    if PART in ('moves', 'seal'):
        W, H = (int(os.environ.get('W', 800)), int(os.environ.get('H', 450)))
        ctx, pg = open_page(b, W, H, sharp=os.environ.get('SHARP', '0.5'))
        fight = 'tough' if PART == 'moves' else 'mixed'
        plan = {'io': IO_MOVES, 'jester': KORE_MOVES, 'keepFoe': True, 'holdFirst': True} if PART == 'moves' else {'io': [], 'jester': ['seal'], 'keepFoe': False, 'holdFirst': True}
        begin(pg, fight, plan=plan)
        to_first_menu(pg)
        pg.evaluate("() => { window.__battle.turbo = 0; }")
        if PART == 'moves' and not os.environ.get('NO_CLOSE'):
            foe = pg.evaluate("() => Object.keys(window.__battle.F).filter((k) => window.__battle.F[k].side === 'foe')[0]")
            pg.evaluate("() => window.__battle.shot('rest')"); snap(pg, 'open-tough')
            pg.evaluate("(f) => window.__battle.shot('front', 'io', f)", foe); snap(pg, 'close-io-front')
            pg.evaluate("(f) => window.__battle.shot('profile', 'io', f)", foe); snap(pg, 'close-io-side')
            pg.evaluate("(f) => window.__battle.shot('front', 'jester', f)", foe); snap(pg, 'close-kore-front')
            pg.evaluate("(f) => window.__battle.shot('shoulder', 'jester', f)", foe); snap(pg, 'close-kore-shoulder')
            pg.evaluate("() => window.__battle.shot('rest')")
            pg.wait_for_timeout(500)
        # stills of chosen moves: the clock stops at each blow landing ('hit'), a still is taken if the move is one of PICS
        pg.evaluate("() => { const B = window.__battle; B.freezeOn(['hit']); B.turbo = %d; }" % TURBO)
        taken, seen = set(), 0
        prog = os.path.join(SHOTS or HERE, 'progress-%s.json' % PART)
        while True:
            try: pg.wait_for_function("() => !window.__battle || window.__battle.state === 'over' || !!window.__battle.frozen", timeout=900000, polling=300)
            except Exception as e:
                log('STUCK: no beat for 15 minutes: ' + str(e).splitlines()[0])
                if SHOTS: pg.screenshot(path=os.path.join(SHOTS, 'stuck-%s.png' % PART))
                log('state: ' + json.dumps(pg.evaluate("() => { const B = window.__battle; return B ? { st: B.state, menu: B.menuOpen, t: B.t, acting: B.acting, beat: B.beat && B.beat.phase, msg: (document.getElementById('msg') || {}).textContent, left: window.__want } : null; }")))
                break
            json.dump({'t': round(time.time() - t0), 'done': pg.evaluate("() => (window.__done || []).filter((d) => !d.why).map((d) => d.who + ':' + d.id)"), 'left': pg.evaluate("() => window.__want")}, open(prog, 'w'))
            st = pg.evaluate("() => { const B = window.__battle; if (!B) return null; const bt = B.beat || {}, a = bt.actor, d = (window.__done || []).filter((x) => x.who === a && !x.why).slice(-1)[0]; return { over: B.state === 'over', fz: B.frozen, actor: a, act: bt.act, phase: B.frozen ? B.frozen.phase : '', mv: d ? d.id : null }; }")
            if not st or st['over']: break
            last = st['act']; seen += 1
            mv = st['mv'] if st['actor'] in ('io', 'jester') else None
            key = mv if mv in PICS else None
            if key and key not in taken and SHOTS and not os.path.exists(os.path.join(SHOTS, PICS[key] + '-b.png')):
                pg.wait_for_timeout(400); pg.screenshot(path=os.path.join(SHOTS, PICS[key] + '-b.png')); taken.add(key); log('      picture %s-b (chosen: %s)' % (PICS[key], mv))
            pg.evaluate("() => { const B = window.__battle; B.freezeOn(['hit']); B.turbo = %d; }" % TURBO)
        r = to_end(pg)
        done = pg.evaluate("() => window.__done"); want = pg.evaluate("() => window.__want")
        if SHOTS and PART == 'moves': pg.screenshot(path=os.path.join(SHOTS, 'end-card.png')); log('      picture end-card')
        lv = leave(pg)
        played = {}
        for d in done:
            if not d.get('why'): played[(d['who'], d['id'])] = True
        result.update({'fight': fight, 'end': r, 'chosen': done, 'left': want, 'left_screen': lv, 'beats': seen})
        for mv in (IO_MOVES if PART == 'moves' else []): check('Io: %s played' % mv, ('io', mv) in played)
        for mv in (KORE_MOVES if PART == 'moves' else ['seal']): check('Kore: %s played' % mv, ('jester', mv) in played)
        check('%s fight won' % fight, r['outcome'] in ('win', 'retreat'), 'turns %d' % r['turns'])
        check('page told: %s' % lv['last'], lv['last'] and lv['last']['result'] == 'won')
        check('drawing stopped after the end', lv['drawingStopped'])
        log('most triangles in a frame: %s (during %s)' % ('{:,}'.format(r['tri']['max']), r['tri']['at']))
    elif PART.startswith('win-') or PART in ('lose', 'flee'):
        fight = PART[4:] if PART.startswith('win-') else ('tough' if PART == 'lose' else 'pair')
        ctx, pg = open_page(b, 960, 540, sharp='0.5')
        if PART == 'flee': begin(pg, fight, plan={'io': ['flee'] * 40, 'jester': ['flee'] * 40, 'keepFoe': True, 'holdFirst': True})
        elif PART == 'lose': begin(pg, fight, plan={'io': ['defend'] * 99, 'jester': ['rebuke'] * 99, 'keepFoe': False, 'holdFirst': True})
        else: begin(pg, fight, plan={'io': [], 'jester': [], 'then': 'expert', 'holdFirst': True})
        to_first_menu(pg)
        if PART == 'lose': pg.evaluate("() => { const B = window.__battle; B.charge('io', { hp: 1 }); B.charge('jester', { hp: 1 }); }")
        if PART.startswith('win-') and SHOTS:
            pg.evaluate("() => { window.__battle.shot('rest'); }"); snap(pg, 'open-' + fight)
        pg.evaluate("(t) => { window.__battle.turbo = t; }", TURBO)
        r = to_end(pg)
        if SHOTS and PART in ('lose', 'flee'): pg.screenshot(path=os.path.join(SHOTS, 'end-card-' + PART + '.png')); log('      picture end-card-' + PART)
        if SHOTS and PART.startswith('win-'): pg.screenshot(path=os.path.join(SHOTS, 'end-card-won-' + fight + '.png'))
        lv = leave(pg)
        want = {'lose': 'lose', 'flee': 'fled'}.get(PART, 'win')
        tell = {'lose': 'lost', 'flee': 'fled'}.get(PART, 'won')
        done = pg.evaluate("() => window.__done || []")
        result.update({'fight': fight, 'end': r, 'left_screen': lv, 'chosen': done})
        check('%s: %s' % (fight, want), r['outcome'] == want or (want == 'win' and r['outcome'] == 'retreat'), 'turns %d, witches %s' % (r['turns'], ', '.join('%s %d/%d' % (h['id'], h['hp'], h['max']) for h in r['heroes'])))
        if PART == 'flee':
            check('Io: flee chosen', any(d['who'] == 'io' and d['id'] == 'flee' for d in done))
            check('Kore: flee chosen', any(d['who'] == 'jester' and d['id'] == 'flee' for d in done))
        check('page told: %s' % lv['last'], lv['last'] and lv['last']['result'] == tell)
        check('drawing stopped after the end', lv['drawingStopped'])
        log('most triangles in a frame: %s (during %s)' % ('{:,}'.format(r['tri']['max']), r['tri']['at']))
    elif PART == 'phone':
        ctx, pg = open_page(b, 412, 892, sharp='0.5')
        if SHOTS: pg.screenshot(path=os.path.join(SHOTS, 'phone-choice.png')); log('      picture phone-choice')
        # the first turn is chosen by hand (the menu stays open for its pictures); the rest by a list
        begin(pg, 'mixed', auto=None)
        pg.wait_for_function("() => window.__battle && window.__battle.state === 'battle' && window.__battle.menuOpen", timeout=900000, polling=300)
        pg.evaluate("() => { window.__battle.turbo = 0; }")
        pg.wait_for_timeout(1500)
        if SHOTS: snap(pg, 'phone-fight-menu')
        pg.evaluate("() => { window.__battle.auto = window.__plan({ io: ['crescent', 'lunara'], jester: ['jab'], keepFoe: true }); }")
        names = pg.evaluate("() => [...document.querySelectorAll('#cmd button')].map((b) => b.textContent.trim())")
        log('      menu: ' + ' | '.join(names))
        # open the second entry (a kind of magic) for a picture, then choose its first spell and a foe
        pg.evaluate("() => { const b = [...document.querySelectorAll('#cmd button:not([disabled])')][1]; if (b) b.click(); }"); pg.wait_for_timeout(1200)
        if SHOTS: pg.screenshot(path=os.path.join(SHOTS, 'phone-fight-spells.png')); log('      picture phone-fight-spells')
        log('      spells: ' + ' | '.join(pg.evaluate("() => [...document.querySelectorAll('#cmd button')].map((b) => b.textContent.trim())")))
        for _ in range(4):
            if not pg.evaluate("() => window.__battle.menuOpen"): break
            pg.evaluate("() => { const b = document.querySelector('#cmd button:not([disabled])'); if (b) b.click(); }"); pg.wait_for_timeout(800)
        pg.evaluate("() => { const B = window.__battle; B.freezeOn(['hit']); B.turbo = %d; }" % TURBO)
        n = 0
        while n < 3:
            pg.wait_for_function("() => !!window.__battle.frozen || window.__battle.state === 'over'", timeout=1200000, polling=300)
            n += 1; pg.wait_for_timeout(400)
            if SHOTS: pg.screenshot(path=os.path.join(SHOTS, 'phone-move-%d.png' % n)); log('      picture phone-move-%d' % n)
            pg.evaluate("() => { const B = window.__battle; B.freezeOn(['hit']); B.turbo = %d; }" % TURBO)
        pg.evaluate("() => { window.__battle.freezeOn(null); window.CovenBattle.stop(); }")
        pg.wait_for_timeout(1000)
        check('phone: a fight opened and played 3 moves', n == 3)
    elif PART == 'faces':
        # each witch's face up close in a fight: the camera is put 1.1 m in front of her face, a little to one side,
        # with the clock stopped at the first menu (the battle's own shots stand further back)
        ctx, pg = open_page(b, 960, 540, sharp='1')
        begin(pg, 'pair', plan={'io': [], 'jester': [], 'then': 'expert', 'holdFirst': True})
        to_first_menu(pg)
        FACE = '''([key, eye, d, side, lift]) => { const B = window.__battle, f = B.F[key], D = B.DIR, foe = Object.keys(B.F).find((k) => B.F[k].side === 'foe');
          B.shot('front', key, foe); const r = f.m.root; r.updateMatrixWorld(true);
          const p = new THREE.Vector3(); r.getWorldPosition(p); const fw = new THREE.Vector3(0, 0, 1).transformDirection(r.matrixWorld); fw.y = 0; fw.normalize();
          const sd = new THREE.Vector3(fw.z, 0, -fw.x), head = new THREE.Vector3(p.x, p.y + eye, p.z), cam = head.clone().addScaledVector(fw, d).addScaledVector(sd, side); cam.y += lift;
          const set = () => { D.free = true; D.to.pos.copy(cam); D.to.look.copy(head); D.to.fov = 28; D.pos.copy(cam); D.look.copy(head); D.fov = 28; };
          set(); window.__faceT = setInterval(set, 30); return { head: head.toArray(), cam: cam.toArray() }; }'''
        for key, name, eye in (('io', 'face-io', 1.47), ('jester', 'face-kore', 1.47)):
            for tag, d, side, lift in (('', 1.15, 0.25, -0.05), ('-low', 1.0, 0.1, -0.22)):
                r = pg.evaluate(FACE, [key, eye, d, side, lift]); pg.wait_for_timeout(2500)
                if SHOTS: pg.screenshot(path=os.path.join(SHOTS, name + tag + '.png')); log('      picture %s %s' % (name + tag, r))
                pg.evaluate("() => clearInterval(window.__faceT)")
        veil = pg.evaluate("() => { const m = window.__battle.F.jester.m; return { sheer: m.veil.sheer, layers: m.veil.layers, on: m.veil.on, camera: !!m.veil.camera, tris: m.veil.triangles }; }")
        brim = pg.evaluate("() => { const m = window.__battle.F.io.m; return m.brim && m.brim.numbers ? m.brim.numbers() : !!m.brim; }")
        check('Kore wears the veil at half see-through, with the fight camera', veil['on'] and abs(veil['sheer'] - 0.5) < 1e-6 and veil['camera'], str(veil))
        check('Io wears the 58 cm hat', bool(brim) and (not isinstance(brim, dict) or abs(brim.get('acrossCm', 58) - 58) < 1.5), str(brim))
        tri = pg.evaluate("() => ({ io: window.__battle.F.io.m.triangles, kore: window.__battle.F.jester.m.triangles, drawn: window.__battle.drawn.triangles })")
        log('triangles: ' + str(tri)); result['triangles'] = tri; result['veil'] = veil; result['brim'] = brim
        pg.evaluate("() => window.CovenBattle.stop()"); pg.wait_for_timeout(800)
    elif PART == 'frame':
        # the arena inside a frame: started by a message, its result heard, and started again in the middle of a fight
        ctx = b.new_context(viewport={'width': 960, 'height': 540}); pg = ctx.new_page()
        pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
        pg.goto('file://' + os.path.join(HERE, 'frame-test.html') + '?src=' + page_file, wait_until='load', timeout=180000)
        pg.wait_for_function("() => window.__heard.some((m) => m.type === 'arena-ready')", timeout=180000)
        check('frame: the arena said it is ready', True)
        fr = pg.frames[1]
        check('frame: it knows it is in a frame', fr.evaluate("() => window.__arena.inFrame"))
        fr.evaluate("() => { try { localStorage.setItem('envoi.sharp', '0.5'); } catch (e) {} }"); fr.evaluate(SCRIPT)
        fr.evaluate("() => { window.BattleSim.POLICIES.fleeTest = (E, s) => (s.options.find((x) => x.id === 'flee' && x.ok) ? ['flee'] : [s.unit.id === 'io' ? 'defend' : 'rebuke', E.living('foe')[0].key]); }")
        idle = fr.evaluate("() => ({ canvases: document.querySelectorAll('canvas').length, battle: !!window.__battle })")
        check('frame: idle before a fight (nothing drawn)', idle['canvases'] == 0 and not idle['battle'], str(idle))
        # 1. a message starts the mixed fight; the frame's page restarts it as the two Glowcaps in the middle of it
        pg.evaluate("() => window.send({ type: 'arena-start', fight: 'mixed', auto: 'expert' })")
        fr.wait_for_function('!!window.__battle', timeout=300000); fr.evaluate("() => window.__fastKore()")
        check('frame: arena-start started the mixed group', fr.evaluate("() => window.__battle.engine.foes.length") == 3)
        fr.evaluate("(t) => { window.__battle.turbo = t; }", TURBO)
        fr.wait_for_function("() => window.__battle && window.__battle.state === 'battle'", timeout=600000, polling=500)
        fr.evaluate("() => { window.__fwatch = window.__battle; }")
        pg.evaluate("() => window.send({ type: 'arena-start', fight: 'pair', auto: 'fleeTest' })")
        fr.wait_for_function("() => window.__battle && window.__battle !== window.__fwatch && window.__battle.engine.foes.length === 2", timeout=300000, polling=300)
        fr.evaluate("() => window.__fastKore()")
        check('frame: a second arena-start restarted it as the two Glowcaps', True)
        check('frame: the stopped fight sent no result', not any(m.get('type') == 'arena-result' for m in pg.evaluate("() => window.__heard")))
        # 2. that fight is fled (the page's player is told to choose Flee), and the page around it hears the result
        fr.evaluate("(t) => { window.__battle.turbo = t; }", TURBO)
        fr.wait_for_function("window.__battle && window.__battle.state === 'over' && !document.getElementById('end').hidden", timeout=1800000, polling=1000)
        oc = fr.evaluate("() => window.__battle.result.outcome")
        fr.evaluate("() => window.__battle.again()")
        pg.wait_for_function("() => window.__heard.some((m) => m.type === 'arena-result')", timeout=60000)
        heard = pg.evaluate("() => window.__heard")
        res = [m for m in heard if m.get('type') == 'arena-result']
        check('frame: result heard by the page around it: %s' % res, len(res) == 1 and res[0]['fight'] == 'pair' and res[0]['result'] == {'fled': 'fled', 'win': 'won', 'lose': 'lost'}.get(oc, oc), 'outcome ' + oc)
        idle = fr.evaluate("() => ({ canvases: document.querySelectorAll('canvas').length, battle: !!window.__battle })")
        check('frame: idle after the fight (nothing drawn)', idle['canvases'] == 0 and not idle['battle'], str(idle))
        result['heard'] = heard
        if SHOTS: pg.screenshot(path=os.path.join(SHOTS, 'frame-test-after.png'))
    b.close()

result.update({'checks': checks, 'errors': errors, 'seconds': round(time.time() - t0)})
json.dump(result, open(os.path.join(SHOTS or HERE, 'results-%s.json' % PART), 'w'), indent=1)
log('page errors: %d' % len(errors))
for e in errors[:10]: log('  ! ' + e[:400])
bad = [c for c in checks if not c['ok']]
print('%s: %d checks, %d failed, %d page errors' % (PART, len(checks), len(bad), len(errors)), flush=True)
sys.exit(1 if bad or errors else 0)
