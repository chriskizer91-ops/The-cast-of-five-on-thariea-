# t1: how close the veil comes to her face and cap, and to the two front falls of her great veil, through eleven of her moves.
# Run: python3 -I t1-clearance.py   (results: t-results.txt)
import sys, time, json
from playwright.sync_api import sync_playwright
import os
URL = 'file://' + os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'kore-veil.html')) + '?shot=1'
SETUP = r"""() => {
  const K = __KV, J = K.J, V = K.veil, head = J.debug.SK.head, R = head.userData.rest;
  // a height map of her face and cap from the front, in her rest pose: the farthest-forward z at each (x, y), 2 mm cells
  const X0 = -0.12, Y0 = 1.33, CELL = 0.002, NX = 120, NY = 140, map = new Float32Array(NX * NY).fill(-1);
  for (const key of ['face', 'cap', 'ruffle', 'hair']) { const m = J.debug.meshes[key]; if (!m) continue; const p = m.geometry.attributes.position; 
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const cx = Math.round((x - X0) / CELL), cy = Math.round((y - Y0) / CELL); if (cx < 0 || cy < 0 || cx >= NX || cy >= NY) continue; if (key === 'ruffle' && y > 1.41) continue; if (z > map[cy * NX + cx]) map[cy * NX + cx] = z; } }
  // fill holes from neighbours (max of 3x3)
  const m2 = new Float32Array(map); for (let y = 1; y < NY - 1; y++) for (let x = 1; x < NX - 1; x++) { let v = -1; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) v = Math.max(v, map[(y + dy) * NX + x + dx]); m2[y * NX + x] = v; }
  const inv = new THREE.Matrix4(), v = new THREE.Vector3();
  window.__clear = () => {
    inv.copy(head.matrixWorld).invert(); const L = V.debug.layers[0], P = L.fpos; let best = 9, at = null, pen = 0;
    for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(inv); const x = v.x + R.x, y = v.y + R.y, z = v.z + R.z;
      const cx = Math.round((x - X0) / CELL), cy = Math.round((y - Y0) / CELL); if (cx < 0 || cy < 0 || cx >= NX || cy >= NY) continue; const s = m2[cy * NX + cx]; if (s < 0) continue;
      const d = z - s; if (d < best) { best = d; at = [+x.toFixed(3), +y.toFixed(3), +z.toFixed(3), +s.toFixed(3)]; } if (d < 0) pen++; }
    return { best, at, pen };
  };
  // distance from the veil's particles to the two front falls of the great veil (the last two sheets of her cloth)
  window.__falls = () => { const cs = J.debug.cloths, f = cs.slice(-2), P = V.debug.pos; let best = 9, at = null;
    for (const c of f) for (let j = 0; j < c.n; j++) { const fx = c.pos[j * 3], fy = c.pos[j * 3 + 1], fz = c.pos[j * 3 + 2]; if (fy < 1.33) continue;
      for (let i = 0; i < P.length; i += 3) { const d = Math.hypot(P[i] - fx, P[i + 1] - fy, P[i + 2] - fz); if (d < best) { best = d; at = [+P[i].toFixed(3), +P[i + 1].toFixed(3), +P[i + 2].toFixed(3), +fx.toFixed(3), +fy.toFixed(3), +fz.toFixed(3)]; } } }
    return { best, at }; };
  return Object.keys(J.ACTIONS);
}"""
RUN = r"""(o) => { const K = __KV, J = K.J; K.walking = !!o.walk; if (o.act) J.play(o.act, true);
  let worst = { best: 9 }, wf = { best: 9 }, sum = 0; const n = Math.round(o.secs * 30);
  for (let i = 0; i < n; i++) { K.tick(1, 1 / 30); const c = __clear(); if (c.best < worst.best) { worst = c; worst.frame = i; } if (i % 3 === 0) { const f = __falls(); if (f.best < wf.best) wf = f; } }
  if (J.stop) J.stop(); K.walking = false; K.tick(20, 1 / 30);
  return { face: worst, falls: wf }; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 400, 'height': 500}); pg.set_default_timeout(600000)
    pg.on('pageerror', lambda e: print('PAGEERR', str(e)[:300]))
    pg.goto(URL); pg.wait_for_function('window.__KV && window.__KV.ready'); time.sleep(2)
    if len(sys.argv) > 1: pg.evaluate(sys.argv[1])
    acts = pg.evaluate(SETUP); print('actions:', acts)
    pg.evaluate('__KV.tick(60, 1/30)')
    for name, o in [('idle', dict(secs=4)), ('talk', dict(act='talk', secs=11.6)), ('walk', dict(walk=1, secs=5)), ('bow', dict(act='bow', secs=3.6)), ('laugh', dict(act='laugh', secs=3.1)),
                    ('look_around', dict(act='look_around', secs=3.4)), ('twirl', dict(act='twirl', secs=2.9)), ('dance', dict(act='dance', secs=5)), ('jump', dict(act='jump', secs=2)), ('wave', dict(act='wave', secs=2.9)), ('curtain_call', dict(act='curtain_call', secs=8.2))]:
        r = pg.evaluate(RUN, o)
        print('%-13s face/cap clearance min %6.1f mm at %s (frame %s, points inside: %d) | falls min %5.1f mm at %s' % (name, r['face']['best'] * 1000, r['face'].get('at'), r['face'].get('frame'), r['face'].get('pen', 0), r['falls']['best'] * 1000, r['falls'].get('at')), flush=True)
    b.close()
