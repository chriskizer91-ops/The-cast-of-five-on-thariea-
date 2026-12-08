"""Make trees-pilot-sheet.jpg (1080 wide, for the phone) and copy each picture into trees/screenshots/.
python3 -I make_sheet.py"""
import json, os, shutil
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..')
SH = '/home/claude/work/trees/shots/'; OUTN = '/home/claude/work/trees/out/'
F = '/usr/share/fonts/truetype/dejavu/'
big, mid, small = ImageFont.truetype(F + 'DejaVuSans-Bold.ttf', 34), ImageFont.truetype(F + 'DejaVuSans-Bold.ttf', 24), ImageFont.truetype(F + 'DejaVuSans.ttf', 21)
W = 1080
blocks = []


def text(lines, font=small, pad=12, bg=(24, 20, 34), fg=(235, 230, 220)):
    h = pad * 2 + sum(font.size + 8 for _ in lines)
    im = Image.new('RGB', (W, h), bg); d = ImageDraw.Draw(im); y = pad
    for l in lines: d.text((16, y), l, font=font, fill=fg); y += font.size + 8
    blocks.append(im)


def label(im, s, xy=(8, None)):
    d = ImageDraw.Draw(im); y = im.height - 34 if xy[1] is None else xy[1]
    tw = d.textlength(s, font=small); d.rectangle([xy[0] - 4, y - 3, xy[0] + tw + 6, y + 26], fill=(0, 0, 0))
    d.text((xy[0], y), s, font=small, fill=(255, 240, 200))


def shot(name): return Image.open(SH + name + '.png').convert('RGB')


def row(ims, labels):
    r = Image.new('RGB', (W, max(i.height for i in ims)))
    x = 0
    for im, l in zip(ims, labels):
        if l: label(im, l)
        r.paste(im, (x, 0)); x += im.width
    blocks.append(r)


def ghost(a, b):
    """two moments in one picture: the first in blue-green, the second in red; where they differ, the tree moved"""
    A = np.asarray(a).astype(np.float32); B = np.asarray(b).astype(np.float32)
    la, lb = A.mean(-1), B.mean(-1)
    o = np.stack([lb, la, la], -1); o = np.clip((o - o.min()) / (np.percentile(o, 99.5) - o.min() + 1e-6) * 255, 0, 255)
    return Image.fromarray(o.astype(np.uint8))


nums = {t: json.load(open(OUTN + t + '-numbers.json')) for t in ('oak', 'fir')}
text(['Trees pilot: pick a look', 'Step 4 of the test meadow · Dec 8, 2026'], font=big, pad=18)
text(['Look A: a little more realistic. Look B: a little more stylized, to sit',
      'with Eleven Altars\' trees. Both are painted from Coven\'s own bark and',
      'bough pictures. The pale figure is a witch\'s height: 1.7 m.'])
for tree, title in (('oak', 'THE LEAFY TREE (Coven\'s oak)'), ('fir', 'THE FIR (Coven\'s spruce)')):
    n = nums[tree]
    text([title], font=mid, bg=(60, 48, 80))
    L = shot(tree + '_lineup'); d = ImageDraw.Draw(L)
    for i, s in enumerate(['Coven today', '11 Altars today', 'Look A', 'Look B']):
        x = 135 + i * 270 - d.textlength(s, font=small) / 2; d.rectangle([x - 5, 410, x + d.textlength(s, font=small) + 5, 440], fill=(0, 0, 0)); d.text((x, 412), s, font=small, fill=(255, 240, 200))
    row([L], [None])
    text(['Same size, side by side, in the meadow\'s dusk light. Close up below.'])
    for look in ('A', 'B'):
        row([shot(f'{tree}_{look}_foot'), shot(f'{tree}_{look}_below'), shot(f'{tree}_{look}_above')], [f'{look}: trunk and foot', f'{look}: from below', f'{look}: from above'])
    text(['A stand of 30: meadow dusk (top), near the blight (bottom). A left, B right.'])
    row([shot(f'{tree}_A_stand_dusk'), shot(f'{tree}_B_stand_dusk')], ['A, dusk', 'B, dusk'])
    row([shot(f'{tree}_A_stand_blight'), shot(f'{tree}_B_stand_blight')], ['A, near blight', 'B, near blight'])
    g = [shot(f'{tree}_A_sway0'), shot(f'{tree}_A_sway1'), shot(f'{tree}_B_sway0'), shot(f'{tree}_B_sway1')]
    row(g, ['A, 0 s', 'A, 1.6 s', 'B, 0 s', 'B, 1.6 s'])
    gh = [ghost(g[0], g[1]), ghost(g[2], g[3])]
    gh = [im.resize((540, 720)).crop((0, 0, 540, 520)) for im in gh]
    row(gh, ['A: both moments', 'B: both moments'])
    text(['The sway: two moments 1.6 s apart, a gust passing in the second.',
          'Both moments laid together: red edges = where the tree moved to.',
          'The trunk stays put; the crown and tips move.',
          'Triangles a tree, near / middle / far (Eleven Altars\' phone numbers):',
          '  A %s · B %s · 11 Altars %s' % (' / '.join(f"{sum(n['A'][k].values()):,}" for k in ('near', 'mid', 'far')),
                                             ' / '.join(f"{sum(n['B'][k].values()):,}" for k in ('near', 'mid', 'far')),
                                             '8,200 / 1,214 / 192' if tree == 'oak' else '990 / 94 / 52'),
          '  The detailed sculpt: A %s, B %s triangles.' % (f"{n['sculptA']:,}", f"{n['sculptB']:,}")])
text(['Real speed could not be checked here (no graphics card). Please try',
      'trees-pilot.html on the Pixel and the laptop. Which look do you like?'], font=small, bg=(60, 48, 80))
H = sum(b.height for b in blocks)
sheet = Image.new('RGB', (W, H)); y = 0
for b in blocks: sheet.paste(b, (0, y)); y += b.height
print('sheet height', H)
assert H <= 7900, H
sheet.save(os.path.join(ROOT, 'trees-pilot-sheet.jpg'), quality=84)
os.makedirs(os.path.join(ROOT, 'screenshots'), exist_ok=True)
names = sorted(f for f in os.listdir(SH) if f.endswith('.png') and not f.startswith('check'))
for i, f in enumerate(names):
    Image.open(SH + f).convert('RGB').save(os.path.join(ROOT, 'screenshots', f.replace('.png', '.jpg')), quality=88)
print(len(names), 'pictures copied')
