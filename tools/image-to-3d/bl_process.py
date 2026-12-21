"""Blender (headless) step: npz -> decimated, vertex-coloured bust GLB + preview render.

blender -b --python bl_process.py -- <in.npz> <out.glb> <preview.png> [target_faces]
"""
import sys, math, os
import numpy as np
import bpy, bmesh

argv = sys.argv[sys.argv.index('--') + 1:]
src, out_glb, preview = argv[:3]
target = int(argv[3]) if len(argv) > 3 else 24000

bpy.ops.wm.read_factory_settings(use_empty=True)
d = np.load(src)
v, f, c = d['vertices'].astype(np.float64), d['faces'].astype(np.int64), d['colors'].astype(np.float32)
PHOTO = os.environ.get('PHOTO'); HAS_PHOTO = bool(PHOTO) and 'photo_px' in d.files
if HAS_PHOTO:
    # TRELLIS crop box in the 1024 px resized portrait; normalised coords are resolution-free
    bx0, by0, bx1, by1 = [float(x) for x in os.environ['BOX'].split(',')]
    px = d['photo_px'].astype(np.float64)
    pu = (bx0 + px[:, 0] * (bx1 - bx0) / 518.0) / 1024.0
    pv = 1.0 - (by0 + px[:, 1] * (by1 - by0) / 518.0) / 1024.0
    pw = d['photo_w'].astype(np.float32)
    mpx = d['mirror_px'].astype(np.float64); mwt = d['mirror_w'].astype(np.float32)
    pg = d['photo_g'].astype(np.float32) ** 2.2; mg = d['mirror_g'].astype(np.float32) ** 2.2   # sRGB gain -> linear
    mu = (bx0 + mpx[:, 0] * (bx1 - bx0) / 518.0) / 1024.0
    mv = 1.0 - (by0 + mpx[:, 1] * (by1 - by0) / 518.0) / 1024.0
    c = d['gauss_adj'].astype(np.float32)
    yaw = float(d['projection'][4])
    # Turn the bust so the portrait camera becomes its front (up to 30 degrees): the face
    # then looks forward as in the portrait, the shoulders keep some of the pose.
    turn = max(-math.radians(30), min(math.radians(30), yaw))
    ct, st = math.cos(turn), math.sin(turn)
    v = np.stack([ct * v[:, 0] - st * v[:, 1], st * v[:, 0] + ct * v[:, 1], v[:, 2]], 1)
    yaw -= turn
HAS_HAIR = HAS_PHOTO and 'hair_uv' in d.files and bool(os.environ.get('HAIR_TEX'))
HAS_FACE = HAS_PHOTO and 'face_v' in d.files and bool(os.environ.get('FACE_TEX'))
FACE_PX = 640   # the face mesh's own square of the atlas, bottom left
# HEAD=<head.npz from head_fit.py>: a fitted anatomical head replaces the generator's head and the face graft
HAS_HEAD = HAS_PHOTO and bool(os.environ.get('HEAD'))
if HAS_HEAD:
    HAS_FACE = False
    hd = np.load(os.environ['HEAD'])
    fv_ = hd['v'].astype(np.float64); ff_ = hd['f'].astype(np.int64); huv_ = hd['uv'].astype(np.float32); hn_ = hd['n'].astype(np.float64)
    rot_ = lambda a_: np.stack([ct * a_[:, 0] - st * a_[:, 1], st * a_[:, 0] + ct * a_[:, 1], a_[:, 2]], 1)
    fv_ = rot_(fv_); hn_ = rot_(hn_)
    HRW, HRH, _, _ = [int(x) for x in hd['rect']]
    target -= len(ff_)
    HAS_SHEET = 'hair_v' in hd.files and len(hd['hair_f']) > 0          # long hair: a sculpted sheet (hair_mass.py)
    if HAS_SHEET:
        sv_ = rot_(hd['hair_v'].astype(np.float64)); sf_ = hd['hair_f'].astype(np.int64); suv_ = hd['hair_uv'].astype(np.float32); sn_ = rot_(hd['hair_n'].astype(np.float64))
        target -= len(sf_)
if HAS_FACE:
    fv_ = d['face_v'].astype(np.float64); ff_ = d['face_f'].astype(np.int64); fuv_ = d['face_uv'].astype(np.float64)
    fv_ = np.stack([ct * fv_[:, 0] - st * fv_[:, 1], st * fv_[:, 0] + ct * fv_[:, 1], fv_[:, 2]], 1)
    target -= len(ff_)

me = bpy.data.meshes.new('Bust')
me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel())
me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel())
me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, 3)); me.polygons.foreach_set('loop_total', np.full(len(f), 3))
me.update(); me.validate()
attr = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(np.float32)
rgba = np.concatenate([lin, np.ones((len(c), 1), np.float32)], 1)
attr.data.foreach_set('color', rgba.ravel())
if HAS_PHOTO:
    a_uv = me.attributes.new('PUV', 'FLOAT2', 'POINT'); a_uv.data.foreach_set('vector', np.stack([pu, pv], 1).astype(np.float32).ravel())
    a_w = me.attributes.new('PW', 'FLOAT', 'POINT'); a_w.data.foreach_set('value', pw)
    a_m = me.attributes.new('MUV', 'FLOAT2', 'POINT'); a_m.data.foreach_set('vector', np.stack([mu, mv], 1).astype(np.float32).ravel())
    a_mw = me.attributes.new('MW', 'FLOAT', 'POINT'); a_mw.data.foreach_set('value', mwt)
    me.attributes.new('PG', 'FLOAT', 'POINT').data.foreach_set('value', pg)
    me.attributes.new('MG', 'FLOAT', 'POINT').data.foreach_set('value', mg)
    if 'cheek_support' in d.files:
        me.attributes.new('Cheek', 'FLOAT', 'POINT').data.foreach_set('value', d['cheek_support'])
    if HAS_HAIR:
        me.attributes.new('HUV', 'FLOAT2', 'POINT').data.foreach_set('vector', d['hair_uv'].astype(np.float32).ravel())
        me.attributes.new('HW', 'FLOAT', 'POINT').data.foreach_set('value', d['hair_w'].astype(np.float32))
        me.attributes.new('HG', 'FLOAT', 'POINT').data.foreach_set('value', d['hair_g'].astype(np.float32) ** 2.2)
    if HAS_HEAD:
        me.attributes.new('Keep', 'FLOAT', 'POINT').data.foreach_set('value', hd['keep'].astype(np.float32))
    me.attributes.new('FIN', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', d['colors'].astype(np.float32).ravel())
ob = bpy.data.objects.new('Bust', me); bpy.context.scene.collection.objects.link(ob)
bpy.context.view_layer.objects.active = ob; ob.select_set(True)

# TRELLIS is Z-up; glTF export converts Blender Z-up to Y-up.
# Keep the largest connected piece only (drops floaters).
bm = bmesh.new(); bm.from_mesh(me)
if HAS_HEAD:
    kp_ = bm.verts.layers.float['Keep']
    bmesh.ops.delete(bm, geom=[x for x in bm.verts if x[kp_] < 0.5], context='VERTS')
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
# with a fitted head the rest falls into pieces (clothes, hair): keep every sizeable one
_drop = [x for isl in islands[1:] for x in isl if not HAS_HEAD or len(isl) < 0.03 * len(islands[0])]
if _drop: bmesh.ops.delete(bm, geom=_drop, context='VERTS')
if HAS_HAIR:
    # Soften the generator's lumpy hair: smooth what the portrait does not texture, above the shoulders.
    lay_w = bm.verts.layers.float['PW']; lay_m = bm.verts.layers.float['MW']
    zs_ = [x.co.z for x in bm.verts]; zc = min(zs_) + 0.55 * (max(zs_) - min(zs_))
    hw = bm.verts.layers.float['HW']
    cheek = bm.verts.layers.float.get('Cheek')
    hair = [x for x in bm.verts if x.co.z > zc and x[lay_w] < 0.15 and x[lay_m] < 0.15
            and x[hw] > 0.75 and (cheek is None or x[cheek] == 0)]
    for _ in range(int(os.environ.get('HAIR_SMOOTH', '10'))):
        bmesh.ops.smooth_vert(bm, verts=hair, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm.to_mesh(me); bm.free()

hi = ob
hi.name = 'Hi'
mat_hi = bpy.data.materials.new('HiMat'); mat_hi.use_nodes = True
nh = mat_hi.node_tree; bh = nh.nodes['Principled BSDF']
vc = nh.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
if HAS_PHOTO:
    nv = len(me.vertices)
    puv = np.zeros(nv * 2, np.float32); me.attributes['PUV'].data.foreach_get('vector', puv); puv = puv.reshape(-1, 2)
    li = np.zeros(len(me.loops), np.int64); me.loops.foreach_get('vertex_index', li)
    uvl = me.uv_layers.new(name='Photo'); uvl.data.foreach_set('uv', puv[li].ravel())
    ti = nh.nodes.new('ShaderNodeTexImage'); ti.image = bpy.data.images.load(PHOTO); ti.extension = 'EXTEND'; ti.interpolation = 'Cubic'
    um = nh.nodes.new('ShaderNodeUVMap'); um.uv_map = 'Photo'; nh.links.new(um.outputs['UV'], ti.inputs['Vector'])
    at = nh.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'PW'
    mx = nh.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'
    nh.links.new(at.outputs['Fac'], mx.inputs['Factor'])
    muv = np.zeros(nv * 2, np.float32); me.attributes['MUV'].data.foreach_get('vector', muv); muv = muv.reshape(-1, 2)
    uvm = me.uv_layers.new(name='Mirror'); uvm.data.foreach_set('uv', muv[li].ravel())
    tm = nh.nodes.new('ShaderNodeTexImage'); tm.image = bpy.data.images.load(os.environ['MPHOTO']) if os.environ.get('MPHOTO') else ti.image; tm.extension = 'EXTEND'; tm.interpolation = 'Cubic'
    umm = nh.nodes.new('ShaderNodeUVMap'); umm.uv_map = 'Mirror'; nh.links.new(umm.outputs['UV'], tm.inputs['Vector'])
    atm = nh.nodes.new('ShaderNodeAttribute'); atm.attribute_name = 'MW'
    mxm = nh.nodes.new('ShaderNodeMix'); mxm.data_type = 'RGBA'
    nh.links.new(atm.outputs['Fac'], mxm.inputs['Factor'])
    def gained(tex, name):   # photo colour x per-vertex lighting gain
        ga = nh.nodes.new('ShaderNodeAttribute'); ga.attribute_name = name
        vm = nh.nodes.new('ShaderNodeVectorMath'); vm.operation = 'SCALE'
        nh.links.new(tex.outputs['Color'], vm.inputs[0]); nh.links.new(ga.outputs['Fac'], vm.inputs['Scale'])
        return vm.outputs['Vector']
    nh.links.new(vc.outputs['Color'], mxm.inputs[6]); nh.links.new(gained(tm, 'MG'), mxm.inputs[7])
    under = mxm.outputs[2]
    if HAS_HAIR:
        huv = np.zeros(nv * 2, np.float32); me.attributes['HUV'].data.foreach_get('vector', huv); huv = huv.reshape(-1, 2)
        uvh = me.uv_layers.new(name='Hair'); uvh.data.foreach_set('uv', huv[li].ravel())
        th = nh.nodes.new('ShaderNodeTexImage'); th.image = bpy.data.images.load(os.environ['HAIR_TEX']); th.extension = 'REPEAT'; th.interpolation = 'Cubic'
        umh = nh.nodes.new('ShaderNodeUVMap'); umh.uv_map = 'Hair'; nh.links.new(umh.outputs['UV'], th.inputs['Vector'])
        ath = nh.nodes.new('ShaderNodeAttribute'); ath.attribute_name = 'HW'
        mxh = nh.nodes.new('ShaderNodeMix'); mxh.data_type = 'RGBA'
        nh.links.new(ath.outputs['Fac'], mxh.inputs['Factor'])
        nh.links.new(under, mxh.inputs[6]); nh.links.new(gained(th, 'HG'), mxh.inputs[7]); under = mxh.outputs[2]
    nh.links.new(under, mx.inputs[6]); nh.links.new(gained(ti, 'PG'), mx.inputs[7])
    nh.links.new(mx.outputs[2], bh.inputs['Base Color'])
else:
    nh.links.new(vc.outputs['Color'], bh.inputs['Base Color'])
me.materials.append(mat_hi)

lo_me = me.copy(); lo_me.materials.clear()
while lo_me.uv_layers: lo_me.uv_layers.remove(lo_me.uv_layers[0])
for nm in ('PUV', 'PW', 'MUV', 'MW', 'PG', 'MG', 'FIN', 'HUV', 'HW', 'HG', 'Cheek', 'Keep'):
    if nm in lo_me.attributes: lo_me.attributes.remove(lo_me.attributes[nm])
lo = bpy.data.objects.new('Bust', lo_me); bpy.context.scene.collection.objects.link(lo)
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = lo; lo.select_set(True)
dec = lo.modifiers.new('dec', 'DECIMATE'); dec.ratio = min(1.0, target / max(1, len(lo_me.polygons)))
bpy.ops.object.modifier_apply(modifier='dec')
for a_ in list(lo_me.color_attributes): lo_me.color_attributes.remove(a_)
if HAS_FACE:
    # Decimation leaves the bust coarse enough to poke through the face mesh here and there:
    # push what ends up in front of the mask (inside its outline) back under it.
    from mathutils.bvhtree import BVHTree as _B2
    from mathutils import Vector as _V2
    ta_ = fuv_[ff_]; ua_ = np.abs(np.cross(ta_[:, 1] - ta_[:, 0], ta_[:, 2] - ta_[:, 0]))
    mk_ = ff_[ua_ > 1e-12]                                  # the mask itself, without its skirt
    mb_ = _B2.FromPolygons(fv_.tolist(), mk_.tolist())
    hd_ = float(np.ptp(fv_[:, 2])); eps2 = 0.012 * hd_; npush = 0
    for vv in lo_me.vertices:
        loc, nr, _, dist = mb_.find_nearest(vv.co, 0.12 * hd_)
        if loc is None: continue
        rel_ = vv.co - loc; h_ = rel_.dot(nr)
        if (rel_ - h_ * nr).length > 0.01 * hd_ or h_ < -eps2: continue   # off the mask's edge, or already under it
        vv.co = vv.co - (h_ + eps2) * nr; npush += 1
    print('FACE pushed under the mask', npush, 'vertices')
bpy.ops.object.shade_smooth()
# decimation can flip a few faces in tight creases (mouth corners); make them consistent
bm_ = bmesh.new(); bm_.from_mesh(lo_me)
flipped_before = sum(1 for fc in bm_.faces if fc.normal.dot(fc.calc_center_median()) < 0)
bmesh.ops.recalc_face_normals(bm_, faces=bm_.faces)
# The source has inner shells, so "consistent" is not always "outward". A face that can be seen
# from outside (nothing between it and a far viewer) while its normal points away is flipped:
# turn it, or it bakes from the wrong side and shades dark.
from mathutils.bvhtree import BVHTree as _BVH
from mathutils import Vector as _V
def occluders(bm__):
    # what blocks a view of the bust: the bust itself and, in front of it, the face mesh
    vs_ = [x.co[:] for x in bm__.verts]; ps_ = [[x.index for x in fc.verts] for fc in bm__.faces]
    if HAS_FACE or HAS_HEAD:
        n0_ = len(vs_); vs_ += fv_.tolist(); ps_ += (ff_ + n0_).tolist()
    if HAS_HEAD and HAS_SHEET:
        n0_ = len(vs_); vs_ += sv_.tolist(); ps_ += (sf_ + n0_).tolist()
    return _BVH.FromPolygons(vs_, ps_)
bvh_ = occluders(bm_)
dirs_ = [_V((math.sin(a_), -math.cos(a_), e_)).normalized() for a_ in np.radians(np.arange(0, 360, 30)) for e_ in (0.0, 0.5)] + [_V((0, 0, 1))]
nflip = 0
for fc in bm_.faces:
    cc = fc.calc_center_median(); vote = 0
    for dv in dirs_:
        nd = fc.normal.dot(dv)
        if abs(nd) > 0.3 and bvh_.ray_cast(cc + dv * 1e-3, dv)[0] is None:
            vote += 1 if nd > 0 else -1
    if vote < 0: fc.normal_flip(); nflip += 1
bm_.to_mesh(lo_me); bm_.free()
print('RECALC normals; inward-ish faces before', flipped_before, '; flipped to face out', nflip)
# Shade with the normals of a smoothed copy: the low-poly silhouette stays, the facets go.
bm_ = bmesh.new(); bm_.from_mesh(lo_me)
for _ in range(int(os.environ.get('NORMAL_SMOOTH', '6'))):
    bmesh.ops.smooth_vert(bm_, verts=bm_.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm_.normal_update()
sn = np.array([vv.normal[:] for vv in bm_.verts], np.float32); bm_.free()
on = np.zeros(len(lo_me.vertices) * 3, np.float32); lo_me.vertices.foreach_get('normal', on); on = on.reshape(-1, 3)
cn = 0.3 * on + 0.7 * sn; cn /= np.linalg.norm(cn, axis=1, keepdims=True) + 1e-9
lo_me.normals_split_custom_set_from_vertices(cn.tolist())
TEX = int(argv[4]) if len(argv) > 4 else 1024
if HAS_PHOTO:
    # Atlas 2W x W: left square = the face, laid out flat as seen from the direction that hides
    # the least of it (usually straight on to the face, not the portrait camera, so the nose
    # does not push an eye corner out of the island); right square = the rest.
    lo_me.uv_layers.new(name='UVMap')
    bm = bmesh.new(); bm.from_mesh(lo_me); bm.faces.ensure_lookup_table()
    zs = [vv.co.z for vv in bm.verts]; zt = min(zs) + (0.08 if HAS_HEAD else 0.45) * (max(zs) - min(zs))
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    bvh = occluders(bm)
    cents = [(fc, fc.calc_center_median()) for fc in bm.faces]
    photo_dir = Vector((-math.sin(yaw), -math.cos(yaw), 0.0))
    def layout(ang, full):
        ca, sa = math.cos(ang), math.sin(ang)
        cam_dir = Vector((-sa, -ca, 0.0))   # towards the viewer, in mesh space
        okf, area = [], 0.0
        for fc, cc in cents:
            if cc.z <= zt or fc.normal.dot(cam_dir) <= 0.25: continue
            if not full and fc.normal.dot(photo_dir) <= 0.25: continue   # score what the portrait shows
            probes = [cc] + ([cc + 0.9 * (l.vert.co - cc) for l in fc.loops] if full else [])
            # any part hidden from this direction means its planar UVs would overlap another face's
            if all(bvh.ray_cast(pp + cam_dir * 1e-3, cam_dir)[0] is None for pp in probes):
                okf.append(fc); area += fc.calc_area() * fc.normal.dot(cam_dir)
        return area, okf
    best_a = max((layout(yaw + math.radians(o), False)[0], yaw + math.radians(o)) for o in range(-32, 33, 8))[1]
    _, front = layout(best_a, True)
    print('LAYOUT direction', round(math.degrees(best_a - yaw)), 'deg off the camera; front faces', len(front))
    cy_, sy_ = math.cos(best_a), math.sin(best_a)
    def rot(co): return (cy_ * co.x - sy_ * co.y, sy_ * co.x + cy_ * co.y, co.z)
    fs = set(front)
    for fc in bm.faces: fc.select = fc not in fs
    pts = np.array([[rot(l.vert.co)[0], rot(l.vert.co)[2]] for fc in front for l in fc.loops])
    lo_, hi_ = pts.min(0), pts.max(0); span = (hi_ - lo_).max() * 1.04; mid = (lo_ + hi_) / 2
    uvly = bm.loops.layers.uv.active
    for fc in front:
        for l in fc.loops:
            r = rot(l.vert.co)
            if HAS_HEAD:   # the front of the clothes: its own rectangle under the head island
                fx0, fy0, fx1, fy1 = [float(q_) for q_ in hd['front_rect']]          # image pixels, y down
                sw_, sh_ = fx1 - fx0 - 16, fy1 - fy0 - 16
                kk = min(sw_ / (hi_[0] - lo_[0]), sh_ / (hi_[1] - lo_[1]))
                l[uvly].uv = ((fx0 + 8 + sw_ / 2 + (r[0] - mid[0]) * kk) / (2 * TEX), (TEX - (fy0 + fy1) / 2 + (r[2] - mid[1]) * kk) / TEX)
            elif HAS_FACE:   # the rest of the head's front shares the left square with the face mesh
                kk = min((TEX - FACE_PX - 24) / (hi_[0] - lo_[0]), (TEX - 16) / (hi_[1] - lo_[1]))
                l[uvly].uv = ((FACE_PX + 12 + (TEX - FACE_PX - 24) / 2 + (r[0] - mid[0]) * kk) / (2 * TEX), (TEX / 2 + (r[2] - mid[1]) * kk) / TEX)
            else:
                l[uvly].uv = (0.5 * (0.5 + (r[0] - mid[0]) / span), 0.5 + (r[2] - mid[1]) / span)
    bm.to_mesh(lo_me); bm.free()
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004)
    bpy.ops.object.mode_set(mode='OBJECT')
    uvd = lo_me.uv_layers['UVMap'].data
    for poly in lo_me.polygons:
        if poly.select:
            for k in poly.loop_indices:
                uu, vv_ = uvd[k].uv
                if HAS_HEAD:
                    rx0, ry0, rx1, ry1 = [float(q_) for q_ in hd['rest_rect']]            # image pixels, y down
                    uvd[k].uv = ((rx0 + 6 + uu * (rx1 - rx0 - 12)) / (2 * TEX), (TEX - ry1 + 6 + vv_ * (ry1 - ry0 - 12)) / TEX)
                else:
                    uvd[k].uv = (0.5 + 0.5 * uu, vv_)
    img = bpy.data.images.new('BustTex', TEX * 2, TEX)
    img.generated_color = (1, 0, 1, 1)   # sentinel: texels the bake never reaches
else:
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004)
    bpy.ops.object.mode_set(mode='OBJECT')
    img = bpy.data.images.new('BustTex', TEX, TEX)
mat = bpy.data.materials.new('BustMat'); mat.use_nodes = True
nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = img
nt.links.new(tn.outputs['Color'], bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value = 0.62
nt.nodes.active = tn
lo_me.materials.append(mat)

if HAS_FACE:
    fm = bpy.data.meshes.new('Face')
    fm.vertices.add(len(fv_)); fm.vertices.foreach_set('co', fv_.ravel())
    fm.loops.add(ff_.size); fm.loops.foreach_set('vertex_index', ff_.ravel())
    fm.polygons.add(len(ff_)); fm.polygons.foreach_set('loop_start', np.arange(0, ff_.size, 3)); fm.polygons.foreach_set('loop_total', np.full(len(ff_), 3))
    fm.update(); fm.validate()
    fl_ = fm.uv_layers.new(name='UVMap')
    fuva = np.stack([fuv_[:, 0] * FACE_PX / (2 * TEX), fuv_[:, 1] * FACE_PX / TEX], 1).astype(np.float32)
    fl_.data.foreach_set('uv', fuva[ff_.ravel()].ravel())
    fm.polygons.foreach_set('use_smooth', np.ones(len(ff_), bool))
    fm.materials.append(mat)
    fo = bpy.data.objects.new('Face', fm); bpy.context.scene.collection.objects.link(fo)
    fnr = np.zeros(len(fv_) * 3, np.float32); fm.vertices.foreach_get('normal', fnr)
    fnr = fnr.reshape(-1, 3)
    if 'face_skirt_of' in d.files:
        so_ = d['face_skirt_of'].astype(np.int64); fnr[len(fnr) - len(so_):] = fnr[so_]
    if 'face_ring' in d.files:
        # towards its rim the mask is shaded with the bust's own normals, so light does not step at the edge
        from mathutils.kdtree import KDTree as _KD
        kdl = _KD(len(lo_me.vertices))
        for i_, vv in enumerate(lo_me.vertices): kdl.insert(vv.co, i_)
        kdl.balance()
        frw_ = d['face_ring'].astype(np.float32)[:, None]
        bn_ = np.array([cn[kdl.find(co_)[1]] for co_ in fv_.tolist()], np.float32)
        frw_ = frw_ * np.clip(((bn_ * fnr).sum(1, keepdims=True) - 0.3) / 0.4, 0, 1)   # never a normal that faces away from the mask
        fnr = fnr * (1 - frw_) + bn_ * frw_; fnr /= np.linalg.norm(fnr, axis=1, keepdims=True) + 1e-9
        if 'face_skirt_of' in d.files: fnr[len(fnr) - len(so_):] = fnr[so_]
    fm.normals_split_custom_set_from_vertices(fnr.tolist())
    bpy.ops.object.select_all(action='DESELECT'); fo.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
    bpy.ops.object.join()
    lo_me = lo.data
    print('FACE mesh joined', len(ff_), 'triangles')
def join_head(fv_, ff_, huv_, hn_):
    global lo_me
    fm = bpy.data.meshes.new('Head')
    fm.vertices.add(len(fv_)); fm.vertices.foreach_set('co', fv_.ravel())
    fm.loops.add(ff_.size); fm.loops.foreach_set('vertex_index', ff_.ravel())
    fm.polygons.add(len(ff_)); fm.polygons.foreach_set('loop_start', np.arange(0, ff_.size, 3)); fm.polygons.foreach_set('loop_total', np.full(len(ff_), 3))
    fm.update(); fm.validate()
    fm.uv_layers.new(name='UVMap').data.foreach_set('uv', huv_.reshape(-1, 2).ravel())
    fm.polygons.foreach_set('use_smooth', np.ones(len(ff_), bool))
    fm.materials.append(mat)
    fo = bpy.data.objects.new('Head', fm); bpy.context.scene.collection.objects.link(fo)
    fm.normals_split_custom_set_from_vertices(hn_.tolist())
    bpy.ops.object.select_all(action='DESELECT'); fo.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
    bpy.ops.object.join()
    lo_me = lo.data
    print('HEAD joined', len(ff_), 'triangles')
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
sc.render.bake.cage_extrusion = float(os.environ.get("CAGE", "0.012"))
sc.render.bake.max_ray_distance = float(os.environ.get("RAYD", "0.03"))
sc.render.bake.use_pass_direct = False; sc.render.bake.use_pass_indirect = False; sc.render.bake.use_pass_color = True
sc.render.bake.margin = 8
sc.render.bake.use_clear = False
bpy.ops.object.bake(type='DIFFUSE')
# Texels whose bake ray missed the source keep the sentinel: grow the neighbouring colours into them.
pxa = np.array(img.pixels[:], np.float32).reshape(img.size[1], img.size[0], 4)
miss = (pxa[..., 0] > 0.9) & (pxa[..., 1] < 0.1) & (pxa[..., 2] > 0.9)
for _ in range(2):   # and the rim next to it, which the bake's filter blended with the sentinel
    miss = miss | np.roll(miss, 1, 0) | np.roll(miss, -1, 0) | np.roll(miss, 1, 1) | np.roll(miss, -1, 1)
print('BAKE missed texels', int(miss.sum()))
for _ in range(48):
    if not miss.any(): break
    acc = np.zeros_like(pxa[..., :3]); cnt = np.zeros(miss.shape, np.float32)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        ok_n = np.roll(~miss, (dy, dx), (0, 1)); acc += np.roll(pxa[..., :3], (dy, dx), (0, 1)) * ok_n[..., None]; cnt += ok_n
    fillp = miss & (cnt > 0)
    pxa[fillp, :3] = acc[fillp] / cnt[fillp, None]; miss &= ~fillp
# whatever is left (empty atlas space): push-pull fill, so no sentinel can bleed in through mipmaps
lv = [(pxa[..., :3] * (~miss)[..., None], (~miss).astype(np.float32))]
while lv[-1][1].shape[0] > 1 and lv[-1][1].shape[1] > 1:
    c0, w0_ = lv[-1]
    c1 = c0[0::2, 0::2] + c0[1::2, 0::2] + c0[0::2, 1::2] + c0[1::2, 1::2]
    w1_ = w0_[0::2, 0::2] + w0_[1::2, 0::2] + w0_[0::2, 1::2] + w0_[1::2, 1::2]
    lv.append((c1, w1_))
up = lv[-1][0] / np.maximum(lv[-1][1], 1e-6)[..., None]
for c0, w0_ in lv[-2::-1]:
    up = np.repeat(np.repeat(up, 2, 0), 2, 1)[: c0.shape[0], : c0.shape[1]]
    has = w0_ > 0
    up = np.where(has[..., None], c0 / np.maximum(w0_, 1e-6)[..., None], up)
pxa[miss, :3] = up[miss]; pxa[..., 3] = 1
if HAS_PHOTO:
    # Repair faces whose bake ray hit an inner shell of the source (they come out near black):
    # compare each face's texel with the colour the source has at that place, repaint the outliers.
    from mathutils.kdtree import KDTree
    hm_ = hi.data; nh_ = len(hm_.vertices)
    hco = np.zeros(nh_ * 3, np.float32); hm_.vertices.foreach_get('co', hco); hco = hco.reshape(-1, 3)
    fin = np.zeros(nh_ * 3, np.float32); hm_.attributes['FIN'].data.foreach_get('vector', fin); fin = fin.reshape(-1, 3)
    kd = KDTree(nh_)
    for i_, co_ in enumerate(hco): kd.insert(co_, i_)
    kd.balance()
    exp = np.array([np.mean([fin[j] for _, j, _ in kd.find_n(vv.co, 4)], 0) for vv in lo_me.vertices])
    uvd = lo_me.uv_layers['UVMap'].data
    Hh, Ww = pxa.shape[:2]; fixed = 0
    for poly in lo_me.polygons:
        li_ = list(poly.loop_indices)
        uv_ = np.array([uvd[k].uv[:] for k in li_]) * [Ww, Hh]
        ec = exp[[lo_me.loops[k].vertex_index for k in li_]]
        cu, cv_ = uv_.mean(0)
        got = pxa[int(np.clip(cv_, 0, Hh - 1)), int(np.clip(cu, 0, Ww - 1)), :3]
        if got.max() < 0.03 and ec.mean() > 0.2:   # pure black where the source is not dark
            x0, y0 = np.floor(uv_.min(0)).astype(int) - 2; x1, y1 = np.ceil(uv_.max(0)).astype(int) + 3
            x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, Ww), min(y1, Hh)
            gy, gx = np.mgrid[y0:y1, x0:x1] + 0.5
            a_, b_, c_ = uv_
            den_ = (b_[1] - c_[1]) * (a_[0] - c_[0]) + (c_[0] - b_[0]) * (a_[1] - c_[1])
            if abs(den_) < 1e-9: continue
            w0 = ((b_[1] - c_[1]) * (gx - c_[0]) + (c_[0] - b_[0]) * (gy - c_[1])) / den_
            w1 = ((c_[1] - a_[1]) * (gx - c_[0]) + (a_[0] - c_[0]) * (gy - c_[1])) / den_
            w2 = 1 - w0 - w1
            ins = (w0 > -0.15) & (w1 > -0.15) & (w2 > -0.15)
            colr = np.clip(w0[..., None] * ec[0] + w1[..., None] * ec[1] + w2[..., None] * ec[2], 0, 1)
            pxa[y0:y1, x0:x1, :3][ins] = colr[ins]; fixed += 1
    print('BAKE repaired faces', fixed)
if HAS_FACE:
    import struct, zlib
    ft = bpy.data.images.load(os.environ['FACE_TEX']); ft.colorspace_settings.name = 'Non-Color'   # raw sRGB values, as the atlas holds
    fa = np.array(ft.pixels[:], np.float32).reshape(ft.size[1], ft.size[0], 4)
    ys_ = (np.arange(FACE_PX) + 0.5) * ft.size[1] / FACE_PX - 0.5; xs_ = (np.arange(FACE_PX) + 0.5) * ft.size[0] / FACE_PX - 0.5
    y0_ = np.clip(np.floor(ys_).astype(int), 0, ft.size[1] - 2); x0_ = np.clip(np.floor(xs_).astype(int), 0, ft.size[0] - 2)
    ay = np.clip(ys_ - y0_, 0, 1)[:, None, None]; ax = np.clip(xs_ - x0_, 0, 1)[None, :, None]
    g_ = lambda yy, xx: fa[yy][:, xx, :3]
    pxa[:FACE_PX, :FACE_PX, :3] = (g_(y0_, x0_) * (1 - ay) * (1 - ax) + g_(y0_, x0_ + 1) * (1 - ay) * ax
                                   + g_(y0_ + 1, x0_) * ay * (1 - ax) + g_(y0_ + 1, x0_ + 1) * ay * ax)
if HAS_HEAD:
    ht = bpy.data.images.load(os.environ['HEAD'].replace('.npz', '.png')); ht.alpha_mode = 'CHANNEL_PACKED'; ht.colorspace_settings.name = 'Non-Color'
    ha = np.array(ht.pixels[:], np.float32).reshape(ht.size[1], ht.size[0], 4)       # bottom row first, as the atlas
    sub_ = pxa[TEX - HRH:, :HRW, :3]; sub_[ha[:, :, 3] > 0.5] = ha[:, :, :3][ha[:, :, 3] > 0.5]
    join_head(fv_, ff_, huv_, hn_)
    if HAS_SHEET: join_head(sv_, sf_, suv_, sn_)
img.pixels.foreach_set(pxa.ravel())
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
if os.environ.get('HIPREV'):
    hi.hide_render = False; ob.hide_render = True; ob = hi
# the boardroom renderer casts no shadows; a preview that does draws a dark line wherever the face
# mesh sits a hair above the bust
for o_ in bpy.data.objects:
    if o_.type == 'MESH': o_.visible_shadow = False
for i, ang in enumerate([0, 35, 90, -90, 180]):
    r = 2.3; a = math.radians(ang)
    cam.location = (r * math.sin(a), -r * math.cos(a), 0.1)
    sc.render.filepath = preview.replace('.png', f'-{ang}.png')
    bpy.ops.render.render(write_still=True)
