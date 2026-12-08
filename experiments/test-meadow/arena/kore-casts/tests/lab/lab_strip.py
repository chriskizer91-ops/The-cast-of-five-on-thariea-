#!/usr/bin/env python3
"""lab_strip.py: TEST ONLY. One action of Kore's in the pose lab, pictured at several moments from several sides.
   python3 -I lab_strip.py <action> <out.jpg> [times=0.3,0.6,...] [views=top,foe] [set=key:value,...] [json=out.json] [fx=1]"""
import sys, os, json, time
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
act, out = sys.argv[1], sys.argv[2]; OPT = dict(a.split('=', 1) for a in sys.argv[3:])
views = OPT.get('views', 'top,foe').split(','); W, H = 360, 400
FLAGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl']
t0 = time.time(); errs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=FLAGS)
    pg = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1).new_page()
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto('file://' + os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lab.html') + '?w=' + OPT.get('w', 'light'), wait_until='load', timeout=120000)
    pg.wait_for_function('!!window.lab', timeout=120000)
    for kv in [s for s in OPT.get('set', '').split(',') if s]:
        k, v = kv.split(':'); pg.evaluate("([k, v]) => lab.set(k, v)", [k, float(v)])
    pg.evaluate("(f) => lab.fxOn(f)", OPT.get('fx', '0') == '1')
    pre = float(OPT.get('pre', 0.5)); pg.evaluate("(n) => lab.step(n)", int(pre / 0.05))
    dur = pg.evaluate("(a) => { const A = lab.J.ACTIONS[a]; lab.play(a); return A ? A.dur : 0; }", act)
    times = [float(x) for x in OPT['times'].split(',')] if OPT.get('times') else [dur * f for f in (0.12, 0.3, 0.45, 0.6, 0.75, 0.9)]
    rows = []; data = []; tnow = 0.0
    for tt in times:
        n = max(0, int(round((tt - tnow) / 0.05))); pg.evaluate("(n) => lab.step(n)", n); tnow += n * 0.05
        info = pg.evaluate("() => lab.info()"); info['t'] = round(tnow, 2); data.append(info); row = []
        for v in views:
            pg.evaluate("(v) => lab.draw(v)", v); pg.screenshot(path='/tmp/lab-%d.png' % os.getpid()); row.append(Image.open('/tmp/lab-%d.png' % os.getpid()).convert('RGB'))
        rows.append((tnow, info, row))
    b.close()
sheet = Image.new('RGB', (W * len(views) * 1, (H + 0) * len(rows)), (20, 20, 20)) if OPT.get('tall') else Image.new('RGB', (W * len(rows), H * len(views)), (20, 20, 20))
d = ImageDraw.Draw(sheet)
for i, (tt, info, row) in enumerate(rows):
    for j, im in enumerate(row):
        xy = (j * W, i * H) if OPT.get('tall') else (i * W, j * H); sheet.paste(im, xy)
        d.text((xy[0] + 6, xy[1] + 4), '%s %s t=%.2f hips %d chest %d head %d' % (act, views[j], tt, info['yHips'], info['yChest'], info['yHead']), fill=(255, 255, 120))
sheet.save(out, quality=85)
if OPT.get('json'): json.dump({'act': act, 'dur': dur, 'data': data}, open(OPT['json'], 'w'))
print(act, 'dur', dur, 'secs', round(time.time() - t0), 'errors', errs[:3])
for r in data: print(r['t'], 'hips', r['yHips'], 'chest', r['yChest'], 'head', r['yHead'], 'handR', r['handR'], 'handL', r['handL'])
