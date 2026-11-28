"""Make Soul Fall's stand-in fog pictures: clouds over Heaven, smoke over Hell.

    python art/fog/make_fog.py            (from apps/soul-fall)

Writes src/assets/art/fog_heaven.webp, fog_heaven_wisps.webp, fog_hell.webp, fog_hell_wisps.webp,
the drop-in files ZoneFog.svelte uses. Paint over them, or save your own under the same names
(png / jpg / webp, 2048 x 2048) and the game uses yours instead.

How they are made: fractal noise, bent by more noise (domain warping) so it billows and streaks
like cloud instead of looking like a blur, then lit: Heaven from above (pale lilac tops, warm gold
rims near the top edge, violet shadows), Hell from below (dark smoke with fire showing through its
thin parts, a few embers). Both stay dark enough that symbols read on top of them.
"""

from pathlib import Path

import numpy as np
from PIL import Image

N = 1024  # stretched over about a 7-cell square: plenty
OUT = Path(__file__).resolve().parents[2] / "src" / "assets" / "art"


def value_noise(n, cells, rng, squash=1.0):
    """Smooth random noise on an n x n grid with `cells` lumps down (fewer across when squash > 1)."""
    cy, cx = cells, max(1, int(round(cells / squash)))  # fewer lumps across: long sideways streaks
    g = rng.random((cy + 1, cx + 1))

    def axis(c):
        t = np.linspace(0, c, n, endpoint=False)
        i = t.astype(int)
        f = t - i
        return i, f * f * (3 - 2 * f)

    iy, fy = axis(cy)
    ix, fx = axis(cx)
    a = g[np.ix_(iy, ix)]
    b = g[np.ix_(iy, ix + 1)]
    c = g[np.ix_(iy + 1, ix)]
    d = g[np.ix_(iy + 1, ix + 1)]
    fy, fx = fy[:, None], fx[None, :]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def fbm(n, rng, base=4, octaves=6, gain=0.5, squash=1.0):
    out = np.zeros((n, n))
    amp, total = 1.0, 0.0
    for o in range(octaves):
        out += amp * value_noise(n, base * 2**o, rng, squash)
        total += amp
        amp *= gain
    return out / total


def warp(field, dx, dy, strength):
    """Sample `field` at positions pushed around by dx / dy (bilinear)."""
    n = field.shape[0]
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    x = np.clip(xx + (dx - 0.5) * strength * n, 0, n - 1.001)
    y = np.clip(yy + (dy - 0.5) * strength * n, 0, n - 1.001)
    x0, y0 = x.astype(int), y.astype(int)
    fx, fy = x - x0, y - y0
    f = field
    return (
        f[y0, x0] * (1 - fx) * (1 - fy)
        + f[y0, x0 + 1] * fx * (1 - fy)
        + f[y0 + 1, x0] * (1 - fx) * fy
        + f[y0 + 1, x0 + 1] * fx * fy
    )


def norm(a):
    return (a - a.min()) / (a.max() - a.min())


def smooth(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def mix(c0, c1, t):
    c0, c1 = np.array(c0, float) / 255, np.array(c1, float) / 255
    return c0 + (c1 - c0) * t[..., None]


def billow(rng, squash=1.0, strength=0.35):
    """Cloud density 0..1: warped fractal noise; squash > 1 makes long sideways streaks.
    Built 1.5x bigger and cropped to the middle, so the warp never drags in an edge."""
    m = int(N * 1.5)
    d = fbm(m, rng, base=4, squash=squash)
    wx = fbm(m, rng, base=3, octaves=4, squash=squash)
    wy = fbm(m, rng, base=3, octaves=4, squash=squash)
    d = warp(d, wx, wy, strength / 1.5)
    o = (m - N) // 2
    return norm(d[o : o + N, o : o + N])


def light(d, dy):
    """How lit each point is when lit from above (dy < 0) or below (dy > 0): density slope."""
    shifted = np.empty_like(d)  # shift without wrapping round (no band at the edge)
    if dy > 0:
        shifted[dy:], shifted[:dy] = d[:-dy], d[:1]
    else:
        shifted[:dy], shifted[dy:] = d[-dy:], d[-1:]
    return np.clip((d - shifted) * 6 + 0.5, 0, 1)


def save(rgb, alpha, name):
    rgba = np.dstack([np.clip(rgb, 0, 1), np.clip(alpha, 0, 1)])
    img = Image.fromarray((rgba * 255).astype(np.uint8), "RGBA")
    if alpha.min() >= 0.999:
        img = img.convert("RGB")
    img = img.resize((2048, 2048), Image.LANCZOS)
    img.save(OUT / name, "WEBP", quality=88, method=6)
    print("wrote", OUT / name)


def heaven(rng):
    yy = np.linspace(0, 1, N)[:, None] * np.ones((1, N))
    d = billow(rng)
    lit = light(d, -5)
    sky = mix((20, 18, 52), (44, 38, 92), yy)  # deep violet sky, a little lighter low down
    body = smooth(d, 0.25, 0.72)
    shade = mix((58, 50, 118), (150, 135, 210), lit)  # violet underside -> lilac
    col = sky + (shade - sky) * body[..., None]
    tops = smooth(d, 0.55, 0.9) * lit
    col += mix((0, 0, 0), (120, 105, 140), tops)  # pale lit tops
    gold = tops * smooth(1 - yy, 0.45, 1.0) * 0.8  # warm rims toward the light (the top)
    col += mix((0, 0, 0), (120, 85, 30), gold)
    save(col, np.ones((N, N)), "fog_heaven.webp")

    w = billow(rng, squash=2.6, strength=0.25)
    a = smooth(w, 0.55, 0.85) * 0.5
    wl = light(w, -4)
    save(mix((150, 140, 210), (238, 230, 255), wl), a, "fog_heaven_wisps.webp")


def hell(rng):
    yy = np.linspace(0, 1, N)[:, None] * np.ones((1, N))
    d = billow(rng)
    lit = light(d, 6)
    glow = smooth(yy, 0.25, 1.0)  # fire is below
    fire = mix((60, 10, 4), (255, 92, 24), smooth(1 - d, 0.35, 0.9) * glow)  # through the thin smoke
    smoke = mix((14, 9, 10), (64, 50, 50), smooth(d, 0.3, 0.85) * (0.6 + 0.4 * lit))
    body = smooth(d, 0.25, 0.7)
    col = fire + (smoke - fire) * body[..., None]
    col += mix((0, 0, 0), (110, 40, 10), lit * body * glow * 0.6)  # fire-lit undersides
    # a few embers, mostly low down
    embers = np.zeros((N, N))
    for _ in range(140):
        y = int(N * (1 - rng.random() ** 1.8))
        x = int(rng.random() * N)
        r = rng.integers(1, 3)
        embers[max(0, y - r) : y + r, max(0, x - r) : x + r] = rng.random() * 0.9
    col += mix((0, 0, 0), (255, 150, 60), embers)
    save(col, np.ones((N, N)), "fog_hell.webp")

    w = billow(rng, squash=2.2, strength=0.3)
    a = smooth(w, 0.45, 0.8) * 0.7
    wl = light(w, 4)
    save(mix((55, 42, 40), (150, 100, 75), wl), a, "fog_hell_wisps.webp")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    heaven(np.random.default_rng(7))
    hell(np.random.default_rng(13))
