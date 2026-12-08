"""panel_smoke.py: the page loads with the panel, no page errors, the panel opens from the corner numbers (phone size)."""
import sys, json, time
sys.path.insert(0, '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/tests')
from drive import Meadow
OUT = '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/screenshots/panel/'
with Meadow('phone', (412, 880), '', touch=True, mobile=True) as m:
    print('load', round(m.load, 1), 's')
    m.step(4)
    print(m.js('() => ({ panel: !!window.__PANEL, sw: window.__PANEL && window.__PANEL.sw, gpu: window.__PANEL.gpuReadable(), pr: __M().renderer.getPixelRatio() })'))
    m.shot(OUT + 'smoke-closed.jpg')
    m.pg.click('#stats'); m.step(3)
    m.pg.screenshot(path=OUT + 'smoke-open.jpg', type='jpeg', quality=85)
    print(m.js('() => ({ open: __PANEL.open, a: __PANEL.avg(0) })'))
    print('errors', m.errors[:5])
