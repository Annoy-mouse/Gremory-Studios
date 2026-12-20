"""The moment-spin and Enhancer cards (Jessica, Dec 16 2026), in the same winged card frame as the other
bonus cards (art/buy_cards/frame_card.png), with the title and line in the game's fonts.

Each card is "live": its painting (art/fx/source/picture_<name>.jpg, Jessica's) drifts behind the frame
in the bonus panel. For each card this writes, in src/assets/buycards:
  <mode>.webp          the whole card (the still card, and the grid / Soul's Choice faces)
  <mode>_frame.webp    the frame, with the title and line, its window left see-through
  <mode>_picture.webp  the painting on its own
and prints the window / placement fractions hudInfo.ts passes as posterLive.

    python art/buy_cards/make_moment_cards.py                 (from apps/soul-fall; every card)
    python art/buy_cards/make_moment_cards.py the_descent     (only the cards named)
"""
import os, sys
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_buy_cards as M   # the frame, its window and the title fonts (only the defs run on import)

CARDS = {
    # mode: (painting, title, line)
    'enhancer': ('picture_enhancer', 'ENHANCER', 'FEATURES MORE OFTEN'),
    'soul_fall_spin': ('picture_soul_fall', 'SOUL  FALL', 'TWO SOULS FALL'),
    'rift_spin': ('picture_rift', 'THE  RIFT', 'THE EARTH ROW TEARS OPEN'),
    'scales_spin': ('picture_scales', 'THE  SCALES', 'JUDGEMENT ALWAYS FALLS'),
    'max_or_nothing': ('picture_max_or_nothing', 'MAX  OR  NOTHING', 'HEAVEN OR HELL'),
    # revision 8 (Jessica, Dec 20 2026): Max or Nothing becomes The Descent, four gates down through Heaven
    'the_descent': ('picture_the_descent', 'THE  DESCENT', 'FOUR GATES · 100,000×'),
}
OUT = M.A('src/assets/buycards')
FW, FH = M.FRAME.size
SIZE = (838, 1306)   # twice the older cards: sharp on phones
COVER = 1.10         # the painting is this much bigger than the window, so the drift never shows an edge


def painting(name):
    """The painting cut to the window's shape, COVER times its size, centred."""
    p = Image.open(M.A('art/fx/source', name + '.jpg')).convert('RGBA')
    tw, th = round(M.WW * COVER), round(M.WH * COVER)
    s = max(tw / p.width, th / p.height)
    p = p.resize((round(p.width * s), round(p.height * s)), Image.LANCZOS)
    x0, y0 = (p.width - tw) // 2, (p.height - th) // 2
    return p.crop((x0, y0, x0 + tw, y0 + th))


def overlay(title, line):
    """The shading and the words, on a see-through window, the same as make_buy_cards draws them."""
    im = Image.new('RGBA', (M.WW, M.WH), (0, 0, 0, 0))
    shade = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(shade)
    d.rectangle((0, 0, M.WW, 380), fill=(8, 5, 10, 150)); d.rectangle((0, M.WH - 380, M.WW, M.WH), fill=(8, 5, 10, 175))
    im.alpha_composite(shade.filter(ImageFilter.GaussianBlur(70)))
    M.text(im, 230, title, M.TITLE, (255, 222, 140, 255), 5)
    M.text(im, M.WH - 250, line, M.LINE, (245, 232, 205, 255), 3)
    return im


def save(im, path, q=90):
    im.resize(SIZE, Image.LANCZOS).save(path, quality=q, alpha_quality=100, method=6)


ONLY = set(sys.argv[1:])
unknown = ONLY - set(CARDS)
if unknown:
    sys.exit(f"no such card: {', '.join(sorted(unknown))} (cards: {', '.join(CARDS)})")
for mode, (pic, title, line) in CARDS.items():
    if ONLY and mode not in ONLY:
        continue
    p = painting(pic); words = overlay(title, line)
    ox, oy = (p.width - M.WW) // 2, (p.height - M.WH) // 2
    # the still card
    c = Image.new('RGBA', (FW, FH), (0, 0, 0, 0))
    inner = p.crop((ox, oy, ox + M.WW, oy + M.WH)); inner.alpha_composite(words)
    c.paste(inner, (M.WX0, M.WY0)); c.alpha_composite(M.FRAME)
    save(c, f'{OUT}/{mode}.webp')
    # the frame layer: the frame and the words, the window see-through
    f = Image.new('RGBA', (FW, FH), (0, 0, 0, 0)); f.paste(words, (M.WX0, M.WY0)); f.alpha_composite(M.FRAME)
    save(f, f'{OUT}/{mode}_frame.webp')
    # the painting layer
    pw_px = round(p.width * SIZE[0] / FW * 1.25)
    p.convert('RGB').resize((pw_px, round(p.height * pw_px / p.width)), Image.LANCZOS).save(
        f'{OUT}/{mode}_picture.webp', quality=88, method=6)
    win = [M.WX0 / FW, M.WY0 / FH, M.WX1 / FW, M.WY1 / FH]
    at = [(M.WX0 - ox) / FW, (M.WY0 - oy) / FH, p.width / FW]
    print(f"{mode}: live('{mode}', [{', '.join(f'{v:.4f}' for v in win)}], [{', '.join(f'{v:.4f}' for v in at)}])")
