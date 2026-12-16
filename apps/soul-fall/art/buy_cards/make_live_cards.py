"""Live buy cards: the card's painting drifts slowly behind its frame in the bonus panel.

For each card this writes, next to the card in src/assets/buycards:
  <mode>_frame.webp    the card with its picture window cut out (soft edge, transparent)
  <mode>_picture.webp  the painting on its own (art/fx/source/picture_*.jpg, Jessica's layers)
and prints the window / placement fractions hudInfo.ts passes as posterLive.

WINDOW is the frame's inner opening below the title banner and above the caption banner; AT is where
the painting lines up with the card (found by matching the two), widened about its centre just enough
to cover the window, so the frame never shows a gap while the painting drifts.
Run from apps/soul-fall: python art/buy_cards/make_live_cards.py
"""
from PIL import Image, ImageDraw, ImageFilter

CARDS = {
    # mode: (picture source, window [l, t, r, b], aligned placement [left, top, width], top fade)
    # mode: (..., top fade): Soul Fall's title tip dips into the painting, so its window starts below
    # the tip and fades in, instead of a hard line
    'soul_fall_spin': ('picture_soul_fall', (0.13, 0.195, 0.87, 0.865), (0.1190, 0.1865, 0.7333), 0.06),
    'scales_spin': ('picture_scales', (0.09, 0.18, 0.93, 0.865), (0.0429, 0.0795, 0.8952), 0),
}
OUT = 'src/assets/buycards'
MARGIN = 0.01  # the painting reaches this far past each window edge

for mode, (pic, (x0, y0, x1, y1), (px, py, pw), fade) in CARDS.items():
    card = Image.open(f'{OUT}/{mode}.webp').convert('RGBA')
    w, h = card.size
    p = Image.open(f'art/fx/source/{pic}.jpg').convert('RGB')
    ph_frac = pw * p.height / p.width * w / h  # painting height as a fraction of the card's height
    # widen about the aligned centre until the painting covers the window with MARGIN to spare
    cx, cy = px + pw / 2, py + ph_frac / 2
    k = max(1.0,
            (cx - (x0 - MARGIN)) / (pw / 2), ((x1 + MARGIN) - cx) / (pw / 2),
            (cy - (y0 - MARGIN)) / (ph_frac / 2), ((y1 + MARGIN) - cy) / (ph_frac / 2))
    pw2 = pw * k
    px2, py2 = cx - pw2 / 2, cy - ph_frac * k / 2

    hole = Image.new('L', (w, h), 0)
    ImageDraw.Draw(hole).rounded_rectangle((x0 * w, y0 * h, x1 * w, y1 * h), radius=int(0.05 * w), fill=255)
    hole = hole.filter(ImageFilter.GaussianBlur(3))
    if fade:  # blend the top edge into the card's own painting under the title over `fade` of the card
        ramp = Image.linear_gradient('L').resize((w, round(fade * h)))
        top = Image.new('L', (w, h), 255)
        top.paste(Image.new('L', (w, round(y0 * h)), 0), (0, 0))
        top.paste(ramp, (0, round(y0 * h)))
        hole = Image.composite(hole, Image.new('L', (w, h), 0), top)
    a = card.getchannel('A')
    card.putalpha(Image.composite(Image.new('L', (w, h), 0), a, hole))  # clear inside the window
    card.save(f'{OUT}/{mode}_frame.webp', quality=90, alpha_quality=100, method=6)

    pw_px = round(pw2 * w * 1.25)  # a little over the card's own resolution, for the zoom
    p = p.resize((pw_px, round(p.height * pw_px / p.width)), Image.LANCZOS)
    p.save(f'{OUT}/{mode}_picture.webp', quality=88, method=6)
    print(f"{mode}: window: [{x0}, {y0}, {x1}, {y1}], at: [{px2:.4f}, {py2:.4f}, {pw2:.4f}]  (widened x{k:.3f})")
