"""Bold black outlines on the souls (Jessica, Dec 16 2026: "add some bold black outlines to the souls",
so they read on the board like the symbols do).

The outline follows each soul's solid shape (where it is at least half opaque), grown by WIDTH and
softened a touch, and sits under the art, so the wisps and flames still fade out past it.
The untouched art is kept in art/souls/source; this script always starts from there.

    python art/souls/outline_souls.py        (from apps/soul-fall)
"""
import os, shutil
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

APP = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(APP, 'art', 'souls', 'source')
OUT = os.path.join(APP, 'src', 'assets', 'souls')
# the soul pictures that get an outline (not the glows behind them, nor the wandering souls)
FILES = ['BLACK.png', 'BLUE.png', 'GOLDEN.png', 'GREEN.png', 'PRISM.png', 'PURPLE.png'] + [
    f'figures/{n}' for n in sorted(os.listdir(os.path.join(OUT, 'figures')))
    if n.endswith('.png') and '_glow' not in n]
# px at the art's own size (figures 320x640, orbs 384x384). A figure is drawn about 55 px tall on a
# phone, so 13 px came out a 1 px hairline; 26 px reads as a bold line (Jessica, Dec 16 2026)
WIDTH = {'figure': 26, 'orb': 18}


def outline(im, width):
    a = np.asarray(im)[..., 3].astype(np.float32) / 255
    core = a > 0.35
    core = ndimage.binary_opening(core, iterations=2)          # no specks from stray wisps
    # a solid ink line with a one-pixel anti-aliased edge (distance-based, not blurred)
    d = ndimage.distance_transform_edt(~core)
    edge = Image.fromarray((np.clip(width + 0.5 - d, 0, 1) * 255).astype(np.uint8))
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    out.putalpha(edge)
    out.alpha_composite(im)
    return out


def main():
    for f in FILES:
        src = os.path.join(SRC, f)
        if not os.path.exists(src):                             # first run: keep the untouched art
            os.makedirs(os.path.dirname(src), exist_ok=True)
            shutil.copy(os.path.join(OUT, f), src)
        im = Image.open(src).convert('RGBA')
        w = WIDTH['figure' if f.startswith('figures/') else 'orb']
        # room for the outline: the art is scaled in a little so the outline never touches the edge
        pad = w + 2
        bbox = im.getchannel('A').getbbox()
        if bbox:
            # shrink about the centre only as much as the outline needs
            cx, cy = im.width / 2, im.height / 2
            need_x = max(cx - bbox[0], bbox[2] - cx)
            need_y = max(cy - bbox[1], bbox[3] - cy)
            k = min(1.0, (cx - pad) / need_x, (cy - pad) / need_y)
            if k < 1.0:
                small = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
                im = Image.new('RGBA', im.size, (0, 0, 0, 0))
                im.alpha_composite(small, ((im.width - small.width) // 2, (im.height - small.height) // 2))
        outline(im, w).save(os.path.join(OUT, f), optimize=True)
        print('outlined', f)


if __name__ == '__main__':
    main()
