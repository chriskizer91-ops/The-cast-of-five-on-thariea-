import sys, time, json
from playwright.sync_api import sync_playwright
url = sys.argv[1]; out = sys.argv[2]; part = sys.argv[3] if len(sys.argv) > 3 else 'look'
HOLD = """(o)=>{ clearInterval(window._h); window._o=o;
  const f=()=>{ const g=__G(), o=window._o, p=g.player, a=g.ally; p.pos.x=o.x; p.pos.z=o.z; p.pos.y=g.world.h(p.pos.x,p.pos.z); p.yaw=o.yaw||0; p.speed=0; p.faint=0;
    a.faint=0; a.pos.x=o.x+o.ax; a.pos.z=o.z+o.az; a.pos.y=g.world.h(a.pos.x,a.pos.z); a.m.root.position.copy(a.pos); a.m.root.rotation.y=o.ayaw||0; a.m.root.visible=true;
    g.S.camYaw=o.camYaw; g.S.camPitch=o.pitch; g.S.camDist=o.dist; };
  f(); window._h=setInterval(f,4); }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 960, 'height': 600})
    pg.set_default_timeout(400000)
    logs = []
    pg.on('pageerror', lambda e: logs.append('PAGEERR: ' + str(e)[:400]))
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text[:300]) if m.type == 'error' else None)
    pg.goto(url)
    pg.wait_for_function('window.__G && window.__G().S.started', timeout=500000)
    pg.evaluate("document.querySelector('#hud').style.display='none'; const t=document.querySelector('#toast'); if(t) t.style.display='none'; __G().S.dtMax=0.25;")
    sp = pg.evaluate("(()=>{const s=__G().player.pos; return [s.x,s.z]})()")
    X, Z = sp
    if part == 'look':
        for name, o in [('both_front', dict(camYaw=3.14159, pitch=0.05, dist=3.4, ax=1.2, az=0, yaw=0.2, ayaw=-0.2)),
                        ('both_back', dict(camYaw=0, pitch=0.12, dist=3.6, ax=1.2, az=0, yaw=0, ayaw=0)),
                        ('io_close', dict(camYaw=2.7, pitch=0.02, dist=1.9, ax=3, az=3, yaw=0)),
                        ('play_camera', dict(camYaw=0, pitch=0.28, dist=6.5, ax=-1.6, az=-0.8, yaw=0, ayaw=0))]:
            o['x'] = X; o['z'] = Z; pg.evaluate(HOLD, o); time.sleep(25)
            pg.screenshot(path=f'{out}/{name}.png'); print(name, flush=True)
    else:
        kind = part   # 'io' or 'kore'
        if kind == 'kore': pg.evaluate('__G().swap()'); time.sleep(5)
        picks = json.loads(sys.argv[4])
        pg.evaluate(HOLD, dict(x=X, z=Z, camYaw=2.2, pitch=0.12, dist=5.5, ax=-4, az=-4, yaw=0, ayaw=0))
        time.sleep(10)
        for i, fr in picks:
            pg.evaluate(f"window.COVEN.select({i})")
            name = pg.evaluate(f"window.COVEN.spells['{kind}'][{i}].name")
            pg.evaluate("window.COVEN.cast(__G().player, 'cast')")
            for f in fr:
                t0 = time.time()
                while time.time() - t0 < 600:
                    pr = pg.evaluate("__G().player.m.coven.progress")
                    if pr >= f or pr < 0: break
                    time.sleep(1)
                pg.screenshot(path=f'{out}/{kind}_{i+1:02d}_{int(f*100)}.png'); print(kind, i + 1, name, f, 'progress', round(pr, 2), flush=True)
            t0 = time.time()
            while time.time() - t0 < 600 and pg.evaluate("__G().player.m.coven.busy"): time.sleep(1)
    print('errors:', logs[:10])
    b.close()
