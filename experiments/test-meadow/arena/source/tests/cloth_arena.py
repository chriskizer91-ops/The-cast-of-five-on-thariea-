#!/usr/bin/env python3
"""cloth_arena.py: Experiment (cloth, Dec 8): camera_test.py with two small changes, for the old/new cloth pictures and checks:
   at=<move>:<t1>/<t2>/... takes a picture at EACH of those seconds after the move begins (named <tag>-<move>-at-<t>), and
   only ?camera=old (not ?korecloth=old) counts as "the old camera".
camera_test.py: the camera pass's check (Dec 7, 2026). One short run of one fight in a browser with no screen.

    python3 -I camera_test.py <arena.html> <WxH> <fight> <io moves,comma> <kore moves,comma> <out folder> [key=value ...]

It steps the fight's clock by hand (window.__battle.step, 0.05 s a step, nothing drawn between pictures), so it does not
wait on a machine that draws one frame a second. For every move that plays (the witches' and the foes') it writes to
<out>/log-<tag>.jsonl one line with: the box round the effect at its biggest (metres), whether that box stayed inside the
part of the screen the menus do not cover for the whole of the move's wide shot, how long each shot lasted, and how far
each witch was turned from the foes. It saves a picture each time the effect grows (the last one kept is its biggest).
Options: log=<file to add the log lines to>   query=?camera=old   tag=name   pics=0|1   max=<seconds of run>   at=<move>:<seconds after it begins> (one picture then)
         stop=<move> (stop after this move has ended)   rest=1 (pictures of the witches waiting: the menu up)
"""
import os, sys, json, time
from playwright.sync_api import sync_playwright
from PIL import Image
page_file = os.path.abspath(sys.argv[1]); W, H = [int(v) for v in sys.argv[2].split('x')]; FIGHT = sys.argv[3]
IO = [m for m in sys.argv[4].split(',') if m and m != '-']; KORE = [m for m in sys.argv[5].split(',') if m and m != '-']; OUT = os.path.abspath(sys.argv[6])
OPT = dict(a.split('=', 1) for a in sys.argv[7:]); TAG = OPT.get('tag', '%s-%dx%d' % (FIGHT, W, H)); PICS = OPT.get('pics', '1') == '1'
MAXS = float(OPT.get('max', 105)); AT = OPT.get('at', ''); STOP = OPT.get('stop', '')
HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = open(os.path.join(HERE, 'arena_test.py')).read().split('SCRIPT = r"""')[1].split('"""')[0]
FLAGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl']
os.makedirs(OUT, exist_ok=True); t0 = time.time(); errors = []
LOG = open(OPT.get('log') or os.path.join(OUT, 'log-%s.jsonl' % TAG), 'a')
def log(o): LOG.write(json.dumps(o) + '\n'); LOG.flush(); print('%4.0fs %s' % (time.time() - t0, json.dumps(o)[:400]), flush=True)
def pic(pg, name):
    pg.screenshot(path='/tmp/cam-%d.png' % os.getpid()); Image.open('/tmp/cam-%d.png' % os.getpid()).convert('RGB').save(os.path.join(OUT, name + '.jpg'), quality=88)
# TEST ONLY: the page's own drawing loop is held (its frames wait), so the clock moves only when the check steps it
HOLD = """(() => { const raf = window.requestAnimationFrame.bind(window); window.__q = []; window.__hold = false;
  window.requestAnimationFrame = (f) => (window.__hold ? (window.__q.push(f), 0) : raf(f)); })()"""
# one chunk of steps; then what the check needs to know, all in one call
SAMPLE = """async ([n, draw]) => { const B = window.__battle; if (!B) return null; await B.step(0.05, n, draw);
  const b = B.beat, s = B.staged, fx = B.fx(false), bx = B.boxes(), nums = B.numbers || [];
  return { t: +B.t.toFixed(2), state: B.state, id: b.id, n: b.n, on: b.on, phase: b.phase, t0: b.t0, actor: b.actor, last: b.last, fx, uiTop: bx.uiTop, enemyBottom: bx.enemyBottom, barBottom: (() => { const st = document.getElementById('stage'); return st && st.classList.contains('cine') ? Math.round(st.clientHeight * 0.09) : 0; })(), w: bx.w, h: bx.h,
    fighters: bx.fighters.map((f) => ({ key: f.key, box: f.box })), facing: B.facing(), tris: B.drawn.triangles, held: !!window.__held, menu: B.menuOpen, left: window.__want ? window.__want.io.length + window.__want.jester.length : 0, done: (window.__done || []).length,
    over: B.state === 'over' }; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=FLAGS)
    ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 600, is_mobile=W < 600, device_scale_factor=1); pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e))); pg.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
    pg.add_init_script(HOLD)
    pg.goto('file://' + page_file + OPT.get('query', ''), wait_until='load', timeout=120000); pg.wait_for_function('!!window.__arena', timeout=60000)
    pg.evaluate("(s) => { try { localStorage.setItem('envoi.sharp', s); localStorage.setItem('mfw.flipbook', '0'); } catch (e) {} }", OPT.get('sharp', '0.75')); pg.evaluate(SCRIPT)
    plan = {'io': IO, 'jester': KORE, 'keepFoe': OPT.get('keep', '1') == '1', 'holdFirst': True, 'strict': False}
    if OPT.get('target'): plan['target'] = OPT['target']
    pg.evaluate("([f, p]) => { window.__battle = null; window.__held = false; window.__arena.start(f, { auto: window.__plan(p) }); }", [FIGHT, plan])
    pg.wait_for_function('!!window.__battle', timeout=120000); pg.evaluate("() => { window.__fastKore && 0; window.__hold = true; window.__battle.turbo = 0; }")
    if OPT.get('setup'): pg.evaluate(OPT['setup'])
    log({'tag': TAG, 'started': round(time.time() - t0, 1), 'query': OPT.get('query', ''), 'size': [W, H]})
    cur = None; moves = []; opened = False; rest_done = False; bow = [False, 0]
    def close(m):
        if not m: return
        m['secs'] = round(m['t1'] - m['t0'], 2); m.pop('lastPicT', None); m.pop('big', None)
        st = pg.evaluate("() => window.__battle ? window.__battle.staged.shots.slice(-4) : []"); m['shots'] = st
        if m.get('cloud_at_end') is None: m['cloud'] = pg.evaluate("() => window.__battle && window.__battle.staged.on ? window.__battle.stagedCloud : null")
        log(m)
    while time.time() - t0 < MAXS:
        s = pg.evaluate(SAMPLE, [2, False])
        if not s: break
        if PICS and OPT.get('story') == '1' and s['last'] == 'bow' and not bow[0] and s['t'] - bow[1] > 0.45: pg.evaluate(SAMPLE, [1, True]); pic(pg, '%s-win-pose' % TAG); bow[0] = True; log({'win_pose': True, 'facing': s['facing']})
        if s['last'] != 'bow': bow[1] = s['t']
        if s['over'] and OPT.get('story') == '1' and PICS and not bow[0] and time.time() - t0 < MAXS - 12: continue      # (the win pose comes after the fight is over: keep stepping until it has been pictured)
        if s['over']: close(cur); cur = None; log({'over': True, 't': s['t']}); break
        if s['held'] and not opened:
            opened = True
            if OPT.get('rest') == '1' and PICS:
                pg.evaluate(SAMPLE, [20, True]); pic(pg, 'rest-%s' % TAG); log({'rest': True, 'facing': s['facing']})
        if OPT.get('stopdone') == '1' and not s['on'] and opened and s['left'] == 0 and len(moves) > 0: close(cur); cur = None; log({'lists_done': True}); break
        key = (s['n'], s['id']) if s['on'] else None
        if cur and (not s['on'] or key != cur['key']):
            close(cur); moves.append(cur)
            if STOP and cur['id'] == STOP: cur = None; break
            cur = None
        if s['on'] and not cur:
            cur = {'key': key, 'id': s['id'], 'actor': s['actor'], 't0': s['t'], 't1': s['t'], 'box': None, 'fits': True, 'over_px': 0, 'samples': 0, 'whole_samples': 0, 'face_max': {}, 'big': 0, 'lastPicT': -9, 'pic': None, 'tris': 0, 'atDone': False}
        if cur:
            cur['t1'] = s['t']; cur['samples'] += 1; cur['tris'] = max(cur['tris'], s['tris'] or 0)
            for f in s['facing']: cur['face_max'][f['key']] = max(cur['face_max'].get(f['key'], 0), f['toFoes'] or 0)
            fx = s['fx']
            if fx and fx.get('box'):
                bx = fx['box']
                if cur['box'] is None: cur['box'] = [bx[0][:], bx[1][:]]
                else: cur['box'] = [[min(a, c) for a, c in zip(cur['box'][0], bx[0])], [max(a, c) for a, c in zip(cur['box'][1], bx[1])]]
                size = max(bx[1][0] - bx[0][0], bx[1][2] - bx[0][2]) + (bx[1][1] - bx[0][1])
                whole = s['phase'] in ('work', 'hit') and s['last'] == 'whole'
                if whole or OPT.get('query', '').find('camera=old') >= 0:
                    cur['whole_samples'] += 1; sc = fx['screen']
                    over = max(0 - sc[0], sc[2] - s['w'], max(0, s.get('barBottom') or 0) - sc[1], sc[3] - s['uiTop'], 0)      # (the top black bar of a big move covers the top of the screen too)
                    if fx.get('behind'): over = max(over, 999)
                    if over > 1:
                        cur['fits'] = False; cur['out_samples'] = cur.get('out_samples', 0) + 1
                        if over > cur['over_px']:
                            cur['over_px'] = over; cur['over_t'] = round(s['t'] - cur['t0'], 2); cur['over_screen'] = sc
                            if PICS and OPT.get('worst') == '1' and over > 6 and s['t'] - cur.get('lastWorstT', -9) > 0.5: pg.evaluate(SAMPLE, [1, True]); pic(pg, '%s-%s-%s-worst' % (TAG, cur['actor'] or 'summon', cur['id'])); cur['lastWorstT'] = s['t']
                if whole and not cur.get('wholeSeen'): cur['wholeSeen'] = True; cur['big'] = 0
                grew = size > cur['big'] * 1.04 + 0.05
                if OPT.get('big') and size > float(OPT['big']):
                    log({'BIG': cur['id'], 't': round(s['t'] - cur['t0'], 2), 'box': bx, 'cam': pg.evaluate("() => window.__battle.DIR.pos.toArray().map((v) => +v.toFixed(1)).concat(window.__battle.DIR.look.toArray().map((v) => +v.toFixed(1)))"), 'objs': pg.evaluate("(m) => window.__battle.fx(true).list.map((o) => ({ n: (o.name + ' ' + o.type + ' ' + o.mat).trim(), s: +Math.max(o.max[0] - o.min[0], o.max[1] - o.min[1], o.max[2] - o.min[2]).toFixed(1), min: o.min, max: o.max })).filter((o) => o.s > m || o.max[1] > 18 || Math.abs(o.max[2]) > 18 || Math.abs(o.min[0]) > 18).sort((a, b) => b.s - a.s).slice(0, 4)", float(OPT['big']) / 2)})
                if grew:
                    cur['big'] = size; cur['big_t'] = round(s['t'] - cur['t0'], 2); cur['big_screen'] = fx['screen']; cur['big_box'] = bx
                    if OPT.get('detail') == '1':
                        cur['top'] = pg.evaluate("() => window.__battle.fx(true).list.map((o) => ({ n: (o.name + ' ' + o.type + ' ' + o.mat).trim(), s: +Math.max(o.max[0] - o.min[0], o.max[1] - o.min[1], o.max[2] - o.min[2]).toFixed(1), min: o.min, max: o.max })).sort((a, b) => b.s - a.s).slice(0, 5)")
                if PICS and not AT and grew and s['t'] - cur['lastPicT'] >= 0.5 and (whole or OPT.get('query', '').find('camera=old') >= 0):
                    pg.evaluate(SAMPLE, [1, True]); name = '%s-%s-%s' % (TAG, cur['actor'] or 'summon', cur['id']); pic(pg, name); cur['pic'] = name; cur['lastPicT'] = s['t']; cur['pic_t'] = round(s['t'] - cur['t0'], 2)
            if PICS and AT and cur['id'] == AT.split(':')[0]:
                for tv in AT.split(':')[1].split('/'):
                    if tv not in cur.setdefault('atSeen', []) and s['t'] - cur['t0'] >= float(tv):
                        pg.evaluate(SAMPLE, [1, True]); name = '%s-%s-at-%s' % (TAG, cur['id'], tv); pic(pg, name); cur['pic'] = name; cur['atSeen'].append(tv)
            if PICS and OPT.get('look') == '1' and s['phase'] == 'act' and not cur.get('lookPic') and s['t'] - cur['t0'] >= 0.45:
                pg.evaluate(SAMPLE, [1, True]); name = '%s-%s-%s-look' % (TAG, cur['actor'] or 'summon', cur['id']); pic(pg, name); cur['lookPic'] = name
    else:
        log({'ran_out_of_time': True, 'in_move': cur and cur['id']})
    if PICS and OPT.get('story') == '1':
        for i in range(40):
            pg.evaluate(SAMPLE, [10, False])
            if pg.evaluate("() => { const e = document.getElementById('end'); return !!e && !e.hidden; }"): break
        pg.evaluate(SAMPLE, [4, True]); pg.wait_for_timeout(600); pic(pg, '%s-end-card' % TAG)
    log({'tag': TAG, 'errors': errors[:5], 'n_errors': len(errors), 'moves': [m['id'] for m in moves], 'done': pg.evaluate("() => (window.__done || []).map((d) => d.who + ':' + d.id + (d.why ? '(' + d.why + ')' : ''))"), 'secs': round(time.time() - t0)})
    b.close()
