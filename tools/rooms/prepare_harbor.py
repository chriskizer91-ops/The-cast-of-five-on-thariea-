"""Make the harbour plaza's pictures small enough for a phone page: the painting as a WebP, and the two townsfolk cut out
of their painted backgrounds (as WebPs with see-through backgrounds).

Run:  python3 tools/rooms/prepare_harbor.py /path/to/isnet-general-use.onnx
The cut-out model is rembg's "isnet-general-use" (github.com/danielgatis/rembg, releases v0.0.0). It is 170 MB, so it is not
kept in the repo; the cut-outs it made are (game/rooms/harbor-plaza/*.webp). Without the model, only the painting is redone.
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/'
OUT = R + 'game/rooms/harbor-plaza/'
os.makedirs(OUT, exist_ok=True)

paint = Image.open(R + 'assets/2d/backgrounds/harbor-compass-plaza.png').convert('RGB')
paint.save(OUT + 'painting.webp', quality=90, method=6)
print('painting', paint.size, os.path.getsize(OUT + 'painting.webp') // 1024, 'KB')


def cut(path, model):
    import onnxruntime as ort
    im = Image.open(path).convert('RGB'); W, H = im.size
    s = ort.InferenceSession(model)
    x = np.asarray(im.resize((1024, 1024), Image.LANCZOS)).astype(np.float32) / 255.
    x = ((x / max(x.max(), 1e-6)) - 0.5).transpose(2, 0, 1)[None].astype(np.float32)
    o = s.run(None, {s.get_inputs()[0].name: x})[0][0, 0]
    o = (o - o.min()) / (o.max() - o.min())
    m = Image.fromarray((o * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS)
    a = np.asarray(m).astype(np.float32) / 255.
    a = np.clip((a - 0.12) / 0.76, 0, 1)                                 # firm up the edge: no faint halo of the old background
    m = Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
    rgba = im.copy(); rgba.putalpha(m)
    box = m.point(lambda v: 255 if v > 40 else 0).getbbox()
    rgba = rgba.crop((box[0] - 4, box[1] - 4, box[2] + 4, box[3] + 2))
    return rgba


if len(sys.argv) > 1:
    for name in ['magpie-clerk', 'blacksmith']:
        c = cut(R + 'assets/2d/npcs/' + name + '.png', sys.argv[1])
        s = 760 / c.height
        c = c.resize((round(c.width * s), 760), Image.LANCZOS)
        c.save(OUT + name + '.webp', quality=88, method=6)
        print(name, c.size, os.path.getsize(OUT + name + '.webp') // 1024, 'KB')
