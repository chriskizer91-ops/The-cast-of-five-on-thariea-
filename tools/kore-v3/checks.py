"""The checks against the art (plan step 7), on the exported game model.   python3 checks.py
Needs: out/g_<view>.png and out/gm_<view>.png (from `node run.cjs build`), out/hem_<view>.png and out/ver_v1|v2|v3|v4_<view>.png
(from `node run.cjs checks`), out/partmap_<view>.png, measure.json. Writes out/checks.json and prints a short table.
"""
import os, json
HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE)
import numpy as np, cv2
from cmp import art, iou
V = ['front', 'side', 'back']
mask = cv2.imread('out/mask.png', 0)
R = {}
# 1. outline, whole figure (from the written file)
R['outline'] = {}
for v in V:
    am = art(v, (mask > 0).astype(np.uint8)) > 0; mm = cv2.imread(f'out/gm_{v}.png', 0) > 127; R['outline'][v] = round(iou(am, mm) * 100, 1)
# 2. outline, each part alone (the fitting step's zones)
meas = json.load(open('measure.json')); R['parts'] = {k: {z: round(s * 100, 1) for z, s in (r.get('zones') or {}).items()} if isinstance(r.get('zones'), dict) else round(r['after'] * 100, 1) for k, r in meas['report'].items()}
# 3. lines inside the outline: the model's hem lines against the art's gold and orange hem lines
im = cv2.imread('../../assets/2d/turnarounds/Kore-Turnaround.png'); lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32)
bb = lab[..., 2] - 128; aa = lab[..., 1] - 128
gold = (np.clip((bb - 22) / 14, 0, 1) * np.clip((lab[..., 0] - 135) / 30, 0, 1)) > 0.35
R['hem_px'] = {}
for v in V:
    h = cv2.imread(f'out/hem_{v}.png', 0)
    if h is None: continue
    am = art(v, (mask > 0).astype(np.uint8)) > 0; g = art(v, gold.astype(np.uint8)) > 0
    hm = (h > 127) & cv2.erode(am.astype(np.uint8), np.ones((7, 7), np.uint8)).astype(bool); hm[:860 - 720] = False; hm[860 - 100:] = False
    d = cv2.distanceTransform((~g).astype(np.uint8), cv2.DIST_L2, 3)
    R['hem_px'][v] = round(float(np.minimum(d[hm], 20).mean()), 1)
# 4. share of dark and of hot orange/gold, and the dark-to-light range, per part and whole
pm = {v: cv2.imread(f'out/partmap_{v}.png', cv2.IMREAD_UNCHANGED) for v in V}; ids = json.load(open('out/group_ids.json'))
def stats(px):
    if len(px) < 50: return None
    L = 0.299 * px[:, 2] + 0.587 * px[:, 1] + 0.114 * px[:, 0]; hsv = cv2.cvtColor(px.reshape(-1, 1, 3).astype(np.uint8), cv2.COLOR_BGR2HSV).reshape(-1, 3)
    hot = ((hsv[:, 0] >= 4) & (hsv[:, 0] <= 28) & (hsv[:, 2] > 170)).mean(); q = np.percentile(L, [5, 95])
    return {'dark': round(float((L < 45).mean()) * 100, 1), 'hot': round(float(hot) * 100, 1), 'range': round(float(q[1] - q[0]))}
A, M, per = [], [], {}
for v in V:
    a = art(v); g = cv2.resize(cv2.imread(f'out/g_{v}.png'), (480, 860), interpolation=cv2.INTER_AREA)
    am = art(v, (mask > 0).astype(np.uint8)) > 0; mm = cv2.imread(f'out/gm_{v}.png', 0) > 127; both = am & mm
    A.append(a[both]); M.append(g[both])
    r = pm[v][..., 2].astype(int); lab_ = (r - 2) // 4; ok = ((r & 3) == 2) & (pm[v][..., 1] < 128)
    for name, gi in ids.items():
        s = both & ok & (lab_ == gi); per.setdefault(name, [[], []]); per[name][0].append(a[s]); per[name][1].append(g[s])
R['whole'] = {'art': stats(np.concatenate(A).astype(float)), 'model': stats(np.concatenate(M).astype(float))}
R['per_part'] = {}
for name, (aa_, mm_) in per.items():
    sa, sm = stats(np.concatenate(aa_).astype(float)), stats(np.concatenate(mm_).astype(float))
    if name in ('face', 'lip', 'neck'): continue   # in the game file the face is the hood's shadow, by Chris's choice
    if sa and sm and len(np.concatenate(aa_)) > 1500: R['per_part'][name] = {'art': sa, 'model': sm}
# 5. squint test: shrink to 48 px wide, colour distance (Lab) inside the art's outline; v1, v2, v3, v4
def small(img): return cv2.cvtColor(cv2.resize(img, (48, 86), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2LAB).astype(float)
R['squint'] = {}
for ver in ['v1', 'v2', 'v3', 'v4']:
    ds = []
    for v in V:
        p = f'out/ver_{ver}_{v}.png'
        if not os.path.exists(p): continue
        a = art(v); g = cv2.resize(cv2.imread(p), (480, 860), interpolation=cv2.INTER_AREA)
        sm = cv2.resize((art(v, (mask > 0).astype(np.uint8)) > 0).astype(np.uint8) * 255, (48, 86), interpolation=cv2.INTER_AREA) > 127
        ds.append(np.linalg.norm((small(a) - small(g)) * [100 / 255, 1, 1], axis=2)[sm].mean())
    if ds: R['squint'][ver] = round(float(np.mean(ds)), 1)
json.dump(R, open('out/checks.json', 'w'), indent=1)
print('outline %', R['outline']); print('hem lines, mean px from the art\'s', R['hem_px']); print('whole figure', R['whole']); print('squint (lower is closer)', R['squint'])
for k, s in R['per_part'].items(): print(f"  {k:8s} dark {s['art']['dark']:5.1f} / {s['model']['dark']:5.1f}   hot {s['art']['hot']:5.1f} / {s['model']['hot']:5.1f}   range {s['art']['range']} / {s['model']['range']}")
