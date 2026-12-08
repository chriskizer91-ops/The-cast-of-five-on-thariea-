#!/usr/bin/env python3
"""lab_fx.py [out.json]: TEST ONLY (Kore faces her target, Dec 8, 2026). In the pose lab (Kore alone, her target 6.4 m to her
left as the Rotwarden stands in the arena, the same "random" numbers each time), each of her casts is played twice, side-on
(turn 0) and facing her target (turn a quarter), and every piece of her effects is compared at every 0.05 s:
  - a piece that rides on her (within 25 cm of a hand, her bells, chest, head, hips or feet): is it still on that same
    part of her, and how far has that part moved;
  - any other piece (placed on the ground, in the air, or at her target): how far it moved (it should not)."""
import sys, os, json, math
from playwright.sync_api import sync_playwright
FLAGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl']
RUN = """([name, turn, dist]) => { const J = lab.J, v = new THREE.Vector3(), r3 = (p) => [+p.x.toFixed(4), +p.y.toFixed(4), +p.z.toFixed(4)];
  let a = 12345; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  J.reset(); J.turn = 0; J.targetDist = dist; J.game.others = [{ x: 5.0, z: 2.6, h: 1.2 }]; J.game.friends = []; J.game.fates = []; J.game.catches = 0;
  window.__T = 100; const step = () => { window.__T += 0.05; J.animate(0, 0, window.__T, 0.05); };
  for (let i = 0; i < 20; i++) step();
  // (the host turns her frame side-on and her body back in step, so on the field the turn is already whole when the cast begins)
  J.turn = turn; for (let i = 0; i < 6; i++) step();
  J.play(name, true); const D = J.ACTIONS[name].dur, rows = [];
  for (let t = 0; t < D + 0.3; t += 0.05) { step(); const o = { at: +(+J.time).toFixed(2), act: J.action, anc: {}, fx: [], pts: [] };
    for (const k of ['handR', 'handL', 'tipR', 'tipL', 'bells', 'chest', 'head', 'hips', 'feet', 'hit']) o.anc[k] = r3(J.anchor(k, v));
    for (const b of ['footR', 'footL', 'head', 'spine3', 'hips']) { J.debug.SK[b].getWorldPosition(v); o.anc['b_' + b] = r3(v); }
    J.fx.children.forEach((c, i) => { if (!c.visible) return; if (c.isPoints) return; c.getWorldPosition(v); o.fx.push([i].concat(r3(v), [+c.scale.x.toFixed(3)])); });
    rows.push(o); }
  return { dur: D, rows }; }"""
ANC = ['handR', 'handL', 'tipR', 'tipL', 'bells', 'chest', 'head', 'hips', 'feet']
def dist(a, b): return math.sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))
res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=FLAGS)
    pg = b.new_context(viewport={'width': 200, 'height': 200}).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://' + os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lab.html') + '?w=lightest', wait_until='load', timeout=120000); pg.wait_for_function('!!window.lab', timeout=120000)
    for name, label in [('g_rebuke', 'Gilded Rebuke'), ('taunt_attack', 'Attack Taunt'), ('taunt_heal', 'Heal Taunt'), ('g_seal', 'Sealed Fate'), ('g_curtain', 'Curtain Call'), ('dance', 'Her trance (the Doom Dance)')]:
        pg.evaluate(RUN, [name, 0, 6.4]); N = pg.evaluate(RUN, [name, math.pi / 2, 6.4]); O = pg.evaluate(RUN, [name, 0, 6.4]); O2 = pg.evaluate(RUN, [name, 0, 6.4])      # (each run follows a whole play of the same move, so left-over effect pieces start alike)
        def cmp(A, B):
            ride_off = 0; ride_move = 0; free = 0; free_far = 0; pieces = set(); riders = set(); worst = None; nfree = set()
            for ra, rb in zip(A['rows'], B['rows']):
                fb = {q[0]: q for q in rb['fx']}
                for q in ra['fx']:
                    w = fb.get(q[0])
                    if not w: continue
                    pieces.add(q[0]); pa, pb = q[1:4], w[1:4]
                    near = min(ANC, key=lambda k: dist(pa, ra['anc'][k])); dn = dist(pa, ra['anc'][near])
                    if dn < 0.25:
                        riders.add(q[0]); off = dist([x - y for x, y in zip(pb, rb['anc'][near])], [x - y for x, y in zip(pa, ra['anc'][near])])
                        ride_off = max(ride_off, off); mv = dist(pa, pb)
                        if mv > ride_move: ride_move = mv; worst = [ra['at'], near, round(mv * 100, 1)]
                    else:
                        nfree.add(q[0]); d = dist(pa, pb)
                        if math.hypot(pa[0], pa[2]) > 1.5: free_far = max(free_far, d)
                        else:
                            if d > free: free = d; fw = [ra['at'], q[0], [round(x, 2) for x in pa], [round(x, 2) for x in pb]]
            return {'pieces': len(pieces), 'riding': len(riders), 'riding_off_its_part_cm': round(ride_off * 100, 1), 'riding_part_moved_cm': round(ride_move * 100, 1), 'riding_worst': worst,
                    'placed': len(nfree), 'placed_near_her_moved_cm': round(free * 100, 1), 'placed_near_worst': locals().get('fw'), 'placed_away_moved_cm': round(free_far * 100, 1)}
        r = {'label': label, 'old_vs_new': cmp(O, N), 'old_vs_old_again': cmp(O, O2)}
        # where the hand that throws is at the moments the game's blows land (hits), old and new
        res[name] = r; print(label); print('   old vs new      ', r['old_vs_new']); print('   old vs old again', r['old_vs_old_again'], flush=True)
        res[name]['rows_old'] = O['rows']; res[name]['rows_new'] = N['rows']
    b.close()
print('errors', errs[:3])
if len(sys.argv) > 1: json.dump(res, open(sys.argv[1], 'w'))
