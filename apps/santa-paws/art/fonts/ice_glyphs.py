"""Icy glyph renderer (shared by the bitmap font builder and previews)."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage

def render_mask(font, ch, pad):
    l, t, r, b = font.getbbox(ch)
    w, h = max(1, r - l) + pad * 2, max(1, b - t) + pad * 2
    im = Image.new('L', (w, h), 0)
    ImageDraw.Draw(im).text((pad - l, pad - t), ch, font=font, fill=255)
    return im, l, t

def icy(mask, size, seed=0, icicles=True, snow_cap=True):
    """mask: L image of the glyph (with padding). Returns RGBA icy glyph."""
    rng = np.random.default_rng(seed)
    m = np.array(mask).astype(np.float32) / 255
    H, W = m.shape
    yy = np.mgrid[0:H, 0:W][0].astype(np.float32)
    solid = m > 0.5
    if not solid.any():
        return Image.new('RGBA', mask.size, (0, 0, 0, 0))
    ys = np.nonzero(solid.any(1))[0]
    y0, y1 = ys.min(), ys.max()
    t = np.clip((yy - y0) / max(1, y1 - y0), 0, 1)
    # ice fill: white top -> pale ice -> deep glacier blue at the bottom
    top, mid, bot = np.array([255, 255, 255]), np.array([186, 232, 255]), np.array([70, 150, 235])
    fill = np.where(t[..., None] < 0.45, top + (mid - top) * (t[..., None] / 0.45), mid + (bot - mid) * ((t[..., None] - 0.45) / 0.55))
    # bevel: distance inside the glyph -> lighter at the edges facing up-left, darker down-right
    dist = ndimage.distance_transform_edt(solid)
    edge = np.clip(1 - dist / (size * 0.06), 0, 1)
    gy, gx = np.gradient(ndimage.gaussian_filter(m, size * 0.02))
    light = np.clip(-(gx + gy) * size * 0.6, -1, 1)
    fill = fill + (light[..., None] * edge[..., None]) * 70
    # a glassy highlight streak across the upper third
    streak = np.exp(-((t - 0.28) / 0.07) ** 2) * (dist > size * 0.03)
    fill = fill + streak[..., None] * 55
    # crisp frost crystals sprinkled inside
    sp = (rng.random(m.shape) > 0.9993) & (dist > size * 0.05)  # a few clean crystals, not speckle
    sp = ndimage.binary_dilation(sp, structure=ndimage.generate_binary_structure(2, 1), iterations=max(1, int(size * 0.008)))
    fill = np.where(sp[..., None], 255, fill)
    fill = np.clip(fill, 0, 255)
    # snow cap: a lumpy white cap sitting on every upward-facing edge (thicker in places, like settled snow)
    capH = max(3, int(size * 0.075))
    top_edge = solid & ~np.roll(solid, 1, axis=0)
    top_edge[0] = solid[0]
    col = ndimage.gaussian_filter1d(rng.random(W), size * 0.05)
    col = (col - col.min()) / (col.max() - col.min() + 1e-6)
    reach = (0.45 + 0.75 * col) * capH
    cap = np.zeros_like(solid)
    for k in range(int(capH * 1.2) + 1):
        cap |= np.roll(top_edge, -k, axis=0) & (reach[None, :] > k)
    # it also hugs the top of the glyph a little (snow on the surface, not floating above it)
    for k in range(int(capH * 0.6)):
        cap |= np.roll(top_edge, k, axis=0) & solid
    cap = ndimage.binary_closing(cap, structure=np.ones((3, 3)), iterations=max(1, int(size * 0.01)))
    if not snow_cap:
        cap[:] = False  # currency signs stay clean: snow on their thin strokes made them hard to read
    cap_a = np.clip(ndimage.gaussian_filter(cap.astype(np.float32), 0.9) * 1.6, 0, 1)
    shade = np.clip((yy - (yy * 0 + y0)) / max(1, capH * 3), 0, 1)
    snow = np.array([250, 253, 255])[None, None, :] - (shade[..., None] * np.array([40, 26, 6]))
    # icicles: a few short drips hanging from the glyph's lowest edges
    bottom = solid & ~np.roll(solid, -1, axis=0)
    bottom &= yy > y0 + (y1 - y0) * 0.55
    cols = np.nonzero(bottom.any(0))[0]
    ice = np.zeros_like(solid)
    if icicles and len(cols):
        n = max(1, len(cols) // int(size * 0.35))
        for c in rng.choice(cols, size=min(n, len(cols)), replace=False):
            by = np.nonzero(bottom[:, c])[0].max()
            L = size * (0.08 + rng.random() * 0.08)
            w0 = size * 0.035
            for dy in range(int(L)):
                hw = w0 * (1 - dy / L)
                x0_, x1_ = int(c - hw), int(c + hw) + 1
                yy_ = by + dy
                if 0 <= yy_ < H:
                    ice[yy_, max(0, x0_):min(W, x1_)] = True
    ice_a = ndimage.gaussian_filter(ice.astype(np.float32), 0.7)
    ice_rgb = np.array([200, 238, 255])[None, None, :] + 0 * fill
    body = solid | (cap_a > 0.5) | (ice_a > 0.5)
    rgb = np.where((cap_a > 0.5)[..., None], snow, np.where((ice_a > 0.5)[..., None] & ~solid[..., None], ice_rgb, fill))
    alpha = np.clip(np.maximum(np.maximum(m, cap_a), ice_a), 0, 1)
    # outline: deep navy, thick; then a faint icy outer glow and a drop shadow
    ow = size * 0.085
    outer = ndimage.distance_transform_edt(~body)
    o_a = np.clip(ow + 0.8 - outer, 0, 1)
    glow = np.clip(1 - (outer - ow) / (size * 0.08), 0, 1) * 0.35 * (outer > ow)
    sh = np.roll(np.roll(o_a, int(size * 0.035), 0), int(size * 0.02), 1)
    sh = ndimage.gaussian_filter(sh, size * 0.02) * 0.55
    out = np.zeros((H, W, 4), np.float32)
    def over(rgb_, a_):
        a_ = a_[..., None]
        out[..., :3] = rgb_ * a_ + out[..., :3] * (1 - a_)
        out[..., 3:] = a_ + out[..., 3:] * (1 - a_)
    over(np.broadcast_to(np.array([2, 8, 30], np.float32), (H, W, 3)), sh)
    over(np.broadcast_to(np.array([170, 225, 255], np.float32), (H, W, 3)), glow)
    over(np.broadcast_to(np.array([10, 32, 78], np.float32), (H, W, 3)), o_a)
    over(rgb.astype(np.float32), alpha)
    # un-premultiply
    a = out[..., 3:]
    out[..., :3] = np.where(a > 0, out[..., :3] / np.maximum(a, 1e-6), 0)
    out[..., 3] = a[..., 0] * 255
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')
