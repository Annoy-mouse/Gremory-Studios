"""Reshape the Demon: a little fuller at the chest, a little narrower at the waist.

Inputs (the paintings as they were) -> outputs (the same size, smoothly warped):
  art/demon/body_painted.webp        -> src/assets/demon/body.webp            (the rig's body piece)
  art/demon/demon_whip_painted.png   -> src/assets/characters/demon_whip.png  (River Styx, with the whip)

Two soft warps, each fading to nothing away from its centre, so the armour's lines bend rather than
break and the edges of the piece never move:
  chest  each side swells outward from its centre by up to chest_grow (0.12 = 12% bigger at the middle)
  waist  the torso narrows toward the middle line by up to waist_pinch (0.10 = 10% narrower at waist_y)
Set both amounts to 0 (in TARGETS below) to get a painting back.

Run from apps/soul-fall:  python art/demon/shape_body.py
(If build_demon.py is run again, copy its new body.webp to art/demon/body_painted.webp, then run this.)
"""
from pathlib import Path

import numpy as np
from PIL import Image

APP = Path(__file__).resolve().parents[2]

# Positions are in pixels on each picture. `waist_reach`: how far either side of the middle line the
# pinch reaches (pixels), so a whole-figure picture's wings and hair stay put.
TARGETS = [
    {   # the rig's body piece (372 x 807): beside the board, the big win, the cover
        'src': 'art/demon/body_painted.webp', 'out': 'src/assets/demon/body.webp',
        'chest': [(152, 110), (220, 110)], 'chest_r': 50, 'chest_grow': 0.12,
        'mid_x': 186, 'waist_y': 215, 'waist_spread': 48, 'waist_pinch': 0.10, 'waist_reach': 1e9,
    },
    {   # the Demon with her whip (918 x 1200), River Styx (DemonWhip.svelte); her hand on her hip
        # follows her waist in
        'src': 'art/demon/demon_whip_painted.png', 'out': 'src/assets/characters/demon_whip.png',
        'chest': [(418, 418), (502, 418)], 'chest_r': 52, 'chest_grow': 0.12,
        'mid_x': 460, 'waist_y': 540, 'waist_spread': 50, 'waist_pinch': 0.10, 'waist_reach': 170,
    },
]


def bilinear(img: np.ndarray, sx: np.ndarray, sy: np.ndarray) -> np.ndarray:
    h, w = img.shape[:2]
    sx = np.clip(sx, 0, w - 1.001)
    sy = np.clip(sy, 0, h - 1.001)
    x0, y0 = np.floor(sx).astype(int), np.floor(sy).astype(int)
    fx, fy = (sx - x0)[..., None], (sy - y0)[..., None]
    a, b = img[y0, x0], img[y0, x0 + 1]
    c, d = img[y0 + 1, x0], img[y0 + 1, x0 + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def shape(t: dict):
    src = Image.open(APP / t['src']).convert('RGBA')
    # premultiply so the warped edges don't pick up dark fringes from transparent pixels
    img = np.array(src).astype(np.float32)
    img[..., :3] *= img[..., 3:4] / 255
    h, w = img.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    sx, sy = x.copy(), y.copy()

    # waist: each output pixel reads from further out, so the torso draws in toward the middle line
    k = t['waist_pinch'] * np.exp(-((y - t['waist_y']) / t['waist_spread']) ** 2)
    k *= np.exp(-((x - t['mid_x']) / t['waist_reach']) ** 4)
    sx = t['mid_x'] + (sx - t['mid_x']) / (1 - k)

    # chest: each output pixel near a centre reads from closer in, so that side swells
    R2 = t['chest_r'] ** 2
    for cx, cy in t['chest']:
        dx, dy = sx - cx, sy - cy
        g = t['chest_grow'] * np.exp(-(dx * dx + dy * dy) / R2)
        sx = cx + dx / (1 + g)
        sy = cy + dy / (1 + g)

    out = bilinear(img, sx, sy)
    a = out[..., 3:4]
    out[..., :3] = np.where(a > 0, out[..., :3] * 255 / np.maximum(a, 1e-3), 0)
    res = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
    dst = APP / t['out']
    if dst.suffix == '.webp':
        res.save(dst, quality=88, alpha_quality=100, method=6)
    else:
        res.save(dst, optimize=True)
    print(t['out'], (w, h))


def main():
    for t in TARGETS:
        shape(t)


if __name__ == '__main__':
    main()
