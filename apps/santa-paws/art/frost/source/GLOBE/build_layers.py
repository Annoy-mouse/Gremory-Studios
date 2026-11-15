"""Christmas Snow Globe (H5): fits the studio's five snow globe pieces together and writes the layers the symbol animates.

    python art/frost/source/GLOBE/build_layers.py      (then: python art/frost/build_atlas.py GLOBE)

Inputs (original/, kept out of git): 01_pedestal, 02_snow_platform, 03_tree, 04_glass, 05_snowflake (.png).
They were painted on different canvases with different padding, so every measurement comes from the visible artwork
(alpha > 128), never the canvas. The glass sets the scale (it is used at its painted size; everything else is only
ever scaled DOWN, with premultiplied resampling):
    - the dome is the glass's round outline; its inner boundary (the outline less the rim) is where the interior and
      the snow are clipped, cut flat at the glass's base ring;
    - the pedestal is scaled so the base ring covers 62% of its top, and set so the ring sits on the middle of its top;
    - the snow platform fills the bottom of the dome (as wide as the dome a little above its base);
    - the tree stands in the middle of the platform, its trunk sunk into the snow, with clear space under the dome's top.
Outputs on one shared canvas (layout.json places them identically): pedestal, platform, tree, glass (.png),
globe.png (all of them, assembled: shadow, glow, light sweep and the paytable picture), flake.png (the snowflake,
large, centred: the particles' texture) and geometry.json (canvas px).
"""
import json
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ORIG = os.path.join(HERE, 'original')
C = 2000

FILES = {'pedestal': '01_pedestal.png', 'platform': '02_snow_platform.png', 'tree': '03_tree.png', 'glass': '04_glass.png', 'flake': '05_snowflake.png'}
im = {k: Image.open(os.path.join(ORIG, f)).convert('RGBA') for k, f in FILES.items()}
al = {k: np.array(v)[..., 3] for k, v in im.items()}
solid = {k: a > 128 for k, a in al.items()}


def rows(k):
    ys = np.nonzero(solid[k].any(1))[0]
    return ys.min(), ys.max()


def span(k, y, t=128):
    xs = np.nonzero(al[k][int(y)] > t)[0]
    return xs.min(), xs.max()


# --- the glass: its round outline, and the base ring at the bottom
g = al['glass']
gy0, gy1 = rows('glass')
widths = [(y, *span('glass', y, 60)) for y in range(gy0, gy1 + 1, 4) if (g[y] > 60).any()]
y_mid, gx0, gx1 = max(widths, key=lambda w: w[2] - w[1])
dome_cx, dome_r = (gx0 + gx1) / 2, (gx1 - gx0) / 2
dome_cy = gy0 + dome_r                                    # the round part's centre
ring_y = gy1 - 12                                        # the glass's base ring (its lowest line)
ring_x0, ring_x1 = span('glass', gy1 - 30, 60)
RIM = 18                                                 # the glass's rim thickness (px): the interior stops inside it
inner_r = dome_r - RIM
cut_y = ring_y - 14                                      # the interior is cut flat just above the base ring

# --- the pedestal: its top (the red oval) is widest at its middle row; the ring sits there
p = solid['pedestal']
py0, py1 = rows('pedestal')
top_rows = [(y, *span('pedestal', y)) for y in range(py0, py0 + (py1 - py0) // 2)]
top_y, tx0, tx1 = max(top_rows, key=lambda w: w[2] - w[1])
k_ped = (ring_x1 - ring_x0) / (0.62 * (tx1 - tx0))
assert k_ped <= 1.0
ped_cx = (tx0 + tx1) / 2

# --- the snow platform: as wide as the dome a little above the base; its middle sits on the base ring
ply0, ply1 = rows('platform')
plx0, plx1 = np.nonzero(solid['platform'].any(0))[0][[0, -1]]
fill_y = cut_y - 70
half = np.sqrt(max(0, inner_r ** 2 - (fill_y - dome_cy) ** 2))
k_plat = 2 * half * 1.04 / (plx1 - plx0)
plat_cx = (plx0 + plx1) / 2

# --- the tree: trunk centre at the bottom; stands on the platform with clear space under the dome top
ty0, ty1 = rows('tree')
trunk = np.nonzero(solid['tree'][ty1 - 20])[0]
tree_bx = (trunk.min() + trunk.max()) / 2
plat_top = ring_y - (ply1 - ply0) * k_plat * 0.62        # where the snow's surface is, in the middle
tree_base = plat_top + (ply1 - ply0) * k_plat * 0.28     # the trunk sunk into the snow
clear_top = dome_cy - inner_r + 0.17 * 2 * inner_r       # keep 17% of the dome's height free above the star
k_tree = min(1.0, (tree_base - clear_top) / (ty1 - ty0))

# --- shared canvas: the whole globe (dome top to pedestal bottom) centred
ped_top_at = ring_y                                      # pedestal's top-middle row goes under the ring
ped_y = ped_top_at - top_y * k_ped
ped_x = dome_cx - ped_cx * k_ped
x0 = min(dome_cx - dome_r, ped_x + np.nonzero(p.any(0))[0].min() * k_ped)
x1 = max(dome_cx + dome_r, ped_x + np.nonzero(p.any(0))[0].max() * k_ped)
y0, y1 = gy0, ped_y + py1 * k_ped
ox, oy = C / 2 - (x0 + x1) / 2, C / 2 - (y0 + y1) / 2


def place(k_, scale, x, y):
    src = im[k_] if scale == 1 else im[k_].convert('RGBa').resize((round(im[k_].size[0] * scale), round(im[k_].size[1] * scale)), Image.LANCZOS).convert('RGBA')
    out = Image.new('RGBA', (C, C), (0, 0, 0, 0))
    out.paste(src, (round(x + ox), round(y + oy)), src)
    return out


L = {
    'pedestal': place('pedestal', k_ped, ped_x, ped_y),
    'platform': place('platform', k_plat, dome_cx - plat_cx * k_plat, ring_y + 8 - ply1 * k_plat),
    'tree': place('tree', k_tree, dome_cx - tree_bx * k_tree, tree_base - ty1 * k_tree),
    'glass': place('glass', 1.0, 0, 0),
}
globe = Image.new('RGBA', (C, C), (0, 0, 0, 0))
for k_ in ('pedestal', 'platform', 'tree', 'glass'):
    L[k_].save(os.path.join(HERE, f'{k_}.png'), optimize=True)
    globe = Image.alpha_composite(globe, L[k_])
globe.save(os.path.join(HERE, 'globe.png'), optimize=True)
# the snowflake: large and centred on its own canvas (the particles' texture; drawn small at runtime)
fy0, fy1 = rows('flake')
fx0, fx1 = np.nonzero(solid['flake'].any(0))[0][[0, -1]]
kf = min(1.0, (C * 0.22) / max(fx1 - fx0, fy1 - fy0))
fl = im['flake'].convert('RGBa').resize((round(im['flake'].size[0] * kf), round(im['flake'].size[1] * kf)), Image.LANCZOS).convert('RGBA')
flake = Image.new('RGBA', (C, C), (0, 0, 0, 0))
flake.paste(fl, (round(C / 2 - (fx0 + fx1) / 2 * kf), round(C / 2 - (fy0 + fy1) / 2 * kf)), fl)
flake.save(os.path.join(HERE, 'flake.png'), optimize=True)

star_y = tree_base - (ty1 - ty0) * k_tree + 0.045 * (ty1 - ty0) * k_tree
geo = {
    'canvas': C,
    'globe': [x0 + ox, y0 + oy, x1 + ox, y1 + oy],
    'dome': {'cx': dome_cx + ox, 'cy': dome_cy + oy, 'r': dome_r, 'inner_r': inner_r, 'cut_y': cut_y + oy},
    'base': [dome_cx + ox, y1 + oy],                     # bottom middle of the pedestal: the globe shakes from here
    'tree_base': [dome_cx + ox, tree_base + oy],
    'star': [dome_cx + ox, star_y + oy],
    'snow_floor': plat_top + oy,
    'flake_px': max(fx1 - fx0, fy1 - fy0) * kf,
    'scale': {'pedestal': round(k_ped, 4), 'platform': round(k_plat, 4), 'tree': round(k_tree, 4), 'glass': 1.0, 'flake': round(kf, 4)},
}
geo = json.loads(json.dumps(geo, default=float))
json.dump(geo, open(os.path.join(HERE, 'geometry.json'), 'w'), indent=1)
print(json.dumps(geo))
