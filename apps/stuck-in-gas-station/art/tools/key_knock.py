"""Key Jessica's Knock at the Door sheets (art/source/knock/, 4 comic panels each on #FF00FF) into one strip:

  knock_build.jpg    0 the door still  1 first knock  2 second knock (bulging)  3 third knock (padlock snaps, green blaze)
  knock_outcome.jpg  4 the door holds  5 burst open, empty  6 a zombee bursts through  7 the empty doorway after

-> web/assets/img/fx/knock.webp: 8 cells of 480x880 in a row, played by play.js on_knock.
"""
import os
import numpy as np
from PIL import Image
from key_dec22 import key
from key_polish import APP

SRC = os.path.join(APP, 'art', 'source', 'knock')
OUT = os.path.join(APP, 'web', 'assets', 'img', 'fx', 'knock.webp')
CELL = (480, 880)

def panels(img):
    """The 4 panels, found from columns and rows that hold art."""
    a = np.asarray(img.getchannel('A')) > 128
    cols = a.mean(0) > 0.3
    runs, x = [], 0
    while x < len(cols):
        if cols[x]:
            s = x
            while x < len(cols) and cols[x]: x += 1
            if x - s > 100: runs.append((s, x))
        else: x += 1
    assert len(runs) == 4, runs
    rows = np.where(a.mean(1) > 0.3)[0]
    top, bot = rows.min(), rows.max() + 1
    return [img.crop((s, top, e, bot)) for s, e in runs]

def main():
    cells = []
    for f in ['knock_build.jpg', 'knock_outcome.jpg']:
        cells += [p.resize(CELL, Image.LANCZOS) for p in panels(key(os.path.join(SRC, f)))]
    S = Image.new('RGBA', (CELL[0] * len(cells), CELL[1]))
    for i, c in enumerate(cells): S.alpha_composite(c, (i * CELL[0], 0))
    S.save(OUT, 'WEBP', quality=86, method=6)
    print(S.size, os.path.getsize(OUT))

if __name__ == '__main__':
    main()
