"""Turn the harbour renders into the proof pictures Chris looks at (docs/props/harbor/):
  phone-*.jpg            each phone screenshot (412 x 915 at the phone's 2.625 pixel density, saved at half size)
  phone-strip.jpg        all of them side by side, labelled
  open-stones.jpg        the kit on the open stones, with Pip behind the crate and behind the barrel
Run:  python3 tools/props/pictures.py <phone folder> <demo folder> docs/props/harbor
"""
import glob, os, sys
from PIL import Image, ImageDraw, ImageFont

PH, DEMO, OUT = sys.argv[1:4]
os.makedirs(OUT, exist_ok=True)
F = lambda n: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf', n) if os.path.exists('/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf') else ImageFont.load_default()
LAB = {'cutouts': 'painted cut-outs (the room now)', '3d': '3D props on their painted twins', 'open-stones': '3D props on open stones (a test)'}
order = ['phone-left-cutouts', 'phone-left-3d', 'phone-stairs-cutouts', 'phone-stairs-3d', 'phone-open-open-stones']
ims = []
for n in order:
    im = Image.open(os.path.join(PH, n + '.png')).convert('RGB')
    im = im.resize((im.width // 2, im.height // 2), Image.LANCZOS); im.save(os.path.join(OUT, n + '.jpg'), quality=86)
    ims.append((n, im.resize((412, 915), Image.LANCZOS)))
strip = Image.new('RGB', (len(ims) * 424 + 12, 915 + 70), '#1a1422'); d = ImageDraw.Draw(strip)
for k, (n, im) in enumerate(ims):
    strip.paste(im, (12 + k * 424, 70)); tag = n.split('-', 2)[2]
    d.text((14 + k * 424, 8), ('by the crate' if '-left-' in n else 'by the stairs' if 'stairs' in n else 'open stones'), fill='#ffd27a', font=F(22))
    d.text((14 + k * 424, 38), LAB[tag], fill='#f0e2c4', font=F(16))
strip.save(os.path.join(OUT, 'phone-strip.jpg'), quality=85)
a = Image.open(os.path.join(DEMO, 'pip_after_0.png')).convert('RGB').crop((300, 400, 1100, 780))
b = Image.open(os.path.join(DEMO, 'pip_after_2.png')).convert('RGB').crop((300, 400, 1100, 780))
o = Image.new('RGB', (1620, 440), '#1a1422'); d = ImageDraw.Draw(o)
o.paste(a, (6, 54)); o.paste(b, (814, 54))
d.text((10, 12), 'Pip behind the 3D crate', fill='#ffd27a', font=F(22)); d.text((818, 12), 'Pip behind the 3D barrel', fill='#ffd27a', font=F(22))
o.save(os.path.join(OUT, 'open-stones.jpg'), quality=88)
print('pictures in', OUT)
