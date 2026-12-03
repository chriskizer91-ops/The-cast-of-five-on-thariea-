# The proof sheet: the game model (rendered in the browser by shoot.js) above the turnaround, same scale, three angles,
# with the outline overlap (IoU) of each view.  usage: cmp.py out.png [lit|unlit]
import numpy as np, cv2, sys, os, json
from scipy import ndimage as ndi
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import views as V
OUTP = sys.argv[1]; MODE = sys.argv[2] if len(sys.argv) > 2 else 'lit'
W, H = 520, 887
rgb, fg, _ = V.sheet(); res = {}; top = []; bot = []; ov = []
for view, cx in (('front', V.F_CX), ('side', V.S_CZ), ('back', V.B_CX)):
    x0 = int(round(cx - W / 2))
    art = np.full((H, W, 3), 214, np.uint8); ref = np.zeros((H, W), bool)
    a0, a1 = max(x0, 0), min(x0 + W, rgb.shape[1]); art[:, a0 - x0:a1 - x0] = rgb[:H, a0:a1]; ref[:, a0 - x0:a1 - x0] = fg[:H, a0:a1]
    lab, n = ndi.label(ref)
    if n > 1: ref = lab == 1 + int(np.argmax(ndi.sum(ref, lab, range(1, n + 1))))
    im = cv2.cvtColor(cv2.imread(V.OUT + f'g_{view}_{MODE}.png'), cv2.COLOR_BGR2RGB)
    mk = cv2.imread(V.OUT + f'g_{view}_mask.png')[..., 1] > 128
    res[view] = round(float((mk & ref).sum() / (mk | ref).sum()), 3)
    top.append(im); bot.append(art)
    o = (art * .5).astype(np.uint8); o[ref & ~mk] = (255, 60, 60); o[mk & ~ref] = (60, 120, 255); ov.append(o)
    print(f'{view:6s} outline overlap (IoU) {res[view]:.3f}')
gap = lambda h: np.full((h, 8, 3), 255, np.uint8)
row = lambda ims: np.hstack(sum([[im, gap(im.shape[0])] for im in ims], [])[:-1])
sheet = np.vstack([row(top), np.full((8, row(top).shape[1], 3), 255, np.uint8), row(bot)])
lab = np.full((44, sheet.shape[1], 3), 255, np.uint8)
for i, (nm, k) in enumerate((('Front', 'front'), ('Left side', 'side'), ('Back', 'back'))):
    cv2.putText(lab, f'{nm}   outline match {100 * res[k]:.0f}%', (i * (W + 8) + 12, 30), cv2.FONT_HERSHEY_SIMPLEX, .8, (40, 30, 50), 2, cv2.LINE_AA)
sheet = np.vstack([lab, sheet])
cv2.imwrite(OUTP, cv2.cvtColor(sheet, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_PNG_COMPRESSION, 9])
cv2.imwrite(V.OUT + 'cmp_overlap.png', cv2.cvtColor(row(ov), cv2.COLOR_RGB2BGR))
json.dump(res, open(V.OUT + 'iou_game.json', 'w'))
