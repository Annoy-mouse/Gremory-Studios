"""Gremory Studios - Christmas bauble multiplier renderer (Blender 5.x, Cycles).

Renders the static, transparent layers the PixiJS bauble is built from. All layers share one orthographic camera,
so they line up exactly. The globe spin happens at runtime: a shader slides the pattern and the lettering around the
sphere between the `paint` and `gold` renders, so the lighting stays fixed while the surface turns.

    blender -b --factory-startup --python render_bauble.py -- --out masters [--size 1024] [--samples 128]
            [--colours ruby,emerald,...] [--values 25,1000] [--preview ruby:25]

Layers (masters/<name>.png):
    paint_<colour>   the sphere in that colour, lit (no decoration)
    gold             the same sphere in polished gold, lit identically (decoration shows this where the pattern is)
    spec             gloss highlights only, on black (added on top, can drift a little)
    cap              gold hanging cap with its loop
    string           the hanging string from the loop to the top of the frame
    text_<value>     the multiplier lettering, flat front view, 2:1 (wrapped onto the sphere at runtime)
    preview_<colour>_<value>   a full composite for review (pattern and lettering mapped in Blender)

Lettering: original candy-style digits built from rounded tubes (no font). Ivory with a gold outline.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
opts = {'--out': os.path.join(os.path.dirname(__file__), 'masters'), '--size': '1024', '--samples': '128',
        '--colours': 'ruby', '--values': '25', '--preview': 'ruby:25', '--only': ''}
for i in range(0, len(argv) - 1, 2):
    opts[argv[i]] = argv[i + 1]
OUT = os.path.abspath(opts['--out'])
SIZE = int(opts['--size'])
SAMPLES = int(opts['--samples'])
COLOURS = [c for c in opts['--colours'].split(',') if c]
VALUES = [v for v in opts['--values'].split(',') if v]
PREVIEW = opts['--preview']
ONLY = [s for s in opts['--only'].split(',') if s]
os.makedirs(OUT, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__))

VIEW = 1.15            # the frame shows -VIEW..VIEW cell half-sizes (same as the frost symbols)
R = 0.62               # bauble radius
CY = -0.08             # bauble centre height
TEXT_LON = 70.0        # the lettering spans longitude -62..62 degrees ...
TEXT_LAT = 35.0        # ... and latitude -31..31 degrees (a 2:1 area on the sphere)

COLOURS_RGB = {
    'ruby': (0.52, 0.0, 0.025),  # toon ramp brightens these
    'emerald': (0.0, 0.42, 0.1),
    'sapphire': (0.02, 0.12, 0.62),
    'amethyst': (0.30, 0.05, 0.55),
    'champagne': (0.85, 0.55, 0.12),
    'cyan': (0.0, 0.62, 0.86),
    'rose': (0.92, 0.18, 0.45),
    'pearl': (0.80, 0.80, 0.86),
    'copper': (0.82, 0.26, 0.02),
    'teal': (0.0, 0.5, 0.36),
}

# ------------------------------------------------------------------ scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.resolution_x = SIZE
scene.render.resolution_y = SIZE
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.color_depth = '16'
scene.view_settings.view_transform = 'Standard'
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'OPTIX'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == 'OPTIX'
    scene.cycles.device = 'GPU'
except Exception as e:  # noqa: BLE001
    print('GPU setup failed', e)

colls = {}


def coll(name):
    if name not in colls:
        c = bpy.data.collections.new(name)
        scene.collection.children.link(c)
        colls[name] = c
    return colls[name]


def link(o, layer):
    for c in o.users_collection:
        c.objects.unlink(o)
    coll(layer).objects.link(o)
    return o


cam_data = bpy.data.cameras.new('cam')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = VIEW * 2
cam = bpy.data.objects.new('cam', cam_data)
cam.location = (0, 0, 10)
scene.collection.objects.link(cam)
scene.camera = cam

# ------------------------------------------------------------------ lighting: a soft, warm, storybook key
world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
wn = world.node_tree.nodes
wl = world.node_tree.links
wbg = wn['Background']
wtc = wn.new('ShaderNodeTexCoord')
wsep = wn.new('ShaderNodeSeparateXYZ')
wl.new(wtc.outputs['Generated'], wsep.inputs[0])
wramp = wn.new('ShaderNodeValToRGB')
wmap = wn.new('ShaderNodeMapRange')
wmap.inputs['From Min'].default_value = -0.6
wmap.inputs['From Max'].default_value = 0.8
wl.new(wsep.outputs['Z'], wmap.inputs['Value'])
wl.new(wmap.outputs['Result'], wramp.inputs['Fac'])
cr = wramp.color_ramp
cr.elements[0].color = (0.10, 0.07, 0.09, 1)
cr.elements[1].color = (1.0, 0.93, 0.78, 1)
mid = cr.elements.new(0.45)
mid.color = (0.55, 0.42, 0.36, 1)
wl.new(wramp.outputs['Color'], wbg.inputs['Color'])
WORLD = 0.55
wbg.inputs['Strength'].default_value = WORLD


def look_at(o, target=(0, 0, 0)):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler()


def area(name, loc, size, energy, colour):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.shape = 'RECTANGLE'
    ld.size, ld.size_y = size
    ld.energy = energy
    ld.color = colour
    o = bpy.data.objects.new(name, ld)
    o.location = loc
    scene.collection.objects.link(o)
    look_at(o, (0, CY, 0))
    return o


area('key', (-2.6, 3.0, 4.0), (2.4, 2.4), 520, (1.0, 0.95, 0.88))
area('fill', (3.2, 0.4, 3.0), (3.0, 3.0), 150, (0.8, 0.88, 1.0))
area('rim', (1.8, 2.2, -2.5), (1.5, 3.0), 380, (1.0, 0.92, 0.8))
area('bounce', (0.0, -3.2, 2.0), (3.0, 1.2), 90, (1.0, 0.75, 0.6))

# softboxes seen only in reflections: the big cartoon window highlight and a crisp sparkle
for i, (loc, s, k) in enumerate([((-1.4, 1.5, 3.0), (1.5, 1.0), 7.0), ((1.6, -0.6, 2.6), (0.18, 0.6), 4.0),
                                  ((0.6, 1.9, 2.4), (0.6, 0.12), 3.0)]):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc)
    p = bpy.context.object
    p.scale = (s[0], s[1], 1)
    look_at(p, (0, CY, 0))
    m = bpy.data.materials.new(f'sb{i}')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Strength'].default_value = k
    nt.links.new(em.outputs[0], nt.nodes.new('ShaderNodeOutputMaterial').inputs[0])
    p.data.materials.append(m)
    p.visible_camera = False
    p.visible_diffuse = False
    p.visible_shadow = False

# ------------------------------------------------------------------ materials


def principled(name, **kw):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    names = {'base': 'Base Color', 'metal': 'Metallic', 'rough': 'Roughness', 'coat': 'Coat Weight',
             'coat_rough': 'Coat Roughness', 'sss': 'Subsurface Weight', 'spec': 'Specular IOR Level',
             'sheen': 'Sheen Weight', 'emit': 'Emission Color', 'emit_k': 'Emission Strength'}
    for k, v in kw.items():
        val = (*v, 1.0) if isinstance(v, tuple) and len(v) == 3 else v
        b.inputs[names[k]].default_value = val
    return m, m.node_tree.nodes, m.node_tree.links, b


def toon_paint(nodes, links, rgb):
    """Toon glossy lacquer (the chosen look): cartoon colour bands from a bright core to a deep rim, glowing so it
    stays vivid, under a crisp clear coat for the glossy highlights. Returns the BSDF node."""
    lw = nodes.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.45
    ramp = nodes.new('ShaderNodeValToRGB')
    cr = ramp.color_ramp
    cr.interpolation = 'EASE'
    # brighten without washing out: scale towards full strength at the same hue, then a touch of white in the core
    top = max(rgb) or 1.0
    pure = [c / top for c in rgb]
    core = [min(1.0, v * 0.92 + 0.1) for v in pure]
    mid = [v * min(1.0, top * 1.25) for v in pure]
    deep = [v * top * 0.42 for v in pure]
    cr.elements[0].color = (*core, 1)
    cr.elements[1].position = 0.85
    cr.elements[1].color = (*deep, 1)
    cr.elements.new(0.45).color = (*mid, 1)
    links.new(lw.outputs['Facing'], ramp.inputs['Fac'])
    b = nodes.new('ShaderNodeBsdfPrincipled')
    links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    links.new(ramp.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 0.45
    b.inputs['Roughness'].default_value = 0.5
    b.inputs['Coat Weight'].default_value = 1.0
    b.inputs['Coat Roughness'].default_value = 0.0
    return b


def paint_mat(rgb):
    m = bpy.data.materials.new('paint')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.remove(nt.nodes['Principled BSDF'])
    b = toon_paint(nt.nodes, nt.links, rgb)
    nt.links.new(b.outputs[0], nt.nodes['Material Output'].inputs[0])
    return m


gold_m, n, l, b = principled('gold', base=(1.0, 0.76, 0.32), metal=1.0, rough=0.2, coat=0.4, coat_rough=0.08)
spec_m, n, l, b = principled('spec', base=(0, 0, 0), rough=0.32, coat=1.0, coat_rough=0.04, spec=0.6)
ivory_m, n, l, b = principled('ivory', base=(0.97, 0.92, 0.80), rough=0.2, coat=1.0, coat_rough=0.03, sss=0.3)
gold_text_m, n, l, b = principled('gold_text', base=(1.0, 0.72, 0.25), metal=1.0, rough=0.18)
string_m, n, l, b = principled('string', base=(0.75, 0.08, 0.1), rough=0.6, sheen=0.5)

# ------------------------------------------------------------------ geometry
bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=R, location=(0, CY, 0))
sphere = bpy.context.object
bpy.ops.object.shade_smooth()

# hanging cap: a fluted gold crown with a rolled rim, and a loop on top
cap_y = CY + R * 0.93
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.16, depth=0.13, location=(0, cap_y + 0.05, 0), rotation=(math.pi / 2, 0, 0))
cap = bpy.context.object
for v in cap.data.vertices:  # flutes: a ripple around the crown
    a = math.atan2(v.co.y, v.co.x)
    k = 1 + 0.06 * math.cos(a * 16)
    v.co.x *= k
    v.co.y *= k
bv = cap.modifiers.new('bv', 'BEVEL')
bv.width = 0.012
bv.segments = 3
bpy.ops.object.shade_smooth()
cap.data.materials.append(gold_m)
link(cap, 'cap')
for yy, rr in ((cap_y - 0.015, 0.172), (cap_y + 0.115, 0.15)):
    bpy.ops.mesh.primitive_torus_add(major_radius=rr, minor_radius=0.02, location=(0, yy, 0), rotation=(math.pi / 2, 0, 0))
    t = bpy.context.object
    bpy.ops.object.shade_smooth()
    t.data.materials.append(gold_m)
    link(t, 'cap')
bpy.ops.mesh.primitive_torus_add(major_radius=0.055, minor_radius=0.015, location=(0, cap_y + 0.19, 0), rotation=(0, 0, 0))
loop = bpy.context.object
loop.rotation_euler = (0, math.pi / 2, 0)
bpy.ops.object.shade_smooth()
loop.data.materials.append(gold_m)
link(loop, 'cap')

# string: from the loop to above the frame, with a tiny knot
bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.009, depth=1.0, location=(0, cap_y + 0.24 + 0.5, 0), rotation=(math.pi / 2, 0, 0))
s = bpy.context.object
s.data.materials.append(string_m)
link(s, 'string')
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.02, location=(0, cap_y + 0.25, 0))
knot = bpy.context.object
knot.data.materials.append(string_m)
link(knot, 'string')

# ------------------------------------------------------------------ candy lettering (original, no font)
# centre lines of each glyph in a unit box (height 1: y -0.42..0.42), x roughly -0.3..0.3; (path, fillet)
GLYPHS = {
    '0': {'loop': (0.0, 0.0, 0.26, 0.41)},
    '1': {'paths': [([(-0.15, 0.27), (0.04, 0.42), (0.04, -0.42)], 0.05)], 'adv': 0.46},
    '2': {'paths': [([(-0.25, 0.2), (-0.14, 0.4), (0.12, 0.42), (0.26, 0.24), (0.2, 0.02), (-0.27, -0.42), (0.29, -0.42)], 0.1)]},
    '3': {'paths': [([(-0.25, 0.33), (-0.02, 0.43), (0.24, 0.3), (0.2, 0.08), (-0.04, 0.02), (0.22, -0.06), (0.27, -0.28), (0.02, -0.43), (-0.26, -0.33)], 0.1)]},
    '4': {'paths': [([(0.14, -0.42), (0.14, 0.42), (-0.29, -0.13), (0.31, -0.13)], 0.03)]},
    '5': {'paths': [([(0.26, 0.42), (-0.17, 0.42), (-0.22, 0.04), (0.06, 0.1), (0.26, -0.1), (0.23, -0.34), (0.0, -0.43), (-0.26, -0.33)], 0.09)]},
    'x': {'paths': [([(-0.17, 0.17), (0.17, -0.17)], 0.0), ([(-0.17, -0.17), (0.17, 0.17)], 0.0)], 'adv': 0.5, 'y': -0.12},
}
ADV = 0.66


def fillet(pts, radius, steps=12):
    P = [Vector((x, y, 0)) for x, y in pts]
    if radius <= 0 or len(P) < 3:
        return P
    out = [P[0]]
    for i in range(1, len(P) - 1):
        a, b, c = P[i - 1], P[i], P[i + 1]
        u, v = (a - b).normalized(), (c - b).normalized()
        ang = u.angle(v)
        if ang > math.pi - 1e-3:
            out.append(b)
            continue
        rr = min(radius, (a - b).length * 0.45 * math.tan(ang / 2), (c - b).length * 0.45 * math.tan(ang / 2))
        t = rr / math.tan(ang / 2)
        p1, p2 = b + u * t, b + v * t
        centre = b + (u + v).normalized() * (rr / math.sin(ang / 2))
        a1 = math.atan2(p1.y - centre.y, p1.x - centre.x)
        a2 = math.atan2(p2.y - centre.y, p2.x - centre.x)
        da = (a2 - a1 + math.pi) % (2 * math.pi) - math.pi
        for k in range(steps + 1):
            an = a1 + da * k / steps
            out.append(Vector((centre.x + rr * math.cos(an), centre.y + rr * math.sin(an), 0)))
    out.append(P[-1])
    return out


def tube(name, path, radius, mat, layer, z=0.0, seg=24):
    """Sweep a round tube along a path, with round end caps (the cane builder, simplified)."""
    import bmesh
    pts = []
    for i in range(1, len(path)):
        a, b = path[i - 1], path[i]
        n_ = max(1, int((b - a).length / 0.01))
        pts += [a.lerp(b, k / n_) for k in range(0 if i == 1 else 1, n_ + 1)]
    bm = bmesh.new()
    rings = []
    bz = Vector((0, 0, 1))
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        nr = Vector((-t.y, t.x, 0))
        rings.append([bm.verts.new(p + (nr * math.cos(2 * math.pi * k / seg) + bz * math.sin(2 * math.pi * k / seg)) * radius) for k in range(seg)])
    for i in range(len(rings) - 1):
        for k in range(seg):
            bm.faces.new((rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k]))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for poly in me.polygons:
        poly.use_smooth = True
    o = bpy.data.objects.new(name, me)
    o.location.z = z
    me.materials.append(mat)
    scene.collection.objects.link(o)
    for p in (pts[0], pts[-1]):  # round ends
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=radius, location=(p.x, p.y, z))
        e = bpy.context.object
        bpy.ops.object.shade_smooth()
        e.data.materials.append(mat)
        link(e, layer)
    return link(o, layer)


def glyph_paths(ch):
    g = GLYPHS[ch]
    if 'loop' in g:
        cx, cy, rx, ry = g['loop']
        n_ = 64
        return [[Vector((cx + rx * math.cos(2 * math.pi * k / n_ * 1.02 - 0.3), cy + ry * math.sin(2 * math.pi * k / n_ * 1.02 - 0.3), 0)) for k in range(n_ + 1)]]
    dy = g.get('y', 0.0)
    return [fillet([(x, y + dy) for x, y in p], f) for p, f in g['paths']]


FONT = os.path.join(HERE, 'fonts', 'LuckiestGuy-Regular.ttf')  # Luckiest Guy, Apache 2.0 (fonts/LICENSE.txt)
# slot-game gold: a glossy vertical gradient (bright yellow top -> deep orange foot) with crisp bevel highlights
lettering_gold, n_, l_, b_ = principled('lettering_gold', metal=0.35, rough=0.22, coat=1.0, coat_rough=0.02, spec=0.8)
_tc = n_.new('ShaderNodeTexCoord')
_sep = n_.new('ShaderNodeSeparateXYZ')
l_.new(_tc.outputs['Object'], _sep.inputs[0])
_mr = n_.new('ShaderNodeMapRange')
_mr.inputs['From Min'].default_value = -0.12
_mr.inputs['From Max'].default_value = 0.62
l_.new(_sep.outputs['Y'], _mr.inputs['Value'])
_ramp = n_.new('ShaderNodeValToRGB')
_cr = _ramp.color_ramp
_cr.elements[0].color = (0.82, 0.30, 0.01, 1)
_cr.elements[1].color = (1.0, 0.96, 0.55, 1)
_cr.elements.new(0.45).color = (1.0, 0.68, 0.08, 1)
l_.new(_mr.outputs['Result'], _ramp.inputs['Fac'])
l_.new(_ramp.outputs['Color'], b_.inputs['Base Color'])
lettering_outline, n_, l_, b_ = principled('lettering_outline', base=(0.09, 0.0, 0.015), rough=0.4, coat=0.3, coat_rough=0.1)


def text_obj(name, body, font, layer, extrude, bevel, offset, z, mat):
    cd = bpy.data.curves.new(name, 'FONT')
    cd.body = body
    cd.font = font
    cd.align_x = 'CENTER'
    cd.align_y = 'CENTER'
    cd.size = 1.0
    cd.space_character = 0.92
    cd.extrude = extrude
    cd.bevel_depth = bevel
    cd.bevel_resolution = 5
    cd.offset = offset
    cd.materials.append(mat)
    o = bpy.data.objects.new(name, cd)
    o.location.z = z
    scene.collection.objects.link(o)
    return link(o, layer)


def build_text(value, layer):
    """'<value>x' in Luckiest Guy: puffy bevelled gold letters on a thick dark outline, fitted into the 2:1 area."""
    font = bpy.data.fonts.load(FONT, check_existing=True)
    body = f'{value}×' if str(value).isdigit() else str(value)  # multipliers get the ×; WILD is written as is
    front = text_obj(f'{layer}_gold', body, font, layer, extrude=0.05, bevel=0.028, offset=0.0, z=0.0, mat=lettering_gold)
    if False:  # every value now uses the clean 2D outline (outline_words.py); the 3D offset outline stepped badly
        back = text_obj(f'{layer}_outline', body, font, layer, extrude=0.03, bevel=0.02, offset=0.095, z=-0.09, mat=lettering_outline)
    else:
        # words (WILD): the curve offset spikes on W / I corners, so the outline is the letters rounded outwards by a
        # thick bevel instead - same thickness and soft look as the numbers' outline, no spikes; slightly tighter
        # spacing so the word fills the same area as '1000x'
        # words (WILD): Blender's curve offset / bevel spike on the W's sharp corners, so only the gold letters are
        # rendered here and outline_words.py adds the dark outline in 2D (same colour and thickness, no spikes)
        # readable on a small ball: generous spacing so the thin I never touches the W or L, and a narrower word that
        # stays on the flatter front of the sphere (the sides squash letters as they curve away)
        word = not str(value).isdigit()
        front.data.space_character = 1.12 if word else 0.96
        bpy.context.view_layer.update()
        bb = [Vector(c) for c in front.bound_box]
        x0, x1 = min(c.x for c in bb), max(c.x for c in bb)
        y0, y1 = min(c.y for c in bb), max(c.y for c in bb)
        k = min((1.36 if word else 1.6) / (x1 - x0), (0.62 if word else 0.66) / (y1 - y0))
        front.scale = (k, k, k)
        front.location.x = -(x0 + x1) / 2 * k
        front.location.y = -(y0 + y1) / 2 * k
        return
    bpy.context.view_layer.update()
    # centre on the real outline (the font's own vertical centring is off), then fill the 2.0 x 1.0 area
    bb = [Vector(c) for c in back.bound_box]
    x0, x1 = min(c.x for c in bb), max(c.x for c in bb)
    y0, y1 = min(c.y for c in bb), max(c.y for c in bb)
    k = min(1.8 / (x1 - x0), 0.84 / (y1 - y0))
    for o in (front, back):
        o.scale = (k, k, k)
        o.location.x = -(x0 + x1) / 2 * k
        o.location.y = -(y0 + y1) / 2 * k


# ------------------------------------------------------------------ the preview material: pattern + lettering on the sphere
def decorated_mat(rgb, value, colour):
    m = bpy.data.materials.new('decorated')
    m.use_nodes = True
    nt = m.node_tree
    nodes, links = nt.nodes, nt.links
    nodes.clear()
    out = nodes.new('ShaderNodeOutputMaterial')
    paint = toon_paint(nodes, links, rgb)
    gold = nodes.new('ShaderNodeBsdfPrincipled')
    for k, v in (('Base Color', (1.0, 0.76, 0.32, 1)), ('Metallic', 1.0), ('Roughness', 0.2), ('Coat Weight', 0.4)):
        gold.inputs[k].default_value = v
    tc = nodes.new('ShaderNodeTexCoord')
    sep = nodes.new('ShaderNodeSeparateXYZ')
    links.new(tc.outputs['Object'], sep.inputs[0])
    # longitude / latitude from the object-space position (y up, z towards the camera)
    lon = nodes.new('ShaderNodeMath'); lon.operation = 'ARCTAN2'
    links.new(sep.outputs['X'], lon.inputs[0]); links.new(sep.outputs['Z'], lon.inputs[1])
    ny = nodes.new('ShaderNodeMath'); ny.operation = 'DIVIDE'; ny.inputs[1].default_value = R
    links.new(sep.outputs['Y'], ny.inputs[0])
    lat = nodes.new('ShaderNodeMath'); lat.operation = 'ARCSINE'; lat.use_clamp = False
    links.new(ny.outputs[0], lat.inputs[0])
    u = nodes.new('ShaderNodeMath'); u.operation = 'MULTIPLY_ADD'; u.inputs[1].default_value = 1 / (2 * math.pi); u.inputs[2].default_value = 0.5
    links.new(lon.outputs[0], u.inputs[0])
    v = nodes.new('ShaderNodeMath'); v.operation = 'MULTIPLY_ADD'; v.inputs[1].default_value = 1 / math.pi; v.inputs[2].default_value = 0.5
    links.new(lat.outputs[0], v.inputs[0])
    uv = nodes.new('ShaderNodeCombineXYZ')
    links.new(u.outputs[0], uv.inputs['X']); links.new(v.outputs[0], uv.inputs['Y'])
    pat = nodes.new('ShaderNodeTexImage')
    pat.image = bpy.data.images.load(os.path.join(OUT, f'pattern_{colour}.png'))
    pat.image.colorspace_settings.name = 'Non-Color'
    links.new(uv.outputs[0], pat.inputs['Vector'])
    mix = nodes.new('ShaderNodeMixShader')
    links.new(pat.outputs['Alpha'], mix.inputs['Fac'])
    links.new(paint.outputs[0], mix.inputs[1])
    links.new(gold.outputs[0], mix.inputs[2])
    # lettering decal: lon -TEXT_LON..TEXT_LON, lat -TEXT_LAT..TEXT_LAT -> image 0..1
    du = nodes.new('ShaderNodeMath'); du.operation = 'MULTIPLY_ADD'; du.inputs[1].default_value = 180 / (2 * TEXT_LON * math.pi); du.inputs[2].default_value = 0.5
    links.new(lon.outputs[0], du.inputs[0])
    dv = nodes.new('ShaderNodeMath'); dv.operation = 'MULTIPLY_ADD'; dv.inputs[1].default_value = 180 / (2 * TEXT_LAT * math.pi); dv.inputs[2].default_value = 0.5
    links.new(lat.outputs[0], dv.inputs[0])
    duv = nodes.new('ShaderNodeCombineXYZ')
    links.new(du.outputs[0], duv.inputs['X']); links.new(dv.outputs[0], duv.inputs['Y'])
    txt = nodes.new('ShaderNodeTexImage')
    txt.image = bpy.data.images.load(os.path.join(OUT, f'text_{value}.png'))
    txt.extension = 'CLIP'
    links.new(duv.outputs[0], txt.inputs['Vector'])
    emit = nodes.new('ShaderNodeEmission')
    links.new(txt.outputs['Color'], emit.inputs['Color'])
    emit.inputs['Strength'].default_value = 1.0
    mix2 = nodes.new('ShaderNodeMixShader')
    links.new(txt.outputs['Alpha'], mix2.inputs['Fac'])
    links.new(mix.outputs[0], mix2.inputs[1])
    links.new(emit.outputs[0], mix2.inputs[2])
    links.new(mix2.outputs[0], out.inputs[0])
    return m


# ------------------------------------------------------------------ render helpers
def render(name, show, size=(SIZE, SIZE)):
    if ONLY and not any(name.startswith(o) for o in ONLY):
        return
    for cname, c in colls.items():
        c.hide_render = cname not in show
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.filepath = os.path.join(OUT, f'{name}.png')
    bpy.ops.render.render(write_still=True)
    print('rendered', name)


def set_body(mat):
    sphere.data.materials.clear()
    sphere.data.materials.append(mat)
    link(sphere, 'body')


set_body(gold_m)
render('gold', ['body'])
set_body(spec_m)
wbg.inputs['Strength'].default_value = 0.0
render('spec', ['body'])
wbg.inputs['Strength'].default_value = WORLD
for c in COLOURS:
    set_body(paint_mat(COLOURS_RGB[c]))
    render(f'paint_{c}', ['body'])
render('cap', ['cap'])
render('string', ['string'])

# lettering: build each value, render it flat with the camera framing the 2:1 text area
cam.location = (0, 0, 10)
saved_scale = cam_data.ortho_scale
cam_data.ortho_scale = 2.0
PREVIEWS = [p_.split(':') for p_ in PREVIEW.split(',') if p_]
for value in sorted(set(VALUES + [v_ for _, v_ in PREVIEWS])):
    layer = f'text_{value}'
    build_text(value, layer)
    cam.location = (0, CY * 0 , 10)
    render(layer, [layer], size=(SIZE // 2, SIZE // 4))
    coll(layer).hide_render = True
cam_data.ortho_scale = saved_scale

for c, value in PREVIEWS:
    set_body(decorated_mat(COLOURS_RGB[c], value, c))
    render(f'preview_{c}_{value}', ['body', 'cap', 'string'])
print('done', OUT)
