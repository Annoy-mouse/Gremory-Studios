"""The Angel (H1), the Demon (H2) and the x500 Wild (W500) from Jessica's painted Batch 5 art (Dec 16 2026).

Input (art/symbols/_source/batch5, 2048 x 2048 on green):
    angel_rest.jpg, angel_win.jpg, angel_wings.jpg     the Angel's bust at rest, shouting, and his wings alone
    demon_rest.jpg, demon_win.jpg, demon_wings.jpg     the Demon's bust smirking, laughing, and her wings alone
    W500.jpg                                           the x500 Wild
Output:
    art/symbols/H1.png, H2.png, W500.png               the symbols for `soul art` (512, transparent)
    src/assets/symbolfx/rig/<angel|demon>_bust.png, _bust_grin.png, _wingL.png, _wingR.png
        the parts SymbolSprite.svelte moves on a win: the bust without its wings, the same with the win face,
        and each wing on a 768 canvas with the 512 cell in its middle (so a beat can pass the cell's edge)
    src/game/bustRig.ts                                where each wing joins the shoulder (WING_ROOTS)

The three pictures of each figure line up to within a pixel, so the bust without wings is the resting bust
less every pixel that matches the wings-alone picture (what's left is the figure in front of the wings).

Run from apps/soul-fall:  python art/symbols/build_bust_art.py
Then, from the repo root:  node soul/cli.mjs art soul-fall --install
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

APP = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(APP / 'art/fx'))
from build_moment_fx import unmix  # noqa: E402  the green keyer used for all of Jessica's art

SRC = APP / 'art/symbols/_source/batch5'
SYM = APP / 'art/symbols'
RIG_OUT = APP / 'src/assets/symbolfx/rig'
CELL = 512
WING_CANVAS = 768
FADE = 0.07        # the bottom of the bust fades out over this share of the cell (the arms are cut there)
WILD_BOX = (58, 82, 455, 434)   # where W2 / W3 / W5 / W10 sit in their cell: W500 fills the same box


def keyed(name: str) -> np.ndarray:
    return np.asarray(unmix(Image.open(SRC / f'{name}.jpg'))).astype(np.float32)


def to_cell(a: np.ndarray, size: int = CELL, off: int = 0) -> Image.Image:
    """The 2048 picture shrunk to the 512 cell, on a size x size canvas with the cell at off."""
    im = Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA').resize((CELL, CELL), Image.LANCZOS)
    out = Image.new('RGBA', (size, size))
    out.alpha_composite(im, (off, off))
    return out


def fade_bottom(a: np.ndarray, y0: int) -> np.ndarray:
    """Fade alpha out from y0 down to the first row where nothing is left of the figure."""
    a = a.copy()
    h = a.shape[0]
    ramp = np.clip(1 - (np.arange(h) - y0) / (h - y0), 0, 1)[:, None]
    a[..., 3] *= ramp
    return a


def body_mask(rest: np.ndarray, wings: np.ndarray) -> np.ndarray:
    """The pixels of the resting bust that are the figure, not its wings (0..1, soft edge)."""
    ra, wa = rest[..., 3] > 128, wings[..., 3] > 128
    diff = np.abs(rest[..., :3] - wings[..., :3]).mean(2)
    body = ra & (~wa | (diff > 38))
    body = ndimage.binary_opening(body, iterations=3)             # no speckles where the wings differ by noise
    lab, n = ndimage.label(body)
    sizes = ndimage.sum(body, lab, range(1, n + 1))
    body = np.isin(lab, 1 + np.flatnonzero(sizes > 0.02 * sizes.max()))
    body = ndimage.binary_fill_holes(body)
    body = ndimage.binary_closing(body, iterations=4)
    soft = ndimage.gaussian_filter(body.astype(np.float32), 1.5)
    return np.minimum(soft, rest[..., 3] / 255)


def wing_root(wings: np.ndarray, side: str) -> tuple[float, float]:
    """Where a wing meets the shoulder, in the 2048 picture: its innermost reach, at the middle of that edge."""
    a = wings[..., 3] > 128
    half = a.shape[1] // 2
    ys, xs = np.nonzero(a[:, :half] if side == 'L' else a[:, half:])
    if side == 'R':
        xs = xs + half
    edge = xs.max() if side == 'L' else xs.min()
    near = np.abs(xs - edge) < 60
    return float(edge), float(ys[near].mean())


def figure(sym: str, name: str) -> dict:
    rest, win, wings = keyed(f'{name}_rest'), keyed(f'{name}_win'), keyed(f'{name}_wings')
    y0 = int(rest.shape[0] * (1 - FADE))
    body = body_mask(rest, wings)
    # the win face may glow a little past the resting outline (her eyes flare): keep what the win picture adds
    extra = (win[..., 3] > 128) & ~(rest[..., 3] > 128) & ~(wings[..., 3] > 128)
    win_body = np.maximum(body, ndimage.gaussian_filter(extra.astype(np.float32), 1.0))
    parts = {}
    for key, img, m in (('bust', rest, body), ('bust_grin', win, np.minimum(win_body, win[..., 3] / 255))):
        a = img.copy()
        a[..., 3] = m * 255
        parts[key] = to_cell(fade_bottom(a, y0))
    roots = {}
    half = wings.shape[1] // 2
    k = CELL / rest.shape[0]
    m = (WING_CANVAS - CELL) // 2
    for s in 'LR':
        a = wings.copy()
        if s == 'L':
            a[:, half:, 3] = 0
        else:
            a[:, :half, 3] = 0
        parts[f'wing{s}'] = to_cell(fade_bottom(a, y0), WING_CANVAS, m)
        x, y = wing_root(wings, s)
        roots[s] = (x * k, y * k)
    for key, im in parts.items():
        im.save(RIG_OUT / f'{name}_{key}.png', optimize=True)
    # the symbol itself: the resting picture as painted
    to_cell(fade_bottom(rest, y0)).save(SYM / f'{sym}.png', optimize=True)
    print(sym, 'roots', {s: tuple(round(v, 1) for v in r) for s, r in roots.items()})
    return roots


def wild_500():
    a = keyed('W500')
    im = Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')
    im = im.crop(im.getchannel('A').getbbox())
    x0, y0, x1, y1 = WILD_BOX
    k = min((x1 - x0) / im.width, (y1 - y0) / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    out = Image.new('RGBA', (CELL, CELL))
    out.alpha_composite(im, ((x0 + x1 - im.width) // 2, (y0 + y1 - im.height) // 2))
    out.save(SYM / 'W500.png', optimize=True)
    print('W500', out.getchannel('A').getbbox())


def main():
    roots = {'H1': figure('H1', 'angel'), 'H2': figure('H2', 'demon')}
    wild_500()
    lines = [
        "// GENERATED by art/symbols/build_bust_art.py from Jessica's Batch 5 busts. Re-run it after changing them.",
        "/** where each wing joins the shoulder, in the symbol's 512 canvas */",
        'export const WING_ROOTS = {',
    ]
    for sym, r in roots.items():
        lines.append(f"\t{sym}: {{ L: {{ x: {r['L'][0]:.1f}, y: {r['L'][1]:.1f} }}, R: {{ x: {r['R'][0]:.1f}, y: {r['R'][1]:.1f} }} }},")
    lines += ['} as const;', '']
    (APP / 'src/game/bustRig.ts').write_text('\n'.join(lines), encoding='utf-8')


if __name__ == '__main__':
    main()
