#!/usr/bin/env python3
"""make_sheet.py: turns the test's PNG stills into JPGs (screenshots/) and builds arena-sheet.jpg, one tall labelled
picture sized for a phone (1080 wide).   python3 -I make_sheet.py <png folder> <arena folder>"""
import os, sys
from PIL import Image, ImageDraw, ImageFont

src, arena = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
shots = os.path.join(arena, 'screenshots'); os.makedirs(shots, exist_ok=True)
for f in sorted(os.listdir(src)):
    if f.endswith('.png'):
        Image.open(os.path.join(src, f)).convert('RGB').save(os.path.join(shots, f[:-4] + '.jpg'), quality=86)

def font(n, bold=False):
    for p in (['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'] if bold else []) + ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']:
        if os.path.exists(p): return ImageFont.truetype(p, n)
    return ImageFont.load_default()

W, PAD = 1080, 24
# (heading, [(file, label), ...], columns)
SECTIONS = [
    ('The choice of three fights', [('phone-choice', 'On the phone, before a fight')], 2),
    ('The three fights, as each opens', [('open-pair', 'Two Glowcaps (a pair of lesser beasties)'), ('open-mixed', 'A mixed group: Glowcap, wraith, wisp'), ('open-tough', 'The Rotwarden (stands in for a sub-boss)')], 1),
    ('The witches up close in a fight', [('close-io-front', 'Io: the 58 cm hat'), ('close-io-side', 'Io from the side'), ('close-kore-front', 'Kore: the veil, half see-through'), ('close-kore-shoulder', 'Over Kore’s shoulder')], 2),
    ('Moves mid-play', [('move-io-summon-envoi', 'Summon: Envoi the Letter Wyrm'), ('move-io-summon-lunara', 'Summon: Lunara'), ('move-io-summon-elderwood-guardian', 'Summon: the Elderwood Guardian'),
                        ('move-io-trance-moonlight', 'Io’s trance: Moonlight'), ('move-io-crescent-blades', 'Crescent Blades'), ('move-io-thornwake', 'Thornwake'),
                        ('move-kore-attack-taunt', 'Kore: Attack Taunt'), ('move-kore-curtain-call', 'Kore: Curtain Call'), ('move-kore-sealed-fate', 'Kore: Sealed Fate')], 2),
    ('How a fight ends', [('end-card', 'Won'), ('end-card-lose', 'Lost'), ('end-card-flee', 'Ran away')], 2),
    ('On the phone, in a fight', [('phone-fight-menu', 'Io’s turn: the menu'), ('phone-fight-spells', 'One kind of magic open'), ('phone-move-1', 'A move'), ('phone-move-2', 'Another move')], 2),
]
NUMBERS = os.environ.get('SHEET_NUMBERS', '')

tiles = []
y = PAD
H1, H2, LB = font(44, True), font(32, True), font(24)
blocks = []
blocks.append(('title', None))
for head, items, cols in SECTIONS:
    have = [(f, l) for f, l in items if os.path.exists(os.path.join(shots, f + '.jpg'))]
    if have: blocks.append(('section', (head, have, cols)))

def layout(draw_to=None):
    y = PAD
    if draw_to: d = ImageDraw.Draw(draw_to)
    # title
    if draw_to:
        d.text((PAD, y), 'The arena: Io and Kore against the beasties', font=H1, fill=(255, 230, 168))
    y += 60
    for line in [l for l in NUMBERS.split('|') if l]:
        if draw_to: d.text((PAD, y), line, font=LB, fill=(216, 212, 244))
        y += 34
    y += 10
    for kind, data in blocks[1:]:
        head, have, cols = data
        if draw_to: d.text((PAD, y), head, font=H2, fill=(255, 243, 214))
        y += 48
        cw = (W - PAD * (cols + 1)) // cols
        row_h = 0
        for i, (f, label) in enumerate(have):
            c = i % cols
            if c == 0 and i: y += row_h + 14; row_h = 0
            im = Image.open(os.path.join(shots, f + '.jpg'))
            s = cw / im.width; ih = int(im.height * s)
            if ih > 900: s = 900 / im.height; ih = 900
            iw = int(im.width * s)
            x = PAD + c * (cw + PAD) + (cw - iw) // 2
            if draw_to:
                draw_to.paste(im.resize((iw, ih), Image.LANCZOS), (x, y))
                d.text((PAD + c * (cw + PAD), y + ih + 6), label, font=LB, fill=(207, 200, 238))
            row_h = max(row_h, ih + 40)
        y += row_h + 30
    return y + PAD

H = layout()
sheet = Image.new('RGB', (W, H), (13, 10, 20))
layout(sheet)
out = os.path.join(arena, 'arena-sheet.jpg')
sheet.save(out, quality=84)
print(out, sheet.size, '%.1f MB' % (os.path.getsize(out) / 1e6))
