"""Cut a magenta parts sheet into separate transparent pieces at one shared scale (Dec 28).
python3 art/tools/key_parts.py L2   ->  web/assets/img/parts/L2/*.webp and the calm still as web/assets/img/sym_L2.webp
Each piece is found as its own island of non-magenta pixels; PIECES names them by their box on the sheet."""
import sys, json, numpy as np
from PIL import Image, ImageEnhance
from scipy import ndimage as nd
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
OUT = 512          # the symbol cell, in pixels
SHEETS = {
  'L2': dict(sheet='art/source/parts/L2_sheet.jpg',
             base=(263, 140, 893, 925),          # the calm bag: the cell is fitted to it
             fill=0.84,                          # the bag's height as a share of the cell
             pieces={'calm': (263, 140, 893, 925), 'open': (1393, 150, 2044, 929), 'strip': (249, 1138, 901, 1558),
                     'chip1': (1444, 1142, 1705, 1329), 'chip2': (1744, 1121, 1993, 1303), 'chip3': (1583, 1251, 1844, 1466),
                     'chip4': (1442, 1404, 1711, 1599), 'chip5': (1756, 1382, 2011, 1545),
                     'crumb1': (1667, 1112, 1716, 1174), 'crumb2': (1976, 1304, 2041, 1353), 'crumb3': (1401, 1348, 1452, 1385),
                     'crumb4': (1714, 1565, 1762, 1618)}),
}
def punch(im, stroke):
    """Brighter colours and a bold black outer outline (Dec 28: the art read dull and thin on the reels)."""
    pad = stroke + 3
    big = Image.new('RGBA', (im.width + 2 * pad, im.height + 2 * pad)); big.alpha_composite(im, (pad, pad))
    a = np.asarray(big)[..., 3].astype(np.float32) / 255
    rgb = big.convert('RGB')
    rgb = ImageEnhance.Color(rgb).enhance(1.45); rgb = ImageEnhance.Contrast(rgb).enhance(1.15); rgb = ImageEnhance.Brightness(rgb).enhance(1.08)
    dist = nd.distance_transform_edt(a < 0.5)
    out = np.zeros((big.height, big.width, 4), np.uint8); out[..., 3] = (np.maximum(np.clip(stroke + 0.8 - dist, 0, 1), a) * 255).astype(np.uint8)
    o = Image.fromarray(out, 'RGBA'); o.alpha_composite(Image.fromarray(np.dstack([np.asarray(rgb), (a * 255).astype(np.uint8)]), 'RGBA'))
    return o.crop((pad, pad, pad + im.width, pad + im.height)) if (im.width, im.height) == (OUT, OUT) else o
name = sys.argv[1]; cfg = SHEETS[name]
im = np.asarray(Image.open(ROOT / cfg['sheet']).convert('RGB')).astype(np.float32)
R, G, B = im[..., 0], im[..., 1], im[..., 2]
m = (np.minimum(R, B) - G) / 255
a = np.clip(1 - (m - 0.25) / 0.55, 0, 1)
k = (1 - a)[..., None]
rgb = np.where(a[..., None] > 0.02, (im - k * np.array([255, 0, 255], np.float32)) / np.maximum(a[..., None], 0.02), 0).clip(0, 255)
# pull the last trace of pink off the edge pixels: no channel pair may read as magenta
edge = (a > 0.02) & (a < 0.98)
rgb[edge, 0] = np.minimum(rgb[edge, 0], rgb[edge, 1] + 40); rgb[edge, 2] = np.minimum(rgb[edge, 2], rgb[edge, 1] + 40)
lab, _ = nd.label(a > 0.3)
bx0, by0, bx1, by1 = cfg['base']
scale = OUT * cfg['fill'] / (by1 - by0)
cx, cy = (bx0 + bx1) / 2, (by0 + by1) / 2
dst = ROOT / 'web/assets/img/parts' / name; dst.mkdir(parents=True, exist_ok=True)
meta = {}
for pn, (x0, y0, x1, y1) in cfg['pieces'].items():
    v, c = np.unique(lab[y0:y1 + 1, x0:x1 + 1], return_counts=True); c[v == 0] = 0
    ids = {int(v[c.argmax()])}   # only the piece itself, not a neighbour poking into its box
    sub = lab[y0 - 6:y1 + 7, x0 - 6:x1 + 7]
    keep = np.isin(sub, list(ids))
    keep = nd.binary_dilation(keep, iterations=3)
    al = a[y0 - 6:y1 + 7, x0 - 6:x1 + 7] * keep
    rg = rgb[y0 - 6:y1 + 7, x0 - 6:x1 + 7]
    piece = Image.fromarray(np.dstack([rg, al * 255]).astype(np.uint8), 'RGBA')
    w, h = round(piece.width * scale), round(piece.height * scale)
    piece = punch(piece.resize((w, h), Image.LANCZOS), 7 if min(w, h) > 120 else 4)
    if pn in ('calm', 'open'):
        # bags: placed in a full cell, bottoms on the same line, centred on their own middles
        cell = Image.new('RGBA', (OUT, OUT))
        bottom = OUT / 2 + (by1 - cy) * scale
        px = round(OUT / 2 - w / 2); py = round(bottom - h + 6 * scale)
        cell.alpha_composite(piece, (px, py)); piece = cell
    piece.save(dst / f'{pn}.webp', quality=92, method=6)
    # where the piece sits relative to the calm bag's centre, in cell units (for the rig)
    meta[pn] = dict(w=piece.width / OUT, h=piece.height / OUT, x=((x0 + x1) / 2 - cx) * scale / OUT, y=((y0 + y1) / 2 - cy) * scale / OUT)
    print(pn, piece.size)
(dst / 'parts.json').write_text(json.dumps(meta, indent=1))
Image.open(dst / 'calm.webp').save(ROOT / f'web/assets/img/sym_{name}.webp', quality=92, method=6)
