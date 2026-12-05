"""The prop kit's colours, read off Chris's paintings. Each material is sampled from a small box of a painting where
only that material shows; the tones kept are its dark (15th), middle (50th) and light (88th) brightness percentiles.

Run:  python3 tools/props/palette.py [sheet.png]   -> tools/props/palette.json (and a sheet of the boxes, to check them)
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/'
BG = R + 'assets/2d/backgrounds/'
# material: [(painting, (u0, v0, u1, v1)), ...]
SRC = {
    'wood':      [('harbor-compass-plaza.png', (200, 845, 244, 915)), ('Inn-Room.png', (20, 850, 180, 930)), ('harbor-compass-plaza.png', (60, 772, 120, 800)), ('harbor-compass-plaza.png', (200, 772, 240, 800))],
    'wood_dark': [('harbor-compass-plaza.png', (10, 705, 90, 760))],
    'iron':      [('harbor-compass-plaza.png', (4, 690, 92, 700)), ('harbor-compass-plaza.png', (4, 740, 92, 748))],
    'brass':     [('harbor-compass-plaza.png', (138, 686, 186, 712))],
    'rope':      [('harbor-compass-plaza.png', (262, 868, 380, 928))],
    'copper':    [('harbor-compass-plaza.png', (1298, 812, 1356, 832)), ('harbor-compass-plaza.png', (1555, 645, 1630, 665))],
    'stone':     [('harbor-compass-plaza.png', (1440, 826, 1540, 860))],
    'parchment': [('harbor-compass-plaza.png', (210, 392, 262, 450))],
    'banner':    [('harbor-compass-plaza.png', (188, 210, 214, 300))],
    'gold':      [('harbor-compass-plaza.png', (216, 226, 236, 246))],
    'burlap':    [('General-Shop-Counter.png', (1450, 440, 1620, 560))],
    'wicker':    [('Inn-Room.png', (592, 398, 650, 440)), ('Weavers-Shop.png', (1300, 465, 1400, 530))],
    'paper':     [('Forest-Path-Red-Sand.png', (140, 100, 270, 240))],
    'rock':      [('willow-falls-terrace.png', (10, 800, 120, 880)), ('willow-falls-terrace.png', (50, 615, 140, 670)), ('Forest-Path-Red-Sand.png', (1330, 765, 1400, 795))],
    'moss':      [('willow-falls-terrace.png', (150, 662, 195, 688))],
    'plinth':    [('broken-ring-plateau.png', (1490, 460, 1590, 590))],
    'glass':     [('harbor-compass-plaza.png', (150, 718, 175, 760))],
}


def sample(src):
    px = []
    for f, box in src:
        im = np.asarray(Image.open(BG + f).convert('RGB').crop(box)).reshape(-1, 3).astype(float)
        px.append(im)
    px = np.concatenate(px)
    lum = px @ [0.3, 0.55, 0.15]
    o = np.argsort(lum)
    out = {}
    for k, q in (('lo', 0.15), ('mid', 0.5), ('hi', 0.88)):
        w = o[max(0, int((q - 0.05) * len(o))):int((q + 0.05) * len(o)) + 1]     # average a band of pixels round that percentile
        out[k] = [int(round(v)) for v in px[w].mean(0)]
    return out


if __name__ == '__main__':
    pal = {k: sample(v) for k, v in SRC.items()}
    for k, v in pal.items(): print(f'{k:10s}', v)
    json.dump({'_how': 'tools/props/palette.py: 15th/50th/88th brightness percentiles of a box of a painting',
               'sources': {k: [[f, list(b)] for f, b in v] for k, v in SRC.items()}, **pal},
              open(R + 'tools/props/palette.json', 'w'), indent=1)
    if len(sys.argv) > 1:                                    # a check sheet: each box, enlarged, with its three tones
        rows = []
        for k, v in SRC.items():
            f, b = v[0]
            c = Image.open(BG + f).convert('RGB').crop((b[0] - 20, b[1] - 20, b[2] + 20, b[3] + 20))
            s = 120 / max(c.size); c = c.resize((max(1, int(c.width * s)), max(1, int(c.height * s))))
            row = Image.new('RGB', (420, 130), (30, 26, 40)); row.paste(c, (4, 4))
            d = ImageDraw.Draw(row); d.rectangle((4 + 20 * s, 4 + 20 * s, 4 + c.width - 20 * s, 4 + c.height - 20 * s), outline='yellow')
            for i, t in enumerate(('lo', 'mid', 'hi')): d.rectangle((140 + i * 50, 30, 185 + i * 50, 100), fill=tuple(pal[k][t]))
            d.text((300, 55), k, fill='white'); rows.append(row)
        sh = Image.new('RGB', (840, 130 * ((len(rows) + 1) // 2)))
        for i, r in enumerate(rows): sh.paste(r, ((i % 2) * 420, (i // 2) * 130))
        sh.save(sys.argv[1])
