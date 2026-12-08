#!/usr/bin/env python3
"""cloth_fight.py: Experiment (cloth, Dec 8): what a frame of a FIGHT costs to think (nothing drawn), and Kore's cloth's
share, with the new cloth and with the old one.   python3 -I cloth_fight.py <arena.html> <new|old> [out.json]
The Rotwarden fight; Io attacks and Kore plays Gilded Rebuke, her taunts and Curtain Call in turn. The fight's clock is
stepped by hand (window.__battle.step), taking turns between frames of 1/60, 1/30, 1/15 and 1/10 s so that each frame
length sees the same mix of waiting and moves. The cloth's time comes from the stopwatch her model keeps when a test
asks for it (window.__KC). This machine's milliseconds."""
import os, sys, json, time
from playwright.sync_api import sync_playwright
page_file = os.path.abspath(sys.argv[1]); KIND = sys.argv[2]; OUTF = sys.argv[3] if len(sys.argv) > 3 else None
HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = open(os.path.join(HERE, 'arena_test.py')).read().split('SCRIPT = r"""')[1].split('"""')[0]
FLAGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl']
HOLD = """(() => { const raf = window.requestAnimationFrame.bind(window); window.__q = []; window.__hold = false; window.__KC = { ms: 0, n: 0 };
  window.requestAnimationFrame = (f) => (window.__hold ? (window.__q.push(f), 0) : raf(f)); })()"""
ROUND = """async (rounds) => { const B = window.__battle, KC = window.__KC, out = {}; if (!B) return null;
  for (let r = 0; r < rounds; r++) for (const [nm, dt] of [['60', 1 / 60], ['30', 1 / 30], ['15', 1 / 15], ['10', 1 / 10]]) {
    const o = out[nm] || (out[nm] = { ms: 0, cloth: 0, n: 0, calls: 0 }); for (let i = 0; i < 3; i++) { const c0 = KC.ms, k0 = KC.n, t0 = performance.now(); await B.step(dt, 1, false); o.ms += performance.now() - t0; o.cloth += KC.ms - c0; o.calls += KC.n - k0; o.n++; } }
  return { out, t: +B.t.toFixed(1), state: B.state, id: B.beat.id, on: B.beat.on }; }"""
errors = []; t0 = time.time(); tot = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=FLAGS)
    pg = b.new_context(viewport={'width': 412, 'height': 892}, has_touch=True, is_mobile=True, device_scale_factor=1).new_page()
    pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e))); pg.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
    pg.add_init_script(HOLD)
    pg.goto('file://' + page_file + ('?korecloth=old' if KIND == 'old' else ''), wait_until='load', timeout=120000); pg.wait_for_function('!!window.__arena', timeout=60000)
    pg.evaluate("(s) => { try { localStorage.setItem('envoi.sharp', s); localStorage.setItem('mfw.flipbook', '0'); } catch (e) {} }", '0.75'); pg.evaluate(SCRIPT)
    plan = {'io': ['attack', 'flame', 'attack'], 'jester': ['rebuke', 'jab', 'curtain'], 'keepFoe': True, 'holdFirst': False, 'strict': False}
    pg.evaluate("([f, p]) => { window.__battle = null; window.__held = false; window.__arena.start(f, { auto: window.__plan(p) }); }", ['tough', plan])
    pg.wait_for_function('!!window.__battle', timeout=120000); pg.evaluate("() => { window.__hold = true; window.__battle.turbo = 0; }")
    kind = pg.evaluate("() => { const B = window.__battle; try { for (const h of B.heroes || []) if (h.m && h.m.raw && h.m.raw.clothKind) return h.m.raw.clothKind; } catch (e) {} return '?'; }")
    seen = []
    while time.time() - t0 < 120:
        s = pg.evaluate(ROUND, 4)
        if not s: break
        for k, v in s['out'].items():
            o = tot.setdefault(k, {'ms': 0, 'cloth': 0, 'n': 0, 'calls': 0})
            for q in o: o[q] += v[q]
        if s['on'] and s['id'] not in seen: seen.append(s['id'])
        if s['state'] == 'over' or s['t'] > 75: break
    tris = pg.evaluate("() => window.__battle ? window.__battle.drawn.triangles : 0")
    b.close()
res = {'kind_asked': KIND, 'kind_found': kind, 'moves_seen': seen, 'game_seconds': s['t'] if s else None, 'errors': errors[:8], 'tris_last_drawn': tris,
       'per_frame_ms': {k: {'thinking': round(v['ms'] / v['n'], 2), 'kore_cloth': round(v['cloth'] / v['n'], 2), 'frames': v['n']} for k, v in tot.items()}}
print(json.dumps(res, indent=1))
if OUTF: json.dump(res, open(OUTF, 'w'), indent=1)
