"""Add the dark lettering outline to word lettering (text_WILD.png) in 2D.

Blender's curve offset and bevel make spikes on the W's sharp corners, so render_bauble.py renders only the gold
letters for words and this script adds an outline matching the numbers' (dark maroon, same thickness, a soft lit top
edge and a gentle drop to the lower right).

    python outline_words.py [masters/text_WILD.png ...]
"""
import os
import sys

from PIL import Image, ImageChops, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
files = sys.argv[1:] or [os.path.join(HERE, 'masters', f'text_{v}.png') for v in ('2', '3', '4', '5', '10', '25', '50', '100', '200', '500', '1000', 'WILD')]
for path in files:
    gold = Image.open(path).convert('RGBA')
    W, H = gold.size
    a = gold.getchannel('A')
    r = max(2, round(W * 0.02))  # outline thickness, matched to the numbers' outline at this size
    grown = a.filter(ImageFilter.MaxFilter(r * 2 + 1)).filter(ImageFilter.GaussianBlur(r * 0.18))
    grown = grown.point(lambda v: 255 if v > 110 else int(v * 255 / 110))
    # outline body: deep maroon, lighter towards the top (lit from above like the 3D outline)
    body = Image.new('RGBA', (W, H))
    for y in range(H):
        t = y / H
        c = (int(70 - 40 * t), int(8 - 6 * t), int(22 - 12 * t), 255)
        body.paste(c, (0, y, W, y + 1))
    body.putalpha(grown)
    # soft highlight on the outline's top edge
    top = ImageChops.subtract(grown, grown.transform(grown.size, Image.AFFINE, (1, 0, 0, 0, 1, -max(1, r // 3)))).filter(ImageFilter.GaussianBlur(1))
    hl = Image.new('RGBA', (W, H), (255, 170, 150, 0))
    hl.putalpha(top.point(lambda v: int(v * 0.45)))
    # shadow under the outline
    sh = Image.new('RGBA', (W, H), (10, 0, 4, 0))
    sh.putalpha(grown.transform(grown.size, Image.AFFINE, (1, 0, -r * 0.3, 0, 1, -r * 0.45)).filter(ImageFilter.GaussianBlur(r * 0.5)).point(lambda v: int(v * 0.6)))
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for layer in (sh, body, hl, gold):
        out = Image.alpha_composite(out, layer)
    out.save(path)
    print('outlined', path)
