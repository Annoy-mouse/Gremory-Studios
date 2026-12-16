"""Cut Jessica's letter sheets (Dec 16) into bitmap fonts.

Sources: /mnt/project-files/zombees/polish/font/*.jpg, 2720x1530 on #FF00FF, a title line on top (dropped).
  simple   = glyphs_simple_full.jpg                       (A-Z, 0-9, ! ? . , : ; - + = / @ # $ % & * ( ))
  detailed = glyphs_detailed_letters.jpg (A-Z) + glyphs_detailed_numbers_symbols.jpg (0-9 and symbols)
Out: web/assets/img/font/<font>.webp (one atlas) + web/assets/img/font/<font>.json (metrics),
     web/js/fontmetrics.js (the same metrics as a module), masters in art/png/polish/font/. Metrics are in atlas pixels; `cap` is the cap height each font is drawn to
     (1em in js/bmfont.js), and a glyph's `oy` is its top relative to the cap line (drips hang below it).
"""
import os, json
import numpy as np
from PIL import Image
from scipy import ndimage
from key_polish import key_magenta, unmix, hard, leftover, runs, APP

SRC = '/mnt/project-files/zombees/polish/font'
OUT = os.path.join(APP, 'web', 'assets', 'img', 'font')
MASTER = os.path.join(APP, 'art', 'png', 'polish', 'font')

SHEETS = {
    'simple': [('glyphs_simple_full', ['ABCDEFGHIJKLM', 'NOPQRSTUVWXYZ', '1234567890', '!?.,:;-+=/@#$%&*()'])],
    'detailed': [('glyphs_detailed_letters', ['ABCDE', 'FGHIJ', 'KLMNO', 'PQRST', 'UVWXYZ']),
                 ('glyphs_detailed_numbers_symbols', ['1234567890', '!?.,:;\'"`~', '@#$%^&*()_', '+-=/\\[]{}<>'])],
}
CAP = {'simple': 150, 'detailed': 190}     # atlas cap height (px); the sources are about 200-240

def glyph_boxes(a, n):
    """Column spans of one row band, merged or split until there are n."""
    cols = runs((a > 0).sum(0), 3)
    while len(cols) > n:                      # dots of : ; and stray drips: merge the narrowest gap
        gaps = [cols[i + 1][0] - cols[i][1] for i in range(len(cols) - 1)]
        i = int(np.argmin(gaps)); cols[i] = [cols[i][0], cols[i + 1][1]]; del cols[i + 1]
    while len(cols) < n:                      # touching glyphs: split the widest span at its thinnest column
        i = max(range(len(cols)), key=lambda k: cols[k][1] - cols[k][0])
        x0, x1 = cols[i]; prof = (a[:, x0:x1] > 0).sum(0); w = x1 - x0
        mid = x0 + w // 4 + int(np.argmin(prof[w // 4: 3 * w // 4]))
        cols[i:i + 1] = [[x0, mid], [mid, x1]]
    return cols

def cut(name, rows):
    img = hard(unmix(key_magenta(Image.open(os.path.join(SRC, name + '.jpg')))), 110)
    a = np.asarray(img)[..., 3].copy()
    bands = runs((a > 40).sum(1) > 6, 8)
    bands = [b for b in bands if b[1] - b[0] > 30]
    title, bands = bands[0], bands[1:]       # the sheet's title line
    notes = []
    if len(bands) != len(rows):
        raise SystemExit(f'{name}: {len(bands)} rows, expected {len(rows)}')
    out = []
    for (r0, r1), chars in zip(bands, rows):
        band = (a[r0:r1] > 40).astype(np.uint8)
        cols = glyph_boxes(band, len(chars))
        boxes = []
        for (x0, x1), ch in zip(cols, chars):
            sub = band[:, x0:x1]
            # keep only pieces that belong to this glyph (a neighbour's drip can poke into the span)
            lab, k = ndimage.label(sub)
            if k > 1:
                sizes = ndimage.sum(sub, lab, range(1, k + 1))
                keep = [i + 1 for i, s in enumerate(sizes) if s > max(60, 0.02 * sizes.max())]
                sub = np.isin(lab, keep).astype(np.uint8)
            ys, xs = np.nonzero(sub)
            gy0, gy1, gx0, gx1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            # body bottom: lowest row still wider than a third of the glyph (drips are thin)
            widths = sub[gy0:gy1].sum(1); body = np.nonzero(widths > 0.33 * (gx1 - gx0))[0]
            boxes.append(dict(ch=ch, x0=x0 + gx0, x1=x0 + gx1, y0=r0 + gy0, y1=r0 + gy1,
                              by=r0 + gy0 + body.max() + 1, mask=sub[gy0:gy1, gx0:gx1]))
        tall = [b for b in boxes if b['ch'].isalnum()]
        cap_top = np.median([b['y0'] for b in tall]) if tall else min(b['y0'] for b in boxes)
        cap_bot = np.median([b['by'] for b in tall]) if tall else max(b['by'] for b in boxes)
        for b in boxes:
            b['cap_top'], b['cap_h'] = cap_top, cap_bot - cap_top
            b['img'] = img.crop((b['x0'], b['y0'], b['x1'], b['y1']))
            m = Image.fromarray(b['mask'] * 255)
            al = np.minimum(np.asarray(b['img'])[..., 3], np.asarray(m.filter(__import__('PIL.ImageFilter', fromlist=['x']).MaxFilter(5))))
            arr = np.asarray(b['img']).copy(); arr[..., 3] = al; b['img'] = Image.fromarray(arr, 'RGBA')
        out += boxes
    return out, notes

def build(font):
    glyphs, notes = [], []
    for name, rows in SHEETS[font]:
        g, n = cut(name, rows); glyphs += g; notes += n
    cap = CAP[font]
    tiles = []
    for g in glyphs:
        s = cap / g['cap_h']
        w, h = max(1, round(g['img'].width * s)), max(1, round(g['img'].height * s))
        tiles.append((g, g['img'].resize((w, h), Image.LANCZOS), (g['y0'] - g['cap_top']) * s, s))
    # shelf-pack into a 2048-wide atlas
    W, x, y, shelf, pos = 2048, 2, 2, 0, []
    for g, t, oy, s in tiles:
        if x + t.width + 2 > W: x, y, shelf = 2, y + shelf + 2, 0
        pos.append((x, y)); x += t.width + 2; shelf = max(shelf, t.height)
    H = y + shelf + 2
    atlas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    meta = {'cap': cap, 'w': W, 'h': H, 'space': round(cap * 0.36), 'glyphs': {}}
    for (g, t, oy, s), (px, py) in zip(tiles, pos):
        atlas.paste(t, (px, py))
        meta['glyphs'][g['ch']] = [px, py, t.width, t.height, round(oy)]
    os.makedirs(OUT, exist_ok=True); os.makedirs(MASTER, exist_ok=True)
    atlas.save(os.path.join(OUT, font + '.webp'), quality=90)
    json.dump(meta, open(os.path.join(OUT, font + '.json'), 'w'), separators=(',', ':'))
    # masters: every glyph at source size, named by code point
    for g in glyphs:
        g['img'].save(os.path.join(MASTER, f"{font}_{ord(g['ch']):04x}.png"))
    left = sum(leftover(g['img'])[0] for g in glyphs)
    print(font, len(glyphs), 'glyphs, atlas', W, 'x', H, 'magenta_left', left, 'chars', ''.join(meta['glyphs']))
    return meta

if __name__ == '__main__':
    fonts = {f: build(f) for f in SHEETS}
    # metrics as a module, so the game needs no fetch (and the headless test can load it)
    with open(os.path.join(APP, 'web', 'js', 'fontmetrics.js'), 'w') as fh:
        fh.write('// Written by art/tools/key_font.py from Jessica\'s letter sheets. Rerun that script instead of editing.\n')
        fh.write('// glyph: [x, y, w, h, top offset from the cap line], all in atlas px; cap = the cap height in atlas px\n')
        fh.write('export const FONTS = ' + json.dumps(fonts, separators=(',', ':')) + ';\n')
