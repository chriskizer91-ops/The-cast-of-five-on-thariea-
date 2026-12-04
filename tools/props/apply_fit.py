"""Write the fitted places and sizes (tools/props/harbor_fit.json, from fit_harbor.cjs) into the harbour's room.propsTrial,
keeping each entry's other settings (yaw, grade, replaces, lamp).
Run:  python3 tools/props/apply_fit.py
"""
import json, os, re

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/'
ROOM = R + 'game/rooms/harbor-plaza/room.js'
fit = {f['i']: f for f in json.load(open(R + 'tools/props/harbor_fit.json'))}
src = open(ROOM).read()
a = src.index('  propsTrial: [\n') + len('  propsTrial: [\n'); b = src.index('\n  ],', a)
lines = src[a:b].split('\n'); out = []
num = lambda v: json.dumps(v)
for i, ln in enumerate(lines):
    f = fit.get(i)
    if f:
        ln = re.sub(r"at: \[[^\]]*\]", 'at: ' + num(f['at']), ln)
        ln = re.sub(r", y: [-\d.]+", '', ln)
        ln = re.sub(r", scale: (\[[^\]]*\]|[-\d.]+)", '', ln)
        ln = re.sub(r", anchor: \[[^\]]*\]", '', ln)
        extra = (f", y: {f['y']}" if f['y'] else '') + f", scale: {num(f['scale'])}" + (f", anchor: {num(f['anchor'])}" if f['anchor'] else '')
        ln = ln.replace('at: ' + num(f['at']), 'at: ' + num(f['at']) + extra, 1)
    out.append(ln)
open(ROOM, 'w').write(src[:a] + '\n'.join(out) + src[b:])
print('\n'.join(out))
