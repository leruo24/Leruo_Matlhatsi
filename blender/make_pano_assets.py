"""
Turn the rendered 360 strips into the files the look-around page loads.
    TIME=day python3 blender/make_pano_assets.py blender/renders/day_{0..15}.png
Writes assets/workshop-3d/<TIME>/: pano-8k-0..3.jpg (2048x4096 quarters of the 8192x4096 panorama),
pano-4k-0..1.jpg (2048x2048 halves of a 4096x2048 copy, for phones) and pano-2k.jpg (2048x1024,
shown first and used as the still fallback). Needs Pillow.
"""
import os, sys
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'assets', 'workshop-3d', os.environ.get('TIME', ''))
import numpy as np
strips = [np.asarray(Image.open(p).convert('RGB'), dtype=np.float32) for p in sys.argv[1:]]   # top strip first
n = len(strips); W = strips[0].shape[1]; H = W // 2; h = H // n
# render.py adds the same overlap (MARGIN rows) above and below each strip, except at the poles; older renders have none
m = (strips[0].shape[0] - h) if n > 1 else 0
assert all(s.shape[0] == h + (m if i > 0 else 0) + (m if i < n - 1 else 0) for i, s in enumerate(strips)), [s.shape for s in strips]
acc = np.zeros((H, W, 3), np.float32); wsum = np.zeros((H, 1, 1), np.float32)
for i, s in enumerate(strips):
    top = i * h - (m if i > 0 else 0)
    w = np.ones(s.shape[0], np.float32)
    if m:   # linear cross-fade across the 2m rows each pair of strips shares
        ramp = (np.arange(2 * m, dtype=np.float32) + 0.5) / (2 * m)
        if i > 0: w[:2 * m] = ramp
        if i < n - 1: w[-2 * m:] = ramp[::-1]
    acc[top:top + s.shape[0]] += s * w[:, None, None]; wsum[top:top + s.shape[0]] += w[:, None, None]
pano = Image.fromarray(np.clip(acc / wsum + 0.5, 0, 255).astype(np.uint8))
# a light unsharp mask restores the softness of the denoised render, and a higher JPEG quality keeps
# small text and thin edges crisp; the 2K preview stays light because it only shows while the rest loads
pano = pano.filter(ImageFilter.UnsharpMask(radius=1.1, percent=55, threshold=2))
os.makedirs(OUT, exist_ok=True)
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
