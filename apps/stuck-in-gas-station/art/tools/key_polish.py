"""Key Jessica's polish sets (Dec 16) off magenta into transparent sprite strips.

Set 1 (win effects) and Set 2 (background movement), 2048px jpgs on #FF00FF.
Multi-frame sheets become one horizontal strip of equal cells (for CSS steps()).
Masters -> art/png/polish/, runtime webp -> web/assets/img/fx/.
"""
import os, sys, json
import numpy as np
from PIL import Image, ImageFilter

# same key as key_art.py (copied: that script reads argv when imported)
def key_magenta(im):
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.minimum(r, b) - g                      # "magenta-ness": 255 on the backdrop, ~0 on art
    alpha = 1 - np.clip((m - 70) / (190 - 70), 0, 1)
    # despill: pull the fringe's red+blue back toward green where magenta leaked in
    excess = np.clip(np.minimum(r, b) - np.maximum(g, 0), 0, None) * (1 - alpha) * 1.0
    spill = np.clip(m, 0, None) * np.clip((1 - alpha) * 2, 0, 1)
    r2 = np.clip(r - spill, 0, 255); b2 = np.clip(b - spill, 0, 255)
    # unpremultiply against magenta for semi-transparent edge pixels
    out = np.dstack([r2, g, b2, alpha * 255]).astype(np.uint8)
    img = Image.fromarray(out, "RGBA")
    # drop isolated specks: alpha below 8 -> 0
    al = np.asarray(img)[..., 3].copy(); al[al < 8] = 0
    arr = np.asarray(img).copy(); arr[..., 3] = al
    return Image.fromarray(arr, "RGBA")



HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.abspath(os.path.join(HERE, '..', '..'))
SRC = '/mnt/project-files/zombees/polish'
MASTER = os.path.join(APP, 'art', 'png', 'polish')
OUT = os.path.join(APP, 'web', 'assets', 'img', 'fx')

def alpha(img): return np.asarray(img)[..., 3]

def runs(profile, gap):
    """Spans of non-empty entries, merging holes shorter than gap."""
    on = profile > 0; spans = []; i = 0; n = len(on)
    while i < n:
        if on[i]:
            j = i
            while j < n and on[j]: j += 1
            if spans and i - spans[-1][1] < gap: spans[-1][1] = j
            else: spans.append([i, j])
            i = j
        else: i += 1
    return spans

def split(img, cols, rows=1, gap=2, thr=40, cuts=None):
    a = (alpha(img) > thr).astype(np.int32)
    rs = runs(a.sum(1), gap) if rows > 1 else [[0, a.shape[0]]]
    rs = sorted(rs, key=lambda s: s[1] - s[0], reverse=True)[:rows]; rs.sort()
    out = []
    for r0, r1 in rs:
        band = a[r0:r1]
        if cuts:   # sparse frames (fading sparkles): cut at fixed x positions
            xs = [0] + cuts + [band.shape[1]]
            cs = [[x0, x1] for x0, x1 in zip(xs, xs[1:])]
        else:
            cs = runs(band.sum(0), gap)
        while len(cs) > cols:   # merge the closest neighbours (a splash's loose drop)
            k = min(range(len(cs) - 1), key=lambda k: cs[k+1][0] - cs[k][1])
            cs[k][1] = cs[k+1][1]; del cs[k+1]
        if len(cs) != cols: raise SystemExit(f'expected {cols} frames, found {len(cs)}: {cs}')
        out.append([(c0, r0, c1, r1) for c0, c1 in cs])
    return out

def strip(img, boxes, pad=6, anchor='center'):
    """Equal cells; frames keep their shared vertical band, centred on their own x centre."""
    crops = []
    for (x0, y0, x1, y1) in boxes:
        c = img.crop((x0, y0, x1, y1))
        bb = c.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
        crops.append((c, bb))
    top = min(bb[1] for _, bb in crops); bot = max(bb[3] for _, bb in crops)
    W = max(bb[2] - bb[0] for _, bb in crops) + 2 * pad; H = bot - top + 2 * pad
    S = Image.new('RGBA', (W * len(crops), H), (0, 0, 0, 0))
    for i, (c, bb) in enumerate(crops):
        piece = c.crop((bb[0], top, bb[2], bot))
        S.alpha_composite(piece, (i * W + (W - piece.width) // 2, pad))
    return S, (W, H)

def trim(img, pad=6):
    bb = img.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
    c = img.crop(bb); S = Image.new('RGBA', (c.width + 2*pad, c.height + 2*pad), (0,0,0,0))
    S.alpha_composite(c, (pad, pad)); return S

def hard(img, cut=128):
    a = np.asarray(img).copy()
    t = a.astype(np.int32); a[..., 3] = np.where(np.minimum(t[..., 0], t[..., 2]) - t[..., 1] > 12, 0, a[..., 3])  # pink halo goes
    a[..., 3] = np.where(a[..., 3] >= cut, 255, 0); return Image.fromarray(a)

def kill_pink(img, rows=None, region=None):
    """Recolour magenta-tinged pixels (r,b high vs g) toward honey; region = x range."""
    a = np.asarray(img).astype(np.float32).copy()
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    pink = (r > 180) & (b > g * 0.6) & (b > 60) & (al > 0)
    if region: m = np.zeros_like(pink); m[:, region[0]:region[1]] = True; pink &= m
    a[..., 0] = np.where(pink, np.maximum(r, 235), r)
    a[..., 1] = np.where(pink, np.clip((r + g) * 0.5 + 40, 0, 205), g)
    a[..., 2] = np.where(pink, 40, b)
    return Image.fromarray(a.astype(np.uint8)), int(pink.sum())

def leftover(img):
    """Count visible pixels that still read as magenta (a bad key)."""
    a = np.asarray(img).astype(np.int32)
    m = (np.minimum(a[..., 0], a[..., 2]) - a[..., 1] > 60) & (a[..., 3] > 60)
    return int(m.sum()), int((a[..., 3] > 60).sum())

def scale(img, factor):
    return img.resize((max(1, round(img.width * factor)), max(1, round(img.height * factor))), Image.LANCZOS)

report = {}
def save(name, img, cell=None, frames=1, long_side=None, note=''):
    os.makedirs(MASTER, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    cw, ch = cell or img.size
    f = 1.0
    if long_side: f = min(1.0, long_side / max(cw, ch))
    m = min(1.0, 2 * f)   # masters kept at twice the runtime size
    (scale(img, m) if m < 1 else img).save(os.path.join(MASTER, name + '.png'), optimize=True)
    run = scale(img, f) if f < 1 else img
    run.save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=88, method=6)
    lo, vis = leftover(img)
    report[name] = dict(frames=frames, cell=[round(cw * f), round(ch * f)], strip=list(run.size),
                        magenta_left=lo, visible=vis, note=note)

def unmix(img):
    """Pixels the key kept but that still carry magenta (translucent wings, soft halos):
    treat the magenta share as background, take it out of the colour and the alpha."""
    a = np.asarray(img).astype(np.float32).copy()
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    m = np.minimum(r, b) - g
    f = np.clip((m - 20) / 235, 0, 0.92) * (al > 0)
    for i, mc in ((0, 255), (1, 0), (2, 255)):
        a[..., i] = np.clip((a[..., i] - f * mc) / np.maximum(1 - f, 0.08), 0, 255)
    a[..., 3] = al * (1 - f)
    return Image.fromarray(a.astype(np.uint8))

def load(set_, n): return unmix(key_magenta(Image.open(os.path.join(SRC, set_, n + '.jpg'))))

def main():
    S1, S2 = 'set1-wins', 'set2-background'
    # ---- Set 1: win effects
    k = load(S1, 'coin_spin_6f'); img, c = strip(k, split(k, 6)[0]); save('coin_spin', img, c, 6, 128)
    k = load(S1, 'ooze_splash_6f'); img, c = strip(k, split(k, 6)[0]); save('ooze_splash', img, c, 6, 300)
    k = load(S1, 'honey_splat_6f'); bx = split(k, 6)[0]
    k, n = kill_pink(k, region=(bx[0][0], bx[1][2]))
    img, c = strip(k, bx); save('honey_splat', img, c, 6, 300, note=f'{n} pink pixels recoloured in frames 1-2')
    k = hard(load(S1, 'sparkle_burst_6f'), 110); img, c = strip(k, split(k, 6, cuts=[272, 598, 1031, 1410, 1737])[0]); save('sparkle_burst', img, c, 6, 360, note='hard key')
    k = load(S1, 'swarm_4f'); img, c = strip(k, split(k, 4)[0]); save('swarm', img, c, 4, 320)
    save('hex_win_frame', trim(load(S1, 'hex_win_frame')), long_side=900)
    save('hive_queen_crown', trim(load(S1, 'hive_queen_crown')), long_side=520)
    for p in ('big', 'mega', 'epic'):
        save('plaque_' + p, trim(load(S1, 'plaque_' + p)), long_side=900)
    lb = Image.open(os.path.join(SRC, 'logo_backing.jpg'))
    k = load('.', 'logo_backing')
    bb = k.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox(); print('logo bbox', bb, k.size)
    save('logo_backing', trim(k), long_side=1200)
    # ---- Set 2: background movement
    k = load(S2, 'honey_drip_4f'); img, c = strip(k, split(k, 4)[0]); save('honey_drip', img, c, 4, 220)
    k = load(S2, 'hive_breathe_2f'); img, c = strip(k, split(k, 2)[0]); save('hive_breathe', img, c, 2, 420)
    k = load(S2, 'distant_bee_3f'); img, c = strip(k, split(k, 3)[0]); save('distant_bee', img, c, 3, 96)
    k = load(S2, 'neon_bee_on_off'); k = hard(k, 150); img, c = strip(k, split(k, 2)[0]); save('neon_bee', img, c, 2, 340, note='hard key, glow in CSS')
    k = load(S2, 'fluoro_light_on_off'); k = hard(k, 150); img, c = strip(k, split(k, 2)[0]); save('fluoro', img, c, 2, 360, note='hard key, cone in CSS')
    k = load(S2, 'moths_2x2'); g = split(k, 2, rows=2)
    # left column open, right folded: frame A = open, B = folded, two moths (rows)
    for i, row in enumerate(g):
        img, c = strip(k, row); save(f'moth{i+1}', img, c, 2, 90)
    save('tumbleweed', trim(load(S2, 'tumbleweed')), long_side=180)
    save('swing_sign', trim(load(S2, 'swing_sign')), long_side=520)
    k = load(S2, 'clouds_3'); a = (alpha(k) > 40)
    from scipy import ndimage  # noqa
    lab, n = ndimage.label(ndimage.binary_dilation(a, iterations=12))
    objs = sorted(ndimage.find_objects(lab), key=lambda s: (s[1].stop - s[1].start) * (s[0].stop - s[0].start), reverse=True)[:3]
    objs.sort(key=lambda s: s[1].start)
    for i, s in enumerate(objs):
        lid = lab[s[0].start + (s[0].stop - s[0].start)//2, :]  # not used
        arr = np.asarray(k).copy(); keep = lab == (list(ndimage.find_objects(lab)).index(s) + 1)
        arr[..., 3] = np.where(keep, arr[..., 3], 0)
        save(f'cloud{i+1}', trim(Image.fromarray(arr).crop((s[1].start, s[0].start, s[1].stop, s[0].stop))), long_side=420)
    # pollen: keep only crisp specks (high peak alpha, solid core)
    k = load(S2, 'pollen_dust_sheet'); A = alpha(k).astype(np.float32)
    lab, n = ndimage.label(A > 30); kept = 0; dropped = 0
    mask = np.zeros_like(A, bool); boxes = []
    for i, s in enumerate(ndimage.find_objects(lab), 1):
        reg = lab[s] == i; vals = A[s][reg]
        solid = (vals > 230).mean()
        if vals.size < 30 or solid < 0.35: dropped += 1; continue
        mask[s] |= reg; kept += 1; boxes.append(s)
    arr = np.asarray(k).copy(); arr[..., 3] = np.where(ndimage.binary_dilation(mask, iterations=2), arr[..., 3], 0)
    pk = Image.fromarray(arr)
    # pack up to 8 crisp specks into a strip of equal cells
    boxes = sorted(boxes, key=lambda s: (s[0].stop - s[0].start) * (s[1].stop - s[1].start), reverse=True)[:8]
    specks = [trim(pk.crop((s[1].start - 4, s[0].start - 4, s[1].stop + 4, s[0].stop + 4)), 2) for s in boxes]
    cw = max(s.width for s in specks); chh = max(s.height for s in specks)
    st = Image.new('RGBA', (cw * len(specks), chh), (0, 0, 0, 0))
    for i, s in enumerate(specks): st.alpha_composite(s, (i * cw + (cw - s.width) // 2, (chh - s.height) // 2))
    save('pollen', st, (cw, chh), len(specks), 40, note=f'kept {kept} crisp specks, dropped {dropped} soft ones; 8 used')
    json.dump(report, open(os.path.join(OUT, 'fx.json'), 'w'), indent=1)
    for k_, v in report.items(): print(k_, v)

if __name__ == '__main__': main()
