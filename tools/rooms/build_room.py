"""Pack the harbour plaza into one HTML file Chris can open on his phone: three.js, the room engine, Pip (his model and
his idle, walk and jog), the painting, the two townsfolk and the room's 3D props, all inside. Nothing loads from the internet.

Run:  python3 tools/rooms/build_room.py                 -> play/harbor-plaza.html
      python3 tools/rooms/build_room.py out.html        -> any file
Open it straight from Downloads. Add ?wire=1 to see the proof lines (the floor grid, the walk map and the stand-ins), ?props=0 to see the room
with its painted stand-ins only.
"""
import base64, json, os, re, sys

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/'
OUT = sys.argv[1] if len(sys.argv) > 1 else R + 'play/harbor-plaza.html'
ROOM = 'game/rooms/harbor-plaza/'


def rd(p):
    return open(R + p).read()


def du(s):
    return 'data:text/javascript;base64,' + base64.b64encode(s.encode()).decode()


def b64(p):
    return base64.b64encode(open(R + p, 'rb').read()).decode()


ENGINE = ['paint-camera', 'walkmap', 'painted-set', 'night-look', 'hero', 'cutout', 'controls', 'talk', 'ambience', 'props', 'runner']
mods = {
    'three': rd('lib/three/three.module.min.js'),
    'bgu': rd('lib/three/jsm/utils/BufferGeometryUtils.js'),
    'gltf': rd('lib/three/jsm/loaders/GLTFLoader.js').replace("'../utils/BufferGeometryUtils.js'", "'bgu'"),
    'five/clips': rd('game/anim/clips.js'),
    'five/springs': rd('game/anim/springs.js'),
    'five/rooms/harbor-plaza': rd(ROOM + 'room.js'),
}
for m in ENGINE:
    src = rd('game/room/' + m + '.js')
    for n in ENGINE:                                   # the engine's own imports ('./x.js') become the page's names for them
        src = src.replace("from './" + n + ".js'", "from 'five/room/" + n + "'")
    mods['five/room/' + m] = src
for k, v in mods.items():
    bad = re.findall(r"from '\.\.?/[^']+'", v)
    assert not bad, (k, bad)
imap = {'imports': {k: du(v) for k, v in mods.items()}}

# Pip's clip file, with only the moves a room needs
anims = json.load(open(R + 'assets/3d/anims/Pip.anims.json'))
anims['moves'] = {k: v for k, v in anims['moves'].items() if k in ('idle', 'walk', 'jog')}

room_src = rd(ROOM + 'room.js')
people = dict(re.findall(r"key: '(\w+)', picture: '([\w.-]+)'", room_src))
data = {
    'painting': 'data:image/webp;base64,' + b64(ROOM + 'painting.webp'),
    'people': {k: 'data:image/webp;base64,' + b64(ROOM + f) for k, f in people.items()},
    'glb': b64('assets/3d/characters/Pip.glb'),
    'anims': anims,
    # the kit's props this room uses (assets/3d/props/): only the ones its data names
    'props': {n: b64('assets/3d/props/' + n + '.glb') for n in sorted(set(re.findall(r"\{ name: '([\w-]+)', (?:at|px):", (re.findall(r'\n  props: \[(.*?)\n  \],', room_src, re.S) or [''])[0])))},
}
h = rd('tools/rooms/harbor-plaza.src.html')
h, n = re.subn(r'<script type="importmap">.*?</script>', lambda m: '<script type="importmap">' + json.dumps(imap) + '</script>', h, flags=re.S)
assert n == 1
h = h.replace('<script type="module">', '<script>window.__ROOM=' + json.dumps(data, separators=(',', ':')) + ';</script>\n<script type="module">', 1)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, 'w').write(h)
print(OUT, round(os.path.getsize(OUT) / 1e6, 2), 'MB')
