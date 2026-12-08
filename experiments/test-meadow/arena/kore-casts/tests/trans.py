import json, sys, math
def dist(a, b): return math.sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))
for tag in sys.argv[2:]:
  for m in ('old', 'new'):
    rows = [json.loads(l) for l in open('%s/log-%s-%s.jsonl' % (sys.argv[1], m, tag))]
    sw = [r for r in rows if 'sw' in r and 't' in r]
    acts = sorted(set(r['a'] for r in sw if r['a'].startswith('g_') or r['a'].startswith('taunt')))
    for act in acts:
        i0 = next(i for i, r in enumerate(sw) if r['a'] == act); j = max(i for i, r in enumerate(sw) if r['a'] == act)
        def worst(seg):
            dy = 0; df = 0; dh = 0; dhand = 0
            for a, b in zip(seg, seg[1:]):
                if b['t'] - a['t'] > 0.06: continue
                d = abs((b['sw']['chest'] - a['sw']['chest'] + 180) % 360 - 180); dy = max(dy, d)
                df = max(df, dist(a['sw']['fL'], b['sw']['fL']), dist(a['sw']['fR'], b['sw']['fR'])); dh = max(dh, dist(a['sw']['hd'], b['sw']['hd'])); dhand = max(dhand, dist(a['sw']['hL'], b['sw']['hL']), dist(a['sw']['hR'], b['sw']['hR']))
            return 'chest turns at most %.0f deg in a step (%.0f deg/s), feet slide %.1f cm, head %.1f cm, hands %.1f cm in a step' % (dy, dy / 0.05, df * 100, dh * 100, dhand * 100)
        pre = [r for r in sw[max(0, i0 - 12):i0 + 5]]; post = sw[j - 1:j + 26]
        print('%s %s %s' % (tag, m, act)); print('   into the cast :', worst(pre)); print('   out of the cast:', worst(post), '| chest ends', post[-1]['sw']['chest'], 'home', post[-1]['sw']['home'], 'turn', post[-1]['sw']['turn'])
