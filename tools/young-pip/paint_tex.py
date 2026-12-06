"""Paint atlas texels of young Pip's head straight from Chris's head turnaround.

The original pipeline (paint.py) painted the dense sculpt's vertices from the five drawings of the head turnaround and then baked
them onto the game model. This does the same projection, but per texel of the finished game model, and it knows which part of the
head each texel belongs to: tuft texels only take colour from the tuft in the drawings, skull texels only from the skull (never the
ears, never the tuft). That is what keeps the cream ear lining off the side of the head and the tuft clean.
Views, scales and weights are paint.py's: |n.d|^4 blend, front drawing 1.25, the top drawing only on nearly level surfaces.
"""
import os, sys
import numpy as np, cv2
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'pipeline'))
import views as V
import masks as M

HEAD_PIVOT = np.array([0, 1.444, 0])
WEXP = 4


def head_views(top_box):
    """paint.py's head views: (name, view direction, p -> (u, v, depth), priority)"""
    S = V.SH; X, Y, Z = V.HEAD_OFF; x0, tv0, x1, tv1 = V.H_TOP; (hx0, hx1, hz0, hz1) = top_box
    return [('front', np.array([0, 0, 1.]), lambda p: (V.H_FRONT_CX + (p[:, 0] - X) * S, V.H_V0 - (p[:, 1] - Y) * S, p[:, 2]), 1.25),
            ('back', np.array([0, 0, -1.]), lambda p: (V.H_BACK_CX - (p[:, 0] - X) * V.H_BACK_SX, V.H_V0 - (p[:, 1] - Y) * S + V.H_BACK_DV, -p[:, 2]), 1.0),
            ('side', np.array([1., 0, 0]), lambda p: (V.H_SIDE_CZ - (p[:, 2] - Z) * S, V.H_V0 - (p[:, 1] - Y) * S, p[:, 0]), 1.0),
            ('sideM', np.array([-1., 0, 0]), lambda p: (V.H_SIDE_CZ - (p[:, 2] - Z) * S, V.H_V0 - (p[:, 1] - Y) * S, -p[:, 0]), 1.0),
            ('top', np.array([0, 1., 0]), lambda p: (x0 + (p[:, 0] - hx0) / (hx1 - hx0) * (x1 - x0), tv0 + (p[:, 2] - hz0) / (hz1 - hz0) * (tv1 - tv0), p[:, 1]), 1.0)]


def zbuffer(P, F, fn, shape):
    """front-most depth per sheet pixel of the whole (game) head, by rasterising its triangles"""
    u, v, d = fn(P); H, W = shape; zb = np.full((H, W), -1e9, np.float32)
    for a, b, c in F:
        xs = np.array([u[a], u[b], u[c]]); ys = np.array([v[a], v[b], v[c]]); ds = np.array([d[a], d[b], d[c]])
        x0 = max(int(np.floor(xs.min())), 0); x1 = min(int(np.ceil(xs.max())), W - 1); y0 = max(int(np.floor(ys.min())), 0); y1 = min(int(np.ceil(ys.max())), H - 1)
        if x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
        den = (ys[1] - ys[2]) * (xs[0] - xs[2]) + (xs[2] - xs[1]) * (ys[0] - ys[2])
        if abs(den) < 1e-9: continue
        l0 = ((ys[1] - ys[2]) * (X - xs[2]) + (xs[2] - xs[1]) * (Y - ys[2])) / den; l1 = ((ys[2] - ys[0]) * (X - xs[2]) + (xs[0] - xs[2]) * (Y - ys[2])) / den; l2 = 1 - l0 - l1
        m = (l0 >= -.02) & (l1 >= -.02) & (l2 >= -.02)
        if not m.any(): continue
        z = l0 * ds[0] + l1 * ds[1] + l2 * ds[2]
        sub = zb[y0:y1 + 1, x0:x1 + 1]; np.maximum(sub, np.where(m, z, -1e9), out=sub)
    return zb


def texels(P, F, UV, tri_ids, AW, AH, overscan=.6):
    """every atlas texel covered by the given triangles: (rows, cols, 3D point, triangle id). UV are the stored (v-flipped) uv."""
    px = np.stack([UV[:, 0] * AW, (1 - UV[:, 1]) * AH], 1)
    R, C, Pt, T = [], [], [], []
    for ti in tri_ids:
        a, b, c = F[ti]; A, B, Cc = px[a], px[b], px[c]
        x0 = max(int(np.floor(min(A[0], B[0], Cc[0]) - 1)), 0); x1 = min(int(np.ceil(max(A[0], B[0], Cc[0]) + 1)), AW - 1)
        y0 = max(int(np.floor(min(A[1], B[1], Cc[1]) - 1)), 0); y1 = min(int(np.ceil(max(A[1], B[1], Cc[1]) + 1)), AH - 1)
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
        den = (B[1] - Cc[1]) * (A[0] - Cc[0]) + (Cc[0] - B[0]) * (A[1] - Cc[1])
        if abs(den) < 1e-9: continue
        l0 = ((B[1] - Cc[1]) * (xs - Cc[0]) + (Cc[0] - B[0]) * (ys - Cc[1])) / den; l1 = ((Cc[1] - A[1]) * (xs - Cc[0]) + (A[0] - Cc[0]) * (ys - Cc[1])) / den; l2 = 1 - l0 - l1
        e = -overscan / max(1., np.sqrt(abs(den)))
        m = (l0 >= e) & (l1 >= e) & (l2 >= e)
        if not m.any(): continue
        w = np.clip(np.stack([l0[m], l1[m], l2[m]], 1), 0, 1); w /= w.sum(1, keepdims=True)
        Pt.append(w @ np.stack([P[a], P[b], P[c]])); R.append(ys[m].astype(int)); C.append(xs[m].astype(int)); T.append(np.full(m.sum(), ti))
    return np.concatenate(R), np.concatenate(C), np.concatenate(Pt), np.concatenate(T)


def _sample(img, u, v):
    H, W = img.shape[:2]; return img[np.clip(np.round(v).astype(int), 0, H - 1), np.clip(np.round(u).astype(int), 0, W - 1)]


def sources():
    """per part, the drawing with only that part's pixels kept and its colour bled outward (so a slightly-off projection still lands on
    the right colour). Parts: 'tuft' and 'skull' (the skull also stands for the cheek fluff)."""
    m = M.head_masks(); rgb, fg, head = m['rgb'], m['fg'], m['head']
    tuft = m['fore_f'] | m['fore_s'] | m['top_tuft']
    ears = m['earL_f'] | m['earR_f'] | m['ear_s_paint']
    # back view: everything above the skull's roof line between and on the ears is ear; keep only the skull below
    uu, vv = m['uu'], m['vv']
    back_roof = (uu > 1280) & (uu < 1700) & (vv < 200 + .78 * np.abs(uu - 1487)) & (vv < 330)
    skull = head & ~tuft & ~ears & ~back_roof
    # the tuft is orange fur only: no cream ear lining or dark ear tip that sits right behind it in the side drawing
    f = rgb.astype(int)
    tuft = tuft & ~ears & (f[..., 0] > 150) & (f[..., 2] < 125) & (f[..., 0] - f[..., 2] > 110)
    # above the eyes, the drawings show only orange fur (and the dark eyebrows) on the skull: anything pale there is ear lining sitting
    # next to it (that pale lining is what smudged the side of the head by the ear), so the skull never takes pale colour from there
    # (only clear orange and the dark eyebrows are taken; cream and tan are refused). In the front drawing that is above the eyes.
    clear = ((f[..., 1] < 125) & (f[..., 0] - f[..., 2] > 130)) | ((f[..., 0] < 130) & (uu < 480))   # dark: the front's eyebrows only
    upper = ((uu > 860) & (uu < 1300) & (vv < 300)) | (uu > 1700) | ((uu < 480) & (vv < 250))
    skull = skull & (clear | ~upper)
    top_eyes = (uu > 1700) & (vv > 395)          # the top drawing's face and eyes: never paint them onto the top of the head
    out = {}
    for name, keep in (('tuft', tuft & ~top_eyes), ('skull', skull & ~top_eyes)):
        ok = ndi.binary_erosion(keep, iterations=1)
        out[name] = (V.bleed(rgb, keep, erode=2), ok)
    return out


def paint(P, F, UV, tri_ids, tri_part, atlas, top_box, use_views=None, keep_face=True):
    """P: head vertices in model space; tri_part[t]: 'tuft' | 'skull'. Returns (rows, cols, colours, weight-sum) for the texels."""
    AH, AW = atlas.shape[:2]
    rows, cols, pts, tix = texels(P, F, UV, tri_ids, AW, AH)
    fn_ = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); fn_ /= np.maximum(np.linalg.norm(fn_, axis=1, keepdims=True), 1e-12)
    nr = fn_[tix]
    src = sources(); rgbshape = M.head_masks()['rgb'].shape[:2]
    part = np.array([tri_part[t] for t in tix])
    acc = np.zeros((len(pts), 3)); wsum = np.zeros(len(pts))
    for vn, d, fn, prio in head_views(top_box):
        if use_views and vn not in use_views: continue
        zb = zbuffer(P, F, fn, rgbshape)
        u, v, dep = fn(pts)
        vis = dep >= _sample(zb, u, v) - .02
        w = np.clip(nr @ d, 0, 1) ** WEXP * prio * vis
        if vn == 'top':
            w = w * np.clip((nr[:, 1] - .45) / .15, 0, 1) * (part != 'tuft')
        for pn in ('tuft', 'skull'):
            sel = part == pn
            if not sel.any(): continue
            img, ok = src[pn]
            ws = w[sel] * _sample(ok, u[sel], v[sel])
            acc[sel] += _sample(img, u[sel], v[sel]) * ws[:, None]; wsum[sel] += ws
    good = wsum > .02
    col = np.zeros((len(pts), 3)); col[good] = acc[good] / wsum[good][:, None]
    for pn in ('tuft', 'skull'):     # nothing drew it: the nearest painted texel of the same part, in place and facing
        s = (part == pn) & good; dst = (part == pn) & ~good
        if dst.any() and s.any():
            key = np.hstack([pts, nr * .1]); tr = cKDTree(key[s]); _, ix = tr.query(key[dst]); col[dst] = col[s][ix]
    return rows, cols, np.clip(col, 0, 255), wsum, pts, nr, tix
