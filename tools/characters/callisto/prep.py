"""Callisto's two turnarounds, scaled to the kit's frame.  python3 tools/characters/callisto/prep.py
Her sheets are 1536 x 1024 and she stands 985 px tall in them (the bun and the ears reach the top), taller than the kit's
860 px frame (Kore's, Io's and Pip's sheets are 887 px high). So each sheet is scaled by K = 0.85 with its soles (row 1002)
landing on row 852: one model pixel is 1 / 0.85 sheet pixels, and the builder works in the sheet's own pixels and scales at the end.
The finished GLBs stay in the kit's units, like Kore's, Io's and Pip's (842 frame px = 1): the top of her bun is at 0.99,
her eyes at 0.88. Each turnaround fills its own picture, so the sheets do not say who is taller; if Chris wants her taller
or shorter beside the others, it is one scale on the model.
Writes out/sheet.png (the witch) and ../callisto-hare/out/sheet.png (the hare).
"""
import os, cv2, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../../..'))
K, ROW0, ROW1 = 0.85, 1002, 852
M = np.float32([[K, 0, 0], [0, K, ROW1 - ROW0 * K]])
for src, dst in [('Callisto-Witch-Turnaround.png', os.path.join(HERE, 'out')), ('Callisto-Hare-Turnaround.png', os.path.join(HERE, '../callisto-hare/out'))]:
    im = cv2.imread(os.path.join(ROOT, 'assets/2d/turnarounds', src))
    W, H = int(round(im.shape[1] * K)), 880
    small = cv2.resize(im, None, fx=K, fy=K, interpolation=cv2.INTER_AREA)   # area filtering: clean edges
    out = cv2.warpAffine(small, np.float32([[1, 0, 0], [0, 1, ROW1 - ROW0 * K]]), (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(215, 213, 214))
    os.makedirs(dst, exist_ok=True); cv2.imwrite(os.path.join(dst, 'sheet.png'), out)
    print(src, '->', os.path.relpath(os.path.join(dst, 'sheet.png'), ROOT), out.shape[1], 'x', out.shape[0])
