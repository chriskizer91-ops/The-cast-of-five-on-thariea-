# smoke.py: one fight played by Coven's expert player, sped up, to its end card. python3 -I smoke.py <arena.html> <fight>
import sys, time, os
from playwright.sync_api import sync_playwright
page_file, fight = os.path.abspath(sys.argv[1]), sys.argv[2]
FLAGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required']
errs = []; t0 = time.time()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=FLAGS)
    pg = b.new_page(viewport={'width': 640, 'height': 360})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
    pg.goto('file://' + page_file, wait_until='load', timeout=180000)
    pg.wait_for_function('!!window.__arena', timeout=60000)
    pg.evaluate("() => { try { localStorage.setItem('envoi.sharp', '0.5'); } catch (e) {} }")
    pg.evaluate("(f) => { window.__arena.start(f, { auto: 'expert' }); }", fight)
    pg.wait_for_function('!!window.__battle', timeout=300000)
    print('battle made after %.0fs' % (time.time() - t0), flush=True)
    pg.evaluate("() => { window.__battle.turbo = 30; }")
    pg.wait_for_function("window.__battle && window.__battle.state === 'over' && !document.getElementById('end').hidden", timeout=1200000, polling=1000)
    r = pg.evaluate("() => { const B = window.__battle; return { outcome: B.result.outcome, t: Math.round(B.t), heroes: B.engine.heroes.map((h) => h.id + ' ' + h.hp + '/' + h.maxHp), foes: B.engine.foes.map((f) => f.id + ' ' + f.maxHp), tris: window.ARENA_TRIS } }")
    print(r, '%.0fs' % (time.time() - t0), flush=True)
    pg.screenshot(path='/home/claude/work/arena/smoke-end.png')
    pg.evaluate("() => window.__battle.again()")
    pg.wait_for_function("window.__arena.state === 'over'", timeout=30000)
    print('last', pg.evaluate("() => window.__arena.last"), 'battle gone:', pg.evaluate("() => !window.__battle && !document.querySelector('.coven-battle')"))
    b.close()
print('errors', len(errs)); [print(' ', e[:300]) for e in errs[:10]]
