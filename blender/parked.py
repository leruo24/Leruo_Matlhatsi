"""
Put the Walk/Fly vehicles (assets/world/props/) into the scene for the 360 render, exactly where
js/parked.js parks them: the J79 Land Cruiser straight out from the desk, the Hilux between it and the garage, the
F1 car and the Mustang in the garage. They aren't part of workshop.blend because farm.glb is exported from it and the page loads
the cars separately (with a full-detail close-up version).

Blender can't read the site's meshopt-compressed files, so decompress them first:
    node tools/decompress_props.mjs /tmp/props_dec landcruiser_hi hilux_hi f1_hi mustang_hi
then set PARKED=/tmp/props_dec for render.py or render_depth.py.
"""
import math, os
import bpy
from mathutils import Vector, Matrix

# Keep in step with PARKED in js/parked.js (a test checks they match). Blender x, y; heading in degrees from +x toward +y;
# front: the model's own front in Blender axes after import (glTF +Z becomes Blender -Y);
# z: the floor height when it's a slab (the garage), else the terrain under the four corners.
PARKED = [
    dict(name='landcruiser', at=(0.5, 21.5), heading=-57, front=(0, -1), half=(2.65, 0.95)),
    dict(name='hilux', at=(-6.5, 28.3), heading=-47, front=(0, -1), half=(2.75, 1.2)),
    dict(name='f1', at=(-19.443, 34.542), z=2.302, heading=-80, front=(-1, 0), half=(2.55, 0.95)),
    dict(name='mustang', at=(-16.489, 35.064), z=2.302, heading=-80, front=(0, 1), half=(2.45, 1.2)),
]


def _ground(scene, x, y):
    dg = bpy.context.evaluated_depsgraph_get()
    hit, loc, *_ = scene.ray_cast(dg, Vector((x, y, 60.0)), Vector((0, 0, -1)))
    return loc.z if hit else 0.0


def add_parked(folder):
    scene = bpy.context.scene
    # the terrain heights first, before the cars are there to be hit
    plans = []
    for p in PARKED:
        a = math.radians(p['heading']); fx, fy = math.cos(a), math.sin(a); sx, sy = -fy, fx
        x, y = p['at']; hl, hw = p['half']
        if 'z' in p:
            z, pitch, roll = p['z'], 0.0, 0.0
        else:
            h = lambda u, v: _ground(scene, x + fx * u + sx * v, y + fy * u + sy * v)
            fl, fr, rl, rr = h(hl, hw), h(hl, -hw), h(-hl, hw), h(-hl, -hw)
            z = (fl + fr + rl + rr) / 4
            pitch = math.atan2(((fl + fr) - (rl + rr)) / 2, 2 * hl)
            roll = math.atan2(((fl + rl) - (fr + rr)) / 2, 2 * hw)
        plans.append((p, a, z, pitch, roll))

    coll = bpy.data.collections.new('Parked (Walk models)'); scene.collection.children.link(coll)
    for p, a, z, pitch, roll in plans:
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(folder, p['name'] + '_hi.glb'))
        new = [o for o in bpy.data.objects if o not in before]
        for o in new:
            for c in o.users_collection: c.objects.unlink(o)
            coll.objects.link(o)
        meshes = [o for o in new if o.type == 'MESH']
        bpy.context.view_layer.update()
        pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
        lo = Vector((min(v.x for v in pts), min(v.y for v in pts), min(v.z for v in pts)))
        hi = Vector((max(v.x for v in pts), max(v.y for v in pts), max(v.z for v in pts)))
        centre = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
        # centre over the origin, its lowest point at 0; turn its front to the heading; tilt to the slope
        turn = a - math.atan2(p['front'][1], p['front'][0])
        # about the left axis a negative turn lifts the nose; about the forward axis a positive turn lifts the left side
        tilt = Matrix.Rotation(-pitch, 4, Vector((-math.sin(a), math.cos(a), 0))) @ Matrix.Rotation(roll, 4, Vector((math.cos(a), math.sin(a), 0)))
        place = Matrix.Translation((p['at'][0], p['at'][1], z)) @ tilt @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Translation(-centre)
        for o in new:
            if o.parent is None: o.matrix_world = place @ o.matrix_world
        for o in meshes:
            o.visible_shadow = True
        print(f"PARKED {p['name']}: {len(meshes)} meshes at ({p['at'][0]:.2f}, {p['at'][1]:.2f}, {z:.2f}), "
              f"heading {p['heading']}, pitch {math.degrees(pitch):.1f}, roll {math.degrees(roll):.1f}")
    bpy.context.view_layer.update()
    return coll
