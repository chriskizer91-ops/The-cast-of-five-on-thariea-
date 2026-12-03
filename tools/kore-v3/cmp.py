"""Model beside the art, three views, with the outline overlap.   python3 cmp.py <prefix> [colour-render-prefix]
Reads out/<prefix>m_<view>.png (silhouette, 1 px per sheet px over x -240..240, y 0..860) and out/<prefix>_<view>.png (colour, any scale).
Writes out/cmp_<prefix>.png and out/iou_<prefix>.json. In every view, sheet column = centre column + camera x; row = 856 - y.
"""
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE); ART = os.path.join(HERE, '../../assets/2d/')
import numpy as np, cv2
CX = {'front': 363, 'side': 860, 'back': 1391.5}
X0, X1, Y0, Y1 = -240, 240, 0, 860
im = cv2.imread(ART + 'turnarounds/Kore-Turnaround.png'); mask = cv2.imread('out/mask.png', 0) > 0
def art(view, src=None):
    src = im if src is None else src
    pad = 300; big = cv2.copyMakeBorder(src, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=(214, 213, 216) if src.ndim == 3 else 0)
    c0 = int(round(CX[view] + X0)) + pad; r0 = 856 - Y1 + pad
    return big[r0:r0 + (Y1 - Y0), c0:c0 + (X1 - X0)]
def iou(a, b, sel=None):
    if sel is None: sel = np.ones_like(a)
    return float((a & b & sel).sum() / max(1, ((a | b) & sel).sum()))
if __name__ == '__main__':
    pre = sys.argv[1] if len(sys.argv) > 1 else 'v'; cpre = sys.argv[2] if len(sys.argv) > 2 else pre
    tiles, res = [], {}
    for v in ['front', 'side', 'back']:
        a = art(v); am = art(v, mask.astype(np.uint8)) > 0
        mm = cv2.imread(f'out/{pre}m_{v}.png', 0); mm = mm > 127
        res[v] = round(iou(am, mm), 4)
        r = cv2.imread(f'out/{cpre}_{v}.png'); r = cv2.resize(r, (a.shape[1], a.shape[0]), interpolation=cv2.INTER_AREA)
        ov = np.zeros((*am.shape, 3), np.uint8) + 214; ov[am & ~mm] = (60, 60, 230); ov[mm & ~am] = (230, 140, 40); ov[am & mm] = (110, 110, 110)
        cv2.putText(ov, f'{v} {res[v]*100:.1f}%', (8, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 2)
        tiles.append(np.hstack([r, a, ov]))
    out = np.vstack([np.hstack(tiles[:2]), np.hstack([tiles[2], np.zeros_like(tiles[2]) + 255])])
    cv2.imwrite(f'out/cmp_{pre}.png', out); json.dump(res, open(f'out/iou_{pre}.json', 'w')); print('outline overlap', res)
