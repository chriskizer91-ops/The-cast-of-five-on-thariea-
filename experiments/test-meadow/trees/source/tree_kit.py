"""The trees pilot's shared tools (step 4 of the test meadow).

In plain words, every tree here is made the same way:
  1. grow()      a branching skeleton: trunk, limbs that fork and thin, twigs; leaf clumps (or needle boughs) at the tips.
  2. sculpt      a very detailed tree from that skeleton: bark carved from Coven's bark picture, every leaf or needle
                 its own little shape, coloured from Coven's painted bough picture (over a million triangles).
  3. bake        the sculpt's leaf clumps / boughs, and the whole tree from far off, drawn into pictures (bake.py).
  4. game models near, middle and far: real-shape trunk and limbs, the baked pictures on light cards (Look A), or real
                 chunky shapes coloured from the sculpt (Look B).
Coven of the Moon Faire's pictures are only read, never written.
"""
import base64, io, json, math
import numpy as np
from PIL import Image

COVEN_TEX = '/home/claude/chriskizer91-ops/coven-of-the-moon-faire/game/texture-packs/made-web/'


def norm(v):
    v = np.asarray(v, float)
    n = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.maximum(n, 1e-9)


def rot(axis, ang):
    a = norm(axis); x, y, z = a; c, s = math.cos(ang), math.sin(ang); C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s],
                     [y * x * C + z * s, c + y * y * C, y * z * C - x * s],
                     [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])


def perp(d):
    d = norm(d)
    u = np.cross(d, [0, 1, 0]) if abs(d[1]) < 0.95 else np.cross(d, [1, 0, 0])
    return norm(u)


# ------------------------------------------------------------------ the skeleton
class Branch:
    def __init__(self, pts, rads, depth):
        self.pts, self.rads, self.depth = np.asarray(pts, float), np.asarray(rads, float), depth


def grow(P, seed):
    """Grow a skeleton. P holds the tree's own numbers (see make_trees.py). Returns branches and tips.
    A tip is (position, direction, clump size)."""
    R = np.random.default_rng(seed)
    branches, tips = [], []

    def branch(p0, d, L, r0, depth):
        n = max(2, int(math.ceil(L / P['seg'][depth])))
        pts, dirc = [np.array(p0, float)], norm(d)
        for i in range(n):
            dirc = norm(dirc + R.normal(size=3) * P['wiggle'][depth] + np.array([0, P['lift'][depth], 0]))
            if depth == 0: dirc[1] = max(dirc[1], 0.8); dirc = norm(dirc)
            pts.append(pts[-1] + dirc * L / n)
        t = np.linspace(0, 1, n + 1)
        rads = r0 * (1 - (1 - P['taper'][depth]) * t)
        branches.append(Branch(pts, rads, depth))
        pts = np.array(pts)
        if depth >= P['depth']:
            tips.append((pts[-1], dirc, P['clump'] * (0.85 + R.random() * 0.3)))
            return
        # forks at the end
        k = P['fork'][depth] if isinstance(P['fork'][depth], int) else int(R.choice(P['fork'][depth]))
        az0 = R.random() * 2 * math.pi
        for i in range(k):
            az = az0 + i * 2 * math.pi / k + (R.random() - 0.5) * 0.8
            ang = P['spread'][depth] * (0.8 + R.random() * 0.4)
            u = perp(dirc); v = np.cross(dirc, u)
            side = u * math.cos(az) + v * math.sin(az)
            nd = norm(dirc * math.cos(ang) + side * math.sin(ang))
            nd = norm(nd + np.array([0, P['up'][depth], 0]))
            rr = rads[-1] * (P['rk'][depth] if i == 0 else P['rk'][depth] * 0.9)
            branch(pts[-1], nd, L * P['lenK'][depth] * (0.8 + R.random() * 0.4), max(rr, P['rmin']), depth + 1)
        # side shoots along the branch (fill the crown's inside)
        for j in range(P['side'][depth]):
            t0 = 0.3 + 0.6 * R.random(); idx = int(t0 * (len(pts) - 1))
            az = R.random() * 2 * math.pi
            u = perp(dirc); v = np.cross(dirc, u)
            side = u * math.cos(az) + v * math.sin(az)
            nd = norm(norm(pts[min(idx + 1, len(pts) - 1)] - pts[idx]) * 0.5 + side + np.array([0, P['up'][depth] + 0.2, 0]))
            branch(pts[idx], nd, L * P['lenK'][depth] * 0.55 * (0.8 + R.random() * 0.4), max(rads[idx] * 0.45, P['rmin']), depth + 2 if depth + 2 <= P['depth'] else P['depth'])

    branch([0, -0.45, 0], [0, 1, 0], P['trunk'], P['rad'], 0)
    return branches, tips


def tree_height(branches, tips):
    ys = [b.pts[:, 1].max() for b in branches] + [t[0][1] + t[2] for t in tips]
    return max(ys)


# ------------------------------------------------------------------ tubes (sculpt and game)
def frames(pts):
    """parallel-transport frames along a polyline: tangent, normal, binormal per point"""
    T = norm(np.gradient(pts, axis=0)) if len(pts) > 2 else np.repeat(norm(pts[1:2] - pts[0:1]), len(pts), 0)
    N = np.zeros_like(T); N[0] = perp(T[0])
    for i in range(1, len(pts)):
        n = N[i - 1] - T[i] * np.dot(N[i - 1], T[i]); N[i] = norm(n)
    return T, N, np.cross(T, N)


def resample(pts, rads, step):
    seg = np.linalg.norm(np.diff(pts, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)])
    n = max(2, int(math.ceil(s[-1] / step)) + 1); si = np.linspace(0, s[-1], n)
    P = np.stack([np.interp(si, s, pts[:, k]) for k in range(3)], 1)
    # smooth the polyline a little (keeps the ends)
    if n > 4:
        Q = P.copy(); Q[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4; P = Q
    return P, np.interp(si, s, rads), si


def flare_k(y, theta, P):
    """root flare: the trunk swells toward the ground in lobes (the roots)"""
    if not P.get('flare'): return 1.0
    f = P['flare']; lob = P.get('lobes', 5)
    w = np.exp(-np.maximum(y - f['y0'], 0) / f['h'])
    lobe = (0.5 + 0.5 * np.cos(lob * theta + f['ph'])) ** 2
    return 1 + w * (f['a'] * (0.35 + 0.65 * lobe))


def tube(br, sides, step, P=None, height=None, tex=None, sway_fn=None, cap=True, uv_tile=1.2, along_lim=None):
    """A tapered tube along a branch. Returns dict of arrays: V, N, UV, F, S (sway weight).
    height: optional (u, v)->displacement (bark relief, sculpt only). P: tree numbers (root flare for the trunk)."""
    pts, rads, s = resample(br.pts, br.rads, step)
    T, N, B = frames(pts)
    th = np.linspace(0, 2 * math.pi, sides + 1)
    ct, st = np.cos(th), np.sin(th)
    nr = len(pts)
    dirs = ct[None, :, None] * N[:, None, :] + st[None, :, None] * B[:, None, :]     # (nr, sides+1, 3)
    r = rads[:, None].repeat(sides + 1, 1)
    if br.depth == 0 and P is not None:
        r = r * flare_k(pts[:, 1:2], th[None, :], P)
    circ = 2 * math.pi * max(rads[0], 0.05)
    reps = max(1, round(circ / uv_tile))
    U = (th / (2 * math.pi) * reps)[None, :].repeat(nr, 0)
    Vv = (s / uv_tile)[:, None].repeat(sides + 1, 1)
    if height is not None:
        r = r * (1 + height(U, Vv) * min(1.0, 0.06 / max(rads.mean(), 0.01)) * 0.5) + height(U, Vv) * 0.025
    V = pts[:, None, :] + dirs * r[..., None]
    # normals: from the surface itself (handles the flare)
    dv = np.gradient(V, axis=1); ds = np.gradient(V, axis=0)
    Nn = norm(np.cross(ds, dv) * -1)
    flip = (np.einsum('ijk,ijk->ij', Nn, dirs) < 0)
    Nn[flip] *= -1
    idx = np.arange(nr * (sides + 1)).reshape(nr, sides + 1)
    a, b, c, d = idx[:-1, :-1], idx[:-1, 1:], idx[1:, :-1], idx[1:, 1:]
    F = np.concatenate([np.stack([a, c, b], -1).reshape(-1, 3), np.stack([b, c, d], -1).reshape(-1, 3)])
    V = V.reshape(-1, 3); Nn = Nn.reshape(-1, 3); UVa = np.stack([U, Vv], -1).reshape(-1, 2)
    out = dict(V=V, N=Nn, UV=UVa, F=F)
    if cap and br.depth > 0:   # close the tip with one point
        tip = len(V); V2 = np.vstack([V, pts[-1:] + T[-1:] * rads[-1]]); N2 = np.vstack([Nn, T[-1:]]); UV2 = np.vstack([UVa, UVa[-1:]])
        ring = idx[-1]
        Fc = np.stack([ring[:-1], ring[1:], np.full(sides, tip)], -1)
        out = dict(V=V2, N=N2, UV=UV2, F=np.vstack([F, Fc]))
    out['S'] = sway_fn(out['V']) if sway_fn else np.zeros(len(out['V']))
    return out


def merge(parts):
    parts = [p for p in parts if p is not None and len(p['F'])]
    out, off = {k: [] for k in parts[0]}, 0
    for p in parts:
        for k in p:
            out[k].append(p[k] + off if k == 'F' else p[k])
        off += len(p['V'])
    return {k: np.concatenate(v) for k, v in out.items()}


# ------------------------------------------------------------------ pictures
def load_rgba(name):
    return np.asarray(Image.open(COVEN_TEX + name + '.webp').convert('RGBA')).astype(np.float32) / 255


def palette_from(name, kind):
    """The painted foliage's own colours, sorted dark to light (sRGB 0..1). kind 'leaf': the oak bough's leaves (not its
    bark); 'needle': the fir bough's needles."""
    im = load_rgba(name)
    a = im[..., 3] > 0.9
    rgb = im[..., :3][a]
    r, g, b = rgb[:, 0], rgb[:, 1], rgb[:, 2]
    if kind == 'leaf':
        keep = (g >= r * 0.92) | ((r > 0.45) & (b > 0.4))      # green leaves, and the pink-lilac lit leaves
    else:
        keep = (g + b) > r * 1.6
    rgb = rgb[keep]
    L = rgb @ np.array([0.3, 0.55, 0.15])
    return rgb[np.argsort(L)]


def bark_height(name, size=256):
    """bark relief from the bark picture's light and dark (the sculpt's carving), tiles as the picture does"""
    im = np.asarray(Image.open(COVEN_TEX + name + '.webp').convert('L').resize((size, size), Image.LANCZOS)).astype(np.float32) / 255
    h = (im - im.mean()) / (im.std() + 1e-6)

    def f(U, V):
        x = (U % 1) * (size - 1); y = (V % 1) * (size - 1)
        x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); fx = x - x0; fy = y - y0
        x1 = (x0 + 1) % size; y1 = (y0 + 1) % size
        return (h[y0, x0] * (1 - fx) * (1 - fy) + h[y0, x1] * fx * (1 - fy) + h[y1, x0] * (1 - fx) * fy + h[y1, x1] * fx * fy) * 0.35
    return f


def img_b64(img, fmt='WEBP', q=88):
    bio = io.BytesIO()
    if fmt == 'WEBP': img.save(bio, 'WEBP', quality=q, method=6)
    else: img.save(bio, fmt)
    return 'data:image/%s;base64,' % fmt.lower() + base64.b64encode(bio.getvalue()).decode()


# ------------------------------------------------------------------ cards (Look A)
def card(c, u, v, uvr, nrm_c, sway_fn, bend=None, segs=1):
    """A picture card: centre c, half-width vector u, half-height vector v; uvr = (u0, v0, u1, v1) in the atlas.
    Normals point out from nrm_c (the crown's middle), so cards light as a rounded mass, not flat sheets.
    bend: a vector added along v^2 (a drooping bough). segs: rows along v."""
    rows = segs + 1
    V, UV = [], []
    for j in range(rows):
        t = j / segs
        for i in range(2):
            s = -1 if i == 0 else 1
            p = c + u * s + v * (2 * t - 1)
            if bend is not None: p = p + bend * t * t
            V.append(p); UV.append([uvr[0] if i == 0 else uvr[2], uvr[1] + (uvr[3] - uvr[1]) * t])
    V = np.array(V); UV = np.array(UV)
    F = []
    for j in range(segs):
        a, b, c2, d = 2 * j, 2 * j + 1, 2 * j + 2, 2 * j + 3
        F += [[a, b, c2], [b, d, c2]]
    fn = np.cross(u, v); fn = norm(fn)
    Nn = norm(norm(V - nrm_c) * 0.8 + fn[None] * 0.0 + np.array([0, 0.25, 0]))
    return dict(V=V, N=Nn, UV=UV, F=np.array(F), S=sway_fn(V))


# ------------------------------------------------------------------ export for the page
def pack(model, kinds):
    """model: dict name -> arrays; returns JSON-able with base64 arrays"""
    out = {}
    for k, arr in model.items():
        if k == 'F':
            a = np.asarray(arr, np.uint32 if arr.max() > 65535 else np.uint16)
        elif k == 'C':
            a = np.clip(np.asarray(arr) * 255 + 0.5, 0, 255).astype(np.uint8)
        else:
            a = np.asarray(arr, np.float32)
        out[k] = [str(a.dtype), list(a.shape), base64.b64encode(a.tobytes()).decode()]
    return out


def tris(m):
    return int(len(m['F']))
