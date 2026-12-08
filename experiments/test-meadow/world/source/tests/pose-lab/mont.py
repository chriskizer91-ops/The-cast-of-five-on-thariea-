import sys, glob
from PIL import Image
tag = sys.argv[1]; cols = int(sys.argv[2]) if len(sys.argv) > 2 else 3
fs = sorted(glob.glob(f'out/{tag}-*.jpg'))
ims = [Image.open(f) for f in fs]; w, h = ims[0].size; rows = (len(ims) + cols - 1) // cols
M = Image.new('RGB', (cols * w, rows * h))
for i, im in enumerate(ims): M.paste(im, ((i % cols) * w, (i // cols) * h))
M.save(f'out/M-{tag}.jpg', quality=85); print(fs)
