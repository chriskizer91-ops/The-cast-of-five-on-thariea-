#!/usr/bin/env python3
"""kore_test.py: Experiment (Kore faces her target, Dec 8, 2026). One short run of one fight in a browser with no screen.

    python3 -I kore_test.py <arena-kore.html> <WxH> <fight> <io moves,comma|-> <kore moves,comma> <out folder> [key=value ...]

It steps the fight's clock by hand (0.05 s a step). While one of Kore's own motions plays it writes, for every step, one
line to <out>/log-<tag>.jsonl: how far her hips, chest and head point from the foe she is aimed at and from the middle of
the foes (degrees, read from her bones), where her hands, head, chest and bells are, and where every piece of her
effects is (so the old side-on casting and the new can be compared piece by piece at the same moment of the same move).
Options: query=?kore=old   tag=name   max=<seconds>   target=<foe key>
         pics=<action>:<sec>[/<sec>...][;<action>:...]   pictures at those moments of that motion of hers (g_rebuke,
              taunt_attack, taunt_heal, g_seal, g_curtain, dance), each from the views in views=game,top,face,side
              (game: the fight's own camera. TEST ONLY views: top = from straight above her and her target;
               face = 1.1 m in front of her head; side = from beside her, level)
         look=1   also a picture of the "look at the caster" shot of each of her moves
         stop=<n>  stop after n of her motions have ended     stopact=<action>  stop when that motion of hers has ended (after=<sec>: and log that much longer)
         all=1    also a line for every step in which she is turned away from her waiting stance (the turn into and out of a cast)
         endpic=1  when the fight is over, a picture of the end card (<tag>-end.jpg); the last log line says how it ended
         seed=<n>  TEST ONLY: the page's random numbers start from n, so an old run and a new run play the very same fight"""
import os, sys, json, time
from playwright.sync_api import sync_playwright
from PIL import Image
page_file = os.path.abspath(sys.argv[1]); W, H = [int(v) for v in sys.argv[2].split('x')]; FIGHT = sys.argv[3]
IO = [m for m in sys.argv[4].split(',') if m and m != '-']; KORE = [m for m in sys.argv[5].split(',') if m and m != '-']; OUT = os.path.abspath(sys.argv[6])
OPT = dict(a.split('=', 1) for a in sys.argv[7:]); TAG = OPT.get('tag', FIGHT); MAXS = float(OPT.get('max', 105))
VIEWS = [v for v in OPT.get('views', 'game,top').split(',') if v]
PICS = {}
for part in [x for x in OPT.get('pics', '').split(';') if x]:
    a, ts = part.split(':'); PICS[a] = [float(x) for x in ts.split('/')]
HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = open(os.path.join(HERE, 'arena_test.py')).read().split('SCRIPT = r"""')[1].split('"""')[0]
FLAGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl']
os.makedirs(OUT, exist_ok=True); t0 = time.time(); errors = []
LOG = open(os.path.join(OUT, 'log-%s.jsonl' % TAG), 'w')
def log(o, show=True):
    LOG.write(json.dumps(o) + '\n'); LOG.flush()
    if show: print('%4.0fs %s' % (time.time() - t0, json.dumps(o)[:330]), flush=True)
HOLD = "(() => { const raf = window.requestAnimationFrame.bind(window); window.__q = []; window.__hold = false; window.requestAnimationFrame = (f) => (window.__hold ? (window.__q.push(f), 0) : raf(f)); })()"
# TEST ONLY: after the fight's own camera has been set for a frame, the check may put the camera somewhere else for one picture
VIEW = """() => { const B = window.__battle, D = B.DIR, orig = D.frame; window.__view = null;
  D.frame = function (rdt) { const r = orig.call(D, rdt), V = window.__view; if (V) { const cam = B.F.jester.m.camera; cam.fov = V.fov; cam.position.set(V.pos[0], V.pos[1], V.pos[2]); cam.up.set(0, 1, 0); cam.lookAt(V.look[0], V.look[1], V.look[2]); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); } return r; };
  window.__setView = (name) => { const f = B.F.jester, J = f.m.raw, SK = J.debug.SK, v = new THREE.Vector3(), q = new THREE.Quaternion();
    if (!name || name === 'game') { window.__view = null; return; }
    const aim = window.__aim || B.F[Object.keys(B.F).find((k) => B.F[k].side === 'foe' && B.F[k].m.root.visible)], tp = aim ? aim.pos : { x: f.pos.x + 3, z: f.pos.z };
    let dx = tp.x - f.pos.x, dz = tp.z - f.pos.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    { const ang = f.kfT != null ? f.kfT : f.tyaw !== f.home.yaw ? f.tyaw + Math.PI / 2 : null; if (ang != null) { dx = Math.sin(ang); dz = Math.cos(ang); } }      // (while she is aimed: the line to what she is aimed at, not to the first foe)
    if (name === 'top') { const mx = f.pos.x + dx * 1.0, mz = f.pos.z + dz * 1.0; window.__view = { fov: 30, pos: [mx - dx * 0.02, 7, mz - dz * 0.02], look: [mx, 0, mz] }; }
    else if (name === 'side') { const io = B.F.io, sgn = io && ((io.pos.x - f.pos.x) * dz - (io.pos.z - f.pos.z) * dx) > 0 ? -1 : 1; /* from the side Io is not on */ window.__view = { fov: 30, pos: [f.pos.x + dx * 0.3 + sgn * dz * 7.5, 1.5, f.pos.z + dz * 0.3 - sgn * dx * 7.5], look: [f.pos.x + dx * 0.3, 1.05, f.pos.z + dz * 0.3] }; }
    else if (name === 'face') { SK.head.getWorldPosition(v); SK.head.getWorldQuaternion(q); const fw = new THREE.Vector3(0, 0, 1).applyQuaternion(q); fw.y = 0; fw.normalize(); const hy = v.y + 0.07; window.__view = { fov: 30, pos: [v.x + fw.x * 1.15, hy, v.z + fw.z * 1.15], look: [v.x, hy - 0.02, v.z] }; }
  }; }"""
SAMPLE = """async ([n]) => { const B = window.__battle; if (!B) return null; await B.step(0.05, n, false);
  const b = B.beat, f = B.F.jester, J = f.m.raw, r3 = (v) => [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)], v = new THREE.Vector3();
  const o = { t: +B.t.toFixed(2), id: b.id, on: b.on, phase: b.phase, t0: b.t0, actor: b.actor, last: b.last, action: J.action || '', at: +(+J.time).toFixed(2), busy: !!J.busy, over: B.state === 'over', held: !!window.__held,
    left: window.__want ? window.__want.io.length + window.__want.jester.length : 0, face: B.facing().find((k) => k.key === 'jester'), pos: [+f.pos.x.toFixed(3), +f.pos.z.toFixed(3)], yaw: +f.yaw.toFixed(4), tris: B.drawn.triangles };
  const aim = f.kfT != null || f.tyaw !== f.home.yaw ? null : null; o.foes = Object.keys(B.F).filter((k) => B.F[k].side === 'foe' && B.F[k].m.root.visible).map((k) => [k, +B.F[k].pos.x.toFixed(3), +B.F[k].pos.z.toFixed(3)]);
  { const q = new THREE.Quaternion(), SK = J.debug.SK, yw = (b) => { SK[b].getWorldQuaternion(q); v.set(0, 0, 1).applyQuaternion(q); return +(Math.atan2(v.x, v.z) * 180 / Math.PI).toFixed(1); };
    o.sw = { chest: yw('spine3'), hips: yw('hips'), head: yw('head'), turn: +(+(J.turn || 0) * 180 / Math.PI).toFixed(1), root: +(f.yaw * 180 / Math.PI).toFixed(1), tyaw: +(f.tyaw * 180 / Math.PI).toFixed(1), home: +(f.home.yaw * 180 / Math.PI).toFixed(1) };
    SK.footR.getWorldPosition(v); o.sw.fR = r3(v); SK.footL.getWorldPosition(v); o.sw.fL = r3(v); J.anchor('handR', v); o.sw.hR = r3(v); J.anchor('handL', v); o.sw.hL = r3(v); SK.head.getWorldPosition(v); o.sw.hd = r3(v); }
  if (o.action) { o.anc = {}; for (const a of ['handR', 'handL', 'tipL', 'bells', 'chest', 'head', 'hips', 'feet']) o.anc[a] = r3(J.anchor(a, v));
    for (const bn of ['footR', 'footL', 'head']) { J.debug.SK[bn].getWorldPosition(v); o.anc['b_' + bn] = r3(v); }
    o.fx = []; J.fx.children.forEach((c, i) => { if (!c.visible || c.isPoints) return; c.getWorldPosition(v); o.fx.push([i, +v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3), +(c.scale.x).toFixed(3)]); });
    o.box = (B.fx(false) || {}).box || null; }
  return o; }"""
def pic(pg, name, view):
    pg.evaluate("(v) => { document.body.classList.toggle('kt-hide', v !== 'game'); const io = window.__battle.F.io; window.__ioWas = io.m.root.visible; if (v === 'side') io.m.root.visible = false; /* TEST ONLY: Io stands in the side view's line of sight */ window.__setView(v); window.__battle.draw(); io.m.root.visible = window.__ioWas; }", view)      # (the test's own views are taken without the menus)
    pg.screenshot(path='/tmp/kore-%d.png' % os.getpid()); Image.open('/tmp/kore-%d.png' % os.getpid()).convert('RGB').save(os.path.join(OUT, name + '.jpg'), quality=90)
    pg.evaluate("() => { window.__setView(null); document.body.classList.remove('kt-hide'); }")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=FLAGS)
    ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 600, is_mobile=W < 600, device_scale_factor=1); pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e))); pg.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
    pg.add_init_script(HOLD)
    # TEST ONLY: seed=<n> gives the page a fixed run of "random" numbers, so two runs (old casting, new casting) play the very same fight, blow for blow
    if OPT.get('seed'): pg.add_init_script("(() => { let a = %d >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })()" % int(OPT['seed']))
    pg.goto('file://' + page_file + OPT.get('query', ''), wait_until='load', timeout=120000); pg.wait_for_function('!!window.__arena', timeout=60000)
    pg.evaluate("(s) => { try { localStorage.setItem('envoi.sharp', s); localStorage.setItem('mfw.flipbook', '0'); } catch (e) {} }", OPT.get('sharp', '1')); pg.evaluate(SCRIPT)
    plan = {'io': IO, 'jester': KORE, 'keepFoe': True, 'holdFirst': True, 'strict': False}
    if OPT.get('target'): plan['target'] = OPT['target']
    pg.evaluate("([f, p]) => { window.__battle = null; window.__held = false; window.__arena.start(f, { auto: window.__plan(p) }); }", [FIGHT, plan])
    pg.wait_for_function('!!window.__battle', timeout=120000); pg.evaluate("() => { window.__hold = true; window.__battle.turbo = 0; }"); pg.evaluate(VIEW)
    pg.add_style_tag(content='.kt-hide .coven-battle *:not(canvas):not(:has(canvas)) { visibility: hidden !important }')
    log({'tag': TAG, 'started': round(time.time() - t0, 1), 'query': OPT.get('query', ''), 'size': [W, H], 'kore': pg.evaluate("() => window.ARENA_KORE")})
    cur = None; ended = 0; done_pics = set(); look_done = set(); nsteps = 0
    while time.time() - t0 < MAXS:
        s = pg.evaluate(SAMPLE, [1]); nsteps += 1
        if not s: break
        if s['over']: log({'over': True, 't': s['t']}); break
        a = s['action'] if s['busy'] else ''
        if OPT.get('look') == '1' and s['on'] and s['actor'] == 'jester' and s['phase'] == 'act' and s['t'] - s['t0'] >= 0.45 and (s['id'], s['t0']) not in look_done:
            look_done.add((s['id'], s['t0'])); pic(pg, '%s-look-%s' % (TAG, s['id']), 'game')
            log({'look': s['id'], 'face': s['face'], 'screen': pg.evaluate("() => { const B = window.__battle, f = B.F.jester, c = f.m.anchor('head', new THREE.Vector3()); return B.screenOf(c.x, c.y, c.z); }")})
        if cur and a != cur['a']:
            log({'end': cur['a'], 'steps': cur['n'], 'move': cur['id']}); ended += 1; was = cur['a']; cur = None
            if OPT.get('stopact') == was:
                if OPT.get('after'):
                    for i in range(int(float(OPT['after']) / 0.05)):
                        s2 = pg.evaluate(SAMPLE, [1]); log({'sw': s2['sw'], 't': s2['t'], 'a': s2['action'] if s2['busy'] else '', 'at': s2['at'], 'after': True}, show=False)
                break
            if OPT.get('stop') and ended >= int(OPT['stop']): break
        if a and not cur: cur = {'a': a, 'n': 0, 'id': s['id']}; log({'begin': a, 'move': s['id'], 't': s['t'], 'foes': s['foes'], 'pos': s['pos']})
        if OPT.get('all') == '1' and (s['sw']['turn'] != 0 or abs(s['sw']['root'] - s['sw']['home']) > 0.05 or s['busy']): log({'sw': s['sw'], 't': s['t'], 'a': a, 'at': s['at']}, show=False)
        if cur:
            cur['n'] += 1; log({'a': a, 'at': s['at'], 'sw': s['sw'], 'face': s['face'], 'anc': s.get('anc'), 'fx': s.get('fx'), 'box': s.get('box'), 'yaw': s['yaw'], 'beat': [s['id'], s['phase'], s['last']]}, show=False)
            for tt in PICS.get(a, []):
                if s['at'] >= tt - 1e-6 and (a, tt, cur['id']) not in done_pics:
                    done_pics.add((a, tt, cur['id']))
                    for vw in VIEWS: pic(pg, '%s-%s-%s-%s' % (TAG, a, ('%.2f' % tt).replace('.', '_'), vw), vw)
                    scr = pg.evaluate("() => { const B = window.__battle, f = B.F.jester; B.draw(); const c = f.m.anchor('chest', new THREE.Vector3()), o = { kore: B.screenOf(c.x, c.y, c.z), foes: {} }; for (const k of Object.keys(B.F)) if (B.F[k].side === 'foe' && B.F[k].m.root.visible) o.foes[k] = B.screenOf(B.F[k].pos.x, B.F[k].tall * 0.5, B.F[k].pos.z); return o; }")
                    log({'pic': a, 'at': s['at'], 'want': tt, 'face': s['face'], 'screen': scr, 'foes': s['foes'], 'pos': s['pos']})
    else:
        log({'ran_out_of_time': True, 'in': cur and cur['a']})
    outcome = pg.evaluate("() => { const B = window.__battle; return B && B.state === 'over' && B.result ? B.result.outcome : null; }")
    if OPT.get('endpic') == '1' and outcome:
        for i in range(40):
            pg.evaluate(SAMPLE, [10])
            if pg.evaluate("() => { const e = document.getElementById('end'); return !!e && !e.hidden; }"): break
        pg.evaluate("() => window.__battle.draw()"); pg.wait_for_timeout(500); pg.screenshot(path='/tmp/kore-%d.png' % os.getpid()); Image.open('/tmp/kore-%d.png' % os.getpid()).convert('RGB').save(os.path.join(OUT, TAG + '-end.jpg'), quality=88)
    log({'tag': TAG, 'outcome': outcome, 'errors': errors[:5], 'n_errors': len(errors), 'steps': nsteps, 'done': pg.evaluate("() => (window.__done || []).map((d) => d.who + ':' + d.id + (d.why ? '(' + d.why + ')' : ''))"), 'secs': round(time.time() - t0)})
    b.close()
