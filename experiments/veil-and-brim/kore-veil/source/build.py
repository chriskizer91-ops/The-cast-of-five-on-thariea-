# build.py: puts the page together as one file that opens offline.
#   python3 -I build.py            -> ../kore-veil.html
# Coven of the Moon Faire's files are read where they are and copied into the page unchanged (never written to).
import os, sys, hashlib
HERE = os.path.dirname(os.path.abspath(__file__))
COVEN = os.environ.get('COVEN', '/home/claude/chriskizer91-ops/coven-of-the-moon-faire') + '/game'
OUT = os.path.join(HERE, '..', 'kore-veil.html')
parts = {
    'THREE': COVEN + '/lib/three.r128.min.js',
    'JESTER_TEX': COVEN + '/witches/kore/jester_tex.js',
    'JESTER_KIT': COVEN + '/witches/kore/jester_kit.js',
    'FACE_VEIL': HERE + '/kore_face_veil.js',
    'VIEWER': HERE + '/viewer.js',
}
page = open(HERE + '/page.html', encoding='utf-8').read()
for name, path in parts.items():
    src = open(path, encoding='utf-8').read()
    assert '</script' not in src.lower(), name + ' holds a closing script tag'
    mark = '/*' + name + '*/'
    assert page.count(mark) == 1, mark
    page = page.replace(mark, '\n' + src + '\n')
    print('%-11s %8.1f KB  sha1 %s  %s' % (name, len(src.encode('utf-8')) / 1024, hashlib.sha1(src.encode('utf-8')).hexdigest()[:10], path))
open(OUT, 'w', encoding='utf-8').write(page)
print('wrote %s: %.2f MB' % (os.path.normpath(OUT), os.path.getsize(OUT) / 1e6))
