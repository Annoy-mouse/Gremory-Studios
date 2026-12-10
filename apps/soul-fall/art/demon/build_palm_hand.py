"""Give the Demon's open-hand arm a hand (Jessica, 2026-12-10: "her hand is missing").

The rig's armBackPalm layer (the arm she holds hellfire up on) was painted with only a stub of a hand at
the wrist. This borrows the clawed hand from her hanging arm (armBack), turns it palm-up and tucks its
wrist under the palm arm's cuff, so her claws curl up around the hellfire.

  python art/demon/build_palm_hand.py        (from apps/soul-fall)

Reads art/demon/armBackPalm_painted.webp (the layer as built by build_demon.py) and
src/assets/demon/armBack.webp; writes src/assets/demon/armBackPalm.webp (a little wider, to the right,
so the fingers fit; its top-left stays where the rig places it). Run it again after build_demon.py.
"""
import os

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.normpath(os.path.join(HERE, '..', '..'))
PAINTED = os.path.join(HERE, 'armBackPalm_painted.webp')
ARM = os.path.join(APP, 'src', 'assets', 'demon', 'armBack.webp')
OUT = os.path.join(APP, 'src', 'assets', 'demon', 'armBackPalm.webp')

HAND = (80, 356, 154, 448)  # the hand on the hanging arm, below its cuff (left, top, right, bottom)
TURN = 158  # degrees: fingers from hanging down to curling up
WRIST_AT = (150, 166)  # where the hand's wrist goes on the palm arm (under its cuff)
WIDTH = 240  # the new layer's width


def main():
    palm = Image.open(PAINTED).convert('RGBA')
    hand = Image.open(ARM).convert('RGBA').crop(HAND)
    turned = hand.rotate(TURN, resample=Image.BICUBIC, expand=True)
    # where the wrist (the top of the crop, a little right of its middle) ends up after turning
    marker = Image.new('L', hand.size, 0)
    marker.putpixel((hand.width // 2 + 8, 2), 255)
    wx, wy = marker.rotate(TURN, resample=Image.NEAREST, expand=True).getbbox()[:2]
    out = Image.new('RGBA', (max(WIDTH, palm.width), palm.height), (0, 0, 0, 0))
    out.alpha_composite(turned, (WRIST_AT[0] - wx, WRIST_AT[1] - wy))
    out.alpha_composite(palm, (0, 0))  # the cuff sits over the hand's wrist
    out.save(OUT, quality=92, method=6)
    print('wrote', OUT, out.size)


if __name__ == '__main__':
    main()
