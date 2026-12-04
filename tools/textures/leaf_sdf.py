"""Builds public/folio/foliage/leafSDF.png: a leaf-shaped replacement for folio-2025's foliageSDF.png (diamonds).

Same idea as his texture: R channel is a soft distance field, the foliage shader cuts it at 0.3 (outline) and uses
> 0.5 for the shadow mask. Each leaf is pointed at the tip, widest towards the stem.
Run: python tools/textures/leaf_sdf.py
"""
import math
import random
import numpy as np
from PIL import Image

SIZE = 256
COUNT = 24          # leaves per tile (his tile has about 24 diamonds)
LENGTH = 54.0       # px
WIDTH = 26.0        # px
THRESHOLD = 0.3     # his foliage threshold
random.seed(7)

yy, xx = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32) + 0.5
field = np.zeros((SIZE, SIZE), np.float32)

centres = []
tries = 0
while len(centres) < COUNT and tries < 20000:
    tries += 1
    c = (random.uniform(30, SIZE - 30), random.uniform(30, SIZE - 30))
    if all(math.hypot(c[0] - o[0], c[1] - o[1]) > 34 for o in centres):
        centres.append(c)

for cx, cy in centres:
    a = random.uniform(0, math.pi * 2)
    s = random.uniform(0.85, 1.15)
    L, W = LENGTH * s, WIDTH * s
    # leaf-local coordinates: u along the leaf (0 stem .. 1 tip), v across
    dx, dy = xx - cx, yy - cy
    lu = dx * math.cos(a) + dy * math.sin(a)
    lv = -dx * math.sin(a) + dy * math.cos(a)
    t = lu / L + 0.5
    tc = np.clip(t, 0.0, 1.0)
    half = (W / 2) * np.power(np.clip(np.sin(math.pi * tc), 0, 1), 0.75) * (1.0 + 0.35 * (1.0 - tc)) / 1.12
    inside = np.abs(lv) - half                       # < 0 inside (signed width distance)
    beyond = np.maximum(np.abs(t - tc) * L, 0)       # distance past stem / tip along the axis
    dist = np.where(beyond > 0, np.hypot(beyond, np.maximum(inside, 0)), inside)
    k = (0.95 - THRESHOLD) / (W / 2)                 # centre reaches about 0.95
    value = np.clip(THRESHOLD - dist * k, 0, 1)
    field = np.maximum(field, value)

img = (field * 255).astype(np.uint8)
Image.fromarray(np.stack([img, img, img], -1), 'RGB').save('public/folio/foliage/leafSDF.png')
print('leaves', len(centres))
