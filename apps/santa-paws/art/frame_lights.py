"""The reel frame's string of lights (used by build_art.py).

The painted frame was cut out of a painting whose background was dark, so the thin dark wires between its Christmas
bulbs went with the background: the bulbs float, and some night-sky blotches stayed behind round the corners.
prepare_frame() clears the blotches, finds the bulbs, draws a wire between neighbouring bulbs behind the frame, and
returns the bulbs' positions so the game can light them up (FrameLights.svelte).
"""
import math

import cv2
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

from cleanup import NIGHT, decontaminate, remove_remnants, tighten

WIRE = (22, 46, 26, 255)
WIRE_HI = (66, 110, 60, 255)


def find_bulbs(img):
    """Bulbs: small, bright, saturated blobs outside the frame's solid body."""
    rgba = np.asarray(img.convert('RGBA'))
    a = rgba[..., 3] > 128
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (51, 51))
    body = ndi.binary_fill_holes(cv2.morphologyEx(a.astype(np.uint8), cv2.MORPH_OPEN, k) > 0)
    hsv = cv2.cvtColor(rgba[..., :3], cv2.COLOR_RGB2HSV).astype(int)
    cand = a & (hsv[..., 1] > 110) & (hsv[..., 2] > 140) & ~ndi.binary_dilation(body, iterations=2)
    cand = ndi.binary_closing(cand, iterations=3)
    lab, _ = ndi.label(cand)
    sizes = ndi.sum(cand, lab, range(1, lab.max() + 1))
    keep = [i + 1 for i, s in enumerate(sizes) if 120 < s < 4000]
    bulbs = []
    for i, (y, x) in zip(keep, ndi.center_of_mass(cand, lab, keep)):
        col = rgba[lab == i][:, :3].astype(float)
        col = col[col.max(1).argsort()[-max(1, len(col) // 3):]].mean(0)  # the brightest third: the bulb's glow colour
        bulbs.append({'x': float(x), 'y': float(y), 'color': '#%02x%02x%02x' % tuple(int(v) for v in col)})
    return bulbs


def order_ring(bulbs, cx, cy):
    return sorted(bulbs, key=lambda b: math.atan2(b['y'] - cy, b['x'] - cx))


def draw_wires(size, bulbs, cx, cy, max_gap=270, ss=2):
    """Sagging wires between neighbouring bulbs (round the frame), drawn supersampled for a smooth line."""
    W, H = size
    layer = Image.new('RGBA', (W * ss, H * ss), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    ring = order_ring(bulbs, cx, cy)
    for a, b in zip(ring, ring[1:] + ring[:1]):
        dist = math.hypot(b['x'] - a['x'], b['y'] - a['y'])
        if dist > max_gap or dist < 4:
            continue
        mx, my = (a['x'] + b['x']) / 2, (a['y'] + b['y']) / 2
        ox, oy = mx - cx, my - cy
        on = math.hypot(ox, oy) or 1
        # sag: down (gravity) and a little away from the frame
        c = (mx + ox / on * dist * 0.08, my + dist * 0.16 + oy / on * dist * 0.04)
        pts = []
        for i in range(25):
            t = i / 24
            x = (1 - t) ** 2 * a['x'] + 2 * (1 - t) * t * c[0] + t * t * b['x']
            y = (1 - t) ** 2 * a['y'] + 2 * (1 - t) * t * c[1] + t * t * b['y']
            pts.append((x * ss, y * ss))
        d.line(pts, fill=WIRE, width=8 * ss, joint='curve')
        d.line([(x, y - 2 * ss) for x, y in pts], fill=WIRE_HI, width=max(1, int(2.4 * ss)), joint='curve')
    return layer.resize((W, H), Image.LANCZOS)


def prepare_frame(img):
    """-> (cleaned frame with wires, bulbs in frame pixels)."""
    img = img.convert('RGBA')
    # night-sky blotches: dark and bluer than red, connected to the outside (the wood is dark but warm)
    img = remove_remnants(img, NIGHT, tol=36, reach=60, dark=72)
    img = decontaminate(tighten(img, 40, 225))
    bulbs = find_bulbs(img)
    cx, cy = img.width / 2, img.height / 2
    wires = draw_wires(img.size, bulbs, cx, cy)
    out = Image.alpha_composite(wires, img)  # wires behind the frame and the bulbs
    return out, order_ring(bulbs, cx, cy)
