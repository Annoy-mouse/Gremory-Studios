"""Santa Paws win shower pieces: the studio's festive confetti (art/winsign/confetti/original/*.png, kept out of git)
packed into one atlas for WinShower.svelte.

    python art/winsign/build_confetti.py      -> src/assets/winsign/confetti.webp + confetti.json (frames)

Each piece is cropped to its visible artwork (alpha > 20, so no faint haze is kept), scaled DOWN to fit a 192 px cell
with its proportions intact, and centred. Frame names are the file names without their number (gold_star, gift, ...).
"""
import glob
import json
import os

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'confetti', 'original')
OUT = os.path.join(HERE, '..', '..', 'src', 'assets', 'winsign')
CELL, PAD, COLS = 192, 6, 4

files = sorted(glob.glob(os.path.join(SRC, '*.png')))
rows = (len(files) + COLS - 1) // COLS
sheet = Image.new('RGBA', (COLS * CELL, rows * CELL), (0, 0, 0, 0))
frames = {}
for i, f in enumerate(files):
    name = os.path.splitext(os.path.basename(f))[0].split('_', 1)[1]
    im = Image.open(f).convert('RGBA')
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox())
    k = min(1.0, (CELL - PAD * 2) / max(im.size))
    im = im.convert('RGBa').resize((max(1, round(im.size[0] * k)), max(1, round(im.size[1] * k))), Image.LANCZOS).convert('RGBA')
    x, y = (i % COLS) * CELL, (i // COLS) * CELL
    sheet.alpha_composite(im, (x + (CELL - im.size[0]) // 2, y + (CELL - im.size[1]) // 2))
    frames[name] = [x, y, CELL, CELL]
os.makedirs(OUT, exist_ok=True)
sheet.save(os.path.join(OUT, 'confetti.webp'), 'WEBP', quality=94, method=6, alpha_quality=100)
json.dump(frames, open(os.path.join(OUT, 'confetti.json'), 'w'), indent=1)
print(len(frames), 'pieces:', ', '.join(frames), os.path.getsize(os.path.join(OUT, 'confetti.webp')) // 1024, 'KB')
