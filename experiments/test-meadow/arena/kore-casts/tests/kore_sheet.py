#!/usr/bin/env python3
"""kore_sheet.py <pictures folder> <compare.json> <out.jpg> [screenshots folder]: Experiment (Kore faces her target, Dec 8, 2026).
The tall sheet for a phone (1080 px wide): each of Kore's five casts and her trance, the old side-on casting beside the new
at the same moment, from straight above and from the fight's own camera; the look at the caster; the veil close up.
Every picture on the sheet is also saved on its own in the screenshots folder."""
import sys, os, json
from PIL import Image, ImageDraw, ImageFont
SRC, CMP, OUT = sys.argv[1], sys.argv[2], sys.argv[3]; SHOTS = sys.argv[4] if len(sys.argv) > 4 else None
F = lambda n, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), n)
W = 1080; PAD = 14; CW = (W - 3 * PAD) // 2      # two pictures across
BG, INK, DIM, GOLD, RED, GREEN = (20, 16, 30), (240, 236, 255), (176, 170, 208), (255, 230, 168), (255, 150, 140), (150, 230, 170)
cmp = {r['action'] + ':' + r['run']: r for r in json.load(open(CMP))}
def logs(tag):
    p = os.path.join(SRC, 'log-%s.jsonl' % tag); return [json.loads(l) for l in open(p)] if os.path.exists(p) else []
def load(name): return Image.open(os.path.join(SRC, name + '.jpg')).convert('RGB')
def save(im, name):
    if SHOTS: os.makedirs(SHOTS, exist_ok=True); im.save(os.path.join(SHOTS, name + '.jpg'), quality=90)
def crop_to(im, cx, cy, w, h):
    x0 = int(min(max(cx - w / 2, 0), im.width - w)); y0 = int(min(max(cy - h / 2, 0), im.height - h)); return im.crop((x0, y0, x0 + w, y0 + h))
def fit(im, w): return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
blocks = []          # (kind, payload)
def text(s, size=30, bold=False, color=INK, gap=8): blocks.append(('text', (s, size, bold, color, gap)))
def pair(a, b, la, lb): blocks.append(('pair', (a, b, la, lb)))
def wrap(d, s, font, width):
    out = []
    for para in s.split('\n'):
        line = ''
        for w in para.split(' '):
            t = (line + ' ' + w).strip()
            if d.textlength(t, font=font) <= width: line = t
            else: out.append(line); line = w
        out.append(line)
    return out
MOVES = [('A1', 'g_rebuke', '1_10', 'g_rebuke:A', 'Gilded Rebuke', 'her plain attack: the bell chain thrown at the foe'),
         ('A2', 'taunt_attack', '2_90', 'taunt_attack:A', 'Attack Taunt', 'the dark ball gathered over her hand, about to drop on the foe'),
         ('A3', 'taunt_heal', '3_60', 'taunt_heal:A', 'Heal Taunt', 'it heals only her, so she faces the middle of the foes'),
         ('E', 'g_seal', '3_25', 'g_seal:E', 'Sealed Fate', 'cast at a foe standing off to one side'),
         ('D', 'g_curtain', '3_85', 'g_curtain:D', 'Curtain Call', 'early in the cast, her hand out to the sealed foe'),
         ('B', 'dance', '2_40', 'dance:B', 'Her trance (the Doom Dance)', 'not a cast at a foe: she already faced the foes, and is unchanged')]
text('Kore faces the foes when she casts', 46, True, GOLD, 6)
text('Altars of Thariea, the arena test, Dec 8 2026. Left: before (side-on). Right: now. Same moment of the same move. The page: arena-kore.html (add ?kore=old to see the old way).', 25, False, DIM, 16)
for run, act, at, key, name, note in MOVES:
    r = cmp.get(key); o, n = (r['old'], r['new']) if r else ({}, {})
    text(name, 38, True, GOLD, 2); text(note, 25, False, DIM, 4)
    if r and act != 'dance': text('Chest off the foe: before %d degrees at most (%d on average)   now %d at most (%d on average)' % (o['chest']['max'], o['chest']['mean'], n['chest']['max'], n['chest']['mean']), 25, True, INK, 8)
    elif r: text('Chest off the middle of the foes: before %d degrees at most, now %d' % (o['chest']['max'], n['chest']['max']), 25, True, INK, 8)
    ims = []
    for mode in ('old', 'new'):
        tag = '%s-%s' % (mode, run); top = load('%s-%s-%s-top' % (tag, act, at))
        t = fit(crop_to(top, top.width / 2, top.height * 0.5 + 238 * 1.0 - 30, 412, 220), CW)        # (she stands 1 m below the middle of the picture from above; 238 px to the metre)
        # a small dial in the corner: which way her chest points (read from her bones at that moment), against the way to her target (up)
        rows = [l for l in logs(tag) if l.get('a') == act and l.get('sw')]; want = float(at.replace('_', '.'))
        if rows:
            sw = min(rows, key=lambda l: abs(l['at'] - want))['sw']; th = sw['chest'] - ((sw['root'] + 90) if act != 'dance' else sw['home']); th = (th + 180) % 360 - 180
            dd = ImageDraw.Draw(t); cx, cy, R = CW - 62, 64, 50; dd.ellipse((cx - R - 8, cy - R - 8, cx + R + 8, cy + R + 8), fill=(12, 10, 20), outline=(120, 116, 150), width=2)
            def arrow(ang, col, w):
                import math
                ex, ey = cx - math.sin(math.radians(ang)) * R, cy - math.cos(math.radians(ang)) * R; dd.line((cx, cy, ex, ey), fill=col, width=w)
                for da in (150, -150): dd.line((ex, ey, ex - math.sin(math.radians(ang + da)) * 16, ey - math.cos(math.radians(ang + da)) * 16), fill=col, width=w)
            arrow(0, (150, 146, 180), 4); arrow(th, RED if mode == 'old' else GREEN, 7)
            for i, (tx, ff, col) in enumerate([(('grey: to the foes' if act == 'dance' else 'grey: to her target'), F(17), (200, 196, 226)), ('colour: her chest', F(17, True), RED if mode == 'old' else GREEN)]):
                tw = dd.textlength(tx, font=ff); dd.rectangle((CW - tw - 12, cy + R + 11 + i * 22, CW - 2, cy + R + 33 + i * 22), fill=(12, 10, 20)); dd.text((CW - tw - 7, cy + R + 12 + i * 22), tx, font=ff, fill=col)
        ims.append(t)
        save(top, '%s-%s-from-above-%s' % (act, 'before' if mode == 'old' else 'now', run))
    up = 'The foes are toward the top' if act == 'dance' else 'Her target is toward the top'
    pair(ims[0], ims[1], 'BEFORE, from above (TEST view). ' + up, 'NOW, from above (TEST view). ' + up)
    ims = []
    for mode in ('old', 'new'):
        tag = '%s-%s' % (mode, run); g = load('%s-%s-%s-game' % (tag, act, at)); save(g, '%s-%s-game-camera-%s' % (act, 'before' if mode == 'old' else 'now', run))
        pl = [l for l in logs(tag) if l.get('pic') == act and l.get('screen')]
        ky = pl[0]['screen']['kore'][1] if pl else g.height * 0.55; fy = [v[1] for v in pl[0]['screen']['foes'].values()] if pl else []
        far = bool(fy) and abs(ky - min(fy)) < 150          # (a far wide shot: the witches are small, so the middle of it is shown at twice the size)
        kx = pl[0]['screen']['kore'][0] if pl else g.width / 2
        if far: ims.append(fit(crop_to(g, kx, (ky + min(fy)) / 2 + 10, 206, 170), CW))
        else: ims.append(fit(crop_to(g, g.width / 2, ((ky + min(fy + [ky])) / 2 + 45) if fy and abs(ky - min(fy)) < 330 else ky - 60, 412, 340), CW))
    pair(ims[0], ims[1], "BEFORE, the fight's own camera" + (' (the middle of the shot, enlarged 2x)' if far else ''), "NOW, the fight's own camera" + (' (enlarged 2x)' if far else ''))
    blocks.append(('gap', 18))
# the look at the caster
text('The look at whoever makes the move', 38, True, GOLD, 2)
text('The short close shot that opens each move. Before, it had to stand between where she faced and her target. Now it is taken as Io\'s is: from the foes\' side, a little below eye height, so her face shows through her veil.', 25, False, DIM, 8)
def look(tag, move):
    g = load('%s-look-%s' % (tag, move)); save(g, 'look-%s-%s' % (move, 'before' if tag.startswith('old') else 'now'))
    pl = [l for l in logs(tag) if l.get('look') == move and l.get('screen')]; hy = pl[0]['screen'][1] if pl else 260
    return fit(crop_to(g, g.width / 2, hy + 100, 412, 340), CW)
pair(look('old-A1', 'rebuke'), look('new-A1', 'rebuke'), 'BEFORE: Gilded Rebuke', 'NOW: Gilded Rebuke')
for tg, mv in [('new-A2', 'jab'), ('new-A3', 'hheal'), ('new-E', 'seal'), ('new-D', 'curtain'), ('old-E', 'seal'), ('old-D', 'curtain')]: look(tg, mv)      # (saved on their own in the screenshots folder)
blocks.append(('gap', 18))
# the veil
text('Her veil stays over her face', 38, True, GOLD, 2)
text('TEST view: the camera held 1.15 m in front of her face in the middle of a cast, with the new casting. The fine dark lines over her face are the veil (half see-through in fights). Four more are in the screenshots folder.', 25, False, DIM, 8)
def face(tag, act, at, name):
    g = load('%s-%s-%s-face' % (tag, act, at)); save(g, 'veil-close-%s' % act); return fit(crop_to(g, g.width / 2, 390, 412, 340), CW)
pair(face('new-A3', 'taunt_heal', '3_60', ''), face('new-D', 'g_curtain', '3_85', ''), 'Heal Taunt, mid-cast', 'Curtain Call, mid-cast (she glows purple in it, as before)')
for tg, ac, at in [('new-A1', 'g_rebuke', '1_10'), ('new-A2', 'taunt_attack', '2_90'), ('new-E', 'g_seal', '3_25'), ('new-B', 'dance', '2_40')]: face(tg, ac, at, '')      # (saved on their own in the screenshots folder)
text('This machine has no graphics card (about 1 frame a second), so every picture is a still with the clock stepped by hand. How it moves is for Chris to judge on the phone.', 23, False, DIM, 10)
# lay out
tmp = ImageDraw.Draw(Image.new('RGB', (10, 10))); H = PAD; lay = []
for kind, p in blocks:
    if kind == 'text':
        s, size, bold, color, gap = p; f = F(size, bold); lines = wrap(tmp, s, f, W - 2 * PAD); lay.append((kind, H, (lines, f, color, size))); H += len(lines) * round(size * 1.28) + gap
    elif kind == 'pair':
        a, b, la, lb = p; f = F(21, True); la_l = wrap(tmp, la, f, CW - 8); lb_l = wrap(tmp, lb, f, CW - 8); th = max(len(la_l), len(lb_l)) * 27 + 4
        lay.append((kind, H, (a, b, la_l, lb_l, f, th))); H += th + max(a.height, b.height) + 12
    else: H += p
H += PAD
sheet = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(sheet)
for kind, y, p in lay:
    if kind == 'text':
        lines, f, color, size = p
        for i, l in enumerate(lines): d.text((PAD, y + i * round(size * 1.28)), l, font=f, fill=color)
    else:
        a, b, la_l, lb_l, f, th = p
        for i, l in enumerate(la_l): d.text((PAD + 2, y + i * 27), l, font=f, fill=RED if l.startswith('BEFORE') or (i and la_l[0].startswith('BEFORE')) else GREEN if la_l[0].startswith('NOW') else INK)
        for i, l in enumerate(lb_l): d.text((2 * PAD + CW + 2, y + i * 27), l, font=f, fill=GREEN if lb_l[0].startswith('NOW') else INK)
        sheet.paste(a, (PAD, y + th)); sheet.paste(b, (2 * PAD + CW, y + th))
sheet.save(OUT, quality=86); print(OUT, sheet.size, os.path.getsize(OUT))
assert H <= 7900, 'too tall: %d' % H
