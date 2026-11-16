#!/usr/bin/env python3
"""Builds the Santa Paws art into PixiJS spritesheets.

    python apps/santa-paws/art/build_art.py

Needs Python 3 with Pillow and numpy, and `rsvg-convert` (librsvg) on the PATH for the SVG sources.
Reads   apps/santa-paws/art/source/...
Writes  apps/santa-paws/static/assets/santa/*.png|json  (loaded by src/game/assets.ts)
        apps/santa-paws/src/game/santaArt.ts            (shard pieces and tree-light positions)
        apps/santa-paws/src/assets/paytable/*.png       (the HUD's paytable pictures)
Every frame name starts with "sp_" so it can't clash with the SDK sample's art.
"""
import json
import os
import re
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cleanup import clean, clean_tile, panel_color, decontaminate, tighten  # noqa: E402
from frame_lights import prepare_frame  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
SRC = os.path.join(HERE, 'source')
OUT = os.path.join(APP, 'static', 'assets', 'santa')
TMP = tempfile.mkdtemp()
os.makedirs(OUT, exist_ok=True)


def svg_to_png(svg_text, width, height=None):
    path = os.path.join(TMP, f'{abs(hash(svg_text))}_{width}.svg')
    open(path, 'w').write(svg_text)
    png = path[:-4] + '.png'
    cmd = ['rsvg-convert', '-w', str(width)] + (['-h', str(height)] if height else []) + [path, '-o', png]
    subprocess.run(cmd, check=True)
    return Image.open(png).convert('RGBA')


def svg_file(name, width):
    return svg_to_png(open(os.path.join(SRC, 'svg', name)).read(), width)


def fit(img, size, pad=0.04):
    img = img.crop(img.getchannel('A').getbbox())
    inner = int(size * (1 - 2 * pad))
    s = inner / max(img.size)
    img = img.resize((max(1, round(img.width * s)), max(1, round(img.height * s))), Image.LANCZOS)
    c = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    c.alpha_composite(img, ((size - img.width) // 2, (size - img.height) // 2))
    return c


def square_crop(img, size):
    x0, y0, x1, y1 = img.getchannel('A').getbbox()
    side = max(x1 - x0, y1 - y0)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    return img.crop((round(cx - side / 2), round(cy - side / 2), round(cx + side / 2), round(cy + side / 2))).resize((size, size), Image.LANCZOS)


def scaled(img, factor):
    return img.resize((max(1, round(img.width * factor)), max(1, round(img.height * factor))), Image.LANCZOS)


# ---------------------------------------------------------------- packing
def pack(name, sprites, width=2048):
    """sprites: dict frame_name -> Image. Shelf-packs them and writes <name>.png + <name>.json (Pixi format)."""
    items = sorted(sprites.items(), key=lambda kv: -kv[1].height)
    x = y = row = 0
    placed = []
    for key, im in items:
        if x + im.width + 2 > width:
            x, y, row = 0, y + row + 2, 0
        placed.append((key, im, x, y))
        x += im.width + 2
        row = max(row, im.height)
    height = y + row
    atlas = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    frames = {}
    for key, im, px, py in placed:
        atlas.alpha_composite(im, (px, py))
        frames[key] = {'frame': {'x': px, 'y': py, 'w': im.width, 'h': im.height}, 'rotated': False, 'trimmed': False,
                       'spriteSourceSize': {'x': 0, 'y': 0, 'w': im.width, 'h': im.height},
                       'sourceSize': {'w': im.width, 'h': im.height}}
    atlas.save(os.path.join(OUT, f'{name}.png'), optimize=True)
    json.dump({'frames': frames, 'meta': {'image': f'{name}.png', 'format': 'RGBA8888', 'size': {'w': width, 'h': height}, 'scale': '1'}},
              open(os.path.join(OUT, f'{name}.json'), 'w'), indent=0)
    print(f'{name}: {len(frames)} frames, {width}x{height}')


# ---------------------------------------------------------------- frames (from the vector frame sources)
FRAME = 200
def frame_svg(name, replace=None):
    text = open(os.path.join(SRC, 'frames', name)).read()
    for a, b in (replace or {}).items():
        text = text.replace(a, b)
    return text


# The wood and gold frames are the artist's PNGs (art/source/frames_png). Panels that have no PNG
# (yellow, purple, gold) are made from the green one by turning its green pixels to the panel colour.
PANEL_HSV = {'yellow': (0.135, 0.95, 2.45), 'purple': (0.75, 0.95, 1.6), 'gold': (0.095, 1.05, 2.05)}


def frame_png(name):
    return Image.open(os.path.join(SRC, 'frames_png', name)).convert('RGBA')


def recolor_panel(img, panel):
    hue, sat_k, val_k = PANEL_HSV[panel]
    a = np.asarray(img).astype(np.float32) / 255
    rgb = a[..., :3]
    mx, mn = rgb.max(-1), rgb.min(-1)
    d = mx - mn
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.where(mx == g, (b - r) / np.maximum(d, 1e-6) / 6 + 1 / 3, 0)
    green = (mx == g) & (d > 0.04) & (h > 0.25) & (h < 0.55)
    s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0) * sat_k
    v = np.minimum(1, mx * val_k)
    i = np.floor(hue * 6) % 6
    f = hue * 6 - np.floor(hue * 6)
    p_, q, t = v * (1 - s), v * (1 - s * f), v * (1 - s * (1 - f))
    table = [(v, t, p_), (q, v, p_), (p_, v, t), (p_, q, v), (t, p_, v), (v, p_, q)]
    out = rgb.copy()
    rr, gg, bb = table[int(i)]
    out[..., 0] = np.where(green, rr, r)
    out[..., 1] = np.where(green, gg, g)
    out[..., 2] = np.where(green, bb, b)
    a[..., :3] = out
    return Image.fromarray((a * 255).round().astype(np.uint8))


frame_imgs = {
    'wood_green': frame_png('frame_wood_green.png'), 'wood_red': frame_png('frame_wood_red.png'),
    'gold_green': frame_png('frame_gold_green.png'), 'gold_red': frame_png('frame_gold_red.png'),
}
for p in ('yellow', 'purple'):
    frame_imgs[f'wood_{p}'] = recolor_panel(frame_imgs['wood_green'], p)
for p in ('purple', 'gold'):
    frame_imgs[f'gold_{p}'] = recolor_panel(frame_imgs['gold_green'], p)

frames = {}
frames['sun_green'] = frame_svg('frame_scatter.svg')
frames['sun_red'] = frame_svg('frame_wild.svg')
lights = frame_svg('frame_santa_lights.svg', {
    '<circle cx="256" cy="250" r="170" fill="#FFE9A0" opacity="0.12"/>': '',
    '#3FAE6E': '#C42639', '#17663A': '#8E1424', '#07301A': '#45050E'})
frames['lights_on'] = lights
off = re.sub(r'<circle cx="0" cy="22" r="(26|15)" fill="#[0-9A-Fa-f]{6}" opacity="0\.\d+"/>', '', lights)
for bright, dim in {'#FF3B4E': '#5E1A22', '#FFD23A': '#5E5020', '#3FD07A': '#1D4A33', '#FFFFFF': '#4F575C'}.items():
    off = off.replace(f'fill="{bright}"', f'fill="{dim}"')
frames['lights_off'] = off.replace('opacity="0.85"', 'opacity="0.2"')

# ---------------------------------------------------------------- symbols (math IDs, README-MATH.md)
SYM = 200
sym_src = {
    'H2': 'teddy', 'H3': 'bells', 'H4': 'star', 'H4_glow': 'star_glow', 'H5': 'bow', 'H7': 'dog_bowl',
    'H6': 'bone', 'L1': 'royal_A', 'L2': 'royal_K', 'L3': 'royal_Q', 'L4': 'royal_J', 'W': 'wild', 'S': 'scatter',
}
for m in (2, 3, 4, 5, 10, 25, 50, 100, 200, 500, 1000):
    sym_src[f'M_{m}'] = f'wild_x{m}'
symbols = {k: fit(Image.open(os.path.join(SRC, 'symbols', f'{v}.png')).convert('RGBA'), SYM) for k, v in sym_src.items()}

# Santa Dog (H1): the Akita head drawn for the rig, and its Santa hat on the same framing
ear = svg_file('akita_ear_left.svg', 500)
head = svg_file('akita_head.svg', 500)
hat = svg_file('akita_hat.svg', 500)
dog = Image.new('RGBA', (500, 500))
dog.alpha_composite(ear); dog.alpha_composite(ImageOps.mirror(ear)); dog.alpha_composite(head)
hat_on = Image.new('RGBA', (500, 500)); hat_on.alpha_composite(hat, (0, 22))
both = Image.alpha_composite(dog, hat_on)
bx0, by0, bx1, by1 = both.getchannel('A').getbbox()
side = max(bx1 - bx0, by1 - by0)
cx, cy = (bx0 + bx1) / 2, (by0 + by1) / 2
box = (round(cx - side / 2), round(cy - side / 2), round(cx + side / 2), round(cy + side / 2))
inner = int(SYM * 0.92)


def place(im):
    c = Image.new('RGBA', (SYM, SYM))
    c.alpha_composite(im.crop(box).resize((inner, inner), Image.LANCZOS), ((SYM - inner) // 2, (SYM - inner) // 2))
    return c


symbols['H1'] = place(dog)
symbols['H1_hat'] = place(hat_on)

# Painted art (art/source/painted, written by apply_painted.py) replaces the pieces above when present.
PAINTED = os.path.join(SRC, 'painted')
HAS_PAINTED = os.path.isdir(PAINTED)
def painted(name):
    return Image.open(os.path.join(PAINTED, name)).convert('RGBA')
# The painted pieces were cut out of paintings: take the leftover background off their edges (art/cleanup.py).
# Where the symbol's colours are clearly not its panel's, anything of the panel's hue near the edge goes too.
PANEL_HUE = {'H1', 'H2', 'H3', 'H4', 'H5', 'H7'}
SHADOW = [(32, 32, 40), (34, 40, 62), (50, 50, 58)]  # the dark drop-shadow halo round the Wild and the baubles


def clean_symbol(k, im):
    if k == 'H1_hat':
        return decontaminate(tighten(im))
    if k == 'W' or k.startswith('M_'):
        return clean(im, SHADOW, tol=30, reach=int(im.width * 0.07))
    tile = os.path.join(PAINTED, f'tile_{k}.png')
    colors = [panel_color(Image.open(tile))] if os.path.exists(tile) else []
    return clean(im, colors, reach=int(im.width * 0.07), hue_tol=12 if k in PANEL_HUE else 0)


if HAS_PAINTED:
    for k in ('H1', 'H1_hat', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7', 'L1', 'L2', 'L3', 'L4', 'S', 'W') + tuple(f'M_{m}' for m in (2, 3, 4, 5, 10, 25, 50, 100, 200, 500, 1000)):
        im = clean_symbol(k, painted(f'{k}.png'))
        symbols[k] = im.resize((SYM, SYM), Image.LANCZOS) if k == 'H1_hat' else fit(im, SYM, 0)

sheet = {f'sp_frame_{k}': square_crop(svg_to_png(v, 1024), FRAME) for k, v in frames.items()}
sheet.update({f'sp_frame_{k}': square_crop(v, FRAME) for k, v in frame_imgs.items()})
if HAS_PAINTED:
    TILES = {'wood_red': 'L1', 'wood_purple': 'L2', 'wood_yellow': 'L3', 'wood_green': 'L4', 'sun_red': 'H1', 'gold_red': 'H2',
             'gold_purple': 'H3', 'gold_green': 'H4', 'gold_gold': 'H6', 'sun_green': 'H7', 'lights_on': 'S', 'lights_off': 'S_off'}
    # the tiles' panels held a blurred ghost of their symbol: repaint them as clean gradients (art/cleanup.py).
    # The Bone's tile (gold_gold) has a purple panel, the Bell's purple.
    purple = panel_color(painted('tile_H3.png'))
    lights_colour = panel_color(painted('tile_S.png'))
    for frame_key, sid in TILES.items():
        tile = painted(f'tile_{sid}.png')
        if sid == 'H6':
            tile = clean_tile(tile, panel=purple)
        elif sid in ('S', 'S_off'):
            tile = clean_tile(tile, color=lights_colour, panel=(60, 8, 14) if sid == 'S_off' else None, inset=0.1)
        else:
            tile = clean_tile(tile)
        sheet[f'sp_frame_{frame_key}'] = tile.resize((FRAME, FRAME), Image.LANCZOS)
sheet.update({f'sp_{k}': v for k, v in symbols.items()})

# ---------------------------------------------------------------- effects
for name in ('paw', 'coin', 'snowflake', 'sparkle'):
    sheet[f'sp_{name}'] = Image.open(os.path.join(SRC, 'fx', f'{name}.png')).convert('RGBA')
for name in ('snow_cap', 'snow_fill', 'snow_crack'):
    sheet[f'sp_{name}'] = svg_file(f'{name}.svg', 200)
sheet['sp_gift_small'] = scaled(svg_file('gift_box.svg', 300), 0.5)


def draw(size, fn):
    im = Image.new('RGBA', (size, size)); fn(ImageDraw.Draw(im), size); return im


def glow(d, s):
    for i in range(30, 0, -1):
        r = s / 2 * i / 30
        a = int(255 * (1 - i / 30) ** 1.6 * 0.9)
        d.ellipse((s / 2 - r, s / 2 - r, s / 2 + r, s / 2 + r), fill=(255, 242, 176, a))


sheet['sp_glow'] = draw(128, glow)
sheet['sp_bulb'] = draw(20, lambda d, s: (d.ellipse((2, 2, s - 2, s - 2), fill=(176, 132, 52, 255), outline=(58, 36, 20, 255), width=2),
                                          d.ellipse((6, 5, 10, 9), fill=(255, 236, 190, 200))))
sheet['sp_ring'] = draw(128, lambda d, s: d.ellipse((8, 8, s - 8, s - 8), outline=(255, 242, 176, 255), width=10))
sheet['sp_snow_ball'] = draw(24, lambda d, s: d.ellipse((2, 2, s - 2, s - 2), fill=(255, 255, 255, 255), outline=(183, 208, 226, 255), width=2))
sheet['sp_snow_chunk'] = draw(32, lambda d, s: d.polygon([(16, 3), (28, 9), (30, 21), (19, 29), (5, 25), (3, 12)], fill=(255, 255, 255, 255), outline=(143, 179, 204, 255)))
sheet['sp_paper_green'] = draw(28, lambda d, s: d.polygon([(2, 2), (26, 6), (22, 24), (4, 20)], fill=(47, 163, 94, 255), outline=(42, 24, 16, 255)))
sheet['sp_paper_gold'] = draw(28, lambda d, s: d.polygon([(4, 2), (22, 4), (20, 26), (6, 22)], fill=(242, 182, 50, 255), outline=(42, 24, 16, 255)))


def snow_clump(seed, size=72):
    """A lumpy snow clump lit from the top left: white tops, cool blue-lavender undersides."""
    r = np.random.default_rng(seed)
    S = size * 2
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    h = np.zeros((S, S), np.float32)
    for _ in range(r.integers(4, 7)):
        cx, cy = r.uniform(0.32, 0.68) * S, r.uniform(0.38, 0.66) * S
        rad = r.uniform(0.16, 0.27) * S
        h = np.maximum(h, np.clip(1 - ((xx - cx) ** 2 + (yy - cy) ** 2) / rad ** 2, 0, 1) ** 0.5)
    h = ndi_blur(h, S * 0.02)
    gy, gx = np.gradient(h)
    n = np.dstack([-gx * S * 0.9, -gy * S * 0.9, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    light = np.clip((n * np.array([-0.55, -0.65, 0.52])).sum(-1), 0, 1)
    shadow, white = np.array([158, 178, 214]), np.array([255, 255, 255])
    rgb = shadow + (white - shadow) * (light[..., None] ** 0.8)
    rgb += (np.clip(light - 0.92, 0, 1) * 600)[..., None]  # a sparkly highlight
    alpha = np.clip((h - 0.04) * 8, 0, 1)
    im = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8))
    return im.resize((size, size), Image.LANCZOS)


def ndi_blur(a, sigma):
    return np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(sigma))).astype(np.float32) / 255


for i in range(4):
    sheet[f'sp_snow_clump_{i}'] = snow_clump(11 + i)
sheet['sp_snow_mist'] = draw(128, lambda d, s: [d.ellipse((s / 2 - r, s / 2 - r, s / 2 + r, s / 2 + r), fill=(240, 246, 255, int(70 * (1 - r / (s / 2)) ** 1.5)))
                                                 for r in range(s // 2, 0, -1)])
pack('santa_symbols', sheet)

# ---------------------------------------------------------------- scene (Akita rig, gift, dog house, tree, reel frame)
# the painted backyard, split into layers by backyard_layers.py (only re-run that when the painting changes)
BY = os.path.join(SRC, 'backyard')
layers = json.load(open(os.path.join(BY, 'layers.json')))
scene = {
    'sp_akita_body': svg_file('akita_body.svg', 420),     # source 600x640
    'sp_akita_head': svg_file('akita_head.svg', 350),     # source 500x500
    'sp_akita_ear_left': svg_file('akita_ear_left.svg', 350),
    'sp_akita_hat': svg_file('akita_hat.svg', 350),
    'sp_akita_tail': svg_file('akita_tail.svg', 210),     # source 300x300
    'sp_gift_box': svg_file('gift_box.svg', 300),
    'sp_gift_lid': svg_file('gift_lid.svg', 330),
    'sp_doghouse': Image.open(os.path.join(BY, 'doghouse.png')).convert('RGBA'),   # painting pixels, 1:1 with santa_bg.jpg
    'sp_tree': Image.open(os.path.join(BY, 'tree.png')).convert('RGBA'),
}
scene['sp_akita_ear_right'] = ImageOps.mirror(scene['sp_akita_ear_left'])
if HAS_PAINTED:
    # the gift by the reels is the Wild's gift: split along the bottom of its lid so the lid (and bow) can fly off
    gift = clean_symbol('W', painted('W.png'))
    gift = gift.crop(gift.getchannel('A').getbbox())
    gift = scaled(gift, 360 / gift.width)
    gw, gh = gift.size
    yy, xx = np.mgrid[0:gh, 0:gw]
    cut = (0.41 + 0.06 * np.minimum(xx / gw, 0.65) / 0.65) * gh  # the lid's lower edge slopes down to the front corner
    lid = np.asarray(gift).copy(); box = lid.copy()
    lid[yy >= cut, 3] = 0
    box[yy < cut, 3] = 0
    scene['sp_gift_w_lid'] = Image.fromarray(lid)
    scene['sp_gift_w_box'] = Image.fromarray(box)

# reel frame for the 6 x 4 board (SYMBOL_SIZE 100): gold border with paw-print plates on the corners
COLS, ROWS, CELL, BORDER, PAD = 6, 4, 100, 24, 38
GW, GH = COLS * CELL, ROWS * CELL
OW, OH = GW + 2 * BORDER, GH + 2 * BORDER
CW, CH = OW + 2 * PAD, OH + 2 * PAD
x0, y0, x1, y1 = PAD, PAD, PAD + OW, PAD + OH
ix0, iy0, ix1, iy1 = x0 + BORDER, y0 + BORDER, x1 - BORDER, y1 - BORDER
dots = [(x, y0 + BORDER / 2) for x in range(ix0, ix1 + 1, 20)] + [(x, y1 - BORDER / 2) for x in range(ix0, ix1 + 1, 20)]
dots += [(x0 + BORDER / 2, y) for y in range(iy0 + 10, iy1, 20)] + [(x1 - BORDER / 2, y) for y in range(iy0 + 10, iy1, 20)]
dot_svg = ''.join(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="2.3" fill="#FFF3C4" opacity="0.9"/>' for x, y in dots)


def paw(cx, cy, k=0.7):
    toes = ''.join(f'<ellipse cx="{cx + dx * k:.1f}" cy="{cy + dy * k:.1f}" rx="{7.5 * k:.1f}" ry="{9.5 * k:.1f}" fill="url(#pawg)" transform="rotate({r} {cx + dx * k:.1f} {cy + dy * k:.1f})"/>'
                   for dx, dy, r in [(-17, -9, -20), (-6, -20, -6), (7, -20, 6), (18, -9, 20)])
    return (f'<circle cx="{cx}" cy="{cy}" r="{50 * k}" fill="url(#plate)" stroke="#2A1810" stroke-width="{8 * k}"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{37 * k}" fill="url(#gem)" stroke="#7A0E1C" stroke-width="{4 * k}"/>'
            f'<ellipse cx="{cx}" cy="{cy + 9 * k}" rx="{15 * k}" ry="{12.5 * k}" fill="url(#pawg)"/>{toes}')


reel_svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{CW}" height="{CH}" viewBox="0 0 {CW} {CH}">
<defs>
 <radialGradient id="plate" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#FFE7A0"/><stop offset="1" stop-color="#C98A1E"/></radialGradient>
 <radialGradient id="gem" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#F0485A"/><stop offset="1" stop-color="#8A0F1C"/></radialGradient>
 <linearGradient id="pawg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE7A0"/><stop offset="1" stop-color="#E8A62A"/></linearGradient>
</defs>
<path fill-rule="evenodd" fill="#F2B632" d="M{x0} {y0} H{x1} V{y1} H{x0} Z M{ix0} {iy0} V{iy1} H{ix1} V{iy0} Z"/>
<path d="M{x0} {y0} L{x1} {y0} L{ix1} {iy0} L{ix0} {iy0} Z" fill="#FFD66B"/>
<path d="M{x0} {y0} L{ix0} {iy0} L{ix0} {iy1} L{x0} {y1} Z" fill="#F7C64D"/>
<path d="M{x0} {y1} L{x1} {y1} L{ix1} {iy1} L{ix0} {iy1} Z" fill="#C98A1E"/>
<path d="M{x1} {y0} L{x1} {y1} L{ix1} {iy1} L{ix1} {iy0} Z" fill="#DDA02A"/>
{dot_svg}
<rect x="{x0 + 2}" y="{y0 + 2}" width="{OW - 4}" height="{OH - 4}" rx="8" fill="none" stroke="#8A5A0E" stroke-width="3"/>
<rect x="{x0}" y="{y0}" width="{OW}" height="{OH}" rx="9" fill="none" stroke="#2A1810" stroke-width="6"/>
<rect x="{ix0}" y="{iy0}" width="{GW}" height="{GH}" rx="3" fill="none" stroke="#2A1810" stroke-width="5"/>
{paw(x0 + BORDER / 2, y0 + BORDER / 2)}{paw(x1 - BORDER / 2, y0 + BORDER / 2)}{paw(x0 + BORDER / 2, y1 - BORDER / 2)}{paw(x1 - BORDER / 2, y1 - BORDER / 2)}
</svg>'''
scene['sp_reel_frame'] = svg_to_png(reel_svg, CW * 2)  # drawn at 2x for sharpness
FRAME_LIGHTS = []
if HAS_PAINTED:
    for part, width in (('body', 420), ('head', 350), ('ear_left', 350), ('ear_right', 350), ('hat', 350), ('tail', 210)):
        im = painted(f'akita_{part}.png')
        scene[f'sp_akita_{part}'] = scaled(im, width / im.width)
    # clean the frame's edges, string its bulbs on wires, and keep the bulbs for FrameLights.svelte (art/frame_lights.py)
    scene['sp_reel_frame'], _bulbs = prepare_frame(painted('reel_frame.png'))
    _rf0 = scene['sp_reel_frame']
    FRAME_LIGHTS = [{'x': round((b['x'] - _rf0.width / 2) / 2, 1), 'y': round((b['y'] - _rf0.height / 2) / 2, 1), 'color': b['color']}
                    for b in _bulbs]
# where the frame's visible pixels reach, in game units from the board's centre (the frame is drawn at 2x, window centred)
_rf = scene['sp_reel_frame']
_bx0, _by0, _bx1, _by1 = _rf.getchannel('A').point(lambda a: 255 if a > 40 else 0).getbbox()
REEL_FRAME_META = {'width': _rf.width, 'height': _rf.height, 'scale': 0.5,
                   'bounds': {'left': round((_bx0 - _rf.width / 2) / 2), 'right': round((_bx1 - _rf.width / 2) / 2),
                              'top': round((_by0 - _rf.height / 2) / 2), 'bottom': round((_by1 - _rf.height / 2) / 2)}}
pack('santa_scene', scene, 4096 if HAS_PAINTED else 2048)

# ---------------------------------------------------------------- banners and background
banners = {}
for b in ('banner_win', 'banner_big_win', 'banner_pawsome', 'banner_diggin_for_gold'):
    im = Image.open(os.path.join(SRC, 'banners', f'{b}.png')).convert('RGBA')
    im = im.crop(im.getchannel('A').getbbox())
    banners[f'sp_{b}'] = scaled(im, min(1, 1000 / im.width))
pack('santa_banners', banners)

Image.open(os.path.join(BY, 'plate.png')).convert('RGB').save(os.path.join(OUT, 'santa_bg.jpg'), quality=92)

# ---------------------------------------------------------------- ornament shards (Wild smash -> pile)
rng = np.random.default_rng(7)
shards, meta = {}, {}
for key in ['W'] + [f'M_{m}' for m in (2, 3, 4, 5, 10, 25, 50, 100, 200, 500, 1000)]:
    A = np.array(symbols[key])
    alpha = A[..., 3] > 20
    ys, xs = np.nonzero(alpha)
    bx0, bx1, by0, by1 = xs.min(), xs.max(), ys.min(), ys.max()
    seeds = np.array([(bx0 + (gx + 0.5 + rng.uniform(-0.35, 0.35)) * (bx1 - bx0) / 3,
                       by0 + (gy + 0.5 + rng.uniform(-0.35, 0.35)) * (by1 - by0) / 3) for gy in range(3) for gx in range(3)])
    yy, xx = np.mgrid[0:SYM, 0:SYM]
    label = ((xx[..., None] - seeds[:, 0]) ** 2 + (yy[..., None] - seeds[:, 1]) ** 2).argmin(-1)
    for k in range(len(seeds)):
        m = alpha & (label == k)
        if m.sum() < 120:
            continue
        py, px = np.nonzero(m)
        cx0, cx1, cy0, cy1 = px.min(), px.max() + 1, py.min(), py.max() + 1
        piece = A[cy0:cy1, cx0:cx1].copy()
        piece[..., 3] = np.where(m[cy0:cy1, cx0:cx1], piece[..., 3], 0)
        name = f'sp_shard_{key}_{k}'
        shards[name] = Image.fromarray(piece)
        meta.setdefault(key, []).append({'frame': name, 'dx': round((cx0 + cx1) / 2 - SYM / 2, 1), 'dy': round((cy0 + cy1) / 2 - SYM / 2, 1)})
pack('santa_shards', shards)

WARM = ['#ffe08a', '#ffd25e', '#fff1c2']
tree_lights = [{'x': l['x'], 'y': l['y'], 'color': WARM[i % 3]} for i, l in enumerate(layers['lights'])]
tree_lights.append({'x': layers['star']['x'], 'y': layers['star']['y'], 'color': '#ffe28a', 'star': True})
backyard = {'paintedLights': bool(layers.get('painted_lights')), 'width': layers['width'], 'height': layers['height'],
            'doghouse': {'x': layers['doghouse']['x'], 'y': layers['doghouse']['y']}, 'tree': {'x': layers['tree']['x'], 'y': layers['tree']['y']}}
ts = f'''// Generated by art/build_art.py. Do not edit by hand.

/** Pieces each Wild / Multiplier Wild breaks into. dx, dy: centre of the piece from the symbol's centre, in art pixels. */
export const SHARDS: Record<string, {{ frame: string; dx: number; dy: number }}[]> = {json.dumps(meta)};

/** Art pixel size of the symbol images (SHARDS offsets are in these pixels). */
export const SYMBOL_ART_SIZE = {SYM};

/** santa_bg.jpg size, and the top-left of the sp_doghouse / sp_tree layers on it (painting pixels). */
export const BACKYARD = {json.dumps(backyard)};

/** Bulbs on sp_tree, in its pixels (the last entry is the star). */
export const TREE_LIGHTS: {{ x: number; y: number; color: string; star?: boolean }}[] = {json.dumps(tree_lights)};

/**
 * sp_reel_frame: drawn at 2x (scale 0.5), centred on the 600 x 400 board. bounds: how far its visible pixels reach from the
 * board's centre, in game units (BoardStage fits these between the top of the screen and the HUD).
 */
export const REEL_FRAME = {json.dumps(REEL_FRAME_META)};

/** The bulbs strung round sp_reel_frame, in game units from the board's centre, in order round the frame. */
export const FRAME_LIGHTS: {{ x: number; y: number; color: string }}[] = {json.dumps(FRAME_LIGHTS)};
'''
open(os.path.join(APP, 'src', 'game', 'santaArt.ts'), 'w').write(ts)

# ---------------------------------------------------------------- HUD paytable pictures (framed symbols)
PAY = os.path.join(APP, 'src', 'assets', 'paytable')
os.makedirs(PAY, exist_ok=True)
FRAME_OF = {'H1': 'sun_red', 'H2': 'gold_red', 'H3': 'gold_purple', 'H4': 'gold_green', 'H5': 'gold_green', 'H6': 'gold_gold',
            'H7': 'sun_green', 'L1': 'wood_red', 'L2': 'wood_purple', 'L3': 'wood_yellow', 'L4': 'wood_green', 'S': 'lights_on'}
for sid in ['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7', 'L1', 'L2', 'L3', 'L4', 'W', 'M', 'S']:
    tile = Image.new('RGBA', (256, 256))
    if sid in FRAME_OF:
        tile.alpha_composite(sheet[f'sp_frame_{FRAME_OF[sid]}'].resize((256, 256), Image.LANCZOS))
    art = symbols['M_10' if sid == 'M' else sid]
    s = 0.74 if sid in FRAME_OF else 1.0
    art = art.resize((round(256 * s), round(256 * s)), Image.LANCZOS)
    tile.alpha_composite(art, ((256 - art.width) // 2, (256 - art.height) // 2))
    tile.save(os.path.join(PAY, f'{sid}.png'), optimize=True)
print('done')
