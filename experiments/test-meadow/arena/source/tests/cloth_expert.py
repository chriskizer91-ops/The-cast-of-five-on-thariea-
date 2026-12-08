#!/usr/bin/env python3
"""cloth_expert.py: Experiment (cloth, Dec 8): one fight played to its end by Coven's expert player with the fight's clock
stepped by hand (nothing drawn), so it finishes on a machine that draws one frame a second.
    python3 -I cloth_expert.py <arena.html> <pair|mixed|tough> [query]"""
import os, sys, json, time
from playwright.sync_api import sync_playwright
page_file = os.path.abspath(sys.argv[1]); FIGHT = sys.argv[2]; Q = sys.argv[3] if len(sys.argv) > 3 else ''
FLAGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required']
HOLD = """(() => { const raf = window.requestAnimationFrame.bind(window); window.__q = []; window.__hold = false;
  window.requestAnimationFrame = (f) => (window.__hold ? (window.__q.push(f), 0) : raf(f)); })()"""
errors = []; t0 = time.time(); s = None
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=FLAGS)
    pg = b.new_page(viewport={'width': 640, 'height': 360})
    pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e))); pg.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
    pg.add_init_script(HOLD)
    pg.goto('file://' + page_file + Q, wait_until='load', timeout=120000); pg.wait_for_function('!!window.__arena', timeout=60000)
    pg.evaluate("(f) => { window.__battle = null; window.__arena.start(f, { auto: 'expert' }); }", FIGHT)
    pg.wait_for_function('!!window.__battle', timeout=120000); pg.evaluate("() => { window.__hold = true; window.__battle.turbo = 0; }")
    while time.time() - t0 < 150:
        s = pg.evaluate("async () => { const B = window.__battle; if (!B) return null; await B.step(0.05, 60, false); return { t: +B.t.toFixed(1), state: B.state, outcome: B.result && B.result.outcome, heroes: B.engine.heroes.map((h) => h.id + ' ' + h.hp + '/' + h.maxHp), foes: B.engine.foes.map((f) => f.id + ' ' + f.hp + '/' + f.maxHp), tris: B.drawn.triangles }; }")
        if not s or s['state'] == 'over': break
    b.close()
print(json.dumps({'fight': FIGHT, 'query': Q, 'last': s, 'errors': errors[:8], 'n_errors': len(errors), 'secs': round(time.time() - t0)}))
