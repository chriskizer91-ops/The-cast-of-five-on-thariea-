"""The proof pictures for Chris -> the character's docs folder (config "docs"). Everything is rendered from the written GLB files
(run.cjs build / checks).   CHAR=<name> python3 sheets.py
<File>_cmp (model and art, three views), _close (the hat or hood: the sheet's angles beside the art, then turned), _hands, _boots,
_cutscene_face (the game file's shadowed chin, the cut-scene face, the portrait), _turned (four turned views and the rig).
For a character with no cut-scene file (config "cutscene": false): _face (the face from the front and turned, and at phone size) instead of _cutscene_face.
If the config has a tail (tailF/tailS/tailB close boxes): _tail. If the old and new files were rendered (run.cjs checks): _old_new.
"""
from sheet import *
F_ = CFG['file']; D = os.path.join(ROOT, CFG['docs']); os.makedirs(D, exist_ok=True)
F = cv2.FONT_HERSHEY_SIMPLEX
ck = json.load(open(out('checks.json'))) if os.path.exists(out('checks.json')) else {}
def label(img, text, h=46, s=0.9):
    bar = np.full((h, img.shape[1], 3), 255, np.uint8); cv2.putText(bar, text, (10, int(h * 0.68)), F, s, (40, 30, 40), 2, cv2.LINE_AA); return np.vstack([bar, img])
def fit(img, w=None, h=None):
    if w and h: return cv2.resize(img, (w, h), interpolation=cv2.INTER_AREA)
    k = (w / img.shape[1]) if w else (h / img.shape[0]); return cv2.resize(img, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC)
def row(tiles, gap=8):
    H = max(t.shape[0] for t in tiles); o = []
    for i, t in enumerate(tiles):
        if t.shape[0] < H: t = np.vstack([t, np.full((H - t.shape[0], t.shape[1], 3), 255, np.uint8)])
        o.append(t)
        if i < len(tiles) - 1: o.append(np.full((H, gap, 3), 255, np.uint8))
    return np.hstack(o)
def col(rows, gap=8):
    W = max(r.shape[1] for r in rows); o = []
    for i, r in enumerate(rows):
        if r.shape[1] < W: r = np.hstack([r, np.full((r.shape[0], W - r.shape[1], 3), 255, np.uint8)])
        o.append(r)
        if i < len(rows) - 1: o.append(np.full((gap, W, 3), 255, np.uint8))
    return np.vstack(o)
def rd(f): return cv2.imread(out(f))
CL = {c[0]: c for c in CFG['close']}
def beside(nm, h, txt=None):
    _, v, x0, x1, y0, y1 = CL[nm]; r = rd(f'gclose_{nm}.png'); a = cv2.resize(artbox(v, x0, x1, max(0, y0), y1), (r.shape[1], r.shape[0] * (y1 - max(0, y0)) // (y1 - y0)), interpolation=cv2.INTER_CUBIC)
    return label(fit(np.hstack([r, np.vstack([a, np.full((r.shape[0] - a.shape[0], a.shape[1], 3), 255, np.uint8)])]), h=h), txt or f'{v}: model | art', s=0.6)
OL = ck.get('outline', {})
names = [('front', 'front'), ('side', 'left side'), ('back', 'back')]
model = [label(fit(rd(f'g_{v}.png'), 480, 860), f'model {n}  ({OL.get(v, "?")}% outline)', s=0.7) for v, n in names]
arts = [label(art(v), f'art {n}', s=0.7) for v, n in names]
cv2.imwrite(os.path.join(D, f'{F_}_cmp.png'), col([row(model), row(arts)]))
head = [nm for nm in CL if nm.startswith(('hat', 'hood', 'head'))]
hp = [label(fit(rd(f'g_headP{i}.png'), h=420), f'turned {i}', s=0.6) for i in (1, 2, 3)]
cv2.imwrite(os.path.join(D, f'{F_}_close.png'), col([row([beside(nm, 460) for nm in head]), row(hp)]))
hp = [label(fit(rd(f'g_handP{i}.png'), h=440), f'turned {i}', s=0.6) for i in (1, 2, 3)]
if os.path.exists(out('g_pose2_close.png')): hp.append(label(fit(rd('g_pose2_close.png'), h=440), 'holding a sword (grip bone)', s=0.6))
cv2.imwrite(os.path.join(D, f'{F_}_hands.png'), col([row([beside(nm, 440) for nm in ('handF', 'handS', 'handB')]), row(hp)]))
bb = []
for nm in ('bootsF', 'bootsS', 'bootsB'):
    _, v, x0, x1, y0, y1 = CL[nm]; r = rd(f'gclose_{nm}.png'); a = cv2.resize(artbox(v, x0, x1, max(y0, 0), y1), (r.shape[1], r.shape[0] * (y1 - max(y0, 0)) // (y1 - y0)), interpolation=cv2.INTER_CUBIC)
    bb.append(label(fit(col([r, a], gap=6), h=760), f'{v}: model (top) | art (below)', s=0.6))
bp = [label(fit(rd(f'g_bootP{i}.png'), h=420), f'turned {i}', s=0.6) for i in (1, 2, 3)]
cv2.imwrite(os.path.join(D, f'{F_}_boots.png'), col([row(bb), row(bp)]))
CUT = CFG.get('cutscene', True) is not False
po = cv2.imread(ART + CFG['portrait']); pc = po[CFG.get('portraitCrop', [500, 1000, 450, 950])[0]:CFG.get('portraitCrop', [500, 1000, 450, 950])[1], CFG.get('portraitCrop', [500, 1000, 450, 950])[2]:CFG.get('portraitCrop', [500, 1000, 450, 950])[3]]
fb = CFG['faceBox']; af = artbox('front', fb['x0'], fb['x1'], fb['y0'], fb['y1'])
if not CUT:
    # the face at phone size: the head cut from the phone picture (412 px wide screen, shown 1 : 1 and then 3x so the pixels can be seen)
    ph = rd('phone_a.png'); tiles = []
    if ph is not None:
        hsv = cv2.cvtColor(ph, cv2.COLOR_BGR2HSV); fur = (hsv[..., 0] >= 5) & (hsv[..., 0] <= 20) & (hsv[..., 1] > 120) & (hsv[..., 2] > 120)
        ys, xs = np.nonzero(fur)
        if len(ys):
            y0 = int(ys.min()); top = fur[y0:y0 + 120]; cx = int(np.median(np.nonzero(top)[1])); S2 = 300
            cr = ph[max(0, y0 - 20):y0 - 20 + S2, max(0, cx - S2 // 2):cx + S2 // 2]
            one = cv2.resize(cr, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA)
            pad = np.full((520, one.shape[1] + 20, 3), 255, np.uint8); pad[10:10 + one.shape[0], 10:10 + one.shape[1]] = one
            tiles = [label(pad, 'phone, real size', s=0.6), label(fit(one, h=520), 'phone, 3x', s=0.6)]
    fr = [label(fit(rd('g_faceF.png'), h=520), 'face, front', s=0.6)] + [label(fit(rd(f'g_faceP{i}.png'), h=520), f'face, turned {i}', s=0.6) for i in (1, 2, 3) if os.path.exists(out(f'g_faceP{i}.png'))]
    cv2.imwrite(os.path.join(D, f'{F_}_face.png'), col([row(fr), row(tiles + [label(fit(af, h=520), 'turnaround', s=0.6), label(fit(pc, h=520), 'portrait', s=0.6)])]))
if CUT: cv2.imwrite(os.path.join(D, f'{F_}_cutscene_face.png'), row([label(fit(rd('g_faceF.png'), h=520), 'game file: chin in shadow', s=0.6), label(fit(rd('gc_faceF.png'), h=520), 'cut-scene file: front', s=0.6),
    label(fit(rd('gc_face.png'), h=520), 'cut-scene file: turned', s=0.6), label(fit(af, h=520), 'turnaround', s=0.6), label(fit(pc, h=520), 'portrait', s=0.6)]))
tq = [label(fit(rd(f'g_{n}.png'), h=700), t, s=0.6) for n, t in [('q1', 'front left'), ('q3', 'front right'), ('q2', 'back left'), ('q4', 'back right')]]
tp = [label(fit(rd(f'g_{n}.png'), h=700), f'rig: {n}', s=0.6) for n, *_ in CFG['poses']]
cv2.imwrite(os.path.join(D, f'{F_}_turned.png'), col([row(tq), row(tp)]))
if all(k in CL for k in ('tailF', 'tailS', 'tailB')):
    tp2 = [label(fit(rd(f'g_tailP{i}.png'), h=520), f'turned {i}', s=0.6) for i in (1, 2, 3) if os.path.exists(out(f'g_tailP{i}.png'))]
    cv2.imwrite(os.path.join(D, f'{F_}_tail.png'), col([row([beside(nm, 520) for nm in ('tailF', 'tailS', 'tailB')]), row(tp2)]))
vs = [nm for nm, _ in CFG.get('versions', []) if os.path.exists(out(f'ver_{nm}_front.png'))]
if len(vs) >= 2:
    rr = []
    for v, n in names[:2]:
        rr.append(row([label(fit(rd(f'ver_{nm}_{v}.png'), h=760), f'{nm} {n}', s=0.7) for nm in vs] + [label(fit(art(v), h=760), f'art {n}', s=0.7)]))
    cv2.imwrite(os.path.join(D, f'{F_}_old_new.png'), col(rr))
    if not CUT:
        # the face, the last two versions beside the turnaround and the portrait (cut from the same renders: frame x -240..240, y 0..860 at 2 px per unit)
        def fcrop(img, u0, u1, y0, y1): return img[(860 - y1) * 2:(860 - y0) * 2, (u0 + 240) * 2:(u1 + 240) * 2]
        a2, b2 = vs[-2], vs[-1]; fbx = (fb['x0'], fb['x1'], fb['y0'], fb['y1']); sbx = (-150, 90, fb['y0'], fb['y1'] + 30)
        r1 = [label(fit(fcrop(rd(f'ver_{a2}_front.png'), *fbx), h=440), f'{a2} front', s=0.6), label(fit(fcrop(rd(f'ver_{b2}_front.png'), *fbx), h=440), f'{b2} front', s=0.6),
              label(fit(artbox('front', *fbx), h=440), 'turnaround', s=0.6), label(fit(pc, h=440), 'portrait', s=0.6)]
        r2 = [label(fit(fcrop(rd(f'ver_{a2}_side.png'), *sbx), h=440), f'{a2} side', s=0.6), label(fit(fcrop(rd(f'ver_{b2}_side.png'), *sbx), h=440), f'{b2} side', s=0.6),
              label(fit(artbox('side', *sbx), h=440), 'turnaround side', s=0.6)]
        cv2.imwrite(os.path.join(D, f'{F_}_face_{a2}_{b2}.png'), col([row(r1), row(r2)]))
print('sheets written to', CFG['docs'])
