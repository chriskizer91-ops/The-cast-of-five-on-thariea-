"""Gold motifs lifted from the art and cleaned (plan step 4).

1. Leaf sprays and sprigs on the cape (turnaround, all three views) -> out/gold_stencil4x.png (4x the sheet).
   Gold = yellow and brighter than its surroundings; broad lit areas and the orange hem glow are removed by comparing with a
   local median, so only strokes remain. Then each stroke is cleaned: traced at 4x, its outline smoothed, redrawn with soft edges,
   specks dropped. The trim along every hem is drawn by the model itself, so strokes hugging the outline are dropped too.
2. The band's stitched crosses, lifted from the back view of the band (the turnaround, Chris's choice over the portrait's vine),
   unrolled along the band's curve -> out/cross_stamp.png (one repeat).
Pictures for checking: out/gold_check.png, out/cross_check.png
"""
import os
HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE); ART = os.path.join(HERE, '../../assets/2d/')
import numpy as np, cv2

im = cv2.imread(ART + 'turnarounds/Kore-Turnaround.png'); m = cv2.imread('out/mask.png', 0) > 0
lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32); L, A, B = lab[..., 0], lab[..., 1] - 128, lab[..., 2] - 128
hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(np.float32); Hh = hsv[..., 0]

def clean(score, k=4, thr=0.5, min_area=10, sm=1.6):
    """trace at k x, smooth the outline, redraw with soft edges"""
    up = cv2.resize(score, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
    up = cv2.GaussianBlur(up, (0, 0), k * 0.45)
    bw = (up > thr).astype(np.uint8)
    bw = cv2.morphologyEx(bw, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
    cs, hier = cv2.findContours(bw, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    big = np.zeros((bw.shape[0] * 2, bw.shape[1] * 2), np.uint8)
    for i, c in enumerate(cs):
        if hier[0][i][3] < 0 and cv2.contourArea(c) < min_area * k * k: continue
        p = c[:, 0, :].astype(np.float32)
        if len(p) > 8:   # smooth the outline: a Gaussian along the contour (closed)
            n = len(p); s = max(1.0, sm * k / 2); r = int(3 * s); w = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2); w /= w.sum()
            pp = np.concatenate([p[-r:], p, p[:r]]); p = np.stack([np.convolve(pp[:, 0], w, 'valid'), np.convolve(pp[:, 1], w, 'valid')], 1)
        col = 255 if hier[0][i][3] < 0 else 0
        cv2.fillPoly(big, [np.round(p * 2).astype(np.int32)], col, lineType=cv2.LINE_AA)
    return cv2.resize(big, (bw.shape[1], bw.shape[0]), interpolation=cv2.INTER_AREA).astype(np.float32) / 255

# ---- 1. sprays and sprigs
yel = np.clip((B - 14) / 14, 0, 1) * np.clip((L - 115) / 35, 0, 1) * np.clip((27 - A) / 8, 0, 1) * np.clip((Hh - 9) / 4, 0, 1)   # yellow gold, not the orange hem glow
ref = cv2.medianBlur((L).astype(np.uint8), 31).astype(np.float32)
stroke = yel * np.clip((L - ref + 4) / 16, 0, 1)                    # brighter than its surroundings: a stroke, not a lit area
inner = cv2.erode(m.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0  # not hugging the outline (the model draws its own trim)
stroke[~inner] = 0
st = clean(stroke, k=4, thr=0.4, min_area=5)
cv2.imwrite('out/gold_stencil4x.png', (np.clip(st, 0, 1) * 255).astype(np.uint8))
x0, x1, y0, y1 = 1180, 1610, 230, 760
small = cv2.resize(st, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA)
crop = np.hstack([im[y0:y1, x0:x1], cv2.cvtColor((np.clip(stroke[y0:y1, x0:x1], 0, 1) * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR), cv2.cvtColor((small[y0:y1, x0:x1] * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)])
z = cv2.resize(st[4 * 400:4 * 560, 4 * 1330:4 * 1460], None, fx=0.75, fy=0.75)
cv2.imwrite('out/gold_check.png', crop)
cv2.imwrite('out/gold_zoom.png', np.hstack([cv2.resize(im[400:560, 1330:1460], None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC), cv2.cvtColor((z * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)]))

# ---- 2. the band's stitched crosses: unroll the back view's band along its curve
def yc(x): return 729.5 - 0.0034 * x * x   # the band's centre line in the back view (y up), read off the sheet
cell0, cell1, hgt, K = 22.0, 52.0, 24.0, 8  # one repeat: x 22..52 of the back view; the band is 24 px tall
W, Hc = int((cell1 - cell0) * K), int(hgt * K)
mapx = np.zeros((Hc, W), np.float32); mapy = np.zeros((Hc, W), np.float32)
for i in range(W):
    x = cell0 + i / K
    for j in range(Hc):
        v = 0.5 - j / Hc   # top of the stamp = top of the band
        y = yc(x) + v * hgt
        mapx[j, i] = 1391.5 - x; mapy[j, i] = 856 - y
gsc = cv2.remap(np.clip((B - 15) / 14, 0, 1) * np.clip((L - 110) / 35, 0, 1), mapx, mapy, cv2.INTER_CUBIC)
col = cv2.remap(im, mapx, mapy, cv2.INTER_CUBIC)
gsc[:int(Hc * 0.17)] = 0; gsc[-int(Hc * 0.17):] = 0   # the edge lines: the model draws them
g = cv2.GaussianBlur(gsc, (0, 0), 2.0); g = np.clip((g - 0.35) / 0.25, 0, 1)
fade = np.clip(np.minimum(np.arange(W), W - 1 - np.arange(W)) / 6, 0, 1); g *= fade[None, :]
cv2.imwrite('out/cross_stamp.png', (g * 255).astype(np.uint8))
cv2.imwrite('out/cross_check.png', np.vstack([col, cv2.cvtColor((g * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)]))
print('stencil cover', round(float((st > 0.5).mean()), 4), 'cross stamp', W, Hc)

# ---- 3. one clean leaf spray: the big one on the centre back of the fourth tier (back view, x -50..50, y 240..358).
# The art puts a spray like it on every broad pleat face; the model stamps this one on each face (shader: tSpray).
# Gold = yellow and brighter than its 11-px surroundings (at 4x); the hem's V-shaped trim below it is cut away (the model draws its own).
K = 4; c0, c1, r0, r1 = 1341, 1442, 496, 618
pad = 12; up = cv2.resize(im[r0 - pad:r1 + pad, c0 - pad:c1 + pad], None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC)
lu = cv2.cvtColor(up, cv2.COLOR_BGR2LAB).astype(np.float32); Lu, Au, Bu = lu[..., 0], lu[..., 1] - 128, lu[..., 2] - 128
refu = cv2.medianBlur(Lu.astype(np.uint8), 45).astype(np.float32)
sp = np.clip((Bu - 18) / 12, 0, 1) * np.clip((Bu - Au * 0.8) / 10, 0, 1) * np.clip((Lu - refu) / 12, 0, 1)
sp = sp[pad * K:-pad * K, pad * K:-pad * K]
yy, xx = np.mgrid[0:sp.shape[0], 0:sp.shape[1]] / K; xs = xx + c0 - 1391.5; rows = yy + r0
sp[rows > 616 - 0.79 * np.abs(xs) - 9] = 0
sp[(np.abs(xs) > 36) & (rows < 556)] = 0   # bits of the neighbouring sprays
sp = cv2.GaussianBlur(sp, (0, 0), 1.2); sp = np.clip((sp - 0.3) / 0.35, 0, 1)
n, lab_, stats_, _ = cv2.connectedComponentsWithStats((sp > 0.5).astype(np.uint8))
for i in range(1, n):
    if stats_[i, cv2.CC_STAT_AREA] < 60: sp[lab_ == i] = 0
sp *= np.clip(np.minimum(xx - 0, sp.shape[1] / K - xx) / 3, 0, 1)   # soft side edges
cv2.imwrite('out/spray_stamp.png', (sp * 255).astype(np.uint8))
cv2.imwrite('out/spray_check.png', np.hstack([cv2.resize(im[r0:r1, c0:c1], None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC), cv2.cvtColor((sp * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)]))
print('spray stamp', sp.shape[1], 'x', sp.shape[0], 'cover', round(float((sp > 0.5).mean()), 3))
