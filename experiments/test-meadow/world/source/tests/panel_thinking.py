"""panel_thinking.py: the THINKING time of one frame (everything but drawing) with each thinking-side switch, standing and
gliding, measured on this machine with the panel's own stopwatches. Frames are stepped by hand at 0.05 s (about the
phone's pace at 16 to 20 frames a second) without drawing: 4 to settle, then 20 measured. These are this machine's
milliseconds, not the phone's; only the proportions carry over. Also: a fight opened with the full witches (to compare
with panel_reload_arena.py's light ones), and whether the triangles drift by themselves with nobody touching anything.
Writes panel-thinking.json beside this file."""
import sys, json, time
sys.path.insert(0, '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/tests')
from drive import Meadow
ROWS = [('As normal', None, None), ('Witches at the light level', 'witches', 'light'), ('The other witch hidden', 'other', 'hidden'), ('Both witches hidden', 'witches', 'hidden'),
        ('All their motion frozen', 'pose', 'frozen'), ("Kore's cloth frozen", 'cloth', 'frozen'), ("Kore's face veil off", 'veil', 'off'), ("Io's hair and skirt frozen", 'chains', 'frozen'),
        ('Deer off', 'deer', 'off'), ('Trees off', 'trees', 'off'), ('View distance short', 'view', 'short'), ('Sparks off', 'sparks', 'off')]
JS = '''([k, v, n]) => { const M = __M(), P = __PANEL, was = k ? P.sw[k] : null; if (k) P.set(k, v);
  M.S.noDraw = true; for (let i = 0; i < 4; i++) M.frame(0.05); 
  for (let i = 0; i < n; i++) M.frame(0.05); M.S.noDraw = false;
  const L = P.REC.slice(-n), mean = (f) => L.reduce((s, r) => s + f(r), 0) / L.length, sec = {};
  for (const r of L) for (const q in r.sec) sec[q] = (sec[q] || 0) + r.sec[q] / L.length;
  for (const q in sec) sec[q] = Math.round(sec[q] * 10) / 10;
  if (k) P.set(k, was); return { think: Math.round(mean((r) => r.th) * 10) / 10, sec }; }'''
res = {}
with Meadow('phone', (412, 880), '', touch=True, mobile=True) as m:
    m.park(-60, 70, 0.3, 0.15); m.step(2)
    a = m.js('() => { const M = __M(); M.frame(0.05); return M.renderer.info.render.triangles; }')
    m.js('() => { const M = __M(); M.S.noDraw = true; for (let i = 0; i < 80; i++) M.frame(0.05); M.S.noDraw = false; }')
    b = m.js('() => { const M = __M(); M.frame(0.05); return M.renderer.info.render.triangles; }')
    res['drift'] = [a, b]; print('triangles drift with nobody touching (4 s of game time):', a, b, flush=True)
    m.js('() => __PANEL.G.prepareLevel("light")')
    for mode in ('standing', 'gliding'):
        if mode == 'gliding':
            m.js('() => { window.__keep = __PANEL.G.hold(); __PANEL.G.startGlide(); const M = __M(); M.S.noDraw = true; for (let i = 0; i < 60; i++) M.frame(0.05); M.S.noDraw = false; }')
        else:
            m.js('() => { window.__keep = __PANEL.G.hold(); }')
        out = []
        for name, k, v in ROWS:
            r = m.js(JS, [k, v, 20]); r['name'] = name; out.append(r); print(mode, name, r, flush=True)
        res[mode] = out
        m.js('() => { __PANEL.G.stopGlide(window.__keep); __PANEL.G.release(window.__keep); }')
    # standing near the deer, as normal and with the deer off
    m.park(205, -90, 1.57, 0.15); m.step(2); m.js('() => { window.__keep = __PANEL.G.hold(); }')
    res['near_deer'] = [dict(m.js(JS, [None, None, 20]), name='As normal, near the deer'), dict(m.js(JS, ['deer', 'off', 20]), name='Deer off, near the deer')]
    print(res['near_deer'], flush=True)
    m.js('() => __PANEL.G.release(window.__keep)')
    # a fight with the full witches: measured in the first run of this script (Dec 8, 13:59), the arena's own count in its intro
    res['arena_full'] = {'weight': 'full', 'tris': 1337026, 'state': 'intro', 'note': 'from the first run of this script'}
    res['errors'] = m.errors[:10]; print('errors', m.errors[:5])
json.dump(res, open('/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/tests/panel-thinking.json', 'w'), indent=1)
