"""Cut the Dec 28 comic-ink mascot sheet (art/source/set2/mascot.jpg) into puppet parts at one shared scale.
python3 art/tools/key_mascot2.py  ->  web/assets/img/zb/pup/*.webp  (the puppet in fx.js zbPuppet)
Pieces come from sheet_islands.py in reading order; the sizes are kept in proportion to each other (SCALE)."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from sheet_islands import islands
from key_set2 import key, cut
ROOT = Path(__file__).resolve().parents[2]
SCALE = 0.75     # sheet pixels -> saved pixels (the puppet is drawn at most ~260 px tall on the stage)
PIECES = dict(front=0, head=4, jaw=5, body=6, tail=7, wingL=8, wingR=9, leg1=10, leg2=11, leg3=12,
              faceCalm=13, faceSnarl=14, faceScared=15)
src = ROOT / 'art/source/set2/mascot.jpg'
rgb, a = key(src); boxes = islands(str(src)); lab, _ = nd.label(a > 0.3)
dst = ROOT / 'web/assets/img/zb/pup'; dst.mkdir(parents=True, exist_ok=True)
for pn, i in PIECES.items():
    p = cut(rgb, a, lab, boxes, i)
    p = p.resize((round(p.width * SCALE), round(p.height * SCALE)), Image.LANCZOS)
    p.save(dst / f'{pn}.webp', quality=90, method=6)
    print(pn, p.size, boxes[i])
# the body piece is drawn with sockets for the head, a wing and the tail: paint the side and tail sockets out
# (the head covers the top one) so the assembled bee shows no holes
import cv2
b = np.asarray(Image.open(dst / 'body.webp').convert('RGBA')).copy()
mask = np.zeros(b.shape[:2], np.uint8)
for (x0, y0, x1, y1) in [(129, 56, 146, 93), (155, 215, 180, 250)]:
    cv2.ellipse(mask, ((x0 + x1) // 2, (y0 + y1) // 2), ((x1 - x0) // 2 + 7, (y1 - y0) // 2 + 7), 0, 0, 360, 255, -1)
bgr = cv2.inpaint(np.ascontiguousarray(b[..., :3][..., ::-1]), mask, 9, cv2.INPAINT_TELEA)
b[..., :3] = bgr[..., ::-1]
Image.fromarray(b, 'RGBA').save(dst / 'body.webp', quality=90, method=6)
print('body sockets painted out')
