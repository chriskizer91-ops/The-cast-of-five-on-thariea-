#!/usr/bin/env python3
"""rest_test.py <arena.html> <WxH> <out folder> <tag> [query]: the witches while they wait (the camera pass, Dec 7, 2026).
The two-Glowcap fight with a real menu (no pretend player): a picture and each witch's angle from the foes with the menu
up; then one Glowcap is felled and the next menu is pictured and measured again (does she turn to the one that is left?)."""
import os, sys, json, time
from playwright.sync_api import sync_playwright
from PIL import Image
page_file = os.path.abspath(sys.argv[1]); W, H = [int(v) for v in sys.argv[2].split('x')]; OUT = os.path.abspath(sys.argv[3]); TAG = sys.argv[4]; Q = sys.argv[5] if len(sys.argv) > 5 else ''
FLAGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl']
os.makedirs(OUT, exist_ok=True); t0 = time.time(); errors = []
LOG = open(os.path.join(OUT, 'log-rest-%s.jsonl' % TAG), 'a')
def log(o): LOG.write(json.dumps(o) + '\n'); LOG.flush(); print('%4.0fs %s' % (time.time() - t0, json.dumps(o)[:500]), flush=True)
def pic(pg, name): pg.screenshot(path='/tmp/rest-%d.png' % os.getpid()); Image.open('/tmp/rest-%d.png' % os.getpid()).convert('RGB').save(os.path.join(OUT, name + '.jpg'), quality=88)
HOLD = """(() => { const raf = window.requestAnimationFrame.bind(window); window.__q = []; window.__hold = false;
  window.requestAnimationFrame = (f) => (window.__hold ? (window.__q.push(f), 0) : raf(f)); })()"""
STEP = """async ([n, draw]) => { const B = window.__battle; await B.step(0.05, n, draw); const bx = B.boxes();
  return { t: +B.t.toFixed(2), menu: B.menuOpen, state: B.state, facing: B.facing(), uiTop: bx.uiTop, h: bx.h, fighters: bx.fighters.map((f) => ({ key: f.key, box: f.box })), shot: B.beat.last, on: B.beat.on,
    cmds: [...document.querySelectorAll('#cmd button')].map((b) => b.textContent.trim()).slice(0, 8) }; }"""
def to_menu(pg, limit=60):
    while time.time() - t0 < limit:
        s = pg.evaluate(STEP, [4, False])
        if s['menu'] and not s['on']: return s
    return None
def covered(s): return {f['key']: max(0, f['box'][3] - s['uiTop']) for f in s['fighters']}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=FLAGS)
    ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 600, is_mobile=W < 600, device_scale_factor=1); pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e))); pg.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
    pg.add_init_script(HOLD); pg.goto('file://' + page_file + Q, wait_until='load', timeout=120000); pg.wait_for_function('!!window.__arena', timeout=60000)
    pg.evaluate("() => { try { localStorage.setItem('envoi.sharp', '0.75'); localStorage.setItem('mfw.flipbook', '0'); } catch (e) {} }")
    pg.evaluate("() => { window.__battle = null; window.__arena.start('pair'); }"); pg.wait_for_function('!!window.__battle', timeout=120000)
    pg.evaluate("() => { window.__hold = true; window.__battle.turbo = 0; }")
    s = pg.evaluate(STEP, [24, True]); pic(pg, 'opening-%s' % TAG); log({'opening': True, 't': s['t'], 'facing': s['facing']})
    s = to_menu(pg)
    if s:
        s = pg.evaluate(STEP, [30, True]); pic(pg, 'waiting-1-%s' % TAG); log({'waiting': 1, 'facing': s['facing'], 'menu_covers_px': covered(s), 'cmds': s['cmds'], 'uiTop': s['uiTop']})
        pg.evaluate("""() => { const B = window.__battle; B.auto = function (E, s) { B.auto = null; const f = E.living('foe')[1]; B.weaken(1, f.key); return [s.unit.id === 'io' ? 'attack' : 'rebuke', f.key]; }; B.pick('defend'); }""")
        pg.evaluate(STEP, [10, False]); s = to_menu(pg, 100)
        if s:
            s = pg.evaluate(STEP, [30, True]); pic(pg, 'waiting-2-one-foe-left-%s' % TAG); log({'waiting': 2, 'one_foe_left': True, 'facing': s['facing'], 'menu_covers_px': covered(s), 'cmds': s['cmds']})
    log({'tag': TAG, 'errors': errors[:5], 'n_errors': len(errors), 'secs': round(time.time() - t0)})
    b.close()
