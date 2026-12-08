"""The meadow's own measure (world/source/tests/measure.py), run on a chosen copy of the page with a chosen address,
writing to its own file (so the step-1 results stay as they were).
    python3 -I meadow_measure.py <page.html> <out.json> <preset> [extra address, e.g. &trees=old]"""
import json, os, sys, time
sys.path.insert(0, '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/tests')
import drive
drive.PAGE = os.path.abspath(sys.argv[1])
from drive import Meadow
OUT, pr = sys.argv[2], sys.argv[3]
extra = sys.argv[4] if len(sys.argv) > 4 else ''
res = json.load(open(OUT)) if os.path.exists(OUT) else {}
PART = """() => { const M = __M(), W = M.world, r = M.renderer.info.render;
  return { tris: r.triangles, calls: r.calls, terrain: W.terrainDrawn, grass: Math.round(W.viewGrass), props: Math.round(W.viewProps),
    witches: (M.player.m.shown ? M.player.m.tris : 0) + (M.ally.m.shown ? M.ally.m.tris : 0) }; }"""
with Meadow(pr, (640, 400), extra=extra) as m:
    out = {'load_s': round(m.load, 1)}
    m.park(0, 6, 3.14159); m.step(4); out['start'] = m.js(PART)
    spots = m.js("""() => { const W = __M().world, o = []; for (let z = -420; z <= 200; z += 110) for (let x = -360; x <= 360; x += 110) if (W.wallDist(x, z) > 25) o.push([x, z]); return o; }""")
    rows = []; t0 = time.time()
    for (x, z) in spots:
        for yaw in (0, 1.5708, 3.14159, 4.71239):
            m.park(x, z, yaw); m.step(3); d = m.js(PART); d.update({'x': x, 'z': z, 'yaw': yaw}); rows.append(d)
    out['grid_views'] = len(rows); out['grid_s'] = round(time.time() - t0)
    rows.sort(key=lambda d: -d['tris']); out['heaviest'] = rows[:3]; out['lightest'] = rows[-1]
    out['grid_mean'] = round(sum(d['tris'] for d in rows) / len(rows))
    out['calls_mean'] = round(sum(d['calls'] for d in rows) / len(rows))
    m.js("""() => { const M = __M(), p = M.player, N = M.SPOTS.needle; p.pos.set(N.x + 3, M.world.h(N.x, N.z) + N.h + 12, N.z); p.ground = false; p.soar = true; p.vy = 0; M.S.camYaw = 2.4; M.S.camPitch = 0.35; M.S.snap = true; M.S.hold = true; }""")
    m.step(3); out['air'] = m.js(PART)
    out['errors'] = m.errors[:5]
    res[pr + extra] = out
    print(pr, extra, json.dumps({k: v for k, v in out.items() if k != 'heaviest'}))
    print('  heaviest:', json.dumps(out['heaviest'][0]))
json.dump(res, open(OUT, 'w'), indent=1)
