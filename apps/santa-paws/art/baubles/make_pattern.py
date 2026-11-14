"""Gremory Studios - bauble surface pattern (equirectangular, wraps around the globe).

    python make_pattern.py   -> masters/pattern.png (2048 x 1024, white = gold decoration, alpha = coverage)

u (x) is longitude: 0.5 = the front of the bauble (where the multiplier sits), 0 / 1 = the back.
v (y) is latitude: 0 = top (north pole, under the cap), 1 = bottom.
The front band (around the equator, near u = 0.5) is kept clear for the multiplier lettering.
Everything is drawn 4x larger and scaled down for clean antialiasing.
"""
import math
import os
import random

from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'masters')
os.makedirs(OUT, exist_ok=True)
W, H = 2048, 1024
K = 2  # supersampling
img = Image.new('L', (W * K, H * K), 0)
d = ImageDraw.Draw(img)
rng = random.Random(25)


def lat_y(lat_deg):
    return (0.5 - lat_deg / 180) * H * K


def lon_x(u):
    return u * W * K


def line(points, width):
    d.line([(x, y) for x, y in points], fill=255, width=int(width * K), joint='curve')


# a rich gold collar around the cap and a matching one underneath: scalloped lace with pearls
for lat, flip in ((50, 1), (-50, -1)):
    y0 = lat_y(lat)
    scallops = 18
    pts = []
    for i in range(scallops * 16 + 1):
        t = i / (scallops * 16)
        x = lon_x(t)
        s = abs(math.sin(math.pi * t * scallops))
        pts.append((x, y0 + flip * s * 46 * K))
    line(pts, 13)
    line([(0, y0 - flip * 20 * K), (W * K, y0 - flip * 20 * K)], 18)
    line([(0, y0 - flip * 42 * K), (W * K, y0 - flip * 42 * K)], 6)
    for i in range(scallops):
        cx = lon_x((i + 0.5) / scallops)
        cy = y0 + flip * 66 * K
        r = 14 * K
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
        r2 = 7 * K
        cy2 = y0 + flip * 92 * K
        d.ellipse([cx - r2, cy2 - r2, cx + r2, cy2 + r2], fill=255)

# fine pinstripes framing the lettering band
for lat in (24, -24):
    line([(0, lat_y(lat)), (W * K, lat_y(lat))], 6)


def snowflake(cx, cy, r, width):
    for k in range(6):
        a = k * math.pi / 3
        ex, ey = cx + math.cos(a) * r, cy + math.sin(a) * r
        line([(cx, cy), (ex, ey)], width)
        for f in (0.45, 0.72):
            bx, by = cx + math.cos(a) * r * f, cy + math.sin(a) * r * f
            for s in (-1, 1):
                b = a + s * math.pi / 4
                line([(bx, by), (bx + math.cos(b) * r * 0.28, by + math.sin(b) * r * 0.28)], width * 0.8)
    rr = width * 1.3 * K
    d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=255)


def star(cx, cy, r):
    pts = []
    for k in range(10):
        a = -math.pi / 2 + k * math.pi / 5
        rad = r if k % 2 == 0 else r * 0.42
        pts.append((cx + math.cos(a) * rad, cy + math.sin(a) * rad))
    d.polygon(pts, fill=255)


# snowflakes and stars around the band, leaving the front (u = 0.30..0.70) clear for the number
band = [0.03, 0.12, 0.21, 0.79, 0.88, 0.97]
for i, u in enumerate(band):
    snowflake(lon_x(u), lat_y(0), 70 * K, 8)
for u in (0.075, 0.165, 0.255, 0.745, 0.835, 0.925):
    star(lon_x(u), lat_y(rng.choice([9, -9])), 22 * K)
# small stars higher and lower all the way round
for i in range(28):
    u = (i + 0.5) / 28
    for lat in (36, -36):
        star(lon_x(u + (0.0 if lat > 0 else 0.5 / 28)), lat_y(lat), 11 * K)

img = img.resize((W, H), Image.LANCZOS)
out = Image.new('RGBA', (W, H), (255, 255, 255, 0))
out.putalpha(img)
out.save(os.path.join(OUT, 'pattern.png'))

# glitter: tiny scattered flecks (used for the shimmer)
g = Image.new('L', (W, H), 0)
gd = ImageDraw.Draw(g)
for _ in range(2600):
    x, y = rng.uniform(0, W), rng.uniform(0, H)
    r = rng.choice([0.8, 1.0, 1.3, 1.8])
    gd.ellipse([x - r, y - r, x + r, y + r], fill=rng.randint(120, 255))
g = g.filter(ImageFilter.GaussianBlur(0.6))
gl = Image.new('RGBA', (W, H), (255, 255, 255, 0))
gl.putalpha(g)
gl.save(os.path.join(OUT, 'glitter.png'))
print('ok', os.path.join(OUT, 'pattern.png'))
