"""Io's gold, lifted from the art and cleaned (Kore's method, kit/sheet.py's view of the sheet).
1. The gold on the capes and the skirt (moons, stars, the vines and the wide trim of the cloak's front edges), all three views
   -> out/gold_stencil4x.png (4x the sheet). Gold = yellow-orange and brighter than its surroundings; traced at 4x, outlines
   smoothed, specks dropped. Strokes hugging the outline are dropped (the model draws its own hem trim).
2. Io has no stitched band, no leaf sprays and no hem vine: those stamps are written blank.
Picture for checking: out/gold_check.png
"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../kit'))
os.environ.setdefault('CHAR', 'io')
from sheet import *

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

# yellow to orange-gold, light; not the red cloth, not the brown hair (darker, less yellow)
yel = np.clip((B - 16) / 12, 0, 1) * np.clip((L - 120) / 30, 0, 1) * np.clip((Hh - 8) / 4, 0, 1) * np.clip((B - A * 0.6) / 10, 0, 1)
ref = cv2.medianBlur(L.astype(np.uint8), 31).astype(np.float32)
stroke = yel * np.clip((L - ref + 6) / 16, 0, 1)
inner = cv2.erode(m.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
stroke[~inner] = 0
# only the cloth: not the hat band, the buckles, the necklace, the belt, the book, the bracelets or the boots
keep = np.zeros_like(m)
for v in CX:
    keep |= box(v, -240, 240, 120, 560)
for v, x0, x1, y0, y1 in [('front', -110, 0, 330, 450), ('front', -30, 60, 405, 500), ('front', -20, 30, 490, 560), ('side', 70, 160, 330, 450), ('side', -20, 40, 450, 560),
                          ('front', -200, -130, 380, 445), ('front', 130, 200, 380, 445), ('back', -200, -130, 380, 445), ('back', 130, 200, 380, 445), ('side', -30, 30, 375, 440)]:
    keep &= ~box(v, x0, x1, y0, y1)
stroke[~keep] = 0
st = clean(stroke, k=4, thr=0.4, min_area=5)
cv2.imwrite(out('gold_stencil4x.png'), (np.clip(st, 0, 1) * 255).astype(np.uint8))
small = cv2.resize(st, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA)
x0, x1, y0, y1 = 150, 1650, 280, 780
cv2.imwrite(out('gold_check.png'), np.vstack([im[y0:y1, x0:x1], cv2.cvtColor((small[y0:y1, x0:x1] * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)]))
for f, sh in [('vine_stamp.png', (64, 410)), ('cross_stamp.png', (24, 30)), ('spray_stamp.png', (60, 50))]:
    cv2.imwrite(out(f), np.zeros(sh, np.uint8))
print('gold stencil cover', round(float((st > 0.5).mean()), 4))
