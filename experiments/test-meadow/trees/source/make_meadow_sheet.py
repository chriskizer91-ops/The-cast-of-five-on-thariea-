"""Make trees-meadow-sheet.jpg (stage 2: Coven's trees planted in the meadow) and copy each picture into
trees/screenshots/meadow/.   python3 -I make_meadow_sheet.py"""
import json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..')
SH = '/home/claude/work/trees/meadow_shots/'; MS = '/home/claude/work/trees/measure/'
F = '/usr/share/fonts/truetype/dejavu/'
big, mid, small = ImageFont.truetype(F + 'DejaVuSans-Bold.ttf', 34), ImageFont.truetype(F + 'DejaVuSans-Bold.ttf', 24), ImageFont.truetype(F + 'DejaVuSans.ttf', 21)
W = 1080; blocks = []


def text(lines, font=small, pad=12, bg=(24, 20, 34)):
    im = Image.new('RGB', (W, pad * 2 + len(lines) * (font.size + 8)), bg); d = ImageDraw.Draw(im); y = pad
    for l in lines: d.text((16, y), l, font=font, fill=(235, 230, 220)); y += font.size + 8
    blocks.append(im)


def label(im, s):
    d = ImageDraw.Draw(im); y = im.height - 32; tw = d.textlength(s, font=small)
    d.rectangle([4, y - 3, tw + 14, y + 26], fill=(0, 0, 0)); d.text((8, y), s, font=small, fill=(255, 240, 200))


def row(ims, labels, w):
    ims = [i.resize((w, int(w * i.height / i.width))) for i in ims]
    r = Image.new('RGB', (W, max(i.height for i in ims)), (24, 20, 34)); x = (W - w * len(ims)) // 2
    for im, l in zip(ims, labels): label(im, l); r.paste(im, (x, 0)); x += w
    blocks.append(r)


def shot(n): return Image.open(SH + n + '.jpg').convert('RGB')


def ghost(a, b):
    A = np.asarray(a).astype(np.float32).mean(-1); B = np.asarray(b).astype(np.float32).mean(-1)
    o = np.stack([B, A, A], -1); o = np.clip((o - o.min()) / (np.percentile(o, 99.5) - o.min() + 1e-6) * 255, 0, 255)
    return Image.fromarray(o.astype(np.uint8))


text(['Coven\'s trees in the meadow', 'Step 4, stage 2 · Dec 8, 2026'], font=big, pad=18)
text(['Look A, as Christopher chose, planted across the meadow: leafy oaks,',
      'firs, birches, and bare thorny trees at the blight\'s rim and the wild edge.',
      'Eleven Altars\' giant caps, lilac birches (near the blight) and willows stay.',
      'Left: before (today\'s trees, ?trees=old). Right: after. Same spots.'])
for n, t in (('1_start', 'The start view'), ('2_edge_woods', 'The edge woods (step 1\'s heaviest view)'), ('3_under_tree', 'Under a leafy tree, looking up'),
             ('4_glide_above', 'Gliding above the woods'), ('5_blight_rim', 'The blight\'s rim (thorny trees, blight colours)'), ('6_birch_stand', 'A birch stand')):
    text([t], font=mid, bg=(60, 48, 80), pad=8)
    row([shot('before_' + n), shot('after_' + n)], ['before', 'after'], 540)
text(['The phone screen, upright (Phone setting)'], font=mid, bg=(60, 48, 80), pad=8)
row([shot('before_7_phone'), shot('after_7_phone')], ['before', 'after'], 300)
text(['The colour: the pilot\'s (left) and the new greener one (right)'], font=mid, bg=(60, 48, 80), pad=8)
row([shot('colour_oak_pilot'), shot('colour_oak_green')], ['pilot (?leaf=pilot)', 'new'], 540)
row([shot('colour_fir_pilot'), shot('colour_fir_green')], ['pilot (?leaf=pilot)', 'new'], 540)
text(['One wind: a gust crossing grass and trees'], font=mid, bg=(60, 48, 80), pad=8)
g = [shot('gust_%d' % i) for i in range(3)]
row(g, ['coming', 'here', 'passed'], 360)
row([ghost(g[0], g[1]), ghost(g[1], g[2])], ['coming → here', 'here → passed'], 540)
text(['Both moments laid together: red edges = where the tree and grass moved to.'])
# the numbers
B = json.load(open(MS + 'before.json')); A = json.load(open(MS + 'after.json'))
m = lambda v: '%.2f M' % (v / 1e6)
lines = ['Triangles a frame (the meadow\'s own measure, 120 views, 640 x 400):', '                 today      now']
for pr in ('phone', 'laptop'):
    b, a = B[pr], A[pr]
    lines += [pr.capitalize() + ':',
              '  start view     %s   %s' % (m(b['start']['tris']), m(a['start']['tris'])),
              '  average        %s   %s' % (m(b['grid_mean']), m(a['grid_mean'])),
              '  heaviest view  %s   %s' % (m(b['heaviest'][0]['tris']), m(a['heaviest'][0]['tris'])),
              '  draw calls, average   %d    %d' % (b['calls_mean'], a['calls_mean'])]
nums = {k: json.load(open(os.path.join(ROOT, 'models', 'meadow_%s-numbers.json' % k))) for k in ('oak', 'fir', 'birch', 'thorn')}
lines += ['Triangles a tree, near / middle / far (Eleven Altars\' Phone limit):']
for k, nm in (('oak', 'Leafy oak'), ('fir', 'Fir'), ('birch', 'Birch'), ('thorn', 'Bare & thorny')):
    L = nums[k]['levels'][0]; bd = nums[k]['budget']
    lines.append('  %-13s %s / %s / %s  (%s / %s / %s)' % (nm, f'{L[0]:,}', L[1], L[2], f'{bd[0]:,}', f'{bd[1]:,}', bd[2]))
lines += ['Page: %.1f MB today, %.1f MB now.' % (os.path.getsize(MS + 'today.html') / 1e6, os.path.getsize(MS + 'after.html') / 1e6),
          'Real speed is his to judge: no graphics card here.']
text(lines, font=ImageFont.truetype(F + 'DejaVuSansMono.ttf', 20))
H = sum(b.height for b in blocks); sheet = Image.new('RGB', (W, H)); y = 0
for b in blocks: sheet.paste(b, (0, y)); y += b.height
print('sheet height', H); assert H <= 7900
sheet.save(os.path.join(ROOT, 'trees-meadow-sheet.jpg'), quality=84)
os.makedirs(os.path.join(ROOT, 'screenshots', 'meadow'), exist_ok=True)
for f in sorted(os.listdir(SH)):
    if f.endswith('.jpg'): Image.open(SH + f).save(os.path.join(ROOT, 'screenshots', 'meadow', f), quality=88)
print('copied')
