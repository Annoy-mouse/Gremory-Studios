"""Build the Angel's jointed rig (AngelRig.svelte) from his original layers, the ones that match Jessica's
full-figure painting (src/assets/angel, built by build_angel.py from Soul_Fall_Angel_layers).

Why these layers: the first jointed rig (art/angel/v2, Gemini pieces drawn one by one) came out with a
head too big, arms too short and wings too wide, because every piece was drawn at its own size
(Jessica, 2026-12-15: "these are really really bad"). These layers are all cut from the one painting,
so they line up as painted; this script only cuts the arms at the elbow and names the pieces.

Input:  src/assets/angel/*.webp and src/game/angelRig.ts (832 x 1248, all on one canvas)
Output: src/assets/angel2/*.webp and src/game/angelRig2.ts (the pieces the rig draws, same names as
        before so the rig's code is unchanged where it can be)

  body                       torso, belt, tabard and legs (no head, no arms)
  head, faceStern/Smile/Shout/Sad   his head, and his four expressions painted on the same head
  faceGlow, faceBlink        his head with blazing eyes / closed eyes (the overlays put on the head)
  upperArmL/R, forearmL/R    each arm cut at the elbow (L = picture left, his right arm, in front)
  fistL/R                    the forearms clenched; reachR: his left forearm held out, palm up (the soul)
  wingL/R, halo, soul, burst, feather

Run from apps/soul-fall:  python art/angel/build_angel_jointed.py   (needs numpy, scipy, Pillow)
"""
import json
import re
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

APP = Path(__file__).resolve().parents[2]
SRC = APP / 'src/assets/angel'
OUT = APP / 'src/assets/angel2'
W, H = 832, 1248
ELBOW_Y = 520          # the top of the gauntlet's cuff, where the arm bends
CUFF_RISE = 40         # how far above it the cuff's pointed top can reach
QUALITY = 90

P = json.loads(re.search(r'ANGEL_PIECES = (\{.*?\n\}) as const',
                         (APP / 'src/game/angelRig.ts').read_text(encoding='utf-8'), re.S).group(1))


def clean(a: np.ndarray) -> np.ndarray:
    """Drop the stray specks the original layers carry far from the art (they made every piece
    canvas-sized): keep only the parts of 50 px or more, and the soft edge right around them."""
    m = a[..., 3] > 40
    lab, n = ndimage.label(m)
    if n:
        sizes = ndimage.sum(m, lab, range(1, n + 1))
        m = np.isin(lab, 1 + np.nonzero(sizes >= 50)[0])
    a = a.copy()
    a[~ndimage.binary_dilation(m, iterations=3), 3] = 0
    return a


def soften_edges(im: Image.Image, round_: bool) -> Image.Image:
    """Fade a picture's alpha to 0 at its edges: in an ellipse from 70% of the way out (round_), or
    over the outer 15% of each border."""
    a = np.asarray(im).astype(np.float32)
    h, w = a.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    u, v = (x + 0.5) / w * 2 - 1, (y + 0.5) / h * 2 - 1
    if round_:
        k = np.clip((1 - np.hypot(u, v)) / 0.3, 0, 1)
    else:
        k = np.clip((1 - np.abs(u)) / 0.15, 0, 1) * np.clip((1 - np.abs(v)) / 0.15, 0, 1)
    a[..., 3] *= k * k * (3 - 2 * k)
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')



# where the smooth expression heads sit on the canvas, and their eyes (canvas pixels, measured from exprStern)
FACE_X, FACE_Y = 333, 142
EYES = ((FACE_X + 56, FACE_Y + 89), (FACE_X + 100, FACE_Y + 89))


def eye_mask(rx: float, ry: float, soft: float) -> np.ndarray:
    """0-1 mask of two soft ellipses, one over each eye."""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    m = np.zeros((H, W), np.float32)
    for ex, ey in EYES:
        d = np.sqrt(((xx - ex) / rx) ** 2 + ((yy - ey) / ry) ** 2)
        m = np.maximum(m, np.clip((1 + soft - d) / soft, 0, 1))
    return m


def smooth_blink(stern: np.ndarray, sad: np.ndarray) -> np.ndarray:
    """The stern head with the sad head's closed eyelids (only the eyes, not its brows or mouth)."""
    m = eye_mask(17, 7.5, 0.6)[..., None] * (sad[..., 3:4] > 0)
    out = stern.astype(np.float32)
    out[..., :3] = out[..., :3] * (1 - m) + sad[..., :3].astype(np.float32) * m
    return out.clip(0, 255).astype(np.uint8)


def smooth_glow(stern: np.ndarray) -> np.ndarray:
    """The stern head with blazing eyes: a white-gold core over each eye in a wider gold glow,
    stretched sideways like the original faceBlaze layer. Light is added (screen), so the face shows through."""
    core = eye_mask(8, 3.8, 0.7)
    halo = eye_mask(13, 5.5, 1.0) * 0.6
    streak = eye_mask(24, 1.6, 0.8) * 0.35
    out = stern.astype(np.float32) / 255
    inside = (stern[..., 3:4] > 0)
    for light, colour in ((halo, (1.0, 0.72, 0.28)), (streak, (1.0, 0.85, 0.45)), (core, (1.0, 0.98, 0.86))):
        add = light[..., None] * np.array(colour, np.float32) * inside
        out[..., :3] = 1 - (1 - out[..., :3]) * (1 - add)
    return (out * 255).clip(0, 255).astype(np.uint8)

def full(name: str) -> np.ndarray:
    """A layer on the whole canvas, as RGBA, without stray specks."""
    im = Image.open(SRC / f'{name}.webp').convert('RGBA')
    c = Image.new('RGBA', (W, H))
    c.paste(im, (P[name]['x'], P[name]['y']) if name in P else (0, 0))
    return clean(np.asarray(c))


def over(*layers: np.ndarray) -> np.ndarray:
    out = Image.new('RGBA', (W, H))
    for a in layers:
        out = Image.alpha_composite(out, Image.fromarray(a))
    return np.asarray(out).copy()


def rows(a: np.ndarray, y0: int, y1: int) -> np.ndarray:
    b = a.copy()
    b[:y0, :, 3] = 0
    b[y1:, :, 3] = 0
    return b


def cuff_line(a: np.ndarray) -> np.ndarray:
    """Per column, the row where the gauntlet starts: the first coloured pixel at or below ELBOW_Y - CUFF_RISE
    (the chainmail above it is grey; the cuff is bronze and its gem blue, both coloured)."""
    top = ELBOW_Y - CUFF_RISE
    rgb = a[..., :3].astype(int)
    bronze = (rgb.max(-1) - rgb.min(-1) > 40) & (a[..., 3] > 128)
    cut = np.full(W, top + 60)                     # no cuff in this column (top + 60 marks it)
    for c in range(W):
        hits = np.nonzero(bronze[top:top + 60, c])[0]
        if len(hits):
            cut[c] = top + hits[0]
    return cut


def upper_arm(a: np.ndarray, elbow: dict) -> np.ndarray:
    """The arm above the cuff, exactly as painted, so at rest it and the forearm make the painting again
    (Jessica, 2026-12-15: rebuilt mail looked like "layers of chain mail"). Under the cuff, where only a bent
    elbow shows it, the mail is filled in from the clean rows just above and ends in a round cap about the
    elbow joint, so no square corner or leftover cuff shows however far the elbow bends."""
    top = ELBOW_Y - CUFF_RISE
    period = 24                                    # rows of clean mail repeated downward, under the cuff only
    cut = cuff_line(a)
    xs = np.nonzero(a[top - 2, :, 3] > 200)[0]
    x0, x1 = xs.min(), xs.max() + 1
    r = (x1 - x0) / 2
    b = a.copy()
    rows = np.arange(H)[:, None]
    b[..., 3] = np.where(rows < cut[None, :], b[..., 3], 0)
    # from the cuff's top down, only the mail itself (the cuff's painted outline beside it goes)
    b[top:, :max(x0 - 2, 0), 3] = 0
    b[top:, x1 + 2:, 3] = 0
    for y in range(top, min(H, int(elbow['y'] + r) + 2)):
        src = top - period + (y - top) % period
        fill = a[src, x0:x1].copy()
        if y >= elbow['y']:
            x = np.arange(x0, x1)
            k = np.clip((r - np.hypot(x - elbow['x'], y - elbow['y'])) / 2 + 0.5, 0, 1)
            fill[:, 3] = (fill[:, 3] * k).astype(np.uint8)
        under = y >= cut[x0:x1]                    # only where the cuff covers it at rest
        b[y, x0:x1][under] = fill[under]
    return b


def gauntlet(a: np.ndarray) -> np.ndarray:
    """The forearm from the top of its gauntlet's cuff down (cuff_line): the grey chainmail above it stays
    with the upper arm, so none of it turns with the forearm out of line with the rest."""
    top = ELBOW_Y - CUFF_RISE
    cut = cuff_line(a)
    b = a.copy()
    b[:top, :, 3] = 0
    for c in range(W):
        b[top:cut[c], c, 3] = 0
        if cut[c] < top + 60 and b[cut[c], c, 3]:
            b[cut[c], c, 3] //= 2                  # a 1 px soft edge on the cuff's rim
    return b


def mid_x(a: np.ndarray, y: int) -> float:
    xs = np.nonzero(a[y, :, 3] > 200)[0]
    return float((xs.min() + xs.max()) / 2)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for f in OUT.glob('*.webp'):
        f.unlink()
    pieces, joints = {}, {}

    def save(name: str, a: np.ndarray):
        m = a[..., 3] > 0
        ys, xs = np.nonzero(m)
        x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        Image.fromarray(a[y0:y1, x0:x1]).save(OUT / f'{name}.webp', quality=QUALITY, alpha_quality=100, method=6)
        pieces[name] = {'x': int(x0), 'y': int(y0), 'w': int(x1 - x0), 'h': int(y1 - y0)}

    # his faces: the four smooth expression heads, placed as rigFaces.ts places them. His resting face is
    # the smooth stern one, and his blink and blazing eyes are made from the smooth heads too, so every face
    # he shows is the same painting (Jessica, 2026-12-28: the original painted head looked too different
    # from his animated faces). The original head, faceBlaze and faceBlink layers are no longer used.
    expr = {}
    for name, src in [('faceStern', 'exprStern'), ('faceSmile', 'exprSmile'), ('faceShout', 'exprShout'), ('faceSad', 'exprSad')]:
        im = Image.open(SRC / f'{src}.webp').convert('RGBA')
        c = Image.new('RGBA', (W, H))
        c.paste(im, (FACE_X, FACE_Y))
        expr[name] = clean(np.asarray(c))
        save(name, expr[name])
    save('head', expr['faceStern'])
    save('faceBlink', smooth_blink(expr['faceStern'], expr['faceSad']))
    save('faceGlow', smooth_glow(expr['faceStern']))

    save('body', full('body'))
    save('wingL', full('wingL'))
    save('wingR', full('wingR'))

    # the arms, cut at the elbow. L = picture left (his right arm, painted in front), R = picture right
    for side, arm, fist in [('L', 'armFront', 'armFrontFist'), ('R', 'armBack', 'armBackFist')]:
        a = full(arm)
        elbow = {'x': mid_x(a, ELBOW_Y), 'y': float(ELBOW_Y)}
        save(f'upperArm{side}', upper_arm(a, elbow))
        save(f'forearm{side}', gauntlet(a))
        save(f'fist{side}', gauntlet(full(fist)))
        joints[f'shoulder{side}'] = {'x': mid_x(a, 320), 'y': 320.0}
        joints[f'elbow{side}'] = elbow
        joints[f'hand{side}'] = {'x': mid_x(a, 690), 'y': 690.0}
    save('reachR', gauntlet(full('armBackPalm')))
    # where the soul sits on his open palm: where the painted soul layer sits
    s = P['soul']
    joints['palm'] = {'x': s['x'] + s['w'] / 2, 'y': s['y'] + s['h'] / 2}

    # each wing turns about where it meets his back: its innermost point at shoulder height
    for side in 'LR':
        a = full(f'wing{side}')
        xs = np.nonzero(a[330, :, 3] > 200)[0]
        joints[f'wingRoot{side}'] = {'x': float(xs.max() if side == 'L' else xs.min()), 'y': 330.0}
    joints['neck'] = {'x': 416.0, 'y': 352.0}
    joints['chest'] = {'x': 416.0, 'y': 460.0}
    h = P['halo']
    joints['halo'] = {'x': h['x'] + h['w'] / 2, 'y': h['y'] + h['h'] / 2}

    # loose effects, kept whole. The soul's glow, the light burst and the halo were cut off at their
    # picture's edges (alpha up to 139 there), so a hard square showed around them on screen (Jessica,
    # 2026-12-15): they are faded out to their edges, round for the soul and the burst, at the borders
    # for the halo (a vignette would eat the ends of its ring)
    for name in ('halo', 'soul', 'burst', 'feather'):
        im = Image.open(SRC / f'{name}.webp').convert('RGBA')
        if name in ('soul', 'burst', 'halo'):
            im = soften_edges(im, round_=name != 'halo')
        im.save(OUT / f'{name}.webp', quality=QUALITY, alpha_quality=100, method=6)
        pieces[name] = {'x': 0, 'y': 0, 'w': im.width, 'h': im.height}

    body = np.asarray(Image.open(OUT / 'body.webp'))[..., 3] > 40
    feet = (pieces['body']['y'] + np.nonzero(body.any(1))[0].max()) / H
    ts = f"""// GENERATED by art/angel/build_angel_jointed.py from the Angel's original layers. Re-run it after changing them.
// Each piece is cropped to what it shows; x, y place it on the rig canvas (top-left), in pixels.
// Joints are measured from the art: the point each piece turns about, on the same canvas.
export const ANGEL2_CANVAS = {{ width: {W}, height: {H} }} as const;
/** his soles, as a share of the canvas height */
export const ANGEL2_FEET = {feet:.4f};

export const ANGEL2_PIECES = {json.dumps(pieces, indent='\t')} as const;

export const ANGEL2_JOINTS = {json.dumps({k: {'x': round(v['x'], 1), 'y': round(v['y'], 1)} for k, v in joints.items()}, indent='\t')} as const;

export type Angel2Piece = keyof typeof ANGEL2_PIECES;

const urls = import.meta.glob('../assets/angel2/*.webp', {{ eager: true, query: '?url', import: 'default' }}) as Record<string, string>;

/** engine assets: one sprite per piece, keyed angel2.<piece> */
export const angel2Art = Object.fromEntries(
	Object.keys(ANGEL2_PIECES).map((k) => [
		`angel2.${{k}}`,
		{{ type: 'sprite' as const, src: urls[`../assets/angel2/${{k}}.webp`] }},
	]),
);
"""
    (APP / 'src/game/angelRig2.ts').write_text(ts, encoding='utf-8')
    print(len(pieces), 'pieces; feet', round(feet, 4))
    print({k: (round(v['x']), round(v['y'])) for k, v in joints.items()})


if __name__ == '__main__':
    main()
