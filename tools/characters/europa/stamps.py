"""Europa's gold, lifted from the art and cleaned (Kore's, Io's and Pip's method, kit/sheet.py's view of the sheet).   CHAR=europa | europa-fox
The gold stitches along the seams of the patchwork (skirt tiers, bloomers, bodice) in all three views -> out/gold_stencil4x.png (4x the sheet).
Gold = yellow-orange and brighter than its surroundings and thin: the gold patches of the patchwork are yellow too, but wide and no brighter than
round them, so they drop out. The belts, buckles, the pouch, the scissors, the bells, the needle, the spool, the hands and the tail are modelled,
so they are cut out. Europa has no stitched band, no leaf sprays and no hem vine: those stamps are written blank.  Picture for checking: out/gold_check.png
"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../kit'))
os.environ.setdefault('CHAR', 'europa')
from sheet import *

FOX = NAME == 'europa-fox'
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

# the stitches are a clean lemon gold (little red in them); the printed flowers and the gold patches are oranger
yel = np.clip((B - A * 0.8 - 20) / 10, 0, 1) * np.clip((L - 140) / 25, 0, 1) * np.clip((Hh - 12.5) / 3, 0, 1)
ref = cv2.medianBlur(L.astype(np.uint8), 31).astype(np.float32)
stroke = yel * np.clip((L - ref + 4) / 14, 0, 1)
# thin only: whatever survives an opening wider than a stitch is a patch or a flower, not a stitch
wide = cv2.morphologyEx((stroke > 0.3).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (6, 6)))
stroke[cv2.dilate(wide, np.ones((3, 3), np.uint8)) > 0] = 0
inner = cv2.erode(m.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
stroke[~inner] = 0
keep = np.zeros_like(m)
for v in CX: keep |= box(v, -240, 240, 150, 640)
seam = np.zeros_like(m)
for v in CX: seam |= box(v, -240, 240, 150, 500)
# cut out what is modelled: the belts and their buckles, the gear on them, the hands, the bodice's lacing, buttons and strap buckles; the fox's tail
cut = [('front', -240, 240, 462, 512), ('side', -240, 240, 462, 512), ('back', -240, 240, 462, 512),
       ('front', 130, 240, 360, 520), ('front', -240, -130, 360, 520), ('back', 130, 240, 360, 520), ('back', -240, -130, 360, 520), ('side', -60, 60, 370, 500),
       ('front', -14, 14, 520, 640), ('back', -18, 18, 520, 660), ('front', -60, -30, 610, 650), ('front', 30, 60, 610, 650)]
if FOX:
    cut += [('front', -110, -40, 360, 500), ('front', -25, 15, 430, 490), ('front', 60, 115, 440, 520), ('side', -100, -30, 350, 500), ('side', -10, 45, 440, 520),
            ('back', -110, -55, 360, 500), ('back', 55, 120, 440, 520), ('front', -240, -95, 150, 520), ('side', 30, 240, 170, 520), ('back', -85, 85, 160, 530)]
else:
    cut += [('front', -115, -40, 420, 510), ('front', -55, 0, 380, 500), ('side', -130, -75, 420, 505), ('side', -25, 55, 380, 500), ('back', 35, 115, 420, 510)]
for v, x0, x1, y0, y1 in cut: keep &= ~box(v, x0, x1, y0, y1)
stroke[~keep] = 0
# The art's stitches are too small and broken to lift cleanly (the printed flowers come through with them), so they are redrawn where the art
# puts them: along every seam between two patches of the patchwork (the same colour blocks the model is painted with, labels.py), a short gold
# tick across the seam every 8 px, as the art draws them. The few clean strokes the art gives on the bodice are kept as lifted.
K4 = 4; st = np.zeros((im.shape[0] * K4, im.shape[1] * K4), np.uint8)
for v in CX:
    lab_ = cv2.imread(out(f'labels_{v}.png'))[..., 2] // 40               # red channel = the patch label (BGR on disk)
    full = np.zeros(im.shape[:2], np.uint8); c0 = CX[v] + X0; r0 = G - Y1
    rs, cs_ = slice(max(0, r0), min(im.shape[0], r0 + 860)), slice(max(0, c0), min(im.shape[1], c0 + 480))
    full[rs, cs_] = lab_[rs.start - r0:rs.stop - r0, cs_.start - c0:cs_.stop - c0]
    full[~(keep & seam)] = 0
    for k in range(1, 5):
        reg = (full == k).astype(np.uint8)
        cs, _ = cv2.findContours(reg, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
        other = cv2.dilate(((full != k) & (full > 0)).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        for c in cs:
            p = c[:, 0, :].astype(np.float32); n = len(p)
            if n < 30: continue
            w = 5; pp = np.concatenate([p[-w:], p, p[:w]]); ps = np.stack([np.convolve(pp[:, 0], np.ones(2 * w + 1) / (2 * w + 1), 'valid'), np.convolve(pp[:, 1], np.ones(2 * w + 1) / (2 * w + 1), 'valid')], 1)
            for i in range(0, n, 8):
                x, y = ps[i]; xi, yi = int(round(x)), int(round(y))
                nb = full[max(0, yi - 4):yi + 5, max(0, xi - 4):xi + 5]; nb = nb[(nb > 0) & (nb != k)]
                if not len(nb) or k > nb.min(): continue                     # a seam is stitched once, from its lower-numbered side
                t = ps[(i + 3) % n] - ps[(i - 3) % n]; t /= (np.linalg.norm(t) + 1e-6); nrm = np.array([-t[1], t[0]])
                a = (np.array([x, y]) + nrm * 3.5 + t * 0.8) * K4; b = (np.array([x, y]) - nrm * 3.5 - t * 0.8) * K4
                cv2.line(st, tuple(np.round(a).astype(int)), tuple(np.round(b).astype(int)), 255, int(1.6 * K4), cv2.LINE_AA)
st = st.astype(np.float32) / 255
# The printed flowers: one small flower cut from the art (a gold flower on a plum patch of the witch's full-length picture, where the print is
# biggest and cleanest), stamped across every plum, red and teal patch on a loose grid, turned and sized a little at random, kept off the seams;
# at 0.6 so they read as print
CA = cv2.imread(ART + 'characters/europa-witch.png'); fx, fy, fw, fh = 447, 961, 29, 33
cl = cv2.cvtColor(CA[fy:fy + fh, fx:fx + fw], cv2.COLOR_BGR2LAB).astype(np.float32)
fm = np.clip((cl[..., 2] - 128 - 8) / 12, 0, 1) * np.clip((cl[..., 0] - 95) / 25, 0, 1)
n_, cc, stt, _ = cv2.connectedComponentsWithStats((fm > 0.5).astype(np.uint8), 8)
if n_ > 1: fm = fm * (cc == 1 + int(np.argmax(stt[1:, 4])))
motif = cv2.resize(fm, (int(9.5 * K4 * fw / max(fw, fh)), int(9.5 * K4 * fh / max(fw, fh))), interpolation=cv2.INTER_AREA)
motif = np.clip((cv2.GaussianBlur(motif, (0, 0), 0.8) - 0.25) / 0.4, 0, 1)
cv2.imwrite(out('flower_stamp.png'), (motif * 255).astype(np.uint8))
rng = np.random.default_rng(7); fls = np.zeros_like(st)
for v in CX:
    lab_ = cv2.imread(out(f'labels_{v}.png'))[..., 2] // 40
    full = np.zeros(im.shape[:2], np.uint8); c0 = CX[v] + X0; r0 = G - Y1
    rs, cs_ = slice(max(0, r0), min(im.shape[0], r0 + 860)), slice(max(0, c0), min(im.shape[1], c0 + 480))
    full[rs, cs_] = lab_[rs.start - r0:rs.stop - r0, cs_.start - c0:cs_.stop - c0]
    full[~(keep & seam)] = 0
    edge = cv2.morphologyEx(full, cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) > 0
    near = cv2.dilate(edge.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    ys_, xs_ = np.nonzero(full)
    if not len(ys_): continue
    for gy in range(ys_.min(), ys_.max(), 15):
        for gx in range(xs_.min() + (gy // 15 % 2) * 7, xs_.max(), 15):
            x, y = gx + rng.uniform(-4, 4), gy + rng.uniform(-4, 4); xi, yi = int(x), int(y)
            if not (0 <= yi < full.shape[0] and 0 <= xi < full.shape[1]) or full[yi, xi] in (0, 3) or near[yi, xi]: continue
            k = rng.uniform(0.8, 1.15); M = cv2.getRotationMatrix2D((motif.shape[1] / 2, motif.shape[0] / 2), rng.uniform(0, 360), k)
            mw = cv2.warpAffine(motif, M, (motif.shape[1], motif.shape[0]))
            X, Y = int(x * K4 - motif.shape[1] / 2), int(y * K4 - motif.shape[0] / 2)
            if X < 0 or Y < 0 or Y + mw.shape[0] > fls.shape[0] or X + mw.shape[1] > fls.shape[1]: continue
            fls[Y:Y + mw.shape[0], X:X + mw.shape[1]] = np.maximum(fls[Y:Y + mw.shape[0], X:X + mw.shape[1]], mw * 0.6)
st = np.maximum(st, fls)
st = np.maximum(st, clean(stroke * box('front', -240, 240, 512, 640), k=4, thr=0.45, min_area=4))
cv2.imwrite(out('gold_stencil4x.png'), (np.clip(st, 0, 1) * 255).astype(np.uint8))
small = cv2.resize(st, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA)
x0, x1, y0, y1 = 120, 1650, G - 650, G - 140
cv2.imwrite(out('gold_check.png'), np.vstack([im[y0:y1, x0:x1], cv2.cvtColor((small[y0:y1, x0:x1] * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)]))
for f, sh in [('cross_stamp.png', (24, 30)), ('spray_stamp.png', (60, 50)), ('vine_stamp.png', (64, 410))]:
    cv2.imwrite(out(f), np.zeros(sh, np.uint8))
print('gold stencil cover', round(float((st > 0.5).mean()), 4))
