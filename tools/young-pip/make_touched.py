"""Young Pip's three touch-ups, applied to the original game model (assets/pip/original/) -> assets/pip/.

  1. tuft:  the old tuft's triangles are taken out, the hole is closed with a clean patch of skull (the dense head carved without a
            tuft), and a new tuft of sharp shards placed from the head turnaround goes on top (tuft.py). Both are painted from the
            drawings (paint_tex.py).
  2. ear side: the side of the skull below and in front of each ear is repainted from the drawings with the ears masked out of them,
            so the cream ear lining no longer smudges onto the skull.
  3. back of the head: the crumpled seam where the skull meets the ears at the back is relaxed (small triangles smoothed toward
            their neighbours, ear tips and the face untouched) and repainted from the back drawing.
Everything else (body, tail, limbs, face, the rest of the head, the expressions, the rig, the sword) is copied unchanged.

usage: python3 tools/young-pip/make_touched.py [outdir]     (default assets/pip/)
needs tools/young-pip/work/out2/head_dense.npz and head_bare.npz (pipeline/head_carve.py, pipeline/head_bare.py)
"""
import os, sys, json, shutil
import numpy as np
import cv2
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(HERE + '/../..') + '/'
sys.path.insert(0, HERE); sys.path.insert(0, HERE + '/pipeline')
import pipmesh, tuft, paint_tex as PT
import views as V

ORIG = REPO + 'assets/pip/original/'
OUT = (sys.argv[1] if len(sys.argv) > 1 else REPO + 'assets/pip/').rstrip('/') + '/'
W = V.W + 'out2/'
OFF = np.array(V.HEAD_OFF) - PT.HEAD_PIVOT          # head-local -> head mesh (relative to the head joint)
CORE, EARL, EARR, FORE, FLUFF = range(5)
BACK_PAINT = 0.0      # how much of the back seam is repainted (0 = keep the original paint, it moves with the smoothed triangles)


def adjacency(F):
    from collections import defaultdict
    e = defaultdict(list)
    for i, t in enumerate(F):
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): e[(min(a, b), max(a, b))].append(i)
    nb = [[] for _ in F]
    for ts in e.values():
        for i in ts:
            nb[i] += [j for j in ts if j != i]
    return nb


def labels(h):
    """part of each head triangle (core, earL, earR, forelock, fluff) from the dense sculpt, cleaned by a majority vote of neighbours"""
    d = np.load(W + 'head_dense.npz'); tr = cKDTree(d['v'] + OFF)
    lab = d['lab'][tr.query(h['v'][h['f']].mean(1))[1]].astype(int)
    nb = adjacency(h['f'])
    for _ in range(3):
        new = lab.copy()
        for i, n in enumerate(nb):
            if len(n) >= 2:
                c = np.bincount(lab[n], minlength=5)
                if c.max() >= 2 and c[lab[i]] == 0: new[i] = int(np.argmax(c))
        lab = new
    return lab, nb


def vertex_rings(F, nv):
    ring = [set() for _ in range(nv)]
    for a, b, c in F:
        ring[a] |= {b, c}; ring[b] |= {a, c}; ring[c] |= {a, b}
    return [np.array(sorted(r)) for r in ring]


class Skull:
    """the bare head (dense sculpt carved without tuft or cheek fluff), as a radius in every direction from the middle of the head
    (head-local units)"""
    def __init__(self, name='head_bare.npz'):
        sv = np.load(W + name)['v']; self.C = np.array([0, .5, 0])
        d = sv - self.C; self.r = np.linalg.norm(d, axis=1); self.tr = cKDTree(d / self.r[:, None])
    def radius(self, u):
        dd, ix = self.tr.query(u, k=12); wk = 1 / (dd + 1e-3); return (self.r[ix] * wk).sum(1) / wk.sum(1)
    def depth(self, p):
        d = p - self.C; r = np.linalg.norm(d, axis=1); return self.radius(d / r[:, None]) - r
    def front_z(self, x, y):
        """z of the skull's front surface at (x, y), looking from the front; None if the line misses the skull"""
        zs = np.linspace(.75, -.6, 271); d = self.depth(np.stack([np.full_like(zs, x), np.full_like(zs, y), zs], 1))
        k = np.nonzero(d > 0)[0]
        if not len(k): return None
        i = k[0]
        return float(zs[i - 1] + (zs[i] - zs[i - 1]) * (-d[i - 1]) / (d[i] - d[i - 1])) if i else float(zs[0])

    def onto(self, u):
        return self.C + u * self.radius(u)[:, None]


def weld(v):
    """the game mesh repeats a vertex wherever its texture charts meet: one id per position, for finding neighbours"""
    key = np.round(v * 8192).astype(np.int64)
    _, wid = np.unique(key, axis=0, return_inverse=True)
    return wid.reshape(-1)


def components(F, sel):
    """connected groups (by shared edges) of the selected triangles"""
    nb = adjacency(F); idx = np.nonzero(sel)[0]; seen = set(); out = []
    s = set(idx.tolist())
    for i in idx:
        if i in seen: continue
        st = [i]; comp = []; seen.add(i)
        while st:
            t = st.pop(); comp.append(t)
            for j in nb[t]:
                if j in s and j not in seen: seen.add(j); st.append(j)
        out.append(comp)
    return out


def cap_region(h, lab, T, skull):
    """take the selected triangles (the old tuft and the old cheek fins) out and close each hole with a new patch of skull: the hole's
    rim is laid flat (seen from the middle of the head), filled with even triangles, and every new point is put on the bare skull.
    Returns the patches' triangles (corner positions, head mesh coordinates), the kept labels and which old triangles were kept."""
    import triangle as tri_lib
    wid = weld(h['v']); F = wid[h['f']]; T = T.copy()
    # a stray bit of skull surrounded by tuft goes too (otherwise it would be an island inside the hole)
    keep = components(F, ~T); big = max(keep, key=len)
    for c in keep:
        if c is not big: T[c] = True
    Fk = F[~T]; lk = lab[~T]; Fk_orig = h['f'][~T]
    Pw = np.zeros((wid.max() + 1, 3)); Pw[wid] = h['v'] - OFF
    from collections import Counter
    ec = Counter((min(a, b), max(a, b)) for t in Fk for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])))
    # boundary edges, directed as they run in the kept triangles (the hole is on their other side)
    from collections import defaultdict
    nxt = defaultdict(list)
    for t in Fk:
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            if ec[(min(a, b), max(a, b))] == 1: nxt[b].append(a)    # reversed: walk the hole's rim
    loops = []
    while any(nxt.values()):
        path = [next(k for k, v in nxt.items() if v)]
        while nxt[path[-1]]:
            w = nxt[path[-1]].pop()
            if w in path:                                             # a closed rim (rims may touch each other at one point)
                i = path.index(w); loops.append(path[i:]); path = path[:i + 1]
            else:
                path.append(w)
    loops = [l for l in loops if len(l) >= 3]
    P = Pw                                                            # head-local, by welded id
    e_len = np.median([np.linalg.norm(P[a] - P[b]) for a, b in list(ec)[:3000]])
    caps = []
    for loop in loops:
        L = P[loop]; d = L - skull.C; u = d / np.linalg.norm(d, axis=1)[:, None]; m = u.mean(0); m /= np.linalg.norm(m)
        helper = np.eye(3)[np.argmin(np.abs(m))]
        e1 = np.cross(m, helper); e1 /= np.linalg.norm(e1); e2 = np.cross(m, e1)
        q = np.stack([(u @ e1) / (u @ m), (u @ e2) / (u @ m)], 1)
        n = len(loop); seg = np.stack([np.arange(n), (np.arange(n) + 1) % n], 1)
        scale = np.linalg.norm(d, axis=1).mean()
        area = (e_len / scale) ** 2 * .5
        R = tri_lib.triangulate(dict(vertices=q, segments=seg), 'pYq28a%.6f' % area)
        qv = R['vertices']; qt = R['triangles']
        uu = qv[:, 0:1] * e1 + qv[:, 1:2] * e2 + m; uu /= np.linalg.norm(uu, axis=1)[:, None]
        pv = skull.onto(uu); pv[:n] = L                               # the rim keeps its exact points
        tris_ = pv[qt]
        for k in range(len(tris_)):                                   # outward: away from the middle of the head
            nn = np.cross(tris_[k, 1] - tris_[k, 0], tris_[k, 2] - tris_[k, 0])
            if nn @ (tris_[k].mean(0) - skull.C) < 0: tris_[k] = tris_[k, ::-1]
        caps.append(tris_ + OFF)
        print('hole at (%.2f, %.2f, %.2f): rim of %d points filled with %d new skull triangles' % (*L.mean(0), n, len(qt)))
    # drop the old tuft (and the vertices only it used)
    used = np.unique(Fk_orig); remap = -np.ones(len(h['v']), int); remap[used] = np.arange(len(used))
    h['v'] = h['v'][used]; h['uv'] = h['uv'][used]; h['f'] = remap[Fk_orig]
    print('removed %d old triangles' % int(T.sum()))
    return np.concatenate(caps), lk, ~T


def fin_spikes(h, lab, skull, tips_y=(.405, .227)):
    """new cheek fluff: on each side two clean four-sided spikes, like the back drawing's (tips at v 355 and 410 of the head sheet,
    y = .405 and .227). Each tip sits where the old fin reached furthest out at that height, so the outline seen from the front keeps
    its width; the spike's base points sit just inside the bare skull. Returns triangles (corner positions, head mesh coordinates)."""
    wid = weld(h['v']); Fw = wid[h['f']]; Pw = np.zeros((wid.max() + 1, 3)); Pw[wid] = h['v'] - OFF
    fin_v = Pw[np.unique(Fw[lab == FLUFF])]
    out = []
    for sx in (-1, 1):
        side = fin_v[fin_v[:, 0] * sx > .2]
        for ty in tips_y:
            near = side[np.abs(side[:, 1] - ty) < .045]
            T = near[np.argmax(near[:, 0] * sx)].copy(); T[1] = ty
            base = []
            for dy, dz in ((.085, 0), (0, .12), (-.085, 0), (0, -.12)):
                q = np.array([T[0] * .8, ty + dy, T[2] + dz]); u = (q - skull.C) / np.linalg.norm(q - skull.C)
                base.append(skull.C + (skull.onto(u[None])[0] - skull.C) * .96)
            for i in range(4):
                tri = np.array([T, base[i], base[(i + 1) % 4]])
                nn = np.cross(tri[1] - tri[0], tri[2] - tri[0])
                if nn @ (tri.mean(0) - np.r_[0, ty, T[2]]) < 0: tri = tri[::-1]
                out.append(tri)
    print('cheek fluff: %d new spikes, %d triangles' % (len(out) // 4, len(out)))
    return np.array(out) + OFF


def press_cheek_lumps(h, lab, skull, gap=.012):
    """where the old cheek fluff grew out of the sides of the head, the skull around its roots is lumpy (bits of the fluff baked into
    the skull's own surface). Skull points on the sides there that stand out past the bare skull are pressed back onto it (plus a small
    gap), so the new spikes grow out of a smooth round head as in the back drawing. Returns the triangles that moved."""
    wid = weld(h['v']); Fw = wid[h['f']]; nw = wid.max() + 1
    v = np.zeros((nw, 3)); v[wid] = h['v']; loc = v - OFF
    core = np.unique(Fw[lab == CORE]); other = np.unique(Fw[lab != CORE]); core = np.setdiff1d(core, other)
    m = core[(np.abs(loc[core, 0]) > .3) & (loc[core, 1] > .2) & (loc[core, 1] < .85) & (loc[core, 2] < 0)]   # behind the eyes: the face must not move
    # first relax the creases there (Taubin steps, so nothing shrinks), then press anything still standing out back onto the skull
    ring = vertex_rings(Fw, nw); v0 = loc.copy()
    for it in range(12):
        lam = .6 if it % 2 == 0 else -.63
        avg = np.array([loc[ring[i]].mean(0) for i in m]); loc[m] += lam * (avg - loc[m])
    print('cheek roots: %d side points relaxed, moved up to %.3f' % (len(m), np.linalg.norm(loc[m] - v0[m], axis=1).max()))
    d = loc[m] - skull.C; r = np.linalg.norm(d, axis=1); u = d / r[:, None]; R = skull.radius(u)
    out = r > R + gap
    k = m[out]; loc[k] = skull.C + u[out] * (R[out] + gap)[:, None]
    print('cheek roots: %d of %d side points pressed onto the skull, by up to %.3f' % (len(k), len(m), (r[out] - R[out] - gap).max() if out.any() else 0))
    h['v'] = (loc + OFF)[wid]
    return np.nonzero(np.isin(Fw, m).any(1))[0]


def smooth_back_seam(h, lab, strength=.6, iters=10, reach=.09):
    """relax the crumpled band where the skull meets the ears at the back: vertices within reach of the ear/skull seam on the back
    half of the head move toward the average of their neighbours (Taubin steps, so the head doesn't shrink); the ear tips, the face,
    the tuft and everything in front of the ears stay put. Returns the triangles that moved."""
    wid = weld(h['v']); Fw = wid[h['f']]; nw = wid.max() + 1
    v = np.zeros((nw, 3)); v[wid] = h['v']; v0 = v.copy(); ring = vertex_rings(Fw, nw)
    loc = v - OFF                                       # head-local
    ear_v = np.unique(Fw[(lab == EARL) | (lab == EARR)]); core_v = np.unique(Fw[(lab == CORE) | (lab == FLUFF)])
    seam = np.intersect1d(ear_v, core_v)
    seam = seam[loc[seam, 2] < .12]                    # the back half (the front of the ear base is fine)
    tr = cKDTree(loc[seam]); dist, _ = tr.query(loc)
    wgt = np.clip(1 - dist / reach, 0, 1) * np.clip((.16 - loc[:, 2]) / .08, 0, 1)
    wgt *= np.clip((1.12 - loc[:, 1]) / .12, 0, 1)      # not the upper ear (ear tips stay sharp)
    wgt[np.unique(Fw[lab == FORE])] = 0                 # the old tuft is replaced anyway; its rim must not move
    sel = np.nonzero(wgt > 0)[0]
    for k in range(iters):
        lam = strength if k % 2 == 0 else -strength * 1.04
        avg = np.array([v[ring[i]].mean(0) for i in sel])
        v[sel] += (lam * wgt[sel])[:, None] * (avg - v[sel])
    mv = np.linalg.norm(v - v0, axis=1)
    print('back seam: %d points relaxed (seam %d), moved on average %.4f m, at most %.4f m' % (len(sel), len(seam), mv[sel].mean(), mv.max()))
    h['v'] = v[wid]
    moved = sel[mv[sel] > 1e-4]
    return np.nonzero(np.isin(Fw, moved).any(1))[0]


def coverage(parts, AW, AH, pad=3):
    cov = np.zeros((AH, AW), np.uint8)
    for p in parts.values():
        px = np.stack([p['uv'][:, 0] * AW, (1 - p['uv'][:, 1]) * AH], 1)
        for t in p['f']: cv2.fillConvexPoly(cov, np.round(px[t] * 16).astype(np.int32), 1, shift=4)
    return cv2.dilate(cov, np.ones((2 * pad + 1, 2 * pad + 1), np.uint8))


def pack(tv, tf, cov, ppu, pad=3):
    """lay each new triangle flat in a free spot of the atlas; returns per-corner uv (stored v-flipped) and the new triangles' corners"""
    AH, AW = cov.shape; uv = np.zeros((len(tf) * 3, 2)); occ = cov.copy()
    for i, (a, b, c) in enumerate(tf):
        A, B, C = tv[a], tv[b], tv[c]; e1 = B - A; L = np.linalg.norm(e1); e1 /= L; n = np.cross(e1, C - A); n /= np.linalg.norm(n); e2 = np.cross(n, e1)
        q = np.array([[0, 0], [L, 0], [(C - A) @ e1, (C - A) @ e2]]) * ppu
        q -= q.min(0); w, hgt = int(np.ceil(q[:, 0].max())) + 2 * pad + 1, int(np.ceil(q[:, 1].max())) + 2 * pad + 1
        I = cv2.integral(occ)
        S = I[hgt:, w:] - I[:-hgt, w:] - I[hgt:, :-w] + I[:-hgt, :-w]
        ys, xs = np.nonzero(S == 0)
        if not len(ys): raise RuntimeError('atlas full')
        k = np.lexsort((xs, -ys))[0]; y0, x0 = ys[k], xs[k]      # lowest free spot first (the new strip)
        q += (x0 + pad + .5, y0 + pad + .5)
        occ[y0:y0 + hgt, x0:x0 + w] = 1
        uv[i * 3:i * 3 + 3] = np.stack([q[:, 0] / AW, 1 - q[:, 1] / AH], 1)
    return uv


def main():
    parts = pipmesh.read(ORIG + 'young-pip-mesh.bin')
    atlas = cv2.cvtColor(cv2.imread(ORIG + 'young-pip-atlas.webp'), cv2.COLOR_BGR2RGB)
    AH, AW = atlas.shape[:2]; out = atlas.copy()
    h = parts['head']; v0 = h['v'].copy()
    lab, nb = labels(h)
    print('head triangles by part (core, earL, earR, tuft, fluff):', np.bincount(lab, minlength=5).tolist())
    dense = np.load(W + 'head_dense.npz')['v'] + np.array(V.HEAD_OFF)
    top_box = (dense[:, 0].min(), dense[:, 0].max(), dense[:, 2].min(), dense[:, 2].max())   # the same frame paint.py used

    # ---- 1. tuft: out with the old, a clean patch of skull in its place, then the new shards ----
    skull = Skull()
    # ---- 3. back of the head (first, so the patch below meets the relaxed rim exactly) ----
    relaxed = smooth_back_seam(h, lab) if os.environ.get('NOBACK') is None else np.zeros(0, int)
    pressed = press_cheek_lumps(h, lab, skull) if os.environ.get('NOPRESS') is None else np.zeros(0, int)
    relaxed = np.union1d(relaxed, pressed)
    fin_tris = fin_spikes(h, lab, skull)
    cap_tris, lab, keep_mask = cap_region(h, lab, (lab == FORE) | (lab == FLUFF), skull)
    relaxed = np.nonzero(np.isin(np.nonzero(keep_mask)[0], relaxed))[0] if len(relaxed) else relaxed   # renumbered after the old tuft left
    tv, tf, ts = tuft.build(skull=skull.depth, front_z=skull.front_z); tuft_tris = (tv + OFF)[tf]
    # new triangles get their own corners (flat-shaded anyway) and their own spot in the atlas
    o = pipmesh.read(ORIG + 'young-pip-mesh.bin')['head']
    U2 = o['uv'] * [AW, AH]; a2 = U2[o['f'][:, 1]] - U2[o['f'][:, 0]]; b2 = U2[o['f'][:, 2]] - U2[o['f'][:, 0]]
    tex_area = np.abs(a2[:, 0] * b2[:, 1] - a2[:, 1] * b2[:, 0]).sum()
    geo_area = np.linalg.norm(np.cross(o['v'][o['f'][:, 1]] - o['v'][o['f'][:, 0]], o['v'][o['f'][:, 2]] - o['v'][o['f'][:, 0]]), axis=1).sum()
    ppu = np.sqrt(tex_area / geo_area)
    new_tris = np.concatenate([cap_tris, tuft_tris, fin_tris]); nv_ = new_tris.reshape(-1, 3); nf_ = np.arange(len(nv_)).reshape(-1, 3)
    # the atlas has no gap big enough for the new triangles: grow it downward by a strip (old texels keep their exact place; every
    # part's v is rescaled so it still points at the same texel row)
    cov = coverage(parts, AW, AH); grow = 0
    while True:
        try:
            nuv = pack(nv_, nf_, np.vstack([cov, np.zeros((grow, AW), np.uint8)]), ppu); break
        except RuntimeError:
            grow += 16
    if grow:
        NH = AH + grow
        for p in parts.values(): p['uv'][:, 1] = 1 - (1 - p['uv'][:, 1]) * AH / NH
        atlas = np.vstack([atlas, np.zeros((grow, AW, 3), np.uint8)]); out = np.vstack([out, np.zeros((grow, AW, 3), np.uint8)]); AH = NH
    print('atlas %dx%d -> %dx%d (a strip of %d rows added for the new triangles), %.0f texels per metre' % (AW, AH - grow, AW, AH, grow, ppu))
    nv0 = len(h['v']); nt0 = len(h['f'])
    h['v'] = np.vstack([h['v'], nv_]); h['uv'] = np.vstack([h['uv'], nuv]); h['f'] = np.vstack([h['f'], nv0 + nf_])
    cap_t = np.arange(len(cap_tris)) + nt0; new_t = np.arange(len(tuft_tris)) + nt0 + len(cap_tris)
    fin_t = np.arange(len(fin_tris)) + nt0 + len(cap_tris) + len(tuft_tris)
    lab = np.r_[lab, np.full(len(cap_tris), CORE), np.full(len(tuft_tris), FORE), np.full(len(fin_tris), FLUFF)]
    print('tuft: %d new triangles (%d shards)' % (len(tuft_tris), len(tuft.SHARDS)))

    # ---- paint ----
    P = h['v'] + PT.HEAD_PIVOT; F = h['f']
    part = {int(t): ('tuft' if t in set(new_t.tolist()) else 'skull') for t in range(len(F))}
    loc = h['v'] - OFF; cen = loc[F].mean(1)
    fn_ = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); fn_ /= np.maximum(np.linalg.norm(fn_, axis=1, keepdims=True), 1e-12)
    skullish = (lab == CORE) | (lab == FLUFF)
    # 1b. the top of the skull round the tuft: the old paint there carries bits of the top drawing's face and the old tuft
    top_t = np.nonzero(skullish & (fn_[:, 1] > .2) & (cen[:, 1] > .7) & (np.abs(cen[:, 0]) < .36) & (cen[:, 2] > -.32))[0]
    # 2. the side of the skull around the ear base: skull triangles facing sideways, between the eye and the back of the ear
    side_t = np.nonzero(skullish & (np.abs(fn_[:, 0]) > .2) & (cen[:, 1] > .42) & (cen[:, 1] < 1.1)
                        & (cen[:, 2] > -.3) & (cen[:, 2] < .32) & (np.abs(cen[:, 0]) > .2))[0]
    if os.environ.get('NOSIDE'): side_t = np.zeros(0, int)
    todo = np.unique(np.r_[new_t, cap_t, fin_t, top_t, side_t, relaxed])
    rows, cols, col, wsum, pts, nr, tix = PT.paint(P, F, h['uv'], todo, part, atlas, top_box)
    # the new tuft's facets read as clean flat planes, like the drawing's: each facet keeps a third of its painted grain round its
    # own average colour
    for t in np.r_[new_t, fin_t]:
        m = tix == t
        if m.any(): mu = col[m].mean(0); col[m] = mu + .35 * (col[m] - mu)
    # blend: the new tuft and the new skull patch are fully repainted; the patches round them fade in, so no edge shows
    lp = pts - PT.HEAD_PIVOT - OFF
    full = np.isin(tix, np.r_[new_t, cap_t, fin_t]).astype(float)
    fade_top = np.isin(tix, top_t) * np.clip((lp[:, 1] - .7) / .08, 0, 1) * np.clip((.36 - np.abs(lp[:, 0])) / .06, 0, 1) * np.clip((lp[:, 2] + .32) / .08, 0, 1)
    fade_side = np.isin(tix, side_t) * np.clip((np.abs(lp[:, 0]) - .2) / .08, 0, 1) * np.clip((1.1 - lp[:, 1]) / .08, 0, 1) * np.clip((lp[:, 1] - .42) / .1, 0, 1)
    # keep the face exactly as it was: the top patch only where the surface faces up (not the brows on the forehead), the ear-side patch
    # only behind the eyes
    fade_top *= np.clip((nr[:, 1] - .72) / .12, 0, 1)
    fade_side *= np.clip((.15 - lp[:, 2]) / .08, 0, 1)
    fade_back = np.isin(tix, relaxed) * BACK_PAINT
    a = np.clip(np.maximum.reduce([full, fade_top, fade_side, fade_back]), 0, 1)
    cur = out[rows, cols].astype(float)
    out[rows, cols] = np.clip(cur * (1 - a[:, None]) + col * a[:, None], 0, 255).astype(np.uint8)
    # the new triangles' texels sit in what was empty atlas: spread their edge colours 3 texels outward, so no empty background shows
    # along their edges
    painted = np.zeros((AH, AW), bool); painted[rows[full > 0], cols[full > 0]] = True
    free = np.vstack([cov, np.zeros((grow, AW), cov.dtype)]) == 0
    dist, (iy, ix) = ndi.distance_transform_edt(~painted, return_indices=True)
    fill = free & ~painted & (dist <= 3); out[fill] = out[iy[fill], ix[fill]]
    print('painted %d texels (%d fully): tuft %d, cheek spikes %d, skull patches %d, top %d, ear sides %d, back seam %d triangles'
          % (len(rows), int((a > .99).sum()), len(new_t), len(fin_t), len(cap_t), len(top_t), len(side_t), len(relaxed)))

    # ---- write ----
    os.makedirs(OUT + 'faces', exist_ok=True)
    pipmesh.write(OUT + 'young-pip-mesh.bin', parts)
    cv2.imwrite(OUT + 'young-pip-atlas.webp', cv2.cvtColor(out, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_WEBP_QUALITY, 94])
    for f in ['young-pip-rig.json', 'sword-mesh.bin', 'sword-atlas.webp']: shutil.copy(ORIG + f, OUT + f)
    for f in os.listdir(ORIG + 'faces'): shutil.copy(ORIG + 'faces/' + f, OUT + 'faces/' + f)
    m = json.load(open(ORIG + 'files.json')); m['atlas'] = 'young-pip-atlas.webp'; json.dump(m, open(OUT + 'files.json', 'w'), indent=1)
    if os.path.exists(OUT + 'young-pip-atlas.png'): os.remove(OUT + 'young-pip-atlas.png')
    print('triangles: head %d -> %d, whole model %d -> %d (+592 sword)' % (2150, len(h['f']), 4474, pipmesh.tris(parts)))


if __name__ == '__main__':
    main()
