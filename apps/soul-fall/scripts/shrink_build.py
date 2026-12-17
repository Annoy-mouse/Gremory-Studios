"""Shrink a finished Soul Fall build: every PNG the game loads becomes a WebP.

Run after `vite build`, on the build folder that goes to Stake:

    python scripts/shrink_build.py            # build/ beside this script's app
    python scripts/shrink_build.py path/to/build

The art scripts keep writing PNGs into src/assets (lossless, easy to rebuild from), and the game code keeps
pointing at them; only the shipped copy changes. Each PNG under _app/immutable/assets is saved as a WebP
(high quality, alpha kept), its name is swapped in every .js, .css and .html file of the build, and the PNG
is removed. A PNG whose WebP would not be smaller is left alone. Files outside _app/immutable (the engine
sample's static/assets, loaded by their own names) are not touched.
"""

import sys
from pathlib import Path

from PIL import Image

QUALITY = 90  # visually identical at the sizes the game draws; alpha is kept losslessly sharp at its edges


def main() -> int:
    app = Path(__file__).resolve().parent.parent
    build = Path(sys.argv[1]) if len(sys.argv) > 1 else app / 'build'
    assets = build / '_app' / 'immutable' / 'assets'
    if not assets.is_dir():
        print(f'no {assets}: run the build first')
        return 1

    renamed: dict[str, str] = {}
    before = after = 0
    for png in sorted(assets.glob('*.png')):
        webp = png.with_suffix('.webp')
        im = Image.open(png)
        im.load()
        has_alpha = im.mode in ('RGBA', 'LA') or 'transparency' in im.info
        im = im.convert('RGBA' if has_alpha else 'RGB')
        im.save(webp, 'WEBP', quality=QUALITY, method=6, alpha_quality=100, exact=False)
        a, b = png.stat().st_size, webp.stat().st_size
        if b >= a:
            webp.unlink()
            continue
        before += a
        after += b
        renamed[png.name] = webp.name

    if not renamed:
        print('nothing to shrink')
        return 0

    # swap the names everywhere the build refers to them
    touched = 0
    for f in build.rglob('*'):
        if f.suffix not in ('.js', '.css', '.html') or not f.is_file():
            continue
        text = f.read_text(encoding='utf-8')
        new = text
        for old, rep in renamed.items():
            new = new.replace(old, rep)
        if new != text:
            f.write_text(new, encoding='utf-8')
            touched += 1

    for old in renamed:
        (assets / old).unlink()

    print(
        f'{len(renamed)} PNGs -> WebP: {before / 1048576:.1f} MB -> {after / 1048576:.1f} MB '
        f'({touched} files updated)'
    )
    return 0


if __name__ == '__main__':
    sys.exit(main())
