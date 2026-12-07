"""drive.py: opens test-meadow.html in headless Chrome (software drawing, no graphics card: about one frame a second)
and gives a small helper to step the game, move the witches and the camera, and take pictures.
    from drive import Meadow
    with Meadow('laptop', (960, 540)) as m: m.park(0, 6, 3.14); m.step(20); m.shot('start.jpg')
"""
import json, os, sys, time
from playwright.sync_api import sync_playwright
PAGE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'test-meadow.html'))


class Meadow:
    def __init__(self, preset='laptop', size=(960, 540), extra='', touch=False, mobile=False):
        self.preset, self.size, self.extra, self.touch, self.mobile = preset, size, extra, touch, mobile
        self.errors = []

    def __enter__(self):
        self.p = sync_playwright().start()
        self.b = self.p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True,
                                        args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'])
        ctx = self.b.new_context(viewport={'width': self.size[0], 'height': self.size[1]}, has_touch=self.touch, is_mobile=self.mobile, device_scale_factor=1)
        self.pg = ctx.new_page()
        self.pg.on('pageerror', lambda e: self.errors.append('page error: ' + str(e)))
        self.pg.on('console', lambda m: self.errors.append('console ' + m.type + ': ' + m.text) if m.type == 'error' else None)
        t0 = time.time()
        self.pg.goto('file://' + PAGE + '?test&preset=' + self.preset + self.extra, timeout=600000)
        self.pg.wait_for_function('window.__ready === true', timeout=900000, polling=1000)
        self.load = time.time() - t0
        return self

    def __exit__(self, *a):
        self.b.close(); self.p.stop()

    def js(self, code, arg=None):
        return self.pg.evaluate(code, arg)

    def step(self, n=1, dt=1 / 30):
        return self.js('([n, dt]) => { const M = __M(); for (let i = 0; i < n; i++) M.frame(dt); return { tris: M.renderer.info.render.triangles, calls: M.renderer.info.render.calls }; }', [n, dt])

    def park(self, x, z, yaw, pitch=0.22, dist=None):
        self.js('([x, z, yaw, pitch, dist]) => { const M = __M(); M.park(x, z, yaw, pitch); const a = M.ally; a.pos.set(x - Math.sin(yaw) * 2.4 + Math.cos(yaw) * 1.6, 0, z - Math.cos(yaw) * 2.4 - Math.sin(yaw) * 1.6); a.pos.y = M.world.h(a.pos.x, a.pos.z); a.ground = true; a.soar = false; a.yaw = yaw; if (dist) M.S.camDist = dist; M.S.snap = true; }', [x, z, yaw, pitch, dist])

    def free(self, pos, look):
        self.js('([p, l]) => { __M().S.freeCam = { pos: p, look: l }; }', [pos, look])

    def nofree(self):
        self.js('() => { __M().S.freeCam = null; __M().S.snap = true; }')

    def shot(self, path, settle=3):
        r = self.step(settle)
        self.pg.screenshot(path=path, type='jpeg', quality=88)
        return r
