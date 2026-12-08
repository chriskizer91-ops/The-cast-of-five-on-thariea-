"""panel_shots.py: pictures of the panel for the sheet: the normal screen before and after this step (panel closed), the
panel open upright with each group of switches, and sideways. Also: the triangles after a glide and a set-back (as the
test does), then a second later, to see whether any difference is the ground's detail catching up."""
import sys, json, time
sys.path.insert(0, '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/tests')
import drive
from drive import Meadow
OUT = '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/screenshots/panel/'
res = {}
def normal(m, name):
    m.park(-60, 70, 0.3, 0.15); m.js('() => { __M().S.hold = true; }'); m.step(6)
    r = m.step(1); m.pg.screenshot(path=OUT + name, type='jpeg', quality=88); return r
# 1. the normal screen, before this step (the page as it was at 10:28) and now
drive.PAGE = '/home/claude/work/meadow/panel/test-meadow.before.html'
with Meadow('phone', (412, 880), '', touch=True, mobile=True) as m:
    res['before_page'] = normal(m, 'normal-before.jpg'); res['before_errors'] = m.errors[:5]
drive.PAGE = '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/test-meadow.html'
with Meadow('phone', (412, 880), '', touch=True, mobile=True) as m:
    res['now_page'] = normal(m, 'normal-now.jpg')
    # glide and set back, as the test does
    m.js('() => { const P = __PANEL, M = __M(); M.S.hold = false; const k = P.G.hold(); P.G.startGlide(); M.S.noDraw = true; for (let i = 0; i < 80; i++) M.frame(0.05); M.S.noDraw = false; P.G.stopGlide(k); P.G.release(k); M.S.hold = true; }')
    res['tris_after_glide'] = [m.step(1)['tris'], m.step(8)['tris'], m.step(20)['tris']]
    print(res, flush=True)
    # 2. the panel open, upright, with live numbers (the page's own loop runs a few seconds)
    m.js('() => { __M().S.snap = false; __M().loop(); }'); time.sleep(5)
    m.pg.tap('#stats'); time.sleep(4)
    m.pg.screenshot(path=OUT + 'open-upright.jpg', type='jpeg', quality=88)
    for i, g in enumerate(['The witches', 'How they move', 'The meadow', 'Air, light and screen', 'Drawing'], 1):
        m.js('(t) => { const h = [...document.querySelectorAll("#tp h4")].find(x => x.textContent === t); const b = document.querySelector("#tpBody"); b.scrollTop = h.offsetTop - b.offsetTop - 4; }', g)
        time.sleep(1.5); m.pg.screenshot(path=OUT + f'group-{i}.jpg', type='jpeg', quality=88)
    # a switch tapped with a thumb: grass off, seen behind the panel
    m.js('() => { const b = document.querySelector("#tpBody"); b.scrollTop = 0; }')
    res['errors'] = m.errors[:5]
# 3. sideways
with Meadow('phone', (880, 412), '', touch=True, mobile=True) as m:
    m.park(-60, 70, 0.3, 0.15); m.js('() => { __M().S.hold = true; }'); m.step(4)
    m.pg.screenshot(path=OUT + 'normal-sideways.jpg', type='jpeg', quality=88)
    m.js('() => { __M().S.snap = false; __M().loop(); }'); time.sleep(4)
    m.pg.tap('#stats'); time.sleep(4)
    m.pg.screenshot(path=OUT + 'open-sideways.jpg', type='jpeg', quality=88)
    m.js('() => { const h = [...document.querySelectorAll("#tp h4")].find(x => x.textContent === "How they move"); const b = document.querySelector("#tpBody"); b.scrollTop = h.offsetTop - b.offsetTop - 4; }')
    time.sleep(1.5); m.pg.screenshot(path=OUT + 'open-sideways-2.jpg', type='jpeg', quality=88)
    res['side_errors'] = m.errors[:5]
print(json.dumps(res, indent=1))
json.dump(res, open('/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/tests/panel-shots.json', 'w'), indent=1)
