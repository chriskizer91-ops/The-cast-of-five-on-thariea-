# Outline check: the dense sculpt's silhouette against the art in each view (IoU), plus a shaded preview and an overlay.
import numpy as np, cv2, sys, os, json
from scipy import ndimage as ndi
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import views as V, render as R
def zbuf(u, v, depth, shape, k=2):
    H, Wd = shape; zb = np.full(H * Wd, -1e9, np.float32)
    for dx in range(k):
        for dy in range(k):
            ui = (u + dx - (k - 1) / 2).round().astype(int); vi = (v + dy - (k - 1) / 2).round().astype(int); ok = (ui >= 0) & (ui < Wd) & (vi >= 0) & (vi < H)
            np.maximum.at(zb, vi[ok] * Wd + ui[ok], depth[ok])
    return zb.reshape(H, Wd)
def load():
    d = np.load(V.OUT + 'dense.npz'); names = sorted({k[:-2] for k in d.files})
    return {n: (d[n + '_v'], d[n + '_f']) for n in names}
def fill_tris(v, f, view, shape):
    """rasterise triangle centroids and vertices densely enough: use vertices plus face centroids"""
    c = v[f].mean(1); P = np.concatenate([v, c]); return P
def silhouettes(G, out_png=None):
    rgb, fg, _ = V.sheet(); allv = np.concatenate([fill_tris(v, f, None, None) for v, f in G.values()])
    res = {}; vis = (rgb * .55).astype(np.uint8)
    for view, (a, b) in (('front', V.F_RANGE), ('side', V.S_RANGE), ('back', V.B_RANGE)):
        u, vv, dep = V.to_px(view, allv); zb = zbuf(u, vv, dep, fg.shape, 2); m = ndi.binary_closing(zb > -1e8, iterations=2)
        m = ndi.binary_fill_holes(m) & ndi.binary_dilation(zb > -1e8, iterations=1)
        ref = np.zeros_like(fg); ref[:, a:b] = fg[:, a:b]; mm = np.zeros_like(m); mm[:, a:b] = m[:, a:b]
        res[view] = round(float((mm & ref).sum() / (mm | ref).sum()), 4)
        vis[ref & ~mm] = (255, 60, 60); vis[mm & ~ref] = (60, 120, 255)
        e = mm & ~ndi.binary_erosion(mm); vis[e] = (255, 255, 0)
    if out_png: cv2.imwrite(out_png, cv2.cvtColor(vis, cv2.COLOR_RGB2BGR))
    return res
def preview(G, path, yaws=(0, np.pi / 2, np.pi, .6, 2.4)):
    ims = []
    for yaw in yaws:
        vs, cs = [], []
        for v, f in G.values():
            n = R.vnormals(v, f); vs.append(v); cs.append(R.shade(n, yaw, (200, 120, 170)))
        im, _ = R.splat(np.concatenate(vs), np.concatenate(cs), yaw, ppu=V.S * .8, size=(760, 480), center=(0, .5), bg=(214, 212, 212), k=2)
        ims.append(im)
    cv2.imwrite(path, cv2.cvtColor(np.hstack(ims), cv2.COLOR_RGB2BGR))
if __name__ == '__main__':
    G = load(); print('dense tris', sum(len(f) for v, f in G.values()))
    print('silhouette IoU', silhouettes(G, V.OUT + 'sil.png'))
    if 'nopre' not in sys.argv: preview(G, V.OUT + 'preview.png')
