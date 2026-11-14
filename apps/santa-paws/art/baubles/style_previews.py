"""Three bauble look options for review (no lettering): toon glossy, glitter velvet, painted glass.

    blender -b --factory-startup --python style_previews.py -- <outdir>
"""
import math
import os
import random
import sys

import bpy
from mathutils import Vector

OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1]) if '--' in sys.argv else os.path.dirname(__file__)
HERE = os.path.dirname(os.path.abspath(__file__))
os.makedirs(OUT, exist_ok=True)
R, CY, VIEW = 0.62, -0.08, 1.15

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 96
sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = 512
sc.view_settings.view_transform = 'Standard'
try:
    pr = bpy.context.preferences.addons['cycles'].preferences
    pr.compute_device_type = 'OPTIX'
    pr.get_devices()
    for d in pr.devices:
        d.use = d.type == 'OPTIX'
    sc.cycles.device = 'GPU'
except Exception:
    pass

cd = bpy.data.cameras.new('c')
cd.type = 'ORTHO'
cd.ortho_scale = VIEW * 2
cam = bpy.data.objects.new('c', cd)
cam.location = (0, 0, 10)
sc.collection.objects.link(cam)
sc.camera = cam

w = bpy.data.worlds.new('w')
sc.world = w
w.use_nodes = True
wn, wl = w.node_tree.nodes, w.node_tree.links
wtc = wn.new('ShaderNodeTexCoord')
wsep = wn.new('ShaderNodeSeparateXYZ')
wl.new(wtc.outputs['Generated'], wsep.inputs[0])
wr = wn.new('ShaderNodeValToRGB')
wm = wn.new('ShaderNodeMapRange')
wm.inputs['From Min'].default_value = -0.6
wm.inputs['From Max'].default_value = 0.8
wl.new(wsep.outputs['Z'], wm.inputs['Value'])
wl.new(wm.outputs['Result'], wr.inputs['Fac'])
wr.color_ramp.elements[0].color = (0.1, 0.07, 0.09, 1)
wr.color_ramp.elements[1].color = (1.0, 0.93, 0.78, 1)
wr.color_ramp.elements.new(0.45).color = (0.55, 0.42, 0.36, 1)
wl.new(wr.outputs['Color'], wn['Background'].inputs['Color'])
wn['Background'].inputs['Strength'].default_value = 0.55


def look(o, t=(0, CY, 0)):
    o.rotation_euler = (Vector(t) - o.location).to_track_quat('-Z', 'Y').to_euler()


for name, loc, size, e, col in [('key', (-2.6, 3.0, 4.0), 2.4, 520, (1, 0.95, 0.88)), ('fill', (3.2, 0.4, 3.0), 3.0, 150, (0.8, 0.88, 1)),
                                ('rim', (1.8, 2.2, -2.5), 2.0, 420, (1, 0.92, 0.8)), ('bounce', (0, -3.2, 2.0), 2.0, 90, (1, 0.75, 0.6))]:
    ld = bpy.data.lights.new(name, 'AREA')
    ld.size = size
    ld.energy = e
    ld.color = col
    o = bpy.data.objects.new(name, ld)
    o.location = loc
    sc.collection.objects.link(o)
    look(o)
for i, (loc, s, k) in enumerate([((-1.4, 1.5, 3.0), (1.5, 1.0), 7.0), ((1.6, -0.6, 2.6), (0.18, 0.6), 4.0)]):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc)
    p = bpy.context.object
    p.scale = (s[0], s[1], 1)
    look(p)
    m = bpy.data.materials.new(f'sb{i}')
    m.use_nodes = True
    m.node_tree.nodes.clear()
    em = m.node_tree.nodes.new('ShaderNodeEmission')
    em.inputs['Strength'].default_value = k
    m.node_tree.links.new(em.outputs[0], m.node_tree.nodes.new('ShaderNodeOutputMaterial').inputs[0])
    p.data.materials.append(m)
    p.visible_camera = p.visible_diffuse = p.visible_shadow = False


def mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree.nodes, m.node_tree.links


gold, n, l = mat('gold')
b = n['Principled BSDF']
b.inputs['Base Color'].default_value = (1.0, 0.76, 0.32, 1)
b.inputs['Metallic'].default_value = 1.0
b.inputs['Roughness'].default_value = 0.2

bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=R, location=(0, CY, 0))
sphere = bpy.context.object
bpy.ops.object.shade_smooth()
cap_y = CY + R * 0.93
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.16, depth=0.13, location=(0, cap_y + 0.05, 0), rotation=(math.pi / 2, 0, 0))
cap = bpy.context.object
for v in cap.data.vertices:
    a = math.atan2(v.co.y, v.co.x)
    k = 1 + 0.06 * math.cos(a * 16)
    v.co.x *= k
    v.co.y *= k
cap.modifiers.new('bv', 'BEVEL').width = 0.012
bpy.ops.object.shade_smooth()
cap.data.materials.append(gold)
for yy, rr in ((cap_y - 0.015, 0.172), (cap_y + 0.115, 0.15)):
    bpy.ops.mesh.primitive_torus_add(major_radius=rr, minor_radius=0.02, location=(0, yy, 0), rotation=(math.pi / 2, 0, 0))
    bpy.ops.object.shade_smooth()
    bpy.context.object.data.materials.append(gold)
bpy.ops.mesh.primitive_torus_add(major_radius=0.055, minor_radius=0.015, location=(0, cap_y + 0.19, 0), rotation=(0, math.pi / 2, 0))
bpy.context.object.data.materials.append(gold)
strm, n, l = mat('string')
n['Principled BSDF'].inputs['Base Color'].default_value = (0.75, 0.08, 0.1, 1)
bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.009, depth=1.0, location=(0, cap_y + 0.74, 0), rotation=(math.pi / 2, 0, 0))
bpy.context.object.data.materials.append(strm)


def lonlat(n, l):
    """object-space longitude/latitude -> (u, v) vector node"""
    tc = n.new('ShaderNodeTexCoord')
    sp = n.new('ShaderNodeSeparateXYZ')
    l.new(tc.outputs['Object'], sp.inputs[0])
    lon = n.new('ShaderNodeMath'); lon.operation = 'ARCTAN2'
    l.new(sp.outputs['X'], lon.inputs[0]); l.new(sp.outputs['Z'], lon.inputs[1])
    ny = n.new('ShaderNodeMath'); ny.operation = 'DIVIDE'; ny.inputs[1].default_value = R
    l.new(sp.outputs['Y'], ny.inputs[0])
    lat = n.new('ShaderNodeMath'); lat.operation = 'ARCSINE'
    l.new(ny.outputs[0], lat.inputs[0])
    u = n.new('ShaderNodeMath'); u.operation = 'MULTIPLY_ADD'; u.inputs[1].default_value = 1 / (2 * math.pi); u.inputs[2].default_value = 0.6
    l.new(lon.outputs[0], u.inputs[0])
    v = n.new('ShaderNodeMath'); v.operation = 'MULTIPLY_ADD'; v.inputs[1].default_value = 1 / math.pi; v.inputs[2].default_value = 0.5
    l.new(lat.outputs[0], v.inputs[0])
    c = n.new('ShaderNodeCombineXYZ')
    l.new(u.outputs[0], c.inputs['X']); l.new(v.outputs[0], c.inputs['Y'])
    return c


def image(n, path):
    t = n.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(path)
    t.image.colorspace_settings.name = 'Non-Color'
    return t


def finish(m, n, l, body_shader, overlay_alpha=None, overlay_shader=None):
    out = n['Material Output']
    if overlay_alpha is not None:
        mx = n.new('ShaderNodeMixShader')
        l.new(overlay_alpha, mx.inputs['Fac'])
        l.new(body_shader, mx.inputs[1])
        l.new(overlay_shader, mx.inputs[2])
        l.new(mx.outputs[0], out.inputs[0])
    else:
        l.new(body_shader, out.inputs[0])


def gold_shader(n):
    g = n.new('ShaderNodeBsdfPrincipled')
    g.inputs['Base Color'].default_value = (1.0, 0.76, 0.32, 1)
    g.inputs['Metallic'].default_value = 1.0
    g.inputs['Roughness'].default_value = 0.2
    return g


pattern = os.path.join(HERE, 'masters', 'pattern.png')

# 1. toon glossy: flat-banded cartoon colour (light core, mid, deep rim) + a crisp lacquer highlight + gold filigree
m1, n, l = mat('toon')
n.remove(n['Principled BSDF'])
lw = n.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.45
ramp = n.new('ShaderNodeValToRGB')
ramp.color_ramp.interpolation = 'EASE'
ramp.color_ramp.elements[0].color = (0.95, 0.12, 0.12, 1)
ramp.color_ramp.elements[0].position = 0.0
ramp.color_ramp.elements[1].color = (0.28, 0.0, 0.06, 1)
ramp.color_ramp.elements[1].position = 0.85
ramp.color_ramp.elements.new(0.45).color = (0.72, 0.02, 0.08, 1)
l.new(lw.outputs['Facing'], ramp.inputs['Fac'])
diff = n.new('ShaderNodeBsdfPrincipled')
l.new(ramp.outputs['Color'], diff.inputs['Base Color'])
l.new(ramp.outputs['Color'], diff.inputs['Emission Color'])
diff.inputs['Emission Strength'].default_value = 0.55
diff.inputs['Roughness'].default_value = 0.5
diff.inputs['Coat Weight'].default_value = 1.0
diff.inputs['Coat Roughness'].default_value = 0.0
uv = lonlat(n, l)
pat = image(n, pattern)
l.new(uv.outputs[0], pat.inputs['Vector'])
finish(m1, n, l, diff.outputs[0], pat.outputs['Alpha'], gold_shader(n).outputs[0])

# 2. glitter velvet: deep velvet colour with sheen, dense glitter, gold filigree
m2, n, l = mat('velvet')
b = n['Principled BSDF']
b.inputs['Base Color'].default_value = (0.42, 0.0, 0.03, 1)
b.inputs['Roughness'].default_value = 0.75
b.inputs['Sheen Weight'].default_value = 1.0
b.inputs['Sheen Tint'].default_value = (1.0, 0.45, 0.45, 1)
glit = n.new('ShaderNodeTexVoronoi'); glit.inputs['Scale'].default_value = 260.0
gk = n.new('ShaderNodeMapRange'); gk.inputs['From Min'].default_value = 0.0; gk.inputs['From Max'].default_value = 0.07; gk.inputs['To Min'].default_value = 1.0; gk.inputs['To Max'].default_value = 0.0
l.new(glit.outputs['Distance'], gk.inputs['Value'])
flake = n.new('ShaderNodeBsdfPrincipled')
flake.inputs['Base Color'].default_value = (1.0, 0.55, 0.5, 1)
flake.inputs['Metallic'].default_value = 1.0
flake.inputs['Roughness'].default_value = 0.15
mixg = n.new('ShaderNodeMixShader')
l.new(gk.outputs['Result'], mixg.inputs['Fac'])
l.new(b.outputs[0], mixg.inputs[1])
l.new(flake.outputs[0], mixg.inputs[2])
uv = lonlat(n, l)
pat = image(n, pattern)
l.new(uv.outputs[0], pat.inputs['Vector'])
finish(m2, n, l, mixg.outputs[0], pat.outputs['Alpha'], gold_shader(n).outputs[0])

# 3. painted glass: glossy red glass, a hand-painted white winter band (pines, stars, snow) and gold trim
m3, n, l = mat('glass')
b = n['Principled BSDF']
b.inputs['Base Color'].default_value = (0.6, 0.0, 0.04, 1)
b.inputs['Roughness'].default_value = 0.04
b.inputs['Coat Weight'].default_value = 1.0
paint = n.new('ShaderNodeBsdfPrincipled')
paint.inputs['Base Color'].default_value = (0.96, 0.96, 0.98, 1)
paint.inputs['Roughness'].default_value = 0.45
uv = lonlat(n, l)
band = image(n, os.path.join(HERE, 'masters', 'winter_band.png'))
l.new(uv.outputs[0], band.inputs['Vector'])
m_paint = n.new('ShaderNodeMixShader')
l.new(band.outputs['Alpha'], m_paint.inputs['Fac'])
l.new(b.outputs[0], m_paint.inputs[1])
l.new(paint.outputs[0], m_paint.inputs[2])
pat = image(n, pattern)
l.new(uv.outputs[0], pat.inputs['Vector'])
finish(m3, n, l, m_paint.outputs[0], pat.outputs['Alpha'], gold_shader(n).outputs[0])

for i, (name, m) in enumerate([('toon', m1), ('velvet', m2), ('glass', m3)]):
    sphere.data.materials.clear()
    sphere.data.materials.append(m)
    sc.render.filepath = os.path.join(OUT, f'style_{i + 1}_{name}.png')
    bpy.ops.render.render(write_still=True)
print('done')
