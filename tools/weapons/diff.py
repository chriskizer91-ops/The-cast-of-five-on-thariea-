"""Where the front outline misses: the upright art with the art-only pixels red and the model-only pixels blue (grid every 50 px).
   python3 diff.py <Name> [u0 u1 v0 v1] [zoom] -> out/diff_<Name>.png"""
import sys
from common import *

name = sys.argv[1]; rot, M, _ = upright(name); am = mask_of(rot)
mm = cv2.imread(os.path.join(OUT, f'{name}_front_sil.png'), cv2.IMREAD_UNCHANGED)[..., 3] > 128
a = rot[..., 3:4] / 255.0; img = (rot[..., :3] * a + 90 * (1 - a)).astype(np.uint8) // 2 + 40
img[am & ~mm] = (40, 40, 255); img[mm & ~am] = (255, 120, 40)
for x in range(0, img.shape[1], 50): img[:, x] = (0, 200, 200) if x % 100 == 0 else (0, 110, 110)
for y in range(0, img.shape[0], 50): img[y, :] = (0, 200, 200) if y % 100 == 0 else (0, 110, 110)
for x in range(0, img.shape[1], 100):
    for y in range(0, img.shape[0], 100): cv2.putText(img, f'{x},{y}', (x + 2, y + 12), cv2.FONT_HERSHEY_SIMPLEX, 0.38, (255, 255, 255), 1)
if len(sys.argv) >= 6: u0, u1, v0, v1 = map(int, sys.argv[2:6])
else:
    ys, xs = np.nonzero(am | mm); u0, u1, v0, v1 = xs.min() - 10, xs.max() + 10, ys.min() - 10, ys.max() + 10
z = float(sys.argv[6]) if len(sys.argv) > 6 else 1.0
out = img[v0:v1, u0:u1]
cv2.imwrite(os.path.join(OUT, f'diff_{name}.png'), cv2.resize(out, None, fx=z, fy=z, interpolation=cv2.INTER_NEAREST))
print('art only', int((am & ~mm).sum()), 'model only', int((mm & ~am).sum()), 'overlap', round((am & mm).sum() / (am | mm).sum() * 100, 1))
