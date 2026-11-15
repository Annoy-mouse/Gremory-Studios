"""Santa Paws ice font: the bitmap font the win amounts are written in (fontFamily 'ice').

    python art/fonts/build_ice_font.py      -> static/assets/fonts/iceFont/ice.xml + ice.webp

Glyphs are Lilita One (SIL Open Font License, LILITA_ONE_LICENSE.txt; ł from its latin-ext file; the rarer currency
signs ₹ ₩ ₱ ₽ ₺ ₫ from DejaVu Sans Bold) drawn as ice by ice_glyphs.py: a white-to-glacier-blue fill with a bevel,
a glassy highlight streak and frost sparkles, a lumpy snow cap on every top edge, a few icicles hanging from the
bottom edges (not on punctuation), a thick deep-navy outline, a soft icy glow and a drop shadow. Every glyph sits in a cell of the same
height (yoffset 0), so lines never jump. The character set matches the old gold font (digits, + - . , : ; = " !
$ € ¥ ₹ ₩ ₱ ₽ ₺ ₫ zł ×, A-Z) so every currency the game formats still works.
"""
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from ice_glyphs import icy

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'static', 'assets', 'fonts', 'iceFont')
SIZE = 256  # drawn large and kept lossless: the amounts are shown up to ~2x this, so smaller atlases looked soft
PAD = int(SIZE * 0.22)
CURRENCY = '$€¥₹₩₱₽₺₫ł'  # clean ice, no snow cap or drips (they cluttered the thin strokes)
CHARS = ' !"$+,-.:;=0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZzł×€¥₹₩₱₽₺₫'
main = ImageFont.truetype(os.path.join(HERE, 'lilita-one-latin-400-normal.woff'), SIZE)
ext = ImageFont.truetype(os.path.join(HERE, 'lilita-one-latin-ext-400-normal.woff'), SIZE)
fallback = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', int(SIZE * 0.86))
ascent, descent = main.getmetrics()
CELL = ascent + descent + PAD * 2
BASE = PAD + ascent


def missing(font, ch):
    return np.array(font.getmask(ch)).tobytes() == np.array(font.getmask('')).tobytes()


def font_for(ch):
    if ch == ' ' or not missing(main, ch):
        return main
    if not missing(ext, ch):
        return ext
    return fallback


glyphs = []
for i, ch in enumerate(CHARS):
    f = font_for(ch)
    adv = f.getlength(ch)
    if ch == ' ':
        glyphs.append((ch, None, 0, adv))
        continue
    l, t, r, b = f.getbbox(ch, anchor='ls')
    w = int(r - l) + PAD * 2
    mask = Image.new('L', (w, CELL), 0)
    ImageDraw.Draw(mask).text((PAD - l, BASE), ch, font=f, fill=255, anchor='ls')
    glyphs.append((ch, icy(mask, SIZE, seed=i * 7 + 3, icicles=ch not in '.,:;"!' + CURRENCY, snow_cap=ch not in CURRENCY), PAD - l, adv))  # no drips on punctuation: a dripping full stop reads as a comma

# pack into rows
W = 4096
x = y = 1
row_h = CELL
place = {}
for ch, im, ox, adv in glyphs:
    if im is None:
        continue
    if x + im.size[0] + 1 > W:
        x, y = 1, y + row_h + 1
    place[ch] = (x, y)
    x += im.size[0] + 1
H = y + row_h + 1
sheet = Image.new('RGBA', (W, H), (0, 0, 0, 0))
lines = []
OUTLINE = SIZE * 0.085
for ch, im, ox, adv in glyphs:
    cid = ord(ch)
    if im is None:
        lines.append(f'    <char id="{cid}" x="0" y="0" width="0" height="0" xoffset="0" yoffset="0" xadvance="{adv + OUTLINE:.1f}"/>')
        continue
    px, py = place[ch]
    sheet.paste(im, (px, py))
    # the glyph's image starts PAD-l left of its pen position; the outline needs a little extra room between letters
    lines.append(f'    <char id="{cid}" x="{px}" y="{py}" width="{im.size[0]}" height="{im.size[1]}" xoffset="{-ox + OUTLINE * 0.5:.1f}" yoffset="0" xadvance="{adv + OUTLINE:.1f}"/>')
os.makedirs(OUT, exist_ok=True)
sheet.save(os.path.join(OUT, "ice.webp"), "WEBP", lossless=True, method=6)
xml = f'''<?xml version="1.0" encoding="UTF-8"?>
<font>
  <info face="ice" size="{SIZE}" bold="0" italic="0" charset="" unicode="1" stretchH="100" smooth="1" aa="1" padding="0,0,0,0" spacing="1,1" outline="0"/>
  <common lineHeight="{CELL}" base="{BASE}" scaleW="{W}" scaleH="{H}" pages="1" packed="0"/>
  <pages>
    <page id="0" file="ice.webp"/>
  </pages>
  <chars count="{len(glyphs)}">
''' + '\n'.join(lines) + '''
  </chars>
</font>
'''
open(os.path.join(OUT, 'ice.xml'), 'w', encoding='utf-8').write(xml)
print('ice font', len(glyphs), 'glyphs', W, 'x', H, os.path.getsize(os.path.join(OUT, 'ice.webp')) // 1024, 'KB')
