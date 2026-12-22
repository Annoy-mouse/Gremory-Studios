"""Key Jessica's Dec 22 sheets (art/source/dec22/, 2688x1512 on #FF00FF) into runtime art.

  swarm_stages.jpg a few zombees, the swarm, the Queen with her swarm, the swarm bursting through the comb
      -> web/assets/img/fx/swarm_stages.webp: a strip of 4 equal cells, played by the Overrun.
  cell_frames.jpg  a riveted cell: dripping, splat over the grille, electrified grille, honey-filled grille
      -> web/assets/img/fx/cell_breach.webp: a strip of 4 equal cells, played over each Swarm Breach cell.
  wax_lock_pour.jpg, wax_lock_locked.jpg, wax_lock_sticky.jpg  one tall riveted wax lock each (9:16 canvas)
      -> web/assets/img/fx/wax_lock.webp: 3 cells of 300x1200 (pouring, locked, sticky), each cropped to the steel
         frame and fitted to a reel (1:4, a slight vertical stretch from the drawn 1:3.5). The crossbar (WILD) is at
         48% of the height and the small plate (multiplier) at 83%.
  wax_plates.jpg   three blank plates: amber, orange, toxic green
      -> web/assets/img/fx/wax_plates.webp: 3 cells, for the multiplier on a sealed reel.
Masters (twice runtime size) in art/png/polish/dec22/. fx/fx.json gets the two strips' entries.
The Dec 22 MAX letters redraw is not used: every state in it is already cracked (no clean starting tile), so the
Dec 16 set (key_max.py) stays.
"""
import os, json
import numpy as np
from PIL import Image
from key_polish import split, unmix, APP

SRC = os.path.join(APP, 'art', 'source', 'dec22')
IMG = os.path.join(APP, 'web', 'assets', 'img')
FX = os.path.join(IMG, 'fx')
MASTER = os.path.join(APP, 'art', 'png', 'polish', 'dec22')

def key(path):
    """The magenta key with its thresholds set from this sheet's own backdrop (as key_mascot.py)."""
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.minimum(r, b) - g
    edge = np.concatenate([m[:16].ravel(), m[-16:].ravel(), m[:, :16].ravel(), m[:, -16:].ravel()])
    bg = float(np.median(edge[edge > 100])) if (edge > 100).any() else 250.0
    lo, hi = bg - 120, bg - 25
    alpha = 1 - np.clip((m - lo) / (hi - lo), 0, 1)
    spill = np.clip(m, 0, None) * np.clip((1 - alpha) * 2, 0, 1)
    out = np.dstack([np.clip(r - spill, 0, 255), g, np.clip(b - spill, 0, 255), alpha * 255]).astype(np.uint8)
    out[..., 3] = np.where(out[..., 3] < 20, 0, out[..., 3])
    return unmix(Image.fromarray(out, 'RGBA'))

def bbox(img, thr=12):
    return img.getchannel('A').point(lambda v: 255 if v > thr else 0).getbbox()

def cells(img, boxes):
    out = []
    for b in boxes:
        c = img.crop(b); bb = bbox(c)
        out.append(c.crop(bb))
    return out

def save_strip(name, pieces, long_side):
    side_w = max(p.width for p in pieces) + 12; side_h = max(p.height for p in pieces) + 12
    S = Image.new('RGBA', (side_w * len(pieces), side_h))
    for i, p in enumerate(pieces):
        S.alpha_composite(p, (i * side_w + (side_w - p.width) // 2, (side_h - p.height) // 2))
    f = min(1.0, long_side / max(side_w, side_h))
    os.makedirs(MASTER, exist_ok=True)
    m = min(1.0, 2 * f)
    S.resize((round(S.width * m), round(S.height * m)), Image.LANCZOS).save(os.path.join(MASTER, name + '.png'), optimize=True)
    run = S.resize((round(S.width * f), round(S.height * f)), Image.LANCZOS)
    run.save(os.path.join(FX, name + '.webp'), 'WEBP', quality=86, method=6)
    cw, ch = round(side_w * f), round(side_h * f)
    print(name, 'cells', len(pieces), 'cell', (cw, ch), 'strip', run.size, os.path.getsize(os.path.join(FX, name + '.webp')) // 1024, 'KB')
    return dict(frames=len(pieces), cell=[cw, ch], strip=list(run.size), magenta_left=0, visible=0, note='Dec 22 sheet')

def frame_box(img):
    a = np.asarray(img)[..., 3] > 40
    fx = np.nonzero(a.mean(0) > 0.6)[0]
    fy = np.nonzero(a[:, fx.min():fx.max()].mean(1) > 0.9)[0]
    return int(fx.min()), int(fy.min()), int(fx.max()) + 1, int(fy.max()) + 1

def wax_lock(cw=300, ch=1200):
    cells_ = []
    for n in ('pour', 'locked', 'sticky'):
        img = key(os.path.join(SRC, f'wax_lock_{n}.jpg'))
        cells_.append(img.crop(frame_box(img)))
    S = Image.new('RGBA', (cw * 2 * 3, ch * 2))
    for i, c in enumerate(cells_): S.alpha_composite(c.resize((cw * 2, ch * 2), Image.LANCZOS), (i * cw * 2, 0))
    os.makedirs(MASTER, exist_ok=True); S.save(os.path.join(MASTER, 'wax_lock.png'), optimize=True)
    run = S.resize((cw * 3, ch), Image.LANCZOS); run.save(os.path.join(FX, 'wax_lock.webp'), 'WEBP', quality=86, method=6)
    print('wax_lock', run.size, os.path.getsize(os.path.join(FX, 'wax_lock.webp')) // 1024, 'KB')
    return dict(frames=3, cell=[cw, ch], strip=list(run.size), magenta_left=0, visible=0, note='Dec 22 wax lock: pour, locked, sticky')

def main():
    rep = {}
    rep['wax_lock'] = wax_lock()
    pl = key(os.path.join(SRC, 'wax_plates.jpg'))
    rep['wax_plates'] = save_strip('wax_plates', cells(pl, split(pl, 3, 1, gap=10)[0]), 260)
    sw = key(os.path.join(SRC, 'swarm_stages.jpg'))
    rep['swarm_stages'] = save_strip('swarm_stages', cells(sw, split(sw, 4, 1, gap=10)[0]), 720)
    cf = key(os.path.join(SRC, 'cell_frames.jpg'))
    rep['cell_breach'] = save_strip('cell_breach', cells(cf, split(cf, 4, 1, gap=10)[0]), 360)
    p = os.path.join(FX, 'fx.json')
    data = json.load(open(p)); data.update(rep)
    json.dump(data, open(p, 'w'), indent=1)

if __name__ == '__main__':
    main()
