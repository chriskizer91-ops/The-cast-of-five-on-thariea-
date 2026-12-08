"""cloth_panel.py: Experiment (cloth, Dec 8): the real page on a phone-shaped screen. (1) the panel's "Kore's cloth" switch,
New / Old / Frozen, tapped with a thumb: what Kore wears after each tap, triangles, and her cloth's thinking time;
(2) a picture of the panel with the switch, and of Kore close in the meadow with the new cloth and the old;
(3) the address switch ?korecloth=old is checked by cloth_panel.py old.  Writes cloth-panel.json (or cloth-panel-old.json)."""
import sys, json, time
sys.path.insert(0, '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/tests')
from drive import Meadow
OUT = '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/screenshots/cloth/'
HERE = '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/tests/'
old_addr = len(sys.argv) > 1 and sys.argv[1] == 'old'
STATE = '''() => { const M = __M(), P = __PANEL, k = M.player.kind === 'kore' ? M.player : M.ally; M.S.noDraw = true; for (let i = 0; i < 12; i++) M.frame(1 / 30); M.S.noDraw = false; const L = P.REC.slice(-8);
  M.frame(1 / 30); return { sw: P.sw.cloth, wears: k.m.coven.clothKind, frozen: !window.__PF.cloth, cloth_ms: Math.round(L.reduce((s, r) => s + (r.sec.cloth || 0), 0) / L.length * 100) / 100, tris: M.renderer.info.render.triangles, models: Object.keys(k.models || {}) }; }'''
res = {}
with Meadow('phone', (412, 880), '&korecloth=old' if old_addr else '', touch=True, mobile=True) as m:
    m.park(-60, 70, 0.3, 0.15); m.step(3)
    res['start'] = m.js(STATE); print('start', res['start'], flush=True)
    if not old_addr:
        m.pg.tap('#stats'); time.sleep(2)
        m.js('() => { const h = [...document.querySelectorAll("#tp h4")].find(x => x.textContent === "How they move"); const b = document.querySelector("#tpBody"); b.scrollTop = h.offsetTop - b.offsetTop - 4; }'); time.sleep(1.5)
        m.pg.screenshot(path=OUT + 'panel-cloth-switch.jpg', type='jpeg', quality=88)
        for v in ('old', 'frozen', 'on', 'frozen', 'old', 'on'):
            m.pg.tap('#tp button[data-k="cloth"][data-v="%s"]' % v); time.sleep(0.4); r = m.js(STATE); res.setdefault('taps', []).append([v, r]); print('tap', v, r, flush=True)
        m.pg.tap('#stats') if m.js('() => !!document.querySelector("#tp") && !document.querySelector("#tp").classList.contains("gone")') else None
        # Kore close, in the meadow, new then old (the same free camera)
        m.js('() => { __PANEL.show && __PANEL.show(false); }')
        for kind in ('new', 'old'):
            m.js('(k) => { const M = __M(); __PANEL.set("cloth", k === "old" ? "old" : "on"); const kw = M.player.kind === "kore" ? M.player : M.ally, p = kw.pos; M.S.noDraw = true; for (let i = 0; i < 30; i++) M.frame(1 / 30); M.S.noDraw = false; M.S.freeCam = { pos: [p.x + 2.6 * Math.sin(kw.yaw + 0.5), p.y + 1.35, p.z + 2.6 * Math.cos(kw.yaw + 0.5)], look: [p.x, p.y + 0.95, p.z] }; }', kind)
            m.step(3); m.pg.screenshot(path=OUT + 'meadow-kore-%s.jpg' % kind, type='jpeg', quality=90)
        m.js('() => { __M().S.freeCam = null; __PANEL.set("cloth", "on"); }')
    res['errors'] = m.errors[:10]; print('errors', m.errors[:5])
json.dump(res, open(HERE + ('cloth-panel-old.json' if old_addr else 'cloth-panel.json'), 'w'), indent=1)
