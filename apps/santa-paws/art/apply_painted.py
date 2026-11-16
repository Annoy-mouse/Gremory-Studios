#!/usr/bin/env python3
"""Turns the painted art pack (santa-paws-art/, see its README) into the sources build_art.py reads.

    python apps/santa-paws/art/apply_painted.py <path to santa-paws-art>
    python apps/santa-paws/art/build_art.py

Writes art/source/painted/ (symbol objects, tiles, Akita parts, reel frame), art/source/banners/ and
art/source/backyard/ (plate, dog house, tree, layers.json). build_art.py uses painted/ whenever it exists.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
PACK = sys.argv[1]
L = os.path.join(PACK, 'layers')
OUT = os.path.join(HERE, 'source', 'painted')
BY = os.path.join(HERE, 'source', 'backyard')
os.makedirs(OUT, exist_ok=True)


def layer(asset, name):
    d = os.path.join(L, asset)
    return Image.open(os.path.join(d, next(f for f in os.listdir(d) if f.endswith(name + '.png')))).convert('RGBA')


def square(img, pad=0.02):
    img = img.crop(img.getbbox())
    s = int(max(img.size) * (1 + 2 * pad))
    c = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    c.alpha_composite(img, ((s - img.width) // 2, (s - img.height) // 2))
    return c


# ---- symbols: object on its own, tile with the object's shadow smoothed away
IDS = {'H1': 'H1_santa_dog', 'H2': 'H2_teddy', 'H3': 'H3_bells', 'H4': 'H4_star', 'H5': 'H5_bow', 'H6': 'H6_bone',
       'H7': 'H7_dog_food', 'L1': 'L1_A', 'L2': 'L2_K', 'L3': 'L3_Q', 'L4': 'L4_J', 'S': 'S_scatter'}
for sid, asset in IDS.items():
    obj, tile = layer(asset, 'object'), layer(asset, 'tile')
    square(obj).save(os.path.join(OUT, f'{sid}.png'))
    w, h = tile.size
    b = int(w * 0.2)
    inner = tile.crop((b, b, w - b, h - b)).filter(ImageFilter.GaussianBlur(w * 0.05))
    mask = Image.new('L', inner.size, 0)
    mask.paste(255, (int(w * 0.03), int(w * 0.03), inner.width - int(w * 0.03), inner.height - int(w * 0.03)))
    tile.paste(inner, (b, b), mask.filter(ImageFilter.GaussianBlur(w * 0.02)))
    tile.save(os.path.join(OUT, f'tile_{sid}.png'))
# Scatter near miss: the same tile with its bulbs dimmed
t = np.array(Image.open(os.path.join(OUT, 'tile_S.png'))).astype(np.float32)
h, w = t.shape[:2]
yy, xx = np.mgrid[0:h, 0:w]
ring = (np.minimum(np.minimum(xx, w - xx), np.minimum(yy, h - yy)) < w * 0.16)[..., None]
grey = t[..., :3].mean(-1, keepdims=True)
t[..., :3] = np.where(ring, (t[..., :3] * 0.25 + grey * 0.75) * 0.45, t[..., :3] * 0.8)
Image.fromarray(t.astype(np.uint8)).save(os.path.join(OUT, 'tile_S_off.png'))
# Wild and the 11 ornaments
wild = Image.open(os.path.join(L, 'W_wild', '_restacked_reference.png')).convert('RGBA')
square(wild).save(os.path.join(OUT, 'W.png'))
for m in (2, 3, 4, 5, 10, 25, 50, 100, 200, 500, 1000):
    square(Image.open(os.path.join(L, f'M_{m}', '_restacked_reference.png')).convert('RGBA')).save(os.path.join(OUT, f'M_{m}.png'))
# Santa hat for the Santa Dog win, on the dog object's framing
dog = Image.open(os.path.join(OUT, 'H1.png'))
hat = layer('akita_santa', 'santa_hat'); hat = hat.crop(hat.getbbox())
k = dog.width * 0.62 / hat.width
hat = hat.resize((int(hat.width * k), int(hat.height * k)), Image.LANCZOS)
c = Image.new('RGBA', dog.size, (0, 0, 0, 0)); c.alpha_composite(hat, (int(dog.width * 0.36), int(dog.height * 0.0)))
c.save(os.path.join(OUT, 'H1_hat.png'))

# ---- Akita parts, on the canvases akita.ts expects (body 600x640 feet at y=596; head/ears/hat 500x500, chin at y=400)
def on_canvas(parts, size, scale, src_anchor, dst_anchor):
    c = Image.new('RGBA', size, (0, 0, 0, 0))
    for p in parts:
        p2 = p.resize((int(p.width * scale), int(p.height * scale)), Image.LANCZOS)
        tmp = Image.new('RGBA', size, (0, 0, 0, 0))
        tmp.paste(p2, (int(dst_anchor[0] - src_anchor[0] * scale), int(dst_anchor[1] - src_anchor[1] * scale)), p2)
        c.alpha_composite(tmp)
    return c

S2 = 2  # the layers are 2x the traced coordinates below
body = on_canvas([layer('akita_santa', 'body'), layer('akita_santa', 'arm_wave')], (600, 640), 1.2 / S2, (300 * S2, 735 * S2), (310, 596))
body.save(os.path.join(OUT, 'akita_body.png'))
on_canvas([layer('akita_santa', 'tail')], (300, 300), 1.2 / S2, (445 * S2, 520 * S2), (44, 268)).save(os.path.join(OUT, 'akita_tail.png'))
HEAD = dict(size=(500, 500), scale=1.0 / S2, src_anchor=(283 * S2, 322 * S2), dst_anchor=(250, 400))
on_canvas([layer('akita_hero', 'head')], **HEAD).save(os.path.join(OUT, 'akita_head.png'))
on_canvas([layer('akita_hero', 'ear_left')], **HEAD).save(os.path.join(OUT, 'akita_ear_left.png'))
on_canvas([layer('akita_hero', 'ear_right')], **HEAD).save(os.path.join(OUT, 'akita_ear_right.png'))
hat = layer('akita_santa', 'santa_hat'); hat = hat.crop(hat.getbbox())
k = 300 / hat.width
hat = hat.resize((300, int(hat.height * k)), Image.LANCZOS)
c = Image.new('RGBA', (500, 500), (0, 0, 0, 0)); c.alpha_composite(hat, (185, 52)); c.save(os.path.join(OUT, 'akita_hat.png'))

# ---- reel frame: window stretched to the 6x4 board (1200 x 800 at 2x) and centred on the canvas
meta = json.load(open(os.path.join(L, 'reel_frame', 'layers.json')))
wx, wy, ww, wh = meta['reel_window_px']
fr = layer('reel_frame', 'frame'); fr.alpha_composite(layer('reel_frame', 'bell_crest'))
sx, sy = 1200 / ww, 800 / wh
fr = fr.resize((int(fr.width * sx), int(fr.height * sy)), Image.LANCZOS)
cx, cy = (wx + ww / 2) * sx, (wy + wh / 2) * sy
half_w, half_h = int(max(cx, fr.width - cx)) + 2, int(max(cy, fr.height - cy)) + 2
c = Image.new('RGBA', (half_w * 2, half_h * 2), (0, 0, 0, 0)); c.alpha_composite(fr, (int(half_w - cx), int(half_h - cy)))
c.save(os.path.join(OUT, 'reel_frame.png'))

# ---- banners
for b in ('win', 'big_win', 'pawsome', 'diggin_for_gold'):
    Image.open(os.path.join(L, f'banner_{b}', '_restacked_reference.png')).save(os.path.join(HERE, 'source', 'banners', f'banner_{b}.png'))

# ---- backyard layers at 2x the painting (2752 x 1536)
bm = json.load(open(os.path.join(L, 'background_landscape', 'layers.json')))
W, H = bm['size'][0] * 2 // 3, bm['size'][1] * 2 // 3
def bg(name): return layer('background_landscape', name).resize((W, H), Image.LANCZOS)
plate = bg('yard_plate'); plate.alpha_composite(bg('moon')); plate.convert('RGB').save(os.path.join(BY, 'plate.png'))
Image.open(os.path.join(L, 'background_landscape', '_restacked_reference.png')).resize((W, H), Image.LANCZOS).save(os.path.join(BY, 'backyard_painting.png'))
boxes = {}
for key, name in (('doghouse', 'doghouse'), ('tree', 'tree')):
    im = bg(name); x0, y0, x1, y1 = im.getbbox(); im.crop((x0, y0, x1, y1)).save(os.path.join(BY, f'{key}.png'))
    boxes[key] = {'x': x0, 'y': y0, 'w': x1 - x0, 'h': y1 - y0}
t = boxes['tree']
lights = [{'x': round(l['x'] * 2 / 3 - t['x'], 1), 'y': round(l['y'] * 2 / 3 - t['y'], 1)} for l in bm['tree_light_positions']]
json.dump({'width': W, 'height': H, **boxes, 'lights': lights, 'star': {'x': 1328 * 2 - t['x'], 'y': 26 * 2 - t['y']}, 'painted_lights': True},
          open(os.path.join(BY, 'layers.json'), 'w'), indent=1)
print('painted sources written to', OUT)
