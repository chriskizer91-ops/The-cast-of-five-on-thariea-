# check.py: does io_brim.js work on three.js r187, through the same bridge the Eleven Altars experiment uses?
# It builds a small test page in a work folder (never in the repo) and takes four pictures of it.
#   1. in an empty work folder:  npm install three@0.187.0 esbuild
#   2. npx esbuild <this folder>/entry.mjs --bundle --format=iife --minify --outfile=three187.bridge.js   (run inside the work folder)
#   3. python3 -I check.py <work folder> <folder with io_tex.js and io_plus.js> <folder for the pictures>
import sys, os
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); work, coven, out = sys.argv[1:4]
js = lambda p: '<script>\n' + open(p).read().replace('</script', '<\\/script') + '\n</script>\n'
html = '<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%;overflow:hidden}canvas{width:100%;height:100%;display:block}</style><canvas id="c"></canvas>\n'
html += js(os.path.join(work, 'three187.bridge.js')) + js(os.path.join(coven, 'io_tex.js')) + js(os.path.join(coven, 'io_plus.js')) + js(os.path.join(HERE, '..', 'io_brim.js')) + open(os.path.join(HERE, 'page.body.html')).read()
page = os.path.join(work, 'r187-check.html'); open(page, 'w').write(html)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 700, 'height': 700}); pg.set_default_timeout(600000)
    msgs = []; pg.on('pageerror', lambda e: msgs.append('PAGE ' + str(e)[:400])); pg.on('console', lambda m: msgs.append(m.type + ' ' + m.text[:400]) if m.type in ('error', 'warning') and 'GL Driver' not in m.text else None)
    pg.goto('file://' + os.path.abspath(page)); pg.wait_for_function('window.R && R.frames > 2'); print('three.js revision', pg.evaluate('R.rev'))
    for name, code in [('a_today_none', 'R.brim.setBrim(0); R.brim.setShadow(0)'), ('b_wide_none', 'R.brim.setBrim(1); R.brim.setShadow(0)'), ('c_wide_deep', 'R.brim.setBrim(1); R.brim.setShadow(1)'), ('d_wide_deep_side', 'R.view(1.2, 0.1, 1.6, 1.5)')]:
        pg.evaluate(code); f = pg.evaluate('R.frames'); pg.wait_for_function(f'R.frames >= {f + 3}'); pg.screenshot(path=os.path.join(out, 'r187_' + name + '.png')); print(name, pg.evaluate('R.brim.numbers()'))
    print('messages:', sorted(set(msgs))[:12]); b.close()
