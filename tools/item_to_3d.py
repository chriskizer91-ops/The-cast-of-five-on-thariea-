"""Turn every item picture into a small 3D model (GLB).

How it works, in plain words:
1. Read the picture's see-through edge to find the item's shape.
2. Lay a grid over the shape. Each grid square gets a height from how far
   it sits from the edge, so thin things (blades, needles) stay thin and
   wide things (hats, bowls) puff up round.
3. Build a front and a back from those heights and paint both with the
   picture. The edge is cut to the picture's own outline.

Run:  python3 tools/item_to_3d.py
Reads assets/2d/<group>/*.png, writes assets/3d/items/<group>/*.glb
and assets/3d/items/manifest.json.
"""
import json, os, io, sys
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt
from skimage.measure import find_contours, approximate_polygon
import trimesh

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "2d")
OUT = os.path.join(ROOT, "assets", "3d", "items")
NAMES = {"Wayfinders": "Wayfinder's", "Bellmakers": "Bellmaker's", "Fates": "Fate's",
         "Tailors": "Tailor's", "Hunters": "Hunter's", "Jesters": "Jester's",
         "Travelers": "Traveler's", "Pips": "Pip's", "Shipwrights": "Shipwright's"}
GROUPS = ["weapons", "reweaving", "wearable-gear", "consumables", "key-items"]

GRID = 44          # grid squares across the item's longest side
PUFF = 0.027       # how much the middle swells (world units per sqrt(squares))
RIM = 0.012       # thickness kept at the very edge (so the side can be painted)
MAX_PUFF = 0.11    # cap so big round things don't turn into balls
WALL_RES = 200     # outline detail for the side walls (pixels across)
TEX = 512          # texture size in pixels (longest side)


def surface(H, gx, gy):
    """Height of the front surface at a grid position (smooth blend of the four corners)."""
    gh, gw = H.shape[0] - 1, H.shape[1] - 1
    gx, gy = np.clip(gx, 0, gw), np.clip(gy, 0, gh)
    i, j = min(int(gx), gw - 1), min(int(gy), gh - 1)
    fx, fy = gx - i, gy - j
    return max(RIM, (H[j, i] * (1 - fx) * (1 - fy) + H[j, i + 1] * fx * (1 - fy)
                     + H[j + 1, i] * (1 - fx) * fy + H[j + 1, i + 1] * fx * fy))


def build(path):
    im = Image.open(path).convert("RGBA")
    a = np.asarray(im)[:, :, 3]
    ys, xs = np.nonzero(a > 8)
    pad = 6
    x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad, im.width)
    y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad, im.height)
    im = im.crop((x0, y0, x1, y1))
    w, h = im.size
    s = TEX / max(w, h)
    tex = im.resize((max(8, round(w * s)), max(8, round(h * s))), Image.LANCZOS)
    # 256-colour texture keeps files small; the faceted art survives it well
    tex = tex.quantize(256, method=Image.FASTOCTREE)

    # grid over the cropped picture
    cell = max(w, h) / GRID
    gw, gh = int(np.ceil(w / cell)), int(np.ceil(h / cell))
    alpha = np.asarray(im)[:, :, 3].astype(np.float32) / 255
    big = np.zeros((gh * int(np.ceil(cell)) + 2, gw * int(np.ceil(cell)) + 2), np.float32)
    mask = np.zeros((gh, gw), bool)
    for j in range(gh):
        for i in range(gw):
            blk = alpha[int(j * cell):int((j + 1) * cell), int(i * cell):int((i + 1) * cell)]
            mask[j, i] = blk.size > 0 and blk.max() > 0.3
    dt = distance_transform_edt(np.pad(mask, 1))[1:-1, 1:-1]
    hc = np.minimum(PUFF * np.sqrt(dt), MAX_PUFF)

    # heights at grid corners; the rim keeps a little thickness so a side wall can close it
    H = np.zeros((gh + 1, gw + 1))
    used = np.zeros((gh + 1, gw + 1), bool)
    for j in range(gh + 1):
        for i in range(gw + 1):
            vals = [hc[jj, ii] for jj in (j - 1, j) for ii in (i - 1, i)
                    if 0 <= jj < gh and 0 <= ii < gw and mask[jj, ii]]
            if vals:
                used[j, i] = True
                H[j, i] = max(RIM, float(np.mean(vals)))
    size = max(w, h)
    verts, uvs, faces = [], [], []
    for side in (1, -1):
        idx = -np.ones((gh + 1, gw + 1), int)
        for j in range(gh + 1):
            for i in range(gw + 1):
                if not used[j, i]:
                    continue
                px, py = min(i * cell, w), min(j * cell, h)
                idx[j, i] = len(verts)
                verts.append([(px - w / 2) / size, (h / 2 - py) / size, side * H[j, i]])
                uvs.append([px / w, 1 - py / h])
        for j in range(gh):
            for i in range(gw):
                if not mask[j, i]:
                    continue
                a_, b_, c_, d_ = idx[j, i], idx[j, i + 1], idx[j + 1, i + 1], idx[j + 1, i]
                # split along the shorter diagonal for a cleaner faceted look
                if side == 1:
                    faces += [[a_, d_, b_], [b_, d_, c_]]
                else:
                    faces += [[a_, b_, d_], [b_, c_, d_]]

    # side walls: follow the picture's own outline (and the inside of any holes)
    small = np.asarray(im.resize((max(8, round(w * WALL_RES / size)), max(8, round(h * WALL_RES / size))), Image.LANCZOS))[:, :, 3] / 255
    k = w / small.shape[1]
    gy, gx = np.gradient(small)
    for c in find_contours(np.pad(small, 1), 0.5):
        c = approximate_polygon(c - 1, tolerance=0.6)
        if len(c) < 4:
            continue
        ring = []
        for (cy, cx) in c[:-1]:
            # step a little inward to pick up the edge colour for the wall
            iy, ix = int(np.clip(round(cy), 0, small.shape[0] - 1)), int(np.clip(round(cx), 0, small.shape[1] - 1))
            g = np.array([gy[iy, ix], gx[iy, ix]]); n = np.linalg.norm(g)
            iny, inx = (cy, cx) + (g / n * 2.0 if n > 1e-6 else 0)
            px, py = (cx + 0.5) * k, (cy + 0.5) * k
            z = surface(H, px / cell, py / cell) * 1.04
            u, v = np.clip((inx + 0.5) * k / w, 0, 1), np.clip(1 - (iny + 0.5) * k / h, 0, 1)
            ring.append(((px - w / 2) / size, (h / 2 - py) / size, z, u, v))
        base = len(verts)
        for (x, y, z, u, v) in ring:
            verts += [[x, y, z], [x, y, -z]]
            uvs += [[u, v], [u, v]]
        n = len(ring)
        for t in range(n):
            a_, b_ = base + 2 * t, base + 2 * ((t + 1) % n)
            faces += [[a_, a_ + 1, b_], [b_, a_ + 1, b_ + 1], [a_, b_, a_ + 1], [b_, b_ + 1, a_ + 1]]

    mesh = trimesh.Trimesh(np.array(verts), np.array(faces), process=False)
    mat = trimesh.visual.material.PBRMaterial(
        baseColorTexture=tex, alphaMode="MASK", alphaCutoff=0.5,
        metallicFactor=0.0, roughnessFactor=0.85, doubleSided=False)
    mesh.visual = trimesh.visual.TextureVisuals(uv=np.array(uvs), material=mat)
    return mesh, float(2 * H.max())


def main():
    manifest = []
    for g in GROUPS:
        os.makedirs(os.path.join(OUT, g), exist_ok=True)
        for f in sorted(os.listdir(os.path.join(SRC, g))):
            if not f.lower().endswith(".png"):
                continue
            mesh, thick = build(os.path.join(SRC, g, f))
            name = f[:-4]
            out = os.path.join(OUT, g, name + ".glb")
            mesh.export(out)
            entry = {"group": g, "name": " ".join(NAMES.get(t, t) for t in name.split("-")).replace("Cure all", "Cure-all").replace("Wide Brim", "Wide-Brim"),
                     "file": f"{g}/{name}.glb", "triangles": int(len(mesh.faces)),
                     "kb": round(os.path.getsize(out) / 1024), "thickness": round(thick, 3)}
            manifest.append(entry)
            print(f'{entry["file"]:48s} {entry["triangles"]:6d} tris {entry["kb"]:5d} KB')
    with open(os.path.join(OUT, "manifest.json"), "w") as fh:
        json.dump(manifest, fh, indent=1)
    tris = sum(m["triangles"] for m in manifest)
    kb = sum(m["kb"] for m in manifest)
    print(f"{len(manifest)} models, {tris} triangles, {kb/1024:.1f} MB")


if __name__ == "__main__":
    main()
