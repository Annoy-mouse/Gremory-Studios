"""Santa Paws title screen lettering, in the big win signs' icy materials (art/winsign/build_signs.py), drawn large so
it stays sharp on big screens:

    python art/title/build_title_art.py   -> src/assets/title/*.webp

    t_multiplier.webp  MULTIPLIER WILDS in ice
    t_maxwin.webp      MAX WIN in ice
The logo is the studio's (src/assets/title/logo.webp).
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'winsign'))
import build_signs as B  # noqa: E402

OUT = os.path.join(HERE, '..', '..', 'src', 'assets', 'title')

TEXT = {
    't_multiplier': ('big', 'MULTIPLIER WILDS', 170),
    't_maxwin': ('big', 'MAX WIN', 170),
}

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, (tier, text, size) in TEXT.items():
        im = B.heading(tier, text, size, seed=len(text) + 3)
        im.save(os.path.join(OUT, f'{name}.webp'), 'WEBP', quality=95, method=6, alpha_quality=100)
        print(name, im.size)
