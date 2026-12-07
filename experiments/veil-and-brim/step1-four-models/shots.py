# Step 1 picture: each witch alone, same camera, plain background. Reads the experiment page; changes nothing.
import sys, time, json
from playwright.sync_api import sync_playwright
url, out, mode = sys.argv[1], sys.argv[2], sys.argv[3]

SETUP = r"""() => {
  const g = __G(), sc = g.scene, R = g.renderer;
  window._show = 'io';
  const top = o => { while (o && o.parent && o.parent !== sc) o = o.parent; return o; };
  sc.onBeforeRender = () => {
    const g = __G(); const w = [g.player, g.ally].find(x => x.kind === window._show);
    const keep = top(w.m.root); const re = window._show === 'io' ? /^io/ : /^(kore|jester)/;
    for (const c of sc.children) c.visible = c.isLight || c === keep || re.test(c.name || '');
    g.camera.fov = 26; g.camera.updateProjectionMatrix();
    sc.fog = null; if (sc.background && sc.background.isColor) sc.background.set(0x2b2436); else sc.background = null;
    R.setClearColor(0x2b2436, 1);
  };
  document.querySelector('#hud').style.display = 'none'; const t = document.querySelector('#toast'); if (t) t.style.display = 'none';
  g.S.dtMax = 0.25; g.camera.fov = 26; g.camera.updateProjectionMatrix();
  const s = g.player.pos; return [s.x, s.z, sc.children.filter(c => c.isLight).length, sc.children.length];
}"""
HOLD = r"""(o) => { clearInterval(window._h); window._o = o;
  const f = () => { const g = __G(), o = window._o, p = g.player, a = g.ally;
    p.pos.x = o.x; p.pos.z = o.z; p.pos.y = g.world.h(o.x, o.z); p.yaw = o.yaw; p.speed = 0; p.faint = 0; a.faint = 0;
    const y = p.pos.y; g.S.shot = { p: [o.x + o.cx, y + o.cy, o.z + o.cz], l: [o.x, y + o.ly, o.z] };
    if (g.camera.fov !== 26) { g.camera.fov = 26; g.camera.updateProjectionMatrix(); } };
  f(); window._h = setInterval(f, 4); }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 900, 'height': 1200}); pg.set_default_timeout(600000)
    logs = []
    pg.on('pageerror', lambda e: logs.append('PAGEERR: ' + str(e)[:300]))
    pg.goto(f'{url}?detail={mode}#auto-laptop')
    pg.wait_for_function('window.__G && window.__G().S.started', timeout=600000)
    time.sleep(8)
    X, Z, nl, nc = pg.evaluate(SETUP); print(mode, 'spawn', round(X, 1), round(Z, 1), 'lights', nl, 'children', nc, flush=True)
    for kind in ['io', 'kore']:
        if pg.evaluate("__G().player.kind") != kind: pg.evaluate("__G().swap()"); time.sleep(3)
        pg.evaluate(f"window._show = '{kind}'")
        tri = pg.evaluate("__G().player.m.tris || 0")
        for name, cam in [('bodyA', dict(cx=0, cy=1.15, cz=6.4, ly=1.15)), ('bodyB', dict(cx=0, cy=1.15, cz=-6.4, ly=1.15)),
                          ('faceA', dict(cx=0.3, cy=1.56, cz=2.3, ly=1.56))]:
            pg.evaluate(HOLD, dict(x=X, z=Z, yaw=0, **cam)); time.sleep(9 if name != 'bodyA' else 16)
            pg.screenshot(path=f'{out}/{mode}-{kind}-{name}.png'); print(mode, kind, name, 'tris', tri, flush=True)
    print('errors:', logs[:6]); b.close()
