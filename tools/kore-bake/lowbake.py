# Cut the painted sculpt down to the game model, lay every part into ONE atlas (xatlas) and bake the dense paint into it.
# Writes assets/3d/characters/Kore.glb: one node per joint (pivot), one mesh per part under its joint, nearest filtering,
# feet at y=0, facing +z, 1.0 tall to the horn tops (the same scale as Pip.glb). Adds Kore to the manifest.
import numpy as np, cv2, sys, os, time, json, struct
from scipy.spatial import cKDTree
import fast_simplification, xatlas, trimesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import views as V
RES = 2048
HIDDEN = .3      # texel density for faces no picture shows (cape insides, tier tops under the tier above)
TARGET = {'hood': 700, 'hornL': 270, 'hornR': 270, 'hbellL': 72, 'hbellR': 72,
          'torso': 160, 'belt': 60, 'brooch': 36, 'chain': 70, 'bbell1': 64, 'bbell2': 64,
          'robe1': 280, 'robe2': 340, 'robe3': 440, 'robe4': 460, 'robe5': 520, 'skirt': 280,
          'upperArmL': 28, 'upperArmR': 28, 'lowerArmL': 90, 'lowerArmR': 90, 'handL': 110, 'handR': 110,
          'legL': 24, 'legR': 24, 'shinL': 36, 'shinR': 36, 'bootL': 200, 'bootR': 200}
DENS = {'hood': 1.4, 'hbellL': 1.3, 'hbellR': 1.3, 'brooch': 1.6, 'bbell1': 1.2, 'bbell2': 1.2, 'handL': 1.2, 'handR': 1.2,
        'torso': .5, 'upperArmL': .5, 'upperArmR': .5, 'legL': .4, 'legR': .4}   # texel density: more where the eye goes
OUT_GLB = V.ROOT + 'assets/3d/characters/Kore.glb'
def fnormals(v, f):
    n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

def write_glb(path, joints, parent, piv, meshes, png, extras):
    """meshes: list of (name, joint, P (relative to the joint pivot), UV, F)"""
    bin_ = bytearray(); views = []; accs = []
    def add_view(data, target=None):
        while len(bin_) % 4: bin_.append(0)
        off = len(bin_); bin_.extend(data); v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
        if target: v['target'] = target
        views.append(v); return len(views) - 1
    def add_acc(arr, ctype, typ, target, minmax=False):
        bv = add_view(arr.tobytes(), target); a = {'bufferView': bv, 'componentType': ctype, 'count': len(arr), 'type': typ}
        if minmax: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        accs.append(a); return len(accs) - 1
    nodes = []; gmeshes = []; jidx = {}
    for j in joints:
        p = np.array(piv[j]) - (np.array(piv[parent[j]]) if parent[j] else 0)
        jidx[j] = len(nodes); nodes.append({'name': j, 'translation': [round(float(x), 6) for x in p], 'children': []})
    for j in joints:
        if parent[j]: nodes[jidx[parent[j]]]['children'].append(jidx[j])
    for name, j, P, UV, F in meshes:
        pa = add_acc(P.astype('<f4'), 5126, 'VEC3', 34962, True); ta = add_acc(UV.astype('<f4'), 5126, 'VEC2', 34962)
        ia = add_acc(F.astype('<u2').reshape(-1), 5123, 'SCALAR', 34963)
        gmeshes.append({'name': name, 'primitives': [{'attributes': {'POSITION': pa, 'TEXCOORD_0': ta}, 'indices': ia, 'material': 0}]})
        nodes.append({'name': name, 'mesh': len(gmeshes) - 1}); nodes[jidx[j]]['children'].append(len(nodes) - 1)
    for n in nodes:
        if 'children' in n and not n['children']: del n['children']
    iv = add_view(png)
    root = [jidx[j] for j in joints if not parent[j]]
    gl = {'asset': {'version': '2.0', 'generator': 'kore-bake'}, 'scene': 0,
          'scenes': [{'name': 'Kore', 'nodes': root}], 'nodes': nodes, 'meshes': gmeshes,
          'materials': [{'name': 'Kore', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.0, 'roughnessFactor': .85},
                         'doubleSided': True}],
          'textures': [{'sampler': 0, 'source': 0}], 'images': [{'bufferView': iv, 'mimeType': 'image/jpeg'}],
          'samplers': [{'magFilter': 9728, 'minFilter': 9728, 'wrapS': 33071, 'wrapT': 33071}],
          'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}], 'extras': extras}
    js = json.dumps(gl, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    while len(bin_) % 4: bin_.append(0)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_)
    open(path, 'wb').write(out)

SUBSET = {}
def raybake(tree, dv, dn, pts, nrm, chunk=150000):
    """for each texel point on the game surface, the dense point closest to the line through it along the face normal
    (a short ray cast both ways), so texels spread over the sculpt instead of piling onto its nearest ridges"""
    ts = np.linspace(-.014, .014, 15).astype(np.float32); out = np.empty(len(pts), np.int64)
    for a in range(0, len(pts), chunk):
        p = pts[a:a + chunk]; n = nrm[a:a + chunk]
        cand = np.concatenate([tree.query(p + t * n, k=3)[1] for t in ts], 1)          # (m, 45)
        d = dv[cand] - p[:, None]; al = np.einsum('mkj,mj->mk', d, n)
        perp = np.linalg.norm(d - al[..., None] * n[:, None], axis=2)
        score = perp + .25 * np.abs(al) - .004 * np.einsum('mkj,mj->mk', dn[cand], n)
        out[a:a + chunk] = cand[np.arange(len(p)), np.argmin(score, 1)]
    return out
def main():
    t = time.time(); D = np.load(V.OUT + 'dense_painted.npz'); rig = json.load(open(V.OUT + 'rig.json'))
    low = {}; atlas = xatlas.Atlas(); dense = 0
    for n in TARGET:
        v = D[n + '_v']; f = D[n + '_f']; dense += len(f)
        if n.startswith('robe') or n == 'skirt':
            # the game cape is a single sheet drawn from both sides: drop the shell's inner face (toward the body)
            fn0 = fnormals(v, f); c0 = v[f].mean(1); rad = c0[:, [0, 2]] / np.maximum(np.linalg.norm(c0[:, [0, 2]], axis=1, keepdims=True), 1e-6)
            keepf = (fn0[:, [0, 2]] * rad).sum(1) > -.3
            f = f[keepf]; used = np.unique(f); rm = -np.ones(len(v), np.int64); rm[used] = np.arange(len(used)); v = v[used]; f = rm[f].astype(np.int32)
            Dn = dict(v=v, painted=D[n + '_painted'][used]); SUBSET[n] = used
        vj = v + np.random.default_rng(5).normal(0, 5e-5, v.shape).astype(np.float32)   # a hair of jitter: flat grid regions stall the collapse
        v2, f2 = fast_simplification.simplify(vj, f, target_count=TARGET[n], agg=7)
        m = trimesh.Trimesh(v2, f2, process=True); m.update_faces(m.nondegenerate_faces()); m.remove_unreferenced_vertices()
        v2 = np.asarray(m.vertices, np.float32); f2 = np.asarray(m.faces, np.uint32)
        # faces the art paints get full texel density, the rest (never seen in any picture) much less
        pd = D[n + '_painted'][SUBSET[n]] if n in SUBSET else D[n + '_painted']; cen = v2[f2].mean(1); _, ix = cKDTree(v).query(cen, k=8)
        seen = pd[ix].mean(1) > .25
        sub = []
        for sel, k in ((seen, 1.0), (~seen, HIDDEN)):
            fs = f2[sel]
            if not len(fs): sub.append(None); continue
            used = np.unique(fs); rm = -np.ones(len(v2), np.int64); rm[used] = np.arange(len(used))
            vs = v2[used]; fs = rm[fs].astype(np.uint32); atlas.add_mesh(vs * DENS.get(n, 1.0) * k, fs); sub.append((vs, fs))
        low[n] = sub
    co = xatlas.ChartOptions(); co.max_iterations = 2
    po = xatlas.PackOptions(); po.resolution = RES; po.padding = 4; po.bilinear = False; po.bruteForce = True
    atlas.generate(co, po); AW, AH = atlas.width, atlas.height
    print('atlas', AW, AH, 'charts', atlas.chart_count, 'util', np.round(atlas.utilization, 3), round(time.time() - t, 1), flush=True)
    img = np.zeros((AH, AW, 3), np.float32); filled = np.zeros((AH, AW), bool); meshes = []; total = 0
    piv = rig['pivots']
    ai = 0
    for n in TARGET:
        Ps, Fs, UVs, base = [], [], [], 0
        for sm in low[n]:
            if sm is None: continue
            vs, fs = sm; vm, ind, uv = atlas[ai]; ai += 1
            Ps.append(vs[vm]); UVs.append(uv.astype(np.float32)); Fs.append(ind.astype(np.int64) + base); base += len(vm)
        P = np.concatenate(Ps); F = np.concatenate(Fs); UV = np.concatenate(UVs)
        dv = D[n + '_v']; dn = D[n + '_n']; dc = D[n + '_col']
        if n in SUBSET: dv, dn, dc = dv[SUBSET[n]], dn[SUBSET[n]], dc[SUBSET[n]]
        tree = cKDTree(dv); fn = fnormals(P, F)
        px = UV * np.array([AW, AH], np.float32); pts = []; tix = []; tex = []
        for ti, (a, b, c) in enumerate(F):
            A, Bp, C = px[a], px[b], px[c]
            x0 = max(int(np.floor(min(A[0], Bp[0], C[0]) - 1)), 0); x1 = min(int(np.ceil(max(A[0], Bp[0], C[0]) + 1)), AW - 1)
            y0 = max(int(np.floor(min(A[1], Bp[1], C[1]) - 1)), 0); y1 = min(int(np.ceil(max(A[1], Bp[1], C[1]) + 1)), AH - 1)
            xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
            den = (Bp[1] - C[1]) * (A[0] - C[0]) + (C[0] - Bp[0]) * (A[1] - C[1])
            if abs(den) < 1e-9: continue
            l0 = ((Bp[1] - C[1]) * (xs - C[0]) + (C[0] - Bp[0]) * (ys - C[1])) / den; l1 = ((C[1] - A[1]) * (xs - C[0]) + (A[0] - C[0]) * (ys - C[1])) / den; l2 = 1 - l0 - l1
            e = -.6 / max(1., np.sqrt(abs(den)))
            m = (l0 >= e) & (l1 >= e) & (l2 >= e)
            if not m.any(): continue
            w = np.clip(np.stack([l0[m], l1[m], l2[m]], 1), 0, 1); w /= w.sum(1, keepdims=True)
            pts.append(w @ np.stack([P[a], P[b], P[c]])); tix.append(np.full(m.sum(), ti)); tex.append(np.stack([ys[m], xs[m]], 1).astype(int))
        pts = np.concatenate(pts).astype(np.float32); tix = np.concatenate(tix); tex = np.concatenate(tex)
        best = raybake(tree, dv, dn, pts, fn[tix])
        img[tex[:, 0], tex[:, 1]] = dc[best]; filled[tex[:, 0], tex[:, 1]] = True
        j = rig['parts'][n]; meshes.append((n, j, P - np.array(piv[j], np.float32), UV, F)); total += len(F)
        print('%-10s dense %8d -> game %5d' % (n, len(D[n + '_f']), len(F)), flush=True)
    for _ in range(6):   # gutter fill
        acc = np.zeros_like(img); cnt = np.zeros(filled.shape, np.float32)
        for dy, dx in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
            s = np.roll(np.roll(img, dy, 0), dx, 1); sm = np.roll(np.roll(filled, dy, 0), dx, 1); acc += s * sm[..., None]; cnt += sm
        new = ~filled & (cnt > 0); img[new] = acc[new] / cnt[new][:, None]; filled |= new
    img8 = np.clip(img, 0, 255).astype(np.uint8)
    cv2.imwrite(V.OUT + 'kore_atlas.png', cv2.cvtColor(img8, cv2.COLOR_RGB2BGR))
    ok, png = cv2.imencode('.jpg', cv2.cvtColor(img8, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 92])
    joints = list(rig['parent']); parent = rig['parent']
    extras = {'pivots': piv, 'parent': parent, 'parts': rig['parts'], 'height': 1.0, 'dense_triangles': int(dense), 'game_triangles': int(total)}
    write_glb(OUT_GLB, joints, parent, piv, meshes, png.tobytes(), extras)
    kb = round(os.path.getsize(OUT_GLB) / 1024)
    mp = V.ROOT + 'assets/3d/characters/manifest.json'; man = {m['file']: m for m in json.load(open(mp))}
    man['Kore.glb'] = {'group': 'characters', 'name': 'Kore', 'file': 'Kore.glb', 'triangles': int(total), 'dense': int(dense), 'kb': kb}
    json.dump(sorted(man.values(), key=lambda m: m['file']), open(mp, 'w'), indent=1)
    json.dump({'game_triangles': int(total), 'dense_triangles': int(dense), 'kb': kb, 'atlas': [AW, AH]}, open(V.OUT + 'bake.json', 'w'))
    print('game triangles', total, 'dense', dense, 'GLB KB', kb, 'jpg KB', len(png) // 1024, 'coverage', round(float(filled.mean()), 3), round(time.time() - t, 1))
if __name__ == '__main__': main()
