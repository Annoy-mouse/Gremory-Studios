"""Build the Angel (H1) and Demon (H2) symbols from their new jointed rigs (art/angel/v2, art/demon/v2).

Input:  src/assets/angel2/*.webp, src/game/angelRig2.ts   the Angel's rig pieces and where they sit
        src/assets/demon2/*.webp, src/game/demonRig2.ts   the Demon's
Output: art/symbols/H1.png, H2.png                the symbols' source art for `soul art` (512, transparent);
                                                  the old ones are moved to art/symbols/_old/rev7_replaced/
        src/assets/symbolfx/rig/<angel|demon>_bust.png, _bust_grin.png, _wingL.png, _wingR.png
                                                  the parts SymbolSprite.svelte moves on a win, on the same
                                                  512 canvas: the bust, the bust with the win face, each wing
        src/game/bustRig.ts                       where each wing joins the shoulder (WING_ROOTS)

Each symbol is the figure's head and chest as the rig stands at rest (arms down), fading out below the
chest, with the wings shrunk about their roots so the whole spread fits, like the old symbols. The whole
thing fills FILL of the canvas, centred (symbolFx.ts scales it like the royals).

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
FILL = 0.80

FIGURES = {
    # symbol: (name, rig prefix, asset folder, body layers back to front, win face, wing scale,
    #          how far below the chest joint the bust fades out (rig px), the fade's length, how far the wings
    #          are raised (rig px: the rig's wings hang from mid-back, the symbol's rise above the shoulders))
    'H1': ('angel', 'ANGEL2', 'angel2',
           ['head', 'body', 'upperArmR', 'forearmR', 'upperArmL', 'forearmL'],
           ('head', 'faceSmile'), 0.62, 110, 90, 0),
    'H2': ('demon', 'DEMON2', 'demon2',
           ['hairBack', 'torso', 'faceStern', 'upperArmL', 'forearmL', 'upperArmR', 'forearmR', 'pauldronL', 'pauldronR'],
           ('faceStern', 'faceLaugh'), 0.62, 90, 90, 0),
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


def main():
    old = SYM / '_old/rev7_replaced'
    old.mkdir(parents=True, exist_ok=True)
    roots = {}
    for sym, (name, prefix, folder, body_names, (rest, win), ws, below, fade, raise_) in FIGURES.items():
        if (SYM / f'{sym}.png').exists() and not (old / f'{sym}.png').exists():
            shutil.copy(SYM / f'{sym}.png', old / f'{sym}.png')
        canvas, pieces, J = manifest(prefix, folder)
        cut = J['chest']['y'] + below
        body = fade_below(layer(canvas, pieces, folder, body_names), cut - fade, fade)
        grin = fade_below(layer(canvas, pieces, folder, [win if n == rest else n for n in body_names]), cut - fade, fade)
        wings = {}
        for s in 'LR':
            r = J[f'wingRoot{s}']
            w = scaled_about(layer(canvas, pieces, folder, [f'wing{s}']), ws, r['x'], r['y'])
            up = Image.new('RGBA', w.size)
            up.paste(w, (0, -raise_), w)
            # the wings fade out a little below the bust, as the body does (the Angel's reach his knees)
            wings[s] = fade_below(up, cut, fade * 1.5)
        # fit everything (body and both wings) into FILL of the cell, centred
        x0, y0, x1, y1 = bbox(body, wings['L'], wings['R'])
        k = FILL * CELL / max(x1 - x0, y1 - y0)
        dx, dy = CELL / 2 - (x0 + x1) / 2 * k, CELL / 2 - (y0 + y1) / 2 * k

        def to_cell(im: Image.Image) -> Image.Image:
            small = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
            out = Image.new('RGBA', (CELL, CELL))
            out.paste(small, (round(dx), round(dy)), small)
            return out

        parts = {'bust': to_cell(body), 'bust_grin': to_cell(grin), 'wingL': to_cell(wings['L']), 'wingR': to_cell(wings['R'])}
        for n, im in parts.items():
            im.save(RIG_OUT / f'{name}_{n}.png', optimize=True)
        full = Image.alpha_composite(Image.alpha_composite(parts['wingL'], parts['wingR']), parts['bust'])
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
