"""play/callisto-viewer.html: one file with both of Callisto's forms (the witch and the hare), the 3D engine and both models inside,
so it opens straight from a phone's Downloads with no internet.   python3 tools/characters/callisto/viewer.py
Made from items-viewer.html the same way tools/build_single_html.py makes the characters viewer (that file is not touched).
Two chips (Witch, Hare) and the arrows switch forms; ?form=hare opens on the hare. The address is updated with
history.replaceState inside try/catch, because a page opened from disk may refuse it."""
import base64, json, os

R = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')) + '/'
OUT = R + 'play/callisto-viewer.html'


def du(s):
    return 'data:text/javascript;base64,' + base64.b64encode(s.encode()).decode()


three = open(R + 'lib/three/three.module.min.js').read()
bgu = open(R + 'lib/three/jsm/utils/BufferGeometryUtils.js').read()
gl = open(R + 'lib/three/jsm/loaders/GLTFLoader.js').read().replace("'../utils/BufferGeometryUtils.js'", "'bgu'")
oc = open(R + 'lib/three/jsm/controls/OrbitControls.js').read()
imap = {"imports": {"three": du(three), "bgu": du(bgu), "gltf": du(gl), "orbit": du(oc)}}
man = {m['file']: m for m in json.load(open(R + 'assets/3d/characters/manifest.json'))}
forms = [('witch', 'Witch', 'Callisto.glb'), ('hare', 'Hare', 'Callisto-Hare.glb')]
lst = [dict(man[f], name='Callisto', form=k, label=n) for k, n, f in forms]
models = {f: base64.b64encode(open(R + 'assets/3d/characters/' + f, 'rb').read()).decode() for _, _, f in forms}

h = open(R + 'items-viewer.html').read()
swaps = [
    ('<title>The Five · Item models</title>', '<title>Callisto · the witch and the hare</title>'),
    ('aria-label="Item model. Drag to turn it."', 'aria-label="Callisto. Drag to turn her."'),
    ('aria-label="Previous item"', 'aria-label="The other form"'), ('aria-label="Next item"', 'aria-label="The other form"'),
    ("const SET = q.get('set') === 'characters' ? 'characters' : 'items';", "const SET = 'characters';"),
    ("const GROUPS = SET === 'characters' ? [['characters', 'Characters']] : [['weapons','Weapons'],['reweaving','Rewoven'],['wearable-gear','Wearables'],['consumables','Consumables'],['key-items','Key items']];",
     "const GROUPS = " + json.dumps([[k, n] for k, n, _ in forms]) + ";"),
    ("let list = [], group = q.get('g') || GROUPS[0][0], idx = +(q.get('i') || 0), cur = null;",
     "let list = [], group = q.get('g') || GROUPS[0][0], idx = q.get('form') === 'hare' ? 1 : +(q.get('i') || 0), cur = null;"),
    ("function inGroup() { return list.filter(m => m.group === group); }", "function inGroup() { return list; }"),
    ("`<button data-g=\"${g}\" aria-pressed=\"${g === group}\">${n}</button>`",
     "`<button data-g=\"${g}\" aria-pressed=\"${list.length ? list[(idx + list.length) % list.length].form === g : g === 'witch'}\">${n}</button>`"),
    ("document.getElementById('nums').textContent = `${m.triangles.toLocaleString()} triangles · ${m.kb} KB`;",
     "document.getElementById('nums').textContent = `the ${m.form} · ${m.triangles.toLocaleString()} triangles · ${m.kb} KB`;\n"
     "  chips(); try { const u = new URL(location.href); u.searchParams.set('form', m.form); history.replaceState(null, '', u.href); } catch (e) {}"),
    ("group = b.dataset.g; idx = 0; chips(); show();", "idx = list.findIndex(m => m.form === b.dataset.g); show();"),
    ('<script type="importmap">{"imports":{"three":"./lib/three/three.module.min.js"}}</script>',
     '<script type="importmap">' + json.dumps(imap) + '</script>'),
    ("import { GLTFLoader } from './lib/three/jsm/loaders/GLTFLoader.js';", "import { GLTFLoader } from 'gltf';"),
    ("import { OrbitControls } from './lib/three/jsm/controls/OrbitControls.js';", "import { OrbitControls } from 'orbit';"),
    ("g = (await loader.loadAsync('assets/3d/' + SET + '/' + m.file)).scene;",
     "const b = atob(MODELS[m.file]), u = new Uint8Array(b.length); for (let k = 0; k < b.length; k++) u[k] = b.charCodeAt(k);\n"
     "    g = (await loader.parseAsync(u.buffer, '')).scene;"),
    ("try { list = await (await fetch('assets/3d/' + SET + '/manifest.json')).json(); }", "try { list = MANIFEST; }"),
    ('<script type="module">', '<script>const MANIFEST=' + json.dumps(lst) + ';const MODELS=' + json.dumps(models)
     + ';</script>\n<script type="module">'),
]
for a, b in swaps:
    assert h.count(a) == 1, a[:70]
    h = h.replace(a, b)
open(OUT, 'w').write(h)
print(os.path.relpath(OUT, R), round(os.path.getsize(OUT) / 1e6, 1), 'MB')
