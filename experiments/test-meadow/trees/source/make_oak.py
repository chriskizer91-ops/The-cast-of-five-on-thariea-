"""The leafy tree (Coven's oak), both looks. python3 -I make_oak.py  (about 2 minutes; one Chrome at a time)
Writes /home/claude/work/trees/out/oak.json (the game models and their pictures) and oak-numbers.json.
The sculpt is never saved; only its triangle count is kept."""
import sys, os, json, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from tree_kit import *
from params import OAK
import bake as BK

OUT = '/home/claude/work/trees/out/'
t0 = time.time(); log = lambda *a: print('[%5.1fs]' % (time.time() - t0), *a, flush=True)
P = OAK
branches, tips = grow(P, P['seed'])
H = tree_height(branches, tips)
allp = np.vstack([b.pts for b in branches]); Wr = np.abs(allp[:, [0, 2]]).max() + P['clump']
log('skeleton', len(branches), 'branches', len(tips), 'tips, height %.1f m, reach %.1f m' % (H, Wr))


def sway_fn(V):
    """how far a point moves in the wind: nothing at the foot, more up the trunk, most at the outer twigs"""
    y = np.clip(V[:, 1] / H, 0, 1); r = np.clip(np.hypot(V[:, 0], V[:, 2]) / Wr, 0, 1)
    return np.stack([0.75 * y ** 1.8 + 0.35 * r ** 1.5, np.zeros(len(V))], 1)


def leafy(V):
    s = sway_fn(V); s[:, 1] = 1; return s


# ------------------------------------------------------------------ colours from Coven's pictures
LEAF = palette_from('shared_bough_oak', 'leaf')
BARK_IMG = np.asarray(Image.open(COVEN_TEX + 'shared_bark_oak.webp').convert('RGB').resize((512, 512), Image.LANCZOS)).astype(np.float32) / 255
BARK_MEAN = BARK_IMG.reshape(-1, 3).mean(0)
bh = bark_height('shared_bark_oak')
log('leaf colours from the painted oak bough:', len(LEAF))


def leaf_col(q, R):
    q = np.clip(q + R.normal(size=len(q)) * 0.08, 0, 1)
    return LEAF[(q * (len(LEAF) - 1)).astype(int)]


# ------------------------------------------------------------------ one leaf clump, sculpted leaf by leaf
def leaves_mesh(base, axis, nrm, L, cols):
    """N oak leaves: base points, axis (along the midrib), normals, lengths, colours -> mesh (10 triangles a leaf)"""
    n = len(base); t = np.array([0, 0.18, 0.38, 0.58, 0.78, 1.0])
    w = 0.32 * np.sin(np.pi * t) ** 0.7 * (0.72 + 0.28 * np.abs(np.cos(3.2 * np.pi * t)))  # lobed edge
    side = norm(np.cross(axis, nrm))
    pts = []
    for k, (tt, ww) in enumerate(zip(t, w)):
        curl = -0.12 * tt * tt
        for sg in (-1, 1):
            pts.append(base + axis * (L * tt)[:, None] + side * (L * ww * sg)[:, None] + nrm * (L * (curl + 0.06 * abs(sg) * ww))[:, None])
    V = np.stack(pts, 1).reshape(-1, 3)
    F = []
    for k in range(len(t) - 1):
        a, b, c, d = 2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 3
        F += [[a, c, b], [b, c, d]]
    F = (np.array(F)[None] + (np.arange(n) * 12)[:, None, None]).reshape(-1, 3)
    C = np.repeat(cols, 12, 0)
    return dict(V=V, F=F, C=C)


def clump_sculpt(seed, Rc=1.0, shoots=230):
    R = np.random.default_rng(seed)
    d = norm(R.normal(size=(shoots, 3)) * np.array([1, 0.75, 1]))
    d[:, 1] = np.where(d[:, 1] < -0.55, -0.55 + (d[:, 1] + 0.55) * 0.3, d[:, 1])
    r = Rc * (0.5 + 0.5 * np.sqrt(R.random(shoots)))
    S = d * r[:, None] * np.array([1, 0.82, 1])
    parts = []
    # twigs: from the clump's foot to a few forks, then to every shoot
    foot = np.array([0, -0.45 * Rc, 0])
    forks = norm(R.normal(size=(9, 3)) + [0, 0.6, 0]) * Rc * 0.45 + [0, -0.1 * Rc, 0]
    twigcol = BARK_MEAN * 0.8
    tw = []
    for f in forks: tw.append(Branch([foot, (foot + f) / 2 + R.normal(size=3) * 0.05, f], [0.035, 0.028, 0.02], 3))
    for s in S:
        f = forks[np.argmin(np.linalg.norm(forks - s, axis=1))]
        tw.append(Branch([f, (f + s) / 2 + R.normal(size=3) * 0.04, s], [0.016, 0.012, 0.007], 4))
    for b in tw:
        m = tube(b, 5, 0.12, cap=False)
        parts.append(dict(V=m['V'], F=m['F'], C=np.tile(twigcol, (len(m['V']), 1))))
    # leaves: a rosette of 5 to 7 at every shoot's end, facing out and up
    base, axis, nrm, L, q = [], [], [], [], []
    for s, dd, rr in zip(S, d, r):
        k = R.integers(5, 8)
        out = norm(dd + [0, 0.5, 0])
        u = perp(out); v = np.cross(out, u)
        for j in range(k):
            a = j / k * 2 * np.pi + R.random() * 0.5
            ax = norm(u * np.cos(a) + v * np.sin(a) + out * (0.35 + R.random() * 0.4))
            nr = norm(out + R.normal(size=3) * 0.35 + [0, 0.3, 0])
            nr = norm(nr - ax * np.dot(nr, ax))
            base.append(s); axis.append(ax); nrm.append(nr); L.append(0.16 + R.random() * 0.08)
            q.append(0.32 * (rr / Rc) + 0.38 * (dd[1] * 0.5 + 0.5) + 0.3 * max(0, np.dot(nr, out)))
    q = np.array(q); ao = 0.7 + 0.3 * np.clip(q, 0, 1)
    cols = leaf_col(q ** 1.15, R) * ao[:, None]
    parts.append(leaves_mesh(np.array(base), np.array(axis), np.array(nrm), np.array(L), cols))
    m = merge(parts)
    ext = max(np.abs(m['V'][:, [0, 2]]).max(), np.abs(m['V'][:, 1]).max()) + 0.04
    return m, ext


VARIANTS = 4
clumps = [clump_sculpt(100 + i) for i in range(VARIANTS)]
EXT = max(e for _, e in clumps)
log('clump sculpts:', [tris(m) for m, _ in clumps], 'triangles each; reach %.2f m' % EXT)

# where each clump sits on the tree: at a twig's end, a little out along it, turned at random, sized
R = np.random.default_rng(9)
CL = []
for p, d, s in tips:
    c = p + norm(d + [0, 0.3, 0]) * s * 0.35
    CL.append(dict(c=c, s=s, rot=R.random() * 2 * np.pi, v=int(R.integers(VARIANTS))))
# more clumps along the outer limbs, so the crown is full but still in clumps (not one ball)
for b in branches:
    if b.depth >= 3 and R.random() < 0.75:
        k = len(b.pts) // 2; c = b.pts[k] + np.array([0, 0.25, 0])
        CL.append(dict(c=c, s=P['clump'] * 0.8 * (0.85 + R.random() * 0.3), rot=R.random() * 2 * np.pi, v=int(R.integers(VARIANTS))))


def ymat(c, s, a):
    M = np.eye(4); ca, sa = math.cos(a), math.sin(a)
    M[:3, :3] = np.array([[ca, 0, sa], [0, 1, 0], [-sa, 0, ca]]) * s; M[:3, 3] = c
    return M


# ------------------------------------------------------------------ the sculpt's limbs: bark carved from his bark picture
def bark_sculpt():
    parts = []
    for b in branches:
        sides = [48, 32, 20, 12, 8][b.depth]; step = [0.025, 0.03, 0.04, 0.05, 0.06][b.depth]
        m = tube(b, sides, step, P=P, height=bh)
        u = (m['UV'][:, 0] % 1) * 511; v = (m['UV'][:, 1] % 1) * 511
        col = BARK_IMG[v.astype(int), u.astype(int)]
        parts.append(dict(V=m['V'], F=m['F'], C=col))
    return merge(parts)


bark_s = bark_sculpt()
sculpt_tris = tris(bark_s) + sum(tris(clumps[c['v']][0]) for c in CL)
log('THE SCULPT: %d triangles (limbs %d, leaves and twigs %d)' % (sculpt_tris, tris(bark_s), sculpt_tris - tris(bark_s)))

# ------------------------------------------------------------------ bake
T = 256   # one tile
views_clump = [dict(c=[0, 0, 0], dir=[0, 0, -1], up=[0, 1, 0], hw=EXT, hh=EXT, w=T, h=T),
               dict(c=[0, 0, 0], dir=[-1, 0, 0], up=[0, 1, 0], hw=EXT, hh=EXT, w=T, h=T),
               dict(c=[0, 0, 0], dir=[0, -1, 0], up=[0, 0, -1], hw=EXT, hh=EXT, w=T, h=T),
               dict(c=[0, 0, 0], dir=[0, 1, 0], up=[0, 0, -1], hw=EXT, hh=EXT, w=T, h=T)]
HW = max(Wr, H / 2) + 0.4
views_imp = [dict(c=[0, H / 2, 0], dir=[0, 0, -1], up=[0, 1, 0], hw=HW, hh=HW, w=T, h=T),
             dict(c=[0, H / 2, 0], dir=[-1, 0, 0], up=[0, 1, 0], hw=HW, hh=HW, w=T, h=T),
             dict(c=[0, H / 2, 0], dir=[0, -1, 0], up=[0, 0, -1], hw=HW, hh=HW, w=T, h=T)]
atlas = np.zeros((1024, 1024, 4), np.float32); imp = np.zeros((512, 512, 4), np.float32)
with BK.Baker() as bk:
    for i, (m, _) in enumerate(clumps):
        ims = bk.run([m], views_clump)
        ims[3] = ims[3][:, ::-1]       # the underside, turned so it lines up with the top
        for j, im in enumerate(ims): atlas[j * T:(j + 1) * T, i * T:(i + 1) * T] = im
    log('baked the 4 clumps, 4 views each')
    I = np.stack([ymat(c['c'], c['s'], c['rot']).T.reshape(-1) for c in CL])   # column-major for three.js
    meshes = [bark_s]
    for v in range(VARIANTS):
        sel = [k for k, c in enumerate(CL) if c['v'] == v]
        if sel: meshes.append(dict(clumps[v][0], I=I[sel]))
    ims = bk.run(meshes, views_imp)
    ims[2] = ims[2]
    for j, im in enumerate(ims): imp[(j // 2) * T:(j // 2 + 1) * T, (j % 2) * T:(j % 2 + 1) * T] = im
    log('baked the whole tree from far off (3 views)')
atlas = BK.dilate(atlas); imp = BK.dilate(imp)
BK.to_img(atlas).save(OUT + 'oak_leaves.png'); BK.to_img(imp).save(OUT + 'oak_far.png')


def tile(col, row, n=4):   # uv rect of a tile (three.js reads pictures bottom-up)
    return (col / n, 1 - (row + 1) / n, (col + 1) / n, 1 - row / n)


# ------------------------------------------------------------------ Look A: game models
crown_c = np.array([0, np.mean([c['c'][1] for c in CL]), 0])


def clump_cards(c, s, rot, v, scale=1.0):
    """three crossed cards for a clump: front, side, and flat (its top seen from above, its underside from below)"""
    ca, sa = math.cos(rot), math.sin(rot)
    ex = np.array([ca, 0, -sa]); ez = np.array([sa, 0, ca]); ey = np.array([0, 1, 0])
    h = EXT * s * scale
    cs = [card(c, ex * h, ey * h, tile(v, 0), crown_c, leafy),
          card(c, -ez * h, ey * h, tile(v, 1), crown_c, leafy),
          card(c, ex * h, -ez * h, tile(v, 2), crown_c, leafy)]
    for k, m in enumerate(cs):   # B: the tile seen from the back (only the flat card has one: its underside)
        m['BK'] = np.tile([0, -0.25 if k == 2 else 0], (len(m['V']), 1))
    return cs


def bark_lod(maxd, sides, step):
    parts = []
    for b in branches:
        if b.depth > maxd: continue
        parts.append(tube(b, sides[b.depth], step[b.depth], P=P, sway_fn=sway_fn, uv_tile=1.2))
    return merge(parts)


def kmeans(X, k, seed=0):
    R = np.random.default_rng(seed); C = X[R.choice(len(X), k, replace=False)]
    for _ in range(30):
        lab = np.argmin(((X[:, None] - C[None]) ** 2).sum(-1), 1)
        C = np.array([X[lab == i].mean(0) if (lab == i).any() else C[i] for i in range(k)])
    return C, lab


A = {}
# near: every limb down to the twigs that hold the clumps; three cards a clump
A['near'] = dict(bark=bark_lod(4, [9, 7, 5, 4, 3], [0.35, 0.4, 0.45, 0.5, 0.6]),
                 leaves=merge(sum([clump_cards(c['c'], c['s'], c['rot'], c['v']) for c in CL], [])))
# middle: the big limbs; clumps gathered into 16 larger ones
X = np.array([c['c'] for c in CL]); C16, lab = kmeans(X, 16)
mid = []
for i in range(16):
    sel = [CL[k] for k in np.where(lab == i)[0]]
    if not sel: continue
    spread = max(np.linalg.norm(np.array([c['c'] for c in sel]) - C16[i], axis=1).max(), 0.2)
    mid += clump_cards(C16[i], 1.0, R.random() * 6.28, int(R.integers(VARIANTS)), scale=(spread + sel[0]['s'] * EXT) / EXT * 0.95)
A['mid'] = dict(bark=bark_lod(1, [5, 4, 3], [0.8, 0.9, 1]), leaves=merge(mid))
# far: the whole tree's baked picture on three cards (two standing crossed, one flat), and a short trunk
fc = np.array([0, H / 2, 0])
far = [card(fc, np.array([HW, 0, 0]), np.array([0, HW, 0]), (0, 0.5, 0.5, 1), np.array([0, H * 0.4, 0]), leafy),
       card(fc, np.array([0, 0, -HW]), np.array([0, HW, 0]), (0.5, 0.5, 1, 1), np.array([0, H * 0.4, 0]), leafy),
       card(np.array([0, crown_c[1] + 0.5, 0]), np.array([HW, 0, 0]), np.array([0, 0, -HW]), (0, 0, 0.5, 0.5), np.array([0, H * 0.4, 0]), leafy)]
for m in far: m['BK'] = np.zeros((len(m['V']), 2))
A['far'] = dict(bark=merge([tube(branches[0], 4, 3.0, P=None, sway_fn=sway_fn)]), far=merge(far))
for k, v in A.items(): log('Look A', k, {kk: tris(m) for kk, m in v.items()}, 'total', sum(tris(m) for m in v.values()))

# ------------------------------------------------------------------ Look B: bold clumps, as Eleven Altars' trees read
# the crown gathered into 11 big rounded masses; the sculpt carves each into lobes and leaf-shaped scallops; the game
# keeps the lobes as real shape and takes the sculpt's colours (painted from the bough picture, in four flat tones)
import trimesh
NB = 12
CB, labB = kmeans(X, NB, seed=3)
blobs = []
for i in range(NB):
    sel = X[labB == i]
    if not len(sel): continue
    rad = np.clip(np.abs(sel - CB[i]).max(0) * 0.8 + P['clump'] * 0.9, 0.9, 2.5)
    blobs.append(dict(c=CB[i], r=rad * np.array([1, 0.85, 1]), seed=i))
TONES = np.array([LEAF[int(q * (len(LEAF) - 1))] * k for q, k in ((0.04, 0.7), (0.3, 0.9), (0.62, 1.05), (0.9, 1.2))])   # four flat tones from the picture
lump_rng = np.random.default_rng(5)
LUMP = norm(lump_rng.normal(size=(NB, 14, 3)))


def blob_disp(i, D, fine=False):
    """the blob's surface out along direction D: big lobes (always), leaf scallops (sculpt only)"""
    L = LUMP[i]
    dots = D @ L.T
    lobes = (np.clip(dots, 0, 1) ** 8).max(1) * 0.34
    d = lobes - 0.12
    if fine:
        ph = D @ np.array([[12.9, 7.1, 3.3], [4.1, 13.7, 9.2], [8.8, 2.6, 14.1]]).T
        d = d + 0.035 * (np.sin(ph[:, 0]) * np.sin(ph[:, 1]) * np.sin(ph[:, 2]))
    return d


def blob_tone(i, b, Vw, Nw, D):
    """the sculpt's paint: lit tops and outer faces light, undersides and where blobs crowd dark; four flat tones"""
    up = Nw[:, 1] * 0.5 + 0.5
    out = np.clip((norm(Vw - crown_c * [1, 0.6, 1]) * Nw).sum(1), 0, 1)
    occ = np.zeros(len(Vw))
    for j, o in enumerate(blobs):
        if j == i: continue
        dd = np.linalg.norm((Vw - o['c']) / o['r'], axis=1)
        occ = np.maximum(occ, np.clip(1.6 - dd, 0, 1))
    q = np.clip(0.3 + 0.45 * up + 0.35 * out - 0.45 * occ + 0.6 * blob_disp(i, D), 0, 0.999)
    return TONES[(q * 4).astype(int)], q


sculptB = 0
partsB = {}
for lod, sub in (('near', 2), ('mid', 1), ('far', 0)):
    partsB[lod] = []
for i, b in enumerate(blobs):
    # the sculpt (counted, coloured, then let go): 81,920 triangles a blob
    s = trimesh.creation.icosphere(subdivisions=6); D = np.asarray(s.vertices)
    sculptB += len(s.faces)
    for lod, sub in (('near', 2), ('mid', 1), ('far', 0)):
        g = trimesh.creation.icosphere(subdivisions=sub); Dg = np.asarray(g.vertices)
        Vg = b['c'] + Dg * b['r'] * (1 + blob_disp(i, Dg))[:, None]
        Ng = norm(Dg * 0.25 + norm(np.asarray(trimesh.Trimesh(Vg, g.faces, process=False).vertex_normals)) * 0.75)
        # the colour of each corner: the sculpt's tone, averaged over the patch of sculpt the corner stands for
        acc = np.zeros((len(Dg), 3))
        for k in range(12):
            J = norm(Dg + np.random.default_rng(k).normal(size=Dg.shape) * (0.25 / (sub + 1)))
            Vj = b['c'] + J * b['r'] * (1 + blob_disp(i, J, fine=True))[:, None]
            col, _ = blob_tone(i, b, Vj, norm(J * 0.6 + Ng * 0.4), J)
            acc += col
        if lod == 'far' and i % 2: continue
        sc = 1.12 if lod == 'far' else 1.0
        Vg = b['c'] + (Vg - b['c']) * sc
        partsB[lod].append(dict(V=Vg, N=Ng, UV=np.zeros((len(Vg), 2)), F=np.asarray(g.faces), S=leafy(Vg), C=acc / 12))
    del s, D


def chunky(maxd, sides, step):
    parts = []
    for bb in branches:
        if bb.depth > maxd: continue
        b2 = Branch(bb.pts, bb.rads * 1.2 + 0.02, bb.depth)
        parts.append(tube(b2, sides[bb.depth], step[bb.depth], P=P, sway_fn=sway_fn, uv_tile=1.2))
    return merge(parts)


sculptB_bark = tris(bark_s)
B = {'near': dict(bark=chunky(3, [8, 6, 5, 4], [0.4, 0.5, 0.6, 0.7]), blobs=merge(partsB['near'])),
     'mid': dict(bark=chunky(1, [5, 4], [0.9, 1.0]), blobs=merge(partsB['mid'])),
     'far': dict(bark=merge([tube(branches[0], 3, 3.0, P=None, sway_fn=sway_fn)]), blobs=merge(partsB['far']))}
for k, v in B.items(): log('Look B', k, {kk: tris(m) for kk, m in v.items()}, 'total', sum(tris(m) for m in v.values()))
log('Look B sculpt: %d triangles (%d blobs x 81,920 + the carved limbs %d)' % (sculptB + sculptB_bark, len(blobs), sculptB_bark))

# ------------------------------------------------------------------ pictures for the game, and save
bark_img = Image.open(COVEN_TEX + 'shared_bark_oak.webp').convert('RGB').resize((512, 512), Image.LANCZOS)
leaf_detail = Image.open(COVEN_TEX + 'wick_leaf_canopy.webp').convert('RGB').resize((256, 256), Image.LANCZOS)
atlas_img = Image.open(OUT + 'oak_leaves.png'); far_img = Image.open(OUT + 'oak_far.png')
out = dict(name='oak', height=H, reach=Wr,
           tex=dict(bark=img_b64(bark_img, q=82), leaves=img_b64(atlas_img, q=88), far=img_b64(far_img, q=85), detail=img_b64(leaf_detail, q=80)),
           A={k: {kk: pack(m, None) for kk, m in v.items()} for k, v in A.items()},
           B={k: {kk: pack(m, None) for kk, m in v.items()} for k, v in B.items()})
json.dump(out, open(OUT + 'oak.json', 'w'))
nums = dict(height=round(H, 2), reach=round(Wr, 2), sculptA=sculpt_tris, sculptB=sculptB + sculptB_bark,
            A={k: {kk: tris(m) for kk, m in v.items()} for k, v in A.items()},
            B={k: {kk: tris(m) for kk, m in v.items()} for k, v in B.items()},
            tex=dict(bark=[512, 512], leaves=[1024, 1024], far=[512, 512], detail=[256, 256]),
            seconds=round(time.time() - t0))
json.dump(nums, open(OUT + 'oak-numbers.json', 'w'), indent=1)
log('saved', os.path.getsize(OUT + 'oak.json') // 1024, 'KB')
