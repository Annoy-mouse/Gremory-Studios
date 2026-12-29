#!/usr/bin/env python3
"""The Swarm symbol (Dec 29): a red danger badge with a bold ink rim and a toxic green ring, one big zombee in front
and two smaller ones behind, all with a bold black outline. Built from the single zombee picture (parts/Z/zbee.webp).
Out: web/assets/img/parts/Z/calm.webp (on the reels), open.webp (the big zombee has flown off: badge and the two
behind), and web/assets/img/sym_Z.webp (paytable / menus). The old cluster pictures are in art/source/swarm_v1/."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageChops
web = Path(__file__).resolve().parents[2] / 'web/assets/img'
N = 512
bee = Image.open(web / 'parts/Z/zbee.webp').convert('RGBA')
bee = ImageEnhance.Color(bee).enhance(1.25); bee = ImageEnhance.Contrast(bee).enhance(1.08)

def outline(im, px, col=(12, 6, 14, 255)):
    a = im.split()[3].point(lambda v: 255 if v > 90 else 0).filter(ImageFilter.MaxFilter(px * 2 + 1))
    base = Image.new('RGBA', im.size, (0, 0, 0, 0)); base.paste(Image.new('RGBA', im.size, col), (0, 0), a)
    base.alpha_composite(im); return base

def place(canvas, im, cx, cy, h, dark=0.0, flip=False):
    k = h / im.height; im = im.resize((round(im.width * k), round(h)), Image.LANCZOS)
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if dark:
        r, g, b, a = im.split(); im = Image.merge('RGBA', (*(c.point(lambda v: int(v * (1 - dark))) for c in (r, g, b)), a))
    pad = 10; big = Image.new('RGBA', (im.width + pad * 2, im.height + pad * 2)); big.alpha_composite(im, (pad, pad))
    big = outline(big, 5)
    canvas.alpha_composite(big, (round(cx - big.width / 2), round(cy - big.height / 2)))

def badge():
    S = N * 4; im = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(im)
    c, R = S / 2, S * 0.46
    d.ellipse([c - R, c - R, c + R, c + R], fill=(12, 6, 14, 255))                    # ink rim
    r1 = R - S * 0.03; d.ellipse([c - r1, c - r1, c + r1, c + r1], fill=(166, 255, 58, 255))   # toxic ring
    r2 = r1 - S * 0.022; d.ellipse([c - r2, c - r2, c + r2, c + r2], fill=(12, 6, 14, 255))
    r3 = r2 - S * 0.012
    for i in range(60, 0, -1):                                                         # deep red to hot centre
        t = i / 60; rr = r3 * t
        col = (int(70 + 150 * (1 - t) ** 1.4), int(10 + 30 * (1 - t) ** 2), int(26 + 20 * (1 - t)), 255)
        d.ellipse([c - rr, c - rr, c + rr, c + rr], fill=col)
    return im.resize((N, N), Image.LANCZOS)

def build(with_hero):
    im = badge()
    place(im, bee, N * 0.27, N * 0.40, N * 0.42, dark=0.28)
    place(im, bee, N * 0.74, N * 0.40, N * 0.42, dark=0.28, flip=True)
    if with_hero: place(im, bee, N * 0.50, N * 0.53, N * 0.74)
    return im

calm, open_ = build(True), build(False)
calm.save(web / 'parts/Z/calm.webp', 'WEBP', quality=90, method=6)
open_.save(web / 'parts/Z/open.webp', 'WEBP', quality=90, method=6)
calm.save(web / 'sym_Z.webp', 'WEBP', quality=90, method=6)
print('wrote calm, open, sym_Z')
