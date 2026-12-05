"""The prop kit's shape tools: faceted shapes, each facet painted one flat tone read off Chris's paintings.

A prop is a list of flat polygons (facets). Each facet gets one colour: its material's three painted tones (dark, middle,
light, from tools/props/palette.json) picked by how much the facet faces the light, stepped like cel paint, with a
little hand-painted wobble. The colour is stored on the facet's corners (COLOR_0), so the model needs no texture.

Units are metres. y is up, the prop's front faces +z, and the origin is the middle of its base, on the floor.
"""
import json, os, struct
import numpy as np
from scipy.spatial import ConvexHull

HERE = os.path.dirname(os.path.abspath(__file__))
PAL = {k: v for k, v in json.load(open(os.path.join(HERE, 'palette.json'))).items() if not k.startswith('_') and k != 'sources'}
KEY = np.array([-0.5, 0.78, 0.62]); KEY /= np.linalg.norm(KEY)          # the painted light: high, from the front left


def norm(v):
    v = np.asarray(v, float); n = np.linalg.norm(v); return v / n if n > 1e-12 else v


# --- transforms (4 x 4) ---
def T(x=0, y=0, z=0):
    m = np.eye(4); m[:3, 3] = [x, y, z]; return m


def R(axis, a):
    c, s = np.cos(a), np.sin(a); m = np.eye(4)
    i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[axis]
    m[i, i] = c; m[i, j] = -s; m[j, i] = s; m[j, j] = c
    return m


def S(x, y=None, z=None):
    m = np.eye(4); m[0, 0] = x; m[1, 1] = x if y is None else y; m[2, 2] = x if z is None else z; return m


def ap(X, p):
    p = np.atleast_2d(np.asarray(p, float)); return p @ X[:3, :3].T + X[:3, 3]


def srgb2lin(c):
    c = np.asarray(c, float) / 255.
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


class Prop:
    def __init__(self, name, seed=1):
        self.name = name; self.P = []; self.C = []; self.I = []; self.nodes = {}
        self.rng = np.random.default_rng(seed)

    # --- colour: one flat tone per facet ---
    def tone(self, mat, n, t_add=0.0, emit=None, jit=0.045):
        pal = PAL[mat]; lo, mid, hi = (np.array(pal[k], float) for k in ('lo', 'mid', 'hi'))
        j = self.rng.normal(0, jit)
        if emit is not None:                               # a glowing thing (glass, paper): not lit, only its own tone
            t = emit + t_add + j
        else:
            lam = max(0.0, float(n @ KEY)); up = max(0.0, n[1]); down = max(0.0, -n[1])
            t = 0.10 + 0.72 * lam + 0.14 * up - 0.12 * down + t_add + j
            t = np.round(t * 6) / 6                        # stepped, like cel paint
        t = float(np.clip(t, 0, 1))
        return lo + (mid - lo) * t * 2 if t < 0.5 else mid + (hi - mid) * (t - 0.5) * 2

    # --- one flat facet: a convex polygon; out is a point inside the part (or None if the order is already outward) ---
    def poly(self, pts, mat, out=None, t=0.0, emit=None, col=None):
        pts = np.asarray(pts, float)
        n = np.zeros(3)
        for i in range(len(pts)):                          # Newell's normal
            a, b = pts[i], pts[(i + 1) % len(pts)]
            n += [(a[1] - b[1]) * (a[2] + b[2]), (a[2] - b[2]) * (a[0] + b[0]), (a[0] - b[0]) * (a[1] + b[1])]
        if np.linalg.norm(n) < 1e-12: return
        n = norm(n)
        if out is not None and (pts.mean(0) - np.asarray(out, float)) @ n < 0:
            pts = pts[::-1]; n = -n
        c = col if col is not None else self.tone(mat, n, t, emit)
        b = len(self.P)
        self.P.extend(pts.tolist()); self.C.extend([c] * len(pts))
        for i in range(1, len(pts) - 1): self.I += [b, b + i, b + i + 1]

    def node(self, name, at): self.nodes[name] = [float(v) for v in at]

    # --- shapes ---
    def box(self, size, X=np.eye(4), mat='wood', t=0.0, skip=(), emit=None):
        hx, hy, hz = np.asarray(size, float) / 2
        c = [[x, y, z] for x in (-hx, hx) for y in (-hy, hy) for z in (-hz, hz)]
        c = ap(X, c); ctr = ap(X, [0, 0, 0])[0]
        faces = {'-x': [0, 1, 3, 2], '+x': [4, 6, 7, 5], '-y': [0, 4, 5, 1], '+y': [2, 3, 7, 6], '-z': [0, 2, 6, 4], '+z': [1, 5, 7, 3]}
        for k, f in faces.items():
            if k not in skip: self.poly(c[f], mat, ctr, t, emit)

    def hull(self, pts, X=np.eye(4), mat='wood', t=0.0, emit=None, matfn=None):
        pts = ap(X, pts); h = ConvexHull(pts); groups = {}
        for s, eq in zip(h.simplices, h.equations):
            key = tuple(np.round(eq, 4)); groups.setdefault(key, set()).update(s.tolist())
        for key, vs in groups.items():
            n = np.array(key[:3]); v = pts[list(vs)]; c = v.mean(0)
            a = norm(np.cross(n, [0.3, 0.9, 0.1] if abs(n[1]) < 0.9 else [1, 0, 0])); b = np.cross(n, a)
            o = np.argsort(np.arctan2((v - c) @ b, (v - c) @ a)); v = v[o]
            if np.cross(v[1] - v[0], v[2] - v[0]) @ n < 0: v = v[::-1]
            m = matfn(n, c) if matfn else mat
            self.poly(v, m, None, t, emit)

    def cbox(self, size, bevel, X=np.eye(4), mat='wood', t=0.0):
        """a box with its edges planed off (chamfered): reads as cut timber or dressed stone"""
        hx, hy, hz = np.asarray(size, float) / 2; b = bevel; p = []
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    p += [[sx * (hx - b), sy * hy, sz * hz], [sx * hx, sy * (hy - b), sz * hz], [sx * hx, sy * hy, sz * (hz - b)]]
        self.hull(p, X, mat, t)

    def lathe(self, prof, n, X=np.eye(4), mat='wood', t=0.0, angles=None, rscale=None, tfn=None, cap=(False, True), phase=0.0, emit=None, matfn=None):
        """turned shape round the y axis. prof: [(radius, y), ...] bottom to top. angles: the column edges (radians);
        rscale(j): a radius factor per column; tfn(i, j): tone offset for the facet in row i, column j"""
        A = np.asarray(angles) if angles is not None else phase + np.arange(n + 1) * 2 * np.pi / n
        nc = len(A) - 1
        for i in range(len(prof) - 1):
            (r0, y0), (r1, y1) = prof[i], prof[i + 1]
            for j in range(nc):
                k = rscale(j) if rscale else 1.0
                a0, a1 = A[j], A[j + 1]
                q = [[r0 * k * np.sin(a0), y0, r0 * k * np.cos(a0)], [r0 * k * np.sin(a1), y0, r0 * k * np.cos(a1)],
                     [r1 * k * np.sin(a1), y1, r1 * k * np.cos(a1)], [r1 * k * np.sin(a0), y1, r1 * k * np.cos(a0)]]
                if r0 < 1e-6: q = q[1:]
                elif r1 < 1e-6: q = q[:3]
                q = ap(X, q); ctr = ap(X, [0, (y0 + y1) / 2, 0])[0]
                m = matfn(i, j) if matfn else mat
                self.poly(q, m, ctr, t + (tfn(i, j) if tfn else 0), emit)
        for end, (r, y) in ((0, prof[0]), (1, prof[-1])):
            if cap[end] and r > 1e-6:
                ring = ap(X, [[r * np.sin(a), y, r * np.cos(a)] for a in A[:-1]])
                inside = ap(X, [0, y + (-1 if end else 1) * 0.5, 0])[0]
                self.poly(ring, mat, inside, t, emit)

    def tube(self, path, r, sides=6, X=np.eye(4), mat='rope', t=0.0, strands=3, caps=True):
        """a rope: a six-sided tube along a path, painted with the twisted strands as diagonal stripes"""
        P = ap(X, path); N = len(P)
        tang = [norm(P[min(i + 1, N - 1)] - P[max(i - 1, 0)]) for i in range(N)]
        u = norm(np.cross(tang[0], [0, 1, 0] if abs(tang[0][1]) < 0.9 else [1, 0, 0])); rings = []
        for i in range(N):
            if i: u = norm(u - (u @ tang[i]) * tang[i])
            v = np.cross(tang[i], u)
            rings.append([P[i] + r * (np.cos(a) * u + np.sin(a) * v) for a in np.arange(sides) * 2 * np.pi / sides])
        for i in range(N - 1):
            for j in range(sides):
                q = [rings[i][j], rings[i][(j + 1) % sides], rings[i + 1][(j + 1) % sides], rings[i + 1][j]]
                tt = t + ((0.14, 0.02, -0.1)[(j + i // 2) % strands] if strands else 0.0)
                self.poly(q, mat, (P[i] + P[i + 1]) / 2, tt)
        if caps:
            self.poly(rings[0], mat, P[1], t - 0.1); self.poly(rings[-1], mat, P[-2], t - 0.1)

    def stud(self, at, n, s=0.012, mat='iron', t=0.15):
        """a rivet or nail head: a low four-sided point on a surface"""
        at = np.asarray(at, float); n = norm(n)
        a = norm(np.cross(n, [0, 1, 0] if abs(n[1]) < 0.9 else [1, 0, 0])); b = np.cross(n, a)
        c = [at + s * (a + b) * 0.7, at + s * (a - b) * 0.7, at - s * (a + b) * 0.7, at - s * (a - b) * 0.7]
        tip = at + n * s * 0.6
        for k in range(4): self.poly([c[k], c[(k + 1) % 4], tip], mat, at - n, t)

    def prism(self, pts2, depth, X=np.eye(4), mat='gold', t=0.0):
        """a flat shape (x, y points, in order) given thickness along z; the outline is split into fans from its middle,
        so it may be a star"""
        p = np.asarray(pts2, float); c = p.mean(0); n = len(p)
        f = ap(X, [[x, y, depth / 2] for x, y in p]); b = ap(X, [[x, y, -depth / 2] for x, y in p])
        cf = ap(X, [[c[0], c[1], depth / 2]])[0]; cb = ap(X, [[c[0], c[1], -depth / 2]])[0]; mid = (cf + cb) / 2
        for i in range(n):
            j = (i + 1) % n
            self.poly([cf, f[i], f[j]], mat, mid, t); self.poly([cb, b[j], b[i]], mat, mid, t - 0.2)
            self.poly([f[i], b[i], b[j], f[j]], mat, mid, t - 0.1)

    # --- output ---
    @property
    def tris(self): return len(self.I) // 3

    def size(self):
        P = np.array(self.P); return (P.max(0) - P.min(0)).round(3).tolist(), P.min(0).round(3).tolist(), P.max(0).round(3).tolist()

    def glb(self, path, extras=None):
        P = np.array(self.P, np.float32); Cl = srgb2lin(np.array(self.C))
        C16 = np.concatenate([np.round(np.clip(Cl, 0, 1) * 65535), np.full((len(P), 1), 65535)], 1).astype(np.uint16)
        I = np.array(self.I, np.uint16 if len(P) < 65536 else np.uint32)
        blobs, views, off = [], [], 0
        for arr, tgt in ((P, 34962), (C16, 34962), (I, 34963)):
            b = arr.tobytes(); pad = (-len(b)) % 4
            views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(b), 'target': tgt}); blobs.append(b + b'\0' * pad); off += len(b) + pad
        acc = [{'bufferView': 0, 'componentType': 5126, 'count': len(P), 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()},
               {'bufferView': 1, 'componentType': 5123, 'normalized': True, 'count': len(P), 'type': 'VEC4'},
               {'bufferView': 2, 'componentType': 5123 if I.dtype == np.uint16 else 5125, 'count': len(I), 'type': 'SCALAR'}]
        nodes = [{'name': self.name, 'mesh': 0, 'children': []}]
        for k, v in self.nodes.items():
            nodes[0]['children'].append(len(nodes)); nodes.append({'name': k, 'translation': v})
        if not nodes[0]['children']: del nodes[0]['children']
        js = {'asset': {'version': '2.0', 'generator': 'tools/props (faceted, one painted tone per facet)'},
              'extensionsUsed': ['KHR_materials_unlit'], 'scene': 0, 'scenes': [{'name': self.name, 'nodes': [0], 'extras': extras or {}}],
              'nodes': nodes, 'meshes': [{'name': self.name, 'primitives': [{'attributes': {'POSITION': 0, 'COLOR_0': 1}, 'indices': 2, 'material': 0}]}],
              'materials': [{'name': 'painted', 'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': 1},
                             'extensions': {'KHR_materials_unlit': {}}}],
              'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': off}]}
        j = json.dumps(js, separators=(',', ':')).encode(); j += b' ' * ((-len(j)) % 4)
        bin_ = b''.join(blobs)
        out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(bin_)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(bin_), 0x004E4942) + bin_
        open(path, 'wb').write(out)
        return len(out)
