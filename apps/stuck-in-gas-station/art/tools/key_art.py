#!/usr/bin/env python3
"""Cuts Jessica's Nano Banana art into game assets.

  key_art.py <raw dir> <out dir>

* Magenta (#FF00FF) sprites: chroma key with a soft edge, magenta spill removed from the fringe, trimmed,
  padded to a square (symbols) or kept to their shape (effects, bees), PNG master + WebP runtime copy.
* Black-background glows (shield, glow ring, searchlight, bursts): alpha from brightness, for additive looks.
* Full scenes (backgrounds, mode cards): resized WebP, no keying.
Pink spots in the bee wings become holes when keyed (accepted).
"""
import json, os, sys
import numpy as np
from PIL import Image

RAW, OUT = sys.argv[1], sys.argv[2]

# name -> (raw file, kind, runtime long side)
# kinds: sym (square symbol), key (magenta sprite), glow (black bg), scene (full picture)
ART = {
    # symbols (docs/02 paytable)
    "sym_H1": ("9c045002-image.jpg", "sym", 384),   # Fuel Can
    "sym_H2": ("2ca862e3-image.jpg", "sym", 384),   # Crowbar
    "sym_H3": ("1f533b24-image.jpg", "sym", 384),   # Flashlight v1
    "sym_H4": ("1dff85a5-image.jpg", "sym", 384),   # Bug Spray v1
    "sym_L1": ("a264f84c-image.jpg", "sym", 384),   # Canned Food (no-shadow rerun)
    "sym_L2": ("429577b7-image.jpg", "sym", 384),   # Snacks (no-shadow rerun)
    "sym_L3": ("0d04d084-image.jpg", "sym", 384),   # Batteries
    "sym_L4": ("c75e826e-image.jpg", "sym", 384),   # Keys
    "sym_S":  ("e3a97ef3-image.jpg", "sym", 384),   # Emergency Broadcast radio
    "sym_Z":  ("cdcc53ec-image.jpg", "sym", 384),   # Zombee Swarm
    "sym_W":  ("ec3ba2dc-image.jpg", "sym", 384),   # Beeswax Wild: replaced below by the v3 honeycomb (Jessica, Dec 16)
    # bee flight frames (screaming bee): down, level, up
    "bee_down":  ("2690ef62-image.jpg", "key", 512),
    "bee_level": ("36deaf13-image.jpg", "key", 512),
    "bee_up":    ("b4d002d4-image.jpg", "key", 512),
    "bee_cluster": ("2d5ce88d-image.jpg", "key", 768),
    "bee_wing":  ("cc643f53-image.jpg", "key", 384),
    # effects on magenta
    "fx_splat":     ("13081c0a-image.jpg", "key", 512),
    "fx_slime":     ("d17a421b-image.jpg", "key", 512),
    "fx_wax":       ("ec3ba2dc-image.jpg", "key", 512),
    "fx_splinters": ("ccf23b8a-image.jpg", "key", 512),
    "fx_glass":     ("eefe478d-image.jpg", "key", 512),
    "fx_smoke":     ("8509861f-image.jpg", "key", 512),
    "fx_explosion": ("79076b75-image.jpg", "key", 640),
    "fx_burst":     ("5a948faa-image.jpg", "key", 640),
    # glows on black (additive)
    "glow_shield":  ("4041b4ee-image.jpg", "glow", 512),
    "glow_ring":    ("ef14d143-image.jpg", "glow", 512),
    "glow_search":  ("ae5ca53a-image.jpg", "glow", 640),
    "glow_burst":   ("29bb4d6b-image.jpg", "glow", 640),
    # backgrounds
    "bg_base_land":  ("9d0bbc75-image.jpg", "scene", 1920),
    "bg_base_port":  ("9e333526-image.jpg", "scene", 1920),
    "bg_bonus_land": ("6fcdd661-image.jpg", "scene", 1920),
    "bg_bonus_port": ("805516f9-image.jpg", "scene", 1920),
    # mode cards (no text; titles are drawn by the game so stake.us wording can change them)
    "card_bonus":  ("95a74a4d-image.jpg", "scene", 800),
    "card_day4":   ("fb686bfe-image.jpg", "scene", 800),
    "card_shield": ("4a4652fd-image.jpg", "scene", 800),
    "card_bloom":  ("77f6561d-image.jpg", "scene", 800),
    "card_breach": ("1475224a-image.jpg", "scene", 800),
}


def key_magenta(im):
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.minimum(r, b) - g                      # "magenta-ness": 255 on the backdrop, ~0 on art
    alpha = 1 - np.clip((m - 70) / (190 - 70), 0, 1)
    # despill: pull the fringe's red+blue back toward green where magenta leaked in
    excess = np.clip(np.minimum(r, b) - np.maximum(g, 0), 0, None) * (1 - alpha) * 1.0
    spill = np.clip(m, 0, None) * np.clip((1 - alpha) * 2, 0, 1)
    r2 = np.clip(r - spill, 0, 255); b2 = np.clip(b - spill, 0, 255)
    # unpremultiply against magenta for semi-transparent edge pixels
    out = np.dstack([r2, g, b2, alpha * 255]).astype(np.uint8)
    img = Image.fromarray(out, "RGBA")
    # drop isolated specks: alpha below 8 -> 0
    al = np.asarray(img)[..., 3].copy(); al[al < 8] = 0
    arr = np.asarray(img).copy(); arr[..., 3] = al
    return Image.fromarray(arr, "RGBA")


def key_black(im):
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    mx = a.max(axis=2)
    alpha = np.clip((mx - 12) / (255 - 12), 0, 1)
    col = np.where(alpha[..., None] > 0.01, a / np.maximum(alpha[..., None], 1e-3), 0)
    col = np.clip(col, 0, 255)
    return Image.fromarray(np.dstack([col, alpha * 255]).astype(np.uint8), "RGBA")


def trim(img, pad=0.04, square=False):
    bbox = img.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox()
    img = img.crop(bbox)
    w, h = img.size
    side = max(w, h)
    if square:
        S = int(side * (1 + 2 * pad))
        c = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        c.paste(img, ((S - w) // 2, (S - h) // 2))
        return c
    p = int(side * pad)
    c = Image.new("RGBA", (w + 2 * p, h + 2 * p), (0, 0, 0, 0))
    c.paste(img, (p, p))
    return c


def fit(img, long_side):
    w, h = img.size
    s = long_side / max(w, h)
    return img.resize((max(1, round(w * s)), max(1, round(h * s))), Image.LANCZOS) if s < 1 else img


def bloom_symbol(raw):
    """No Bloom symbol was drawn: cut the fanged flower out of the first Bloom Season card (magenta sky)."""
    im = Image.open(os.path.join(raw, "130c8cde-image.jpg"))
    keyed = key_magenta(im)
    cx, cy, r = 1124, 782, 345
    yy, xx = np.mgrid[0:im.height, 0:im.width]
    d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    mask = np.clip((r - d) / 18, 0, 1)
    arr = np.asarray(keyed).copy()
    arr[..., 3] = (arr[..., 3] * mask).astype(np.uint8)
    return trim(Image.fromarray(arr, "RGBA"), square=True)


def bee_frames(raw, names):
    """The three wing-flap frames share one crop so the body doesn't jump between frames."""
    keyed = [key_magenta(Image.open(os.path.join(raw, ART[n][0]))) for n in names]
    boxes = [k.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox() for k in keyed]
    box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
    out = {}
    for n, k in zip(names, keyed):
        c = k.crop(box)
        w, h = c.size
        p = int(max(w, h) * 0.02)
        canvas = Image.new("RGBA", (w + 2 * p, h + 2 * p), (0, 0, 0, 0))
        canvas.alpha_composite(c, (p, p))
        out[n] = canvas  # no per-frame trim: every frame keeps the same box
    return out


def wax_v3_symbol():
    """The reel's Beeswax Wild is frame 1 of Jessica's v3 honeycomb wax win strip, so it doesn't change on a win."""
    from key_symanim import cut
    return trim(cut('W', 'wax', 'v3')[0], square=True)


def main():
    os.makedirs(os.path.join(OUT, "png"), exist_ok=True)
    os.makedirs(os.path.join(OUT, "webp"), exist_ok=True)
    manifest = {}
    special = bee_frames(RAW, ["bee_down", "bee_level", "bee_up"])
    special["sym_F"] = bloom_symbol(RAW)
    ART["sym_F"] = ("130c8cde-image.jpg", "sym", 384)
    special["sym_W"] = wax_v3_symbol()
    for name, (fn, kind, side) in ART.items():
        im = Image.open(os.path.join(RAW, fn))
        if name in special:
            img = special[name]
        elif kind in ("sym", "key"):
            img = trim(key_magenta(im), square=(kind == "sym"))
        elif kind == "glow":
            img = trim(key_black(im), pad=0.02)
        else:
            img = im.convert("RGB")
        master = fit(img, 1024 if kind != "scene" else side)
        if kind != "scene":
            master.save(os.path.join(OUT, "png", name + ".png"), optimize=True)
        rt = fit(img, side)
        rt.save(os.path.join(OUT, "webp", name + ".webp"), quality=82 if kind == "scene" else 88, method=6)
        manifest[name] = {"src": fn, "kind": kind, "size": list(rt.size)}
        print(f"{name:14s} {kind:5s} {rt.size}")
    json.dump(manifest, open(os.path.join(OUT, "manifest.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
