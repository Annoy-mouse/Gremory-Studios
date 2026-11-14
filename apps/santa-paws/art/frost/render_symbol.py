"""Gremory Studios - frost symbol renderer (Blender 5.x, Cycles).

Builds one frozen Christmas symbol (a faceted crystal letter inside an ice cube) and renders every art layer
separately with a transparent background, all from the same camera, so PixiJS can stack and animate them.

    blender -b --factory-startup --python render_symbol.py -- --symbol A --out <dir> [--size 1024] [--samples 160]

Layers written to <dir>/<layer>.png:
    bg      deep background: winter sky gradient with soft Christmas bokeh
    env     snowy environment: drifts and frosted pines at the back of the cube
    rear    rear crystal border: the cube's inner ice walls
    frost   internal ice surface: frost crystals over the inside, clear in the middle
    letter  the crystal letter with its polished silver rim
    spec    letter highlights only (black elsewhere; added on top)
    snow    front snow resting on the letter and frame
    front   front frosted rim of the cube with icy corner crystals and icicles

The letter shapes are designed here (LETTERS) as polygons; no font is used.
"""
import math
import os
import random
import sys

import bpy
import bmesh
from mathutils import Vector

# ---------------------------------------------------------------- options
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
opts = {'--symbol': 'A', '--out': os.path.join(os.path.dirname(__file__), 'masters', 'A'), '--size': '1024', '--samples': '160', '--only': ''}
for i in range(0, len(argv) - 1, 2):
    opts[argv[i]] = argv[i + 1]
SYMBOL = opts['--symbol']
OUT = os.path.abspath(opts['--out'])
SIZE = int(opts['--size'])
SAMPLES = int(opts['--samples'])
ONLY = [s for s in opts['--only'].split(',') if s]
os.makedirs(OUT, exist_ok=True)

# Frame: the cell spans -1..1; the render shows -VIEW..VIEW so snow and crystals may overhang the cell.
VIEW = 1.15
FRAME_OUT = 1.0     # outer edge of the ice rim
FRAME_IN = 0.86     # inner edge (rim = 7% of the width per side)
DEPTH = 0.62        # how deep the cube goes
FACETS = [(0.05, 0.045), (0.032, 0.014)]  # letter front cut: (inset width, rise) per facet step
WORLD = 0.3         # world light strength

# ---------------------------------------------------------------- letters (designed outlines, y up, cell units)
LETTERS = {
    'A': {
        # candy cane A: one cane bent over the top, a short cane as the crossbar (centre lines, before fitting)
        'canes': [{'path': [(-0.74, -0.78), (0.0, 0.78), (0.74, -0.78)], 'fillet': 0.16},
                  {'path': [(-0.46, -0.22), (0.46, -0.22)], 'fillet': 0.0, 'z': -0.045}],
        # snow on the bend of the cane: list of (path, height), x in fitted units, y relative to the letter top
    },
    'K': {
        'scale': 0.876,
        'dy': -0.09,
        # a straight cane for the stem; one cane bent at the stem forms both arms
        'canes': [{'path': [(-0.73, -0.78), (-0.73, 0.78)], 'fillet': 0.0},
                  {'path': [(0.53, 0.66), (-0.52, -0.02), (0.6, -0.67)], 'fillet': 0.1, 'z': -0.04}],
    },
    'Q': {
        'scale': 0.866,
        'dy': -0.09,  # centre the oval, not the tail
        # a cane looped into an oval (ends tucked inside each other) and a cane tail across its foot
        'canes': [{'loop': (0.0, 0.06, 0.8, 0.72), 'fillet': 0.0},
                  {'path': [(0.08, -0.36), (0.66, -0.86)], 'fillet': 0.0, 'z': 0.05}],
    },
    'STAR': {'canes': []},  # the Christmas Star (H4): built by build_star(), not from canes
    'BONE': {'canes': []},
    'BELL': {'canes': []},
    'AKITA': {'canes': []},  # the Santa Akita (H1, top symbol): painted layers from art/frost/source/AKITA  # the Christmas Bell (H3): painted layers from art/frost/source/BELL  # the Christmas Dog Bone (H6): built by build_bone()
    'J': {
        'scale': 0.876,
        'dy': -0.09,
        # the classic candy cane hook, with a short cane across the top
        'canes': [{'path': [(0.385, 0.78), (0.385, -0.78), (-0.71, -0.78), (-0.71, -0.26)], 'fillet': 0.44},
                  {'path': [(-0.26, 0.78), (0.86, 0.78)], 'fillet': 0.0, 'z': -0.04}],
    },
}


def cane_points(c):
    """A cane's centre line: a polyline, or an oval loop (cx, cy, rx, ry) closed with a small overlap."""
    if 'loop' in c:
        cx, cy, rx, ry = c['loop']
        n = 72
        a0 = -math.pi * 0.42
        return [(cx + rx * math.cos(a0 + 2 * math.pi * k / n * 1.04), cy + ry * math.sin(a0 + 2 * math.pi * k / n * 1.04)) for k in range(n + 1)]
    return c['path']

# candy colours per symbol: (stripe colour, glow colour)
CANDY = {
    'A': ((0.80, 0.015, 0.03), (1.0, 0.2, 0.25)),     # red and white
    'K': ((0.02, 0.48, 0.12), (0.35, 1.0, 0.5)),      # green and white
    'Q': ((0.05, 0.32, 0.85), (0.5, 0.8, 1.0)),       # blue and white
    'J': ((0.80, 0.45, 0.02), (1.0, 0.8, 0.3)),       # gold and white
    'STAR': ((0.9, 0.55, 0.05), (1.0, 0.78, 0.32)),   # gold glow
    'BONE': ((0.82, 0.02, 0.05), (1.0, 0.82, 0.5)),
    'BELL': ((0.9, 0.6, 0.05), (1.0, 0.85, 0.4)),
    'AKITA': ((0.9, 0.6, 0.05), (1.0, 0.85, 0.4)),   # warm biscuit glow
}
CANE_R = 0.115      # cane tube radius (cell units, after fitting)
FIT = 0.76          # the letter's half-size inside the opening (opening half-size is FRAME_IN = 0.86)
TWIST = 2.1         # stripe turns per cell unit of cane length

MATERIALS = {
    # name: (base colour, glow colour, ior)
    'A': ((0.30, 0.0, 0.012), (1.0, 0.18, 0.22), 1.76),   # ruby
    'K': ((0.02, 0.45, 0.16), (0.3, 1.0, 0.55), 1.58),     # emerald
    'Q': ((0.18, 0.55, 0.95), (0.6, 0.9, 1.0), 1.45),      # ice blue
    'J': ((0.95, 0.62, 0.08), (1.0, 0.85, 0.35), 1.55),    # royal gold
}

rng = random.Random(hash(SYMBOL) & 0xFFFF)

# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 16
scene.cycles.transmission_bounces = 16
scene.cycles.glossy_bounces = 8
scene.render.film_transparent = True
scene.render.resolution_x = SIZE
scene.render.resolution_y = SIZE
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.color_depth = '16'
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = 'None'

try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            if any(d.type == kind for d in prefs.devices):
                for d in prefs.devices:
                    d.use = d.type == kind
                scene.cycles.device = 'GPU'
                print('render device', kind)
                break
        except TypeError:
            continue
except Exception as e:  # noqa: BLE001
    print('GPU setup failed, using CPU', e)

collections = {}


def coll(name):
    if name not in collections:
        c = bpy.data.collections.new(name)
        scene.collection.children.link(c)
        collections[name] = c
    return collections[name]


def link(obj, layer):
    for c in obj.users_collection:
        c.objects.unlink(obj)
    coll(layer).objects.link(obj)
    return obj


# ---------------------------------------------------------------- camera: slight perspective so the cube shows depth
cam_data = bpy.data.cameras.new('cam')
cam_data.lens = 85
cam_data.sensor_width = 36
cam = bpy.data.objects.new('cam', cam_data)
scene.collection.objects.link(cam)
cam_dist = VIEW / math.tan(math.atan(18 / 85))
cam.location = (0, 0, cam_dist + 0.12)
scene.camera = cam

# ---------------------------------------------------------------- node helpers


def material(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes['Principled BSDF']


def setp(bsdf, **kw):
    names = {
        'base': 'Base Color', 'metal': 'Metallic', 'rough': 'Roughness', 'ior': 'IOR', 'alpha': 'Alpha',
        'trans': 'Transmission Weight', 'sss': 'Subsurface Weight', 'sss_radius': 'Subsurface Radius',
        'coat': 'Coat Weight', 'coat_rough': 'Coat Roughness', 'spec': 'Specular IOR Level',
        'emit': 'Emission Color', 'emit_k': 'Emission Strength', 'sheen': 'Sheen Weight',
    }
    for k, v in kw.items():
        inp = bsdf.inputs[names[k]]
        if isinstance(v, tuple) and len(v) == 3 and names[k] in ('Base Color', 'Emission Color'):
            v = (*v, 1.0)
        inp.default_value = v


def emission_mat(name, colour, strength=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (*colour, 1)
    em.inputs['Strength'].default_value = strength
    nt.links.new(em.outputs[0], out.inputs[0])
    return m


def add_bump(nodes, links, bsdf, scale=18.0, strength=0.12, detail=6.0):
    tex = nodes.new('ShaderNodeTexNoise')
    tex.inputs['Scale'].default_value = scale
    tex.inputs['Detail'].default_value = detail
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = strength
    links.new(tex.outputs['Fac'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return tex


def toon_gold(name, core, mid, deep, emit=0.35, metal=0.3, rough=0.32):
    """cartoon gold: bright champagne where it faces you, deep amber at the turning edges, clear-coated (like the
    bauble paint and lettering), with a little self-light so it stays warm in the winter light"""
    m, n, l, b = material(name)
    lw = n.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.42
    rp = n.new('ShaderNodeValToRGB')
    rp.color_ramp.interpolation = 'EASE'
    rp.color_ramp.elements[0].color = (*core, 1)
    rp.color_ramp.elements[1].position = 0.88
    rp.color_ramp.elements[1].color = (*deep, 1)
    rp.color_ramp.elements.new(0.45).color = (*mid, 1)
    l.new(lw.outputs['Facing'], rp.inputs['Fac'])
    l.new(rp.outputs['Color'], b.inputs['Base Color'])
    l.new(rp.outputs['Color'], b.inputs['Emission Color'])
    setp(b, metal=metal, rough=rough, coat=1.0, coat_rough=0.04, emit_k=emit)
    return m


# ---------------------------------------------------------------- materials
base, glow, ior = MATERIALS.get(SYMBOL, MATERIALS['A'])

crystal, n, l, b = material('crystal')
setp(b, base=base, rough=0.03, ior=ior, trans=0.15, coat=1.0, coat_rough=0.0, spec=1.0)
lw = n.new('ShaderNodeLayerWeight')
lw.inputs['Blend'].default_value = 0.35
jr = n.new('ShaderNodeValToRGB')
jr.color_ramp.elements[0].color = (min(1, base[0] * 2.0), min(1, base[1] * 2.0), min(1, base[2] * 2.0), 1)
jr.color_ramp.elements[1].color = (base[0] * 0.18, base[1] * 0.18, base[2] * 0.18, 1)
l.new(lw.outputs['Facing'], jr.inputs['Fac'])
l.new(jr.outputs['Color'], b.inputs['Base Color'])

spec_only, n, l, b = material('spec_only')
setp(b, base=(0, 0, 0), rough=0.03, ior=1.8, coat=1.0, coat_rough=0.0, spec=1.0)

silver, n, l, b = material('silver')
setp(b, base=(0.93, 0.95, 1.0), metal=1.0, rough=0.12, coat=0.6)

ice, n, l, b = material('ice')
setp(b, base=(0.74, 0.88, 1.0), rough=0.14, ior=1.31, trans=0.45, coat=0.8, coat_rough=0.03, spec=0.9, sss=0.3, sss_radius=(0.3, 0.5, 1.0), emit=(0.45, 0.65, 0.95), emit_k=0.22)
add_bump(n, l, b, scale=7.0, strength=0.45)

ice_wall, n, l, b = material('ice_wall')
setp(b, base=(0.55, 0.75, 0.98), rough=0.35, ior=1.31, trans=0.35, spec=0.6, emit=(0.35, 0.55, 0.9), emit_k=0.25)
add_bump(n, l, b, scale=14.0, strength=0.35)

snow_mat, n, l, b = material('snow')
setp(b, base=(0.84, 0.88, 0.95), rough=0.5, sss=0.5, sss_radius=(0.25, 0.4, 0.8), spec=0.6, sheen=0.3)
glit = add_bump(n, l, b, scale=160.0, strength=0.35, detail=2.0)
sv = n.new('ShaderNodeTexVoronoi')
sv.inputs['Scale'].default_value = 140.0
sk = n.new('ShaderNodeMapRange')
sk.inputs['From Min'].default_value = 0.0
sk.inputs['From Max'].default_value = 0.05
sk.inputs['To Min'].default_value = 3.0
sk.inputs['To Max'].default_value = 0.0
l.new(sv.outputs['Distance'], sk.inputs['Value'])
b.inputs['Emission Color'].default_value = (0.85, 0.93, 1.0, 1)
l.new(sk.outputs['Result'], b.inputs['Emission Strength'])

pine_mat, n, l, b = material('pine')
setp(b, rough=0.65, sss=0.15, spec=0.4)
geo = n.new('ShaderNodeNewGeometry')
gsep = n.new('ShaderNodeSeparateXYZ')
l.new(geo.outputs['Normal'], gsep.inputs[0])
gnoise = n.new('ShaderNodeTexNoise')
gnoise.inputs['Scale'].default_value = 40.0
gadd = n.new('ShaderNodeMath'); gadd.operation = 'MULTIPLY_ADD'; gadd.inputs[1].default_value = 0.35
l.new(gnoise.outputs['Fac'], gadd.inputs[0]); l.new(gsep.outputs['Y'], gadd.inputs[2])
gramp = n.new('ShaderNodeValToRGB')
gramp.color_ramp.elements[0].position = 0.6
gramp.color_ramp.elements[0].color = (0.05, 0.16, 0.19, 1)   # fir needles, cooled by the winter light
gramp.color_ramp.elements[1].position = 0.78
gramp.color_ramp.elements[1].color = (0.86, 0.92, 1.0, 1)    # settled snow
l.new(gadd.outputs[0], gramp.inputs['Fac'])
l.new(gramp.outputs['Color'], b.inputs['Base Color'])

# frost: crystalline pattern, thick at the edges and corners, clear in the middle
frost, n, l, b = material('frost')
setp(b, base=(0.92, 0.97, 1.0), rough=0.4, spec=0.6, emit=(0.75, 0.88, 1.0), emit_k=0.35)
tc = n.new('ShaderNodeTexCoord')
sep = n.new('ShaderNodeSeparateXYZ')
l.new(tc.outputs['Object'], sep.inputs[0])
ax = n.new('ShaderNodeMath'); ax.operation = 'ABSOLUTE'; l.new(sep.outputs['X'], ax.inputs[0])
ay = n.new('ShaderNodeMath'); ay.operation = 'ABSOLUTE'; l.new(sep.outputs['Y'], ay.inputs[0])
mx = n.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'; l.new(ax.outputs[0], mx.inputs[0]); l.new(ay.outputs[0], mx.inputs[1])
corner = n.new('ShaderNodeMath'); corner.operation = 'MULTIPLY'; l.new(ax.outputs[0], corner.inputs[0]); l.new(ay.outputs[0], corner.inputs[1])
edge = n.new('ShaderNodeMapRange')
edge.inputs['From Min'].default_value = 0.55
edge.inputs['From Max'].default_value = 0.86
l.new(mx.outputs[0], edge.inputs['Value'])
cedge = n.new('ShaderNodeMapRange')
cedge.inputs['From Min'].default_value = 0.25
cedge.inputs['From Max'].default_value = 0.7
l.new(corner.outputs[0], cedge.inputs['Value'])
both = n.new('ShaderNodeMath'); both.operation = 'MAXIMUM'
l.new(edge.outputs['Result'], both.inputs[0]); l.new(cedge.outputs['Result'], both.inputs[1])
vor = n.new('ShaderNodeTexVoronoi')
vor.feature = 'DISTANCE_TO_EDGE'
vor.inputs['Scale'].default_value = 60.0
vline = n.new('ShaderNodeMapRange')
vline.inputs['From Min'].default_value = 0.0
vline.inputs['From Max'].default_value = 0.06
vline.inputs['To Min'].default_value = 1.0
vline.inputs['To Max'].default_value = 0.7
l.new(vor.outputs['Distance'], vline.inputs['Value'])
noise = n.new('ShaderNodeTexNoise')
noise.inputs['Scale'].default_value = 6.0
noise.inputs['Detail'].default_value = 8.0
nmul = n.new('ShaderNodeMapRange')
nmul.inputs['From Min'].default_value = 0.35
nmul.inputs['From Max'].default_value = 0.75
l.new(noise.outputs['Fac'], nmul.inputs['Value'])
a1 = n.new('ShaderNodeMath'); a1.operation = 'MULTIPLY'
l.new(both.outputs[0], a1.inputs[0]); l.new(vline.outputs['Result'], a1.inputs[1])
a2 = n.new('ShaderNodeMath'); a2.operation = 'MULTIPLY'; a2.use_clamp = True
l.new(a1.outputs[0], a2.inputs[0]); l.new(nmul.outputs['Result'], a2.inputs[1])
a3 = n.new('ShaderNodeMath'); a3.operation = 'MULTIPLY'; a3.use_clamp = True; a3.inputs[1].default_value = 0.85
l.new(a2.outputs[0], a3.inputs[0])
l.new(a3.outputs[0], b.inputs['Alpha'])

# background: cool winter gradient (not dark) with a soft glow behind the letter
bgm = bpy.data.materials.new('bg')
bgm.use_nodes = True
nt = bgm.node_tree
nt.nodes.clear()
out = nt.nodes.new('ShaderNodeOutputMaterial')
em = nt.nodes.new('ShaderNodeEmission')
tc = nt.nodes.new('ShaderNodeTexCoord')
sepb = nt.nodes.new('ShaderNodeSeparateXYZ')
nt.links.new(tc.outputs['Object'], sepb.inputs[0])
ramp = nt.nodes.new('ShaderNodeValToRGB')
yr = nt.nodes.new('ShaderNodeMapRange')
yr.inputs['From Min'].default_value = -0.9
yr.inputs['From Max'].default_value = 0.9
nt.links.new(sepb.outputs['Y'], yr.inputs['Value'])
nt.links.new(yr.outputs['Result'], ramp.inputs['Fac'])
cr = ramp.color_ramp
cr.elements[0].position = 0.0
cr.elements[0].color = (0.62, 0.78, 0.95, 1)
cr.elements[1].position = 1.0
cr.elements[1].color = (0.10, 0.22, 0.48, 1)
mid = cr.elements.new(0.45)
mid.color = (0.28, 0.48, 0.78, 1)
# radial glow from the centre, tinted by the letter's colour
grad = nt.nodes.new('ShaderNodeTexGradient')
grad.gradient_type = 'SPHERICAL'
gmap = nt.nodes.new('ShaderNodeMapping')
gmap.inputs['Scale'].default_value = (1.05, 1.05, 1.05)
nt.links.new(tc.outputs['Object'], gmap.inputs['Vector'])
nt.links.new(gmap.outputs[0], grad.inputs['Vector'])
gpow = nt.nodes.new('ShaderNodeMath'); gpow.operation = 'POWER'; gpow.inputs[1].default_value = 2.2
nt.links.new(grad.outputs['Fac'], gpow.inputs[0])
mixc = nt.nodes.new('ShaderNodeMix')
mixc.data_type = 'RGBA'
mixc.blend_type = 'SCREEN'
nt.links.new(gpow.outputs[0], mixc.inputs['Factor'])
nt.links.new(ramp.outputs['Color'], mixc.inputs[6])
mixc.inputs[7].default_value = (min(1, glow[0] * 0.55 + 0.45), min(1, glow[1] * 0.45 + 0.5), min(1, glow[2] * 0.45 + 0.55), 1)
nt.links.new(mixc.outputs[2], em.inputs['Color'])
em.inputs['Strength'].default_value = 1.0
nt.links.new(em.outputs[0], out.inputs[0])

# ---------------------------------------------------------------- world and lights (lighting for every layer)
world = bpy.data.worlds.new('world')
scene.world = world
world.use_nodes = True
wn = world.node_tree.nodes
wbg = wn['Background']
wbg.inputs['Color'].default_value = (0.35, 0.45, 0.62, 1)
wbg.inputs['Strength'].default_value = WORLD
lp = wn.new('ShaderNodeLightPath')
wk = wn.new('ShaderNodeMath'); wk.operation = 'MULTIPLY_ADD'
wk.inputs[1].default_value = -WORLD * 0.85
wk.inputs[2].default_value = WORLD
world.node_tree.links.new(lp.outputs['Is Glossy Ray'], wk.inputs[0])
world.node_tree.links.new(wk.outputs[0], wbg.inputs['Strength'])


def area_light(name, loc, rot, size, energy, colour):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.shape = 'RECTANGLE'
    ld.size, ld.size_y = size
    ld.energy = energy
    ld.color = colour
    o = bpy.data.objects.new(name, ld)
    o.location = loc
    o.rotation_euler = rot
    scene.collection.objects.link(o)
    return o


def look_at(o, target=(0, 0, 0)):
    d = Vector(target) - o.location
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


for name, loc, size, energy, colour in [
    ('key', (-3.2, 3.6, 4.2), (1.6, 1.6), 750, (1.0, 0.95, 0.9)),
    ('fill', (3.6, -1.0, 3.4), (2.5, 2.5), 160, (0.75, 0.85, 1.0)),
    ('rim', (0.5, 4.5, -0.6), (3.0, 0.6), 600, (0.85, 0.92, 1.0)),
    ('under', (0.0, -4.0, 2.0), (3.0, 1.0), 160, (1.0, 0.8, 0.6)),
]:
    # the warm-coloured Bone would wash out under the ice symbols' bright key: it gets softer lights
    look_at(area_light(name, loc, (0, 0, 0), size, energy, colour))

# softboxes seen only in reflections: give the crystal facets something to reflect
for i, (loc, s, k) in enumerate([((-1.8, 1.9, 2.6), (1.6, 0.35), 9.0), ((1.9, 1.4, 2.2), (0.3, 1.6), 6.0),
                                  ((0.0, -2.2, 2.4), (2.4, 0.25), 4.0), ((-2.2, -0.6, 1.4), (0.25, 1.2), 5.0)]):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc)
    p = bpy.context.object
    p.scale = (s[0], s[1], 1)
    look_at(p)
    p.data.materials.append(emission_mat(f'softbox{i}', (1, 1, 1), k))
    p.visible_camera = False
    p.visible_diffuse = False
    p.visible_shadow = False

# ---------------------------------------------------------------- geometry helpers


def offset_poly(pts, d):
    """Offset a simple polygon by d (positive = outwards), mitred corners. Works for any winding."""
    if not d:
        return pts
    area = sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))
    sign = 1 if area > 0 else -1
    lines = []
    for i in range(len(pts)):
        (x1, y1), (x2, y2) = pts[i], pts[(i + 1) % len(pts)]
        ex, ey = x2 - x1, y2 - y1
        L = math.hypot(ex, ey)
        nx, ny = sign * ey / L, -sign * ex / L
        lines.append(((x1 + nx * d, y1 + ny * d), (ex, ey)))
    out = []
    for i in range(len(lines)):
        (p1, d1), (p2, d2) = lines[i - 1], lines[i]
        den = d1[0] * d2[1] - d1[1] * d2[0]
        if abs(den) < 1e-9:
            out.append(p2)
            continue
        t = ((p2[0] - p1[0]) * d2[1] - (p2[1] - p1[1]) * d2[0]) / den
        out.append((p1[0] + d1[0] * t, p1[1] + d1[1] * t))
    return out


def letter_mesh(name, outline, holes, depth, insets, mat, layer, z=0.0, edge=0.004, grow=0.0):
    """Extruded letter slab whose front face is cut with stepped insets (cut-crystal facets)."""
    cd = bpy.data.curves.new(name, 'CURVE')
    cd.dimensions = '2D'
    cd.fill_mode = 'BOTH'
    for pts in [offset_poly(outline, grow), *[offset_poly(h_, -grow) for h_ in holes]]:
        sp = cd.splines.new('POLY')
        sp.points.add(len(pts) - 1)
        for i, (x, y) in enumerate(pts):
            sp.points[i].co = (x, y, 0, 1)
        sp.use_cyclic_u = True
    cd.extrude = depth / 2
    o = bpy.data.objects.new(name, cd)
    scene.collection.objects.link(o)
    for other in bpy.context.selected_objects:
        other.select_set(False)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.object
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.normal_update()
    front = [f for f in bm.faces if f.normal.z > 0.9]
    for thick, dz in insets:
        bmesh.ops.inset_region(bm, faces=front, thickness=thick, depth=dz, use_even_offset=True)
    bm.to_mesh(o.data)
    bm.free()
    o.location.z = z
    if edge:
        bv = o.modifiers.new('edge', 'BEVEL')
        bv.width = edge
        bv.segments = 2
        bv.limit_method = 'ANGLE'
    o.data.materials.append(mat)
    return link(o, layer)


def poly_curve(name, outline, holes, extrude, bevel, offset=0.0, z=0.0, mat=None, layer='letter'):
    cd = bpy.data.curves.new(name, 'CURVE')
    cd.dimensions = '2D'
    cd.fill_mode = 'BOTH'
    for pts in [outline, *holes]:
        sp = cd.splines.new('POLY')
        sp.points.add(len(pts) - 1)
        for i, (x, y) in enumerate(pts):
            sp.points[i].co = (x, y, 0, 1)
        sp.use_cyclic_u = True
    cd.extrude = extrude
    cd.bevel_depth = bevel
    cd.bevel_resolution = 0  # a single chamfer: cut-crystal facets
    cd.offset = offset
    o = bpy.data.objects.new(name, cd)
    o.location.z = z
    if mat:
        cd.materials.append(mat)
    scene.collection.objects.link(o)
    return link(o, layer)


def blob(name, loc, scale, mat, layer, seed=0, roughness=0.18, subdiv=3):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    tex = bpy.data.textures.new(f'{name}_tex', 'CLOUDS')
    tex.noise_scale = 0.35
    tex.noise_depth = 3
    o.modifiers.new('sub', 'SUBSURF').levels = subdiv
    d = o.modifiers.new('disp', 'DISPLACE')
    d.texture = tex
    d.strength = roughness
    d.mid_level = 0.5
    d.texture_coords = 'GLOBAL'
    tex.intensity = 1.0
    bpy.ops.object.shade_smooth()
    o.data.materials.append(mat)
    return link(o, layer)


def box_ring(name, outer, inner, z0, z1, mat, layer, bevel=0.03):
    bm = bmesh.new()
    ring = []
    for z in (z0, z1):
        for s in (outer, inner):
            ring.append([bm.verts.new((x * s, y * s, z)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    ob, ib, of, inf = ring  # outer back, inner back, outer front, inner front
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((of[i], of[j], inf[j], inf[i]))      # front face
        bm.faces.new((ob[j], ob[i], ib[i], ib[j]))        # back face
        bm.faces.new((ob[i], ob[j], of[j], of[i]))        # outer side
        bm.faces.new((inf[i], inf[j], ib[j], ib[i]))      # inner side
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    bv = o.modifiers.new('bevel', 'BEVEL')
    bv.width = bevel
    bv.segments = 4
    bv.limit_method = 'ANGLE'
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    return link(o, layer)


def crystal_spike(name, base, direction, length, width, mat, layer):
    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=width, radius2=0.0, depth=length, location=(0, 0, 0))
    o = bpy.context.object
    o.name = name
    d = Vector(direction).normalized()
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    o.location = Vector(base) + d * (length / 2)
    o.data.materials.append(mat)
    return link(o, layer)


# ---------------------------------------------------------------- build the symbol
spec = LETTERS[SYMBOL]

# deep background
bpy.ops.mesh.primitive_plane_add(size=2 * FRAME_IN, location=(0, 0, -DEPTH))
p = bpy.context.object
p.data.materials.append(bgm)
link(p, 'bg')
# soft Christmas bokeh: warm and cool discs that glow without hard edges
bokeh_cols = [(1.0, 0.75, 0.35), (1.0, 0.45, 0.4), (0.7, 0.9, 1.0), (0.85, 1.0, 0.8), (1.0, 0.9, 0.7)]
for i in range(16):
    x = rng.uniform(-0.78, 0.78)
    y = rng.uniform(-0.2, 0.8)
    r = rng.uniform(0.04, 0.1)
    m = bpy.data.materials.new(f'bokeh{i}')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    o_ = t.nodes.new('ShaderNodeOutputMaterial')
    e_ = t.nodes.new('ShaderNodeEmission')
    tr = t.nodes.new('ShaderNodeBsdfTransparent')
    mx_ = t.nodes.new('ShaderNodeMixShader')
    g_ = t.nodes.new('ShaderNodeTexGradient')
    g_.gradient_type = 'QUADRATIC_SPHERE'
    tc_ = t.nodes.new('ShaderNodeTexCoord')
    mp_ = t.nodes.new('ShaderNodeMapping')  # UV 0..1 -> -1..1 so the disc fills the plane
    mp_.inputs['Location'].default_value = (-1, -1, 0)
    mp_.inputs['Scale'].default_value = (2, 2, 1)
    t.links.new(tc_.outputs['UV'], mp_.inputs['Vector'])
    t.links.new(mp_.outputs[0], g_.inputs['Vector'])
    soft = t.nodes.new('ShaderNodeMath'); soft.operation = 'POWER'; soft.inputs[1].default_value = 1.6
    t.links.new(g_.outputs['Fac'], soft.inputs[0])
    pw = t.nodes.new('ShaderNodeMath'); pw.operation = 'MULTIPLY'; pw.inputs[1].default_value = rng.uniform(0.3, 0.6)
    t.links.new(soft.outputs[0], pw.inputs[0])
    e_.inputs['Color'].default_value = (*rng.choice(bokeh_cols), 1)
    e_.inputs['Strength'].default_value = 2.2
    t.links.new(pw.outputs[0], mx_.inputs['Fac'])
    t.links.new(tr.outputs[0], mx_.inputs[1])
    t.links.new(e_.outputs[0], mx_.inputs[2])
    t.links.new(mx_.outputs[0], o_.inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=2 * r, location=(x, y, -DEPTH + 0.02))
    q = bpy.context.object
    q.data.materials.append(m)
    link(q, 'bg')

# snowy environment: frosted pines and drifts at the back
def pine(name, x, base_y, z, height, seed):
    """A snowy fir: a trunk and 6 drooping branch tiers with jagged, uneven skirts (tree axis = +Y)."""
    r = random.Random(seed)
    bm = bmesh.new()
    tiers = 6
    width = height * 0.36
    trunk_h = height * 0.12
    for t in range(tiers):
        f = t / (tiers - 1)
        tier_h = height * (0.30 - 0.12 * f)
        bottom = base_y + trunk_h + (height - trunk_h - tier_h) * (f ** 0.9)
        rad = width * (1.0 - 0.78 * f) * r.uniform(0.92, 1.05)
        n_ = 36
        apex = bm.verts.new((x + r.uniform(-0.004, 0.004), bottom + tier_h, z))
        ring = []
        for k in range(n_):
            a = 2 * math.pi * k / n_
            jag = 1.0 + (0.22 if k % 2 else -0.06) * r.uniform(0.6, 1.3)
            rr = rad * jag
            droop = (0.25 if k % 2 else 0.05) * tier_h * r.uniform(0.6, 1.2)  # branch tips hang lower
            ring.append(bm.verts.new((x + math.cos(a) * rr, bottom - droop, z + math.sin(a) * rr)))
        # a mid ring gives each tier a gently convex, branchy profile
        mid = [bm.verts.new((x + (v.co.x - x) * 0.55, bottom + tier_h * 0.42 + r.uniform(-0.004, 0.004),
                             z + (v.co.z - z) * 0.55)) for v in ring]
        for k in range(n_):
            k2 = (k + 1) % n_
            bm.faces.new((ring[k], ring[k2], mid[k2], mid[k]))
            bm.faces.new((mid[k], mid[k2], apex))
    # trunk
    tb = [bm.verts.new((x + math.cos(2 * math.pi * k / 8) * height * 0.025, base_y, z + math.sin(2 * math.pi * k / 8) * height * 0.025)) for k in range(8)]
    tt = [bm.verts.new((v.co.x, base_y + trunk_h * 1.6, v.co.z)) for v in tb]
    for k in range(8):
        bm.faces.new((tb[k], tb[(k + 1) % 8], tt[(k + 1) % 8], tt[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    tex = bpy.data.textures.new(f'{name}_tex', 'CLOUDS')
    tex.noise_scale = 0.03
    o.modifiers.new('sub', 'SUBSURF').levels = 1
    dm = o.modifiers.new('disp', 'DISPLACE')
    dm.texture = tex
    dm.strength = height * 0.03
    dm.texture_coords = 'GLOBAL'
    for poly in me.polygons:
        poly.use_smooth = True
    me.materials.append(pine_mat)
    return link(o, 'env')


# back to front: farther trees are smaller and hazier; nearer ones bigger
for i, (x, h, dz) in enumerate([(0.2, 0.55, 0.0), (-0.42, 0.66, 0.04), (0.74, 0.64, 0.05), (-0.68, 0.92, 0.1), (0.58, 1.0, 0.12)]):
    if SYMBOL not in ('STAR', 'BONE', 'BELL', 'AKITA'):  # the Star's and Bone's windows show only sky and snow
        pine(f'pine{i}', x, -0.9, -DEPTH + 0.12 + dz, h, 40 + i)
ENV_DRIFTS = [(-0.86, -0.1, -0.86, 0.17, -DEPTH + 0.2), (-0.3, 0.5, -0.86, 0.12, -DEPTH + 0.26), (0.25, 0.86, -0.86, 0.2, -DEPTH + 0.16)]

# rear border: the cube's inner ice walls
bm = bmesh.new()
f_, bk = FRAME_IN, FRAME_IN
cs = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
for i in range(4):
    j = (i + 1) % 4
    v = [bm.verts.new((cs[i][0] * f_, cs[i][1] * f_, 0.0)), bm.verts.new((cs[j][0] * f_, cs[j][1] * f_, 0.0)),
         bm.verts.new((cs[j][0] * bk, cs[j][1] * bk, -DEPTH)), bm.verts.new((cs[i][0] * bk, cs[i][1] * bk, -DEPTH))]
    bm.faces.new(v)
bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=6, use_grid_fill=True)
me = bpy.data.meshes.new('walls')
bm.to_mesh(me)
walls = bpy.data.objects.new('walls', me)
scene.collection.objects.link(walls)
me.materials.append(ice_wall if SYMBOL not in ('STAR', 'BONE', 'BELL', 'AKITA') else toon_gold('wall_gold', core=(0.75, 0.48, 0.12), mid=(0.5, 0.28, 0.05), deep=(0.22, 0.09, 0.0), emit=0.12))
link(walls, 'rear')
back_rim = box_ring('back_rim', FRAME_IN + 0.01, FRAME_IN - 0.03, -DEPTH - 0.02, -DEPTH + 0.02, ice, 'rear', bevel=0.012)
if SYMBOL in ('STAR', 'BONE', 'BELL', 'AKITA'):
    # the Star's frame is a picture frame, not an ice box: no inner walls (they read as a second, broken border);
    # the sky backdrop is enlarged so it fills the window right up to the gold frame
    walls.hide_render = True
    back_rim.hide_render = True
    for o in list(collections['bg'].objects):
        if o.type == 'MESH' and o.data.materials and o.data.materials[0] == bgm:
            o.scale = (1.25, 1.25, 1)

# internal frost surface
bpy.ops.mesh.primitive_plane_add(size=2 * FRAME_IN, location=(0, 0, 0.02))
p = bpy.context.object
p.data.materials.append(frost)
link(p, 'frost')
if SYMBOL in ('STAR', 'BONE', 'BELL', 'AKITA'):
    p.hide_render = True  # the Star's window has no frosted glass

# the crystal letter, its silver rim and its highlight twin
# chisel cut: a deep single-step bevel pulled inside the outline meets along the middle of each stroke, so every
# stroke gets two lit facets and a sharp ridge, like a cut gem
def fillet_path(pts, radius, steps=14):
    """Round each inner corner of a polyline with an arc of the given radius."""
    P = [Vector((x, y, 0)) for x, y in pts]
    if radius <= 0 or len(P) < 3:
        return P
    out = [P[0]]
    for i in range(1, len(P) - 1):
        a, b, c = P[i - 1], P[i], P[i + 1]
        u, v = (a - b).normalized(), (c - b).normalized()
        ang = u.angle(v)
        t = radius / math.tan(ang / 2)
        p1, p2 = b + u * t, b + v * t
        bis = (u + v).normalized()
        centre = b + bis * (radius / math.sin(ang / 2))
        a1 = math.atan2(p1.y - centre.y, p1.x - centre.x)
        a2 = math.atan2(p2.y - centre.y, p2.x - centre.x)
        da = (a2 - a1 + math.pi) % (2 * math.pi) - math.pi
        for k in range(steps + 1):
            an = a1 + da * k / steps
            out.append(Vector((centre.x + radius * math.cos(an), centre.y + radius * math.sin(an), 0)))
    out.append(P[-1])
    return out


def resample(path, step=0.012):
    """Evenly spaced points along a polyline."""
    out = [path[0]]
    for i in range(1, len(path)):
        a, b = path[i - 1], path[i]
        n_ = max(1, int((b - a).length / step))
        out += [a.lerp(b, k / n_) for k in range(1, n_ + 1)]
    return out


def cane_mesh(name, path, radius, mat, layer, z=0.0, seg=40, phase=0.0):
    """Sweep a round tube along a 2D path, with UVs: u = length along the cane, v = around it (0..1)."""
    path = resample(path)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    rings, lengths = [], [0.0]
    for i in range(1, len(path)):
        lengths.append(lengths[-1] + (path[i] - path[i - 1]).length)
    bz = Vector((0, 0, 1))
    for i, pnt in enumerate(path):
        t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        nrm = Vector((-t.y, t.x, 0))
        rings.append([bm.verts.new(pnt + (nrm * math.cos(2 * math.pi * k / seg) + bz * math.sin(2 * math.pi * k / seg)) * radius)
                      for k in range(seg)])
    for i in range(len(rings) - 1):
        for k in range(seg):
            k2 = (k + 1) % seg
            f = bm.faces.new((rings[i][k], rings[i][k2], rings[i + 1][k2], rings[i + 1][k]))
            vk, vk2 = k / seg, (k + 1) / seg
            for loop, (uu, vv) in zip(f.loops, ((lengths[i], vk), (lengths[i], vk2), (lengths[i + 1], vk2), (lengths[i + 1], vk))):
                loop[uv].uv = (uu + phase, vv)
    # rounded ends: a full hemisphere on each end; the stripe keeps spiralling over it
    for end_ in (0, 1):
        ring0 = rings[-1] if end_ else rings[0]
        pnt = path[-1] if end_ else path[0]
        d = (path[-1] - path[-2]).normalized() if end_ else (path[0] - path[1]).normalized()
        fwd_t = d if end_ else -d  # the tube's own direction, so cap rings line up with its rings
        nrm = Vector((-fwd_t.y, fwd_t.x, 0))
        u0 = lengths[-1] if end_ else 0.0
        prev = ring0
        steps = 8
        for j in range(1, steps + 1):
            a = (math.pi / 2) * j / steps
            ring_r, fwd = math.cos(a) * radius, math.sin(a) * radius
            if j == steps:
                tip = bm.verts.new(pnt + d * fwd)
                for k in range(seg):
                    q = (prev[k], prev[(k + 1) % seg], tip) if end_ else (prev[(k + 1) % seg], prev[k], tip)
                    f = bm.faces.new(q)
                    for loop in f.loops:
                        loop[uv].uv = (u0 + (fwd if end_ else -fwd) + phase, k / seg)
                break
            cur = [bm.verts.new(pnt + d * fwd + (nrm * math.cos(2 * math.pi * k / seg) + Vector((0, 0, 1)) * math.sin(2 * math.pi * k / seg)) * ring_r)
                   for k in range(seg)]
            fprev = math.sin((math.pi / 2) * (j - 1) / steps) * radius
            for k in range(seg):
                k2 = (k + 1) % seg
                q = (prev[k], prev[k2], cur[k2], cur[k]) if end_ else (prev[k2], prev[k], cur[k], cur[k2])
                f = bm.faces.new(q)
                us = [fprev, fprev, fwd, fwd]
                vs = [k / seg, (k + 1) / seg, (k + 1) / seg, k / seg] if end_ else [(k + 1) / seg, k / seg, k / seg, (k + 1) / seg]
                for loop, uu, vv in zip(f.loops, us, vs):
                    loop[uv].uv = (u0 + (uu if end_ else -uu) + phase, vv)
            prev = cur
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for poly in me.polygons:
        poly.use_smooth = True
    o = bpy.data.objects.new(name, me)
    o.location.z = z
    me.materials.append(mat)
    scene.collection.objects.link(o)
    return link(o, layer)


def candy_material(stripe):
    """Glossy hard candy with a spiral stripe: a wide colour band, a white band and a thin colour pinstripe."""
    m, n, l, b = material('candy')
    setp(b, rough=0.12, coat=1.0, coat_rough=0.02, spec=0.8, sss=0.35, ior=1.45)
    tc = n.new('ShaderNodeTexCoord')
    sp = n.new('ShaderNodeSeparateXYZ')
    l.new(tc.outputs['UV'], sp.inputs[0])
    k = n.new('ShaderNodeMath')
    k.operation = 'MULTIPLY_ADD'
    k.inputs[1].default_value = TWIST
    l.new(sp.outputs['X'], k.inputs[0])
    l.new(sp.outputs['Y'], k.inputs[2])
    fr = n.new('ShaderNodeMath')
    fr.operation = 'FRACT'
    l.new(k.outputs[0], fr.inputs[0])
    ramp = n.new('ShaderNodeValToRGB')
    cr = ramp.color_ramp
    cr.interpolation = 'EASE'
    white = (0.93, 0.92, 0.9, 1)
    col = (*stripe, 1)
    stops = [(0.0, col), (0.40, col), (0.43, white), (0.60, white), (0.62, col), (0.67, col), (0.69, white), (0.97, white)]
    cr.elements[0].position, cr.elements[0].color = stops[0]
    cr.elements[1].position, cr.elements[1].color = stops[-1]
    for pos, c in stops[1:-1]:
        e = cr.elements.new(pos)
        e.color = c
    l.new(fr.outputs[0], ramp.inputs['Fac'])
    l.new(ramp.outputs['Color'], b.inputs['Base Color'])
    add_bump(n, l, b, scale=220.0, strength=0.04, detail=2.0)  # very fine sugar texture
    return m


def star_outline(r_out, r_in, cy, tip_round, valley_round):
    """a five-point star with rounded tips and valleys (closed loop of points, y up)"""
    key = []
    for k in range(10):
        a = math.pi / 2 + k * math.pi / 5
        r = r_out if k % 2 == 0 else r_in
        key.append((math.cos(a) * r, math.sin(a) * r + cy))
    loop = []
    for k in range(10):
        a, b_, c = key[k - 1], key[k], key[(k + 1) % 10]
        rad = tip_round if k % 2 == 0 else valley_round
        seg = fillet_path([a, b_, c], rad, steps=10)
        loop.extend([(v.x, v.y) for v in seg[1:-1]])
    return key, loop


def build_star():
    """The Christmas Star (H4): a gingerbread star cookie - golden-brown baked dough with a fine crumb, glossy white
    royal icing piped in scallops around its edge, an iced inner star and dots, red and green candy pearls at the
    points, and a stained-glass window of glowing ruby boiled sweet at its heart (own layer 'core'). No snow."""
    R_OUT, R_IN, CY_ = 0.735, 0.318, -0.095
    K_ = R_OUT / 0.66
    key, loop = star_outline(R_OUT, R_IN, CY_, 0.06, 0.04)
    WIN_R = 0.14 * K_  # the candy window

    # baked dough: lighter golden centre, deeper brown towards the edges, a fine crumb and tiny pores
    dough, n, l, b = material('gingerbread')
    lw = n.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.45
    rp = n.new('ShaderNodeValToRGB')
    rp.color_ramp.interpolation = 'EASE'
    rp.color_ramp.elements[0].color = (0.4, 0.165, 0.05, 1)
    rp.color_ramp.elements[1].position = 0.9
    rp.color_ramp.elements[1].color = (0.13, 0.04, 0.01, 1)
    rp.color_ramp.elements.new(0.5).color = (0.25, 0.085, 0.02, 1)
    l.new(lw.outputs['Facing'], rp.inputs['Fac'])
    spots = n.new('ShaderNodeTexNoise')
    spots.inputs['Scale'].default_value = 18.0
    spots.inputs['Detail'].default_value = 6.0
    tint = n.new('ShaderNodeMix')
    tint.data_type = 'RGBA'
    tint.blend_type = 'MULTIPLY'
    tint.inputs['Factor'].default_value = 0.25
    l.new(rp.outputs['Color'], tint.inputs['A'])
    l.new(spots.outputs['Color'], tint.inputs['B'])
    l.new(tint.outputs['Result'], b.inputs['Base Color'])
    l.new(tint.outputs['Result'], b.inputs['Emission Color'])
    setp(b, rough=0.68, sss=0.06, coat=0.18, coat_rough=0.35, emit_k=0.03)
    crumb = n.new('ShaderNodeTexNoise')
    crumb.inputs['Scale'].default_value = 140.0
    crumb.inputs['Detail'].default_value = 8.0
    pores = n.new('ShaderNodeTexVoronoi')
    pores.inputs['Scale'].default_value = 55.0
    hmix = n.new('ShaderNodeMath')
    hmix.operation = 'MULTIPLY_ADD'
    hmix.inputs[1].default_value = 0.6
    l.new(pores.outputs['Distance'], hmix.inputs[0])
    l.new(crumb.outputs['Fac'], hmix.inputs[2])
    bump = n.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.7
    bump.inputs['Distance'].default_value = 0.006
    l.new(hmix.outputs[0], bump.inputs['Height'])
    l.new(bump.outputs['Normal'], b.inputs['Normal'])

    icing, n, l, b = material('royal_icing')
    setp(b, base=(0.97, 0.95, 0.92), rough=0.3, sss=0.25, coat=0.5, coat_rough=0.12, emit=(1.0, 0.98, 0.95), emit_k=0.12)
    ib = n.new('ShaderNodeTexNoise')
    ib.inputs['Scale'].default_value = 90.0
    ibump = n.new('ShaderNodeBump')
    ibump.inputs['Strength'].default_value = 0.08
    l.new(ib.outputs['Fac'], ibump.inputs['Height'])
    l.new(ibump.outputs['Normal'], b.inputs['Normal'])

    # the cookie: puffy baked body with a round window cut through the middle
    window = [(math.cos(2 * math.pi * k / 48) * WIN_R, CY_ + math.sin(2 * math.pi * k / 48) * WIN_R) for k in range(48)]
    body = poly_curve('star', loop, [window], extrude=0.06, bevel=0.07, z=0.0, mat=dough, layer='letter')
    body.data.bevel_resolution = 8
    front_z = 0.06 + 0.07
    out = poly_curve('star_outline', loop, [], extrude=0.02, bevel=0.035, offset=0.03, z=-0.09,
                     mat=toon_gold('cookie_edge', core=(0.3, 0.11, 0.03), mid=(0.2, 0.07, 0.02), deep=(0.1, 0.03, 0.0), emit=0.05, metal=0.0, rough=0.7),
                     layer='letter')
    out.data.bevel_resolution = 4
    hl = body.copy()
    hl.data = body.data.copy()
    hl.data.materials.clear()
    hl.data.materials.append(spec_only)
    scene.collection.objects.link(hl)
    link(hl, 'spec')

    def piping(name, pts2d, z, radius, wobble=0.0, freq=0.0, closed=True):
        cd = bpy.data.curves.new(name, 'CURVE')
        cd.dimensions = '3D'
        cd.bevel_depth = radius
        cd.bevel_resolution = 5
        sp = cd.splines.new('POLY')
        pts3 = []
        total = len(pts2d)
        for i, (x, y) in enumerate(pts2d):
            dx, dy = x, y - CY_
            rr = math.hypot(dx, dy) or 1
            w = wobble * math.sin(i / total * 2 * math.pi * freq) if freq else 0.0
            pts3.append((x + dx / rr * w, y + dy / rr * w, z + abs(w) * 0.6))
        sp.points.add(len(pts3) - 1)
        for p_, v in zip(sp.points, pts3):
            p_.co = (*v, 1)
        sp.use_cyclic_u = closed
        cd.materials.append(icing)
        o = bpy.data.objects.new(name, cd)
        scene.collection.objects.link(o)
        return link(o, 'letter')

    def resample_loop(pts, n_):
        P = [Vector((x, y, 0)) for x, y in pts] + [Vector((pts[0][0], pts[0][1], 0))]
        seg = [(P[i + 1] - P[i]).length for i in range(len(P) - 1)]
        tot = sum(seg)
        out_, d, i = [], 0.0, 0
        for k in range(n_):
            target = tot * k / n_
            while i < len(seg) - 1 and d + seg[i] < target:
                d += seg[i]
                i += 1
            f = (target - d) / seg[i] if seg[i] else 0
            q = P[i].lerp(P[i + 1], f)
            out_.append((q.x, q.y))
        return out_

    # scalloped icing border just inside the edge
    _, edge_in = star_outline(R_OUT * 0.86, R_IN * 0.88, CY_, 0.05, 0.03)
    piping('icing_border', resample_loop(edge_in, 420), front_z + 0.004, 0.017, wobble=0.012, freq=70)
    # iced inner star
    _, inner = star_outline(R_OUT * 0.56, R_IN * 0.7, CY_, 0.025, 0.02)
    piping('icing_inner', resample_loop(inner, 260), front_z + 0.004, 0.012)
    # iced ring around the candy window
    ring = [(math.cos(2 * math.pi * k / 64) * (WIN_R + 0.025), CY_ + math.sin(2 * math.pi * k / 64) * (WIN_R + 0.025)) for k in range(64)]
    piping('icing_ring', ring, front_z + 0.004, 0.016, wobble=0.006, freq=16)
    # icing dots between the inner star's points
    for k in range(1, 10, 2):
        x, y = key[k]
        dx, dy = x * 0.86, CY_ + (y - CY_) * 0.86
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=10, radius=0.022, location=(dx, dy, front_z + 0.004))
        d_ = bpy.context.object
        d_.scale = (1, 1, 0.55)
        d_.data.materials.append(icing)
        bpy.ops.object.shade_smooth()
        link(d_, 'letter')
    # candy pearls at the points: red and green, glossy
    pearls = []
    for i, c in enumerate([(0.85, 0.02, 0.05), (0.05, 0.55, 0.15)]):
        pm, n, l, b = material(f'pearl{i}')
        setp(b, base=c, rough=0.08, coat=1.0, coat_rough=0.02, sss=0.2, emit=c, emit_k=0.15)
        pearls.append(pm)
    for j, k in enumerate(range(0, 10, 2)):
        x, y = key[k]
        for t, rad in ((0.7, 0.03), (0.6, 0.02)):
            px, py = x * t, CY_ + (y - CY_) * t
            bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=rad * K_, location=(px, py, front_z + rad * 0.5))
            pr = bpy.context.object
            pr.data.materials.append(pearls[(j + (t < 0.65)) % 2])
            bpy.ops.object.shade_smooth()
            link(pr, 'letter')

    # the stained-glass heart: melted ruby boiled sweet filling the window, lit from within
    candy, n, l, b = material('stained_glass')
    setp(b, base=(0.95, 0.12, 0.08), rough=0.05, ior=1.5, trans=0.6, coat=1.0, coat_rough=0.0, spec=0.9,
         emit=(1.0, 0.22, 0.06), emit_k=0.9)
    swirl = n.new('ShaderNodeTexWave')
    swirl.wave_type = 'RINGS'
    swirl.inputs['Scale'].default_value = 6.0
    swirl.inputs['Distortion'].default_value = 4.0
    sramp = n.new('ShaderNodeValToRGB')
    sramp.color_ramp.elements[0].color = (1.0, 0.45, 0.12, 1)
    sramp.color_ramp.elements[1].color = (0.75, 0.02, 0.04, 1)
    l.new(swirl.outputs['Fac'], sramp.inputs['Fac'])
    l.new(sramp.outputs['Color'], b.inputs['Base Color'])
    l.new(sramp.outputs['Color'], b.inputs['Emission Color'])
    disc = [(math.cos(2 * math.pi * k / 48) * (WIN_R + 0.004), CY_ + math.sin(2 * math.pi * k / 48) * (WIN_R + 0.004)) for k in range(48)]
    cand = poly_curve('candy_window', disc, [], extrude=0.012, bevel=0.012, z=front_z * 0.45, mat=candy, layer='core')
    cand.data.bevel_resolution = 4
    return body


def blob_body(name, elements, mat, layer, res=0.012):
    """one smooth plump shape from overlapping metaballs (capsules and balls merge like dough), as a mesh"""
    mb = bpy.data.metaballs.new(name)
    mb.resolution = res
    mb.render_resolution = res * 0.6
    mb.threshold = 0.6
    for kind, co, size, rot in elements:
        el = mb.elements.new(type=kind)
        el.co = co
        el.radius = 1.0
        el.stiffness = 2.0
        if kind == 'ELLIPSOID':
            el.size_x, el.size_y, el.size_z = size
        elif kind == 'CAPSULE':
            el.size_x = size[0]
            el.radius = size[1]
        if rot:
            el.rotation = rot
    o = bpy.data.objects.new(name, mb)
    scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    for other in bpy.context.selected_objects:
        other.select_set(False)
    o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.object
    bpy.ops.object.shade_smooth()
    o.data.materials.append(mat)
    return link(o, layer)


def baked_mat(name, core, mid, deep, crumb=0.55):
    """baked biscuit: golden where it faces you, deeper brown at the turning edges, fine crumb and tiny pores"""
    m, n, l, b = material(name)
    lw = n.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.45
    rp = n.new('ShaderNodeValToRGB')
    rp.color_ramp.interpolation = 'EASE'
    rp.color_ramp.elements[0].color = (*core, 1)
    rp.color_ramp.elements[1].position = 0.9
    rp.color_ramp.elements[1].color = (*deep, 1)
    rp.color_ramp.elements.new(0.5).color = (*mid, 1)
    l.new(lw.outputs['Facing'], rp.inputs['Fac'])
    spots = n.new('ShaderNodeTexNoise')
    spots.inputs['Scale'].default_value = 14.0
    spots.inputs['Detail'].default_value = 6.0
    tint = n.new('ShaderNodeMix')
    tint.data_type = 'RGBA'
    tint.blend_type = 'MULTIPLY'
    tint.inputs['Factor'].default_value = 0.22
    l.new(rp.outputs['Color'], tint.inputs['A'])
    l.new(spots.outputs['Color'], tint.inputs['B'])
    l.new(tint.outputs['Result'], b.inputs['Base Color'])
    l.new(tint.outputs['Result'], b.inputs['Emission Color'])
    setp(b, rough=0.66, sss=0.06, coat=0.2, coat_rough=0.35, emit_k=0.04)
    cr = n.new('ShaderNodeTexNoise')
    cr.inputs['Scale'].default_value = 150.0
    cr.inputs['Detail'].default_value = 8.0
    po = n.new('ShaderNodeTexVoronoi')
    po.inputs['Scale'].default_value = 60.0
    hm = n.new('ShaderNodeMath')
    hm.operation = 'MULTIPLY_ADD'
    hm.inputs[1].default_value = 0.6
    l.new(po.outputs['Distance'], hm.inputs[0])
    l.new(cr.outputs['Fac'], hm.inputs[2])
    bp = n.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = crumb
    bp.inputs['Distance'].default_value = 0.006
    l.new(hm.outputs[0], bp.inputs['Height'])
    l.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m


def icing_mat(name='bone_icing'):
    m, n, l, b = material(name)
    setp(b, base=(0.98, 0.96, 0.93), rough=0.22, sss=0.3, coat=0.7, coat_rough=0.08, emit=(1.0, 0.98, 0.95), emit_k=0.1)
    # sugar crystals: tiny bright facets in the icing
    vor = n.new('ShaderNodeTexVoronoi')
    vor.inputs['Scale'].default_value = 260.0
    bp = n.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = 0.12
    l.new(vor.outputs['Distance'], bp.inputs['Height'])
    l.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m


def holly(prefix, cx, cy, z, scale, angle, layer, leaves=2):
    """glossy holly leaves (spiky edge) and three red berries"""
    hm, *_ = toon_gold(f'{prefix}_leaf_m', core=(0.02, 0.24, 0.06), mid=(0.005, 0.13, 0.03), deep=(0.0, 0.035, 0.01), emit=0.0, metal=0.0, rough=0.3), None
    bm_, *_ = toon_gold(f'{prefix}_berry_m', core=(1.0, 0.2, 0.12), mid=(0.82, 0.02, 0.04), deep=(0.3, 0.0, 0.02), emit=0.2, metal=0.0, rough=0.1), None
    for i in range(leaves):
        a = angle + (i - (leaves - 1) / 2) * 1.1
        b_ = bmesh.new()
        top, bot = [], []
        for j in range(17):
            t = j / 16
            w = math.sin(math.pi * t) * 0.05 * scale * (1 + 0.35 * abs(math.sin(t * math.pi * 3)))
            top.append((t * 0.19 * scale, w))
            bot.append((t * 0.19 * scale, -w))
        ring = [b_.verts.new((x, y, 0.012 * math.sin(math.pi * x / (0.19 * scale)))) for x, y in top]
        ring += [b_.verts.new((x, y, 0.012 * math.sin(math.pi * x / (0.19 * scale)))) for x, y in bot[1:-1][::-1]]
        b_.faces.new(ring)
        me = bpy.data.meshes.new(f'{prefix}_leaf{i}')
        b_.to_mesh(me)
        b_.free()
        lf = bpy.data.objects.new(f'{prefix}_leaf{i}', me)
        scene.collection.objects.link(lf)
        lf.location = (cx, cy, z)
        lf.rotation_euler = (0.2, 0.0, a)
        lf.modifiers.new('sol', 'SOLIDIFY').thickness = 0.012
        lf.modifiers.new('sub', 'SUBSURF').levels = 1
        me.materials.append(hm)
        for p in me.polygons:
            p.use_smooth = True
        link(lf, layer)
    for i, (dx, dy) in enumerate(((0.0, 0.0), (0.03, 0.02), (0.028, -0.025))):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=10, radius=0.024 * scale, location=(cx + dx * scale, cy + dy * scale, z + 0.025))
        be = bpy.context.object
        be.data.materials.append(bm_)
        bpy.ops.object.shade_smooth()
        link(be, layer)


def satin_mat(name, colour, sheen=0.6):
    m, n, l, b = material(name)
    lw = n.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.35
    rp = n.new('ShaderNodeValToRGB')
    rp.color_ramp.interpolation = 'EASE'
    rp.color_ramp.elements[0].color = (min(1, colour[0] * 1.15 + 0.05), min(1, colour[1] * 1.2 + 0.03), min(1, colour[2] * 1.2 + 0.03), 1)
    rp.color_ramp.elements[1].color = (colour[0] * 0.3, colour[1] * 0.3, colour[2] * 0.3, 1)
    l.new(lw.outputs['Facing'], rp.inputs['Fac'])
    l.new(rp.outputs['Color'], b.inputs['Base Color'])
    setp(b, rough=0.32, sheen=sheen, coat=0.35, coat_rough=0.15, emit=colour, emit_k=0.08)
    b.inputs['Anisotropic'].default_value = 0.6
    return m


def ribbon_band(name, centre_pts, width, thick, mat, layer):
    """a flat ribbon following a 3D path (a strip with thickness), smooth"""
    bm_ = bmesh.new()
    rows = []
    for i, p in enumerate(centre_pts):
        a = centre_pts[min(i + 1, len(centre_pts) - 1)] - centre_pts[max(i - 1, 0)]
        a.normalize()
        side = a.cross(Vector((0, 0, 1)))
        if side.length < 1e-4:
            side = Vector((1, 0, 0))
        side.normalize()
        rows.append((bm_.verts.new(p - side * width / 2), bm_.verts.new(p + side * width / 2)))
    for i in range(len(rows) - 1):
        bm_.faces.new((rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][1]))
    me = bpy.data.meshes.new(name)
    bm_.to_mesh(me)
    bm_.free()
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    o.modifiers.new('sol', 'SOLIDIFY').thickness = thick
    o.modifiers.new('sub', 'SUBSURF').levels = 2
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(mat)
    return link(o, layer)


def bone_outline(inflate=0.0, n_=None):
    """the dog-bone silhouette as a closed loop (counter-clockwise): straight shaft edges joined to arcs around the
    two knobs at each end, meeting in a soft notch. inflate < 0 gives the inset line for the icing."""
    HALF, KNOB, SHAFT, CY_ = 0.56, 0.205, 0.135, -0.03
    K, S, d = KNOB + inflate, SHAFT + inflate, KNOB * 0.8
    w = math.sqrt(max(1e-6, K * K - (d - S) ** 2))
    a_notch = math.atan2(d, math.sqrt(max(1e-6, K * K - d * d)))

    def arc(cx, cy, a0, a1, step=0.012):
        n = max(2, int(abs(a1 - a0) * K / step))
        return [(cx + K * math.cos(a0 + (a1 - a0) * i / n), cy + K * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]

    # right end: bottom knob from where it meets the shaft, round the bottom to the notch; top knob from the notch,
    # over the top, back to the shaft
    right = arc(HALF, CY_ - d, math.atan2(d - S, -w), a_notch + 2 * math.pi)
    right += arc(HALF, CY_ + d, -a_notch, math.atan2(S - d, -w) + 2 * math.pi)[1:]
    left = [(-x, y) for x, y in reversed(right)]
    pts = right + left
    # soften the corners where the knobs meet the shaft
    for _ in range(3):
        m = len(pts)
        pts = [tuple(sum(pts[(i + j) % m][c] for j in range(-2, 3)) / 5 for c in (0, 1)) for i in range(m)]
    return pts, (HALF, KNOB, SHAFT, CY_)


def build_bone():
    """The Christmas Dog Bone (H6): a frosted gingerbread dog-bone cookie - baked dough, a piped white icing outline,
    icing paw prints on both ends, holly with red berries on top (own layer 'core') and a red satin bow with a gold
    bell at the front (own layer 'deco'), so the holly and the bell can animate on their own."""
    outline, (HALF, KNOB, SHAFT, CY_) = bone_outline()
    dough = bpy.data.materials.get('gingerbread') or None
    # same baked gingerbread as the Star
    dough, n, l, b = material('bone_gingerbread')
    lw = n.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.45
    rp = n.new('ShaderNodeValToRGB')
    rp.color_ramp.interpolation = 'EASE'
    rp.color_ramp.elements[0].color = (0.48, 0.2, 0.06, 1)
    rp.color_ramp.elements[1].position = 0.9
    rp.color_ramp.elements[1].color = (0.12, 0.035, 0.01, 1)
    rp.color_ramp.elements.new(0.5).color = (0.3, 0.11, 0.03, 1)
    l.new(lw.outputs['Facing'], rp.inputs['Fac'])
    l.new(rp.outputs['Color'], b.inputs['Base Color'])
    l.new(rp.outputs['Color'], b.inputs['Emission Color'])
    setp(b, rough=0.68, sss=0.06, coat=0.18, coat_rough=0.35, emit_k=0.03)
    crumb = n.new('ShaderNodeTexNoise')
    crumb.inputs['Scale'].default_value = 140.0
    crumb.inputs['Detail'].default_value = 8.0
    pores = n.new('ShaderNodeTexVoronoi')
    pores.inputs['Scale'].default_value = 55.0
    hm = n.new('ShaderNodeMath')
    hm.operation = 'MULTIPLY_ADD'
    hm.inputs[1].default_value = 0.6
    l.new(pores.outputs['Distance'], hm.inputs[0])
    l.new(crumb.outputs['Fac'], hm.inputs[2])
    bp = n.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = 0.6
    bp.inputs['Distance'].default_value = 0.006
    l.new(hm.outputs[0], bp.inputs['Height'])
    l.new(bp.outputs['Normal'], b.inputs['Normal'])

    icing, n, l, b = material('bone_royal_icing')
    setp(b, base=(0.97, 0.95, 0.92), rough=0.3, sss=0.25, coat=0.5, coat_rough=0.12, emit=(1.0, 0.98, 0.95), emit_k=0.12)

    body = poly_curve('bone', outline, [], extrude=0.06, bevel=0.05, z=0.0, mat=dough, layer='letter')
    body.data.bevel_resolution = 8
    front_z = 0.11
    edge = poly_curve('bone_outline', outline, [], extrude=0.02, bevel=0.035, offset=0.03, z=-0.09,
                      mat=toon_gold('bone_edge', core=(0.3, 0.11, 0.03), mid=(0.2, 0.07, 0.02), deep=(0.1, 0.03, 0.0), emit=0.05, metal=0.0, rough=0.7),
                      layer='letter')
    edge.data.bevel_resolution = 4
    hl = body.copy()
    hl.data = body.data.copy()
    hl.data.materials.clear()
    hl.data.materials.append(spec_only)
    scene.collection.objects.link(hl)
    link(hl, 'spec')

    # piped icing outline, a little inside the edge
    inner, _ = bone_outline(-0.05)
    cd = bpy.data.curves.new('bone_icing', 'CURVE')
    cd.dimensions = '3D'
    cd.bevel_depth = 0.018
    cd.bevel_resolution = 5
    sp = cd.splines.new('POLY')
    sp.points.add(len(inner) - 1)
    for p_, (x, y) in zip(sp.points, inner):
        p_.co = (x, y, front_z + 0.004, 1)
    sp.use_cyclic_u = True
    cd.materials.append(icing)
    io = bpy.data.objects.new('bone_icing', cd)
    scene.collection.objects.link(io)
    link(io, 'letter')

    # icing paw prints on both ends
    for side in (-1, 1):
        px, py = side * (HALF - 0.005), CY_
        for (dx, dy, r_) in ((0, -0.035, 0.058), (-0.064, 0.04, 0.025), (-0.023, 0.078, 0.025), (0.023, 0.078, 0.025), (0.064, 0.04, 0.025)):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=r_, location=(px + dx, py + dy, front_z + 0.006))
            d_ = bpy.context.object
            d_.scale = (1, 1 if r_ < 0.03 else 0.8, 0.35)
            d_.data.materials.append(icing)
            bpy.ops.object.shade_smooth()
            link(d_, 'letter')

    # holly with three berries on top of the shaft (own layer: it animates on its own)
    holly('boneholly', -0.01, CY_ + SHAFT + 0.05, front_z + 0.02, 1.7, math.radians(90), 'core', leaves=2)

    # red satin bow with a gold bell at the front centre (own layer 'deco')
    red = satin_mat('bone_bow', (0.62, 0.0, 0.02))
    bx, by, bz = 0.0, CY_ - 0.02, front_z + 0.04
    for side in (-1, 1):
        lobe = blob_body(f'bowloop{side}', [('ELLIPSOID', (bx + side * 0.13, by + 0.035, bz), (0.14, 0.095, 0.055), None),
                                           ('ELLIPSOID', (bx + side * 0.065, by + 0.015, bz), (0.08, 0.065, 0.05), None)], red, 'deco', res=0.008)
        lobe.rotation_euler = (0, 0, side * 0.2)
        tail = [Vector((bx + side * (0.02 + 0.07 * t), by - 0.03 - 0.13 * t, bz - 0.01 - 0.01 * t)) for t in [k / 10 for k in range(11)]]
        ribbon_band(f'bowtail{side}', tail, 0.055, 0.01, red, 'deco')
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=0.055, location=(bx, by + 0.02, bz + 0.04))
    knot = bpy.context.object
    knot.scale = (1.1, 0.9, 0.7)
    knot.data.materials.append(red)
    bpy.ops.object.shade_smooth()
    link(knot, 'deco')
    # the bell: a lathed gold bell with a clapper ball, hanging just under the knot
    gold = toon_gold('bell_gold', core=(1.0, 0.86, 0.42), mid=(0.95, 0.6, 0.1), deep=(0.45, 0.17, 0.0), emit=0.12, metal=0.75, rough=0.18)
    prof = [(0.0, 0.0), (0.02, 0.0), (0.03, -0.01), (0.04, -0.035), (0.05, -0.065), (0.068, -0.09), (0.072, -0.1), (0.0, -0.1)]
    bm_ = bmesh.new()
    rings = []
    for (r_, y_) in prof:
        rings.append([bm_.verts.new((math.cos(2 * math.pi * k / 32) * r_, y_, math.sin(2 * math.pi * k / 32) * r_)) for k in range(32)])
    for ra, rb in zip(rings, rings[1:]):
        for k in range(32):
            bm_.faces.new((ra[k], ra[(k + 1) % 32], rb[(k + 1) % 32], rb[k]))
    me = bpy.data.meshes.new('bell')
    bm_.to_mesh(me)
    bm_.free()
    bell = bpy.data.objects.new('bell', me)
    scene.collection.objects.link(bell)
    bell.location = (bx, by - 0.005, bz + 0.045)
    bell.scale = (1.6, 1.6, 1.6)
    bell.modifiers.new('sub', 'SUBSURF').levels = 2
    me.materials.append(gold)
    for p in me.polygons:
        p.use_smooth = True
    link(bell, 'deco')
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.028, location=(bx, by - 0.165, bz + 0.07))
    cl = bpy.context.object
    cl.data.materials.append(gold)
    bpy.ops.object.shade_smooth()
    link(cl, 'deco')
    return body


def bone_frame():
    """The Bone's frame: a rounded square of sparkling red glitter with a gold inner trim."""
    glitter, n, l, b = material('red_glitter')
    vor = n.new('ShaderNodeTexVoronoi')
    vor.inputs['Scale'].default_value = 420.0
    rp = n.new('ShaderNodeValToRGB')
    rp.color_ramp.elements[0].color = (1.0, 0.45, 0.4, 1)
    rp.color_ramp.elements[0].position = 0.0
    rp.color_ramp.elements[1].color = (0.55, 0.0, 0.02, 1)
    rp.color_ramp.elements[1].position = 0.35
    l.new(vor.outputs['Distance'], rp.inputs['Fac'])
    l.new(rp.outputs['Color'], b.inputs['Base Color'])
    setp(b, metal=0.85, rough=0.28, coat=0.6, coat_rough=0.1)
    nb = n.new('ShaderNodeBump')
    nb.inputs['Strength'].default_value = 0.45
    l.new(vor.outputs['Distance'], nb.inputs['Height'])
    l.new(nb.outputs['Normal'], b.inputs['Normal'])
    box_ring('rim_front', FRAME_OUT, FRAME_IN + 0.03, -0.05, 0.11, glitter, 'front', bevel=0.06)
    gold = toon_gold('trim_gold', core=(1.0, 0.86, 0.42), mid=(0.92, 0.58, 0.1), deep=(0.42, 0.15, 0.0), emit=0.1, metal=0.75, rough=0.2)
    box_ring('rim_gold', FRAME_IN + 0.035, FRAME_IN - 0.005, -0.04, 0.12, gold, 'front', bevel=0.012)


def tinsel_frame(main=(0.9, 0.05, 0.07), accent=(1.0, 0.75, 0.2)):
    """The Star's frame (and the Bone's, in yellow): polished gold, wrapped in shimmering tinsel (fine metallic strands),
    snow on top. main / accent = the two tinsel colours."""
    frame_gold = toon_gold('frame_gold', core=(1.0, 0.82, 0.38), mid=(0.85, 0.5, 0.06), deep=(0.38, 0.13, 0.0), emit=0.1, metal=0.7, rough=0.22)
    box_ring('rim_front', FRAME_OUT, FRAME_IN, -0.05, 0.1, frame_gold, 'front', bevel=0.045)
    # tinsel: a fluffy garland wound along the frame - thousands of short flat metallic strips around a thin core,
    # each strip flat-shaded so it glints like real foil
    mid_ = (FRAME_OUT + FRAME_IN) / 2
    corners = [(-mid_, -mid_), (mid_, -mid_), (mid_, mid_), (-mid_, mid_)]
    seg_len = [math.hypot(corners[(i + 1) % 4][0] - corners[i][0], corners[(i + 1) % 4][1] - corners[i][1]) for i in range(4)]
    total = sum(seg_len)
    tr = random.Random(9)

    def along(u):
        d = u * total
        for i in range(4):
            if d <= seg_len[i] or i == 3:
                (ax, ay), (bx, by) = corners[i], corners[(i + 1) % 4]
                f = min(1.0, d / seg_len[i])
                return Vector((ax + (bx - ax) * f, ay + (by - ay) * f, 0.12)), Vector((bx - ax, by - ay, 0)).normalized()
            d -= seg_len[i]

    for name_, colour, count, length in (('tinsel_main', main, 9000, 0.05), ('tinsel_accent', accent, 2200, 0.045)):
        mat_, n, l, b = material(name_)
        setp(b, base=colour, metal=1.0, rough=0.12, coat=0.4)
        bm = bmesh.new()
        for k in range(count):
            c, tdir = along(tr.random())
            side = Vector((-tdir.y, tdir.x, 0))
            up = Vector((0, 0, 1))
            ang = tr.uniform(0, 2 * math.pi)
            radial = side * math.cos(ang) + up * math.sin(ang)          # out from the core, all around it
            d = (radial + tdir * tr.uniform(-0.45, 0.45)).normalized()   # a little slant along the garland
            L = length * tr.uniform(0.55, 1.1)
            w = 0.0045 * tr.uniform(0.7, 1.2)
            base_ = c + radial * 0.012
            across = d.cross(Vector((tr.uniform(-1, 1), tr.uniform(-1, 1), tr.uniform(-1, 1)))).normalized() * w
            v1 = bm.verts.new(base_ - across)
            v2 = bm.verts.new(base_ + across)
            v3 = bm.verts.new(base_ + d * L + across * 0.7)
            v4 = bm.verts.new(base_ + d * L - across * 0.7)
            bm.faces.new((v1, v2, v3, v4))
        me = bpy.data.meshes.new(name_)
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(name_, me)
        scene.collection.objects.link(o)
        me.materials.append(mat_)
        link(o, 'front')


if SYMBOL not in ('STAR', 'BONE', 'BELL', 'AKITA'):
    stripe, glow_c = CANDY.get(SYMBOL, CANDY['A'])
    candy = candy_material(stripe)

    # fit: scale the designed centre lines so the letter (with its tube thickness) sits centred in the opening
    pts = [q for c in spec['canes'] for q in cane_points(c)]
    minx, maxx = min(q[0] for q in pts), max(q[0] for q in pts)
    miny, maxy = min(q[1] for q in pts), max(q[1] for q in pts)
    half = max(maxx - minx, maxy - miny) / 2 + CANE_R
    fit_k = FIT / half * spec.get('scale', 1.0)  # optical size: straight letters look bigger than the A
    cx_, cy_ = (minx + maxx) / 2, (miny + maxy) / 2 + 0.03  # a touch low: the snow cap adds height on top
    canes = []
    cane_paths = []
    letter_top = 0.0
    for i, c in enumerate(spec['canes']):
        path = [((x - cx_) * fit_k, (y - cy_) * fit_k + spec.get('dy', 0.0)) for x, y in cane_points(c)]
        curve_pts = fillet_path(path, c['fillet'] * fit_k)
        letter_top = max(letter_top, max(v.y for v in curve_pts) + CANE_R)
        canes.append(cane_mesh(f'cane{i}', curve_pts, CANE_R, candy, 'letter', z=c.get('z', 0.0), phase=i * 0.37))
        cane_paths.append(resample(curve_pts, 0.02))
    letter = canes[0]
    # silver rim: a thin rounded band just outside the outline, behind the crystal
    for c in canes:
        hl = c.copy()
        hl.data = c.data.copy()
        hl.data.materials.clear()
        hl.data.materials.append(spec_only)
        scene.collection.objects.link(hl)
        link(hl, 'spec')


# front snow on the letter and the frame
def snow_mass(name, blobs, layer='snow', grain=0.012):
    """One continuous snow shape from overlapping ellipsoids (metaballs), converted to a mesh and roughened."""
    mb = bpy.data.metaballs.new(name)
    mb.resolution = 0.008
    mb.render_resolution = 0.006
    mb.threshold = 0.6
    for (x, y, z, sx, sy, sz) in blobs:
        el = mb.elements.new(type='ELLIPSOID')
        el.co = (x, y, z)
        el.radius = 1.0
        el.size_x, el.size_y, el.size_z = sx, sy, sz
        el.stiffness = 2.0
    o = bpy.data.objects.new(name, mb)
    scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    for other in bpy.context.selected_objects:
        other.select_set(False)
    o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.object
    tex = bpy.data.textures.new(f'{name}_tex', 'CLOUDS')
    tex.noise_scale = 0.05
    tex.noise_depth = 2
    d = o.modifiers.new('disp', 'DISPLACE')
    d.texture = tex
    d.strength = grain
    d.texture_coords = 'GLOBAL'
    bpy.ops.object.shade_smooth()
    o.data.materials.append(snow_mat)
    return link(o, layer)


def path_drift(prefix, path, h, z, seed, layer='snow'):
    """Snow along a straight edge (possibly sloped), resting on its upper side."""
    r = random.Random(seed)
    (ax, ay), (bx, by) = path
    length = math.hypot(bx - ax, by - ay)
    nx, ny = -(by - ay) / length, (bx - ax) / length
    if ny < 0:
        nx, ny = -nx, -ny
    count = max(3, int(length / 0.05))
    blobs = []
    for k in range(count):
        t = (k + 0.5) / count
        hump = math.sin(math.pi * t) ** 0.6
        hh = h * (0.4 + 0.6 * hump) * r.uniform(0.85, 1.1)
        x = ax + (bx - ax) * t + nx * hh * 0.25
        y = ay + (by - ay) * t + ny * hh * 0.25
        blobs.append((x, y, z, length / count * 1.4, hh, 0.06))
    return snow_mass(prefix, blobs, layer)


def drift(prefix, x0, x1, y, h, z, count, seed, layer='snow', depth=0.07):
    """A snow drift resting on a top edge: lumps tallest in the middle, tapering at the ends."""
    r = random.Random(seed)
    blobs = []
    for k in range(count):
        t = (k + 0.5) / count
        hump = math.sin(math.pi * t) ** 0.7
        x = x0 + (x1 - x0) * t + r.uniform(-0.015, 0.015)
        w = (x1 - x0) / count * r.uniform(1.1, 1.5)
        hh = h * (0.35 + 0.65 * hump) * r.uniform(0.85, 1.1)
        blobs.append((x, y + hh * 0.2, z + r.uniform(-0.01, 0.01), w, hh, depth))
    return snow_mass(prefix, blobs, layer)


def snow_cap(name, path, top, reach, height, seed):
    """Snow resting on a cane: a thick lumpy cap on its highest part that thins out down both sides,
    sitting on the upper surface of the tube (offset along the path normal that points up)."""
    r = random.Random(seed)
    blobs = []
    for i in range(1, len(path) - 1):
        q = path[i]
        drop = top - q.y
        if drop > reach:
            continue
        t = (path[i + 1] - path[i - 1]).normalized()
        nrm = Vector((-t.y, t.x, 0))
        if nrm.y < 0:
            nrm = -nrm
        if nrm.y < 0.25:  # too steep for snow to stay
            continue
        k = (1 - drop / reach) ** 1.4  # thickest at the top
        h = height * (0.25 + 0.75 * k) * r.uniform(0.75, 1.15)
        w = 0.035 + 0.035 * k
        c = q + nrm * (CANE_R * 0.78 + h * 0.35)
        blobs.append((c.x + r.uniform(-0.008, 0.008), c.y, 0.02 + r.uniform(-0.015, 0.03), w * r.uniform(0.9, 1.4), h,
                      CANE_R * 0.95))
        # a few lumps hanging over the front edge
        if k > 0.35 and r.random() < 0.35:
            blobs.append((c.x + r.uniform(-0.02, 0.02), c.y - h * 0.4, CANE_R * 0.75, w * 0.7, h * 0.55, 0.04))
    return snow_mass(name, blobs, 'snow', grain=0.008) if blobs else None


if SYMBOL == 'STAR':
    build_star()
elif SYMBOL in ('BONE', 'BELL', 'AKITA'):
    pass  # painted bone, bow and bell layers come from art/frost/source/BONE (build_atlas.py)
else:
    # snow on the letter: thick on the highest bends, a dusting on flat canes, a small dome on upright cane tops
    for i, path in enumerate(cane_paths):
        top_i = max(v.y for v in path)
        flat = top_i - min(v.y for v in path) < 0.03
        highest = top_i > letter_top - CANE_R - 0.06
        if flat:
            snow_cap(f'lsnow{i}', path, top_i, 0.01, 0.06 if highest else 0.045, 5 + i)
        else:
            snow_cap(f'lsnow{i}', path, top_i, 0.3, 0.11 if highest else 0.07, 5 + i)
        for end, nxt in ((path[0], path[1]), (path[-1], path[-2])):
            t = (end - nxt).normalized()
            if t.y > 0.8 and end.y > top_i - 0.01:
                rr = random.Random(40 + i)
                snow_mass(f'ldome{i}_{round(end.x, 2)}', [
                    (end.x + rr.uniform(-0.02, 0.02) + dx, end.y + CANE_R * 0.95 + dy, 0.03, w, h, CANE_R * 0.9)
                    for dx, dy, w, h in ((0, 0, CANE_R * 1.05, 0.06), (-CANE_R * 0.55, -0.025, CANE_R * 0.6, 0.045), (CANE_R * 0.6, -0.03, CANE_R * 0.55, 0.04))
                ], 'snow', grain=0.008)
for i, (x0, x1, y, h, z) in enumerate(ENV_DRIFTS):
    drift(f'drift{i}', x0, x1, y, h, z, 7, 30 + i, layer='env', depth=0.16)
drift('topsnow', -0.98, 0.12, FRAME_OUT - 0.03, 0.095, 0.13, 12, 11)
drift('topsnow2', 0.38, 0.8, FRAME_OUT - 0.03, 0.05, 0.13, 5, 12)
drift('cornersnow', -1.0, -0.62, -FRAME_OUT + 0.02, 0.09, 0.14, 6, 13)
drift('cornersnow2', 0.72, 0.99, -FRAME_OUT + 0.02, 0.06, 0.14, 4, 14)

if SYMBOL == 'STAR':
    tinsel_frame()
elif SYMBOL == 'BONE':
    tinsel_frame(main=(1.0, 0.78, 0.06), accent=(1.0, 0.95, 0.65))
elif SYMBOL == 'BELL':
    tinsel_frame(main=(0.06, 0.55, 0.12), accent=(1.0, 0.8, 0.25))
elif SYMBOL == 'AKITA':
    tinsel_frame(main=(0.06, 0.22, 1.0), accent=(0.45, 0.65, 1.0))  # bright sapphire blue with lighter blue glints
else:
    # front rim of the cube with corner crystals and icicles
    box_ring('rim_front', FRAME_OUT, FRAME_IN, -0.05, 0.1, ice, 'front', bevel=0.035)
    for cx, cy in cs:
        for k in range(3):
            ang = math.atan2(cy, cx) + rng.uniform(-0.5, 0.5)
            crystal_spike(f'cc{cx}{cy}{k}', (cx * 0.93, cy * 0.93, 0.08), (math.cos(ang), math.sin(ang), 0.35),
                          rng.uniform(0.09, 0.17), rng.uniform(0.018, 0.03), ice, 'front')
    for x in (-0.66, -0.5, 0.42, 0.62, 0.7):
        crystal_spike(f'icicle{x}', (x, FRAME_IN + 0.01, 0.06), (0, -1, 0.05), rng.uniform(0.06, 0.13), rng.uniform(0.012, 0.02), ice, 'front')

# ---------------------------------------------------------------- render each layer
LAYERS = ['bg', 'env', 'rear', 'frost', 'letter', 'core', 'spec', 'snow', 'front'] if SYMBOL == 'STAR' else ['bg', 'env', 'rear', 'frost', 'letter', 'spec', 'snow', 'front']
for name in LAYERS:
    if ONLY and name not in ONLY:
        continue
    for cname, c in collections.items():
        c.hide_render = cname != name
    # the highlight pass sees only the lights and softboxes, so it is black everywhere except real highlights
    wk.inputs[1].default_value, wk.inputs[2].default_value = (0.0, 0.0) if name == 'spec' else (-WORLD * 0.85, WORLD)
    scene.render.filepath = os.path.join(OUT, f'{name}.png')
    bpy.ops.render.render(write_still=True)
    print('rendered', name)

# also a full composite reference (everything except the highlight twin) for review
if not ONLY:
    for cname, c in collections.items():
        c.hide_render = cname == 'spec'
    scene.render.filepath = os.path.join(OUT, '_reference.png')
    bpy.ops.render.render(write_still=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, f'{SYMBOL}.blend'))
print('done', OUT)
