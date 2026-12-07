# sheet.py: arena-sheet.jpg from screenshots/, 1080 wide, at most 7,900 tall, labelled.   python3 -I sheet.py <arena folder>
import os, sys
from PIL import Image, ImageDraw, ImageFont
A = os.path.abspath(sys.argv[1]); S = os.path.join(A, 'screenshots')
F = lambda n, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), n)
W, P = 1080, 20
ROWS = [  # (pictures side by side, their labels)
  (['01-phone-choice-of-three', '02-phone-fight-opens'], ['Phone: the choice of three', 'Phone: a fight opens (mixed group)']),
  (['02b-command-menu'], ['Two Glowcaps (a pair of lesser beasties), and Io’s command menu']),
  (['02c-command-menu-spells'], ['Io’s Witchcraft opened: every spell there from the first turn']),
  (['03-open-rotwarden'], ['The Rotwarden: one tough foe standing in for a sub-boss']),
  (['05-close-io-and-kore'], ['Up close in a fight: Io’s 58 cm hat, Kore’s veil at half see-through']),
  (['06-close-kore-veil'], ['Kore from the front']),
  (['10-kore-attack-taunt', '08-io-crescent-blades'], ['Kore: Attack Taunt lands', 'Io: Crescent Blades lands']),
  (['09-io-thornwake', '11-foe-turn-rotwarden-strikes'], ['Io: Thornwake', 'The Rotwarden’s turn: a blow lands']),
  (['13-io-summon-envoi', '12-win-card'], ['Summon: Envoi the Letter Wyrm arrives', 'The end card: won']),
]
H1, LB = F(40, True), F(24)
def build(draw):
    y = P
    if draw: d = ImageDraw.Draw(draw); d.text((P, y), 'The arena: Io and Kore against the beasties', font=H1, fill=(255, 230, 168))
    y += 56
    for line in ['One page, 8.0 MB, works offline. Level 10, every move open.', 'About 1.45 million triangles a frame (both witches at full detail).']:
        if draw: d.text((P, y), line, font=LB, fill=(216, 212, 244))
        y += 34
    y += 12
    for names, labels in ROWS:
        names = [n for n in names if os.path.exists(os.path.join(S, n + '.jpg'))]
        if not names: continue
        ims = [Image.open(os.path.join(S, n + '.jpg')) for n in names]
        hh = (W - P * (len(ims) + 1)) / sum(im.width / im.height for im in ims); hh = int(min(hh, 820)); x = P
        for im, lab in zip(ims, labels):
            w = int(im.width * hh / im.height)
            if draw: draw.paste(im.resize((w, hh), Image.LANCZOS), (x, y)); d.text((x, y + hh + 6), lab, font=LB, fill=(207, 200, 238))
            x += w + P
        y += hh + 52
    return y
H = build(None); img = Image.new('RGB', (W, H), (13, 10, 20)); build(img)
if H > 7900: img = img.resize((int(W * 7900 / H), 7900), Image.LANCZOS)
img.save(os.path.join(A, 'arena-sheet.jpg'), quality=82); print(img.size, os.path.getsize(os.path.join(A, 'arena-sheet.jpg')))
