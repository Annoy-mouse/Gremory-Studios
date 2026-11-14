"""Clean the Santa Akita ZIP layers (original/) for the game: remove the pale sheet fringe by colour (bright,
greyish pixels near the edge), keep edges crisp (no blur), sharpen the soft art a little. Writes <name>.png."""
from PIL import Image, ImageChops, ImageFilter
import colorsys

FILES = {'interior': '05_doghouse_interior', 'front': '04_doghouse_front', 'akita': '07_santa_akita', 'bed': '09_red_dog_bed',
         'crest': '06_gold_paw_crest', 'holly_l': '12_holly_left', 'holly_r': '13_holly_right', 'snowbase': '03_snow_base',
         'hat': '08_santa_hat'}
SNOWY = {'snowbase'}  # white is the real colour here: only trim the edge

for name, f in FILES.items():
    im = Image.open(f'original/{f}.png').convert('RGBA')
    up = 2 if name in ('akita', 'hat') else 1
    if up > 1:
        im = im.resize((im.size[0] * up, im.size[1] * up), Image.LANCZOS)
    a = im.getchannel('A').point(lambda v: 255 if v > 110 else 0)
    # the fringe: a band along the edge where the sheet's white / grey background was cut with the art
    band = ImageChops.subtract(a, a.filter(ImageFilter.MinFilter(9 * up + (up - 1))))
    px, ap, bp = im.load(), a.load(), band.load()
    W, H = im.size
    if name not in SNOWY:
        for y in range(H):
            for x in range(W):
                if bp[x, y]:
                    r, g, b, _ = px[x, y]
                    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
                    if l > 0.72 and s < 0.35:
                        ap[x, y] = 0
    a = a.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.5 * up))
    rgb = im.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1.6 * up, percent=110, threshold=2))
    out = rgb.convert('RGBA')
    out.putalpha(a)
    out = out.crop(a.getbbox())
    out.save(f'{name}.png')
    print(name, out.size)
