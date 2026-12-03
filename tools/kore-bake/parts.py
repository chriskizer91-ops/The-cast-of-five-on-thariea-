# Kore's parts: the measured numbers and the implicit fields (positive inside) that the sculpt meshes.
# Measurements are read off the turnaround sheet in sheet pixels (u, v); views.py turns them into model units.
import numpy as np, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import views as V
F32 = np.float32
S = V.S
def length(q): return np.sqrt(np.einsum('...i,...i->...', q, q))
def rcone(p, a, b, r1, r2):
    """round cone from a (radius r1) to b (radius r2); inside-positive distance"""
    a = np.asarray(a, F32); b = np.asarray(b, F32); ba = b - a; L = np.linalg.norm(ba); u = ba / L
    pa = p - a; t = np.clip(pa @ u / L, 0, 1); r = r1 + (r2 - r1) * t
    return r - length(pa - t[..., None] * ba)
def ellipsoid(p, c, r):
    q = (p - np.asarray(c, F32)) / np.asarray(r, F32); return (1 - length(q)) * min(r)
def lin(v, a, b):
    """linear profile through (v_a, e_a), (v_b, e_b), extended both ways"""
    (va, ea), (vb, eb) = a, b; return ea + (eb - ea) * (v - va) / (vb - va)
def P(u_front, v, u_side):
    """a point read off the front and side views -> model coords"""
    return np.array([V.X(u_front), V.Y(v), V.Z(u_side)], F32)

# ---------------------------------------------------------------- robe tiers
# Each tier is a pleated, flared shell open at the front, cut at a pointed hem.
# X: half width in the front view (px) as a line through two rows; ZF / ZB: front / back depth in the side view.
# W: front opening half width (px) at rows (interpolated).
# H: hem row at angles from the front (0) round to the back (180); points drop DROP px at every pleat ridge.
# W: front opening half width (px) as a line through two rows. N: pleats round the tier. TOP: hidden top row.
TIERS = [
    dict(name='robe1', VC=302, TOP=246, X=((255, 76), (300, 114)), ZF=((262, 54), (292, 78)), ZB=((268, 61), (320, 86)),
         H=((0, 302), (45, 298), (90, 304), (120, 297), (160, 302), (180, 320)), DROP=3, N=12, A=.06, W=((268, 3), (305, 26))),
    dict(name='robe2', VC=352, TOP=262, X=((315, 110), (350, 140)), ZF=((300, 78), (350, 84)), ZB=((340, 79), (400, 109)),
         H=((0, 350), (45, 345), (90, 354), (120, 347), (160, 360), (180, 388)), DROP=3, N=12, A=.06, W=((290, 10), (350, 46))),
    dict(name='robe3', VC=397, TOP=280, X=((362, 138), (395, 177)), ZF=((360, 86), (400, 94)), ZB=((415, 97), (500, 136)),
         H=((0, 420), (45, 405), (90, 401), (135, 448), (180, 520)), DROP=4, N=16, A=.07, W=((300, 40), (420, 22))),
    dict(name='robe4', VC=548, TOP=380, X=((470, 137), (548, 168)), ZF=((470, 92), (585, 140)), ZB=((520, 116), (600, 143)),
         H=((0, 592), (34, 596), (60, 568), (90, 550), (135, 578), (180, 622)), DROP=4, N=16, A=.07, W=((400, 52), (480, 30), (500, 24), (592, 100))),
    dict(name='robe5', VC=670, TOP=470, X=((585, 144), (670, 179)), ZF=((605, 97), (670, 110)), ZB=((630, 117), (720, 133)),
         H=((0, 700), (30, 715), (62, 738), (90, 670), (115, 738), (150, 668), (180, 726)), DROP=5, N=16, A=.07, W=((590, 100), (700, 130))),
    dict(name='skirt', VC=690, TOP=455, X=((470, 88), (690, 118)), ZF=((470, 92), (690, 110)), ZB=((470, 73), (690, 121)),
         H=((0, 684), (40, 700), (90, 716), (150, 745), (180, 752)), DROP=6, N=12, A=.07, W=None),
]
SHELL = 6.5      # cloth thickness, px
PEXP = 2.2       # superellipse exponent of the tier cross-section
def ridge(th, N):
    """1 on each pleat ridge (one sits at the front, sides and back), 0 in each valley"""
    f = (th * N / (2 * np.pi)) % 1.0; return 1 - np.abs(f * 2 - 1)
def hem_row(th, H):
    """hem row at angle th (radians, 0 = front, + toward Kore's left), from control angles, symmetric left/right"""
    a = np.degrees(np.abs(th)); hs = np.array(H, F32); return np.interp(a, hs[:, 0], hs[:, 1])
def tier_field(p, T):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    v = V.BY0 - y * S; xp = x * S; zp = z * S
    th = np.arctan2(xp, zp); rho = np.sqrt(xp * xp + zp * zp) + 1e-6
    vc = T.get('VC', 1e9); vv = np.minimum(v, vc); dv = np.maximum(v - vc, 0)   # below VC the points curl in (mostly at the sides)
    ex = np.maximum(lin(vv, *T['X']) * (1 - .0045 * dv), 3); ef = np.maximum(lin(vv, *T['ZF']) * (1 - .0015 * dv), 3); eb = np.maximum(lin(vv, *T['ZB']) * (1 - .001 * dv), 3)
    ez = np.where(zp >= 0, ef, eb)
    s = np.abs(np.sin(th)); c = np.abs(np.cos(th))
    r = 1 / ((s / ex) ** PEXP + (c / ez) ** PEXP) ** (1 / PEXP)
    rg = ridge(th, T['N'])
    r = r * (1 - T['A'] * (1 - rg))
    f = np.minimum(r - rho, rho - (r - SHELL))
    hv = hem_row(th, T['H']) + T['DROP'] * rg
    f = np.minimum(f, hv - v)
    f = np.minimum(f, v - T['TOP'])
    if T['W'] is not None:
        wr = np.array(T['W'], F32); w = np.interp(v, wr[:, 0], wr[:, 1])
        f = np.minimum(f, np.maximum(np.abs(xp) - w, -zp))
    return f / S

# ---------------------------------------------------------------- tunic torso
TORSO = np.array([(236, 26, 40, 36), (250, 36, 46, 40), (270, 52, 58, 46), (300, 66, 72, 52), (360, 66, 76, 56),
                  (420, 74, 82, 60), (480, 84, 88, 64), (500, 86, 90, 66)], F32)   # row, half width, front depth, back depth (px)
def torso(p):
    x, y, z = p[..., 0] * S, p[..., 1], p[..., 2] * S; v = V.BY0 - y * S
    ex = np.interp(v, TORSO[:, 0], TORSO[:, 1]); ef = np.interp(v, TORSO[:, 0], TORSO[:, 2]); eb = np.interp(v, TORSO[:, 0], TORSO[:, 3])
    ez = np.where(z >= 0, ef, eb); e = ((np.abs(x) / ex) ** 2.4 + (np.abs(z) / ez) ** 2.4) ** (1 / 2.4)
    return np.minimum(np.minimum((1 - e) * np.minimum(ex, ez), v - TORSO[0, 0]), TORSO[-1, 0] - v) / S
# belt: a band just outside the tunic at the waist
BELT_V = (360, 386)
def belt(p):
    x, y, z = p[..., 0] * S, p[..., 1], p[..., 2] * S; v = V.BY0 - y * S
    ex = np.interp(v, TORSO[:, 0], TORSO[:, 1]) + 6; ef = np.interp(v, TORSO[:, 0], TORSO[:, 2]) + 6; eb = np.interp(v, TORSO[:, 0], TORSO[:, 3]) + 6
    ez = np.where(z >= 0, ef, eb); e = ((np.abs(x) / ex) ** 2.4 + (np.abs(z) / ez) ** 2.4) ** (1 / 2.4)
    d = (1 - e) * np.minimum(ex, ez)
    return np.minimum(np.minimum(d, 7 - d), np.minimum(v - BELT_V[0], BELT_V[1] - v)) / S
BUCKLE = P(363.5, 373, 770)
BROOCH_C = P(363.5, 282, 784); BROOCH_R = (14 / S, 19 / S, 7 / S)
def brooch(p): return ellipsoid(p, BROOCH_C, BROOCH_R)

# ---------------------------------------------------------------- horns and bells
# centre line read off the front (u, v) and side (u) views, with the tube radius in px (front view distance transform)
HORN_PTS = [(354, 84, 870, 22), (332, 62, 884, 24), (307, 53, 900, 28), (285, 52, 915, 31), (265, 58, 933, 33), (250, 70, 954, 31),
            (237, 83, 963, 28), (226, 96, 963, 25), (220, 110, 965, 20), (217, 125, 964, 14), (216, 138, 963, 9), (216, 147, 963, 6)]
HORN_KZ = 1.45   # the tube is a little deeper (front to back) than it is wide
def horn_line(sx):
    pts = np.array([[sx * -V.X(u), V.Y(v), V.Z(us)] for u, v, us, r in HORN_PTS], F32)
    rad = np.array([r for *_, r in HORN_PTS], F32) / S
    # Catmull-Rom densify
    out = []; rr = []
    for i in range(len(pts) - 1):
        p0 = pts[max(i - 1, 0)]; p1 = pts[i]; p2 = pts[i + 1]; p3 = pts[min(i + 2, len(pts) - 1)]
        for t in np.linspace(0, 1, 6, endpoint=False):
            t2, t3 = t * t, t * t * t
            out.append(.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
            rr.append(rad[i] + (rad[i + 1] - rad[i]) * t)
    out.append(pts[-1]); rr.append(rad[-1])
    return np.array(out, F32), np.array(rr, F32)
def horn(p, sx):
    pts, rr = horn_line(sx); k = np.array([1, 1, 1 / HORN_KZ], F32); q = p * k; f = None
    for i in range(len(pts) - 1):
        d = rcone(q, pts[i] * k, pts[i + 1] * k, rr[i], rr[i + 1]); f = d if f is None else np.maximum(f, d)
    return f
HBELL_R = 23.5 / S
def hbell_c(sx): return np.array([sx * .1752, V.Y(172), V.Z(963)], F32)
def hbell(p, sx):
    c = hbell_c(sx); q = p - c
    sph = HBELL_R - length(q)
    rho = np.sqrt(q[..., 0] ** 2 + q[..., 2] ** 2)
    ring = 3.2 / S - np.sqrt((rho - HBELL_R) ** 2 + (q[..., 1] + 2 / S) ** 2)     # the rim round its middle
    cap = rcone(p, c + np.array([0, HBELL_R * .8, 0], F32), c + np.array([0, HBELL_R + 6 / S, 0], F32), 6 / S, 5 / S)
    return np.maximum(np.maximum(sph, ring), cap)

# belt bells: two bells on short chains from a ring below the buckle
RING_C = P(370, 401, 768)
BBELLS = [P(338, 452, 752), P(397, 456, 766)]          # top of each bell
BB_PROF = np.array([(0, 6), (4, 9), (14, 11), (26, 13), (36, 16), (44, 21), (48, 23), (50, 22.5), (51, 0)], F32)  # px down from the top, radius px
def bbell(p, top):
    q = p - top; d = -q[..., 1] * S; rho = np.sqrt(q[..., 0] ** 2 + q[..., 2] ** 2) * S
    r = np.interp(d, BB_PROF[:, 0], BB_PROF[:, 1])
    f = np.minimum(np.minimum(r - rho, d + 0.0), BB_PROF[-1, 0] - d) / S
    loop = 2.2 / S - np.sqrt((np.sqrt(q[..., 0] ** 2 + (q[..., 1] - 6 / S) ** 2) - 5 / S) ** 2 + q[..., 2] ** 2)
    return np.maximum(f, loop)
def chain(p):
    rr = 2.6 / S
    q = p - RING_C; ring = 2.8 / S - np.sqrt((np.sqrt(q[..., 0] ** 2 + q[..., 1] ** 2) - 12 / S) ** 2 + q[..., 2] ** 2)
    f = np.maximum(ring, rcone(p, BUCKLE + np.array([0, -10 / S, 0], F32), RING_C + np.array([0, 12 / S, 0], F32), rr, rr))
    for b in BBELLS: f = np.maximum(f, rcone(p, RING_C - np.array([0, 12 / S, 0], F32), b + np.array([0, 10 / S, 0], F32), rr, rr))
    return f

# ---------------------------------------------------------------- arms (Kore's left = +x); mostly under the capes
def arm_pts(sx):
    S_ = np.array([sx * .085, .675, -.005], F32); E = np.array([sx * .12, .58, .0], F32)
    Wr = np.array([sx * .196, .468, .008], F32); return S_, E, Wr
def upper_arm(p, sx): S_, E, Wr = arm_pts(sx); return rcone(p, S_, E, .026, .024)
def lower_arm(p, sx):
    S_, E, Wr = arm_pts(sx); u = (Wr - E) / np.linalg.norm(Wr - E)
    sleeve = rcone(p, E, Wr - u * .012, .021, .023)
    cuff = rcone(p, Wr - u * .034, Wr + u * .002, .027, .027)
    return np.maximum(sleeve, cuff)

# ---------------------------------------------------------------- legs
LEGX = .068
def leg(p, sx): return rcone(p, (sx * LEGX, .47, 0), (sx * .072, .29, .004), .03, .026)
def shin(p, sx): return rcone(p, (sx * .072, .29, .004), (sx * .076, .15, .008), .026, .022)
