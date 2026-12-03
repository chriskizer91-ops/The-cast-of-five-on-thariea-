# Dense Kore sculpt, in separately carved parts fitted to the turnaround (the Pip way):
#  - hood, hands and boots: rounded visual hulls carved row by row from the front and side outlines (head_carve.py style)
#  - horns: tubes swept along a centre line read off the front and side views, radius from the outline
#  - bells, chain, brooch, belt, tunic, arms, legs: implicit solids at measured positions (body_parts.py style)
#  - robe tiers and under-skirt: pleated, flared shells, open at the front, with pointed hems
# Output: out/dense.npz (per part: v, f) and out/rig.json (part -> joint group, pivots, parents).
import numpy as np, json, sys, os, time
from scipy import ndimage as ndi
from skimage.measure import marching_cubes
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import views as V, parts as PT
F32 = np.float32
S = V.S

def grid(lo, hi, h):
    lo = np.asarray(lo, F32); hi = np.asarray(hi, F32); n = np.ceil((hi - lo) / h).astype(int) + 1
    return lo, n, [lo[i] + np.arange(n[i], dtype=F32) * h for i in range(3)]
def field_eval(fn, lo, hi, h):
    lo, n, ax = grid(lo, hi, h); f = np.empty(n, F32)
    for k in range(n[0]):   # slab by slab to bound memory
        P = np.stack(np.meshgrid(ax[0][k:k + 1], ax[1], ax[2], indexing='ij'), -1); f[k] = fn(P)[0]
    return f, lo
def mesh(f, lo, h):
    f = f.copy(); f[0] = f[-1] = f[:, 0] = f[:, -1] = f[:, :, 0] = f[:, :, -1] = -1
    v, fc, _, _ = marching_cubes(f, 0, spacing=(h, h, h))
    v = (v + lo).astype(F32); fc = fc[:, ::-1].astype(np.int32)       # inside-positive field: flip to outward faces
    vol = np.einsum('ij,ij->i', v[fc[:, 0]], np.cross(v[fc[:, 1]], v[fc[:, 2]])).sum() / 6
    if vol < 0: fc = fc[:, ::-1].copy()
    return v, fc

# ---------------------------------------------------------------- visual-hull carving from outline masks
def runs(row):
    d = np.diff(np.r_[0, row.astype(np.int8), 0]); a = np.nonzero(d == 1)[0]; b = np.nonzero(d == -1)[0]
    return [(s, e) for s, e in zip(a, b) if e - s >= 2]
def carve(mf, ms, lo, hi, h, p=2.2, sx=1, smooth=1.2):
    """mf: front-view mask, ms: side-view mask (sheet pixels). Each row of the solid is the superellipse that fills
    the front run (x) by the side run (z). sx=-1 mirrors the front mask about the centre (the right-hand copy)."""
    lo, n, ax = grid(lo, hi, h); f = np.full(n, -1, F32)
    X, Z = ax[0][:, None], ax[2][None, :]
    for j, y in enumerate(ax[1]):
        r = int(round(V.BY0 - y * S))
        if r < 0 or r >= mf.shape[0]: continue
        xr = runs(mf[r]); zr = runs(ms[r])
        if not xr or not zr: continue
        a, b = xr[0][0], xr[-1][1]; c, d = zr[0][0], zr[-1][1]
        x0, x1 = sorted((sx * V.X(a), sx * V.X(b))); z0, z1 = V.Z(d), V.Z(c)
        cx, rx = (x0 + x1) / 2, (x1 - x0) / 2; cz, rz = (z0 + z1) / 2, (z1 - z0) / 2
        en = (np.abs((X - cx) / rx) ** p + np.abs((Z - cz) / rz) ** p) ** (1 / p)
        f[:, j, :] = (1 - en) * min(rx, rz)
    if smooth: f = ndi.gaussian_filter(f, (smooth, smooth * 2.2, smooth))
    return f, lo

def masks():
    rgb, fg, bg = V.sheet(); sh = fg.shape; Pm = lambda pts: V.poly(sh, pts)
    sk = ndi.binary_dilation(ndi.binary_closing(V.skin(rgb) & fg, iterations=3), iterations=2)
    M = {}
    M['hood_f'] = fg & Pm([(300, 86), (320, 69), (345, 62), (385, 62), (410, 69), (430, 86), (447, 110), (470, 238), (460, 262), (268, 262), (257, 238), (280, 110)])
    M['hood_s'] = fg & Pm([(820, 70), (850, 58), (880, 62), (944, 160), (952, 262), (800, 266), (752, 190), (795, 100)])
    M['hand_f'] = fg & sk & Pm([(150, 450), (212, 450), (214, 470), (205, 524), (150, 524)])
    M['hand_s'] = fg & sk & Pm([(818, 446), (880, 446), (880, 528), (818, 528)])
    M['boot_f'] = fg & Pm([(238, 733), (348, 733), (348, 862), (238, 862)])
    M['boot_s'] = fg & Pm([(745, 733), (893, 733), (893, 862), (745, 862)])
    return M

# ---------------------------------------------------------------- joints
PIV = {'body': (0, .50, 0), 'head': (0, V.Y(250), 0)}
for J, sx in (('L', 1), ('R', -1)):
    s_, e_, w_ = PT.arm_pts(sx)
    PIV['upperArm' + J] = tuple(s_); PIV['lowerArm' + J] = tuple(e_); PIV['hand' + J] = tuple(w_)
    PIV['leg' + J] = (sx * PT.LEGX, .47, 0); PIV['boot' + J] = (sx * .072, .29, .004)
PARENT = {'body': None, 'head': 'body'}
for J in 'LR':
    PARENT.update({'upperArm' + J: 'body', 'lowerArm' + J: 'upperArm' + J, 'hand' + J: 'lowerArm' + J, 'leg' + J: 'body', 'boot' + J: 'leg' + J})
# material class of each part, used by the painter's colour guards
CLASS = {}

def main(only=None):
    t = time.time(); M = masks(); out = {}; rig = {'parts': {}, 'class': {}}; tot = 0
    old = dict(np.load(V.OUT + 'dense.npz')) if only and os.path.exists(V.OUT + 'dense.npz') else {}
    def add(name, group, cls, v, f):
        nonlocal tot
        out[name + '_v'] = v; out[name + '_f'] = f; rig['parts'][name] = group; rig['class'][name] = cls; tot += len(f)
        print('%-10s %-10s tris %8d  bbox %s %s  %.1fs' % (name, group, len(f), v.min(0).round(3), v.max(0).round(3), time.time() - t), flush=True)
    def want(n): return only is None or any(n.startswith(o) for o in only)
    def keep(name, group, cls):
        out[name + '_v'] = old[name + '_v']; out[name + '_f'] = old[name + '_f']; rig['parts'][name] = group; rig['class'][name] = cls
        nonlocal tot; tot += len(old[name + '_f'])
    jobs = []
    # hood (with a recess under the veil where the face would be: only shadow shows there)
    def hood():
        h = .0011; LO, HI = (-.15, V.Y(266), -.13), (.15, V.Y(56), .14)
        f, lo = carve(M['hood_f'], M['hood_s'], LO, HI, h, p=2.3); _, n, ax = grid(LO, HI, h)
        X, Y, Z = np.meshgrid(ax[0], ax[1], ax[2], indexing='ij')
        xp = np.abs(X) * S; vv = V.BY0 - Y * S; zp = Z * S
        e = np.sqrt((xp / 31) ** 2 + ((vv - 214) / 27) ** 2 + ((zp - S * V.Z(790)) / 21) ** 2)   # a bowl of shadow under the veil
        f = np.minimum(f, (e - 1) * 21 / S)
        return mesh(f, lo, h)
    jobs.append(('hood', 'head', 'cloth', hood))
    for J, sx in (('L', 1), ('R', -1)):
        lo = (min(sx * .02, sx * .24), V.Y(160), -.20); hi = (max(sx * .02, sx * .24), 1.0, .03)
        jobs.append(('horn' + J, 'head', 'cloth', lambda sx=sx, lo=lo, hi=hi: mesh(*field_eval(lambda p: PT.horn(p, sx), lo, hi, .0011), .0011)))
        c = PT.hbell_c(sx); r = PT.HBELL_R + .012
        jobs.append(('hbell' + J, 'head', 'gold', lambda sx=sx, c=c, r=r: mesh(*field_eval(lambda p: PT.hbell(p, sx), c - r, c + r, .0006), .0006)))
    jobs.append(('torso', 'body', 'tunic', lambda: mesh(*field_eval(PT.torso, (-.12, V.Y(502), -.1), (.12, V.Y(234), .12), .0016), .0016)))
    jobs.append(('belt', 'body', 'leather', lambda: mesh(*field_eval(PT.belt, (-.12, V.Y(388), -.1), (.12, V.Y(358), .12), .0009), .0009)))
    jobs.append(('brooch', 'body', 'gold', lambda: mesh(*field_eval(PT.brooch, PT.BROOCH_C - .03, PT.BROOCH_C + .03, .0006), .0006)))
    jobs.append(('chain', 'body', 'gold', lambda: mesh(*field_eval(PT.chain, (-.06, V.Y(462), .06), (.06, V.Y(358), .16), .0006), .0006)))
    for i, b in enumerate(PT.BBELLS):
        jobs.append(('bbell%d' % (i + 1), 'body', 'gold', lambda b=b: mesh(*field_eval(lambda p: PT.bbell(p, b), b - (.032, .068, .032), b + (.032, .016, .032), .0006), .0006)))
    for T in PT.TIERS:
        vmax = max(hh for _, hh in T['H']) + T['DROP'] + 4
        ex = max(PT.lin(vv, *T['X']) for vv in (T['TOP'], vmax)) + 4
        ez0 = max(PT.lin(vv, *T['ZB']) for vv in (T['TOP'], vmax)) + 4; ez1 = max(PT.lin(vv, *T['ZF']) for vv in (T['TOP'], vmax)) + 4
        lo = (-ex / S, V.Y(vmax), -ez0 / S); hi = (ex / S, V.Y(T['TOP'] - 3), ez1 / S)
        jobs.append((T['name'], 'body', 'cloth', lambda T=T, lo=lo, hi=hi: mesh(*field_eval(lambda p: PT.tier_field(p, T), lo, hi, .0016), .0016)))
    for J, sx in (('L', 1), ('R', -1)):
        lo = (min(sx * .04, sx * .17), .55, -.05); hi = (max(sx * .04, sx * .17), .72, .05)
        jobs.append(('upperArm' + J, 'upperArm' + J, 'tunic', lambda sx=sx, lo=lo, hi=hi: mesh(*field_eval(lambda p: PT.upper_arm(p, sx), lo, hi, .0012), .0012)))
        lo = (min(sx * .09, sx * .24), .42, -.05); hi = (max(sx * .09, sx * .24), .62, .06)
        jobs.append(('lowerArm' + J, 'lowerArm' + J, 'tunic', lambda sx=sx, lo=lo, hi=hi: mesh(*field_eval(lambda p: PT.lower_arm(p, sx), lo, hi, .001), .001)))
        lo = (min(sx * .15, sx * .26), V.Y(530), -.06); hi = (max(sx * .15, sx * .26), V.Y(444), .07)
        jobs.append(('hand' + J, 'hand' + J, 'skin', lambda sx=sx, lo=lo, hi=hi: mesh(*carve(M['hand_f'], M['hand_s'], lo, hi, .0007, p=2.6, sx=-sx, smooth=1.0), .0007)))
        lo = (min(sx * .02, sx * .12), .26, -.05); hi = (max(sx * .02, sx * .12), .51, .05)
        jobs.append(('leg' + J, 'leg' + J, 'tunic', lambda sx=sx, lo=lo, hi=hi: mesh(*field_eval(lambda p: PT.leg(p, sx), lo, hi, .0016), .0016)))
        lo = (min(sx * .03, sx * .12), .12, -.05); hi = (max(sx * .03, sx * .12), .32, .05)
        jobs.append(('shin' + J, 'boot' + J, 'skin', lambda sx=sx, lo=lo, hi=hi: mesh(*field_eval(lambda p: PT.shin(p, sx), lo, hi, .0012), .0012)))
        lo = (min(sx * .02, sx * .15), -.004, -.06); hi = (max(sx * .02, sx * .15), V.Y(728), .13)
        jobs.append(('boot' + J, 'boot' + J, 'leather', lambda sx=sx, lo=lo, hi=hi: mesh(*carve(M['boot_f'], M['boot_s'], lo, hi, .0011, p=3.0, sx=-sx), .0011)))
    for name, group, cls, fn in jobs:
        if want(name): add(name, group, cls, *fn())
        else: keep(name, group, cls)
    rig['pivots'] = {k: [round(float(x), 5) for x in v] for k, v in PIV.items()}; rig['parent'] = PARENT
    np.savez(V.OUT + 'dense.npz', **out); json.dump(rig, open(V.OUT + 'rig.json', 'w'), indent=1)
    print('DENSE TOTAL tris', tot, round(time.time() - t, 1))
if __name__ == '__main__': main(sys.argv[1:] or None)
