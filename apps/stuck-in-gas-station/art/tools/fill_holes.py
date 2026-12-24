"""Fill the see-through holes that background removal left inside the symbol art (Dec 24, after Engine's
"low quality assets" note). Light paint inside a symbol was keyed out with the background, so the jerry can,
the flashlight's back end, the bottom of the can, the spray can and the batteries showed the reels through them.

For each symbol still (assets/img/sym_<S>.webp) and each frame of its win strip (assets/img/fx/sa_<S>.webp,
10 frames of 384 px), pixels inside the symbol's outline (3 px in from its edge, so the outline keeps its
antialiasing) that are partly transparent become solid, coloured from their own paint mixed with the nearby solid
paint. Real openings (fully clear) and bright light effects (beams, sparks, glows) are left alone. The Zombee Swarm keeps its see-through wings.

    python3 art/tools/fill_holes.py web/assets/img
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

SYMS = ['H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4', 'W', 'F', 'S']   # not Z: its wings are meant to be clear


def fill(im, amin=20, solid=40, edge_px=3):
    a = np.asarray(im.convert('RGBA')).astype(np.float32)
    al = a[..., 3]
    sil = nd.binary_fill_holes(al > solid)
    inner = nd.binary_erosion(sil, iterations=edge_px)
    lum = a[..., 0] * .3 + a[..., 1] * .59 + a[..., 2] * .11
    # bright see-through pixels are light effects (the flashlight's beam, sparks, glows): those stay see-through
    hole = inner & (al >= amin) & (al < 250) & (lum < 150)
    opaque = (al >= 250).astype(np.float32)
    rgb = a[..., :3]
    blur = np.stack([nd.gaussian_filter(rgb[..., c] * opaque, 6) for c in range(3)], -1)
    near = blur / (nd.gaussian_filter(opaque, 6)[..., None] + 1e-6)
    t = (al / 255.0)[..., None]
    mix = rgb * t + near * (1 - t)
    out = a.copy()
    out[..., :3][hole] = mix[hole]
    out[..., 3][hole] = 255
    return Image.fromarray(out.clip(0, 255).astype(np.uint8), 'RGBA'), int(hole.sum())


def main(root):
    root = Path(root)
    for s in SYMS:
        p = root / f'sym_{s}.webp'
        o, n = fill(Image.open(p))
        o.save(p, 'WEBP', quality=88, method=6)
        strip = Image.open(root / 'fx' / f'sa_{s}.webp').convert('RGBA')
        fw = strip.height
        out = Image.new('RGBA', strip.size)
        tot = 0
        for i in range(strip.width // fw):
            f, c = fill(strip.crop((i * fw, 0, i * fw + fw, fw)))
            out.paste(f, (i * fw, 0)); tot += c
        out.save(root / 'fx' / f'sa_{s}.webp', 'WEBP', quality=88, method=6)
        print(f'{s}: still {n} px, strip {tot} px filled')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'web/assets/img')
