"""Wild symbols W2/W3/W5/W10/W500: the WILD plaque with its multiplier drawn on, centred under WILD.
W10 comes from the bought Soul Fall and Scales; W500 only from a moment spin's max win (math revision 7c).

The plaque without a number is art/symbols/_source/wild_plaque.png. If it is missing it is rebuilt once from
the old painted W2.png: the old number is erased and filled from the plaque's mirror image (the plaque is
symmetric about x = CENTRE_X).

Run from apps/soul-fall:  python art/symbols/build_wild_mult.py
Then:                     node ../../soul/cli.mjs art soul-fall --install   (from the repo root: soul/cli.mjs)
Tune SIZE (cap height in px of the 512 px symbol), CENTRE_X / CENTRE_Y below.
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
PLAQUE = os.path.join(HERE, "_source", "wild_plaque.png")
FONT = "C:/Windows/Fonts/BOOKOSB.TTF"  # Bookman Old Style Bold
CENTRE_X = 297.5  # the plaque's centre line (its bottom point)
CENTRE_Y = 326    # middle of the number, on the plaque's lower edge
SIZE = 70         # digit height in px (the old painted one was about 85)
OUTLINE = 5
SHIFT = (-41, 55)  # the painting sat right of and above centre in its picture (commit 0ab67f9)


def make_plaque():
    im = np.array(Image.open(os.path.join(HERE, "W2.png")).convert("RGBA")).astype(np.float32)
    h, w = im.shape[:2]
    box = np.zeros((h, w), bool)
    box[262:390, 170:345] = True
    letters = np.zeros((h, w), bool)
    letters[268:390, 170:345] = True  # below the WILD letters
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    fill = (r > 195) & (g > 140) & (b < 175) & (r - b > 55) & letters
    # the number, its outline and its shadow: grow the cream fill by R px (round)
    R = 26
    yy, xx = np.mgrid[-R:R + 1, -R:R + 1]
    disk = (xx * xx + yy * yy) <= R * R
    mask = np.zeros((h, w), bool)
    for y, x in zip(*np.where(fill)):
        y0, x0 = y - R, x - R
        ys, xs_ = slice(max(0, y0), min(h, y0 + 2 * R + 1)), slice(max(0, x0), min(w, x0 + 2 * R + 1))
        mask[ys, xs_] |= disk[ys.start - y0:ys.stop - y0, xs_.start - x0:xs_.stop - x0]
    mask &= box
    out = im.copy()
    xs = np.arange(w)
    mx = np.clip(np.round(2 * CENTRE_X - xs).astype(int), 0, w - 1)
    take = mask & ~mask[:, mx]
    out[take] = im[:, mx][take]
    # where the number covered both halves (the centre), blend across each row from its two sides;
    # the plaque is symmetric, so both sides of a row show the same part of the frame
    left = mask & mask[:, mx]
    for y in np.where(left.any(1))[0]:
        row = left[y]
        x = 0
        while x < w:
            if not row[x]:
                x += 1
                continue
            x1 = x
            while x1 < w and row[x1]:
                x1 += 1
            a_, b_ = max(0, x - 1), min(w - 1, x1)
            t = (np.arange(x, x1) - a_) / max(1, b_ - a_)
            out[y, x:x1] = out[y, a_] * (1 - t)[:, None] + out[y, b_] * t[:, None]
            x = x1
    os.makedirs(os.path.dirname(PLAQUE), exist_ok=True)
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(PLAQUE)


def number(text, size=SIZE):
    font = ImageFont.truetype(FONT, 10)
    # scale the font so the digit's height is SIZE
    l, t, r, b = font.getbbox(text[-1])
    font = ImageFont.truetype(FONT, round(10 * size / (b - t)))
    pad = 40
    l, t, r, b = font.getbbox(text, stroke_width=OUTLINE)
    W, H = r - l + 2 * pad, b - t + 2 * pad
    org = (pad - l, pad - t)
    shape = Image.new("L", (W, H)); ImageDraw.Draw(shape).text(org, text, font=font, fill=255)
    outline = Image.new("L", (W, H)); ImageDraw.Draw(outline).text(org, text, font=font, fill=255, stroke_width=OUTLINE, stroke_fill=255)
    # glyph box (for the gradient and centring)
    gl, gt, gr, gb = shape.getbbox()
    grad = np.zeros((H, W, 3), np.float32)
    top, bot = np.array([255, 240, 170]), np.array([236, 168, 58])
    tt = np.clip((np.arange(H) - gt) / max(1, gb - gt), 0, 1)[:, None, None]
    grad[:] = top * (1 - tt) + bot * tt
    layer = Image.new("RGBA", (W, H))
    glow = outline.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(6))
    layer.paste(Image.new("RGBA", (W, H), (10, 4, 2, 255)), (0, 0), glow.point(lambda v: v * 0.85))
    layer.alpha_composite(Image.merge("RGBA", (*Image.new("RGB", (W, H), (74, 36, 12)).split(), outline)))
    face = Image.fromarray(grad.astype(np.uint8)).convert("RGBA"); face.putalpha(shape)
    layer.alpha_composite(face)
    ol, ot, orr, ob = outline.getbbox()
    return layer, ((ol + orr) / 2, (gt + gb) / 2)


def main():
    if not os.path.exists(PLAQUE):
        make_plaque()
    plaque = Image.open(PLAQUE).convert("RGBA")
    # longer numbers are drawn smaller so they stay inside the plaque
    for m, size in ((2, SIZE), (3, SIZE), (5, SIZE), (10, SIZE * 0.86), (500, SIZE * 0.66)):
        layer, (cx, cy) = number(f"\u00d7{m}", size)
        out = plaque.copy()
        out.alpha_composite(layer, (round(CENTRE_X - cx), round(CENTRE_Y - cy)))
        centred = Image.new("RGBA", out.size)
        centred.alpha_composite(out, SHIFT) if min(SHIFT) >= 0 else centred.paste(out, SHIFT, out)
        centred.save(os.path.join(HERE, f"W{m}.png"))
        print(f"W{m}.png")


if __name__ == "__main__":
    main()
