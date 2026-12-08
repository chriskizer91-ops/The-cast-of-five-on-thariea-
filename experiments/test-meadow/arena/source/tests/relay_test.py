#!/usr/bin/env python3
"""relay_test.py <arena.html> <step seconds: 0.05 or 0.1> [query]: does the fight ever move Kore far enough in one frame to make
her kit lay all her cloth afresh (jester_kit.js: a jump of her root over 1 m, now 3 m)? One Rotwarden fight (Gilded Rebuke,
Attack Taunt, Heal Taunt, her trance dance, Curtain Call, and the Rotwarden's blows on her), the clock stepped by hand;
her root's jump is measured every frame. Prints the biggest jump and how many frames passed 1 m and 3 m."""
import os, sys, json, time
from playwright.sync_api import sync_playwright
page_file = os.path.abspath(sys.argv[1]); DT = float(sys.argv[2]); Q = sys.argv[3] if len(sys.argv) > 3 else '?witches=light'
HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = open(os.path.join(HERE, 'arena_test.py')).read().split('SCRIPT = r"""')[1].split('"""')[0]
FLAGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl']
HOLD = "(() => { const raf = window.requestAnimationFrame.bind(window); window.__q = []; window.__hold = false; window.requestAnimationFrame = (f) => (window.__hold ? (window.__q.push(f), 0) : raf(f)); })()"
RUN = """async (dt) => { const B = window.__battle, f = B.F.jester, R = window.__R = window.__R || { frames: 0, max: 0, over1: 0, over3: 0, last: null, moves: {} };
  for (let i = 0; i < 20; i++) { await B.step(dt, 1, false, dt > 0.05); if (B.state === 'over') break; const p = f.m.root.position; if (R.last) { const d = Math.hypot(p.x - R.last[0], p.y - R.last[1], p.z - R.last[2]); R.frames++; if (d > R.max) { R.max = d; R.at = B.beat.id; } if (d > 1) R.over1++; if (d > 3) R.over3++; } R.last = [p.x, p.y, p.z]; if (B.beat.on) R.moves[B.beat.id] = 1; }
  return { over: B.state === 'over', frames: R.frames, max: +R.max.toFixed(3), at: R.at, over1: R.over1, over3: R.over3, moves: Object.keys(R.moves) }; }"""
t0 = time.time(); errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=FLAGS)
    pg = b.new_context(viewport={'width': 412, 'height': 892}).new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.add_init_script(HOLD); pg.goto('file://' + page_file + Q, wait_until='load', timeout=120000); pg.wait_for_function('!!window.__arena', timeout=60000); pg.evaluate(SCRIPT)
    plan = {'io': ['defend', 'defend', 'defend'], 'jester': ['rebuke', 'jab', 'hheal', 'doom', 'curtain'], 'keepFoe': True, 'holdFirst': True}
    pg.evaluate("([f, p]) => { window.__battle = null; window.__arena.start(f, { auto: window.__plan(p) }); }", ['tough', plan])
    pg.wait_for_function('!!window.__battle', timeout=120000); pg.evaluate("() => { window.__hold = true; window.__battle.turbo = 0; }")
    s = None
    while time.time() - t0 < 100:
        s = pg.evaluate(RUN, DT)
        if s['over']: break
    print(json.dumps({'step_s': DT, 'result': s, 'errors': errors[:3], 'secs': round(time.time() - t0)}))
    b.close()
