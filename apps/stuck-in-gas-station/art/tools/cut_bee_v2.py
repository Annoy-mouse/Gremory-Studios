"""Build the mascot bee rig from Jessica's no-blast part set (Dec 16, v2-noblast).

Inputs (2048 squares on magenta, all drawn in the same pose and place; checked at zero offset):
  wings_up / wings_level / wings_down  full bee, three wing positions (the flap loop)
  bee_no_belly, belly_only             belly split off, stinger drop drawn on the belly
  head_no_jaw, jaw_open                head without its lower jaw, and the lower jaw on its own
Outputs (web/assets/img/*.webp at 512, art/png/*.png at 1024, all on the wing frames' canvas):
  bee_up / bee_level / bee_down        full bee frames (used where the bee isn't rigged)
  bee_belly                            the belly layer that swings from the waist
  bee_body_up / _level / _down         wing frames with the belly and the lower jaw taken out
  bee_jaw                              the lower jaw, hinged at its back tab
  bee_head                             head plus neck fur, drawn over the jaw so the jaw's back tucks in
  bee_leg_fa / _fb / _mid / _hind      the four near-side legs (legs/ folder), each hinged at its hip; the body
                                       frames have them cut out (thorax behind the hips filled, belly behind
                                       them left clear so the belly layer shows). The dark far-side leg that
                                       crosses the front claw leg stays in the body.

Usage: python3 cut_bee_v2.py <v2-noblast dir> <app dir>
"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter

SRC, APP = sys.argv[1:3]
CROP, PAD = (108, 138, 1934, 1883), 36           # same canvas as before, so the rig's percentages hold
BOX = (CROP[0] - PAD, CROP[1] - PAD, CROP[2] + PAD, CROP[3] + PAD)
HINGE = (893, 868)                               # the jaw's back tab, in the 2048 frame
NECK = (770, 820, 1010, 1160)                    # x0, y0, x1, y1: fur that hides the jaw's back arm
# leg pieces (Dec 16, legs/): file, output name, which end is the hip (a box in the 2048 frame)
LEGS = (("leg_front_a", "bee_leg_fa", (860, 1020, 1000, 1085)),
        ("leg_front_b", "bee_leg_fb", (745, 1060, 820, 1165)),
        ("leg_middle", "bee_leg_mid", (1000, 890, 1080, 948)),
        ("leg_hind", "bee_leg_hind", (1085, 1060, 1165, 1140)))


def key_magenta(im):
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.minimum(r, b) - g
    alpha = 1 - np.clip((m - 70) / (190 - 70), 0, 1)
    spill = np.clip(m, 0, None) * np.clip((1 - alpha) * 2, 0, 1)
    out = np.dstack([np.clip(r - spill, 0, 255), g, np.clip(b - spill, 0, 255), alpha * 255]).astype(np.uint8)
    out[..., 3][out[..., 3] < 8] = 0
    return out


def pullpush(rgba, known):
    v = rgba.astype(np.float64); a = v[..., 3:4] / 255.0
    pm = np.concatenate([v[..., :3] * a, a * 255], axis=2) * known[..., None]
    w = known.astype(np.float64)[..., None]
    levels = [(pm, w)]
    while min(levels[-1][0].shape[:2]) > 4:
        p, ww = levels[-1]; h, wd = p.shape[:2]; h2, w2 = h // 2 * 2, wd // 2 * 2
        levels.append((p[:h2, :w2].reshape(h2 // 2, 2, w2 // 2, 2, 4).sum((1, 3)),
                       ww[:h2, :w2].reshape(h2 // 2, 2, w2 // 2, 2, 1).sum((1, 3))))
    cur = levels[-1][0] / np.maximum(levels[-1][1], 1e-9)
    for p, ww in reversed(levels[:-1]):
        h, wd = p.shape[:2]
        U = np.dstack([np.asarray(Image.fromarray(cur[..., c].astype(np.float32), "F").resize((wd, h), Image.BILINEAR)) for c in range(4)])
        cur = np.where(ww > 0.5, p / np.maximum(ww, 1e-9), U)
    al = np.clip(cur[..., 3], 0, 255); col = cur[..., :3] / np.maximum(al[..., None] / 255, 1e-6)
    out = np.dstack([np.clip(col, 0, 255), al]).astype(np.uint8)
    sm = np.dstack([np.asarray(Image.fromarray(out[..., c]).filter(ImageFilter.GaussianBlur(5))) for c in range(4)])
    return np.where(known[..., None], rgba, sm)


def grow(mask, px):
    return np.asarray(Image.fromarray((mask * 255).astype("uint8")).filter(ImageFilter.MaxFilter(px))) > 0


def save(name, arr):
    im = Image.fromarray(arr).crop(BOX)
    for side, folder, kw in ((512, "web/assets/img", {"quality": 88, "method": 6}), (1024, "art/png", {})):
        k = side / max(im.size)
        out = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        out.save(os.path.join(APP, folder, name + (".webp" if side == 512 else ".png")), **kw)
    return im.size


def main():
    load = lambda n: key_magenta(Image.open(os.path.join(SRC, n + ".jpg")))
    wings = {k: load("wings_" + k) for k in ("up", "level", "down")}
    nob, belly, head, jaw = load("bee_no_belly"), load("belly_only"), load("head_no_jaw"), load("jaw_open")
    bellym = belly[..., 3] > 128
    headm = head[..., 3] > 40
    jawm = grow(jaw[..., 3] > 40, 5) & ~headm
    neck = np.zeros_like(headm); x0, y0, x1, y1 = NECK; neck[y0:y1, x0:x1] = True

    for k, name in (("up", "bee_up"), ("level", "bee_level"), ("down", "bee_down")):
        save(name, wings[k])
    save("bee_belly", belly)
    save("bee_jaw", jaw)
    legs = []
    if os.path.isdir(os.path.join(SRC, "legs")):
        for f, name, hip in LEGS:
            L = key_magenta(Image.open(os.path.join(SRC, "legs", f + ".jpg")))
            m = L[..., 3] > 40; x0, y0, x1, y1 = hip
            ys, xs = np.where(m[y0:y1, x0:x1]); piv = (x0 + xs.mean(), y0 + ys.mean())
            legs.append((name, L, m, piv))
            save(name, L)
        stray = key_magenta(Image.open(os.path.join(SRC, "legs", "leg_front_a_with_stray_leg.jpg")))
        fa = legs[0][1]
        darkleg = (stray[..., 3] > 40) & ((fa[..., 3] < 40) | (np.abs(stray[..., :3].astype(int) - fa[..., :3].astype(int)).max(axis=2) > 60))
        darkleg &= ~grow(fa[..., 3] > 40, 3) | (np.abs(stray[..., :3].astype(int) - fa[..., :3].astype(int)).max(axis=2) > 60)
        allleg = np.zeros_like(bellym)
        for _, _, m, _ in legs: allleg |= m
        cut = grow(allleg, 5) & ~darkleg
        yy, xx = np.mgrid[0:cut.shape[0], 0:cut.shape[1]]
        nearhip = np.zeros_like(cut)
        for _, _, m, (px, py) in legs: nearhip |= ((xx - px) ** 2 + (yy - py) ** 2 < 140 ** 2)
    for k in ("up", "level", "down"):
        W = wings[k].copy()
        # belly out: where the frame shows the belly as drawn, use the no-belly bee (legs in front stay)
        same = np.abs(W[..., :3].astype(int) - belly[..., :3].astype(int)).max(axis=2) < 48
        take = bellym & same
        W[take] = nob[take]
        # jaw out: erase it and fill with a soft blur of what surrounds it
        ys, xs = np.where(jawm); r0, r1, c0, c1 = ys.min() - 40, ys.max() + 40, xs.min() - 40, xs.max() + 40
        W[r0:r1, c0:c1] = pullpush(W[r0:r1, c0:c1], ~jawm[r0:r1, c0:c1])
        if legs:
            # legs out: thorax fur behind the hips is filled; elsewhere the hole is left clear
            core = (W[..., 3] > 128) & ~cut
            small = Image.fromarray((core * 255).astype("uint8")).resize((512, 512), Image.BILINEAR)
            closed = small.filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.MinFilter(15))
            inside = np.asarray(closed.resize(core.shape[::-1], Image.BILINEAR)) > 128
            fill = cut & inside & nearhip & ~bellym
            W[cut & ~fill] = 0
            ys, xs = np.where(cut); r0, r1, c0, c1 = ys.min() - 40, ys.max() + 40, xs.min() - 40, xs.max() + 40
            sub = W[r0:r1, c0:c1]; W[r0:r1, c0:c1] = pullpush(sub, ~fill[r0:r1, c0:c1] & (sub[..., 3] > 0) | ~cut[r0:r1, c0:c1])
            W[cut & ~fill] = 0
        save("bee_body_" + k, W)
        if k == "level":
            # head layer: the head itself plus the neck fur in front of the jaw's back arm
            H = wings[k].copy(); keep = headm | (neck & ~grow(jaw[..., 3] > 40, 3) & (W[..., 3] > 0))
            H[~keep, 3] = 0
            save("bee_head", H)
    fw = BOX[2] - BOX[0]; fh = BOX[3] - BOX[1]
    print("hinge at %.2f%% %.2f%%" % ((HINGE[0] - BOX[0]) / fw * 100, (HINGE[1] - BOX[1]) / fh * 100))
    ys, xs = np.where(belly[..., 3] > 200)
    print("belly bottom", ys.max())
    for name, _, _, (px, py) in legs:
        print("%s hip at %.2f%% %.2f%%" % (name, (px - BOX[0]) / fw * 100, (py - BOX[1]) / fh * 100))


if __name__ == "__main__":
    main()
