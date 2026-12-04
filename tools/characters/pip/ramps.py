"""Pip's colour ramps, read from the art, one per part (the grade's targets). Kore's and Io's method:
each part's own pixels of the turnaround, sorted dark to light; stop k of the ramp is the colour at that rank (the more saturated half of each rank band).
The fur's three colours come from the art's own blocks (the same labels furmap.py paints the head with); the eyes, nose and mouth from the portrait,
where they are big enough to read. Boxes are in each view's own terms (kit/sheet.py): front x, side -z, back -x; y up.  Writes out/ramps.json and out/ramps.png.
"""
import os, sys, json
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../kit'))
os.environ.setdefault('CHAR', 'pip')
from sheet import *

m = load_mask()
rgb = im[..., ::-1].astype(float); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(int); H, S, Vv = hsv[..., 0], hsv[..., 1], hsv[..., 2]
lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32); bb = lab[..., 2] - 128; aa = lab[..., 1] - 128
GOLD = (np.clip((bb - 18) / 14, 0, 1) * np.clip((lab[..., 0] - 130) / 30, 0, 1) * np.clip((bb - aa * 0.55) / 10, 0, 1)) > 0.35
TEAL = (H >= 70) & (H <= 112) & (S > 35)
def B(view, x0, x1, y0, y1): return box(view, x0, x1, y0, y1, m)

def ramp(sel, n=17, src=None):
    src = rgb if src is None else src; LL = 0.299 * src[..., 0] + 0.587 * src[..., 1] + 0.114 * src[..., 2]
    SS = cv2.cvtColor(src[..., ::-1].astype(np.uint8), cv2.COLOR_BGR2HSV)[..., 1]
    c = src[sel]; l = LL[sel]; s = SS[sel]; o = np.argsort(l); N = len(o); out_ = []
    for p in np.linspace(1, 99, n):
        a = int(max(0, (p - 3) / 100 * N)); b = int(min(N, (p + 3) / 100 * N)); idx = o[a:max(b, a + 1)]; ss = s[idx]; keep = idx[ss >= np.median(ss)]; out_.append(c[keep].mean(0))
    return np.array(out_).round().astype(int).tolist()
def plain(sel, keep_gold=False, src=None):
    if src is None and not keep_gold: sel = sel & ~GOLD
    if sel.sum() < 30: return None
    return {'cool': ramp(sel, src=src), 'warm': None, 'ws': 0, 'n': int(sel.sum())}
def flat(c, k=0.12):   # a near-flat ramp round one colour (the eye's small pieces)
    c = np.array(c, float); return {'cool': [[int(np.clip(v, 0, 255)) for v in c * (1 - k + 2 * k * i / 16)] for i in range(17)], 'warm': None, 'ws': 0}

# ---- the fur: the art's own colour blocks (as furmap.py), head and tail
warm = (H <= 25) | (H >= 170)
ORANGE = m & warm & (S >= 125) & (Vv >= 105); CREAM = m & warm & (S < 125) & (Vv >= 140); DARK = m & (Vv < 105) & ~TEAL
HEAD = B('front', -110, 110, 640, 846) | B('side', -120, 120, 640, 846) | B('back', -110, 110, 640, 846)
TAIL = B('back', -80, 80, 110, 380) | B('side', 60, 210, 130, 420)
EYES = B('front', -45, 45, 678, 728) | B('side', -70, -30, 675, 720)
base = {
    'fur': plain((HEAD | TAIL) & ORANGE & ~EYES),
    'furWhite': plain((HEAD | TAIL) & CREAM & ~EYES & ~B('front', -40, 40, 640, 672)),
    'furDark': plain(HEAD & DARK & (B('front', -110, 110, 760, 846) | B('back', -110, 110, 760, 846) | B('side', -60, 30, 760, 846)) & (Vv > 30)),
    'earIn': plain((B('front', 40, 85, 765, 810) | B('front', -85, -40, 765, 810)) & warm & (S < 140) & (Vv >= 120) & (Vv < 235)),
    'neck': plain(B('front', -16, 16, 606, 640) & warm & (Vv >= 110)),
    'brow': plain((B('front', 8, 58, 708, 730) | B('front', -58, -8, 708, 730)) & (Vv < 110)),
    'cape': plain((B('front', -150, 150, 500, 600) | B('back', -150, 150, 480, 645) | B('side', -110, 90, 480, 645)) & TEAL),
    'capeLining': plain((B('front', -115, 115, 195, 300) | B('side', 10, 70, 215, 300) | B('side', 60, 110, 390, 500)) & TEAL & (Vv < 90)),
    'coat': plain(B('front', -50, -12, 462, 540) & (S < 160) & (Vv < 190) & ~TEAL),
    'coatSkirt': plain((B('front', 15, 60, 330, 395) | B('front', -60, -20, 330, 395) | B('back', -95, -60, 200, 380) | B('back', 60, 95, 200, 380)) & (S < 165) & ~TEAL),
    'belt': plain((B('front', -72, -14, 436, 452) | B('front', 30, 70, 436, 452) | B('front', -10, 30, 470, 520) & (S > 150)) & ~TEAL & (Vv < 200)),
    'trousers': plain((B('front', -95, -35, 185, 280) | B('front', 35, 95, 185, 280) | B('side', -100, -10, 185, 250)) & ~TEAL),
    'boot': plain((B('front', -105, -30, 15, 118) | B('front', 30, 105, 15, 118) | B('side', -120, 30, 15, 118)) & (S > 60)),
    'sole': plain((B('front', -140, -30, 0, 12) | B('front', 30, 140, 0, 12)) & (S > 60)),
    'bootCuff': plain((B('front', -105, -30, 128, 170) | B('front', 30, 105, 128, 170)) & (S > 60)),
    'cuff': plain((B('front', 105, 165, 440, 478) | B('front', -165, -105, 440, 478)) & (Vv > 150) & (S < 170)),
    'gauntlet': plain((B('front', 150, 195, 402, 440) | B('front', -195, -150, 402, 440)) & ~GOLD),
    'glove': plain((B('front', 180, 215, 322, 395) | B('front', -215, -180, 322, 395) | B('side', -40, 30, 280, 340))),
    'satchel': plain((B('front', -140, -70, 325, 392) | B('back', 70, 140, 330, 392)) & ~TEAL),
    'paper': plain((B('front', -120, -84, 400, 452) | B('back', 48, 84, 395, 450)) & (Vv > 150) & (S < 150), True),
    'scabbard': plain(B('front', 70, 95, 280, 390) & (Vv < 120)),
    'grip': plain(B('front', 48, 62, 430, 486) & (Vv < 110)),
    'gem': plain((B('front', 40, 62, 484, 506) | B('side', -84, -60, 478, 500)) & (H > 40) & (H < 90) & (S > 60), True),
    'gold': plain(GOLD & (B('front', -150, 150, 250, 600) | B('back', -150, 150, 250, 600)), True),
}
# the eyes, nose and mouth from the portrait (the turnaround's eye is 25 px across)
po = cv2.imread(ART + CFG['portrait']); prgb = po[..., ::-1].astype(float); phsv = cv2.cvtColor(po, cv2.COLOR_BGR2HSV).astype(int)
def pbox(x0, x1, y0, y1): r = np.zeros(po.shape[:2], bool); r[y0:y1, x0:x1] = True; return r
EYE = pbox(560, 730, 430, 570) | pbox(820, 890, 400, 520)
pH, pS, pV = phsv[..., 0], phsv[..., 1], phsv[..., 2]
ew = EYE & (pS < 70) & (pV > 175)
ir = EYE & (pH >= 6) & (pH <= 22) & (pS > 150) & (pV > 80) & (pV < 235)
pu = EYE & (pV < 45)
base['eyeWhite'] = plain(ew, src=prgb); base['iris'] = plain(ir, src=prgb); base['pupil'] = plain(pu, src=prgb)
base['eyeHi'] = flat([252, 250, 244], 0.02)
NOTBG = (pH < 30) | (pH > 172)
base['nose'] = plain(pbox(880, 985, 530, 610) & (pV < 90) & NOTBG, src=prgb)
base['mouth'] = plain(pbox(700, 960, 600, 680) & (pV < 90) & (pS > 60) & NOTBG, src=prgb)
base['scrollLine'] = flat([120, 74, 46], 0.1)
# the sword's blade (hidden in the scabbard at rest): the steel of the Wayfinder's Shortsword picture
ws = cv2.imread(os.path.join(ROOT, 'assets/2d/weapons/Wayfinders-Shortsword.png'), cv2.IMREAD_UNCHANGED); wh = cv2.cvtColor(ws[..., :3], cv2.COLOR_BGR2HSV)
base['steel'] = plain((wh[..., 1] < 40) & (wh[..., 2] > 90) & (ws[..., 3] > 200), src=ws[..., 2::-1].astype(float))
for k in ('eyeWhite', 'iris', 'pupil', 'nose', 'mouth'):
    if not base[k]: print('no pixels for', k)
groups = {k: v for k, v in base.items() if v}
groups['_default'] = base['coat']
res = {'groups': groups, 'gold': ramp(GOLD & (B('front', -150, 150, 250, 600) | B('back', -150, 150, 250, 600)), 9), 'fromPartMap': {}}
json.dump(res, open(out('ramps.json'), 'w'))
keys = [k for k in groups if not k.startswith('_')]; sw = 26; pic = np.zeros((len(keys) * sw, 17 * sw * 2 + 140, 3), np.uint8) + 40
for i, k in enumerate(keys):
    for side, key in enumerate(['cool', 'warm']):
        for j, cc in enumerate(groups[k][key] or []): pic[i * sw:(i + 1) * sw - 2, 140 + side * 17 * sw + j * sw:140 + side * 17 * sw + (j + 1) * sw - 1] = cc[::-1]
    cv2.putText(pic, k, (4, i * sw + 17), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1)
cv2.imwrite(out('ramps.png'), pic)
print('ramps:', len(keys), 'parts')
