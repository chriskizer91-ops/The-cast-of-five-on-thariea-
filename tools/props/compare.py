"""Compare each 3D prop in the harbour with the painted twin it stands on, from the room's own camera.

Run:  python3 tools/props/compare.py <folder from harbor_compare.cjs> [docs/props/harbor]
      python3 tools/props/compare.py <folder> --grade      writes each prop's matching grade into the room's data
Prints, for each prop: how far its colour is from the painting under it (mean difference, 0-255) and the colour
multiply ("grade") that would match the painting's light there. With an output folder, also writes one side-by-side
picture per prop (painting and cut-out | 3D prop | with Pip, if those renders exist) and one sheet of all of them.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/'
SRC = sys.argv[1]; GRADE = '--grade' in sys.argv; OUT = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] != '--grade' else None
lin = lambda a: np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
load = lambda f: np.asarray(Image.open(os.path.join(SRC, f)).convert('RGB')).astype(float) / 255
before, after = load('before.png'), load('after.png')
info = json.load(open(os.path.join(SRC, 'props.json')))
room = open(R + 'game/rooms/harbor-plaza/room.js').read()
specs = room[room.index('  propsTrial: ['):room.index('\n  ],', room.index('  propsTrial: ['))].split('\n')[1:]


def font(n):
    f = '/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf'
    return ImageFont.truetype(f, n) if os.path.exists(f) else ImageFont.load_default()


rows, report = [], []
for i, P in enumerate(info):
    m = load(f'mask_{i}.png').sum(2) > 0.03
    if m.sum() < 30: continue
    g0 = [1, 1, 1]
    if 'grade: [' in specs[i]: g0 = json.loads(specs[i].split('grade: ')[1].split(']')[0] + ']')
    pb, pa = lin(before[m]).mean(0), lin(after[m]).mean(0)
    grade = np.clip(np.array(g0) * pb / np.maximum(pa, 1e-4), 0.2, 2.0)
    diff = np.abs(before[m] - after[m]).mean() * 255
    ys, xs = np.nonzero(m); box = [xs.min(), ys.min(), xs.max(), ys.max()]
    r = {'i': i, 'name': P['name'], 'replaces': P['replaces'], 'pixels': int(m.sum()), 'box': [int(v) for v in box],
         'colour_diff': round(float(diff), 1), 'grade': [round(float(v), 3) for v in grade]}
    report.append(r); print(json.dumps(r))
    if OUT:
        pad = 30; x0, y0 = max(0, box[0] - pad), max(0, box[1] - pad); x1, y1 = min(1672, box[2] + pad), min(941, box[3] + pad)
        panels = [('painting (cut-out)', before), ('3D prop', after)]
        for tag in ('before', 'after'):
            f = os.path.join(SRC, f'pip_{tag}_{i}.png')
            if os.path.exists(f): panels.append((('Pip behind, cut-out' if tag == 'before' else 'Pip behind, 3D'), load(f'pip_{tag}_{i}.png')))
        h = 300; w = int(h * (x1 - x0) / (y1 - y0)); w = max(w, 200)
        im = Image.new('RGB', (len(panels) * (w + 8) + 8, h + 60), '#1a1422'); d = ImageDraw.Draw(im)
        for k, (lab, a) in enumerate(panels):
            c = Image.fromarray((a[y0:y1, x0:x1] * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS)
            im.paste(c, (8 + k * (w + 8), 50)); d.text((10 + k * (w + 8), 14), lab, fill='#f0e2c4', font=font(20))
        rows.append((P['name'] + ('' if not P['replaces'] else ' (for "' + P['replaces'] + '")'), im))
        os.makedirs(OUT, exist_ok=True); im.save(os.path.join(OUT, f'{i:02d}-{P["name"]}.jpg'), quality=88)
json.dump(report, open(os.path.join(SRC, 'report.json'), 'w'), indent=1)
if GRADE:                                                       # write the grades into game/rooms/harbor-plaza/room.js
    import re
    for r in report:
        g = 'grade: ' + json.dumps(r['grade'])
        specs[r['i']] = re.sub(r'grade: \[[^\]]*\]', g, specs[r['i']]) if 'grade: [' in specs[r['i']] else specs[r['i']].replace(' }', ', ' + g + ' }', 1)
    a = room.index('  propsTrial: [\n') + len('  propsTrial: [\n'); b = room.index('\n  ],', a)
    open(R + 'game/rooms/harbor-plaza/room.js', 'w').write(room[:a] + '\n'.join(specs) + room[b:])
    print('grades written')
if OUT and rows:
    W = max(r[1].width for r in rows); H = sum(r[1].height + 40 for r in rows)
    sh = Image.new('RGB', (W, H), '#1a1422'); d = ImageDraw.Draw(sh); y = 0
    for lab, im in rows:
        d.text((10, y + 8), lab, fill='#ffd27a', font=font(24)); sh.paste(im, (0, y + 40)); y += im.height + 40
    sh.save(os.path.join(OUT, 'all.jpg'), quality=85)
