"""glide_shots.py: the proof pictures for the flying posture (Dec 7). One Chrome at a time, each run under two minutes.
    python3 -I glide_shots.py singles new io      (or: old / kore)   -> screenshots/glide/<who>-<new|old>-<view>.jpg
    python3 -I glide_shots.py together | bank | phone | rise
Every picture is saved as soon as it is taken. The close-up views use a camera moved closer than the game's own."""
import os, sys, time, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drive import Meadow
OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'screenshots', 'glide'))
os.makedirs(OUT, exist_ok=True)
START = """([who, yaw]) => { if (__M().player.kind !== who) __M().swap(); const M = __M(), p = M.player, a = M.ally, x = -60, z = -40;
  p.pos.set(x, M.world.h(x, z) + 60, z); p.ground = false; p.soar = true; p.vy = -1; p.leapUsed = true; p.yaw = yaw; p.flyV = null;
  a.pos.set(x - Math.sin(yaw) * 2.4 - Math.cos(yaw) * 2.2, p.pos.y - 0.4, z - Math.cos(yaw) * 2.4 + Math.sin(yaw) * 2.2); a.yaw = yaw; a.ground = false; a.soar = true;
  M.S.camYaw = yaw; M.S.camPitch = 0.22; M.S.snap = true; M.input.jump = true; M.input.y = 1; }"""
STEP = "([n, dt, turn]) => { const M = __M(); for (let i = 0; i < n; i++) { M.S.camYaw += turn * dt; M.frame(dt); } return M.player.pos.toArray().map((v) => +v.toFixed(1)); }"
# a camera placed round the witch you play: back (m behind), left (m to her left), up (m above her waist)
CAM = """([back, left, up, lookUp]) => { const M = __M(), p = M.player, y = p.yaw, c = [p.pos.x, p.pos.y + 1.0, p.pos.z];
  M.S.freeCam = { pos: [c[0] - Math.sin(y) * back + Math.cos(y) * left, c[1] + up, c[2] - Math.cos(y) * back - Math.sin(y) * left], look: [c[0], c[1] + (lookUp || 0), c[2]] }; M.frame(0);
  M.camera.fov = 36; M.camera.updateProjectionMatrix(); M.composer.render(); }"""   # a narrower lens than the game's, so she fills the picture
VIEWS = {'behind': [3.3, 0, 1.15, 0], 'side': [0, -3.6, 0.15, 0], 'front34': [-2.7, -2.3, 0.55, 0]}
# both witches in one picture: the follower flies some metres behind, so the camera stands off to the side and behind, aimed between them
PAIR = """() => { const M = __M(), p = M.player, a = M.ally, y = p.yaw, mx = (p.pos.x + a.pos.x) / 2, my = (p.pos.y + a.pos.y) / 2 + 1, mz = (p.pos.z + a.pos.z) / 2, d = Math.hypot(p.pos.x - a.pos.x, p.pos.z - a.pos.z), R = 4.5 + d * 0.75;
  M.S.freeCam = { pos: [mx - Math.cos(y) * R * 0.8 - Math.sin(y) * R * 0.6, my + R * 0.22, mz + Math.sin(y) * R * 0.8 - Math.cos(y) * R * 0.6], look: [mx, my, mz] }; M.frame(0);
  M.camera.fov = 44; M.camera.updateProjectionMatrix(); M.composer.render(); return +d.toFixed(1); }"""
AWAY = "() => { const M = __M(); M.ally.pos.y -= 400; M.frame(0); }"
SPARK = "() => { const M = __M(); M.scene.traverse((o) => { if (o.isPoints && o.material !== M.world.ffMat) o.visible = false; }); }"   # the flight sparkles hide the pose in close-ups
HUD = "(on) => { for (const id of ['#hud', '#touch', '#toast']) { const e = document.querySelector(id); if (e) e.style.visibility = on ? '' : 'hidden'; } }"
STATE = "() => { const M = __M(), f = (w) => ({ kind: w.kind, fly: +w.m.fly.toFixed(2), tiltDeg: +(w.m.tilt.rotation.x * 57.3).toFixed(1), rollDeg: +(w.m.tilt.rotation.z * 57.3).toFixed(1), stance: w.m.coven.stance, speed: +w.speed.toFixed(1), vy: +w.vy.toFixed(1) }); return [f(M.player), f(M.ally), M.renderer.info.render.triangles]; }"

def shot(m, name):
    p = os.path.join(OUT, name + '.jpg'); m.pg.screenshot(path=p, type='jpeg', quality=90); print('saved', name, flush=True)

def main():
    what = sys.argv[1]; t0 = time.time()
    if what == 'singles':
        mode, who = sys.argv[2], sys.argv[3]
        with Meadow('laptop', (800, 800), extra='&glide=old' if mode == 'old' else '') as m:
            print('loaded', round(m.load, 1)); m.js(START, [who, 0.9]); print(m.js(STEP, [48, 1 / 30, 0])); print(json.dumps(m.js(STATE)))
            m.js(HUD, False); m.js(SPARK); m.js(AWAY)
            for v, c in VIEWS.items(): m.js(CAM, c); shot(m, f'{who}-{mode}-{v}')
            print('errors', m.errors[:5])
    elif what in ('together', 'bank', 'phone', 'rise'):
        size = (915, 412) if what == 'phone' else (1280, 720)
        with Meadow('phone' if what == 'phone' else 'laptop', size, touch=what == 'phone', mobile=what == 'phone') as m:
            print('loaded', round(m.load, 1)); m.js(START, ['io', 0.9])
            if what == 'rise':      # going up after a Moonleap: the lighter upright pose
                m.js("() => { const p = __M().player; p.vy = 20; }"); print(m.js(STEP, [18, 1 / 30, 0])); print(json.dumps(m.js(STATE)))
                m.js(HUD, False); m.js(SPARK); print('apart', m.js(PAIR)); shot(m, 'rise-both')
            else:
                turn = -1.3 if what == 'bank' else 0
                print(m.js(STEP, [48, 1 / 30, 0])); 
                if turn: print(m.js(STEP, [30, 1 / 30, turn]))
                print(json.dumps(m.js(STATE)))
                if what == 'phone': m.js("() => { __M().frame(0); }"); shot(m, 'phone-new')
                else:
                    m.js("() => { __M().frame(0); }"); shot(m, what + '-game-camera')          # the game's own follow camera, as it is
                    m.js(HUD, False); m.js(SPARK)
                    if what == 'together': print('apart', m.js(PAIR))
                    else: m.js(CAM, [4.6, 0, 2.0, 0])
                    shot(m, what + '-close')
            print('errors', m.errors[:5])
    elif what == 'veilpage':      # the veil in the real page: Kore runs, then turns straight back, at slow frames (the page steps 1/20 s then)
        mode = sys.argv[2]
        with Meadow('laptop', (640, 640), extra='&veil=old' if mode == 'old' else '') as m:
            m.js("() => { if (__M().player.kind !== 'kore') __M().swap(); const M = __M(); M.input.y = 1; }")
            m.js(STEP, [20, 1 / 20, 0]); m.js("() => { __M().input.y = -1; }"); m.js(STEP, [5, 1 / 20, 0]); m.js(HUD, False)
            m.js("() => { const M = __M(); M.ally.pos.x += 30; }"); m.js(CAM, [-1.5, 0.35, 0.55, 0.5]); shot(m, 'veil-in-page-turn-' + mode)
            m.js("() => { __M().S.freeCam = null; __M().input.y = 0; __M().input.jump = true; }"); m.js(STEP, [3, 1 / 20, 0]); m.js("() => { __M().input.jump = false; }"); m.js(STEP, [13, 1 / 20, 0])
            m.js(CAM, [-1.5, 0.35, 0.55, 0.5]); shot(m, 'veil-in-page-landing-' + mode); print('errors', m.errors[:5])
    print('took', round(time.time() - t0, 1), 's')
main()
