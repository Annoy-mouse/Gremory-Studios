"""Rescue helicopter: two 4-frame magenta sheets (art/source/heli: without and with the rope ladder) -> one strip,
web/assets/img/fx/heli.webp (8 frames: 0-3 flying, 4-7 ladder down) plus its frame size in heli.json.
Usage: python3 art/tools/key_heli.py <art/source/heli> <web/assets/img/fx>
The searchlight is a white-to-magenta blend, so the key unmixes magenta instead of cutting it: each pixel is taken
as colour F over magenta at alpha a, with a from how magenta it is (red and blue over green) and F = M + (c - M) / a."""
import sys, json, numpy as np
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]
M = np.array([255., 0., 255.])

def frames(path):
    im = np.asarray(Image.open(path).convert('RGB')).astype(float)
    dark = im.sum(2) < 150
    H, W = dark.shape
    cols = np.where(dark[H // 4: 3 * H // 4].mean(0) > 0.6)[0]   # the black frame borders' columns
    rows = np.where(dark[:, W // 8: W // 8 + 300].mean(1) > 0.6)[0]
    groups = np.split(cols, np.where(np.diff(cols) > 5)[0] + 1)
    xs = [(g[0], g[-1]) for g in groups]
    y0, y1 = rows[rows < H // 2].max() + 7, rows[rows > H // 2].min() - 7
    res = []
    for i in range(0, len(xs) - 1, 2):
        res.append(im[y0:y1, xs[i][1] + 7: xs[i + 1][0] - 7])
    return res

def unmix(c):
    m = (np.minimum(c[..., 0], c[..., 2]) - c[..., 1]) / 255.   # how magenta: 1 for the background, 0 or less for
    a = np.clip(1 - (m - 0.05) / 0.85, 0, 1)                      # white, black and the hull (which stay solid)
    F = M + (c - M) / np.maximum(a, 1e-3)[..., None]
    F = np.clip(F, 0, 255)
    h, w = a.shape
    yy, xx = np.mgrid[0:h, 0:w]
    # under the lamp, light blended into magenta is the searchlight: warm white (above it, magenta seen through the
    # windows and the dark outline edges just unmix)
    lum = F @ np.array([0.3, 0.59, 0.11])
    beam = (yy > h * 0.5) & (((m > 0.03) & (lum > 140)) | ((c[..., 0] > 200) & (c[..., 2] - c[..., 1] > 8)))   # bright light or pinkish glare, not a dark edge
    F[beam] = [255, 247, 214]
    # magenta the background can't reach from the frame's edges is seen through the windows: dark glass
    bgm = Image.fromarray(((m > 0.3) * 255).astype(np.uint8), 'L').copy()   # (a copy: Pillow 13 doesn't fill an array view)
    edge = [(x, y) for x in range(0, w, 3) for y in (0, 1, 2, h - 3, h - 2, h - 1)] + \
           [(x, y) for y in range(0, h, 3) for x in (0, 1, 2, w - 3, w - 2, w - 1)]
    for pt in edge:
        if bgm.getpixel(pt) == 255: ImageDraw.floodfill(bgm, pt, 128)
    win = (np.array(bgm) == 255) & (yy <= h * 0.5)   # (the windows: not the gap above the skids)
    F[win] = [40, 58, 64]; a[win] = 1
    a = a * np.clip((h - 8 - yy) / (h * 0.16), 0, 1)                      # the beam and ladder fade out at the bottom
    a = a * np.where(yy > h * 0.62, np.clip((xx - 4) / (w * 0.14), 0, 1), 1)   # and where the beam meets the left edge
    return np.dstack([F, a * 255]).astype(np.uint8)

fs = [unmix(f) for f in frames(f'{src}/heli_sheet.jpg') + frames(f'{src}/heli_ladder_sheet.jpg')]
h = min(f.shape[0] for f in fs); w = min(f.shape[1] for f in fs)
fs = [f[:h, :w] for f in fs]
alpha = np.max([f[..., 3] for f in fs], 0)
ys, xs = np.where(alpha > 8)
x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
fs = [Image.fromarray(f[y0:y1, x0:x1], 'RGBA') for f in fs]
fw, fh = fs[0].size
strip = Image.new('RGBA', (fw * len(fs), fh))
for i, f in enumerate(fs): strip.paste(f, (i * fw, 0))
strip.save(f'{out}/heli.webp', quality=86, method=6)
json.dump({'w': fw, 'h': fh, 'n': len(fs)}, open(f'{out}/heli.json', 'w'))
print('frames', len(fs), 'size', fw, fh)
