"""The proof pictures for Chris -> docs/kore/v4/. Everything is rendered from the written GLB files (run.cjs build / checks).
   python3 sheets.py
"""
import os, json
HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE)
import numpy as np, cv2
from cmp import art
D = '../../docs/kore/v4/'; os.makedirs(D, exist_ok=True)
im = cv2.imread('../../assets/2d/turnarounds/Kore-Turnaround.png'); CX = {'front': 363, 'side': 860, 'back': 1391.5}
BG = (216, 213, 214); F = cv2.FONT_HERSHEY_SIMPLEX
ck = json.load(open('out/checks.json')) if os.path.exists('out/checks.json') else {}
def label(img, text, h=46, s=0.9):
    bar = np.full((h, img.shape[1], 3), 255, np.uint8); cv2.putText(bar, text, (10, int(h * 0.68)), F, s, (40, 30, 40), 2, cv2.LINE_AA); return np.vstack([bar, img])
def fit(img, w=None, h=None):
    if w and h: return cv2.resize(img, (w, h), interpolation=cv2.INTER_AREA)
    k = (w / img.shape[1]) if w else (h / img.shape[0]); return cv2.resize(img, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC)
def row(tiles, gap=8):
    H = max(t.shape[0] for t in tiles); out = []
    for i, t in enumerate(tiles):
        if t.shape[0] < H: t = np.vstack([t, np.full((H - t.shape[0], t.shape[1], 3), 255, np.uint8)])
        out.append(t);
        if i < len(tiles) - 1: out.append(np.full((H, gap, 3), 255, np.uint8))
    return np.hstack(out)
def col(rows, gap=8):
    W = max(r.shape[1] for r in rows); out = []
    for i, r in enumerate(rows):
        if r.shape[1] < W: r = np.hstack([r, np.full((r.shape[0], W - r.shape[1], 3), 255, np.uint8)])
        out.append(r)
        if i < len(rows) - 1: out.append(np.full((gap, W, 3), 255, np.uint8))
    return np.vstack(out)
def artbox(view, x0, x1, y0, y1): return im[856 - y1:856 - y0, int(CX[view] + x0):int(CX[view] + x1)]
OL = ck.get('outline', {})
# 1. the model and the art, three views, same size
model = [label(fit(cv2.imread(f'out/g_{v}.png'), 480, 860), f'model {n}  ({OL.get(v, "?")}% outline)', s=0.7) for v, n in [('front', 'front'), ('side', 'left side'), ('back', 'back')]]
arts = [label(art(v), f'art {n}', s=0.7) for v, n in [('front', 'front'), ('side', 'left side'), ('back', 'back')]]
cv2.imwrite(D + 'Kore_cmp.png', col([row(model), row(arts)]))
# 2. every version and the art; then v3 and v4 side by side with the art, front and side
vs = [label(fit(cv2.imread(f'out/ver_{v}_front.png'), 400, 717), t, s=0.6) for v, t in [('v1', 'v1 (rejected)'), ('v2', 'v2 (rejected)'), ('v3', 'v3'), ('v4', 'v4 (this one)')]]
cv2.imwrite(D + 'Kore_versions.png', row(vs + [label(fit(art('front'), 400, 717), 'art', s=0.6)]))
vv = []
for v, n in [('front', 'front'), ('side', 'left side')]:
    vv.append(row([label(fit(cv2.imread(f'out/ver_v3_{v}.png'), 480, 860), f'v3 {n}', s=0.7), label(fit(cv2.imread(f'out/ver_v4_{v}.png'), 480, 860), f'v4 {n}', s=0.7), label(art(v), f'art {n}', s=0.7)]))
cv2.imwrite(D + 'Kore_v3_v4.png', col(vv, gap=24))
# 2b. the boots: the three sheet angles over the art's, then three turned views
bb = []
for nm, v, x0, x1, y0, y1 in [('bootsF', 'front', -135, 135, -6, 164), ('bootsS', 'side', -130, 130, -6, 164), ('bootsB', 'back', -135, 135, -6, 164)]:
    r = cv2.imread(f'out/gclose_{nm}.png'); a = cv2.resize(artbox(v, x0, x1, max(y0, 0), y1), (r.shape[1], r.shape[0] * (y1 - max(y0, 0)) // (y1 - y0)), interpolation=cv2.INTER_CUBIC)
    bb.append(label(fit(col([r, a], gap=6), h=760), f'{v}: model (top) | art (below)', s=0.6))
bp = [label(fit(cv2.imread(f'out/g_bootP{i}.png'), h=420), f'turned {i}', s=0.6) for i in (1, 2, 3)]
cv2.imwrite(D + 'Kore_boots.png', col([row(bb), row(bp)]))
# 3. hands: the three sheet angles beside the art's hand, then three close turns
hb = []
for nm, v, x0, x1, y0, y1 in [('handF', 'front', 135, 215, 320, 440), ('handS', 'side', -30, 70, 320, 440), ('handB', 'back', 135, 215, 320, 440)]:
    r = cv2.imread(f'out/gclose_{nm}.png'); a = cv2.resize(artbox(v, x0, x1, y0, y1), (r.shape[1], r.shape[0]), interpolation=cv2.INTER_CUBIC)
    hb.append(label(fit(np.hstack([r, a]), h=440), f'{v}: model | art', s=0.6))
hp = [label(fit(cv2.imread(f'out/g_handP{i}.png'), h=440), t, s=0.6) for i, t in [(1, 'turned 1'), (2, 'turned 2'), (3, 'turned 3')]]
cv2.imwrite(D + 'Kore_hands.png', col([row(hb), row(hp)]))
# 4. hood, horns and bells
hc = []
for nm, v, x0, x1, y0, y1 in [('hood', 'front', -115, 115, 585, 800), ('hoodS', 'side', -110, 120, 585, 800)]:
    r = cv2.imread(f'out/gclose_{nm}.png'); a = cv2.resize(artbox(v, x0, x1, y0, y1), (r.shape[1], r.shape[0]), interpolation=cv2.INTER_CUBIC)
    hc.append(label(fit(np.hstack([r, a]), h=460), f'{v}: model | art', s=0.6))
hpp = [label(fit(cv2.imread(f'out/g_hoodP{i}.png'), h=420), f'turned {i}', s=0.6) for i in (1, 2, 3)]
cv2.imwrite(D + 'Kore_close.png', col([row(hc), row(hpp)]))
# 5. the cut-scene face beside the portrait
po = cv2.imread('../../assets/2d/portraits/Kore-Portrait.png')
pc = po[360:860, 500:1000]
g1 = cv2.imread('out/gc_faceF.png'); g2 = cv2.imread('out/gc_face.png'); g0 = cv2.imread('out/g_faceF.png')
cv2.imwrite(D + 'Kore_cutscene_face.png', row([label(fit(g0, h=520), 'game file: shadowed chin', s=0.6), label(fit(g1, h=520), 'cut-scene file: front', s=0.6), label(fit(g2, h=520), 'cut-scene file: turned', s=0.6), label(fit(pc, h=520), 'portrait', s=0.6)]))
# 6. turned views and the rig
tq = [label(fit(cv2.imread(f'out/g_{n}.png'), h=700), t, s=0.6) for n, t in [('q1', 'front left'), ('q3', 'front right'), ('q2', 'back left'), ('q4', 'back right')]]
tp = [label(fit(cv2.imread(f'out/g_{n}.png'), h=700), t, s=0.6) for n, t in [('pose1', 'rig: arms up, head turned, step'), ('pose2', 'rig: cape swung')]]
cv2.imwrite(D + 'Kore_turned.png', col([row(tq), row(tp)]))
print('sheets written to docs/kore/v4')
