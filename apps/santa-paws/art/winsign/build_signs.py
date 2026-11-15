"""Santa Paws big win signs: BIG WIN, PAWSOME WIN, INSANE WIN and MAX WIN, plus the light rays behind them.

    python art/winsign/build_signs.py      -> src/assets/winsign/{big,pawsome,insane,max,rays}.webp + signs.json

Each sign is the tier's word over WIN in Lilita One (../fonts, SIL Open Font License), made of its own Christmas
material, with a lumpy snow cap on every top edge, icicles under the word, a thick outline, a soft glow and a drop
shadow, and a holly sprig (the Christmas Bell's holly, art/frost/source/BELL/holly.png) on the word's top corner:
    BIG      ice: white to glacier blue, frost sparkles
    PAWSOME  gold: pale gold to deep amber, with little paw prints pressed into the letters
    INSANE   candy cane: red and white diagonal stripes
    MAX      aurora: ruby, gold, emerald and sapphire bands with a brighter glow
The game animates them (BigWinSign.svelte): the art here is static.

The free spins screens (FreeSpinPanel.svelte) use the same lettering on a frosted plaque:
    panel.webp         a midnight-blue frosted ice plaque with a candy-cane border, a lumpy snow drift along the top,
                       icicles along the bottom, faint snowflakes in the frost and holly on the top corners
    fs_hohoho.webp     HO HO HO! (gold)          over the free spins awarded (intro)
    fs_freespins.webp  FREE SPINS (ice)           under the number (intro)
    fs_totalwin.webp   TOTAL WIN (gold)           over the free spins total (outro)
"""
import json
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'src', 'assets', 'winsign')
FONT = os.path.join(HERE, '..', 'fonts', 'lilita-one-latin-400-normal.woff')
if not os.path.exists(FONT):
    FONT = os.path.join(HERE, 'lilita-one-latin-400-normal.woff')
HOLLY = os.path.join(HERE, '..', 'frost', 'source', 'BELL', 'holly.png')
if not os.path.exists(HOLLY):
    HOLLY = os.path.join(HERE, 'holly_src.png')

TIERS = {
    'big': {'word': 'BIG', 'outline': (10, 32, 78), 'glow': (170, 225, 255)},
    'pawsome': {'word': 'PAWSOME', 'outline': (74, 30, 4), 'glow': (255, 214, 120)},
    'insane': {'word': 'INSANE', 'outline': (70, 6, 14), 'glow': (255, 140, 150)},
    'max': {'word': 'MAX', 'outline': (30, 8, 50), 'glow': (255, 236, 160)},
}


def lerp3(stops, t):
    """colour ramp: stops = [(t, (r, g, b)), ...]"""
    out = np.zeros(t.shape + (3,), np.float32)
    for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
        k = np.clip((t - t0) / (t1 - t0), 0, 1)[..., None]
        sel = ((t >= t0) & (t <= t1))[..., None]
        out = np.where(sel, np.array(c0) + (np.array(c1) - np.array(c0)) * k, out)
    return out


def material(tier, m, solid, yy, xx, y0, y1, size, rng):
    t = np.clip((yy - y0) / max(1, y1 - y0), 0, 1)
    if tier == 'big':
        fill = lerp3([(0, (255, 255, 255)), (0.45, (186, 232, 255)), (1, (70, 150, 235))], t)
    elif tier == 'pawsome':
        fill = lerp3([(0, (255, 250, 214)), (0.35, (255, 214, 92)), (0.7, (236, 150, 22)), (1, (168, 84, 6))], t)
    elif tier == 'insane':
        band = ((xx + yy * 0.9) / (size * 0.32)) % 2
        red = lerp3([(0, (255, 92, 104)), (1, (176, 10, 30))], t)
        white = lerp3([(0, (255, 255, 255)), (1, (226, 230, 240))], t)
        soft = np.clip((np.abs(band - 1) - 0.5) * 6 + 0.5, 0, 1)[..., None]
        fill = red * soft + white * (1 - soft)
    else:
        bands = lerp3([(0, (255, 120, 140)), (0.25, (255, 214, 92)), (0.5, (120, 240, 170)), (0.75, (140, 200, 255)), (1, (210, 150, 255))], ((xx / (size * 2.6)) + t * 0.35) % 1.0)
        fill = bands * 0.75 + lerp3([(0, (255, 255, 255)), (1, (120, 90, 160))], t) * 0.25
    return fill


def word_art(tier, text, size, seed):
    rng = np.random.default_rng(seed)
    font = ImageFont.truetype(FONT, size)
    pad = int(size * 0.35)
    l, t_, r, b = font.getbbox(text, anchor='ls')
    W, H = int(r - l) + pad * 2, int(b - t_) + pad * 2
    mimg = Image.new('L', (W, H), 0)
    ImageDraw.Draw(mimg).text((pad - l, pad - t_), text, font=font, fill=255, anchor='ls')
    m = np.array(mimg).astype(np.float32) / 255
    solid = m > 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    ys = np.nonzero(solid.any(1))[0]
    y0, y1 = ys.min(), ys.max()
    fill = material(tier, m, solid, yy, xx, y0, y1, size, rng)
    dist = ndimage.distance_transform_edt(solid)
    edge = np.clip(1 - dist / (size * 0.07), 0, 1)
    gy, gx = np.gradient(ndimage.gaussian_filter(m, size * 0.02))
    light = np.clip(-(gx + gy) * size * 0.6, -1, 1)
    fill = fill + (light * edge)[..., None] * 75
    t = np.clip((yy - y0) / max(1, y1 - y0), 0, 1)
    streak = np.exp(-((t - 0.25) / 0.07) ** 2) * (dist > size * 0.03)
    fill = fill + streak[..., None] * 60
    sp = (rng.random(m.shape) > 0.9985) & (dist > size * 0.04)
    sp = ndimage.binary_dilation(sp, iterations=2)
    fill = np.where(sp[..., None], 255, fill)
    if tier == 'pawsome':
        # little paw prints pressed into the gold
        cand = np.argwhere(dist > size * 0.11)
        for _ in range(9):
            cy, cx = cand[rng.integers(len(cand))]
            r0 = size * 0.045
            pad_ = ((yy - cy - r0 * 0.4) ** 2 + (xx - cx) ** 2) < (r0 * 1.0) ** 2
            toes = np.zeros_like(solid)
            for dx, dy in ((-1.15, -1.0), (-0.4, -1.55), (0.4, -1.55), (1.15, -1.0)):
                toes |= ((yy - cy - dy * r0) ** 2 + (xx - cx - dx * r0) ** 2) < (r0 * 0.42) ** 2
            paw = (pad_ | toes) & solid
            fill = np.where(paw[..., None], fill * 0.72, fill)
    fill = np.clip(fill, 0, 255)
    # snow cap on top edges
    capH = max(3, int(size * 0.08))
    top_edge = solid & ~np.roll(solid, 1, axis=0)
    col = ndimage.gaussian_filter1d(rng.random(W), size * 0.05)
    col = (col - col.min()) / (col.max() - col.min() + 1e-6)
    reach = (0.45 + 0.8 * col) * capH
    cap = np.zeros_like(solid)
    for k in range(int(capH * 1.3) + 1):
        cap |= np.roll(top_edge, -k, axis=0) & (reach[None, :] > k)
    for k in range(int(capH * 0.6)):
        cap |= np.roll(top_edge, k, axis=0) & solid
    cap = ndimage.binary_closing(cap, structure=np.ones((3, 3)), iterations=max(1, int(size * 0.01)))
    cap_a = np.clip(ndimage.gaussian_filter(cap.astype(np.float32), 1.0) * 1.6, 0, 1)
    snow = np.array([250, 253, 255])[None, None, :] - np.clip((yy - y0) / max(1, capH * 3), 0, 1)[..., None] * np.array([40, 26, 6])
    # icicles
    bottom = solid & ~np.roll(solid, -1, axis=0) & (yy > y0 + (y1 - y0) * 0.6)
    cols = np.nonzero(bottom.any(0))[0]
    ice = np.zeros_like(solid)
    for c in rng.choice(cols, size=min(len(cols), max(2, len(cols) // int(size * 0.28))), replace=False):
        by = np.nonzero(bottom[:, c])[0].max()
        L = size * (0.09 + rng.random() * 0.1)
        for dy in range(int(L)):
            hw = size * 0.035 * (1 - dy / L)
            if by + dy < H:
                ice[int(by + dy), max(0, int(c - hw)):min(W, int(c + hw) + 1)] = True
    ice_a = ndimage.gaussian_filter(ice.astype(np.float32), 0.8)
    body = solid | (cap_a > 0.5) | (ice_a > 0.5)
    rgb = np.where((cap_a > 0.5)[..., None], snow, np.where(((ice_a > 0.5) & ~solid)[..., None], np.array([200, 238, 255]) + 0 * fill, fill))
    alpha = np.clip(np.maximum.reduce([m, cap_a, ice_a]), 0, 1)
    ow = size * 0.075
    outer = ndimage.distance_transform_edt(~body)
    o_a = np.clip(ow + 0.8 - outer, 0, 1)
    glow_w = size * (0.16 if tier == 'max' else 0.1)
    glow = np.clip(1 - (outer - ow) / glow_w, 0, 1) * (0.55 if tier == 'max' else 0.4) * (outer > ow)
    sh = ndimage.gaussian_filter(np.roll(np.roll(o_a, int(size * 0.04), 0), int(size * 0.02), 1), size * 0.025) * 0.6
    out = np.zeros((H, W, 4), np.float32)

    def over(c, a):
        a = a[..., None]
        out[..., :3] = np.broadcast_to(c, (H, W, 3)) * a + out[..., :3] * (1 - a)
        out[..., 3:] = a + out[..., 3:] * (1 - a)

    T = TIERS[tier]
    over(np.array([2, 6, 20], np.float32), sh)
    over(np.array(T['glow'], np.float32), glow)
    over(np.array(T['outline'], np.float32), o_a)
    over(rgb.astype(np.float32), alpha)
    a = out[..., 3:]
    out[..., :3] = np.where(a > 0, out[..., :3] / np.maximum(a, 1e-6), 0)
    out[..., 3] = a[..., 0] * 255
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')


def sign(tier):
    T = TIERS[tier]
    word = word_art(tier, T['word'], 300 if len(T['word']) <= 3 else 250, seed=sum(map(ord, tier)))  # a stable seed (str hash changes between runs)
    win = word_art(tier, 'WIN', 210, seed=7 + len(tier))
    W = max(word.size[0], win.size[0]) + 80
    overlap = int(word.size[1] * 0.2)
    H = word.size[1] + win.size[1] - overlap + 40
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    out.alpha_composite(win, ((W - win.size[0]) // 2, word.size[1] - overlap + 20))
    out.alpha_composite(word, ((W - word.size[0]) // 2, 20))
    # holly sprig on the word's top left corner
    holly = Image.open(HOLLY).convert('RGBA')
    holly = holly.crop(holly.getchannel('A').getbbox())
    hw = int(word.size[1] * 0.55)
    holly = holly.convert('RGBa').resize((hw, int(hw * holly.size[1] / holly.size[0])), Image.LANCZOS).convert('RGBA').rotate(18, expand=True, resample=Image.BICUBIC)
    wx = (W - word.size[0]) // 2
    out.alpha_composite(holly, (max(0, wx + int(word.size[1] * 0.12) - hw // 2), 0))
    bb = out.getchannel('A').getbbox()
    return out.crop(bb)


def rays(n=18, S=1024):
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) - S / 2
    ang = np.arctan2(yy, xx)
    r = np.hypot(xx, yy) / (S / 2)
    beam = np.clip(np.cos(ang * n) * 1.4 - 0.2, 0, 1) ** 1.5
    fall = np.clip(1 - r, 0, 1) ** 1.6
    core = np.exp(-(r / 0.28) ** 2) * 0.8
    a = np.clip(beam * fall * 0.9 + core, 0, 1)
    im = np.zeros((S, S, 4), np.uint8)
    im[..., :3] = 255
    im[..., 3] = (a * 255).astype(np.uint8)
    return Image.fromarray(im, 'RGBA')



def heading(tier, text, size, seed):
    im = word_art(tier, text, size, seed)
    return im.crop(im.getchannel('A').getbbox())


def holly_sprig(height, angle):
    h = Image.open(HOLLY).convert('RGBA')
    h = h.crop(h.getchannel('A').getbbox())
    w = int(height * h.size[0] / h.size[1])
    return h.convert('RGBa').resize((w, height), Image.LANCZOS).convert('RGBA').rotate(angle, expand=True, resample=Image.BICUBIC)


def panel(W=1400, H=1060, seed=5):
    """the free spins plaque: frosted ice inside a candy-cane frame, snow on top, icicles below, holly on the corners"""
    rng = np.random.default_rng(seed)
    PAD = 150  # room for the drift, icicles and holly
    S = (H + PAD * 2, W + PAD * 2)
    yy, xx = np.mgrid[0:S[0], 0:S[1]].astype(np.float32)
    x0, y0, x1, y1 = PAD, PAD, PAD + W, PAD + H
    R = 110

    def rrect(inset):
        cx = np.clip(xx, x0 + R, x1 - R)
        cy = np.clip(yy, y0 + R, y1 - R)
        d = np.hypot(xx - cx, yy - cy) - (R - inset)
        return d  # < 0 inside

    outer = rrect(0)
    frame_w = 46
    inner = rrect(frame_w)
    a_outer = np.clip(0.5 - outer, 0, 1)
    a_inner = np.clip(0.5 - inner, 0, 1)
    # frosted ice: midnight blue to deep teal, a frost vignette at the edges, faint snowflakes and sparkle
    t = np.clip((yy - y0) / H, 0, 1)
    ice = lerp3([(0, (34, 70, 132)), (0.5, (16, 38, 92)), (1, (8, 20, 56))], t)
    edge = np.clip(1 + inner / 120, 0, 1)
    frost_n = ndimage.gaussian_filter(rng.random(S), 6)
    frost_n = (frost_n - frost_n.min()) / (frost_n.max() - frost_n.min())
    ice = ice + (edge ** 2 * (0.6 + 0.6 * frost_n))[..., None] * np.array([120, 170, 210]) * 0.55
    flakes = Image.new('L', (S[1], S[0]), 0)
    d = ImageDraw.Draw(flakes)
    for _ in range(26):
        cx, cy = rng.uniform(x0 + 80, x1 - 80), rng.uniform(y0 + 80, y1 - 80)
        r = rng.uniform(18, 46)
        rot = rng.uniform(0, np.pi / 3)
        for k in range(6):
            a = rot + k * np.pi / 3
            ex, ey = cx + np.cos(a) * r, cy + np.sin(a) * r
            d.line([(cx, cy), (ex, ey)], fill=255, width=3)
            for f in (0.55, 0.8):
                bx, by = cx + np.cos(a) * r * f, cy + np.sin(a) * r * f
                for s_ in (-1, 1):
                    b = a + s_ * 0.7
                    d.line([(bx, by), (bx + np.cos(b) * r * 0.25, by + np.sin(b) * r * 0.25)], fill=255, width=2)
    fl = ndimage.gaussian_filter(np.array(flakes, np.float32) / 255, 1.0)
    ice = ice + fl[..., None] * np.array([140, 190, 240]) * 0.22
    glints = ndimage.binary_dilation(rng.random(S) > 0.9993, iterations=1)
    ice = np.where(glints[..., None], np.array([230, 245, 255]), ice)
    # glassy highlight across the top
    ice = ice + (np.exp(-((yy - y0 - H * 0.08) / (H * 0.06)) ** 2) * 0.35)[..., None] * 255 * (inner < -30)[..., None]
    # candy-cane frame: diagonal red and white stripes, rounded with a bevel, a gold inner rim
    band = ((xx + yy) / 48) % 2
    soft = np.clip((np.abs(band - 1) - 0.5) * 5 + 0.5, 0, 1)[..., None]
    cane = np.array([206, 22, 42]) * soft + np.array([250, 248, 244]) * (1 - soft)
    depth = np.clip((-outer) / frame_w, 0, 1)
    bevel = np.sin(depth * np.pi)
    cane = cane * (0.55 + 0.45 * bevel)[..., None] + (np.exp(-((depth - 0.3) / 0.12) ** 2) * 70)[..., None]
    rim = np.clip(1 - np.abs(inner + 3) / 6, 0, 1)
    gold = np.array([255, 206, 92])
    rgb = np.where((a_inner > 0.5)[..., None], ice, cane)
    rgb = rgb * (1 - rim[..., None]) + gold * rim[..., None]
    alpha = a_outer
    # dark outline and a soft drop shadow
    ol = np.clip(0.5 - (outer - 7), 0, 1) * (1 - a_outer)
    # snow drift on the top edge: lumpy, overhanging the frame
    col = ndimage.gaussian_filter1d(rng.random(S[1]), 26)
    col = (col - col.min()) / (col.max() - col.min())
    top = y0 + 6 - (22 + 58 * col)
    lump = ndimage.gaussian_filter1d(rng.random(S[1]), 18)
    lump = (lump - lump.min()) / (lump.max() - lump.min())
    drift_bottom = y0 + frame_w * 0.6 + 50 * lump  # lumpy underside, scalloped over the plaque
    drift_bottom = drift_bottom + 14 * np.abs(np.sin(np.arange(S[1]) / 38.0 + lump * 3))
    in_x = np.clip(np.minimum(xx - x0 + 12, x1 + 12 - xx) / 60, 0, 1)
    drift = (yy > top[None, :] + (1 - in_x) * 90) & (yy < drift_bottom[None, :]) & (in_x > 0)
    drift = ndimage.binary_opening(drift, iterations=3)
    drift_a = ndimage.gaussian_filter(drift.astype(np.float32), 1.2)
    snow_shade = np.clip((yy - top[None, :]) / 110, 0, 1) ** 1.5
    underside = np.clip(1 - (drift_bottom[None, :] - yy) / 14, 0, 1)
    snow = np.array([252, 254, 255]) - snow_shade[..., None] * np.array([34, 22, 6]) - underside[..., None] * np.array([70, 45, 12])
    snow = snow + (rng.random(S) > 0.997)[..., None] * 0
    # icicles hanging from the bottom of the frame
    ice_m = np.zeros(S, bool)
    for cx in np.linspace(x0 + R * 0.8, x1 - R * 0.8, 23) + rng.uniform(-14, 14, 23):
        L = rng.uniform(40, 120)
        for dy in range(int(L)):
            hw = 13 * (1 - dy / L) ** 0.9
            yy_ = int(y1 - 6 + dy)
            ice_m[yy_, int(cx - hw):int(cx + hw) + 1] = True
    ice_a = ndimage.gaussian_filter(ice_m.astype(np.float32), 1.0)
    ice_rgb = np.array([200, 236, 255]) - np.clip((yy - y1) / 120, 0, 1)[..., None] * np.array([60, 30, 0])
    body = (alpha > 0.5) | (drift_a > 0.5) | (ice_a > 0.5)
    od = ndimage.distance_transform_edt(~body)
    o_a = np.clip(8.5 - od, 0, 1)
    sh = ndimage.gaussian_filter(np.roll(body.astype(np.float32), 18, 0), 14) * 0.55
    out = np.zeros(S + (4,), np.float32)

    def over(c, a):
        a = a[..., None]
        out[..., :3] = np.broadcast_to(c, S + (3,)) * a + out[..., :3] * (1 - a)
        out[..., 3:] = a + out[..., 3:] * (1 - a)

    over(np.array([2, 6, 20], np.float32), sh)
    over(np.array([6, 16, 44], np.float32), o_a)
    over(rgb.astype(np.float32), alpha)
    over(ice_rgb.astype(np.float32), ice_a * (1 - alpha))
    over(snow.astype(np.float32), drift_a)
    a = out[..., 3:]
    out[..., :3] = np.where(a > 0, out[..., :3] / np.maximum(a, 1e-6), 0)
    out[..., 3] = a[..., 0] * 255
    im = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')
    # holly on the top corners, over the snow
    for x, ang, flip in ((x0 - 40, 24, False), (x1 + 40, -24, True)):
        h = holly_sprig(230, ang)
        if flip:
            h = h.transpose(Image.FLIP_LEFT_RIGHT)
        im.alpha_composite(h, (int(x - h.size[0] / 2), int(y0 - h.size[1] * 0.55)))
    bb = im.getchannel('A').getbbox()
    meta = {'inner': [x0 + frame_w - bb[0], y0 + frame_w - bb[1], W - frame_w * 2, H - frame_w * 2]}
    return im.crop(bb), meta


HEADINGS = {
    'fs_hohoho': ('pawsome', 'HO HO HO!', 230),
    'fs_freespins': ('big', 'FREE SPINS', 170),
    'fs_totalwin': ('pawsome', 'TOTAL WIN', 230),
}

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    meta = {}
    for tier in TIERS:
        im = sign(tier)
        im.save(os.path.join(OUT, f'{tier}.webp'), 'WEBP', quality=93, method=6, alpha_quality=100)
        meta[tier] = {'size': list(im.size)}
        print(tier, im.size)
    rays().save(os.path.join(OUT, 'rays.webp'), 'WEBP', quality=90, method=6, alpha_quality=100)
    im, meta['panel'] = panel()
    meta['panel']['size'] = list(im.size)
    im.save(os.path.join(OUT, 'panel.webp'), 'WEBP', quality=90, method=6, alpha_quality=100)
    print('panel', im.size)
    for name, (tier, text, size) in HEADINGS.items():
        im = heading(tier, text, size, seed=len(text))
        im.save(os.path.join(OUT, f'{name}.webp'), 'WEBP', quality=93, method=6, alpha_quality=100)
        meta[name] = {'size': list(im.size)}
        print(name, im.size)
    json.dump(meta, open(os.path.join(OUT, 'signs.json'), 'w'), indent=1)
