"""The bonus train's foreground: the snow and gifts on the right of the snowfield that the waiting wagons hide behind.

    python art/train/build_foreground.py     -> src/assets/train/foreground.webp + foreground.json

It is a piece of the village background itself (src/assets/background/village.webp, the same pixels, not resampled),
cut out where the wagons wait and drawn OVER the train, so the wagons sit behind the real gifts and snow. Its left edge
is the approved soft, slightly diagonal feather (art/train/scene.reference.js: x 1744 -> 1780 in the 2048 x 1104
design space), and its top and bottom edges are feathered too, so the falling snow behind it fades rather than pops.
This replaces the reference renderer's alpha mask: no mask pass at all (alpha masks interfered with the win signs'
light sweep and made the train vanish).

The design space is the village picture cover-fitted into 2048 x 1104 (scale 2048 / picture width, centred).
foreground.json gives the cut-out's rectangle in design units for src/train/scene.ts.
"""
import json
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.abspath(os.path.join(HERE, '..', '..'))
BG = os.path.join(APP, 'src', 'assets', 'background', 'village.webp')
OUT = os.path.join(APP, 'src', 'assets', 'train')

DESIGN = (2048, 1104)
# the band the wagons wait in (design units): from just left of the feather to the right edge, around the cars
X0, X1, Y0, Y1 = 1736, 2048, 860, 1040
FEATHER = ((1744, 965), (1780, 961))  # the approved emergence gradient: fully visible -> fully hidden
EDGE = 14  # top and bottom feather (design px)


def main():
    bg = Image.open(BG).convert('RGBA')
    W, H = bg.size
    s0 = DESIGN[0] / W  # design px per picture px
    cx, cy = W / 2, H / 2
    to_pic = lambda x, y: ((x - DESIGN[0] / 2) / s0 + cx, (y - DESIGN[1] / 2) / s0 + cy)
    (px0, py0), (px1, py1) = to_pic(X0, Y0), to_pic(X1, Y1)
    px0, py0, px1, py1 = int(np.floor(px0)), int(np.floor(py0)), min(W, int(np.ceil(px1))), min(H, int(np.ceil(py1)))
    cut = np.array(bg.crop((px0, py0, px1, py1))).astype(np.float32)
    # each picture pixel's centre in design units
    xs = (np.arange(px0, px1) + 0.5 - cx) * s0 + DESIGN[0] / 2
    ys = (np.arange(py0, py1) + 0.5 - cy) * s0 + DESIGN[1] / 2
    gx, gy = np.meshgrid(xs, ys)
    (ax, ay), (bx, by) = FEATHER
    dx, dy = bx - ax, by - ay
    t = np.clip(((gx - ax) * dx + (gy - ay) * dy) / (dx * dx + dy * dy), 0, 1)
    # the approved mask kept the train at 1 -> .85 (at .45) -> 0: the foreground's cover is the opposite
    keep = np.interp(t, [0, 0.45, 1], [1, 0.85, 0])
    cover = 1 - keep
    y_top, y_bot = ys[0], ys[-1]
    vert = np.clip(np.minimum(gy - y_top, y_bot - gy) / EDGE, 0, 1)
    cut[..., 3] *= cover * vert
    os.makedirs(OUT, exist_ok=True)
    Image.fromarray(np.clip(cut, 0, 255).astype(np.uint8), 'RGBA').save(os.path.join(OUT, 'foreground.webp'), 'WEBP', lossless=True, method=6)
    rect = [(px0 - cx) * s0 + DESIGN[0] / 2, (py0 - cy) * s0 + DESIGN[1] / 2, (px1 - px0) * s0, (py1 - py0) * s0]
    json.dump({'rect': [round(v, 4) for v in rect], 'picture': [W, H]}, open(os.path.join(OUT, 'foreground.json'), 'w'), indent=1)
    print('foreground', cut.shape[1], 'x', cut.shape[0], 'design rect', [round(v, 1) for v in rect])


if __name__ == '__main__':
    main()
