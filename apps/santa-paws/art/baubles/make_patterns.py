"""Gremory Studios - ten bauble surface patterns, one per bauble colour (gold decoration, equirectangular).

    python make_patterns.py   -> masters/pattern_<colour>.png (2048 x 1024, white = gold, alpha = coverage)

u (x) = longitude, 0.5 = the front (where the multiplier sits); v (y) = latitude, 0 = top.
Every pattern wraps seamlessly around the globe. A soft clear window is kept at the front so the lettering
always reads; two fine pinstripes frame it on every bauble so the family stays coherent.
Pattern goes with the bauble design only - never with the multiplier value.
"""
import math
import os
import random

from PIL import Image, ImageChops, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'masters')
os.makedirs(OUT, exist_ok=True)
W, H, K = 2048, 1024, 2
SW, SH = W * K, H * K


def lat_y(lat):
    return (0.5 - lat / 180) * SH


def lon_x(u):
    return u * SW  # no wrapping here: Canvas draws shifted copies so shapes cross the seam cleanly


class Canvas:
    def __init__(self):
        self.img = Image.new('L', (SW, SH), 0)
        self.d = ImageDraw.Draw(self.img)

    def line(self, pts, w):
        # draw wrapped copies so shapes crossing the seam continue on the other side
        for off in (-SW, 0, SW):
            self.d.line([(x + off, y) for x, y in pts], fill=255, width=max(1, int(w * K * 1.5)), joint='curve')

    def poly(self, pts):
        for off in (-SW, 0, SW):
            self.d.polygon([(x + off, y) for x, y in pts], fill=255)

    def dot(self, x, y, r):
        for off in (-SW, 0, SW):
            self.d.ellipse([x + off - r * K * 1.25, y - r * K * 1.25, x + off + r * K * 1.25, y + r * K * 1.25], fill=255)

    def ring(self, lat, w):
        self.d.line([(0, lat_y(lat)), (SW, lat_y(lat))], fill=255, width=int(w * K * 1.4))


def star(c, x, y, r, points=5, inner=0.42):
    pts = []
    for k in range(points * 2):
        a = -math.pi / 2 + k * math.pi / points
        rad = r if k % 2 == 0 else r * inner
        pts.append((x + math.cos(a) * rad * K, y + math.sin(a) * rad * K))
    c.poly(pts)


def snowflake(c, x, y, r, w):
    for k in range(6):
        a = k * math.pi / 3
        c.line([(x, y), (x + math.cos(a) * r * K, y + math.sin(a) * r * K)], w)
        for f in (0.45, 0.72):
            bx, by = x + math.cos(a) * r * K * f, y + math.sin(a) * r * K * f
            for s in (-1, 1):
                b = a + s * math.pi / 4
                c.line([(bx, by), (bx + math.cos(b) * r * K * 0.28, by + math.sin(b) * r * K * 0.28)], w * 0.8)
    c.dot(x, y, w * 1.3)


def scallop_collars(c, lat=50, n=18, depth=46, w=13):
    for la, flip in ((lat, 1), (-lat, -1)):
        y0 = lat_y(la)
        pts = [(lon_x(i / (n * 16)), y0 + flip * abs(math.sin(math.pi * i / 16)) * depth * K) for i in range(n * 16 + 1)]
        c.line(pts, w)
        c.ring(la + flip * 10, 18)
        for i in range(n):
            c.dot(lon_x((i + 0.5) / n), y0 + flip * (depth + 22) * K, 14)


# ------------------------------------------------------------------ the ten designs
def ruby(c, r):  # lace collars, snowflakes and stars (the classic)
    scallop_collars(c)
    for u in (0.03, 0.12, 0.21, 0.79, 0.88, 0.97):
        snowflake(c, lon_x(u), lat_y(0), 70, 8)
    for i in range(28):
        for la in (36, -36):
            star(c, lon_x((i + (0 if la > 0 else 0.5)) / 28), lat_y(la), 11)


def emerald(c, r):  # holly garland: leaves and berries swagging around the top and bottom
    for la, flip in ((44, 1), (-44, -1)):
        n = 10
        for i in range(n):
            u0 = i / n
            pts = [(lon_x(u0 + t / n), lat_y(la) + flip * math.sin(math.pi * t) * 60 * K) for t in [k / 30 for k in range(31)]]
            c.line(pts, 9)
            for t in (0.25, 0.5, 0.75):
                x = lon_x(u0 + t / n)
                y = lat_y(la) + flip * math.sin(math.pi * t) * 60 * K
                for s in (-1, 1):
                    leaf = []
                    for k in range(21):
                        q = k / 20
                        lx = q * 50 * K
                        ly = math.sin(math.pi * q) * 15 * K * (1 + 0.25 * math.sin(q * math.pi * 6))
                        leaf.append((lx, ly))
                    leaf += [(lx, -ly) for lx, ly in reversed(leaf)]
                    ang = s * 0.9 + (0.3 if flip > 0 else -0.3)
                    c.poly([(x + lx * math.cos(ang) - ly * math.sin(ang), y + lx * math.sin(ang) + ly * math.cos(ang)) for lx, ly in leaf])
                for dx, dy in ((0, 0), (12, 8), (-12, 8)):
                    c.dot(x + dx * K, y + dy * K, 9)
    c.ring(62, 16)
    c.ring(-62, 16)


def sapphire(c, r):  # a diamond lattice of fine gold lines with a snowflake in every cell
    n = 16
    for i in range(n):
        u = i / n
        for la0, la1 in ((70, 30), (-30, -70)):
            c.line([(lon_x(u), lat_y(la0)), (lon_x(u + 1 / n), lat_y(la1))], 6)
            c.line([(lon_x(u + 1 / n), lat_y(la0)), (lon_x(u), lat_y(la1))], 6)
        snowflake(c, lon_x(u + 0.5 / n), lat_y(50), 22, 4)
        snowflake(c, lon_x(u + 0.5 / n), lat_y(-50), 22, 4)
    for u in (0.06, 0.18, 0.82, 0.94):
        snowflake(c, lon_x(u), lat_y(0), 55, 6)


def amethyst(c, r):  # curling filigree scrolls
    for la, flip in ((46, 1), (-46, -1)):
        n = 9
        for i in range(n):
            x0 = lon_x(i / n)
            cx, cy = x0 + SW / n / 2, lat_y(la)
            for s in (-1, 1):
                pts = []
                for k in range(70):
                    t = k / 69 * 2.6 * math.pi
                    rad = (52 - t * 5.5) * K
                    pts.append((cx + s * (math.cos(t) * rad + 40 * K), cy + flip * math.sin(t) * rad * 0.6))
                c.line(pts, 8)
            c.dot(cx, cy, 13)
        c.ring(la + flip * 24, 12)
    for u in (0.08, 0.2, 0.8, 0.92):
        star(c, lon_x(u), lat_y(0), 30, 4, 0.3)


def champagne(c, r):  # a starry night: stars of all sizes, denser towards the poles
    for _ in range(170):
        u = r.random()
        la = r.choice([1, -1]) * r.uniform(30, 75)
        star(c, lon_x(u), lat_y(la), r.uniform(6, 20))
    for i in range(24):
        c.dot(lon_x(i / 24), lat_y(28), 6)
        c.dot(lon_x(i / 24 + 1 / 48), lat_y(-28), 6)
    for u in (0.07, 0.19, 0.81, 0.93):
        star(c, lon_x(u), lat_y(0), 40)


def cyan(c, r):  # icicles dripping from the cap, frost dots rising from the bottom
    n = 40
    for i in range(n):
        u = i / n
        ln = r.uniform(70, 170)
        x = lon_x(u)
        c.poly([(x - 14 * K, lat_y(72)), (x + 14 * K, lat_y(72)), (x, lat_y(72) + ln * K)])
    c.ring(72, 22)
    for i in range(30):
        for j in range(3):
            c.dot(lon_x((i + 0.5 * j) / 30), lat_y(-40 - j * 9), 7 - j * 1.5)
    c.ring(-62, 14)
    for u in (0.05, 0.17, 0.83, 0.95):
        snowflake(c, lon_x(u), lat_y(0), 50, 6)


def rose(c, r):  # candy swirl: gold spiral stripes around the top and bottom caps, with little hearts
    n = 14
    for i in range(n):
        u = i / n
        for la0, la1 in ((80, 34), (-34, -80)):
            c.line([(lon_x(u + t * 0.08), lat_y(la0 + (la1 - la0) * t)) for t in [k / 20 for k in range(21)]], 12)
    for i in range(18):
        x, y = lon_x((i + 0.5) / 18), lat_y(26)
        for la in (26, -26):
            y = lat_y(la)
            heart = []
            for k in range(40):
                t = k / 39 * 2 * math.pi
                hx = 16 * math.sin(t) ** 3
                hy = -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))
                heart.append((x + hx * 0.8 * K, y + hy * 0.8 * K))
            c.poly(heart)


def pearl(c, r):  # argyle diamonds with stitched lines
    n = 12
    for i in range(n):
        u = i / n
        for la, flip in ((50, 1), (-50, -1)):
            cx, cy = lon_x(u + 0.5 / n), lat_y(la)
            hw, hh = SW / n / 2 * 0.8, 46 * K
            c.poly([(cx, cy - hh), (cx + hw, cy), (cx, cy + hh), (cx - hw, cy)])
            c.line([(lon_x(u), cy - hh * 1.3), (lon_x(u + 1 / n), cy + hh * 1.3)], 3)
            c.line([(lon_x(u + 1 / n), cy - hh * 1.3), (lon_x(u), cy + hh * 1.3)], 3)
    c.ring(70, 10)
    c.ring(-70, 10)
    for u in (0.08, 0.2, 0.8, 0.92):
        c.dot(lon_x(u), lat_y(0), 18)


def copper(c, r):  # bold zigzag chevron bands
    for la, flip in ((40, 1), (58, 1), (-40, -1), (-58, -1)):
        n = 24
        pts = [(lon_x(i / (n * 2)), lat_y(la) + (14 if i % 2 else -14) * K) for i in range(n * 2 + 1)]
        c.line(pts, 11)
    c.ring(72, 14)
    c.ring(-72, 14)
    for i in range(24):
        c.dot(lon_x((i + 0.5) / 24), lat_y(49), 7)
        c.dot(lon_x((i + 0.5) / 24), lat_y(-49), 7)
    for u in (0.07, 0.19, 0.81, 0.93):
        star(c, lon_x(u), lat_y(0), 32, 6, 0.5)


def teal(c, r):  # flowing ribbon waves with pearls riding the crests
    for la, amp, ph in ((46, 26, 0.0), (58, 18, 0.5), (-46, 26, 0.25), (-58, 18, 0.75)):
        n = 6
        pts = [(lon_x(k / 600), lat_y(la) + math.sin((k / 600 * n + ph) * 2 * math.pi) * amp * K) for k in range(601)]
        c.line(pts, 12)
        for i in range(n):
            t = (i + 0.25 - ph) / n
            c.dot(lon_x(t), lat_y(la) - amp * K, 10)
    for u in (0.06, 0.18, 0.82, 0.94):
        snowflake(c, lon_x(u), lat_y(0), 48, 6)


DESIGNS = {'ruby': ruby, 'emerald': emerald, 'sapphire': sapphire, 'amethyst': amethyst, 'champagne': champagne,
           'cyan': cyan, 'rose': rose, 'pearl': pearl, 'copper': copper, 'teal': teal}


def clear_window():
    """soft mask that keeps the lettering area at the front clear"""
    m = Image.new('L', (SW, SH), 255)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([lon_x(0.31), lat_y(27), lon_x(0.69), lat_y(-27)], radius=60 * K, fill=0)
    return m.filter(ImageFilter.GaussianBlur(10 * K))


if __name__ == '__main__':
    win = clear_window()
    for name, fn in DESIGNS.items():
        c = Canvas()
        fn(c, random.Random(hash(name) & 0xFFFF))
        img = ImageChops.multiply(c.img, win)
        frame = Canvas()
        frame.ring(28, 6)
        frame.ring(-28, 6)
        img = ImageChops.lighter(img, frame.img).resize((W, H), Image.LANCZOS)
        out = Image.new('RGBA', (W, H), (255, 255, 255, 0))
        out.putalpha(img)
        out.save(os.path.join(OUT, f'pattern_{name}.png'))
        print('pattern', name)
