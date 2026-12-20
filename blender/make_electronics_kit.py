"""
Turn the "Electronics Components" download (Aficionado, Sketchfab, CC BY 4.0) into the small kit the
scene uses: blender/models/electronics_kit.glb.
    python blender/make_electronics_kit.py path/to/electronics_components.glb
Keeps ten modules, each as its own root object named kit_<name>, centred on its footprint, resting
on z = 0, in metres. Leaves out the Arduino (its board carries the real "ARDUINO UNO" mark), the
lettering on the ESP32's metal shield, the loose chips and parts, and the display mat. The ultrasonic
sensor's mesh grilles (34k triangles) are simplified. Materials get a "Kit " prefix.
"""
import sys, collections
import bpy
from mathutils import Vector

SRC = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else sys.argv[-1]
OUT = __import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), 'models', 'electronics_kit.glb')
UNIT = 0.004    # metres per model unit: the HC-SR04 board is 45 x 20 mm, the MPU6050 21 x 16 mm
# module name -> object name prefixes that make it up (the joystick's base board is 'Cube.003')
KEEP = {
    'esp32': ['esp32_'], 'ultrasonic': ['HC-SR04_'], 'imu': ['MPU6050_'], 'motor_driver': ['L298n_'],
    'joystick': ['joystick', 'Cube.003_'], 'servo': ['ServoMotor_'], 'gear_motor': ['YellowGearedMotor_'],
    'ir_sensor': ['IR sensor_'], 'stepper_driver': ['DRV8825_'], 'dual_driver': ['TB66012FNG_'],
}
DROP_WORDS = ('Metallic texts',)    # etched brand lettering

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
bpy.context.view_layer.update()
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
groups = collections.defaultdict(list)
for o in meshes:
    if any(w in o.name for w in DROP_WORDS):
        continue
    for name, prefixes in KEEP.items():
        if any(o.name.startswith(p) for p in prefixes):
            groups[name].append(o); break
keep = {o for v in groups.values() for o in v}
for o in meshes:
    if o not in keep:
        bpy.data.objects.remove(o, do_unlink=True)

for mat in bpy.data.materials:
    if not mat.name.startswith('Kit '):
        mat.name = 'Kit ' + mat.name

for name, objs in groups.items():
    # bake the import transforms, then join the module's pieces into one object
    for o in objs:
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(objs) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active; ob.name = 'kit_' + name; ob.data.name = 'kit_' + name
    if name == 'ultrasonic':     # the mesh grilles: 34k triangles of tiny holes, unreadable at desk distance
        dec = ob.modifiers.new('Decimate', 'DECIMATE'); dec.ratio = 0.15
        bpy.ops.object.modifier_apply(modifier=dec.name)
    pts = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
    centre = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    ob.data.transform(__import__('mathutils').Matrix.Translation(-centre))
    ob.location = (0, 0, 0); ob.scale = (UNIT, UNIT, UNIT)
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    size = (hi - lo) * UNIT
    print(f'KIT {ob.name}: {len(ob.data.polygons)} faces, {size.x * 1000:.0f} x {size.y * 1000:.0f} x {size.z * 1000:.0f} mm')

# drop the now-empty import hierarchy
for o in list(bpy.data.objects):
    if o.type != 'MESH': bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_apply=True)
print('WROTE', OUT)
