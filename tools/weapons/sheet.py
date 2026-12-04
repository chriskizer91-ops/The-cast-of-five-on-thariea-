"""The proof sheets.   python3 sheet.py [Name ...]   (needs render.cjs views first)
docs/weapons/<Name>_cmp.png: the art | the model from the front at the same size | three-quarter | side | from above,
with the outline match (overlap of the model's front outline with the art's, as a percent) written under the front.
Also measures the colour shares (dark / middle / light) of the art and the model's front, and writes out/checks.json.
  python3 sheet.py all-nine     docs/weapons/all-nine.png (all nine at three-quarter, upright, at their real sizes)
  python3 sheet.py hands        docs/weapons/in-hand-<Hero>.png
"""
import sys
from PIL import Image, ImageDraw, ImageFont
from common import *

DOCS = os.path.join(ROOT, 'docs/weapons'); os.makedirs(DOCS, exist_ok=True)
BG = (88, 88, 92)
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; FONTB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
f = lambda n, b=False: ImageFont.truetype(FONTB if b else FONT, n)
CHECKS = os.path.join(OUT, 'checks.json')


def back_to_art(name, img):
    """an upright render -> the art's own frame (1254 x 1254)"""
    _, M, _ = upright(name); Mi = cv2.invertAffineTransform(M); art = load_art(name)
    return cv2.warpAffine(img, Mi, (art.shape[1], art.shape[0]), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))


def rgba(path): return cv2.imread(path, cv2.IMREAD_UNCHANGED)


def over(bgra, bg=BG):
    a = bgra[..., 3:4] / 255.0; return (bgra[..., :3][..., ::-1] * a + np.array(bg) * (1 - a)).astype(np.uint8)


def iou(a, b): return float((a & b).sum()) / max(1, float((a | b).sum()))


def shares(rgb, m):
    """dark / middle / light shares by brightness, and the share of warm gold-orange, inside the mask"""
    px = rgb[m].astype(float); L = px @ [0.299, 0.587, 0.114]
    hsv = cv2.cvtColor(np.ascontiguousarray(rgb), cv2.COLOR_RGB2HSV)[m]
    warm = ((hsv[:, 0] >= 8) & (hsv[:, 0] <= 30) & (hsv[:, 1] > 90) & (hsv[:, 2] > 110)).mean()
    return {'dark': round(float((L < 85).mean()) * 100, 1), 'middle': round(float(((L >= 85) & (L < 170)).mean()) * 100, 1),
            'light': round(float((L >= 170).mean()) * 100, 1), 'gold': round(float(warm) * 100, 1)}


def fit(img, box):
    w, h = img.size; k = min(box[0] / w, box[1] / h); return img.resize((max(1, int(w * k)), max(1, int(h * k))), Image.LANCZOS)


def cmp_sheet(name):
    art = load_art(name); am = mask_of(art)
    fr = back_to_art(name, rgba(os.path.join(OUT, f'{name}_front.png')))
    sil = back_to_art(name, rgba(os.path.join(OUT, f'{name}_front_sil.png')))
    mm = sil[..., 3] > 128
    score = iou(am, mm)
    q = back_to_art(name, rgba(os.path.join(OUT, f'{name}_q.png'))); sd = back_to_art(name, rgba(os.path.join(OUT, f'{name}_side.png')))
    top = rgba(os.path.join(OUT, f'{name}_top.png'))
    side_sil = rgba(os.path.join(OUT, f'{name}_side_sil.png'))[..., 3] > 128
    # crop all art-frame pictures to the art's box (plus a margin)
    ys, xs = np.nonzero(am | mm); pad = 30
    x0, x1, y0, y1 = max(0, xs.min() - pad), min(art.shape[1], xs.max() + pad), max(0, ys.min() - pad), min(art.shape[0], ys.max() + pad)
    crop = lambda im: Image.fromarray(over(im[y0:y1, x0:x1]))
    P = 470
    panels = [('The art', crop(art)), (f'Model, front: outline {score * 100:.1f}%', crop(fr)), ('Three-quarter', crop(q)), ('Side', crop(sd)), ('From above', Image.fromarray(over(top)))]
    k = min(P / (x1 - x0), P / (y1 - y0))
    sheet = Image.new('RGB', (P * 5 + 60, P + 140), BG); d = ImageDraw.Draw(sheet)
    st = json.load(open(os.path.join(OUT, name + '.json')))
    d.text((20, 14), f"{name.replace('-', ' ')}   ({SPEC['weapons'][name]['hero']})", font=f(30, True), fill=(245, 238, 225))
    d.text((20, 54), f"{st['triangles']:,} triangles   {st['kb']} KB   {SPEC['weapons'][name]['length_m']:.2f} m long   outline match {score * 100:.1f}%",
           font=f(22), fill=(225, 220, 210))
    for i, (lab, im) in enumerate(panels):
        im2 = im.resize((max(1, int(im.size[0] * k)), max(1, int(im.size[1] * k))), Image.LANCZOS) if i < 4 else fit(im, (P - 10, P - 10))
        X = 10 + i * (P + 10); sheet.paste(im2, (X + (P - im2.size[0]) // 2, 95 + (P - im2.size[1]) // 2))
        d.text((X + 8, 95 + P + 4), lab, font=f(22), fill=(240, 235, 225))
    sheet.save(os.path.join(DOCS, f'{name}_cmp.png'), optimize=True)
    # numbers for the report
    artrgb = art[..., :3][..., ::-1]; frrgb = fr[..., :3][..., ::-1]
    C = json.load(open(CHECKS)) if os.path.exists(CHECKS) else {}
    C[name] = {'outline_match_pct': round(score * 100, 1), 'triangles': st['triangles'], 'kb': st['kb'], 'size_m': st['size_m'],
               'art_shares': shares(artrgb, am), 'model_front_shares': shares(frrgb, mm & am)}
    json.dump(C, open(CHECKS, 'w'), indent=1)
    print(name, 'outline', round(score * 100, 1), '%', C[name]['art_shares'], C[name]['model_front_shares'])


def all_nine():
    """all nine upright at three-quarter, at their real sizes side by side, grouped by hero"""
    ims = []
    for name in NINE:
        st = json.load(open(os.path.join(OUT, name + '.json'))); im = rgba(os.path.join(OUT, f'{name}_q.png'))
        a = im[..., 3] > 10; ys, xs = np.nonzero(a); im = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        mpp = json.load(open(os.path.join(OUT, name + '.json'))).get('m_per_px') or None
        ims.append((name, im, st))
    # scale: pixels per metre so the tallest (a staff) is 900 px
    U = {n: SPEC['weapons'][n]['length_m'] for n in NINE}; ppm = 900 / max(U.values())
    cols = []
    for name, im, st in ims:
        h = U[name] * ppm; k = h / im.shape[0]; pim = Image.fromarray(over(im)).resize((max(1, int(im.shape[1] * k)), int(h)), Image.LANCZOS)
        a = Image.fromarray(im[..., 3]).resize(pim.size, Image.LANCZOS); cols.append((name, pim, a, st))
    CW = lambda pim: max(pim.size[0], 120)          # each column at least wide enough for its name (two lines)
    W = sum(CW(c[1]) for c in cols) + 30 * len(cols) + 110; Hh = 900 + 260
    sheet = Image.new('RGB', (W, Hh), BG); d = ImageDraw.Draw(sheet)
    d.text((24, 16), 'The party\'s nine weapons, at their real sizes (three-quarter view)', font=f(30, True), fill=(245, 238, 225))
    x = 40; base = 80 + 900; hero = None
    for name, pim, a, st in cols:
        h = SPEC['weapons'][name]['hero']; cw = CW(pim)
        if h != hero:
            if hero is not None: d.line([(x - 16, 90), (x - 16, base + 150)], fill=(130, 130, 136), width=2)
            d.text((x, base + 100), h, font=f(28, True), fill=(250, 214, 140)); hero = h
        sheet.paste(pim, (x + (cw - pim.size[0]) // 2, base - pim.size[1]), a)
        words = name.split('-'); lines = [' '.join(words[:1]), ' '.join(words[1:])] if len(words) > 1 else [name]
        for j, ln in enumerate(lines): d.text((x, base + 8 + 20 * j), ln, font=f(16), fill=(235, 230, 220))
        d.text((x, base + 8 + 20 * len(lines)), f"{SPEC['weapons'][name]['length_m']:.2f} m", font=f(16), fill=(200, 196, 190))
        x += cw + 30
    # a metre stick
    d.line([(W - 30, base), (W - 30, base - ppm)], fill=(240, 220, 170), width=4); d.text((W - 60, base - ppm - 30), '1 m', font=f(20), fill=(240, 220, 170))
    sheet.save(os.path.join(DOCS, 'all-nine.png'), optimize=True); print('all-nine', sheet.size)


def hands():
    for hero in ('Pip', 'Io', 'Kore'):
        names = [n for n in NINE if SPEC['weapons'][n]['hero'] == hero]
        tiles = []
        for n in names:
            big = Image.open(os.path.join(OUT, f'hand_{hero}_{n}.png')).convert('RGBA'); cl = Image.open(os.path.join(OUT, f'handc_{hero}_{n}.png')).convert('RGBA')
            tiles.append((n, big, cl))
        TW = 420; th = int(tiles[0][1].size[1] * TW / tiles[0][1].size[0])
        sheet = Image.new('RGB', (TW * len(tiles) + 20 * (len(tiles) + 1), 70 + th + 10 + TW + 50), BG); d = ImageDraw.Draw(sheet)
        d.text((20, 16), f'{hero} in the battle stance, holding each weapon in the right hand', font=f(28, True), fill=(245, 238, 225))
        for i, (n, big, cl) in enumerate(tiles):
            X = 20 + i * (TW + 20); b2 = big.resize((TW, th), Image.LANCZOS); bg = Image.new('RGBA', b2.size, BG + (255,)); bg.alpha_composite(b2)
            sheet.paste(bg.convert('RGB'), (X, 70)); c2 = cl.resize((TW, TW), Image.LANCZOS); bg = Image.new('RGBA', c2.size, (70, 70, 74, 255)); bg.alpha_composite(c2)
            sheet.paste(bg.convert('RGB'), (X, 70 + th + 10)); d.text((X + 4, 70 + th + 10 + TW + 8), n.replace('-', ' '), font=f(22), fill=(240, 235, 225))
        sheet.save(os.path.join(DOCS, f'in-hand-{hero}.png'), optimize=True); print('in-hand', hero, sheet.size)


if __name__ == '__main__':
    a = sys.argv[1:]
    if a == ['all-nine']: all_nine()
    elif a == ['hands']: hands()
    else:
        for n in a or NINE: cmp_sheet(n)
