"""veil_pics.py <old|new>: close pictures of Kore's face at the worst moments, at slow frames (one step = 1/10 s)."""
import sys, json, time
from playwright.sync_api import sync_playwright
mode = sys.argv[1]
OUT = '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/screenshots/veil/'
MOMENTS = [('dash', 14, 'mid-dash', 0.05), ('sharp-turn', 11, 'sharp-turn', 0.1), ('jump-land', 14, 'landing', 0.1), ('spin (her twirl)', 12, 'spin', 0.1), ('strike (Gilded Rebuke)', 20, 'strike', 0.1), ('run-stop', 13, 'sudden-stop', 0.1)]
if len(sys.argv) > 2: MOMENTS = [m for m in MOMENTS if m[2] in sys.argv[2].split(',')]
t0 = time.time(); res = {}
try: res = json.load(open(f'/home/claude/work/meadow/glide/lab/veil-pics-{mode}.json'))
except Exception: pass
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'])
    pg = b.new_context(viewport={'width': 400, 'height': 400}).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file:///home/claude/work/meadow/glide/lab/lab.html?who=both' + ('&veil=old' if mode == 'old' else ''), timeout=300000)
    pg.wait_for_function('window.__ready === true', timeout=300000, polling=500)
    for scene, frame, tag, dt in MOMENTS:
        r = pg.evaluate('([n, f, dt]) => LAB.veilRun(n, dt, f)', [scene, frame, dt]); r['dt'] = dt; res[tag] = r
        for ang, vn in ((0, 'front'), (40, '34')):
            pg.evaluate('(a) => LAB.faceView(a)', ang); pg.screenshot(path=OUT + f'{tag}-{mode}-{vn}.jpg', type='jpeg', quality=90)
        print(tag, r, flush=True); json.dump(res, open(f'/home/claude/work/meadow/glide/lab/veil-pics-{mode}.json', 'w'), indent=1)
    print('errors', errs[:3]); b.close()
print('took', round(time.time() - t0, 1))
