"""Stage 2: every Coven tree kind for the meadow, in Look A (the look Christopher chose: "oh my goodness it's beautiful").
python3 -I meadow_kinds.py oak|fir|birch|thorn     (about 30 s each; one Chrome at a time)
Writes /home/claude/work/trees/out/meadow_<kind>.json: for each skeleton variant, the near / middle / far game models,
each ONE shape (bark and cards together, as the meadow draws one shape per level), and two pictures: the bark (tiling) and
the atlas (baked clumps or boughs, and each variant's whole tree from far off). The sculpts stay in memory; only their
triangle counts are kept.

Same as the pilot (make_oak.py, make_fir.py), with: gutters round every baked picture (the faint straight lines were
neighbouring pictures bleeding in at a distance), more sculpted clumps / boughs, two skeletons per kind, two new kinds."""
import sys, os, json, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from tree_kit import *
import bake as BK

OUT = '/home/claude/work/trees/out/'
KIND = sys.argv[1]
t0 = time.time(); log = lambda *a: print('[%5.1fs]' % (time.time() - t0), KIND, *a, flush=True)
T = 256          # one baked tile
GUT = 1.1        # each baked picture is drawn 10% bigger than its clump, and its outer 4 pixels are cleared
EDGE = 4


def clear_border(im):
    im = im.copy(); im[:EDGE, :, 3] = 0; im[-EDGE:, :, 3] = 0; im[:, :EDGE, 3] = 0; im[:, -EDGE:, 3] = 0; return im


def kmeans(X, k, seed=0):
    R = np.random.default_rng(seed); C = X[R.choice(len(X), k, replace=False)]
    for _ in range(30):
        lab = np.argmin(((X[:, None] - C[None]) ** 2).sum(-1), 1)
        C = np.array([X[lab == i].mean(0) if (lab == i).any() else C[i] for i in range(k)])
    return C, lab


def ymat(c, s, a):
    M = np.eye(4); ca, sa = math.cos(a), math.sin(a)
    M[:3, :3] = np.array([[ca, 0, sa], [0, 1, 0], [-sa, 0, ca]]) * s; M[:3, 3] = c
    return M


def with_part(m, part, bk=True):
    n = len(m['V'])
    m = dict(m); m['P'] = np.full((n, 1), float(part))
    if 'BK' not in m: m['BK'] = np.zeros((n, 2))
    if 'S' not in m: m['S'] = np.zeros((n, 2))
    if m['S'].ndim == 1: m['S'] = np.stack([m['S'], np.zeros(n)], 1)
    return {k: m[k] for k in ('V', 'N', 'UV', 'F', 'S', 'BK', 'P')}


# ================================================================== the kinds' own numbers
LEAFY = {
    # Coven's oak: the pilot's own numbers (params.py), skeletons 4 (the pilot's) and 1
    'oak': dict(seeds=[4, 1], bough='shared_bough_oak', bark='shared_bark_oak', pal='leaf', solid=0.5, clumpV=6,
                P=dict(depth=4, trunk=2.6, rad=0.42, rmin=0.025, seg=[0.5, 0.55, 0.45, 0.35, 0.3], wiggle=[0.04, 0.07, 0.12, 0.18, 0.22],
                       lift=[0, 0.02, 0.03, 0.05, 0.06], taper=[0.72, 0.6, 0.55, 0.5, 0.45], fork=[3, [2, 3], [2, 3], 2, 2], spread=[0.8, 0.62, 0.62, 0.6, 0.6],
                       up=[0.0, 0.1, 0.12, 0.15, 0.2], rk=[0.7, 0.72, 0.72, 0.7, 0.7], lenK=[1.45, 0.66, 0.64, 0.6, 0.6], side=[0, 1, 1, 0, 0], clump=1.1,
                       flare=dict(a=1.1, h=0.45, y0=-0.2, ph=0.4), lobes=5),
                leaf=dict(shape='oak', L=(0.16, 0.08), per=(5, 8), shoots=230, flat=0.82, hang=0.0), fill=0.75,
                budget=(8200, 1214, 192)),
    # Coven's birch: a slender white trunk, limbs reaching up, and its painted boughs hanging (shared_bough_birch)
    'birch': dict(seeds=[11, 12], bough='shared_bough_birch', bark='shared_bark_birch', pal='leaf', solid=0.3, clumpV=6,
                  P=dict(depth=4, trunk=4.2, rad=0.2, rmin=0.012, seg=[0.6, 0.5, 0.4, 0.35, 0.3], wiggle=[0.03, 0.06, 0.1, 0.15, 0.2],
                         lift=[0, 0.05, 0.04, 0.0, -0.06], taper=[0.6, 0.6, 0.55, 0.5, 0.45], fork=[3, 2, [2, 3], 2, 2], spread=[0.45, 0.42, 0.5, 0.55, 0.6],
                         up=[0.0, 0.35, 0.2, 0.0, -0.2], rk=[0.62, 0.7, 0.7, 0.7, 0.7], lenK=[0.8, 0.66, 0.6, 0.6, 0.6], side=[1, 1, 1, 0, 0], clump=0.95,
                         flare=dict(a=0.6, h=0.35, y0=-0.2, ph=1.3), lobes=4),
                  leaf=dict(shape='birch', L=(0.09, 0.04), per=(6, 10), shoots=170, flat=1.35, hang=0.85), fill=0.6,
                  budget=(6900, 1052, 192)),
    # Coven's bare and thorny tree: a leaning, crooked trunk, gnarled limbs, sprays of fine thorny twigs (shared_bough_thorn)
    'thorn': dict(seeds=[21, 22], bough='shared_bough_thorn', bark='thorn_bark_black', pal='twig', solid=0.35, clumpV=4,
                  P=dict(depth=4, trunk=2.2, rad=0.3, rmin=0.018, seg=[0.4, 0.35, 0.3, 0.25, 0.2], wiggle=[0.14, 0.3, 0.38, 0.4, 0.45],
                         lift=[0, -0.02, 0.0, 0.02, 0.02], taper=[0.65, 0.55, 0.5, 0.45, 0.4], fork=[3, [2, 3], [2, 3], 2, 2], spread=[0.75, 0.75, 0.7, 0.7, 0.7],
                         up=[0.0, 0.05, 0.1, 0.1, 0.1], rk=[0.66, 0.68, 0.68, 0.66, 0.66], lenK=[1.2, 0.7, 0.66, 0.62, 0.6], side=[0, 1, 1, 0, 0], clump=0.75,
                         flare=dict(a=0.9, h=0.4, y0=-0.2, ph=0.2), lobes=4),
                  leaf=None, fill=0.5, budget=(4956, 600, 32)),
}


# ================================================================== leaf clumps, twig sprays (sculpted leaf by leaf)
def leaves_mesh(base, axis, nrm, L, cols, shape):
    n = len(base); t = np.array([0, 0.18, 0.38, 0.58, 0.78, 1.0])
    if shape == 'oak': w = 0.32 * np.sin(np.pi * t) ** 0.7 * (0.72 + 0.28 * np.abs(np.cos(3.2 * np.pi * t)))
    else: w = 0.36 * np.sin(np.pi * np.clip(t * 1.15, 0, 1)) ** 0.6 * (1 - t ** 3) * (0.9 + 0.1 * np.abs(np.sin(9 * np.pi * t)))
    side = norm(np.cross(axis, nrm)); pts = []
    for tt, ww in zip(t, w):
        for sg in (-1, 1):
            pts.append(base + axis * (L * tt)[:, None] + side * (L * ww * sg)[:, None] + nrm * (L * (-0.12 * tt * tt + 0.06 * ww))[:, None])
    V = np.stack(pts, 1).reshape(-1, 3); F = []
    for k in range(len(t) - 1):
        a, b, c, d = 2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 3; F += [[a, c, b], [b, c, d]]
    F = (np.array(F)[None] + (np.arange(n) * 12)[:, None, None]).reshape(-1, 3)
    return dict(V=V, F=F, C=np.repeat(cols, 12, 0))


def clump_sculpt(spec, seed, PAL, BARK_MEAN, Rc=1.0):
    """one clump: twigs from its foot to every shoot, and a rosette of leaves at each shoot's end (oak, birch);
    or, for the thorny tree, a spray of fine crooked twigs bristling with thorns"""
    R = np.random.default_rng(seed); lf = spec['leaf']; parts = []
    if lf is None:   # thorny spray
        twigs = []
        def tw(p, d, L, r, depth):
            n = 4; pts = [p]; dd = norm(d)
            for i in range(n): dd = norm(dd + R.normal(size=3) * 0.35); pts.append(pts[-1] + dd * L / n)
            twigs.append(Branch(pts, np.linspace(r, r * 0.35, n + 1), 4))
            if depth < 3:
                for j in range(R.integers(2, 4)):
                    k = R.integers(1, n + 1); nd = norm(dd + R.normal(size=3) * 0.9 + [0, 0.25, 0])
                    tw(pts[k], nd, L * 0.6, r * 0.6, depth + 1)
        for i in range(7): tw(np.array([0, -0.5 * Rc, 0]), norm(R.normal(size=3) * [1, 0.5, 1] + [0, 0.7, 0]), Rc * 1.05, 0.03, 0)
        for b in twigs:
            m = tube(b, 5, 0.04, cap=True)
            q = np.clip(0.2 + 0.6 * R.random() + (m['V'][:, 1] / Rc) * 0.2, 0, 0.999)
            parts.append(dict(V=m['V'], F=m['F'], C=PAL[(q * (len(PAL) - 1)).astype(int)]))
            # thorns: little cones along the twig
            P_, _, _ = resample(b.pts, b.rads, 0.035)
            for p in P_[1:-1]:
                d = norm(R.normal(size=3)); L = 0.03 + 0.03 * R.random()
                u = perp(d); v = np.cross(d, u); base = p + d * 0.004
                ring = [base + (u * math.cos(a) + v * math.sin(a)) * 0.004 for a in np.linspace(0, 2 * np.pi, 4, endpoint=False)]
                V = np.array(ring + [p + d * L]); F = np.array([[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]])
                parts.append(dict(V=V, F=F, C=np.tile(PAL[int(len(PAL) * 0.85)], (5, 1))))
        m = merge(parts)
    else:
        n = lf['shoots']
        d = norm(R.normal(size=(n, 3)) * np.array([1, 0.75, 1]))
        d[:, 1] = np.where(d[:, 1] < -0.55, -0.55 + (d[:, 1] + 0.55) * 0.3, d[:, 1])
        r = Rc * (0.5 + 0.5 * np.sqrt(R.random(n)))
        S = d * r[:, None] * np.array([1, lf['flat'], 1])
        if lf['hang']: S[:, 1] -= lf['hang'] * Rc * (S[:, 0] ** 2 + S[:, 2] ** 2) ** 0.5 * 0.9 + 0.2 * Rc   # birch: the shoots hang
        foot = np.array([0, -0.45 * Rc if not lf['hang'] else 0.35 * Rc, 0])
        forks = norm(R.normal(size=(9, 3)) + [0, 0.6 if not lf['hang'] else 0.1, 0]) * Rc * 0.45 + [0, -0.1 * Rc, 0]
        tw = [Branch([foot, (foot + f) / 2 + R.normal(size=3) * 0.05, f], [0.035, 0.028, 0.02], 3) for f in forks]
        for s in S:
            f = forks[np.argmin(np.linalg.norm(forks - s, axis=1))]
            tw.append(Branch([f, (f + s) / 2 + R.normal(size=3) * 0.04 + [0, 0.1 * lf['hang'], 0], s], [0.016, 0.012, 0.007], 4))
        for b in tw:
            m = tube(b, 5, 0.12, cap=False); parts.append(dict(V=m['V'], F=m['F'], C=np.tile(BARK_MEAN * (0.8 if not lf['hang'] else 0.3), (len(m['V']), 1))))
        base, axis, nrm, L, q = [], [], [], [], []
        for s, dd, rr in zip(S, d, r):
            k = R.integers(*lf['per']); out = norm(dd + [0, 0.5 - lf['hang'] * 0.9, 0]); u = perp(out); v = np.cross(out, u)
            for j in range(k):
                a = j / k * 2 * np.pi + R.random() * 0.5
                ax = norm(u * np.cos(a) + v * np.sin(a) + out * (0.35 + R.random() * 0.4))
                nr = norm(out + R.normal(size=3) * 0.35 + [0, 0.3 + lf['hang'] * 0.6, 0]); nr = norm(nr - ax * np.dot(nr, ax))
                base.append(s + ax * 0.02 * j * lf['hang']); axis.append(ax); nrm.append(nr); L.append(lf['L'][0] + R.random() * lf['L'][1])
                q.append(0.32 * (rr / Rc) + 0.38 * (dd[1] * 0.5 + 0.5) + 0.3 * max(0, np.dot(nr, out)))
        q = np.array(q); ao = 0.7 + 0.3 * np.clip(q, 0, 1)
        qq = np.clip(q ** 1.15 + R.normal(size=len(q)) * 0.08, 0, 1)
        cols = PAL[(qq * (len(PAL) - 1)).astype(int)] * ao[:, None]
        parts.append(leaves_mesh(np.array(base), np.array(axis), np.array(nrm), np.array(L), cols, lf['shape']))
        m = merge(parts)
    ext = max(np.abs(m['V'][:, [0, 2]]).max(), np.abs(m['V'][:, 1]).max()) + 0.04
    return m, ext


# ================================================================== a clumped tree (oak, birch, thorn)
def leafy_kind(name):
    spec = LEAFY[name]; P0 = spec['P']
    if spec['pal'] == 'twig':
        im = load_rgba(spec['bough']); a = im[..., 3] > 0.9; rgb = im[..., :3][a]
        PAL = rgb[np.argsort(rgb @ np.array([0.3, 0.55, 0.15]))]
    else:
        PAL = palette_from(spec['bough'], 'leaf')
    BARK_IMG = np.asarray(Image.open(COVEN_TEX + spec['bark'] + '.webp').convert('RGB').resize((512, 512), Image.LANCZOS)).astype(np.float32) / 255
    BARK_MEAN = BARK_IMG.reshape(-1, 3).mean(0); bh = bark_height(spec['bark'])
    NV = spec['clumpV']
    clumps = [clump_sculpt(spec, 1000 + 17 * i + sum(map(ord, name)), PAL, BARK_MEAN) for i in range(NV)]
    EXT = max(e for _, e in clumps); HWc = EXT * GUT
    log('clump sculpts', [tris(m) for m, _ in clumps], 'reach %.2f' % EXT)
    ncols = 6; nrows = 5     # rows 0-3: front, side, top, underside of each clump; row 4: the two skeletons' far pictures
    atlas = np.zeros((nrows * T, ncols * T, 4), np.float32)
    tile = lambda c, r: (c / ncols, 1 - (r + 1) / nrows, (c + 1) / ncols, 1 - r / nrows)
    variants, sculpts = [], []
    views_c = [dict(c=[0, 0, 0], dir=[0, 0, -1], up=[0, 1, 0], hw=HWc, hh=HWc, w=T, h=T), dict(c=[0, 0, 0], dir=[-1, 0, 0], up=[0, 1, 0], hw=HWc, hh=HWc, w=T, h=T),
               dict(c=[0, 0, 0], dir=[0, -1, 0], up=[0, 0, -1], hw=HWc, hh=HWc, w=T, h=T), dict(c=[0, 0, 0], dir=[0, 1, 0], up=[0, 0, -1], hw=HWc, hh=HWc, w=T, h=T)]
    with BK.Baker() as bk:
        for i, (m, _) in enumerate(clumps):
            ims = bk.run([m], views_c); ims[3] = ims[3][:, ::-1]
            for j, im in enumerate(ims): atlas[j * T:(j + 1) * T, i * T:(i + 1) * T] = clear_border(im)
        for vi, seed in enumerate(spec['seeds']):
            P = dict(P0); branches, tips = grow(P, seed)
            H = tree_height(branches, tips); allp = np.vstack([b.pts for b in branches]); Wr = np.abs(allp[:, [0, 2]]).max() + P['clump']

            def sway_fn(V, H=H, Wr=Wr):
                y = np.clip(V[:, 1] / H, 0, 1); r = np.clip(np.hypot(V[:, 0], V[:, 2]) / Wr, 0, 1)
                return np.stack([0.75 * y ** 1.8 + 0.35 * r ** 1.5, np.zeros(len(V))], 1)

            def leafy(V):
                s = sway_fn(V); s[:, 1] = 1; return s
            R = np.random.default_rng(seed + 50); CL = []
            for p, d, s in tips:
                c = p + norm(d + [0, 0.3, 0]) * s * 0.35
                CL.append(dict(c=c, s=s, rot=R.random() * 2 * np.pi, v=int(R.integers(NV)), flip=R.random() < 0.5))
            for b in branches:
                if b.depth >= 3 and R.random() < spec['fill']:
                    k = len(b.pts) // 2; c = b.pts[k] + np.array([0, 0.25, 0])
                    CL.append(dict(c=c, s=P['clump'] * 0.8 * (0.85 + R.random() * 0.3), rot=R.random() * 2 * np.pi, v=int(R.integers(NV)), flip=R.random() < 0.5))
            # the sculpt: carved limbs and every clump
            bparts = []
            for b in branches:
                sides = [48, 32, 20, 12, 8][b.depth]; step = [0.025, 0.03, 0.04, 0.05, 0.06][b.depth]
                mm = tube(b, sides, step, P=P, height=bh)
                u = (mm['UV'][:, 0] % 1) * 511; v = (mm['UV'][:, 1] % 1) * 511
                bparts.append(dict(V=mm['V'], F=mm['F'], C=BARK_IMG[v.astype(int), u.astype(int)]))
            bark_s = merge(bparts)
            st = tris(bark_s) + sum(tris(clumps[c['v']][0]) for c in CL); sculpts.append(st)
            # the whole tree from far off, for the far cards
            HW = max(Wr, H / 2) * 1.08 + 0.4
            I = np.stack([ymat(c['c'], c['s'], c['rot']).T.reshape(-1) for c in CL])
            meshes = [bark_s] + [dict(clumps[v][0], I=I[[k for k, c in enumerate(CL) if c['v'] == v]]) for v in range(NV) if any(c['v'] == v for c in CL)]
            vi_ = [dict(c=[0, H / 2, 0], dir=[0, 0, -1], up=[0, 1, 0], hw=HW, hh=HW, w=T, h=T), dict(c=[0, H / 2, 0], dir=[-1, 0, 0], up=[0, 1, 0], hw=HW, hh=HW, w=T, h=T),
                   dict(c=[0, H / 2, 0], dir=[0, -1, 0], up=[0, 0, -1], hw=HW, hh=HW, w=T, h=T)]
            ims = bk.run(meshes, vi_)
            for j, im in enumerate(ims): atlas[4 * T:5 * T, (vi * 3 + j) * T:(vi * 3 + j + 1) * T] = clear_border(im)
            del bark_s, meshes
            crown_c = np.array([0, np.mean([c['c'][1] for c in CL]), 0])

            def cards(c, s, rot, v, flip, scale=1.0):
                ca, sa = math.cos(rot), math.sin(rot); ex = np.array([ca, 0, -sa]); ez = np.array([sa, 0, ca]); ey = np.array([0, 1, 0])
                h = HWc * s * scale; fx = -1 if flip else 1
                cs = [card(c, ex * h * fx, ey * h, tile(v, 0), crown_c, leafy), card(c, -ez * h * fx, ey * h, tile(v, 1), crown_c, leafy),
                      card(c, ex * h, -ez * h, tile(v, 2), crown_c, leafy)]
                for k, m in enumerate(cs): m['BK'] = np.tile([0, -1 / nrows if k == 2 else 0], (len(m['V']), 1))
                return cs

            def bark_lod(maxd, sides, step, flare=True):
                return merge([tube(b, sides[b.depth], step[b.depth], P=P if flare else None, sway_fn=sway_fn, uv_tile=1.2) for b in branches if b.depth <= maxd])
            far_t = lambda j: tile(vi * 3 + j, 4)
            fc = np.array([0, H / 2, 0])

            def far_cards(extra=False):
                fs = [card(fc, np.array([HW, 0, 0]), np.array([0, HW, 0]), far_t(0), np.array([0, H * 0.4, 0]), leafy),
                      card(fc, np.array([0, 0, -HW]), np.array([0, HW, 0]), far_t(1), np.array([0, H * 0.4, 0]), leafy),
                      card(np.array([0, crown_c[1] + 0.5, 0]), np.array([HW, 0, 0]), np.array([0, 0, -HW]), far_t(2), np.array([0, H * 0.4, 0]), leafy)]
                return [with_part(m, 1) for m in fs]
            # near: every limb down to the twigs; three cards a clump
            near = merge([with_part(bark_lod(4 if name != 'thorn' else 3, [9, 7, 5, 4, 3], [0.35, 0.4, 0.45, 0.5, 0.6]), 0)] +
                         [with_part(m, 1) for c in CL for m in cards(c['c'], c['s'], c['rot'], c['v'], c['flip'])])
            X = np.array([c['c'] for c in CL]); k = 16 if name == 'oak' else 12; Ck, lab = kmeans(X, min(k, len(X)))
            mids = []
            for i in range(len(Ck)):
                sel = [CL[j] for j in np.where(lab == i)[0]]
                if not sel: continue
                spread = max(np.linalg.norm(np.array([c['c'] for c in sel]) - Ck[i], axis=1).max(), 0.2)
                mids += cards(Ck[i], 1.0, R.random() * 6.28, int(R.integers(NV)), R.random() < 0.5, scale=(spread + sel[0]['s'] * EXT) / EXT * 0.95)
            mid = merge([with_part(bark_lod(1, [5, 4, 3], [0.8, 0.9, 1]), 0)] + [with_part(m, 1) for m in mids])
            far = merge([with_part(merge([tube(branches[0], 3, 3.0, P=None, sway_fn=sway_fn)]), 0)] + far_cards())
            lv = [near, mid, far]
            for l, (m, b) in enumerate(zip(lv, spec['budget'])):
                assert tris(m) <= b, (name, vi, l, tris(m), b)
            variants.append(dict(H=H, Wr=Wr, levels=lv))
            log('skeleton %d: height %.1f m, %d clumps, sculpt %d triangles, game %s' % (seed, H, len(CL), st, [tris(m) for m in lv]))
    return finish(name, spec, atlas, variants, sculpts, BARK_IMG)


def finish(name, spec, atlas, variants, sculpts, BARK_IMG):
    atlas = BK.dilate(atlas)
    BK.to_img(atlas).save(OUT + 'meadow_%s_atlas.png' % name)
    bark = Image.open(COVEN_TEX + spec['bark'] + '.webp').convert('RGB').resize((512, 512), Image.LANCZOS)
    out = dict(name=name, solid=spec['solid'], tex=dict(bark=img_b64(bark, q=82), atlas=img_b64(BK.to_img(atlas), q=88)),
               variants=[dict(H=v['H'], levels=[pack(m, None) for m in v['levels']]) for v in variants])
    json.dump(out, open(OUT + 'meadow_%s.json' % name, 'w'))
    nums = dict(sculpt=sculpts, levels=[[tris(m) for m in v['levels']] for v in variants], heights=[round(v['H'], 1) for v in variants],
                atlas=list(atlas.shape[1::-1]), bark=[512, 512], budget=spec['budget'], seconds=round(time.time() - t0),
                kb=os.path.getsize(OUT + 'meadow_%s.json' % name) // 1024)
    json.dump(nums, open(OUT + 'meadow_%s-numbers.json' % name, 'w'), indent=1)
    log('saved', nums)


# ================================================================== the fir (the pilot's make_fir.py, eight boughs, two skeletons)
def fir_kind():
    spec = dict(bark='shared_bark_pine', solid=0.45, budget=(990, 94, 52))
    NEED = palette_from('shared_bough_fir', 'needle')
    BARK_IMG = np.asarray(Image.open(COVEN_TEX + 'shared_bark_pine.webp').convert('RGB').resize((512, 512), Image.LANCZOS)).astype(np.float32) / 255
    BARK_MEAN = BARK_IMG.reshape(-1, 3).mean(0); bh = bark_height('shared_bark_pine')
    BL = 2.7; DROOP = [0.15, 0.25, 0.1, 0.3, 0.2, 0.12, 0.28, 0.18]

    def axis_curve(t, droop):
        x = t * BL
        yy = -droop * BL * (0.42 * np.sin(np.pi * t * 0.85)) * 0.8 + 0.18 * t ** 3 * BL * 0.25
        return np.stack([x, yy - droop * 0.25 * t * BL, np.zeros_like(t)], -1)

    def needles(base, d, n_len, cols):
        side = norm(np.cross(d, [0, 1, 0]) + 1e-4); up = norm(np.cross(side, d)); w = 0.0032
        a = base + side * w; b = base - side * w; c = base + d * n_len[:, None]; e = base + d * (n_len[:, None] * 0.5) + up * 0.002
        V = np.stack([a, b, c, e], 1).reshape(-1, 3)
        F = (np.array([[0, 1, 2], [0, 3, 1]])[None] + (np.arange(len(base)) * 4)[:, None, None]).reshape(-1, 3)
        return dict(V=V, F=F, C=np.repeat(cols, 4, 0))

    def bough_sculpt(seed, droop):
        Rb = np.random.default_rng(seed); t = np.linspace(0, 1, 40); A = axis_curve(t, droop); parts = []
        m = tube(Branch(A, np.linspace(0.028, 0.006, 40), 2), 6, 0.05, cap=False); parts.append(dict(V=m['V'], F=m['F'], C=np.tile(BARK_MEAN * 0.85, (len(m['V']), 1))))
        shoots = []
        for ti in np.arange(0.04, 0.97, 0.03):
            p = A[int(ti * 39)]; tang = norm(A[min(39, int(ti * 39) + 1)] - A[max(0, int(ti * 39) - 1)])
            for sg in (-1, 1):
                if Rb.random() < 0.12: continue
                Ls = (0.5 * (1 - ti) ** 0.8 + 0.1) * (0.8 + Rb.random() * 0.4)
                d = norm(tang * 0.75 + np.array([0, -0.08 - 0.1 * Rb.random(), sg * 0.9])); shoots.append((p, d, Ls))
                for j, tj in enumerate((0.2, 0.4, 0.6, 0.8)):
                    q = p + d * Ls * tj
                    d2 = norm(d * 0.5 + np.array([0, -0.6 - 0.4 * Rb.random(), 0]) + norm(np.cross(d, [0, 1, 0])) * 0.55 * (1 if j % 2 else -1))
                    shoots.append((q, d2, min(0.3, Ls * 0.6 * (1 - tj * 0.4))))
        shoots.append((A[-1], norm(A[-1] - A[-3]), 0.18))
        nb, nd, nl, qq = [], [], [], []
        for p, d, Ls in shoots:
            k = max(6, int(Ls / 0.0028)); s = np.linspace(0, 1, k); base = p + d * (s * Ls)[:, None]
            ang = Rb.random(k) * 2 * np.pi; u = perp(d); v = np.cross(d, u)
            around = u * np.cos(ang)[:, None] + v * np.sin(ang)[:, None]; around[:, 1] = np.abs(around[:, 1]) * 0.6 + around[:, 1] * 0.4
            nd_ = norm(d * 0.55 + around)
            nb.append(base); nd.append(nd_); nl.append(0.03 + Rb.random(k) * 0.015)
            qq.append(np.clip(0.22 + 0.3 * s ** 2.2 + 0.25 * (nd_[:, 1] * 0.5 + 0.5) + Rb.normal(size=k) * 0.07, 0, 1))
        nb, nd, nl, qq = np.vstack(nb), np.vstack(nd), np.concatenate(nl), np.concatenate(qq)
        parts.append(needles(nb, nd, nl, np.clip(NEED[(qq * (len(NEED) - 1)).astype(int)] * 1.3, 0, 1)))
        return merge(parts)

    NVb = 8
    VAR = [bough_sculpt(200 + i, DROOP[i]) for i in range(NVb)]
    log('bough sculpts', [tris(m) for m in VAR])
    HWb, XC = 1.49, 1.45; TW, TH = 512, 224; HHt = HWb * TH / TW
    ncols, W_, H_ = 2, 1024, 4 * TH + 2 * 256       # 8 bough tops (2 x 4), then the two skeletons' far pictures (4 x 2 tiles of 256)
    atlas = np.zeros((H_, W_, 4), np.float32)
    btile = lambda v: ((v % 2) * TW / W_, 1 - ((v // 2) + 1) * TH / H_, ((v % 2) + 1) * TW / W_, 1 - (v // 2) * TH / H_)
    ftile = lambda j: ((j % 4) * 256 / W_, 1 - (4 * TH + (j // 4 + 1) * 256) / H_, ((j % 4) + 1) * 256 / W_, 1 - (4 * TH + (j // 4) * 256) / H_)
    variants, sculpts = [], []
    SK = [dict(seed=3, H=14.5, LMAX=3.5, WH=0.5), dict(seed=8, H=13.2, LMAX=3.2, WH=0.47)]
    with BK.Baker() as bk:
        for i, m in enumerate(VAR):
            im = bk.run([m], [dict(c=[XC, 0, 0], dir=[0, -1, 0], up=[0, 0, -1], hw=HWb * GUT ** 0, hh=HHt, w=TW, h=TH)])[0]
            atlas[(i // 2) * TH:(i // 2 + 1) * TH, (i % 2) * TW:(i % 2 + 1) * TW] = clear_border(im)
        for vi, sk in enumerate(SK):
            R = np.random.default_rng(sk['seed']); H = sk['H']; Y0 = 1.4; Wr = sk['LMAX'] + 0.4
            trunk = Branch([[0, -0.45, 0], [0.03, H * 0.3, -0.02], [0, H * 0.65, 0.02], [0, H + 0.2, 0]], [0.34, 0.24, 0.13, 0.02], 0)
            P = dict(flare=dict(a=0.9, h=0.35, y0=-0.2, ph=1.0 + vi), lobes=6)

            def sway_fn(V, H=H, Wr=Wr):
                y = np.clip(V[:, 1] / H, 0, 1); r = np.clip(np.hypot(V[:, 0], V[:, 2]) / Wr, 0, 1)
                return np.stack([0.6 * y ** 2.0 + 0.45 * r ** 1.4, np.zeros(len(V))], 1)

            def leafy(V):
                s = sway_fn(V); s[:, 1] = 1; return s
            boughs = []; y = Y0; w = 0
            while y < H - 0.7:
                f = (y - Y0) / (H - Y0); L = sk['LMAX'] * (1 - f) ** 0.95 + 0.35; n = 5 if f < 0.75 else 4; a0 = w * 2.399
                for k in range(n):
                    a = a0 + k * 2 * math.pi / n + (R.random() - 0.5) * 0.4
                    boughs.append(dict(y=y + (R.random() - 0.5) * 0.12, a=a, L=L * (0.88 + R.random() * 0.24), v=int(R.integers(NVb))))
                y += sk['WH'] * (1 - 0.35 * f); w += 1

            def place(bo):
                s = bo['L'] / BL; ca, sa = math.cos(bo['a']), math.sin(bo['a'])
                M = np.eye(4); M[:3, :3] = np.array([[ca, 0, -sa], [0, 1, 0], [sa, 0, ca]]) * s
                M[:3, 3] = [ca * np.interp(bo['y'], [0, H], [0.24, 0.02]), bo['y'], sa * np.interp(bo['y'], [0, H], [0.24, 0.02])]
                return M
            tr = tube(trunk, 48, 0.03, P=P, height=bh); u = (tr['UV'][:, 0] % 1) * 511; v = (tr['UV'][:, 1] % 1) * 511
            trunk_s = dict(V=tr['V'], F=tr['F'], C=BARK_IMG[v.astype(int), u.astype(int)])
            st = tris(trunk_s) + sum(tris(VAR[b['v']]) for b in boughs); sculpts.append(st)
            HW = (max(Wr, H / 2) + 0.3) * 1.06
            I = np.stack([place(b).T.reshape(-1) for b in boughs])
            meshes = [trunk_s] + [dict(VAR[v], I=I[[k for k, b in enumerate(boughs) if b['v'] == v]]) for v in range(NVb) if any(b['v'] == v for b in boughs)]
            ims = bk.run(meshes, [dict(c=[0, H / 2, 0], dir=[0, 0, -1], up=[0, 1, 0], hw=HW, hh=HW, w=256, h=256), dict(c=[0, H / 2, 0], dir=[-1, 0, 0], up=[0, 1, 0], hw=HW, hh=HW, w=256, h=256),
                                  dict(c=[0, H / 2, 0], dir=[0, -1, 0], up=[0, 0, -1], hw=HW, hh=HW, w=256, h=256)])
            for j, im in enumerate(ims):
                jj = vi * 3 + j; r0 = 4 * TH + (jj // 4) * 256; c0 = (jj % 4) * 256
                atlas[r0:r0 + 256, c0:c0 + 256] = clear_border(im)
            CROWN = np.array([0, H * 0.4, 0])

            def bough_cards(bo, stations):
                M = place(bo); out = []
                for ri, roll in enumerate((0.62, -0.62)):
                    uvr = btile(bo['v']); stn = stations if ri == 0 else 2
                    tx = np.linspace(XC - HWb, XC + HWb, stn); Ay = axis_curve(np.clip(tx / BL, 0, 1), DROOP[bo['v']])[:, 1]
                    V, UV = [], []
                    for k in range(stn):
                        for sg in (-1, 1):
                            lp = np.array([tx[k], Ay[k] + sg * HHt * math.sin(roll), sg * HHt * math.cos(roll)])
                            V.append((M @ np.append(lp, 1))[:3]); UV.append([uvr[0] + (uvr[2] - uvr[0]) * k / (stn - 1), uvr[1] + (uvr[3] - uvr[1]) * (0.5 - 0.5 * sg)])
                    V = np.array(V); F = []
                    for k in range(stn - 1):
                        a, b, c, d = 2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 3; F += [[a, c, b], [b, c, d]]
                    out.append(with_part(dict(V=V, N=norm(norm(V - CROWN) * 0.7 + np.array([0, 0.45, 0])), UV=np.array(UV), F=np.array(F), S=leafy(V)), 1))
                return out
            fc = np.array([0, H / 2, 0])
            ft = lambda j: ftile(vi * 3 + j)
            far = [card(fc, np.array([HW, 0, 0]), np.array([0, HW, 0]), ft(0), CROWN, leafy), card(fc, np.array([0, 0, -HW]), np.array([0, HW, 0]), ft(1), CROWN, leafy),
                   card(np.array([0, H * 0.3, 0]), np.array([HW, 0, 0]), np.array([0, 0, -HW]), ft(2), CROWN, leafy)]
            d45 = np.array([HW, 0, HW]) * 0.7071; e45 = np.array([HW, 0, -HW]) * 0.7071
            mid_c = far + [card(fc, d45, np.array([0, HW, 0]), ft(0), CROWN, leafy), card(fc, e45, np.array([0, HW, 0]), ft(1), CROWN, leafy)]
            near = merge([with_part(tube(trunk, 6, 1.5, P=P, sway_fn=sway_fn, uv_tile=1.0), 0)] + sum([bough_cards(b, 3 if b['y'] < H * 0.45 else 2) for b in boughs], []))
            mid = merge([with_part(tube(trunk, 3, 20, P=None, sway_fn=sway_fn), 0)] + [with_part(m, 1) for m in mid_c])
            farm = merge([with_part(m, 1) for m in far])
            lv = [near, mid, farm]
            for l, (m, b) in enumerate(zip(lv, spec['budget'])): assert tris(m) <= b, ('fir', vi, l, tris(m), b)
            variants.append(dict(H=H, levels=lv))
            log('skeleton %d: height %.1f, %d boughs, sculpt %d, game %s' % (sk['seed'], H, len(boughs), st, [tris(m) for m in lv]))
    return finish('fir', spec, atlas, variants, sculpts, BARK_IMG)


if __name__ == '__main__':
    if KIND == 'fir': fir_kind()
    else: leafy_kind(KIND)
