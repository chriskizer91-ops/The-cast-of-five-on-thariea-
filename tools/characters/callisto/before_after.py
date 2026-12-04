"""Before and after, for each of Callisto's forms.  python3 tools/characters/callisto/before_after.py [first-round commit]
Takes the model half of the first round's comparison sheet (from git, the commit that added the first proofs) and the model half of
today's, and puts them above the art: docs/callisto/v1/Callisto_before_after.png and docs/callisto-hare/v1/Callisto-Hare_before_after.png.
"""
import os, sys, subprocess, cv2, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../../..'))
REV = sys.argv[1] if len(sys.argv) > 1 else 'c123b62'


def halves(im):
    """split a comparison sheet at the white label bar above the art row"""
    white = (im.mean(axis=(1, 2)) > 246)
    H = im.shape[0]
    for r in range(H // 3, H):
        if white[r] and white[r:r + 20].all(): return im[:r], im[r:]
    return im[:H // 2], im[H // 2:]


def bar(text, w, col):
    b = np.full((54, w, 3), 255, np.uint8)
    cv2.rectangle(b, (0, 0), (w, 53), col, -1)
    cv2.putText(b, text, (14, 38), cv2.FONT_HERSHEY_DUPLEX, 1.05, (255, 255, 255), 2, cv2.LINE_AA)
    return b


for d, name in [('docs/callisto/v1', 'Callisto'), ('docs/callisto-hare/v1', 'Callisto-Hare')]:
    rel = f'{d}/{name}_cmp.png'
    old = subprocess.run(['git', '-C', ROOT, 'show', f'{REV}:{rel}'], capture_output=True, check=True).stdout
    old = cv2.imdecode(np.frombuffer(old, np.uint8), cv2.IMREAD_COLOR)
    new = cv2.imread(os.path.join(ROOT, rel))
    o_top, _ = halves(old); n_top, n_art = halves(new)
    W = new.shape[1]
    if o_top.shape[1] != W: o_top = cv2.resize(o_top, (W, int(o_top.shape[0] * W / o_top.shape[1])))
    out = np.vstack([bar('BEFORE (first round)', W, (90, 90, 90)), o_top, bar('AFTER (second round)', W, (60, 120, 40)), n_top, bar('THE ART', W, (120, 70, 40)), n_art])
    k = min(1.0, 2400 / out.shape[0])
    p = os.path.join(ROOT, d, f'{name}_before_after.png')
    cv2.imwrite(p, cv2.resize(out, None, fx=k, fy=k, interpolation=cv2.INTER_AREA))
    print('wrote', p)
