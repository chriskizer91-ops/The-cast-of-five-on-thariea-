"""Build the party's weapons as real 3D models from their art.   python3 build.py [name ...]   (default: all nine)

For each weapon in weapons.json:
  1. turn the art upright (handle straight up) and read the parts off it (geom.py: lofts, slabs, gems);
  2. paint every corner from the art pixel it sits on (front straight on, back mirrored, a wound cord turned half round),
     and give every facet one flat tone by the way it faces (the faceted cel look; front-facing facets keep the art's own colour);
  3. size it in metres, handle at the origin, pointing up +Y, the art's face toward +Z;
  4. add the empty nodes 'grip' (where the hand closes; its turn is the hand bone's axes, so holding is one line) and 'tip';
  5. write assets/3d/weapons/<Name>.glb (one unlit textured mesh, vertex tones) and out/<Name>.json (numbers).
"""
import sys, struct, hashlib
from common import *
import geom

DEST = os.path.join(ROOT, 'assets/3d/weapons')
CHARS = os.path.join(ROOT, 'assets/3d/characters')
ANIMS = os.path.join(ROOT, 'assets/3d/anims')


# ------------------------------------------------------------------ the heroes' hands (rest pose; the bones carry no rest turn)
def glb_json(path):
    b = open(path, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20 + jl])


def bone_world(J):
    N = J['nodes']; W = {}
    def walk(i, p):
        t = np.array(N[i].get('translation', [0, 0, 0]), float); W[N[i].get('name', str(i))] = p + t
        for c in N[i].get('children', []): walk(c, p + t)
    for r in J['scenes'][0]['nodes']: walk(r, np.zeros(3))
    return W


def hand_frame(hero, side='R'):
    """the hand bone's frame read off the rest skeleton: F the way the fingers point, Np the way the palm faces, Th the thumb's side;
    and the palm point where a handle sits, relative to the hand bone (the hero's own model units)"""
    W = bone_world(glb_json(os.path.join(CHARS, hero + '.glb'))); H = W['hand_' + side]
    F = (W['fingers_' + side] - H) if ('fingers_' + side) in W else (H - W['lowerArm_' + side])
    F /= np.linalg.norm(F)
    n0 = np.array([1.0 if side == 'R' else -1.0, 0, 0]); Np = n0 - F * (n0 @ F); Np /= np.linalg.norm(Np)
    Th = np.cross(F, Np)
    if ('grip_' + side) in W: palm = W['grip_' + side] - H          # Pip has a grip bone in each palm
    else: palm = F * 0.036 + Np * 0.008                                 # Kore's and Io's palm (as their spell code finds it)
    scale = json.load(open(os.path.join(ANIMS, hero + '.anims.json')))['scale']
    return dict(F=F, Np=Np, Th=Th, palm=palm, scale=scale, H=H)


def quat_from_matrix(R):
    m = R; tr = m[0, 0] + m[1, 1] + m[2, 2]
    if tr > 0:
        s = math.sqrt(tr + 1.0) * 2; w = 0.25 * s; x = (m[2, 1] - m[1, 2]) / s; y = (m[0, 2] - m[2, 0]) / s; z = (m[1, 0] - m[0, 1]) / s
    elif m[0, 0] > m[1, 1] and m[0, 0] > m[2, 2]:
        s = math.sqrt(1.0 + m[0, 0] - m[1, 1] - m[2, 2]) * 2; w = (m[2, 1] - m[1, 2]) / s; x = 0.25 * s; y = (m[0, 1] + m[1, 0]) / s; z = (m[0, 2] + m[2, 0]) / s
    elif m[1, 1] > m[2, 2]:
        s = math.sqrt(1.0 + m[1, 1] - m[0, 0] - m[2, 2]) * 2; w = (m[0, 2] - m[2, 0]) / s; x = (m[0, 1] + m[1, 0]) / s; y = 0.25 * s; z = (m[1, 2] + m[2, 1]) / s
    else:
        s = math.sqrt(1.0 + m[2, 2] - m[0, 0] - m[1, 1]) * 2; w = (m[1, 0] - m[0, 1]) / s; x = (m[0, 2] + m[2, 0]) / s; y = (m[1, 2] + m[2, 1]) / s; z = 0.25 * s
    q = np.array([x, y, z, w]); return (q / np.linalg.norm(q)).tolist()


# ------------------------------------------------------------------ GLB
def write_glb(path, pos, uv, col, jpg, nodes_extra, extras, name):
    chunks, views, accs = [], [], []; off = [0]
    def view(b, target=None):
        b = bytes(b); L = (len(b) + 3) & ~3; chunks.append(b + b'\0' * (L - len(b)))
        v = {'buffer': 0, 'byteOffset': off[0], 'byteLength': len(b)}
        if target: v['target'] = target
        off[0] += L; views.append(v); return len(views) - 1
    def acc(arr, typ, ct, count, target=None, **kw):
        accs.append({'bufferView': view(arr.tobytes(), target), 'componentType': ct, 'count': count, 'type': typ, **kw}); return len(accs) - 1
    nv = len(pos)
    a_pos = acc(pos.astype(np.float32), 'VEC3', 5126, nv, 34962, min=pos.min(0).tolist(), max=pos.max(0).tolist())
    a_uv = acc(np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16), 'VEC2', 5123, nv, 34962, normalized=True)
    a_col = acc(np.round(np.clip(col, 0, 1) * 255).astype(np.uint8), 'VEC4', 5121, nv, 34962, normalized=True)
    idx = np.arange(nv, dtype=np.uint16 if nv < 65536 else np.uint32)
    a_idx = acc(idx, 'SCALAR', 5123 if nv < 65536 else 5125, nv, 34963)
    img = view(jpg)
    nodes = [{'name': name, 'children': [1] + list(range(2, 2 + len(nodes_extra))), 'extras': extras},
             {'name': name + '-mesh', 'mesh': 0}] + nodes_extra
    J = {'asset': {'version': '2.0', 'generator': 'tools/weapons/build.py (faceted, painted from the art, unlit)'},
         'extensionsUsed': ['KHR_materials_unlit'], 'scene': 0, 'scenes': [{'name': name, 'nodes': [0]}], 'nodes': nodes,
         'meshes': [{'name': name, 'primitives': [{'attributes': {'POSITION': a_pos, 'TEXCOORD_0': a_uv, 'COLOR_0': a_col}, 'indices': a_idx, 'material': 0, 'mode': 4}]}],
         'materials': [{'name': name + '-painted', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 1},
                        'extensions': {'KHR_materials_unlit': {}}, 'doubleSided': False}],
         'textures': [{'sampler': 0, 'source': 0}], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
         'images': [{'bufferView': img, 'mimeType': 'image/jpeg'}], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': off[0]}]}
    js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (((len(js) + 3) & ~3) - len(js))
    binb = b''.join(chunks); total = 12 + 8 + len(js) + 8 + len(binb)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total)); f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack('<II', len(binb), 0x004E4942)); f.write(binb)


# ------------------------------------------------------------------ one weapon
def build(name):
    W = SPEC['weapons'][name]; D = SPEC.get('defaults', {})
    rot, M, lean = upright(name, W); mask = mask_of(rot)
    S = geom.Soup(); log = {}
    for part in W['parts']:
        geom.BUILD[part['type']](S, mask, part, log)
    P, UV, TAG = S.arrays()
    # metres: the upright art's height of the weapon is its length
    ys, xs = np.nonzero(mask); top, bot = ys.min(), ys.max()
    s = W['length_m'] / float(bot - top + 1)
    gu, gv = W['grip']; tu, tv = W['tip']
    X = (P[..., 0] - gu) * s; Y = (gv - P[..., 1]) * s; Z = P[..., 2] * s
    V3 = np.stack([X, Y, Z], -1)
    V3 = V3[:, [0, 2, 1]]; UV = UV[:, [0, 2, 1]]                       # the turn to +Y up mirrors the picture's rows: keep faces outward
    TAG = TAG
    # one flat tone per facet, by the way it faces (the back mirrors the front, as its paint does)
    n = np.cross(V3[:, 1] - V3[:, 0], V3[:, 2] - V3[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True)
    nm = n.copy(); nm[:, 2] = np.abs(nm[:, 2])
    L = np.array(D.get('light', [-0.55, 0.45, 0.70])); L /= np.linalg.norm(L)
    k = np.array([W['parts'][t].get('tone', D.get('tone', 0.42)) for t in TAG])
    tone = 1 + k * (nm @ L - L[2])
    h = np.array([int(hashlib.md5(f'{name}{i}'.encode()).hexdigest()[:6], 16) / 0xFFFFFF for i in range(len(tone))])
    tone = np.clip(tone - 0.035 * h, D.get('tone_min', 0.62), 1.0)
    # the paint: the upright art, see-through filled with the nearest colour, cut to the weapon
    pad = 12; x0, x1, y0, y1 = max(0, xs.min() - pad), min(rot.shape[1], xs.max() + pad), max(0, ys.min() - pad), min(rot.shape[0], ys.max() + pad)
    tex = pad_colours(rot)[y0:y1, x0:x1, :3]
    q = W.get('jpeg', D.get('jpeg', 88)); ok, jpg = cv2.imencode('.jpg', tex, [cv2.IMWRITE_JPEG_QUALITY, q]); jpg = jpg.tobytes()
    tw, th = x1 - x0, y1 - y0
    uv = np.stack([(UV[..., 0] - x0) / tw, (UV[..., 1] - y0) / th], -1)
    pos = V3.reshape(-1, 3); uvf = uv.reshape(-1, 2)
    col = np.repeat(np.c_[tone, tone, tone, np.ones_like(tone)], 3, axis=0)
    # grip and tip; the grip's turn is the hand bone's axes seen from the weapon
    hero, side = W['hero'], W.get('hand', 'R'); hf = hand_frame(hero, side)
    R_bone_from_weapon = np.c_[hf['F'], hf['Th'], -hf['Np']]          # weapon +X -> fingers, +Y (blade, top) -> thumb side, +Z (art's face) -> away from the palm
    if W.get('flip'): R_bone_from_weapon = np.c_[-hf['F'], hf['Th'], hf['Np']]   # the art's face toward the palm instead (turned half round the handle)
    q_grip = quat_from_matrix(R_bone_from_weapon.T)                    # the bone's axes in the weapon's space
    gp = os.path.join(HERE, 'grips.json')                              # or: set so it stands as asked in the battle stance (render.cjs grips)
    if W.get('stance') and os.path.exists(gp) and name in json.load(open(gp)): q_grip = json.load(open(gp))[name]
    tip = [(tu - gu) * s, (gv - tv) * s, 0.0]
    extras = {'hero': hero, 'hand': f'hand_{side}', 'length_m': W['length_m'], 'art': f'assets/2d/weapons/{name}.png',
              'hold': {'how': 'parent to the hand bone; scale = hero scale; quaternion = inverse(grip.quaternion); position = palm',
                       'scale': hf['scale'], 'palm': [round(float(v), 5) for v in hf['palm']]},
              'upright': {'lean_deg': round(lean, 3), 'grip_px': [gu, gv], 'm_per_px': s, 'size': [rot.shape[1], rot.shape[0]]}}
    nodes_extra = [{'name': 'grip', 'translation': [0.0, 0.0, 0.0], 'rotation': q_grip}, {'name': 'tip', 'translation': tip}]
    os.makedirs(DEST, exist_ok=True); path = os.path.join(DEST, name + '.glb')
    write_glb(path, pos, uvf, col, jpg, nodes_extra, extras, name)
    stats = {'name': name, 'triangles': int(len(V3)), 'kb': round(os.path.getsize(path) / 1024), 'texture': [int(tw), int(th)], 'jpeg_kb': round(len(jpg) / 1024),
             'size_m': [round(float(v), 3) for v in (pos.max(0) - pos.min(0))], 'parts': {nm_: int((TAG == i).sum()) for i, nm_ in enumerate(S.names)}, 'log': log,
             'tip_m': [round(v, 4) for v in tip], 'grip_q': [round(v, 4) for v in q_grip]}
    os.makedirs(OUT, exist_ok=True); json.dump(stats, open(os.path.join(OUT, name + '.json'), 'w'), indent=1)
    print(f"{name}: {stats['triangles']} triangles, {stats['kb']} KB, {stats['size_m']} m")
    return stats


if __name__ == '__main__':
    for nm_ in sys.argv[1:] or NINE: build(nm_)
