#!/usr/bin/env python3
"""make_tex.py: four of Chris's own Coven ground textures, made small (512 x 512) for the meadow's ground.
Reads Coven's game/texture-packs/made-web/ (never writes there); writes /home/claude/work/meadow/gen/meadow_tex.js."""
import base64, io, os
from PIL import Image
SRC = '/home/claude/chriskizer91-ops/coven-of-the-moon-faire/game/texture-packs/made-web/'
OUT = '/home/claude/work/meadow/gen/meadow_tex.js'
# the same four Coven's own land uses round Wickhollow (game/places/zone-1.js, land.ground: grass, moss, rock, dirt)
PICK = {'grass': 'shared_grass_meadow', 'forest': 'thorn_moss_ground', 'rock': 'thorn_rock_mossy', 'dirt': 'shared_dirt_track'}
os.makedirs(os.path.dirname(OUT), exist_ok=True)
parts = []
for k, n in PICK.items():
    im = Image.open(SRC + n + '.webp').convert('RGB').resize((512, 512), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'WEBP', quality=82); d = b.getvalue()
    parts.append('  %s: "data:image/webp;base64,%s"' % (k, base64.b64encode(d).decode()))
    print(k, n, len(d) // 1024, 'KB')
open(OUT, 'w').write("// Chris's Coven ground textures (made-web), 512 x 512: made by make_tex.py\nexport default {\n" + ',\n'.join(parts) + '\n};\n')
