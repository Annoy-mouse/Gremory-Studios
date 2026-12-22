"""Cut Jessica's 10-frame symbol win animations (Dec 22) into frame strips.

Sources: art/source/symanim10/<SYM>.jpg, a 16:9 sheet on #FF00FF with 10 frames in a 5x2 grid (top row 1-5, then
6-10), each inside a thin black box. We find the box lines, cut inside them, key the magenta, line every frame up
with frame 1 (the generator lets the object drift a few pixels between boxes), then scale and place all frames
with one transform so frame 1 sits where the reel symbol (web/assets/img/sym_<SYM>.webp, 384x384) sits.
Out: web/assets/img/fx/sa_<SYM>.webp (10 cells of 384x384), masters in art/png/polish/symanim10/.
Usage: python3 key_symanim10.py [SYM ...]   (default: every sheet in the source folder)
"""
import os, sys
import numpy as np
from PIL import Image
from key_polish import key_magenta, unmix, hard, kill_pink, APP
from key_symanim import longest_run, lines, place, fade_edges, CELL

# art the generator cut off flat at its box (the flashlight beam, the spray cloud, the snack burst, the battery sparks, the bloom's stem, the radio's rings, the wax drips): fade the frame edges
FADE = {'H3': 70, 'H4': 70, 'L2': 50, 'L3': 50, 'F': 50, 'S': 50, 'W': 40}

# symbols whose sheet is a new drawing: the loop starts at this frame and that frame becomes the reel still
# (sym_<SYM>.webp, used by the reels, paytable and Game Info). Sized to the old still; the old one is kept
# in art/png/polish/retired/. Bloom: frame 3, the closed bud, which snaps open on a win. Radio: frame 1.
# honey-coloured art where the magenta reflected into a drip: recolour pink-tinged pixels to honey
PINK = {'W'}

STILL = {'F': 2, 'S': 0,
         # Dec 22: every still is the calm 'before' state so a win visibly bursts into action
         'H1': 9,    # fuel can, no splash
         'H3': 1,    # flashlight off
         'H4': 0,    # spray not pressed
         'L1': 9,    # sealed can (pops open on a win)
         'L2': 3,    # calmest bag (the sheet has no unopened one)
         'L3': 0,    # batteries; their sparks are cleaned off the still (CALM)
         'L4': 9}    # calmest grin (the sheet has no closed mouth)
# stills drawn with a little of the effect already on: keep only the object itself
CALM = {'L3'}

SRC = os.path.join(APP, 'art', 'source', 'symanim10')
OUT = os.path.join(APP, 'web', 'assets', 'img', 'fx')
MASTER = os.path.join(APP, 'art', 'png', 'polish', 'symanim10')

def boxes(img, pad=8):
    a = np.asarray(img.convert('RGB')).astype(int)
    dark = a.max(2) < 90
    cols = lines(np.nonzero(longest_run(dark) > img.height // 5)[0])
    rows = lines(np.nonzero(longest_run(dark.T) > img.width // 12)[0])
    assert len(cols) == 10 and len(rows) == 4, (len(cols), len(rows), cols, rows)
    out = []
    for r in (0, 2):
        for c in range(0, 10, 2):
            out.append((cols[c][1] + pad, rows[r][1] + pad, cols[c + 1][0] - pad, rows[r + 1][0] - pad))
    return out

def shift_to(ref, f, rng=48):
    """The integer shift that best lines frame f's art up with the reference frame (alpha-weighted colour match)."""
    k = 4
    small = lambda im: np.asarray(im.resize((im.width // k, im.height // k), Image.BILINEAR)).astype(np.float32)
    A, B = small(ref), small(f)
    H, W = min(A.shape[0], B.shape[0]), min(A.shape[1], B.shape[1]); A, B = A[:H, :W], B[:H, :W]
    best = None; r = rng // k
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            Bs = np.roll(np.roll(B, dy, 0), dx, 1)
            w = np.minimum(A[..., 3], Bs[..., 3]) / 255
            if w.sum() < 50: continue
            d = (np.abs(A[..., :3] - Bs[..., :3]).mean(2) * w).sum() / w.sum() + 40 * np.abs(A[..., 3] - Bs[..., 3]).mean() / 255
            if best is None or d < best[0]: best = (d, dx * k, dy * k)
    return best[1], best[2]

def cut(sym):
    src = Image.open(os.path.join(SRC, f'{sym}.jpg'))
    frames = [hard(unmix(key_magenta(src.crop(b))), 100) for b in boxes(src)]
    W = min(f.width for f in frames); H = min(f.height for f in frames)
    frames = [f.crop((0, 0, W, H)) for f in frames]
    out = [frames[0]]
    for f in frames[1:]:
        dx, dy = shift_to(frames[0], f)
        g = Image.new('RGBA', f.size); g.alpha_composite(f, (dx, dy) if dx >= 0 and dy >= 0 else (0, 0),
                                                         (0, 0) if dx >= 0 and dy >= 0 else (max(0, -dx), max(0, -dy)))
        if (dx < 0) != (dy < 0):   # mixed signs: place with an explicit offset
            g = Image.new('RGBA', f.size); g.paste(f, (dx, dy), f)
        out.append(g)
    return out

def place10(frames, ref_path, sym, order):
    """key_symanim.place, but against a given reference image (the original reel art)."""
    if not ref_path: return place(frames, sym, order)
    ref = Image.open(ref_path).convert('RGBA')
    rb = ref.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
    fb = frames[0].getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
    sc = min((rb[2] - rb[0]) / (fb[2] - fb[0]), (rb[3] - rb[1]) / (fb[3] - fb[1]))
    rcx, rcy = (rb[0] + rb[2]) / 2, (rb[1] + rb[3]) / 2
    fcx, fcy = (fb[0] + fb[2]) / 2, (fb[1] + fb[3]) / 2
    cells = []
    for f in frames:
        g = f.resize((round(f.width * sc), round(f.height * sc)), Image.LANCZOS)
        c = Image.new('RGBA', (CELL, CELL), (0, 0, 0, 0))
        x, y = round(rcx - fcx * sc), round(rcy - fcy * sc)
        c.alpha_composite(g, dest=(max(0, x), max(0, y)), source=(max(0, -x), max(0, -y)))
        cells.append(c)
    strip = Image.new('RGBA', (CELL * len(order), CELL), (0, 0, 0, 0))
    for i, k in enumerate(order): strip.paste(cells[k], (i * CELL, 0))
    return strip, cells

def calm(img):
    """Drop sparks: bright green-white pixels and every loose piece apart from the object itself."""
    from scipy import ndimage
    a = np.asarray(img).astype(np.int32).copy()
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    a[..., 3][(g > 170) & (g > r + 25)] = 0
    lab, n = ndimage.label(a[..., 3] > 40)
    if n > 1:
        sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
        keep = 1 + int(np.argmax(sizes))
        a[..., 3][(lab != keep) & (lab > 0)] = 0
    return Image.fromarray(a.astype(np.uint8), 'RGBA')

def main(only=None):
    os.makedirs(MASTER, exist_ok=True)
    syms = only or sorted(os.path.splitext(n)[0] for n in os.listdir(SRC) if n.endswith('.jpg'))
    for sym in syms:
        frames = cut(sym)
        if sym in PINK: frames = [kill_pink(f)[0] for f in frames]
        if sym in FADE: frames = [fade_edges(f, FADE[sym]) for f in frames]
        for i, f in enumerate(frames): f.save(os.path.join(MASTER, f'{sym}_{i + 1}.png'))
        # Size and place every frame from frame 1 against the original reel art (kept in art/png/polish/retired/
        # once a still is replaced), so the strip keeps the size it had before; the loop then starts at the
        # still's frame and that cell becomes the new reel still.
        k = STILL.get(sym, 0)
        retired = os.path.join(APP, 'art', 'png', 'polish', 'retired', f'sym_{sym}_before_dec22.webp')
        strip, cells = place10(frames, retired if os.path.exists(retired) else None, sym, list(range(k, 10)) + list(range(k)))
        if sym in STILL:
            still = calm(cells[k]) if sym in CALM else cells[k]
            still.save(os.path.join(APP, 'web', 'assets', 'img', f'sym_{sym}.webp'), quality=90, method=6)
        strip.save(os.path.join(OUT, f'sa_{sym}.webp'), quality=86, method=6)
        print(sym, strip.size, os.path.getsize(os.path.join(OUT, f'sa_{sym}.webp')) // 1024, 'KB')

if __name__ == '__main__': main(sys.argv[1:] or None)
