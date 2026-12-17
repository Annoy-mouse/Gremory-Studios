"""Cut the sky masks for the base background (Dec 17): flood-fills the painted sky between the bold outlines,
above the horizon, so the drifting clouds and far zombees only show over sky. Writes web/assets/img/sky_mask_<land|port>.webp
(alpha = sky) plus a .png and a _prev.jpg check image beside it; delete those two after checking."""
import sys, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
def mk(src, out, seeds, horizon, dark=60, cut=()):
    im = Image.open(src).convert('RGB'); W,H = im.size
    a = np.asarray(im).astype(np.float32)
    lum = a @ [0.299,0.587,0.114]
    wall = lum < dark
    wall = ndimage.binary_dilation(wall, iterations=3)
    wall[int(H*horizon):,:] = True
    lab, n = ndimage.label(~wall)
    keep = set(lab[int(y*H), int(x*W)] for x,y in seeds) - {0}
    m = np.isin(lab, list(keep))
    holes = ndimage.binary_fill_holes(m) & ~m
    hl, hn = ndimage.label(holes)
    sizes = ndimage.sum(holes, hl, range(1, hn+1))
    small = [i+1 for i,sz in enumerate(sizes) if sz < W*H*0.002]
    m = m | np.isin(hl, small)
    m = ndimage.binary_closing(m, iterations=4)
    for x0,y0,x1,y1 in cut: m[int(y0*H):int(y1*H), int(x0*W):int(x1*W)] = False
    img = Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(W/400))
    img.save(out.replace('.webp','.png'))
    small = img.resize((W//2, H//2), Image.LANCZOS)
    Image.merge('LA',(small, small)).convert('RGBA').save(out, quality=80)
    # preview
    p = im.copy(); red = Image.new('RGB', im.size, (255,0,0)); p = Image.composite(red, p, img.point(lambda v: v//2)); p.resize((W//2,H//2)).save(out.replace('.webp','_prev.jpg'))
    print(out, m.mean())
import os
B=os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../web/assets/img/')
mk(B+'bg_base_land.webp',B+'sky_mask_land.webp',[(0.5,0.05),(0.45,0.3),(0.6,0.4),(0.95,0.03),(0.62,0.1)],0.49)
mk(B+'bg_base_port.webp',B+'sky_mask_port.webp',[(0.5,0.05),(0.3,0.42),(0.7,0.3),(0.95,0.05),(0.1,0.03)],0.49, cut=[(0.645,0.268,0.83,0.35),(0.725,0.34,0.75,0.5)])
