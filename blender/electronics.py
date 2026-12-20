"""
Real electronics on the desks: modules from "Electronics Components" by Aficionado (Sketchfab,
CC BY 4.0), cleaned up by make_electronics_kit.py into blender/models/electronics_kit.glb.
A row of boards, drivers, sensors and motors along the front of the ESP32 bench's mat, and an
ESP32 board with an ultrasonic sensor on the main desk between the laptop and the keyboard. Each
surface's parts are joined into one object, so they cost a few draw calls in Walk/Fly, not one per part.
"""
import math, os
import bpy
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.join(HERE, 'models', 'electronics_kit.glb')

# ESP32 bench (props.BENCH): clear spots on the mat around the existing build (power bank, second board, breadboard,
# relay, jar, seedling tray, case, parts organiser), placed so the "ESP32" card at the mat's front edge doesn't hide
# them from the 360 eye. (module, x, y, turn in degrees)
BENCH_ROW = [
    # in front of the breadboard, left of the "ESP32" card
    ('imu', 0.985, 1.40, 20), ('esp32', 1.03, 1.47, 82), ('ultrasonic', 1.11, 1.44, -8),
    # the middle of the mat, behind the card but high enough on the view to show over it
    ('joystick', 1.17, 1.53, -10), ('servo', 1.245, 1.58, 25),
    # right of the card, in front of the seedling tray
    ('motor_driver', 1.52, 1.45, 12), ('gear_motor', 1.60, 1.52, 80), ('ir_sensor', 1.66, 1.42, -15),
    ('stepper_driver', 1.47, 1.56, 5), ('dual_driver', 1.55, 1.60, -12),
]
# main desk, in the desk's own frame (props.DESK): between the laptop (-0.9) and the keyboard (0.3), near the front
DESK_SPOT = [('esp32', -0.30, -0.23, 15), ('ultrasonic', -0.15, -0.27, -8)]


def _load_kit():
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=KIT)
    new = [o for o in bpy.data.objects if o not in before]
    kit = {o.name.split('.')[0][4:]: o for o in new if o.type == 'MESH' and o.name.startswith('kit_')}
    return kit, new


def _place(kit, items, base, top, name):
    parts = []
    for mod, x, y, turn in items:
        src = kit[mod]
        o = src.copy(); o.data = src.data.copy(); o.parent = None
        bpy.context.scene.collection.objects.link(o)
        o.matrix_world = base @ Matrix.Translation((x, y, top)) @ Matrix.Rotation(math.radians(turn), 4, 'Z')
        parts.append(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active; ob.name = name; ob.data.name = name
    return ob


def electronics(bench, desk):
    """bench: props.BENCH; desk: props.DESK (pivot, rot, top)"""
    kit, imported = _load_kit()
    _place(kit, BENCH_ROW, Matrix.Identity(4), bench['top'] + 0.004, 'Electronics bench')   # on the ESD mat
    d = Matrix.Translation(desk['pivot']) @ Matrix.Rotation(desk['rot'], 4, 'Z')
    _place(kit, DESK_SPOT, d, desk['top'], 'Electronics desk')
    for o in imported:
        bpy.data.objects.remove(o, do_unlink=True)
