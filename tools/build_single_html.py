"""Pack the item viewer, the 3D engine and every item model into one HTML file.

Run:  python3 tools/build_single_html.py [output.html]
The file opens straight from a phone's Downloads, with no internet needed.
"""
import base64, json, os, sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
OUT = sys.argv[1] if len(sys.argv) > 1 else R + 'The-Five-Item-Models.html'
SET = sys.argv[2] if len(sys.argv) > 2 else 'items'   # items or characters


def du(s):
    return 'data:text/javascript;base64,' + base64.b64encode(s.encode()).decode()


three = open(R + 'lib/three/three.module.min.js').read()
bgu = open(R + 'lib/three/jsm/utils/BufferGeometryUtils.js').read()
gl = open(R + 'lib/three/jsm/loaders/GLTFLoader.js').read().replace("'../utils/BufferGeometryUtils.js'", "'bgu'")
oc = open(R + 'lib/three/jsm/controls/OrbitControls.js').read()
imap = {"imports": {"three": du(three), "bgu": du(bgu), "gltf": du(gl), "orbit": du(oc)}}
man = json.load(open(R + f'assets/3d/{SET}/manifest.json'))
models = {m['file']: base64.b64encode(open(R + f'assets/3d/{SET}/' + m['file'], 'rb').read()).decode() for m in man}

h = open(R + 'items-viewer.html').read()
swaps = [
    ("const SET = q.get('set') === 'characters' ? 'characters' : 'items';", f"const SET = '{SET}';"),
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
open(OUT, 'w').write(h)
print(OUT, round(os.path.getsize(OUT) / 1e6, 1), 'MB')
