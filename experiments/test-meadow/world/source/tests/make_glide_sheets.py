"""make_glide_sheets.py: makes world/glide-sheet.jpg and world/veil-sheet.jpg (1080 wide, for a phone) from the pictures in
screenshots/glide and screenshots/veil and the numbers in tests/veil-results.json.   python3 -I make_glide_sheets.py"""
import os, json
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); WORLD = os.path.abspath(os.path.join(HERE, '..', '..'))
G = os.path.join(WORLD, 'screenshots', 'glide'); V = os.path.join(WORLD, 'screenshots', 'veil')
F = lambda s, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
BG, INK, DIM, GOLD = (24, 22, 34), (236, 232, 244), (170, 164, 190), (232, 196, 110)

class Sheet:
    def __init__(self): self.parts = []
    def text(self, s, size=26, bold=False, col=INK, pad=10):
        f = F(size, bold); lines = []
        for para in s.split('\n'):
            cur = ''
            for w in para.split(' '):
                t = (cur + ' ' + w).strip()
                if f.getlength(t) > 1040 and cur: lines.append(cur); cur = w
                else: cur = t
            lines.append(cur)
        h = len(lines) * int(size * 1.32) + pad * 2; im = Image.new('RGB', (1080, h), BG); d = ImageDraw.Draw(im)
        for i, l in enumerate(lines): d.text((20, pad + i * int(size * 1.32)), l, font=f, fill=col)
        self.parts.append(im)
    def row(self, ims, labels=None, h=None):
        w = 1080 // len(ims); h = h or w; im = Image.new('RGB', (1080, h + (34 if labels else 0)), BG); d = ImageDraw.Draw(im)
        for i, x in enumerate(ims):
            x = x.resize((w - 4, h - 4), Image.LANCZOS); im.paste(x, (i * w + 2, 2))
            if labels: d.text((i * w + 8, h + 4), labels[i], font=F(20, True), fill=GOLD if labels[i].lower().startswith('new') else DIM)
        self.parts.append(im)
    def save(self, path):
        H = sum(p.size[1] for p in self.parts); out = Image.new('RGB', (1080, H), BG); y = 0
        for p in self.parts: out.paste(p, (0, y)); y += p.size[1]
        out.save(path, quality=86); print(path, out.size, round(os.path.getsize(path) / 1e6, 2), 'MB'); assert H <= 7900, H

def sq(path, box=None):
    im = Image.open(path); return im.crop(box) if box else im

def glide():
    S = Sheet()
    S.text('The witches\' new flying posture', 40, True, GOLD, 14)
    S.text('Chris, Dec 7: "the way the witches glide can we make that look cooler like get like make them in a more like organic flying posture?"  The test meadow, Altars of Thariea. Outfits unchanged; only the pose and the way cloth and hair trail.', 24, col=DIM)
    S.text('Chris\'s picture (the target posture)', 28, True)
    S.row([Image.open(os.path.join(WORLD, 'reference', 'glide-reference-from-chris.jpg'))], h=540)
    for who, name in (('io', 'Io'), ('kore', 'Kore')):
        S.text(f'{name}: old hover (left) and new flying pose (right)', 30, True, GOLD, 14)
        S.text('Same moment of the same glide (after a Moonleap, jump held, 14 m a second). Camera moved closer than the game\'s, and the flight sparkles hidden, so the pose can be judged.' + (' Old: Kore had no air pose at all; she stood in the air.' if who == 'kore' else ' Old: she sat cross-legged in the air.'), 22, col=DIM)
        for v, lab in (('behind', 'from behind (the game\'s side)'), ('side', 'from the side'), ('front34', 'from three-quarters front')):
            S.row([sq(os.path.join(G, f'{who}-old-{v}.jpg')), sq(os.path.join(G, f'{who}-new-{v}.jpg'))], ['Old, ' + lab, 'New, ' + lab])
    S.text('Both witches gliding together', 30, True, GOLD, 14)
    S.text('The follower flies in the same pose, about 7 m behind. Camera off to the side, closer than the game\'s.', 22, col=DIM)
    S.row([sq(os.path.join(G, 'together-close.jpg'), (130, 150, 990, 580))], h=540)
    S.text('Banking into a turn', 30, True, GOLD, 14)
    S.text('Io turning right at 1.3 radians a second: she rolls 16 degrees into the turn here (30 at most). Camera closer than the game\'s.', 22, col=DIM)
    S.row([sq(os.path.join(G, 'bank-close.jpg'), (300, 130, 980, 640))], h=810)
    S.text('Going up, and the game\'s own camera', 30, True, GOLD, 14)
    S.text('Left: going up (after a Moonleap) she stays upright in a lighter pose; the flying pose comes in as she tops out. Right: the same glide as the game shows it (its own camera and its own sparkles; the follower is the near one).', 22, col=DIM)
    S.row([sq(os.path.join(G, 'rise-both.jpg'), (560, 0, 920, 360)), sq(os.path.join(G, 'together-game-camera.jpg'), (280, 0, 1000, 720))], ['New: going up', 'New: the game\'s camera'])
    S.text('At phone size (915 x 412, held sideways, Phone setting)', 30, True, GOLD, 14)
    S.row([Image.open(os.path.join(G, 'phone-new.jpg'))], h=486)
    S.text('The numbers', 30, True, GOLD, 14)
    S.text('Forward tip: 38 degrees floating down with no speed, 60 at running speed and faster, up to 77 dashing and diving. Bank: up to 30 degrees.\n'
           'Blend: into the flying pose about 0.6 s, out about 0.45 s; landing about 0.3 s. Bob: 3.5 cm up and down, once every 5 s.\n'
           'Page: 9,098,779 bytes before, 9,113,050 after (14 KB more: code only). Triangles: unchanged (2,498,432 drawn in the same view, old and new). No page errors.\n'
           'Old look for comparison: add ?glide=old to the page address.\n'
           'Not checked here: motion and real frame rates (this machine has no graphics card: about 1 frame a second). Only still pictures were judged.', 22)
    S.save(os.path.join(WORLD, 'glide-sheet.jpg'))

def veil():
    R = json.load(open(os.path.join(HERE, 'veil-results.json'))); S = Sheet(); pc = lambda x: f'{round(x * 100)}%'
    S.text('Kore\'s face veil: it stays over her face now', 38, True, GOLD, 14)
    S.text('Chris, Dec 7, after playing at 10 to 12 frames a second: "Also Kores veil is flopping so much when she moves that her face ends up showing."  Old veil on the left, fixed veil on the right, at the same moment of the same movement.', 24, col=DIM)
    S.text('The worst moments, at slow frames', 30, True, GOLD, 12)
    S.text('Each row: old from the front, old three-quarters, new from the front, new three-quarters. Kore alone on a plain backdrop, moved by the game\'s own rules, one step every 1/10 s (the dash at 1/20 s). The number is how much of her face the veil covers at that moment.', 22, col=DIM)
    for tag, name in (('mid-dash', 'Mid-dash'), ('sharp-turn', 'Sharp turn (running, then straight back)'), ('landing', 'Landing from a jump'), ('sudden-stop', 'Sudden stop from a run'), ('strike', 'Her strike (Gilded Rebuke)'), ('spin', 'Her spin (twirl)')):
        o, n = R['pictures_old'][tag], R['pictures_new'][tag]
        S.text(f'{name}.  Old: {pc(o["front"])} covered from the front, {pc(o["side"])} from the side.  New: {pc(n["front"])} and {pc(n["side"])}.', 22, True, pad=6)
        S.row([Image.open(os.path.join(V, f'{tag}-{m}-{v}.jpg')) for m, v in (('old', 'front'), ('old', '34'), ('new', 'front'), ('new', '34'))], ['Old', 'Old', 'New', 'New'])
    S.text('In the real meadow page (slow frames)', 30, True, GOLD, 12)
    S.text('Kore runs, then turns straight back; then a jump and its landing. The page as it is, camera moved close to her face.', 22, col=DIM)
    S.row([Image.open(os.path.join(G, 'veil-in-page-turn-old.jpg')), Image.open(os.path.join(G, 'veil-in-page-turn-new.jpg'))], ['Old, the turn', 'New, the turn'])
    S.row([Image.open(os.path.join(G, 'veil-in-page-landing-old.jpg')), Image.open(os.path.join(G, 'veil-in-page-landing-new.jpg'))], ['Old, just after landing', 'New, just after landing'])
    S.text('The least her face was ever covered, in each whole movement', 30, True, GOLD, 12)
    S.text('Old -> new, at fast frames (60 a second), slow (20) and very slow (10). 100% means her face never showed.', 22, col=DIM)
    names = ['run-stop', 'sharp-turn', 'dash', 'jump-land', 'long-fall', 'spin (her twirl)', 'strike (Gilded Rebuke)', 'dance', 'glide (new pose)']
    im = Image.new('RGB', (1080, 44 + len(names) * 40 + 10), BG); d = ImageDraw.Draw(im)
    for j, h in enumerate(['movement', '60 a second', '20 a second', '10 a second']): d.text((20 + (0 if j == 0 else 330 + (j - 1) * 245), 6), h, font=F(22, True), fill=GOLD)
    for i, nme in enumerate(names):
        y = 44 + i * 40; d.text((20, y), {'run-stop': 'run, then stop', 'jump-land': 'jump and landing', 'long-fall': 'a long fall (14 m)', 'dash': 'dash, then stop', 'sharp-turn': 'sharp turns', 'glide (new pose)': 'gliding (new pose)'}.get(nme, nme), font=F(22), fill=INK)
        for j, fps in enumerate((60, 20, 10)):
            o, n = R['old'][f'{nme}@{fps}'], R['new'][f'{nme}@{fps}']
            d.text((350 + j * 245, y), f'{pc(min(o["frontMin"], o["sideMin"]))}  ->  {pc(min(n["frontMin"], n["sideMin"]))}', font=F(22, True), fill=INK)
    S.parts.append(im)
    S.text('How: the veil now rides with her head (it feels a tenth of her movement, not all of it), and no point of it may stray more than 1 to 3 cm from its place on her face. The hem hangs 4.5 cm below her chin, so it cannot lift clear. It still sways: the hem moves 1 to 2.6 cm (it used to fly up to 24 cm).\n'
           'Honest notes: in none of these tests did the fixed veil uncover her. It is calmer than before, so it reads a little stiffer. The old veil at 10 steps a second sometimes looked fine only because it was laid afresh after every long step. Real frame rates and real motion could not be watched here (no graphics card): these are stills and measurements.', 22)
    S.save(os.path.join(WORLD, 'veil-sheet.jpg'))

glide(); veil()
