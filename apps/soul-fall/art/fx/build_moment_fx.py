"""Key the green out of Jessica's rev 7 effect art and write the game's files.

Sources: art/fx/source/*.jpg (Gemini, on flat #00FF00). Run from apps/soul-fall:
    python art/fx/build_moment_fx.py

The green is unmixed, not just cut: each pixel is treated as the art over the key colour, so the soft
edges of glows and mist keep their own colour (white mist stays white, not green-grey) and fade out.
Writes src/assets/momentfx/<name>.webp and src/assets/buycards/<card>.webp (card_<card> sources).
"""
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "source")
APP = os.path.join(HERE, "..", "..")
FX = os.path.join(APP, "src", "assets", "momentfx")

# name -> (output size, where it goes). Sizes are about 2-3x the largest they are drawn on a phone.
OUT = {
    "soul_orb": ((768, 768), "fx"),
    "soul_trail": ((384, 768), "fx"),
    "rift": ((2048, 512), "fx"),
    "ring_heaven": ((768, 768), "fx"),
    "ring_hell": ((768, 768), "fx"),
    "title_blessing": ((1536, 576), "fx"),
    "title_burning": ((1536, 576), "fx"),
    # the five moment and Enhancer cards are built by art/buy_cards/make_moment_cards.py now (winged frame)
    # the moment banners' titles (MomentBanner.svelte), Dec 16 2026: trimmed to the lettering
    "title_soul_fall": ((1536, 576), "title"),
    "title_mercy": ((1536, 576), "title"),
    "title_claim": ((1536, 576), "title"),
    "title_the_rift": ((1536, 576), "title"),
    "title_max_or_nothing": ((1536, 576), "title"),
    "title_heaven": ((1536, 576), "title"),
    "title_hell": ((1536, 576), "title"),
    # the background's weather events (BackgroundDrift.svelte)
    "sunbeam": ((384, 1536), "fx"),
    # Dec 22 2026, trimmed to the piece. The cascade multiplier plaque (CascadePlaque.svelte): the
    # x1 x2 x3 x5 x8 strip and the flaming x8 it shows at the cap
    "cascade_strip": ((1536, 384), "trim"),
    "cascade_x8": ((512, 512), "trim"),
    # Math rev 8's The Descent (not shown until its client lands):
    # title, the four gates, the floor breaking into Hell and its falling pieces
    "title_the_descent": ((1536, 576), "title"),
    "descent_gate_1": ((640, 640), "trim"),
    "descent_gate_2": ((640, 640), "trim"),
    "descent_gate_3": ((640, 640), "trim"),
    "descent_gate_4": ((640, 640), "trim"),
    "descent_floor_break": ((1024, 512), "trim"),
    "descent_floor_debris": ((768, 960), "trim"),
    # the glowing cell frame: no place in the game yet (the spotlight lost its rings on Dec 10)
    "spotlight_frame": ((512, 512), "trim"),
}


FIERY = {"ring_hell", "title_burning", "rift", "title_claim", "title_hell"}

# flames painted half see-through over the green come out olive: those pixels are solved again as
# orange (green at most 0.6 x red) over the key, which gives them back their colour and their fade
FLAMES = {"cascade_x8"}


def key_colour(a):
    """The background: the median of the four corner patches."""
    h, w, _ = a.shape
    k = 24
    patches = [a[:k, :k], a[:k, -k:], a[-k:, :k], a[-k:, -k:]]
    return np.median(np.concatenate([p.reshape(-1, 3) for p in patches]), axis=0)


def solve(a, g, k=1.0):
    """Alpha and colour, taking the art's green to be at most k x its red or blue."""
    excess = a[..., 1] - k * np.maximum(a[..., 0], a[..., 2])    # how green each pixel is
    key_excess = g[1] - k * max(g[0], g[2])
    alpha = np.clip(1.0 - excess / key_excess, 0.0, 1.0)
    alpha[alpha < 0.05] = 0.0                                     # JPEG noise in the green
    alpha[alpha > 0.97] = 1.0
    safe = np.maximum(alpha, 1e-3)[..., None]
    rgb = (a - (1.0 - alpha)[..., None] * g) / safe               # the art's own colour
    return alpha, np.clip(rgb, 0, 255)


def unmix(img, fiery=False, flames=False):
    a = np.asarray(img.convert("RGB")).astype(np.float32)
    g = key_colour(a)
    alpha, rgb = solve(a, g)
    if flames:
        # only see-through pixels: solid grey stone with a faint green cast is left alone
        olive = (rgb[..., 1] > 0.9 * np.maximum(rgb[..., 0], rgb[..., 2])) & (alpha > 0) & (alpha < 1)
        alpha2, rgb2 = solve(a, g, 0.6)
        alpha = np.where(olive, alpha2, alpha)
        rgb = np.where(olive[..., None], rgb2, rgb)
    # no green in the art: pull any green left in an edge back to its other channels
    rgb[..., 1] = np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2]) + 12)
    # in the soft edges (glows, mist) the colour estimate leans green: keep it warm or neutral there
    edge = alpha < 0.95
    # fire art: the generator painted green smoke into the haze, so it is turned to ember brown
    warm_cap = (0.6 if fiery else 0.9) * rgb[..., 0] + 0.1 * rgb[..., 2]
    neutral = np.abs(rgb[..., 0] - rgb[..., 2]) < 40               # white or silver mist stays white
    cap = np.where(neutral, np.maximum(rgb[..., 0], rgb[..., 2]), warm_cap)
    rgb[..., 1] = np.where(edge, np.minimum(rgb[..., 1], cap), rgb[..., 1])
    out = np.dstack([rgb, alpha * 255.0]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def fit(im, size):
    """Scale into size keeping the shape, centred on a transparent canvas."""
    im = im.copy()
    im.thumbnail(size, Image.LANCZOS)
    canvas = Image.new("RGBA", size, (0, 0, 0, 0))
    canvas.alpha_composite(im, ((size[0] - im.width) // 2, (size[1] - im.height) // 2))
    return canvas


def main():
    os.makedirs(FX, exist_ok=True)
    only = set(sys.argv[1:])                                      # optional: just these names
    for name, (size, where) in OUT.items():
        if only and name not in only:
            continue
        im = unmix(Image.open(os.path.join(SRC, name + ".jpg")), fiery=name in FIERY, flames=name in FLAMES)
        if where == "card":                                       # trim to the card itself
            im = im.crop(im.getchannel("A").point(lambda v: 255 if v > 128 else 0).getbbox())
            path = os.path.join(APP, "src", "assets", "buycards", name[len("card_"):] + ".webp")
            fit(im, size).save(path, quality=90, alpha_quality=100, method=6)
        else:
            if where in ("title", "trim"):                        # trim to the piece and its glow
                im = im.crop(im.getchannel("A").point(lambda v: 255 if v > 10 else 0).getbbox())
            path = os.path.join(FX, name + ".webp")
            fit(im, size).save(path, quality=90, method=6)
        print("wrote", os.path.relpath(path, APP), size)


if __name__ == "__main__":
    main()
