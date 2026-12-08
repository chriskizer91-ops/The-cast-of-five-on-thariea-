"""The fir (Coven's spruce), both looks. python3 -I make_fir.py  (about 2 minutes; one Chrome at a time)
Writes /home/claude/work/trees/out/fir.json and fir-numbers.json. The sculpt is never saved; only its count is kept."""
import sys, os, json, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from tree_kit import *
import bake as BK

OUT = '/home/claude/work/trees/out/'
t0 = time.time(); log = lambda *a: print('[%5.1fs]' % (time.time() - t0), *a, flush=True)
# Coven's spruce (Forest Builder, 15.85 m): a straight trunk, whorls of boughs that sweep out and down and lift at the
# tips, longest low down, a narrow spire on top (his painted shared_bough_fir)
H = 14.5; Y0 = 1.4; LMAX = 3.5; WH = 0.5
P = dict(flare=dict(a=0.9, h=0.35, y0=-0.2, ph=1.0), lobes=6)
R = np.random.default_rng(3)
trunk = Branch([[0, -0.45, 0], [0.03, H * 0.3, -0.02], [0, H * 0.65, 0.02], [0, H + 0.2, 0]], [0.34, 0.24, 0.13, 0.02], 0)
Wr = LMAX + 0.4


def sway_fn(V):
    y = np.clip(V[:, 1] / H, 0, 1); r = np.clip(np.hypot(V[:, 0], V[:, 2]) / Wr, 0, 1)
    return np.stack([0.6 * y ** 2.0 + 0.45 * r ** 1.4, np.zeros(len(V))], 1)


def leafy(V):
    s = sway_fn(V); s[:, 1] = 1; return s


NEED = palette_from('shared_bough_fir', 'needle')
BARK_IMG = np.asarray(Image.open(COVEN_TEX + 'shared_bark_pine.webp').convert('RGB').resize((512, 512), Image.LANCZOS)).astype(np.float32) / 255
BARK_MEAN = BARK_IMG.reshape(-1, 3).mean(0)
bh = bark_height('shared_bark_pine')
log('needle colours from the painted fir bough:', len(NEED))

# the boughs: whorls up the trunk
BL = 2.7          # a sculpted bough's length (metres); each is scaled to its place
boughs = []
y = Y0; w = 0
while y < H - 0.7:
    f = (y - Y0) / (H - Y0)
    L = LMAX * (1 - f) ** 0.95 + 0.35
    n = 5 if f < 0.75 else 4
    a0 = w * 2.399
    for k in range(n):
        a = a0 + k * 2 * math.pi / n + (R.random() - 0.5) * 0.4
        boughs.append(dict(y=y + (R.random() - 0.5) * 0.12, a=a, L=L * (0.88 + R.random() * 0.24), droop=0.35 - 0.45 * f, v=int(R.integers(4))))
    y += WH * (1 - 0.35 * f); w += 1
log('boughs:', len(boughs))


def axis_curve(t, droop):
    """a bough's middle line, from the trunk (t=0) to the tip (t=1), in its own frame (x out, y up): down, then lifting"""
    x = t * BL
    yy = -droop * BL * (0.55 * t * t * 0 + 0.42 * np.sin(np.pi * t * 0.85)) * 0.8 + 0.18 * t ** 3 * BL * 0.25
    return np.stack([x, yy - droop * 0.25 * t * BL, np.zeros_like(t)], -1)


# ------------------------------------------------------------------ one bough, sculpted needle by needle
def needles(base, d, n_len, cols):
    """thin needles from base along d: 2 triangles each (a sliver with a pointed tip)"""
    side = norm(np.cross(d, [0, 1, 0]) + 1e-4); up = norm(np.cross(side, d))
    w = 0.0032
    a = base + side * w; b = base - side * w; c = base + d * n_len[:, None]; e = base + d * (n_len[:, None] * 0.5) + up * 0.002
    V = np.stack([a, b, c, e], 1).reshape(-1, 3)
    F = (np.array([[0, 1, 2], [0, 3, 1]])[None] + (np.arange(len(base)) * 4)[:, None, None]).reshape(-1, 3)
    return dict(V=V, F=F, C=np.repeat(cols, 4, 0))


def bough_sculpt(seed, droop=0.2):
    Rb = np.random.default_rng(seed)
    t = np.linspace(0, 1, 40); A = axis_curve(t, droop)
    parts = []
    main = Branch(A, np.linspace(0.028, 0.006, 40), 2)
    m = tube(main, 6, 0.05, cap=False); parts.append(dict(V=m['V'], F=m['F'], C=np.tile(BARK_MEAN * 0.85, (len(m['V']), 1))))
    nb, nd, nl, qq = [], [], [], []
    shoots = []
    for i, ti in enumerate(np.arange(0.04, 0.97, 0.03)):
        p = A[int(ti * 39)]
        tang = norm(A[min(39, int(ti * 39) + 1)] - A[max(0, int(ti * 39) - 1)])
        for sg in (-1, 1):
            if Rb.random() < 0.12: continue
            Ls = (0.5 * (1 - ti) ** 0.8 + 0.1) * (0.8 + Rb.random() * 0.4)
            d = norm(tang * 0.75 + np.array([0, -0.08 - 0.1 * Rb.random(), sg * 0.9]))
            shoots.append((p, d, Ls, ti))
            # second-order shoots off each side shoot
            for j, tj in enumerate((0.2, 0.4, 0.6, 0.8)):
                q = p + d * Ls * tj
                d2 = norm(d * 0.5 + np.array([0, -0.6 - 0.4 * Rb.random(), 0]) + norm(np.cross(d, [0, 1, 0])) * 0.55 * (1 if j % 2 else -1))
                shoots.append((q, d2, min(0.3, Ls * 0.6 * (1 - tj * 0.4)), ti))
    shoots.append((A[-1], norm(A[-1] - A[-3]), 0.18, 1.0))
    for p, d, Ls, ti in shoots:
        k = max(6, int(Ls / 0.0028))
        s = np.linspace(0, 1, k)
        base = p + d * (s * Ls)[:, None]
        ang = Rb.random(k) * 2 * np.pi
        u = perp(d); v = np.cross(d, u)
        around = u * np.cos(ang)[:, None] + v * np.sin(ang)[:, None]
        around[:, 1] = np.abs(around[:, 1]) * 0.6 + around[:, 1] * 0.4        # needles crowd the top of the shoot
        nd_ = norm(d * 0.55 + around)
        nb.append(base); nd.append(nd_); nl.append(0.03 + Rb.random(k) * 0.015)
        tip = s ** 2.2                                                                     # new growth at the tips: lighter
        qq.append(np.clip(0.22 + 0.3 * tip + 0.25 * (nd_[:, 1] * 0.5 + 0.5) + 0.25 * ti * 0 + Rb.normal(size=k) * 0.07, 0, 1))
    nb, nd, nl, qq = np.vstack(nb), np.vstack(nd), np.concatenate(nl), np.concatenate(qq)
    cols = np.clip(NEED[(qq * (len(NEED) - 1)).astype(int)] * 1.3, 0, 1)
    parts.append(needles(nb, nd, nl, cols))
    return merge(parts)


VAR = [bough_sculpt(200 + i, droop=[0.15, 0.25, 0.1, 0.3][i]) for i in range(4)]
log('bough sculpts:', [tris(m) for m in VAR], 'triangles each')
tr_s = tube(trunk, 48, 0.03, P=P, height=bh)
u = (tr_s['UV'][:, 0] % 1) * 511; v = (tr_s['UV'][:, 1] % 1) * 511
trunk_s = dict(V=tr_s['V'], F=tr_s['F'], C=BARK_IMG[v.astype(int), u.astype(int)])


def place(bo):
    """the matrix that puts a sculpted bough in its place: out from the trunk at angle a, scaled to its length"""
    s = bo['L'] / BL; ca, sa = math.cos(bo['a']), math.sin(bo['a'])
    M = np.eye(4); M[:3, :3] = np.array([[ca, 0, -sa], [0, 1, 0], [sa, 0, ca]]) * s
    r0 = np.interp(bo['y'], [0, H], [0.24, 0.02])
    M[:3, 3] = [ca * r0, bo['y'], sa * r0]
    return M


sculpt_tris = tris(trunk_s) + sum(tris(VAR[b['v']]) for b in boughs)
log('THE SCULPT: %d triangles (trunk %d, boughs %d)' % (sculpt_tris, tris(trunk_s), sculpt_tris - tris(trunk_s)))

# ------------------------------------------------------------------ bake: 4 boughs x (top, side, underside); the tree from far
TW = 512
ALL = np.vstack([m['V'] for m in VAR])
lo, hi = ALL.min(0), ALL.max(0)
log('bough reach: x %.2f..%.2f  y %.2f..%.2f  z %.2f..%.2f' % (lo[0], hi[0], lo[1], hi[1], lo[2], hi[2]))
HWb = 1.49; XC = 1.45
ZH = max(abs(lo[2]), abs(hi[2])) + 0.02; HHt = HWb * 224 / TW            # top tile covers +-HHt across
YC = (lo[1] + hi[1]) / 2; HHs = HWb * 160 / TW                           # side tile covers YC +- HHs
assert ZH <= HHt + 0.01, ('bough too wide', ZH, HHt)
assert lo[1] >= YC - HHs - 0.01 and hi[0] <= XC + HWb, 'bough outside its tile'
log('side tile: y %.2f +- %.2f (bough %.2f..%.2f)' % (YC, HHs, lo[1], hi[1]))
views_b = [dict(c=[XC, 0, 0], dir=[0, -1, 0], up=[0, 0, -1], hw=HWb, hh=HHt, w=TW, h=224),
           dict(c=[XC, YC, 0], dir=[0, 0, -1], up=[0, 1, 0], hw=HWb, hh=HHs, w=TW, h=160)]
HW = max(Wr, H / 2) + 0.3
views_imp = [dict(c=[0, H / 2, 0], dir=[0, 0, -1], up=[0, 1, 0], hw=HW, hh=HW, w=256, h=256),
             dict(c=[0, H / 2, 0], dir=[-1, 0, 0], up=[0, 1, 0], hw=HW, hh=HW, w=256, h=256),
             dict(c=[0, H / 2, 0], dir=[0, -1, 0], up=[0, 0, -1], hw=HW, hh=HW, w=256, h=256)]
atlas = np.zeros((1024, 1024, 4), np.float32); imp = np.zeros((512, 512, 4), np.float32)


def tile_rect(v, view):   # 4 boughs: columns 0/1; rows of pixels: top views 256 tall, side views 128 tall
    col = v % 2; y0 = (v // 2) * 384 + (0 if view == 0 else 224); hh = 224 if view == 0 else 160
    return (col * TW / 1024, 1 - (y0 + hh) / 1024, (col + 1) * TW / 1024, 1 - y0 / 1024), (col, y0, hh)


with BK.Baker() as bk:
    for i, m in enumerate(VAR):
        ims = bk.run([m], views_b)
        for j, im in enumerate(ims):
            _, (col, y0, hh) = tile_rect(i, j)
            atlas[y0:y0 + hh, col * TW:(col + 1) * TW] = im
    log('baked the 4 boughs, 2 views each (top, side)')
    meshes = [trunk_s]
    I = np.stack([place(b).T.reshape(-1) for b in boughs])
    for v in range(4):
        sel = [k for k, b in enumerate(boughs) if b['v'] == v]
        if sel: meshes.append(dict(VAR[v], I=I[sel]))
    ims = bk.run(meshes, views_imp)
    for j, im in enumerate(ims): imp[(j // 2) * 256:(j // 2 + 1) * 256, (j % 2) * 256:(j % 2 + 1) * 256] = im
    log('baked the whole tree from far off (3 views)')
atlas = BK.dilate(atlas); imp = BK.dilate(imp)
BK.to_img(atlas).save(OUT + 'fir_boughs.png'); BK.to_img(imp).save(OUT + 'fir_far.png')

# ------------------------------------------------------------------ Look A: game models
CROWN = np.array([0, H * 0.4, 0])


def bough_cards(bo, stations=3, vertical=True, widen=1.0):
    """a bough's two cards: flat, following its sculpted curve (its top seen from above, the same from below, shaded
    darker by the light), and standing (its side)"""
    M = place(bo); dr = [0.15, 0.25, 0.1, 0.3][bo['v']]
    out = []
    rolls = (0.62, -0.62) if vertical else (0.0,)
    for ri, roll in enumerate(rolls):
        uvr, _ = tile_rect(bo['v'], 0)
        st = stations if ri == 0 else 2
        tx = np.linspace(XC - HWb, XC + HWb, st)
        Ay = axis_curve(np.clip(tx / BL, 0, 1), dr)[:, 1]
        V, UV = [], []
        for k in range(st):
            for sg in (-1, 1):
                # two cards crossed along the bough, each rolled about it, both wearing the bough's top: seen from
                # the side they still show a full spray, not a thin line
                lp = np.array([tx[k], Ay[k] + sg * HHt * widen * math.sin(roll), sg * HHt * widen * math.cos(roll)])
                V.append((M @ np.append(lp, 1))[:3])
                uu = uvr[0] + (uvr[2] - uvr[0]) * k / (st - 1)
                vv = uvr[1] + (uvr[3] - uvr[1]) * (0.5 - 0.5 * sg)
                UV.append([uu, vv])
        V = np.array(V); UV = np.array(UV)
        F = []
        for k in range(st - 1):
            a, b, c, d = 2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 3
            F += [[a, c, b], [b, c, d]]
        Nn = norm(norm(V - CROWN) * 0.7 + np.array([0, 0.45, 0]))
        out.append(dict(V=V, N=Nn, UV=UV, F=np.array(F), S=leafy(V), BK=np.zeros((len(V), 2))))
    return out


A = {}
A['near'] = dict(bark=tube(trunk, 6, 1.5, P=P, sway_fn=sway_fn, uv_tile=1.0), leaves=merge(sum([bough_cards(b, 3 if b['y'] < H * 0.45 else 2) for b in boughs], [])))
fc = np.array([0, H / 2, 0])
far = [card(fc, np.array([HW, 0, 0]), np.array([0, HW, 0]), (0, 0.5, 0.5, 1), CROWN, leafy),
       card(fc, np.array([0, 0, -HW]), np.array([0, HW, 0]), (0.5, 0.5, 1, 1), CROWN, leafy),
       card(np.array([0, H * 0.3, 0]), np.array([HW, 0, 0]), np.array([0, 0, -HW]), (0, 0, 0.5, 0.5), CROWN, leafy)]
for m in far: m['BK'] = np.zeros((len(m['V']), 2))
A['far'] = dict(far=merge(far))
# middle (30 to 110 m on the phone): the same baked picture of the whole tree on five cards (four standing, one flat);
# too few boughs fit in Eleven Altars' 94 triangles to read as a fir, and bare poles showed (first try)
d45 = np.array([HW, 0, HW]) * 0.7071; e45 = np.array([HW, 0, -HW]) * 0.7071
mid = far + [card(fc, d45, np.array([0, HW, 0]), (0, 0.5, 0.5, 1), CROWN, leafy), card(fc, e45, np.array([0, HW, 0]), (0.5, 0.5, 1, 1), CROWN, leafy)]
for m in mid: m['BK'] = np.zeros((len(m['V']), 2))
A['mid'] = dict(bark=tube(trunk, 3, 20, P=None, sway_fn=sway_fn), far=merge(mid))
for k, v in A.items(): log('Look A', k, {kk: tris(m) for kk, m in v.items()}, 'total', sum(tris(m) for m in v.values()))

# ------------------------------------------------------------------ Look B: chunky drooping tiers, four flat tones
TONES = np.array([NEED[int(q * (len(NEED) - 1))] * k for q, k in ((0.04, 0.7), (0.3, 0.9), (0.62, 1.05), (0.9, 1.2))])
TIERS = [(2.3, 3.7, 2.4), (3.9, 3.0, 2.4), (6.0, 2.35, 2.2), (8.0, 1.75, 2.0), (9.9, 1.2, 1.8), (11.6, 0.75, 1.6)]


def skirt(y0, Rr, h, n_around, n_rad, lobes, fine=False, seed=0):
    """one tier: from the trunk at the top, sweeping out and down to a scalloped edge of drooping lobes"""
    th = np.linspace(0, 2 * np.pi, n_around + 1)
    s = np.linspace(0, 1, n_rad + 1)
    TH_, S_ = np.meshgrid(th, s)
    lobe = 0.5 + 0.5 * np.cos(lobes * TH_ + seed)
    edge = Rr * (0.82 + 0.18 * lobe)
    r = 0.12 + (edge - 0.12) * S_
    yy = y0 + h - h * (S_ ** 1.5) - 0.25 * h * (1 - lobe) * S_ ** 2
    if fine:
        yy = yy + 0.025 * np.sin(TH_ * 140 + S_ * 9) * np.sin(S_ * 60 + TH_ * 7) * S_
    V = np.stack([r * np.cos(TH_), yy, r * np.sin(TH_)], -1)
    # tone: light on top and at the lobes' tips, dark in the folds
    q = np.clip(0.25 + 0.4 * S_ + 0.35 * lobe * S_ - 0.15 * (1 - S_) + (0.08 * np.sin(TH_ * 140 + S_ * 9) if fine else 0), 0, 0.999)
    idx = np.arange(V.shape[0] * V.shape[1]).reshape(V.shape[:2])
    a, b, c, d = idx[:-1, :-1], idx[:-1, 1:], idx[1:, :-1], idx[1:, 1:]
    F = np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([b, d, c], -1).reshape(-1, 3)])
    top = dict(V=V.reshape(-1, 3), F=F, q=q.reshape(-1))
    # the underside: from the edge back in to the trunk, a little higher
    rim = V[-1]; inner = np.stack([0.15 * np.cos(th), np.full_like(th, y0 + h * 0.35), 0.15 * np.sin(th)], -1)
    U = np.vstack([rim, inner]); m = len(th)
    Fu = np.concatenate([np.stack([np.arange(m - 1), np.arange(m - 1) + m, np.arange(1, m)], -1), np.stack([np.arange(1, m), np.arange(m - 1) + m, np.arange(m - 1) + m + 1], -1)])
    under = dict(V=U, F=Fu, q=np.full(len(U), 0.62))
    return top, under


sculptB = 0
B = {}
for lod, (na, nr, tiers) in dict(near=(20, 2, TIERS), mid=(7, 1, TIERS[0:6:2]), far=(6, 1, TIERS[0:6:3])).items():
    parts = []
    for ti, (y0, Rr, h) in enumerate(tiers):
        if lod == 'mid': Rr, h = Rr * 1.08, h * 1.35
        if lod == 'far': Rr, h = Rr * 1.1, h * 1.9
        top, under = skirt(y0, Rr, h, na, nr, 8 if na >= 16 else na // 2 if na > 6 else 3, seed=ti)
        if lod == 'near':
            # the sculpt tier: carved needle-tufts, 720 around x 140 out (201,600 triangles); its tone is averaged onto the
            # game tier's corners
            ft, _ = skirt(y0, Rr, h, 720, 140, 8, fine=True, seed=ti); sculptB += len(ft['F'])
            qf = ft['q'].reshape(141, 721)
            qi = qf[np.round(np.linspace(0, 140, nr + 1)).astype(int)][:, np.round(np.linspace(0, 720, na + 1)).astype(int)]
            top['q'] = qi.reshape(-1)
        for m in ((top, under) if lod != 'far' else (top,)):
            col = TONES[(m['q'] * 4).astype(int)]
            Vm = m['V']
            Nn = norm(np.asarray(__import__('trimesh').Trimesh(Vm, m['F'], process=False).vertex_normals))
            parts.append(dict(V=Vm, N=norm(Nn * 0.6 + [0, 0.5, 0]), UV=np.zeros((len(Vm), 2)), F=m['F'], S=leafy(Vm), C=col))
    # top spire
    sp = Branch([[0, H - 2.6, 0], [0, H + 0.1, 0]], [0.45, 0.02], 1)
    st = tube(sp, [7, 4, 3][list(dict(near=0, mid=1, far=2)).index(lod)], 3, sway_fn=leafy)
    st['C'] = np.tile(TONES[2], (len(st['V']), 1))
    if lod == 'near': parts.append(st)
    B[lod] = dict(bark=tube(trunk, [7, 3, 3][list(dict(near=0, mid=1, far=2)).index(lod)], [1.5, 20, 20][list(dict(near=0, mid=1, far=2)).index(lod)], P=P if lod == 'near' else None, sway_fn=sway_fn), blobs=merge(parts))
sculptB += tris(trunk_s)
for k, v in B.items(): log('Look B', k, {kk: tris(m) for kk, m in v.items()}, 'total', sum(tris(m) for m in v.values()))
log('Look B sculpt: %d triangles' % sculptB)

bark_img = Image.open(COVEN_TEX + 'shared_bark_pine.webp').convert('RGB').resize((512, 512), Image.LANCZOS)
detail = Image.open(COVEN_TEX + 'wilds_fir_boughs.webp').convert('RGB').resize((256, 256), Image.LANCZOS)
out = dict(name='fir', height=H, reach=Wr,
           tex=dict(bark=img_b64(bark_img, q=82), leaves=img_b64(Image.open(OUT + 'fir_boughs.png'), q=88), far=img_b64(Image.open(OUT + 'fir_far.png'), q=85), detail=img_b64(detail, q=80)),
           A={k: {kk: pack(m, None) for kk, m in v.items()} for k, v in A.items()},
           B={k: {kk: pack(m, None) for kk, m in v.items()} for k, v in B.items()})
json.dump(out, open(OUT + 'fir.json', 'w'))
nums = dict(height=H, reach=Wr, sculptA=sculpt_tris, sculptB=sculptB,
            A={k: {kk: tris(m) for kk, m in v.items()} for k, v in A.items()},
            B={k: {kk: tris(m) for kk, m in v.items()} for k, v in B.items()},
            tex=dict(bark=[512, 512], leaves=[1024, 1024], far=[512, 512], detail=[256, 256]), seconds=round(time.time() - t0))
json.dump(nums, open(OUT + 'fir-numbers.json', 'w'), indent=1)
log('saved', os.path.getsize(OUT + 'fir.json') // 1024, 'KB')
