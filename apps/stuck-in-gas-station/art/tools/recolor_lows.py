"""Dec 28: the low symbols were nearly all red, yellow and grey. Shift only the red areas of two of them, so each
reads on its own colour: Snacks (L2) -> purple bag, Batteries (L3) -> blue cells. Yellow, metal, green slime and
ink are untouched, so running it again changes nothing. Applies to sym_<S>.webp and every parts/<S>/*.webp."""
import glob, numpy as np
from PIL import Image
W = __file__.rsplit('/', 3)[0] + '/web/assets/img/'
TARGET = {'L2': (285, 34), 'L3': (215, 22)}   # new hue, and how far into orange counts as the old red (degrees)
def shift(path, hue, upto):
    im = Image.open(path).convert('RGBA'); a = np.asarray(im).astype(np.float32) / 255
    rgb = a[..., :3]; mx = rgb.max(2); mn = rgb.min(2); d = mx - mn + 1e-6
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    s = d / (mx + 1e-6)
    red = ((h < upto) | (h > 340)) & (s > 0.45) & (mx > 0.25) & (a[..., 3] > 0)
    if not red.any(): return 0
    # rebuild those pixels at the new hue, same value and saturation
    hh = hue / 60; i = np.floor(hh) % 6; f = hh - np.floor(hh)
    v = mx; p = v * (1 - s); q = v * (1 - s * f); t = v * (1 - s * (1 - f))
    sel = [(v, t, p), (q, v, p), (p, v, t), (p, q, v), (t, p, v), (v, p, q)][int(i)]
    new = np.stack(sel, -1)
    rgb[red] = new[red]
    a[..., :3] = rgb
    Image.fromarray((a * 255).round().astype(np.uint8)).save(path, quality=92, method=6)
    return int(red.sum())
for S, (hue, upto) in TARGET.items():
    for p in [W + f'sym_{S}.webp'] + sorted(glob.glob(W + f'parts/{S}/*.webp')):
        print(S, p.rsplit('/', 1)[1], shift(p, hue, upto))
