"""cloth_thinking.py: Experiment (cloth, Dec 8): the THINKING time of one frame (everything but drawing) and Kore's cloth's
share of it, with the NEW cloth and the OLD cloth, standing / walking / running / gliding, with frames stepped by hand at
1/60, 1/30, 1/15 and 1/10 s (the panel's own stopwatches, as panel_thinking.py; nothing is drawn while measuring).
These are this machine's milliseconds; the Pixel 7a took about 1.4 times as long for the old cloth.
Writes cloth-thinking.json beside this file.   python3 -I cloth_thinking.py [new|old|both]"""
import sys, json, time
sys.path.insert(0, '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/tests')
from drive import Meadow
OUT = '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/tests/cloth-thinking.json'
which = sys.argv[1] if len(sys.argv) > 1 else 'both'
JS = '''([dt, n]) => { const M = __M(), P = __PANEL; M.S.noDraw = true; for (let i = 0; i < 6; i++) M.frame(dt); for (let i = 0; i < n; i++) M.frame(dt); M.S.noDraw = false;
  const L = P.REC.slice(-n), mean = (f) => L.reduce((s, r) => s + f(r), 0) / L.length; const r1 = (v) => Math.round(v * 100) / 100;
  const kore = M.player.kind === 'kore' ? M.player : M.ally;
  return { think: r1(mean((r) => r.th)), cloth: r1(mean((r) => r.sec.cloth || 0)), veil: r1(mean((r) => r.sec.veil || 0)), kind: kore.m.coven.clothKind, stat: kore.m.coven.clothStat }; }'''
try: res = json.load(open(OUT))
except Exception: res = {}
with Meadow('phone', (412, 880), '', touch=True, mobile=True) as m:
    m.park(-60, 70, 0.3, 0.15); m.step(2)
    tris = {}
    for kind in (['new', 'old'] if which == 'both' else [which]):
        m.js('(k) => __PANEL.set("cloth", k === "old" ? "old" : "on")', kind)
        m.park(-60, 70, 0.3, 0.15); r = m.step(3, 1 / 30); tris[kind] = r['tris']
        out = res.setdefault(kind, {})
        for state in ('standing', 'walking', 'running', 'gliding'):
            m.park(-60, 70, 0.3, 0.15)
            if state == 'standing': m.js('() => { window.__keep = __PANEL.G.hold(); }')
            elif state == 'gliding': m.js('() => { window.__keep = __PANEL.G.hold(); __PANEL.G.startGlide(); const M = __M(); M.S.noDraw = true; for (let i = 0; i < 40; i++) M.frame(0.05); M.S.noDraw = false; }')
            else: m.js('(v) => { const M = __M(); M.input.y = v; }', 0.25 if state == 'walking' else 1)
            row = {}
            for nm, dt in (('60', 1 / 60), ('30', 1 / 30), ('15', 1 / 15), ('10', 1 / 10)):
                row[nm] = m.js(JS, [dt, 12 if kind == 'old' else 24])
            out[state] = row; print(kind, state, {k: (v['think'], v['cloth']) for k, v in row.items()}, row['30']['kind'], row['30']['stat'], flush=True)
            if state == 'standing': m.js('() => __PANEL.G.release(window.__keep)')
            elif state == 'gliding': m.js('() => { __PANEL.G.stopGlide(window.__keep); __PANEL.G.release(window.__keep); }')
            else: m.js('() => { __M().input.y = 0; }')
            json.dump(res, open(OUT, 'w'), indent=1)
    res['tris'] = dict(res.get('tris', {}), **tris); res['errors'] = m.errors[:10]; print('triangles drawn (whole view)', tris, 'errors', m.errors[:5])
    json.dump(res, open(OUT, 'w'), indent=1)
