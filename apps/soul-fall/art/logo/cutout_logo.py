"""Cut the flat grey background out of the Soul Fall title logo.

Source: Jessica's Gemini_Generated_Image_xk7bisxk7bisxk7b.jpg (3061 x 1312, flat grey background), 2026-12-14.
Output: art/logo/soul_fall_logo_full.png (transparent, cropped); the game uses a 1600 px copy, src/assets/cover/logo.png.
Run:    python3 art/logo/cutout_logo.py <source.jpg> art/logo/soul_fall_logo_full.png
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB'); P = np.asarray(im).astype(np.float32)
H, W, _ = P.shape
# background colour, as a smooth field (it drifts 125-129 across the image): median of the border, then per-pixel from a big blur of the near-grey pixels
near = (np.abs(P - P.mean(axis=2, keepdims=True)).max(axis=2) < 4) & (np.abs(P.mean(axis=2) - 127) < 12)
B = np.zeros_like(P)
for c in range(3):
    num = ndimage.gaussian_filter(np.where(near, P[..., c], 0), 60); den = ndimage.gaussian_filter(near.astype(np.float32), 60)
    B[..., c] = np.where(den > 1e-3, num / np.maximum(den, 1e-3), 127)
d = np.sqrt(((P - B) ** 2).sum(axis=2))           # distance from the background, 0 = pure grey
# background = big connected areas of near-grey (the outside, the holes in O and A, the gaps between feathers)
lab, n = ndimage.label(d < 7)
sizes = ndimage.sum(np.ones_like(d), lab, range(1, n + 1))
bg = np.isin(lab, np.nonzero(sizes > 400)[0] + 1)
# alpha: solid inside the art (strong colour, plus anything it encloses that isn't background), and
# elsewhere ramping with distance from grey, so glows and smoke become see-through light, not grey
core = ndimage.binary_fill_holes(ndimage.binary_opening(d > 34, iterations=1)) & ~bg
core = ndimage.binary_erosion(core, iterations=1)
ramp = np.clip((d - 6) / 46, 0, 1)
A = np.where(bg, 0.0, np.where(core, 1.0, ramp))
A = ndimage.gaussian_filter(A, 0.6)
# un-mix the grey from the soft edge pixels: C = (P - (1 - a) B) / a
a3 = A[..., None]
C = np.where(a3 > 0.02, (P - (1 - a3) * B) / np.maximum(a3, 0.02), 0)
C = np.clip(C, 0, 255)
rgba = np.dstack([C, A * 255]).round().astype(np.uint8)
img = Image.fromarray(rgba, 'RGBA')
img = img.crop(img.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
img.save(out, optimize=False)
print('saved', out, img.size)
