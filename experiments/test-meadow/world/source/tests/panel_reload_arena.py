"""panel_reload_arena.py: (1) the Trees switch to "Old" reloads the page by itself, comes back on the same setting with
the panel open and the other switches as they were; (2) with the Witches switch on "Light", a fight started from the
meadow uses the light witches (the arena's own triangle count), and nothing under arena/ is changed.
Writes panel-reload-arena.json beside this file."""
import sys, json, time
sys.path.insert(0, '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/tests')
from drive import Meadow
OUT = '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/screenshots/panel/'
KINDS = '() => { const k = __M().world.kinds, n = (f) => Object.keys(k).filter(f).reduce((a, x) => a + k[x].items.length, 0); return { coven: n((x) => /^c_/.test(x)), ea: n((x) => ["oak", "pine", "birch"].includes(x)) }; }'
res = {}
with Meadow('phone', (412, 880), '', touch=True, mobile=True) as m:
    m.park(-60, 70, 0.3, 0.15); m.step(3)
    res['trees_before'] = m.js(KINDS)
    m.js("() => { __PANEL.set('grass', 'off'); __PANEL.set('sharp', '0.75'); __PANEL.set('veil', 'off'); }")
    t0 = time.time(); m.js("() => __PANEL.set('trees', 'old')")
    time.sleep(3); m.pg.wait_for_function('window.__ready === true', timeout=300000, polling=1000)
    res['reload_s'] = round(time.time() - t0, 1)
    res['after_reload'] = m.js("() => ({ url: location.search + location.hash.slice(0, 40), preset: __M().S.preset, open: __PANEL.open, sw: __PANEL.sw, pr: __M().renderer.getPixelRatio(), grass: __M().world.gNear.mesh.visible })")
    res['trees_after'] = m.js(KINDS)
    m.park(-60, 70, 0.3, 0.15); m.step(3); m.pg.screenshot(path=OUT + 'reload-old-trees.jpg', type='jpeg', quality=85)
    print(json.dumps(res, indent=1), flush=True)
    # put the switches back (no reload: these trees are what the page loaded with now) and set the witches to light
    m.js("() => { __PANEL.set('grass', 'on'); __PANEL.set('sharp', '1'); __PANEL.set('veil', 'on'); __PANEL.set('witches', 'light'); }")
    m.step(2)
    res['meadow_level'] = m.js('() => [__M().player.m.level, __M().ally.m.level, __M().renderer.info.render.triangles]')
    m.js("() => __M().startEncounter('pair')")
    t0 = time.time(); got = None
    while time.time() - t0 < 150:
        time.sleep(2)
        got = m.js("() => { const f = document.querySelector('#arena'); if (!f || !__M().E.shownAfter) return null; const w = f.contentWindow; const B = w.__battle; return { weight: w.ARENA_WEIGHT, q: w.ARENA_Q, tris: B && B.drawn ? B.drawn.triangles : null, state: B && B.state, err: w.__arenaErr || null }; }")
        if got and got['tris']: break
    time.sleep(4)
    got = m.js("() => { const w = document.querySelector('#arena').contentWindow, B = w.__battle; return { weight: w.ARENA_WEIGHT, q: w.ARENA_Q, tris: B && B.drawn ? B.drawn.triangles : null, state: B && B.state, err: w.__arenaErr || null }; }")
    res['arena'] = got; res['arena_open_s'] = round(time.time() - t0, 1)
    m.pg.screenshot(path=OUT + 'arena-light.jpg', type='jpeg', quality=85)
    res['errors'] = m.errors[:10]
    print(json.dumps({k: res[k] for k in ('meadow_level', 'arena', 'arena_open_s', 'errors')}, indent=1))
json.dump(res, open('/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/tests/panel-reload-arena.json', 'w'), indent=1)
