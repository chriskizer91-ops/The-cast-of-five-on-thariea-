"""make_cloth_sheet.py: Experiment (cloth, Dec 8): world/cloth-sheet.jpg, one tall picture for the phone (1080 wide, at most
7,900 tall): the OLD cloth next to the NEW at the same moment from the same camera, then the numbers.
Reads world/screenshots/cloth/ (cloth_shots.py, and the arena pair), tests/cloth-thinking.json, arena cloth-fight-*.json."""
import json, os
from PIL import Image, ImageDraw, ImageFont
W = 1080; HERE = os.path.dirname(os.path.abspath(__file__)); WORLD = os.path.abspath(os.path.join(HERE, '..', '..')); SH = os.path.join(WORLD, 'screenshots', 'cloth')
F = lambda s, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
MONO = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf', 21)
BG, INK, DIM, GOLD = (24, 20, 30), (238, 232, 244), (176, 168, 190), (232, 190, 110)
ROWS = [
    ('stand-front', 'Standing, from the front'), ('stand-side', 'Standing, from the side'), ('stand-back', 'Standing, from behind'),
    ('walk-side', 'In the middle of a walk'), ('runstop-side', 'A run, then a sudden stop (a sixth of a second after she stops)'),
    ('turn-front34', 'A sharp turn (running one way, then straight back)'), ('jumptop-side', 'The top of a jump'),
    ('glide-behind', 'Gliding in the flying pose, from behind'), ('glide-side', 'Gliding, from the side'),
    ('land-side', 'Landing (a fifth of a second after her feet touch)'), ('spin-front', 'Her spin'),
    ('arena-curtain', "Curtain Call in the arena: the fight's own close shot as she begins (enlarged; the two fights' clocks differ by a moment)"),
    ('curtain-front34', 'Curtain Call again, close, at its liveliest moment (the same move in the test room)'),
    ('talk-side2', 'Talk, close, side-on'),
]
PH = 412                                           # height each picture is cut to
parts = []
def wrap(t, f, width):
    if f is MONO or f.getlength(t) <= width: return [t]
    out, cur = [], ''
    for w in t.split(' '):
        if cur and f.getlength(cur + ' ' + w) > width: out.append(cur); cur = w
        else: cur = (cur + ' ' + w).strip()
    return out + [cur]
def text_block(lines, pad=14):
    h = pad; tmp = Image.new('RGB', (W, 4000), BG); d = ImageDraw.Draw(tmp)
    for t, f, c in lines:
        for part in wrap(t, f, W - 40): d.text((20, h), part, font=f, fill=c); h += int(f.size * 1.38)
    return tmp.crop((0, 0, W, h + pad))
parts.append(text_block([("Kore's fabric: OLD next to NEW", F(40, True), GOLD),
    ('The same outfit at the same moment from the same camera in every pair. OLD is on the left, NEW on the right.', F(24), INK),
    ('The new way works out a coarse net (about 3,000 points instead of 15,300) and lets the graphics chip place the fine fabric on it. These are stills: how it MOVES is for the phone and the laptop to show.', F(24), DIM)]))
for name, label in ROWS:
    a = os.path.join(SH, name + '-old.jpg'); b = os.path.join(SH, name + '-new.jpg')
    if not (os.path.exists(a) and os.path.exists(b)): print('MISSING', name); continue
    lab = wrap(label, F(24, True), W - 28); top0 = 10 + 32 * len(lab)
    row = Image.new('RGB', (W, PH + top0 + 4), BG); d = ImageDraw.Draw(row)
    for q, t in enumerate(lab): d.text((14, 6 + 32 * q), t, font=F(24, True), fill=INK)
    for i, f in enumerate((a, b)):
        im = Image.open(f).convert('RGB'); im = im.resize((534, round(im.height * 534 / im.width))); top = max(0, (im.height - PH) // 2); im = im.crop((0, top, 534, top + PH))
        x = 4 + i * 538; row.paste(im, (x, top0)); d.rectangle((x + 8, top0 + 8, x + 84, top0 + 40), fill=(0, 0, 0)); d.text((x + 15, top0 + 11), 'OLD' if i == 0 else 'NEW', font=F(23, True), fill=GOLD if i else INK)
    parts.append(row)
# ---- the numbers
T = json.load(open(os.path.join(HERE, 'cloth-thinking.json')))
AR = os.path.abspath(os.path.join(WORLD, '..', 'arena', 'source', 'tests'))
fight = {k: json.load(open(os.path.join(AR, 'cloth-fight-%s.json' % k)))['per_frame_ms'] for k in ('old', 'new')}
def table(title, key):
    L = [(title, F(26, True), GOLD), ('frames a second:    60          30          15          10', MONO, DIM)]
    for st in ('standing', 'walking', 'running', 'gliding'):
        L.append(('%-10s' % st + ''.join('  %5.1f>%4.1f' % (T['old'][st][f][key], T['new'][st][f][key]) for f in ('60', '30', '15', '10')), MONO, INK))
    fk = 'kore_cloth' if key == 'cloth' else 'thinking'
    L.append(('%-10s' % 'in a fight' + ''.join('  %5.1f>%4.1f' % (fight['old'][f][fk], fight['new'][f][fk]) for f in ('60', '30', '15', '10')), MONO, INK))
    return L
lines = [('The numbers', F(32, True), GOLD), ('This cloud machine. Milliseconds of THINKING in one frame (everything but drawing): old > new, with frames of 1/60, 1/30, 1/15 and 1/10 of a second.', F(24), DIM)]
lines += table("Kore's cloth alone", 'cloth') + [('', F(10), INK)] + table('The whole page (everything but drawing)', 'think')
extra = json.load(open(os.path.join(HERE, 'cloth-extra.json'))) if os.path.exists(os.path.join(HERE, 'cloth-extra.json')) else {}
lines += [('', F(10), INK)] + [(t, F(24), INK) for t in extra.get('lines', [])]
parts.append(text_block(lines))
H = sum(p.height for p in parts); M = Image.new('RGB', (W, H), BG); y = 0
for p in parts: M.paste(p, (0, y)); y += p.height
out = os.path.join(WORLD, 'cloth-sheet.jpg'); M.save(out, quality=86); print(out, M.size, os.path.getsize(out))
assert H <= 7900, 'too tall'
