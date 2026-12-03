"""The shared kit's view of one character's turnaround (used by every kit script and the character's own ramps.py / stamps.py).
The character is named by the CHAR environment variable (run.cjs sets it) or the first command-line word.
Model space: x = her left, y = up from the ground, z = her front. In every view of the sheet: column = CX[view] + camera u, row = ground - y.
"""
import os, sys, json
import numpy as np, cv2
KIT = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(KIT, '../../..')); ART = os.path.join(ROOT, 'assets/2d/')
NAME = os.environ.get('CHAR') or (sys.argv[1] if len(sys.argv) > 1 else None)
CDIR = os.path.join(KIT, '..', NAME); OUT = os.path.join(CDIR, 'out'); os.makedirs(OUT, exist_ok=True)
CFG = json.load(open(os.path.join(CDIR, 'config.json')))
CX = CFG['CX']; G = CFG['ground']; SG = {'front': 1, 'side': -1, 'back': -1}
X0, X1, Y0, Y1 = -240, 240, 0, 860
im = cv2.imread(ART + CFG['turnaround'])
def out(f): return os.path.join(OUT, f)
def load_mask(): return cv2.imread(out('mask.png'), 0) > 0
def art(view, src=None):
    """the sheet's view cut to the model's frame: 480 x 860, x -240..240, y 0..860"""
    src = im if src is None else src
    pad = 300; big = cv2.copyMakeBorder(src, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=(214, 213, 216) if src.ndim == 3 else 0)
    c0 = int(round(CX[view] + X0)) + pad; r0 = G - Y1 + pad
    return big[r0:r0 + (Y1 - Y0), c0:c0 + (X1 - X0)]
def box(view, x0, x1, y0, y1, m=None):
    """sheet pixels inside a box given in the view's own model terms (front: x, side: -z, back: -x camera u), y up"""
    c0, c1 = sorted([CX[view] + x0, CX[view] + x1]); r = np.zeros(im.shape[:2], bool); r[max(0, G - y1):max(0, G - y0), int(c0):int(c1)] = True
    return r & m if m is not None else r
def artbox(view, x0, x1, y0, y1):
    return im[max(0, G - y1):G - y0, int(CX[view] + x0):int(CX[view] + x1)]
