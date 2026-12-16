"""
Every card face (Jessica, Dec 9 2026): the bonus cards and the Soul's Choice faces, in her slim
WILD-style card frame (art/buy_cards/frame_card.png: gold wings and blue gem on top, iron and lava
below; no "buy" anywhere, for stake.us). Each picture is cut from the game's own scenes so the cards
look like the game: the scene, the Scatters that start the feature, its title and one short line.

    python art/buy_cards/make_buy_cards.py        (from apps/soul-fall)
"""
import os, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__)); APP = os.path.dirname(os.path.dirname(HERE))
def A(*p): return os.path.join(APP, *p)
def ttf(name):
    out = os.path.join(tempfile.gettempdir(), name + '.ttf')
    if not os.path.exists(out):
        f = TTFont(A('src/assets/fonts', name + '.woff2')); f.flavor = None; f.save(out)
    return out
TITLE = ImageFont.truetype(ttf('CinzelDecorative-Bold'), 150)
LINE = ImageFont.truetype(ttf('Cinzel'), 88)
SCAT = Image.open(A('src/assets/symbols/S.png')).convert('RGBA')
FRAME = Image.open(A('art/buy_cards/frame_card.png')).convert('RGBA')

# the frame's window (the hole in the middle)
_al = np.asarray(FRAME)[..., 3] < 40; _h, _w = _al.shape
_lab, _ = ndimage.label(_al); _win = _lab == _lab[_h // 2, _w // 2]
_ys, _xs = np.nonzero(_win); WX0, WY0, WX1, WY1 = _xs.min() - 14, _ys.min() - 14, _xs.max() + 15, _ys.max() + 15
WW, WH = WX1 - WX0, WY1 - WY0

# name -> (scene, centre x of the cut (share of the scene's width) or an exact crop box, scatters, title, line)
FACES = {
    'soul_link': ('art/loading/key_art.png', 0.21, 3, 'SOUL  LINK', '3 SCATTERS · 5 SPINS'),
    'soul_tied': ('art/loading/key_art.png', 0.49, 4, 'SOUL  TIED', '4 SCATTERS · 7 SPINS'),
    'pearly_gates': ('src/assets/art/zone_heaven_wide.jpg', 0.5, 5, 'PEARLY  GATES', '5 SCATTERS · 8 SPINS'),
    'river_styx': ('src/assets/zones/zone_hell.jpg', 0.5, 5, 'RIVER  STYX', '5 SCATTERS · 7 SPINS'),
    'six_to_heaven': ('art/lobby/lobby_tile_no_logo.jpg', 0.5, 6, 'SIX  TO  HEAVEN', '6 SCATTERS · 9 SPINS'),
    'eternal': ('src/assets/zones/zone_heaven.jpg', 0.5, 0, 'ETERNAL', '10 SPINS · EVERY CELL OPEN'),
    'souls_choice': ('art/lobby/lobby_tile_soul_logo.jpg', (540, 0, 1509, 1500), 0, "SOUL'S  CHOICE", 'ONE CARD DECIDES'),
}
BUY = {'soul_link': 'soul_collect_3', 'soul_tied': 'soul_collect_4',
       'eternal': 'eternal_soul_collect', 'souls_choice': 'souls_choice'}
CHOICE = ('soul_link', 'soul_tied', 'pearly_gates', 'river_styx', 'six_to_heaven')

def text(im, y, s, font, fill, stroke, fit=0.86):
    d = ImageDraw.Draw(im); w = d.textlength(s, font=font)
    while w > im.size[0] * fit:
        font = ImageFont.truetype(font.path, int(font.size * 0.93)); w = d.textlength(s, font=font)
    x = (im.size[0] - w) / 2
    sh = Image.new('RGBA', im.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).text((x, y), s, font=font, fill=(0, 0, 0, 230), stroke_width=stroke + 10, stroke_fill=(0, 0, 0, 230))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(9)))
    d.text((x, y), s, font=font, fill=fill, stroke_width=stroke, stroke_fill=(70, 35, 10, 255))

def picture(name):
    scene, cx, n, title, line = FACES[name]
    src = Image.open(A(scene)).convert('RGBA'); sw, sh = src.size
    if isinstance(cx, tuple):                          # an exact cut (e.g. above a logo)
        bx0, by0, bx1, by1 = cx; cw = bx1 - bx0; ch = round(cw * WH / WW)
        if ch > by1 - by0: ch = by1 - by0; cw = round(ch * WW / WH)
        x0 = bx0 + ((bx1 - bx0) - cw) // 2; y0 = by0
    else:
        cw = min(sw, round(sh * WW / WH)); ch = round(cw * WH / WW)
        x0 = int(np.clip(cx * sw - cw / 2, 0, sw - cw)); y0 = (sh - ch) // 2
    im = src.crop((x0, y0, x0 + cw, y0 + ch)).resize((WW, WH), Image.LANCZOS)
    shade = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(shade)
    d.rectangle((0, 0, WW, 380), fill=(8, 5, 10, 150)); d.rectangle((0, WH - 380, WW, WH), fill=(8, 5, 10, 175))
    im.alpha_composite(shade.filter(ImageFilter.GaussianBlur(70)))
    if n:
        size = {3: 260, 4: 230, 5: 190, 6: 160}[n]; gap = size * 0.95; xs = WW / 2 - gap * (n - 1) / 2
        for i in range(n):
            s = SCAT.resize((size, size), Image.LANCZOS)
            im.alpha_composite(s, (round(xs + i * gap - size / 2), round(WH * 0.64 - size / 2)))
    text(im, 230, title, TITLE, (255, 222, 140, 255), 5)
    text(im, WH - 250, line, LINE, (245, 232, 205, 255), 3)
    return im

def card(name):
    c = Image.new('RGBA', FRAME.size, (0, 0, 0, 0))
    c.paste(picture(name), (WX0, WY0)); c.alpha_composite(FRAME); return c

def build():
    for name, file in BUY.items():
        im = card(name); im.thumbnail((419, 654), Image.LANCZOS); im.save(A(f'src/assets/buycards/{file}.webp'), quality=90, alpha_quality=100, method=6)
    for name in CHOICE:
        im = card(name); im.thumbnail((640, 998), Image.LANCZOS); im.save(A(f'src/assets/soulchoice/front_{name}.png'), optimize=True)
    print('cards built')

# The back (Soul's Choice): Jessica's plain navy card (art/buy_cards/card_back_source.jpg) with its gold
# lines left out, a soft edge vignette and the Scatter in the centre, in the same frame as the fronts.
def back():
    src = np.asarray(Image.open(A('art/buy_cards/card_back_source.jpg')).convert('RGB')).astype(float)
    h, w, _ = src.shape
    mid = src[h // 2 - 40:h // 2 + 40, w // 2 - 40:w // 2 + 40].reshape(-1, 3).mean(0)
    edge = src[h // 2 - 40:h // 2 + 40, 20:60].reshape(-1, 3).mean(0)
    y = np.linspace(-1, 1, WH)[:, None]; x = np.linspace(-1, 1, WW)[None, :]
    t = (np.clip(np.hypot(x, y * 0.8) / 1.15, 0, 1) ** 1.6)[..., None]
    col = mid * (1 - t) + edge * 0.6 * t + np.random.default_rng(1).normal(0, 1.2, (WH, WW, 3))
    im = Image.fromarray(col.clip(0, 255).astype(np.uint8), 'RGB').convert('RGBA')
    s = int(WW * 0.5); g = Image.new('RGBA', (WW, WH), (0, 0, 0, 0))
    ImageDraw.Draw(g).ellipse((WW / 2 - s * 0.62, WH / 2 - s * 0.62, WW / 2 + s * 0.62, WH / 2 + s * 0.62), fill=(255, 200, 110, 80))
    im.alpha_composite(g.filter(ImageFilter.GaussianBlur(90)))
    im.alpha_composite(SCAT.resize((s, s), Image.LANCZOS), ((WW - s) // 2, (WH - s) // 2))
    c = Image.new('RGBA', FRAME.size, (0, 0, 0, 0)); c.paste(im, (WX0, WY0)); c.alpha_composite(FRAME)
    c.thumbnail((640, 998), Image.LANCZOS); c.save(A('src/assets/soulchoice/card_yinyang.png'), optimize=True)

if __name__ == '__main__':
    build(); back(); print('back built')
