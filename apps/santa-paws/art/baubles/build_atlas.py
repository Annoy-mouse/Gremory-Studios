"""Gremory Studios - bauble runtime atlases.

    python build_atlas.py   -> ../../src/baubles/assets/{body,pattern,text}_{hd,sd}.webp + baubles.json

body     paint_<colour> x10, gold, spec (additive), cap, string - full 2.3-unit frames (hd 384 px, sd 192 px tiles)
pattern  the ten surface patterns, equirectangular, each with a wrapped gutter left/right so the shader can wrap
         longitude without seams (hd 1024x512, sd 512x256 per pattern)
text     the eleven multiplier values, 2:1 (hd 512x256, sd 256x128)
Resizing is done on premultiplied pixels (no dark fringes).
"""
import json
import os

from PIL import Image, ImageChops, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
M = os.path.join(HERE, 'masters')
OUT = os.path.join(HERE, '..', '..', 'src', 'baubles', 'assets')
os.makedirs(OUT, exist_ok=True)

COLOURS = ['ruby', 'emerald', 'sapphire', 'amethyst', 'champagne', 'cyan', 'rose', 'pearl', 'copper', 'teal']
VALUES = ['2', '3', '4', '5', '10', '25', '50', '100', '200', '500', '1000', 'WILD']  # WILD: the Wild bauble
GEOM = {'view': 1.15, 'radius': 0.62, 'centreY': -0.08, 'textLon': 77.0, 'textLat': 38.5}
TIERS = {'hd': {'body': 384, 'pattern': (1024, 512), 'text': (512, 256), 'gutter': 8},
         'sd': {'body': 192, 'pattern': (512, 256), 'text': (256, 128), 'gutter': 4}}


def load(name):
    return Image.open(os.path.join(M, f'{name}.png')).convert('RGBA')


def resize(im, size):
    return im.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')


def additive(im):
    """highlights on black -> alpha = brightness, colour un-premultiplied (PixiJS premultiplies it back)"""
    r, g, b, a = im.split()
    lum = ImageChops.multiply(ImageChops.lighter(ImageChops.lighter(r, g), b), a)
    px = list(zip(r.getdata(), g.getdata(), b.getdata(), lum.getdata()))
    out = [((rr * 255 // k, gg * 255 // k, bb * 255 // k, k) if k else (0, 0, 0, 0)) for rr, gg, bb, k in px]
    o = Image.new('RGBA', im.size)
    o.putdata([(min(255, a_), min(255, b_), min(255, c_), d_) for a_, b_, c_, d_ in out])
    return o


body_src = {f'paint_{c}': load(f'paint_{c}') for c in COLOURS}
body_src['gold'] = load('gold')
body_src['spec'] = additive(load('spec'))
body_src['cap'] = load('cap')
body_src['string'] = load('string')
patterns = {c: load(f'pattern_{c}') for c in COLOURS}
def legible(im):
    """Readability on every bauble colour, in the lettering's own style: the gold letters' maroon outline (made by
    outline_words.py / the 3D render) is too thin to separate them from the light paints (teal, cyan, pearl, champagne).
    Round it goes a second, deeper outline in the same maroon family (lit a touch along its top edge, like the first),
    and a soft drop shadow down and to the right lifts the lettering off the glass. Sizes are for the 512 x 256 masters."""
    from PIL import ImageEnhance
    W, H = im.size
    a = im.getchannel('A')
    ring = a.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(0.9))         # ~4 px, smooth
    ring = ring.point(lambda v: 255 if v > 110 else int(v * 255 / 110))
    body = Image.new('RGBA', (W, H))
    for y in range(H):                                                                       # deep maroon, lit at the top
        t = y / H
        body.paste((int(58 - 34 * t), int(6 - 4 * t), int(20 - 10 * t), 255), (0, y, W, y + 1))
    body.putalpha(ring)
    lit = ImageChops.subtract(ring, ring.transform(ring.size, Image.AFFINE, (1, 0, 0, 0, 1, -2))).filter(ImageFilter.GaussianBlur(0.8))
    hl = Image.new('RGBA', (W, H), (255, 190, 170, 0))
    hl.putalpha(lit.point(lambda v: int(v * 0.35)))
    sh = Image.new('RGBA', (W, H), (12, 2, 8, 0))
    sh.putalpha(ring.transform(ring.size, Image.AFFINE, (1, 0, -3, 0, 1, -6)).filter(ImageFilter.GaussianBlur(5)).point(lambda v: int(v * 0.6)))
    # a touch more depth in the gold itself (contrast), so its light and dark faces read at small sizes
    rgb = ImageEnhance.Contrast(im.convert('RGB')).enhance(1.12)
    gold = rgb.convert('RGBA'); gold.putalpha(a)
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for layer in (sh, body, hl, gold):
        out = Image.alpha_composite(out, layer)
    return out


texts = {v: legible(load(f'text_{v}')) for v in VALUES}

meta = {'geometry': GEOM, 'colours': COLOURS, 'values': VALUES, 'tiers': {}}
for tier, t in TIERS.items():
    info = {}
    # body
    names = list(body_src)
    cols = 4
    rows = (len(names) + cols - 1) // cols
    s = t['body']
    atlas = Image.new('RGBA', (cols * s, rows * s))
    frames = {}
    for i, n in enumerate(names):
        x, y = (i % cols) * s, (i // cols) * s
        atlas.paste(resize(body_src[n], (s, s)), (x, y))
        frames[n] = [x, y, s, s]
    atlas.save(os.path.join(OUT, f'body_{tier}.webp'), 'WEBP', quality=92, method=6, alpha_quality=100)
    info['body'] = {'file': f'body_{tier}.webp', 'size': atlas.size, 'frames': frames}
    # patterns: 2 columns, wrapped gutters
    pw, ph = t['pattern']
    g = t['gutter']
    cols = 2
    rows = (len(COLOURS) + 1) // 2
    atlas = Image.new('RGBA', (cols * (pw + 2 * g), rows * ph))
    frames = {}
    for i, c in enumerate(COLOURS):
        p = resize(patterns[c], (pw, ph))
        x, y = (i % cols) * (pw + 2 * g), (i // cols) * ph
        atlas.paste(p, (x + g, y))
        atlas.paste(p.crop((pw - g, 0, pw, ph)), (x, y))           # left gutter = right edge
        atlas.paste(p.crop((0, 0, g, ph)), (x + g + pw, y))        # right gutter = left edge
        frames[c] = [x + g, y, pw, ph]
    atlas.save(os.path.join(OUT, f'pattern_{tier}.webp'), 'WEBP', quality=90, method=6, alpha_quality=100)
    info['pattern'] = {'file': f'pattern_{tier}.webp', 'size': atlas.size, 'frames': frames}
    # text
    tw, th = t['text']
    cols = 4
    rows = (len(VALUES) + cols - 1) // cols
    atlas = Image.new('RGBA', (cols * tw, rows * th))
    frames = {}
    for i, v in enumerate(VALUES):
        x, y = (i % cols) * tw, (i // cols) * th
        atlas.paste(resize(texts[v], (tw, th)), (x, y))
        frames[v] = [x, y, tw, th]
    atlas.save(os.path.join(OUT, f'text_{tier}.webp'), 'WEBP', quality=92, method=6, alpha_quality=100)
    info['text'] = {'file': f'text_{tier}.webp', 'size': atlas.size, 'frames': frames}
    meta['tiers'][tier] = info
    print(tier, {k: os.path.getsize(os.path.join(OUT, v['file'])) // 1024 for k, v in info.items()}, 'KB')

with open(os.path.join(OUT, 'baubles.json'), 'w', encoding='utf-8') as f:
    json.dump(meta, f, indent=1)

# paytable picture for the Multiplier Wild (M): the ruby bauble showing 25x
ref = Image.open(os.path.join(M, 'preview_ruby_25.png')).convert('RGBa')
pic = ref.crop((110, 70, 914, 874)).resize((200, 200), Image.LANCZOS).convert('RGBA')
pic.save(os.path.join(HERE, '..', '..', 'src', 'assets', 'paytable', 'M.png'), optimize=True)
# paytable picture for the Wild (W): the ruby bauble showing WILD
ref = Image.open(os.path.join(M, 'preview_ruby_WILD.png')).convert('RGBa')
pic = ref.crop((110, 70, 914, 874)).resize((200, 200), Image.LANCZOS).convert('RGBA')
pic.save(os.path.join(HERE, '..', '..', 'src', 'assets', 'paytable', 'W.png'), optimize=True)
print('ok')
