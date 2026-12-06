# every spell, both witches: does it play, does it finish, any errors (small window, lightest models: the spells are the same at every weight)
import sys, time, json
from playwright.sync_api import sync_playwright
url = sys.argv[1]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 400, 'height': 260}); pg.set_default_timeout(400000)
    logs = []
    pg.on('pageerror', lambda e: logs.append('PAGEERR: ' + str(e)[:300]))
    pg.on('console', lambda m: logs.append('ERR: ' + m.text[:200]) if m.type == 'error' else None)
    pg.goto(url); pg.wait_for_function('window.__G && window.__G().S.started', timeout=500000)
    pg.evaluate("__G().S.dtMax=0.5; document.querySelector('#hud').style.display='none';")
    res = []
    for kind in ['io', 'kore']:
        if kind == 'kore': pg.evaluate('__G().swap()'); time.sleep(3)
        n = pg.evaluate(f"window.COVEN.spells['{kind}'].length")
        for i in range(n):
            nerr = len(logs)
            pg.evaluate(f"window.COVEN.select({i})")
            name = pg.evaluate(f"window.COVEN.spells['{kind}'][{i}].name")
            pg.evaluate("window.COVEN.cast(__G().player, 'cast')")
            time.sleep(0.5)
            started = pg.evaluate("__G().player.m.coven.busy || __G().player.m.coven.progress >= 0")
            t0 = time.time(); seen = 0
            while time.time() - t0 < 300:
                pr = pg.evaluate("__G().player.m.coven.progress"); seen = max(seen, pr)
                if not pg.evaluate("__G().player.m.coven.busy"): break
                time.sleep(0.5)
            r = dict(who=kind, n=i + 1, spell=name, played=bool(started), reached=round(seen, 2), errors=logs[nerr:])
            res.append(r); print(json.dumps(r), flush=True)
    print('ALL', json.dumps(res))
    b.close()
