"""Key Jessica's full-screen swarm-break frames (art/source/swarmbreak/, the comb wall bursting around a magenta
hole) into runtime art for the Overrun:

  swarm_break_land.jpg (2000x1125) -> web/assets/img/fx/swarm_break_land.webp, 1920x1080
  swarm_break_port.jpg (1125x2000) -> web/assets/img/fx/swarm_break_port.webp, 1080x1920

The hole becomes see-through (the reels show through it); everything else is opaque art.
"""
import os
from PIL import Image
from key_dec22 import key
from dehaze import dehaze
from key_polish import APP

SRC = os.path.join(APP, 'art', 'source', 'swarmbreak')
FX = os.path.join(APP, 'web', 'assets', 'img', 'fx')

def main():
    for name, size in [('swarm_break_land', (1920, 1080)), ('swarm_break_port', (1080, 1920))]:
        im = dehaze(key(os.path.join(SRC, name + '.jpg'))).resize(size, Image.LANCZOS)
        p = os.path.join(FX, name + '.webp')
        im.save(p, 'WEBP', quality=86, method=6)
        print(name, im.size, os.path.getsize(p))

if __name__ == '__main__':
    main()
