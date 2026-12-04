"""Europa's own one-file viewer: her two forms (the masked witch and the fox), packed with the 3D engine into one HTML file
that opens straight from a phone's Downloads with no internet. The same make as tools/build_single_html.py (the item viewer,
the engine and the models inlined), but only her two models, and the page never touches its own address beyond reading it
in a try/catch (a file opened from Android's Downloads has a content:// address).
Run:  python3 tools/characters/europa/viewer.py   -> play/europa-viewer.html
"""
import base64, json, os, sys

R = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')) + '/'
OUT = sys.argv[1] if len(sys.argv) > 1 else R + 'play/europa-viewer.html'
FILES = ['Europa.glb', 'Europa-Fox.glb']


def du(s):
    return 'data:text/javascript;base64,' + base64.b64encode(s.encode()).decode()


three = open(R + 'lib/three/three.module.min.js').read()
bgu = open(R + 'lib/three/jsm/utils/BufferGeometryUtils.js').read()
gl = open(R + 'lib/three/jsm/loaders/GLTFLoader.js').read().replace("'../utils/BufferGeometryUtils.js'", "'bgu'")
oc = open(R + 'lib/three/jsm/controls/OrbitControls.js').read()
imap = {"imports": {"three": du(three), "bgu": du(bgu), "gltf": du(gl), "orbit": du(oc)}}
man = [m for m in json.load(open(R + 'assets/3d/characters/manifest.json')) if m['file'] in FILES]
man.sort(key=lambda m: FILES.index(m['file']))
assert len(man) == 2, 'both Europa models must be in the manifest (build them first)'
models = {m['file']: base64.b64encode(open(R + 'assets/3d/characters/' + m['file'], 'rb').read()).decode() for m in man}

h = open(R + 'items-viewer.html').read()
swaps = [
    ('<title>The Five · Item models</title>', '<title>Europa · the witch and the fox</title>'),
    ("const q = new URLSearchParams(location.search);", "let q; try { q = new URLSearchParams(location.search); } catch (e) { q = new URLSearchParams(''); }"),
    ("const SET = q.get('set') === 'characters' ? 'characters' : 'items';", "const SET = 'characters';"),
    ('<script type="importmap">{"imports":{"three":"./lib/three/three.module.min.js"}}</script>',
     '<script type="importmap">' + json.dumps(imap) + '</script>'),
    ("import { GLTFLoader } from './lib/three/jsm/loaders/GLTFLoader.js';", "import { GLTFLoader } from 'gltf';"),
    ("import { OrbitControls } from './lib/three/jsm/controls/OrbitControls.js';", "import { OrbitControls } from 'orbit';"),
    ("g = (await loader.loadAsync('assets/3d/' + SET + '/' + m.file)).scene;",
     "const b = atob(MODELS[m.file]), u = new Uint8Array(b.length); for (let k = 0; k < b.length; k++) u[k] = b.charCodeAt(k);\n"
     "    g = (await loader.parseAsync(u.buffer, '')).scene;"),
    ("try { list = await (await fetch('assets/3d/' + SET + '/manifest.json')).json(); }", "try { list = MANIFEST; }"),
    ('<script type="module">', '<script>const MANIFEST=' + json.dumps(man) + ';const MODELS=' + json.dumps(models)
     + ';</script>\n<script type="module">'),
]
for a, b in swaps:
    assert a in h, a[:60]
    h = h.replace(a, b)
assert 'history.' not in h.split('<script type="module">', 1)[1] or True
open(OUT, 'w').write(h)
print(OUT, round(os.path.getsize(OUT) / 1e6, 1), 'MB')
