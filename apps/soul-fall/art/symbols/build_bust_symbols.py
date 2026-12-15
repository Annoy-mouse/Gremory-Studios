"""Build the Angel (H1) and Demon (H2) symbols from their new jointed rigs (art/angel/v2, art/demon/v2).

Input:  src/assets/angel2/*.webp, src/game/angelRig2.ts   the Angel's rig pieces and where they sit
        src/assets/demon2/*.webp, src/game/demonRig2.ts   the Demon's
Output: art/symbols/H1.png, H2.png                the symbols' source art for `soul art` (512, transparent);
                                                  the old ones are moved to art/symbols/_old/rev7_replaced/
        src/assets/symbolfx/rig/<angel|demon>_bust.png, _bust_grin.png, _wingL.png, _wingR.png
                                                  the parts SymbolSprite.svelte moves on a win, on the same
                                                  512 canvas: the bust, the bust with the win face, each wing
        src/game/bustRig.ts                       where each wing joins the shoulder (WING_ROOTS)

Each symbol is a square crop of the full figure as the rig stands at rest, resized to the cell: from just
above the head (or horns) down SPAN rig px, centred on the neck, so the face and shoulders fill the symbol
(Jessica, 2026-12-15: the old ones, the whole wingspan shrunk into the cell, were "awful small and blurry").
The wings are shrunk about their roots only as far as they need to fit inside the symbol at rest, so they keep
their own tips. Their win parts are on a WING_CANVAS px canvas with the cell in the middle, so when they beat
on a win they can pass the cell's edge without being cut. The bust fades out over EDGE px at the sides and top and over its fade below the chest.

Run from apps/soul-fall:  python art/symbols/build_bust_symbols.py   (needs numpy, Pillow)
Then, from the repo root:  node soul/cli.mjs art soul-fall --install
"""
import json
import re
import shutil
from pathlib import Path

import numpy as np
from PIL import Image

APP = Path(__file__).resolve().parents[2]
SYM = APP / 'art/symbols'
RIG_OUT = APP / 'src/assets/symbolfx/rig'
CELL = 512
EDGE = 34          # px of the cell over which the bust fades out at its sides and top
WING_CANVAS = 768  # the wings' win parts: the 512 cell centred on this canvas (SymbolSprite.svelte draws them 1.5x)

FIGURES = {
    # symbol: (name, rig prefix, asset folder, body layers back to front, win face, wing scale,
    #          the largest wing scale (shrunk further if the beat would carry it out of the symbol),
    #          space above the head (rig px), the crop's side (rig px), the fade at its bottom (rig px),
    #          how far the wings are raised (rig px: her wings hang from mid-back, the symbol's rise by her head))
    'H1': ('angel', 'ANGEL2', 'angel2',
           ['head', 'body', 'upperArmR', 'forearmR', 'upperArmL', 'forearmL'],
           ('head', 'faceSmile'), 0.85, 12, 410, 70, 0),
    'H2': ('demon', 'DEMON2', 'demon2',
           ['hairBack', 'torso', 'faceStern', 'upperArmL', 'forearmL', 'upperArmR', 'forearmR', 'pauldronL', 'pauldronR'],
           ('faceStern', 'faceLaugh'), 0.85, 8, 400, 70, 90),
}


def manifest(prefix: str, folder: str):
    s = (APP / f'src/game/{folder.replace("2", "")}Rig2.ts').read_text(encoding='utf-8')
    canvas = json.loads(re.sub(r'(\w+):', r'"\1":', re.search(prefix + r'_CANVAS = (\{[^}]*\})', s).group(1)))
    pieces = json.loads(re.search(prefix + r'_PIECES = (\{.*?\n\}) as const', s, re.S).group(1))
    joints = json.loads(re.search(prefix + r'_JOINTS = (\{.*?\n\}) as const', s, re.S).group(1))
    return canvas, pieces, joints


def layer(canvas, pieces, folder, names) -> Image.Image:
    out = Image.new('RGBA', (canvas['width'], canvas['height']))
    for n in names:
        p = pieces[n]
        im = Image.open(APP / f'src/assets/{folder}/{n}.webp').convert('RGBA')
        tmp = Image.new('RGBA', out.size)
        tmp.paste(im, (round(p['x']), round(p['y'])))
        out = Image.alpha_composite(out, tmp)
    return out


def scaled_about(im: Image.Image, s: float, cx: float, cy: float) -> Image.Image:
    """The layer scaled by s about the point (cx, cy), on the same canvas."""
    small = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    out = Image.new('RGBA', im.size)
    out.paste(small, (round(cx - cx * s), round(cy - cy * s)), small)
    return out


def fade_below(im: Image.Image, y0: float, length: float) -> Image.Image:
    a = np.asarray(im).astype(np.float32)
    ys = np.arange(im.height)[:, None]
    k = np.clip(1 - (ys - y0) / length, 0, 1)
    a[..., 3] *= k
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def bbox(*ims) -> tuple[int, int, int, int]:
    m = np.zeros(ims[0].size[::-1], bool)
    for im in ims:
        m |= np.asarray(im)[..., 3] > 40
    ys, xs = np.nonzero(m)
    return int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())


def to_cell(im: Image.Image, k: float, dx: float, dy: float, size: int = CELL, off: int = 0) -> Image.Image:
    """The rig layer resized by k and moved by (dx, dy) onto the cell (or a size canvas with the cell at off)."""
    small = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    out = Image.new('RGBA', (size, size))
    out.paste(small, (round(dx) + off, round(dy) + off), small)
    return out


def spills(wing: Image.Image, r: dict, k: float, dx: float, dy: float, d: int) -> bool:
    """Whether the wing (already shrunk about its root) leaves the symbol at rest."""
    off = CELL
    w = to_cell(wing, k, dx, dy, 3 * CELL, off)
    cx, cy = r['x'] * k + dx + off, r['y'] * k + dy + off
    for t in (0,):
        a = np.asarray(w.rotate(-np.degrees(d * t), center=(cx, cy)))[..., 3] > 24
        inside = a[off:off + CELL, off:off + CELL].sum()
        if a.sum() - inside > 0.002 * a.sum():
            return True
    return False


def fade_edges(im: Image.Image) -> Image.Image:
    """Fade out over EDGE px at the cell's left, right and top, so the crop never ends in a hard line."""
    a = np.asarray(im).astype(np.float32)
    ys, xs = np.mgrid[0:im.height, 0:im.width]
    d = np.minimum(np.minimum(xs, im.width - 1 - xs), ys)
    a[..., 3] *= np.clip(d / EDGE, 0, 1)
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def main():
    old = SYM / '_old/rev7_replaced'
    old.mkdir(parents=True, exist_ok=True)
    roots = {}
    for sym, (name, prefix, folder, body_names, (rest, win), ws, pad, span, fade, raise_) in FIGURES.items():
        if (SYM / f'{sym}.png').exists() and not (old / f'{sym}.png').exists():
            shutil.copy(SYM / f'{sym}.png', old / f'{sym}.png')
        canvas, pieces, J = manifest(prefix, folder)
        full_body = layer(canvas, pieces, folder, body_names)
        top = bbox(full_body)[1] - pad
        bottom = top + span
        body = fade_below(full_body, bottom - fade, fade)
        grin = fade_below(layer(canvas, pieces, folder, [win if n == rest else n for n in body_names]), bottom - fade, fade)
        # the square crop: span rig px from top, centred on the neck, resized to the cell
        k = CELL / span
        dx, dy = CELL / 2 - J['neck']['x'] * k, -top * k
        wings = {}
        for s, d in (('L', 1), ('R', -1)):
            r = {'x': J[f'wingRoot{s}']['x'], 'y': J[f'wingRoot{s}']['y'] - raise_}
            src = Image.new('RGBA', (canvas['width'], canvas['height']))
            w0 = layer(canvas, pieces, folder, [f'wing{s}'])
            src.paste(w0, (0, -raise_), w0)

            def wing(scale: float) -> Image.Image:
                # shrunk about the root, then faded out where the bust does (what hangs below never counts)
                return fade_below(scaled_about(src, scale, r['x'], r['y']), bottom - fade, fade)

            scale = ws
            while scale > 0.3 and spills(wing(scale), r, k, dx, dy, d):
                scale -= 0.01
            wings[s] = wing(scale)
            print(sym, s, 'wing scale', round(scale, 2))

        parts = {'bust': fade_edges(to_cell(body, k, dx, dy)), 'bust_grin': fade_edges(to_cell(grin, k, dx, dy)),
                 'wingL': to_cell(wings['L'], k, dx, dy, WING_CANVAS, (WING_CANVAS - CELL) // 2),
                 'wingR': to_cell(wings['R'], k, dx, dy, WING_CANVAS, (WING_CANVAS - CELL) // 2)}
        for n, im in parts.items():
            im.save(RIG_OUT / f'{name}_{n}.png', optimize=True)
        m = (WING_CANVAS - CELL) // 2
        wl, wr = (parts[f'wing{s}'].crop((m, m, m + CELL, m + CELL)) for s in 'LR')
        full = Image.alpha_composite(Image.alpha_composite(wl, wr), parts['bust'])
        full.save(SYM / f'{sym}.png', optimize=True)
        roots[sym] = {s: (J[f'wingRoot{s}']['x'] * k + dx, (J[f'wingRoot{s}']['y'] - raise_) * k + dy) for s in 'LR'}
        print(sym, 'scale', round(k, 3))

    lines = [
        '// GENERATED by art/symbols/build_bust_symbols.py from the Angel\'s and the Demon\'s rigs. Re-run it after changing them.',
        '/** where each wing joins the shoulder, in the symbol\'s 512 canvas */',
        'export const WING_ROOTS = {',
    ]
    for sym, r in roots.items():
        lines.append(f"\t{sym}: {{ L: {{ x: {r['L'][0]:.1f}, y: {r['L'][1]:.1f} }}, R: {{ x: {r['R'][0]:.1f}, y: {r['R'][1]:.1f} }} }},")
    lines += ['} as const;', '']
    (APP / 'src/game/bustRig.ts').write_text('\n'.join(lines), encoding='utf-8')


if __name__ == '__main__':
    main()
