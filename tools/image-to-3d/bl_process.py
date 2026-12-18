"""Blender (headless) step: npz -> decimated, vertex-coloured bust GLB + preview render.

blender -b --python bl_process.py -- <in.npz> <out.glb> <preview.png> [target_faces]
"""
import sys, math
import numpy as np
import bpy, bmesh

argv = sys.argv[sys.argv.index('--') + 1:]
src, out_glb, preview = argv[:3]
target = int(argv[3]) if len(argv) > 3 else 24000

bpy.ops.wm.read_factory_settings(use_empty=True)
d = np.load(src)
v, f, c = d['vertices'].astype(np.float64), d['faces'].astype(np.int64), d['colors'].astype(np.float32)

me = bpy.data.meshes.new('Bust')
me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel())
me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel())
me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, 3)); me.polygons.foreach_set('loop_total', np.full(len(f), 3))
me.update(); me.validate()
attr = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(np.float32)
rgba = np.concatenate([lin, np.ones((len(c), 1), np.float32)], 1)
attr.data.foreach_set('color', rgba.ravel())
ob = bpy.data.objects.new('Bust', me); bpy.context.scene.collection.objects.link(ob)
bpy.context.view_layer.objects.active = ob; ob.select_set(True)

# TRELLIS is Z-up; glTF export converts Blender Z-up to Y-up.
# Keep the largest connected piece only (drops floaters).
bm = bmesh.new(); bm.from_mesh(me)
bm.verts.ensure_lookup_table()
seen = set(); islands = []
for vert in bm.verts:
    if vert.index in seen: continue
    stack = [vert]; isl = []
    seen.add(vert.index)
    while stack:
        x = stack.pop(); isl.append(x)
        for e in x.link_edges:
            o = e.other_vert(x)
            if o.index not in seen: seen.add(o.index); stack.append(o)
    islands.append(isl)
islands.sort(key=len, reverse=True)
for isl in islands[1:]:
    bmesh.ops.delete(bm, geom=isl, context='VERTS')
bm.to_mesh(me); bm.free()

hi = ob
hi.name = 'Hi'
mat_hi = bpy.data.materials.new('HiMat'); mat_hi.use_nodes = True
nh = mat_hi.node_tree; bh = nh.nodes['Principled BSDF']
vc = nh.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
nh.links.new(vc.outputs['Color'], bh.inputs['Base Color'])
me.materials.append(mat_hi)

lo_me = me.copy(); lo_me.materials.clear()
lo = bpy.data.objects.new('Bust', lo_me); bpy.context.scene.collection.objects.link(lo)
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = lo; lo.select_set(True)
dec = lo.modifiers.new('dec', 'DECIMATE'); dec.ratio = min(1.0, target / max(1, len(lo_me.polygons)))
bpy.ops.object.modifier_apply(modifier='dec')
for a_ in list(lo_me.color_attributes): lo_me.color_attributes.remove(a_)
bpy.ops.object.shade_smooth()
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004)
bpy.ops.object.mode_set(mode='OBJECT')

TEX = int(argv[4]) if len(argv) > 4 else 1024
img = bpy.data.images.new('BustTex', TEX, TEX)
mat = bpy.data.materials.new('BustMat'); mat.use_nodes = True
nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = img
nt.links.new(tn.outputs['Color'], bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value = 0.62
nt.nodes.active = tn
lo_me.materials.append(mat)

sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 1
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'CUDA'; prefs.get_devices()
    for dv in prefs.devices: dv.use = True
    sc.cycles.device = 'GPU'
except Exception as e:
    print('GPU bake unavailable', e)
bpy.ops.object.select_all(action='DESELECT')
hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
sc.render.bake.use_selected_to_active = True
sc.render.bake.cage_extrusion = 0.02
sc.render.bake.max_ray_distance = 0.05
sc.render.bake.use_pass_direct = False; sc.render.bake.use_pass_indirect = False; sc.render.bake.use_pass_color = True
sc.render.bake.margin = 8
bpy.ops.object.bake(type='DIFFUSE')
img.filepath_raw = out_glb.replace('.glb', '.png'); img.file_format = 'PNG'; img.save()
hi.hide_render = True
bpy.ops.object.select_all(action='DESELECT'); lo.select_set(True); bpy.context.view_layer.objects.active = lo
bpy.ops.export_scene.gltf(filepath=out_glb, export_format='GLB', use_selection=True, export_texcoords=True,
                          export_normals=True, export_materials='EXPORT', export_image_format='JPEG')
ob = lo; me = lo_me
print('FACES', len(me.polygons), 'VERTS', len(me.vertices))
import json
co = np.array([vv.co[:] for vv in hi.data.vertices])
zmin = co[:, 2].min(); band = co[:, 2] < zmin + 0.06
bottom = c[: len(co)][band] if len(c) == len(co) else None
# colours of the bottom band (sRGB), from the high-resolution source
hv = np.zeros((len(hi.data.vertices), 4), np.float32); hi.data.color_attributes['Col'].data.foreach_get('color', hv.ravel())
lin_b = hv[band, :3].mean(0)
srgb_b = np.where(lin_b <= 0.0031308, lin_b * 12.92, 1.055 * lin_b ** (1 / 2.4) - 0.055)
lco = np.array([vv.co[:] for vv in lo.data.vertices])
json.dump({'faces': len(me.polygons), 'min': lco.min(0).tolist(), 'max': lco.max(0).tolist(),
           'bottomColor': srgb_b.tolist(), 'bottomWidth': float(np.ptp(co[band, 0])), 'bottomDepth': float(np.ptp(co[band, 1]))},
          open(out_glb.replace('.glb', '.json'), 'w'), indent=1)
# Preview: three-quarter and front views
sc = bpy.context.scene
sc.cycles.samples = 32
sc.render.resolution_x, sc.render.resolution_y = 900, 600
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.5
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.6, 0.62, 0.66, 1)
for loc, e in [((2, -3, 3), 250), ((-3, -2, 1), 80)]:
    ld = bpy.data.lights.new('l', 'AREA'); ld.energy = e; ld.size = 3
    lo = bpy.data.objects.new('l', ld); lo.location = loc; sc.collection.objects.link(lo)
    lo.rotation_euler = (0, 0, 0)
    cons = lo.constraints.new('TRACK_TO'); cons.target = ob
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
tgt = bpy.data.objects.new('t', None); sc.collection.objects.link(tgt)
cons = cam.constraints.new('TRACK_TO'); cons.target = tgt
for i, ang in enumerate([0, 35, 90]):
    r = 2.3; a = math.radians(ang)
    cam.location = (r * math.sin(a), -r * math.cos(a), 0.1)
    sc.render.filepath = preview.replace('.png', f'-{ang}.png')
    bpy.ops.render.render(write_still=True)
