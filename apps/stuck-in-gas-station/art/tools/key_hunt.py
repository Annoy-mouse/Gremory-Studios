"""Key Jessica's Bonus Hunt art (Dec 16) off magenta.

  coin_spin_sheet.jpg: six frames of the honeycomb coin turning (face, three-quarter, edge, three-quarter, back
  at an angle, back). Each frame goes into an equal square cell, centred, so the strip plays in place:
  web/assets/img/hunt_knob.webp (6 cells) is the slider's handle; the bonus menu rolls through it as it slides.
  hunt_icon.jpg: the zombee over the jar of toxic honey: web/assets/img/hunt_icon.webp (the Bonus Hunt picture).
Sources in /mnt/project-files/zombees/polish/hunt/. Masters in art/png/polish/hunt/.
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage
from key_polish import key_magenta, unmix, hard, leftover, APP, scale

SRC = '/mnt/project-files/zombees/polish/hunt'
OUT = os.path.join(APP, 'web', 'assets', 'img')
MASTER = os.path.join(APP, 'art', 'png', 'polish', 'hunt')
CELL = 160   # runtime cell (the handle shows at about 80-110 px)

def coin():
    img = hard(unmix(key_magenta(Image.open(os.path.join(SRC, 'coin_spin_sheet.jpg')))), 100)
    a = np.asarray(img)[..., 3] > 40
    cols = np.nonzero(a.any(0))[0]
    # frames: runs of filled columns split by gaps of 12px or more
    runs, s = [], cols[0]
    for p, q in zip(cols, cols[1:]):
        if q - p > 12: runs.append((s, p)); s = q
    runs.append((s, cols[-1]))
    assert len(runs) == 6, runs
    rows = np.nonzero(a.any(1))[0]; y0, y1 = rows[0], rows[-1]
    side = max(y1 - y0, max(x1 - x0 for x0, x1 in runs)) + 12
    sheet = Image.new('RGBA', (side * 6, side), (0, 0, 0, 0))
    for i, (x0, x1) in enumerate(runs):
        piece = img.crop((x0, y0, x1 + 1, y1 + 1))
        sheet.paste(piece, (i * side + (side - piece.width) // 2, (side - piece.height) // 2), piece)
    os.makedirs(MASTER, exist_ok=True)
    sheet.save(os.path.join(MASTER, 'hunt_knob.png'), optimize=True)
    run = sheet.resize((CELL * 6, CELL), Image.LANCZOS)
    run.save(os.path.join(OUT, 'hunt_knob.webp'), 'WEBP', quality=90, method=6)
    print('hunt_knob', run.size, 'frames', [x1 - x0 for x0, x1 in runs], 'magenta left', leftover(sheet))

def icon():
    img = hard(unmix(key_magenta(Image.open(os.path.join(SRC, 'hunt_icon.jpg')))), 100)
    bb = img.getbbox(); img = img.crop(bb)
    img.save(os.path.join(MASTER, 'hunt_icon.png'), optimize=True)
    f = 520 / max(img.size)
    run = scale(img, f)
    run.save(os.path.join(OUT, 'hunt_icon.webp'), 'WEBP', quality=88, method=6)
    print('hunt_icon', run.size, 'magenta left', leftover(img))

if __name__ == '__main__':
    coin(); icon()
