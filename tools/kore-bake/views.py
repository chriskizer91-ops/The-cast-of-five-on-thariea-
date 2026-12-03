# Kore reference views: the turnaround sheet, its masks, and pixel <-> model mappings.
# Model units: feet at y=0, horn tops at y=1.0 (842 px of the sheet = 1 unit), faces +z, Kore's own left = +x.
# The side view faces left, so it shows her left side (camera on +x): u = S_CZ - z * S.
import numpy as np, cv2, os, sys
from scipy import ndimage as ndi
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import seg
HERE = os.path.dirname(os.path.abspath(__file__)) + '/'
ROOT = os.path.abspath(HERE + '../..') + '/'
OUT = HERE + 'out/'
os.makedirs(OUT, exist_ok=True)
SHEET = ROOT + 'assets/2d/turnarounds/Kore-Turnaround.png'
S = 842.0          # sheet px per model unit
BY0 = 858.0        # sheet row of the soles (y = 0)
F_CX = 363.5       # front view: column of x = 0
B_CX = 1390.5      # back view: column of x = 0 (mirrored)
S_CZ = 855.0       # side view: column of z = 0
F_RANGE = (100, 650); S_RANGE = (650, 1100); B_RANGE = (1100, 1700)
_c = {}
def sheet():
    if 'r' in _c: return _c['r']
    rgb = seg.load(SHEET); fg, bg = seg.mask(rgb)
    _c['r'] = (rgb, fg, bg); return _c['r']
def to_px(view, p):
    """model points (N,3) -> (u, v, depth toward that view's camera)"""
    x, y, z = p[:, 0], p[:, 1], p[:, 2]; v = BY0 - y * S
    if view == 'front': return F_CX + x * S, v, z
    if view == 'back': return B_CX - x * S, v, -z
    if view == 'side': return S_CZ - z * S, v, x
    if view == 'sideM': return S_CZ - z * S, v, -x      # the left side's picture, borrowed for the right side
    raise KeyError(view)
DIRS = {'front': (0, 0, 1.), 'back': (0, 0, -1.), 'side': (1., 0, 0), 'sideM': (-1., 0, 0)}
def X(u): return (u - F_CX) / S
def Y(v): return (BY0 - v) / S
def Z(u): return (S_CZ - u) / S
def poly(shape, pts):
    m = np.zeros(shape[:2], np.uint8); cv2.fillPoly(m, [np.array(pts, np.int32)], 1); return m.astype(bool)
def gold(rgb):
    f = rgb.astype(np.int32); r, g, b = f[..., 0], f[..., 1], f[..., 2]
    return (r > 150) & (g > 95) & (r - b > 90) & (g - b > 40) & (r - g < 110)
def teal(rgb):
    f = rgb.astype(np.int32); return (f[..., 1] > f[..., 0] + 5) & (f[..., 2] > f[..., 0] + 5)
def skin(rgb):
    f = rgb.astype(np.int32); r, g, b = f[..., 0], f[..., 1], f[..., 2]
    return (r > 170) & (g > 115) & (b > 90) & (r - g > 25) & (r - g < 75) & (g - b < 45) & (g - b > 5)
def bleed(rgb, fg, erode=2):
    """extend foreground colour past the silhouette (normalised Gaussian pyramid), seeded from an eroded mask so the rim doesn't streak"""
    m = ndi.binary_erosion(fg, iterations=erode).astype(np.float32); f = rgb.astype(np.float32) * m[..., None]
    out = f.copy(); w = m.copy()
    for s in (1.5, 3, 6, 12, 24, 48):
        gf = cv2.GaussianBlur(f, (0, 0), s); gw = cv2.GaussianBlur(m, (0, 0), s)
        fill = (w < .5) & (gw > 1e-3)
        out[fill] = gf[fill] / gw[fill][:, None]; w[fill] = 1
    return np.clip(out, 0, 255).astype(np.uint8)
