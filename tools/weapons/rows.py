"""Measuring help: for each row of the upright art, the solid runs (from-to columns).   python3 rows.py <name> [step] [v0 v1]"""
import sys
from common import *

name = sys.argv[1]; step = int(sys.argv[2]) if len(sys.argv) > 2 else 20
rot, M, ang = upright(name); m = mask_of(rot); ys, xs = np.nonzero(m)
v0, v1 = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (ys.min(), ys.max())
for v in range(v0, v1 + 1, step):
    r = m[v].astype(np.int8); d = np.diff(np.r_[0, r, 0]); st = np.nonzero(d == 1)[0]; en = np.nonzero(d == -1)[0] - 1
    print(v, ' '.join(f'{a}-{b}' for a, b in zip(st, en)))
