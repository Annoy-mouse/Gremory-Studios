#!/usr/bin/env python3
"""Copies the Zombee rig and the Gremory Rig player (branch tools/gremory-rig) into the game.
    python art/tools/import_rig.py <path to packages/gremory-rig>
Out: web/js/rig/{core,canvas}.js (copied as they are) and web/assets/img/zb/rig/ (zombee.rig.json + pictures).
The pictures are shrunk to the size the game draws them: a 330 px bee, sharp up to about 2.8 screen pixels per
stage pixel. The rig keeps each picture's original w/h as its size in rig units, so nothing moves.
game_tweaks() then adjusts him for this game's size: darker pincers that close, bigger eyes that
fill their sockets, and a bigger stinger. They are applied on every import, so a newer rig keeps them."""
import json, shutil, sys
from pathlib import Path
from PIL import Image

src = Path(sys.argv[1]); web = Path(__file__).resolve().parents[2] / 'web'
js = web / 'js/rig'; out = web / 'assets/img/zb/rig'
PX_PER_UNIT = 0.5
js.mkdir(parents=True, exist_ok=True); out.mkdir(parents=True, exist_ok=True)
for f in ('core.js', 'canvas.js'): shutil.copyfile(src / 'src' / f, js / f)
ex = src / 'examples/zombee2'
rig = json.loads((ex / 'zombee.rig.json').read_text(encoding='utf-8'))

def game_tweaks(rig, art):
    bone = {b['id']: b for b in rig['bones']}; slot = {s['id']: s for s in rig['slots']}
    # pincers: dark mahogany with the shine kept, so they stand out on the gold chest; tips turned in under the chin
    m = art['mandible']; r, g, b, a = m.split()
    art['mandible'] = Image.merge('RGBA', (*(c.point(lambda v, p=p: int(255 * (v / 255) ** p)) for c, p in ((r, 2.4), (g, 1.9), (b, 1.5))), a))
    for s in 'LR':
        bone[f'mandible-{s}'].update(rot=-11)
    # eyes: moved out and enlarged to fill the head's sockets, rims included (the lids follow)
    for n, x, y, k in (('eye-big', -143, -188, .75), ('eye-small', 162, -186, .69)):
        bone[n].update(x=x, y=y)
        for s in rig['slots']:
            if s['bone'] == n: s.update(sx=k, sy=k)
    # stinger: 30% bigger, with its venom drop and burst kept at the tip
    slot['stinger'].update(sx=slot['stinger']['sx'] * 1.3, sy=slot['stinger']['sy'] * 1.3)
    for n in ('venom', 'sting-burst'): bone[n]['y'] = round(bone[n]['y'] * 1.3, 2)


art = {n: Image.open(ex / i['src']).convert('RGBA') for n, i in rig['images'].items()}
game_tweaks(rig, art)
used = {}   # picture -> the biggest scale it is drawn at (its own slot, or a slot that swaps to it)
for s in rig['slots']:
    k = max(abs(s.get('sx', 1)), abs(s.get('sy', 1)))
    if s.get('image'): used[s['image']] = max(used.get(s['image'], 0), k)
    for a in rig['animations'].values():
        for key in a['tracks'].get(f"slot.{s['id']}.image", []):
            if key['v']: used[key['v']] = max(used.get(key['v'], 0), k)
rig['images'] = {n: i for n, i in rig['images'].items() if n in used}
for old in out.glob('*.webp'): old.unlink()
for n, i in rig['images'].items():
    im = art[n]; k = min(1, used[n] * PX_PER_UNIT)
    im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS).save(out / i['src'], quality=90, method=6)
(out / 'zombee.rig.json').write_text(json.dumps(rig, separators=(',', ':')) + '\n', encoding='utf-8', newline='\n')
print(len(rig['images']), 'pictures,', sum(f.stat().st_size for f in out.iterdir()) // 1024, 'KB')
