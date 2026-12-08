#!/usr/bin/env python3
"""chan.py: TEST ONLY. Prints the ranges of the pose channels over each of Kore's casts (what the authored poses do)."""
import sys, os, json
from playwright.sync_api import sync_playwright
FLAGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl']
JS = """(a) => { const J = lab.J, C = J.debug.cur, out = {}, R = J.debug.REST; lab.play(a); const D = J.ACTIONS[a].dur; let n = 0; const rows = [];
  for (let t = 0; t < D - 0.05; t += 0.05) { lab.step(1); n++; for (const k of ['hip', 'hipR', 'sp', 'hd', 'hR', 'hL', 'ftR', 'ftL']) { const v = C[k]; out[k] = out[k] || v.map(() => [9, -9]); v.forEach((x, i) => { const d = (k[0] === 'f') ? x : x; out[k][i][0] = Math.min(out[k][i][0], x); out[k][i][1] = Math.max(out[k][i][1], x); }); }
    if (n % 4 === 0) rows.push([+J.time.toFixed(2), C.hipR.map((x) => +x.toFixed(2)), C.sp.map((x) => +x.toFixed(2)), C.hd.map((x) => +x.toFixed(2)), C.hR.map((x) => +x.toFixed(2)), C.hL.map((x) => +x.toFixed(2)), C.hip.map((x) => +x.toFixed(2)), C.ftR.slice(0, 4).map((x) => +x.toFixed(2)), C.ftL.slice(0, 4).map((x) => +x.toFixed(2)), +J.spin.toFixed(2)]); }
  for (const k in out) out[k] = out[k].map((r) => r.map((x) => +x.toFixed(2))); return { dur: D, out, rows }; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=FLAGS)
    pg = b.new_context(viewport={'width': 200, 'height': 200}).new_page()
    pg.goto('file://' + os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lab.html') + '?w=lightest', wait_until='load', timeout=120000); pg.wait_for_function('!!window.lab', timeout=120000)
    res = {}
    for a in sys.argv[1].split(','):
        r = pg.evaluate(JS, a); res[a] = r; print('==', a, 'dur', r['dur'])
        for k, v in r['out'].items(): print('  ', k, v)
        pg.evaluate("() => lab.step(20)")
    json.dump(res, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'base', 'chan.json'), 'w'))
    b.close()
