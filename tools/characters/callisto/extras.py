"""The hare's extra proof picture: her ears (from behind and the side), her tail and her bow, each beside the art in the same box,
then the tail turned.   CHAR=callisto-hare python3 tools/characters/callisto/extras.py   (after run.cjs callisto-hare build)
Writes docs/callisto-hare/v1/Callisto-Hare_ears_tail_bow.png."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../kit'))
os.environ.setdefault('CHAR', 'callisto-hare')
from sheet import *
F = cv2.FONT_HERSHEY_SIMPLEX
D = os.path.join(ROOT, CFG['docs']); os.makedirs(D, exist_ok=True)
CL = {c[0]: c for c in CFG['close']}
def label(img, text, h=46, s=0.7):
    bar = np.full((h, img.shape[1], 3), 255, np.uint8); cv2.putText(bar, text, (10, int(h * 0.68)), F, s, (40, 30, 40), 2, cv2.LINE_AA); return np.vstack([bar, img])
def fit(img, h): k = h / img.shape[0]; return cv2.resize(img, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC)
def row(t, gap=8):
    H = max(x.shape[0] for x in t); o = []
    for i, x in enumerate(t):
        o.append(np.vstack([x, np.full((H - x.shape[0], x.shape[1], 3), 255, np.uint8)]) if x.shape[0] < H else x)
        if i < len(t) - 1: o.append(np.full((H, gap, 3), 255, np.uint8))
    return np.hstack(o)
def col(r, gap=8):
    W = max(x.shape[1] for x in r); o = []
    for i, x in enumerate(r):
        o.append(np.hstack([x, np.full((x.shape[0], W - x.shape[1], 3), 255, np.uint8)]) if x.shape[1] < W else x)
        if i < len(r) - 1: o.append(np.full((gap, W, 3), 255, np.uint8))
    return np.vstack(o)
def beside(nm, h, txt):
    _, v, x0, x1, y0, y1 = CL[nm]; r = cv2.imread(out(f'gclose_{nm}.png'))
    a = cv2.resize(artbox(v, x0, x1, y0, y1), (r.shape[1], r.shape[0]), interpolation=cv2.INTER_CUBIC)
    return label(fit(np.hstack([r, a]), h), txt)
top = row([beside('headB', 440, 'ears from behind: model | art'), beside('headS', 440, 'ears from the side: model | art')])
mid = row([beside('tailB', 340, 'tail from behind: model | art'), beside('tailS', 340, 'tail from the side: model | art')])
bow = beside('bowB', 620, 'bow on her back: model | art')
tp = [label(fit(cv2.imread(out(f'g_tailP{i}.png')), 300), f'tail, turned {i}', s=0.6) for i in (1, 2, 3) if os.path.exists(out(f'g_tailP{i}.png'))]
cv2.imwrite(os.path.join(D, f"{CFG['file']}_ears_tail_bow.png"), col([top, mid, row([bow, col([row(tp[:2]), row(tp[2:])]) if tp else bow])]))
print('written', os.path.join(CFG['docs'], f"{CFG['file']}_ears_tail_bow.png"))
