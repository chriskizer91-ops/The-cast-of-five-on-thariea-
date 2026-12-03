"""Colour ramps read from the art, one per part (the grade's targets).

For each part, its own pixels of the turnaround are sorted dark to light; stop k of the ramp is the colour at that rank
(the more saturated half of each rank band, so averaging never greys the paint). Cloth parts get two ramps: plum-to-pink
and brown-to-orange, with the share of orange measured in that part of the art.

Which pixels belong to which part: once the model has been fitted, out/partmap_<view>.png (the model's part ids drawn
from the sheet's three angles, see run.cjs) labels the art; each part is shrunk by 2 px so its edges never sample a
neighbour. Before that, and for parts too small to measure, a hand-picked box of the art is used.
Writes out/ramps_v3.json and out/ramps_v3.png.
"""
import os, json, sys
HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE); ART = os.path.join(HERE, '../../assets/2d/')
import numpy as np, cv2

im = cv2.imread(ART + 'turnarounds/Kore-Turnaround.png'); m = cv2.imread('out/mask.png', 0) > 0
rgb = im[..., ::-1].astype(float); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(int); H, S, Vv = hsv[..., 0], hsv[..., 1], hsv[..., 2]
L = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32); bb = lab[..., 2] - 128; aa = lab[..., 1] - 128
GOLD = (np.clip((bb - 22) / 14, 0, 1) * np.clip((lab[..., 0] - 135) / 30, 0, 1) * np.clip((bb - aa * 0.55) / 10, 0, 1)) > 0.35
CX = {'front': 363, 'side': 860, 'back': 1391.5}; SG = {'front': 1, 'side': -1, 'back': -1}

def box(view, x0, x1, y0, y1):
    c0, c1 = sorted([CX[view] + SG[view] * x0, CX[view] + SG[view] * x1]); r = np.zeros_like(m); r[856 - y1:856 - y0, int(c0):int(c1)] = True; return r & m

def ramp(sel, n=17, src=None):
    src = rgb if src is None else src; LL = L if src is rgb else 0.299 * src[..., 0] + 0.587 * src[..., 1] + 0.114 * src[..., 2]
    SS = S if src is rgb else cv2.cvtColor(src[..., ::-1].astype(np.uint8), cv2.COLOR_BGR2HSV)[..., 1]
    c = src[sel]; l = LL[sel]; s = SS[sel]; o = np.argsort(l); N = len(o); out = []
    for p in np.linspace(1, 99, n):
        a = int(max(0, (p - 3) / 100 * N)); b = int(min(N, (p + 3) / 100 * N)); idx = o[a:max(b, a + 1)]; ss = s[idx]; keep = idx[ss >= np.median(ss)]; out.append(c[keep].mean(0))
    return np.array(out).round().astype(int).tolist()

warm = (H < 11) | (H > 172)
cool = (H >= 125) & (H <= 172)
def cloth_ramps(sel, min_px=300):
    sel = sel & ~GOLD
    w, c = sel & warm, sel & cool
    if w.sum() < 60 or c.sum() < 60: return None
    return {'cool': ramp(c), 'warm': ramp(w), 'ws': round(float(w.sum() / max(1, (w | c).sum())), 3), 'n': int(sel.sum())}
def plain(sel, warm_split=False):
    sel = sel & ~GOLD if not warm_split else sel
    if sel.sum() < 40: return None
    return {'cool': ramp(sel), 'warm': None, 'ws': 0, 'n': int(sel.sum())}

# ---- hand-picked boxes (model coordinates: view, x0, x1, y0, y1)
CLOTH = box('back', -210, 210, 140, 720) | box('front', -200, 200, 160, 700) | box('side', -130, 125, 140, 720)
HORN = box('front', -170, -40, 706, 840) | box('front', 40, 170, 706, 840) | box('back', -170, -40, 706, 840) | box('back', 40, 170, 706, 840)
BELLS = box('front', -175, -120, 660, 710) | box('front', 120, 175, 660, 710) | box('back', -175, -120, 660, 710) | box('back', 120, 175, 660, 710)
CLOTH &= ~HORN & ~BELLS & ~box('front', -45, 45, 120, 600)
base = {
    'cloth': cloth_ramps(CLOTH),
    'horn': plain(HORN & ~BELLS & ((H >= 140) | (H < 12))),
    'bell': plain(BELLS, True),
    'band': plain(box('back', -80, 80, 700, 728) & (S < 170) & (Vv < 160)),
    'tunic': plain(box('front', -28, 28, 500, 560)),
    'skirt': plain(box('front', -90, 45, 175, 300) & cool & ~GOLD & (S > 40) & (Vv > 60)),   # the under-skirt and the tunic's skirt: the art's dusty plum panels between the cape's front corners (Chris: patterned plum, not dark)
    'sleeve': plain(box('front', -200, -150, 405, 440) | box('front', 150, 200, 405, 440)),
    'leg': plain((box('front', -80, -45, 145, 180) | box('front', 45, 80, 145, 180)) & (H >= 3) & (H <= 25) & (Vv > 70)),   # the bare legs under the skirt: pale, warm skin
    'boot': plain((box('front', -110, -40, 5, 90) | box('front', 40, 110, 5, 90)) & (S > 60), True),   # (S > 60: not the background's grey at the edges; the bright orange highlights kept: Chris asked for them)
    'sole': plain((box('front', -112, -40, 0, 12) | box('front', 40, 112, 0, 12) | box('side', -110, 60, 0, 12)) & (S > 70)),   # the sole: drop the grey of the background at its edges
    'bootCuff': plain((box('front', -100, -35, 98, 126) | box('front', 35, 100, 98, 126)) & (S > 60)),
    'belt': plain(box('front', -70, -20, 470, 488) | box('front', 20, 36, 470, 488)),
    'hand': plain((box('front', -205, -160, 335, 405) | box('front', 160, 205, 335, 405)) & (H >= 3) & (H <= 25) & (Vv > 60) & (S < 200)),   # the skin, its shading included (Chris: warmer, with contrast)
    'gem': plain(box('front', -9, 9, 566, 590)),
    'dark': plain(box('front', -52, -38, 610, 650) | box('front', 38, 52, 610, 650)),
    'gold': plain(GOLD & CLOTH, True),
}
# the face and lips come from the portrait, where they are painted large (the turnaround's face is 30 px across)
po = cv2.imread(ART + 'portraits/Kore-Portrait.png'); prgb = po[..., ::-1].astype(float)
def pbox(x0, x1, y0, y1): r = np.zeros(po.shape[:2], bool); r[y0:y1, x0:x1] = True; return r
phsv = cv2.cvtColor(po, cv2.COLOR_BGR2HSV).astype(int)
lips = pbox(745, 835, 650, 690) & (phsv[..., 0] < 8) & (phsv[..., 1] > 90)
skin = pbox(650, 860, 600, 760) & ~pbox(735, 845, 640, 700) & (phsv[..., 0] >= 4) & (phsv[..., 0] <= 22) & (phsv[..., 2] > 120)
base['face'] = {'cool': ramp(skin, src=prgb), 'warm': None, 'ws': 0}
base['lip'] = {'cool': ramp(lips, src=prgb), 'warm': None, 'ws': 0}
base['neck'] = base['face']
# the game's chin under the hood: the face's own colours, deep in the hood's plum shadow
pl = np.array([38, 20, 36]); base['faceShadow'] = {'cool': [[int(v) for v in np.array(c) * 0.3 + pl * 0.55] for c in base['face']['cool']], 'warm': None, 'ws': 0}
# the lining: the undersides of the hems, warm and dark
lin = base['cloth']['warm']; base['lining'] = {'cool': [[int(c * 0.55) for c in x] for x in base['cloth']['cool']], 'warm': [[int(c * 0.8) for c in x] for x in lin], 'ws': 0.5}

FALLBACK = {'tskirt': 'skirt', 'bootTop': 'boot', 'cowl': 'cloth', 'drape': 'cloth', 'tierA': 'cloth', 'tierB': 'cloth', 'tierC': 'cloth', 'tierD': 'cloth', 'tierE': 'cloth', 'collar': 'cloth', 'cuff': 'sleeve', 'gold': 'gold'}
groups = {k: v for k, v in base.items() if v and k != 'cloth'}
for g, src in FALLBACK.items():
    if g not in groups: groups[g] = base[src]

# ---- per part from the fitted model's part map
used = {}
pm = {v: cv2.imread(f'out/partmap_{v}.png', cv2.IMREAD_UNCHANGED) for v in CX}
ids = json.load(open('out/group_ids.json')) if os.path.exists('out/group_ids.json') else None
if ids and all(p is not None for p in pm.values()):
    for name, gi in ids.items():
        if name in ('face', 'faceShadow', 'lip', 'neck', 'gem', 'lining', 'gold', 'hand', 'belt', 'skirt', 'leg', 'boot', 'bootTop', 'bootCuff', 'sole', 'tskirt'): continue   # small parts, and the boots (lit from the front in the art): the hand-picked boxes are surer
        sel = np.zeros_like(m)
        for v, img in pm.items():
            # the part map is drawn at 1 px per sheet px over x -240..240, y 0..860 (row 0 = y 860)
            r = img[..., 2] if img.ndim == 3 else img
            lab_ = (r.astype(int) - 2) // 4; ok = ((r.astype(int) & 3) == 2) & (lab_ == gi)
            if img.ndim == 3: ok &= img[..., 1] < 128   # not a lining
            ok = cv2.erode(ok.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
            ys, xs = np.nonzero(ok); cols = np.round(CX[v] + SG[v] * (xs - 240)).astype(int); rows = (856 - (860 - ys)).astype(int)
            k = (cols >= 0) & (cols < m.shape[1]) & (rows >= 0) & (rows < m.shape[0]); sel[rows[k], cols[k]] = True
        sel &= m
        is_cloth = name in FALLBACK and FALLBACK[name] == 'cloth' or name in ('skirt',)
        r = cloth_ramps(sel) if is_cloth else plain(sel, name in ('bell', 'gold'))
        if r and r['n'] > (400 if is_cloth else 120): groups[name] = r; used[name] = r['n']
groups['_default'] = base['cloth']
out = {'groups': groups, 'gold': ramp(GOLD & CLOTH, 9), 'fromPartMap': used}
json.dump(out, open('out/ramps_v3.json', 'w'))
# a picture of every ramp
keys = [k for k in groups if not k.startswith('_')]; sw = 26; img = np.zeros((len(keys) * sw, 17 * sw * 2 + 140, 3), np.uint8) + 40
for i, k in enumerate(keys):
    for side, key in enumerate(['cool', 'warm']):
        st = groups[k][key] or []
        for j, cc in enumerate(st): img[i * sw:(i + 1) * sw - 2, 140 + side * 17 * sw + j * sw:140 + side * 17 * sw + (j + 1) * sw - 1] = cc[::-1]
    cv2.putText(img, f"{k} {'*' if k in used else ''}", (4, i * sw + 17), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1)
cv2.imwrite('out/ramps_v3.png', img)
print('ramps:', len(keys), 'parts; read from the part map:', used)
