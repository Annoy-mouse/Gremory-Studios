"""Edge clean-up for cut-out art (used by build_art.py and clean_spine.py).

The painted pieces were cut out of full paintings, so their edges carry a little of whatever was behind them:
a halo of the tile's panel colour round a symbol, dark night-sky blotches round the reel frame and tiles, a pale
blue rim down the Akita's side. These helpers take that off:

    remove_remnants  makes pixels near the cut edge transparent when their colour is one of the background colours
    decontaminate    gives every semi-transparent edge pixel the colour of the solid art next to it (no dark/blue halo)
    tighten          drops the faint haze outside the art and keeps a short, clean anti-aliased edge
"""
import cv2
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

NIGHT = [(18, 24, 44), (30, 38, 66), (12, 16, 30)]  # the backdrop's night sky, the usual leftover


def _arr(img):
    return np.asarray(img.convert('RGBA')).astype(np.float32)


def remove_remnants(img, colors, tol=38.0, reach=14, dark=None, hue_tol=12):
    """Clears background-coloured pixels connected to the outside, within `reach` px of the cut edge.
    colors: RGB tuples to treat as background. dark: also clear pixels darker than this value (0-255) that are
    more blue than red (night sky), however far in they reach from the edge."""
    a = _arr(img)
    rgb, al = a[..., :3], a[..., 3]
    outside = al < 8
    near = ndi.distance_transform_edt(~outside) <= reach
    like = np.zeros(al.shape, bool)
    hsv = cv2.cvtColor(np.clip(rgb, 0, 255).astype(np.uint8)[None].reshape(al.shape + (3,)), cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    for c in colors:
        like |= np.sqrt(((rgb - np.array(c, np.float32)) ** 2).sum(-1)) < tol
        ch = cv2.cvtColor(np.array([[c]], np.uint8), cv2.COLOR_RGB2HSV_FULL)[0, 0].astype(np.float32)
        if ch[1] > 120:  # a strong panel colour: anything of the same hue and saturation is the panel
            dh = np.abs(hsv[..., 0] - ch[0]); dh = np.minimum(dh, 256 - dh)
            like |= (dh < hue_tol) & (hsv[..., 1] > 130) & (hsv[..., 2] > 40)
    cand = near & like & ~outside
    if dark is not None:
        v = rgb.max(-1)
        cand |= (v < dark) & (rgb[..., 2] > rgb[..., 0] + 6) & ~outside
    # only what is connected to the outside (never holes inside the art)
    lab, _ = ndi.label(cand | outside)
    edge_labels = np.unique(lab[outside])
    kill = np.isin(lab, edge_labels[edge_labels > 0]) & cand
    al = np.where(kill, 0, al)
    a[..., 3] = al
    return Image.fromarray(a.round().astype(np.uint8))


def decontaminate(img, solid=235):
    """RGB of each partly transparent pixel <- RGB of the nearest (almost) solid pixel."""
    a = np.asarray(img.convert('RGBA')).copy()
    al = a[..., 3]
    src = (al < solid).astype(np.uint8)
    if src.all() or not src.any():
        return img
    _, labels = cv2.distanceTransformWithLabels(src, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(src == 0)
    lut = np.zeros((labels.max() + 1, 3), np.uint8)
    lut[labels[ys, xs]] = a[ys, xs, :3]
    fix = (al < solid) & (al > 0)
    a[fix, :3] = lut[labels[fix]]
    a[al == 0, :3] = lut[labels[al == 0]]  # transparent pixels too, so filtering at the edge never pulls in black
    return Image.fromarray(a)


def tighten(img, lo=48, hi=225):
    """alpha <- (alpha - lo) / (hi - lo): drops the faint haze, keeps a crisp anti-aliased edge."""
    a = np.asarray(img.convert('RGBA')).astype(np.float32)
    a[..., 3] = np.clip((a[..., 3] - lo) / (hi - lo), 0, 1) * 255
    return Image.fromarray(a.round().astype(np.uint8))


def drop_specks(img, min_area=60):
    """Removes small stray islands left over after the clean-up."""
    a = np.asarray(img.convert('RGBA')).copy()
    m = a[..., 3] > 20
    lab, n = ndi.label(m)
    if n == 0:
        return img
    sizes = ndi.sum(m, lab, range(1, n + 1))
    small = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s < min_area])
    a[small, 3] = 0
    return Image.fromarray(a)


def clean(img, colors=(), tol=38.0, reach=14, dark=None, lo=48, hi=225, specks=60, hue_tol=12):
    img = remove_remnants(img, list(colors) + NIGHT, tol, reach, dark, hue_tol)
    img = tighten(img, lo, hi)
    img = drop_specks(img, specks)
    return decontaminate(img)


def panel_color(tile):
    """The tile's panel colour: median of a ring just inside its border (clear of the symbol's ghost)."""
    a = np.asarray(tile.convert('RGBA'))
    h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy)) / w
    ring = (d > 0.15) & (d < 0.19) & (a[..., 3] > 250)
    return tuple(int(v) for v in np.median(a[ring][:, :3], 0))


def tile_inset(tile, color=None):
    return min(panel_inset(tile, color or panel_color(tile)).values())


def panel_inset(tile, color, start=0.19, thresh=62.0):
    """How far in from each side the tile's panel starts (fraction of the size): first pixel, walking out from the
    panel, that is clearly not panel colour, measured on several lines and taking the outermost clean run."""
    a = np.asarray(tile.convert('RGBA')).astype(np.float32)
    h, w = a.shape[:2]
    c = np.array(color, np.float32)
    insets = {}
    for side in ('left', 'right', 'top', 'bottom'):
        found = []
        for f in (0.3, 0.4, 0.5, 0.6, 0.7):
            n = w if side in ('left', 'right') else h
            for k in range(int(n * start), 0, -1):
                if side == 'left':
                    px = a[int(h * f), k]
                elif side == 'right':
                    px = a[int(h * f), w - 1 - k]
                elif side == 'top':
                    px = a[k, int(w * f)]
                else:
                    px = a[h - 1 - k, int(w * f)]
                if np.sqrt(((px[:3] - c) ** 2).sum()) > thresh:
                    found.append(k / n)
                    break
        insets[side] = float(np.median(found)) if found else 0.1
    return insets


def clean_tile(tile, color=None, panel=None, inset=None):
    """Repaints the tile's panel as a smooth radial gradient (no ghost of the symbol), optionally in another colour.
    inset: the panel's border width as a fraction of the size (measured when not given)."""
    tile = tile.convert('RGBA')
    color = color or panel_color(tile)
    if inset is None:
        v = sorted(panel_inset(tile, color).values())
        inset = (v[1] + v[2]) / 2  # the borders are even; the middle readings ignore a side the ghost got in the way of
    ins = {k: inset for k in ('left', 'right', 'top', 'bottom')}
    base = np.array(panel or color, np.float32)
    a = np.asarray(tile).astype(np.float32).copy()
    h, w = a.shape[:2]
    x0, x1 = ins['left'] * w + 1, w - 1 - ins['right'] * w - 1
    y0, y1 = ins['top'] * h + 1, h - 1 - ins['bottom'] * h - 1
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2 - (y1 - y0) * 0.08
    r = np.sqrt(((xx - cx) / ((x1 - x0) / 2)) ** 2 + ((yy - cy) / ((y1 - y0) / 2)) ** 2)
    light = np.clip(1.45 - 0.75 * r, 0.62, 1.45)[..., None]
    fill = np.clip(base * light, 0, 255)
    # soft inner shadow along the frame edge, for depth
    edge = np.minimum(np.minimum(xx - x0, x1 - xx), np.minimum(yy - y0, y1 - yy))
    shade = np.clip(edge / (w * 0.05), 0, 1)[..., None] * 0.35 + 0.65
    fill = fill * shade
    inside = (xx >= x0) & (xx <= x1) & (yy >= y0) & (yy <= y1)
    # keep the frame's own pixels that reach into the panel (corner scrollwork, the ring of lights)
    orig = a[..., :3]
    not_panel = np.sqrt(((orig - np.array(color, np.float32)) ** 2).sum(-1)) > 70
    dd = np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy)) / w
    corner = (np.minimum(xx, w - 1 - xx) < w * 0.2) & (np.minimum(yy, h - 1 - yy) < h * 0.2)
    keep = not_panel & ((dd < inset + 0.02) | (corner & (dd < 0.13)))
    keep = ndi.binary_opening(keep, iterations=1)
    inside &= ~keep
    edge = np.where(inside, ndi.distance_transform_edt(inside).astype(np.float32), 0)
    # blend in over the last 2 px so the frame's inner edge stays crisp
    feather = np.clip(edge / 2.0, 0, 1) * inside
    a[..., :3] = a[..., :3] * (1 - feather[..., None]) + fill * feather[..., None]
    a[..., 3] = np.where(inside, 255, a[..., 3])
    out = Image.fromarray(a.round().astype(np.uint8))
    out = remove_remnants(out, NIGHT, 40, int(w * 0.06), dark=70)
    return decontaminate(tighten(out, 30, 220))
