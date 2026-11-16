#!/usr/bin/env python3
"""Cleans the edges of a Spine texture atlas whose pieces were cut out of a painting (the Akita).

    python apps/santa-paws/art/clean_spine.py apps/santa-paws/static/assets/spines/akita/akita.atlas

For every region in the atlas: removes the pale blue rim and night-sky specks the cut-out left along the edge
(the dog has no blue in him; the snow on his plank is warm white, so it stays), trims the faint haze outside the
edge, and gives the semi-transparent edge pixels the fur's colour. Writes the page image back in place.
"""
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cleanup import NIGHT, decontaminate, drop_specks, remove_remnants, tighten  # noqa: E402


def regions(atlas_path):
    """-> (page file, [(name, x, y, w, h)]) for a single-page Spine 4.x atlas."""
    lines = [l.rstrip('\n') for l in open(atlas_path)]
    page = next(l.strip() for l in lines if l.strip())
    out, name = [], None
    for l in lines[1:]:
        if l and not l.startswith(' ') and ':' not in l:
            name = l.strip()
        elif name and l.strip().startswith('bounds:'):
            x, y, w, h = (int(v) for v in l.split(':')[1].split(','))
            out.append((name, x, y, w, h))
    return page, out


def clean_region(im, reach=12):
    a = np.asarray(im).astype(np.int32)
    outside = a[..., 3] < 8
    near = ndi.distance_transform_edt(~outside) <= reach
    rim = near & ~outside & (a[..., 2] > a[..., 0] + 15)  # bluer than red: the backdrop, not fur or snow
    lab, _ = ndi.label(rim | outside)
    keep_out = np.unique(lab[outside])
    kill = np.isin(lab, keep_out[keep_out > 0]) & rim
    b = a.copy()
    b[kill, 3] = 0
    im = Image.fromarray(b.astype(np.uint8))
    im = remove_remnants(im, NIGHT, tol=36, reach=reach)
    return decontaminate(drop_specks(tighten(im, 40, 225), 40))


def main(atlas_path):
    page, regs = regions(atlas_path)
    path = os.path.join(os.path.dirname(atlas_path), page)
    img = Image.open(path).convert('RGBA')
    for name, x, y, w, h in regs:
        img.paste(clean_region(img.crop((x, y, x + w, y + h))), (x, y))
        print(f'cleaned {name} ({w}x{h})')
    img.save(path, optimize=True)


if __name__ == '__main__':
    main(sys.argv[1])
