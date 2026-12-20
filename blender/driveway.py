"""
Driveway lights, so the yard, the trucks and the way to the garage read at night (December 2026).
Low bollards with a warm glass band along the gravel's edge where it meets the lawn (the yard is the gravel
from assets.py: x -32..4, y 4.4..34, less the lawn corner x > 0, y > 22), one more out on the open gravel,
a lamp post standing behind the window bar between the Hilux and the Land Cruiser as seen from the desk,
throwing a pool of light over both trucks, and two floodlights on the outside of the office's header beam,
above the glass, lighting the gravel straight out in front (out of sight from inside).
Their lights are named 'Yard light ...' and the glass 'Yard lamp glow', so timeofday.py switches them with the
garage floodlight: off by day, dim at sunrise and sunset, full at night. Walk/Fly has the same positions
(js/world3d.js DRIVEWAY, a test keeps the two in step).
"""
import math
import bpy
from props import cyl, _height  # noqa: E402
import materials as M  # noqa: E402

# (x, y) on the Blender floor plane
BOLLARDS = [(3.55, 6.5), (3.55, 11.0), (3.55, 15.5), (3.55, 20.0), (-0.45, 25.5), (-4.6, 14.0)]
POST = (-2.9, 26.5)          # bearing about 6 degrees left of the desk's line of sight: behind the window bar
BOLLARD_H, POST_H = 0.85, 3.4
FACADE = [(-2.2, 4.72, 3.25), (2.2, 4.72, 3.25)]   # on the header beam's outer face (props.ROOM front 4.5, height 3.5)


def driveway_lights():
    metal = M.plain('Driveway lamp metal', (0.06, 0.065, 0.07), rough=0.45, metal=0.8)
    glow = M.emission('Yard lamp glow', (1.0, 0.82, 0.58), 6.0)
    for i, (x, y) in enumerate(BOLLARDS):
        z = _height(x, y)
        cyl(f'Driveway bollard {i}', 0.075, BOLLARD_H - 0.12, (x, y, z + (BOLLARD_H - 0.12) / 2), metal, seg=20)
        cyl(f'Driveway bollard glass {i}', 0.07, 0.08, (x, y, z + BOLLARD_H - 0.08), glow, seg=20)
        cyl(f'Driveway bollard cap {i}', 0.09, 0.035, (x, y, z + BOLLARD_H - 0.02), metal, seg=20)
        li = bpy.data.lights.new(f'Yard light bollard {i}', 'POINT'); li.energy = 140; li.color = (1.0, 0.84, 0.62)
        li.shadow_soft_size = 0.05
        lo = bpy.data.objects.new(f'Yard light bollard {i}', li); lo.location = (x, y, z + BOLLARD_H - 0.08)
        bpy.context.scene.collection.objects.link(lo)
    x, y = POST; z = _height(x, y)
    cyl('Driveway lamp post', 0.055, POST_H, (x, y, z + POST_H / 2), metal, seg=20)
    cyl('Driveway lamp post head', 0.22, 0.14, (x, y, z + POST_H + 0.05), metal, seg=24, r2=0.06)
    cyl('Driveway lamp post glass', 0.16, 0.05, (x, y, z + POST_H - 0.04), glow, seg=24)
    sp = bpy.data.lights.new('Yard light post', 'SPOT'); sp.energy = 1600; sp.color = (1.0, 0.86, 0.66)
    sp.spot_size = math.radians(120); sp.spot_blend = 0.6; sp.shadow_soft_size = 0.12
    so = bpy.data.objects.new('Yard light post', sp); so.location = (x, y, z + POST_H - 0.08)   # a spot looks down its -Z
    bpy.context.scene.collection.objects.link(so)
    for i, (x, y, z) in enumerate(FACADE):
        cyl(f'Driveway flood {i}', 0.07, 0.12, (x, y + 0.04, z), metal, rot=(math.radians(55), 0, 0), seg=16)
        fl = bpy.data.lights.new(f'Yard light facade {i}', 'SPOT'); fl.energy = 700; fl.color = (1.0, 0.87, 0.68)
        fl.spot_size = math.radians(100); fl.spot_blend = 0.55; fl.shadow_soft_size = 0.1
        fo = bpy.data.objects.new(f'Yard light facade {i}', fl); fo.location = (x, y + 0.1, z)
        fo.rotation_euler = (math.radians(55), 0, 0)   # from looking straight down (-Z) to forward (+Y) and down
        bpy.context.scene.collection.objects.link(fo)
