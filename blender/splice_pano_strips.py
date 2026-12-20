"""
Replace a run of strips in an existing 360 render without re-rendering the whole panorama.
    TIME=day python3 blender/splice_pano_strips.py 7:/tmp/day_07.png 8:/tmp/day_08.png 9:/tmp/day_09.png ...
Each argument is <strip index>:<file>, rendered with render.py ("pano out.png 8192 6 i/16"), which adds MARGIN
rows of overlap above and below each strip. The strips must be one unbroken run (e.g. 7 to 10).
The current assets/workshop-3d/<TIME>/pano-8k-*.jpg are joined back into the full 8192 x 4096 panorama. The
new strips are cross-faded into each other over their shared rows, exactly as make_pano_assets.py does, given
the same light unsharp mask, and then cross-faded into the existing picture over their outer margins, so
there is no hard join. Every file is written again with the same sizes and settings.
Cycles' seed and the denoiser are fixed, so rows the change didn't touch come out the same as in the
existing render: check the report of how much the outer margins differ before trusting the result.
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'assets', 'workshop-3d', os.environ['TIME'])
quarters = [Image.open(os.path.join(OUT, f'pano-8k-{i}.jpg')).convert('RGB') for i in range(4)]
W = sum(q.width for q in quarters); H = quarters[0].height; n = 16; h = H // n
pano = np.zeros((H, W, 3), np.float32); x = 0
for q in quarters:
    pano[:, x:x + q.width] = np.asarray(q, np.float32); x += q.width

items = sorted((int(a.split(':', 1)[0]), a.split(':', 1)[1]) for a in sys.argv[1:])
idx = [i for i, _ in items]
assert idx == list(range(idx[0], idx[-1] + 1)), 'the strips must be one unbroken run'
strips = [np.asarray(Image.open(p).convert('RGB'), np.float32) for _, p in items]
m = (strips[0].shape[0] - h) // 2      # every strip of the run here is away from the poles: margin above and below
assert all(s.shape == (h + 2 * m, W, 3) for s in strips), [s.shape for s in strips]

# 1. the run on its own: the same cross-fade as make_pano_assets.py
top = idx[0] * h - m; rows = len(strips) * h + 2 * m
acc = np.zeros((rows, W, 3), np.float32); wsum = np.zeros((rows, 1, 1), np.float32)
ramp = (np.arange(2 * m, dtype=np.float32) + 0.5) / (2 * m)
for k, s in enumerate(strips):
    w = np.ones(s.shape[0], np.float32)
    if k > 0: w[:2 * m] = ramp
    if k < len(strips) - 1: w[-2 * m:] = ramp[::-1]
    acc[k * h:k * h + s.shape[0]] += s * w[:, None, None]; wsum[k * h:k * h + s.shape[0]] += w[:, None, None]
run = Image.fromarray(np.clip(acc / wsum + 0.5, 0, 255).astype(np.uint8))
run = np.asarray(run.filter(ImageFilter.UnsharpMask(radius=1.1, percent=55, threshold=2)), np.float32)

# 2. how far the new render's outer margins stray from the existing picture (they should barely differ)
for name, sl in (('top', slice(0, 2 * m)), ('bottom', slice(rows - 2 * m, rows))):
    d = np.abs(run[sl] - pano[top:top + rows][sl]).mean()
    print(f'{name} margin: mean difference {d:.2f} of 255')

# 3. into the existing picture, cross-faded over the outer margins
w = np.ones(rows, np.float32); w[:2 * m] = ramp; w[-2 * m:] = ramp[::-1]
pano[top:top + rows] = run * w[:, None, None] + pano[top:top + rows] * (1 - w[:, None, None])
img = Image.fromarray(np.clip(pano + 0.5, 0, 255).astype(np.uint8))

q = dict(quality=90, optimize=True, progressive=True, subsampling='4:2:0')
q_preview = dict(quality=80, optimize=True, progressive=True, subsampling='4:2:0')
for i in range(4):
    img.crop((i * W // 4, 0, (i + 1) * W // 4, H)).save(os.path.join(OUT, f'pano-8k-{i}.jpg'), **q)
mid = img.resize((4096, 2048), Image.LANCZOS)
for i in range(2):
    mid.crop((i * 2048, 0, (i + 1) * 2048, 2048)).save(os.path.join(OUT, f'pano-4k-{i}.jpg'), **q)
img.resize((2048, 1024), Image.LANCZOS).save(os.path.join(OUT, 'pano-2k.jpg'), **q_preview)
print('wrote', OUT)
