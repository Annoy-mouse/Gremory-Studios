"""Gremory Studios - Christmas tree Scatter renderer (Blender 5.x, Cycles).

A freestanding cartoon Christmas tree (no tile, no backing): puffy rounded branch tiers, snow on the tips, a gold
bead garland, fairy lights, glossy baubles, a gold star, a red pot - and the Scatter lettering, either a big golden
S ornament or a red ribbon banner reading SCATTER.

    blender -b --factory-startup --python render_tree.py -- --look S --out <dir> [--size 768] [--samples 96] [--mode preview|layers]

preview: <dir>/tree_<look>.png (everything, transparent background)
layers : one transparent PNG per art layer from the same camera (see LAYERS), for PixiJS to stack and animate.
"""
import math
import os
import random
import sys

import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
opts = {'--look': 'S', '--out': os.path.join(HERE, 'masters'), '--size': '768', '--samples': '96', '--mode': 'preview'}
for i in range(0, len(argv) - 1, 2):
    opts[argv[i]] = argv[i + 1]
LOOK = opts['--look']
OUT = os.path.abspath(opts['--out'])
SIZE = int(opts['--size'])
SAMPLES = int(opts['--samples'])
MODE = opts['--mode']
os.makedirs(OUT, exist_ok=True)

VIEW = 1.15          # the cell spans -1..1; the render shows -VIEW..VIEW so the star and sparkle may overhang
FONT = os.path.join(HERE, '..', 'baubles', 'fonts', 'LuckiestGuy-Regular.ttf')  # Luckiest Guy, Apache 2.0
rng = random.Random(7)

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

# ------------------------------------------------------------------ lighting: the same warm storybook key as the baubles
world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
wn, wl = world.node_tree.nodes, world.node_tree.links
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
cr.elements.new(0.45).color = (0.55, 0.42, 0.36, 1)
wl.new(wramp.outputs['Color'], wbg.inputs['Color'])
wbg.inputs['Strength'].default_value = 0.3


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
    look_at(o, (0, 0, 0))
    return o


area('key', (-2.6, 3.0, 4.0), (2.4, 2.4), 300, (1.0, 0.95, 0.88))
area('fill', (3.2, 0.4, 3.0), (3.0, 3.0), 80, (0.8, 0.88, 1.0))
area('rim', (1.8, 2.2, -2.5), (1.5, 3.0), 260, (1.0, 0.92, 0.8))
area('rim2', (-2.0, 1.0, -2.5), (1.5, 3.0), 180, (0.85, 0.9, 1.0))
area('bounce', (0.0, -3.2, 2.0), (3.0, 1.2), 90, (1.0, 0.75, 0.6))
for i, (loc, s, k) in enumerate([((-1.4, 1.5, 3.0), (1.5, 1.0), 7.0), ((1.6, -0.6, 2.6), (0.18, 0.6), 4.0)]):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc)
    p = bpy.context.object
    p.scale = (s[0], s[1], 1)
    look_at(p, (0, 0, 0))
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
        b.inputs[names[k]].default_value = (*v, 1.0) if isinstance(v, tuple) and len(v) == 3 else v
    return m, m.node_tree.nodes, m.node_tree.links, b


def toon(name, core, mid, deep, emit=0.35, rough=0.5, coat=1.0, blend=0.45):
    """Cartoon colour bands from a bright core to a deep rim (facing ramp), glowing a little, clear-coated."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nodes, links = nt.nodes, nt.links
    b = nodes['Principled BSDF']
    lw = nodes.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = blend
    ramp = nodes.new('ShaderNodeValToRGB')
    c = ramp.color_ramp
    c.interpolation = 'EASE'
    c.elements[0].color = (*core, 1)
    c.elements[1].position = 0.85
    c.elements[1].color = (*deep, 1)
    c.elements.new(0.45).color = (*mid, 1)
    links.new(lw.outputs['Facing'], ramp.inputs['Fac'])
    links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    links.new(ramp.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = emit
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.05
    return m, nodes, links, b


# evergreen: emerald where it faces the light, deep forest green into the folds, with a soft needle texture
foliage_m, n, l, b = toon('foliage', core=(0.08, 0.46, 0.13), mid=(0.01, 0.26, 0.08), deep=(0.0, 0.08, 0.04),
                          emit=0.08, rough=0.7, coat=0.0, blend=0.55)
_tex = n.new('ShaderNodeTexNoise')
_tex.inputs['Scale'].default_value = 55.0
_tex.inputs['Detail'].default_value = 4.0
_bump = n.new('ShaderNodeBump')
_bump.inputs['Strength'].default_value = 0.28
_bump.inputs['Distance'].default_value = 0.01
l.new(_tex.outputs['Fac'], _bump.inputs['Height'])
l.new(_bump.outputs['Normal'], b.inputs['Normal'])
# a little lighter on top surfaces (sky light on the branch tops)
_geo = n.new('ShaderNodeNewGeometry')
_sep = n.new('ShaderNodeSeparateXYZ')
l.new(_geo.outputs['Normal'], _sep.inputs[0])
_up = n.new('ShaderNodeMapRange')
_up.inputs['From Min'].default_value = 0.2
_up.inputs['From Max'].default_value = 0.9
_up.inputs['To Max'].default_value = 0.22
l.new(_sep.outputs['Y'], _up.inputs['Value'])
_mix = n.new('ShaderNodeMix')
_mix.data_type = 'RGBA'
_mix.blend_type = 'SCREEN'
l.new(_up.outputs['Result'], _mix.inputs['Factor'])
l.new(b.inputs['Base Color'].links[0].from_socket, _mix.inputs['A'])
_mix.inputs['B'].default_value = (0.42, 0.78, 0.32, 1)
l.new(_mix.outputs['Result'], b.inputs['Base Color'])

snow_m, n, l, b = principled('snow', base=(0.95, 0.97, 1.0), rough=0.55, sss=0.4, emit=(0.86, 0.92, 1.0), emit_k=0.25)
_sn = n.new('ShaderNodeTexNoise')
_sn.inputs['Scale'].default_value = 90.0
_sb = n.new('ShaderNodeBump')
_sb.inputs['Strength'].default_value = 0.15
l.new(_sn.outputs['Fac'], _sb.inputs['Height'])
l.new(_sb.outputs['Normal'], b.inputs['Normal'])
gold_m, *_ = principled('gold', base=(1.0, 0.74, 0.28), metal=1.0, rough=0.18, coat=0.4, coat_rough=0.05)
trunk_m, *_ = toon('trunk', core=(0.55, 0.30, 0.14), mid=(0.36, 0.18, 0.07), deep=(0.12, 0.05, 0.02), emit=0.15, coat=0.2)
pot_m, *_ = toon('pot', core=(0.85, 0.06, 0.05), mid=(0.58, 0.01, 0.03), deep=(0.22, 0.0, 0.02), emit=0.15)
ribbon_m, *_ = toon('ribbon', core=(0.78, 0.03, 0.03), mid=(0.5, 0.0, 0.015), deep=(0.16, 0.0, 0.01), emit=0.06, coat=0.6, rough=0.3)
BAUBLE_COLOURS = [(0.85, 0.02, 0.05), (0.05, 0.25, 0.85), (1.0, 0.62, 0.05), (0.55, 0.05, 0.65), (0.9, 0.1, 0.45)]
bauble_ms = [toon(f'bauble{i}', core=tuple(min(1, v * 1.1 + 0.08) for v in c), mid=c, deep=tuple(v * 0.3 for v in c),
                  emit=0.2, rough=0.25)[0] for i, c in enumerate(BAUBLE_COLOURS)]
star_m, n, l, b = principled('star', base=(1.0, 0.6, 0.08), metal=0.75, rough=0.18, coat=1.0, coat_rough=0.02,
                             emit=(1.0, 0.55, 0.08), emit_k=0.7)
# lettering gold: glossy vertical gradient (bright yellow top -> deep orange foot), as on the baubles
letter_gold, n, l, b = principled('letter_gold', metal=0.35, rough=0.22, coat=1.0, coat_rough=0.02, spec=0.8)
_tc = n.new('ShaderNodeTexCoord')
_ls = n.new('ShaderNodeSeparateXYZ')
l.new(_tc.outputs['Object'], _ls.inputs[0])
_mr = n.new('ShaderNodeMapRange')
_mr.inputs['From Min'].default_value = -0.12
_mr.inputs['From Max'].default_value = 0.62
l.new(_ls.outputs['Y'], _mr.inputs['Value'])
_ramp = n.new('ShaderNodeValToRGB')
_ramp.color_ramp.elements[0].color = (0.82, 0.30, 0.01, 1)
_ramp.color_ramp.elements[1].color = (1.0, 0.96, 0.55, 1)
_ramp.color_ramp.elements.new(0.45).color = (1.0, 0.68, 0.08, 1)
l.new(_mr.outputs['Result'], _ramp.inputs['Fac'])
l.new(_ramp.outputs['Color'], b.inputs['Base Color'])
letter_outline, *_ = principled('letter_outline', base=(0.12, 0.0, 0.02), rough=0.4, coat=0.3, coat_rough=0.1)

# ------------------------------------------------------------------ the tree
# silhouette: (bottom y of each tier, bottom radius, top y) - four tiers, widest at the bottom
TIERS = [(-0.66, 0.92, -0.02), (-0.28, 0.76, 0.34), (0.10, 0.58, 0.64), (0.44, 0.36, 0.90)]

# needles: per-branch gradient from a deep base to bright sunlit tips, needle streaks, contact shadows (AO)
needle_m = bpy.data.materials.new('needles')
needle_m.use_nodes = True
nt = needle_m.node_tree
n, l = nt.nodes, nt.links
b = n['Principled BSDF']
b.inputs['Roughness'].default_value = 0.72
b.inputs['Subsurface Weight'].default_value = 0.08
uvn = n.new('ShaderNodeUVMap')
uvs = n.new('ShaderNodeSeparateXYZ')
l.new(uvn.outputs['UV'], uvs.inputs[0])
ramp = n.new('ShaderNodeValToRGB')
c = ramp.color_ramp
c.interpolation = 'EASE'
c.elements[0].color = (0.0, 0.045, 0.025, 1)
c.elements[1].position = 1.0
c.elements[1].color = (0.3, 0.66, 0.2, 1)
c.elements.new(0.4).color = (0.01, 0.22, 0.07, 1)
c.elements.new(0.8).color = (0.08, 0.46, 0.12, 1)
l.new(uvs.outputs['X'], ramp.inputs['Fac'])
# needle streaks along the branch: fine bands across the width, broken up with noise
wave = n.new('ShaderNodeTexWave')
wave.wave_type = 'BANDS'
wave.bands_direction = 'Y'
wave.inputs['Scale'].default_value = 14.0
wave.inputs['Distortion'].default_value = 3.0
wave.inputs['Detail'].default_value = 3.0
l.new(uvn.outputs['UV'], wave.inputs['Vector'])
streak = n.new('ShaderNodeMix')
streak.data_type = 'RGBA'
streak.blend_type = 'MULTIPLY'
streak.inputs['Factor'].default_value = 0.28
l.new(ramp.outputs['Color'], streak.inputs['A'])
l.new(wave.outputs['Color'], streak.inputs['B'])
ao = n.new('ShaderNodeAmbientOcclusion')
ao.inputs['Distance'].default_value = 0.12
aomix = n.new('ShaderNodeMix')
aomix.data_type = 'RGBA'
aomix.blend_type = 'MULTIPLY'
aomix.inputs['Factor'].default_value = 0.75
l.new(streak.outputs['Result'], aomix.inputs['A'])
l.new(ao.outputs['AO'], aomix.inputs['B'])
l.new(aomix.outputs['Result'], b.inputs['Base Color'])
l.new(aomix.outputs['Result'], b.inputs['Emission Color'])
b.inputs['Emission Strength'].default_value = 0.12
bump = n.new('ShaderNodeBump')
bump.inputs['Strength'].default_value = 0.45
bump.inputs['Distance'].default_value = 0.004
l.new(wave.outputs['Fac'], bump.inputs['Height'])
l.new(bump.outputs['Normal'], b.inputs['Normal'])

core_m, *_ = principled('core', base=(0.0, 0.05, 0.025), rough=0.9)


def clump(bm, uvl, base, angle, length, width, droop, lift):
    """One fir bough: a tapered, arched, drooping blade with a rounded tip and a softly serrated edge.
    base = where it leaves the tree (on the axis side), angle = direction around the tree (0 = towards camera)."""
    nu, nv = 14, 9
    ca, sa = math.cos(angle), math.sin(angle)
    grid = []
    for i in range(nu + 1):
        t = i / nu
        tip = max(0.0, t - 0.62) / 0.38
        hw = width * math.sqrt(max(0.0, 1 - tip * tip)) * (0.4 + 0.6 * min(1.0, t / 0.4))
        hw *= 1 + 0.16 * abs(math.sin(t * math.pi * 11))
        hw = max(hw, 0.004)
        x = t * length
        y_center = lift * t - droop * t * t
        row = []
        for j in range(nv + 1):
            s = j / nv * 2 - 1
            z = s * hw
            y = y_center + (1 - s * s) * hw * 0.42     # arched top
            # rotate the local blade (x out, z across) to face 'angle' around the tree's Y axis
            wx = base[0] + sa * x + ca * z
            wz = base[2] + ca * x - sa * z
            row.append((bm.verts.new((wx, base[1] + y, wz)), (t, j / nv)))
        grid.append(row)
    for i in range(nu):
        for j in range(nv):
            f = bm.faces.new((grid[i][j][0], grid[i + 1][j][0], grid[i + 1][j + 1][0], grid[i][j + 1][0]))
            for loop, (gi, gj) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                loop[uvl].uv = grid[gi][gj][1]


BOUGHS = []  # (tier, angle, tip position) - for snow and decorations


def foliage():
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new('UVMap')
    for t, (y0, r0, y1) in enumerate(TIERS):
        rows = 4
        for row in range(rows):
            f = row / rows                          # 0 = the tier's lower skirt
            y = y0 + (y1 - y0) * (0.18 + 0.62 * f)
            reach = r0 * (1 - 0.72 * f) + 0.05
            count = int(14 + reach * 26)
            for k in range(count):
                a = 2 * math.pi * (k + 0.5 * (row % 2) + rng.uniform(-0.2, 0.2)) / count
                if math.cos(a) < -0.45:            # the back is never seen
                    continue
                length = reach * rng.uniform(0.92, 1.08)
                width = (0.05 + 0.065 * reach) * rng.uniform(0.9, 1.15)
                droop = (0.16 + 0.06 * (1 - f)) * length
                lift = 0.05 * length
                clump(bm, uvl, (0, y + rng.uniform(-0.015, 0.015), 0), a, length, width, droop, lift)
                tip_y = y + lift - droop
                BOUGHS.append((t, row, a, Vector((math.sin(a) * length * 0.82, y + (lift - droop) * 0.7 + 0.03, math.cos(a) * length * 0.82)), width))
    me = bpy.data.meshes.new('foliage')
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new('foliage', me)
    scene.collection.objects.link(o)
    sol = o.modifiers.new('sol', 'SOLIDIFY')
    sol.thickness = 0.018
    sol.offset = -1
    o.modifiers.new('sub', 'SUBSURF').levels = 1
    me.materials.append(needle_m)
    # dark core cones fill the gaps between boughs
    for t, (y0, r0, y1) in enumerate(TIERS):
        bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=r0 * 0.5, radius2=0.02, depth=(y1 - y0) * 0.8,
                                        location=(0, y0 + (y1 - y0) * 0.42, 0))
        cone = bpy.context.object
        cone.data.materials.append(core_m)
        link(cone, 'foliage')
    return o


fol = foliage()
link(fol, 'foliage')
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
fol_eval = fol.evaluated_get(dg)
fol_mesh = bpy.data.meshes.new_from_object(fol_eval)
bvh = BVHTree.FromPolygons([v.co.copy() for v in fol_mesh.vertices], [tuple(p.vertices) for p in fol_mesh.polygons])


def surface(angle, y, lift=0.0):
    """the outermost foliage point at this angle (0 = facing the camera) and height, plus its normal"""
    d = Vector((math.sin(angle), 0, math.cos(angle)))
    hit, normal, _, _ = bvh.ray_cast(Vector((0, y, 0)) + d * 2.0, -d)
    if hit is None:
        return None, None
    if normal.dot(d) < 0:
        normal = -normal
    return hit + normal * lift, normal


def sphere(name, loc, r, mat, layer, seg=24, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    return link(o, layer)


def tube(name, pts, radius, mat, layer, order=4):
    cd = bpy.data.curves.new(name, 'CURVE')
    cd.dimensions = '3D'
    cd.bevel_depth = radius
    cd.bevel_resolution = 6
    cd.use_fill_caps = True
    sp = cd.splines.new('NURBS')
    sp.points.add(len(pts) - 1)
    for p, v in zip(sp.points, pts):
        p.co = (v.x, v.y, v.z, 1)
    sp.order_u = order
    sp.use_endpoint_u = True
    cd.materials.append(mat)
    o = bpy.data.objects.new(name, cd)
    scene.collection.objects.link(o)
    return link(o, layer)


# snow: puffy caps on the upper boughs' tips and along the top of the lower skirts (front-facing boughs only)
snow = bpy.data.metaballs.new('snow')
snow.resolution = 0.016
snow.render_resolution = 0.008
snow.threshold = 0.6
for t, row, a, tip, w in BOUGHS:
    if math.cos(a) < 0.15 or row > 1 and t < 3 or rng.random() < 0.35:
        continue
    for k in range(3):
        e = snow.elements.new()
        e.type = 'ELLIPSOID'
        along = 0.75 + 0.12 * k
        e.co = Vector((tip.x * along / 0.82, tip.y + 0.015 - 0.02 * k, tip.z * along / 0.82))
        e.size_x = e.size_z = w * (1.05 - 0.2 * k)
        e.size_y = w * 0.42
        e.radius = 1.0
        e.stiffness = 2.0
so = bpy.data.objects.new('snow', snow)
scene.collection.objects.link(so)
snow.materials.append(snow_m)
link(so, 'snow')

# garland: a chunky bead chain swagged across the front of three tiers (big gold beads with small red ones)
red_bead_m, *_ = toon('red_bead', core=(1.0, 0.18, 0.12), mid=(0.8, 0.02, 0.04), deep=(0.25, 0.0, 0.02), emit=0.15, rough=0.2)
for t, (y0, r0, y1) in enumerate(TIERS[:3]):
    pts = []
    for k in range(25):
        a = -1.1 + 2.2 * k / 24
        y = y0 + (y1 - y0) * 0.5 - 0.09 * math.sin(math.pi * k / 24)
        p, nrm = surface(a, y, 0.03)
        if p is not None:
            pts.append(p)
    for i in range(len(pts) - 1):
        for s_ in range(3):
            q = pts[i].lerp(pts[i + 1], s_ / 3)
            big = (i * 3 + s_) % 3 == 0
            sphere(f'bead{t}_{i}_{s_}', q, 0.036 if big else 0.022, gold_m if big else red_bead_m, 'garland', seg=16)

# fairy lights: glass bulbs on a dark wire, alternating pure colours (kept saturated, not blown to white)
LIGHT_COLOURS = [(1.0, 0.04, 0.02), (1.0, 0.55, 0.0), (0.0, 0.25, 1.0), (0.05, 1.0, 0.1), (1.0, 0.0, 0.55)]
bulb_ms = []
for i, c_ in enumerate(LIGHT_COLOURS):
    m, n, l, b = principled(f'bulb{i}', base=c_, rough=0.1, coat=1.0, coat_rough=0.0, emit=c_, emit_k=1.6)
    bulb_ms.append(m)
wire_m, *_ = principled('wire', base=(0.02, 0.05, 0.02), rough=0.5)
light_i = 0
for t, (y0, r0, y1) in enumerate(TIERS):
    wire = []
    n_ = int(4 + r0 * 8)
    for k in range(n_ * 3 + 1):
        a = -1.2 + 2.4 * k / (n_ * 3)
        y = y0 + (y1 - y0) * 0.78 - 0.06 * math.sin(math.pi * k / (n_ * 3))
        p, nrm = surface(a, y, 0.012)
        if p is None:
            continue
        wire.append(p)
        if k % 3 == 1:
            bulb = sphere(f'light{light_i}', p + nrm * 0.02 - Vector((0, 0.012, 0)), 0.026,
                          bulb_ms[light_i % len(bulb_ms)], 'lights', seg=16, scale=(1, 1.35, 1))
            light_i += 1
    if len(wire) > 3:
        tube(f'wire{t}', wire, 0.005, wire_m, 'lights')

# baubles: big glossy ones hanging from bough tips, gold caps
for i, (a, t, r) in enumerate([(-0.85, 0, 0.085), (0.05, 0, 0.09), (0.9, 0, 0.08), (-0.55, 1, 0.075), (0.62, 1, 0.075),
                               (-0.32, 2, 0.065), (0.38, 2, 0.065)]):
    y0, r0, y1 = TIERS[t]
    p, nrm = surface(a, y0 + 0.06, 0.06)
    if p is None:
        continue
    centre = p - Vector((0, r * 1.1, 0))
    sphere(f'bauble{i}', centre, r, bauble_ms[i % len(bauble_ms)], 'baubles', seg=48)
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=r * 0.32, depth=r * 0.35, location=centre + Vector((0, r * 1.0, 0)))
    link(bpy.context.object, 'baubles').data.materials.append(gold_m)

# candy canes: two little red-and-white canes hooked over boughs
cane_m = bpy.data.materials.new('cane')
cane_m.use_nodes = True
n, l = cane_m.node_tree.nodes, cane_m.node_tree.links
b = n['Principled BSDF']
b.inputs['Roughness'].default_value = 0.2
b.inputs['Coat Weight'].default_value = 1.0
tc = n.new('ShaderNodeTexCoord')
w = n.new('ShaderNodeTexWave')
w.wave_type = 'BANDS'
w.bands_direction = 'DIAGONAL'
w.inputs['Scale'].default_value = 9.0
l.new(tc.outputs['Object'], w.inputs['Vector'])
cr_ = n.new('ShaderNodeValToRGB')
cr_.color_ramp.interpolation = 'CONSTANT'
cr_.color_ramp.elements[0].color = (0.95, 0.94, 0.92, 1)
cr_.color_ramp.elements[1].position = 0.55
cr_.color_ramp.elements[1].color = (0.8, 0.01, 0.03, 1)
l.new(w.outputs['Fac'], cr_.inputs['Fac'])
l.new(cr_.outputs['Color'], b.inputs['Base Color'])
for i, (a, t) in enumerate([(-0.3, 0), (0.7, 1)]):
    y0, r0, y1 = TIERS[t]
    p, nrm = surface(a, y0 + 0.12, 0.05)
    if p is None:
        continue
    hook = [p + Vector((0, -0.16, 0)), p + Vector((0, -0.02, 0)), p + Vector((0.01, 0.04, 0.0)),
            p + Vector((0.05, 0.06, 0.0)), p + Vector((0.08, 0.03, 0.0))]
    tube(f'cane{i}', hook, 0.016, cane_m, 'baubles', order=3)

# trunk and pot
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.1, depth=0.3, location=(0, -0.76, 0))
link(bpy.context.object, 'pot').data.materials.append(trunk_m)
bm = bmesh.new()
rings = [(-1.04, 0.27), (-0.84, 0.34), (-0.80, 0.37), (-0.76, 0.37)]
vs = []
for y, r in rings:
    vs.append([bm.verts.new((math.sin(2 * math.pi * k / 48) * r, y, math.cos(2 * math.pi * k / 48) * r)) for k in range(48)])
for a_, b_ in zip(vs, vs[1:]):
    for k in range(48):
        bm.faces.new((a_[k], a_[(k + 1) % 48], b_[(k + 1) % 48], b_[k]))
bm.faces.new(vs[0][::-1])
me = bpy.data.meshes.new('pot')
bm.to_mesh(me)
bm.free()
pot = bpy.data.objects.new('pot', me)
scene.collection.objects.link(pot)
me.materials.append(pot_m)
for p in me.polygons:
    p.use_smooth = True
pot.modifiers.new('bev', 'BEVEL').width = 0.02
pot.modifiers.new('sub', 'SUBSURF').levels = 2
link(pot, 'pot')
for y, r, mr in ((-0.92, 0.31, 0.02), (-0.79, 0.375, 0.026)):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=mr, location=(0, y, 0), rotation=(math.pi / 2, 0, 0))
    link(bpy.context.object, 'pot').data.materials.append(gold_m)


# star: a plump faceted five-pointed star
def star_mesh(name, ro, ri, depth, loc):
    bm = bmesh.new()
    pts = []
    for k in range(10):
        a = math.pi / 2 + k * math.pi / 5
        r = ro if k % 2 == 0 else ri
        pts.append((math.cos(a) * r, math.sin(a) * r))
    front = bm.verts.new((0, 0, depth))
    back = bm.verts.new((0, 0, -depth))
    ring = [bm.verts.new((x, y, 0)) for x, y in pts]
    for k in range(10):
        bm.faces.new((front, ring[k], ring[(k + 1) % 10]))
        bm.faces.new((back, ring[(k + 1) % 10], ring[k]))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.location = loc
    scene.collection.objects.link(o)
    o.modifiers.new('bev', 'BEVEL').width = 0.008
    return o


st = star_mesh('star', 0.22, 0.1, 0.08, (0, 0.95, 0.05))
st.data.materials.append(star_m)
link(st, 'star')

# ------------------------------------------------------------------ lettering
def text_obj(name, body, layer, extrude, bevel, offset, z, mat):
    cd = bpy.data.curves.new(name, 'FONT')
    cd.body = body
    cd.font = bpy.data.fonts.load(FONT, check_existing=True)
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


def fit_text(objs, outline, cx, cy, w, h, z):
    bpy.context.view_layer.update()
    bb = [Vector(c) for c in outline.bound_box]
    x0, x1 = min(c.x for c in bb), max(c.x for c in bb)
    y0, y1 = min(c.y for c in bb), max(c.y for c in bb)
    k = min(w / (x1 - x0), h / (y1 - y0))
    for o, dz in objs:
        o.scale = (k, k, k)
        o.location = (cx - (x0 + x1) / 2 * k, cy - (y0 + y1) / 2 * k, z + dz)


if LOOK == 'S':
    # the Scatter S: thick gold-rimmed letter with a glossy red enamel face, a snow cap and a holly sprig, tucked into
    # the boughs (front boughs overlap its edges)
    enamel_m, *_ = toon('enamel', core=(0.82, 0.03, 0.03), mid=(0.55, 0.0, 0.015), deep=(0.18, 0.0, 0.01), emit=0.08, rough=0.12)
    rim = text_obj('S_rim', 'S', 'letter', extrude=0.05, bevel=0.03, offset=0.0, z=0, mat=letter_gold)
    face = text_obj('S_face', 'S', 'letter', extrude=0.02, bevel=0.02, offset=-0.045, z=0, mat=enamel_m)
    outl = text_obj('S_outline', 'S', 'letter', extrude=0.03, bevel=0.02, offset=0.022, z=0, mat=letter_outline)
    cx, cy, h = 0.0, -0.14, 0.82
    fit_text([(rim, 0.0), (face, 0.075), (outl, -0.09)], outl, cx, cy, 0.8, h, 0.78)
    bpy.context.view_layer.update()
    k = rim.scale.x
    # snow cap on the S's upper curve
    cap = bpy.data.metaballs.new('S_snow')
    cap.resolution = 0.012
    cap.render_resolution = 0.006
    for i in range(7):
        e = cap.elements.new()
        e.type = 'ELLIPSOID'
        u = -0.17 + 0.3 * i / 6
        e.co = (cx + u, cy + h * 0.5 - 0.035 - 0.12 * (u + 0.04) ** 2 * 4, 0.97)
        e.size_x = 0.07
        e.size_y = 0.035
        e.size_z = 0.06
        e.radius = 1.0
        e.stiffness = 2.0
    capo = bpy.data.objects.new('S_snow', cap)
    scene.collection.objects.link(capo)
    cap.materials.append(snow_m)
    link(capo, 'letter')
    # holly: two glossy leaves and three berries on the top-left of the S
    holly_m, *_ = toon('holly', core=(0.1, 0.55, 0.15), mid=(0.02, 0.32, 0.08), deep=(0.0, 0.1, 0.03), emit=0.1, rough=0.2)
    berry_m, *_ = toon('berry', core=(1.0, 0.2, 0.12), mid=(0.85, 0.02, 0.04), deep=(0.3, 0.0, 0.02), emit=0.25, rough=0.12)
    hx, hy = cx - 0.2, cy + h * 0.42
    for i, (ang, s) in enumerate(((2.5, 1.0), (0.9, 0.9))):
        bm = bmesh.new()
        pts = []
        for j in range(17):
            t = j / 16
            wv = math.sin(math.pi * t) * 0.045 * (1 + 0.35 * math.sin(t * math.pi * 6))  # spiky holly edge
            pts.append((t, wv))
        top = [bm.verts.new((t * 0.17 * s, wv, 0.012 * math.sin(math.pi * t))) for t, wv in pts]
        bot = [bm.verts.new((t * 0.17 * s, -wv, 0.012 * math.sin(math.pi * t))) for t, wv in pts[1:-1]]
        ring = top + bot[::-1]
        bm.faces.new(ring)
        me = bpy.data.meshes.new(f'leaf{i}')
        bm.to_mesh(me)
        bm.free()
        lf = bpy.data.objects.new(f'leaf{i}', me)
        scene.collection.objects.link(lf)
        lf.location = (hx, hy, 1.02)
        lf.rotation_euler = (0.25, 0, ang)
        lf.modifiers.new('sol', 'SOLIDIFY').thickness = 0.012
        lf.modifiers.new('sub', 'SUBSURF').levels = 1
        me.materials.append(holly_m)
        link(lf, 'letter')
    for i, (dx, dy) in enumerate(((0.0, 0.0), (0.035, 0.022), (0.03, -0.028))):
        sphere(f'berry{i}', (hx + dx, hy + dy, 1.05), 0.026, berry_m, 'letter', seg=24)
else:
    # a red ribbon banner across the tree, swallowtail ends folded back, reading SCATTER in gold
    W, H, BEND, CY = 1.9, 0.36, 2.4, -0.3
    bm = bmesh.new()
    cols = 40
    grid = []
    for i in range(cols + 1):
        u = -W / 2 + W * i / cols
        z = 0.95 - (u * u) / (2 * BEND)            # bent around the tree
        y = CY + 0.05 * math.cos(math.pi * u / W)   # a gentle smile
        grid.append([bm.verts.new((u, y - H / 2, z)), bm.verts.new((u, y + H / 2, z))])
    for i in range(cols):
        bm.faces.new((grid[i][0], grid[i + 1][0], grid[i + 1][1], grid[i][1]))
    me = bpy.data.meshes.new('banner')
    bm.to_mesh(me)
    bm.free()
    ban = bpy.data.objects.new('banner', me)
    scene.collection.objects.link(ban)
    ban.modifiers.new('sol', 'SOLIDIFY').thickness = 0.03
    ban.modifiers.new('bev', 'BEVEL').width = 0.008
    me.materials.append(ribbon_m)
    link(ban, 'letter')
    for side in (-1, 1):
        bm = bmesh.new()
        x0 = side * W / 2
        tail = [(x0 - side * 0.02, CY - H / 2 - 0.05), (x0 + side * 0.24, CY - H / 2 - 0.08), (x0 + side * 0.14, CY - 0.05),
                (x0 + side * 0.26, CY + H / 2 - 0.12), (x0 - side * 0.02, CY + H / 2 - 0.05)]
        v = [bm.verts.new((x, y, 0.95 - (x0 * x0) / (2 * BEND) - 0.06)) for x, y in tail]
        bm.faces.new(v if side > 0 else v[::-1])
        me = bpy.data.meshes.new(f'tail{side}')
        bm.to_mesh(me)
        bm.free()
        tl = bpy.data.objects.new(f'tail{side}', me)
        scene.collection.objects.link(tl)
        tl.modifiers.new('sol', 'SOLIDIFY').thickness = 0.03
        me.materials.append(ribbon_m)
        link(tl, 'letter')
    for side in (-1, 1):  # gold trim
        tube(f'trim{side}', [Vector((u, CY + side * H / 2 * 0.96 + 0.05 * math.cos(math.pi * u / W), 0.97 - (u * u) / (2 * BEND)))
                             for u in [-W / 2 + W * i / 30 for i in range(31)]], 0.02, gold_m, 'letter')
    front = text_obj('T_gold', 'SCATTER', 'letter', extrude=0.05, bevel=0.025, offset=0.0, z=0, mat=letter_gold)
    back = text_obj('T_outline', 'SCATTER', 'letter', extrude=0.03, bevel=0.02, offset=0.025, z=0, mat=letter_outline)
    fit_text([(front, 0.0), (back, -0.06)], back, 0.0, CY + 0.02, 1.66, 0.3, 1.04)
    # bend the words with the banner
    for o in (front, back):
        sd = o.modifiers.new('bend', 'SIMPLE_DEFORM')
        sd.deform_method = 'BEND'
        sd.deform_axis = 'Y'
        sd.angle = -0.75

# ------------------------------------------------------------------ render
def render(name, show, holdout=()):
    vl = scene.view_layers[0]
    for cname, c in colls.items():
        lc = vl.layer_collection.children[cname]
        lc.holdout = cname in holdout
        c.hide_render = cname not in show and cname not in holdout
    scene.render.filepath = os.path.join(OUT, f'{name}.png')
    bpy.ops.render.render(write_still=True)
    print('rendered', name)


if MODE == 'preview':
    render(f'tree_{LOOK}', list(colls))

# ------------------------------------------------------------------ layers (PixiJS stacks these back to front)
# tree     boughs, snow, pot, trunk (the static body)
# garland  bead garland, cut where boughs pass in front of it
# baubles  baubles and candy canes, cut by the boughs (the build crops each bauble into its own sprite to sway it)
# lights   fairy-light bulbs and wire, cut by the boughs (the runtime adds a twinkling glow per bulb)
# letter   the Scatter S with its snow cap and holly
# star     the tree-top star
LAYERS = {
    'tree': (['foliage', 'snow', 'pot'], []),
    'garland': (['garland'], ['foliage', 'snow', 'pot']),
    'baubles': (['baubles'], ['foliage', 'snow', 'pot']),
    'lights': (['lights'], ['foliage', 'snow', 'pot']),
    'letter': (['letter'], []),
    'star': (['star'], []),
}
if MODE == 'layers':
    import json
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()

    def to_cell(v):
        return [round(v.x, 4), round(v.y, 4)]

    def visible(o, lift):
        # a camera ray from just in front of the object: is anything else in the way?
        origin = o.matrix_world.translation + Vector((0, 0, lift))
        hit, *_rest, ob, _m = scene.ray_cast(dg, origin, Vector((0, 0, 1)))
        return not hit
    meta = {'view': VIEW, 'lights': [], 'baubles': []}
    for o in colls['lights'].objects:
        if o.name.startswith('light') and visible(o, 0.03):
            idx = int(o.name[5:])
            meta['lights'].append({'x': to_cell(o.matrix_world.translation)[0], 'y': to_cell(o.matrix_world.translation)[1],
                                   'colour': '#%02x%02x%02x' % tuple(int(min(1, c_) * 255) for c_ in LIGHT_COLOURS[idx % len(LIGHT_COLOURS)])})
    for o in colls['baubles'].objects:
        if o.name.startswith('bauble'):
            r = o.dimensions.x / 2
            c_ = o.matrix_world.translation
            meta['baubles'].append({'x': round(c_.x, 4), 'y': round(c_.y, 4), 'r': round(r, 4), 'top': round(c_.y + r * 1.3, 4)})
    meta['star'] = to_cell(st.matrix_world.translation)
    with open(os.path.join(OUT, 'layout.json'), 'w') as f:
        json.dump(meta, f, indent=1)
    for name, (show, hold) in LAYERS.items():
        render(name, show, hold)
    render('_reference', list(colls))
