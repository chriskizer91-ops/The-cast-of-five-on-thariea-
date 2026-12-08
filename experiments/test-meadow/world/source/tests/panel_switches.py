"""panel_switches.py: every switch of the test panel, one at a time, at phone size on the Phone setting, in the camp
facing north: triangles and draw calls in the next drawn frame, and the thinking milliseconds (frames stepped by hand at
0.05 s, the phone's pace, without drawing), with a picture of each. Then everything put back, and the triangles compared.
Writes panel-switches.json beside this file and pictures to screenshots/panel/switch-*.jpg."""
import sys, json, time
sys.path.insert(0, '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/tests')
from drive import Meadow
OUT = '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/screenshots/panel/'
JS = '''([nDraw, nThink, dt]) => { const M = __M(), P = __PANEL;
  for (let i = 0; i < nDraw; i++) M.frame(dt);
  const tris = M.renderer.info.render.triangles, calls = M.renderer.info.render.calls;
  M.S.noDraw = true; for (let i = 0; i < nThink; i++) M.frame(dt); M.S.noDraw = false;
  const L = P.REC.slice(-nThink + 2), mean = (f) => L.reduce((a, r) => a + f(r), 0) / L.length, sec = {};
  for (const r of L) for (const k in r.sec) sec[k] = Math.round((sec[k] || 0) * 10 + r.sec[k] / L.length * 10) / 10;
  return { tris, calls, think: Math.round(mean((r) => r.th) * 10) / 10, sec, pr: M.renderer.getPixelRatio() }; }'''
LIST = [('witches', 'light'), ('witches', 'hidden'), ('other', 'hidden'), ('lamps', 'off'), ('pose', 'frozen'), ('cloth', 'frozen'), ('veil', 'off'), ('chains', 'frozen'),
        ('trees', 'off'), ('grass', 'off'), ('small', 'off'), ('stones', 'off'), ('deer', 'off'), ('water', 'off'),
        ('haze', 'off'), ('sky', 'plain'), ('fireflies', 'off'), ('sparks', 'off'), ('copy', 'skip'), ('sharp', '0.75'), ('sharp', '0.5'), ('view', 'short')]
res = {}
with Meadow('phone', (412, 880), '', touch=True, mobile=True) as m:
    res['load_s'] = round(m.load, 1)
    m.park(-60, 70, 0.3, 0.15); m.step(6)
    m.shot(OUT + 'switch-0-as-it-is.jpg', settle=2)
    res['before'] = m.js(JS, [2, 12, 0.05]); print('before', res['before'], flush=True)
    for i, (k, v) in enumerate(LIST, 1):
        t0 = time.time(); default = m.js('(k) => __PANEL.sw[k]', k)
        m.js('([k, v]) => __PANEL.set(k, v)', [k, v]); took = round(time.time() - t0, 1)
        r = m.js(JS, [2, 12, 0.05]); r['switch_s'] = took
        m.pg.screenshot(path=OUT + f'switch-{i}-{k}-{v}.jpg', type='jpeg', quality=80)
        m.js('([k, v]) => __PANEL.set(k, v)', [k, default])
        res[k + '=' + v] = r; print(k, v, r, flush=True)
    m.step(3)
    res['after'] = m.js(JS, [2, 12, 0.05]); print('after', res['after'])
    res['sw_after'] = m.js('() => __PANEL.sw')
    res['errors'] = m.errors[:10]; print('errors', m.errors[:5])
json.dump(res, open('/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/tests/panel-switches.json', 'w'), indent=1)
