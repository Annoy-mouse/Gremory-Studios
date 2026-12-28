"""Cut the Dec 28 comic-ink symbol sheets (art/source/set2/<SYM>.jpg, flat magenta) into the pieces the win rigs use.
python3 art/tools/key_set2.py [SYM ...]  ->  web/assets/img/parts/<SYM>/*.webp, web/assets/img/sym_<SYM>.webp, web/js/parts_meta.js
Pieces are found automatically (sheet_islands.py, reading order) and named here by their index; an index list merges
pieces (a crumb and its speck). 'calm' and 'open' are placed in a full 512 cell at one shared scale; every other piece
is saved at that same scale on its own, and its width as a share of the cell goes to parts_meta.js for the rig."""
import sys, json, numpy as np
from PIL import Image
from scipy import ndimage as nd
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from sheet_islands import islands
ROOT = Path(__file__).resolve().parents[2]
OUT = 512
FILL = 0.9           # the larger of calm/open fills this share of the cell
C = {   # name: island index (or list), per sheet; align: how calm and open share the cell
  'L1': dict(pieces=dict(calm=0, open=1, lid=2, bean1=3, bean2=4, bean3=5, bean4=6, bean5=7, ooze1=8, ooze2=9)),
  'L2': dict(pieces=dict(calm=0, open=1, strip=2, chip1=3, chip2=4, chip3=5, chip4=6, chip5=7, crumb1=[8, 9], crumb2=10, crumb3=[11, 12], crumb4=13)),
  'L3': dict(pieces=dict(calm=0, open=1, spark1=4, spark2=5, spark3=6, spark4=7)),
  'L4': dict(pieces=dict(calm=0, open=1)),
  'H1': dict(pieces=dict(calm=0, open=1, cap=2, splash1=[3, 4, 5], splash2=[6, 7, 9], splash3=8, drop1=10, drop2=11, drop3=12)),
  'H2': dict(align='center', pieces=dict(calm=0, open=1, ooze=2, spark1=3, spark2=4, spark3=5, splinter1=6, splinter2=7)),
  'H3': dict(align='center', pieces=dict(calm=0, open=1, beam=4, dust1=5, dust2=6, dust3=7)),
  'H4': dict(pieces=dict(calm=0, open=1, cloud1=3, cloud2=4, cloud3=5, drop1=6, drop2=7, drop3=8)),
  'W':  dict(align='top', pieces=dict(calm=0, open=1, drip1=2, drip2=3, drip3=4, drip4=[5, 6], chip1=7, chip2=8, chip3=9, spark1=10, spark2=11)),
  'F':  dict(pieces=dict(calm=0, open=1, petal1=2, petal2=3, pollen1=9, pollen2=10, pollen3=11)),
  'S':  dict(pieces=dict(calm=1, open=0, wave1=5, wave2=6, wave3=7)),
  'Z':  dict(align='center', pieces=dict(calm=0, open=1, zbee=4, wing1=3, wing2=5, wing3=6)),
}
def key(path):
    im = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    R, G, B = im[..., 0], im[..., 1], im[..., 2]
    a = np.clip(1 - ((np.minimum(R, B) - G) / 255 - 0.25) / 0.55, 0, 1)
    k = (1 - a)[..., None]
    rgb = np.where(a[..., None] > 0.02, (im - k * np.array([255, 0, 255], np.float32)) / np.maximum(a[..., None], 0.02), 0).clip(0, 255)
    edge = (a > 0.02) & (a < 0.98)
    rgb[edge, 0] = np.minimum(rgb[edge, 0], rgb[edge, 1] + 40); rgb[edge, 2] = np.minimum(rgb[edge, 2], rgb[edge, 1] + 40)
    return rgb, a
def cut(rgb, a, lab, boxes, idx):
    idx = idx if isinstance(idx, list) else [idx]
    x0 = min(boxes[i][0] for i in idx) - 8; y0 = min(boxes[i][1] for i in idx) - 8
    x1 = max(boxes[i][2] for i in idx) + 8; y1 = max(boxes[i][3] for i in idx) + 8
    sub = lab[y0:y1, x0:x1]
    ids = set()
    for i in idx:   # every ink island whose centre falls in one of the chosen boxes
        bx = boxes[i]; s = lab[bx[1]:bx[3], bx[0]:bx[2]]
        v, c = np.unique(s, return_counts=True); ids |= {int(u) for u, n in zip(v, c) if u and n > 30}
    keep = nd.binary_dilation(np.isin(sub, list(ids)), iterations=3)
    return Image.fromarray(np.dstack([rgb[y0:y1, x0:x1], a[y0:y1, x0:x1] * keep * 255]).astype(np.uint8), 'RGBA')
def main():
    meta_path = ROOT / 'web/js/parts_meta.js'
    meta = {}
    if meta_path.exists():
        meta = json.loads(meta_path.read_text().split('=', 1)[1].rstrip().rstrip(';'))
    for name in (sys.argv[1:] or list(C)):
        cfg = C[name]; src = ROOT / f'art/source/set2/{name}.jpg'
        rgb, a = key(src); boxes = islands(str(src)); lab, _ = nd.label(a > 0.3)
        pcs = {pn: cut(rgb, a, lab, boxes, i) for pn, i in cfg['pieces'].items()}
        big = max(max(pcs['calm'].size), max(pcs['open'].size))
        scale = OUT * FILL / big
        dst = ROOT / 'web/assets/img/parts' / name; dst.mkdir(parents=True, exist_ok=True)
        for f in dst.glob('*.webp'): f.unlink()
        meta[name] = {}
        for pn, p in pcs.items():
            w, h = max(1, round(p.width * scale)), max(1, round(p.height * scale))
            p = p.resize((w, h), Image.LANCZOS)
            if pn in ('calm', 'open'):
                cell = Image.new('RGBA', (OUT, OUT)); al = cfg.get('align', 'bottom')
                py = {'bottom': OUT - round(OUT * (1 - FILL) / 2) - h, 'top': round(OUT * (1 - FILL) / 2), 'center': (OUT - h) // 2}[al]
                cell.alpha_composite(p, ((OUT - w) // 2, py)); p = cell
            else:
                meta[name][pn] = round(w / OUT, 3)
            p.save(dst / f'{pn}.webp', quality=90, method=6)
        Image.open(dst / 'calm.webp').save(ROOT / f'web/assets/img/sym_{name}.webp', quality=92, method=6)
        print(name, 'pieces', len(pcs), {k: v for k, v in meta[name].items()})
    meta_path.write_text('// GENERATED by art/tools/key_set2.py: each loose piece\'s width as a share of the symbol cell\nexport const PARTS_W = ' + json.dumps(meta) + ';\n')

if __name__ == '__main__':
    main()
