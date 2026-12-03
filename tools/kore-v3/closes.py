"""close-ups beside the art (out/close_*.png from run.cjs close) -> out/closes.png"""
import os; HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE)
import numpy as np, cv2
im = cv2.imread('../../assets/2d/turnarounds/Kore-Turnaround.png')
CX = {'front': 363, 'side': 860, 'back': 1391.5}
L = [('hood', 'front', -115, 115, 585, 800), ('hoodS', 'side', -110, 120, 585, 800), ('handF', 'front', 135, 215, 320, 440), ('handS', 'side', -30, 70, 320, 440), ('handB', 'back', 135, 215, 320, 440), ('boot', 'front', 15, 135, 0, 150), ('bootS', 'side', -50, 120, 0, 150), ('chest', 'front', -100, 100, 420, 610), ('face', 'front', -42, 42, 606, 690)]
tiles = []
for nm, v, x0, x1, y0, y1 in L:
    r = cv2.imread(f'out/close_{nm}.png'); 
    if r is None: continue
    sgn = 1 if v == 'front' else -1
    # camera x u in [x0,x1]; sheet column = centre + u (front: u = x; side: u = -z; back: u = -x) -- here the boxes are given in camera u
    a = im[856 - y1:856 - y0, int(CX[v] + x0):int(CX[v] + x1)]; a = cv2.resize(a, (r.shape[1], r.shape[0]), interpolation=cv2.INTER_CUBIC)
    t = np.hstack([r, a]); t = cv2.resize(t, None, fx=420 / t.shape[0], fy=420 / t.shape[0]); cv2.putText(t, nm, (6, 20), 0, 0.6, (0, 0, 0), 2); tiles.append(t)
rows, row, w = [], [], 0
for t in tiles:
    if w + t.shape[1] > 2000 and row: rows.append(row); row, w = [], 0
    row.append(t); w += t.shape[1]
rows.append(row); W = max(sum(t.shape[1] for t in r) for r in rows)
out = np.vstack([np.hstack(r + [np.full((420, W - sum(t.shape[1] for t in r), 3), 255, np.uint8)]) for r in rows])
cv2.imwrite('out/closes.png', out)
