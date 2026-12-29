#!/usr/bin/env python3
"""Copies the Zombee rig and the Gremory Rig player (branch tools/gremory-rig) into the game.
    python art/tools/import_rig.py <path to packages/gremory-rig>
Out: web/js/rig/{core,canvas}.js (copied as they are) and web/assets/img/zb/rig/ (zombee.rig.json + pictures).
The pictures are shrunk to the size the game draws them: a 330 px bee, sharp up to about 2.8 screen pixels per
stage pixel. The rig keeps each picture's original w/h as its size in rig units, so nothing moves.
game_tweaks() then adjusts him for this game's size: darker pincers that close, a mouth for the roar and the
sleep, bigger eyes that fill their sockets, and a bigger stinger. They are applied on every import, so a newer rig keeps them."""
import json, math, shutil, sys
from pathlib import Path
from PIL import Image, ImageDraw

src = Path(sys.argv[1]); web = Path(__file__).resolve().parents[2] / 'web'
js = web / 'js/rig'; out = web / 'assets/img/zb/rig'
PX_PER_UNIT = 0.5
js.mkdir(parents=True, exist_ok=True); out.mkdir(parents=True, exist_ok=True)
for f in ('core.js', 'canvas.js'): shutil.copyfile(src / 'src' / f, js / f)
ex = src / 'examples/zombee2'
rig = json.loads((ex / 'zombee.rig.json').read_text(encoding='utf-8'))

def draw_mouth():
    """an open mouth in the game's ink style: thick wobbly black outline, dark inside, a tongue. No teeth."""
    k, w, h = 4, 360, 260
    im = Image.new('RGBA', (w * k, h * k)); d = ImageDraw.Draw(im)
    def blob(rx, ry, wob):
        pts = []
        for i in range(120):
            a = i / 120 * 2 * math.pi; q = 1 + wob * math.sin(3 * a + .6) + wob * .6 * math.sin(5 * a)
            y = math.sin(a)
            pts.append(((w / 2 + rx * q * math.cos(a) * (1 - .12 * y)) * k, (h / 2 + ry * q * (y if y > 0 else y * .8)) * k))
        return pts
    d.polygon(blob(168, 122, .03), fill='#0b0612')
    inner = Image.new('L', im.size); ImageDraw.Draw(inner).polygon(blob(140, 95, .03), fill=255)
    fill = Image.new('RGBA', im.size, '#4a1020'); f = ImageDraw.Draw(fill)
    f.ellipse([80 * k, -60 * k, 280 * k, 130 * k], fill='#24060f')                                        # the throat
    f.ellipse([95 * k, 158 * k, 265 * k, 300 * k], fill='#9c3f5c', outline='#0b0612', width=7 * k)        # the tongue
    f.ellipse([125 * k, 172 * k, 175 * k, 190 * k], fill='#c8708a')
    im.paste(fill, (0, 0), inner)
    return im.resize((w, h), Image.LANCZOS)


def game_tweaks(rig, art):
    bone = {b['id']: b for b in rig['bones']}; slot = {s['id']: s for s in rig['slots']}; anims = rig['animations']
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
    # the mouth: hidden except in the roar (wide open, where the breath comes from) and asleep (a small snoring O)
    art['mouth'] = draw_mouth(); rig['images']['mouth'] = {'src': 'mouth.webp', 'w': 360, 'h': 260}
    rig['bones'].append({'id': 'mouth', 'parent': 'head', 'x': 9, 'y': -46, 'rot': 0, 'sx': 1, 'sy': 1})
    at = next(i for i, s in enumerate(rig['slots']) if s['id'] == 'head') + 1
    rig['slots'].insert(at, {'id': 'mouth', 'bone': 'mouth', 'image': 'mouth', 'anchor': [.5, .5], 'x': 0, 'y': 0, 'rot': 0, 'sx': .5, 'sy': .5, 'alpha': 0})
    key = lambda *ks: [{'t': t, 'v': v, 'ease': e} for t, v, e in ks]
    anims['roar']['tracks'].update({
        'slot.mouth.alpha': key((0, 0, 'step'), (.2, 1, 'step'), (1.04, 0, 'step')),
        'bone.mouth.sx': key((0, .5, 'step'), (.2, .5, 'out'), (.32, 1, 'backOut'), (.85, .95, 'in'), (1.04, .5, 'step')),
        'bone.mouth.sy': key((0, .12, 'step'), (.2, .12, 'out'), (.32, 1, 'backOut'), (.85, .9, 'in'), (1.04, .1, 'step'))})
    bone['toxic-breath'].update(x=30, y=-46)
    anims['sleep']['tracks'].update({
        'slot.mouth.alpha': key((0, 1, 'step')),
        'bone.mouth.sx': key((0, .5, 'sineInOut'), (1.8, .42, 'sineInOut'), (3.6, .5, 'sineInOut')),
        'bone.mouth.sy': key((0, .3, 'sineInOut'), (1.8, .58, 'sineInOut'), (3.6, .3, 'sineInOut'))})
    bone['drool'].update(parent='head', x=14, y=-40); slot['drool'].update(sx=.4, sy=.4)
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
