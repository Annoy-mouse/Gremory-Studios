"""The snow sign beside the board (free spins left / Bonus Enhancer switch), built from pieces of the frost frame so it
matches: the blue gable planks, the silver rail, a paw medallion and the rail's ice cap, on two short posts standing in
a snowdrift. The text is drawn by the game (SnowSign.svelte) on the dark panel.

    python build_sign.py        (needs Pillow, numpy)

Reads art/board/frost/original/{frame,ice}.png. Writes src/assets/sign/sign.webp (+ lamp_on.webp, a glow for the
switched-on state) and sign.json: size and the text panel, in output pixels (2x).
"""
import json
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.abspath(os.path.join(HERE, '..', '..'))
SRC = os.path.join(APP, 'art', 'board', 'frost', 'original')
OUT = os.path.join(APP, 'src', 'assets', 'sign')
SCALE = 2

W, H = 330, 300                       # canvas (source px)
BOARD = (25, 70, 305, 222)            # the sign board
POSTS = [(70, 200), (260, 200)]       # post centres (x) and tops (y)
POST_W = 30
GROUND = 272                          # where the posts go into the snow
SNOW_TOP = (246, 250, 255)
SNOW_MID = (224, 233, 254)
SNOW_LOW = (192, 208, 251)

frame = Image.open(os.path.join(SRC, 'frame.png')).convert('RGBA')
ice = Image.open(os.path.join(SRC, 'ice.png')).convert('RGBA')
canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))

# ---- posts ----------------------------------------------------------------------------------------------------------
post_src = frame.crop((292, 540, 376, 740))              # plain post wood
from PIL import ImageEnhance
for cx, top in POSTS:
    h_ = GROUND - top + 14
    p = post_src.resize((POST_W, h_), Image.LANCZOS)
    side_ = ImageEnhance.Brightness(post_src.resize((7, h_), Image.LANCZOS)).enhance(0.55)
    canvas.alpha_composite(side_, (cx - POST_W // 2 - 6, top + 2))
    canvas.alpha_composite(p, (cx - POST_W // 2, top))

# ---- board: gable planks, silver rail trim -----------------------------------------------------------------------------
x0, y0, x1, y1 = BOARD
bw, bh = x1 - x0, y1 - y0
plank = frame.crop((680, 150, 990, 230))
wood = Image.new('RGBA', (bw, bh))
y = 0
flip = False
while y < bh:
    piece = plank.transpose(Image.FLIP_LEFT_RIGHT) if flip else plank
    piece = piece.resize((bw, plank.height), Image.LANCZOS)
    wood.paste(piece, (0, y))
    y += plank.height - 6
    flip = not flip
r = 14
m = Image.new('L', (bw, bh), 0)
ImageDraw.Draw(m).rounded_rectangle([0, 0, bw - 1, bh - 1], r, fill=255)
wood.putalpha(m)
# a soft drop shadow, then the wood
sh = Image.new('RGBA', (W, H), (0, 0, 0, 0))
ImageDraw.Draw(sh).rounded_rectangle([x0 + 3, y0 + 6, x1 + 3, y1 + 6], r, fill=(10, 24, 60, 120))
canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(5)))
edge_w = 11
thick = ImageEnhance.Brightness(wood.resize((edge_w + r, bh), Image.LANCZOS)).enhance(0.5)
tm = Image.new('L', thick.size, 0)
ImageDraw.Draw(tm).rounded_rectangle([0, 0, thick.width - 1, bh - 1], 8, fill=255)
thick.putalpha(tm)
canvas.alpha_composite(thick, (x0 - edge_w, y0 + 3))
canvas.alpha_composite(wood, (x0, y0))

# silver trim: the frame's rail bar, bent round the board (top / bottom stretched, sides rotated)
rail = frame.crop((600, 238, 1050, 252))
T = 9
top_bar = rail.resize((bw - 2 * r + 8, T), Image.LANCZOS)
canvas.alpha_composite(top_bar, (x0 + r - 4, y0 - 2))
canvas.alpha_composite(top_bar.transpose(Image.FLIP_TOP_BOTTOM), (x0 + r - 4, y1 - T + 2))
side = rail.resize((bh - 2 * r + 8, T), Image.LANCZOS).rotate(90, expand=True)
canvas.alpha_composite(side, (x0 - 2, y0 + r - 4))
canvas.alpha_composite(side.transpose(Image.FLIP_LEFT_RIGHT), (x1 - T + 2, y0 + r - 4))
# rounded silver corners
d = ImageDraw.Draw(canvas)
for (cx, cy, a0) in ((x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90)):
    for k, col in ((0, (90, 110, 140, 255)), (2, (205, 214, 228, 255)), (5, (150, 165, 190, 255))):
        d.arc([cx - r - 1 + k, cy - r - 1 + k, cx + r + 1 - k, cy + r + 1 - k], a0, a0 + 90, fill=col, width=3)

# the text panel: dark navy like the reels' window, with an icy inner rim
PANEL = (x0 + 24, y0 + 40, x1 - 24, y1 - 18)
px0, py0, px1, py1 = PANEL
pm = Image.new('RGBA', (W, H), (0, 0, 0, 0))
pd = ImageDraw.Draw(pm)
pd.rounded_rectangle(PANEL, 10, fill=(10, 9, 14, 225), outline=(150, 190, 235, 255), width=2)
pd.rounded_rectangle([px0 + 3, py0 + 3, px1 - 3, py1 - 3], 8, outline=(60, 90, 140, 200), width=1)
canvas.alpha_composite(pm)
# a faint frost gradient at the panel's top
g = np.zeros((H, W, 4), np.uint8)
for yy in range(py0 + 2, py0 + 22):
    a = int(60 * (1 - (yy - py0) / 22))
    g[yy, px0 + 4:px1 - 4] = (190, 220, 255, a)
canvas.alpha_composite(Image.fromarray(g, 'RGBA'))
inner = Image.new('RGBA', (W, H), (0, 0, 0, 0))
ImageDraw.Draw(inner).rounded_rectangle([px0 - 6, py0 - 6, px1 + 2, py1 + 2], 14, outline=(0, 0, 0, 200), width=10)
inner = inner.filter(ImageFilter.GaussianBlur(4))
clip = Image.new('L', (W, H), 0)
ImageDraw.Draw(clip).rounded_rectangle(PANEL, 10, fill=255)
inner.putalpha(Image.fromarray((np.array(inner)[..., 3].astype(np.float32) * (np.array(clip) / 255)).astype(np.uint8)))
canvas.alpha_composite(inner)
lip = Image.new('RGBA', (W, H), (0, 0, 0, 0))
ImageDraw.Draw(lip).line([(px0 + 10, py1 + 2), (px1 - 10, py1 + 2)], fill=(225, 240, 255, 150), width=2)
canvas.alpha_composite(lip.filter(ImageFilter.GaussianBlur(0.6)))
sheen = np.zeros((H, W, 4), np.uint8)
for yy_ in range(py0 + 4, py1 - 4):
    for xx_ in range(px0 + 4, px1 - 4):
        t = (xx_ - px0) / (px1 - px0) + (yy_ - py0) / (py1 - py0) * 0.9
        if 0.18 < t < 0.55:
            sheen[yy_, xx_] = (255, 255, 255, int(16 * math.sin(math.pi * (t - 0.18) / 0.37)))
canvas.alpha_composite(Image.fromarray(sheen, 'RGBA'))

# ---- ice cap along the top: the rail's ice from the frame set, fitted to the board -----------------------------------
cap = ice.crop((185, 757, 1485, 914))
ca = np.array(cap)[..., 3]
ys = np.where((ca > 20).any(1))[0]
cap = cap.crop((0, ys.min(), cap.width, ys.max() + 1))
cap = cap.resize((bw + 26, int(cap.height * (bw + 26) / cap.width)), Image.LANCZOS)
canvas.alpha_composite(cap, (x0 - 13, y0 - int(cap.height * 0.42)))

# ---- paw medallion on top ----------------------------------------------------------------------------------------------
MR = 52
med = frame.crop((835 - MR, 62 - MR, 835 + MR, 62 + MR))
mm = Image.new('L', med.size, 0)
ImageDraw.Draw(mm).ellipse([1, 1, 2 * MR - 2, 2 * MR - 2], fill=255)
med.putalpha(Image.fromarray(np.minimum(np.array(med)[..., 3], np.array(mm))))
MS = 68
med = med.resize((MS, MS), Image.LANCZOS)
mx, my = (x0 + x1) // 2 - MS // 2, y0 - MS // 2 + 10
msh = Image.new('RGBA', (W, H), (0, 0, 0, 0))
ImageDraw.Draw(msh).ellipse([mx + 3, my + 8, mx + MS + 3, my + MS + 8], fill=(8, 18, 45, 150))
canvas.alpha_composite(msh.filter(ImageFilter.GaussianBlur(5)))
canvas.alpha_composite(med, (mx, my))
# ---- fairy lights: down both sides and swagged along the bottom edge (bulbs glow in the game) ---------------------------
SS = 4
lay = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0))
ld = ImageDraw.Draw(lay)
WIRE = (34, 52, 58, 255)
BULB_COLOURS = [(255, 232, 178), (176, 218, 255), (255, 206, 92)]   # warm white, ice blue, gold
anchors = [(x0 + 4, y0 + 22)] + [(x0 + 4, y0 + 22 + (bh - 30) * k / 2) for k in (1, 2)]
bottom = [(x0 + 8 + (bw - 16) * k / 4, y1 + 1) for k in range(5)]
anchors += bottom + [(x1 - 4, y0 + 22 + (bh - 30) * k / 2) for k in (2, 1, 0)]
pts = []
for (ax, ay), (bx, by) in zip(anchors, anchors[1:]):
    sag = 9 if abs(by - ay) < 4 else 5
    for i in range(21):
        t = i / 20
        x = ax + (bx - ax) * t
        y = ay + (by - ay) * t
        if abs(by - ay) < 4:
            y += sag * math.sin(math.pi * t)
        else:
            x += (1 if ax < W / 2 else -1) * -sag * math.sin(math.pi * t)   # side swags bow outwards
        pts.append((x, y))
ld.line([(x * SS, y * SS) for x, y in pts], fill=WIRE, width=int(1.8 * SS), joint='curve')
bulbs = []
segs = len(anchors) - 1
for k in range(segs):
    for frac in (0.5,) if k in (0, segs - 1) else (0.3, 0.7):
        bx, by = pts[k * 21 + int(frac * 20)]
        colour = BULB_COLOURS[len(bulbs) % 3]
        w_, h_ = 5.5 * SS, 8 * SS
        X0, Y0 = bx * SS, by * SS
        ld.rounded_rectangle([X0 - w_ * 0.42, Y0 - h_ * 0.12, X0 + w_ * 0.42, Y0 + h_ * 0.22], radius=w_ * 0.2, fill=(60, 72, 70, 255))
        ld.ellipse([X0 - w_ / 2, Y0 + h_ * 0.05, X0 + w_ / 2, Y0 + h_], fill=colour + (255,))
        ld.ellipse([X0 - w_ * 0.22, Y0 + h_ * 0.22, X0 + w_ * 0.06, Y0 + h_ * 0.52], fill=(255, 255, 255, 220))
        bulbs.append({'x': round(bx * SCALE, 1), 'y': round((by + 5) * SCALE, 1), 'colour': '#%02x%02x%02x' % colour})
canvas.alpha_composite(lay.resize((W, H), Image.LANCZOS))

# ---- snow at the feet: feathered, so the posts sink into the scene's own snow --------------------------------------
# and the posts fade out just below the snow line
a_ = np.array(canvas)
fade = np.clip((GROUND + 6 - np.arange(H)) / 22, 0, 1)
a_[..., 3] = (a_[..., 3] * fade[:, None]).astype(np.uint8)
canvas = Image.fromarray(a_, 'RGBA')

# ---- output (2x, sharpened) ------------------------------------------------------------------------------------------
os.makedirs(OUT, exist_ok=True)
big = canvas.resize((W * SCALE, H * SCALE), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.4, percent=60, threshold=2))
big.save(os.path.join(OUT, 'sign.webp'), 'WEBP', quality=93, method=6, alpha_quality=100)
json.dump({'size': [W * SCALE, H * SCALE], 'panel': [v * SCALE for v in PANEL],
           'ground': GROUND * SCALE, 'bulbs': bulbs, 'medallion': [((x0 + x1) // 2) * SCALE, (y0 - 8) * SCALE, 30 * SCALE]},
          open(os.path.join(OUT, 'sign.json'), 'w'), indent=1)
print('sign', big.size, 'panel', [v * SCALE for v in PANEL])
