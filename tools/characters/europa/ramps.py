"""Europa's colour ramps, read from the art, one per part (the grade's targets).   CHAR=europa | europa-fox  python3 ramps.py
Kore's, Io's and Pip's method: each part's own pixels of the turnaround, sorted dark to light; stop k of the ramp is the colour at that rank
(the more saturated half of each rank band). The patchwork's four cloths come from the art's own colour blocks (labels.py), the mask's from
the mask's own blocks; the face's skin and lips (the witch), and the eyes, nose and mouth (the fox) from the portrait, where they are big
enough to read. Boxes are in each view's own terms (kit/sheet.py): front x, side -z, back -x; y up.  Writes out/ramps.json and out/ramps.png.
"""
import os, sys, json
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../kit'))
os.environ.setdefault('CHAR', 'europa')
from sheet import *

FOX = NAME == 'europa-fox'
m = load_mask()
rgb = im[..., ::-1].astype(float); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(int); H, S, Vv = hsv[..., 0], hsv[..., 1], hsv[..., 2]
lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32); bb = lab[..., 2] - 128; aa = lab[..., 1] - 128
GOLD = (np.clip((bb - 18) / 14, 0, 1) * np.clip((lab[..., 0] - 130) / 30, 0, 1) * np.clip((bb - aa * 0.55) / 10, 0, 1)) > 0.35
TEAL = (H >= 70) & (H <= 112) & (S > 35)
RED = ((H <= 8) | (H >= 168)) & (S > 110) & (Vv > 70)
WARM = (H <= 25) | (H >= 170)
SKIN = WARM & (S > 50) & (S < 175) & (Vv > 130) & ~GOLD
def B(view, x0, x1, y0, y1): return box(view, x0, x1, y0, y1, m)
def both(view, x0, x1, y0, y1): return B(view, x0, x1, y0, y1) | B(view, -x1, -x0, y0, y1)

def ramp(sel, n=17, src=None):
    src = rgb if src is None else src; LL = 0.299 * src[..., 0] + 0.587 * src[..., 1] + 0.114 * src[..., 2]
    SS = cv2.cvtColor(src[..., ::-1].astype(np.uint8), cv2.COLOR_BGR2HSV)[..., 1]
    c = src[sel]; l = LL[sel]; s = SS[sel]; o = np.argsort(l); N = len(o); out_ = []
    for p in np.linspace(1, 99, n):
        a = int(max(0, (p - 3) / 100 * N)); b = int(min(N, (p + 3) / 100 * N)); idx = o[a:max(b, a + 1)]; ss = s[idx]; keep = idx[ss >= np.median(ss)]; out_.append(c[keep].mean(0))
    return np.array(out_).round().astype(int).tolist()
def plain(sel, keep_gold=False, src=None):
    if src is None and not keep_gold: sel = sel & ~GOLD
    if sel.sum() < 30: print('  few pixels:', int(sel.sum())); return None
    return {'cool': ramp(sel, src=src), 'warm': None, 'ws': 0, 'n': int(sel.sum())}
def flat(c, k=0.12):
    c = np.array(c, float); return {'cool': [[int(np.clip(v, 0, 255)) for v in c * (1 - k + 2 * k * i / 16)] for i in range(17)], 'warm': None, 'ws': 0}
def darker(r, k=0.6): return {'cool': [[int(v * k) for v in c] for c in r['cool']], 'warm': None, 'ws': 0}

# the art's colour blocks (labels.py), put back into the sheet's own pixels
LB = {}
for ch, name in [(2, 'patch'), (1, 'fur'), (0, 'mask')]:
    full = np.zeros(im.shape[:2], np.uint8)
    for v in CX:
        lab_ = cv2.imread(out(f'labels_{v}.png'))[..., ch] // 40; c0 = CX[v] + X0; r0 = G - Y1
        rs, cs_ = slice(max(0, r0), min(im.shape[0], r0 + 860)), slice(max(0, c0), min(im.shape[1], c0 + 480))
        full[rs, cs_] = np.maximum(full[rs, cs_], lab_[rs.start - r0:rs.stop - r0, cs_.start - c0:cs_.stop - c0])
    LB[name] = np.where(m, full, 0)

base = {}
# ---- the patchwork (both forms): the four cloths, and the darker underside
# each cloth's own pixels only: well inside its blocks, and of its own hue (the printed flowers and the stitches on it left out)
LH = np.degrees(np.arctan2(bb, aa)); LH[LH < -90] += 360
OWN = {1: (LH < 20) & (aa > 8), 2: (LH >= 18) & (LH < 40) & (aa > 20), 3: (LH >= 40) & (LH < 75), 4: (aa < 10) & (bb < 18)}
for k, nm in [(1, 'patchPlum'), (2, 'patchRed'), (3, 'patchGold'), (4, 'patchTeal')]:
    base[nm] = plain((cv2.erode((LB['patch'] == k).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0) & OWN[k], keep_gold=True)
base['lining'] = darker(base['patchRed'], 0.55)

# ---- the outfit's other parts
base['teal'] = plain((both('front', 85, 150, 540, 690) | both('back', 85, 150, 540, 690)) & TEAL)
base['tealIn'] = plain((both('front', 85, 150, 540, 690) | both('back', 85, 150, 540, 690)) & TEAL & (Vv < 85))
base['bodice'] = plain((B('front', -40, -8, 540, 600) | B('front', 8, 40, 540, 600) | B('back', -40, -16, 545, 620) | B('back', 16, 40, 545, 620)) & ~TEAL, keep_gold=FOX)
base['choker'] = plain(B('front', -20, 26, *((670, 682) if FOX else (682, 694))) & ~GOLD & (Vv > 50) & ((H <= 6) | (H >= 160)))
base['strap'] = plain((both('front', 40, 56, 605, 670) | both('back', 38, 56, 600, 660)) & ~TEAL & ~SKIN & (S > 90))
base['belt'] = plain((B('front', 20, 60, 482, 500) | B('back', -40, 30, 480, 505) | B('side', -40, 30, 478, 500)) & ~GOLD & ~TEAL & (Vv < 170) & (S > 70))
base['boot'] = plain((both('front', 35, 92, 20, 130) | both('back', 35, 92, 20, 130)) & (S > 50) & ~GOLD)
base['bootTop'] = plain((both('front', 35, 92, 132, 152) | both('back', 35, 92, 132, 152)) & (S > 50) & ~GOLD)
base['sole'] = plain(both('front', 30, 100, 0, 12) & (S > 30))
base['bootLace'] = plain(both('front', 55, 72, 40, 130) & (Vv > 140) & (S > 60))
base['gold'] = plain(GOLD & (B('front', -60, 70, 470, 505) | B('front', -15, 15, 640, 680) | B('front', -60, -20, 390, 480)), True)
base['steel'] = plain(B('front', -80, 0, 330, 450) & (S < 60) & (Vv > 110) & (Vv < 250), True)
base['dark'] = flat([46, 28, 22], 0.2)
if not FOX:
    base['face'] = None
    base['skin'] = plain(B('front', -36, 36, 640, 678) & SKIN)
    base['arm'] = plain(both('front', 120, 170, 470, 540) & SKIN & (S > 75) & (Vv < 235))
    base['hand'] = plain(both('front', 165, 215, 385, 452) & SKIN & (S > 75) & (Vv < 235))
    base['beads'] = plain(both('front', 155, 190, 448, 468) & (S > 80) & (Vv < 190))
    base['laceRed'] = plain((B('back', -14, 14, 540, 640) | B('back', -12, 12, 470, 535)) & RED & (Vv > 120))
    base['pouch'] = plain((B('front', -112, -52, 440, 498) | B('back', 52, 112, 440, 498)) & ~GOLD & (S > 60))
    base['thread'] = plain(B('front', -20, 4, 380, 450) & (S > 140) & (Vv > 200) & ((H < 20) | (H > 170)), True) or flat([250, 120, 50], 0.2)
    base['headband'] = plain((B('back', -60, 60, 744, 762) | B('side', 10, 60, 744, 762)) & TEAL)
    hairS = (B('back', -85, 85, 690, 835) | B('side', 20, 90, 700, 830)) & ~TEAL & ~GOLD & ~SKIN & (Vv > 40)
    hairS = (B('back', -85, 85, 690, 835) | B('side', 20, 90, 700, 830)) & ~TEAL & (Vv > 40)
    base['hair'] = plain(hairS, keep_gold=True)
    base['hairEar'] = plain((both('front', 30, 60, 805, 845)) & (Vv > 40) & ~(Vv > 200), keep_gold=True)
    # the mask: its own blocks, from the turnaround; the face's skin and lips from the portrait (a closed smile there, a grin in the turnaround)
    base['mask'] = plain(LB['mask'] == 1, keep_gold=True); base['maskRed'] = plain(LB['mask'] == 2, keep_gold=True); base['maskDark'] = plain(LB['mask'] == 3, keep_gold=True)
    po = cv2.imread(ART + CFG['portrait']); prgb = po[..., ::-1].astype(float); phsv = cv2.cvtColor(po, cv2.COLOR_BGR2HSV).astype(int); pH, pS, pV = phsv[..., 0], phsv[..., 1], phsv[..., 2]
    def pbox(x0, x1, y0, y1): r = np.zeros(po.shape[:2], bool); r[y0:y1, x0:x1] = True; return r
    pskin = ((pH <= 22) | (pH >= 172)) & (pS > 50) & (pS < 170) & (pV > 120)
    # the face's skin from the turnaround (the portrait's warm light makes it oranger than the rest of her): chin and both cheeks
    base['face'] = plain((B('front', -16, 24, 702, 714) | B('front', -32, -16, 718, 740) | B('front', 24, 40, 718, 740)) & SKIN) or plain((pbox(500, 700, 700, 790) | pbox(620, 720, 620, 660) | pbox(440, 520, 620, 700)) & pskin, src=prgb)
    base['lip'] = plain(pbox(530, 620, 660, 692) & (pS > 80) & ((pH <= 10) | (pH >= 165)), src=prgb)
    base['teeth'] = flat([238, 230, 214], 0.08)
    base['mouth'] = flat([92, 34, 30], 0.25)
    if base['lip'] is None: base['lip'] = flat([196, 98, 84], 0.15)
    # her eyes, seen through the mask's eye holes (the portrait's): brown irises, dark pupils and lash line, the whites in the mask's shade
    EYE = pbox(615, 680, 495, 548) | pbox(435, 490, 530, 580)
    base['iris'] = plain(EYE & (pH >= 6) & (pH <= 25) & (pS > 120) & (pV > 70) & (pV < 230), src=prgb) or flat([150, 84, 30], 0.2)
    base['pupil'] = plain(EYE & (pV < 40), src=prgb) or flat([30, 16, 12], 0.2)
    base['eyeWhite'] = plain((pbox(600, 700, 505, 545) | pbox(430, 500, 535, 575)) & (pS < 90) & (pV > 150) & (pV < 250), src=prgb) or flat([236, 222, 204], 0.08)
    base['eyeHi'] = flat([252, 250, 244], 0.02)
    base['lash'] = flat([44, 26, 22], 0.25)
    base['maskRim'] = darker(base['mask'], 0.82)
    base['maskDark'] = flat([52, 36, 36], 0.25)
    base['eyeWhite'] = darker(base['eyeWhite'], 0.86)
else:
    FUR = LB['fur']
    warm = WARM
    ORANGE = m & warm & (S >= 120) & (Vv >= 105); CREAM = m & warm & (S < 120) & (Vv >= 140); DARK = m & (Vv < 100) & ~TEAL
    HEAD = B('front', -110, 110, 690, 862) | B('side', -110, 60, 690, 862) | B('back', -110, 110, 690, 862)
    TAIL = B('front', -240, -95, 160, 480) | B('side', 30, 240, 170, 520) | B('back', -80, 80, 170, 520)
    ARMS = both('front', 95, 160, 470, 560) | both('back', 95, 160, 470, 560)
    base['fur'] = plain((FUR == 1) | ((TAIL | ARMS) & ORANGE), keep_gold=True)
    base['furWhite'] = plain((FUR == 2) | (TAIL & CREAM), keep_gold=True)
    base['furDark'] = plain((FUR == 3) & HEAD & (Vv > 25), keep_gold=True)
    base['earIn'] = plain(both('front', 28, 58, 800, 835) & warm & (S < 140) & (Vv >= 130) & (Vv < 240), keep_gold=True)
    base['hair'] = plain(B('back', -48, 48, 726, 800) & ~TEAL & (Vv > 35), keep_gold=True)
    base['glove'] = plain(both('front', 165, 215, 380, 440) & (Vv < 150) & ~GOLD)
    base['cuff'] = plain(both('front', 150, 185, 445, 470) & (Vv < 160) & ~GOLD)
    base['beads'] = plain(B('front', 145, 175, 470, 490) & (S > 80) & ~(Vv < 60))
    base['laceGold'] = plain(B('back', -14, 14, 540, 640) & GOLD, True) or base['gold']
    base['laceDark'] = plain(B('front', -10, 10, 590, 625) & (Vv < 80))
    base['wood'] = plain((B('front', 70, 105, 450, 460) | B('front', 70, 105, 500, 512)) & (Vv < 170)) or flat([120, 76, 44], 0.2)
    base['thread'] = plain(B('front', 74, 100, 462, 498) & (Vv > 200) & (S > 80), True) or flat([255, 210, 90], 0.15)
    po = cv2.imread(ART + CFG['portrait']); prgb = po[..., ::-1].astype(float); phsv = cv2.cvtColor(po, cv2.COLOR_BGR2HSV).astype(int); pH, pS, pV = phsv[..., 0], phsv[..., 1], phsv[..., 2]
    def pbox(x0, x1, y0, y1): r = np.zeros(po.shape[:2], bool); r[y0:y1, x0:x1] = True; return r
    EYE = pbox(620, 730, 470, 560) | pbox(830, 895, 520, 600)
    base['iris'] = plain(EYE & (pH >= 8) & (pH <= 25) & (pS > 150) & (pV > 90) & (pV < 240), src=prgb)
    base['pupil'] = plain(EYE & (pV < 45), src=prgb)
    base['eyeWhite'] = plain(EYE & (pS < 80) & (pV > 170), src=prgb) or flat([240, 226, 205], 0.08)
    base['eyeHi'] = flat([252, 250, 244], 0.02)
    NOTBG = (pH < 30) | (pH > 172)
    base['nose'] = plain(pbox(860, 950, 630, 700) & (pV < 80) & NOTBG, src=prgb)
    base['mouth'] = plain(pbox(700, 870, 680, 750) & (pV < 90) & NOTBG, src=prgb) or flat([70, 34, 28], 0.2)
    base['brow'] = plain(pbox(590, 700, 400, 460) & (pV < 110) & NOTBG, src=prgb)
for k in list(base):
    if base[k] is None: print('no pixels for', k)
groups = {k: v for k, v in base.items() if v}
groups['_default'] = base['patchRed']
res = {'groups': groups, 'gold': ramp(GOLD & (B('front', -60, 70, 470, 505) | B('front', -15, 15, 640, 680)), 9), 'fromPartMap': {}}
json.dump(res, open(out('ramps.json'), 'w'))
keys = [k for k in groups if not k.startswith('_')]; sw = 26; pic = np.zeros((len(keys) * sw, 17 * sw + 140, 3), np.uint8) + 40
for i, k in enumerate(keys):
    for j, cc in enumerate(groups[k]['cool']): pic[i * sw:(i + 1) * sw - 2, 140 + j * sw:140 + (j + 1) * sw - 1] = cc[::-1]
    cv2.putText(pic, k, (4, i * sw + 17), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1)
cv2.imwrite(out('ramps.png'), pic)
print('ramps:', len(keys), 'parts')
