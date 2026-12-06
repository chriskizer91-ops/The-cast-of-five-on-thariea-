"""Head close-ups of the three touch-ups, before (top row) and after (bottom row).
usage: python3 closeups.py out.png shotdir   (shotdir holds original_* and touched_* from shoot.js with jobs_check.json and
       jobs_zoom.json)
"""
import sys
from PIL import Image, ImageDraw, ImageFont

# (title, shot, crop box as fractions of the picture)
CELLS = [('1. tuft, front', 'head_front', (.2, 0, .8, .6)),
         ('1. tuft, three-quarter', 'head_q34', (.2, 0, .8, .6)),
         ('2. side of head by the ear', 'head_side', (.36, .1, .86, .6)),
         ('2. other side', 'head_sideM', (.14, .1, .64, .6)),
         ('3. back of head and ears', 'head_back', (0, .2, .6, .8)),
         ('3. back corner, close', 'zs_b34', (0, 0, 1, 1))]
S_ = 380


def main():
    out, d = sys.argv[1], sys.argv[2]
    try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 19)
    except OSError: font = ImageFont.load_default()
    LH = 30
    S = Image.new('RGB', (S_ * len(CELLS), (S_ + LH) * 2), (250, 244, 236)); dr = ImageDraw.Draw(S)
    for r, (lab, name) in enumerate((('original', 'before'), ('touched', 'after'))):
        for i, (title, shot, (x0, y0, x1, y1)) in enumerate(CELLS):
            im = Image.open(f'{d}/{lab}_{shot}.png').convert('RGB'); w, h = im.size
            c = im.crop((int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h))); c.thumbnail((S_, S_), Image.LANCZOS)
            S.paste(c, (i * S_ + (S_ - c.width) // 2, r * (S_ + LH) + LH))
            dr.text((i * S_ + 6, r * (S_ + LH) + 4), f'{name}: {title}', fill=(60, 30, 20), font=font)
    S.save(out); print(out, S.size)


if __name__ == '__main__':
    main()
