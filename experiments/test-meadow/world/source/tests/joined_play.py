"""joined_play.py (step 3, Dec 8): the joined meadow played by hand in headless Chrome, one part per run (one browser).
    python3 -I joined_play.py <part> <shots folder>
Parts:
  cure          walk toward the blight (W held) until a corrupted deer notices; let it lunge; Blade it; Cure it to the end
                (calmed, thank-you, back to the wild). Pictures of each moment, and the numbers.
  win | flee | lose
                a random encounter started by the test hook (the meadow's own MEADOW.encounter), the arena opened over
                the world in its frame, the fight played to its end card by Coven's own players (win: the foes' Life set
                low first; flee: both witches choose Flee; lose: the Rotwarden, both witches at 1 Life), the end card
                left, and the world checked: the same spot (win, flee) or woken at the nearest altar (lose). The world's
                own drawing loop runs (as on a phone), so the frames it draws while the arena is open are counted.
  phone         the phone screen upright (412 x 880) and sideways (880 x 412) with an animal near: the four buttons, the bar
  tris          triangles a frame with the animals awake (start view, step 1's heaviest view, and views of the deer)
Writes joined-<part>.json beside this file."""
import json, os, re, sys, time
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = os.path.abspath(os.path.join(HERE, '..', '..', 'test-meadow.html'))
ARENA_TEST = os.path.abspath(os.path.join(HERE, '..', '..', '..', 'arena', 'source', 'tests', 'arena_test.py'))
PART = sys.argv[1]; SHOTS = sys.argv[2] if len(sys.argv) > 2 else '/home/claude/work/meadow/joined/shots'
os.makedirs(SHOTS, exist_ok=True)
FLAGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required']
t0 = time.time(); res = {'part': PART}; errors = []; checks = []
def log(s): print('%5.0fs  %s' % (time.time() - t0, s), flush=True)
def check(name, ok, note=''):
    checks.append({'check': name, 'ok': bool(ok), 'note': note}); log(('ok    ' if ok else 'FAIL  ') + name + ('  (' + str(note) + ')' if note != '' else ''))

def open_meadow(b, preset, size, query='', touch=False):
    ctx = b.new_context(viewport={'width': size[0], 'height': size[1]}, has_touch=touch, is_mobile=touch, device_scale_factor=1)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
    pg.goto('file://' + PAGE + '?test&preset=' + preset + query, timeout=300000)
    pg.wait_for_function('window.__ready === true', timeout=300000, polling=500)
    log('meadow loaded (%s %dx%d)' % (preset, size[0], size[1]))
    return pg

STEP = "([n, dt]) => { const M = __M(); for (let i = 0; i < n; i++) M.frame(dt); }"
def step(pg, n=1, dt=1 / 30, draw=True):
    pg.evaluate("(d) => { __M().S.noDraw = !d; }", draw); pg.evaluate(STEP, [n, dt]); pg.evaluate("() => { __M().S.noDraw = false; }")
def shot(pg, name, settle=3):
    step(pg, settle); pg.evaluate('() => __M().hud()'); pg.screenshot(path=os.path.join(SHOTS, name + '.jpg'), type='jpeg', quality=88); log('picture ' + name)
def park(pg, x, z, yaw, pitch=0.22, dist=None):
    pg.evaluate("([x, z, yaw, pitch, dist]) => { const M = __M(); M.park(x, z, yaw, pitch); const a = M.ally; a.pos.set(x - Math.sin(yaw) * 2.4 + Math.cos(yaw) * 1.6, 0, z - Math.cos(yaw) * 2.4 - Math.sin(yaw) * 1.6); a.pos.y = M.world.h(a.pos.x, a.pos.z); a.ground = true; a.soar = false; a.yaw = yaw; if (dist) M.S.camDist = dist; M.S.snap = true; }", [x, z, yaw, pitch, dist])
SIDE = """(i) => { const M = __M(), c = M.beasts.list[i], p = M.player.pos, mx = (c.x + p.x) / 2, mz = (c.z + p.z) / 2, dx = c.x - p.x, dz = c.z - p.z, L = Math.hypot(dx, dz) || 1;
  const A = M.ally.pos, side = ((A.x - mx) * -dz + (A.z - mz) * dx) > 0 ? -1 : 1, sx = -dz / L * side, sz = dx / L * side, d = Math.max(4.5, L * 0.9 + 3), cx = mx + sx * d - dx / L * 1.2, cz = mz + sz * d - dz / L * 1.2, h = Math.max(M.world.h(cx, cz), M.world.h(mx, mz));
  M.S.freeCam = { pos: [cx, h + 1.5, cz], look: [mx, M.world.h(mx, mz) + 0.9, mz] }; }"""
NOFREE = "() => { __M().S.freeCam = null; __M().S.snap = true; }"
LOOK_AT = "(i) => { const M = __M(), c = M.beasts.list[i], p = M.player.pos; M.S.camYaw = Math.atan2(c.x - p.x, c.z - p.z); M.S.snap = true; }"
DEER = "() => __M().beasts.list.map((c, i) => ({ i, x: Math.round(c.x * 10) / 10, z: Math.round(c.z * 10) / 10, state: c.state, curse: Math.round(c.curse), cursed: c.cursed, active: c.active, d: Math.round(Math.hypot(c.x - __M().player.pos.x, c.z - __M().player.pos.z) * 10) / 10, calmT: c.calmT, move: c.move }))"
WITCH = "() => { const M = __M(), p = M.player, a = M.ally; return { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw, light: p.light, allyLight: a.light, faint: p.faint, casts: M.S.casts || 0, strikes: M.S.strikes || 0, freed: M.S.freed || 0, move: M.moveName(p.m) }; }"

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=FLAGS)
    if PART == 'cure':
        pg = open_meadow(b, 'phone', (960, 540))
        park(pg, 186, -96, 1.5708, 0.18, 6.0); step(pg, 2)
        pg.evaluate("() => { __M().S.noAllyHelp = true; }")       # Io alone, for clear pictures (Kore's help: joined-cure-kore-helping.json)
        deer0 = pg.evaluate(DEER); log('deer: ' + json.dumps(deer0))
        # walk east toward the first deer (222, -96), W held, not drawn, until one notices her
        pg.evaluate("() => { __M().input.keys.KeyW = true; }")
        noticed = None
        for k in range(60):
            step(pg, 5, 1 / 20, draw=False)
            d = pg.evaluate(DEER); n = [c for c in d if c['state'] in ('alert', 'chase')]
            if n: noticed = n[0]; break
        pg.evaluate("() => { __M().input.keys = {}; }")
        w = pg.evaluate(WITCH); res['walked_to'] = [round(w['x'], 1), round(w['z'], 1)]
        check('walked toward the blight until a deer noticed her', noticed is not None, json.dumps(noticed) + ' at ' + str(res['walked_to']))
        i = noticed['i'] if noticed else 0
        pg.evaluate(SIDE, i); shot(pg, 'cure-1-notice', 2)
        # let it come and lunge (she stands still)
        lunged = None; hurt = None
        for k in range(80):
            step(pg, 2, 1 / 20, draw=False)
            c = pg.evaluate(DEER)[i]; w = pg.evaluate(WITCH)
            if c['state'] == 'windup' and lunged is None:
                lunged = c; pg.evaluate(SIDE, i); shot(pg, 'cure-2-lunge', 1)
            if w['light'] < 100 and hurt is None:
                hurt = w; pg.evaluate(SIDE, i); shot(pg, 'cure-3-hurt-bar', 1); break
        check('the deer lunged', lunged is not None, json.dumps(lunged))
        check('a lunge landed: her light fell', hurt is not None, hurt and round(hurt['light'], 1))
        res['light_after_lunge'] = hurt and round(hurt['light'], 1)
        # the Blade, when it is close: it flinches and is pushed back
        c = pg.evaluate(DEER)[i]
        before = c
        pg.evaluate("() => __M().blade(__M().player)"); step(pg, 2, 1 / 30, draw=False)
        pg.evaluate(SIDE, i); shot(pg, 'cure-4-blade', 1)
        after = pg.evaluate(DEER)[i]
        res['blade'] = {'before': before, 'after': after}
        check('Blade: the deer was struck (curse down, flinch or pushed)', after['curse'] < before['curse'] or after['d'] > before['d'], '%s -> %s, %s m -> %s m' % (before['curse'], after['curse'], before['d'], after['d']))
        # Cure until it is itself again
        first = True; casts0 = pg.evaluate(WITCH)['casts']; minlight = 100
        for k in range(60):
            pg.evaluate("(i) => { const M = __M(); M.cast(M.player, M.beasts.list[i].cursed ? M.beasts.list[i] : null); }", i)
            step(pg, 1, 1 / 30, draw=first)
            if first:
                pg.evaluate(SIDE, i); shot(pg, 'cure-5-cast', 2); first = False
            step(pg, 4, 1 / 30, draw=False)
            c = pg.evaluate(DEER)[i]; w = pg.evaluate(WITCH); minlight = min(minlight, w['light'])
            if not c['cursed']: break
        w = pg.evaluate(WITCH)
        res['cure'] = {'player_casts': w['casts'] - casts0, 'all_casts_incl_ally': w['casts'], 'strikes': w['strikes'], 'min_light': round(minlight, 1), 'freed': w['freed']}
        check('cured: the deer is itself again', not c['cursed'], json.dumps(res['cure']))
        step(pg, 25, 1 / 30, draw=False); pg.evaluate(SIDE, i); shot(pg, 'cure-6-calmed', 2)
        c = pg.evaluate(DEER)[i]; res['calmed_move'] = c['move']
        step(pg, 85, 1 / 30, draw=False); pg.evaluate(SIDE, i); shot(pg, 'cure-7-thanks', 2)
        c = pg.evaluate(DEER)[i]; res['thanks_move'] = c['move']
        step(pg, 100, 1 / 30, draw=False); c = pg.evaluate(DEER)[i]; res['later_move'] = c['move']
        check('calmed -> thank-you -> back to the wild played', res['calmed_move'] == 'calmed' and res['thanks_move'] == 'thanks' and res['later_move'] in ('wild', 'walk', 'run'), '%s, %s, %s' % (res['calmed_move'], res['thanks_move'], res['later_move']))
        res['deer_end'] = pg.evaluate(DEER)
    elif PART in ('win', 'flee', 'lose'):
        q = '&witches=light' if os.environ.get('LIGHT') else ''
        pg = open_meadow(b, 'phone', (412, 880), q, touch=True)
        x, z, yaw = (150, -40, 1.5708) if PART != 'lose' else (330, -40, 1.5708)
        park(pg, x, z, yaw, 0.2); step(pg, 3)
        tag = PART
        shot(pg, 'enc-%s-0-before' % tag, 2)
        # the transition, held halfway for a still (the same picture the screen shows 0.26 s in)
        pg.evaluate("() => { const v = document.getElementById('iris'); v.classList.remove('gone'); v.style.transition = 'none'; v.style.setProperty('--iris', '62%'); }")
        pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(SHOTS, 'enc-%s-1-iris.jpg' % tag), type='jpeg', quality=88)
        pg.evaluate("() => { const v = document.getElementById('iris'); v.classList.add('gone'); v.style.transition = ''; v.style.removeProperty('--iris'); }")
        before = pg.evaluate(WITCH); res['before'] = before
        mem0 = pg.evaluate("() => performance.memory ? performance.memory.usedJSHeapSize : null")
        # the world's own loop runs from here (as on a phone); count what it draws
        pg.evaluate("() => { __M().loop(); }"); pg.wait_for_timeout(2500)
        d0 = pg.evaluate("() => __M().S.drawn")
        fight = {'win': 'pair', 'flee': 'pair', 'lose': 'tough'}[PART]
        pg.evaluate("(f) => window.MEADOW.encounter(f)", fight)
        log('encounter started: ' + fight)
        pg.wait_for_function("() => !!document.getElementById('arena')", timeout=30000)
        fr = None
        for k in range(200):
            for f in pg.frames:
                if f != pg.main_frame and 'srcdoc' in f.url: fr = f
            if fr: break
            pg.wait_for_timeout(200)
        fr.wait_for_function('!!window.__arena', timeout=120000)
        log('arena page up in its frame')
        script = re.search(r'SCRIPT = r"""(.*?)"""', open(ARENA_TEST).read(), re.S).group(1)
        fr.evaluate(script)
        pg.wait_for_function("() => window.MEADOW.E.ready", timeout=60000)
        fr.wait_for_function('!!window.__battle && !!window.__battle.engine', timeout=110000, polling=300)
        log('fight built')
        res['arena_weight'] = fr.evaluate("() => window.ARENA_WEIGHT")
        fr.evaluate("() => window.__fastKore()")
        if PART == 'win':
            fr.evaluate("() => { const B = window.__battle, E = B.engine; for (const f of E.foes) B.charge(f.key, { hp: 1 }); B.auto = window.BattleSim.POLICIES.expert; }")
        elif PART == 'flee':
            fr.evaluate("() => { const B = window.__battle; B.auto = (E, s) => (s.options.find((x) => x.id === 'flee' && x.ok) ? ['flee'] : [s.unit.id === 'io' ? 'defend' : 'rebuke', E.living('foe')[0].key]); }")
        else:
            fr.evaluate("() => { const B = window.__battle; B.charge('io', { hp: 1 }); B.charge('jester', { hp: 1 }); B.auto = (E, s) => [s.unit.id === 'io' ? 'defend' : 'rebuke', E.living('foe')[0].key]; }")
        fr.evaluate("() => { window.__battle.turbo = 60; }")
        pg.wait_for_function("() => document.getElementById('arena').classList.contains('on')", timeout=60000)
        res['shown_after_ms'] = pg.evaluate("() => Math.round(window.MEADOW.E.shownAfter)")
        try: fr.wait_for_function("() => window.__battle && window.__battle.state === 'battle'", timeout=8000, polling=300)
        except Exception: pass
        pg.wait_for_timeout(600)
        pg.screenshot(path=os.path.join(SHOTS, 'enc-%s-2-arena.jpg' % tag), type='jpeg', quality=88); log('picture arena open')
        mem1 = pg.evaluate("() => performance.memory ? performance.memory.usedJSHeapSize : null")
        d1 = pg.evaluate("() => __M().S.drawn")
        # the fight's own clock is stepped by hand (its test hook, step: 0.05 s at a time, only the last one drawn), as the
        # arena's camera checks do: this machine draws about one frame a second
        # TEST ONLY: while the clock is stepped by hand the fight's own drawing loop is held (its requestAnimationFrame
        # callbacks are kept and given back after), so each step costs only the thinking, not a full drawing at 1 frame a second
        fr.evaluate("() => { const W = window; W.__raf0 = W.requestAnimationFrame; W.__rafQ = []; W.requestAnimationFrame = (cb) => { W.__rafQ.push(cb); return 0; }; }")
        for k in range(60):
            st = fr.evaluate("async () => { const B = window.__battle; if (!B) return 'gone'; if (B.state !== 'over' || document.getElementById('end').hidden) { const t0 = performance.now(); await B.step(0.05, 40, true); window.__stepMs = performance.now() - t0; } return B.state + (document.getElementById('end').hidden ? '' : '+card'); }")
            log('  fight clock %s  %s ms for 40 steps' % (st, fr.evaluate('() => Math.round(window.__stepMs)')))
            if st == 'over+card': break
        log('fight over: ' + st)
        fr.evaluate("() => { const W = window; W.requestAnimationFrame = W.__raf0; const q = W.__rafQ.splice(0); for (const cb of q) W.requestAnimationFrame(cb); }")
        fr.evaluate("() => { window.__battle.turbo = 1; }")
        fr.wait_for_function("() => window.__battle && window.__battle.state === 'over' && !document.getElementById('end').hidden", timeout=30000, polling=500)
        pg.wait_for_timeout(800)
        pg.screenshot(path=os.path.join(SHOTS, 'enc-%s-3-endcard.jpg' % tag), type='jpeg', quality=88); log('picture end card')
        outcome = fr.evaluate("() => window.__battle.result.outcome")
        d2 = pg.evaluate("() => __M().S.drawn")
        res['world_frames_drawn_while_arena_open'] = d2 - d0 - 0
        fr.evaluate("() => window.__battle.again()")
        pg.wait_for_function("() => !window.MEADOW.E.open", timeout=30000)
        pg.wait_for_timeout(1500)
        after = pg.evaluate("() => { const E = window.MEADOW.E; return { after: E.after, before: E.before, result: E.result, log: E.log, calm: E.calm, frameHidden: E.frame.classList.contains('gone') }; }")
        idle = fr.evaluate("() => ({ canvases: document.querySelectorAll('canvas').length, battle: !!document.querySelector('.coven-battle') })")
        pg.wait_for_timeout(2500)
        d3 = pg.evaluate("() => __M().S.drawn")
        mem2 = pg.evaluate("() => performance.memory ? performance.memory.usedJSHeapSize : null")
        pg.screenshot(path=os.path.join(SHOTS, 'enc-%s-4-back.jpg' % tag), type='jpeg', quality=88); log('picture back in the world')
        w = pg.evaluate(WITCH)
        res.update({'outcome': outcome, 'result': after['result'], 'after': w, 'enc': after, 'arena_idle_after': idle,
                    'drawn': {'before_open_2_5s': d0, 'while_open': d2 - d0, 'after_close_2_5s': d3 - d2},
                    'js_heap_mb': [round(m / 1e6, 1) if m else None for m in (mem0, mem1, mem2)]})
        want = {'win': 'won', 'flee': 'fled', 'lose': 'lost'}[PART]
        check('the arena told the meadow: %s' % after['result'], after['result'] == want, outcome)
        check('the world drew nothing while the arena was open', d2 - d0 <= 1, 'frames drawn while open: %d (1 may be the frame in flight)' % (d2 - d0))
        check('the world draws again after', d3 - d2 >= 1, d3 - d2)
        check('the arena stopped drawing after (no 3D canvas left in its frame)', idle['canvases'] == 0 and not idle['battle'], json.dumps(idle))
        if PART == 'lose':
            check('lost: woke at the nearest altar, light full', w['light'] == 100 and abs(w['x'] - before['x']) + abs(w['z'] - before['z']) > 5, 'from %.1f, %.1f to %.1f, %.1f' % (before['x'], before['z'], w['x'], w['z']))
        else:
            moved = abs(w['x'] - before['x']) + abs(w['z'] - before['z']) + abs(w['y'] - before['y'])
            check('back at the same spot', moved < 0.05, 'before %.2f, %.2f, %.2f; after %.2f, %.2f, %.2f' % (before['x'], before['y'], before['z'], w['x'], w['y'], w['z']))
    elif PART == 'phone':
        for name, size in (('upright', (412, 880)), ('sideways', (880, 412))):
            pg = open_meadow(b, 'phone', size, touch=True)
            park(pg, 205, -100, 1.5708, 0.2); pg.evaluate("() => { __M().player.light = 72; }")
            step(pg, 4, 1 / 30); pg.evaluate(LOOK_AT, 0); shot(pg, 'phone-%s' % name, 4)
            res[name] = pg.evaluate("""() => { const r = (id) => { const e = document.getElementById(id), b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), shown: !!(e.offsetParent || e.getClientRects().length), dim: e.classList.contains('idle') }; };
              return { size: [innerWidth, innerHeight], cure: r('bCure'), blade: r('bBlade'), jump: r('bJump'), dash: r('bDash'), bar: r('light') }; }""")
            R = res[name]; W, H = R['size']
            inmid = any(abs(R[k]['x'] + R[k]['w'] / 2 - W / 2) < W * 0.2 and abs(R[k]['y'] + R[k]['h'] / 2 - H / 2) < H * 0.2 for k in ('cure', 'blade', 'jump', 'dash'))
            check('%s: the four buttons are clear of the middle of the screen' % name, not inmid, json.dumps({k: R[k] for k in ('cure', 'blade', 'jump', 'dash')}))
            check('%s: the bar shows (animal near, light 72)' % name, R['bar']['shown'], json.dumps(R['bar']))
            pg.context.close()
    elif PART == 'odds':
        # the random encounter's own rule, walked by hand (W held, not drawn): the fight is not opened here (the meadow's
        # onStagedFight is replaced by a counter that resumes at once), so many can be counted. 1. with the meadow's own
        # numbers, from the camp east toward the blight; 2. with the chance made 20 times higher, to see where they can
        # and cannot happen (never in the camp's circle, near an altar, or in the air)
        pg = open_meadow(b, 'phone', (640, 400))
        pg.evaluate("""() => { const M = __M(); window.__encs = []; M.S.noAllyHelp = true;
          window.MEADOW.onStagedFight = (info) => { const p = M.player.pos; window.__encs.push({ fight: info.fight, x: Math.round(p.x), z: Math.round(p.z), ground: M.player.ground, wild: M.wildAt(p), walked: Math.round(M.E.walked) }); M.E.open = false; M.E.calm = M.ENC.calm; window.MEADOW.resume(); };
          for (const c of M.beasts.list) c.cursed = false; }""")      # the deer are calmed first, so they never chase (a chase holds encounters back)
        park(pg, 0, 6, 1.5708)
        pg.evaluate("() => { __M().input.keys.KeyW = true; }")
        for k in range(14): step(pg, 40, 1 / 20, draw=False)
        r1 = pg.evaluate("() => ({ encs: window.__encs.slice(), walked: __M().E.walked, at: [__M().player.pos.x, __M().player.pos.z] })"); log('own numbers: ' + json.dumps(r1))
        res['own_numbers'] = r1
        park(pg, -30, 20, 1.5708); pg.evaluate("() => { const M = __M(); window.__encs = []; M.E.calm = 0; M.E.walked = 0; M.ENC.perM = M.ENC.perM.map(x => x * 20); M.input.keys.KeyW = true; }")
        jumps = 0
        for k in range(16):
            if k % 4 == 2: pg.evaluate("() => { __M().input.jump = true; }")
            if k % 4 == 3: pg.evaluate("() => { __M().input.jump = false; }")
            step(pg, 25, 1 / 20, draw=False)
        r2 = pg.evaluate("() => ({ encs: window.__encs.slice(), walked: __M().E.walked, at: [__M().player.pos.x, __M().player.pos.z] })"); log('chance x20: ' + json.dumps(r2))
        res['x20'] = r2
        bad = [e for e in r2['encs'] if not e['ground'] or not e['wild'] or abs(e['x']) ** 2 + abs(e['z']) ** 2 < 50 ** 2]
        check('x20: encounters happened while walking', len(r2['encs']) > 0, len(r2['encs']))
        check('x20: none in the camp circle, near an altar or in the air', not bad, json.dumps(bad))
        pg.evaluate("() => { __M().input.keys = {}; }")
    elif PART == 'tris':
        out = {}
        for pr in ('phone', 'laptop'):
            pg = open_meadow(b, pr, (640, 400))
            M = """() => { const M = __M(), r = M.renderer.info.render; return { tris: r.triangles, deer_awake: M.beasts ? M.beasts.activeCount : 0, deer_tris: M.beasts ? M.beasts.list.filter(c => c.active && c.root).reduce((s, c) => { let t = 0; c.root.traverse(o => { if (o.isMesh && o.visible && o.geometry) t += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return s + t; }, 0) : 0 }; }"""
            row = {}
            park(pg, 0, 6, 3.14159); step(pg, 4); row['start'] = pg.evaluate(M)
            park(pg, 190, 130, 4.71239); step(pg, 4); row['step1_heaviest'] = pg.evaluate(M)
            best = None
            for (x, z, yaw) in ((186, -96, 1.5708), (200, 0, 1.5708), (240, -60, 0.0), (240, -60, 3.14159), (250, -110, 1.5708), (300, 10, 3.14159)):
                park(pg, x, z, yaw); step(pg, 4); r = pg.evaluate(M); r['at'] = [x, z, yaw]
                if not best or r['tris'] > best['tris']: best = r
            row['heaviest_by_the_deer'] = best
            row['errors'] = len(errors)
            out[pr] = row; log(pr + ' ' + json.dumps(row))
            pg.context.close()
        res['tris'] = out
    b.close()
res.update({'checks': checks, 'errors': errors, 'seconds': round(time.time() - t0)})
json.dump(res, open(os.path.join(HERE, 'joined-%s.json' % PART), 'w'), indent=1)
log('errors: %d %s' % (len(errors), errors[:4]))
log('done: %d of %d checks ok' % (sum(c['ok'] for c in checks), len(checks)))
