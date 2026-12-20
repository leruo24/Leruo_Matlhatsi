"""
Rig the pug and the golden retriever (CGTrader, no skeleton of their own) so the page can walk them.
    node tools/decompress_props.mjs /tmp/props_dec pug_hi retriever_hi
    python blender/rig_dogs.py /tmp/props_dec /tmp/dogs_rigged
writes <out>/pug_rig.glb and <out>/retriever_rig.glb (then glTF-Transform, see blender/README.md).

The skeleton is fitted to each mesh by measuring it: the four paws (the low vertices, one cluster per
corner), the belly and the back between the legs, the head (the front of the body) and the tail (the
back). Bones, all named the same for both dogs so js/dog3d.js can pose either:
    hips -> spine -> chest -> neck -> head,  hips -> tail -> tail_tip,
    hips -> thigh.L/R -> shin.L/R,  chest -> arm.L/R -> forearm.L/R
Weights come from Blender's automatic (bone heat) weighting. Models face -Y in Blender (+Z in glTF).
"""
import os, sys
import bpy
from mathutils import Vector

SRC, OUT = sys.argv[-2], sys.argv[-1]
os.makedirs(OUT, exist_ok=True)


def fit(pts):
    lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
    H = hi.z - lo.z; L = hi.y - lo.y
    low = [p for p in pts if p.z < lo.z + 0.12 * H]
    ymid = sum(p.y for p in low) / len(low)
    paws = {}
    for side, sx in (('L', 1), ('R', -1)):
        for end, front in (('front', True), ('back', False)):
            c = [p for p in low if (p.x * sx > 0) and ((p.y < ymid) == front)]
            paws[(end, side)] = Vector((sum(p.x for p in c) / len(c), sum(p.y for p in c) / len(c), lo.z))
    fy = (paws[('front', 'L')].y + paws[('front', 'R')].y) / 2
    by = (paws[('back', 'L')].y + paws[('back', 'R')].y) / 2
    W = hi.x - lo.x
    band = [p for p in pts if fy < p.y < by and abs(p.x) < 0.2 * W]
    belly = min(p.z for p in band if p.z > lo.z + 0.15 * H) if band else lo.z + 0.4 * H
    back = max(p.z for p in band) if band else lo.z + 0.75 * H
    body = (belly + back) / 2
    nose = min(pts, key=lambda p: p.y)
    head_pts = [p for p in pts if p.y < nose.y + 0.22 * (fy - nose.y) + 0.02 and p.z > body]
    headz = sum(p.z for p in head_pts) / len(head_pts) if head_pts else nose.z
    # the tail: the highest part behind the hips (a retriever's plume, a pug's curl on its back), not the hocks,
    # which on a pug reach further back than the tail does
    tail_pts = [p for p in pts if p.y > by and p.z > back - 0.12 * H]
    tip = max(tail_pts, key=lambda p: p.y + (p.z - back)) if tail_pts else Vector((0, hi.y, back))
    return dict(lo=lo, hi=hi, H=H, L=L, paws=paws, fy=fy, by=by, belly=belly, back=back, body=body, nose=nose, headz=headz, tip=tip)


def build(name, path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path); bpy.context.view_layer.update()
    mesh = [o for o in bpy.data.objects if o.type == 'MESH'][0]
    # bake the import scale into the mesh so the skeleton and the skin share one space
    for o in list(bpy.data.objects):
        if o is not mesh and o.type != 'MESH': pass
    mw = mesh.matrix_world.copy(); mesh.parent = None; mesh.matrix_world = mw
    bpy.ops.object.select_all(action='DESELECT'); mesh.select_set(True); bpy.context.view_layer.objects.active = mesh
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for o in list(bpy.data.objects):
        if o is not mesh: bpy.data.objects.remove(o, do_unlink=True)
    f = fit([v.co.copy() for v in mesh.data.vertices])
    H, belly, back, body = f['H'], f['belly'], f['back'], f['body']
    hipz = belly + 0.45 * (back - belly)
    hips_head = Vector((0, f['by'], hipz)); chest_tail = Vector((0, f['fy'], body + 0.1 * (back - belly)))
    mid = (hips_head + chest_tail) / 2
    neck_end = Vector((0, f['fy'] - 0.45 * (f['fy'] - f['nose'].y), f['headz']))
    tail_root = Vector((0, f['by'] + 0.25 * (f['tip'].y - f['by']), back - 0.1 * (back - belly)))

    arm = bpy.data.armatures.new(name + ' rig'); rig = bpy.data.objects.new(name + ' rig', arm)
    bpy.context.scene.collection.objects.link(rig); bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT'); eb = arm.edit_bones

    def bone(n, h, t, parent=None, connect=False):
        b = eb.new(n); b.head = h; b.tail = t
        if parent: b.parent = eb[parent]; b.use_connect = connect
        return b
    bone('hips', hips_head, mid)
    bone('spine', mid, mid + (chest_tail - mid) * 0.5, 'hips', True)
    bone('chest', mid + (chest_tail - mid) * 0.5, chest_tail, 'spine', True)
    bone('neck', chest_tail, chest_tail + (neck_end - chest_tail) * 0.6, 'chest', True)
    bone('head', chest_tail + (neck_end - chest_tail) * 0.6, f['nose'], 'neck', True)
    bone('tail', tail_root, tail_root + (f['tip'] - tail_root) * 0.5, 'hips')
    bone('tail_tip', tail_root + (f['tip'] - tail_root) * 0.5, f['tip'], 'tail', True)
    for side in ('L', 'R'):
        for end, top_parent, b1, b2 in (('back', 'hips', 'thigh', 'shin'), ('front', 'chest', 'arm', 'forearm')):
            paw = f['paws'][(end, side)]
            top = Vector((paw.x * 0.85, paw.y + (0.03 if end == 'back' else -0.01) * H, hipz if end == 'back' else body))
            knee = (top + paw) / 2 + Vector((0, (0.06 if end == 'back' else -0.03) * H, 0))
            bone(f'{b1}.{side}', top, knee, top_parent)
            bone(f'{b2}.{side}', knee, paw + Vector((0, 0, 0.02 * H)), f'{b1}.{side}', True)
    bpy.ops.object.mode_set(mode='OBJECT')

    # Bone heat needs a closed surface, and the downloads are open, many-piece meshes (it fails on them outright).
    # So weight a watertight voxel copy, then carry the weights over to the real mesh by nearest surface.
    proxy = mesh.copy(); proxy.data = mesh.data.copy(); proxy.name = name + ' proxy'
    bpy.context.scene.collection.objects.link(proxy)
    rm = proxy.modifiers.new('remesh', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = H / 70
    bpy.ops.object.select_all(action='DESELECT'); proxy.select_set(True); bpy.context.view_layer.objects.active = proxy
    bpy.ops.object.modifier_apply(modifier=rm.name)
    bpy.ops.object.select_all(action='DESELECT'); proxy.select_set(True); rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    for b in arm.bones:
        if b.name not in mesh.vertex_groups: mesh.vertex_groups.new(name=b.name)
    dt = mesh.modifiers.new('weights', 'DATA_TRANSFER'); dt.object = proxy
    dt.use_vert_data = True; dt.data_types_verts = {'VGROUP_WEIGHTS'}; dt.vert_mapping = 'POLYINTERP_NEAREST'
    dt.layers_vgroup_select_src = 'ALL'; dt.layers_vgroup_select_dst = 'NAME'
    bpy.ops.object.select_all(action='DESELECT'); mesh.select_set(True); bpy.context.view_layer.objects.active = mesh
    bpy.ops.object.modifier_apply(modifier=dt.name)
    bpy.data.objects.remove(proxy, do_unlink=True)
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
    bpy.ops.object.select_all(action='DESELECT'); mesh.select_set(True); rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type='ARMATURE')
    groups = {g.index: g.name for g in mesh.vertex_groups}
    weighted = sum(1 for v in mesh.data.vertices if any(g.weight > 0.01 for g in v.groups))
    print(f'RIG {name}: {len(arm.bones)} bones, {weighted}/{len(mesh.data.vertices)} vertices weighted, groups {len(groups)}')
    out = os.path.join(OUT, f'{name}_rig.glb')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_skins=True, export_animations=False, export_yup=True)
    print('WROTE', out)
    return rig, mesh, f


if __name__ == '__main__':
    for name, fn in (('pug', 'pug_hi.glb'), ('retriever', 'retriever_hi.glb')):
        build(name, os.path.join(SRC, fn))
