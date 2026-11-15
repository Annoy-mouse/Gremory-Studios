"""A new symbol's frame from the Bell's rendered gold frame and tinsel (masters/BELL), with the green tinsel recoloured.

    python art/frost/recolour_tinsel.py BELL TEDDY            # violet (the Teddy Bear, H2)
    python art/frost/recolour_tinsel.py BELL GIFT silver      # silver (the Christmas Gift, H7)
    python art/frost/recolour_tinsel.py BELL GLOBE turquoise  # icy turquoise (the Snow Globe, H5)

Copies every master layer of the source symbol, and in front.png (frame + tinsel) recolours the green strands,
keeping their brightness and foil glints; the gold frame and the gold accent strands are untouched.
"""
import os
import shutil
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC, DST = (sys.argv[1], sys.argv[2]) if len(sys.argv) > 2 else ('BELL', 'TEDDY')
COLOUR = sys.argv[3] if len(sys.argv) > 3 else 'violet'
src_dir, dst_dir = os.path.join(HERE, 'masters', SRC), os.path.join(HERE, 'masters', DST)
os.makedirs(dst_dir, exist_ok=True)
for f in ('bg', 'env', 'rear', 'frost', 'letter', 'spec', 'snow', 'front', '_reference'):
    shutil.copy(os.path.join(src_dir, f'{f}.png'), os.path.join(dst_dir, f'{f}.png'))

TARGET_HUE = {'violet': 282, 'turquoise': 178}.get(COLOUR, 282) / 360
im = Image.open(os.path.join(dst_dir, 'front.png')).convert('RGBA')
a = im.getchannel('A')
hsv = np.array(im.convert('RGB').convert('HSV')).astype(float)
h, s, v = hsv[..., 0] / 255, hsv[..., 1] / 255, hsv[..., 2] / 255
green = (h > 70 / 360) & (h < 175 / 360) & (s > 0.18)
# soft weight on the edge of the green range so anti-aliased strand edges blend
w = np.clip((s - 0.18) / 0.12, 0, 1) * green
if COLOUR == 'silver':
    # bright foil: almost no colour (a cool hint), lifted so the strands read silver rather than grey
    h2 = np.where(w > 0, 215 / 360, h)
    s2 = np.where(w > 0, np.clip(s * 0.09, 0, 1), s)
    v2 = np.where(w > 0, np.clip(0.18 + v * 1.0, 0, 1), v)
else:
    h2 = np.where(w > 0, TARGET_HUE, h)
    s2 = np.where(w > 0, np.clip(s * 1.05, 0, 1), s)
    v2 = np.where(w > 0, np.clip(v * 1.08, 0, 1), v)      # violet reads darker than green at the same value
out = np.stack([h2 * 255, s2 * 255, v2 * 255], -1).round().clip(0, 255).astype(np.uint8)
rgb = np.array(Image.fromarray(out, 'HSV').convert('RGB')).astype(float)
orig = np.array(im.convert('RGB')).astype(float)
mix = (orig * (1 - w[..., None]) + rgb * w[..., None]).round().astype(np.uint8)
res = Image.fromarray(mix, 'RGB')
res.putalpha(a)
res.save(os.path.join(dst_dir, 'front.png'))
print('recoloured', int(green.sum()), 'px ->', dst_dir)
