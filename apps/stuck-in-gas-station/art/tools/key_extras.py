"""Cut Jessica's bonus background extras sheet (Dec 16) into frame strips.

Source: /mnt/project-files/zombees/polish/backgrounds/bonus_extras_sheet.jpg, 2720x1530 on #FF00FF, five rows:
Day 4 lightning (3), Beekeeper smoker smoke (4), Bloom flowers swaying (3), Last Stand bee behind frosted glass (4),
Hive Queen flapping (3). We key the magenta, split rows by empty bands, group each row's pieces into frames by the
gaps between them, and place every frame of a row in one cell size on a shared anchor (the main piece's bottom
centre, or its top centre for lightning, which hangs from the sky), so the row plays in place.
Out: web/assets/img/fx/ex_<name>.webp (a strip of equal cells) and art/png/polish/extras/ masters; fx.json notes.
"""
import os, json
import numpy as np
from PIL import Image
from scipy import ndimage
from key_polish import key_magenta, unmix, hard, leftover, APP

SRC = '/mnt/project-files/zombees/polish/backgrounds/bonus_extras_sheet.jpg'
OUT = os.path.join(APP, 'web', 'assets', 'img', 'fx')
MASTER = os.path.join(APP, 'art', 'png', 'polish', 'extras')
ROWS = [('lightning', 3, 'top'), ('smoke', 4, 'bottom'), ('flowers', 3, 'bottom'), ('glassbee', 4, 'bottom'), ('queen', 3, 'bottom')]

def bands(mask_1d, gap):
    idx = np.nonzero(mask_1d)[0]; out = []
    for i in idx:
        if out and i - out[-1][1] <= gap: out[-1][1] = i
        else: out.append([i, i])
    return out

def main():
    os.makedirs(MASTER, exist_ok=True)
    img = hard(unmix(key_magenta(Image.open(SRC))), 100)
    a = np.asarray(img)[..., 3] > 40
    # The smoke wisps reach up past the lightning's lowest tips, so rows are split by piece, not by band:
    # each connected piece goes to the row its centre falls in.
    lab_all, k_all = ndimage.label(a)
    cy = np.array([c[0] for c in ndimage.center_of_mass(a, lab_all, range(1, k_all + 1))])
    EDGES = [0, 260, 620, 920, 1230, a.shape[0]]
    report = {}
    for r, (name, n, anchor) in enumerate(ROWS):
        ids = 1 + np.nonzero((cy >= EDGES[r]) & (cy < EDGES[r + 1]))[0]
        rowmask = np.isin(lab_all, ids)
        ys = np.nonzero(rowmask.any(1))[0]; y0, y1 = ys.min(), ys.max()
        arr = np.asarray(img).copy(); arr[..., 3][~rowmask] = 0
        rowimg = Image.fromarray(arr)
        band = rowmask[y0:y1 + 1]
        cols = bands(band.sum(0) > 0, 70)
        cols = [c for c in cols if band[:, c[0]:c[1] + 1].sum() > 300]
        while len(cols) > n:   # merge the closest pair (a smoke wisp floating off its smoker)
            gaps = [cols[i + 1][0] - cols[i][1] for i in range(len(cols) - 1)]
            i = int(np.argmin(gaps)); cols[i:i + 2] = [[cols[i][0], cols[i + 1][1]]]
        assert len(cols) == n, (name, cols)
        frames = []
        for x0, x1 in cols:
            f = rowimg.crop((x0, y0, x1 + 1, y1 + 1))
            m = np.asarray(f)[..., 3] > 40
            lab, k = ndimage.label(m)
            big = 1 + int(np.argmax(ndimage.sum(m, lab, range(1, k + 1))))
            ys, xs = np.nonzero(lab == big)
            ax, ay = (xs.min() + xs.max()) / 2, (ys.min() if anchor == 'top' else ys.max())
            bb = f.getbbox()
            frames.append((f, ax, ay, bb))
        left = max(ax - bb[0] for f, ax, ay, bb in frames); right = max(bb[2] - ax for f, ax, ay, bb in frames)
        up = max(ay - bb[1] for f, ax, ay, bb in frames); down = max(bb[3] - ay for f, ax, ay, bb in frames)
        w, h = int(np.ceil(left + right)) + 8, int(np.ceil(up + down)) + 8
        strip = Image.new('RGBA', (w * n, h))
        for i, (f, ax, ay, bb) in enumerate(frames):
            cell = Image.new('RGBA', (w, h))
            cell.alpha_composite(f, dest=(int(round(4 + left - ax)), int(round(4 + up - ay))))
            cell.save(os.path.join(MASTER, f'{name}_{i + 1}.png'))
            strip.alpha_composite(cell, dest=(i * w, 0))
        strip.save(os.path.join(OUT, f'ex_{name}.webp'), quality=88)
        report[name] = dict(frames=n, cell=[w, h], magenta_left=[leftover(fr[0])[0] for fr in frames])
        print(name, report[name])
    return report

if __name__ == '__main__':
    main()
