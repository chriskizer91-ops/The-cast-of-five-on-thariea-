# Paint the dense sculpt from the turnaround: project each view onto the vertices it can see (depth test), blend by
# |n.d|^4, fill what no view shows from the nearest painted point of the same part. Only one change to the art:
# her face is never shown, so the skin under the veil is replaced by the hood's own shadow colour first.
import numpy as np, cv2, sys, os, time, json
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import views as V, render as R
WEXP = 4
TOL = .006            # depth-test tolerance, model units
SHADOW = np.array((34, 18, 28), np.float32)   # the darkest hood shadow beside the face in the art
# pixels that show the belt bells and their chain: only those parts may take colour from them (a cape edge that sits a
# little too far forward in the sculpt would otherwise wear a picture of a bell)
CHARM = ('bbell1', 'bbell2', 'chain')
CHARM_POLY = {'side': [(758, 383), (787, 383), (792, 440), (794, 510), (728, 510), (730, 440)],
              }
CHARM_POLY['sideM'] = CHARM_POLY['side']
PRIO = {'front': 1.0, 'back': 1.0, 'side': 1.0, 'sideM': .9}

def smooth_normals(v, f, iters):
    import scipy.sparse as sp
    n = R.vnormals(v, f); N = len(v)
    i = np.concatenate([f[:, 0], f[:, 1], f[:, 2]]); j = np.concatenate([f[:, 1], f[:, 2], f[:, 0]])
    A = sp.coo_matrix((np.ones(len(i), np.float32), (i, j)), shape=(N, N)).tocsr(); A = A + A.T; A.data[:] = 1
    A = A + sp.identity(N, dtype=np.float32, format='csr')
    for _ in range(iters): n = A @ n; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    return n.astype(np.float32)
def zbuf(u, v, depth, shape, k=2):
    H, Wd = shape; zb = np.full(H * Wd, -1e9, np.float32)
    for dx in range(k):
        for dy in range(k):
            ui = (u + dx - (k - 1) / 2).round().astype(int); vi = (v + dy - (k - 1) / 2).round().astype(int); ok = (ui >= 0) & (ui < Wd) & (vi >= 0) & (vi < H)
            np.maximum.at(zb, vi[ok] * Wd + ui[ok], depth[ok])
    return ndi.grey_dilation(zb.reshape(H, Wd), size=3)     # close pin-holes so hidden surfaces never peek through
def sample(img, u, v):
    H, Wd = img.shape[:2]; return img[np.clip(np.round(v).astype(int), 0, H - 1), np.clip(np.round(u).astype(int), 0, Wd - 1)]

def veiled_art():
    """the turnaround with the lower face (below the veil) turned to hood shadow"""
    rgb, fg, bg = V.sheet(); f = rgb.astype(np.float32); sh = fg.shape
    c = f; r, g, b = c[..., 0], c[..., 1], c[..., 2]
    faceish = (r > 110) & (r > g + 25) & (g > 50) & (b < g + 18)
    uu = np.arange(sh[1])[None, :]; vv = np.arange(sh[0])[:, None]
    front = (((uu - 364) / 33.) ** 2 + ((vv - 216) / 30.) ** 2 < 1) & (vv > 191)
    front |= V.poly(sh, [(328, 192), (400, 192), (402, 252), (326, 252)]) & faceish
    side = V.poly(sh, [(756, 196), (818, 192), (822, 254), (756, 254)]) & (faceish | (vv > 200) & (uu < 800) & (r > 150))
    m = ndi.binary_dilation(front | side, iterations=2).astype(np.float32)
    m = cv2.GaussianBlur(m, (0, 0), 1.5)[..., None]
    out = f * (1 - m) + SHADOW * m
    return np.clip(out, 0, 255).astype(np.uint8), fg

def load_dense():
    d = np.load(V.OUT + 'dense.npz'); rig = json.load(open(V.OUT + 'rig.json'))
    G = {}
    for n in rig['parts']:
        v = d[n + '_v']; f = d[n + '_f']
        G[n] = dict(v=v, f=f, cls=rig['class'][n], n=smooth_normals(v, f, 12 if n in ('hood', 'handL', 'handR', 'bootL', 'bootR') else 3))
    return G, rig

def guard(cls, name, c):
    """colours a part can never take from the art (the sculpt and the drawing never line up to the pixel)"""
    bad = _guard(cls, name, c)
    greyish = (c.max(1) - c.min(1) < 34) & (c.mean(1) > 140) & (cls != 'gold')      # the sheet's grey background, never on Kore
    return bad | greyish
def _guard(cls, name, c):
    r, g, b = c[:, 0], c[:, 1], c[:, 2]; lum = r * .3 + g * .59 + b * .11
    plum = b > g + 8
    if cls == 'gold':
        if name == 'brooch': return plum & (r > g + 40)
        return plum
    rng = c.max(1) - c.min(1)
    if cls == 'skin': return plum | (lum < 70) | (rng < 45)     # skin is always warm; greyed rims are the sheet showing through
    if cls == 'leather': return (plum & (b > g + 16)) | ((rng < 30) & (lum > 110))
    if cls == 'cloth': return (g > b + 45) & (r > 200) & (name.startswith('horn') | (name == 'hood'))   # bright bell gold on the horn tips
    return np.zeros(len(c), bool)

def paint(G):
    t = time.time(); art, fg = veiled_art(); img = V.bleed(art, fg, erode=1); ok = ndi.binary_dilation(fg, iterations=3)
    charm = {k: ndi.binary_dilation(V.poly(fg.shape, pts) & fg, iterations=2) for k, pts in CHARM_POLY.items()}
    names = list(G); allv = np.concatenate([G[n]['v'] for n in names])
    zbs = {}
    for vn in PRIO:
        u, vv, dep = V.to_px(vn, allv); zbs[vn] = zbuf(u, vv, dep, fg.shape)
    print('depth buffers', round(time.time() - t, 1), flush=True)
    stats = {}
    for n in names:
        g = G[n]; v = g['v']; nr = g['n']; acc = np.zeros((len(v), 3), np.float32); ws = np.zeros(len(v), np.float32)
        for vn, prio in PRIO.items():
            u, vv, dep = V.to_px(vn, v); d = np.array(V.DIRS[vn], np.float32)
            vis = dep >= sample(zbs[vn], u, vv) - TOL
            w = np.clip(nr @ d, 0, 1) ** WEXP * prio * vis * sample(ok, u, vv)
            c = sample(img, u, vv).astype(np.float32)
            w = w * ~guard(g['cls'], n, c)
            if vn in charm and n not in CHARM: w = w * ~sample(charm[vn], u, vv)
            acc += c * w[:, None]; ws += w
        good = ws > .02
        col = np.zeros((len(v), 3), np.float32); col[good] = acc[good] / ws[good][:, None]
        dst = ~good
        if dst.any() and good.any():
            key = np.hstack([v, nr * .02]); _, ix = cKDTree(key[good]).query(key[dst]); col[dst] = col[good][ix]
            if g['cls'] == 'cloth' and n != 'hood':
                # the inside of a cape (faces turned toward the body) is in its own shadow
                radial = v[:, [0, 2]] / np.maximum(np.linalg.norm(v[:, [0, 2]], axis=1, keepdims=True), 1e-6)
                inner = dst & ((nr[:, [0, 2]] * radial).sum(1) < -.2)
                col[inner] *= .55
        g['col'] = np.clip(col, 0, 255).astype(np.uint8); g['painted'] = good
        stats[n] = round(float(good.mean()), 3)
        print('%-10s painted from art %.1f%%  %.1fs' % (n, 100 * good.mean(), time.time() - t), flush=True)
    return stats
def turn(G, path, yaws=(0, np.pi / 2, np.pi, .6, 2.4, -.8)):
    allv = np.concatenate([g['v'] for g in G.values()]); allc = np.concatenate([g['col'] for g in G.values()])
    ims = [R.splat(allv, allc, y, ppu=V.S * .7, size=(720, 420), center=(0, .5), bg=(214, 212, 212), k=3)[0] for y in yaws]
    cv2.imwrite(path, cv2.cvtColor(np.hstack(ims), cv2.COLOR_RGB2BGR))
if __name__ == '__main__':
    G, rig = load_dense(); print('dense triangles', sum(len(g['f']) for g in G.values()), flush=True)
    st = paint(G); turn(G, V.OUT + 'dense_turn.png')
    art, _ = veiled_art(); cv2.imwrite(V.OUT + 'veiled_art.png', cv2.cvtColor(art, cv2.COLOR_RGB2BGR))
    np.savez(V.OUT + 'dense_painted.npz', **{n + '_' + k: g[k] for n, g in G.items() for k in ('v', 'f', 'col', 'n', 'painted')})
    json.dump(st, open(V.OUT + 'painted.json', 'w'))
