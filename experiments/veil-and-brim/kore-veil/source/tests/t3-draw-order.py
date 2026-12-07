# t3: at which camera angles the veil changes its place in the drawing order (it should be once on each side of her head),
# and two pictures either side of the change. Run: python3 -I t3-draw-order.py [folder for pictures]
import time, sys
PICS = sys.argv[1] if len(sys.argv) > 1 else '/tmp'
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageStat
import os
URL = 'file://' + os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'kore-veil.html')) + '?shot=1'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 900, 'height': 1202}); pg.set_default_timeout(600000)
    pg.goto(URL); pg.wait_for_function('window.__KV && window.__KV.ready'); time.sleep(2.5)
    pg.evaluate('__KV.tick(60,1/30); __KV.veil.layers = 3; __KV.veil.sheer = 0.25; __KV.cam.go = null; 0')
    for dist in ['talk', 'fit']:
        r = pg.evaluate('''(d) => { const K = __KV; K.cam.go = null; K.cam.dist = K.cam[d]; let flips = [], was = null; for (let y = -180; y <= 180; y += 1) { K.cam.yaw = y * Math.PI / 180; K.tick(1, 1/60); if (was !== null && K.veil.front !== was) flips.push(y); was = K.veil.front; } return flips; }''', dist)
        print(dist, 'the veil changes its place in the drawing order at these angles (degrees):', r)
    # the two sides of the change, a degree apart, at close range
    for name, yaw in [('flipA', 81.0), ('flipB', 84.5)]:
        pg.evaluate('(y) => { const K = __KV; K.cam.dist = K.cam.talk; K.cam.yaw = y * Math.PI / 180; K.tick(3, 1/60); K.draw(); }', yaw); time.sleep(0.3)
        pg.locator('#stage').screenshot(path=PICS + '/%s.png' % name); print(name, yaw, 'front', pg.evaluate('__KV.veil.front'))
    # steadiness: ten frames in a row with nothing changing but time; the largest change between neighbours
    ims = []
    pg.evaluate('(() => { const K = __KV; K.cam.yaw = 0.6; K.tick(30, 1/60); })()')
    for i in range(8):
        pg.evaluate('__KV.tick(1, 1/60); __KV.draw()'); time.sleep(0.2); pg.locator('#stage').screenshot(path=PICS + '/steady%d.png' % i); ims.append(Image.open(PICS + '/steady%d.png' % i).convert('RGB'))
    for i in range(1, 8):
        d = ImageChops.difference(ims[i], ims[i - 1]); st = ImageStat.Stat(d); print('frame', i, 'mean change', round(sum(st.mean) / 3, 3), 'largest', max(x[1] for x in d.getextrema()))
    b.close()
