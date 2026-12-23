"""Key Jessica's bonus menu hero pictures (art/source/heroes/*.jpg, 2000x2000 on #FF00FF) into
web/assets/img/hero_<mode>.webp (768x768, trimmed to the art and centred), drawn over each Bonus card's scene.

The Bloom Season picture has a soft orange glow painted into the magenta. The art is found by flood-filling the
background up to the black ink outlines; outside it, bright hazy pixels (pinkish, or smooth with no ink) are cut
away, and any gap fully enclosed by art is kept. Needs numpy, Pillow and scipy."""
import os
import numpy as np
from PIL import Image
from scipy import ndimage
from key_dec22 import key
from key_polish import APP
from dehaze import dehaze

SRC = os.path.join(APP, 'art', 'source', 'heroes')
OUT = os.path.join(APP, 'web', 'assets', 'img')
SIZE = 768

def haze_alpha(path, ink_lum=70, gap=3, flat=14):
    src = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    R, G, B = src[..., 0], src[..., 1], src[..., 2]
    lum = 0.3 * R + 0.59 * G + 0.11 * B
    ink = ndimage.binary_dilation(lum < ink_lum, iterations=gap)
    lab, _ = ndimage.label(~ink)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    art = ~np.isin(lab, edge[edge > 0])
    art = ndimage.binary_opening(art, iterations=2)
    lab2, n2 = ndimage.label(art); sizes = ndimage.sum(art, lab2, range(1, n2 + 1))
    art = ndimage.binary_erosion(np.isin(lab2, 1 + np.flatnonzero(sizes > 400)), iterations=gap - 1)
    m1 = ndimage.uniform_filter(lum, 9); std = np.sqrt(np.clip(ndimage.uniform_filter(lum ** 2, 9) - m1 ** 2, 0, None))
    remove = ndimage.binary_opening(~art & (R > 190) & ((B > G - 70) | (std < flat)), iterations=1)
    remove &= ~ndimage.binary_fill_holes(~remove)
    return 1 - ndimage.gaussian_filter(remove.astype(np.float32), 1.2)

for f in sorted(os.listdir(SRC)):
    path = os.path.join(SRC, f)
    im = dehaze(key(path))
    if 'bloom' in f:
        px = np.asarray(im).copy()
        px[..., 3] = (px[..., 3] * haze_alpha(path)).astype(np.uint8)
        im = Image.fromarray(px)
    a = im.getchannel('A').point(lambda v: 255 if v > 40 else 0)
    im = im.crop(a.getbbox())
    k = SIZE * 0.96 / max(im.size)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    o = Image.new('RGBA', (SIZE, SIZE)); o.alpha_composite(im, ((SIZE - im.width) // 2, (SIZE - im.height) // 2))
    p = os.path.join(OUT, f.rsplit('.', 1)[0] + '.webp'); o.save(p, 'WEBP', quality=88, method=6)
    print(p, os.path.getsize(p))
