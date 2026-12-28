"""Paint an object out of a background by copying the best-matching nearby patch of the same picture over it.
Usage: python3 art/tools/patch_bg.py <image> <out> cx,cy,ax,ay,angle[,box x0:y0:x1:y1] [...]
Each mask is a rotated ellipse (optionally unioned with a box). For each one it searches offsets around the mask for
the patch whose surrounding ring best matches the ring around the mask, then pastes it with a feathered edge.
Used Dec 28 to remove two oversized fallen cans from bg_base_land and bg_base_port."""
import sys, numpy as np, cv2
from PIL import Image
src, out, specs = sys.argv[1], sys.argv[2], sys.argv[3:]
im = np.array(Image.open(src).convert('RGB')).astype(np.float32)
H, W = im.shape[:2]
for spec in specs:
    parts = spec.split(',')
    cx, cy, ax, ay, ang = map(float, parts[:5])
    m = np.zeros((H, W), np.uint8)
    cv2.ellipse(m, (int(cx), int(cy)), (int(ax), int(ay)), ang, 0, 360, 255, -1)
    for p in [q for q in parts[5:] if not q.startswith('@')]:
        x0, y0, x1, y1 = map(int, p.split(':')); m[y0:y1, x0:x1] = 255
    m = cv2.dilate(m, np.ones((9, 9), np.uint8))
    ring = cv2.dilate(m, np.ones((25, 25), np.uint8)) - m
    ys, xs = np.where(m > 0); ry, rx = np.where(ring > 0)
    best = None
    import os
    DY, DX = int(os.environ.get('MAXDY', 260)), int(os.environ.get('MAXDX', 320))   # search range (env)
    if parts[-1].startswith('@'): DY = DX = -1   # a fixed offset: skip the search
    for dy in range(-DY, DY + 1, 2):
        for dx in range(-DX, DX + 1, 2):
            if abs(dx) < (xs.max() - xs.min()) * 0.9 and abs(dy) < (ys.max() - ys.min()) * 0.9: continue   # not over itself
            sy, sx = ry + dy, rx + dx
            if sy.min() < 0 or sx.min() < 0 or sy.max() >= H or sx.max() >= W: continue
            my, mx = ys + dy, xs + dx
            if my.min() < 0 or mx.min() < 0 or my.max() >= H or mx.max() >= W: continue
            if (m[my, mx] > 0).any(): continue
            d = np.mean((im[sy, sx] - im[ry, rx]) ** 2)
            if best is None or d < best[0]: best = (d, dx, dy)
    if len(parts) > 5 and parts[-1].startswith('@'): best = (0,) + tuple(map(int, parts[-1][1:].split(':')))   # a fixed offset: @dx:dy
    d, dx, dy = best
    alpha = cv2.GaussianBlur(cv2.dilate(m, np.ones((15, 15), np.uint8)).astype(np.float32) / 255, (31, 31), 0)[..., None]
    shifted = np.roll(np.roll(im, -dy, 0), -dx, 1)
    im = im * (1 - alpha) + shifted * alpha
    print(spec, 'copied from offset', dx, dy, 'ring error %.0f' % d)
Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).save(out, quality=92, method=6)
