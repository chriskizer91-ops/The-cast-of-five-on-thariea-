#!/usr/bin/env python3
"""cut_meadow.py: cuts the test meadow out of Coven of the Moon Faire's own map of Aethermoor, at Coven's size (one third).

    python3 -I cut_meadow.py            writes meadow_data.js beside this file (and meadow_cut.png, a picture of the cut)

Reads (never writes) Coven's two map pictures: game/art/world/aethermoor-terrain-height.png and -kinds.png
(one pixel = 4 atlas pixels = 40 m on the map; heights and kinds decoded as Coven's own engine/land/atlas.js does).
Coven puts its land on the map at one third size (game/places/zone-1.js): one atlas pixel (10 m) is 3.333 m here, and
heights are a third too. Wickhollow's pin (1348, 1838) is Coven's (0, 0); the Moon Faire's camp is 70 m west and 128 m
south of it. Here the camp is (0, 0): x east, z south (Coven's own way round), metres.

Writes the same kind of data file Eleven Altars' region kit writes (tools/regionkit/cut.py), so its RegionWorld can make
it playable: a grid of heights and ground kinds (here one cell per map pixel: 13.33 m), each lake's own water level,
the border (where the walk ends), the start, and the camp's levelled ground as a "site".
"""
import json, math, os
import numpy as np
from PIL import Image

COVEN = '/home/claude/chriskizer91-ops/coven-of-the-moon-faire/game/art/world/'
HERE = os.path.dirname(os.path.abspath(__file__))
K = 10 / 3                      # metres here per atlas pixel (Coven: one third size)
VK = 1 / 3                      # heights: a third too
PIN0 = (1348, 1838)             # Wickhollow, Coven's (0, 0)
CAMP = (-70, 128)               # the Moon Faire's camp in Coven's metres (zone-1.js: camp x, z)
CAMP_ATLAS = (PIN0[0] + CAMP[0] / K, PIN0[1] + CAMP[1] / K)
STEP = 4 * K                    # one map pixel = 40 m on the map = 13.33 m here
SIZE = 1500.0                   # the frame (ground) is 1.5 km square round the camp
WATER_Y = -1.5                  # Coven: the map's water lies 1.5 m below land of the same height
# the walk's edge: an oval round the meadow, a little north of the camp (the meadow opens to the north)
BORDER_C, BORDER_A, BORDER_B = (0.0, -120.0), 390.0, 340.0
# the corrupted patch at the east edge (Claude's call, see REPORT.md): its middle and size, metres
CORRUPT = {'x': 430.0, 'z': -30.0, 'r': 165.0, 'blend': 150.0}


def load():
    h = np.asarray(Image.open(COVEN + 'aethermoor-terrain-height.png').convert('RGBA')).astype(np.float64)
    k = np.asarray(Image.open(COVEN + 'aethermoor-terrain-kinds.png').convert('RGBA'))[:, :, 0].astype(np.int32)
    HT = ((h[:, :, 0] * 256 + h[:, :, 1]) / 10 - 100) * 10     # metres above the sea, as atlas.js decodes it
    # the water's own height, as atlas.js works it out: on water its surface (the sea's is 0), carried 8 pixels out
    H, W = HT.shape
    water = k <= 2
    HW = np.where(water, np.where(k == 0, 0.0, HT), 0.0); known = water.copy()
    for _ in range(8):
        nk = known.copy(); nh = HW.copy()
        acc = np.zeros_like(HT); cnt = np.zeros_like(HT)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                sh = np.roll(np.roll(HW * known, dy, 0), dx, 1); sk = np.roll(np.roll(known, dy, 0), dx, 1)
                acc += sh; cnt += sk
        fill = (~known) & (cnt > 0)
        nh[fill] = acc[fill] / cnt[fill]; nk[fill] = True
        HW, known = nh, nk
    HW = np.where(known, HW, HT)
    return HT, HW, k


def main():
    HT, HW, KD = load()
    half = SIZE / 2 + 2 * STEP
    n = int(math.ceil(2 * half / STEP)) + 1
    x0, z0 = -half, half                  # row 0 is the largest z (Eleven Altars' RegionWorld reads row j at z0 - j * step)
    hs, ks, ws = [], [], []
    Hh, Ww = HT.shape
    for j in range(n):
        z = z0 - j * STEP
        for i in range(n):
            x = x0 + i * STEP
            ax, ay = CAMP_ATLAS[0] + x / K, CAMP_ATLAS[1] + z / K
            px, py = min(Ww - 1, max(0, int(round(ax / 4 - 0.5)))), min(Hh - 1, max(0, int(round(ay / 4 - 0.5))))
            hs.append(HT[py, px] * VK); ks.append(int(KD[py, px])); ws.append(HW[py, px] * VK + WATER_Y)
    hs = np.array(hs); ws = np.array(ws)
    # lift everything so the camp's ground stands 40 m up (the meadow's own height on the map at one third is about 41 m);
    # the game's still water (Eleven Altars' WL = 3) never sits on top of it
    lift = 0.0
    hd = [int(round(v * 10)) for v in hs + lift]
    wd = [int(round(v * 10)) for v in ws + lift]
    kk = ''.join('%x' % min(12, v) for v in ks)
    # the border: an oval, gently wobbled so it does not read as drawn with compasses
    border = []
    for t in range(48):
        a = t / 48 * 2 * math.pi
        wob = 1 + 0.05 * math.sin(3 * a + 0.7) + 0.03 * math.sin(7 * a + 2.1)
        border.append([round(BORDER_C[0] + math.cos(a) * BORDER_A * wob, 1), round(BORDER_C[1] + math.sin(a) * BORDER_B * wob, 1)])
    data = {
        'id': 'test-meadow', 'n': 0, 'name': 'The home meadow', 'wall': 'Woodland too thick to pass',
        'method': "Coven of the Moon Faire's map at one third size", 'atlas': {'centre': [round(CAMP_ATLAS[0], 1), round(CAMP_ATLAS[1], 1)], 'metresPerPixel': K},
        'size': SIZE, 'yOffset': lift, 'coven': {'pin': PIN0, 'camp': CAMP, 'k': K, 'vk': VK},
        'coarse': {'n': n, 'step': STEP, 'x0': x0, 'z0': z0, 'h': hd, 'k': kk, 'w': wd},
        'border': border, 'spawn': {'x': 0, 'z': 5, 'lookX': 0, 'lookZ': -100},
        'sites': [{'name': "The Moon Faire's camp (its tents come later)", 'x': 0, 'z': 0, 'r': 36}],
        'corrupt': CORRUPT,
    }
    out = os.path.join(HERE, 'meadow_data.js')
    with open(out, 'w') as f:
        f.write("// The test meadow: cut from Coven of the Moon Faire's map of Aethermoor at one third size by cut_meadow.py.\n")
        f.write("// Do not edit by hand; cut again. x east, z south, metres, the Moon Faire's camp at (0, 0).\n")
        f.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\n')
    # numbers
    inside = []
    for j in range(n):
        for i in range(n):
            x, z = x0 + i * STEP, z0 - j * STEP
            if ((x - BORDER_C[0]) / BORDER_A) ** 2 + ((z - BORDER_C[1]) / BORDER_B) ** 2 < 1: inside.append(j * n + i)
    hin = hs[inside]; kin = np.array(ks)[inside]
    names = {0: 'sea', 1: 'river', 2: 'lake', 3: 'pine', 4: 'leafy', 5: 'grass', 6: 'farm'}
    mix = {names.get(int(v), str(v)): round(float((kin == v).mean()), 3) for v in np.unique(kin)}
    print('wrote', out, '%.0f KB' % (os.path.getsize(out) / 1024))
    print('grid %d x %d cells of %.2f m; frame %.0f m' % (n, n, STEP, SIZE))
    print('walkable: %.0f m east-west, %.0f m north-south' % (2 * BORDER_A, 2 * BORDER_B))
    print('heights inside: %.1f to %.1f m; at the camp %.1f m' % (hin.min(), hin.max(), hs[int(round((z0 - 0) / STEP)) * n + int(round((0 - x0) / STEP))]))
    print('ground inside:', mix)
    # a picture of the cut: heights shaded, kinds coloured, the border in gold, the corruption in magenta, the camp red
    pal = {0: (20, 40, 120), 1: (40, 90, 200), 2: (40, 80, 190), 3: (20, 80, 40), 4: (60, 130, 50), 5: (140, 190, 90), 6: (200, 190, 110)}
    S = 4; img = np.zeros((n * S, n * S, 3), np.uint8)
    lo, hi = hs.min(), hs.max()
    for j in range(n):
        for i in range(n):
            c = np.array(pal.get(ks[j * n + i], (150, 150, 150)), float) * (0.55 + 0.45 * (hs[j * n + i] - lo) / (hi - lo + 1e-6))
            # image row 0 = north (smallest z)
            img[(n - 1 - j) * S:(n - j) * S, i * S:(i + 1) * S] = np.clip(c, 0, 255)
    im = Image.fromarray(img)
    from PIL import ImageDraw
    d = ImageDraw.Draw(im)
    P = lambda x, z: ((x - x0) / STEP * S, (n - 1 - (z0 - z) / STEP) * S)
    pts = [P(x, z) for x, z in border]; d.line(pts + [pts[0]], fill=(255, 210, 90), width=2)
    cx, cy = P(CORRUPT['x'], CORRUPT['z']); r = CORRUPT['r'] / STEP * S; rb = (CORRUPT['r'] + CORRUPT['blend']) / STEP * S
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(255, 60, 220), width=2); d.ellipse([cx - rb, cy - rb, cx + rb, cy + rb], outline=(200, 120, 255), width=1)
    ox, oy = P(0, 0); d.ellipse([ox - 4, oy - 4, ox + 4, oy + 4], fill=(255, 0, 0))
    wx, wy = P(70, -128); d.rectangle([wx - 3, wy - 3, wx + 3, wy + 3], outline=(255, 255, 255))
    im.save(os.path.join('/home/claude/work/meadow/scratch', 'meadow_cut.png'))


if __name__ == '__main__':
    main()
