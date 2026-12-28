"""Dec 28: the zombee as one drawing. The parts puppet (key_mascot2.py) looked assembled and its legs were short,
so the full front view from the mascot sheet (zb/pup/front.webp) is now the body, legs and face, with only the
wings separate so they can flap. This cuts the drawn wings out of the front view -> zb/pup/bee_body.webp.
Wing zones are the areas beside the head above the legs; leg pixels (brown) and their ink are kept."""
import numpy as np
from PIL import Image
from scipy import ndimage as nd
P = __file__.rsplit('/', 3)[0] + '/web/assets/img/zb/pup/'
a = np.asarray(Image.open(P + 'front.webp').convert('RGBA')).copy()
H, W = a.shape[:2]
r, g, b = [a[..., i].astype(int) for i in range(3)]
yy, xx = np.mgrid[0:H, 0:W]
zone = ((xx < 117) | (xx > 251)) & (yy < 205) & ~((yy < 62) & (xx > 85) & (xx < 282))   # antennae stay
brown = (r > 80) & (r > g + 15) & (g > b) & (r < 230) & (b < 120)
leg = nd.binary_dilation(brown & (yy > 150), iterations=4)
kill = zone & ~leg
a[kill, 3] = 0
# drop specks left floating where a wing was
lab, n = nd.label(a[..., 3] > 20)
if n > 1:
    sizes = nd.sum(np.ones_like(lab), lab, range(1, n + 1))
    keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s > 400])
    a[~keep, 3] = 0
Image.fromarray(a).save(P + 'bee_body.webp', quality=92, method=6)
for f in ('wingL', 'wingR'):
    print(f, Image.open(P + f + '.webp').size)
print('ok', W, H)
