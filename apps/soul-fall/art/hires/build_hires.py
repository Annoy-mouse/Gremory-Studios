"""Sharper replacements for art that was drawn larger than it was painted (animation audit, Dec 16 2026).

Each source in art/hires/source/ is Jessica's repaint of an existing picture at about four times the size,
on flat green (or, for pure light, on black). This script cuts it out and fits it onto the OLD picture's
framing: the new content is scaled onto the old content's bounding box, on a canvas the old picture's shape,
so every anchor and size in the code that draws it (fractions of the picture) stays right. The canvas is as
large as the new painting allows (no upscaling), at most 2048 px on its long side. Saved as WebP.

Run from apps/soul-fall:  python art/hires/build_hires.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

APP = Path(__file__).resolve().parents[2]
SRC = APP / 'art/hires/source'
QUALITY = 90
MAX_SIDE = 2048

# source name -> (the old picture it replaces, where the new one goes, keyed on 'green' or 'black')
JOBS = {
    'plaque_win': ('src/assets/wins/plaque_win.png', 'src/assets/wins/plaque_win.webp', 'green'),
    'plaque_big_win': ('src/assets/wins/plaque_big_win.png', 'src/assets/wins/plaque_big_win.webp', 'green'),
    'plaque_mega_win': ('src/assets/wins/plaque_mega_win.png', 'src/assets/wins/plaque_mega_win.webp', 'green'),
    'plaque_epic_win': ('src/assets/wins/plaque_epic_win.png', 'src/assets/wins/plaque_epic_win.webp', 'green'),
    'scale_pan_gold': ('src/assets/scale/scale_pan_gold.png', 'src/assets/scale/scale_pan_gold.webp', 'green'),
    'scale_pan_iron': ('src/assets/scale/scale_pan_iron.png', 'src/assets/scale/scale_pan_iron.webp', 'green'),
    'scale_pillar': ('src/assets/scale/scale_pillar.png', 'src/assets/scale/scale_pillar.webp', 'green'),
    'scale_cap': ('src/assets/scale/scale_cap.png', 'src/assets/scale/scale_cap.webp', 'green'),
    'scale_beamL': ('src/assets/scale/scale_beamL.png', 'src/assets/scale/scale_beamL.webp', 'green'),
    'scale_beamR': ('src/assets/scale/scale_beamR.png', 'src/assets/scale/scale_beamR.webp', 'green'),
    'burst_mercy': ('src/assets/scale/burst_mercy.png', 'src/assets/scale/burst_mercy.webp', 'black'),
    'burst_damnation': ('src/assets/scale/burst_damnation.png', 'src/assets/scale/burst_damnation.webp', 'green'),
}


def key_green(im: Image.Image) -> Image.Image:
    """Flat green -> transparent. In see-through pixels (soft glows, edges) the green background is
    subtracted out of the colour (un-mixed), so glows keep their own colour instead of a green tint."""
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    h, w = a.shape[:2]
    corners = np.concatenate([a[:16, :16].reshape(-1, 3), a[:16, -16:].reshape(-1, 3), a[-16:, :16].reshape(-1, 3), a[-16:, -16:].reshape(-1, 3)])
    bg = np.median(corners, axis=0)                  # the green as it came out of the generator
    bg_lead = bg[1] - max(bg[0], bg[2])
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    lead = g - np.maximum(r, b)                      # how much greener than it is anything else
    alpha = 1 - np.clip((lead - 0.12 * bg_lead) / (0.62 * bg_lead), 0, 1)
    # un-mix: pixel = alpha * colour + (1 - alpha) * bg
    al = np.maximum(alpha, 1e-3)[..., None]
    fg = (a - (1 - alpha[..., None]) * bg) / al
    fg = np.where(alpha[..., None] > 0.999, a, fg)
    # whatever green still leads is spill: pull it down to the other channels
    fr, fgc, fb = fg[..., 0], fg[..., 1], fg[..., 2]
    fgc = np.minimum(fgc, np.maximum(fr, fb) + 6)
    # none of these designs has any green in it: where green is still the strongest channel (a flame the
    # generator tinted green), warm it so it reads as the orange-gold around it
    greenest = (fgc > fr) & (fgc >= fb)
    fgc = np.where(greenest, fr * 0.88, fgc)
    out = np.dstack([fr, fgc, fb, alpha * 255]).clip(0, 255).astype(np.uint8)
    img = Image.fromarray(out, 'RGBA')
    # a 1 px choke takes off the last ring of key noise on hard edges
    ch = img.getchannel('A').filter(ImageFilter.MinFilter(3))
    img.putalpha(Image.fromarray(np.minimum(np.asarray(ch), np.asarray(img.getchannel('A')))))
    return img


def key_black(im: Image.Image) -> Image.Image:
    """Light on black -> its brightness becomes its alpha, the colour un-premultiplied."""
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    alpha = a.max(axis=2)
    alpha = np.clip((alpha - 10) / (255 - 10), 0, 1)
    rgb = np.where(alpha[..., None] > 0, a / np.maximum(alpha[..., None] * 255, 1) * 255, 0)
    return Image.fromarray(np.dstack([rgb.clip(0, 255), alpha * 255]).astype(np.uint8), 'RGBA')


def bbox(im: Image.Image) -> tuple[int, int, int, int]:
    return im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()


def fit_onto_old(new: Image.Image, old: Image.Image) -> Image.Image:
    nb, ob = bbox(new), bbox(old)
    nw, nh = nb[2] - nb[0], nb[3] - nb[1]
    ow, oh = ob[2] - ob[0], ob[3] - ob[1]
    f = min(nw / ow, nh / oh)                         # as sharp as the new painting allows
    f = min(f, MAX_SIDE / max(old.size))
    canvas = Image.new('RGBA', (round(old.width * f), round(old.height * f)))
    box = (round(ob[0] * f), round(ob[1] * f), round(ob[2] * f), round(ob[3] * f))
    part = new.crop(nb).resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS)
    canvas.alpha_composite(part, (box[0], box[1]))
    stretch = (nw / nh) / (ow / oh)
    print(f'  {old.size} -> {canvas.size}  (x{f:.2f}; shape {stretch:.3f} of the old)')
    return canvas


def main():
    for name, (old_path, out_path, bg) in JOBS.items():
        print(name)
        new = Image.open(SRC / f'{name}.jpg')
        new = key_green(new) if bg == 'green' else key_black(new)
        old_file = APP / old_path
        if not old_file.exists():  # replaced: read the old picture's framing from git
            import io, subprocess
            rel = old_file.relative_to(APP.parents[1]).as_posix()
            old_file = io.BytesIO(subprocess.run(['git', 'show', f'0e9d63f:{rel}'], capture_output=True, check=True, cwd=APP).stdout)
        old = Image.open(old_file).convert('RGBA')
        fit_onto_old(new, old).save(APP / out_path, quality=QUALITY, alpha_quality=100, method=6)
    # the Angel's light burst: drawn square at a set size, so it only needs cutting out (its edges are
    # faded by build_angel_jointed.py, which reads src/assets/angel/burst.webp)
    burst = key_black(Image.open(SRC / 'angel_burst.jpg')).resize((1536, 1536), Image.LANCZOS)
    burst.save(APP / 'src/assets/angel/burst.webp', quality=QUALITY, alpha_quality=100, method=6)
    print('angel_burst -> src/assets/angel/burst.webp (1536 x 1536)')


if __name__ == '__main__':
    main()
