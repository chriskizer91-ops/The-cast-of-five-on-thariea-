"""shots.py: the report's pictures, saved as JPGs in world/screenshots/. Laptop setting, 960 x 540, unless named.
    python3 -I shots.py            (all)      python3 -I shots.py 04 05   (only those starting with these)"""
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drive import Meadow
SHOTS = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'screenshots'))
os.makedirs(SHOTS, exist_ok=True)
only = sys.argv[1:]
want = lambda n: not only or any(n.startswith(o) for o in only)
HOLD = "() => { __M().S.hold = true; }"
FREE_WALK = "() => { const M = __M(); M.S.hold = false; M.S.freeCam = null; }"

def both_facing(m, x, z, yaw):
    """Io at (x, z), Kore 1.5 m to her right, both facing yaw, standing still"""
    m.js("""([x, z, yaw]) => { const M = __M(), W = M.world; const P = M.player, A = M.ally;
      P.pos.set(x, W.h(x, z), z); P.yaw = yaw; P.ground = true; P.soar = false; P.vy = 0;
      const ax = x + Math.cos(yaw) * 1.5, az = z - Math.sin(yaw) * 1.5; A.pos.set(ax, W.h(ax, az), az); A.yaw = yaw; A.ground = true; A.soar = false; A.vy = 0; M.S.hold = true; }""", [x, z, yaw])

plan = [
    ('01-start', "Where the game starts: the Moon Faire's meadow (no tents yet), facing north", lambda m: (m.park(0, 6, 3.14159, 0.2))),
    ('02-across', 'Looking across the meadow from its middle, north-west to the Windneedle and the hills', lambda m: (m.park(-20, -110, 3.9, 0.12, 8))),
    ('03-woodland', 'The woodland edge, south of the camp', lambda m: (m.park(-60, 70, 0.3, 0.15))),
    ('04-blight-220m', 'Walking east to the blight: about 220 m from its edge (Coven colours)', lambda m: (m.park(40, -35, 1.5708, 0.1))),
    ('05-blight-110m', 'About 110 m from the edge: the colours turning', lambda m: (m.park(150, -35, 1.5708, 0.1))),
    ('06-blight-30m', 'About 30 m from the edge: Eleven Altars\' own colours', lambda m: (m.park(232, -35, 1.5708, 0.1))),
    ('07-inside-blight', 'Inside the blight: Eleven Altars\' corruption', lambda m: (m.park(318, -30, 1.2, 0.12))),
    ('08-altar', 'A lesser altar near the camp (its star runs gold as you reach it)', lambda m: (m.park(29, -40, 2.55, 0.12, 5), m.free([38.5, 39.6, -51.5], [32.5, 38.3, -44.5]))),
    ('09-updraft', 'Riding the updraft at the Windneedle', None),
    ('10-glide', 'Gliding from the top of the Windneedle', None),
    ('11-witches-close', 'Both witches up close: Io\'s 58 cm hat, Kore\'s veil closed (walking)', None),
    ('12-talk', 'Talk: the camera comes side-on, Kore\'s veil half see-through', None),
]

with Meadow('laptop', (960, 540)) as m:
    print('loaded in %.0f s' % m.load)
    for name, label, setup in plan:
        if not want(name): continue
        t = time.time(); m.js(FREE_WALK)
        if setup: setup(m); r = m.shot(os.path.join(SHOTS, name + '.jpg'), 4)
        elif name == '09-updraft':
            m.park(-141, -148, -1.5708, 0.02, 15); m.step(36)
            m.js("() => { const M = __M(), y = M.world.h(-150, -150); M.S.freeCam = { pos: [-112, y + 14, -140], look: [-146, y + 20, -150] }; }")
            r = m.shot(os.path.join(SHOTS, name + '.jpg'), 3)
        elif name == '10-glide':
            m.js("""() => { const M = __M(), p = M.player; p.pos.set(-150, M.world.h(-150,-150) + 70, -150); p.ground = false; p.soar = true; p.vy = -1; p.leapUsed = true; p.yaw = 0.9; M.S.camYaw = 0.9; M.S.camPitch = 0.3; M.input.jump = true; M.input.y = 1; }""")
            m.step(40); r = m.shot(os.path.join(SHOTS, name + '.jpg'), 3); m.js("() => { const M = __M(); M.input.jump = false; M.input.y = 0; }")
        elif name == '11-witches-close':
            m.park(0, -100, 3.14159); m.js(HOLD); both_facing(m, 0, -100, 3.14159); m.step(20)
            m.js("() => { const M = __M(), W = M.world, y = W.h(0.75, -100); M.S.freeCam = { pos: [0.75, y + 1.3, -102.35], look: [0.75, y + 1.28, -100] }; }")
            r = m.shot(os.path.join(SHOTS, name + '.jpg'), 4)
        elif name == '12-talk':
            m.js(FREE_WALK); m.park(10, -95, 3.14159, 0.15)
            m.js("() => { const M = __M(), W = M.world; M.ally.pos.set(11.4, W.h(11.4, -96), -96); M.ally.ground = true; M.setTalk(true); }")
            m.step(70); r = m.shot(os.path.join(SHOTS, name + '.jpg'), 3); m.js("() => __M().setTalk(false)")
        print('%-18s %6.2f M triangles  %3d draws  %3.0fs  %s' % (name, r['tris'] / 1e6, r['calls'], time.time() - t, label))
    print('errors:', m.errors[:6])

# the phone, held sideways, with its controls showing
if want('13'):
    with Meadow('phone', (915, 412), touch=True, mobile=True) as m:
        m.park(60, -30, 1.3, 0.15); m.step(8); r = m.shot(os.path.join(SHOTS, '13-phone.jpg'), 4)
        print('13-phone           %6.2f M triangles  %3d draws  Phone setting, 915 x 412 (a Pixel 7a held sideways)' % (r['tris'] / 1e6, r['calls']))
        print('errors:', m.errors[:6])
