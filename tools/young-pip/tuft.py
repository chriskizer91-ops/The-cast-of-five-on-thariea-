"""Young Pip's new hair tuft: clean, sharp shards placed from Chris's head turnaround.

Each shard is a flat leaf: a rim of points (the tip, the leaf's edge round to the heel and back) and two low peaks (the outer one makes
the crease down the middle of the leaf that the drawings show, the inner one gives it a little thickness underneath). The heel sinks
into the skull. Every point is read straight off the drawing as (u in the front view, u in the side view, v shared by both), in
head-sheet pixels.
"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'pipeline'))
import views as V


def art(fu, su, v):
    """head-sheet pixels -> head-local units (y = 0 at the chin, x = 0 on the centre line, z = 0 at the side view's centre)"""
    return np.array([(fu - V.H_FRONT_CX) / V.SH, (V.H_V0 - v) / V.SH, (V.H_SIDE_CZ - su) / V.SH])


# rim: the tip first, then round the leaf. A point is (front u, side u, v), or (front u, None, v, gap): no depth from the side view,
# the point lies on the skull's front surface plus a small gap (leaves resting on the forehead).
# heel: which rim point sinks into the skull. out: which way the outer peak bulges (head-local); lift / sink: how far the outer and
# inner peaks stand off the leaf, in units.
SHARDS = {
    # the tall spike at the back, leaning up and forward (front view tip at (201,144), side view tip at (1022,144))
    'crest': dict(rim=[(201, 1022, 144), (250, 1076, 150), (298, 1086, 192), (276, 1092, 224), (194, 1048, 190)], heel=3,
                  out=(-.45, .2, 1), lift=.06, sink=.04),
    # the big leaf that sweeps down to the left over the forehead (tip (141,229) front, (950,231) side)
    'sweep': dict(rim=[(141, 950, 229), (228, 1034, 180), (298, 1086, 214), (212, None, 250, .06)], heel=2,
                  out=(0, .6, 1), lift=.05, sink=.04),
    # the lower leaf whose point rests on the forehead (tip (207,288) front, (942,279) side)
    'drop': dict(rim=[(207, 942, 287), (292, None, 240, .045), (258, 1082, 214), (214, None, 262, .03)], heel=2,
                 out=(.1, .15, 1), lift=.035, sink=.035),
}


def shard(rim, heel, out, lift, sink, front_z=None):
    pts = []
    for p in rim:
        if p[1] is None:
            x, y, _ = art(p[0], V.H_SIDE_CZ, p[2]); z = front_z(x, y) if front_z else None
            pts.append(np.array([x, y, (z if z is not None else .3) + p[3]]))
        else:
            pts.append(art(*p[:3]))
    R = np.array(pts); T, Hh = R[0], R[heel]
    o = np.asarray(out, float); o /= np.linalg.norm(o)
    mid = (T + Hh) / 2
    Fp = mid + o * lift            # outer peak: on the tip-heel line, lifted -> the crease
    Kp = mid - o * sink            # inner peak
    n = len(R); v = np.vstack([R, Fp, Kp])
    # the outer peak fans over the rim one way, the inner peak the other way: one consistent winding for the closed shard
    f = [[n, i, (i + 1) % n] for i in range(n)] + [[n + 1, (i + 1) % n, i] for i in range(n)]
    return v, np.array(f)


def outward(v, f):
    """flip the whole shard if its winding points inward (signed volume < 0)"""
    vol = sum(np.dot(v[a], np.cross(v[b], v[c])) for a, b, c in f)
    return f if vol > 0 else f[:, ::-1].copy()


def build(shards=SHARDS, skull=None, front_z=None):
    """-> vertices (head-local), triangles, shard index per triangle.
    skull(points) -> how far inside the skull each point is (negative = outside); when given, each shard's heel and inner peak are
    pushed down toward the middle of the head until they are well inside it, so no shard floats above the skull.
    front_z(x, y) -> z of the skull's front surface (for rim points that rest on the forehead)."""
    V_, F_, S_ = [], [], []; n = 0
    for i, (name, s) in enumerate(shards.items()):
        v, f = shard(**s, front_z=front_z)
        if skull is not None:
            C = np.array([0, .5, 0])
            for k, need in ((s['heel'], .03), (len(v) - 1, .06)):      # heel, inner peak
                for _ in range(60):
                    if skull(v[k:k + 1])[0] >= need: break
                    v[k] = C + (v[k] - C) * .985
        f = outward(v, f)
        V_.append(v); F_.append(f + n); S_ += [i] * len(f); n += len(v)
    return np.concatenate(V_), np.concatenate(F_), np.array(S_)
