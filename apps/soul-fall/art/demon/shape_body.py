"""Reshape the Demon's body piece: a little fuller at the chest, a little narrower at the waist.

Input:  art/demon/body_painted.webp, the body as painted (a copy of build_demon.py's output).
Output: src/assets/demon/body.webp, the same size and place on the rig, smoothly warped.

Two soft warps, each fading to nothing away from its centre, so the armour's lines bend rather than
break and the edges of the piece never move:
  CHEST  each side swells outward from its centre by up to CHEST_GROW (0.12 = 12% bigger at the middle)
  WAIST  the torso narrows toward the middle line by up to WAIST_PINCH (0.10 = 10% narrower at WAIST_Y)
Positions are in pixels on the body piece (372 x 807). Set both amounts to 0 to get the painting back.

Run from apps/soul-fall:  python art/demon/shape_body.py
(If build_demon.py is run again, copy its new body.webp to art/demon/body_painted.webp, then run this.)
"""
from pathlib import Path

import numpy as np
from PIL import Image

APP = Path(__file__).resolve().parents[2]
CHEST = [(152, 110), (220, 110)]  # the middle of each side of her chest
CHEST_R = 50                      # how far the swell reaches (pixels)
CHEST_GROW = 0.12
MID_X = 186                       # her middle line
WAIST_Y = 215                     # the narrowest point of her waist
WAIST_SPREAD = 48                 # how far up and down the pinch reaches (pixels)
WAIST_PINCH = 0.10


def bilinear(img: np.ndarray, sx: np.ndarray, sy: np.ndarray) -> np.ndarray:
    h, w = img.shape[:2]
    sx = np.clip(sx, 0, w - 1.001)
    sy = np.clip(sy, 0, h - 1.001)
    x0, y0 = np.floor(sx).astype(int), np.floor(sy).astype(int)
    fx, fy = (sx - x0)[..., None], (sy - y0)[..., None]
    a, b = img[y0, x0], img[y0, x0 + 1]
    c, d = img[y0 + 1, x0], img[y0 + 1, x0 + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def main():
    src = Image.open(APP / 'art/demon/body_painted.webp').convert('RGBA')
    # premultiply so the warped edges don't pick up dark fringes from transparent pixels
    img = np.array(src).astype(np.float32)
    img[..., :3] *= img[..., 3:4] / 255
    h, w = img.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    sx, sy = x.copy(), y.copy()

    # waist: each output pixel reads from further out, so the torso draws in toward the middle line
    k = WAIST_PINCH * np.exp(-((y - WAIST_Y) / WAIST_SPREAD) ** 2)
    sx = MID_X + (sx - MID_X) / (1 - k)

    # chest: each output pixel near a centre reads from closer in, so that side swells
    for cx, cy in CHEST:
        dx, dy = sx - cx, sy - cy
        g = CHEST_GROW * np.exp(-(dx * dx + dy * dy) / (CHEST_R * CHEST_R))
        sx = cx + dx / (1 + g)
        sy = cy + dy / (1 + g)

    out = bilinear(img, sx, sy)
    a = out[..., 3:4]
    out[..., :3] = np.where(a > 0, out[..., :3] * 255 / np.maximum(a, 1e-3), 0)
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(
        APP / 'src/assets/demon/body.webp', quality=88, alpha_quality=100, method=6
    )
    print('src/assets/demon/body.webp', (w, h))


if __name__ == '__main__':
    main()
