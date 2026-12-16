"""Build the Demon's jointed rig (v2) for the game from Jessica's green-screen layers.

Input:  art/demon/v2/source/*.jpg, each 2048 x 2048 on flat green (#00FF00). The body pieces share one canvas;
        the head, hair back and hair locks were made on a larger head canvas and are scaled onto the body here.
Output: src/assets/demon2/<piece>.webp, each cropped to what it shows, and src/game/demonRig2.ts, which says
        where each piece sits on the rig canvas and where every joint is (measured from the art, not typed in).

Run from apps/soul-fall:  python art/demon/v2/build_demon2.py      (needs numpy, scipy, Pillow)
"""
import json
import shutil
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

APP = Path(__file__).resolve().parents[3]
SRC = APP / 'art/demon/v2/source'
OUT = APP / 'src/assets/demon2'
QUALITY = 88

# The rig canvas: the same 876 x 1168 frame and foot line as the old rig, so every place that sizes her by
# height keeps her the same size. In source pixels it is this rectangle of the 2048 canvas:
CANVAS_W, CANVAS_H = 876, 1168
SRC_X0, SRC_Y0, SRC_W = 189, -81, 1671
S = CANVAS_W / SRC_W                       # source px -> rig px
# the pieces' pictures are saved TEX times their size on the rig canvas, so she stays sharp drawn large and
# on high-density screens (animation audit, Dec 16 2026); 1/S would be the source sheets' own resolution
TEX = 1.9
CX = 1024                                  # her centre line in source px

# head pieces: horn span 768 px on the head canvas -> 397 px on the body (the body layer's own head);
# horn tops at y 158 -> y 92 (18 px above the body layer's own head, so her neck shows above the
# collar as in the reference); centred on her centre line
HEAD_SCALE, HEAD_TOP_FROM, HEAD_TOP_TO = 397 / 768, 158, 92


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


def head_space(rgba: np.ndarray) -> np.ndarray:
    """Scale a head-canvas piece onto the body canvas."""
    im = Image.fromarray(rgba.astype(np.uint8), 'RGBA')
    size = round(2048 * HEAD_SCALE)
    small = im.resize((size, size), Image.LANCZOS)
    out = Image.new('RGBA', (2048, 2048))
    out.paste(small, (round(CX - CX * HEAD_SCALE), round(HEAD_TOP_TO - HEAD_TOP_FROM * HEAD_SCALE)), small)
    return np.asarray(out).astype(np.float32)


def head_point(x: float, y: float) -> tuple[float, float]:
    return CX + (x - CX) * HEAD_SCALE, HEAD_TOP_TO + (y - HEAD_TOP_FROM) * HEAD_SCALE


def side(rgba: np.ndarray, left: bool) -> np.ndarray:
    """One of a pair: the half left (picture left) or right of her centre line."""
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
    """Centre of the top `rows` rows of a piece: where a limb hangs from."""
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


def fade_above(rgba: np.ndarray, line: np.ndarray | float, soft: float) -> np.ndarray:
    """Hide everything above `line` (a y, or a y per column), with a soft edge."""
    out = rgba.copy()
    yy = np.arange(rgba.shape[0], dtype=np.float32)[:, None]
    out[..., 3] *= np.clip((yy - line) / soft, 0, 1)
    return out


def fade_below(rgba: np.ndarray, y: float, soft: float) -> np.ndarray:
    out = rgba.copy()
    yy = np.arange(rgba.shape[0], dtype=np.float32)[:, None]
    out[..., 3] *= np.clip((y - yy) / soft, 0, 1)
    return out


def glow(size: int = 512, rays: int = 28) -> Image.Image:
    """Her big-win light: a round red glow with soft rays, fully transparent well inside its edges, so
    it never shows a square however it is scaled or turned."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float64)
    c = (size - 1) / 2
    r = np.hypot(xx - c, yy - c) / c                      # 0 at the centre, 1 at the edge midpoints
    th = np.arctan2(yy - c, xx - c)
    rng = np.random.default_rng(7)
    ray = np.zeros_like(r)
    for a, w, k in zip(rng.uniform(-np.pi, np.pi, rays), rng.uniform(0.02, 0.06, rays), rng.uniform(0.5, 1, rays)):
        d = np.angle(np.exp(1j * (th - a)))
        ray = np.maximum(ray, k * np.exp(-(d / w) ** 2))
    core = np.clip(1 - r / 0.9, 0, 1) ** 2.2
    streak = ray * np.clip(1 - r / 0.95, 0, 1) ** 1.3 * 0.75
    a = np.clip(core + streak, 0, 1) * (r < 0.97)
    rgb = np.stack([np.full_like(r, 255), 50 + 110 * core, 25 + 70 * core ** 2], -1)
    out = np.dstack([rgb, a * 255]).clip(0, 255).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


FACES = ('blink', 'halfblink', 'shout', 'laugh', 'stern', 'sad')


def main():
    L = {n: key(n) for n in (
        'wing_L', 'wing_R', 'torso', 'tabard', 'thighs', 'knee_cops', 'shins', 'upper_arms',
        'forearms_open', 'forearms_fist', 'forearms_orb', 'pauldrons', 'head_short', 'hair_back',
        *(f'face_{f}' for f in FACES))}
    for n in ('head_short', 'hair_back', *(f'face_{f}' for f in FACES)):
        L[n] = head_space(L[n])

    pieces: dict[str, np.ndarray] = {}
    pieces['wingL'], pieces['wingR'] = L['wing_L'], L['wing_R']
    # hair_locks.jpg is not used: its strands came out small and joined at the top, so they sat on her
    # crown as a loop instead of framing her face (Jessica, 2026-12-14). hairBack gives the trailing sway.
    pieces['hairBack'], pieces['head'] = L['hair_back'], L['head_short']
    # her other faces: whole heads painted on the same canvas as head_short (Gemini, 2026-12-14), so each
    # swaps in for the head exactly. The head's neck below her collar is the same in all of them.
    for f in FACES:
        pieces['face' + f[0].upper() + f[1:]] = L[f'face_{f}']

    # the torso's neck stub stops at the collar: the head (drawn behind) shows its own neck there
    torso = fade_above(L['torso'], 440, 4)
    # ...and its own red neck inside the V of the collar comes out too, so her chin and neck from the
    # head layer show there (it covered her chin once the head sat at the reference height)
    rgb = torso[..., :3]
    skin = (rgb[..., 0] > 110) & (rgb[..., 0] - rgb[..., 1] > 45) & (rgb[..., 0] - rgb[..., 2] > 35) & (torso[..., 3] > 0.5)
    skin[530:] = False
    lab, _ = ndimage.label(skin)
    neck = lab == lab[450, CX]
    if lab[450, CX] and neck.sum() < 60000:
        soft = ndimage.gaussian_filter(neck.astype(np.float64), 1.2)
        torso[..., 3] *= 1 - np.clip(soft * 1.6, 0, 1)
    pieces['torso'] = torso

    # the tabard hangs from under the belt's V-plate (its bottom: 1050 on the centre line, 985 beside it)
    xx = np.arange(2048, dtype=np.float32)[None, :]
    belt = 985 + 65 * np.clip(1 - np.abs(xx - 1025) / 70, 0, 1)
    pieces['tabard'] = fade_above(L['tabard'], belt, 3)

    # thighs: only the armour, drawn over the torso's bare hips (the red skin above it is the torso's)
    th = L['thighs']
    rgb = th[..., :3]
    dark = ndimage.binary_opening((rgb.max(-1) < 110) & opaque(th), iterations=2)
    keep = np.zeros(dark.shape, bool)
    for x in range(2048):
        ys = np.nonzero(dark[:, x])[0]
        if len(ys):
            keep[max(0, ys[0] - 3):, x] = True
    keep = ndimage.binary_closing(keep, structure=np.ones((1, 15)))
    th = th.copy()
    th[..., 3] *= ndimage.gaussian_filter(keep.astype(np.float32), 1.0)

    joints: dict[str, tuple[float, float]] = {}
    for s, left in (('L', True), ('R', False)):
        thigh, cop, shin = side(th, left), side(L['knee_cops'], left), side(L['shins'], left)
        pieces[f'thigh{s}'], pieces[f'kneeCop{s}'], pieces[f'shin{s}'] = thigh, cop, shin
        joints[f'knee{s}'] = centroid(opaque(cop))
        hx, _ = top_cap(side(L['thighs'], left), 80)
        joints[f'hip{s}'] = (hx, 1080.0)

        fo, ff = side(L['forearms_open'], left), side(L['forearms_fist'], left)
        # each forearm layer came with a patch of elbow skin above the bracer, a shade off from the upper
        # arm: it read as a ring stuck on the elbow. Cut it off at the bracer's top edge, so the upper arm's
        # skin runs unbroken into the bracer, and turn the elbow just inside that edge (Jessica 2026-12-14)
        def bracer_top(fa: np.ndarray) -> int:
            armour = (fa[..., :3].max(-1) < 110) & opaque(fa)
            wide = np.nonzero(armour.sum(1) > 40)[0]
            return int(wide[0])
        def above_bracer_off(fa: np.ndarray, top: int) -> np.ndarray:
            fa = fa.copy()
            rgb = fa[..., :3]
            skin = (rgb[..., 0] > 100) & (rgb[..., 0] - rgb[..., 1] > 45) & opaque(fa)
            skin[top + 6:] = False
            fa[..., 3] *= 1 - ndimage.gaussian_filter(skin.astype(np.float32), 1.0).clip(0, 1)
            return fa
        bt = bracer_top(fo)
        fo, ff = above_bracer_off(fo, bt), above_bracer_off(ff, bracer_top(ff))
        pieces[f'forearm{s}'], pieces[f'fist{s}'] = fo, ff
        if not left:
            # her left hand (picture right) turned palm up, for holding the hellfire orb
            fh = side(L['forearms_orb'], left)
            pieces['forearmOrbR'] = above_bracer_off(fh, bracer_top(fh))
        ua = side(L['upper_arms'], left)
        jy = bt + 18
        cols = np.nonzero(opaque(ua)[bt - 10])[0]
        jx = float(cols.mean()) if len(cols) else top_cap(fo, 60)[0]
        joints[f'elbow{s}'] = (jx, float(jy))
        # the upper arm runs under the bracer and ends in a round cap about the elbow joint, so turning
        # about that point it stays covered by the bracer's top at any bend
        r = min(42.0, (cols[-1] - cols[0]) / 2 + 2) if len(cols) else 36.0
        yy, xx = np.mgrid[0:2048, 0:2048]
        cap = (yy < jy) | (np.hypot(xx - jx, yy - jy) < r)
        ua = ua.copy()
        ua[..., 3] *= ndimage.gaussian_filter(cap.astype(np.float32), 1.5)
        pieces[f'upperArm{s}'] = ua
        sx, sy = top_cap(ua, 70)
        joints[f'shoulder{s}'] = (sx, sy + 25)
        pieces[f'pauldron{s}'] = side(L['pauldrons'], left)
        joints[f'hand{s}'] = bottom_band(fo, 140)

    # wing roots: the knuckle where each wing meets her back (the 60 px of each wing nearest her)
    for s, wing in (('L', L['wing_L']), ('R', L['wing_R'])):
        m = opaque(wing)
        cols = np.nonzero(m.any(0))[0]
        band = np.zeros_like(m)
        if s == 'L':
            band[:, cols[-1] - 60:cols[-1] + 1] = m[:, cols[-1] - 60:cols[-1] + 1]
        else:
            band[:, cols[0]:cols[0] + 60] = m[:, cols[0]:cols[0] + 60]
        joints[f'wingRoot{s}'] = centroid(band)

    joints['neck'] = (CX, 452.0)                  # just inside the collar
    joints['hairRoot'] = head_point(CX, 300)      # the crown of her head
    joints['belt'] = (1025.0, 1000.0)
    joints['crown'] = head_point(CX, 160)         # above her horns: where the crown of fire floats
    joints['chest'] = (CX, 720.0)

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
        tw, th = max(1, round(crop.width * S * TEX)), max(1, round(crop.height * S * TEX))
        crop.resize((tw, th), Image.LANCZOS).save(OUT / f'{name}.webp', quality=QUALITY, alpha_quality=100, method=6)
        manifest[name] = {'x': round((box[0] - SRC_X0) * S, 1), 'y': round((box[1] - SRC_Y0) * S, 1), 'w': w, 'h': h}
    # the old rig's effects carry over unchanged (hellfire on her palm, the crown of fire, embers)
    for fx in ('hellfire', 'crown', 'ember'):
        shutil.copy(APP / f'src/assets/demon/{fx}.webp', OUT / f'{fx}.webp')
        w, h = Image.open(OUT / f'{fx}.webp').size
        manifest[fx] = {'x': 0, 'y': 0, 'w': w, 'h': h}
    # her big-win light, made here (the Angel's burst showed a square corner when tinted red)
    glow().save(OUT / 'glow.webp', quality=QUALITY, alpha_quality=100, method=6)
    manifest['glow'] = {'x': 0, 'y': 0, 'w': 512, 'h': 512}

    rig_joints = {k: {'x': round((x - SRC_X0) * S, 1), 'y': round((y - SRC_Y0) * S, 1)} for k, (x, y) in joints.items()}
    feet = (max(np.nonzero(opaque(pieces['shinL']).any(1))[0]) - SRC_Y0) * S / CANVAS_H

    ts = [
        '// GENERATED by art/demon/v2/build_demon2.py from the Demon\'s green-screen layers. Re-run it after changing them.',
        '// Each piece is cropped to what it shows; x, y place it on the rig canvas (top-left), in pixels.',
        '// Joints are measured from the art: the point each piece turns about, on the same canvas.',
        f'export const DEMON2_CANVAS = {{ width: {CANVAS_W}, height: {CANVAS_H} }} as const;',
        f'/** her soles, as a share of the canvas height */',
        f'export const DEMON2_FEET = {feet:.4f};',
        '',
        'export const DEMON2_PIECES = ' + json.dumps(manifest, indent='\t') + ' as const;',
        '',
        'export const DEMON2_JOINTS = ' + json.dumps(rig_joints, indent='\t') + ' as const;',
        '',
        'export type Demon2Piece = keyof typeof DEMON2_PIECES;',
        '',
        "const urls = import.meta.glob('../assets/demon2/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;",
        '',
        '/** engine assets: one sprite per piece, keyed demon2.<piece> */',
        'export const demon2Art = Object.fromEntries(',
        '\tObject.keys(DEMON2_PIECES).map((k) => [',
        '\t\t`demon2.${k}`,',
        "\t\t{ type: 'sprite' as const, src: urls[`../assets/demon2/${k}.webp`] },",
        '\t]),',
        ');',
        '',
    ]
    (APP / 'src/game/demonRig2.ts').write_text('\n'.join(ts), encoding='utf-8')
    total = sum(f.stat().st_size for f in OUT.glob('*.webp'))
    print(f'{len(manifest)} pieces, {total / 1e6:.2f} MB, feet at {feet:.3f}')
    for k, v in rig_joints.items():
        print(f'  {k:12s} {v["x"]:7.1f} {v["y"]:7.1f}')


if __name__ == '__main__':
    main()
