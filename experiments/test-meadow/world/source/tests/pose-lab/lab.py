"""lab.py: opens the pose lab, steps it, saves views. python3 -I lab.py <tag> [who] [js-setup]"""
import sys, time, json
from playwright.sync_api import sync_playwright
tag = sys.argv[1]; who = sys.argv[2] if len(sys.argv) > 2 else 'both'; setup = sys.argv[3] if len(sys.argv) > 3 else ''
views = (sys.argv[4] if len(sys.argv) > 4 else 'behind,side,front34').split(',')
air = json.loads(sys.argv[5]) if len(sys.argv) > 5 else {'glide': True, 'speed': 9, 'vy': -2.2}
turn = float(sys.argv[6]) if len(sys.argv) > 6 else 0
OUT = '/home/claude/work/meadow/glide/lab/out/'
import os; os.makedirs(OUT, exist_ok=True)
t0 = time.time()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'])
    pg = b.new_context(viewport={'width': 640, 'height': 640}, device_scale_factor=1).new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append('page error: ' + str(e)))
    pg.on('console', lambda m: errs.append('console ' + m.type + ': ' + m.text) if m.type == 'error' else None)
    pg.goto('file:///home/claude/work/meadow/glide/lab/lab.html?who=' + who, timeout=300000)
    pg.wait_for_function('window.__ready === true', timeout=300000, polling=500)
    print('loaded', round(time.time() - t0, 1), 's')
    if setup: print('setup ->', pg.evaluate(setup))
    # stand a moment on the ground, take off, then fly
    pg.evaluate('() => { LAB.step(6, 1/30, {glide:false, speed:0, vy:0}, false); }')
    pg.evaluate('([air, turn]) => { LAB.step(75, 1/30, air, true, turn); }', [air, turn])
    print('stepped', round(time.time() - t0, 1), 's')
    for k in (['io', 'kore'] if who == 'both' else [who]):
        for v in views:
            pg.evaluate('([k, v]) => LAB.view(k, v)', [k, v])
            pg.screenshot(path=OUT + f'{tag}-{k}-{v}.jpg', type='jpeg', quality=85)
    print('errors:', errs[:6])
    b.close()
print('done', round(time.time() - t0, 1), 's')
