"""The checks against the art, on the exported game model.   CHAR=<name> python3 checks.py
Needs out/g_* and gm_* (run.cjs build), out/hem_* and out/ver_<v>_* (run.cjs checks), out/partmap_*, group_ids.json.
Writes out/checks.json and prints a short table: outline overlap, hem lines, dark / hot / range per part, squint test per version.
"""
from sheet import *
from cmp import iou
V = ['front', 'side', 'back']; mask = load_mask(); R = {}
R['outline'] = {v: round(iou(art(v, mask.astype(np.uint8)) > 0, cv2.imread(out(f'gm_{v}.png'), 0) > 127) * 100, 1) for v in V}
mp = os.path.join(CDIR, 'measure.json')
if os.path.exists(mp):
    meas = json.load(open(mp)); R['parts'] = {k: round(r['after'] * 100, 1) for k, r in meas.get('report', {}).items()}
# the model's hem lines against the art's gold and orange trim lines
lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32); bb = lab[..., 2] - 128
gold = (np.clip((bb - 22) / 14, 0, 1) * np.clip((lab[..., 0] - 135) / 30, 0, 1)) > 0.35
R['hem_px'] = {}
for v in V:
    h = cv2.imread(out(f'hem_{v}.png'), 0)
    if h is None: continue
    am = art(v, mask.astype(np.uint8)) > 0; g = art(v, gold.astype(np.uint8)) > 0
    hm = (h > 127) & cv2.erode(am.astype(np.uint8), np.ones((7, 7), np.uint8)).astype(bool); hm[:860 - 720] = False; hm[860 - 100:] = False
    if hm.sum() < 50: continue
    d = cv2.distanceTransform((~g).astype(np.uint8), cv2.DIST_L2, 3); R['hem_px'][v] = round(float(np.minimum(d[hm], 20).mean()), 1)
pm = {v: cv2.imread(out(f'partmap_{v}.png'), cv2.IMREAD_UNCHANGED) for v in V}; ids = json.load(open(out('group_ids.json')))
def stats(px):
    if len(px) < 50: return None
    L = 0.299 * px[:, 2] + 0.587 * px[:, 1] + 0.114 * px[:, 0]; hsv = cv2.cvtColor(px.reshape(-1, 1, 3).astype(np.uint8), cv2.COLOR_BGR2HSV).reshape(-1, 3)
    hot = ((hsv[:, 0] >= 4) & (hsv[:, 0] <= 28) & (hsv[:, 2] > 170)).mean(); q = np.percentile(L, [5, 95])
    return {'dark': round(float((L < 45).mean()) * 100, 1), 'hot': round(float(hot) * 100, 1), 'range': round(float(q[1] - q[0]))}
A, M, per = [], [], {}
for v in V:
    a = art(v); g = cv2.resize(cv2.imread(out(f'g_{v}.png')), (480, 860), interpolation=cv2.INTER_AREA)
    am = art(v, mask.astype(np.uint8)) > 0; mm = cv2.imread(out(f'gm_{v}.png'), 0) > 127; both = am & mm
    A.append(a[am]); M.append(g[mm])
    r = pm[v][..., 2] if pm[v].ndim == 3 else pm[v]; lab_ = (r.astype(int) - 2) // 4; ok = (r.astype(int) & 3) == 2
    if pm[v].ndim == 3: ok &= pm[v][..., 1] < 128
    for name, gi in ids.items():
        sel = ok & (lab_ == gi) & both; sel = cv2.erode(sel.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        if sel.sum() < 30: continue
        per.setdefault(name, ([], [])); per[name][0].append(a[sel]); per[name][1].append(g[sel])
R['whole'] = {'art': stats(np.concatenate(A).astype(float)), 'model': stats(np.concatenate(M).astype(float))}
R['per_part'] = {}
for name, (aa_, mm_) in per.items():
    if name in ('face', 'lip', 'neck', 'faceShadow'): continue   # in the game file the face is the hat's shadow
    sa, sm = stats(np.concatenate(aa_).astype(float)), stats(np.concatenate(mm_).astype(float))
    if sa and sm and len(np.concatenate(aa_)) > 1500: R['per_part'][name] = {'art': sa, 'model': sm}
def small(img): return cv2.cvtColor(cv2.resize(img, (48, 86), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2LAB).astype(float)
R['squint'] = {}
for ver, _ in CFG['versions']:
    ds = []
    for v in V:
        p = out(f'ver_{ver}_{v}.png')
        if not os.path.exists(p): continue
        a = art(v); g = cv2.resize(cv2.imread(p), (480, 860), interpolation=cv2.INTER_AREA)
        sm = cv2.resize((art(v, mask.astype(np.uint8)) > 0).astype(np.uint8) * 255, (48, 86), interpolation=cv2.INTER_AREA) > 127
        ds.append(np.linalg.norm((small(a) - small(g)) * [100 / 255, 1, 1], axis=2)[sm].mean())
    if ds: R['squint'][ver] = round(float(np.mean(ds)), 1)
json.dump(R, open(out('checks.json'), 'w'), indent=1)
print('outline %', R['outline']); print('hem lines, mean px from the art\'s', R['hem_px']); print('whole figure', R['whole']); print('squint (lower is closer)', R['squint'])
for k, s in R['per_part'].items(): print(f"  {k:9s} dark {s['art']['dark']:5.1f} / {s['model']['dark']:5.1f}   hot {s['art']['hot']:5.1f} / {s['model']['hot']:5.1f}   range {s['art']['range']} / {s['model']['range']}")
