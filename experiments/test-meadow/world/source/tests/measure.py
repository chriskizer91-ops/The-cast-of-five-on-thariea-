"""measure.py: triangles drawn a frame on the Phone and Laptop settings: at the start, across a grid of spots facing four
ways (to find the heaviest), and from the air; and what the witches add. Window 640 x 400 (as MEASURE-SCENE.md).
    python3 -I measure.py [phone|laptop ...]     -> prints a table and writes measure-results.json beside this file"""
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drive import Meadow
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'measure-results.json')
presets = sys.argv[1:] or ['phone', 'laptop']
res = json.load(open(OUT)) if os.path.exists(OUT) else {}
PART = """() => { const M = __M(), W = M.world, r = M.renderer.info.render;
  return { tris: r.triangles, calls: r.calls, terrain: W.terrainDrawn, grass: Math.round(W.viewGrass), props: Math.round(W.viewProps),
    witches: (M.player.m.shown ? M.player.m.tris : 0) + (M.ally.m.shown ? M.ally.m.tris : 0) }; }"""
for pr in presets:
    with Meadow(pr, (640, 400)) as m:
        out = {'load_s': round(m.load, 1)}
        m.park(0, 6, 3.14159); m.step(4); out['start'] = m.js(PART)
        # the witches' own share at the start: the same frame with both hidden
        m.js('() => { __M().S.hideWitches = true; }'); m.step(2); out['start_no_witches'] = m.js(PART); m.js('() => { __M().S.hideWitches = false; }')
        out['witch_model_tris'] = m.js('() => ({ io: __M().player.m.tris, kore: __M().ally.m.tris })')
        spots = m.js("""() => { const W = __M().world, o = []; for (let z = -420; z <= 200; z += 110) for (let x = -360; x <= 360; x += 110) if (W.wallDist(x, z) > 25) o.push([x, z]); return o; }""")
        rows = []
        t0 = time.time()
        for (x, z) in spots:
            for yaw in (0, 1.5708, 3.14159, 4.71239):
                m.park(x, z, yaw); r = m.step(3); d = m.js(PART); d.update({'x': x, 'z': z, 'yaw': yaw}); rows.append(d)
        out['grid_spots'] = len(spots); out['grid_views'] = len(rows); out['grid_s'] = round(time.time() - t0)
        rows.sort(key=lambda d: -d['tris']); out['heaviest'] = rows[:3]; out['lightest'] = rows[-1]
        out['grid_mean'] = round(sum(d['tris'] for d in rows) / len(rows))
        # in the air: on the Windneedle's crown, looking across the meadow
        m.js("""() => { const M = __M(), p = M.player, N = M.SPOTS.needle; p.pos.set(N.x + 3, M.world.h(N.x, N.z) + N.h + 12, N.z); p.ground = false; p.soar = true; p.vy = 0; M.S.camYaw = 2.4; M.S.camPitch = 0.35; M.S.snap = true; M.S.hold = true; }""")
        m.step(3); out['air'] = m.js(PART); m.js('() => { __M().S.hold = false; }')
        res[pr] = out
        print(pr, json.dumps({k: v for k, v in out.items() if k not in ('heaviest',)}, indent=None))
        print('  heaviest:', json.dumps(out['heaviest'][0]))
        print('  errors:', m.errors[:5])
json.dump(res, open(OUT, 'w'), indent=1)
