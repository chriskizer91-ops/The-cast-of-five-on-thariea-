"""Stage 2 pictures of the meadow, before (?trees=old) and after, from the same spots, with the meadow's own test driver.
    python3 -I meadow_shots.py <set> [after|before]      sets: views, phone, gust, colour
Pictures go to /home/claude/work/trees/meadow_shots/ (make_meadow_sheet.py copies them into trees/screenshots/meadow/)."""
import json, os, sys, time
sys.path.insert(0, '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/tests')
from drive import Meadow
OUT = '/home/claude/work/trees/meadow_shots/'; os.makedirs(OUT, exist_ok=True)
SET = sys.argv[1]; MODE = sys.argv[2] if len(sys.argv) > 2 else 'after'
EXTRA = '&trees=old' if MODE == 'before' else ''
LEAFY = "['oak']" if MODE == 'before' else "['c_oak0','c_oak1']"
BIRCH = "['birch']" if MODE == 'before' else "['c_birch0','c_birch1']"
FIND = """([names, x0, z0, nb]) => { const W = __M().world; let best = null, bs = 1e18;
  for (const n of names) { const K = W.kinds[n]; if (!K) continue; for (const it of K.items) {
    let s = Math.hypot(it[0] - x0, it[2] - z0);
    if (nb) { let c = 0; for (const m of names) for (const o of W.kinds[m].items) if (Math.hypot(o[0] - it[0], o[2] - it[2]) < 22) c++; s -= c * 40; }
    if (s < bs) { bs = s; best = [it[0], it[1], it[2], it[4]]; } } }
  return best; }"""
res = {}
# a view of a stand: among the trees of these kinds with most of their own kind round them, the first that can be seen
# from 20 m off, 7 m up, with no tree within 8 m of the camera and the camera inside the walkable meadow
VIEW = """([names, dist, up, cx, cz, r0, r1]) => { const W = __M().world, all = Object.values(W.kinds).filter(k => k.solid);
  const cand = [];
  for (const n of names) { const K = W.kinds[n]; if (!K) continue; for (const it of K.items) { const rr = Math.hypot(it[0] - cx, it[2] - cz); if (rr < r0 || rr > r1) continue;
    let c = 0; for (const m of names) for (const o of W.kinds[m].items) if (Math.hypot(o[0] - it[0], o[2] - it[2]) < 25) c++; cand.push([c, it]); } }
  cand.sort((a, b) => b[0] - a[0]);
  for (const [c, it] of cand.slice(0, 60)) for (let a = 0; a < 16; a++) {
    const x = it[0] + Math.cos(a * 0.3927) * dist, z = it[2] + Math.sin(a * 0.3927) * dist;
    if (W.wallDist(x, z) < 30 || W.h(x, z) < W.wlAt(x, z) + 0.5) continue;
    let ok = true; for (const k of all) { for (const o of k.items) if (Math.hypot(o[0] - x, o[2] - z) < 8) { ok = false; break; } if (!ok) break; }
    if (ok) return { cam: [x, W.h(x, z) + up, z], look: [it[0], it[1] + 5, it[2]], n: c }; }
  return null; }"""


def views(m):
    M = lambda c, a=None: m.js(c, a)
    M('() => { __M().S.hold = true; }')
    # 1 the start view
    m.park(0, 6, 3.14159); m.step(3); m.shot(OUT + f'{MODE}_1_start.jpg')
    # 2 the edge woods (the heaviest view of step 1)
    m.park(190, 130, 4.71239); m.step(3); m.shot(OUT + f'{MODE}_2_edge_woods.jpg')
    # 3 under a leafy tree, looking up (the nearest leafy tree to a spot in the open woods west of the camp)
    T0 = json.load(open(OUT + 'targets.json')) if os.path.exists(OUT + 'targets.json') else {}
    t = T0.get('under') or M(FIND, [eval(LEAFY), -60, 40, False])
    if MODE == 'before': t = M(FIND, [['oak'], t[0], t[2], False])     # today's nearest oak to the same spot
    res['under'] = t
    h = M('([x,z]) => __M().world.h(x,z)', [t[0] + 1.6, t[2] + 1.2])
    m.park(t[0] + 6, t[2] + 6, 0.7); m.free([t[0] + 1.6, h + 1.6, t[2] + 1.2], [t[0] + 0.3, t[1] + 9 * t[3], t[2] + 0.2]); m.step(3); m.shot(OUT + f'{MODE}_3_under_tree.jpg')
    # 4 gliding above the woods (south-east woods, from 40 m up)
    g = M('() => __M().world.h(150, 60)'); m.park(150, 60, 0.5)
    m.free([150, g + 45, 60], [215, g - 5, 140]); m.step(3); m.shot(OUT + f'{MODE}_4_glide_above.jpg')
    # 5 the blight's rim: a stand of the bare and thorny trees
    C = M('() => __M().DATA.corrupt')
    r5 = T0.get('rim') or M(VIEW, [['c_thorn0', 'c_thorn1'], 20, 6, C['x'], C['z'], C['r'] - 35, C['r'] + 45]); res['rim'] = r5
    m.park(r5['cam'][0], r5['cam'][2], 0); m.free(r5['cam'], r5['look']); m.step(3); m.shot(OUT + f'{MODE}_5_blight_rim.jpg')
    # 6 a birch stand
    b = T0.get('birch') or M(VIEW, [eval(BIRCH), 24, 7, 0, 0, 0, 260]); res['birch'] = b
    m.park(b['cam'][0], b['cam'][2], 0); m.free(b['cam'], b['look']); m.step(3); m.shot(OUT + f'{MODE}_6_birch_stand.jpg')
    if MODE == 'after' and not T0: json.dump({k: res[k] for k in ('under', 'rim', 'birch')}, open(OUT + 'targets.json', 'w'))
    m.nofree()


def gust(m):
    M = lambda c, a=None: m.js(c, a)
    M('() => { __M().S.hold = true; }')
    t = M(FIND, [["c_oak0", "c_oak1"], 30, -100, False]); dd = 11
    gh = M('([x,z]) => __M().world.h(x,z)', [t[0] + dd, t[2] + dd]); m.park(t[0] + dd + 3, t[2] + dd + 3, 0.8)
    m.free([t[0] + dd, gh + 2.5, t[2] + dd], [t[0], t[1] + 5.5 * t[3], t[2]]); m.step(3)
    # the gust starts 150 m upwind of the witch, who stands by the tree; pictures at 2.8, 4.4 and 6 s (the front 40 m before the tree, at it, 40 m past)
    M('() => MEADOW.gust(1.0)'); m.step(7, 0.4)
    for i in range(3):
        m.shot(OUT + f'gust_{i}.jpg', settle=1); res['gust_' + str(i)] = M('() => __M().U.uGust.value.toArray()')
        m.step(4, 0.4)


preset = 'phone' if SET in ('phone',) else 'laptop'
size = (412, 880) if SET == 'phone' else (960, 600)
extra = EXTRA + ('&leaf=pilot' if SET == 'colour_pilot' else '')
with Meadow('phone' if SET == 'phone' else 'laptop', size, extra=extra, touch=SET == 'phone', mobile=SET == 'phone') as m:
    if SET == 'views': views(m)
    elif SET == 'phone': m.park(0, 6, 3.14159); m.step(4); m.pg.screenshot(path=OUT + f'{MODE}_7_phone.jpg', type='jpeg', quality=88)
    elif SET == 'gust': gust(m)
    elif SET.startswith('colour'):
        t = m.js(FIND, [["c_oak0", "c_oak1"], 30, -100, False]); f = m.js(FIND, [["c_fir0", "c_fir1"], 30, -100, False])
        for nm, tt, dd in (('oak', t, 11), ('fir', f, 13)):
            gh = m.js('([x,z]) => __M().world.h(x,z)', [tt[0] + dd, tt[2] + dd]); m.park(tt[0] + dd + 3, tt[2] + dd + 3, 0.8)
            m.free([tt[0] + dd, gh + 2.5, tt[2] + dd], [tt[0], tt[1] + 5.5 * tt[3], tt[2]]); m.step(3)
            m.shot(OUT + f'colour_{nm}_{"pilot" if SET == "colour_pilot" else "green"}.jpg')
    res['errors'] = m.errors[:5]; res['load_s'] = round(m.load, 1)
print(SET, MODE, json.dumps(res))
old = json.load(open(OUT + 'shots.json')) if os.path.exists(OUT + 'shots.json') else {}
old[SET + '_' + MODE] = res; json.dump(old, open(OUT + 'shots.json', 'w'), indent=1)
