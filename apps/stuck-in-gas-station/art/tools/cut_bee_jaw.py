"""Split the mascot bee into body / jaw / head layers so the jaw can snap shut (Dec 16).

Jessica's open-jaw piece (head_and_jaw_16x9.jpg, magenta backdrop) is the same drawing as the jaw in the
wing-flap frames. It registers onto the level frame at scale 0.642, no rotation, centre (687, 1073) in the
2048 frame (found by searching scale/angle/offset for the lowest colour difference). So:
  - body: each no-belly wing frame with the old jaw erased; the hole is filled with a soft blur of the
    surrounding fur, which only shows for a moment while the jaw is shut
  - jaw:  her piece, placed where the old jaw was (open = exactly the original drawing)
  - head: the level frame's pixels inside head_no_jaw.jpg, drawn over the jaw so its top hides in the skull
The jaw hinges at her ring tab, (543, 100) on the piece.

Usage: python3 cut_bee_jaw.py <work dir with body_up/body_lev/body_dn/lev.png> <bee-parts dir> <app dir>
Writes web/assets/img/bee_body_*.webp, bee_jaw.webp, bee_head.webp and art/png masters.
"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter

WORK, PARTS, APP = sys.argv[1:4]
CROP, PAD = (108, 138, 1934, 1883), 36           # same box as the wing frames (key_art.bee_frames)
S, CX, CY, HINGE_ON_PIECE = 0.642, 687, 1073, (543, 100)


def key_magenta(im):
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.minimum(r, b) - g
    alpha = 1 - np.clip((m - 70) / (190 - 70), 0, 1)
    spill = np.clip(m, 0, None) * np.clip((1 - alpha) * 2, 0, 1)
    out = np.dstack([np.clip(r - spill, 0, 255), g, np.clip(b - spill, 0, 255), alpha * 255]).astype(np.uint8)
    out[..., 3][out[..., 3] < 8] = 0
    return Image.fromarray(out, "RGBA")


def largest_component(alpha, thr=40):
    from collections import deque
    m = alpha > thr; H, W = m.shape; lab = np.zeros((H, W), np.int32); best = (0, 0); k = 0
    for y in range(H):
        for x in np.nonzero(m[y] & (lab[y] == 0))[0]:
            if lab[y, x]: continue
            k += 1; q = deque([(y, x)]); lab[y, x] = k; n = 0
            while q:
                cy, cx = q.popleft(); n += 1
                for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                    if 0 <= ny < H and 0 <= nx < W and m[ny, nx] and not lab[ny, nx]:
                        lab[ny, nx] = k; q.append((ny, nx))
            if n > best[0]: best = (n, k)
    return np.asarray(Image.fromarray(((lab == best[1]) * 255).astype("uint8")).filter(ImageFilter.MaxFilter(5)))


def pullpush(rgba, known):
    v = rgba.astype(np.float64); a = v[..., 3:4] / 255.0
    pm = np.concatenate([v[..., :3] * a, a * 255], axis=2) * known[..., None]
    w = known.astype(np.float64)[..., None]
    levels = [(pm, w)]
    while min(levels[-1][0].shape[:2]) > 4:
        p, ww = levels[-1]; h, wd = p.shape[:2]; h2, w2 = h // 2 * 2, wd // 2 * 2
        P = p[:h2, :w2].reshape(h2 // 2, 2, w2 // 2, 2, 4).sum((1, 3))
        Wt = ww[:h2, :w2].reshape(h2 // 2, 2, w2 // 2, 2, 1).sum((1, 3))
        levels.append((P, Wt))
    cur = levels[-1][0] / np.maximum(levels[-1][1], 1e-9)
    for p, ww in reversed(levels[:-1]):
        h, wd = p.shape[:2]
        U = np.dstack([np.asarray(Image.fromarray(cur[..., c].astype(np.float32), "F").resize((wd, h), Image.BILINEAR)) for c in range(4)])
        cur = np.where(ww > 0.5, p / np.maximum(ww, 1e-9), U)
    al = np.clip(cur[..., 3], 0, 255); col = cur[..., :3] / np.maximum(al[..., None] / 255, 1e-6)
    out = np.dstack([np.clip(col, 0, 255), al]).astype(np.uint8)
    sm = np.dstack([np.asarray(Image.fromarray(out[..., c]).filter(ImageFilter.GaussianBlur(5))) for c in range(4)])
    return np.where(known[..., None], rgba, sm)


def frame_out(img, long_side):
    c = img.crop(CROP)
    p = Image.new("RGBA", (c.width + 2 * PAD, c.height + 2 * PAD), (0, 0, 0, 0)); p.alpha_composite(c, (PAD, PAD))
    k = long_side / max(p.size)
    return p.resize((round(p.width * k), round(p.height * k)), Image.LANCZOS)


def main():
    src = Image.open(os.path.join(PARTS, "head_and_jaw_16x9.jpg")).convert("RGB")
    piece = key_magenta(src.crop((1700, 650, 2340, 1480)))
    a = np.asarray(piece).copy(); a[..., 3] = np.minimum(a[..., 3], largest_component(a[..., 3])); piece = Image.fromarray(a)
    jw, jh = round(piece.width * S), round(piece.height * S)
    x0, y0 = round(CX - jw / 2), round(CY - jh / 2)
    jaw = Image.new("RGBA", (2048, 2048), (0, 0, 0, 0)); jaw.alpha_composite(piece.resize((jw, jh), Image.LANCZOS), (x0, y0))
    hinge = (x0 + HINGE_ON_PIECE[0] * S, y0 + HINGE_ON_PIECE[1] * S)

    hn = np.asarray(Image.open(os.path.join(PARTS, "head_no_jaw.jpg")).convert("RGB")).astype(int)
    headm = ~((hn[..., 0] > 170) & (hn[..., 1] < 110) & (hn[..., 2] > 170))
    jawm = np.asarray(Image.fromarray(((np.asarray(jaw)[..., 3] > 60) * 255).astype("uint8")).filter(ImageFilter.MaxFilter(3))) > 0
    erase = jawm & ~headm

    out = {}
    for name, f in (("bee_body_up", "body_up.png"), ("bee_body_level", "body_lev.png"), ("bee_body_down", "body_dn.png")):
        A = np.asarray(Image.open(os.path.join(WORK, f)).convert("RGBA")).copy()
        ys, xs = np.where(erase); r0, r1, c0, c1 = ys.min() - 40, ys.max() + 40, xs.min() - 40, xs.max() + 40
        A[r0:r1, c0:c1] = pullpush(A[r0:r1, c0:c1], ~erase[r0:r1, c0:c1])
        out[name] = Image.fromarray(A)
    L = np.asarray(Image.open(os.path.join(WORK, "lev.png")).convert("RGBA")).copy(); L[~headm, 3] = 0
    out["bee_head"] = Image.fromarray(L)
    out["bee_jaw"] = jaw

    for name, im in out.items():
        frame_out(im, 512).save(os.path.join(APP, "web/assets/img", name + ".webp"), quality=88, method=6)
        frame_out(im, 1024).save(os.path.join(APP, "art/png", name + ".png"))
    fw, fh = frame_out(jaw, 512).size
    k = fw / (CROP[2] - CROP[0] + 2 * PAD)
    print("frame", fw, fh, "hinge at %.2f%% %.2f%%" % ((hinge[0] - CROP[0] + PAD) * k / fw * 100, (hinge[1] - CROP[1] + PAD) * k / fh * 100))


if __name__ == "__main__":
    main()
