"""Callisto's height beside the others.  python3 tools/characters/callisto/scale_glb.py
The kit builds and checks her in its own units (842 frame px = 1), matched to her sheets. Each turnaround fills its own picture,
so the sheets do not say how tall she is beside the others. The coordinator's call (second round): her crown, the top of her head
(not the bun, not the ears), about the same as Europa's or 2-3% taller. Europa's crown, measured the same way on her GLBs:
1.005 (witch) and 0.971 (fox). So the crown targets are 1.025 (witch) and 0.990 (hare), 2% over Europa's.
This runs after the checks and the comparison sheets (they compare the kit-sized model with the art), and before the phone shot
and the viewer. It scales each GLB evenly about her feet (x, y, z), so her feet stay at y = 0 and she still faces +z:
the vertex positions, their bounds, the bone positions and the bind matrices. Running it twice changes nothing: it measures
the crown first and scales only by what is missing.
"""
import os, json, struct, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../../..'))
GLB = os.path.join(ROOT, 'assets/3d/characters')
TARGET = {'Callisto.glb': 1.025, 'Callisto-Hare.glb': 0.990}
DT = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def load(f):
    b = bytearray(open(f, 'rb').read())
    jl = struct.unpack('<I', b[12:16])[0]
    J = json.loads(bytes(b[20:20 + jl]))
    o = 20 + jl
    bl = struct.unpack('<I', b[o:o + 4])[0]
    return J, bytearray(b[o + 8:o + 8 + bl])


def save(f, J, bin_):
    js = json.dumps(J, separators=(',', ':')).encode()
    js += b' ' * ((4 - len(js) % 4) % 4)
    bin_ = bytes(bin_) + b'\0' * ((4 - len(bin_) % 4) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_))
    out += struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bin_
    open(f, 'wb').write(out)


def view(J, bin_, i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = NC[a['type']]
    st = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    assert v.get('byteStride', 0) in (0, n * np.dtype(DT[a['componentType']]).itemsize), 'interleaved buffers are not handled'
    return np.frombuffer(bin_, DT[a['componentType']], a['count'] * n, st).reshape(a['count'], n).copy(), st


def crown(J, bin_):
    """the top of her head: the highest vertex mostly on the head bone, near the middle (|x| < 0.03) and not behind the head bone
    (that leaves out the bun at the back and the ears, which hang on their own bones)"""
    N = J['nodes']; par = {}
    for i, n in enumerate(N):
        for c in n.get('children', []): par[c] = i

    def wp(i):
        p = np.zeros(3)
        while i is not None:
            p = p + np.array(N[i].get('translation', [0, 0, 0])); i = par.get(i)
        return p
    sk = J['skins'][0]; names = [N[j]['name'] for j in sk['joints']]
    pr = J['meshes'][0]['primitives'][0]['attributes']
    P, _ = view(J, bin_, pr['POSITION']); Jn, _ = view(J, bin_, pr['JOINTS_0']); W, _ = view(J, bin_, pr['WEIGHTS_0'])
    hi = names.index('head'); hb = wp(sk['joints'][hi])
    dom = Jn[np.arange(len(Jn)), W.argmax(1)]
    hv = P[dom == hi]; sel = hv[(hv[:, 2] > hb[2] - 0.005) & (np.abs(hv[:, 0]) < 0.03)]
    return float(sel[:, 1].max()), float(P[:, 1].max())


def scale(f, s):
    J, bin_ = load(f)
    for m in J['meshes']:
        for p in m['primitives']:
            i = p['attributes']['POSITION']; P, st = view(J, bin_, i); P *= s
            bin_[st:st + P.nbytes] = P.astype(np.float32).tobytes()
            a = J['accessors'][i]
            if 'min' in a: a['min'] = [float(x) for x in P.min(0)]
            if 'max' in a: a['max'] = [float(x) for x in P.max(0)]
    for n in J['nodes']:
        if 'translation' in n: n['translation'] = [float(x) * s for x in n['translation']]
        assert 'matrix' not in n, 'node matrices are not handled'
    for sk in J.get('skins', []):
        i = sk['inverseBindMatrices']; M, st = view(J, bin_, i)
        M = M.reshape(-1, 4, 4)            # column-major: the translation is the last column, elements 12..14
        M[:, 3, :3] *= s                    # an even scale S about the origin: inv(S B) = inv(B) inv(S); with no scale in B this is just the translation times s
        bin_[st:st + M.nbytes] = M.astype(np.float32).tobytes()
    for sc in J.get('scenes', []):
        ex = sc.get('extras')
        if ex and 'units' in ex:
            ex['units'] = '1 = 842 turnaround pixels, then scaled for her height beside the others (callisto/scale_glb.py); feet at y = 0; facing +z'
    save(f, J, bin_)


if __name__ == '__main__':
    man = json.load(open(os.path.join(GLB, 'manifest.json')))
    for name, tgt in TARGET.items():
        f = os.path.join(GLB, name)
        J, b = load(f); c0, top0 = crown(J, b)
        s = tgt / c0
        if abs(s - 1) > 1e-4: scale(f, s)
        J, b = load(f); c1, top1 = crown(J, b)
        P, _ = view(J, b, J['meshes'][0]['primitives'][0]['attributes']['POSITION'])
        print(f'{name}: crown {c0:.3f} -> {c1:.3f} (target {tgt}), whole figure {top0:.3f} -> {top1:.3f} (bun or ear tips), x{s:.4f}, '
              f'feet at {P[:, 1].min():.4f}')
        kb = round(os.path.getsize(f) / 1024)
        for e in man if isinstance(man, list) else man.get('characters', []):
            if e.get('file') == name and 'kb' in e: e['kb'] = kb
    json.dump(man, open(os.path.join(GLB, 'manifest.json'), 'w'), indent=1)
