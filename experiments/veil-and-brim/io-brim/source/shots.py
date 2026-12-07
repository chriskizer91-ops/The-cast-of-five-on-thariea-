# shots.py: takes every picture in ../screenshots from the built page (../io-brim.html), then make-sheet.py joins them.
#   python3 -I shots.py            all pictures        python3 -I shots.py stills | ui | moves      one group
# The browser here has no graphics card: it draws about one frame a second, so each picture waits for fresh frames.
import sys, os, json
from playwright.sync_api import sync_playwright
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'screenshots')
PAGE = 'file://' + os.path.abspath(os.path.join(HERE, '..', 'io-brim.html')) + '?test'
want = sys.argv[1:] or ['stills', 'ui', 'moves']
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
def wait(pg, n=3):
    f = pg.evaluate('VIEW.frames'); pg.wait_for_function(f'VIEW.frames >= {f + n}')
def save(pg, name):
    tmp = os.path.join(OUT, name + '.png'); pg.screenshot(path=tmp); Image.open(tmp).convert('RGB').save(os.path.join(OUT, name + '.jpg'), quality=90); os.remove(tmp); print('saved', name, flush=True)
def page(b, w, h):
    pg = b.new_page(viewport={'width': w, 'height': h}); pg.set_default_timeout(600000); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)[:300])); pg.on('console', lambda m: pg.errs.append(m.text[:300]) if m.type == 'error' else None)
    pg.goto(PAGE); pg.wait_for_function('window.VIEW && VIEW.frames > 2'); wait(pg, 3); return pg

FULL = dict(yaw=0, pitch=0.03, dist=3.7); CLOSE = dict(yaw=0, pitch=0.0, dist=1.25); LOW = dict(yaw=0.15, pitch=-0.13, dist=1.0, lift=-0.02)
STILLS = [  # name, window, settings
    ('01-before-front-full', (600, 900), dict(brim=0, shadow=0, **FULL)), ('02-after-front-full', (600, 900), dict(brim=1, shadow=1, **FULL)),
    ('03-before-front-close', (800, 800), dict(brim=0, shadow=0, **CLOSE)), ('04-after-front-close', (800, 800), dict(brim=1, shadow=1, **CLOSE)),
    ('05-shadow-none', (800, 800), dict(brim=1, shadow=0, **LOW)), ('06-shadow-half', (800, 800), dict(brim=1, shadow=0.5, **LOW)), ('07-shadow-deep', (800, 800), dict(brim=1, shadow=1, **LOW)),
    ('08-brim-today', (800, 800), dict(brim=0, shadow=1, yaw=0.6, pitch=0.10, dist=1.45, lift=0)), ('09-brim-half', (800, 800), dict(brim=0.5, shadow=1, yaw=0.6, pitch=0.10, dist=1.45)), ('10-brim-wide', (800, 800), dict(brim=1, shadow=1, yaw=0.6, pitch=0.10, dist=1.45)),
    ('11-three-quarter', (800, 800), dict(brim=1, shadow=1, yaw=0.8, pitch=0.08, dist=2.0)), ('12-side', (800, 800), dict(brim=1, shadow=1, yaw=1.5708, pitch=0.05, dist=2.0)), ('13-back', (800, 800), dict(brim=1, shadow=1, yaw=3.1416, pitch=0.08, dist=2.0)),
    ('14-from-above', (800, 800), dict(brim=1, shadow=1, yaw=0.35, pitch=0.55, dist=2.6)), ('15-crown-tip', (800, 800), dict(brim=1, shadow=1, yaw=-2.3, pitch=0.25, dist=1.15)),
    ('16-under-the-brim', (800, 800), dict(brim=1, shadow=1, yaw=-0.9, pitch=-0.3, dist=1.15)),
]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
    if 'stills' in want:
        size, pg = None, None
        for name, wh, o in STILLS:
            if wh != size:
                if pg: pg.close()
                pg = page(b, *wh); size = wh; pg.evaluate('VIEW.io.setBlink(false); VIEW.set({ hold: true, ui: false })')
            pg.evaluate('(o) => VIEW.set(o)', o); wait(pg); save(pg, name)
            print('  ', json.dumps(pg.evaluate('VIEW.brim.numbers()')), flush=True)
        print('errors:', pg.errs[:5]); pg.close()
    if 'ui' in want:        # the page as it is used: the two buttons, in a phone window and a laptop window
        for tag, wh in [('phone', (412, 915)), ('laptop', (1280, 720))]:
            pg = page(b, *wh); wait(pg, 3); save(pg, f'20-{tag}-world')
            pg.click('#bTalk'); wait(pg, 18); save(pg, f'21-{tag}-talk-a'); wait(pg, 2); save(pg, f'22-{tag}-talk-b')
            if tag == 'phone':
                pg.evaluate("VIEW.io.setFeel('delighted')"); wait(pg, 3); save(pg, '23-phone-talk-delighted'); pg.evaluate("VIEW.io.setFeel(null)")
                pg.evaluate("VIEW.io.setFace(1, 'smile')"); wait(pg, 3); save(pg, '24-phone-talk-eyes-shut'); pg.evaluate("VIEW.io.setFace(null, null)")
            print(tag, 'talk move:', pg.evaluate('VIEW.io.move'), 'shadow:', pg.evaluate('VIEW.brim.shadow'), 'errors:', pg.errs[:5], flush=True); pg.close()
    if 'moves' in want:     # her own moves with the wide brim and deep shadow
        pg = page(b, 700, 700); pg.evaluate('VIEW.set({ hold: true, ui: false, brim: 1, shadow: 1, pitch: 0.05, dist: 2.0, yaw: 0.5 })')
        for name, T, yaw in [('hat', 1.2, 0.5), ('win', 2.1, 0.5), ('hit', 0.4, 0.5), ('down', 4.4, 0.2), ('curtsey', 1.5, 0.5), ('walk', 1.0, 0.5)]:
            pg.evaluate("([n, T, yaw]) => { const io = VIEW.io; io.play('idle'); io.animate(0.02); io.play(n); for (let t = 0; t < T; t += 0.02) io.animate(0.02); VIEW.set({ yaw, dist: n === 'down' ? 3.4 : 2.0 }); }", [name, T, yaw])
            wait(pg); save(pg, f'30-move-{name}')
        print('errors:', pg.errs[:5]); pg.close()
    b.close()
