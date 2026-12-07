# shots.py: takes the pictures in ../screenshots from ../kore-veil.html, then builds ../kore-veil-sheet.jpg.
# (Round 1's pictures are kept in ../screenshots/round1; the sheet sets them beside round 2's.)
#   python3 -I shots.py [scratch folder for the raw PNGs]
# Headless Chrome with software drawing (this workspace has no graphics card), so each picture takes a few seconds.
# The page is opened with ?shot=1: it then draws only when this script tells it to, so every picture is a settled frame.
import os, sys, time
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = 'file://' + os.path.normpath(os.path.join(HERE, '..', 'kore-veil.html')) + '?shot=1'
OUT = os.path.normpath(os.path.join(HERE, '..', 'screenshots'))
RAW = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/work/kore/final'
os.makedirs(OUT, exist_ok=True); os.makedirs(RAW, exist_ok=True)
TRIS_PER_LAYER = 14256      # round 2's sheet (round 1's was 9,504); printed by the page as veil.trianglesPerLayer
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']

SET = '''(o) => { const K = __KV, V = K.veil, J = K.J;
  if (o.mode) K.setMode(o.mode, true);
  if (o.stop && J.stop) J.stop();
  if (o.walk != null) K.walking = !!o.walk;
  if (o.sheer != null) V.sheer = o.sheer; if (o.layers) V.layers = o.layers; if (o.on != null) V.on = o.on;
  K.tick(2, 1 / 30); K.cam.go = null;
  if (o.yaw != null) K.cam.yaw = o.yaw * Math.PI / 180; if (o.yaw != null || o.pitch != null) K.cam.pitch = (o.pitch != null ? o.pitch : 2.9) * Math.PI / 180;
  if (o.dist != null) K.cam.dist = typeof o.dist === 'number' ? o.dist : o.dist === 'talk' ? K.cam.talk : o.dist === 'bust' ? K.cam.talk * 1.45 : K.cam.fit;
  K.show(); K.tick(o.settle || 24, 1 / 30);
  // wait for a frame that suits the picture: eyes open, and (when asked) her mouth open or smiling
  const want = o.mouth == null ? null : o.mouth, P = () => (J.busy ? J.debug.cur : J.debug.base); let n = 0;
  while (n++ < 400 && (P().eyes > 0.05 || (want != null && Math.round(P().mouth) !== want))) K.tick(1, 1 / 30);
  K.note(); K.draw(); return { tris: J.triangles + V.triangles, drawn: K.info().triangles, front: V.front }; }'''

def session(vw, vh, jobs, whole=False):
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
        pg = b.new_page(viewport={'width': vw, 'height': vh}); pg.set_default_timeout(600000)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
        pg.goto(PAGE); pg.wait_for_function('window.__KV && window.__KV.ready'); time.sleep(2.5)     # her painted pictures decode
        pg.evaluate('__KV.tick(60, 1/30)')
        for name, o in jobs:
            r = pg.evaluate(SET, o); time.sleep(0.3)
            path = os.path.join(RAW, name + '.png')
            (pg if whole else pg.locator('#stage')).screenshot(path=path)
            Image.open(path).convert('RGB').save(os.path.join(OUT, name + '.jpg'), quality=88)
            print('%-22s triangles %7d  drawn in the frame %7d  %s' % (name, r['tris'], r['drawn'], 'veil drawn last' if r['front'] else 'veil drawn first'), flush=True)
        print('page errors:', errs); b.close()

def sheet():
    # one tall picture for a phone: 1080 wide, large labels. Round 2 leads with what changed since round 1.
    W, PAD, BG, INK, SUB = 1080, 18, (27, 20, 38), (241, 226, 192), (205, 187, 150)
    F = lambda px, bold=True: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if bold else ''), px)
    shot = lambda n: Image.open(os.path.join(OUT, n + '.jpg')).convert('RGB')
    rows = [
        ('The drape: round 1, round 2', 'Closed, straight on. Round 2 comes out from under the cap in gathers and soft folds.',
         [('round1/close-world', 'Round 1', None), ('close-world', 'Round 2', None)]),
        ('The side slit: her left side', 'Round 1 left a strip of cheek showing. Round 2 goes round to her ear, under the side cloth.',
         [('round1/side', 'Round 1', None), ('side', 'Round 2', None)]),
        ('The side slit: her right side', 'The same from the other side.',
         [('round1/side-other', 'Round 1', None), ('side-other', 'Round 2', None)]),
        ('The two buttons, up close', 'World: her face barely shows. Talk: half see-through, the cloth still reads as cloth.',
         [('close-world', 'World', None), ('close-talk', 'Talk, mid-word', None)]),
        ('All of her: today, and with the veil', 'From the front. Left: as she is in Coven today. Right: with the veil, closed.',
         [('front-before', 'Today', (150, 30, 750, 1070)), ('front-after', 'With the veil', (150, 30, 750, 1070))]),
        ('One, two or three layers', 'Each set a little under half open. More layers: each sheet is thinner, the hems stack like tiers.',
         [('layers-1', '1 layer', None), ('layers-2', '2 layers', None), ('layers-3', '3 layers', None)]),
        ('Turned: three-quarter, behind the ear, back', 'Closed, one layer. From behind the veil does not show at all.',
         [('three-quarter', 'Three-quarter', None), ('back-three-quarter', 'Behind the ear', None), ('back', 'Back', None)]),
        ('Walking, and the page on a phone', 'Left: walking on the spot, the veil closed. Right: the page with its controls.',
         [('walk-three-quarter', 'Walking', None), ('phone-world', 'World', None), ('phone-talk', 'Talk', None)]),
    ]
    blocks = []; y = 150
    for title, sub, cells in rows:
        n = len(cells); cw = (W - PAD * (n + 1)) // n; ims = []
        for name, label, crop in cells:
            im = shot(name); im = im.crop(crop) if crop else im; ims.append((im.resize((cw, round(im.height * cw / im.width)), Image.LANCZOS), label))
        h = max(i.height for i, _ in ims); blocks.append((y, title, sub, ims, cw, h)); y += 100 + h + 56 + 26
    foot = ['Triangles (her own count): 584,458 today. Each veil layer adds %s (%.1f%%).' % (format(TRIS_PER_LAYER, ','), TRIS_PER_LAYER / 5844.58), 'The page is one file, 2.5 MB. Pictures taken in Claude\'s workspace, Dec 6, 2026.']
    S = Image.new('RGB', (W, y + 110), BG); d = ImageDraw.Draw(S)
    d.text((PAD, 22), "Kore's veil, round 2", font=F(54), fill=INK); d.text((PAD, 92), 'Experiment: a see-through veil over the detailed Kore\'s face', font=F(26, False), fill=SUB)
    for y0, title, sub, ims, cw, h in blocks:
        d.text((PAD, y0), title, font=F(36), fill=(233, 196, 106))
        words, line, yy, lines = sub.split(), '', y0 + 48, []
        for w in words:
            if d.textlength(line + ' ' + w, font=F(22, False)) > W - 2 * PAD and line: lines.append(line); line = w
            else: line = (line + ' ' + w).strip()
        lines.append(line)
        for i, ln in enumerate(lines[:2]): d.text((PAD, yy + i * 26), ln, font=F(22, False), fill=SUB)
        for i, (im, label) in enumerate(ims):
            x = PAD + i * (cw + PAD); S.paste(im, (x, y0 + 100 + (h - im.height) // 2)); d.text((x + 4, y0 + 100 + h + 10), label, font=F(28), fill=INK)
    for i, ln in enumerate(foot): d.text((PAD, y + 14 + i * 34), ln, font=F(23, False), fill=SUB)
    path = os.path.normpath(os.path.join(HERE, '..', 'kore-veil-sheet.jpg')); S.save(path, quality=86); print('sheet', S.size, round(os.path.getsize(path) / 1e6, 2), 'MB')

if __name__ == '__main__':
    only = sys.argv[2].split(',') if len(sys.argv) > 2 else ['model', 'walk', 'phone', 'laptop', 'sheet']
    # she walks on the spot (Coven's own walk), the veil closed
    if 'walk' in only: session(900, 1202, [
        ('walk-three-quarter', dict(mode='world', on=True, layers=1, walk=True, dist='bust', yaw=38, settle=75)),
        ('walk-front', dict(walk=True, dist='fit', yaw=0, settle=20)),
        ('walk-side', dict(walk=True, dist='talk', yaw=90, settle=14)),
    ])
    # the model alone (the page's stage, without the controls): 900 x 1080
    if 'model' in only: session(900, 1202, [
        ('front-before', dict(mode='world', on=False)),
        ('front-after', dict(mode='world', on=True, layers=1)),
        ('close-before', dict(on=False, dist='talk', yaw=0)),
        ('close-world', dict(on=True, sheer=0, layers=1, dist='talk', yaw=0)),
        ('close-half', dict(on=True, sheer=0.5, layers=1, dist='talk', yaw=0)),
        ('close-open', dict(on=True, sheer=1, layers=1, dist='talk', yaw=0)),
        ('from-below', dict(on=True, sheer=0, layers=1, dist='talk', yaw=25, pitch=-22)),
        ('layers-1', dict(on=True, sheer=0.45, layers=1, dist='talk', yaw=28)),
        ('layers-2', dict(on=True, sheer=0.45, layers=2, dist='talk', yaw=28)),
        ('layers-3', dict(on=True, sheer=0.45, layers=3, dist='talk', yaw=28)),
        ('layers-3-closed', dict(on=True, sheer=0, layers=3, dist='talk', yaw=28)),
        ('three-quarter', dict(on=True, sheer=0, layers=1, dist='bust', yaw=42)),
        ('side', dict(on=True, sheer=0, layers=1, dist='talk', yaw=90)),
        ('side-other', dict(on=True, sheer=0, layers=1, dist='talk', yaw=-90)),
        ('back', dict(on=True, sheer=0, layers=1, dist='bust', yaw=180)),
        ('back-three-quarter', dict(on=True, sheer=0, layers=1, dist='bust', yaw=135)),
        ('side-3-layers', dict(on=True, sheer=0.3, layers=3, dist='talk', yaw=80)),
        ('close-talk', dict(mode='talk', layers=1, mouth=1, settle=40)),
        ('close-talk-smile', dict(layers=1, mouth=2, settle=10)),
        ('close-talk-3-layers', dict(layers=3, mouth=1, settle=10)),
    ])
    # the whole page as a phone shows it (412 x 915, a Pixel 7a's size in CSS pixels)
    if 'phone' in only: session(412, 915, [('phone-world', dict(mode='world', on=True, layers=1, settle=40)), ('phone-talk', dict(mode='talk', mouth=1, settle=45))], whole=True)
    # and as a laptop shows it
    if 'laptop' in only: session(1366, 700, [('laptop-talk', dict(mode='talk', mouth=2, settle=45))], whole=True)
    if 'sheet' in only: sheet()
