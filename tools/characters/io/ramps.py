"""Io's colour ramps, read from the art, one per part (the grade's targets). Kore's method (tools/kore-v3/ramps_v3.py):
each part's own pixels of the turnaround, sorted dark to light; stop k of the ramp is the colour at that rank (the more
saturated half of each rank band). The red cloth gets two ramps, crimson and orange-red, with the share of orange measured.
Which pixels belong to which part: the model's part map drawn from the sheet's three angles (once built), else a hand-picked box.
Boxes are in each view's own terms (kit/sheet.py): front x, side -z, back -x; y up.  Writes out/ramps.json and out/ramps.png.
"""
import os, sys, json
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../kit'))
os.environ.setdefault('CHAR', 'io')
from sheet import *

m = load_mask()
rgb = im[..., ::-1].astype(float); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(int); H, S, Vv = hsv[..., 0], hsv[..., 1], hsv[..., 2]
L = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32); bb = lab[..., 2] - 128; aa = lab[..., 1] - 128
GOLD = (np.clip((bb - 18) / 14, 0, 1) * np.clip((lab[..., 0] - 130) / 30, 0, 1) * np.clip((bb - aa * 0.55) / 10, 0, 1)) > 0.35
def B(view, x0, x1, y0, y1): return box(view, x0, x1, y0, y1, m)

def ramp(sel, n=17, src=None):
    src = rgb if src is None else src; LL = 0.299 * src[..., 0] + 0.587 * src[..., 1] + 0.114 * src[..., 2]
    SS = cv2.cvtColor(src[..., ::-1].astype(np.uint8), cv2.COLOR_BGR2HSV)[..., 1]
    c = src[sel]; l = LL[sel]; s = SS[sel]; o = np.argsort(l); N = len(o); out_ = []
    for p in np.linspace(1, 99, n):
        a = int(max(0, (p - 3) / 100 * N)); b = int(min(N, (p + 3) / 100 * N)); idx = o[a:max(b, a + 1)]; ss = s[idx]; keep = idx[ss >= np.median(ss)]; out_.append(c[keep].mean(0))
    return np.array(out_).round().astype(int).tolist()
red = (H >= 160) | (H <= 16)
warm = (H >= 3) & (H <= 16)
cool = (H >= 160) | (H <= 2)
def cloth_ramps(sel):
    sel = sel & ~GOLD & red
    w, c = sel & warm, sel & cool
    if w.sum() < 60 or c.sum() < 60: return None
    return {'cool': ramp(c), 'warm': ramp(w), 'ws': round(float(w.sum() / max(1, (w | c).sum())), 3), 'n': int(sel.sum())}
def plain(sel, keep_gold=False):
    sel = sel & ~GOLD if not keep_gold else sel
    if sel.sum() < 30: return None
    return {'cool': ramp(sel), 'warm': None, 'ws': 0, 'n': int(sel.sum())}

# ---- hand-picked boxes
HAIRY = (H >= 5) & (H <= 12) & (Vv < 175)   # the hair's browns, under the brim's edges
HAT = (B('front', -105, 50, 742, 845) | B('back', -50, 105, 742, 845) | B('side', -60, 160, 742, 845) | B('front', -135, 135, 662, 700) | B('back', -135, 135, 630, 690)) & red & ~GOLD & ~HAIRY
CLOTH = (B('back', -200, 200, 110, 520) | B('side', -40, 110, 120, 520) | B('front', -210, -100, 110, 520) | B('front', 100, 210, 110, 520)) & ~B('back', -80, 80, 390, 640)
for v in ('front', 'back'): CLOTH &= ~B(v, -205, -125, 325, 475) & ~B(v, 125, 205, 325, 475)
CLOTH &= ~B('side', -45, 45, 325, 475) & ~HAIRY & ~((H >= 5) & (H <= 22) & (S < 150) & (Vv > 170))
base = {
    'cloth': cloth_ramps(CLOTH),
    'hat': cloth_ramps(HAT),
    'brimUnder': plain(B('front', -150, -95, 622, 648) & red | B('front', 95, 150, 622, 648) & red | B('side', -150, -60, 606, 640) & red),
    'hatBand': plain(B('front', -50, 0, 702, 728) & (Vv < 170) & (S > 60) | B('back', -40, 40, 696, 724) & (Vv < 170) & (S > 60)),
    'bodice': plain(B('front', -32, 32, 500, 562) & (Vv < 150)),
    'chemise': plain(B('front', -15, 30, 572, 600) & (S < 120) & (Vv > 140)),
    'belt': plain(B('front', -40, -3, 468, 490) | B('front', 32, 55, 468, 490)),
    'book': plain(B('front', -88, -22, 355, 425) & (Vv < 150)),
    'beads': plain((B('front', -178, -132, 398, 440) | B('side', -30, 30, 385, 412)) & (Vv > 130) & ~((H >= 8) & (H <= 14) & (Vv > 215) & (S < 120)), True),
    'beadsDark': plain((B('front', -178, -132, 398, 440) | B('back', 132, 178, 398, 440)) & (Vv < 150) & (Vv > 40), True),
    'hair': plain((B('back', -70, 70, 430, 610) | B('side', 40, 120, 420, 600)) & (H >= 3) & (H <= 16), True),
    'arm': plain(B('front', -150, -105, 415, 462) & (H >= 5) & (H <= 20) & (Vv > 150)),
    'hand': plain((B('front', -190, -140, 335, 400) | B('front', 140, 190, 335, 400) | B('front', -150, -105, 415, 462) | B('front', 105, 150, 415, 462)) & (H >= 3) & (H <= 22) & (Vv > 90) & (S > 70) & (S < 210)),
    'sleeve': plain(B('side', -10, 40, 440, 465) & (S < 120) | B('front', -128, -98, 448, 470) & (S < 120)),
    'skirt': plain((B('front', -45, 45, 160, 440) | B('side', -130, -70, 160, 400)) & (S < 160) & (Vv > 50) & ~((H >= 165) & (S > 140))),
    'leg': plain((B('front', -80, -45, 120, 150) | B('front', 45, 80, 120, 150)) & (Vv > 35)),
    'boot': plain((B('front', -105, -30, 5, 75) | B('front', 30, 105, 5, 75) | B('side', -100, 40, 5, 70)) & (S > 60) & (Vv < 215), True),
    'sole': plain((B('front', -108, -33, 0, 10) | B('front', 33, 108, 0, 10)) & (S > 70)),
    'bootCuff': plain((B('front', -95, -35, 84, 112) | B('front', 35, 95, 84, 112)) & (S > 60) & ~GOLD),
    'bootTop': plain((B('front', -92, -40, 114, 128) | B('front', 40, 92, 114, 128)) & (S > 50)),
    'gold': plain(GOLD & (CLOTH | B('front', -30, 60, 455, 500)), True),
}
# the face and lips from the portrait (the turnaround's face is 30 px across)
po = cv2.imread(ART + CFG['portrait']); prgb = po[..., ::-1].astype(float); phsv = cv2.cvtColor(po, cv2.COLOR_BGR2HSV).astype(int)
def pbox(x0, x1, y0, y1): r = np.zeros(po.shape[:2], bool); r[y0:y1, x0:x1] = True; return r
lips = pbox(690, 800, 765, 805) & ((phsv[..., 0] < 7) | (phsv[..., 0] > 170)) & (phsv[..., 1] > 95)
skin = pbox(620, 830, 700, 880) & ~pbox(680, 810, 755, 815) & (phsv[..., 0] >= 4) & (phsv[..., 0] <= 22) & (phsv[..., 2] > 120)
base['face'] = {'cool': ramp(skin, src=prgb), 'warm': None, 'ws': 0}
base['lip'] = {'cool': ramp(lips, src=prgb), 'warm': None, 'ws': 0}
base['neck'] = base['face']
# the hands and forearms: the portrait's skin (the turnaround's hands are a few pixels, their highlights near white)
hsk = plain((B('front', -190, -140, 335, 400) | B('front', 140, 190, 335, 400) | B('back', -190, -140, 335, 400) | B('back', 140, 190, 335, 400)) & (H >= 3) & (H <= 22) & (Vv > 120) & (S > 45) & (S < 170))
base['hand'] = {'cool': [[int(a * 0.5 + b * 0.5) for a, b in zip(c, d)] for c, d in zip(base['face']['cool'], hsk['cool'])], 'warm': None, 'ws': 0}
# the game's chin: the face's own colours, deep in the hat's red shadow
pl = np.array([46, 16, 22]); base['faceShadow'] = {'cool': [[int(v) for v in np.array(c) * 0.5 + pl * 0.45] for c in base['face']['cool']], 'warm': None, 'ws': 0}
# the book's pages: old paper, the skin's colours paled toward cream
base['pages'] = {'cool': [[min(255, int(v * 0.6 + 95)) for v in c] for c in base['face']['cool']], 'warm': None, 'ws': 0}
# the hat's few orange-lit facets: the cloth's orange-red
base['hat']['warm'] = base['cloth']['warm']; base['hat']['ws'] = 0.08
lin = base['cloth']['warm']; base['lining'] = {'cool': [[int(c * 0.55) for c in x] for x in base['cloth']['cool']], 'warm': [[int(c * 0.8) for c in x] for x in lin], 'ws': 0.5}

FALLBACK = {'capelet': 'cloth', 'cape': 'cloth', 'cloak': 'cloth'}
groups = {k: v for k, v in base.items() if v and k != 'cloth'}
for g, src in FALLBACK.items():
    if g not in groups: groups[g] = base[src]

# ---- the cloth parts from the fitted model's part map (drawn 1 px per sheet px over x -240..240, y 0..860; column = CX + u)
used = {}
pm = {v: cv2.imread(out(f'partmap_{v}.png'), cv2.IMREAD_UNCHANGED) for v in CX}
ids = json.load(open(out('group_ids.json'))) if os.path.exists(out('group_ids.json')) else None
if ids and all(p is not None for p in pm.values()):
    for name, gi in ids.items():
        if name not in ('capelet', 'cape', 'cloak', 'hair'): continue
        sel = np.zeros_like(m)
        for v, img in pm.items():
            r = img[..., 2] if img.ndim == 3 else img
            lab_ = (r.astype(int) - 2) // 4; ok = ((r.astype(int) & 3) == 2) & (lab_ == gi)
            if img.ndim == 3: ok &= img[..., 1] < 128
            ok = cv2.erode(ok.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
            ys, xs = np.nonzero(ok); cols = np.round(CX[v] + (xs - 240)).astype(int); rows = (G - (860 - ys)).astype(int)
            k = (cols >= 0) & (cols < m.shape[1]) & (rows >= 0) & (rows < m.shape[0]); sel[rows[k], cols[k]] = True
        sel &= m
        r = cloth_ramps(sel) if name != 'hair' else plain(sel & (H >= 3) & (H <= 16), True)
        if r and r['n'] > 400: groups[name] = r; used[name] = r['n']
groups['_default'] = base['cloth']
res = {'groups': groups, 'gold': ramp(GOLD & CLOTH, 9), 'fromPartMap': used}
json.dump(res, open(out('ramps.json'), 'w'))
keys = [k for k in groups if not k.startswith('_')]; sw = 26; pic = np.zeros((len(keys) * sw, 17 * sw * 2 + 140, 3), np.uint8) + 40
for i, k in enumerate(keys):
    for side, key in enumerate(['cool', 'warm']):
        for j, cc in enumerate(groups[k][key] or []): pic[i * sw:(i + 1) * sw - 2, 140 + side * 17 * sw + j * sw:140 + side * 17 * sw + (j + 1) * sw - 1] = cc[::-1]
    cv2.putText(pic, f"{k} {'*' if k in used else ''}", (4, i * sw + 17), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1)
cv2.imwrite(out('ramps.png'), pic)
print('ramps:', len(keys), 'parts; read from the part map:', used)
