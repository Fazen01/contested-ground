"""Smoke and dust seen from above.  python art/textures/puffs.py -> public/textures/puffs.png
2 x 2 different puffs. Red and green = which way the surface faces, blue = how much light reaches it, alpha = thickness."""
import numpy as np
from PIL import Image

S = 256
rng = np.random.default_rng(12)


def noise3(shape, cells):
    from scipy.ndimage import zoom
    g = rng.uniform(-1, 1, (cells + 3,) * 3)
    z = [np.linspace(1, cells + 1, n) for n in shape]
    from scipy.ndimage import map_coordinates
    c = np.meshgrid(*z, indexing='ij')
    return map_coordinates(g, c, order=3, mode='nearest')


def puff():
    n = 128
    ax = np.linspace(-1, 1, n)
    z, y, x = np.meshgrid(np.linspace(-1, 1, 64), ax, ax, indexing='ij')
    f = sum(noise3(x.shape, c) * a for c, a in ((3, 0.42), (6, 0.24), (12, 0.13), (24, 0.07)))
    r = np.sqrt(x ** 2 + y ** 2 + (z * 1.15) ** 2)
    d = np.clip((0.62 - r + f * 0.62) * 5.5, 0, 1) * np.clip((0.97 - np.sqrt(x ** 2 + y ** 2)) * 6, 0, 1)
    # Look down from the top.
    seen = np.ones((n, n))
    height = np.zeros((n, n))
    light = np.zeros((n, n))
    sun = np.exp(-np.cumsum(d[::-1], 0)[::-1] * 0.05)
    for k in range(63, -1, -1):
        a = 1 - np.exp(-d[k] * 0.16)
        height += seen * a * z[k]
        light += seen * a * (0.35 + 0.65 * sun[k])
        seen *= 1 - a
    alpha = 1 - seen
    k = np.maximum(alpha, 1e-3)
    height, light = height / k, light / k
    from scipy.ndimage import gaussian_filter
    h = gaussian_filter(height * (alpha > 0.02), 1.4)
    gy, gx = np.gradient(h, 2 / n)
    q = 0.55
    nx, ny = -gx * q, -gy * q
    l = np.sqrt(nx ** 2 + ny ** 2 + 1)
    out = np.dstack([nx / l * 0.5 + 0.5, -(ny / l) * 0.5 + 0.5, np.clip(light, 0, 1), np.clip(alpha * 1.05, 0, 1)])
    return out


sheet = np.concatenate([np.concatenate([puff(), puff()], 1), np.concatenate([puff(), puff()], 1)], 0)
Image.fromarray((np.clip(sheet, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save('public/textures/puffs.png', optimize=True)
