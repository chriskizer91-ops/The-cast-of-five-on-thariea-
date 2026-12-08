import sys, json
sys.path.insert(0, '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/tests')
from drive import Meadow
extra = sys.argv[1] if len(sys.argv) > 1 else ''
JS = '''([n, dt, hop]) => { const M = __M(); const R = M.renderer;
  if (!R.__wrapped) { const r0 = R.render.bind(R); R.__ms = 0; R.render = (...a) => { const t = performance.now(); r0(...a); R.__ms += performance.now() - t; }; R.__wrapped = true; }
  R.__ms = 0; const t0 = performance.now();
  for (let i = 0; i < n; i++) { for (const w of [M.player, M.ally]) { w.pos.x += hop; w.pos.y = M.world.h(w.pos.x, w.pos.z); } M.frame(dt); }
  return Math.round((performance.now() - t0 - R.__ms) / n); }'''
with Meadow('phone', (412, 880), extra) as m:
    m.step(3); out = {}
    for label, hop in [('standing still', 0), ('0.8 m a frame (a Moonleap at 30 frames a second)', 0.8), ('1.2 m a frame (a Moonleap at 20 a second or slower)', 1.2), ('1.7 m a frame (Moonleap and dash together)', 1.7), ('standing still again', 0)]:
        out[label] = m.js(JS, [5, 0.05, hop])
    print(extra or '(new build)'); print(json.dumps(out, indent=1)); print('errors', m.errors[:3])
