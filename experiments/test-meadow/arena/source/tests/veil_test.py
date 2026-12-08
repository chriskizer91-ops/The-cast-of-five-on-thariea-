#!/usr/bin/env python3
"""veil_test.py <arena.html> <out folder> [query]: Kore's face veil in the fight (Dec 7, 2026; Chris: "Kores veil is flopping so
much when she moves that her face ends up showing"). The Rotwarden fight, Kore playing Attack Taunt, Gilded Rebuke, her
trance dance and Curtain Call, and being hit. The clock is stepped 0.1 s a frame (as at 10 frames a second; the page itself
never takes a step longer than 0.05 s, so this is harsher than a real slow phone). TEST ONLY: the camera is held on her
face, 1.1 m in front of her head, and the director's own shots are switched off for the run. A close picture is saved each
time her head moves faster than it has yet in that move (the last one kept is the liveliest moment), and the frame after."""
import os, sys, json, time
from playwright.sync_api import sync_playwright
from PIL import Image
page_file = os.path.abspath(sys.argv[1]); OUT = os.path.abspath(sys.argv[2]); Q = sys.argv[3] if len(sys.argv) > 3 else ''
TAG = sys.argv[4] if len(sys.argv) > 4 else 'veil'
HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = open(os.path.join(HERE, 'arena_test.py')).read().split('SCRIPT = r"""')[1].split('"""')[0]
FLAGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl']
os.makedirs(OUT, exist_ok=True); t0 = time.time(); errors = []
LOG = open(os.path.join(OUT, 'log-%s.jsonl' % TAG), 'a')
def log(o): LOG.write(json.dumps(o) + '\n'); LOG.flush(); print('%4.0fs %s' % (time.time() - t0, json.dumps(o)[:300]), flush=True)
def pic(pg, name): pg.evaluate("() => window.__battle.draw()"); pg.screenshot(path='/tmp/veil-%d.png' % os.getpid()); Image.open('/tmp/veil-%d.png' % os.getpid()).convert('RGB').save(os.path.join(OUT, name + '.jpg'), quality=90)
HOLD = "(() => { const raf = window.requestAnimationFrame.bind(window); window.__q = []; window.__hold = false; window.requestAnimationFrame = (f) => (window.__hold ? (window.__q.push(f), 0) : raf(f)); })()"
FACE = """() => { const B = window.__battle, D = B.DIR, f = B.F.jester, orig = D.frame, v = new THREE.Vector3();
  B.stagedSet.on = false; B.framing.cuts.on = false; window.__head = new THREE.Vector3(); f.m.anchor('head', window.__head);
  D.frame = function (rdt) { f.m.anchor('head', v); const yaw = f.m.root.rotation.y, d = 1.1; D.followF = null; D.trackF = null;
    D.pos.set(v.x + Math.sin(yaw) * d, v.y - 0.06, v.z + Math.cos(yaw) * d); D.to.pos.copy(D.pos); D.look.set(v.x, v.y - 0.04, v.z); D.to.look.copy(D.look); D.fov = D.to.fov = 30; return orig.call(D, rdt); }; }"""
STEP = """async () => { const B = window.__battle; await B.step(0.1, 1, false, true); const f = B.F.jester, v = new THREE.Vector3(); f.m.anchor('head', v);
  const sp = v.distanceTo(window.__head) / 0.1; window.__head.copy(v); const b = B.beat;
  return { t: +B.t.toFixed(2), id: b.id, on: b.on, actor: b.actor, speed: +sp.toFixed(2), action: f.m.action || '', busy: !!f.m.busy, over: B.state === 'over', left: window.__want.io.length + window.__want.jester.length, sheer: f.m.veil ? f.m.veil.sheer : null }; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=FLAGS)
    pg = b.new_context(viewport={'width': 560, 'height': 640}, device_scale_factor=1).new_page()
    pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e))); pg.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
    pg.add_init_script(HOLD); pg.goto('file://' + page_file + Q, wait_until='load', timeout=120000); pg.wait_for_function('!!window.__arena', timeout=60000)
    pg.evaluate("() => { try { localStorage.setItem('envoi.sharp', '1'); localStorage.setItem('mfw.flipbook', '0'); } catch (e) {} }"); pg.evaluate(SCRIPT)
    plan = {'io': ['defend', 'defend', 'defend'] if len(sys.argv) <= 5 else ['defend'], 'jester': sys.argv[5].split(',') if len(sys.argv) > 5 else ['jab', 'doom', 'curtain'], 'keepFoe': True, 'holdFirst': True}      # a fifth argument: Kore's own list of moves
    pg.evaluate("([f, p]) => { window.__battle = null; window.__arena.start(f, { auto: window.__plan(p) }); }", ['tough', plan])
    pg.wait_for_function('!!window.__battle', timeout=120000); pg.evaluate("() => { window.__hold = true; window.__battle.turbo = 0; }"); pg.evaluate(FACE)
    best = {}; after = None; n = 0
    while time.time() - t0 < float(os.environ.get('MAXS', 110)):
        s = pg.evaluate(STEP); n += 1
        if s['over']: break
        key = ('hit' if s['action'].startswith('hit') else s['action']) if (s['busy'] and s['action']) else None      # which of her own motions is playing (g_rebuke, taunt_attack, dance, g_curtain; hit: struck)
        if after: pic(pg, '%s-%s-b' % (TAG, after)); after = None
        if key and s['speed'] > best.get(key, 0.08) * 1.15:
            best[key] = s['speed']; pic(pg, '%s-%s-a' % (TAG, key)); after = key; log({'move': key, 't': s['t'], 'head_speed_m_s': s['speed'], 'action': s['action'], 'sheer': s['sheer']})
    log({'tag': TAG, 'steps': n, 'best': best, 'errors': errors[:5], 'n_errors': len(errors), 'secs': round(time.time() - t0)})
    b.close()
