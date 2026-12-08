"""joined_grass.py (step 3, Dec 8): the grass, half against step 1's, on one setting per run.
    python3 -I joined_grass.py phone|laptop [shots folder]
Measures, at the start view and at step 1's heaviest view (640 x 400, as measure.py): triangles a frame in all, the
grass's own share (the same frame with the grass hidden), blades sent to be drawn, and blades standing (about: each
tile's grass density times the blades drawn on it). Step 1's grass and the new half are both set in the same page, by
hand, so the two are measured in the same frame. With a shots folder: the same view, step 1's grass and the new, and
three stills of the new grass 0.4 s apart (the wind)."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drive import Meadow
pr = sys.argv[1]; SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'joined-grass-%s.json' % pr)
SET = """(f) => { const M = __M(), W = M.world, Q = M.Q;
  for (const [g, k] of [[W.gNear, Q.keepNear], [W.gFar, Q.keepFar]]) g.mesh.geometry.setDrawRange(0, Math.floor(g.blades * k * f) * 15); }"""
COUNT = """() => { const M = __M(), W = M.world, r = M.renderer.info.render, H0 = W.HALF, T = W.TILE, n = W.TN; let sent = 0, stand = 0;
  for (const g of [W.gNear, W.gFar]) { const per = g.mesh.geometry.drawRange.count / 15, ic = g.mesh.geometry.instanceCount, a = g.it.array;
    sent += per * ic; for (let i = 0; i < ic; i++) { const ti = Math.round((a[i * 2] + H0) / T), tj = Math.round((a[i * 2 + 1] + H0) / T); stand += per * Math.min(1, W.td[tj * n + ti] || 0); } }
  return { tris: r.triangles, sent: Math.round(sent), standing: Math.round(stand) }; }"""
HIDE = "(on) => { const W = __M().world; W.gNear.mesh.visible = W.gFar.mesh.visible = on; }"
res = {}
for _ in ([] if SHOTS else [0]):
  with Meadow(pr, (640, 400)) as m:
      for name, (x, z, yaw) in {'start': (0, 6, 3.14159), 'heaviest': (190, 130, 4.71239)}.items():
          m.park(x, z, yaw); m.step(3)
          row = {}
          for label, f in (('step1', 1.0), ('half', 0.5)):
              m.js(SET, f); m.step(2); c = m.js(COUNT)
              m.js(HIDE, False); m.step(1); nog = m.js('() => __M().renderer.info.render.triangles'); m.js(HIDE, True)
              c['grass_tris'] = c['tris'] - nog; row[label] = c
          res[name] = row
          print(pr, name, json.dumps(row), flush=True)
      res['errors'] = m.errors
      print('errors', m.errors[:5])
  json.dump(res, open(OUT, 'w'), indent=1)
if SHOTS:
    os.makedirs(SHOTS, exist_ok=True)
    with Meadow(pr, (1080, 720)) as m:
        # low over the meadow north of the camp, looking across the grass toward the lakes
        m.park(10, -40, 3.4, pitch=0.08, dist=5.5); m.step(3); m.js('() => { __M().S.hold = true; }')
        m.js(SET, 1.0); m.shot(os.path.join(SHOTS, 'grass-%s-before.jpg' % pr), settle=6)
        m.js(SET, 0.5); m.shot(os.path.join(SHOTS, 'grass-%s-after.jpg' % pr), settle=6)
        # the wind: three stills 0.4 s apart, a close low view, the witches out of the way
        m.js('() => { __M().S.hideWitches = true; }')
        m.free([12, 0, -44], [16, 0, -52])
        m.js('() => { const M = __M(), h = M.world.h(12, -44), h2 = M.world.h(16, -52); M.S.freeCam = { pos: [12, h + 0.55, -44], look: [16, h2 + 0.15, -52] }; }')
        for i in range(3):
            m.shot(os.path.join(SHOTS, 'wind-%s-%d.jpg' % (pr, i)), settle=1)
            m.step(12, 1 / 30)       # 0.4 s of the game's clock
        print('shots errors', m.errors[:5])
