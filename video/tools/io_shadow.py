"""Io's face: swap Grok's flat black blot for a living shadow under her hat brim:
soft dark smoke that drifts upward, a softer edge, and a few faint motes of light."""
import cv2, numpy as np, glob, os

frames = sorted(glob.glob('io/f_*.png'))
os.makedirs('io_out', exist_ok=True)
rng = np.random.default_rng(3)

# where her face sits under the brim, marked by hand every 20 frames: frame, x, y, half-width, half-height
KEYS = np.array([[1, 450, 222, 78, 44], [20, 449, 206, 76, 42], [40, 449, 204, 76, 42], [60, 428, 208, 76, 42],
                 [80, 388, 219, 76, 42], [100, 338, 238, 78, 44], [120, 300, 280, 80, 46], [140, 298, 302, 80, 46],
                 [162, 298, 326, 80, 46]], np.float32)
def key(i):
    return [np.interp(i + 1, KEYS[:, 0], KEYS[:, k]) for k in (1, 2, 3, 4)]
# a big smooth noise field, sampled with a drift each frame, for the smoke
def field(n, blur):
    f = cv2.GaussianBlur(rng.random((n, n)).astype(np.float32), (0, 0), blur)
    f -= f.min(); return f / f.max()
SMOKE = [field(1400, 10), field(1400, 22), field(1400, 4)]
first = cv2.imread(frames[0])
H, W = first.shape[:2]
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

# motes: small faint points of light that rise through the shadow and fade
N_M = 14
motes = [dict(x=rng.uniform(-70, 70), y=rng.uniform(-30, 50), vy=rng.uniform(-12, -5), vx=rng.uniform(-4, 4),
              life=rng.uniform(0, 1), rate=rng.uniform(0.35, 0.7), r=rng.uniform(0.7, 1.4),
              col=(rng.choice([0, 1]))) for _ in range(N_M)]

for i, p in enumerate(frames):
    im = cv2.imread(p)
    cx, cy, AX, AY = key(i)
    t = i / 24.0
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32)
    # an ellipse with a wispy, moving edge
    ang = np.arctan2(yy - cy, xx - cx)
    wob = 1 + 0.10 * np.sin(ang * 5 + t * 1.7) + 0.06 * np.sin(ang * 9 - t * 2.3)
    ell = (((xx - cx) / AX) ** 2 + ((yy - cy) / AY) ** 2) / wob ** 2
    region = np.clip((1.0 - ell) / 0.4, 0, 1)
    dark = np.clip((58 - g) / 30, 0, 1)                  # only the shadowed pixels: the book, hands and lit hair stay
    core = cv2.GaussianBlur(region * dark, (0, 0), 2.0)
    halo = cv2.GaussianBlur(cv2.dilate(core, np.ones((15, 15), np.uint8)), (0, 0), 9.0)
    m = np.clip(np.maximum(core, halo * 0.75), 0, 1)

    # the brim's cast shadow: everything under the hat (hair, collar, shoulders) sits in its shade,
    # strongest right under the brim and fading out downward and to the sides, with a soft wavering edge
    brim_y = cy - 0.7 * AY
    BW = 2.05 * AX                                         # half the brim's width
    dy = np.maximum(0, yy - brim_y)
    top = np.clip((yy - brim_y) / 10 + 0.5, 0, 1)          # starts just under the brim's edge, never on the hat
    edge = 1 + 0.05 * np.sin(yy / 23 + t * 1.3)
    side = np.clip((1.0 - np.abs(xx - cx) / (BW * edge)) / 0.5, 0, 1) ** 1.2
    down = np.exp(-(dy / (3.0 * AY)) ** 2)
    cast = 0.74 * top * side * down
    lum = g / 255.0
    glowing = np.clip((lum - 0.68) / 0.2, 0, 1)            # glowing runes and lantern light are not shaded
    cast *= 1 - 0.85 * glowing
    cast = cv2.GaussianBlur(cast, (0, 0), 4)
    tint = np.array([1.0, 0.86, 0.9], np.float32)          # the shade leans a little cool and plum
    im = im.astype(np.float32) * (1 - cast[..., None]) * (1 - cast[..., None] * (1 - tint))
    # the smoke: three layers drifting upward and sideways at different speeds
    def layer(F, speed, scale):
        oy = int(400 + speed * t * 60) % 400; ox = int(300 + np.sin(t * 0.7) * 30 * scale)
        tile = F[oy:oy + H, ox:ox + W]
        if tile.shape != (H, W):
            tile = np.pad(tile, ((0, H - tile.shape[0]), (0, W - tile.shape[1])), mode='wrap')
        return tile
    s = 0.55 * layer(SMOKE[0], 0.8, 1) + 0.3 * layer(SMOKE[1], 0.45, 0.6) + 0.15 * layer(SMOKE[2], 1.6, 1.4)
    s = np.clip((s - 0.35) * 1.8, 0, 1)

    # lighter toward the chin, darkest right under the brim, like real shade
    under = np.clip((yy - (cy - AY * 0.7)) / (AY * 1.7), 0, 1)
    shade = 0.04 + 0.32 * s * (0.35 + 0.65 * under) + 0.32 * under ** 2   # 0 = black; smoke swirls show as soft lighter wisps
    plum = np.array([46, 20, 52], np.float32)               # BGR: deep plum
    warm = np.array([40, 52, 92], np.float32)               # the lantern's warmth on her chin
    col = (plum[None, None] * (1 - under[..., None]) + warm[None, None] * under[..., None]) * shade[..., None] * 1.1
    out = im.astype(np.float32) * (1 - m[..., None]) + col * m[..., None]

    # the motes
    glow = np.zeros((H, W), np.float32); gcol = np.zeros((H, W, 3), np.float32)
    for mo in motes:
        mo['life'] += mo['rate'] / 24.0
        if mo['life'] > 1:
            mo.update(x=rng.uniform(-70, 70), y=rng.uniform(0, 45), life=0.0)
        mo['x'] += mo['vx'] / 24.0; mo['y'] += mo['vy'] / 24.0
        px, py = int(cx + mo['x']), int(cy + mo['y'])
        if not (0 <= px < W and 0 <= py < H):
            continue
        a = np.sin(np.pi * mo['life']) * 0.55
        r = mo['r']
        x0, x1, y0, y1 = max(px - 6, 0), min(px + 7, W), max(py - 6, 0), min(py + 7, H)
        d2 = (xx[y0:y1, x0:x1] - px) ** 2 + (yy[y0:y1, x0:x1] - py) ** 2
        k = a * np.exp(-d2 / (2 * r * r))
        c3 = np.array([255, 150, 210] if mo['col'] else [120, 200, 255], np.float32)    # violet or gold
        glow[y0:y1, x0:x1] += k
        gcol[y0:y1, x0:x1] += k[..., None] * c3
    inside = cv2.GaussianBlur(m, (0, 0), 6)
    out += gcol * inside[..., None] * 0.55

    cv2.imwrite(f'io_out/f_{i + 1:04d}.png', np.clip(out, 0, 255).astype(np.uint8))
print('frames', len(frames))
