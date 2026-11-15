"""Gremory Studios - frost symbol atlas builder.

Turns the Blender master layers (render_symbol.py) into the runtime texture atlases PixiJS loads:

    python build_atlas.py A            # masters/A/*.png -> ../../src/frost/assets/A_{hd,sd}.webp + A.json

Adds three layers made from the letter's alpha:
    shadow  soft drop shadow under the letter
    glow    blurred white silhouette, tinted and added at runtime for win light
    spec    the highlight render turned into an additive layer (alpha = brightness)

Resizing is done on premultiplied pixels so edges never get dark fringes.
Tiles: hd = 512 px (desktop, up to ~2x DPR at the game's cell size), sd = 256 px (mobile / low power).
"""
import json
import os
import sys

from PIL import Image, ImageChops, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
SYMBOL = sys.argv[1] if len(sys.argv) > 1 else 'A'
MASTERS = os.path.join(HERE, 'masters', SYMBOL)
OUT = os.path.join(HERE, '..', '..', 'src', 'frost', 'assets')
VIEW = 1.15  # the render shows -VIEW..VIEW cell units (render_symbol.py)
ORDER = ['bg', 'env', 'rear', 'frost', 'shadow', 'letter', 'spec', 'glow', 'snow', 'front']
COLS = 4
TIERS = {'hd': 512, 'sd': 256}
os.makedirs(OUT, exist_ok=True)


def load(name):
    return Image.open(os.path.join(MASTERS, f'{name}.png')).convert('RGBA')


layers = {n: load(n) for n in ['bg', 'env', 'rear', 'frost', 'letter', 'spec', 'snow', 'front']}
S = layers['letter'].size[0]
alpha = layers['letter'].getchannel('A')
ANCHORS = {}
RIG = None
PARTS = []
BOXES = {}
# painted layers from the studio (art/frost/source/<SYMBOL>): bone.png -> letter, bow.png -> core, bell.png -> deco.
# They share one 512 canvas; the whole group is scaled to fill the window and centred.
SOURCE = os.path.join(HERE, 'source', SYMBOL)
if os.path.exists(os.path.join(SOURCE, 'layout.json')):
    # laid out by hand (layout.json): each layer placed in window units, a pivot for the swing
    lay = json.load(open(os.path.join(SOURCE, 'layout.json')))
    window = S * 0.86 / VIEW
    for name, parts in lay['layers'].items():
        # 'onto': added over the rendered master layer of that name (the Teddy's snow onto the frame's snow)
        P = parts[0] if isinstance(parts, list) else parts
        out = layers[name].copy() if P.get('onto') else Image.new('RGBA', (S, S), (0, 0, 0, 0))
        for L in (parts if isinstance(parts, list) else [parts]):
            im = Image.open(os.path.join(SOURCE, L['file'])).convert('RGBA')
            k = window * L['w'] / im.size[0]
            big = im.convert('RGBa').resize((round(im.size[0] * k), round(im.size[1] * k)), Image.LANCZOS).convert('RGBA')
            cx, cy = S / 2 + L['x'] * window, S / 2 + L['y'] * window
            part = Image.new('RGBA', (S, S), (0, 0, 0, 0))
            part.paste(big, (round(cx - big.size[0] / 2), round(cy - big.size[1] / 2)), big)
            out = Image.alpha_composite(out, part)
        layers[name] = out
        if P.get('onto'):
            continue
        # the layer's own pivot: its first part's centre, or 'pivot' (window units) if given
        px, py = lay.get('pivots', {}).get(name, [P['x'], P['y']])
        ANCHORS[name] = [round((S / 2 + px * window) / S, 4), round((S / 2 + py * window) / S, 4)]
    if 'rig' in lay:
        # the dog's rig points, from fractions of his picture to tile fractions (layers.core[0] places the picture)
        P0 = lay['layers']['core'][0] if isinstance(lay['layers']['core'], list) else lay['layers']['core']
        pim = Image.open(os.path.join(SOURCE, P0['file']))
        pw = window * P0['w']
        ph = pw * pim.size[1] / pim.size[0]
        x0 = S / 2 + P0['x'] * window - pw / 2
        y0 = S / 2 + P0['y'] * window - ph / 2
        bb = layers['core'].getchannel('A').getbbox()
        pad = S * 0.02
        crop = [max(0, bb[0] - pad) / S, max(0, bb[1] - pad) / S, (min(S, bb[2] + pad) - max(0, bb[0] - pad)) / S, (min(S, bb[3] + pad) - max(0, bb[1] - pad)) / S]
        RIG = {'crop': [round(v, 4) for v in crop],
               'points': {k: [round((x0 + fx * pw) / S, 4), round((y0 + fy * ph) / S, 4)] for k, (fx, fy) in lay['rig']['points'].items()},
               'radii': {k: round(v * pw / S, 4) for k, v in lay['rig']['radii'].items()}}
    if 'swing' in lay:
        ANCHORS['swing'] = [round((S / 2 + lay['swing'][0] * window) / S, 4), round((S / 2 + lay['swing'][1] * window) / S, 4)]
    # 'parts' (the Bow's pieces): extra layers that move on their own, drawn just above the letter in the order listed.
    # Each gets a tile of its own; the runtime finds them by name (assets.ts: atlas.parts) with their visible boxes.
    PARTS = []
    for name, L in lay.get('parts', {}).items():
        im = Image.open(os.path.join(SOURCE, L['file'])).convert('RGBA')
        k = window * L['w'] / im.size[0]
        big = im.convert('RGBa').resize((round(im.size[0] * k), round(im.size[1] * k)), Image.LANCZOS).convert('RGBA')
        cx, cy = S / 2 + L['x'] * window, S / 2 + L['y'] * window
        out = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        out.paste(big, (round(cx - big.size[0] / 2), round(cy - big.size[1] / 2)), big)
        layers[name] = out
        PARTS.append(name)
        px, py = lay.get('pivots', {})[name]
        ANCHORS[name] = [round((S / 2 + px * window) / S, 4), round((S / 2 + py * window) / S, 4)]
        bb = out.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
        pad = S * 0.01
        BOXES[name] = [round(max(0, bb[0] - pad) / S, 4), round(max(0, bb[1] - pad) / S, 4), round((min(S, bb[2] + pad) - max(0, bb[0] - pad)) / S, 4), round((min(S, bb[3] + pad) - max(0, bb[1] - pad)) / S, 4)]
    # named points (window units -> tile fractions) for the runtime, e.g. the Gift's front edge and the robot's chest
    for k, (px, py) in lay.get('points', {}).items():
        ANCHORS[k] = [round((S / 2 + px * window) / S, 4), round((S / 2 + py * window) / S, 4)]
    ANCHORS.pop('letter', None)
    alpha = layers['letter'].getchannel('A')
    SILHOUETTE = lay.get('silhouette')
    HIDDEN = lay.get('hidden_at_rest', [])
    layers['spec'] = Image.new('RGBA', (S, S), (0, 0, 0, 255))
elif os.path.isdir(SOURCE):
    src = {n: Image.open(os.path.join(SOURCE, f'{f}.png')).convert('RGBA') for n, f in (('letter', 'bone'), ('core', 'bow'), ('deco', 'bell'))}
    box = src['letter'].getchannel('A').getbbox()
    for im in src.values():
        bb = im.getchannel('A').getbbox()
        box = (min(box[0], bb[0]), min(box[1], bb[1]), max(box[2], bb[2]), max(box[3], bb[3]))
    window = S * 0.86 / VIEW              # the window inside the frame, in master pixels
    k = window * 0.9 / (src['letter'].getchannel('A').getbbox()[2] - src['letter'].getchannel('A').getbbox()[0])
    cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    def place(im):
        big = im.convert('RGBa').resize((round(im.size[0] * k), round(im.size[1] * k)), Image.LANCZOS).convert('RGBA')
        out = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        out.paste(big, (round(S / 2 - cx * k), round(S / 2 - cy * k + S * 0.01)), big)
        return out
    for name, im in src.items():
        layers[name] = place(im)
    # the bell swings from its hanging ring: the top centre of the bell, as a fraction of the tile
    bb = layers['deco'].getchannel('A').getbbox()
    ANCHORS['deco'] = [round((bb[0] + bb[2]) / 2 / S, 4), round(bb[1] / S, 4)]
    bb = layers['core'].getchannel('A').getbbox()
    ANCHORS['core'] = [round((bb[0] + bb[2]) / 2 / S, 4), round((bb[1] + bb[3]) / 2 / S, 4)]
    alpha = layers['letter'].getchannel('A')
    # no rendered highlights for painted art (the paint has its own)
    layers['spec'] = Image.new('RGBA', (S, S), (0, 0, 0, 255))
# extra animated layers: 'core' (Star: candy heart; Bone: bow) and 'deco' (Bone: bell)
SILHOUETTE = globals().get('SILHOUETTE')
HIDDEN = globals().get('HIDDEN', [])
for extra in ('core', 'deco', 'trim'):
    if extra not in layers and os.path.exists(os.path.join(MASTERS, f'{extra}.png')):
        layers[extra] = load(extra)
    if extra in layers:
        ORDER.insert(ORDER.index('letter') + {'core': 1, 'deco': 2, 'trim': 3}[extra], extra)
        if SILHOUETTE is None or extra in SILHOUETTE:
            alpha = ImageChops.lighter(alpha, layers[extra].getchannel('A'))
# layout.json 'silhouette': only these layers cast the shadow and glow (the Gift's robot is hidden in the box at rest)
for i, name in enumerate(PARTS):
    ORDER.insert(ORDER.index('letter') + 1 + i, name)

# drop shadow: down-right, soft, cool navy (light comes from the top left)
off = (round(S * 0.012), round(S * 0.022))
sh_a = ImageChops.offset(alpha, *off).filter(ImageFilter.GaussianBlur(S * 0.012)).point(lambda v: int(v * 0.6))
shadow = Image.new('RGBA', (S, S), (8, 16, 40, 0))
shadow.putalpha(sh_a)
layers['shadow'] = shadow

# glow: white silhouette with a soft halo
g_a = ImageChops.lighter(alpha.filter(ImageFilter.GaussianBlur(S * 0.006)), alpha.filter(ImageFilter.GaussianBlur(S * 0.03)))
glow = Image.new('RGBA', (S, S), (255, 255, 255, 0))
glow.putalpha(g_a)
layers['glow'] = glow

# spec: additive. alpha = brightest channel, colour un-premultiplied so PixiJS's premultiply restores it
sp = layers['spec']
r, g, b, a = sp.split()
lum = ImageChops.lighter(ImageChops.lighter(r, g), b)
lum = ImageChops.multiply(lum, a)
# per-pixel un-premultiply
px_r, px_g, px_b, px_a = [list(c.getdata()) for c in (r, g, b, lum)]
out_r, out_g, out_b = [], [], []
for i in range(len(px_a)):
    k = px_a[i]
    if k:
        out_r.append(min(255, px_r[i] * 255 // k)); out_g.append(min(255, px_g[i] * 255 // k)); out_b.append(min(255, px_b[i] * 255 // k))
    else:
        out_r.append(0); out_g.append(0); out_b.append(0)
spec = Image.new('RGBA', (S, S))
spec.putdata(list(zip(out_r, out_g, out_b, px_a)))
layers['spec'] = spec

meta = {'symbol': SYMBOL, 'view': VIEW, 'cols': COLS, 'order': ORDER, 'anchors': ANCHORS, 'tiers': {}}
if BOXES:
    meta['boxes'] = BOXES
if RIG:
    meta['rig'] = RIG
rows = (len(ORDER) + COLS - 1) // COLS
for tier, size in TIERS.items():
    atlas = Image.new('RGBA', (COLS * size, rows * size), (0, 0, 0, 0))
    frames = {}
    for i, name in enumerate(ORDER):
        tile = layers[name].convert('RGBa').resize((size, size), Image.LANCZOS).convert('RGBA')
        x, y = (i % COLS) * size, (i // COLS) * size
        atlas.paste(tile, (x, y))
        frames[name] = [x, y, size, size]
    file = f'{SYMBOL}_{tier}.webp'
    atlas.save(os.path.join(OUT, file), 'WEBP', quality=92, method=6, alpha_quality=100)
    meta['tiers'][tier] = {'file': file, 'tile': size, 'frames': frames}
    print(tier, file, os.path.getsize(os.path.join(OUT, file)) // 1024, 'KB')

# paytable picture for the HUD's Info panel (src/assets/paytable/<game id>.png, 200 px like the other symbols)
PAYTABLE = {'A': 'L1', 'K': 'L2', 'Q': 'L3', 'J': 'L4', 'STAR': 'H4', 'BONE': 'H6', 'BELL': 'H3', 'AKITA': 'H1', 'TEDDY': 'H2', 'GIFT': 'H7', 'GLOBE': 'H5'}
if SYMBOL in PAYTABLE:
    ref = Image.open(os.path.join(MASTERS, '_reference.png')).convert('RGBA')
    if os.path.isdir(SOURCE):
        # painted layers: the reference is the composite of every layer (Blender only rendered the frame)
        ref = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        for name in ORDER:
            if name not in ('glow', 'spec') and name not in HIDDEN and name not in PARTS:
                ref = Image.alpha_composite(ref, layers[name])
        ref.save(os.path.join(MASTERS, '_composite.png'))
    ref = ref.convert('RGBa')
    pic = ref.resize((200, 200), Image.LANCZOS).convert('RGBA')
    pic_path = os.path.join(HERE, '..', '..', 'src', 'assets', 'paytable', f'{PAYTABLE[SYMBOL]}.png')
    pic.save(pic_path, optimize=True)
    print('paytable', os.path.normpath(pic_path))

with open(os.path.join(OUT, f'{SYMBOL}.json'), 'w', encoding='utf-8') as f:
    json.dump(meta, f, indent=1)
print('ok')
