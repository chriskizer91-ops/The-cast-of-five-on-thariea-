"""make_sheet.py: one tall picture for a phone (1080 wide): a heading, a few numbers, then every screenshot with a line
saying what it shows. Writes world/test-meadow-sheet.jpg."""
import os
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); WORLD = os.path.abspath(os.path.join(HERE, '..', '..'))
S = os.path.join(WORLD, 'screenshots')
F = '/usr/share/fonts/truetype/dejavu/'
big, mid, small = ImageFont.truetype(F + 'DejaVuSerif-Bold.ttf', 46), ImageFont.truetype(F + 'DejaVuSerif.ttf', 30), ImageFont.truetype(F + 'DejaVuSans.ttf', 27)
W = 1080
ITEMS = [
    ('01-start', '1. Where you start: the Moon Faire\'s meadow (its tents come in a later step)'),
    ('02-across', '2. Across the meadow: the Windneedle tower and the west hills'),
    ('03-woodland', '3. The woodland edge, south of the camp'),
    ('04-blight-220m', '4. Walking east, 220 m from the blight: Coven\'s colours'),
    ('05-blight-110m', '5. 110 m from the blight: the colours turning'),
    ('06-blight-30m', '6. 30 m from the blight: Eleven Altars\' own colours'),
    ('07-inside-blight', '7. Inside the blight: Eleven Altars\' corruption'),
    ('08-altar', '8. A lesser altar near the camp'),
    ('09-updraft', '9. Riding the updraft at the Windneedle'),
    ('10-glide', '10. Gliding from the top of the tower'),
    ('11-witches-close', '11. Io (58 cm hat) and Kore (veil closed, as when walking)'),
    ('12-talk', '12. Talk: side-on, Kore\'s veil half see-through'),
    ('13-phone', '13. On a phone held sideways, with the move buttons'),
]
NUMBERS = open(os.path.join(HERE, 'sheet-numbers.txt')).read().strip().split('\n') if os.path.exists(os.path.join(HERE, 'sheet-numbers.txt')) else []
blocks = []
def text_block(lines, font, fill, pad=18, bg=(18, 14, 30)):
    h = pad * 2 + sum(font.getbbox(l)[3] + 10 for l in lines)
    im = Image.new('RGB', (W, h), bg); d = ImageDraw.Draw(im); y = pad
    for l in lines: d.text((28, y), l, font=font, fill=fill); y += font.getbbox(l)[3] + 10
    return im
def wrap(t, font, width=W - 56):
    out, cur = [], ''
    for w in t.split():
        if font.getlength((cur + ' ' + w).strip()) > width: out.append(cur); cur = w
        else: cur = (cur + ' ' + w).strip()
    return out + [cur]
blocks.append(text_block(['The test meadow', 'Altars of Thariea, step 1 (Dec 7, 2026)'], big, (240, 201, 122), 26))
if NUMBERS: blocks.append(text_block(sum((wrap(l, small) for l in NUMBERS), []), small, (230, 222, 240)))
for name, label in ITEMS:
    p = os.path.join(S, name + '.jpg')
    if not os.path.exists(p): continue
    blocks.append(text_block(wrap(label, mid), mid, (255, 236, 200), 14, (28, 22, 44)))
    im = Image.open(p).convert('RGB'); blocks.append(im.resize((W, round(im.height * W / im.width)), Image.LANCZOS))
H = sum(b.height for b in blocks); sheet = Image.new('RGB', (W, H), (10, 8, 18)); y = 0
for b in blocks: sheet.paste(b, (0, y)); y += b.height
sheet.save(os.path.join(WORLD, 'test-meadow-sheet.jpg'), quality=84)
print('sheet', W, 'x', H, '%.1f MB' % (os.path.getsize(os.path.join(WORLD, 'test-meadow-sheet.jpg')) / 1e6))
