"""Young Pip as one GLB file with bones, for Blender or any glTF viewer.

One skinned mesh. Each body piece follows exactly one bone (weight 1.0), as in the game, where every piece hangs rigidly off its joint.
Bones and their parents are the game's (game/pip/young-pip.js: JOINT_ORDER / PARENT, pivots from young-pip-rig.json) under a 'rig'
root; the sword hangs off its own bone under handL, turned 1.0 radian about x and scaled 1.3 as in the game. Flat-shaded (every
triangle has its own corners and face normal), nearest-texel textures, the same painted atlas. The face overlay (eyes that change
with expressions) is a game shader and is not in the GLB; the atlas underneath already carries the neutral face from the drawings.

usage: python3 export_glb.py [in_dir] [out.glb]     (defaults: assets/pip/  assets/pip/young-pip.glb)
"""
import os, sys, json, struct, io
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import pipmesh

REPO = os.path.abspath(HERE + '/../..') + '/'
PARENT = {'elbowL': 'armL', 'handL': 'elbowL', 'elbowR': 'armR', 'handR': 'elbowR', 'kneeL': 'legL', 'kneeR': 'legR'}
JOINT_ORDER = ['body', 'head', 'tail', 'armL', 'elbowL', 'handL', 'legL', 'kneeL', 'armR', 'elbowR', 'handR', 'legR', 'kneeR']
SWORD_ROT_X, SWORD_SCALE = 1.0, 1.3


def flat(v, uv, f, joint):
    """one corner per triangle corner, with the face normal"""
    P = v[f].reshape(-1, 3); UV = uv[f].reshape(-1, 2)
    n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    return P, np.repeat(n, 3, 0), UV, np.full(len(P), joint)


def main():
    src = (sys.argv[1] if len(sys.argv) > 1 else REPO + 'assets/pip/').rstrip('/') + '/'
    out = sys.argv[2] if len(sys.argv) > 2 else REPO + 'assets/pip/young-pip.glb'
    files = json.load(open(src + 'files.json')); rig = json.load(open(src + files['rig'])); PV = rig['pivots']
    parts = pipmesh.read(src + files['mesh']); sword = pipmesh.read(src + files['swordMesh'])['sword']

    # bones: 0 = rig (the origin), then the game's joints, then the sword
    names = ['rig'] + JOINT_ORDER + ['sword']; idx = {n: i for i, n in enumerate(names)}
    world = {'rig': np.eye(4)}
    c, s = np.cos(SWORD_ROT_X), np.sin(SWORD_ROT_X)
    sword_local = np.array([[1, 0, 0, 0], [0, c, -s, 0], [0, s, c, 0], [0, 0, 0, 1.]]) @ np.diag([SWORD_SCALE] * 3 + [1])
    nodes = []
    for n in names:
        nd = {'name': n}
        if n == 'rig': par = None
        elif n == 'sword':
            par = 'handL'; world[n] = world[par] @ sword_local
            nd.update(rotation=[float(np.sin(SWORD_ROT_X / 2)), 0., 0., float(np.cos(SWORD_ROT_X / 2))], scale=[SWORD_SCALE] * 3)
        else:
            par = PARENT.get(n, 'rig'); p = np.array(PV[n], float); q = np.array(PV[par], float) if par != 'rig' else np.zeros(3)
            T = np.eye(4); T[:3, 3] = p - q; world[n] = world[par] @ T; nd['translation'] = (p - q).tolist()
        nodes.append(nd)
    for n in names:
        kids = [idx[k] for k in names if k != 'rig' and (('handL' if k == 'sword' else PARENT.get(k, 'rig')) == n)]
        if kids: nodes[idx[n]]['children'] = kids

    def to_world(n, v):
        return (np.c_[v, np.ones(len(v))] @ world[n].T)[:, :3]

    body = [flat(to_world(n, p['v']), p['uv'], p['f'], idx[n]) for n, p in parts.items()]
    swd = [flat(to_world('sword', sword['v']), sword['uv'], sword['f'], idx['sword'])]

    bin_ = bytearray(); views = []; accs = []
    def add(arr, comp, typ, target=None, minmax=False):
        a = np.ascontiguousarray(arr); off = len(bin_); bin_.extend(a.tobytes())
        while len(bin_) % 4: bin_.append(0)
        views.append({'buffer': 0, 'byteOffset': off, 'byteLength': a.nbytes, **({'target': target} if target else {})})
        acc = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a), 'type': typ}
        if minmax: acc.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        accs.append(acc); return len(accs) - 1

    prims = []
    for mat, group in ((0, body), (1, swd)):
        P = np.concatenate([g[0] for g in group]).astype('<f4'); N = np.concatenate([g[1] for g in group]).astype('<f4')
        UV = np.concatenate([g[2] for g in group]).astype('<f4'); UV[:, 1] = 1 - UV[:, 1]     # glTF's v runs top-down
        J = np.zeros((len(P), 4), '<u1'); J[:, 0] = np.concatenate([g[3] for g in group]); W = np.zeros((len(P), 4), '<f4'); W[:, 0] = 1
        I = np.arange(len(P), dtype='<u4')
        prims.append({'attributes': {'POSITION': add(P, 5126, 'VEC3', 34962, True), 'NORMAL': add(N, 5126, 'VEC3', 34962),
                                     'TEXCOORD_0': add(UV, 5126, 'VEC2', 34962), 'JOINTS_0': add(J, 5121, 'VEC4', 34962),
                                     'WEIGHTS_0': add(W, 5126, 'VEC4', 34962)},
                      'indices': add(I, 5125, 'SCALAR', 34963), 'material': mat})
    ibm = np.stack([np.linalg.inv(world[n]).T for n in names]).astype('<f4')     # column-major
    ibm_acc = add(ibm.reshape(-1, 16), 5126, 'MAT4')
    images = []
    for key in ('atlas', 'swordAtlas'):
        im = Image.open(src + files[key]).convert('RGB'); b = io.BytesIO(); im.save(b, 'PNG', optimize=True); data = b.getvalue()
        off = len(bin_); bin_.extend(data)
        while len(bin_) % 4: bin_.append(0)
        views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}); images.append({'bufferView': len(views) - 1, 'mimeType': 'image/png'})

    nodes.append({'name': 'young-pip', 'mesh': 0, 'skin': 0})
    gl = {'asset': {'version': '2.0', 'generator': 'tools/young-pip/export_glb.py'},
          'scene': 0, 'scenes': [{'name': 'young Pip', 'nodes': [0, len(nodes) - 1]}], 'nodes': nodes,
          'meshes': [{'name': 'young-pip', 'primitives': prims}],
          'skins': [{'name': 'young-pip-rig', 'joints': list(range(len(names))), 'skeleton': 0, 'inverseBindMatrices': ibm_acc}],
          'materials': [{'name': 'pip-atlas', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 1}},
                        {'name': 'clover-blade', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 1}, 'metallicFactor': 0, 'roughnessFactor': 1}}],
          'samplers': [{'magFilter': 9728, 'minFilter': 9728}], 'images': images,
          'textures': [{'sampler': 0, 'source': 0}, {'sampler': 0, 'source': 1}],
          'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}]}
    js = json.dumps(gl, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_)
    open(out, 'wb').write(glb)
    print('%s: %d bones, %d + %d triangles, %.2f MB' % (out, len(names), sum(len(g[0]) for g in body) // 3, len(swd[0][0]) // 3, len(glb) / 1e6))


if __name__ == '__main__':
    main()
