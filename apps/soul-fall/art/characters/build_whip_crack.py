"""The River Styx opener: the Demon's whip crack, from Jessica's video (art/characters/demon_whip_crack.mp4,
a 10 s clip on a plain grey backdrop) to a see-through video the game plays at the clip's full 24 fps.

  python art/characters/build_whip_crack.py        (from apps/soul-fall; needs: pip install imageio-ffmpeg)

What it does:
  1. reads every frame of the clip (24 fps)
  2. works out the empty backdrop (a soft grey gradient) from all frames at once: per pixel, the median of
     the frames where that pixel shows plain grey, so a whip that touches the frame's edge can't spoil it
  3. cuts each kept frame out of the backdrop: anything coloured or far from the grey is solid (the Demon,
     her whip, the sparks); grey a little darker than the backdrop is her shadow on the floor, kept as soft
     see-through black; grey a little lighter is the smoke, kept as soft see-through smoke
  4. keeps the action (her wind-up, the crack, the settle), crops every frame to the same box and writes
     them as one H.264 video with her see-through mask stacked under her colour (colour on top, already
     multiplied by the mask; the mask below as grey). StyxCrack.svelte puts the two halves back together
     on the graphics card. Unlike a see-through WebM this plays on iPhones too, and it is far lighter than
     the same frames as pictures (Jessica, 2026-12-10: the 12 fps picture version looked choppy)
  5. writes src/game/whipCrack.ts: the frame count, the frame rate, the frame size and the crack's frame

Change START / END / STEP / SCALE below and run it again to retime or resize the animation.
"""
import math
import os

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.normpath(os.path.join(HERE, '..', '..'))
VIDEO = os.path.join(HERE, 'demon_whip_crack.mp4')
OUT_DIR = os.path.join(APP, 'src', 'assets', 'characters', 'whipcrack')
OUT_TS = os.path.join(APP, 'src', 'game', 'whipCrack.ts')

START = 36  # first frame kept (24 fps): she starts to raise the whip
END = 178  # last frame kept: she has settled
STEP = 1  # keep every frame: the clip's full 24 fps
CRACK = 94  # the frame where the whip snaps straight (24 fps numbering)
FPS = 24 / STEP
SCALE = 1.0  # the frames' size against the clip's (1.0: the clip's full sharpness)
CRF = 20  # H.264 quality: lower is sharper and bigger
FLOOR = 0.8  # below this share of the video's height there is no smoke, only floor


def read_frames():
    reader = imageio_ffmpeg.read_frames(VIDEO)
    meta = next(reader)
    w, h = meta['size']
    frames = [np.frombuffer(f, dtype=np.uint8).reshape(h, w, 3).copy() for f in reader]
    return frames


def backdrop(frames):
    """the empty backdrop: per pixel, the median over the frames where the pixel is plain grey"""
    stack = np.stack(frames[::3]).astype(np.int16)  # every 3rd frame is plenty
    sat = stack.max(axis=3) - stack.min(axis=3)
    lum = stack.mean(axis=3)
    ok = (sat < 12) & (lum > 95) & (lum < 225)
    masked = np.where(ok[..., None], stack, np.nan).astype(np.float32)
    plate = np.nanmedian(masked, axis=0)
    # down at the floor her shadow covers the same spots in most frames: there the clean floor is the
    # lightest grey seen, not the typical one
    fy = int(plate.shape[0] * FLOOR)
    plate[fy:] = np.nanpercentile(masked[:, fy:], 95, axis=0)
    # pixels never seen as grey (under her in every frame): fill from the row's other pixels
    for y in range(plate.shape[0]):
        row = plate[y]
        bad = np.isnan(row[:, 0])
        if bad.all():
            row[:] = np.nanmean(plate, axis=(0, 1))
        elif bad.any():
            xs = np.arange(row.shape[0])
            for c in range(3):
                row[bad, c] = np.interp(xs[bad], xs[~bad], row[~bad, c])
    return plate


def cut(frame, plate):
    """the frame on a transparent background (RGBA, float 0..1)"""
    a = frame.astype(np.float32)
    d = np.sqrt(((a - plate) ** 2).sum(axis=2))
    sat = a.max(axis=2) - a.min(axis=2)
    lum = a.mean(axis=2)
    delta = lum - plate.mean(axis=2)
    # how solid: coloured or far from the grey
    solid = np.clip((np.maximum(d, sat * 1.6) - 38) / 30, 0, 1)
    # the rest: her shadow (darker) as see-through black, smoke (lighter) as see-through smoke
    shadow = np.clip((-delta - 8) / 70, 0, 1) * 0.55
    smoke = np.clip((delta - 8) / 55, 0, 1) * 0.8
    # no smoke down at the floor: her shadow sits there in every frame, so the backdrop measured there is
    # too dark and the plain floor beside her would read as smoke
    smoke[int(smoke.shape[0] * FLOOR):] = 0
    # and the floor itself goes: the clip has a lighter patch of floor under her, which would show as a grey
    # streak at her feet. Down there anything plain grey is clear; her boots are far darker and stay
    fy = int(smoke.shape[0] * FLOOR)
    floor = np.zeros_like(solid, dtype=bool)
    floor[fy:] = (sat[fy:] < 22) & (lum[fy:] > 70)
    solid = np.where(floor, 0, solid)
    shadow = np.where(floor, 0, shadow)
    soft_a = np.maximum(shadow, smoke)
    soft_rgb = np.where((delta > 0)[..., None], a, 0.0)
    alpha = solid + (1 - solid) * soft_a
    # take the grey back out of half-solid pixels (wisps of hair, the whip's edge, feathered edges): what
    # the camera saw is her colour mixed with the backdrop, so her own colour is (seen - (1 - s) grey) / s.
    # Without this the gaps and edges in her hair keep a grey fringe.
    s = np.maximum(solid, 1e-3)[..., None]
    own = np.clip((a - (1 - s) * plate) / s, 0, 255)
    own = np.where(solid[..., None] > 0.15, own, a)  # nearly clear pixels: too little of her to trust
    # premultiplied mix of her (solid) and the shadow / smoke (the rest), then back to straight colour
    pm = solid[..., None] * own + ((1 - solid) * soft_a)[..., None] * soft_rgb
    col = np.clip(pm / np.maximum(alpha, 1e-4)[..., None], 0, 255)
    out = np.dstack([col, alpha * 255]).astype(np.uint8)
    img = Image.fromarray(out, 'RGBA')
    # soften the cut edge a touch
    al = img.getchannel('A').filter(ImageFilter.GaussianBlur(0.6))
    img.putalpha(al)
    return img


def main():
    frames = read_frames()
    print(f'{len(frames)} frames read')
    plate = backdrop(frames)
    keep = list(range(START, min(END, len(frames) - 1) + 1, STEP))
    cuts = [cut(frames[i], plate) for i in keep]
    # one box for every frame, so she stands still between them
    boxes = [c.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox() for c in cuts]
    boxes = [b for b in boxes if b]
    x0 = max(0, min(b[0] for b in boxes) - 4)
    y0 = max(0, min(b[1] for b in boxes) - 4)
    x1 = min(cuts[0].width, max(b[2] for b in boxes) + 4)
    y1 = min(cuts[0].height, max(b[3] for b in boxes) + 4)
    # the video's sides must be multiples of 16: widen the box to fit rather than squash her
    def fit(lo, hi, limit):
        need = (-(round((hi - lo) * SCALE))) % 16
        grow = math.ceil(need / SCALE)
        lo2 = max(0, lo - grow // 2)
        hi2 = min(limit, lo2 + (hi - lo) + grow)
        lo2 = max(0, hi2 - (hi - lo) - grow)
        return lo2, hi2
    x0, x1 = fit(x0, x1, cuts[0].width)
    y0, y1 = fit(y0, y1, cuts[0].height)
    fw, fh = round((x1 - x0) * SCALE) // 16 * 16, round((y1 - y0) * SCALE) // 16 * 16
    small = [c.crop((x0, y0, x1, y1)).resize((fw, fh), Image.LANCZOS) for c in cuts]
    os.makedirs(OUT_DIR, exist_ok=True)
    for f in os.listdir(OUT_DIR):
        os.remove(os.path.join(OUT_DIR, f))
    video = os.path.join(OUT_DIR, 'whipcrack.mp4')
    writer = imageio_ffmpeg.write_frames(
        video,
        (fw, fh * 2),
        fps=FPS,
        codec='libx264',
        quality=None,
        macro_block_size=16,
        output_params=['-crf', str(CRF), '-preset', 'slow', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
                       '-movflags', '+faststart', '-an'],
    )
    writer.send(None)
    for im in small:
        rgba = np.asarray(im, dtype=np.float32)
        al = rgba[..., 3:4] / 255
        top = rgba[..., :3] * al  # colour already multiplied by the mask: clear pixels are black
        bottom = np.repeat(rgba[..., 3:4], 3, axis=2)
        writer.send(np.ascontiguousarray(np.vstack([top, bottom]).round().astype(np.uint8)))
    writer.close()
    crack_index = (CRACK - START) // STEP
    # where her feet are, as a share of the frame's height (the lowest solid row in the settled frame)
    last = np.array(small[-1].getchannel('A'))
    feet = int(np.nonzero((last > 128).sum(axis=1) > 3)[0].max()) / fh
    # where her body's middle is, as a share of the frame's width (the settled frame)
    cols_on = np.nonzero((last > 128).sum(axis=0) > 3)[0]
    mid = float(cols_on.mean()) / fw
    ts = f"""// GENERATED by art/characters/build_whip_crack.py from demon_whip_crack.mp4. Run that script to change it.
// The River Styx opener: the Demon's whip crack, {len(small)} frames at {FPS:g} fps.

export const WHIP_CRACK_FRAMES = {len(small)};
export const WHIP_CRACK_FPS = {FPS:g};
/** the frame where the whip snaps straight: the flash, the jolt and the sound go here */
export const WHIP_CRACK_AT = {crack_index};
/** a frame's size in the video (the video is twice as tall: her colour above, her mask below) */
export const WHIP_CRACK_SIZE = {{ width: {fw}, height: {fh} }};
/** a frame's width / height */
export const WHIP_CRACK_RATIO = {fw / fh:.4f};
/** her feet, as a share of the frame's height from the top */
export const WHIP_CRACK_FEET = {feet:.4f};
/** her body's middle, as a share of the frame's width from the left */
export const WHIP_CRACK_MID = {mid:.4f};
"""
    with open(OUT_TS, 'w', newline='\n') as f:
        f.write(ts)
    print(f'{len(small)} frames of {fw}x{fh} at {FPS:g} fps; crack at frame {crack_index}; '
          f'whipcrack.mp4 {os.path.getsize(video) / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
