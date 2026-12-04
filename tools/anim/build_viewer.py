"""Pack the moves viewer into one HTML file: three.js, the heroes' models, their clips and spell lights, all inside.

Run:  python3 tools/anim/build_viewer.py                    Kore and Io: play/anim-viewer.html
      python3 tools/anim/build_viewer.py --heroes pip       Pip alone:   play/anim-viewer-pip.html
      python3 tools/anim/build_viewer.py --heroes kore,io,pip out.html   (any heroes, any file)
Open it on a phone straight from Downloads, no internet needed:  anim-viewer.html?hero=io&move=crescent  (or the switch at the top)
"""
import base64, json, os, re, sys

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/'
args = sys.argv[1:]
HEROES = ['kore', 'io']
if '--heroes' in args:
    i = args.index('--heroes'); HEROES = args[i + 1].split(','); del args[i:i + 2]
OUT = args[0] if args else R + ('play/anim-viewer.html' if HEROES == ['kore', 'io'] else 'play/anim-viewer-' + '-'.join(HEROES) + '.html')
NAME = {'kore': 'Kore', 'io': 'Io', 'pip': 'Pip'}


def rd(p):
    return open(R + p).read()


def du(s):
    return 'data:text/javascript;base64,' + base64.b64encode(s.encode()).decode()


def local(src, names):
    """a module's own imports ('./x.js') turned into the viewer's names for them"""
    for a, b in names.items():
        src = src.replace("from './" + a + "'", "from '" + b + "'")
    return src


FX = {'kit.js': 'five/fx-kit', 'battle.js': 'five/fx-battle', 'io-spells.js': 'five/fx-io-spells', 'io-wood.js': 'five/fx-io-wood'}
mods = {
    'three': rd('lib/three/three.module.min.js'),
    'bgu': rd('lib/three/jsm/utils/BufferGeometryUtils.js'),
    'gltf': rd('lib/three/jsm/loaders/GLTFLoader.js').replace("'../utils/BufferGeometryUtils.js'", "'bgu'"),
    'orbit': rd('lib/three/jsm/controls/OrbitControls.js'),
    'five/clips': rd('game/anim/clips.js'),
    'five/springs': rd('game/anim/springs.js'),
    'five/fx-kit': rd('game/fx/kit.js'),
    'five/sound': rd('game/sound/sound.js'),
}
# each hero's spell lights, and what they bring with them
PER = {'kore': ['kore'], 'io': ['battle', 'io-spells', 'io-wood', 'io'], 'pip': ['battle', 'pip']}
for h in HEROES:
    for m in PER[h]:
        mods['five/fx-' + m] = local(rd('game/fx/' + m + '.js'), FX)
for k, v in mods.items():
    bad = re.findall(r"from '\.\.?/[^']+'", v)
    assert not bad, (k, bad)
imap = {'imports': {k: du(v) for k, v in mods.items()}}

h = rd('tools/anim/anim-viewer.src.html')
h, n = re.subn(r'<script type="importmap">.*?</script>', lambda m: '<script type="importmap">' + json.dumps(imap) + '</script>', h, flags=re.S)
assert n == 1
data = {'heroes': {k: {'glb': base64.b64encode(open(R + 'assets/3d/characters/' + NAME[k] + '.glb', 'rb').read()).decode(),
                       'anims': json.load(open(R + 'assets/3d/anims/' + NAME[k] + '.anims.json'))} for k in HEROES}}
h = h.replace('<script type="module">', '<script>window.__FIVE=' + json.dumps(data, separators=(',', ':')) + ';</script>\n<script type="module">', 1)
open(OUT, 'w').write(h)
print(OUT, round(os.path.getsize(OUT) / 1e6, 2), 'MB')
