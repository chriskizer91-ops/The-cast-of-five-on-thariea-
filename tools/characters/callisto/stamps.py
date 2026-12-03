"""Callisto's gold, lifted from the art and cleaned (Kore's, Io's and Pip's method, kit/sheet.py's view of the sheet). Both forms:
  CHAR=callisto python3 stamps.py        the witch  -> callisto/out/gold_stencil4x.png
  CHAR=callisto-hare python3 stamps.py   the hare   -> callisto-hare/out/gold_stencil4x.png
Gold = yellow-orange and brighter than its surroundings; traced at 4x, outlines smoothed, specks dropped. Only the parts that wear the
art's gold as paint keep it: the corset (piping, stars, flowers), the straps, the headband (the witch's lattice, the hare's vine), the pouch
flap's star and the hare's ribbon. What is modelled (buckles, rings, the gems' rims, necklaces, studs, the lantern) is cut out.
Neither form has a stitched band, leaf sprays or a hem vine: those stamps are written blank.   Picture for checking: out/gold_check.png
"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../kit'))
os.environ.setdefault('CHAR', 'callisto')
from sheet import *

HARE = 'hare' in NAME
K = 0.85   # the sheet was scaled by 0.85 (prep.py): every box below is in the original sheet's pixels and scaled here
def bx(view, x0, x1, y0, y1): return box(view, x0 * K, x1 * K, int(round(y0 * K)), int(round(y1 * K)))

m = load_mask()
lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32); L, A, B = lab[..., 0], lab[..., 1] - 128, lab[..., 2] - 128
hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(np.float32); Hh = hsv[..., 0]

def clean(score, k=4, thr=0.5, min_area=10, sm=1.6):
    up = cv2.resize(score, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
    up = cv2.GaussianBlur(up, (0, 0), k * 0.45)
    bw = (up > thr).astype(np.uint8)
    bw = cv2.morphologyEx(bw, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
    cs, hier = cv2.findContours(bw, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    big = np.zeros((bw.shape[0] * 2, bw.shape[1] * 2), np.uint8)
    for i, c in enumerate(cs):
        if hier[0][i][3] < 0 and cv2.contourArea(c) < min_area * k * k: continue
        p = c[:, 0, :].astype(np.float32)
        if len(p) > 8:
            n = len(p); s = max(1.0, sm * k / 2); r = int(3 * s); w = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2); w /= w.sum()
            pp = np.concatenate([p[-r:], p, p[:r]]); p = np.stack([np.convolve(pp[:, 0], w, 'valid'), np.convolve(pp[:, 1], w, 'valid')], 1)
        col = 255 if hier[0][i][3] < 0 else 0
        cv2.fillPoly(big, [np.round(p * 2).astype(np.int32)], col, lineType=cv2.LINE_AA)
    return cv2.resize(big, (bw.shape[1], bw.shape[0]), interpolation=cv2.INTER_AREA).astype(np.float32) / 255

yel = np.clip((B - 16) / 12, 0, 1) * np.clip((L - 110) / 30, 0, 1) * np.clip((Hh - 12.5) / 3, 0, 1) * np.clip((B - A * 0.6) / 10, 0, 1)
ref = cv2.medianBlur(L.astype(np.uint8), 31).astype(np.float32)
stroke = yel * np.clip((L - ref + 8) / 16, 0, 1)
# on the blue cloth her gold is often a dark bronze (L 70-80, the hue of skin): there, anything warm against the blue counts
warmOnBlue = np.clip((B - 8) / 10, 0, 1) * np.clip((L - 45) / 20, 0, 1) * np.clip((B - A * 0.6 - 4) / 8, 0, 1)
BLUE = ((Hh >= 95) & (Hh <= 128) & (hsv[..., 1] > 60)).astype(np.uint8)
warmOnBlue *= cv2.dilate(BLUE, np.ones((7, 7), np.uint8)) > 0          # only a stroke with blue cloth right beside it (not hair, skin or wood)
bright = np.clip((L - 120) / 25, 0, 1) * np.clip((B - 18) / 10, 0, 1)   # the pouch's star: bright gold on dark leather
inner = cv2.erode(m.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
stroke[~inner] = 0
keep = np.zeros_like(m); blue = np.zeros_like(m)
if not HARE:
    for v in ('front', 'back'): blue |= bx(v, -80, 80, 590, 726)          # the corset (her straps are plain dark leather)
    blue |= bx('side', -100, -30, 575, 726)                               # (behind the arm in the side view: the arm's skin would read as bronze)
    blue |= bx('front', -58, 58, 898, 955) | bx('back', -70, 70, 840, 915) | bx('side', -100, 75, 840, 955)   # headband
    pouch = bx('front', -120, -30, 475, 565)                              # the pouch flap's star
    cut = [('front', -46, 46, 690, 775), ('front', -22, 22, 668, 712),    # necklace, pendant star, choker
           ('front', -20, 20, 898, 950), ('side', -100, -70, 895, 945),   # the headband's gem
           ('front', -70, -45, 735, 770), ('front', 45, 70, 735, 770), ('back', -70, -45, 735, 770), ('back', 45, 70, 735, 770),   # strap buckles
           ('front', 50, 80, 870, 905), ('front', -80, -50, 870, 905), ('side', -30, 30, 865, 905)]   # the strap's temple buckles
else:
    for v in ('front', 'back'): blue |= bx(v, -48, 66, 560, 676)          # the corset (her body sits 10 px to her left of her legs)
    blue |= bx('side', -100, -30, 550, 676)
    for v in ('front', 'back'): blue |= bx(v, -55, -25, 676, 760) | bx(v, 35, 70, 676, 760)   # the blue straps
    blue |= bx('front', -55, 60, 812, 858) | bx('back', -60, 60, 812, 858) | bx('side', -100, 60, 805, 860)   # headband
    blue |= bx('back', -45, 45, 700, 830)                                  # the ribbon at the back of the head
    pouch = bx('front', -95, -28, 472, 540)                               # pouch
    cut = [('front', -14, 24, 560, 760),                                   # the necklaces
           ('front', -14, 14, 820, 856), ('side', -100, -76, 815, 856),   # the headband's gem
           ('front', -70, -30, 680, 720), ('front', 35, 80, 680, 720), ('back', -70, -30, 680, 720), ('back', 30, 75, 680, 720)]   # strap rings
stroke = np.where(blue, np.maximum(stroke, warmOnBlue), stroke)
if HARE:   # the bow across her back is modelled: its wood, gold fittings and string are not paint
    wood = ((Hh <= 20) & (hsv[..., 1] > 110) & (L < 150) & bx('back', -120, 120, 450, 900)).astype(np.uint8)
    wood = cv2.morphologyEx(wood, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    bowcut = cv2.dilate(wood, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31))) > 0
    stroke[bowcut] = 0
stroke = np.where(pouch, np.maximum(stroke, bright), stroke)
keep |= blue | pouch
for c in cut: keep &= ~bx(*c)
stroke[~keep] = 0
st = clean(stroke, k=4, thr=0.4, min_area=4)
# painted motifs that are not gold, laid in at part strength (the shader mixes the cloth towards gold by the stencil's value):
soft = np.zeros_like(stroke)
if not HARE:
    # the sun-and-arcs motif on her right thigh (front view): light tan lines on the dark trousers -> 0.45 of the way to gold
    thigh = bx('front', -105, -12, 290, 440) & (cv2.erode(m.astype(np.uint8), np.ones((13, 13), np.uint8)) > 0)
    refL = cv2.GaussianBlur(L, (0, 0), 5)
    soft = np.where(thigh, np.clip((L - refL - 4) / 8, 0, 1) * np.clip((B - 4) / 6, 0, 1), 0) * 0.45
else:
    # the pale fleur motifs on the blue corset (front, side, back): anything not blue and lighter than the cloth -> 0.7 of the way to gold
    cors = (bx('front', -48, 66, 560, 676) | bx('back', -48, 66, 560, 690) | bx('side', -100, -30, 550, 676)) & inner
    for c in cut: cors &= ~bx(*c)
    notBlue = 1 - np.clip((hsv[..., 1] - 70) / 40, 0, 1) * ((Hh >= 95) & (Hh <= 128))
    refL = cv2.GaussianBlur(L, (0, 0), 6)
    pale = np.clip((115 - hsv[..., 1]) / 30, 0, 1)                   # the flowers are pale; the bow's wood and the gold are not
    soft = np.clip(np.where(cors, notBlue * pale * np.clip((L - refL + 2) / 10, 0, 1) * np.clip((L - 70) / 20, 0, 1), 0) * 2.4, 0, 1) * 0.72
if HARE: soft[bowcut] = 0
soft = cv2.resize(cv2.GaussianBlur(soft.astype(np.float32), (0, 0), 0.6), (st.shape[1], st.shape[0]), interpolation=cv2.INTER_CUBIC)
st = np.maximum(st, np.clip(soft, 0, 1))
cv2.imwrite(out('gold_stencil4x.png'), (np.clip(st, 0, 1) * 255).astype(np.uint8))
small = cv2.resize(st, (im.shape[1], im.shape[0]), interpolation=cv2.INTER_AREA)
y0, y1 = 0, 520
vis = im[y0:y1].copy(); vis[small[y0:y1] > 0.5] = (0, 255, 255)
cv2.imwrite(out('gold_check.png'), np.vstack([im[y0:y1], vis]))
for f, sh in [('cross_stamp.png', (24, 30)), ('spray_stamp.png', (60, 50)), ('vine_stamp.png', (64, 410))]:
    cv2.imwrite(out(f), np.zeros(sh, np.uint8))
print(NAME, 'gold stencil cover', round(float((st > 0.5).mean()), 4))
