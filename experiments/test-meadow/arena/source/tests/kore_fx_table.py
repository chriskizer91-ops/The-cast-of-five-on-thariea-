#!/usr/bin/env python3
"""kore_fx_table.py <lab-fx.json> [out.json]: Experiment (Kore faces her target, Dec 8, 2026). From the pose lab's record of every
effect piece at every 0.05 s of each cast, played side-on (old) and facing her target (new) with the same random numbers:
each piece at each moment is put in one of three kinds, and the most any piece of that kind moved is given.
  stayed    it is where it was (within 3 cm): a piece placed on the ground, in the air or at her target
  rides     it moved exactly as one part of her did (a hand, fingertip, her bells, chest, head, hips): it is still on that part
  between   neither: a piece hung between two parts of her (between her hands, on the bell chain), or on its way from her to her target"""
import sys, json, math
R = json.load(open(sys.argv[1]))
def dist(a, b): return math.sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))
ANC = ['handR', 'handL', 'tipR', 'tipL', 'bells', 'chest', 'head', 'hips', 'feet', 'b_head', 'b_spine3', 'b_hips']
out = []
for name, r in R.items():
    st = {'stayed': [0, 0.0], 'rides': [0, 0.0], 'between_near': [0, 0.0], 'between_far': [0, 0.0]}; worst = {}; far_max = 0; far_at = None; n = 0; pieces = set(); land = 0
    for ra, rb in zip(r['rows_old'], r['rows_new']):
        fb = {q[0]: q for q in rb['fx']}
        for q in ra['fx']:
            w = fb.get(q[0])
            if not w: continue
            n += 1; pieces.add(q[0]); pa, pb = q[1:4], w[1:4]; mv = dist(pa, pb); from_her = math.hypot(pa[0], pa[2])
            if mv < 0.03: k = 'stayed'
            else:
                off = min(dist([x - y for x, y in zip(pb, rb['anc'][a])], [x - y for x, y in zip(pa, ra['anc'][a])]) for a in ANC)
                k = 'rides' if off < 0.03 else ('between_near' if from_her < 1.5 else 'between_far')
            st[k][0] += 1
            if mv > st[k][1]: st[k][1] = mv; worst[k] = [ra['at'], q[0], [round(x, 2) for x in pa], [round(x, 2) for x in pb]]
            if from_her >= 4.0: land = max(land, mv)          # at her target (it stands 6.4 m off in the lab)
    row = {'action': name, 'move': r['label'], 'pieces': len(pieces), 'looks': n, 'stayed_pct': round(100 * st['stayed'][0] / max(1, n), 1), 'rides_pct': round(100 * st['rides'][0] / max(1, n), 1),
           'between_pct': round(100 * (st['between_near'][0] + st['between_far'][0]) / max(1, n), 1), 'rides_moved_cm': round(st['rides'][1] * 100), 'between_near_her_moved_cm': round(st['between_near'][1] * 100),
           'between_on_the_way_moved_cm': round(st['between_far'][1] * 100, 1), 'at_target_moved_cm': round(land * 100, 1), 'worst': worst}
    out.append(row)
    print('%-28s %3d pieces, %5d looks: stayed %5.1f%% | rides a part of her %5.1f%% (that part moved up to %d cm) | between %4.1f%% (near her up to %d cm, on the way to the foe up to %.1f cm) | at the foe: %.1f cm' % (
        r['label'], row['pieces'], n, row['stayed_pct'], row['rides_pct'], row['rides_moved_cm'], row['between_pct'], row['between_near_her_moved_cm'], row['between_on_the_way_moved_cm'], row['at_target_moved_cm']))
    for k, v in worst.items():
        if k != 'stayed': print('      most-moved %s: at %.2f s piece %d %s -> %s' % (k, v[0], v[1], v[2], v[3]))
if len(sys.argv) > 2: json.dump(out, open(sys.argv[2], 'w'), indent=1)
