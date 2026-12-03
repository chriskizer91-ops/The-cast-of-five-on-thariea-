"""Europa's witch turnaround, brought to the fox turnaround's layout and scale -> europa/out/witch_sheet.png.
The two sheets draw the same woman at different sizes (the witch's sheet is 1536 x 1024 and draws her about 16% bigger:
choker 795 against 680, shoulders 775 against 665, belt 580 against 502 px above the soles). Both forms share one skeleton,
so the witch's sheet is scaled by 0.86 about each view's own centre on the ground and pasted where the fox's views stand
(front centre 381, side 855, back 1400; ground row 866). Nothing is redrawn: the art is only resized and moved.
The witch's front and back views lean a little (feet about 15 px to her left of the head), so each view's centre is the
mid-point of torso and feet.
"""
import os, cv2, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../../..'))
src = cv2.imread(os.path.join(ROOT, 'assets/2d/turnarounds/Europa-Witch-Turnaround.png'))
K = 0.86; G0, G1 = 998, 866
VIEWS = {'front': ((60, 600), 318, 381), 'side': ((600, 950), 770, 855), 'back': ((950, 1500), 1224, 1400)}
bg = np.median(src[:20, :20].reshape(-1, 3), 0)
out = np.zeros((887, 1774, 3), np.uint8); out[:] = bg
for v, ((c0, c1), cxw, cxf) in VIEWS.items():
    piece = src[:, c0:c1]
    M = np.float32([[K, 0, cxf - K * (cxw - c0)], [0, K, G1 - K * G0]])
    warped = cv2.warpAffine(piece, M, (1774, 887), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_CONSTANT, borderValue=bg.tolist())
    msk = cv2.warpAffine(np.full(piece.shape[:2], 255, np.uint8), M, (1774, 887), flags=cv2.INTER_NEAREST)
    out[msk > 0] = warped[msk > 0]
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
cv2.imwrite(os.path.join(HERE, 'out/witch_sheet.png'), out)
print('witch sheet written, scale', K)
