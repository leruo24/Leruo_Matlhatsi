"""
Render a view of blender/workshop.blend.
    python blender/render.py front  out.png [width] [samples]
    python blender/render.py pano   out.png [width] [samples] [tile i/n]
'front' uses the camera matched to the approved photo; 'pano' is the 360-degree view from the
same eye. TIME=sunrise|day|sunset|night applies a time-of-day preset (timeofday.py). With NODOGS=1 in the environment the three dogs are left out, and with NOCOWS=1 the
cows: the 360 page draws them live, walking. PARKED=<folder> adds the Walk/Fly vehicles (parked.py). Long renders can be split into horizontal strips ("tile 0/4", top first), each rendered
as a narrow band of latitude with MARGIN (default 32) rows of overlap above and below, and stitched with make_pano_assets.py.
"""
import os, sys, time
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
view, out = sys.argv[1], os.path.abspath(sys.argv[2])
width = int(sys.argv[3]) if len(sys.argv) > 3 else 835
samples = int(sys.argv[4]) if len(sys.argv) > 4 else 64
tile = sys.argv[5] if len(sys.argv) > 5 else None

bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, 'workshop.blend'))
s = bpy.context.scene
s.camera = bpy.data.objects['PhotoCam' if view == 'front' else 'PanoCam']
if os.environ.get('PARKED'):          # the Walk/Fly vehicles (parked.py)
    sys.path.insert(0, HERE)
    import parked
    parked.add_parked(os.environ['PARKED'])
DOG_ROOTS = ('Golden dog (standing)', 'Golden retriever (lying)', 'Terrier (sitting)')
def hide(o):
    o.hide_render = True
    for c in o.children: hide(c)
if os.environ.get('NODOGS') == '1':
    for n in DOG_ROOTS: hide(bpy.data.objects[n])
if os.environ.get('NOCOWS') == '1':      # the cows graze live on the page too
    for o in list(bpy.data.objects):
        if o.name.endswith('(cow)'): hide(o)
if os.environ.get('TIME'):            # sunrise | day | sunset | night (timeofday.py)
    sys.path.insert(0, HERE)
    import timeofday
    timeofday.apply(os.environ['TIME'])
s.render.resolution_x = width
s.render.resolution_y = round(width * 942 / 1670) if view == 'front' else width // 2
s.render.resolution_percentage = 100
s.cycles.samples = samples
s.cycles.use_adaptive_sampling = True
s.cycles.tile_size = 1024   # smaller tiles keep peak memory down on the 7 GB build machine
s.cycles.max_bounces = 6; s.cycles.diffuse_bounces = 3; s.cycles.glossy_bounces = 3; s.cycles.transmission_bounces = 6
s.render.film_transparent = False
s.render.image_settings.file_format = 'PNG'
if tile:
    # each strip is its own render: the camera's latitude range is narrowed to the strip, so memory
    # scales with the strip (a full 8192-wide frame with a render border ran out of memory)
    import math
    i, n = map(int, tile.split('/'))
    cam = s.camera.data
    top = math.pi / 2 - math.pi * i / n
    cam.latitude_max, cam.latitude_min = top, top - math.pi / n
    cam.longitude_min, cam.longitude_max = -math.pi, math.pi
    # MARGIN extra rows above and below (not past the poles): each strip is denoised on its own, so its edge rows
    # come out a little different from its neighbour's; make_pano_assets.py cross-fades the overlap instead of
    # butting the strips together, which left visible bands on the floor (December 2026)
    m = int(os.environ.get('MARGIN', '32')); H = width // 2; dl = math.pi / H
    up = m if i > 0 else 0; dn = m if i < n - 1 else 0
    cam.latitude_max, cam.latitude_min = top + up * dl, top - math.pi / n - dn * dl
    s.render.resolution_y = H // n + up + dn
s.render.filepath = out
t = time.time()
bpy.ops.render.render(write_still=True)
print(f'RENDERED {view} {s.render.resolution_x}x{s.render.resolution_y} {samples}spp in {time.time() - t:.1f}s -> {out}')
