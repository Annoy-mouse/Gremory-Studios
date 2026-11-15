"""Teddy Bear (H2): splits the studio painting (original/teddy.png) into the layers that move on their own.

    python art/frost/source/TEDDY/clean_layers.py

    bear.png    the bear (letter layer), with the pompom and the jingle bell cut out and the scarf painted in behind the bell
    bell.png    the gold jingle bell on his scarf (core): jingles from its loop
    snow.png    the snow he sits in, recoloured to the frame's white snow; drawn in front of him and stays put when he
                hops (build_atlas adds it to the frame's snow layer). His feet and seat hidden in it are painted in
                (round feet fitted to their visible outline) so nothing is missing when he leaves the ground.
    pompom.png  the hat's pompom and the hat tip lying over it (deco): swings from the tip
All three keep the original canvas, so they line up when layout.json places them identically.
"""
import os

import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
im = np.array(Image.open(os.path.join(HERE, 'original', 'teddy.png')).convert('RGBA'))
H, W = im.shape[:2]
yy, xx = np.mgrid[0:H, 0:W]
r, g, b, a = [im[..., i].astype(int) for i in range(4)]

# pompom: the cool (lavender / white / purple outline) pixels in its circle, plus the red hat tip lying over it
POM_C, POM_R, TIP_CUT = (197, 561), 124, 448
in_pom = (xx - POM_C[0]) ** 2 + (yy - POM_C[1]) ** 2 < POM_R ** 2
cool = b >= r - 12
tip = (yy >= TIP_CUT) & (xx > 140) & (xx < 265) & (yy < 520) & ~cool
pom = ((in_pom & cool) | tip) & (a > 0)
pom = cv2.dilate(pom.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) & (a > 0) & (in_pom | tip)

# jingle bell: its gold (holes like the star and the clapper slot filled in), then the dark outline around it.
# The red scarf seen through the loop stays with the bear.
from scipy.ndimage import binary_fill_holes
BELL_C, BELL_R = (813, 708), (80, 76)
LOOP_C, LOOP_R = (797, 630), 34
region = ((((xx - BELL_C[0]) / BELL_R[0]) ** 2 + ((yy - BELL_C[1]) / BELL_R[1]) ** 2) < 1) | ((xx - LOOP_C[0]) ** 2 + (yy - LOOP_C[1]) ** 2 < LOOP_R ** 2)
gold = region & (r > 165) & (g > 105) & (b < 150) & (r - b > 70)
gold = cv2.morphologyEx(gold.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(bool)
n, lab, stats, cent = cv2.connectedComponentsWithStats(gold.astype(np.uint8))
red = (r > 140) & (g < 90) & (b < 90)               # the scarf seen through the loop stays with the bear
body = np.zeros_like(gold)
groups = {'body': np.zeros_like(gold), 'loop': np.zeros_like(gold)}
for i in range(1, n):
    cx, cy = cent[i]
    if stats[i, cv2.CC_STAT_AREA] < 300:
        continue
    if (cx - LOOP_C[0]) ** 2 + (cy - LOOP_C[1]) ** 2 < 24 ** 2:
        groups['loop'] |= lab == i
    elif ((cx - BELL_C[0]) / 62) ** 2 + ((cy - BELL_C[1]) / 58) ** 2 < 1:
        groups['body'] |= lab == i
for name_, part in groups.items():
    # one convex hull per part, so the dark rim line and the clapper slot between the gold pieces stay in
    hull = cv2.convexHull(np.column_stack(np.nonzero(part)[::-1]).astype(np.int32))
    m = np.zeros(gold.shape, np.uint8)
    cv2.fillConvexPoly(m, hull, 1)
    body |= m.astype(bool) & (~red if name_ == 'loop' else True)
dark = np.maximum(np.maximum(r, g), b) < 125
outline = cv2.dilate(body.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))).astype(bool) & dark & region
bell = body | outline
bell_soft = cv2.GaussianBlur(bell.astype(np.float32), (0, 0), 0.8)


def layer(mask_f):
    out = im.copy()
    out[..., 3] = (im[..., 3] * np.clip(mask_f, 0, 1)).astype(np.uint8)
    out[out[..., 3] == 0] = 0                      # nothing hidden under clear pixels (smaller files)
    return Image.fromarray(out)


layer(pom.astype(np.float32)).save(os.path.join(HERE, 'pompom.png'), optimize=True)
layer(bell_soft).save(os.path.join(HERE, 'bell.png'), optimize=True)

# the snow he sits in: the cool (lavender, blue outline) pixels along the bottom, recoloured from its own shading to the
# frame's white snow with cool blue-grey shadows
snow = (a > 0) & ((b > r + 12) | (np.minimum(np.minimum(r, g), b) > 205)) & (yy > 1100)   # shading and white highlights
snow = cv2.dilate(snow.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) & (a > 0) & (yy > 1100)
lum = ((r + g + b) / 3.0 - 90) / 165
t = np.clip(lum, 0, 1)[..., None] ** 0.8
SNOW_DARK, SNOW_LIGHT = np.array([142, 160, 202]), np.array([255, 255, 255])
snow_rgb = (SNOW_DARK + (SNOW_LIGHT - SNOW_DARK) * t).round().astype(np.uint8)
snow_im = np.zeros_like(im)
snow_im[..., :3] = snow_rgb
snow_im[..., 3] = np.where(snow, im[..., 3], 0)
snow_im[snow_im[..., 3] == 0] = 0
Image.fromarray(snow_im).save(os.path.join(HERE, 'snow.png'), optimize=True)

# the bear: everything else; behind the bell, paint the scarf and fur back in (seen only while the bell swings)
bear = im.copy()
bear[pom & ~tip | (pom & tip & (yy > TIP_CUT + 6))] = 0          # keep a few rows of the tip under the pompom's seam
bear[snow] = 0
# his feet and seat under the snow: feet are circles fitted to their visible outline, the seat an ellipse between them
FEET = [(304, 1039, 156), (874, 1042, 179)]
SEAT = ((590, 1125), (235, 82))
whole = np.zeros((H, W), np.uint8)
for cx, cy, R in FEET:
    cv2.circle(whole, (cx, cy), R, 1, -1)
cv2.ellipse(whole, SEAT[0], SEAT[1], 0, 0, 360, 1, -1)
whole = whole.astype(bool) & (yy > 1080)
under = whole & (bear[..., 3] < 128)
# outline the new bottom edge in the painting's dark brown
solid = whole | (bear[..., 3] >= 128)
edge = solid & ~cv2.erode(solid.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11))).astype(bool) & under
hole = cv2.dilate(bell.astype(np.uint8), np.ones((5, 5), np.uint8)) | under.astype(np.uint8)
# paint only from the bear's own pixels: every clear pixel counts as unknown, so nothing dark bleeds in from outside
unknown = hole | (bear[..., 3] < 128).astype(np.uint8)
rgb = cv2.inpaint(np.ascontiguousarray(bear[..., :3]), unknown, 15, cv2.INPAINT_TELEA)
bear[..., :3] = np.where(hole[..., None] > 0, rgb, bear[..., :3])
bear[..., 3] = np.where(hole > 0, 255, bear[..., 3])
bear[edge, :3] = (92, 40, 16)
bear[edge, 3] = 255
bear[bear[..., 3] == 0] = 0
Image.fromarray(bear).save(os.path.join(HERE, 'bear.png'), optimize=True)
print('ok', 'pompom', pom.sum(), 'bell', bell.sum())
