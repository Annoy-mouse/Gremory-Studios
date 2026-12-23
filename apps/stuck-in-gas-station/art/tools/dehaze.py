"""Remove the soft grey shadows and pink fog that AI art painted onto its magenta backdrop and the key kept.

A pixel counts as haze when it is see-through (alpha under SOLID), dark (luma under DARK) or tinted pink, and has no
colour of its own beyond that cast. Bright see-through pixels (wings, glass) and coloured glows (toxic green, gold
sparks) are kept. Haze fades out over a short ramp rather than a hard cut, so edges stay smooth, and the magenta
left in the remaining edge pixels is taken out (red and blue pulled down to the green level).

  python dehaze.py <in.webp> [<out.webp>]      (out defaults to in)
"""
import sys
import numpy as np
from PIL import Image

SOLID, DARK = 235, 150

def dehaze(im):
    a = np.asarray(im.convert('RGBA')).astype(np.float32)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    luma = .299 * r + .587 * g + .114 * b
    mx, mn = a[..., :3].max(-1), a[..., :3].min(-1)
    chroma = mx - mn
    magenta = np.clip(np.minimum(r, b) - g, 0, None)            # pink/purple cast left by the key
    own = np.clip(chroma - magenta * 1.6, 0, None)                # colour that isn't the cast (green, gold, orange)
    hazy = (np.clip((SOLID - al) / 60, 0, 1)                      # see-through
            * np.maximum(np.clip((DARK - luma) / 50, 0, 1),       # dark, or
                         np.clip((magenta - 8) / 22, 0, 1))       # tinted pink by the backdrop
            * np.clip((40 - own) / 25, 0, 1))                     # with no colour of its own
    al2 = al * (1 - hazy)
    al2[al2 < 10] = 0
    # pull the remaining magenta cast out of edge pixels
    cap = g + 6
    edge = al2 < 250
    r2 = np.where(edge & (magenta > 0), np.minimum(r, np.maximum(cap, r - magenta)), r)
    b2 = np.where(edge & (magenta > 0), np.minimum(b, np.maximum(cap, b - magenta)), b)
    out = np.dstack([r2, g, b2, al2]).clip(0, 255).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')

if __name__ == '__main__':
    src = sys.argv[1]; dst = sys.argv[2] if len(sys.argv) > 2 else src
    dehaze(Image.open(src)).save(dst, 'WEBP', quality=90, method=6, exact=True)
