#!/usr/bin/env python3
"""kore_compare.py <logs folder> [out.json]: Experiment (Kore faces her target, Dec 8, 2026). Reads kore_test.py's logs of the old
side-on casting (old-*.jsonl) and the new (new-*.jsonl) and compares each of her motions at the same moments:
how far her body points from her target, how far each piece of her effects moved, and how fast she and her hands move."""
import sys, os, json, math, glob
D = sys.argv[1]
def load(tag):
    acts = {}; cur = None
    for line in open(os.path.join(D, 'log-%s.jsonl' % tag)):
        o = json.loads(line)
        if 'begin' in o: cur = {'begin': o, 'rows': []}; acts.setdefault(o['begin'], []).append(cur)
        elif 'a' in o and 'face' in o and cur: cur['rows'].append(o)
    return acts
def dist(a, b): return math.sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))
WHICH = [('g_rebuke', 'A', 'Gilded Rebuke'), ('g_rebuke', 'P', 'Gilded Rebuke at a foe off to one side'), ('taunt_attack', 'A', 'Attack Taunt'), ('taunt_heal', 'A', 'Heal Taunt'), ('g_seal', 'E', 'Sealed Fate'), ('g_curtain', 'D', 'Curtain Call'),
         ('dance', 'B', 'Her trance (the Doom Dance)'), ('hit_laugh', 'A', 'Being hit (laughing)'), ('hit_dust', 'A', 'Being hit (dusting off)'), ('hit_dust', 'B', 'Being hit (dusting off)'), ('hit_dust', 'P', 'Being hit (dusting off)')]
out = []
for act, run, name in WHICH:
    try: O = load('old-' + run)[act][0]; N = load('new-' + run)[act][0]
    except Exception as e: print('missing', act, run, e); continue
    aimed = act.startswith('g_') or act.startswith('taunt')
    def body(rows):
        ks = ('hipsAim', 'chestAim', 'headAim') if aimed else ('hips', 'chest', 'head')
        # (the first 0.3 s and the last 0.3 s are the turn into and out of the cast; the cast itself is what is judged)
        T = rows[-1]['at']; mid = [r for r in rows if 0.3 <= r['at'] <= T - 0.3 and r['face']['body'][ks[0]] is not None] or rows
        g = lambda k: [r['face']['body'][k] for r in mid if r['face']['body'][k] is not None]
        out = {k.replace('Aim', ''): {'max': max(g(k)), 'mean': round(sum(g(k)) / len(g(k)))} for k in ks if g(k)}
        if aimed: mm = [r['face']['body']['chest'] for r in mid if r['face']['body']['chest'] is not None]; out['chest_to_middle_of_foes'] = {'max': max(mm), 'mean': round(sum(mm) / len(mm))}
        return out
    bo, bn = body(O['rows']), body(N['rows'])
    # effect pieces, matched by which piece and the moment of the move
    on = {round(r['at'], 2): r for r in N['rows']}; pos = N['begin']['pos']; foes = N['begin']['foes']
    near_max = far_max = 0; near_at = far_at = None; npieces = set(); hand = {'handR': 0, 'handL': 0, 'bells': 0, 'chest': 0, 'head': 0}; boxd = 0; first = None; land = None
    for r in O['rows']:
        n = on.get(round(r['at'], 2))
        if not n: continue
        nf = {p[0]: p for p in (n.get('fx') or [])}
        for p in (r.get('fx') or []):
            q = nf.get(p[0])
            if not q: continue
            npieces.add(p[0]); d = dist(p[1:4], q[1:4]); from_her = math.hypot(p[1] - pos[0], p[3] - pos[1])
            if from_her < 1.5:
                if d > near_max: near_max, near_at = d, r['at']
            elif d > far_max: far_max, far_at = d, r['at']
        for k in hand: hand[k] = max(hand[k], dist(r['anc'][k], n['anc'][k]))
        if r.get('box') and n.get('box'): boxd = max(boxd, max(abs(a - b) for a, b in zip(r['box'][0] + r['box'][1], n['box'][0] + n['box'][1])))
    def speeds(rows):
        hs = 0; fs = 0; ys = 0
        for a, b in zip(rows, rows[1:]):
            dt = b['at'] - a['at']
            if dt <= 0: continue
            hs = max(hs, dist(a['anc']['handR'], b['anc']['handR']) / dt, dist(a['anc']['handL'], b['anc']['handL']) / dt)
            fs = max(fs, dist(a['anc']['b_footR'], b['anc']['b_footR']) / dt, dist(a['anc']['b_footL'], b['anc']['b_footL']) / dt)
            ys = max(ys, dist(a['anc']['b_head'], b['anc']['b_head']) / dt)
        return {'hand_m_s': round(hs, 1), 'foot_m_s': round(fs, 2), 'head_m_s': round(ys, 2)}
    row = {'move': name, 'action': act, 'run': run, 'old': bo, 'new': bn, 'fx_pieces': len(npieces), 'fx_near_her_moved_cm': round(near_max * 100, 1), 'fx_near_at': near_at, 'fx_far_moved_cm': round(far_max * 100, 1), 'fx_far_at': far_at,
           'box_moved_cm': round(boxd * 100, 1), 'anchors_moved_cm': {k: round(v * 100, 1) for k, v in hand.items()}, 'speed_old': speeds(O['rows']), 'speed_new': speeds(N['rows']), 'steps': [len(O['rows']), len(N['rows'])]}
    out.append(row)
    print('%-40s body off target old: hips %s chest %s head %s | new: hips %s chest %s head %s' % (name, bo.get('hips'), bo.get('chest'), bo.get('head'), bn.get('hips'), bn.get('chest'), bn.get('head')))
    if aimed: print('    chest off the MIDDLE of the foes: old %s new %s' % (bo.get('chest_to_middle_of_foes'), bn.get('chest_to_middle_of_foes')))
    print('    effect pieces %d: near her moved up to %.1f cm (at %s s), away from her %.1f cm (at %s); box corners %.1f cm; anchors %s' % (len(npieces), near_max * 100, near_at, far_max * 100, far_at, boxd * 100, row['anchors_moved_cm']))
    print('    fastest old %s  new %s' % (row['speed_old'], row['speed_new']))
if len(sys.argv) > 2: json.dump(out, open(sys.argv[2], 'w'), indent=1)
