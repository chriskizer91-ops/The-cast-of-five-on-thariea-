"""Head close-ups next to the head turnaround, at the drawing's own scale: one row per set (e.g. before, after), the art at the bottom.
usage: python3 head_compare.py out.png dir1:label1[:Name1] [dir2:label2[:Name2] ...]   (dirs hold <label>_head_<view>.png from shoot.js, jobs_check.json)
"""
import sys, math, os
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pipeline'))
import views as V

# view name in the shots -> centre of that view in the head sheet (pixels): the camera looks at x = z = 0, y = 2.02 (head-local y .576)
X, Y, Z = V.HEAD_OFF
CV = V.H_V0 - (2.02 - Y) * V.SH
VIEWS = [('front', V.H_FRONT_CX - X * V.SH, CV), ('q34', 652, CV), ('side', V.H_SIDE_CZ + Z * V.SH, CV), ('back', V.H_BACK_CX + X * V.H_BACK_SX, CV + V.H_BACK_DV)]
LAB = {'front': 'front', 'q34': 'three-quarter', 'side': 'side', 'back': 'back'}


def main():
    out = sys.argv[1]; sets = [(a.split(':') + [a.split(':')[1]])[:3] for a in sys.argv[2:]]   # dir:label[:Name shown]
    art = Image.open(V.ART + 'head_turnaround.png').convert('RGB')
    Wc, Hc = 400, 400
    rows = []
    for d, lab, shown in sets:
        row = []
        for name, u, v in VIEWS:
            im = Image.open(f'{d}/{lab}_head_{name}.png').convert('RGB')
            ppu = im.height / (2 * 18 * math.tan(math.radians(2.6)))
            k = V.SH / ppu; im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
            cx, cy = im.width / 2, im.height / 2
            row.append(im.crop((int(cx - Wc / 2), int(cy - Hc / 2), int(cx + Wc / 2), int(cy + Hc / 2))))
        rows.append((shown, row))
    rows.append(('art', [art.crop((int(u - Wc / 2), int(v - Hc / 2), int(u + Wc / 2), int(v + Hc / 2))) for _, u, v in VIEWS]))
    S = Image.new('RGB', (Wc * len(VIEWS), (Hc + 30) * len(rows)), (250, 244, 236)); dr = ImageDraw.Draw(S)
    try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22)
    except OSError: font = ImageFont.load_default()
    for r, (lab, row) in enumerate(rows):
        for i, im in enumerate(row):
            S.paste(im, (i * Wc, r * (Hc + 30) + 30))
            dr.text((i * Wc + 8, r * (Hc + 30) + 3), f'{lab}: {LAB[VIEWS[i][0]]}', fill=(60, 30, 20), font=font)
    S.save(out); print(out, S.size)


if __name__ == '__main__':
    main()
