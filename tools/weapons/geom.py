"""The shapes a weapon is made of, all measured off the upright art (pixels: u across to the right, v down, z toward the
viewer). Every shape returns triangles with, per corner, a point (u, v, z) and the art pixel it is painted from.

  loft  a faceted tube along a centre line; at each station its width is read off the art (a ray each way to the
        outline), and its cross-section is a set shape: round (grips, shafts), blade (a double edge with a raised middle),
        sickle (a thick back and a sharp edge), rect (a guard bar with bevelled corners) or flat (a ribbon).
  slab  a flat-faced piece cut from the art's own outline inside a lasso (guards' ends, discs, petals, ribbons, crystals):
        front and back faces with a bevel round the edge, and straight sides.
  gem   a faceted round stone, rings round the line of sight, so from the front it reads as a cut stone.
"""
import math
import numpy as np, cv2
from scipy.spatial import Delaunay


class Soup:
    """triangles: P (n, 3, 3) points, UV (n, 3, 2) art pixels, O (n, 3) a point inside the part near each face (to turn faces outward), tag (part index)"""
    def __init__(self):
        self.P, self.UV, self.O, self.tag, self.names = [], [], [], [], []

    def part(self, name):
        self.names.append(name); return len(self.names) - 1

    def tri(self, pid, a, b, c, ua, ub, uc, inside):
        self.P.append((a, b, c)); self.UV.append((ua, ub, uc)); self.O.append(inside); self.tag.append(pid)

    def arrays(self):
        P = np.array(self.P, float); UV = np.array(self.UV, float); O = np.array(self.O, float); T = np.array(self.tag)
        # turn every face outward: its normal must point away from the inside point
        n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); c = P.mean(1)
        flip = (n * (c - O)).sum(1) < 0
        P[flip] = P[flip][:, [0, 2, 1]]; UV[flip] = UV[flip][:, [0, 2, 1]]
        n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); area = np.linalg.norm(n, axis=1)
        keep = area > 1e-6
        return P[keep], UV[keep], T[keep]


# ------------------------------------------------------------------ helpers
def poly_mask(shape, poly):
    m = np.zeros(shape, np.uint8)
    cv2.fillPoly(m, [np.round(np.array(poly, float)).astype(np.int32)], 1)
    return m > 0


def catmull(pts, n=24):
    pts = np.array(pts, float)
    if len(pts) == 2: return np.linspace(pts[0], pts[1], n * 2)
    P = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]]); out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for t in np.linspace(0, 1, n, endpoint=False):
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(P[-2]); return np.array(out)


def resample(curve, step):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(curve, axis=0), axis=1))]; L = d[-1]
    n = max(2, int(round(L / step)) + 1); s = np.linspace(0, L, n)
    return np.c_[np.interp(s, d, curve[:, 0]), np.interp(s, d, curve[:, 1])], s / max(L, 1e-9)


def ray(mask, p, d, maxlen=400.0, h=0.5):
    """distance from p along d to the first pixel outside the mask"""
    H, W = mask.shape; t = 0.0
    while t < maxlen:
        x, y = p[0] + d[0] * t, p[1] + d[1] * t; xi, yi = int(round(x)), int(round(y))
        if xi < 0 or yi < 0 or xi >= W or yi >= H or not mask[yi, xi]: return t
        t += h
    return maxlen


def interp_table(tab, t):
    tab = np.array(tab, float); return float(np.interp(t, tab[:, 0], tab[:, 1]))


# ------------------------------------------------------------------ cross-sections: (x across, z depth) for half-width a, half-depth b
def profile(kind, a, b, n=8, spine=-1):
    if kind == 'round':
        th = np.arange(n) * 2 * math.pi / n
        return np.c_[a * np.sin(th), b * np.cos(th)], 0.5
    if kind == 'blade':
        xs = [-1, -0.72, -0.28, 0.28, 0.72, 1, 0.72, 0.28, -0.28, -0.72]; zs = [0, 0.55, 1, 1, 0.55, 0, -0.55, -1, -1, -0.55]
        return np.c_[np.array(xs) * a, np.array(zs) * b], 0.0
    if kind == 'sickle':        # the thick back at x = spine * a, the sharp edge at the other side
        xs = [1, 0.62, 0.0, -0.55, -0.88, -1, -1, -0.88, -0.55, 0.0, 0.62]; zs = [0, 0.18, 0.5, 0.86, 1, 0.62, -0.62, -1, -0.86, -0.5, -0.18]
        xs = np.array(xs) * (-spine)
        return np.c_[xs * a, np.array(zs) * b], 0.0
    if kind == 'rect':
        k = 0.55; xs = [-1, -k, k, 1, 1, k, -k, -1]; zs = [k, 1, 1, k, -k, -1, -1, -k]
        return np.c_[np.array(xs) * a, np.array(zs) * b], 0.0
    if kind == 'flat':
        return np.array([[-a, b], [a, b], [a, -b], [-a, -b]]), 0.0
    raise ValueError(kind)


def uv_across(x, z, a, b, unwrap):
    """where across the art's width a cross-section point is painted from. The front half reads the art straight on; the
    back half mirrors it; 'unwrap' spreads the side faces over more of the art (so a round grip seen from the side is not a smear)"""
    if a < 1e-6: return 0.0, False
    if unwrap <= 0: return x * max(0.0, a - 1.0) / a, z < -1e-9      # flat-faced shapes: straight on (the back mirrored)
    th = math.atan2(x / a, z / max(b, 1e-6)); back = abs(th) > math.pi / 2
    if back: th = math.copysign(math.pi - abs(th), th)
    s = a * ((1 - unwrap) * math.sin(th) + unwrap * (2 * th / math.pi))
    return s * max(0.0, a - 1.0) / a, back


# ------------------------------------------------------------------ loft
def loft(S, art_mask, spec, log=None):
    pid = S.part(spec['name'])
    m = art_mask & poly_mask(art_mask.shape, spec['clip']) if 'clip' in spec else art_mask
    curve = catmull(spec['path']); pts, ts = resample(curve, spec.get('step', 14))
    n = len(pts); T = np.gradient(pts, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-12
    N = np.c_[-T[:, 1], T[:, 0]]
    C = pts.copy(); A = np.zeros(n)
    for i in range(n):
        if 'w' in spec and spec.get('wonly'):
            A[i] = interp_table(spec['w'], ts[i]); continue
        c = pts[i].copy()
        for _ in range(2 if spec.get('recentre', True) else 1):
            dr = ray(m, c, N[i], spec.get('maxw', 400)); dl = ray(m, c, -N[i], spec.get('maxw', 400))
            if spec.get('recentre', True): c = c + N[i] * (dr - dl) / 2
        C[i] = c; A[i] = (dr + dl) / 2
    if 'w' in spec and not spec.get('wonly'):         # a table of half-widths overrides the measurement where given (t from 0 to 1)
        for i in range(n):
            for t0, t1, w in spec['w']:
                if t0 <= ts[i] <= t1: A[i] = w
    if spec.get('smooth', 1):
        A = np.array([np.median(A[max(0, i - 1):i + 2]) for i in range(n)])
        C2 = C.copy()
        for i in range(1, n - 1): C2[i] = (C[i - 1] + 2 * C[i] + C[i + 1]) / 4
        C = C2
    A = np.maximum(A * spec.get('wscale', 1.0), spec.get('wmin', 0.0))
    for e, k in (('end0', 0), ('end1', n - 1)):          # pointed ends
        if spec.get(e) == 'point': A[k] = 0.0
    kind = spec.get('prof', 'round'); sides = spec.get('sides', 8)
    z0 = spec.get('z', 0.0); wrap = spec.get('wrap', 0.0)
    rings, uvs, backs = [], [], []
    for i in range(n):
        a = A[i]
        if 'thick' in spec: b = interp_table(spec['thick'], ts[i]) if isinstance(spec['thick'], list) else spec['thick']
        else: b = a * spec.get('depth', 1.0)
        b = max(b, spec.get('tmin', 0.0)); b = min(b, spec['tmax']) if 'tmax' in spec else b
        if a <= 0: b = 0
        prof, unwrap = profile(kind, a, b, sides, spec.get('spine', -1))
        unwrap = spec.get('unwrap', unwrap)
        ring, uv = [], []
        for x, z in prof:
            p2 = C[i] + N[i] * x; ring.append((p2[0], p2[1], z0 + z))
            s, back = uv_across(x, z, a, b, unwrap)
            if back and wrap: q = C[i] + N[i] * (-s) - T[i] * wrap / 2      # a wound cord: the back half is the front turned half round
            else: q = C[i] + N[i] * s
            uv.append((q[0], q[1]))
        rings.append(ring); uvs.append(uv)
    k = len(rings[0])
    for i in range(n - 1):
        o = (C[i][0] + C[i + 1][0]) / 2, (C[i][1] + C[i + 1][1]) / 2, z0
        for j in range(k):
            j2 = (j + 1) % k
            a, b, c, d = rings[i][j], rings[i][j2], rings[i + 1][j2], rings[i + 1][j]
            ua, ub, uc, ud = uvs[i][j], uvs[i][j2], uvs[i + 1][j2], uvs[i + 1][j]
            S.tri(pid, a, b, c, ua, ub, uc, o); S.tri(pid, a, c, d, ua, uc, ud, o)
    for e, i, sgn in (('cap0', 0, -1), ('cap1', n - 1, 1)):
        if A[i] <= 0: continue
        push = spec.get(e, 0.0) * A[i]
        tip = (C[i][0] + T[i][0] * push * sgn, C[i][1] + T[i][1] * push * sgn, z0)
        o = (C[i][0] - T[i][0] * A[i] * 0.3 * sgn, C[i][1] - T[i][1] * A[i] * 0.3 * sgn, z0)
        for j in range(k):
            j2 = (j + 1) % k
            S.tri(pid, rings[i][j], rings[i][j2], tip, uvs[i][j], uvs[i][j2], (C[i][0], C[i][1]), o)
    if log is not None: log[spec['name']] = {'stations': n, 'halfwidth_px': [round(float(A.min()), 1), round(float(A.max()), 1)]}
    return {'C': C, 'A': A, 'T': T}


# ------------------------------------------------------------------ slab
def slab(S, art_mask, spec, log=None):
    pid = S.part(spec['name'])
    m = art_mask & poly_mask(art_mask.shape, spec['poly']) if 'poly' in spec else art_mask.copy()
    for mp in spec.get('minus', []): m = m & ~poly_mask(art_mask.shape, mp)
    if spec.get('open', 0):
        k = spec['open']; m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((k, k), np.uint8)) > 0
    m8 = m.astype(np.uint8)
    D = cv2.distanceTransform(m8, cv2.DIST_L2, 5)
    g = spec.get('grid', 12.0); t = spec.get('thick', 8.0); edge = spec.get('edge', 0.55); bev = spec.get('bevel', g)
    R = float(D.max()); rk = int(spec.get('rk', 31)) | 1
    RL = cv2.dilate(D, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (rk, rk))) if spec.get('prof') == 'round' else None
    cs, _ = cv2.findContours(m8, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    bpts = []
    for c in cs:
        c = c[:, 0, :].astype(float)
        if len(c) < 8: continue
        ap = cv2.approxPolyDP(c.astype(np.float32).reshape(-1, 1, 2), spec.get('eps', 1.2), True)[:, 0, :].astype(float)
        for i in range(len(ap)):
            p, q = ap[i], ap[(i + 1) % len(ap)]; L = np.linalg.norm(q - p); k = max(1, int(math.ceil(L / (g * 0.7))))
            for j in range(k): bpts.append(p + (q - p) * j / k)
    bpts = np.array(bpts)
    ys, xs = np.nonzero(m); ipts = []
    if len(xs):
        for row, y in enumerate(np.arange(ys.min(), ys.max() + 1, g * 0.866)):
            for x in np.arange(xs.min() + (g / 2 if row % 2 else 0), xs.max() + 1, g):
                xi, yi = int(round(x)), int(round(y))
                if 0 <= yi < m.shape[0] and 0 <= xi < m.shape[1] and D[yi, xi] > g * 0.45: ipts.append((x, y))
    if spec.get('centre') is not None: ipts.append(tuple(spec['centre']))
    pts = np.vstack([bpts, np.array(ipts).reshape(-1, 2)]) if len(ipts) else bpts
    nb = len(bpts)
    tri = Delaunay(pts).simplices
    cen = pts[tri].mean(1); ok = []
    for k2, (x, y) in enumerate(cen):
        xi, yi = int(round(x)), int(round(y))
        if 0 <= yi < m.shape[0] and 0 <= xi < m.shape[1] and m[yi, xi]:
            # also drop slivers that bridge a gap: an edge whose middle is outside must be a short step along the outline
            good = True
            for a2, b2 in ((0, 1), (1, 2), (2, 0)):
                i0, i1 = tri[k2][a2], tri[k2][b2]; mx, my = (pts[i0] + pts[i1]) / 2; mi, mj = int(round(mx)), int(round(my))
                if not (0 <= mj < m.shape[0] and 0 <= mi < m.shape[1] and m[mj, mi]):
                    if not (i0 < nb and i1 < nb and np.linalg.norm(pts[i0] - pts[i1]) < g * 1.2): good = False
            if good: ok.append(k2)
    tri = tri[ok]
    prof = spec.get('prof', 'flat'); z0 = spec.get('z', 0.0); cup = spec.get('cup', 0.0); cc = np.array(spec.get('cupc', [0, 0]), float)
    def zof(p):
        xi, yi = int(round(p[0])), int(round(p[1])); d = D[max(0, min(m.shape[0] - 1, yi)), max(0, min(m.shape[1] - 1, xi))]
        if prof == 'round': rl = RL[max(0, min(m.shape[0] - 1, yi)), max(0, min(m.shape[1] - 1, xi))]; h = spec.get('depth', 1.0) * math.sqrt(max(0.0, d * (2 * rl - d))) + t * edge
        elif prof == 'dome': h = t * (edge + (1 - edge) * math.sqrt(max(0.0, 1 - (1 - min(1.0, d / max(R, 1e-6))) ** 2)))
        elif prof == 'ridge': h = t * (edge + (1 - edge) * min(1.0, d / max(R, 1e-6)))
        else: h = t * (edge + (1 - edge) * min(1.0, d / bev))
        off = z0 + (cup * (np.linalg.norm(p - cc) / 100.0) ** 2 if cup else 0.0)
        return h, off
    Z = [zof(p) for p in pts]
    # where each corner is painted from: straight on, except that a rounded piece's sides read a little further in
    # (as a loft's do), so a branch seen from the side is not a smear of its outline
    UVp = pts.copy()
    if prof == 'round':
        gx = cv2.Sobel(D, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(D, cv2.CV_32F, 0, 1, ksize=3); uw = spec.get('unwrap', 0.5)
        for i, p in enumerate(pts):
            xi, yi = int(round(p[0])), int(round(p[1])); xi = max(0, min(m.shape[1] - 1, xi)); yi = max(0, min(m.shape[0] - 1, yi))
            d, rl = D[yi, xi], RL[yi, xi]; gv = np.array([gx[yi, xi], gy[yi, xi]]); gn = np.linalg.norm(gv)
            if rl < 1 or gn < 1e-6: continue
            x = max(0.0, min(1.0, (rl - d) / rl)); th = math.asin(x); s = (1 - uw) * x + uw * 2 * th / math.pi
            UVp[i] = p + gv / gn * (x - s) * rl
    for a, b, c in tri:
        pa, pb, pc = pts[a], pts[b], pts[c]
        for s in (1, -1):
            A3 = [(p[0], p[1], Z[i][1] + s * Z[i][0]) for i, p in ((a, pa), (b, pb), (c, pc))]
            mid = np.mean([Z[a][1], Z[b][1], Z[c][1]])
            o = ((pa[0] + pb[0] + pc[0]) / 3, (pa[1] + pb[1] + pc[1]) / 3, mid - s * 1e3)
            S.tri(pid, A3[0], A3[1], A3[2], tuple(UVp[a]), tuple(UVp[b]), tuple(UVp[c]), o)
    # the sides: along every edge used by one triangle only
    from collections import Counter
    cnt = Counter(); own = {}
    for a, b, c in tri:
        for e0, e1, o in ((a, b, c), (b, c, a), (c, a, b)):
            k3 = (min(e0, e1), max(e0, e1)); cnt[k3] += 1; own[k3] = o
    for (e0, e1), c in cnt.items():
        if c != 1: continue
        p0, p1, po = pts[e0], pts[e1], pts[own[(e0, e1)]]
        (h0, f0), (h1, f1) = Z[e0], Z[e1]
        a, b, cc2, d = (p0[0], p0[1], f0 + h0), (p1[0], p1[1], f1 + h1), (p1[0], p1[1], f1 - h1), (p0[0], p0[1], f0 - h0)
        # inside = toward the triangle's third corner
        o = (po[0], po[1], (f0 + f1) / 2)
        o = ((p0[0] + p1[0]) / 2 + (po[0] - (p0[0] + p1[0]) / 2) * 0.5, (p0[1] + p1[1]) / 2 + (po[1] - (p0[1] + p1[1]) / 2) * 0.5, (f0 + f1) / 2)
        S.tri(pid, a, b, cc2, tuple(p0), tuple(p1), tuple(p1), o); S.tri(pid, a, cc2, d, tuple(p0), tuple(p1), tuple(p0), o)
    if log is not None: log[spec['name']] = {'points': int(len(pts)), 'faces': int(len(tri))}


# ------------------------------------------------------------------ gem
def gem(S, art_mask, spec, log=None):
    pid = S.part(spec['name'])
    cx, cy = spec['c']; r = spec['r']; ry = spec.get('ry', r); d = spec.get('depth', 0.7) * r; db = spec.get('back', 1.0) * d
    z0 = spec.get('z', 0.0); n = spec.get('sides', 8); nr = spec.get('rings', 3); rot = spec.get('rot', 0.0)
    rings = []
    phis = list(np.linspace(0, math.pi, 2 * nr + 1))[1:-1]
    for ph in phis:
        ring = []
        for j in range(n):
            ps = rot + 2 * math.pi * (j + (0.5 if (phis.index(ph) % 2) else 0)) / n
            x, y = cx + r * math.sin(ph) * math.cos(ps), cy + ry * math.sin(ph) * math.sin(ps)
            z = z0 + (d if ph < math.pi / 2 else db) * math.cos(ph)
            ring.append(((x, y, z), (cx + (r - 1) * math.sin(ph) * math.cos(ps), cy + (ry - 1) * math.sin(ph) * math.sin(ps))))
        rings.append(ring)
    o = (cx, cy, z0)
    top, bot = ((cx, cy, z0 + d), (cx, cy)), ((cx, cy, z0 - db), (cx, cy))
    for j in range(n):
        j2 = (j + 1) % n
        S.tri(pid, top[0], rings[0][j][0], rings[0][j2][0], top[1], rings[0][j][1], rings[0][j2][1], o)
        S.tri(pid, bot[0], rings[-1][j][0], rings[-1][j2][0], bot[1], rings[-1][j][1], rings[-1][j2][1], o)
    for i in range(len(rings) - 1):
        A_, B_ = rings[i], rings[i + 1]
        for j in range(n):
            j2 = (j + 1) % n
            # staggered rings: each quad becomes two triangles in a zig-zag
            S.tri(pid, A_[j][0], A_[j2][0], B_[j][0], A_[j][1], A_[j2][1], B_[j][1], o)
            S.tri(pid, A_[j2][0], B_[j2][0], B_[j][0], A_[j2][1], B_[j2][1], B_[j][1], o)
    if log is not None: log[spec['name']] = {'r': r}


BUILD = {'loft': loft, 'slab': slab, 'gem': gem}
