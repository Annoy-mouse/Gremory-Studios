"""
Soul Fall art harmonizing pass (Dec 9 2026).

The art came from several generators and prompts, so pieces differ in colour, contrast and warmth.
This pass moves each GROUP of pieces part of the way toward one anchor (Jessica's altar room,
art/buy_cards/altar_room.jpg): its contrast, its colourfulness and its warm cast. A group is graded
with one shared transform, so a rig's parts, or a royal and its Heaven/Hell letters, stay consistent
with each other. Symbols also get the same thin dark outline. Glows, fog, particles and souls are left
alone (they are light, not paint).

Originals are kept in art/_pre_harmonize/ (same paths). Run again to re-grade from those originals.

    python scripts/harmonize_art.py [strength=0.5]
"""
import os, shutil, sys, glob
import numpy as np
from PIL import Image
from scipy import ndimage
from skimage import color

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKUP = os.path.join(ROOT, 'art', '_pre_harmonize')
K = float(sys.argv[1]) if len(sys.argv) > 1 else 0.5
OUTLINE = (34, 22, 18)

def P(*a): return os.path.join(ROOT, *a)

def groups():
    g = []
    S = 'art/symbols'; FX = 'src/assets/symbolfx'
    for L in 'JQKA':
        g.append(('royal ' + L, [f'{S}/{L}.png', f'{FX}/royal_{L}_heaven.png', f'{FX}/royal_{L}_hell.png'], True))
    g.append(('heaven book', [f'{S}/L1.png', f'{FX}/book_L1_half.png', f'{FX}/book_L1_open.png'], True))
    g.append(('hell book', [f'{S}/L2.png', f'{FX}/book_L2_half.png', f'{FX}/book_L2_open.png', f'{FX}/book_page.png'], True))
    g.append(('whip', [f'{S}/M1.png'] + [f'{FX}/whip_{i}.png' for i in range(6)], True))
    g.append(('sword', [f'{S}/M2.png'], True))
    g.append(('angel symbol', [f'{S}/H1.png', f'{FX}/H1_smile.png'] + sorted(glob.glob(P(FX, 'rig', 'angel_*.png'))), True))
    g.append(('demon symbol', [f'{S}/H2.png', f'{FX}/H2_smile.png'] + sorted(glob.glob(P(FX, 'rig', 'demon_*.png'))), True))
    g.append(('scatter', [f'{S}/S.png', f'{FX}/scatter_ring.png'], True))
    g.append(('wild', [f'{S}/W2.png', f'{S}/W3.png', f'{S}/W5.png'], True))
    skip = {'burst', 'feather', 'soul', 'halo', 'ember', 'hellfire', 'crown'}  # light, not paint
    g.append(('angel rig', [p for p in sorted(glob.glob(P('src/assets/angel/*.webp'))) if os.path.basename(p)[:-5] not in skip], False))
    g.append(('demon rig', [p for p in sorted(glob.glob(P('src/assets/demon/*.webp'))) if os.path.basename(p)[:-5] not in skip], False))
    g.append(('demon whip', ['src/assets/characters/demon_whip.png'], False))
    g.append(('cards', ['src/assets/soulchoice/card_yinyang.png'] + sorted(glob.glob(P('src/assets/soulchoice/front_*.png')))
              + sorted(glob.glob(P('src/assets/buycards/*.png'))), False))
    g.append(('scales', [f'src/assets/scale/scale_{n}.png' for n in ('beamL', 'beamR', 'cap', 'pan_gold', 'pan_iron', 'pillar')], False))
    g.append(('plaques', sorted(glob.glob(P('src/assets/wins/plaque_*.png'))), False))
    return [(n, [p if os.path.isabs(p) else P(p) for p in files], outline) for n, files, outline in g]

def lab_of(img):
    a = np.asarray(img.convert('RGBA')).astype(np.float32) / 255
    return color.rgb2lab(a[..., :3]), a[..., 3]

def stats(labs):
    L = np.concatenate([l[..., 0][m] for l, m in labs]); A = np.concatenate([l[..., 1][m] for l, m in labs])
    B = np.concatenate([l[..., 2][m] for l, m in labs])
    return dict(Lm=L.mean(), Ls=L.std(), am=A.mean(), bm=B.mean(), C=np.hypot(A, B).mean())

anchor_lab, _ = lab_of(Image.open(P('art/buy_cards/altar_room.jpg')))
T = stats([(anchor_lab, np.ones(anchor_lab.shape[:2], bool))])

def original(path):
    rel = os.path.relpath(path, ROOT); bak = os.path.join(BACKUP, rel)
    if not os.path.exists(bak):
        os.makedirs(os.path.dirname(bak), exist_ok=True); shutil.copy2(path, bak)
    return Image.open(bak)

def outline(rgba, px):
    a = np.asarray(rgba)[..., 3] > 40
    ring = ndimage.binary_dilation(a, iterations=px) & ~a
    soft = ndimage.gaussian_filter(ring.astype(np.float32), 0.8)
    under = np.zeros(a.shape + (4,), np.uint8); under[..., :3] = OUTLINE
    under[..., 3] = np.clip(soft * 255 * 0.9, 0, 255).astype(np.uint8)
    base = Image.fromarray(under, 'RGBA'); base.alpha_composite(rgba); return base

def main():
    print(f'anchor: L {T["Lm"]:.1f}±{T["Ls"]:.1f}  chroma {T["C"]:.1f}  cast a {T["am"]:.1f} b {T["bm"]:.1f}  strength {K}')
    for name, files, do_outline in groups():
        files = [f for f in files if os.path.exists(f) or os.path.exists(os.path.join(BACKUP, os.path.relpath(f, ROOT)))]
        if not files: continue
        imgs = [original(f).convert('RGBA') for f in files]
        labs = [lab_of(im) for im in imgs]
        S = stats([(l, a > 0.5) for l, a in labs])
        cs = 1 + K * (T['Ls'] / max(S['Ls'], 1e-3) - 1); cs = float(np.clip(cs, 0.85, 1.2))
        ch = 1 + K * (T['C'] / max(S['C'], 1e-3) - 1); ch = float(np.clip(ch, 0.75, 1.15))
        for f, im, (lab, alpha) in zip(files, imgs, labs):
            L = (lab[..., 0] - S['Lm']) * cs + S['Lm'] + K * 0.3 * (T['Lm'] - S['Lm'])
            A = (lab[..., 1] - S['am']) * ch + S['am'] * ch + K * 0.5 * (T['am'] - S['am'] * ch)
            B = (lab[..., 2] - S['bm']) * ch + S['bm'] * ch + K * 0.5 * (T['bm'] - S['bm'] * ch)
            rgb = np.clip(color.lab2rgb(np.dstack([np.clip(L, 0, 100), A, B])), 0, 1)
            out = Image.fromarray((np.dstack([rgb, alpha]) * 255).round().astype(np.uint8), 'RGBA')
            if do_outline and os.path.sep + 'symbols' + os.path.sep in f:
                out = outline(out, max(2, round(out.size[0] / 170)))
            if f.endswith('.webp'): out.save(f, 'WEBP', quality=92, method=6)
            elif f.endswith('.jpg'): out.convert('RGB').save(f, quality=92)
            else: out.save(f, optimize=True)
        print(f'{name:14s} {len(files):2d} files  contrast x{cs:.2f}  colour x{ch:.2f}  (L {S["Lm"]:.0f}±{S["Ls"]:.0f}, chroma {S["C"]:.0f})')

if __name__ == '__main__':
    main()
