"""Board frame (wooden doghouse, snow, grid) for the 6 x 4 reels.

    python build_board.py

The supplied frame's opening (877 x 508 px) is wider than the 6:4 board, so the plain middle of the two posts
(and the snow layer with it) is lengthened by EXTRA rows instead of squashing the art. The grid is redrawn to land
exactly on the cells, in the supplied grid's colour. Writes src/assets/board/{frame,snow,grid}.webp + board.json.
"""
import json
import os

from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, '..', '..', 'src', 'assets', 'board'))
OPEN = (397, 284, 1274, 792)          # the window in the supplied frame (x0, y0, x1, y1)
COLS, ROWS = 6, 4
need_h = round((OPEN[2] - OPEN[0]) * ROWS / COLS)
EXTRA = need_h - (OPEN[3] - OPEN[1])  # rows to add
BAND = (600, 640)                      # plain post wood, between the paw medallions and the bottom rail
PAD = 30                               # transparent rows added on top, so the snow cap no longer touches the edge
MEDAL = (835, 61, 48)                  # the paw medallion on the ridge: centre x, y and radius (source px)
MEDAL_GAP = 0                          # the wire rests on the rim
ROOF_ROWS = 330                        # the roof snow lies in the top rows of the snow image
EXTRA_SNOW = 8                         # extra snow depth along the roof (px, source scale)
RIDGE_SNOW = 14                        # and more over the ridge
SCALE = 2                              # the art is drawn larger than its source on HD screens: upscale + sharpen


def round_cap(im):
    """More snow on the roof, with a natural outline. The supplied snow is cut flat along the image's top edge over the
    roof peak, and its outline is thin. Pad PAD rows on top, trace the top of the roof snow column by column, build a
    smooth, gently lumpy outline above it (thicker over the ridge, tapering to the eaves), then stretch each column's
    snow up to that outline - the snow's own texture is reused, so it still looks painted - and soften the new edge."""
    import math
    W, H = im.size
    out = Image.new('RGBA', (W, H + PAD), (0, 0, 0, 0)); out.paste(im, (0, PAD))
    a = out.getchannel('A'); px = a.load()
    top, bot = {}, {}
    for x in range(W):
        t = next((y for y in range(PAD + ROOF_ROWS) if px[x, y] > 40), None)
        if t is None:
            continue
        top[x] = t
        bot[x] = next((y for y in range(t + 4, t + 90) if px[x, y] < 40), t + 90)
    xs = sorted(top)
    lo, hi = xs[0], xs[-1]

    def window(f, x, n):
        return [f[i] for i in range(x - n, x + n + 1) if i in f]

    peak = (lo + hi) / 2
    env = {x: min(window(top, x, 18)) for x in xs}                    # upper envelope (fills the dips)
    env = {x: sum(v := window(env, x, 40)) / len(v) for x in xs}      # rounded
    near = {x: sum(v := window(top, x, 5)) / len(v) for x in xs}      # the painted outline, lightly smoothed
    # over the ridge the rounded envelope (it fills the flat cut); elsewhere the painted outline, so the lumps
    # stay separate mounds and their rims don't end up inside the snow
    sm = {x: (lambda w: env[x] * w + near[x] * (1 - w))(math.exp(-((x - peak) / 190) ** 2)) for x in xs}
    target = {}
    for x in xs:
        taper = min(1.0, (x - lo) / 60, (hi - x) / 60)                # no extra at the very ends of the eaves
        ridge = math.exp(-((x - peak) / 260) ** 2)                    # deeper drift over the ridge
        lumps = 0.5 + 0.5 * math.sin(x / 47.0) * math.sin(x / 113.0 + 1.3)
        extra = (EXTRA_SNOW + RIDGE_SNOW * ridge + 5 * lumps) * max(0.0, taper)
        # near the ends the outline eases back to the painted one (the envelope would square the eaves off)
        target[x] = min(top[x], round(top[x] - (top[x] - (sm[x] - extra)) * max(0.0, taper)))
    depth = {x: bot[x] - top[x] for x in xs}
    depth = {x: min(window(depth, x, 14)) for x in xs}                # an even stretch band (no seams)
    for x in xs:
        t, T = top[x], target[x]
        b = t + depth[x]
        if T >= t:
            continue
        col = out.crop((x, t, x + 1, b)).resize((1, b - T), Image.LANCZOS)
        out.paste(col, (x, T))
    # soften the new top edge
    a = out.getchannel('A')
    blur = a.filter(ImageFilter.GaussianBlur(1.4))
    pa, pb = a.load(), blur.load()
    for x in xs:
        for y in range(max(0, target[x] - 4), target[x] + 4):
            pa[x, y] = pb[x, y]
    out.putalpha(a)
    return out


def finish(im, pad=True):
    """pad the top (unless already padded), then upscale and sharpen"""
    W, H = im.size
    if pad:
        out = Image.new('RGBA', (W, H + PAD), (0, 0, 0, 0)); out.paste(im, (0, PAD))
    else:
        out, H = im, H - PAD
    out = out.resize((W * SCALE, (H + PAD) * SCALE), Image.LANCZOS)
    return out.filter(ImageFilter.UnsharpMask(radius=1.6, percent=70, threshold=2))


def lengthen(im):
    W, H = im.size
    top = im.crop((0, 0, W, BAND[0]))
    mid = im.crop((0, BAND[0], W, BAND[1])).resize((W, BAND[1] - BAND[0] + EXTRA), Image.LANCZOS)
    bot = im.crop((0, BAND[1], W, H))
    out = Image.new('RGBA', (W, H + EXTRA), (0, 0, 0, 0))
    out.paste(top, (0, 0)); out.paste(mid, (0, BAND[0])); out.paste(bot, (0, BAND[0] + mid.size[1]))
    return out


os.makedirs(OUT, exist_ok=True)
frame = finish(lengthen(Image.open(os.path.join(HERE, 'original', 'frame.webp')).convert('RGBA')))
_f = Image.open(os.path.join(HERE, 'original', 'frame.webp'))
snow = finish(round_cap(lengthen(Image.open(os.path.join(HERE, 'original', 'snow.png')).convert('RGBA').crop((0, 0) + _f.size))), pad=False)
src_grid = Image.open(os.path.join(HERE, 'original', 'grid.png')).convert('RGBA')
colour = src_grid.getpixel((544, 350))
grid = Image.new('RGBA', frame.size, (0, 0, 0, 0)); d = ImageDraw.Draw(grid)
x0, y0, x1 = OPEN[0] * SCALE, (OPEN[1] + PAD) * SCALE, OPEN[2] * SCALE; y1 = y0 + need_h * SCALE
cw, ch = (x1 - x0) / COLS, (y1 - y0) / ROWS
for c in range(1, COLS):
    x = round(x0 + c * cw); d.line([(x, y0), (x, y1)], fill=colour, width=2 * SCALE)
for r in range(1, ROWS):
    y = round(y0 + r * ch); d.line([(x0, y), (x1, y)], fill=colour, width=2 * SCALE)
# fairy lights along the roof (same canvas as the frame). Find each bulb (a bright blob) so the game can glow them.
lights_src = Image.open(os.path.join(HERE, 'original', 'lights.png')).convert('RGBA').crop((0, 0) + _f.size)
lights = finish(lengthen(lights_src))
lp = lights_src.load(); LW, LH = lights_src.size
hot = {(x, y) for y in range(LH) for x in range(LW)
       if lp[x, y][3] > 200 and lp[x, y][0] > 240 and lp[x, y][1] > 215 and lp[x, y][2] > 140}
bulbs = []
while hot:
    stack = [hot.pop()]; blob = []
    while stack:
        x, y = stack.pop(); blob.append((x, y))
        for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if n in hot:
                hot.remove(n); stack.append(n)
    if len(blob) >= 6:
        bx = sum(p[0] for p in blob) / len(blob); by = sum(p[1] for p in blob) / len(blob)
        bulbs.append([round(bx * SCALE, 1), round((by + PAD) * SCALE, 1)])   # bulbs sit above BAND: lengthen() leaves them
bulbs.sort()


def over_medallion(im, bulbs):
    """The supplied string runs through the paw medallion on the ridge. Drape it over the top instead: between the
    two bulbs either side, the wire follows the taut path over the medallion's circle (the upper hull of the circle,
    lifted MEDAL_GAP clear, and the two bulbs), shifting each column of the lights layer up to it."""
    import math
    cx, cy, r = (v * SCALE for v in MEDAL[:3])
    cy += PAD * SCALE
    gap = MEDAL_GAP * SCALE
    (lx, ly), (rx, ry) = [b for b in bulbs if b[0] < cx][-1], [b for b in bulbs if b[0] > cx][0]
    pts = [(lx, ly)] + [(cx + (r + gap) * math.cos(a), cy - (r + gap) * math.sin(a))
                        for a in [math.pi * i / 90 for i in range(91)]] + [(rx, ry)]
    pts.sort()
    hull = []                                    # upper hull (smallest y) left to right
    for q in pts:
        while len(hull) >= 2 and ((hull[-1][0] - hull[-2][0]) * (q[1] - hull[-2][1]) - (hull[-1][1] - hull[-2][1]) * (q[0] - hull[-2][0])) <= 0:
            hull.pop()
        hull.append(q)

    def hull_y(x):
        for (x0, y0), (x1, y1) in zip(hull, hull[1:]):
            if x0 <= x <= x1:
                return y0 + (y1 - y0) * (x - x0) / max(1e-6, x1 - x0)
        return None

    # the wire's colour and thickness, measured beside the left bulb
    a = im.getchannel('A')
    limit = int(max(ly, ry) + 40 * SCALE)
    sx = int(lx - 30 * SCALE)
    col = [a.getpixel((sx, y)) for y in range(limit)]
    wy = max(range(limit), key=lambda y: col[y])
    colour = im.getpixel((sx, wy))[:3] + (255,)
    width = max(2, sum(1 for v in col if v > col[wy] * 0.5))
    # erase the old wire between the bulbs (only near the wire, keeping the bulbs and their glow)
    px = a.load()
    br = 9 * SCALE                                                  # bulb radius kept as is
    for x in range(int(lx + br), int(rx - br)):
        c = [px[x, y] for y in range(limit)]
        w = max(range(limit), key=lambda y: c[y])
        for y in range(max(0, w - 3 * SCALE), min(limit, w + 3 * SCALE + 1)):
            px[x, y] = 0
    im.putalpha(a)
    # the new wire: the taut path, rounded (Chaikin) so it bends naturally over the medallion, drawn supersampled
    path = hull
    for _ in range(4):
        path = [path[0]] + [p for (x0, y0), (x1, y1) in zip(path, path[1:])
                            for p in ((0.75 * x0 + 0.25 * x1, 0.75 * y0 + 0.25 * y1), (0.25 * x0 + 0.75 * x1, 0.25 * y0 + 0.75 * y1))] + [path[-1]]
    SS = 4
    W, H = im.size
    x0, y0, x1, y1 = int(lx) - 20, 0, int(rx) + 20, limit + 20
    layer = Image.new('RGBA', ((x1 - x0) * SS, (y1 - y0) * SS), (0, 0, 0, 0))
    ImageDraw.Draw(layer).line([((x - x0) * SS, (y - y0) * SS) for x, y in path], fill=colour, width=width * SS, joint='curve')
    layer = layer.resize((x1 - x0, y1 - y0), Image.LANCZOS)
    wire = Image.new('RGBA', (W, H), (0, 0, 0, 0)); wire.paste(layer, (x0, y0))
    im = Image.alpha_composite(wire, im)                           # bulbs stay on top of the wire
    return im


lights = over_medallion(lights, bulbs)
for name, im in (('frame', frame), ('snow', snow), ('grid', grid), ('lights', lights)):
    im.save(os.path.join(OUT, f'{name}.webp'), 'WEBP', quality=92, method=6, alpha_quality=100)
json.dump({'size': list(frame.size), 'opening': [x0, y0, x1, y1], 'bulbs': bulbs}, open(os.path.join(OUT, 'board.json'), 'w'))
prev = Image.new('RGBA', frame.size, (20, 26, 48, 255))
prev.paste((14, 22, 44, 255), (x0, y0, x1, y1))
for im in (frame, grid, snow, lights): prev = Image.alpha_composite(prev, im)
prev.convert('RGB').resize((frame.size[0] // SCALE, frame.size[1] // SCALE), Image.LANCZOS).save(os.path.join(HERE, 'preview.png'))
print('opening', x0, y0, x1, y1, 'extra rows', EXTRA, 'bulbs', len(bulbs))
