"""Build the prop kit: 16 faceted props matched to Chris's paintings, as .glb files in assets/3d/props/, and the list
assets/3d/props/props.json (name, size, triangles, which paintings show it).

Run:  python3 tools/props/build_props.py            (about two seconds; tools/props/run_all.sh does everything)
Each prop is built from its parts the way the paintings draw it: frame beams, boards, iron bands and their rivets,
rope with its twisted strands. Colours: tools/props/palette.json, read off the paintings by tools/props/palette.py.
"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import Prop, T, R, S, ap, norm

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/'
OUT = ROOT + 'assets/3d/props/'
TAU = 2 * np.pi
FRONT = {'+z': 0, '+x': np.pi / 2, '-z': np.pi, '-x': -np.pi / 2}     # turn about y that brings +z to each face


def clip(p0, p1, x0, x1, y0, y1):
    """the part of the segment p0-p1 inside a rectangle (Liang-Barsky), or None"""
    t0, t1 = 0.0, 1.0; dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    for p, q in ((-dx, p0[0] - x0), (dx, x1 - p0[0]), (-dy, p0[1] - y0), (dy, y1 - p0[1])):
        if abs(p) < 1e-12:
            if q < 0: return None
        else:
            r = q / p
            if p < 0: t0 = max(t0, r)
            else: t1 = min(t1, r)
    if t0 >= t1: return None
    return (p0[0] + t0 * dx, p0[1] + t0 * dy), (p0[0] + t1 * dx, p0[1] + t1 * dy)


def bar(p, a, b, w, d, X, mat, t=0.0):
    """a flat strip from a to b (points in a face's x, y), w wide, d thick, standing out of the face along +z"""
    a, b = np.asarray(a, float), np.asarray(b, float); L = np.linalg.norm(b - a); ang = np.arctan2(*(b - a)[::-1])
    m = (a + b) / 2
    p.box([L, w, d], X @ T(m[0], m[1], d / 2) @ R('z', ang), mat, t)


def star(r1, r0, n=8, rot=np.pi / 2):
    return [((r1 if k % 2 == 0 else r0) * np.cos(rot + k * np.pi / n), (r1 if k % 2 == 0 else r0) * np.sin(rot + k * np.pi / n)) for k in range(2 * n)]


def ring(p, r0, r1, y, n, mat, X=np.eye(4), up=True, t=0.0, phase=0.0):
    """a flat ring (the top of a band, the rim of a barrel), facing up or down"""
    A = phase + np.arange(n + 1) * TAU / n
    for j in range(n):
        q = [[r0 * np.sin(A[j]), y, r0 * np.cos(A[j])], [r1 * np.sin(A[j]), y, r1 * np.cos(A[j])],
             [r1 * np.sin(A[j + 1]), y, r1 * np.cos(A[j + 1])], [r0 * np.sin(A[j + 1]), y, r0 * np.cos(A[j + 1])]]
        p.poly(ap(X, q), mat, ap(X, [0, y + (-1 if up else 1), 0])[0], t)


def lathe_in(p, prof, n, X, mat, t=0.0, phase=0.0):
    """the inside wall of a turned shape (seen looking into a bucket or over a barrel's rim)"""
    A = phase + np.arange(n + 1) * TAU / n
    for i in range(len(prof) - 1):
        (r0, y0), (r1, y1) = prof[i], prof[i + 1]
        for j in range(n):
            q = [[r0 * np.sin(A[j]), y0, r0 * np.cos(A[j])], [r0 * np.sin(A[j + 1]), y0, r0 * np.cos(A[j + 1])],
                 [r1 * np.sin(A[j + 1]), y1, r1 * np.cos(A[j + 1])], [r1 * np.sin(A[j]), y1, r1 * np.cos(A[j])]]
            q = ap(X, q); c = q.mean(0); axis = ap(X, [0, (y0 + y1) / 2, 0])[0]
            p.poly(q, mat, c + (c - axis), t)                   # facing the axis


def helix(cx, cz, r, y0, y1, turns, n_per=26, a0=0.0, wob=0.0, rng=None):
    k = int(turns * n_per) + 1; s = np.linspace(0, 1, k)
    a = a0 + s * turns * TAU; rr = r * (1 + (wob * np.sin(s * 17.3) if wob else 0))
    return np.stack([cx + rr * np.sin(a), y0 + s * (y1 - y0), cz + rr * np.cos(a)], 1)


# ---------------------------------------------------------------------------------------------------------- crates
def crate(name='crate', W=0.9, H=0.8, D=0.75, braced=False, seed=3):
    """a shipping crate: a timber frame on every edge, boards between, iron corner plates with rivets, a brass hasp.
    Plain: as in front of the map shop (harbour), the shop, the inn and the airship. Braced: the boards run across and a
    diagonal brace crosses each side, as in the stacks by the inn stairs (harbour) and the shop's back wall."""
    p = Prop(name, seed); fr = 0.075; bev = 0.012; rng = np.random.default_rng(seed)
    p.box([W - 0.03, H - 0.03, D - 0.03], T(0, H / 2, 0), 'wood', t=-0.42)           # the dark inside, seen between boards
    hx, hz = W / 2 - fr / 2, D / 2 - fr / 2
    for sx in (-1, 1):
        for sz in (-1, 1): p.cbox([fr, H, fr], bev, T(sx * hx, H / 2, sz * hz), 'wood', 0.08)
    for y in (fr / 2, H - fr / 2):
        for sz in (-1, 1): p.cbox([W - 2 * fr + 0.004, fr, fr], bev, T(0, y, sz * hz), 'wood', 0.16)
        for sx in (-1, 1): p.cbox([fr, fr, D - 2 * fr + 0.004], bev, T(sx * hx, y, 0), 'wood', 0.16)
    # the boards on the four sides: each face drawn as if it were the front (+z), then turned into place
    for face, (fw, fd) in {'+z': (W, D), '-z': (W, D), '+x': (D, W), '-x': (D, W)}.items():
        X = R('y', FRONT[face]) @ T(0, 0, fd / 2 - 0.022)
        x0, x1, y0, y1 = -fw / 2 + fr, fw / 2 - fr, fr, H - fr
        if not braced:
            n = 4 if fw > 0.8 else 3; bw = (x1 - x0) / n
            for k in range(n):
                p.box([bw - 0.012, y1 - y0, 0.024], X @ T(x0 + bw * (k + 0.5), (y0 + y1) / 2, 0.012), 'wood', float(rng.normal(0, 0.09)))
        else:
            n = 3; bh = (y1 - y0) / n
            for k in range(n):
                p.box([x1 - x0, bh - 0.012, 0.024], X @ T(0, y0 + bh * (k + 0.5), 0.012), 'wood', float(rng.normal(0, 0.09)))
            s = clip((x0 - 1, y0 - 1 * (y1 - y0) / (x1 - x0)), (x1 + 1, y1 + 1 * (y1 - y0) / (x1 - x0)), x0, x1, y0, y1)
            bar(p, s[0], s[1], 0.075, 0.022, X @ T(0, 0, 0.022), 'wood', 0.12)
    # the lid: boards running left to right
    n = 3; bd = (D - 2 * fr) / n
    for k in range(n):
        p.box([W - 2 * fr, 0.024, bd - 0.012], T(0, H - 0.022 + 0.012, -D / 2 + fr + bd * (k + 0.5)), 'wood', float(rng.normal(0.05, 0.09)))
    # iron plates over the eight corners, three faces each, two rivets a plate
    pl, th = 0.12, 0.008
    for sx in (-1, 1):
        for sy in (0, 1):
            for sz in (-1, 1):
                cx, cy, cz = sx * W / 2, sy * H, sz * D / 2; dy = 1 if sy == 0 else -1
                p.box([th, pl, pl], T(cx + sx * th / 2, cy + dy * pl / 2, cz - sz * pl / 2), 'iron', 0.05)
                p.box([pl, pl, th], T(cx - sx * pl / 2, cy + dy * pl / 2, cz + sz * th / 2), 'iron', 0.05)
                p.box([pl, th, pl], T(cx - sx * pl / 2, cy - dy * th / 2 + (0 if sy else 0), cz - sz * pl / 2), 'iron', 0.1)
                p.stud([cx + sx * th, cy + dy * pl * 0.6, cz - sz * pl * 0.55], [sx, 0, 0])
                p.stud([cx - sx * pl * 0.55, cy + dy * pl * 0.6, cz + sz * th], [0, 0, sz])
    if not braced:                                                                   # the brass hasp, front middle
        p.box([0.07, 0.15, 0.01], T(0, H - 0.09, D / 2 + 0.005), 'brass', 0.1)
        p.box([0.03, 0.04, 0.02], T(0, H - 0.15, D / 2 + 0.012), 'brass', 0.2)
        p.stud([0, H - 0.04, D / 2 + 0.01], [0, 0, 1], 0.01, 'brass')
    return p


# --------------------------------------------------------------------------------------------------------- barrels
def barrel(name='barrel', H=0.86, Rm=0.31, Re=0.25, staves=16, hoops=((0.06, 0.05), (0.27, 0.045), (0.73, 0.045), (0.94, 0.05)), seed=5):
    """a cask: bellied staves with dark seams between them, iron hoops with rivets, a boarded lid sunk below the rim"""
    p = Prop(name, seed); rng = np.random.default_rng(seed)
    r = lambda y: Re + (Rm - Re) * (1 - (2 * y / H - 1) ** 2)
    ys = np.linspace(0, H, 9); prof = [(r(y), y) for y in ys]
    w = TAU / staves; A = []
    for k in range(staves): A += [k * w, k * w + w * 0.92]
    A.append(TAU); tj = rng.normal(0, 0.1, staves)
    p.lathe(prof, None, angles=A, rscale=lambda j: 1.0 if j % 2 == 0 else 0.988,
            tfn=lambda i, j: (tj[j // 2] if j % 2 == 0 else -0.5), mat='wood_dark', cap=(True, False))
    # the rim and the lid, sunk 3 cm
    ring(p, Re * 0.9, Re, H, staves, 'wood_dark', t=0.05)
    lathe_in(p, [(Re * 0.9, H - 0.03), (Re * 0.9, H)], staves, np.eye(4), 'wood_dark', t=-0.35)
    n = 20; A2 = np.arange(n + 1) * TAU / n; rl = Re * 0.9; yl = H - 0.03
    for j in range(n):                                    # the lid in four boards
        q = [[0, yl, 0], [rl * np.sin(A2[j]), yl, rl * np.cos(A2[j])], [rl * np.sin(A2[j + 1]), yl, rl * np.cos(A2[j + 1])]]
        bx = np.mean([v[0] for v in q]); band = int(np.clip((bx / rl + 1) * 2, 0, 3))
        p.poly(q, 'wood_dark', [0, yl - 1, 0], (0.05, -0.08, 0.1, -0.02)[band])
    for f, hh in hoops:                                   # the iron hoops
        y0, y1 = f * H - hh / 2, f * H + hh / 2
        p.lathe([(r(y0) + 0.01, y0), (r(y1) + 0.01, y1)], 24, mat='iron', cap=(False, False), t=0.05)
        ring(p, r(y1) - 0.002, r(y1) + 0.01, y1, 24, 'iron', t=0.1)
        ring(p, r(y0) - 0.002, r(y0) + 0.01, y0, 24, 'iron', up=False)
        for k in range(6):
            a = k * TAU / 6 + 0.3; rr = r(f * H) + 0.012
            p.stud([rr * np.sin(a), f * H, rr * np.cos(a)], [np.sin(a), 0, np.cos(a)], 0.01)
    return p


def keg():
    return barrel('keg', H=0.52, Rm=0.21, Re=0.17, staves=12, hoops=((0.1, 0.045), (0.9, 0.045)), seed=6)


# --------------------------------------------------------------------------------------------------------- lantern
def lantern(name='lantern', seed=7):
    """a brass lantern: a stepped foot, four corner posts, glowing glass behind a diamond lattice, a sloped roof, a
    knob and a ring to carry it. The empty node 'light' sits on the flame."""
    p = Prop(name, seed)
    p.cbox([0.2, 0.03, 0.2], 0.007, T(0, 0.015, 0), 'brass', 0.0)
    p.cbox([0.17, 0.025, 0.17], 0.006, T(0, 0.0425, 0), 'brass', 0.08)
    g0, g1, gw = 0.055, 0.265, 0.14
    p.box([gw - 0.006, g1 - g0, gw - 0.006], T(0, (g0 + g1) / 2, 0), 'glass', emit=0.78)
    for sx in (-1, 1):
        for sz in (-1, 1): p.box([0.018, g1 - g0 + 0.012, 0.018], T(sx * gw / 2, (g0 + g1) / 2, sz * gw / 2), 'brass', 0.05)
    hw, hh = gw / 2 - 0.009, (g1 - g0) / 2 - 0.004
    for face in FRONT:
        X = R('y', FRONT[face]) @ T(0, (g0 + g1) / 2, gw / 2 - 0.003)
        sl = (2 * hh / 3) / (hw)                            # two diamonds across, three up
        for k in range(-3, 4):
            for sgn in (1, -1):
                c = k * hw * 1.0
                s = clip((c - 1, -sgn * sl), (c + 1, sgn * sl), -hw, hw, -hh, hh)
                if s: bar(p, s[0], s[1], 0.007, 0.005, X, 'brass', -0.15)
    p.cbox([0.175, 0.02, 0.175], 0.005, T(0, g1 + 0.01, 0), 'brass', 0.05)
    roof = [[x, g1 + 0.02, z] for x in (-0.09, 0.09) for z in (-0.09, 0.09)] + [[x, g1 + 0.1, z] for x in (-0.035, 0.035) for z in (-0.035, 0.035)]
    p.hull(roof, mat='brass', t=0.05)
    p.cbox([0.06, 0.03, 0.06], 0.006, T(0, g1 + 0.115, 0), 'brass', 0.0)
    p.lathe([(0.0, g1 + 0.13), (0.018, g1 + 0.135), (0.024, g1 + 0.15), (0.016, g1 + 0.168), (0.0, g1 + 0.175)], 8, mat='brass', t=0.1, cap=(False, False))
    hp = [[0.03 * np.sin(a), g1 + 0.2 + 0.03 * np.cos(a), 0] for a in np.linspace(0, TAU, 13)]
    p.tube(hp, 0.005, 5, mat='brass', strands=0, caps=False)
    p.lathe([(0.02, g0), (0.02, g0 + 0.06)], 8, mat='parchment', cap=(False, True), emit=0.72)            # the candle
    p.hull([[0, g0 + 0.06, 0], [0, g0 + 0.115, 0]] + [[0.012 * np.sin(a), g0 + 0.08, 0.012 * np.cos(a)] for a in np.arange(5) * TAU / 5], mat='glass', emit=1.0)
    p.node('light', [0, g0 + 0.085, 0])
    return p


def paper_lantern(name='paper-lantern', seed=8):
    """a round paper lantern hanging on a cord, ribbed, glowing, with a tassel. Its origin is where the cord is hung;
    the empty node 'light' is its middle."""
    p = Prop(name, seed); h = 0.38; rmax = 0.2; top = -0.26
    ys = np.linspace(0, h, 9); prof = [(max(0.06, rmax * np.sin(np.pi * y / h)), top - h + y) for y in ys]
    prof[0] = (0.06, top - h); prof[-1] = (0.06, top)
    n = 12; w = TAU / n; A = []
    for k in range(n): A += [k * w, k * w + w * 0.86]
    A.append(TAU)
    p.lathe(prof, None, angles=A, rscale=lambda j: 1.0 if j % 2 == 0 else 1.012, mat='paper',
            tfn=lambda i, j: (0.22 * np.sin(np.pi * (i + 0.5) / 8) - 0.12) if j % 2 == 0 else -0.4, emit=0.55, cap=(False, False))
    for y0, y1 in ((top - h - 0.02, top - h + 0.012), (top - 0.012, top + 0.02)):
        p.lathe([(0.068, y0), (0.068, y1)], 10, mat='wood_dark', cap=(True, True), t=0.05)
    p.tube([[0, 0, 0], [0, top + 0.02, 0]], 0.006, 5, mat='rope', strands=0)
    p.lathe([(0.0, top - h - 0.2), (0.035, top - h - 0.17), (0.022, top - h - 0.06), (0.012, top - h - 0.03), (0.012, top - h - 0.02)], 8, mat='banner', t=0.25, cap=(False, True))
    p.node('light', [0, top - h / 2, 0])
    return p


# ---------------------------------------------------------------------------------------------------- posts, rope
def mooring_post(name='mooring-post', H=0.66, w=0.27, seed=9):
    """a squared timber post with its corners planed off and a rounded, darker top, rope lashed round its neck"""
    p = Prop(name, seed); rng = np.random.default_rng(seed); r = w / 2 / np.cos(np.pi / 8)
    tj = rng.normal(0, 0.1, 8)
    p.lathe([(r, 0), (r, H * 0.55), (r * 0.98, H - 0.07), (r * 0.86, H - 0.02), (r * 0.55, H)], 8, phase=np.pi / 8,
            mat='wood_dark', tfn=lambda i, j: tj[j] + (-0.1 if i >= 3 else 0), cap=(False, True))
    hx = helix(0, 0, r + 0.022, H - 0.27, H - 0.14, 3.2, 40, a0=0.4)
    p.tube(hx, 0.022, 6, mat='rope', t=0.1)
    end = hx[-1]
    tail = [end + [0.02 * k, -0.05 * k * k - 0.02 * k, 0.03 * k] for k in np.linspace(0, 1.9, 9)]
    tail = [[x, max(0.02, y), z] for x, y, z in tail]
    p.tube(tail, 0.02, 6, mat='rope', t=0.1)
    return p


def rope_coil(name='rope-coil', seed=10):
    """a coil of heavy rope, loops stacked on each other, the loose end running off across the floor"""
    p = Prop(name, seed); rr = 0.042
    pts = helix(0, 0, 0.26, rr, rr + 3.2 * rr * 1.5, 3.2, 52, a0=0.0, wob=0.04)
    inner = helix(0, 0, 0.16, rr, rr * 1.1, 1.0, 36, a0=0.0)
    p.tube(pts, rr, 6, mat='rope', t=0.1)
    p.tube(inner, rr * 0.95, 6, mat='rope', t=-0.05)
    a = 0.0; s = np.linspace(0, 1, 16)
    tail = np.stack([0.26 * np.sin(a) + 0.45 * s, np.full_like(s, rr), 0.26 * np.cos(a) + 0.12 * s + 0.05 * np.sin(s * 5)], 1)
    p.tube(tail, rr, 6, mat='rope', t=0.1)
    return p


def bollard(name='bollard', seed=11):
    """a quay bollard: a squat dark post with a copper dome cap, rope turned round its neck"""
    p = Prop(name, seed)
    p.lathe([(0.17, 0), (0.17, 0.04), (0.135, 0.07), (0.125, 0.29), (0.14, 0.32)], 14, mat='wood_dark', cap=(False, False), tfn=lambda i, j: (j % 3 - 1) * 0.07)
    p.lathe([(0.14, 0.32), (0.185, 0.335), (0.19, 0.36), (0.175, 0.4), (0.14, 0.44), (0.085, 0.47), (0.03, 0.48), (0.0, 0.482)], 14, mat='copper', cap=(True, False), t=0.05)
    p.lathe([(0.028, 0.48), (0.028, 0.5), (0.0, 0.51)], 8, mat='copper', t=0.15, cap=(False, False))
    p.tube(helix(0, 0, 0.155, 0.11, 0.22, 2.4, 44, a0=1.0), 0.026, 6, mat='rope', t=0.1)
    s = np.linspace(0, 1, 16)
    p.tube(np.stack([0.155 * np.sin(1.0) - 0.5 * s, 0.11 - 0.09 * s ** 0.5, 0.155 * np.cos(1.0) + 0.25 * s], 1), 0.026, 6, mat='rope', t=0.1)
    return p


def stone_post(name='stone-post', seed=12):
    """a dressed stone post: a foot, three courses, a cap and a low point, a gold star cut in its face"""
    p = Prop(name, seed)
    p.cbox([0.52, 0.14, 0.52], 0.03, T(0, 0.07, 0), 'plinth', 0.0)
    for k, tt in enumerate((0.04, -0.06, 0.06)):
        p.cbox([0.4, 0.235, 0.4], 0.018, T(0, 0.14 + 0.24 * k + 0.12, 0), 'plinth', tt)
    p.cbox([0.5, 0.09, 0.5], 0.025, T(0, 0.905, 0), 'plinth', 0.05)
    p.hull([[x, 0.95, z] for x in (-0.21, 0.21) for z in (-0.21, 0.21)] + [[x, 1.05, z] for x in (-0.06, 0.06) for z in (-0.06, 0.06)], mat='plinth', t=0.08)
    p.prism(star(0.095, 0.035), 0.012, T(0, 0.5, 0.2 + 0.006), 'gold', 0.1)
    return p


# ------------------------------------------------------------------------------------------------- containers
def scroll_bucket(name='scroll-bucket', seed=13):
    """a tall metal bucket with brass bands, full of rolled maps"""
    p = Prop(name, seed); rng = np.random.default_rng(seed); H = 0.42
    p.lathe([(0.13, 0), (0.14, H)], 14, mat='iron', cap=(False, False), t=0.05, tfn=lambda i, j: (j % 2) * 0.05)
    lathe_in(p, [(0.13, H * 0.6), (0.137, H)], 14, np.eye(4), 'iron', -0.3)
    ring(p, 0.0, 0.132, H * 0.6, 14, 'iron', t=-0.5)
    ring(p, 0.135, 0.15, H, 14, 'brass', t=0.1)
    for y in (0.05, H - 0.06):
        rr = 0.13 + 0.01 * y / H
        p.lathe([(rr + 0.008, y - 0.02), (rr + 0.008, y + 0.02)], 14, mat='brass', cap=(False, False), t=0.05)
        ring(p, rr, rr + 0.008, y + 0.02, 14, 'brass', t=0.12)
    for k, (ang, rad, L, tilt, rs) in enumerate([(0.3, 0.06, 0.62, 0.10, 0.034), (2.1, 0.07, 0.55, 0.16, 0.03), (4.0, 0.065, 0.66, 0.12, 0.036),
                                                (1.2, 0.0, 0.7, 0.03, 0.035), (5.2, 0.07, 0.5, 0.2, 0.03), (3.1, 0.075, 0.6, 0.18, 0.032)]):
        X = T(rad * np.sin(ang), 0.06, rad * np.cos(ang)) @ R('y', ang) @ R('x', tilt)
        p.lathe([(rs, 0), (rs, L)], 8, X, 'parchment', cap=(False, False), t=float(rng.normal(0.05, 0.05)), tfn=lambda i, j: (0.12 if j in (1, 2) else 0) - (0.15 if j in (5, 6) else 0))
        ring(p, rs * 0.35, rs, L, 8, 'parchment', X, t=0.2)
        ring(p, 0, rs * 0.35, L, 8, 'parchment', X, t=-0.25)
        if k % 2 == 0:
            p.lathe([(rs + 0.004, L * 0.72), (rs + 0.004, L * 0.77)], 8, X, 'banner', cap=(False, False), t=0.15)
    return p


def chest(name='chest', W=0.72, H=0.36, D=0.44, seed=14):
    """a wooden chest with a rounded lid, iron straps over it, iron corners and a brass lock"""
    p = Prop(name, seed); rng = np.random.default_rng(seed)
    p.box([W, H, D], T(0, H / 2, 0), 'wood', -0.4)
    for face, (fw, fd) in {'+z': (W, D), '-z': (W, D), '+x': (D, W), '-x': (D, W)}.items():
        X = R('y', FRONT[face]) @ T(0, 0, fd / 2)
        for k in range(3):
            p.box([fw - 0.01, H / 3 - 0.01, 0.016], X @ T(0, H / 3 * (k + 0.5), 0.008), 'wood', float(rng.normal(0, 0.09)))
    ry = 0.15; segs = 8; rz = D / 2 + 0.008; a = np.linspace(0, np.pi, segs + 1)
    arc = lambda rz_, ry_: [(rz_ * np.cos(t), H + ry_ * np.sin(t)) for t in a]
    def lid(x0, x1, rz_, ry_, mat, tt, caps):
        pts = arc(rz_, ry_); mid = [(x0 + x1) / 2, H, 0]
        for i in range(segs):
            (z0, y0), (z1, y1) = pts[i], pts[i + 1]
            p.poly([[x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1]], mat, mid, tt + (0.06 if i % 2 else -0.04))
        if caps:
            for x in (x0, x1): p.poly([[x, y, z] for z, y in pts], mat, mid, tt - 0.05)
    lid(-W / 2, W / 2, rz, ry, 'wood', 0.05, True)
    for sx in (-0.3, 0.3):                                      # iron straps: over the lid and down the front
        lid(sx * W - 0.03, sx * W + 0.03, rz + 0.008, ry + 0.008, 'iron', 0.05, True)
        p.box([0.06, H, 0.01], T(sx * W, H / 2, D / 2 + 0.013), 'iron', 0.0)
        p.box([0.06, H, 0.01], T(sx * W, H / 2, -D / 2 - 0.013), 'iron', 0.0)
        for y in (0.06, H / 2, H - 0.06): p.stud([sx * W, y, D / 2 + 0.018], [0, 0, 1], 0.01)
    p.box([W + 0.012, 0.035, D + 0.03], T(0, H - 0.01, 0), 'iron', 0.02)            # the iron rim where the lid meets the box
    for sx in (-1, 1):
        for sz in (-1, 1): p.box([0.03, H, 0.03], T(sx * (W / 2 - 0.005), H / 2, sz * (D / 2 + 0.003)), 'iron', 0.08)
    p.box([0.09, 0.11, 0.012], T(0, H - 0.04, D / 2 + 0.02), 'brass', 0.12)            # the lock
    p.box([0.014, 0.03, 0.006], T(0, H - 0.05, D / 2 + 0.028), 'iron', -0.6)
    return p


def sack(name='sack', seed=15):
    """a full burlap sack tied at the neck, lumpy, leaning a little"""
    p = Prop(name, seed)
    prof = [(0.0, 0), (0.17, 0.015), (0.22, 0.1), (0.235, 0.2), (0.215, 0.3), (0.15, 0.38), (0.085, 0.43), (0.07, 0.455), (0.1, 0.5), (0.115, 0.53)]
    lump = lambda a, y: 1 + 0.07 * np.sin(3 * a + 9 * y) + 0.05 * np.cos(5 * a - 13 * y) if y < 0.44 else 1 + 0.12 * np.sin(7 * a)
    X = R('z', 0.07) @ R('x', -0.04); n = 11; A = np.arange(n + 1) * TAU / n
    for i in range(len(prof) - 1):
        (r0, y0), (r1, y1) = prof[i], prof[i + 1]
        for j in range(n):
            q = []
            for (rr, yy) in ((r0, y0), (r1, y1)):
                for aa in ((A[j], A[j + 1]) if rr is r0 else (A[j + 1], A[j])):
                    k = lump(aa, yy); q.append([rr * k * np.sin(aa), yy, rr * k * np.cos(aa)])
            if r0 < 1e-6: q = q[1:]
            q = ap(X, q); ctr = ap(X, [0, (y0 + y1) / 2, 0])[0]
            if len(q) == 4:
                p.poly(q[[0, 1, 2]], 'burlap', ctr, (i % 3 - 1) * 0.04); p.poly(q[[0, 2, 3]], 'burlap', ctr, (i % 3 - 1) * 0.04)
            else: p.poly(q, 'burlap', ctr)
    top = [[0.115 * lump(a, 0.53) * np.sin(a), 0.53, 0.115 * lump(a, 0.53) * np.cos(a)] for a in A[:-1]]
    p.poly(ap(X, top), 'burlap', ap(X, [0, 0.0, 0])[0], -0.45)
    p.tube(ap(X, helix(0, 0, 0.078, 0.44, 0.452, 1.05, 18)), 0.014, 5, mat='rope', t=0.05)
    return p


def basket(name='basket', seed=16):
    """a woven basket, wider at the top, with a thick rolled rim"""
    p = Prop(name, seed)
    ys = np.linspace(0, 0.36, 8); prof = [(0.16 + 0.075 * (y / 0.36) ** 0.7, y) for y in ys]; n = 22
    p.lathe(prof, n, mat='wicker', cap=(True, False), tfn=lambda i, j: (0.07 if (i + j) % 2 == 0 else -0.05) + (0.04 if i % 2 else 0))
    lathe_in(p, [(r * 0.93, y) for r, y in prof[3:]], n, np.eye(4), 'wicker', -0.35)
    ring(p, 0, prof[3][0] * 0.93, prof[3][1], n, 'wicker', t=-0.55)
    rim = helix(0, 0, prof[-1][0] - 0.004, 0.36, 0.36, 1.0, 30)
    p.tube(rim, 0.022, 6, mat='wicker', t=0.1, strands=2, caps=False)
    return p


# -------------------------------------------------------------------------------------------------------- nature
def rock(name='rock', seed=17):
    """a mossy boulder: a big faceted stone and a smaller one against it, moss on the faces that look up"""
    p = Prop(name, seed); rng = np.random.default_rng(seed)
    def lump(c, rad, k):
        d = rng.normal(size=(k, 3)); d /= np.linalg.norm(d, axis=1)[:, None]
        pts = d * rad * rng.uniform(0.78, 1.04, (k, 1)) + c
        pts[:, 1] = np.maximum(pts[:, 1], 0.0)
        return pts
    moss = lambda n, c: 'moss' if n[1] > 0.62 else 'rock'
    p.hull(lump([0, 0.2, 0], [0.42, 0.34, 0.36], 44), matfn=moss)
    p.hull(lump([0.38, 0.1, 0.14], [0.2, 0.16, 0.18], 22), matfn=moss)
    return p


# ---------------------------------------------------------------------------------------------------------- sign
def hanging_sign(name='hanging-sign', seed=18):
    """a shop banner on an iron bracket: plum cloth with a pointed foot, a gold border and fringe, the gold eight-point
    star. Its origin is the bracket's wall plate; the banner hangs to its right (+x), facing +z."""
    p = Prop(name, seed)
    p.box([0.04, 0.2, 0.02], T(0, 0, 0.01), 'iron', 0.0)
    p.box([0.62, 0.028, 0.028], T(0.31, 0.0, 0.03), 'iron', 0.05)
    bar(p, (0.02, -0.16), (0.36, -0.01), 0.022, 0.022, T(0, 0, 0.02), 'iron', -0.05)
    p.tube([[0.62 + 0.035 * np.sin(a), 0.035 * np.cos(a) - 0.035, 0.03] for a in np.linspace(0, 1.6 * np.pi, 9)], 0.009, 5, mat='iron', strands=0)
    for x in (0.16, 0.52):
        p.tube([[x, -0.01, 0.03], [x, -0.07, 0.03]], 0.006, 5, mat='iron', strands=0)
    p.box([0.44, 0.02, 0.02], T(0.34, -0.075, 0.03), 'brass', 0.1)
    x0, x1, yt, yb, tip = 0.15, 0.53, -0.085, -0.72, -0.84
    xs = np.linspace(x0, x1, 5); zf = [0.03, 0.042, 0.03, 0.044, 0.03]          # four faceted folds
    def ybot(x): return yb + (tip - yb) * (1 - abs((x - (x0 + x1) / 2) / ((x1 - x0) / 2)))
    for k in range(4):
        a, b = xs[k], xs[k + 1]
        fq = [[a, yt, zf[k]], [b, yt, zf[k + 1]], [b, ybot(b), zf[k + 1]], [a, ybot(a), zf[k]]]
        p.poly(fq, 'banner', [(a + b) / 2, -0.4, -1], 0.1 * (k % 2))
        p.poly([[v[0], v[1], v[2] - 0.006] for v in fq], 'banner', [(a + b) / 2, -0.4, 1], -0.2)
    def zat(x): return float(np.interp(x, xs, zf))
    for x in (x0 + 0.012, x1 - 0.012):                                               # the gold border down each side
        p.box([0.012, yb - yt, 0.004], T(x, (yt + yb) / 2, zat(x) + 0.003), 'gold', 0.1)
    for k in range(13):                                                              # the fringe along the point
        x = x0 + (x1 - x0) * (k + 0.5) / 13; y = ybot(x)
        p.box([0.012, 0.05, 0.006], T(x, y - 0.02, zat(x)), 'gold', -0.05 + 0.1 * (k % 2))
    p.prism(star(0.11, 0.035), 0.01, T((x0 + x1) / 2, -0.36, 0.05), 'gold', 0.15)
    p.lathe([(0.0, tip - 0.1), (0.022, tip - 0.07), (0.012, tip - 0.01), (0.0, tip)], 6, T((x0 + x1) / 2, 0, zat((x0 + x1) / 2)), 'gold', 0.0, cap=(False, False))
    return p


# -------------------------------------------------------------------------------------------------- the whole kit
# name: (builder, where it stands, which paintings show it, what it is)
KIT = {
    'crate':         (lambda: crate(), 'floor', ['harbor-compass-plaza', 'Airship-Deck', 'General-Shop-Counter', 'Inn-Room', 'Weavers-Shop', 'Reed-Fen-Boardwalk', 'Blacksmiths-Forge']),
    'crate-braced':  (lambda: crate('crate-braced', 0.78, 0.72, 0.7, braced=True, seed=4), 'floor', ['harbor-compass-plaza', 'General-Shop-Counter', 'Reed-Fen-Boardwalk', 'Airship-Deck']),
    'barrel':        (lambda: barrel(), 'floor', ['harbor-compass-plaza', 'Airship-Deck', 'General-Shop-Counter', 'Reed-Fen-Boardwalk', 'Blacksmiths-Forge']),
    'keg':           (keg, 'floor', ['harbor-compass-plaza', 'Blacksmiths-Forge', 'General-Shop-Counter']),
    'lantern':       (lantern, 'floor', ['harbor-compass-plaza', 'Airship-Deck', 'General-Shop-Counter', 'Inn-Room', 'Weavers-Shop', 'Reed-Fen-Boardwalk', 'Blacksmiths-Forge', 'willow-falls-terrace']),
    'paper-lantern': (paper_lantern, 'hang', ['Forest-Path-Red-Sand', 'orchard-sundial-sunset', 'Red-Mesa-Rope-Bridge', 'Airship-Deck']),
    'mooring-post':  (mooring_post, 'floor', ['harbor-compass-plaza', 'Reed-Fen-Boardwalk']),
    'rope-coil':     (rope_coil, 'floor', ['harbor-compass-plaza', 'Airship-Deck', 'General-Shop-Counter', 'Reed-Fen-Boardwalk']),
    'bollard':       (bollard, 'floor', ['harbor-compass-plaza', 'Reed-Fen-Boardwalk']),
    'scroll-bucket': (scroll_bucket, 'floor', ['harbor-compass-plaza', 'Airship-Deck', 'General-Shop-Counter', 'Reed-Fen-Boardwalk', 'Weavers-Shop']),
    'chest':         (chest, 'floor', ['harbor-compass-plaza', 'Inn-Room', 'Weavers-Shop', 'Reed-Fen-Boardwalk', 'General-Shop-Counter']),
    'sack':          (sack, 'floor', ['General-Shop-Counter']),
    'basket':        (basket, 'floor', ['Inn-Room', 'Weavers-Shop', 'General-Shop-Counter']),
    'rock':          (rock, 'floor', ['Forest-Path-Red-Sand', 'orchard-sundial-sunset', 'Red-Mesa-Rope-Bridge', 'willow-falls-terrace', 'broken-ring-plateau', 'star-observatory-ruins']),
    'stone-post':    (stone_post, 'floor', ['willow-falls-terrace', 'broken-ring-plateau', 'star-observatory-ruins', 'waterworks-gate']),
    'hanging-sign':  (hanging_sign, 'wall', ['harbor-compass-plaza', 'Blacksmiths-Forge', 'Inn-Room', 'General-Shop-Counter', 'Weavers-Shop', 'Reed-Fen-Boardwalk']),
}

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    only = sys.argv[1:]
    listing = []
    for name, (make, mount, paints) in KIT.items():
        if only and name not in only: continue
        p = make(); size, lo, hi = p.size()
        nbytes = p.glb(OUT + name + '.glb', {'size': size, 'mount': mount})
        listing.append({'name': name, 'file': name + '.glb', 'triangles': p.tris, 'kb': round(nbytes / 1024, 1), 'size_m': size,
                        'mount': mount, 'light': 'light' in p.nodes, 'paintings': paints, 'rooms': len(paints)})
        print(f'{name:14s} {p.tris:5d} tris  {nbytes / 1024:6.1f} KB  {size}  {mount}{"  light" if "light" in p.nodes else ""}')
    if not only:
        json.dump({'_about': 'The prop kit: faceted props, one painted tone per facet, matched to the paintings. Sizes in metres '
                   '(width x, height y, depth z). Origin: the middle of the base on the floor ("floor"), the wall plate ("wall"), '
                   'or the hanging point ("hang"). Props with a light have an empty node named "light" on the flame. '
                   'Built by tools/props/build_props.py.', 'props': listing}, open(OUT + 'props.json', 'w'), indent=1)
        print(len(listing), 'props,', sum(x['triangles'] for x in listing), 'triangles,', round(sum(x['kb'] for x in listing)), 'KB')
