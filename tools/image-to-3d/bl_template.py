"""Decimate the cut head template symmetrically, keeping its UVs. blender -b --python bl_template.py -- <cut.npz> <dec.npz> <triangles>"""
import sys, numpy as np, bpy
a = sys.argv[sys.argv.index('--') + 1:]
d = np.load(a[0]); v, f, uv = d['v'].astype(np.float64), d['f'].astype(np.int64), d['uv'].astype(np.float32)
bpy.ops.wm.read_factory_settings(use_empty=True)
me = bpy.data.meshes.new('T')
me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel())
me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel())
me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, 3)); me.polygons.foreach_set('loop_total', np.full(len(f), 3))
me.update(); me.validate()
me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.reshape(-1, 2).ravel())
ob = bpy.data.objects.new('T', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = int(a[2]) / len(f); m.use_symmetry = True; m.symmetry_axis = 'X'
bpy.ops.object.modifier_apply(modifier='d')
me = ob.data; me.calc_loop_triangles()
n = len(me.vertices); co = np.zeros(n * 3); me.vertices.foreach_get('co', co)
t = np.zeros(len(me.loop_triangles) * 3, np.int64); me.loop_triangles.foreach_get('vertices', t)
tl = np.zeros(len(me.loop_triangles) * 3, np.int64); me.loop_triangles.foreach_get('loops', tl)
u = np.zeros(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', u)
np.savez(a[1], v=co.reshape(-1, 3).astype(np.float32), f=t.reshape(-1, 3).astype(np.int32), uv=u.reshape(-1, 2)[tl].reshape(-1, 3, 2))
print('TEMPLATE', n, 'vertices', len(t) // 3, 'triangles')
