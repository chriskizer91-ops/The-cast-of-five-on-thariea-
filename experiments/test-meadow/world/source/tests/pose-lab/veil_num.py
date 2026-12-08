"""veil_num.py <old|new> : coverage numbers for every scene at three frame steps. Saves glide/lab/veil-<mode>.json"""
import sys, json, time
from playwright.sync_api import sync_playwright
mode = sys.argv[1]; scenes = sys.argv[2].split('|') if len(sys.argv) > 2 else None
t0 = time.time(); out = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'])
    pg = b.new_context(viewport={'width': 400, 'height': 400}).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file:///home/claude/work/meadow/glide/lab/lab.html?who=both' + ('&veil=old' if mode == 'old' else ''), timeout=300000)
    pg.wait_for_function('window.__ready === true', timeout=300000, polling=500)
    names = scenes or pg.evaluate('() => Object.keys(LAB.SCENES)')
    print('rest', pg.evaluate('() => { LAB.koreReset(); return LAB.coverage(); }'))
    for nme in names:
        for dt in (1 / 60, 1 / 20, 1 / 10):
            if time.time() - t0 > 140: break
            r = pg.evaluate('([n, dt]) => LAB.veilRun(n, dt)', [nme, dt]); out[f'{nme}@{round(1/dt)}'] = r; print(nme, round(1 / dt), r, flush=True)
            json.dump(out, open(f'/home/claude/work/meadow/glide/lab/veil-{mode}{"-" + str(abs(hash(sys.argv[2])) % 1000) if scenes else ""}.json', 'w'), indent=1)
    print('errors', errs[:3]); b.close()
print('took', round(time.time() - t0, 1))
