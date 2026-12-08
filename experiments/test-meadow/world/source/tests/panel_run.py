"""panel_run.py: "Run the test" from start to end in the real page loop (phone size, Phone setting), tapped on the panel.
This machine draws about one frame a second, so the test's waits are shortened (__PANEL.speed) and each step still waits
for at least one frame to settle and two frames to measure: the numbers are this machine's and coarse. Checks that the
scene comes back as it was (triangles, where the witches stand), takes pictures while it runs and of the results.
Writes panel-run.json beside this file."""
import sys, json, time
sys.path.insert(0, '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/tests')
from drive import Meadow
OUT = '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/screenshots/panel/'
SPEED = float(sys.argv[1]) if len(sys.argv) > 1 else 0.12
STATE = '''() => { const M = __M(); return { tris: M.renderer.info.render.triangles, calls: M.renderer.info.render.calls,
  io: M.player.pos.toArray().map(v => Math.round(v * 100) / 100), kore: M.ally.pos.toArray().map(v => Math.round(v * 100) / 100), yaw: Math.round(M.player.yaw * 1000) / 1000,
  camYaw: Math.round(M.S.camYaw * 1000) / 1000, sw: JSON.stringify(__PANEL.sw), hold: !!M.S.hold, busy: !!M.S.panelBusy, glide: !!M.S.panelGlide, level: M.player.m.level, pr: M.renderer.getPixelRatio(), sky: M.world.sky.material === M.world.skyMat }; }'''
res = {'speed': SPEED}
with Meadow('phone', (412, 880), '', touch=True, mobile=True) as m:
    m.park(-60, 70, 0.3, 0.15); m.step(4)
    m.js('() => { __M().S.snap = false; __M().loop(); }')          # the page's own loop, as on the phone
    time.sleep(4)
    m.js('() => { __M().S.hold = true; }'); time.sleep(3); m.js('() => { __M().S.hold = false; }')      # nobody touches anything; let a frame or two pass
    res['before'] = m.js(STATE); print('before', res['before'], flush=True)
    m.pg.tap('#stats'); time.sleep(2.5)
    m.js(f'() => {{ __PANEL.speed = {SPEED}; }}')
    m.pg.tap('#tpGo'); t0 = time.time()
    shots = {'Standing: Trees off': 'run-standing.jpg', 'Lifting': 'run-lifting.jpg', 'Gliding: as it is': 'run-gliding.jpg', 'Gliding: Witches at the light': 'run-gliding-light.jpg'}
    seen = set()
    while True:
        time.sleep(0.7)
        st = m.js('() => ({ busy: __PANEL.busy, what: (document.querySelector("#tpRunWhat") || {}).textContent, left: (document.querySelector("#tpRunLeft") || {}).textContent })')
        for k, f in shots.items():
            if f not in seen and st['what'] and st['what'].startswith(k):
                time.sleep(1.2); m.pg.screenshot(path=OUT + f, type='jpeg', quality=85); seen.add(f); print(round(time.time() - t0), st, flush=True)
        if not st['busy'] or time.time() - t0 > 400: break
    res['seconds'] = round(time.time() - t0, 1)
    time.sleep(2.5)
    m.pg.screenshot(path=OUT + 'run-results.jpg', type='jpeg', quality=88)
    res['after'] = m.js(STATE); print('after', res['after'], flush=True)
    res['text'] = m.js('() => __PANEL.results && __PANEL.results.text'); print(res['text'])
    # the results box, scrolled into view, and the copy button
    m.js('() => { const b = document.querySelector("#tpRes"); b.scrollIntoView(); }'); time.sleep(1.5)
    m.pg.screenshot(path=OUT + 'run-results-2.jpg', type='jpeg', quality=88)
    m.js('() => { document.querySelector("#tpText").scrollIntoView(); }'); time.sleep(1.5)
    m.pg.tap('#tpCopy'); time.sleep(1.2)
    res['copy_toast'] = m.js('() => document.querySelector("#toast").textContent'); print('copy:', res['copy_toast'])
    m.pg.screenshot(path=OUT + 'run-results-3.jpg', type='jpeg', quality=88)
    res['errors'] = m.errors[:10]; print('errors', m.errors[:5])
json.dump(res, open('/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/tests/panel-run.json', 'w'), indent=1)
