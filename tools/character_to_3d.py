"""Turn a character turnaround sheet (front, side, back) into a 3D statue (GLB).

How it works, in plain words:
1. Cut the grey background away and split the sheet into its three views.
2. Like cutting a beam with a jigsaw from two templates: the front outline
   and the side outline are each pushed straight through a block, and only
   what is inside both stays.
3. Smooth the block, turn it into a surface, and thin it to a game-sized
   number of triangles.
4. Paint every little face from whichever picture looks straight at it:
   the front, the side, or the back.

Run:  python3 tools/character_to_3d.py Pip [Io ...]   (no names = all)
Reads assets/2d/turnarounds/<Name>-Turnaround.png,
writes assets/3d/characters/<Name>.glb and manifest.json.
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from skimage.measure import marching_cubes
import fast_simplification
import trimesh

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "2d", "turnarounds")
OUT = os.path.join(ROOT, "assets", "3d", "characters")

GRID_H = 220        # carving block: squares from feet to top of head
SMOOTH = 1.1        # how much the carved block is rounded off
FACES = 14000       # triangles kept after thinning
TEX_H = 1024        # painting height per view, in pixels
DEPTH_CAP = 1.6     # a thin part is at most this many times as deep as it is wide
BG_DIST = 28        # how different from the grey a pixel must be to count as character


def views(path):
    im = np.asarray(Image.open(path).convert("RGB"))
    f = im.astype(float)
    c = np.concatenate([f[:20, :20], f[:20, -20:], f[-20:, :20], f[-20:, -20:]]).reshape(-1, 3).mean(0)
    m = np.linalg.norm(f - c, axis=2) > BG_DIST
    m = nd.binary_fill_holes(nd.binary_opening(m, iterations=1))
    lab, n = nd.label(m)
    sizes = nd.sum(m, lab, range(1, n + 1))
    keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s > 0.02 * m.sum()])
    cols = keep.any(0)
    runs, start = [], None
    for x, on in enumerate(list(cols) + [False]):
        if on and start is None:
            start = x
        if not on and start is not None:
            if x - start > 20:
                runs.append((start, x))
            start = None
    assert len(runs) == 3, f"expected 3 views, found {len(runs)}"
    ys = np.where(keep.any(1))[0]
    y0, y1 = ys.min(), ys.max() + 1
    out = []
    for a, b in runs:
        out.append((im[y0:y1, a:b].copy(), keep[y0:y1, a:b].copy()))
    return out  # front, side, back


def runs(row):
    """Start and end of each filled stretch in one row of a mask."""
    d = np.diff(np.concatenate([[0], row.astype(np.int8), [0]]))
    return list(zip(np.where(d == 1)[0], np.where(d == -1)[0]))


def bleed(img, mask):
    """Paint the background with the nearest character colour so edges never pick up grey."""
    _, (iy, ix) = nd.distance_transform_edt(~mask, return_indices=True)
    return img[iy, ix]


def build(name):
    (fi, fm), (si, sm), (bi, bm) = views(os.path.join(SRC, f"{name}-Turnaround.png"))
    H = fm.shape[0]
    s = GRID_H / H
    def grid(mask):
        w = max(4, round(mask.shape[1] * s))
        return np.asarray(Image.fromarray(mask.astype(np.uint8) * 255).resize((w, GRID_H), Image.BOX)) > 127
    F, S = grid(fm), grid(sm)                      # F[y, x], S[y, z] (y down, z = toward the front)
    X, Z = F.shape[1], S.shape[1]
    # what both templates keep, with every slice rounded into ovals so there are no box corners
    occ = np.zeros((GRID_H, X, Z), bool)
    xx, zz = np.arange(X)[:, None] + 0.5, np.arange(Z)[None, :] + 0.5
    for yy in range(GRID_H):
        for a, b in runs(F[yy]):
            for c, d in runs(S[yy]):
                cx, rx = (a + b) / 2, (b - a) / 2
                cz, rz = (c + d) / 2, (d - c) / 2
                rz = min(rz, max(rx * DEPTH_CAP, 2.0)) if rx < rz else rz   # thin parts (arms) stay round
                occ[yy] |= ((xx - cx) / (rx + 0.5)) ** 2 + ((zz - cz) / (rz + 0.5)) ** 2 <= 1
    occ &= F[:, :, None] & S[:, None, :]
    occ = np.pad(occ, 3)
    vol = nd.gaussian_filter(occ.astype(np.float32), SMOOTH)
    v, f, _, _ = marching_cubes(vol, 0.5)
    v -= 3
    v, f = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int32), 1 - FACES / len(f))
    y, x, z = v[:, 0], v[:, 1], v[:, 2]

    # the painting: front | side | back, each TEX_H tall
    imgs = [bleed(fi, fm), bleed(si, sm), bleed(bi, bm)]
    imgs = [Image.fromarray(i).resize((round(i.shape[1] * TEX_H / i.shape[0]), TEX_H), Image.LANCZOS) for i in imgs]
    W = sum(i.width for i in imgs)
    atlas = Image.new("RGB", (W, TEX_H))
    offs, o = [], 0
    for i in imgs:
        atlas.paste(i, (o, 0)); offs.append(o); o += i.width

    # world positions: 1.0 tall, centred, front facing +z
    P = np.stack([(x - X / 2) / GRID_H, (GRID_H / 2 - y) / GRID_H, (z - Z / 2) / GRID_H], 1)
    tri = P[f]
    nrm = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-9
    # marching cubes winding check: normals should point away from the centre
    if np.mean(np.sum(nrm * (tri.mean(1) - P.mean(0)), 1)) < 0:
        f = f[:, ::-1]; tri = P[f]; nrm = -nrm
    pick = np.argmax(np.stack([nrm[:, 2], np.abs(nrm[:, 0]) * 1.05, -nrm[:, 2]], 1), 1)  # 0 front, 1 side, 2 back

    verts, uvs = tri.reshape(-1, 3), []
    vy, vx, vz = y[f].reshape(-1), x[f].reshape(-1), z[f].reshape(-1)
    which = np.repeat(pick, 3)
    vv = 1 - np.clip(vy / GRID_H, 0, 1)
    u = np.where(which == 0, vx / X, np.where(which == 1, vz / Z, 1 - vx / X))
    u = np.clip(u, 0, 1)
    widths = np.array([i.width for i in imgs]); offs = np.array(offs)
    ua = (offs[which] + u * widths[which]) / W
    uvs = np.stack([ua, vv], 1)
    faces = np.arange(len(verts)).reshape(-1, 3)

    mesh = trimesh.Trimesh(verts, faces, process=False)
    mat = trimesh.visual.material.PBRMaterial(baseColorTexture=atlas, metallicFactor=0.0, roughnessFactor=0.85)
    mesh.visual = trimesh.visual.TextureVisuals(uv=uvs, material=mat)
    return mesh


def main():
    names = sys.argv[1:] or sorted(f.split("-Turnaround")[0] for f in os.listdir(SRC) if f.endswith("-Turnaround.png"))
    os.makedirs(OUT, exist_ok=True)
    mp = os.path.join(OUT, "manifest.json")
    manifest = {m["file"]: m for m in (json.load(open(mp)) if os.path.exists(mp) else [])}
    for n in names:
        mesh = build(n)
        out = os.path.join(OUT, n + ".glb")
        mesh.export(out)
        e = {"group": "characters", "name": n.replace("-", " "), "file": f"{n}.glb",
             "triangles": int(len(mesh.faces)), "kb": round(os.path.getsize(out) / 1024)}
        manifest[e["file"]] = e
        print(f'{n:16s} {e["triangles"]:6d} tris {e["kb"]:5d} KB')
    json.dump(sorted(manifest.values(), key=lambda m: m["file"]), open(mp, "w"), indent=1)


if __name__ == "__main__":
    main()
