import sys, time, json
from playwright.sync_api import sync_playwright
url = sys.argv[1]; out = sys.argv[2]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    logs = []
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text[:300]) if m.type in ('error', 'warning') and 'GPU stall' not in m.text else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERR: ' + str(e)[:400]))
    pg.goto(url)
    t0 = time.time()
    try:
        pg.wait_for_function('window.__G && window.__G().S.started', timeout=500000); print('load s', round(time.time() - t0, 1), flush=True)
    except Exception as e:
        print('NOT STARTED', e); pg.screenshot(path=out + '/fail.png'); print('\n'.join(logs[:30])); b.close(); sys.exit()
    time.sleep(8)
    info = pg.evaluate('''(()=>{const g=__G(); const r={}; for (const w of [g.player,g.ally]) { r[w.kind]={tris:w.m.tris, weight:w.m.weight, ms:w.m.ms}; } r.fps=window.COVEN&&window.COVEN.fps; return r;})()''')
    print(json.dumps(info), flush=True)
    pg.screenshot(path=out + '/start.png', timeout=300000)
    print('errors:', '\n'.join(logs[:20]))
    b.close()
