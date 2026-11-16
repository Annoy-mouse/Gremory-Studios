#!/usr/bin/env python3
"""Splits the painted backyard (art/source/backyard/backyard_painting.png) into layers.

    pip install opencv-python numpy
    python apps/santa-paws/art/backyard_layers.py

Writes into art/source/backyard/ (then run build_art.py):
  plate.png     the painting with the dog house and tree removed and the yard filled in behind them
  doghouse.png  the dog house on its own
  tree.png      the tree on its own, with its painted lights removed (the game draws the lights)
  layers.json   where the dog house and tree sit on the plate, and each light's position on the tree

Only needed when the painting changes. The outlines below are traced by hand around the dog house and
tree (painting pixels); edge-finding (GrabCut) snaps them to the real edges. Adjust them for a new painting.
"""
import json
import os

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
DIR = os.path.join(HERE, 'source', 'backyard')

HOUSE = [(44, 300), (60, 235), (90, 205), (115, 182), (150, 168), (200, 158), (250, 154), (290, 160), (302, 170), (325, 186),
         (360, 214), (395, 248), (420, 278), (433, 305), (430, 328), (400, 335), (398, 470), (415, 468), (395, 480), (330, 490),
         (300, 494), (215, 499), (185, 490), (140, 475), (75, 462), (47, 458), (46, 345)]
TREE = [(1285, 46), (1322, 80), (1308, 123), (1318, 158), (1336, 177), (1350, 215), (1376, 248), (1376, 532), (1342, 546),
        (1326, 566), (1258, 566), (1250, 548), (1150, 528), (1108, 512), (1096, 500), (1125, 452), (1145, 397), (1150, 380),
        (1165, 350), (1172, 330), (1185, 300), (1195, 275), (1205, 250), (1214, 228), (1246, 170), (1256, 123), (1246, 80)]
STAR = (1285, 84)          # centre of the tree-top star (its glow in the sky is painted out of the plate)
DONOR_SHIFT = {'house': 560, 'tree': -400}   # the plate behind each object is filled from the open yard this far to the side


def cut(img, poly, band=7):
    h, w = img.shape[:2]
    p = np.zeros((h, w), np.uint8)
    cv2.fillPoly(p, [np.array(poly, np.int32)], 1)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * band + 1, 2 * band + 1))
    m = np.full((h, w), cv2.GC_BGD, np.uint8)
    m[cv2.dilate(p, k) == 1] = cv2.GC_PR_BGD
    m[p == 1] = cv2.GC_PR_FGD
    m[cv2.erode(p, k) == 1] = cv2.GC_FGD
    cv2.grabCut(img, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    fg = np.where((m == 1) | (m == 3), 255, 0).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(fg)
    fg = np.where(lab == 1 + np.argmax(st[1:, 4]), 255, 0).astype(np.uint8)
    holes = 255 - fg
    cv2.floodFill(holes, None, (0, 0), 0)
    fg |= holes
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    return cv2.morphologyEx(fg, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))


def find_lights(img, tree):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    h, s, v = (hsv[..., i].astype(int) for i in range(3))
    core = ((h >= 12) & (h <= 34) & (s >= 70) & (v >= 225) & (tree > 0)).astype(np.uint8)
    core[:STAR[1] + 50] = 0
    n, lab, st, cen = cv2.connectedComponentsWithStats(core)
    lights = []
    for i in range(1, n):
        if not 6 <= st[i, 4] <= 260:
            continue
        cx, cy = cen[i]
        below = hsv[int(cy) + 6:int(cy) + 22, max(0, int(cx) - 5):int(cx) + 6]   # an ornament's gold cap has the red ball under it
        red = ((below[..., 0] < 8) | (below[..., 0] > 170)) & (below[..., 1] > 140) & (below[..., 2] > 90)
        if red.mean() > 0.3:
            continue
        lights.append((float(cx), float(cy), int(max(st[i, 2], st[i, 3]))))
    halo = ((h >= 10) & (h <= 46) & (s >= 35) & (v >= 115) & (tree > 0)).astype(np.uint8)
    mask = np.zeros_like(core)
    for x, y, d in lights:
        cv2.circle(mask, (round(x), round(y)), max(10, d // 2 + 8), 1, -1)
    mask = cv2.dilate((mask & (halo | cv2.dilate(core, np.ones((5, 5), np.uint8)))).astype(np.uint8), np.ones((3, 3), np.uint8))
    return lights, cv2.inpaint(img, mask * 255, 5, cv2.INPAINT_TELEA)


def layer(img, mask):
    x, y, w, h = cv2.boundingRect(mask)
    alpha = cv2.GaussianBlur(mask, (3, 3), 0.8)
    rgba = np.dstack([img, alpha])[y:y + h, x:x + w]
    return rgba, {'x': int(x), 'y': int(y), 'w': int(w), 'h': int(h)}


def main():
    img = cv2.imread(os.path.join(DIR, 'backyard_painting.png'))
    H, W = img.shape[:2]
    house, tree = cut(img, HOUSE), cut(img, TREE)
    lights, tree_img = find_lights(img, tree)

    plate = img.astype(np.float32)
    tree_fill = tree.copy()
    cv2.circle(tree_fill, STAR, 62, 255, -1)
    for mask, dx in ((house, DONOR_SHIFT['house']), (tree_fill, DONOR_SHIFT['tree'])):
        m = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
        a = np.clip(cv2.GaussianBlur((m > 0).astype(np.float32), (0, 0), 6) * 1.6, 0, 1)[..., None]
        plate = plate * (1 - a) + np.roll(img, -dx, axis=1).astype(np.float32) * a
    cv2.imwrite(os.path.join(DIR, 'plate.png'), plate.astype(np.uint8))

    house_rgba, house_box = layer(img, house)
    tree_rgba, tree_box = layer(tree_img, tree)
    cv2.imwrite(os.path.join(DIR, 'doghouse.png'), house_rgba)
    cv2.imwrite(os.path.join(DIR, 'tree.png'), tree_rgba)
    json.dump({
        'width': W, 'height': H, 'doghouse': house_box, 'tree': tree_box,
        'lights': [{'x': round(x - tree_box['x'], 1), 'y': round(y - tree_box['y'], 1)} for x, y, _ in sorted(lights, key=lambda l: (l[1], l[0]))],
        'star': {'x': STAR[0] - tree_box['x'], 'y': STAR[1] - tree_box['y']},
    }, open(os.path.join(DIR, 'layers.json'), 'w'), indent=1)
    print(f'plate {W}x{H}, dog house {house_box}, tree {tree_box}, {len(lights)} lights')


if __name__ == '__main__':
    main()
