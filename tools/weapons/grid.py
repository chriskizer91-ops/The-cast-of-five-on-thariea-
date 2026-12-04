"""A measuring picture for each weapon: the art turned upright, with a pixel grid, to read the parts off.
   python3 grid.py [name ...]  ->  out/grid_<name>.png"""
import sys
from common import *

os.makedirs(OUT, exist_ok=True)
for name in sys.argv[1:] or NINE:
    rot, M, ang = upright(name); m = mask_of(rot); ys, xs = np.nonzero(m)
    x0, x1, y0, y1 = max(0, xs.min() - 20), xs.max() + 20, max(0, ys.min() - 20), ys.max() + 20
    a = rot[..., 3:4] / 255.0; img = (rot[..., :3] * a + 90 * (1 - a)).astype(np.uint8)
    for x in range(0, img.shape[1], 25): img[:, x] = (0, 255, 255) if x % 100 == 0 else (0, 170, 170) if x % 50 == 0 else (60, 110, 110)
    for y in range(0, img.shape[0], 25): img[y, :] = (0, 255, 255) if y % 100 == 0 else (0, 170, 170) if y % 50 == 0 else (60, 110, 110)
    for x in range(0, img.shape[1], 100):
        for y in range(0, img.shape[0], 100): cv2.putText(img, f'{x},{y}', (x + 2, y + 12), cv2.FONT_HERSHEY_SIMPLEX, 0.38, (255, 255, 255), 1)
    cv2.imwrite(os.path.join(OUT, f'grid_{name}.png'), img[y0:y1, x0:x1])
    print(name, 'lean', round(ang, 1), 'box', x0, x1, y0, y1, 'size', rot.shape[1], rot.shape[0])
