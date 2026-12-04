"""Pip's gold, lifted from the art and cleaned (Kore's and Io's method, kit/sheet.py's view of the sheet).
The gold on the capelet, the coat and its skirt (stars, dots, the trim bands) in all three views -> out/gold_stencil4x.png (4x the sheet).
Gold = yellow-orange and brighter than its surroundings; traced at 4x, outlines smoothed, specks dropped. Strokes hugging the outline are dropped
(the model draws its own hem trim). The brooch, the belt buckle, the strap studs, the sword, the satchel and the boots are modelled, so they are cut out.
Pip has no stitched band, no leaf sprays and no hem vine: those stamps are written blank.   Picture for checking: out/gold_check.png
"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../kit'))
os.environ.setdefault('CHAR', 'pip')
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

yel = np.clip((B - 16) / 12, 0, 1) * np.clip((L - 120) / 30, 0, 1) * np.clip((Hh - 11.5) / 3, 0, 1) * np.clip((B - A * 0.6) / 10, 0, 1)
# not the fur: the tail's and the head's big orange and cream blocks (wider than any gold stroke)
S_ = hsv[..., 1]; V_ = hsv[..., 2]
fur = (((Hh <= 14) & (S_ > 140) & (V_ > 130)) | ((Hh <= 16) & (S_ < 125) & (V_ > 170))).astype(np.uint8)
fur = cv2.dilate(cv2.morphologyEx(fur, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8)), np.ones((5, 5), np.uint8)) > 0
yel[fur] = 0
ref = cv2.medianBlur(L.astype(np.uint8), 31).astype(np.float32)
stroke = yel * np.clip((L - ref + 6) / 16, 0, 1)
inner = cv2.erode(m.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
stroke[~inner] = 0
keep = np.zeros_like(m)
for v in CX:
    keep |= box(v, -240, 240, 190, 600)
# cut out what is modelled: brooch, belt buckle, the satchel strap's studs, the sword, the satchel and scroll, the gauntlet studs
for v, x0, x1, y0, y1 in [('front', -30, 40, 540, 600), ('front', -15, 30, 425, 462), ('front', 35, 75, 380, 505), ('front', 60, 100, 250, 380), ('front', 25, 105, 400, 435), ('front', -150, -55, 310, 460), ('front', -70, 70, 380, 560),
                          ('side', -110, -50, 545, 605), ('side', -165, -30, 250, 505), ('side', -100, 60, 420, 470), ('side', -60, 40, 400, 440),
                          ('back', 30, 110, 250, 505), ('back', -150, -40, 310, 460), ('back', -80, 80, 380, 488),
                          ('front', 140, 240, 380, 450), ('front', -240, -140, 380, 450), ('back', 140, 240, 380, 450), ('back', -240, -140, 380, 450)]:
    keep &= ~box(v, x0, x1, y0, y1)
stroke[~keep] = 0
st = clean(stroke, k=4, thr=0.4, min_area=5)
cv2.imwrite(out('gold_stencil4x.png'), (np.clip(st, 0, 1) * 255).astype(np.uint8))
small = cv2.resize(st, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA)
x0, x1, y0, y1 = 120, 1650, 230, 680
cv2.imwrite(out('gold_check.png'), np.vstack([im[y0:y1, x0:x1], cv2.cvtColor((small[y0:y1, x0:x1] * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)]))
for f, sh in [('cross_stamp.png', (24, 30)), ('spray_stamp.png', (60, 50))]:
    cv2.imwrite(out(f), np.zeros(sh, np.uint8))
# the hem trim of the coat and the capelet, as the art draws it: a gold band along the edge broken by small dark dashes, and gold stars standing above it.
# The kit repeats this along every cloth hem (the image's top row lies on the hem). One repeat is about 3.4 band-heights long; the stars are drawn
# twice as wide as tall here because the kit stretches the picture that way.
V_ = np.zeros((64 * 4, 410 * 4), np.uint8); K_ = 4
cv2.rectangle(V_, (0, 1 * K_), (410 * K_, 21 * K_), 255, -1)
for x in range(20, 410, 68): cv2.rectangle(V_, (x * K_, 9 * K_), ((x + 28) * K_, 14 * K_), 0, -1)
def star(cx, cy, R, r, ax=1.9):
    pts = []
    for k in range(16):
        a = k / 16 * 2 * np.pi - np.pi / 2; L = R if k % 4 == 0 else (R * 0.5 if k % 2 == 0 else r)
        pts.append([int((cx + L * np.cos(a) * ax) * K_), int((cy + L * np.sin(a)) * K_)])
    cv2.fillPoly(V_, [np.array(pts, np.int32)], 255)
star(102, 42, 18, 4.5); star(307, 44, 13, 3.5)
cv2.imwrite(out('vine_stamp.png'), cv2.resize(V_, (410, 64), interpolation=cv2.INTER_AREA))
print('gold stencil cover', round(float((st > 0.5).mean()), 4))
