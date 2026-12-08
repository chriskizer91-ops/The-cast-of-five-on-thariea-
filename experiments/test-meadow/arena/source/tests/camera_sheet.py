# camera_sheet.py: camera-sheet.jpg from screenshots/camera/, 1080 wide, at most 7,900 tall, labelled in plain words.
#   python3 -I camera_sheet.py <arena folder>
import os, sys
from PIL import Image, ImageDraw, ImageFont
A = os.path.abspath(sys.argv[1]); S = os.path.join(A, 'screenshots', 'camera')
F = lambda n, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), n)
W, P = 1080, 16
H1, H2, LB, SM = F(38, True), F(27, True), F(21), F(17)
have = lambda n: os.path.exists(os.path.join(S, n + '.jpg'))
# (section title, note lines, pictures a row, [(file, label)])
SECTIONS = [
  ('1. Curtain Call on the phone: before and after', ['The same moment in both: 11.5 s into the move, the black moon at its biggest.'], 2, [
    ('old-curtain-at', 'BEFORE (?camera=old): the camera is inside the effect; the circle cannot be seen'), ('new-curtain-at', 'AFTER: the whole black moon and the circles on the ground, with room round them')]),
  ('2. Every move on the phone, at its biggest', ['Upright phone, 412 x 892, full-detail witches. Each is the wide shot when the effect is largest.'], 6, [
    ('phone-io-attack', 'Io: Harvest Crescent'), ('phone-io-flame', 'Io: Flame Bolt'), ('phone-io-crescent', 'Io: Crescent Blades'), ('phone-io-briars', 'Io: Nightbloom Briars'), ('phone-io-mend', 'Io: Lunar Mend'), ('phone-io-waxing', 'Io: Waxing Light'),
    ('phone-io-moonsteel', 'Io: Moonsteel'), ('phone-io-harvest', 'Io: Harvest Moon'), ('phone-io-thorn', 'Io: Thornwake'), ('phone-io-salve', 'Io: Silverleaf Salve'), ('phone-io-garden', 'Io: Moonflower Garden'), ('phone-io-revive', 'Io: Rootbound Return'),
    ('phone-io-cradle', 'Io: Bramble Cradle'), ('phone-io-defend-look', 'Io: Defend (seen in the look)'), ('phone-io-guardian', 'Io: Elderwood Guardian'), ('phone-io-lunara', 'Io: Lunara arrives'), ('phone-summon-strike-lunara', 'Lunara strikes'), ('phone-io-envoi', 'Io: Envoi arrives'),
    ('phone-summon-strike-envoi', 'Envoi strikes'), ('phone-io-trance-io', 'Io: her trance begins'), ('phone-io-moonlight', 'Io: Moonlight'), ('phone-jester-rebuke', 'Kore: Gilded Rebuke'), ('phone-jester-jab', 'Kore: Attack Taunt'), ('phone-jester-hheal', 'Kore: Heal Taunt'),
    ('phone-jester-seal', 'Kore: Sealed Fate'), ('phone-jester-curtain', 'Kore: Curtain Call'), ('phone-jester-trance-jester', 'Kore: the Doom Dance begins'), ('phone-heavyOne-charge', 'Rotwarden: lifts the root'), ('phone-heavyOne-bigBlow', 'Rotwarden: the root falls (Envoi wards it)'), ('phone-heavyOne-swipe', 'Rotwarden: swipe'),
    ('phone-swarmling-nip', 'Glowcap: nip'), ('phone-swarmling1-dart', 'Glowcap: dart'), ('phone-wraith-sweep', 'Wraith: sweep'), ('phone-wraith-bolts', 'Wraith: bolts'), ('phone-io-flee-look', 'Flee (she turns and runs)'), ('phone-win-pose', 'The win pose')]),
  ('3. The wide laptop shape (1280 x 720)', [], 3, [
    ('laptop-jester-curtain', 'Kore: Curtain Call'), ('laptop-io-lunara', 'Io: Lunara arrives'), ('laptop-io-envoi', 'Io: Envoi arrives'), ('laptop-io-guardian', 'Io: the Elderwood Guardian'),
    ('laptop-io-moonlight', 'Io: Moonlight (her trance move)'), ('laptop-jester-trance-jester', 'Kore: the Doom Dance begins'), ('laptop-jester-jab', 'Kore: Attack Taunt'), ('laptop-io-crescent', 'Io: Crescent Blades'), ('laptop-jester-rebuke', 'Kore: Gilded Rebuke')]),
  ('4. The short look at the caster (0.8 s), then the wide shot', ['From the foes’ side, a little below eye height, so the face shows under the hat and through the veil.'], 4, [
    ('phone-io-briars-look', 'Io, as she casts'), ('phone-jester-curtain-look', 'Kore, as she casts'), ('phone-io-lunara-look', 'Io calls Lunara, facing the foes'), ('phone-jester-rebuke-look', 'Kore: Gilded Rebuke')]),
  ('', [], 2, [('laptop-io-lunara-look', 'Laptop: Io calls Lunara'), ('laptop-jester-curtain-look', 'Laptop: Kore, as she casts Curtain Call')]),
  ('5. The witches facing the foes while they wait', [], 4, [
    ('opening-phone', 'The fight opens'), ('waiting-1-phone', 'Choosing a move'), ('waiting-2-one-foe-left-phone', 'One Glowcap left: both turn to it'), ('phone-end-card', 'The end card')]),
  ('', [], 2, [('waiting-1-laptop', 'Laptop, AFTER: the menu clear of their feet'), ('waiting-1-laptop-old', 'Laptop, BEFORE (?camera=old): the menu covers Kore’s feet')]),
  ('6. Kore’s veil, fixed: her face at the liveliest moment of each move', ['Clock stepped 0.1 s a frame (10 frames a second). Camera held 1.1 m in front of her head (test only). Veil at the half see-through fight setting.'], 5, [
    ('veil2-taunt_attack-a', 'Attack Taunt'), ('veil2-g_rebuke-a', 'Gilded Rebuke (her head turns to the foe)'), ('veil2-dance-a', 'Her trance dance'), ('veil3-g_curtain-a', 'Curtain Call'), ('veil2-hit-a', 'Being hit')]),
]
NOTES = [l.rstrip('\n') for l in open(os.path.join(A, 'screenshots', 'camera', 'sheet-notes.txt'))] if os.path.exists(os.path.join(A, 'screenshots', 'camera', 'sheet-notes.txt')) else []
def build(img, k):
    d = ImageDraw.Draw(img) if img else None; y = P
    def text(s, font, fill, x=P, dy=0):
        nonlocal y
        if d: d.text((x, y), s, font=font, fill=fill)
        y += dy
    text('The arena: the camera pass', H1, (255, 230, 168), dy=52)
    for line in NOTES: text(line, LB, (216, 212, 244), dy=29)
    y += 8
    for title, notes, per, pics in SECTIONS:
        pics = [(n, l) for n, l in pics if have(n)]
        if not pics: continue
        if title: text(title, H2, (255, 230, 168), dy=38)
        for line in notes: text(line, SM, (190, 186, 226), dy=24)
        for i in range(0, len(pics), per):
            row = pics[i:i + per]; ims = [Image.open(os.path.join(S, n + '.jpg')) for n, _ in row]
            cw = (W - P * (per + 1)) // per; x = P; rh = 0
            for im, (n, lab) in zip(ims, row):
                w = cw; h = int(im.height * w / im.width)
                if per <= 3 and h > 700 * k: h = int(700 * k); w = int(im.width * h / im.height)
                h = int(h * (k if per > 3 else 1)); w = int(im.width * h / im.height) if per > 3 else w
                if d:
                    img.paste(im.resize((w, h), Image.LANCZOS), (x, y))
                    words = lab.split(' '); lines = ['']
                    for wd in words:
                        if d.textlength((lines[-1] + ' ' + wd).strip(), font=SM) > cw - 4: lines.append(wd)
                        else: lines[-1] = (lines[-1] + ' ' + wd).strip()
                    for j, ln in enumerate(lines[:2]): d.text((x, y + h + 4 + j * 20), ln, font=SM, fill=(207, 200, 238))
                x += cw + P; rh = max(rh, h)
            y += rh + 50
        y += 6
    return y
k = 1.0
while True:
    H = build(None, k)
    if H <= 7900 or k < 0.5: break
    k -= 0.03
img = Image.new('RGB', (W, H), (13, 10, 20)); build(img, k)
if H > 7900: img = img.crop((0, 0, W, 7900))
img.save(os.path.join(A, 'camera-sheet.jpg'), quality=80); print(img.size, 'scale', round(k, 2), os.path.getsize(os.path.join(A, 'camera-sheet.jpg')))
