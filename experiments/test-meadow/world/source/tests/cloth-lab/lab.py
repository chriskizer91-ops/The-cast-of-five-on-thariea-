"""lab.py: opens the cloth lab and runs a list of steps.  python3 -I lab.py '<json ops>' [query] [w] [h]
ops: ["js", "<expr>"] prints the result; ["shot", who, view, name, dist, h, fov] saves out/<name>.jpg"""
import sys, time, json, os
from playwright.sync_api import sync_playwright
ops = json.loads(sys.argv[1]); q = sys.argv[2] if len(sys.argv) > 2 else ''
w = int(sys.argv[3]) if len(sys.argv) > 3 else 540; h = int(sys.argv[4]) if len(sys.argv) > 4 else 720
OUT = os.environ.get('LAB_OUT', '/home/claude/work/meadow/cloth/lab/out/'); os.makedirs(OUT, exist_ok=True)
t0 = time.time()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'])
    pg = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1).new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append('page error: ' + str(e)))
    pg.on('console', lambda m: errs.append('console ' + m.type + ': ' + m.text[:300]) if m.type in ('error', 'warning') else None)
    pg.goto('file:///home/claude/work/meadow/cloth/lab/lab.html' + q, timeout=300000)
    try:
        pg.wait_for_function('window.__ready === true', timeout=120000, polling=500)
    except Exception as e:
        print('NOT READY', errs[:8]); b.close(); sys.exit(1)
    print('loaded', round(time.time() - t0, 1), 's', pg.evaluate('() => LAB.mk'), flush=True)
    for op in ops:
        if op[0] == 'js':
            r = pg.evaluate(op[1]); print(json.dumps(r)[:int(os.environ.get("LAB_MAX", "3000"))], flush=True)
        elif op[0] == 'shot':
            who, view, name = op[1], op[2], op[3]; a = op[4:] + [None] * 3
            tr = pg.evaluate('([who, view, d, h, f]) => LAB.view(who, view, d || undefined, h == null ? undefined : h, f || undefined)', [who, view, a[0], a[1], a[2]])
            pg.screenshot(path=OUT + name + '.jpg', type='jpeg', quality=90); print('shot', name, 'tris', tr, flush=True)
    print('errors:', errs[:8])
    b.close()
print('done', round(time.time() - t0, 1), 's')
