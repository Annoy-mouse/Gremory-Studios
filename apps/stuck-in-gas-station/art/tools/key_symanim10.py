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
# in art/png/polish/retired/. Bloom: frame 4, mouth open, so the reel symbol always shows the teeth. Radio: frame 1.
# honey-coloured art where the magenta reflected into a drip: recolour pink-tinged pixels to honey
PINK = {'W'}

STILL = {'F': 3, 'S': 0}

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

def main(only=None):
    os.makedirs(MASTER, exist_ok=True)
    syms = only or sorted(os.path.splitext(n)[0] for n in os.listdir(SRC) if n.endswith('.jpg'))
    for sym in syms:
        frames = cut(sym)
        if sym in PINK: frames = [kill_pink(f)[0] for f in frames]
        if sym in FADE: frames = [fade_edges(f, FADE[sym]) for f in frames]
        for i, f in enumerate(frames): f.save(os.path.join(MASTER, f'{sym}_{i + 1}.png'))
        k = STILL.get(sym, 0)
        frames = frames[k:] + frames[:k]
        strip, cells = place(frames, sym, list(range(10)))
        if sym in STILL:
            cells[0].save(os.path.join(APP, 'web', 'assets', 'img', f'sym_{sym}.webp'), quality=90, method=6)
        strip.save(os.path.join(OUT, f'sa_{sym}.webp'), quality=86, method=6)
        print(sym, strip.size, os.path.getsize(os.path.join(OUT, f'sa_{sym}.webp')) // 1024, 'KB')

if __name__ == '__main__': main(sys.argv[1:] or None)
