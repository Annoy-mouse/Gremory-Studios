"""Dec 28: the comic-ink logo and reel frame (art/source/set2/logo_frame_*.jpg, one 2048 sheet on magenta).
Logo: from the slime version, keyed and trimmed -> web/assets/img/fx/logo_ink.webp
Frame: from the clean version (its painted drips would be cut by the window). The sheet's frame is drawn for a
5x3 grid; the game is 5x4, so the inner bars are removed and the side runs are lengthened by repeating two
stripe periods of the lower side runs (rows 1640-1760) four times. -> web/assets/img/frame/frame.webp
Prints the frame size and its window for js/frame.js."""
import sys, numpy as np
from PIL import Image
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from key_set2 import key

SRC = __file__.rsplit('/', 2)[0] + '/source/set2/'
OUT = __file__.rsplit('/', 3)[0] + '/web/assets/img/'

def keyed(path):
    rgb, a = key(path)
    return np.dstack([rgb, a * 255]).astype(np.uint8)

def trim(a, pad=6):
    ys, xs = np.where(a[..., 3] > 8)
    return a[max(0, ys.min() - pad):ys.max() + pad + 1, max(0, xs.min() - pad):xs.max() + pad + 1]

# logo
lg = keyed(SRC + 'logo_frame_slime.jpg')[:960]
lg[930:, :, 3] = 0                                   # the frame's lamp antennae start under the banner
lg = trim(lg)
Image.fromarray(np.ascontiguousarray(lg)).save(OUT + 'fx/logo_ink.webp', quality=92, method=6)
print('logo', lg.shape[1], lg.shape[0])

# frame
fr = keyed(SRC + 'logo_frame_clean.jpg')
X0, X1, Y0, Y1 = 238, 1810, 1163, 1879               # the window, inside the outer bars
fr[:990, :800, 3] = 0; fr[:990, 1150:, 3] = 0; fr[:900, :, 3] = 0   # the logo banner's tails, above the frame
fr[Y0:Y1, X0:X1, 3] = 0                              # the 5x3 inner bars go
fr[Y0:Y1, X0 - 4:X0 + 6, 3] = np.minimum(fr[Y0:Y1, X0 - 4:X0 + 6, 3], 255)
rep = fr[1640:1760]
fr = np.concatenate([fr[:1700], rep, rep, rep, rep, fr[1700:]])
add = 4 * 120
fr = fr[900:]                                        # under the logo
Y0 -= 900; Y1 = Y1 - 900 + add
ys, xs = np.where(fr[..., 3] > 8)
x0, y0 = max(0, xs.min() - 4), max(0, ys.min() - 4); print('bbox', xs.min(), xs.max(), ys.min(), ys.max())
fr = fr[y0:ys.max() + 5, x0:xs.max() + 5]
Image.fromarray(np.ascontiguousarray(fr)).save(OUT + 'frame/frame.webp', quality=92, method=6)
print('frame', fr.shape[1], fr.shape[0], 'window', X0 - x0, X1 - x0, Y0 - y0, Y1 - y0)
