"""The kit sheet Chris looks at: every prop from the front and at three-quarter, with its name, size and triangles.
Run:  python3 tools/props/sheet.py <render folder> docs/props/kit.png
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/'
SRC, OUT = sys.argv[1], sys.argv[2]
props = json.load(open(R + 'assets/3d/props/props.json'))['props']


def font(n):
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf', '/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf'):
        if os.path.exists(f): return ImageFont.truetype(f, n)
    return ImageFont.load_default()


F1, F2 = font(30), font(20)
cols, cw, ch, im = 4, 520, 330, 250
rows = (len(props) + cols - 1) // cols
sheet = Image.new('RGB', (cols * cw, 90 + rows * ch), '#1a1422')
d = ImageDraw.Draw(sheet)
d.text((20, 20), f'The prop kit: {len(props)} props, {sum(p["triangles"] for p in props):,} triangles, {sum(p["kb"] for p in props):.0f} KB in all. Front, and at three-quarter.', fill='#f0e2c4', font=F1)
for i, p in enumerate(props):
    x, y = (i % cols) * cw, 90 + (i // cols) * ch
    for k, tag in enumerate(('front', '34')):
        a = Image.open(os.path.join(SRC, f'{p["name"]}_{tag}.png')).convert('RGB').resize((im, im), Image.LANCZOS)
        sheet.paste(a, (x + 6 + k * (im + 4), y))
    s = p['size_m']
    d.text((x + 10, y + im + 6), p['name'], fill='#ffd27a', font=F1)
    d.text((x + 10, y + im + 42), f'{s[0]:.2f} x {s[1]:.2f} x {s[2]:.2f} m · {p["triangles"]:,} tri · {p["kb"]:.0f} KB · {p["rooms"]} rooms', fill='#cdbfa8', font=F2)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
sheet.save(OUT, optimize=True)
print(OUT, sheet.size, os.path.getsize(OUT) // 1024, 'KB')
