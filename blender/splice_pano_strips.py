"""
Replace some strips of an existing 360 render without re-rendering the whole panorama.
    TIME=day python3 blender/splice_pano_strips.py 7:/tmp/day_7.png 8:/tmp/day_8.png
Each argument is <strip index>:<file>, a strip rendered with render.py ("pano out.png 8192 6 i/16").
The current assets/workshop-3d/<TIME>/pano-8k-*.jpg are joined back into the full 8192 x 4096
panorama, the new strips get the same light unsharp mask as make_pano_assets.py, and every file is
written again with the same sizes and settings. Used when only part of the scene changed (the
Walk/Fly vehicles, December 2026: strips 7 and 8, the band either side of eye level).
"""
import os, sys
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'assets', 'workshop-3d', os.environ['TIME'])
quarters = [Image.open(os.path.join(OUT, f'pano-8k-{i}.jpg')).convert('RGB') for i in range(4)]
W = sum(q.width for q in quarters); H = quarters[0].height
pano = Image.new('RGB', (W, H)); x = 0
for q in quarters:
    pano.paste(q, (x, 0)); x += q.width
n = 16; sh = H // n
for arg in sys.argv[1:]:
    i, path = arg.split(':', 1); i = int(i)
    strip = Image.open(path).convert('RGB')
    assert strip.size == (W, sh), (strip.size, (W, sh))
    pano.paste(strip.filter(ImageFilter.UnsharpMask(radius=1.1, percent=55, threshold=2)), (0, i * sh))
q = dict(quality=90, optimize=True, progressive=True, subsampling='4:2:0')
q_preview = dict(quality=80, optimize=True, progressive=True, subsampling='4:2:0')
for i in range(4):
    pano.crop((i * W // 4, 0, (i + 1) * W // 4, H)).save(os.path.join(OUT, f'pano-8k-{i}.jpg'), **q)
mid = pano.resize((4096, 2048), Image.LANCZOS)
for i in range(2):
    mid.crop((i * 2048, 0, (i + 1) * 2048, 2048)).save(os.path.join(OUT, f'pano-4k-{i}.jpg'), **q)
pano.resize((2048, 1024), Image.LANCZOS).save(os.path.join(OUT, 'pano-2k.jpg'), **q_preview)
for f in sorted(os.listdir(OUT)):
    print(f, os.path.getsize(os.path.join(OUT, f)) // 1024, 'KB')
