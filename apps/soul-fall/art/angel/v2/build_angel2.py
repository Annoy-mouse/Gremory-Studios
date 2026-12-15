"""Build the Angel's jointed rig (v2) for the game from Jessica's green-screen layers (Gemini, 2026-12-14).

Input:  art/angel/v2/source/*.jpg, each 1932 x 1932 on flat green (#00FF00), all on one canvas.
Output: src/assets/angel2/<piece>.webp, each cropped to what it shows, and src/game/angelRig2.ts, which says
        where each piece sits on the rig canvas and where every joint is (measured from the art).

Not used: hair_back.jpg (long hair; his head has short hair, as in his reference, so it read as another
character), upper_arms_plated.jpg (the pauldrons and gauntlets already cover it), wing_b.jpg (smaller than
wing_a and a different shape: wing_a mirrored gives a matched pair).

Run from apps/soul-fall:  python art/angel/v2/build_angel2.py      (needs numpy, scipy, Pillow)
"""
import json
import shutil
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

APP = Path(__file__).resolve().parents[3]
SRC = APP / 'art/angel/v2/source'
OUT = APP / 'src/assets/angel2'
QUALITY = 88

# The rig canvas keeps the old rig's 832 x 1248 frame and foot line (93.5% down), so every place that
# sizes him by height keeps him about the same size. In source pixels it is this rectangle:
CANVAS_W, CANVAS_H = 832, 1248
S = 0.54                                   # source px -> rig px
CX = 965                                   # his centre line in source px
LEG_DROP = 250                             # the legs came drawn too high: most of them hid under the torso
TABARD_DROP = 150                          # ...and the tabard with them, so it ends a third down his shins
FEET_SRC = 1868 + LEG_DROP
SRC_W = CANVAS_W / S
SRC_X0 = CX - SRC_W / 2
SRC_Y0 = FEET_SRC - CANVAS_H * 0.935 / S

NECK_FADE = 812                            # where his neck meets the collar's top edge
FACES = ('glow', 'stern', 'sad', 'smile', 'shout', 'narrow', 'blink')


def key(name: str) -> np.ndarray:
    """RGBA float array from a green-screen layer: green removed, green spill on the edge taken out."""
    a = np.asarray(Image.open(SRC / f'{name}.jpg').convert('RGB')).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    green = (g > 120) & (g - r > 55) & (g - b > 55)
    fg = ndimage.binary_opening(~green, iterations=1)
    lab, n = ndimage.label(fg)
    sizes = ndimage.sum(fg, lab, range(1, n + 1))
    fg = np.isin(lab, 1 + np.where(sizes > 400)[0])
    alpha = ndimage.gaussian_filter(fg.astype(np.float32), 0.6)
    m = np.maximum(r, b)
    a[..., 1] = np.where(g > m, m, g)
    return np.dstack([a.astype(np.float32), alpha * 255])


def shift(rgba: np.ndarray, dy: int) -> np.ndarray:
    """Move a layer down by dy px, growing the canvas downward as needed."""
    h, w = rgba.shape[:2]
    out = np.zeros((h + dy, w, 4), np.float32)
    out[dy:] = rgba
    return out


def pad(rgba: np.ndarray, h: int) -> np.ndarray:
    if rgba.shape[0] >= h:
        return rgba
    out = np.zeros((h, rgba.shape[1], 4), np.float32)
    out[:rgba.shape[0]] = rgba
    return out


def mirror(rgba: np.ndarray) -> np.ndarray:
    """Mirror a layer about his centre line."""
    w = rgba.shape[1]
    xs = np.arange(w)
    src = np.clip(2 * CX - xs, 0, w - 1)
    out = rgba[:, src].copy()
    out[:, (2 * CX - xs < 0) | (2 * CX - xs >= w), 3] = 0
    return out


def side(rgba: np.ndarray, left: bool) -> np.ndarray:
    """One of a pair: the half left (picture left) or right of his centre line."""
    out = rgba.copy()
    if left:
        out[:, CX:, 3] = 0
    else:
        out[:, :CX, 3] = 0
    return out


def opaque(rgba: np.ndarray) -> np.ndarray:
    return rgba[..., 3] > 128


def centroid(mask: np.ndarray) -> tuple[float, float]:
    ys, xs = np.nonzero(mask)
    return float(xs.mean()), float(ys.mean())


def top_cap(rgba: np.ndarray, rows: int = 60) -> tuple[float, float]:
    m = opaque(rgba)
    y0 = int(np.nonzero(m.any(1))[0][0])
    band = np.zeros_like(m)
    band[y0:y0 + rows] = m[y0:y0 + rows]
    return centroid(band)


def bottom_band(rgba: np.ndarray, rows: int) -> tuple[float, float]:
    m = opaque(rgba)
    y1 = int(np.nonzero(m.any(1))[0][-1])
    band = np.zeros_like(m)
    band[y1 - rows:y1 + 1] = m[y1 - rows:y1 + 1]
    return centroid(band)


def main():
    L = {n: key(n) for n in (
        'wing_a', 'torso', 'tabard', 'legs', 'upper_arms', 'pauldrons', 'forearms_open', 'forearms_fist',
        'forearms_reach', 'head_short', *(f'face_{f}' for f in FACES))}
    H = FEET_SRC + 40
    for n in L:
        L[n] = pad(L[n], H)
    L['legs'] = shift(L['legs'], LEG_DROP)[:H]
    L['tabard'] = shift(L['tabard'], TABARD_DROP)[:H]

    pieces: dict[str, np.ndarray] = {}
    pieces['wingL'], pieces['wingR'] = L['wing_a'], mirror(L['wing_a'])
    # the head draws in front of the torso (the torso's collar is solid inside, so a head behind it would
    # be hidden): his neck fades out at the collar line, and the collar shows below his chin
    def neck_off(rgba: np.ndarray) -> np.ndarray:
        out = rgba.copy()
        yy = np.arange(out.shape[0], dtype=np.float32)[:, None]
        out[..., 3] *= np.clip((NECK_FADE - yy) / 22, 0, 1)
        return out
    pieces['head'] = neck_off(L['head_short'])
    # his other faces: whole heads on the same canvas as head_short, so each swaps in exactly
    for f in FACES:
        pieces['face' + f[0].upper() + f[1:]] = neck_off(L[f'face_{f}'])

    # the torso: the round bulbs under the hip plates come off (the legs show there instead); the centre
    # plate, which hangs lower, stays
    torso = L['torso'].copy()
    yy, xx = np.mgrid[0:H, 0:torso.shape[1]]
    keep = (yy < 1350) | (np.abs(xx - CX) < 72)
    torso[..., 3] *= ndimage.gaussian_filter(keep.astype(np.float32), 2.0)
    pieces['torso'] = torso
    pieces['tabard'] = L['tabard']

    joints: dict[str, tuple[float, float]] = {}
    for s, left in (('L', True), ('R', False)):
        leg = side(L['legs'], left)
        pieces[f'leg{s}'] = leg
        hx, hy = top_cap(leg, 80)
        joints[f'hip{s}'] = (hx, hy)

        fo, ff = side(L['forearms_open'], left), side(L['forearms_fist'], left)
        pieces[f'forearm{s}'], pieces[f'fist{s}'] = fo, ff
        if left:
            # his right hand (picture left) reaching out palm up: it holds the Golden Soul
            pieces['reachL'] = side(L['forearms_reach'], True)
        ua = side(L['upper_arms'], left)
        fx, fy = top_cap(fo, 40)
        jy = fy + 10
        cols = np.nonzero(opaque(ua)[int(jy)])[0]
        jx = float(cols.mean()) if len(cols) else fx
        joints[f'elbow{s}'] = (jx, float(jy))
        # the upper arm ends in a round cap about the elbow, so at any bend it stays under the gauntlet
        r = min(48.0, (cols[-1] - cols[0]) / 2 + 2) if len(cols) else 40.0
        cap = (yy < jy) | (np.hypot(xx - jx, yy - jy) < r)
        ua = ua.copy()
        ua[..., 3] *= ndimage.gaussian_filter(cap.astype(np.float32), 1.5)
        pieces[f'upperArm{s}'] = ua
        sx, sy = top_cap(ua, 70)
        joints[f'shoulder{s}'] = (sx, sy + 30)
        pieces[f'pauldron{s}'] = side(L['pauldrons'], left)
        joints[f'hand{s}'] = bottom_band(fo, 120)
    # the open palm of the reaching hand: where the soul rests
    m = opaque(pieces['reachL'])
    xs = np.nonzero(m.any(0))[0]
    band = np.zeros_like(m)
    band[:, xs[0]:xs[0] + 140] = m[:, xs[0]:xs[0] + 140]
    px, py = centroid(band)
    joints['palm'] = (px + 10, py - 70)

    for s in ('L', 'R'):
        m = opaque(pieces[f'wing{s}'])
        cols = np.nonzero(m.any(0))[0]
        band = np.zeros_like(m)
        if s == 'L':
            band[:, cols[-1] - 60:cols[-1] + 1] = m[:, cols[-1] - 60:cols[-1] + 1]
        else:
            band[:, cols[0]:cols[0] + 60] = m[:, cols[0]:cols[0] + 60]
        joints[f'wingRoot{s}'] = centroid(band)

    joints['neck'] = (CX, 790.0)                  # just inside the collar
    joints['halo'] = (CX, 300.0)                  # above his hair
    joints['belt'] = (CX, 1080.0)
    joints['chest'] = (CX, 900.0)

    # ---- write the runtime pieces ----
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)
    manifest = {}
    for name, rgba in pieces.items():
        im = Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), 'RGBA')
        box = im.getchannel('A').point(lambda a: 255 if a > 4 else 0).getbbox()
        crop = im.crop(box)
        w, h = max(1, round(crop.width * S)), max(1, round(crop.height * S))
        crop.resize((w, h), Image.LANCZOS).save(OUT / f'{name}.webp', quality=QUALITY, alpha_quality=100, method=6)
        manifest[name] = {'x': round((box[0] - SRC_X0) * S, 1), 'y': round((box[1] - SRC_Y0) * S, 1), 'w': w, 'h': h}
    # the old rig's effects carry over unchanged (halo, light burst, feathers, the Golden Soul)
    for fx in ('halo', 'burst', 'feather', 'soul'):
        shutil.copy(APP / f'src/assets/angel/{fx}.webp', OUT / f'{fx}.webp')
        w, h = Image.open(OUT / f'{fx}.webp').size
        manifest[fx] = {'x': 0, 'y': 0, 'w': w, 'h': h}

    rig_joints = {k: {'x': round((x - SRC_X0) * S, 1), 'y': round((y - SRC_Y0) * S, 1)} for k, (x, y) in joints.items()}
    feet = (FEET_SRC - SRC_Y0) * S / CANVAS_H

    ts = [
        "// GENERATED by art/angel/v2/build_angel2.py from the Angel's green-screen layers. Re-run it after changing them.",
        '// Each piece is cropped to what it shows; x, y place it on the rig canvas (top-left), in pixels.',
        '// Joints are measured from the art: the point each piece turns about, on the same canvas.',
        f'export const ANGEL2_CANVAS = {{ width: {CANVAS_W}, height: {CANVAS_H} }} as const;',
        '/** his soles, as a share of the canvas height */',
        f'export const ANGEL2_FEET = {feet:.4f};',
        '',
        'export const ANGEL2_PIECES = ' + json.dumps(manifest, indent='\t') + ' as const;',
        '',
        'export const ANGEL2_JOINTS = ' + json.dumps(rig_joints, indent='\t') + ' as const;',
        '',
        'export type Angel2Piece = keyof typeof ANGEL2_PIECES;',
        '',
        "const urls = import.meta.glob('../assets/angel2/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;",
        '',
        '/** engine assets: one sprite per piece, keyed angel2.<piece> */',
        'export const angel2Art = Object.fromEntries(',
        '\tObject.keys(ANGEL2_PIECES).map((k) => [',
        '\t\t`angel2.${k}`,',
        "\t\t{ type: 'sprite' as const, src: urls[`../assets/angel2/${k}.webp`] },",
        '\t]),',
        ');',
        '',
    ]
    (APP / 'src/game/angelRig2.ts').write_text('\n'.join(ts), encoding='utf-8')
    total = sum(f.stat().st_size for f in OUT.glob('*.webp'))
    print(f'{len(manifest)} pieces, {total / 1e6:.2f} MB, feet at {feet:.3f}')
    for k, v in rig_joints.items():
        print(f'  {k:12s} {v["x"]:7.1f} {v["y"]:7.1f}')


if __name__ == '__main__':
    main()
