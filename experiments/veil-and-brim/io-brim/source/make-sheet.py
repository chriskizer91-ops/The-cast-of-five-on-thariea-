# make-sheet.py: joins the pictures in ../screenshots into one labelled sheet for a phone, ../io-brim-sheet.jpg.
#   python3 -I make-sheet.py
import os
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); SH = os.path.join(HERE, '..', 'screenshots')
W, PAD, BG, INK, DIM, GOLD = 1080, 12, (26, 19, 34), (243, 230, 207), (185, 167, 196), (214, 168, 78)
def font(size, bold=False):
    for p in ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
              '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf' if bold else '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf']:
        if os.path.exists(p): return ImageFont.truetype(p, size)
    return ImageFont.load_default()
F_T, F_H, F_L, F_N = font(40, True), font(27, True), font(22), font(23)
rows = [
    ('title', 'Io: the 58 cm hat, no shadow', 'Experiment, round 2, Dec 6, 2026. Christopher: "I think no shadow just a big hat fixed it 58cm". Detailed Io from Coven of the Moon Faire. Nothing in either game is changed.'),
    ('head', '1. Today\'s hat and the 58 cm hat'),
    ('pics', [('01-today-front-full', 'Today: brim 33 cm across'), ('02-wide-front-full', 'The 58 cm brim, no shadow')], (95, 120, 505, 840)),
    ('pics', [('03-today-front-close', 'Today, close'), ('04-wide-front-close', '58 cm, close')], None),
    ('head', '2. From a level camera at the height of her eyes: how much the brim alone hides'),
    ('pics', [('05-today-eye-level', 'Today: all of her face shows'), ('06-wide-eye-level', '58 cm: her eyes are behind the brim')], None),
    ('head', '3. From other sides'),
    ('pics', [('11-three-quarter', 'Three-quarter'), ('12-side', 'Side'), ('13-back', 'Back')], None),
    ('pics', [('14-from-above', 'From above, as a game camera'), ('15-crown-tip', 'The bent tip lies over the brim'), ('16-under-the-brim', 'From below: her face is fully lit')], None),
    ('head', '4. The page on a phone: World, then Talk'),
    ('pics', [('20-phone-world', 'World: all of her'), ('22-phone-talk-b', 'Talk: close, a little below her eyes'), ('23-phone-talk-delighted', 'Her feelings show')], (0, 0, 412, 915)),
    ('head', 'The numbers'),
    ('text', ['Brim across: 33 cm today, 58 cm now (25 cm wider). Front to back: 37 cm, then 60 cm.',
              'Front edge of the brim: 1.57 m high today, 1.50 m now. Her eyes are at 1.51 m.',
              'Her height with the hat: 1.73 m before and after (the crown is not changed).',
              'Triangles: 688,000 before and after (the brim\'s points are moved, none are added).',
              'No painted shadow: her face, glasses, neck and hair are exactly as Coven paints them.',
              'The page: one file, 2.74 MB. Real frame rates can only be read on the laptop and the phone.']),
]
def measure_text(d, s, f, width):
    words, lines, cur = s.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=f) <= width: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines
def lay(draw_on):
    y = PAD; d = ImageDraw.Draw(draw_on)
    for r in rows:
        if r[0] == 'title':
            y += 10; d.text((PAD + 4, y), r[1], font=F_T, fill=INK); y += 54
            for ln in measure_text(d, r[2], F_L, W - 2 * PAD - 8): d.text((PAD + 4, y), ln, font=F_L, fill=DIM); y += 29
            y += 8
        elif r[0] == 'head':
            y += 14; d.rectangle([PAD, y + 4, PAD + 5, y + 4 + 26], fill=GOLD)
            for ln in measure_text(d, r[1], F_H, W - 2 * PAD - 20): d.text((PAD + 16, y), ln, font=F_H, fill=INK); y += 35
            y += 6
        elif r[0] == 'pics':
            n = len(r[1]); cw = (W - PAD * (n + 1)) // n; hmax = 0
            for i, (name, label) in enumerate(r[1]):
                im = Image.open(os.path.join(SH, name + '.jpg')).convert('RGB')
                if r[2]: im = im.crop(r[2])
                else: im = im.crop((0, 26, im.width, im.height))            # the frame count in the corner is cut off: it is not a real frame rate here
                h = round(im.height * cw / im.width); im = im.resize((cw, h), Image.LANCZOS); x = PAD + i * (cw + PAD)
                draw_on.paste(im, (x, y)); yy = y + h + 5
                for ln in measure_text(d, label, F_L, cw - 4): d.text((x + 2, yy), ln, font=F_L, fill=GOLD); yy += 27
                hmax = max(hmax, yy - y)
            y += hmax + 8
        elif r[0] == 'text':
            for s in r[1]:
                lines = measure_text(d, s, F_N, W - 2 * PAD - 30); d.ellipse([PAD + 6, y + 10, PAD + 14, y + 18], fill=GOLD)
                for ln in lines: d.text((PAD + 26, y), ln, font=F_N, fill=INK); y += 31
                y += 5
    return y + PAD
H = lay(Image.new('RGB', (W, 12000), BG)); S = Image.new('RGB', (W, H), BG); lay(S)
out = os.path.join(HERE, '..', 'io-brim-sheet.jpg'); S.save(out, quality=86); print('io-brim-sheet.jpg', S.size, round(os.path.getsize(out) / 1024), 'KB')
