#!/usr/bin/env python3
"""make_pre.py <phone logs folder> <laptop logs folder> [--write]: reads camera_test.py's logs and prints, for every move seen,
whether its effect stayed inside the uncovered part of the screen; with --write it also writes ../camera-pre.js (each
move's measured size: the biggest seen in any run), which the staged camera starts each move's wide shot from."""
import sys, os, json, glob
NAMES = {'attack': 'Io: Harvest Crescent', 'flame': 'Io: Flame Bolt', 'crescent': 'Io: Crescent Blades', 'briars': 'Io: Nightbloom Briars', 'mend': 'Io: Lunar Mend', 'waxing': 'Io: Waxing Light',
  'moonsteel': 'Io: Moonsteel', 'harvest': 'Io: Harvest Moon', 'thorn': 'Io: Thornwake', 'salve': 'Io: Silverleaf Salve', 'garden': 'Io: Moonflower Garden', 'revive': 'Io: Rootbound Return',
  'cradle': 'Io: Bramble Cradle', 'defend': 'Io: Defend', 'lunara': 'Io: summon Lunara (she arrives)', 'strike-lunara': 'Lunara strikes', 'envoi': 'Io: summon Envoi (it arrives)', 'strike-envoi': 'Envoi strikes',
  'guardian': 'Io: summon the Elderwood Guardian', 'trance-io': 'Io: trance begins (Lunar Trance)', 'moonlight': 'Io: Moonlight (in trance)', 'rebuke': 'Kore: Gilded Rebuke', 'jab': 'Kore: Attack Taunt',
  'hheal': 'Kore: Heal Taunt', 'seal': 'Kore: Sealed Fate', 'curtain': 'Kore: Curtain Call', 'trance-jester': 'Kore: trance begins (Doom Dance)', 'flee': 'Flee'}
def read(folder):
    out = {}
    files = []
    for part in folder.split(','): files += sorted(glob.glob(os.path.join(part, 'log-*.jsonl'))) if os.path.isdir(part) else [part]      # a folder of logs, or log files, with commas between
    for f in files:
        for l in open(f):
            o = json.loads(l)
            if 'id' not in o or 'secs' not in o or not o.get('whole_samples'): continue      # (a move the run ended in the middle of, or one with no wide shot, is not counted)
            who = o.get('actor') or 'summon'; key = o['id'] if who in ('io', 'jester', 'summon') else who + ':' + o['id']
            m = out.setdefault(key, {'n': 0, 'fits': True, 'over': 0, 'out': 0, 'whole': 0, 'r': [0] * 8, 'h': 0, 'secs': [], 'face': {}, 'shots': [], 'who': who})
            m['n'] += 1; m['fits'] = m['fits'] and o['fits']; m['over'] = max(m['over'], o.get('over_px', 0)); m['out'] += o.get('out_samples', 0) or 0; m['whole'] += o.get('whole_samples', 0)
            c = o.get('cloud')
            if c and c.get('id') == o['id']: m['r'] = [max(a, b) for a, b in zip(m['r'], c['r'])]; m['h'] = max(m['h'], c['h'])
            m['secs'].append(o['secs'])
            for k, v in (o.get('face_max') or {}).items(): m['face'][k] = max(m['face'].get(k, 0), v)
            for s in o.get('shots', []):
                if s['kind'] in ('look', 'whole') and s.get('move') == o['id'] and not s.get('open'): m['shots'].append((s['kind'], s['sec']))
    return out
P, L = read(sys.argv[1]), read(sys.argv[2])
keys = sorted(set(P) | set(L), key=lambda k: (0 if k in NAMES else 1, list(NAMES).index(k) if k in NAMES else 0, k))
print('%-44s %-22s %-22s %s' % ('move', 'phone: fits whole', 'laptop: fits whole', 'witches turned from foes, most (deg)'))
for k in keys:
    def cell(m):
        if not m: return 'not seen'
        return ('yes' if m['fits'] else 'NO, %d px, %d of %d looks' % (m['over'], m['out'], m['whole'])) + ' (x%d)' % m['n']
    f = (P.get(k) or L.get(k))['face']
    print('%-44s %-22s %-22s %s' % (NAMES.get(k, k), cell(P.get(k)), cell(L.get(k)), ' '.join('%s %d' % (a, b) for a, b in f.items())))
sh = [s for m in list(P.values()) + list(L.values()) for s in m['shots']]
for kind in ('look', 'whole'):
    v = [s[1] for s in sh if s[0] == kind]
    if v: print('%s shots: %d, shortest %.2f s, longest %.2f s' % (kind, len(v), min(v), max(v)))
if '--write' in sys.argv:
    def table(M):
        T = {}
        for k, m in M.items():
            if max(m['r']) <= 0: continue
            t = T.setdefault(k.split(':')[-1], {'r': [0] * 8, 'h': 0}); t['r'] = [max(a, b) for a, b in zip(t['r'], m['r'])]; t['h'] = max(t['h'], m['h'])
        return '{\n' + ',\n'.join("    '%s': { r: %s, h: %s }" % (k, json.dumps([round(x + 0.3, 1) for x in t['r']]), round(t['h'] + 0.3, 1)) for k, t in sorted(T.items())) + '\n  }'
    js = """// camera-pre.js: how big each move's effect gets, measured in this page (tests/camera_test.py; written by tests/make_pre.py).
// The staged camera (coven-changes/screen.js, "STAGED") starts each move's wide shot from these, so it does not have to
// back out as the effect grows. For each move: r, how many metres the effect reaches in eight directions round whoever it
// lands on (or whoever makes it, when it lands on nobody), the first along the line from the party to the foes and the
// rest in turn round toward the audience's side; h, how high it reaches. 0.3 m is added to each as a margin.
// `tall` is measured on an upright phone (412 x 892), `wide` on a wide screen (1280 x 720): some effects stand where the
// camera looks from (Curtain Call's black moon rises beyond Kore as the camera sees her).
// A move left out is still held whole: the camera measures every effect as it plays and backs out to hold it.
window.ARENA_CAMERA_PRE = {
  tall: %s,
  wide: %s
};
""" % (table(P), table(L))
    open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'camera-pre.js'), 'w').write(js); print('wrote camera-pre.js', len(js), 'bytes')
