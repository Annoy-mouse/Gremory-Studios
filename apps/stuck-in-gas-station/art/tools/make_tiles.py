"""Bonus buy tiles: each tile shows the background its feature plays on (Jessica, Dec 16).

Tall tiles (3:4, landscape menu) are cut from the feature's tall background; wide tiles (4:3, portrait menu) from its
wide one. The offset picks the part of the painting that says the most about that feature.
Out: web/assets/img/tile_<mode>_land.webp (600x800) and tile_<mode>_port.webp (800x600).
"""
import os
from PIL import Image
from key_polish import APP

IMG = os.path.join(APP, 'web', 'assets', 'img')
# mode: (background, tall crop top 0..1, wide crop left 0..1)
TILES = {
    'get_bonus': ('bg_getbonus', .5, .5),
    'day_4_start': ('bg_day4', .5, .5),          # tall: the storm above, the station below (Dec 16 redraw)
    'beekeeper_bonus': ('bg_beekeeper', 1, 0),     # the beekeeper's smoking truck
    'bloom_season': ('bg_bloom', .5, .5),
    'last_stand': ('bg_laststand', .5, .5),
    'swarm_spin': ('bg_base', .5, .5),        # Swarm Spin plays on the base game background
}

for mode, (bg, ty, wx) in TILES.items():
    tall = Image.open(os.path.join(IMG, f'{bg}_port.webp')).convert('RGB')   # 1080x1920
    h = tall.width * 4 // 3; y = round((tall.height - h) * ty)
    tall.crop((0, y, tall.width, y + h)).resize((600, 800), Image.LANCZOS).save(os.path.join(IMG, f'tile_{mode}_land.webp'), quality=84)
    wide = Image.open(os.path.join(IMG, f'{bg}_land.webp')).convert('RGB')   # 1920x1080
    w = wide.height * 4 // 3; x = round((wide.width - w) * wx)
    wide.crop((x, 0, x + w, wide.height)).resize((800, 600), Image.LANCZOS).save(os.path.join(IMG, f'tile_{mode}_port.webp'), quality=84)
    print(mode, bg)
