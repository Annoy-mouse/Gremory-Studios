"""Christmas Gift (H7): fits the three studio paintings together and writes the layers the symbol animates.

    python art/frost/source/GIFT/build_layers.py      (then: python art/frost/build_atlas.py GIFT)

Inputs (original/, kept out of git):
    Open emerald Christmas gift box.png     the open box
    Emerald Gift Lid with Golden Bow.png     its lid
    Premium Christmas Wind-Up Robot.png      the toy inside

The paintings were made separately, on different canvases. Everything is measured from their real alpha (never
their canvas size), and only ever scaled DOWN with premultiplied resampling, so no detail is lost or invented:
    - the lid is scaled so its front face is exactly as wide as the box at its rim, centred on the box, its bottom
      edge sitting on the box's front lip;
    - the robot is scaled to fit inside the opening (arms included) and placed standing in the box with its hips
      just below the front edge (its pose when revealed); the game slides it down out of sight when closed.

Outputs, all on one shared canvas so layout.json places them identically:
    box.png     the open box (letter layer)
    robot.png   the robot, revealed pose (core layer; masked to above the front edge at runtime)
    wall.png    the box's front wall and lip, cut exactly at the opening's front edge (deco: drawn over the robot so
                his lower body is inside the box)
    lid.png     the lid, closed (trim: drawn over everything)
    geometry.json  measured points (canvas px) for layout.json
"""
import json
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ORIG = os.path.join(HERE, 'original')
C = 1800                                    # shared canvas


def load(name):
    return Image.open(os.path.join(ORIG, name)).convert('RGBA')


def solid(im, t=128):
    return np.array(im)[..., 3] > t


def scaled(im, k):
    """premultiplied downscale (k <= 1)"""
    assert k <= 1.0, 'never enlarge the paintings'
    return im.convert('RGBa').resize((round(im.size[0] * k), round(im.size[1] * k)), Image.LANCZOS).convert('RGBA')


box, lid, robot = load('Open emerald Christmas gift box.png'), load('Emerald Gift Lid with Golden Bow.png'), load('Premium Christmas Wind-Up Robot.png')
a_box = np.array(box).astype(int)
r, g, b, al = [a_box[..., i] for i in range(4)]
H, W = al.shape

# --- the box: the opening is its dark interior; its front edge is where the interior ends (the robot rises from there)
interior = (al > 200) & (g < 110) & (r < 60) & (b < 80)
cols = [x for x in range(W) if interior[140:H // 2, x].any()]
front_edge = int(np.median([np.nonzero(interior[140:H // 2, x])[0].max() + 140 for x in cols])) + 1
rows = np.nonzero(solid(box)[front_edge + 20])[0]
rim_l, rim_r = rows.min(), rows.max()                  # outer width at the rim
box_cx = (rim_l + rim_r) / 2
inner = np.nonzero(interior[(front_edge + 140) // 2])[0]
col = int(box_cx) - 180                               # between the gold corner trim and the gold band
lip = g[:, col] > 160                                 # the lip is bright green; the wall below it is darker
lip_bottom = front_edge + 4 + int(np.argmax(~lip[front_edge + 4:]))
box_bottom = np.nonzero(solid(box).any(1))[0].max()

# --- the lid: its front face is the widest part; its bottom edge sits on the box's lip
la = solid(lid)
widths = la.sum(1)
face_y = int(np.argmax(widths))
fx = np.nonzero(la[face_y])[0]
k_lid = (rim_r - rim_l) / (fx.max() - fx.min())
lid_bottom = np.nonzero(la.any(1))[0].max()
lid_cx = (fx.min() + fx.max()) / 2

# --- the robot: arms must fit inside the opening; hips just below the front edge when revealed
ra = solid(robot)
rb = np.nonzero(ra.any(0))[0]
k_rob = min(0.82, 0.82 * (inner.max() - inner.min()) / (rb.max() - rb.min()))
hips = 1000                                          # the robot's waist band (native px), just above the hip joints
rob_cx = (rb.min() + rb.max()) / 2

# --- shared canvas: the closed present (lid top to box bottom) centred; the canvas has room above for the robot
lid_top_box = lip_bottom + 8 - lid_bottom * k_lid    # lid's top, in box pixels
top = lid_top_box                                     # the closed present sets the size; the revealed robot may rise above it
ox = C / 2 - box_cx
oy = C / 2 - (top + box_bottom) / 2


def place(im, k, x, y):
    out = Image.new('RGBA', (C, C), (0, 0, 0, 0))
    s = scaled(im, k) if k < 1 else im
    out.paste(s, (round(x), round(y)), s)
    return out


box_c = place(box, 1.0, ox, oy)
lid_x, lid_y = ox + box_cx - lid_cx * k_lid, oy + lip_bottom + 8 - lid_bottom * k_lid
lid_c = place(lid, k_lid, lid_x, lid_y)
rob_x, rob_y = ox + box_cx - rob_cx * k_rob, oy + front_edge + 20 - hips * k_rob
rob_c = place(robot, k_rob, rob_x, rob_y)
# front wall: the box from the opening's front edge down (the lip and the wall), cut on that exact row
wall = np.array(box_c)
wall[: round(oy + front_edge)] = 0
wall_c = Image.fromarray(wall)
for name, im in (('box', box_c), ('lid', lid_c), ('robot', rob_c), ('wall', wall_c)):
    im.save(os.path.join(HERE, f'{name}.png'), optimize=True)

geo = {
    'canvas': C,
    'front_edge': [ox + box_cx, oy + front_edge],          # centre of the opening's front edge
    'lip_bottom': oy + lip_bottom,
    'closed_top': oy + top,
    'box_bottom': oy + box_bottom,
    'robot_top': rob_y + np.nonzero(ra.any(1))[0].min() * k_rob,
    'robot_chest': [rob_x + 537 * k_rob, rob_y + 750 * k_rob],     # the snowflake medallion on his chest
    'robot_base': [ox + box_cx, oy + front_edge + 20],
    'lid_centre': [lid_x + lid_cx * k_lid, lid_y + (np.nonzero(la.any(1))[0].min() + lid_bottom) / 2 * k_lid],
    'opening': [ox + inner.min(), ox + inner.max()],
    'scale': {'lid': round(k_lid, 4), 'robot': round(k_rob, 4)},
}
geo = json.loads(json.dumps(geo, default=float))
json.dump(geo, open(os.path.join(HERE, 'geometry.json'), 'w'), indent=1)
print(json.dumps(geo))
