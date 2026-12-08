"""make_panel_sheet.py: panel-sheet.jpg, one tall picture for a phone (1080 wide, at most 7,900 tall), from the pictures in
screenshots/panel/ and the numbers in panel-switches.json and panel-thinking.json."""
import json, os
from PIL import Image, ImageDraw, ImageFont
W = '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/'
SH, T = W + 'screenshots/panel/', W + 'source/tests/'
F = lambda s, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
MONO = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf', 23)
BG, GOLD, INK, DIM = (16, 11, 28), (240, 201, 122), (239, 230, 247), (185, 169, 201)
blocks = []
def text_block(lines, size=30, bold=False, color=INK, pad=14):
    f = F(size, bold); h = sum(size + 10 for _ in lines) + pad * 2
    im = Image.new('RGB', (1080, h), BG); d = ImageDraw.Draw(im); y = pad
    for ln in lines: d.text((30, y), ln, font=f, fill=color); y += size + 10
    blocks.append(im)
def wrap(s, n=60):
    out, cur = [], ''
    for w in s.split():
        if len(cur) + len(w) + 1 > n: out.append(cur); cur = w
        else: cur = (cur + ' ' + w).strip()
    return out + ([cur] if cur else [])
def row(files, labels, w=340, gap=20):
    ims = [Image.open(SH + f).convert('RGB') for f in files]
    ims = [im.resize((w, round(im.height * w / im.width))) for im in ims]
    h = max(i.height for i in ims) + 44
    out = Image.new('RGB', (1080, h), BG); d = ImageDraw.Draw(out)
    x = (1080 - (len(ims) * w + (len(ims) - 1) * gap)) // 2
    for im, lab in zip(ims, labels):
        d.text((x, 6), lab, font=F(24, True), fill=GOLD); out.paste(im, (x, 40)); x += w + gap
    blocks.append(out)
def table(head, rows, widths, size=23):
    f, fb = F(size), F(size, True); h = (len(rows) + 1) * (size + 14) + 20
    im = Image.new('RGB', (1080, h), BG); d = ImageDraw.Draw(im); y = 10
    def line(cells, font, col):
        x = 30
        for c, wd in zip(cells, widths):
            if wd < 0: d.text((x + (-wd) - d.textlength(str(c), font=font), y), str(c), font=font, fill=col); x += -wd
            else: d.text((x, y), str(c), font=font, fill=col); x += wd
    line(head, fb, GOLD); y += size + 14
    for r in rows: line(r, f, INK); y += size + 14
    blocks.append(im)

text_block(['The test panel in the meadow (Dec 8)'], 44, True, GOLD)
text_block(wrap('Tap the small numbers in the top left corner: a panel opens. It shows what each frame costs and has a switch for each piece of the scene. "Run the test" switches each piece off in turn, by itself, and gives a table to paste to Claude.'), 28, False, DIM)
text_block(['1. The normal screen: unchanged'], 34, True, GOLD)
row(['normal-before.jpg', 'normal-now.jpg', 'open-upright.jpg'], ['Before this step', 'Now (panel closed)', 'Numbers tapped'])
text_block(wrap('Before and now: the same picture, 1,615,890 triangles each. The panel is hidden until the numbers are tapped. The X closes it.'), 26, False, DIM)
text_block(['2. Sideways'], 34, True, GOLD)
row(['open-sideways.jpg'], ['Phone held sideways: the panel sits on the right'], w=1000)
text_block(['3. The switches, group by group'], 34, True, GOLD)
row(['group-1.jpg', 'group-2.jpg', 'group-3.jpg'], ['The witches', 'How they move', 'The meadow'])
row(['group-4.jpg', 'group-5.jpg', 'reload-old-trees.jpg'], ['Air, light, screen', 'Drawing', 'Reloaded on "Old" trees'])
text_block(['4. What some switches do (panel closed)'], 34, True, GOLD)
row(['switch-0-as-it-is.jpg', 'switch-1-witches-light.jpg', 'switch-3-other-hidden.jpg', 'switch-9-trees-off.jpg', 'switch-10-grass-off.jpg', 'switch-21-sharp-0.5.jpg'],
    ['As it is', 'Light', 'Kore hidden', 'Trees off', 'Grass off', 'Half sharp'], w=165, gap=13)
sw = json.load(open(T + 'panel-switches.json'))
b = sw['before']; rows = []
NAMES = {'witches=light': 'Witches light', 'witches=hidden': 'Witches hidden', 'other=hidden': 'Other witch hidden', 'lamps=off': 'Lamps off', 'pose=frozen': 'All motion frozen',
         'cloth=frozen': "Kore's cloth frozen", 'veil=off': "Kore's veil off", 'chains=frozen': "Io's hair frozen", 'trees=off': 'Trees off', 'grass=off': 'Grass off', 'small=off': 'Small plants off',
         'stones=off': 'Rocks off', 'deer=off': 'Deer off (none in view)', 'water=off': 'Water off', 'haze=off': 'Haze off', 'sky=plain': 'Plain sky', 'fireflies=off': 'Fireflies off',
         'sparks=off': 'Sparks off', 'copy=skip': 'Last copy skipped', 'sharp=0.75': 'Sharpness 3/4', 'sharp=0.5': 'Sharpness half', 'view=short': 'View short'}
rows.append(['As it is', f"{b['tris']:,}", b['calls'], b['think'], ''])
for k, n in NAMES.items():
    r = sw[k]; note = f"   pixels x{r['pr'] / b['pr']:.2f}" if r['pr'] != b['pr'] else ''
    rows.append([n, f"{r['tris']:,}", r['calls'], r['think'], note])
a = sw['after']; rows.append(['All put back', f"{a['tris']:,}", a['calls'], a['think'], ''])
text_block(['5. Every switch checked here'], 34, True, GOLD)
text_block(wrap('Woodland edge, Phone setting. Triangles and draw calls in the next picture; thinking = ms a frame on THIS machine (frames at 0.05 s; it wobbles by about 5 ms run to run). Page errors: 0.'), 24, False, DIM)
table(['Switch', 'triangles', 'draws', 'think', ''], rows, [330, -190, -100, -110, 300], 22)
text_block(['6. "Run the test", run to the end here'], 34, True, GOLD)
row(['run-standing.jpg', 'run-gliding-light.jpg', 'run-results.jpg'], ['Running, standing', 'Running, gliding', 'Results'])
row(['run-results-2.jpg', 'run-results-3.jpg', 'arena-light.jpg'], ['The table', 'Copy results', 'A fight, witches Light'])
text_block(wrap('Here it took 69 s (waits shortened: this machine draws ~1 frame a second). Afterwards: same triangles (1,615,890), same spot, every switch as before. The fight used the light witches: 0.16 million triangles against 1.34 million with full ones.'), 24, False, DIM)
th = json.load(open(T + 'panel-thinking.json'))
text_block(['7. Thinking time, measured here'], 34, True, GOLD)
text_block(wrap("Milliseconds a frame spent THINKING (not drawing) on THIS machine, frames at 0.05 s. Not the phone's numbers: only the proportions carry over."), 24, False, DIM)
st = {r['name']: r for r in th['standing']}; gl = {r['name']: r for r in th['gliding']}
rows = []
for r in th['standing']:
    n = r['name']; s = r['sec']; g = gl[n]
    rows.append([n, r['think'], g['think'], s.get('cloth', 0), s.get('veil', 0)])
table(['With this off', 'standing', 'gliding', "cloth", 'veil'], rows, [430, -150, -150, -130, -110], 22)
text_block(wrap("Kore's cloth is about 36 of the 41 ms. Light witches: 41 -> 5.5 ms."), 26, True, INK)
sheet_h = sum(b.height for b in blocks)
out = Image.new('RGB', (1080, sheet_h), BG); y = 0
for bl in blocks: out.paste(bl, (0, y)); y += bl.height
print('sheet height', sheet_h)
assert sheet_h <= 7900, sheet_h
out.save(W + 'panel-sheet.jpg', quality=84)
print(os.path.getsize(W + 'panel-sheet.jpg'))
