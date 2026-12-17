"""Key Jessica's MAX Mutation art (Dec 16) off magenta.

  Four letter sheets, each M / A / X stacked in one column of riveted tiles:
    max_letters_intact_v1  (glass full of ooze, no cracks: the start)
    max_letters_full_v1    (cracked but still full: hit and holding)
    max_letters_shatter_v1 (mid-shatter, shards and ooze: breaking)
    max_letters_empty_cracked_v1 (empty, cracked: broken)
  -> web/assets/img/max_letters.webp: a 3 x 4 grid of square cells, column = letter (M, A, X),
     row = state (intact, cracked, shatter, broken).
  hive_queen_mutation_v1: the crowned queen with green lightning -> web/assets/img/hive_queen.webp.
     Wings and lightning are see-through over magenta, so the key keeps soft alpha there (no hard cut)
     and takes the magenta share out of the colour, so the glow edges stay green, not purple.
Sources in /mnt/project-files/zombees/polish/max-mode/. Masters in art/png/polish/max/.
"""
import os
import numpy as np
from PIL import Image
from key_polish import key_magenta, unmix, hard, leftover, APP, scale

SRC = '/mnt/project-files/zombees/polish/max-mode'
OUT = os.path.join(APP, 'web', 'assets', 'img')
MASTER = os.path.join(APP, 'art', 'png', 'polish', 'max')
STATES = ['intact', 'full', 'shatter', 'empty_cracked']
CELL = 240   # runtime cell; a letter tile shows at about 120-200 px

def tiles(path):
    img = hard(unmix(key_magenta(Image.open(path))), 90)
    a = np.asarray(img)[..., 3] > 40
    rows = a.any(1)
    runs, inrun, s = [], False, 0
    for y, v in enumerate(rows):
        if v and not inrun: s, inrun = y, True
        elif not v and inrun:
            if y - s > 200: runs.append((s, y))
            inrun = False
    if inrun and len(rows) - s > 200: runs.append((s, len(rows)))
    assert len(runs) == 3, runs
    out = []
    for y0, y1 in runs:
        piece = img.crop((0, y0, img.width, y1)); piece = piece.crop(piece.getbbox())
        out.append(piece)
    return img, out

def letters():
    os.makedirs(MASTER, exist_ok=True)
    sets = {st: tiles(os.path.join(SRC, f'max_letters_{st}_v1.jpg')) for st in STATES}
    side = max(max(p.width, p.height) for _, ps in sets.values() for p in ps) + 8
    sheet = Image.new('RGBA', (side * 3, side * 4), (0, 0, 0, 0))
    for r, st in enumerate(STATES):
        for c, p in enumerate(sets[st][1]):
            sheet.paste(p, (c * side + (side - p.width) // 2, r * side + (side - p.height) // 2), p)
        print(st, [p.size for p in sets[st][1]], 'magenta left', leftover(sets[st][0]))
    sheet.save(os.path.join(MASTER, 'max_letters.png'), optimize=True)
    run = sheet.resize((CELL * 3, CELL * 4), Image.LANCZOS)
    run.save(os.path.join(OUT, 'max_letters.webp'), 'WEBP', quality=90, method=6)
    print('max_letters', run.size, 'cell', CELL)

def queen():
    img = unmix(key_magenta(Image.open(os.path.join(SRC, 'hive_queen_mutation_v1.jpg'))))
    a = np.asarray(img).copy()
    # faint leftovers with a magenta cast go fully clear; everything else keeps its soft alpha
    t = a.astype(np.int32)
    pinkish = (np.minimum(t[..., 0], t[..., 2]) - t[..., 1] > 30) & (t[..., 3] < 160)
    a[..., 3] = np.where(pinkish | (t[..., 3] < 10), 0, a[..., 3])
    # lavender haze left round the lightning (soft pixels whose red and blue still beat green): it was green
    # glow over magenta, so give it back its green and thin it
    t = a.astype(np.int32)
    haze = (np.minimum(t[..., 0], t[..., 2]) > t[..., 1] - 6) & (t[..., 3] < 220) & (t[..., 3] > 0)
    a[..., 0] = np.where(haze, t[..., 0] * 0.55, a[..., 0]).astype(np.uint8)
    a[..., 2] = np.where(haze, t[..., 2] * 0.45, a[..., 2]).astype(np.uint8)
    a[..., 1] = np.where(haze, np.maximum(t[..., 1], 190), a[..., 1]).astype(np.uint8)
    a[..., 3] = np.where(haze, t[..., 3] * 0.6, a[..., 3]).astype(np.uint8)
    print('queen haze px', int(haze.sum()))
    img = Image.fromarray(a); img = img.crop(img.getbbox())
    img.save(os.path.join(MASTER, 'hive_queen.png'), optimize=True)
    run = scale(img, 900 / max(img.size))
    run.save(os.path.join(OUT, 'hive_queen.webp'), 'WEBP', quality=88, method=6)
    print('hive_queen', run.size, 'magenta left', leftover(img))

if __name__ == '__main__':
    letters(); queen()
