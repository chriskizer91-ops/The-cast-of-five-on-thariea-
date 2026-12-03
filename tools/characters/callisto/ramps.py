"""Callisto's colour ramps, read from the art, one per paint group (the grade's targets). Both forms:
  CHAR=callisto python3 ramps.py   /   CHAR=callisto-hare python3 ramps.py   (run.cjs runs it with CHAR set)
Kore's, Io's and Pip's method: a group's own pixels of the turnaround, sorted dark to light; stop k of the ramp is the colour at that rank
(the more saturated half of each rank band). Which pixels belong to which group: the model's own part map drawn from the sheet's three
angles (run.cjs writes it just before this runs), eroded so the edges don't mix, and filtered by colour (blue cloth, skin, dark leather,
fur ...), so a part that sits a few pixels off the art still reads only its own colours. The eyes, nose and fur close-ups come from the
portraits, where they are big enough to read. Writes out/ramps.json and out/ramps.png.
"""
import os, sys, json
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../kit'))
os.environ.setdefault('CHAR', 'callisto')
from sheet import *

HARE = 'hare' in NAME
K = 0.85
def bx(view, x0, x1, y0, y1): return box(view, x0 * K, x1 * K, int(round(y0 * K)), int(round(y1 * K)), m)
m = load_mask()
rgb = im[..., ::-1].astype(float); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(int); H, S, Vv = hsv[..., 0], hsv[..., 1], hsv[..., 2]
lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32); LL, aa, bb = lab[..., 0], lab[..., 1] - 128, lab[..., 2] - 128
GOLD = (bb > 22) & (LL > 95) & (H >= 12) & (H <= 28) & (bb - aa * 0.6 > 12)          # bright gold and brass
BRONZE = (bb > 12) & (LL > 60) & (H >= 9) & (H <= 28) & (S > 110)
BLUE = (H >= 95) & (H <= 128) & (S > 60)
GEM = (H >= 88) & (H <= 125) & (S > 120) & (Vv > 110)
SKIN = (H >= 4) & (H <= 20) & (S > 60) & (S < 215) & (Vv > 95)
DARK = Vv < 120

def ramp(sel, n=17, src=None):
    src = rgb if src is None else src; L_ = 0.299 * src[..., 0] + 0.587 * src[..., 1] + 0.114 * src[..., 2]
    SS = cv2.cvtColor(src[..., ::-1].astype(np.uint8), cv2.COLOR_BGR2HSV)[..., 1]
    c = src[sel]; l = L_[sel]; s = SS[sel]; o = np.argsort(l); N = len(o); out_ = []
    for p in np.linspace(1, 99, n):
        a = int(max(0, (p - 3) / 100 * N)); b = int(min(N, (p + 3) / 100 * N)); idx = o[a:max(b, a + 1)]; ss = s[idx]; keep = idx[ss >= np.median(ss)]; out_.append(c[keep].mean(0))
    return np.array(out_).round().astype(int).tolist()
def plain(sel, src=None, nmin=40):
    if sel.sum() < nmin: return None
    return {'cool': ramp(sel, src=src), 'warm': None, 'ws': 0, 'n': int(sel.sum())}
def flat(c, k=0.12):
    c = np.array(c, float); return {'cool': [[int(np.clip(v, 0, 255)) for v in c * (1 - k + 2 * k * i / 16)] for i in range(17)], 'warm': None, 'ws': 0}
def lerp(a, b, t): return a + (b - a) * t
def scaled(r, k, add=0): return {'cool': [[int(np.clip(v * k + add, 0, 255)) for v in c] for c in r['cool']], 'warm': None, 'ws': 0}

# ---- the part map: which sheet pixels each group covers, as the game model is drawn from the sheet's three angles
pm = {v: cv2.imread(out(f'partmap_{v}.png'), cv2.IMREAD_UNCHANGED) for v in CX}
ids = json.load(open(out('group_ids.json'))) if os.path.exists(out('group_ids.json')) else {}
def pmsel(name, er=5):
    sel = np.zeros_like(m)
    if name not in ids or any(p is None for p in pm.values()): return sel
    gi = ids[name]
    for v, img in pm.items():
        r = img[..., 2] if img.ndim == 3 else img
        ok = ((r.astype(int) & 3) == 2) & (((r.astype(int) - 2) // 4) == gi)
        if img.ndim == 3: ok &= img[..., 1] < 128
        if er > 1: ok = cv2.erode(ok.astype(np.uint8), np.ones((er, er), np.uint8)) > 0
        ys, xs = np.nonzero(ok); cols = np.round(CX[v] + (xs - 240)).astype(int); rows = (G - (860 - ys)).astype(int)
        k = (cols >= 0) & (cols < m.shape[1]) & (rows >= 0) & (rows < m.shape[0]); sel[rows[k], cols[k]] = True
    return sel & m

# what colours each group may read (pixels of the art under the group that fail its filter are another part's: a buckle, a curl, the arm)
NOTGOLD = ~GOLD & ~BRONZE
FILT = {
    'corset': BLUE & NOTGOLD, 'headband': BLUE & NOTGOLD, 'strap': (BLUE if HARE else DARK & ~BLUE) & NOTGOLD,
    'mask': DARK & NOTGOLD & ~SKIN, 'cowl': DARK & NOTGOLD & ~SKIN, 'lace': DARK & ~SKIN, 'underTop': (Vv < 90) & ~SKIN,
    'skin': SKIN & ~BLUE, 'hand': SKIN, 'face': SKIN,
    'hair': (H <= 20) & (Vv < 200) & ~BLUE & NOTGOLD, 'sleeve': (Vv < 115) & ~BLUE, 'sleeveIn': (Vv < 115) & ~BLUE,
    'trousers': NOTGOLD & ~BLUE & (Vv < 160), 'boot': NOTGOLD & ~BLUE, 'sole': NOTGOLD, 'bootCuff': NOTGOLD, 'bootStrap': NOTGOLD,
    'belt': NOTGOLD & ~BLUE, 'cuff': NOTGOLD & ~SKIN, 'pouch': NOTGOLD & ~BLUE, 'peplum': (Vv < 120) & ~BLUE & NOTGOLD, 'headStrap': NOTGOLD & ~BLUE,
    'glove': NOTGOLD & ~SKIN & ~BLUE, 'sheath': NOTGOLD & (H <= 20) & (S > 90), 'grip': Vv < 120, 'bow': NOTGOLD & (H <= 20) & (S > 90), 'bootLace': Vv < 90,
    'gold': GOLD | BRONZE, 'lantern': GOLD | BRONZE, 'gem': GEM, 'glass': BLUE,
    'fur': (S < 90) & (Vv > 70) & (Vv < 200), 'furWhite': (S < 70) & (Vv >= 175), 'mane': (Vv < 95) & ~BLUE, 'earOut': (S < 110) & (Vv > 50) & ~BLUE,
    'earIn': (S < 110) & (Vv > 120), 'tail': (S < 60) & (Vv > 150), 'silver': (S < 50) & (Vv > 110),
}
ER = {'gold': 1, 'gem': 1, 'glass': 3, 'lantern': 3, 'cuff': 3, 'strap': 3, 'headStrap': 3, 'bootStrap': 3, 'bootLace': 1, 'silver': 1, 'lace': 3, 'mane': 3, 'sheath': 3, 'grip': 1, 'bow': 3, 'hand': 3, 'glove': 3, 'face': 3}
groups, used = {}, {}
for name in ids:
    f = FILT.get(name)
    if f is None: continue
    r = plain(pmsel(name, ER.get(name, 5)) & f, nmin=60)
    if r: groups[name] = r; used[name] = r['n']

# ---- fallbacks and the small pieces
po = cv2.imread(ART + CFG['portrait']); prgb = po[..., ::-1].astype(float); phsv = cv2.cvtColor(po, cv2.COLOR_BGR2HSV).astype(int)
pH, pS, pV = phsv[..., 0], phsv[..., 1], phsv[..., 2]
def pbox(x0, x1, y0, y1): r = np.zeros(po.shape[:2], bool); r[y0:y1, x0:x1] = True; return r
groups.setdefault('gold', plain(GOLD & (bx('front', -200, 200, 330, 620))))
groups.setdefault('gem', plain(GEM & bx('front', -200, 200, 330, 960)))
for k in ('glass', 'lantern'): groups.setdefault(k, groups['gem'] if k == 'glass' else groups['gold'])
groups['eyeHi'] = flat([252, 250, 246], 0.02)
if HARE:
    E = pbox(780, 900, 590, 690)                    # her right eye in the portrait
    groups['eyeWhite'] = plain(E & (pS < 70) & (pV > 170), src=prgb) or flat([236, 228, 214])
    groups['iris'] = plain(E & (pH >= 5) & (pH <= 25) & (pS > 110) & (pV > 70) & (pV < 235), src=prgb) or flat([150, 92, 40])
    groups['pupil'] = plain(E & (pV < 40), src=prgb) or flat([22, 14, 12])
    groups['lash'] = flat([34, 22, 24], 0.2)
    # the nose is rose-brown in the turnaround's front view (about 160, 100, 90 there), not the near-black of the portrait's shadowed tip
    groups['nose'] = flat([156, 98, 90], 0.15)
    groups['mouth'] = flat([70, 46, 46], 0.2)
    groups['whisker'] = flat([236, 232, 226], 0.05)
    groups.setdefault('furWhite', plain(pbox(880, 1060, 740, 860) & (pS < 60) & (pV > 170), src=prgb))
    groups.setdefault('fur', plain(pbox(600, 900, 520, 640) & (pS < 80) & (pV > 80), src=prgb))
    groups.setdefault('mane', plain(pbox(400, 600, 450, 800) & (pV < 90), src=prgb))
    # the ears as the portrait paints them: a pale mauve-lavender hollow, the back a little deeper (the coordinator: paler, mauve-pink inside)
    groups['earIn'] = plain(pbox(240, 420, 150, 400) & (pV > 110) & (pS < 120), src=prgb) or groups.get('earIn')
    groups['earOut'] = scaled(groups['earIn'], 0.86) if groups.get('earIn') else groups.get('earOut', groups['fur'])
    groups.setdefault('tail', groups['furWhite'])
    groups.setdefault('silver', flat([196, 194, 200], 0.25))
else:
    groups['eyeWhite'] = flat([214, 190, 170], 0.08)
    groups['iris'] = flat([88, 56, 40], 0.15)
    groups['pupil'] = flat([24, 16, 14], 0.1)
    groups['lash'] = flat([36, 24, 26], 0.2)
    if 'face' not in groups: groups['face'] = groups.get('skin')
for k in ('sleeveIn',):
    if k not in groups and 'sleeve' in groups: groups[k] = scaled(groups['sleeve'], 0.7)
groups.setdefault('trousers', flat([70, 48, 46], 0.4))
# the second round's own pieces (set here, not read from the part map)
if not HARE:
    # her eyes' strip as the turnaround and portrait show it: skin in the visor's shadow, flat
    sk = groups.get('skin') or flat([214, 150, 112])
    groups['face'] = scaled(sk, 0.68)
    groups['face']['cool'] = [groups['face']['cool'][min(16, max(0, int(round(lerp(5, 12, i / 16)))))] for i in range(17)]
    groups['sleeveGap'] = flat([30, 22, 22], 0.15)                     # the cut-work's dark openings
    groups['glassTop'] = plain(bx('front', 82, 118, 455, 500) & (S < 70) & (Vv > 150)) or flat([228, 218, 196], 0.1)   # the lantern's cream glass
groups['silver'] = flat([188, 188, 196], 0.25)
if HARE:
    tr = groups.get('trousers') or flat([70, 48, 46], 0.4)
    # the print: the art's small flowers, a deeper red-brown than the cloth
    groups['trouserPrint'] = plain(bx('front', -100, 100, 220, 440) & m & (Vv < 80) & (H <= 12) & (S > 80)) or scaled(tr, 0.62)
    groups['lacing'] = flat([28, 22, 26], 0.2)
groups = {k: v for k, v in groups.items() if v}
groups['_default'] = groups['trousers']
res = {'groups': groups, 'gold': ramp(GOLD & bx('front', -200, 200, 330, 960), 9), 'fromPartMap': used}
json.dump(res, open(out('ramps.json'), 'w'))
keys = [k for k in groups if not k.startswith('_')]; sw = 22; pic = np.zeros((len(keys) * sw, 17 * sw + 150, 3), np.uint8) + 40
for i, k in enumerate(keys):
    for j, cc in enumerate(groups[k]['cool']): pic[i * sw:(i + 1) * sw - 2, 150 + j * sw:150 + (j + 1) * sw - 1] = cc[::-1]
    cv2.putText(pic, f"{k} {used.get(k, '')}", (4, i * sw + 15), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (255, 255, 255), 1)
cv2.imwrite(out('ramps.png'), pic)
missing = [k for k in ids if k not in groups]
print('ramps:', len(keys), 'groups;', len(used), 'from the part map', ('; no ramp yet: ' + ', '.join(missing)) if missing else '')
