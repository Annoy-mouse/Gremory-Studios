"""Paint the bowtie badge off the Beekeeper truck's grille (Jessica, Dec 16: "can you remove the logo?").

Only the tall Beekeeper background shows the badge; the wide one shows the truck side-on with a plain round hood
ornament, which stays. The badge sits where the grille's centre bar crosses its horizontal bars, so each half is
filled by carrying its own bars in from the side, and the centre bar is filled from above and below.
Runs in place on web/assets/img/bg_beekeeper_port.webp and skips if the badge's red is already gone.
"""
import os
import numpy as np
from PIL import Image
from key_polish import APP

p = os.path.join(APP, 'web', 'assets', 'img', 'bg_beekeeper_port.webp')
P = np.asarray(Image.open(p).convert('RGB')).astype(float)
x0, x1, y0, y1, vx0, vx1 = 405, 450, 1584, 1608, 424, 434
red = (P[y0:y1, x0:x1, 0] - P[y0:y1, x0:x1, 1] > 22).sum()
if red < 50:
    print('badge already gone', red)
else:
    out = P.copy()
    for y in range(y0, y1):
        out[y, x0:vx0] = P[y, x0 - 3:x0].mean(0)
        out[y, vx1:x1] = P[y, x1:x1 + 3].mean(0)
    t = np.linspace(0, 1, y1 - y0)[:, None]
    for x in range(vx0, vx1):
        out[y0:y1, x] = P[y0 - 3:y0, x].mean(0) * (1 - t) + P[y1:y1 + 3, x].mean(0) * t
    Image.fromarray(out.astype(np.uint8)).save(p, quality=84)
    print('badge painted out', red)
