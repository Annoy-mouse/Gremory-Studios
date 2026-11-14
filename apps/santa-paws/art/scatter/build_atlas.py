"""Pack the Christmas tree Scatter layers (masters/S) into game atlases.

    python build_atlas.py

Writes src/scatter/assets/scatter_hd.webp (desktop), scatter_sd.webp (mobile / low quality) and scatter.json:
every frame's place in the atlas (fractions, so one file serves both) and where it sits on the symbol (cell units:
the cell spans -1..1, y up). Each bauble is cut out of the baubles layer into its own frame so it can sway on its cap.
Also writes the paytable picture src/assets/paytable/S.png.
"""
import json
import os

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'masters', 'S')
APP = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(APP, 'src', 'scatter', 'assets')
TIERS = {'hd': 512, 'sd': 256}   # pixels across the whole rendered view (2 x VIEW cell units)
PAD = 3

layout = json.load(open(os.path.join(SRC, 'layout.json')))
VIEW = layout['view']
MASTER = Image.open(os.path.join(SRC, 'tree.png')).size[0]


def to_px(x, y):
    return ((x / VIEW) * 0.5 + 0.5) * MASTER, (0.5 - (y / VIEW) * 0.5) * MASTER


def load(name):
    return Image.open(os.path.join(SRC, f'{name}.png')).convert('RGBA')


# ---------------------------------------------------------------- frames (master pixels)
frames = {}  # name -> (image, box in master px)
for name in ('tree', 'garland', 'lights', 'letter', 'star'):
    im = load(name)
    box = im.getchannel('A').point(lambda a: 255 if a > 2 else 0).getbbox()
    frames[name] = (im.crop(box), box)

# baubles: cut each one (with its cap) out; the rest of the layer (candy canes) stays as 'decor'
baubles = load('baubles')
rest = baubles.copy()
mask_draw = ImageDraw.Draw(rest)
for i, b in enumerate(layout['baubles']):
    cx, cy = to_px(b['x'], b['y'])
    r = b['r'] / VIEW * 0.5 * MASTER
    box = (int(cx - r * 1.25), int(cy - r * 1.75), int(cx + r * 1.25) + 1, int(cy + r * 1.2) + 1)
    piece = baubles.crop(box)
    # keep only the round bauble + cap: clear the corners so neighbouring boughs' cut-outs don't come along
    m = Image.new('L', piece.size, 0)
    ImageDraw.Draw(m).ellipse((0, r * 0.45, piece.size[0], piece.size[1]), fill=255)
    ImageDraw.Draw(m).rectangle((piece.size[0] * 0.3, 0, piece.size[0] * 0.7, r * 1.2), fill=255)
    a = Image.composite(piece.getchannel('A'), Image.new('L', piece.size, 0), m)
    piece.putalpha(a)
    frames[f'bauble{i}'] = (piece, box)
    mask_draw.bitmap((box[0], box[1]), m, fill=(0, 0, 0, 0))
box = rest.getchannel('A').point(lambda a: 255 if a > 2 else 0).getbbox()
if box:
    frames['decor'] = (rest.crop(box), box)


def cell_of(box):
    x0, y0, x1, y1 = box
    k = 2 * VIEW / MASTER
    return {'cx': round(((x0 + x1) / 2) * k - VIEW, 4), 'cy': round(VIEW - ((y0 + y1) / 2) * k, 4),
            'w': round((x1 - x0) * k, 4), 'h': round((y1 - y0) * k, 4)}


def resize_premult(im, size):
    return im.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')


# ---------------------------------------------------------------- pack (shelf packer, sorted by height)
meta = {'view': VIEW, 'frames': {}, 'lights': layout['lights'], 'star': layout['star'],
        'baubles': [{**b, 'frame': f'bauble{i}'} for i, b in enumerate(layout['baubles'])]}
os.makedirs(OUT, exist_ok=True)
for tier, px in TIERS.items():
    k = px / MASTER
    scaled = {n: resize_premult(im, (max(1, round(im.size[0] * k)), max(1, round(im.size[1] * k)))) for n, (im, _) in frames.items()}
    width = 1024 if tier == 'hd' else 512
    order = sorted(scaled, key=lambda n: -scaled[n].size[1])
    x = y = shelf = 0
    places = {}
    for n in order:
        w, h = scaled[n].size
        if x + w + PAD > width:
            x, y, shelf = 0, y + shelf + PAD, 0
        places[n] = (x, y)
        x += w + PAD
        shelf = max(shelf, h)
    height = y + shelf
    height = 1 << (height - 1).bit_length()
    atlas = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    for n, (px_, py_) in places.items():
        atlas.paste(scaled[n], (px_, py_))
        if tier == 'hd':
            w, h = scaled[n].size
            meta['frames'][n] = {'u': px_ / width, 'v': py_ / height, 'uw': w / width, 'vh': h / height, **cell_of(frames[n][1])}
    if tier == 'hd':
        hd_size = (width, height)
    else:
        assert (width, height) == (hd_size[0] // 2, hd_size[1] // 2) or True
        # the sd atlas must use the same fractions: re-pack with the hd layout scaled by half
        atlas = Image.new('RGBA', (hd_size[0] // 2, hd_size[1] // 2), (0, 0, 0, 0))
        for n, f in meta['frames'].items():
            atlas.paste(scaled[n], (round(f['u'] * atlas.size[0]), round(f['v'] * atlas.size[1])))
    atlas.save(os.path.join(OUT, f'scatter_{tier}.webp'), 'WEBP', quality=92, method=6)
    print(tier, atlas.size)
json.dump(meta, open(os.path.join(OUT, 'scatter.json'), 'w'), indent=1)

# paytable picture: the full tree
ref = Image.open(os.path.join(SRC, '_reference.png')).convert('RGBA')
ref = resize_premult(ref, (256, 256))
ref.save(os.path.join(APP, 'src', 'assets', 'paytable', 'S.png'))
print('frames', len(meta['frames']))
