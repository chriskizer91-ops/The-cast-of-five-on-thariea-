"""Pack the moves viewer into one HTML file: three.js, both heroes' models (Kore and Io), their clips and spell lights, all inside.

Run:  python3 tools/anim/build_viewer.py [output.html]     (default play/anim-viewer.html)
Open it on a phone straight from Downloads, no internet needed:  anim-viewer.html?hero=io&move=crescent  (or the Kore / Io switch at the top)
"""
import base64, json, os, re, sys

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/'
OUT = sys.argv[1] if len(sys.argv) > 1 else R + 'play/anim-viewer.html'


def rd(p):
    return open(R + p).read()


def du(s):
    return 'data:text/javascript;base64,' + base64.b64encode(s.encode()).decode()


mods = {
    'three': rd('lib/three/three.module.min.js'),
    'bgu': rd('lib/three/jsm/utils/BufferGeometryUtils.js'),
    'gltf': rd('lib/three/jsm/loaders/GLTFLoader.js').replace("'../utils/BufferGeometryUtils.js'", "'bgu'"),
    'orbit': rd('lib/three/jsm/controls/OrbitControls.js'),
    'five/clips': rd('game/anim/clips.js'),
    'five/springs': rd('game/anim/springs.js'),
    'five/fx-kit': rd('game/fx/kit.js'),
    'five/fx-kore': rd('game/fx/kore.js').replace("from './kit.js'", "from 'five/fx-kit'"),
    'five/fx-battle': rd('game/fx/battle.js'),
    'five/fx-io-spells': rd('game/fx/io-spells.js'),
    'five/fx-io-wood': rd('game/fx/io-wood.js'),
    'five/fx-io': rd('game/fx/io.js').replace("from './kit.js'", "from 'five/fx-kit'").replace("from './battle.js'", "from 'five/fx-battle'").replace("from './io-spells.js'", "from 'five/fx-io-spells'").replace("from './io-wood.js'", "from 'five/fx-io-wood'"),
    'five/sound': rd('game/sound/sound.js'),
}
for k, v in mods.items():
    bad = re.findall(r"from '\.\.?/[^']+'", v)
    assert not bad, (k, bad)
imap = {'imports': {k: du(v) for k, v in mods.items()}}

h = rd('tools/anim/anim-viewer.src.html')
h, n = re.subn(r'<script type="importmap">.*?</script>', lambda m: '<script type="importmap">' + json.dumps(imap) + '</script>', h, flags=re.S)
assert n == 1
data = {'heroes': {k: {'glb': base64.b64encode(open(R + 'assets/3d/characters/' + n + '.glb', 'rb').read()).decode(),
                       'anims': json.load(open(R + 'assets/3d/anims/' + n + '.anims.json'))} for k, n in (('kore', 'Kore'), ('io', 'Io'))}}
h = h.replace('<script type="module">', '<script>window.__FIVE=' + json.dumps(data, separators=(',', ':')) + ';</script>\n<script type="module">', 1)
open(OUT, 'w').write(h)
print(OUT, round(os.path.getsize(OUT) / 1e6, 2), 'MB')
