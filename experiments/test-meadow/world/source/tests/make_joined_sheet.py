"""make_joined_sheet.py (step 3, Dec 8): joined-sheet.jpg, one tall picture for a phone (1080 wide, at most 7,900 tall),
from the pictures joined_grass.py and joined_play.py took. Also copies each picture into ../../screenshots/joined/.
    python3 -I make_joined_sheet.py [shots folder]"""
import os, sys, shutil
from PIL import Image, ImageDraw, ImageFont, ImageChops
HERE = os.path.dirname(os.path.abspath(__file__))
SH = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/work/meadow/joined/shots'
WORLD = os.path.abspath(os.path.join(HERE, '..', '..'))
OUTD = os.path.join(WORLD, 'screenshots', 'joined'); os.makedirs(OUTD, exist_ok=True)
F = lambda s, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
BG, GOLD, INK, DIM = (13, 8, 22), (240, 201, 122), (239, 230, 247), (185, 169, 201)
W = 1080; blocks = []

def text_block(lines, size=26, col=INK, pad=14, bold=False):
    f = F(size, bold); lh = int(size * 1.34); out = []
    for l in lines:                        # wrap to the width
        words, cur = l.split(' '), ''
        for w in words:
            t = (cur + ' ' + w).strip()
            if f.getlength(t) > W - 44 and cur: out.append(cur); cur = w
            else: cur = t
        out.append(cur)
    im = Image.new('RGB', (W, pad * 2 + lh * len(out)), BG); d = ImageDraw.Draw(im)
    for i, l in enumerate(out): d.text((22, pad + i * lh), l, font=f, fill=col)
    return im
def head(t): return text_block([t], 34, GOLD, 18, True)
def pic(name): return Image.open(os.path.join(SH, name + '.jpg')).convert('RGB')
def row(names, labels, h=None):
    ims = [pic(n) for n in names] if isinstance(names[0], str) else names
    n = len(ims); gap = 6; w = (W - gap * (n - 1)) // n
    ims = [i.resize((w, round(i.height * w / i.width))) for i in ims]
    hh = max(i.height for i in ims); lab = 40
    im = Image.new('RGB', (W, hh + lab), BG); d = ImageDraw.Draw(im)
    for k, i in enumerate(ims):
        x = k * (w + gap); im.paste(i, (x, 0))
        if labels: d.text((x + 6, hh + 6), labels[k], font=F(21 if n < 4 else 18, True), fill=GOLD)
    return im

blocks.append(text_block(['The test meadow, step 3: joined'], 44, GOLD, 22, True))
blocks.append(text_block(['Corrupted deer you cure in real time, random fights that open the arena, and half the grass. One file, test-meadow.html, 17.2 MB, works offline. Dec 8, 2026.'], 25, DIM))

blocks.append(head('1. Half the grass (Laptop setting, the same view)'))
blocks.append(row(['grass-laptop-before', 'grass-laptop-after'], ['Before: step 1 grass', 'After: half']))
blocks.append(text_block(['Grass triangles at the start view: Phone 102,300 -> 51,150; Laptop 884,300 -> 442,130. Whole frame at the start: Phone 1.83 -> 1.77 million; Laptop 2.94 -> 2.50 million.'], 23, INK))

blocks.append(head('2. The wind still moves it (three stills, 0.4 s apart)'))
w = [pic('wind-laptop-%d' % i) for i in range(3)]
w = [i.crop((0, 140, 1080, 720)) for i in w]
blocks.append(row(w, ['0.0 s', '0.4 s', '0.8 s']))
diff = ImageChops.difference(w[0].convert('L'), w[1].convert('L')).point(lambda v: 255 if v > 28 else 0)
dd = Image.merge('RGB', (diff, diff.point(lambda v: v * 0.8), diff.point(lambda v: v * 0.5)))
blocks.append(row([dd, w[0]], ['What moved in 0.4 s (light = moved)', 'The first still']))

blocks.append(head('3. A corrupted deer, cured in real time (Io alone)'))
blocks.append(row(['cure-1-notice', 'cure-2-lunge'], ['It notices her (pink spark)', 'It lunges']))
blocks.append(row(['cure-3-hurt-bar', 'cure-4-blade'], ['Hit: her light bar, top, 100 -> 85', 'Blade: pushed back 2 m, flinches']))
blocks.append(row(['cure-5-cast', 'cure-6-calmed'], ['Cure: her starbolts land', 'Calmed: "itself again"']))
blocks.append(row(['cure-7-thanks', 'deer-close'], ['Thank-you, then back to the wild', 'A corrupted deer, close']))
blocks.append(text_block(['Io alone: 4 Cures and 1 Blade calmed it (its curse is 75). With Kore helping (another run): Io 1 cast, Kore 4.'], 23, INK))

blocks.append(head('4. The phone screen: four buttons, one small bar'))
up, side = pic('phone-upright'), pic('phone-sideways')
up = up.resize((round(412 * 0.82), round(880 * 0.82))); side = side.resize((W - up.width - 8, round(412 * (W - up.width - 8) / 880)))
im = Image.new('RGB', (W, up.height + 40), BG); im.paste(up, (0, 0)); im.paste(side, (up.width + 8, 0))
d = ImageDraw.Draw(im); d.text((6, up.height + 6), 'Upright 412 x 880', font=F(21, True), fill=GOLD); d.text((up.width + 14, side.height + 6), 'Sideways 880 x 412', font=F(21, True), fill=GOLD)
blocks.append(im)

blocks.append(head('5. A random fight (won): out and back'))
blocks.append(row(['enc-win-0-before', 'enc-win-1-iris', 'enc-win-2-arena', 'enc-win-3-endcard', 'enc-win-4-back'], ['Walking', 'Night closes', 'The arena', 'End card', 'Same spot']))
blocks.append(text_block(['Io stood on the same spot before and after (150, -40, to the hundredth of a metre). The meadow drew 0 to 1 frames while the arena was open, then drew again; the arena left no 3D behind.'], 23, INK))
blocks.append(head('6. Ran away, and lost'))
blocks.append(row(['enc-flee-3-endcard', 'enc-flee-4-back', 'enc-lose-2-arena', 'enc-lose-3-endcard', 'enc-lose-4-back'], ['Fled', 'Same spot', 'The tough one', 'Lost', 'Woke at altar']))
blocks.append(text_block(['Lost deep in the blight at 330, -40: woke at the lesser altar by the blight (247, -70), facing it, light full.'], 23, INK))

H = sum(b.height for b in blocks)
sheet = Image.new('RGB', (W, H), BG); y = 0
for b in blocks: sheet.paste(b, (0, y)); y += b.height
if H > 7900: sheet = sheet.resize((round(W * 7900 / H), 7900)); canvas = Image.new('RGB', (W, 7900), BG); canvas.paste(sheet, ((W - sheet.width) // 2, 0)); sheet = canvas
sheet.save(os.path.join(WORLD, 'joined-sheet.jpg'), quality=86)
print('sheet', sheet.size, os.path.getsize(os.path.join(WORLD, 'joined-sheet.jpg')))
for f in sorted(os.listdir(SH)):
    if f.endswith('.jpg'): shutil.copy(os.path.join(SH, f), os.path.join(OUTD, f))
print('copied', len(os.listdir(OUTD)), 'pictures to', OUTD)
