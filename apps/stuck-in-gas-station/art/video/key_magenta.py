"""Usage: python3 key_magenta.py <frames_dir> <out_dir>   (frames named f_*.png, from: ffmpeg -i clip.mp4 frames/f_%04d.png)

Magenta key: soft alpha from distance to the per-frame background colour,
colour unmixing on edge pixels, then a light magenta despill on the edge band."""
import sys, os
import numpy as np
from PIL import Image, ImageFilter
src, dst = sys.argv[1], sys.argv[2]
D0, D1 = 45.0, 120.0          # distance from bg: <=D0 fully clear, >=D1 fully solid
for f in sorted(os.listdir(src)):
    if not f.startswith('f_'): continue
    a = np.asarray(Image.open(os.path.join(src, f)).convert('RGB')).astype(np.float32)
    border = np.concatenate([a[:30].reshape(-1, 3), a[-30:].reshape(-1, 3), a[:, :120].reshape(-1, 3), a[:, -120:].reshape(-1, 3)])
    bg = np.median(border, 0)
    d = np.sqrt(((a - bg) ** 2).sum(-1))
    al = np.clip((d - D0) / (D1 - D0), 0, 1)
    # remove speckles: tiny isolated alpha from grain
    m = Image.fromarray((al * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(3))
    al = np.asarray(m).astype(np.float32) / 255
    # half-pixel choke: compression smears colour across edges
    al = (al + np.asarray(Image.fromarray((al * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))).astype(np.float32) / 255) / 2
    # unmix edge colours: I = a*C + (1-a)*bg
    safe = np.maximum(al, 0.05)[..., None]
    c = np.clip((a - (1 - al[..., None]) * bg) / safe, 0, 255)
    c = np.where(al[..., None] >= 0.999, a, c)
    # despill within the edge band (alpha < 1 or next to it): pull R and B down toward G
    band = np.asarray(Image.fromarray(((al < 0.999) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    spill = np.clip(np.minimum(r, b) - np.maximum(g, 0) - 12, 0, None) * band
    c[..., 0] -= spill; c[..., 2] -= spill
    out = np.dstack([np.clip(c, 0, 255), al * 255]).astype(np.uint8)
    Image.fromarray(out, 'RGBA').save(os.path.join(dst, f))
