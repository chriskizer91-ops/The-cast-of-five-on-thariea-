"""Character models, version 2: dense sculpt -> paint from the art -> bake onto a game model.

Same method as Pip the Cartographer's pipeline (tools/pip-bake in that repo), made to run
from a turnaround sheet alone:
1. Find the tail (if the character has one) in the side and back views and cut it away.
2. Carve the body from the front and side outlines, every slice rounded into ovals, at
   high resolution: the dense sculpt (about a million triangles).
3. Carve the tail on its own from the side and back views, so it sits behind the body.
4. Paint every dense point from the front, back, side and mirrored side pictures, blended
   by how squarely each picture looks at it (|n.d|^4), and only where that picture can
   actually see it (a depth test).
5. Thin each part to a game-sized mesh, lay out one texture for all parts (xatlas), and
   bake the dense paint into it.

Run:  python3 tools/character_bake.py Pip [Io ...]   (no names = all seven)
Writes assets/3d/characters/<Name>.glb (one mesh per part, feet at y=0, 1.0 tall, facing +z),
plus a proof sheet in docs/screens/.
"""
import json, os, sys, time
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
import fast_simplification, xatlas, trimesh
import scipy.sparse as sp

sys.path.insert(0, os.path.dirname(__file__))
from character_to_3d import views, runs, bleed, DEPTH_CAP

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "2d", "turnarounds")
OUT = os.path.join(ROOT, "assets", "3d", "characters")

GRID_H = 520                     # dense sculpt: squares from feet to top of head
SMOOTH = 2.6
GAME = {"body": 4600, "tail": 500}   # game triangles per part
ATLAS = 1024
WEXP = 4
TAILS = {"Pip", "Europa-Fox"}    # characters with a big tail to build as its own part


def hsv(img):
    h = np.asarray(Image.fromarray(img).convert("HSV")).astype(np.float32)
    return h[..., 0] * 360 / 255, h[..., 1] / 255, h[..., 2] / 255


def find_tail(img, m, low_only=0.4):
    """Tail fur: start from bright orange / cream in the lower half, grow through fur-coloured pixels."""
    f = img.astype(int); R, G, B = f[..., 0], f[..., 1], f[..., 2]
    H = m.shape[0]
    seed = ((R > 205) & (G > 95) & (G < 175) & (B < 95)) | ((R > 215) & (G > 195) & (B > 165))
    seed = nd.binary_fill_holes(nd.binary_closing(seed & m, iterations=4)) & m
    lab, n = nd.label(seed); best, bs = 0, 0
    for i in range(1, n + 1):
        ys = np.where(lab == i)[0]
        if ys.mean() >= low_only * H and len(ys) > bs:
            best, bs = i, len(ys)
    if not best:
        return np.zeros_like(m)
    hh, s, v = hsv(img)
    fur = (((hh >= 8) & (hh <= 32) & (s > 0.55) & (v > 0.5)) | ((s < 0.4) & (v > 0.7))) & m
    grow = lab == best
    for _ in range(80):
        g2 = (nd.binary_dilation(grow) & fur) | grow
        if (g2 == grow).all():
            break
        grow = g2
    t = nd.binary_fill_holes(nd.binary_closing(grow, iterations=4)) & m
    return nd.binary_opening(t, iterations=2)


def to_grid(mask, s, gh):
    w = max(4, round(mask.shape[1] * s))
    return np.asarray(Image.fromarray(mask.astype(np.uint8) * 255).resize((w, gh), Image.BOX)) > 127


def carve(A, Bm, cap=DEPTH_CAP):
    """A[y, x] and Bm[y, z] outlines -> rounded solid occ[y, x, z]."""
    gh, X = A.shape; Z = Bm.shape[1]
    occ = np.zeros((gh, X, Z), bool)
    xx, zz = np.arange(X)[:, None] + 0.5, np.arange(Z)[None, :] + 0.5
    for y in range(gh):
        for a, b in runs(A[y]):
            for c, d in runs(Bm[y]):
                cx, rx = (a + b) / 2, (b - a) / 2
                cz, rz = (c + d) / 2, (d - c) / 2
                if rx < rz:
                    rz = min(rz, max(rx * cap, 2.0))
                occ[y] |= ((xx - cx) / (rx + 0.5)) ** 2 + ((zz - cz) / (rz + 0.5)) ** 2 <= 1
    return occ & A[:, :, None] & Bm[:, None, :]


def surface(occ):
    occ = np.pad(occ, 3)
    vol = nd.gaussian_filter(occ.astype(np.float32), SMOOTH)
    v, f, _, _ = marching_cubes(vol, 0.5)
    return (v - 3).astype(np.float32), f[:, ::-1].astype(np.int32)   # vertices as (y, x, z) grid squares


def vnormals(P, f):
    n = np.zeros_like(P)
    fn = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]])
    for k in range(3):
        np.add.at(n, f[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def smooth_normals(P, f, iters=25):
    n = vnormals(P, f); N = len(P)
    i = np.concatenate([f[:, 0], f[:, 1], f[:, 2]]); j = np.concatenate([f[:, 1], f[:, 2], f[:, 0]])
    A = sp.coo_matrix((np.ones(len(i), np.float32), (i, j)), shape=(N, N)).tocsr()
    A = A + A.T + sp.identity(N, dtype=np.float32, format="csr")
    for _ in range(iters):
        n = A @ n; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    return n.astype(np.float32)


def zbuf(u, v, depth, shape, k=2):
    H, W = shape; zb = np.full(H * W, -1e9, np.float32)
    for dx in range(k):
        for dy in range(k):
            ui = np.round(u + dx - (k - 1) / 2).astype(int); vi = np.round(v + dy - (k - 1) / 2).astype(int)
            ok = (ui >= 0) & (ui < W) & (vi >= 0) & (vi < H)
            np.maximum.at(zb, vi[ok] * W + ui[ok], depth[ok])
    # close pin-holes between splatted points, so hidden surfaces never peek through
    return nd.grey_dilation(zb.reshape(H, W), size=3)


def sample(img, u, v):
    H, W = img.shape[:2]
    return img[np.clip(np.round(v).astype(int), 0, H - 1), np.clip(np.round(u).astype(int), 0, W - 1)]


def build(name):
    t0 = time.time()
    (fi, fm), (si, sm), (bi, bm) = views(os.path.join(SRC, f"{name}-Turnaround.png"))
    H = fm.shape[0]; s = GRID_H / H
    # which way the side view faces, read from the boots: the toe sticks out past the ankle
    sole, ank = sm[int(.97 * H):int(.995 * H)].any(0), sm[int(.86 * H):int(.88 * H)].any(0)
    sc, ac = np.where(sole)[0], np.where(ank)[0]
    faces_left = (ac.min() - sc.min()) > (sc.max() - ac.max())
    if faces_left:   # flip it so the front is always to the right (+z)
        si, sm = si[:, ::-1].copy(), sm[:, ::-1].copy()
    side_sees = 1.0 if faces_left else -1.0   # the unflipped picture showed the +x side
    has_tail = name in TAILS
    if has_tail:
        tf = find_tail(fi, fm, 0.55); ts = find_tail(si, sm); tb = find_tail(bi, bm)
        body_f = fm & ~tf; body_s = nd.binary_fill_holes(sm & ~ts)
    else:
        body_f, body_s = fm, sm
    F = to_grid(body_f, s, GRID_H); S = to_grid(body_s, s, GRID_H)
    X, Z = F.shape[1], S.shape[1]
    parts = {"body": surface(carve(F, S))}
    if has_tail:
        # tail: side outline (y, z) x back outline turned into front coordinates (y, x)
        TB = to_grid(tb, s, GRID_H)[:, ::-1]
        pad = (X - TB.shape[1]); TBx = np.zeros((GRID_H, X), bool)
        if pad >= 0:
            TBx[:, pad // 2: pad // 2 + TB.shape[1]] = TB
        else:
            TBx = TB[:, -pad // 2: -pad // 2 + X]
        TS = to_grid(ts, s, GRID_H)
        parts["tail"] = surface(carve(TBx, TS, cap=3.0))
    dense = sum(len(f) for _, f in parts.values())
    print(f"{name}: dense sculpt {dense:,} triangles ({time.time() - t0:.0f}s)", flush=True)

    # ---- paint the dense points from the art ----
    cf, cb = fm.shape[1] / 2, bm.shape[1] / 2
    imgs = {"front": (bleed(fi, fm), nd.binary_dilation(fm, iterations=3)),
            "back": (bleed(bi, bm), nd.binary_dilation(bm, iterations=3)),
            "side": (bleed(si, sm), nd.binary_dilation(sm, iterations=3))}
    def maps(v):  # v = (y, x, z) grid squares -> per view (u, v, depth) in that picture's pixels
        y, x, z = v[:, 0] / s, (v[:, 1] - X / 2) / s, v[:, 2]
        return {"front": (cf + x, y, v[:, 2]), "back": (cb - x, y, -v[:, 2]),
                "side": (z / s, y, side_sees * v[:, 1]), "sideM": (z / s, y, -side_sees * v[:, 1])}
    DIRS = {"front": (0, 0, 1), "back": (0, 0, -1), "side": (side_sees, 0, 0), "sideM": (-side_sees, 0, 0)}
    PRIO = {"front": 1.0, "back": 1.0, "side": 1.0, "sideM": 0.9}
    allv = np.concatenate([v for v, _ in parts.values()])
    am = maps(allv)
    zbs = {k: zbuf(am[k][0], am[k][1], am[k][2], imgs["side" if k == "sideM" else k][0].shape[:2]) for k in DIRS}
    painted = {}
    for pn, (v, f) in parts.items():
        P = np.stack([v[:, 1], -v[:, 0], v[:, 2]], 1)          # world-ish (x, y up, z)
        nr = smooth_normals(P, f)
        mp = maps(v); acc = np.zeros((len(v), 3), np.float32); ws = np.zeros(len(v), np.float32)
        for k, d in DIRS.items():
            img, ok = imgs["side" if k == "sideM" else k]
            u, vv, dep = mp[k]
            vis = dep >= sample(zbs[k], u, vv) - 2.5
            w = np.clip(nr @ np.array(d, np.float32), 0, 1) ** WEXP * PRIO[k] * vis * sample(ok, u, vv)
            acc += sample(img, u, vv).astype(np.float32) * w[:, None]; ws += w
        good = ws > 0.02
        col = np.zeros((len(v), 3), np.float32); col[good] = acc[good] / ws[good][:, None]
        if (~good).any() and good.any():
            key = np.hstack([P, nr * 4])
            _, ix = cKDTree(key[good]).query(key[~good]); col[~good] = col[good][ix]
        painted[pn] = (P, f, nr, np.clip(col, 0, 255).astype(np.uint8), float(good.mean()))
        print(f"  {pn}: painted from the art {100 * good.mean():.1f}%", flush=True)

    # ---- thin to the game model and bake ----
    atlas = xatlas.Atlas(); low = {}
    for pn, (P, f, nr, col, _) in painted.items():
        tgt = GAME[pn]
        Pj = P + np.random.default_rng(5).normal(0, 0.02, P.shape).astype(np.float32)
        v2, f2 = fast_simplification.simplify(Pj, f, target_count=tgt, agg=7)
        m = trimesh.Trimesh(v2, f2, process=True); m.update_faces(m.nondegenerate_faces()); m.remove_unreferenced_vertices()
        low[pn] = (np.asarray(m.vertices, np.float32), np.asarray(m.faces, np.uint32))
        atlas.add_mesh(*low[pn])
    co = xatlas.ChartOptions(); co.max_iterations = 2
    po = xatlas.PackOptions(); po.resolution = ATLAS; po.padding = 3; po.bilinear = False
    atlas.generate(co, po)
    AW, AH = atlas.width, atlas.height
    img = np.zeros((AH, AW, 3), np.float32); filled = np.zeros((AH, AW), bool)
    meshes = []
    for i, pn in enumerate(painted):
        P, f, nr, col, _ = painted[pn]
        v2, _ = low[pn]; vm, ind, uv = atlas[i]
        Q = v2[vm]; Fq = ind.astype(np.int64); px = uv * np.array([AW, AH], np.float32)
        fn = np.cross(Q[Fq[:, 1]] - Q[Fq[:, 0]], Q[Fq[:, 2]] - Q[Fq[:, 0]])
        fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
        pts, tix, tex = [], [], []
        for ti, (a, b, c) in enumerate(Fq):
            A_, B_, C_ = px[a], px[b], px[c]
            x0 = max(int(np.floor(min(A_[0], B_[0], C_[0]) - 1)), 0); x1 = min(int(np.ceil(max(A_[0], B_[0], C_[0]) + 1)), AW - 1)
            y0 = max(int(np.floor(min(A_[1], B_[1], C_[1]) - 1)), 0); y1 = min(int(np.ceil(max(A_[1], B_[1], C_[1]) + 1)), AH - 1)
            xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
            den = (B_[1] - C_[1]) * (A_[0] - C_[0]) + (C_[0] - B_[0]) * (A_[1] - C_[1])
            if abs(den) < 1e-9:
                continue
            l0 = ((B_[1] - C_[1]) * (xs - C_[0]) + (C_[0] - B_[0]) * (ys - C_[1])) / den
            l1 = ((C_[1] - A_[1]) * (xs - C_[0]) + (A_[0] - C_[0]) * (ys - C_[1])) / den; l2 = 1 - l0 - l1
            e = -.6 / max(1., np.sqrt(abs(den)))
            mm = (l0 >= e) & (l1 >= e) & (l2 >= e)
            if not mm.any():
                continue
            w = np.clip(np.stack([l0[mm], l1[mm], l2[mm]], 1), 0, 1); w /= w.sum(1, keepdims=True)
            pts.append(w @ np.stack([Q[a], Q[b], Q[c]])); tix.append(np.full(mm.sum(), ti))
            tex.append(np.stack([ys[mm], xs[mm]], 1).astype(int))
        pts = np.concatenate(pts); tix = np.concatenate(tix); tex = np.concatenate(tex)
        dist, ix = cKDTree(P).query(pts, k=6)
        score = dist - 1.5 * np.einsum("kij,kj->ki", nr[ix], fn[tix])
        best = ix[np.arange(len(ix)), np.argmin(score, 1)]
        img[tex[:, 0], tex[:, 1]] = col[best]; filled[tex[:, 0], tex[:, 1]] = True
        # world units: 1.0 tall, feet at y = 0, centred in x and z
        W_ = (Q - np.array([X / 2, -GRID_H, Z / 2], np.float32)) / GRID_H
        meshes.append((pn, W_, uv, Fq))
    for _ in range(6):   # fill the gutters between charts
        acc = np.zeros_like(img); cnt = np.zeros(filled.shape, np.float32)
        for dy, dx in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
            acc += np.roll(np.roll(img, dy, 0), dx, 1) * np.roll(np.roll(filled, dy, 0), dx, 1)[..., None]
            cnt += np.roll(np.roll(filled, dy, 0), dx, 1)
        new = ~filled & (cnt > 0); img[new] = acc[new] / cnt[new][:, None]; filled |= new
    tex_img = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
    mat = trimesh.visual.material.PBRMaterial(baseColorTexture=tex_img, metallicFactor=0.0, roughnessFactor=0.85)
    scene = trimesh.Scene()
    for pn, W_, uv, Fq in meshes:
        m = trimesh.Trimesh(W_, Fq, process=False)
        m.visual = trimesh.visual.TextureVisuals(uv=np.stack([uv[:, 0], 1 - uv[:, 1]], 1), material=mat)
        scene.add_geometry(m, node_name=pn, geom_name=pn)
    game = sum(len(Fq) for _, _, _, Fq in meshes)
    return scene, dense, game, {pn: p[4] for pn, p in painted.items()}


def main():
    names = sys.argv[1:] or sorted(f.split("-Turnaround")[0] for f in os.listdir(SRC) if f.endswith("-Turnaround.png"))
    os.makedirs(OUT, exist_ok=True)
    mp = os.path.join(OUT, "manifest.json")
    manifest = {m["file"]: m for m in (json.load(open(mp)) if os.path.exists(mp) else [])}
    for n in names:
        scene, dense, game, cov = build(n)
        out = os.path.join(OUT, n + ".glb"); scene.export(out)
        e = {"group": "characters", "name": n.replace("-", " "), "file": f"{n}.glb", "triangles": game,
             "dense": dense, "kb": round(os.path.getsize(out) / 1024)}
        manifest[e["file"]] = e
        print(f"  game model {game:,} triangles, {e['kb']} KB", flush=True)
        json.dump(sorted(manifest.values(), key=lambda m: m["file"]), open(mp, "w"), indent=1)


if __name__ == "__main__":
    main()
