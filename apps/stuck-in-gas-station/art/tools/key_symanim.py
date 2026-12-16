"""Cut Jessica's symbol win animations (Dec 16) into frame strips.

Sources: /mnt/project-files/zombees/polish/symbol-anim/[v2/]<SYM>_<name>_3f.jpg, 2048x2048 on #FF00FF, three frames
side by side, each inside a thin black box. We find the box lines, cut inside them, key the magenta, then scale
and place every frame of a symbol with one shared transform so frame 1 sits exactly where the current symbol art
(web/assets/img/sym_<SYM>.webp, 384x384) sits. Motion between frames is kept.
Out: web/assets/img/fx/sa_<SYM>.webp (a strip of 384x384 cells), masters in art/png/polish/symanim/.
"""
import os, sys, json
import numpy as np
from PIL import Image
from scipy import ndimage
from key_polish import key_magenta, unmix, hard, leftover, kill_pink, APP

SRC = '/mnt/project-files/zombees/polish/symbol-anim'
OUT = os.path.join(APP, 'web', 'assets', 'img', 'fx')
MASTER = os.path.join(APP, 'art', 'png', 'polish', 'symanim')
CELL = 384

def longest_run(b):
    best = np.zeros(b.shape[1], int); cur = np.zeros(b.shape[1], int)
    for row in b:
        cur = np.where(row, cur + 1, 0); best = np.maximum(best, cur)
    return best

def lines(ix):
    g = []
    for i in ix:
        if g and i - g[-1][1] <= 3: g[-1][1] = int(i)
        else: g.append([int(i), int(i)])
    return g

def boxes(img, wide=False):
    a = np.asarray(img.convert('RGB')).astype(int)
    dark = a.max(2) < 90
    cols = lines(np.nonzero(longest_run(dark) > 300)[0])
    rows = lines(np.nonzero(longest_run(dark.T) > 300)[0])
    assert len(cols) == 6 and len(rows) == 2, (cols, rows)
    pad = 7
    if wide:   # art that pokes out of its box (snack chips): cut out to halfway to the next box
        mids = [0, (cols[1][1] + cols[2][0]) // 2, (cols[3][1] + cols[4][0]) // 2, img.width]
        y0, y1 = max(0, rows[0][0] - 120), min(img.height, rows[1][1] + 120)
        return [(mids[i], y0, mids[i + 1], y1) for i in range(3)], (cols, rows)
    y0, y1 = rows[0][1] + pad, rows[1][0] - pad
    return [(cols[i][1] + pad, y0, cols[i + 1][0] - pad, y1) for i in (0, 2, 4)], None

def drop_dark_bits(img, min_mean=60):
    """Remove pieces that are only black ink (speed lines, box remnants), not art with an outline."""
    arr = np.asarray(img).copy(); al = arr[..., 3] > 40
    lab, k = ndimage.label(al)
    for i in range(1, k + 1):
        m = lab == i
        if arr[..., :3][m].max(1).mean() < min_mean: arr[..., 3][m] = 0
    return Image.fromarray(arr, 'RGBA')

def fade_right(img, ramp=170):
    """Art cut flat by the right side of its box (a spray cloud, a beam): fade the last `ramp` px so no straight edge shows."""
    a = np.array(img).astype(np.float32)
    w = a.shape[1]; r = min(ramp, w)
    a[:, w - r:, 3] *= np.linspace(1, 0, r)[None, :] ** 1.6
    return Image.fromarray(a.astype(np.uint8))


def drop_beam(img, far=5):
    """Remove the flashlight's drawn beam: the broad flat fill with no ink lines in it, right of the lens."""
    from scipy import ndimage
    a = np.array(img).astype(np.int32)
    al = a[..., 3] > 40
    ink = al & (a[..., :3].max(2) < 95)
    d = ndimage.distance_transform_edt(~ink)
    flat = al & (d > far)
    lab, n = ndimage.label(flat)
    ys, xs = np.nonzero(al); x0, x1 = xs.min(), xs.max()
    cut = np.zeros_like(al)
    for i in range(1, n + 1):
        m = lab == i
        if m.sum() < 400: continue
        cx = np.nonzero(m)[1].mean()
        if cx > x0 + 0.62 * (x1 - x0): cut |= m
    cut = ndimage.binary_dilation(cut, iterations=far + 1) & ~ndimage.binary_dilation(ink & ~ndimage.binary_dilation(cut, iterations=far + 2), iterations=1)
    a[..., 3][cut] = 0
    # drop specks left floating once the beam is gone
    lab, n = ndimage.label(a[..., 3] > 40)
    if n > 1:
        sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
        keep = 1 + int(np.argmax(sizes))
        a[..., 3][(lab != keep) & (lab > 0)] = 0
    return Image.fromarray(a.astype(np.uint8))


def body_mask(img, frame1, grow=14):
    """Keep only pixels near frame 1's silhouette (cuts soft rings that spread past the object)."""
    m = np.asarray(frame1)[..., 3] > 40
    m = ndimage.binary_dilation(m, iterations=grow)
    H, W = img.height, img.width; mm = np.zeros((H, W), bool)
    mm[:min(H, m.shape[0]), :min(W, m.shape[1])] = m[:H, :W]; m = mm
    arr = np.asarray(img).copy(); arr[..., 3] = np.where(m, arr[..., 3], 0)
    return Image.fromarray(arr, 'RGBA')

def fade_edges(img, d=48):
    """Soften art that the source box cut off straight (Bloom's stem, petals and blast) into a short fade."""
    arr = np.asarray(img).astype(np.float32).copy(); H, W = arr.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    dist = np.minimum(np.minimum(xx, W - 1 - xx), np.minimum(yy, H - 1 - yy))
    arr[..., 3] *= np.clip(dist / d, 0, 1)
    return Image.fromarray(arr.astype(np.uint8), 'RGBA')

def erase_lines(img, cols, rows):
    """Paint the box lines magenta (only their dark pixels) so a wide cut keys them away."""
    a = np.asarray(img.convert('RGB')).copy(); dark = a.max(2) < 90
    for x0, x1 in cols:
        sl = np.s_[rows[0][0] - 3:rows[1][1] + 4, x0 - 3:x1 + 4]; d = dark[sl]; a[sl][d] = (255, 0, 255)
    for y0, y1 in rows:
        sl = np.s_[y0 - 3:y1 + 4, cols[0][0] - 3:cols[-1][1] + 4]; d = dark[sl]; a[sl][d] = (255, 0, 255)
    return Image.fromarray(a)

def cut(sym, name, sub='', wide=False):
    src = Image.open(os.path.join(SRC, sub, f'{sym}_{name}_3f.jpg'))
    bx, lines_ = boxes(src, wide)
    if wide: src = erase_lines(src, *lines_)
    return [hard(unmix(key_magenta(src.crop(b))), 100) for b in bx]

def place(frames, sym, order, edge_fade=0):
    """One transform for all frames: frame 1's art box -> the current symbol's art box."""
    ref = Image.open(os.path.join(APP, 'web', 'assets', 'img', f'sym_{sym}.webp')).convert('RGBA')
    rb = ref.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
    fb = frames[0].getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
    s = min((rb[2] - rb[0]) / (fb[2] - fb[0]), (rb[3] - rb[1]) / (fb[3] - fb[1]))
    rcx, rcy = (rb[0] + rb[2]) / 2, (rb[1] + rb[3]) / 2
    fcx, fcy = (fb[0] + fb[2]) / 2, (fb[1] + fb[3]) / 2
    cells = []
    for f in frames:
        w, h = round(f.width * s), round(f.height * s)
        g = f.resize((w, h), Image.LANCZOS)
        c = Image.new('RGBA', (CELL, CELL), (0, 0, 0, 0))
        x, y = round(rcx - fcx * s), round(rcy - fcy * s)
        c.alpha_composite(g, dest=(max(0, x), max(0, y)), source=(max(0, -x), max(0, -y)))
        if edge_fade: c = fade_right(c, edge_fade)   # art that runs past the cell's right side too
        cells.append(c)
    strip = Image.new('RGBA', (CELL * len(order), CELL), (0, 0, 0, 0))
    for i, k in enumerate(order): strip.paste(cells[k], (i * CELL, 0))
    return strip, cells

PLAN = {   # symbol: (source name, sub folder, frames used in strip order, fixes)
    'H1': ('fuelcan', '', [0, 1, 2], []),
    'H2': ('crowbar', '', [0, 1, 2], []),                     # frame 2 is the swing
    'H3': ('flashlight', 'v3', [0, 1], ['fadeR']),            # v3: frames 1-2 solid beam (frame 2's cut at the box: faded); frame 3 has pink rays, code flicker instead
    'H4': ('bugspray', 'v3', [0, 1, 2], ['fadeR']),            # v3: solid cloud, cut flat at the box's right side: faded
    'L1': ('canned', '', [0, 1, 2], []),
    'L2': ('snacks', '', [0, 1, 2], ['wide']),                # chips fly past the box in frame 3
    'L3': ('batteries', '', [0, 1, 2], []),                   # v1: v2 adds a soft glow and pink smoke
    'L4': ('keys', '', [0, 1, 2], []),
    'S': ('radio', '', [0, 1, 2], ['body']),                  # drawn rings key badly: CSS draws the rings
    'W': ('wax', 'v3', [0, 1, 2], []),                        # v3 honeycomb wax, clean
    'F': ('bloom', 'v3', [0, 1, 2], []),                      # v3 whole flower and gas blast, clean
    'Z': ('swarm', '', [0, 1], ['dark']),                     # frame 3 has speed lines and the bees jump: 1-2 loop
}
# The v2 reruns (symbol-anim/v2) draw keys and swarm as different objects from the symbols on the reels,
# so a win would swap the picture. They key cleanly; to use them, swap these in (and repaint the reel symbols to match).
V2 = {
    'L4': ('keys', 'v2', [0, 1, 2], []),
    'Z': ('swarm', 'v2', [0, 1, 2], ['dark']),
}
if '--v2' in sys.argv: PLAN.update(V2); sys.argv.remove('--v2')

def main(only=None):
    os.makedirs(MASTER, exist_ok=True); report = {}
    for sym, (name, sub, order, fixes) in PLAN.items():
        if only and sym not in only: continue
        frames = cut(sym, name, sub, 'wide' in fixes)
        if 'pink' in fixes: frames = [kill_pink(f)[0] for f in frames]
        if 'dark' in fixes: frames = [drop_dark_bits(f) for f in frames]
        if 'fadeR' in fixes: frames = [fade_right(f) for f in frames]
        if 'beam' in fixes: frames = [drop_beam(f) for f in frames]
        if 'fade' in fixes: frames = [fade_edges(f) for f in frames]
        if 'body' in fixes: frames = [frames[0]] + [body_mask(f, frames[0]) for f in frames[1:]]
        for i, f in enumerate(frames): f.save(os.path.join(MASTER, f'{sym}_{name}_{i + 1}.png'))
        strip, cells = place(frames, sym, order, 60 if 'fadeR' in fixes else 0)
        strip.save(os.path.join(OUT, f'sa_{sym}.webp'), quality=88)
        left = [leftover(c)[0] for c in cells]
        report[sym] = dict(frames=len(order), order=[k + 1 for k in order], magenta_left=left, fixes=fixes)
        print(sym, report[sym])
    return report

if __name__ == '__main__': main(sys.argv[1:] or None)
