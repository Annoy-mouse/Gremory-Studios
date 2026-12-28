"""Dec 28: the can's open state (parts/L1/open.webp) still had the peeled lid hinged on it, so when the loose lid
flew off there were two lids. Rebuild the open state: the calm can's rim with an empty dark opening inside it.
Reads the calm piece and the hinged original (art/source/set2/L1_open_hinged_backup.webp)."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
R = __file__.rsplit('/', 3)[0]
calm = np.asarray(Image.open(R + '/web/assets/img/parts/L1/calm.webp').convert('RGBA')).astype(np.float32)
CX, CY, ORX, ORY = 255, 158, 129, 50          # the rim's outer ellipse
IRX, IRY, ICY = 108, 36, 160                   # the opening
def ell(rx, ry, cy, grow=0):
    m = Image.new('L', (512, 512), 0)
    ImageDraw.Draw(m).ellipse([CX - rx - grow, cy - ry - grow, CX + rx + grow, cy + ry + grow], fill=255)
    return np.asarray(m.filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32) / 255
inner = ell(IRX, IRY, ICY)
out = calm.copy()
# the opening: dark, lighter at the back wall, with a soft shadow under the front rim
yy, xx = np.mgrid[0:512, 0:512]
t = np.clip((yy - (ICY - IRY)) / (2 * IRY), 0, 1)[..., None]
col = (1 - t) * np.array([70, 60, 70]) + t * np.array([18, 14, 20])
rgb = out[..., :3] * (1 - inner[..., None]) + col * inner[..., None]
# ink edge of the opening
edge = np.clip(ell(IRX + 2, IRY + 2, ICY) - ell(IRX - 2, IRY - 2, ICY), 0, 1)
rgb = rgb * (1 - edge[..., None]) + np.array([16, 10, 14]) * edge[..., None]
out[..., :3] = rgb
Image.fromarray(out.clip(0, 255).astype(np.uint8)).save(R + '/web/assets/img/parts/L1/open.webp', quality=92, method=6)
print('ok')
