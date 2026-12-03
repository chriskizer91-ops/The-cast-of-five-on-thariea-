"""Europa's colour blocks read off the art, one label per sheet pixel, for painting facet by facet (Pip's fur method, widened).
   CHAR=europa | europa-fox  python3 labels.py
Writes <char>/out/labels_<view>.png (480 x 860, the model's frame x -240..240, y 0..860; value = label x 40) and labels_check.png.
  red channel   - the patchwork of the skirt and bloomers: 1 plum, 2 red, 3 gold, 4 teal (by the hue of the smoothed cloth)
  green channel - fur (the fox): 1 orange, 2 cream, 3 dark brown
  blue channel  - the witch's half mask: 1 cream, 2 red, 3 dark (eye holes and the nose tip)
Pixels covered in the art by something else (hands, the tail, the scissors, the pouch) are left 0, and the builder looks round them.
"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../kit'))
os.environ.setdefault('CHAR', 'europa')
from sheet import *

FOX = NAME == 'europa-fox'
m = load_mask()
hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(int); H, S, Vv = hsv[..., 0], hsv[..., 1], hsv[..., 2]

# ---- the patchwork: the colour of the cloth smoothed past its little flowers, each pixel given to the nearest of the art's four cloths
#      (plum, red, gold, teal: sampled from big clean patches of the witch's front), then a vote over a square so each patch reads as one block
sm = cv2.medianBlur(cv2.medianBlur(im, 15), 15)
lab = cv2.cvtColor(sm, cv2.COLOR_BGR2LAB).astype(np.float32); a = lab[..., 1] - 128; b = lab[..., 2] - 128
# their hues (Lab): plum 9, red 31, gold 53 degrees, teal round 180 (or grey-green: little red in it); cut halfway between
hue = np.degrees(np.arctan2(b, a)); hue[hue < -90] += 360
patch = np.full(m.shape, 2, np.uint8)
patch[hue < 20] = 1; patch[(hue >= 42) & (hue < 100)] = 3; patch[(hue >= 100) | (a < 8)] = 4
cloth = np.zeros_like(m)
for v in CX: cloth |= box(v, -240, 240, 140, 560)
cloth &= cv2.erode(m.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
# not the cloth: hands and forearms, the hanging gear, the pouch, the tail (each form's own boxes, in each view's own terms)
if FOX:
    cover = [('front', -240, -95, 150, 520), ('front', -110, -50, 360, 480), ('front', -30, 20, 430, 490), ('front', 60, 110, 440, 505), ('front', 140, 240, 360, 520),
             ('side', 30, 240, 180, 520), ('side', -100, -40, 350, 500), ('side', -40, -10, 440, 505), ('side', -10, 40, 370, 500),
             ('back', -80, 80, 170, 530), ('back', -110, -60, 440, 505), ('back', 60, 120, 360, 480), ('back', -240, -140, 360, 520), ('back', 140, 240, 360, 520)]
else:
    cover = [('front', -110, -40, 430, 505), ('front', -50, 0, 385, 490), ('front', -25, -5, 380, 450), ('front', -240, -150, 380, 520), ('front', 150, 240, 380, 520),
             ('side', -125, -80, 380, 500), ('side', -20, 50, 400, 490),
             ('back', 40, 110, 430, 505), ('back', -240, -150, 380, 520), ('back', 150, 240, 380, 520)]
for v, x0, x1, y0, y1 in cover: cloth &= ~box(v, x0, x1, y0, y1)
patch[~cloth] = 0
VK = 9 if FOX else 15   # the fox's patches are smaller (the art)
votes = np.stack([cv2.blur((patch == k).astype(np.float32), (VK, VK)) for k in range(5)], 0); votes[0] *= 0.6
patch2 = votes.argmax(0).astype(np.uint8); patch2[~cloth] = 0
# the art's patches are straight-edged blocks: each block's outline is simplified to a polygon and filled, the big ones first and the small
# ones over them, so every seam is a straight cut (and the stitches drawn along it in stamps.py follow it)
EPS = 4.0 if FOX else 6.0
blocks = []
for k in range(1, 5):
    reg = cv2.morphologyEx((patch2 == k).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    cs, _ = cv2.findContours(reg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    for c in cs:
        ar = cv2.contourArea(c)
        if ar < (60 if FOX else 120): continue
        blocks.append((ar, k, cv2.approxPolyDP(c, EPS, True)))
blocks.sort(key=lambda t: -t[0])
poly = np.zeros_like(patch2)
for ar, k, c in blocks: cv2.fillPoly(poly, [c], int(k))
hole = (poly == 0) & cloth; poly[hole] = patch2[hole]; poly[~cloth] = 0
patch2 = poly
# the same blocks at 4x the sheet, drawn straight from the polygons (clean edges), for the shader to read per pixel (SHEET.patch in body.js):
# value = label x 40; outside the cloth the nearest block carries on, so a facet's edge never falls off its patch
P4 = cv2.resize(np.where(cloth, 0, 0).astype(np.uint8), None, fx=4, fy=4, interpolation=cv2.INTER_NEAREST)
grow = patch2.copy()
for _ in range(12): d_ = cv2.dilate(grow, np.ones((3, 3), np.uint8)); grow[grow == 0] = d_[grow == 0]
P4[:] = cv2.resize(grow, None, fx=4, fy=4, interpolation=cv2.INTER_NEAREST)
for ar, k, c in blocks: cv2.fillPoly(P4, [c * 4 + 2], int(k))
cv2.imwrite(out('patch4x.png'), P4 * 40)

# ---- fur (the fox): Pip's thresholds
fur = np.zeros(m.shape, np.uint8)
if FOX:
    warm = (H <= 25) | (H >= 170)
    fur[m & warm & (S >= 120) & (Vv >= 105)] = 1
    fur[m & warm & (S < 120) & (Vv >= 140)] = 2
    fur[m & (Vv < 100) & ~((H >= 80) & (H <= 110))] = 3
    region = np.zeros_like(m)
    for v, x0, x1, y0, y1 in [('front', -110, 110, 690, 862), ('side', -110, 60, 690, 862), ('back', -110, 110, 690, 862)]: region |= box(v, x0, x1, y0, y1)
    # the eyes and brows are modelled: under them the face is orange
    for v, x0, x1, y0, y1 in [('front', 12, 44, 740, 762), ('front', -44, -12, 740, 762), ('side', -62, -40, 740, 764)]: fur[box(v, x0, x1, y0, y1) & m & (fur == 3)] = 1
    fur[~region] = 0
    votes = np.stack([cv2.blur((fur == k).astype(np.float32), (5, 5)) for k in range(4)], 0)
    fur = votes.argmax(0).astype(np.uint8); fur[~region] = 0

# ---- the witch's mask: cream, red markings, dark holes
mk = np.zeros(m.shape, np.uint8)
if not FOX:
    region = box('front', -50, 60, 730, 790) | box('side', -75, 0, 730, 790)
    red = ((H <= 8) | (H >= 170)) & (S > 120) & (Vv > 110)
    cream = (H >= 8) & (H <= 30) & (S < 110) & (Vv > 150)
    dark = (Vv < 110)
    mk[region & cream] = 1; mk[region & red] = 2; mk[region & dark] = 3
    votes = np.stack([cv2.blur((mk == k).astype(np.float32), (3, 3)) for k in range(4)], 0); votes[0] *= 0.5
    mk = votes.argmax(0).astype(np.uint8); mk[~region] = 0

tiles = []
pal = np.array([[0, 0, 0], [140, 60, 150], [50, 50, 200], [60, 170, 230], [140, 140, 60]], np.uint8)
for v in CX:
    o = np.dstack([art(v, mk) * 40, art(v, fur) * 40, art(v, patch2) * 40]).astype(np.uint8)   # BGR on disk: R = patch, G = fur, B = mask
    cv2.imwrite(out(f'labels_{v}.png'), o)
    tiles.append(np.hstack([art(v), pal[art(v, patch2)] + (art(v, fur) * 60)[..., None].astype(np.uint8) + (art(v, mk) * 70)[..., None].astype(np.uint8)]))
cv2.imwrite(out('labels_check.png'), cv2.resize(np.hstack(tiles), None, fx=0.5, fy=0.5))
print('labels: patch', [int((patch2 == k).sum()) for k in range(1, 5)], 'fur', [int((fur == k).sum()) for k in range(1, 4)], 'mask', [int((mk == k).sum()) for k in range(1, 4)])
