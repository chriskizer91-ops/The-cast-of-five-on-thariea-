"""Quick play check of the rebuilt meadow: walk (W held 3 s), then glide over the woods (Space and W held 4 s), and a
gust sent with MEADOW.gust(); page errors counted.   python3 -I meadow_play_check.py"""
import json, sys
sys.path.insert(0, '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/tests')
from drive import Meadow
OUT = '/home/claude/work/trees/meadow_shots/'
with Meadow('phone', (960, 600)) as m:
    J = m.js
    m.park(0, 6, 3.14159); m.step(3)
    a = J('() => __M().player.pos.toArray()')
    J('() => { __M().input.keys.KeyW = true; }'); m.step(90); J('() => { __M().input.keys.KeyW = false; }')
    b = J('() => __M().player.pos.toArray()')
    # glide: from 30 m above the south-east woods, heading east
    J("""() => { const M = __M(), p = M.player, y = M.world.h(150, 60); p.pos.set(150, y + 30, 60); p.ground = false; p.soar = true; p.vy = 0; p.yaw = 1.2; M.S.camYaw = 1.2; M.S.snap = true; }""")
    J('() => { const M = __M(); M.input.keys.KeyW = true; M.input.jump = true; }'); m.step(60)
    c = J('() => { const M = __M(), p = M.player; return [p.pos.x, p.pos.y, p.pos.z, M.world.h(p.pos.x, p.pos.z), p.soar, p.ground]; }')
    m.shot(OUT + 'check_glide.jpg', settle=2)
    m.step(60); d = J('() => { const M = __M(), p = M.player; return [p.pos.x, p.pos.y, p.pos.z, M.world.h(p.pos.x, p.pos.z), p.soar, p.ground]; }')
    J('() => { const M = __M(); M.input.keys.KeyW = false; M.input.jump = false; }')
    J('() => MEADOW.gust()'); m.step(20); g = J('() => __M().U.uGust.value.toArray()')
    r = dict(walk_from=a, walk_to=b, walked_m=round(((b[0] - a[0]) ** 2 + (b[2] - a[2]) ** 2) ** 0.5, 1), glide_2s=c, glide_4s=d, gust=g, errors=m.errors)
print(json.dumps(r)); json.dump(r, open(OUT + 'play_check.json', 'w'), indent=1)
