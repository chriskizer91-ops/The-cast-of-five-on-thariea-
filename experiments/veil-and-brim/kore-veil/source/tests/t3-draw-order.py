# t3: at which camera angles the veil's parts change their place in the drawing order, and pictures either side of each change.
# Round 2: the veil is drawn as three parts (front panel, left side, right side). Going once round her there should be six
# changes: each side part once (about 25 degrees round to the other side of her face) and everything twice (about 100 degrees
# round, behind her ears), and so on the other side.
# Run: python3 -I t3-draw-order.py [folder for pictures]
import os, sys, time
from playwright.sync_api import sync_playwright
from PIL import Image
URL = 'file://' + os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'kore-veil.html')) + '?shot=1'
PICS = sys.argv[1] if len(sys.argv) > 1 else '/tmp'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 900, 'height': 1202}); pg.set_default_timeout(600000)
    pg.goto(URL); pg.wait_for_function('window.__KV && window.__KV.ready'); time.sleep(2.5)
    pg.evaluate('__KV.tick(60,1/30); __KV.veil.layers = 2; __KV.veil.sheer = 0.15; __KV.cam.go = null; 0')
    for dist in ['talk', 'fit']:
        r = pg.evaluate('''(d) => { const K = __KV; K.cam.go = null; K.cam.dist = K.cam[d]; let flips = [], was = null; for (let y = -180; y <= 180; y += 1) { K.cam.yaw = y * Math.PI / 180; K.tick(1, 1/60); const s = K.veil.orderState; if (was !== null && s !== was) flips.push([y, s]); was = s; } return flips; }''', dist)
        print(dist, 'changes of drawing order, going round from behind her right to behind her left [angle, state after]:', r)
    for name, yaw in [('orderA-22', 22), ('orderA-30', 30), ('orderB-96', 96), ('orderB-106', 106), ('orderC--22', -22), ('orderC--30', -30)]:
        pg.evaluate('(y) => { const K = __KV; K.cam.dist = K.cam.talk; K.cam.yaw = (y > 0 ? y - 20 : y + 20) * Math.PI / 180; K.tick(2, 1/60); K.cam.yaw = y * Math.PI / 180; K.tick(3, 1/60); K.draw(); }', yaw); time.sleep(0.3)
        pg.locator('#stage').screenshot(path=PICS + '/%s.png' % name); print(name, pg.evaluate('__KV.veil.orderState'))
    b.close()
