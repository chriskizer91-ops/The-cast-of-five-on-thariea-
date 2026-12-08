import json, glob, os
names = {'rebuke': 'Gilded Rebuke', 'jab': 'Attack Taunt', 'hheal': 'Heal Taunt', 'seal': 'Sealed Fate', 'curtain': 'Curtain Call'}
res = {}
for f in sorted(glob.glob('/home/claude/work/arena-kore/runs/fits/log-*.jsonl')):
    shape = 'phone 412x892' if '412x892' in f else 'laptop 1280x720'
    for line in open(f):
        o = json.loads(line)
        if o.get('actor') == 'jester' and o.get('id') in names:
            res.setdefault(o['id'], {}).setdefault(shape, []).append((o.get('fits'), o.get('over_px'), o.get('whole_samples'), o.get('out_samples', 0), o.get('secs')))
        if 'n_errors' in o: res.setdefault('_errors', {})[os.path.basename(f)] = o['n_errors']
for k in names:
    for shape in ('phone 412x892', 'laptop 1280x720'):
        for r in res.get(k, {}).get(shape, [('NOT SEEN',)]):
            print('%-14s %-16s %s' % (names[k], shape, ('fits whole: yes (%d looks, %.1f s)' % (r[2], r[4])) if r[0] is True else ('NO: %s px outside in %s of %s looks' % (r[1], r[3], r[2])) if r[0] is False else r[0]))
print('page errors:', res.get('_errors'))
