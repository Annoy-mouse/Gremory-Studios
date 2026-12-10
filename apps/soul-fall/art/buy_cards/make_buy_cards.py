"""
Buy cards cut from the game's own scenes (Jessica, Dec 9 2026: "clip art from the backgrounds of the
features"), so every card looks like the game. Each card: a crop of a scene, the Scatters that start
it (Soul Link 3, Soul Tied 4), its title and one short line. Builds the bonus-buy cards (plain card
frame: no "buy" on stake.us) and the Soul's Choice faces for Soul Link / Soul Tied (plain frame, title set below the wing).

    python art/buy_cards/make_buy_cards.py        (from apps/soul-fall)
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage
from fontTools.ttLib import TTFont
import os, tempfile

HERE = os.path.dirname(os.path.abspath(__file__)); APP = os.path.dirname(os.path.dirname(HERE))
def A(*p): return os.path.join(APP, *p)
def ttf(name):
    out = os.path.join(tempfile.gettempdir(), name + '.ttf')
    if not os.path.exists(out):
        f = TTFont(A('src/assets/fonts', name + '.woff2')); f.flavor = None; f.save(out)
    return out
TITLE = ImageFont.truetype(ttf('CinzelDecorative-Bold'), 150)
LINE = ImageFont.truetype(ttf('Cinzel'), 92)
SCAT = Image.open(A('src/assets/symbols/S.png')).convert('RGBA')

# name -> (scene, crop box, scatters, title, line, buy card file)
CARDS = {
    'soul_link': ('art/loading/key_art.png', (0, 0, 870, 1150), 3, 'SOUL  LINK', '3 SCATTERS · 5 SPINS', 'soul_collect_3'),
    'soul_tied': ('art/loading/key_art.png', (565, 0, 1435, 1150), 4, 'SOUL  TIED', '4 SCATTERS · 7 SPINS', 'soul_collect_4'),
    'eternal': ('src/assets/zones/zone_heaven.jpg', (90, 0, 1447, 1792), 0, 'ETERNAL', '10 SPINS · EVERY CELL OPEN', 'eternal_soul_collect'),
    'souls_choice': ('art/lobby/lobby_tile_no_logo.jpg', (250, 0, 1800, 2048), 0, "SOUL'S  CHOICE", 'ONE CARD DECIDES', 'souls_choice'),
}
CW, CH = 1200, 1585   # working size of a card picture (the buy window's shape)

def text(im, y, s, font, fill, stroke, fit=0.92):
    d = ImageDraw.Draw(im); w = d.textlength(s, font=font)
    while w > im.size[0] * fit:                      # long titles shrink to fit
        font = ImageFont.truetype(font.path, int(font.size * 0.92)); w = d.textlength(s, font=font)
    x = (im.size[0] - w) / 2
    sh = Image.new('RGBA', im.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).text((x, y), s, font=font, fill=(0, 0, 0, 230), stroke_width=stroke + 10, stroke_fill=(0, 0, 0, 230))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(9)))
    d.text((x, y), s, font=font, fill=fill, stroke_width=stroke, stroke_fill=(70, 35, 10, 255))

def picture(name, title_y, scat_y, fit=0.92):
    scene, box, n, title, line, _ = CARDS[name]
    im = Image.open(A(scene)).convert('RGBA').crop(box).resize((CW, CH), Image.LANCZOS)
    shade = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(shade)
    d.rectangle((0, 0, CW, 330), fill=(8, 5, 10, 150)); d.rectangle((0, CH - 330, CW, CH), fill=(8, 5, 10, 170))
    im.alpha_composite(shade.filter(ImageFilter.GaussianBlur(70)))
    if n:
        size = 270 if n == 3 else 240; gap = size * 0.95; x0 = CW / 2 - gap * (n - 1) / 2
        for i in range(n):
            s = SCAT.resize((size, size), Image.LANCZOS)
            im.alpha_composite(s, (round(x0 + i * gap - size / 2), round(scat_y - size / 2)))
    text(im, title_y, title, TITLE, (255, 222, 140, 255), 5, fit)
    text(im, CH - 230, line, LINE, (245, 232, 205, 255), 3, fit)
    return im

def window(frame):
    a = np.asarray(frame.convert('RGB')).astype(int); h, w, _ = a.shape
    dd = np.abs(a - a[h // 2, w // 2]).sum(-1); lab, _ = ndimage.label(dd < 40)
    m = ndimage.binary_fill_holes(ndimage.binary_closing(lab == lab[h // 2, w // 2], iterations=3)); return m

def framed(frame_path, pic, out, size):
    fr = Image.open(A(frame_path)).convert('RGBA'); m = window(fr)
    ys, xs = np.nonzero(m); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1; bw, bh = x1 - x0, y1 - y0
    s = max(bw / pic.size[0], bh / pic.size[1]); p = pic.resize((round(pic.size[0] * s), round(pic.size[1] * s)), Image.LANCZOS)
    ox = (p.size[0] - bw) // 2; oy = (p.size[1] - bh) // 2; p = p.crop((ox, oy, ox + bw, oy + bh))
    layer = Image.new('RGBA', fr.size, (0, 0, 0, 0)); layer.paste(p, (x0, y0))
    mask = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
    o = fr.copy(); o.paste(layer, (0, 0), mask); o.thumbnail(size, Image.LANCZOS); o.save(A(out), optimize=True)

# stake.us: no "buy" anywhere a player sees it, so the buy cards use the plain card frame (the BUY
# FEATURE frame is not used), the same frame as the Soul's Choice faces
for name, card in CARDS.items():
    framed('art/buy_cards/frame_empty.png', picture(name, 300, 1080, fit=0.74), f'src/assets/buycards/{card[5]}.png', (419, 654))
for name in ('soul_link', 'soul_tied'):   # the Soul's Choice faces: the title clear of the frame's wing
    framed('art/buy_cards/frame_empty.png', picture(name, 300, 1080, fit=0.74), f'src/assets/soulchoice/front_{name}.png', (640, 998))
print('cards built')
