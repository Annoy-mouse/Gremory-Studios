"""Frost board frame (blue wooden doghouse, ice and icicles, silver swirls, fairy lights, snowdrift) for the 6 x 4 reels.

    python build_frost_board.py        (needs Pillow, numpy)

The supplied layers (art/board/frost/original: frame.png, ice.png, ornaments.png, all on the same 1670 x 941 canvas)
have a window of 873 x 508 px, wider than the 6:4 board. Like build_board.py, the plain wood of the two posts
(between the side paw medallions and the bottom rail) is lengthened by EXTRA rows instead of squashing the art; the
ice below the window moves down with the rail.

Of the supplied ornaments only the two silver swirls on the bottom rail are used (baked into the frame); the post
sparkles and snowflakes are left out. Instead each post is wrapped in a spiral of fairy lights (drawn here), and the
bottom of the frame sits in a snowdrift painted in the village background's snow colours.

Writes src/assets/board-frost/: frame.webp (behind the reels), grid.webp, ice.webp, lights.webp, drift.webp (in front)
and board.json: size, opening = the window, medallions, bulbs (centre + colour) and icicle tips, in output pixels.
"""
import json
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'frost', 'original')
OUT = os.path.abspath(os.path.join(HERE, '..', '..', 'src', 'assets', 'board-frost'))
OPEN = (398, 283, 1271, 791)           # the window in the supplied frame (x0, y0, x1, y1)
COLS, ROWS = 6, 4
need_h = round((OPEN[2] - OPEN[0]) * ROWS / COLS)
EXTRA = need_h - (OPEN[3] - OPEN[1])   # rows to add
BAND = (540, 740)                      # plain post wood, between the side medallions and the bottom rail
ICE_SPLIT = 600                        # the ice layer is empty here: everything below moves down with the rail
SWIRLS_FROM = 800                      # the ornament layer's rail swirls start below this row (the rest is unused)
MEDALLIONS = [(835, 62), (333, 440), (1338, 440), (836, 850)]   # paw medallion centres (source px)
MEDAL_R = 50
MIRROR_X = 835.5                       # the frame's centre line
PLANK = (292, 376)                     # the left post's plank (x); the right post's is its mirror
PAD = 30                               # transparent rows on top, so the ice cap doesn't touch the edge
BOTTOM = 40                            # transparent rows below, for the snowdrift to fade out in
SCALE = 2                              # drawn larger than the source on HD screens: upscale + sharpen
GRID = (186, 214, 245, 70)             # icy grid lines

# fairy lights: a spiral round each post, seen from the front (lengthened source rows)
SPIRALS = [(300, 384), (506, 826)]     # above and below the side medallion
PITCH = 120                            # rows per turn
BULBS_PER_TURN = 3
BULB_COLOURS = [(255, 232, 178), (176, 218, 255)]   # warm white, ice blue (alternating)
WIRE = (34, 52, 58, 255)

# snowdrift (lengthened source rows): the frame's bottom edge is at ~984
DRIFT_X = (110, 1561)                  # it fades out towards these ends
SNOW_TOP = (246, 250, 255)             # the background's snow: bright crest, pale body, blue shade
SNOW_MID = (224, 233, 254)
SNOW_LOW = (192, 208, 251)


def ymap(y):
    """a source row -> its row on the lengthened canvas (before PAD / SCALE)"""
    if y <= BAND[0]:
        return y
    if y >= BAND[1]:
        return y + EXTRA
    return BAND[0] + (y - BAND[0]) * (BAND[1] - BAND[0] + EXTRA) / (BAND[1] - BAND[0])


def to_out(x, y):
    """lengthened source px -> output px"""
    return x * SCALE, (y + PAD) * SCALE


def lengthen(im):
    W, H = im.size
    top = im.crop((0, 0, W, BAND[0]))
    mid = im.crop((0, BAND[0], W, BAND[1])).resize((W, BAND[1] - BAND[0] + EXTRA), Image.LANCZOS)
    bot = im.crop((0, BAND[1], W, H))
    out = Image.new('RGBA', (W, H + EXTRA), (0, 0, 0, 0))
    out.paste(top, (0, 0)); out.paste(mid, (0, BAND[0])); out.paste(bot, (0, BAND[0] + mid.size[1]))
    return out


def shift_below(im, row):
    W, H = im.size
    out = Image.new('RGBA', (W, H + EXTRA), (0, 0, 0, 0))
    out.paste(im.crop((0, 0, W, row)), (0, 0))
    out.paste(im.crop((0, row, W, H)), (0, row + EXTRA))
    return out


def finish(im):
    """pad top and bottom, upscale and sharpen"""
    W, H = im.size
    out = Image.new('RGBA', (W, H + PAD + BOTTOM), (0, 0, 0, 0)); out.paste(im, (0, PAD))
    out = out.resize((W * SCALE, out.size[1] * SCALE), Image.LANCZOS)
    return out.filter(ImageFilter.UnsharpMask(radius=1.6, percent=70, threshold=2))


def finish_clean(im):
    """as finish(), but for the soft snow and ice: upscaled premultiplied (no dark fringe), with the ragged hairline of
    the source's edge rebuilt as one clean anti-aliased outline, the pixel grain calmed, and no sharpening (which made
    the edge and the sparkle look jagged)"""
    W, H = im.size
    out = Image.new('RGBA', (W, H + PAD + BOTTOM), (0, 0, 0, 0)); out.paste(im, (0, PAD))
    a = np.array(out, np.float32) / 255
    rgb = a[..., :3] * a[..., 3:4]                                   # premultiply
    big = (W * SCALE, out.size[1] * SCALE)
    up = lambda ch: np.array(Image.fromarray(ch).resize(big, Image.BICUBIC), np.float32)
    al = up((a[..., 3] * 255).astype(np.uint8)) / 255
    pm = np.dstack([up((rgb[..., i] * 255).astype(np.uint8)) / 255 for i in range(3)])
    # the outline: smooth the coverage, then pull it back to a crisp ~1.5 px ramp around the half-way line
    soft = np.array(Image.fromarray((al * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.2 * SCALE / 2)), np.float32) / 255
    edge = np.clip((soft - 0.5) * 3.2 + 0.5, 0, 1)
    edge = edge * edge * (3 - 2 * edge)
    alpha = np.where(al > 0.98, al, edge)                            # solid inside keeps its own coverage
    col = pm / np.maximum(al[..., None], 1e-3)                       # un-premultiply
    # fill colour out to the new edge (a blurred, coverage-weighted colour) where the source had little coverage
    wsum = np.array(Image.fromarray((al * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4 * SCALE)), np.float32) / 255
    blur_pm = np.dstack([np.array(Image.fromarray((pm[..., i] * 255).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4 * SCALE)), np.float32) / 255 for i in range(3)])
    fill = blur_pm / np.maximum(wsum[..., None], 1e-3)
    t = np.clip(al[..., None] / 0.6, 0, 1)
    col = col * t + fill * (1 - t)
    # calm the grain: a light blur mixed back in, so the sparkle reads as soft glints instead of pixel noise
    c8 = Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8))
    calm = np.array(c8.filter(ImageFilter.GaussianBlur(1.1 * SCALE / 2)), np.float32) / 255
    col = np.clip(col, 0, 1) * 0.45 + calm * 0.55
    return Image.fromarray(np.dstack([col * 255, alpha * 255]).clip(0, 255).astype(np.uint8), 'RGBA')


RAIL_END = 388                         # the bottom rail's snow stops against the inside of each post (source x)
RAIL_ROWS = (760, 941)                 # the bottom rail's snow (source rows)


def trim_rail_ends(im):
    """take off the lumps of snow and icicles hanging over the frame's bottom corners: the rail's snow now ends in a
    rounded cap against each post"""
    a = np.array(im)
    al = a[..., 3].astype(np.float32)
    H, W = al.shape
    ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
    keep = np.ones((H, W), np.float32)
    # the band's centre and half-height just inside the end, to shape the cap
    probe = RAIL_END + 30
    rows = np.where(al[RAIL_ROWS[0]:RAIL_ROWS[1], probe] > 128)[0] + RAIL_ROWS[0]
    cy, hh = (rows.min() + rows.max()) / 2, (rows.max() - rows.min()) / 2
    R = hh * 1.1
    for end, sign in ((RAIL_END, 1), (2 * MIRROR_X - RAIL_END, -1)):
        d = (xs - end) * sign                                        # px inside the rail from its end
        inside = np.clip(1 - (R - d) / R, 0, 1)                      # 0 at the end .. 1 one radius in
        allowed = hh * 1.15 * np.sqrt(np.clip(1 - (1 - inside) ** 2, 0, 1))
        cap = np.clip((allowed - np.abs(ys - cy)) / 1.5 + 0.5, 0, 1)
        cap = np.where(d >= R, 1.0, np.where(d <= 0, 0.0, cap))
        region = (ys >= RAIL_ROWS[0]) & ((xs - end) * sign < R)
        keep = np.where(region, np.minimum(keep, cap), keep)
    a[..., 3] = (al * keep).astype(np.uint8)
    return Image.fromarray(a, 'RGBA')


def no_rail_snow(im):
    """the bottom rail is left bare: everything in the ice layer below the window (the rail's snow and the lumps on the
    bottom corners) is taken out; the roof's snow and icicles stay"""
    a = np.array(im)
    a[ICE_SPLIT:, :, 3] = 0
    return Image.fromarray(a, 'RGBA')


def load(name, size):
    im = Image.open(os.path.join(SRC, name)).convert('RGBA')
    if im.size != size:                # the layers are 1670 x 941 / 942: crop or pad to the frame's canvas
        c = Image.new('RGBA', size, (0, 0, 0, 0)); c.paste(im, (0, 0)); im = c
    return im


frame_src = Image.open(os.path.join(SRC, 'frame.png')).convert('RGBA')
SIZE = frame_src.size
# the rail swirls only (the post sparkles and snowflakes are left out), moved down with the rail
orn = load('ornaments.png', SIZE)
orn.paste((0, 0, 0, 0), (0, 0, SIZE[0], SWIRLS_FROM))
frame_long = Image.alpha_composite(lengthen(frame_src), shift_below(orn, SWIRLS_FROM))
frame = finish(frame_long)
ice_long = shift_below(no_rail_snow(load('ice.png', SIZE)), ICE_SPLIT)
ice = finish_clean(ice_long)
OW, OH = frame.size

# ---- fairy lights ---------------------------------------------------------------------------------------------------
SS = 3                                 # supersampling for the wire and bulbs
lights_big = Image.new('RGBA', (OW * SS, OH * SS), (0, 0, 0, 0))
d = ImageDraw.Draw(lights_big)
bulbs = []


def post_spiral(mirror):
    def X(x):
        return 2 * MIRROR_X - x if mirror else x
    cx, r = (PLANK[0] + PLANK[1]) / 2, (PLANK[1] - PLANK[0]) / 2 + 3
    n = 0
    for top, bottom in SPIRALS:
        y = top
        while y < bottom:
            # the front half of one turn: from the post's left edge down to its right edge (the back half is hidden)
            pts = []
            for i in range(41):
                th = math.pi * i / 40
                yy = y + PITCH * th / (2 * math.pi)
                if yy > bottom:
                    break
                pts.append(to_out(X(cx - r * math.cos(th)), yy))
            if len(pts) > 1:
                d.line([(px * SS, py * SS) for px, py in pts], fill=WIRE, width=int(2.8 * SCALE * SS), joint='curve')
            for k in range(1, BULBS_PER_TURN + 1):
                th = math.pi * k / (BULBS_PER_TURN + 1)
                yy = y + PITCH * th / (2 * math.pi)
                if yy > bottom - 6:
                    continue
                bx, by = to_out(X(cx - r * math.cos(th)), yy)
                colour = BULB_COLOURS[n % 2]
                n += 1
                # a small capsule bulb hanging from the wire, with a darker socket and a bright highlight
                w, h = 9 * SCALE * SS, 13 * SCALE * SS
                X0, Y0 = bx * SS, by * SS
                d.rounded_rectangle([X0 - w * 0.45, Y0 - h * 0.15, X0 + w * 0.45, Y0 + h * 0.2], radius=w * 0.2, fill=(60, 72, 70, 255))
                d.ellipse([X0 - w / 2, Y0, X0 + w / 2, Y0 + h], fill=colour + (255,))
                d.ellipse([X0 - w * 0.22, Y0 + h * 0.18, X0 + w * 0.08, Y0 + h * 0.5], fill=(255, 255, 255, 220))
                bulbs.append({'x': round(bx, 1), 'y': round(by + 7.5 * SCALE, 1), 'colour': '#%02x%02x%02x' % colour})
            y += PITCH


post_spiral(False)
post_spiral(True)
lights = lights_big.resize((OW, OH), Image.LANCZOS)

# ---- snowdrift ------------------------------------------------------------------------------------------------------
fa = np.array(frame_long)[..., 3]
frame_bottom = max(y for y in range(fa.shape[0]) if (fa[y] > 128).sum() > 600)   # the rail's bottom edge


def drift_top(x):
    """the drift's upper outline (lengthened source rows): soft mounds over the post feet, a gentle dip under the
    bottom medallion, long slow swells, sloping away beyond the frame; no small wiggles"""
    feet = [323, 2 * MIRROR_X - 323]
    mound = sum(18 * math.exp(-((x - f) / 95) ** 2) for f in feet)
    rail = 8 * math.exp(-((x - MIRROR_X) / 140) ** 2)
    edge = min(x - DRIFT_X[0], DRIFT_X[1] - x)
    slope = (max(0.0, 1 - edge / 220) ** 2) * 34                     # the ends ease away
    swell = 4 * math.sin(x / 61.0 + 0.4) + 2.5 * math.sin(x / 151.0 + 2.1)
    return frame_bottom - 9 - mound + rail + slope - swell


SS_D = 2                                                            # supersampled, for a perfectly smooth edge
DW, DH = OW * SS_D, OH * SS_D
ys, xs = np.mgrid[0:DH, 0:DW].astype(np.float32)
sx = (xs[0] + 0.5) / (SCALE * SS_D)                                 # lengthened source x for each column
top = np.array([drift_top(x) for x in sx], dtype=np.float32)
top_out = (top + PAD) * SCALE * SS_D
depth = (ys - top_out[None, :]) / SS_D                              # px below the outline (output px)
alpha = np.clip(depth / 1.2 + 0.5, 0, 1)
edge = np.minimum(sx - DRIFT_X[0], DRIFT_X[1] - sx)
fade = np.clip(edge / 110, 0, 1); alpha *= (fade * fade * (3 - 2 * fade))[None, :]
yb = np.clip((DH - ys) / (BOTTOM * SCALE * SS_D * 1.4), 0, 1); alpha *= yb * yb * (3 - 2 * yb)
# colour: a bright crest catching the light, a pale body, a cool blue shade lower down
t1 = np.clip(depth / (14 * SCALE), 0, 1)[..., None]
t2 = np.clip((depth - 10 * SCALE) / (70 * SCALE), 0, 1)[..., None]
t1 = t1 * t1 * (3 - 2 * t1); t2 = t2 * t2 * (3 - 2 * t2)
col = np.array(SNOW_TOP, np.float32) * (1 - t1) + np.array(SNOW_MID, np.float32) * t1
col = col * (1 - t2) + np.array(SNOW_LOW, np.float32) * t2
# soft form: the outline's slope (smoothed) lights the left of each swell and shades the right, fading with depth
sl = np.gradient(top) * SS_D
sl = np.convolve(sl, np.ones(31) / 31, mode='same')
col = col - (np.clip(sl, -1.5, 1.5) * 9)[None, :, None] * (1 - t2)
# a thin bright rim right on the crest
rim = np.exp(-((depth - 1.5 * SCALE) / (1.6 * SCALE)) ** 2)[..., None]
col = col * (1 - 0.6 * rim) + np.array((255, 255, 255), np.float32) * 0.6 * rim
# very broad, faint variation (no blotches)
rng = np.random.default_rng(7)
broad = np.array(Image.fromarray((rng.random((DH // 64 + 2, DW // 64 + 2)) * 255).astype(np.uint8)).resize((DW, DH), Image.BICUBIC), np.float32)
col = col + ((broad - 128) / 128 * 2.5)[..., None]
d_hi = Image.fromarray(np.dstack([np.clip(col, 0, 255), alpha * 255]).astype(np.uint8), 'RGBA')
drift_im = d_hi.resize((OW, OH), Image.LANCZOS)
# glints: a few small soft sparkles, mostly near the crest
dd = depth[::SS_D, ::SS_D]
pts = np.zeros((OH, OW), np.float32)
cand = np.argwhere((dd > 3 * SCALE) & (dd < 40 * SCALE) & (alpha[::SS_D, ::SS_D] > 0.95))
for k in rng.choice(len(cand), size=min(140, len(cand)), replace=False):
    y, x = cand[k]
    pts[y, x] = rng.uniform(0.5, 1.0) * (1 - dd[y, x] / (40 * SCALE)) ** 0.5
soft_pts = np.array(Image.fromarray((pts * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.1 * SCALE / 2)), np.float32)
soft_pts = np.clip(soft_pts / max(soft_pts.max(), 1) * 255, 0, 255)
gl = np.zeros((OH, OW, 4), np.uint8); gl[..., :3] = 255; gl[..., 3] = soft_pts.astype(np.uint8)
drift_im = Image.alpha_composite(drift_im, Image.fromarray(gl, 'RGBA'))
depth = dd
# a soft blue contact shadow on the wood just above the snow line (only where the frame is)
fr_out = np.array(frame)[..., 3].astype(np.float32) / 255
above = -depth
shadow_a = np.where((above > 0) & (above < 16 * SCALE), (1 - above / (16 * SCALE)) ** 2 * 0.4, 0) * fr_out
shadow = np.zeros((OH, OW, 4), np.uint8)
shadow[..., 0], shadow[..., 1], shadow[..., 2] = 34, 58, 110
shadow[..., 3] = (shadow_a * 255).astype(np.uint8)
drift_im = Image.alpha_composite(Image.fromarray(shadow, 'RGBA'), drift_im)

# ---- icicle tips (for glints and drips): the lowest points of the hanging ice above the window ---------------------
ia = np.array(ice_long)[..., 3]
low = np.array([max((y for y in range(ICE_SPLIT) if ia[y, x] > 150), default=-1) for x in range(SIZE[0])])
tips = []
for x in range(12, SIZE[0] - 12):
    y = low[x]
    if y < 0 or y != low[x - 12:x + 13].max():
        continue
    if y - min(low[x - 12], low[x + 12]) < 14:                    # must hang clearly below its neighbours
        continue
    if tips and x - tips[-1][0] < 15:
        continue
    tips.append((int(x), int(y)))
tips_out = [[round(v, 1) for v in to_out(x, y)] for x, y in tips]

# ---- grid lines on the cells ----------------------------------------------------------------------------------------
grid = Image.new('RGBA', frame.size, (0, 0, 0, 0)); g = ImageDraw.Draw(grid)
x0, y0, x1 = OPEN[0] * SCALE, (OPEN[1] + PAD) * SCALE, OPEN[2] * SCALE; y1 = y0 + need_h * SCALE
cw, ch = (x1 - x0) / COLS, (y1 - y0) / ROWS
for c in range(1, COLS):
    x = round(x0 + c * cw); g.line([(x, y0), (x, y1)], fill=GRID, width=2 * SCALE)
for r in range(1, ROWS):
    y = round(y0 + r * ch); g.line([(x0, y), (x1, y)], fill=GRID, width=2 * SCALE)

os.makedirs(OUT, exist_ok=True)
for name, im in (('frame', frame), ('grid', grid), ('ice', ice), ('lights', lights), ('drift', drift_im)):
    im.save(os.path.join(OUT, f'{name}.webp'), 'WEBP', quality=92, method=6, alpha_quality=100)
json.dump({'size': [OW, OH], 'opening': [x0, y0, x1, y1],
           'medallions': [[round(v, 1) for v in to_out(x, ymap(y))] + [MEDAL_R * SCALE] for x, y in MEDALLIONS],
           'bulbs': bulbs, 'tips': tips_out}, open(os.path.join(OUT, 'board.json'), 'w'), indent=1)

# a still preview of all layers
prev = Image.new('RGBA', frame.size, (20, 26, 48, 255))
prev.paste((12, 20, 40, 255), (x0, y0, x1, y1))
for im in (frame, grid, lights, ice, drift_im):
    prev = Image.alpha_composite(prev, im)
prev.convert('RGB').resize((OW // SCALE, OH // SCALE), Image.LANCZOS).save(os.path.join(HERE, 'frost', 'preview.png'))
print('opening', x0, y0, x1, y1, 'extra rows', EXTRA, 'bulbs', len(bulbs), 'tips', len(tips), 'frame bottom', frame_bottom)
