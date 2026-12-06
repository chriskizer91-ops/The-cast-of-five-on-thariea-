"""Pack the young Pip viewer into one file that works offline, straight from a phone's Downloads.

Run:  python3 tools/young-pip/build_viewer.py [output.html]      (default play/young-pip-viewer.html)
Inlines three.js, game/pip/young-pip.js and every file of both sets (assets/pip/original/ = before, assets/pip/ = after).
Files the two sets share (faces, rig, sword) are stored once.
"""
import base64, hashlib, json, os, sys

R = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../..') + '/'
OUT = sys.argv[1] if len(sys.argv) > 1 else R + 'play/young-pip-viewer.html'


def du(s):
    return 'data:text/javascript;base64,' + base64.b64encode(s.encode()).decode()


blobs, sets = {}, {}
for name, d in (('before', 'assets/pip/original/'), ('after', 'assets/pip/')):
    files = json.load(open(R + d + 'files.json'))
    paths = ['files.json', files['mesh'], files['atlas'], files['rig'], files['swordMesh'], files['swordAtlas']] + list(files['faces'].values())
    sets[name] = {}
    for p in paths:
        data = open(R + d + p, 'rb').read(); key = hashlib.sha1(data).hexdigest()[:12]
        blobs[key] = base64.b64encode(data).decode(); sets[name][p] = key

h = open(R + 'tools/young-pip/viewer.html').read()
imap = {'imports': {'three': du(open(R + 'lib/three/three.module.min.js').read()), 'young-pip': du(open(R + 'game/pip/young-pip.js').read())}}
swaps = [('<script type="importmap">{"imports":{"three":"../../lib/three/three.module.min.js","young-pip":"../../game/pip/young-pip.js"}}</script>',
          '<script type="importmap">' + json.dumps(imap) + '</script>'),
         ('<script>/*EMBED*/</script>', '<script>window.EMBED=' + json.dumps({'sets': sets, 'blobs': blobs}) + ';</script>')]
for a, b in swaps:
    assert a in h, a[:60]; h = h.replace(a, b, 1)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, 'w').write(h)
print('%s: %.2f MB, %d files (%d stored once)' % (OUT, len(h) / 1e6, sum(len(s) for s in sets.values()), len(blobs)))
