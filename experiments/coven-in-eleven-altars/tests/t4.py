# the same view in each setting: frames a second here (software drawing, so only the comparison counts) and triangles drawn a frame
import sys, time, json
from playwright.sync_api import sync_playwright
base = 'file:///home/claude/exp/out/altars-x-coven.html'
out = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for mode in ['ea', 'lightest', 'light', 'mixed', 'full']:
        pg = b.new_page(viewport={'width': 640, 'height': 400}); pg.set_default_timeout(400000)
        pg.goto(f'{base}?detail={mode}#auto-laptop'); pg.wait_for_function('window.__G && window.__G().S.started', timeout=500000)
        pg.evaluate("document.querySelector('#hud').style.display='none'")
        time.sleep(15)
        r = pg.evaluate("""() => new Promise(res => { const g = __G(), R = g.renderer; let n = 0, tri = 0; const t0 = performance.now();
          const f = () => { n++; tri = Math.max(tri, R.info.render.triangles); if (performance.now() - t0 < 20000) requestAnimationFrame(f);
            else res({ fps: +(n * 1000 / (performance.now() - t0)).toFixed(2), drawn: tri, io: g.player.m.tris || 0, kore: g.ally.m.tris || 0 }); };
          requestAnimationFrame(f); })""")
        r['mode'] = mode; out.append(r); print(json.dumps(r), flush=True); pg.close()
    b.close()
print('ALL', json.dumps(out))
