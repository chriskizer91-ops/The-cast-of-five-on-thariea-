"""Proof sheets for Kore v2.
  python3 sheet.py preview            out/preview_sheet.png  (p_* renders over the art, with outline overlap)
  python3 sheet.py cmp OUT.png        renders from the GLB (g_*_lit) above the art at the same size  -> Kore_cmp.png
  python3 sheet.py oldnew OUT.png     old model / new model / art, front                             -> Kore_old_new.png
  python3 sheet.py close OUT.png      the hood, horns and bells close-up next to the portrait          -> Kore_close.png
"""
import sys, os, json
import numpy as np, cv2

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../..')); OUT = os.path.join(HERE, 'out')
ART = os.path.join(ROOT, 'assets/2d/turnarounds/Kore-Turnaround.png')
W, H = 520, 887
CX = {'front': 363.5, 'side': 855.0, 'back': 1390.5}


def rgb(p): return cv2.cvtColor(cv2.imread(p), cv2.COLOR_BGR2RGB)


def art_crop(view):
    a = rgb(ART); x0 = int(round(CX[view] - W / 2)); out = np.full((H, W, 3), 214, np.uint8)
    a0, a1 = max(x0, 0), min(x0 + W, a.shape[1]); out[:, a0 - x0:a1 - x0] = a[:H, a0:a1]
    return out


def art_mask(view):
    im = art_crop(view).astype(np.int32); d = np.abs(im - np.array([214, 212, 212])).sum(2)
    m = (d > 28).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
    keep = np.zeros_like(m)
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] > 400: keep[lab == i] = 1
    keep = cv2.morphologyEx(keep, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    # the far-off neighbouring views can creep into a crop: keep only what is near the centre column
    keep[:, :20] = 0; keep[:, -20:] = 0
    return keep.astype(bool)


def label(img, text, h=40):
    bar = np.full((h, img.shape[1], 3), 255, np.uint8)
    cv2.putText(bar, text, (12, h - 13), cv2.FONT_HERSHEY_SIMPLEX, 0.75, (40, 30, 50), 2, cv2.LINE_AA)
    return np.vstack([bar, img])


def hcat(ims, gap=8):
    h = max(i.shape[0] for i in ims); out = []
    for i, im in enumerate(ims):
        if im.shape[0] < h: im = np.vstack([im, np.full((h - im.shape[0], im.shape[1], 3), 255, np.uint8)])
        out.append(im)
        if i < len(ims) - 1: out.append(np.full((h, gap, 3), 255, np.uint8))
    return np.hstack(out)


def vcat(ims, gap=8):
    w = max(i.shape[1] for i in ims); out = []
    for i, im in enumerate(ims):
        if im.shape[1] < w: im = np.hstack([im, np.full((im.shape[0], w - im.shape[1], 3), 255, np.uint8)])
        out.append(im)
        if i < len(ims) - 1: out.append(np.full((gap, w, 3), 255, np.uint8))
    return np.vstack(out)


def iou(view, prefix):
    mk = cv2.imread(os.path.join(OUT, f'{prefix}_{view}_mask.png'))[..., 1] > 128
    ref = art_mask(view)
    return float((mk & ref).sum() / max(1, (mk | ref).sum())), mk, ref


def save(p, im):
    cv2.imwrite(p, cv2.cvtColor(im, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_PNG_COMPRESSION, 9]); print('wrote', p, im.shape[1], 'x', im.shape[0])


mode = sys.argv[1] if len(sys.argv) > 1 else 'preview'
NAMES = (('front', 'Front'), ('side', 'Left side'), ('back', 'Back'))
if mode in ('preview', 'cmp'):
    pre = 'p' if mode == 'preview' else 'g'
    top, bot, ov, res = [], [], [], {}
    for v, nm in NAMES:
        r, mk, ref = iou(v, pre); res[v] = round(r, 3)
        im = rgb(os.path.join(OUT, f'{pre}_{v}_lit.png' if pre == 'g' else f'p_{v}.png'))
        top.append(label(im, f'{nm}: new model')); bot.append(label(art_crop(v), f'{nm}: the art'))
        o = (art_crop(v) * 0.5).astype(np.uint8); o[ref & ~mk] = (255, 60, 60); o[mk & ~ref] = (60, 120, 255); ov.append(o)
    sheet = vcat([hcat(top), hcat(bot)], 10)
    dst = sys.argv[2] if len(sys.argv) > 2 else os.path.join(OUT, 'preview_sheet.png')
    save(dst, sheet); save(os.path.join(OUT, f'{pre}_overlap.png'), hcat(ov))
    json.dump(res, open(os.path.join(OUT, f'{pre}_iou.json'), 'w')); print('outline overlap', res)
elif mode == 'oldnew':
    old = rgb(os.path.join(OUT, 'old_front.png')); new = rgb(os.path.join(OUT, 'g_front_lit.png'))
    sheet = hcat([label(old, 'Old model (v1)'), label(new, 'New model (v2)'), label(art_crop('front'), 'The art')])
    save(sys.argv[2], sheet)
elif mode == 'close':
    a = rgb(os.path.join(OUT, 'g_close.png')); b = rgb(os.path.join(OUT, 'g_close_front.png'))
    por = rgb(os.path.join(ROOT, 'assets/2d/portraits/Kore-Portrait.png')); por = cv2.resize(por, (a.shape[0], a.shape[0]), interpolation=cv2.INTER_AREA)
    sheet = vcat([hcat([label(b, 'New model: hood, horns, bells (front)'), label(a, 'Turned a little')]), hcat([label(por, 'The portrait (for comparison)')])])
    save(sys.argv[2], sheet)
