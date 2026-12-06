"""Five views of the whole of young Pip, before and after, with Chris's body turnaround underneath at the same scale, plus how well
each outline matches the drawing (IoU: the overlap of the two silhouettes divided by their union; 1.0 would be a perfect match).
The same method as the source repo's tools/cmp2.py (the one behind pip-v5-vs-turnaround.png): camera 18 away, 12-degree view,
looking at y 1.45, scaled to the turnaround's 223 pixels per unit, model outline slid up to 14 px to its best overlap.

usage: python3 body_compare.py out.png numbers.json shotdir label1:Name1 label2:Name2
       (shotdir holds <label>_body_<view>.png and _m.png from shoot.js with jobs_check.json)
"""
import sys, os, json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pipeline'))
import views as V

VIEWS = ['front', 'q34', 'side', 'back34', 'back']
NAMES = ['front', 'three-quarter', 'side', 'back three-quarter', 'back']
REFX = [208, 548, 880, 1218, 1569]; REFY = 429
CW, CH = 360, 680
HEADROWS = 300      # the top 300 rows of each picture: the head down to the chin


def main():
    out, numbers, d = sys.argv[1], sys.argv[2], sys.argv[3]; sets = [a.split(':') for a in sys.argv[4:]]
    ref = Image.open(V.ART + 'body_turnaround_b.png').convert('RGB'); _, rfg, _ = V.sheet('body')
    try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 18)
    except OSError: font = ImageFont.load_default()
    LH = 54
    try: font2 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 17)
    except OSError: font2 = font
    S = Image.new('RGB', (CW * 5, (CH + LH) * (len(sets) + 1)), (250, 244, 236)); dr = ImageDraw.Draw(S)
    res = {}
    for r, (lab, name) in enumerate(sets):
        res[name] = {}
        for i, vn in enumerate(VIEWS):
            im = Image.open(f'{d}/{lab}_body_{vn}.png').convert('RGB'); ppu = im.height / (2 * 18 * math.tan(math.radians(6)))
            k = 223 / ppu; im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
            cx, cy = im.width // 2, im.height // 2; box = (cx - CW // 2, cy - CH // 2 + 20, cx + CW // 2, cy + CH // 2 + 20)
            mm = Image.open(f'{d}/{lab}_body_{vn}_m.png').convert('RGB').resize(im.size, Image.NEAREST)
            a = np.asarray(mm.crop(box)).astype(int); mod = ~((a[..., 1] > 200) & (a[..., 0] < 90) & (a[..., 2] < 90))
            rx = REFX[i]; y0 = REFY - CH // 2 + 20; x0 = rx - CW // 2
            rm = rfg[y0:y0 + CH, x0:x0 + CW].copy(); L, n = ndi.label(rm)
            if n > 1: rm = L == (1 + int(np.argmax(ndi.sum(rm, L, range(1, n + 1)))))
            best = (0, 0, 0)
            for dx in range(-14, 15, 2):
                for dy in range(-6, 7, 2):
                    sh = np.roll(np.roll(mod, dx, 1), dy, 0); iou = (sh & rm).sum() / max(1, (sh | rm).sum())
                    if iou > best[0]: best = (iou, dx, dy)
            sh = np.roll(np.roll(mod, best[1], 1), best[2], 0)[:HEADROWS]; hr = rm[:HEADROWS]
            hiou = (sh & hr).sum() / max(1, (sh | hr).sum())
            res[name][NAMES[i]] = round(float(best[0]), 3); res[name + ' (head only)'] = res.get(name + ' (head only)', {}); res[name + ' (head only)'][NAMES[i]] = round(float(hiou), 3)
            y = r * (CH + LH)
            S.paste(im.crop(box), (i * CW, y + LH))
            dr.text((i * CW + 8, y + 4), f'{name}: {NAMES[i]}', fill=(60, 30, 20), font=font)
            dr.text((i * CW + 8, y + 28), f'outline match {best[0]:.3f} (head {hiou:.3f})', fill=(60, 30, 20), font=font2)
    y = len(sets) * (CH + LH)
    for i in range(5):
        rx = REFX[i]; S.paste(ref.crop((rx - CW // 2, REFY - CH // 2 + 20, rx + CW // 2, REFY + CH // 2 + 20)), (i * CW, y + LH))
        dr.text((i * CW + 8, y + 4), f'art: {NAMES[i]}', fill=(60, 30, 20), font=font)
    S.save(out)
    for name in res: res[name]['average'] = round(float(np.mean(list(res[name].values()))), 3)
    json.dump(res, open(numbers, 'w'), indent=1); print(json.dumps(res, indent=1))


if __name__ == '__main__':
    main()
