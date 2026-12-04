"""Pip's fur colours read off the art, for painting the head facet by facet (the art's own blocks of orange, cream and dark brown).
Every sheet pixel of the head region is labelled: 1 orange fur, 2 cream fur, 3 dark brown (ear rims, brows), 0 anything else;
then each label is smoothed by a 5 x 5 vote. The builder (pip.js) looks up the view a facet faces most squarely, at the facet's centre.
Writes out/furmap.json (u -150..150, y 590..846 in each view's own terms) and out/furmap_check.png.
"""
import os, sys, json
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../kit'))
os.environ.setdefault('CHAR', 'pip')
from sheet import *
m = load_mask()
hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(int); H, S, Vv = hsv[..., 0], hsv[..., 1], hsv[..., 2]
lab = np.zeros(m.shape, np.uint8)
warm = (H <= 25) | (H >= 170)
lab[m & warm & (S >= 125) & (Vv >= 105)] = 1
lab[m & warm & (S < 125) & (Vv >= 140)] = 2
lab[m & (Vv < 105) & ~((H >= 80) & (H <= 110))] = 3
# the eyes and brows are modelled: the fur round and under them is the face's orange (the art's cream starts below the eye)
for v, x0, x1, y0, y1 in [('front', 8, 58, 677, 734), ('front', -58, -8, 677, 734), ('side', -80, -24, 678, 737), ('front', 4, 64, 705, 734), ('front', -64, -4, 705, 734)]:
    lab[box(v, x0, x1, y0, y1) & m] = 1
# a 5 x 5 vote
votes = np.stack([cv2.blur((lab == k).astype(np.float32), (5, 5)) for k in range(4)], 0)
lab2 = votes.argmax(0).astype(np.uint8)
U0, U1, Y0_, Y1_ = -150, 150, 590, 846
res = {'u0': U0, 'y0': Y0_, 'w': U1 - U0, 'h': Y1_ - Y0_, 'views': {}}
tiles = []
for v in CX:
    rows = []
    for y in range(Y1_ - 1, Y0_ - 1, -1):
        r = G - y; c0 = CX[v] + U0
        rows.append(''.join(str(int(x)) for x in lab2[r, c0:c0 + (U1 - U0)]))
    res['views'][v] = rows[::-1]   # row 0 = y0
    pal = np.array([[214, 213, 216], [40, 110, 230], [190, 220, 240], [40, 40, 90]], np.uint8)
    t = pal[lab2[G - Y1_ + 1:G - Y0_ + 1, CX[v] + U0:CX[v] + U1]]
    tiles.append(np.hstack([im[G - Y1_ + 1:G - Y0_ + 1, CX[v] + U0:CX[v] + U1], t]))
json.dump(res, open(out('furmap.json'), 'w'))
cv2.imwrite(out('furmap_check.png'), np.vstack(tiles))
print('furmap: orange', int((lab2 == 1).sum()), 'cream', int((lab2 == 2).sum()), 'dark', int((lab2 == 3).sum()))
