"""Model beside the art, three views, with the outline overlap.   CHAR=<name> python3 cmp.py <prefix>
Reads <name>/out/<prefix>m_<view>.png (silhouette, 1 px per sheet px) and <prefix>_<view>.png (colour). Writes out/cmp_<prefix>.png, out/iou_<prefix>.json.
"""
from sheet import *
def iou(a, b, sel=None):
    if sel is None: sel = np.ones_like(a)
    return float((a & b & sel).sum() / max(1, ((a | b) & sel).sum()))
if __name__ == '__main__':
    pre = [a for a in sys.argv[1:] if a != NAME][0] if len(sys.argv) > 1 else 'v'
    mask = load_mask(); tiles, res = [], {}
    for v in ['front', 'side', 'back']:
        a = art(v); am = art(v, mask.astype(np.uint8)) > 0
        mm = cv2.imread(out(f'{pre}m_{v}.png'), 0) > 127
        res[v] = round(iou(am, mm), 4)
        r = cv2.resize(cv2.imread(out(f'{pre}_{v}.png')), (a.shape[1], a.shape[0]), interpolation=cv2.INTER_AREA)
        ov = np.zeros((*am.shape, 3), np.uint8) + 214; ov[am & ~mm] = (60, 60, 230); ov[mm & ~am] = (230, 140, 40); ov[am & mm] = (110, 110, 110)
        cv2.putText(ov, f'{v} {res[v]*100:.1f}%', (8, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 2)
        tiles.append(np.hstack([r, a, ov]))
    o = np.vstack([np.hstack(tiles[:2]), np.hstack([tiles[2], np.zeros_like(tiles[2]) + 255])])
    cv2.imwrite(out(f'cmp_{pre}.png'), o); json.dump(res, open(out(f'iou_{pre}.json'), 'w')); print('outline overlap', res)
