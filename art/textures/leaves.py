"""Leaf clusters for trees and hedges. Run: python art/textures/leaves.py  ->  public/textures/leaves.png
One picture, 4 x 2 tiles. Red = brightness, green and blue = direction the leaf faces, alpha = shape.
Colour comes later from the kind of tree, so one picture serves them all."""
import numpy as np
from PIL import Image

S = 512            # drawn size of a tile
OUT = 256          # saved size
rng = np.random.default_rng(1944)


def shape(kind, u, v):
    """Leaf outline: u from stem (0) to tip (1), v across (-1 to 1). Returns True inside."""
    if kind == 'oak':
        w = np.sin(np.pi * np.clip(u, 0, 1) ** 0.85) * (0.40 + 0.12 * np.sin(u * 26))
    elif kind == 'round':
        w = np.sqrt(np.clip(u * (1 - u), 0, 1)) * 0.92
    elif kind == 'apple':
        w = np.sin(np.pi * np.clip(u, 0, 1) ** 0.8) * 0.36
    elif kind == 'narrow':
        w = np.sin(np.pi * np.clip(u, 0, 1) ** 0.7) * 0.13
    elif kind == 'needle':
        w = np.where((u > 0) & (u < 1), 0.045, 0)
    elif kind == 'fern':
        w = (1 - np.clip(u, 0, 1)) * 0.34 * (0.45 + 0.55 * (np.sin(u * 60) > -0.2))
    else:
        w = np.where((u > 0) & (u < 1), 0.05 * (1.2 - u), 0)
    return (u > 0) & (u < 1) & (np.abs(v) < w), w


def cluster(kind, count, length, spread, clump):
    img = np.zeros((S, S, 4), np.float32)
    img[..., 1:3] = 0.5
    order = np.linspace(0, 1, count)
    twigs = rng.uniform(0, 2 * np.pi, clump)
    for depth in order:
        # Low leaves reach far out and are dark, high leaves sit in the middle and are light.
        r = spread * S * 0.5 * np.sqrt(rng.uniform(0, 1)) * (1.0 - 0.28 * depth)
        a = rng.choice(twigs) + rng.normal(0, 0.42) if clump and rng.uniform() < 0.75 else rng.uniform(0, 2 * np.pi)
        cx, cy = S / 2 + np.cos(a) * r, S / 2 + np.sin(a) * r
        turn = a + rng.normal(0, 0.75)
        l = length * S * rng.uniform(0.72, 1.25)
        tilt = rng.uniform(0.45, 1.0)
        face = rng.uniform(0, 2 * np.pi)
        x0, x1 = int(max(cx - l, 0)), int(min(cx + l + 1, S))
        y0, y1 = int(max(cy - l, 0)), int(min(cy + l + 1, S))
        if x1 <= x0 or y1 <= y0:
            continue
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        dx, dy = xx - cx, yy - cy
        u = (dx * np.cos(turn) + dy * np.sin(turn)) / l + 0.35
        v = (-dx * np.sin(turn) + dy * np.cos(turn)) / (l * tilt)
        inside, w = shape(kind, u, v)
        if not inside.any():
            continue
        side = np.clip(v / np.maximum(w, 1e-3), -1, 1)
        light = 0.30 + 0.55 * depth + rng.normal(0, 0.075)
        light = light * (1 - 0.18 * np.exp(-(v / 0.03) ** 2)) + 0.07 * side - 0.10 * np.abs(side) ** 3 + 0.05 * (u - 0.5)
        lean = np.sqrt(1 - tilt ** 2)
        nx = np.cos(face) * lean * 0.8 - np.sin(turn) * side * 0.32
        ny = np.sin(face) * lean * 0.8 + np.cos(turn) * side * 0.32
        part = img[y0:y1, x0:x1]
        # Soft shadow on what lies below.
        part[..., 0] = np.where(inside, part[..., 0], part[..., 0] * 1.0)
        for c, value in ((0, light), (1, nx * 0.5 + 0.5), (2, ny * 0.5 + 0.5), (3, 1.0)):
            part[..., c] = np.where(inside, value, part[..., c])
    return img


def bark():
    y, x = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n = np.zeros((S, S), np.float32)
    for k in range(1, 7):
        f = 2 ** k
        phase = rng.uniform(0, 6.28, (2, 8))
        for q in range(8):
            n += np.sin(2 * np.pi * (x * f * 3 * ((q % 3) + 1) + np.sin(2 * np.pi * y * ((q % 2) + 1) + phase[1, q]) * 0.4) + phase[0, q]) / f / 8
    n = (n - n.min()) / (n.max() - n.min())
    gx = np.gradient(n, axis=1) * 20
    return np.dstack([0.25 + n * 0.6, np.clip(0.5 + gx * 0.5, 0, 1), np.full_like(n, 0.5), np.ones_like(n)])


def grow(img, steps=24):
    """Spreads the edge colours outwards, so that small versions of the picture do not get dark rims."""
    rgb, a = img[..., :3].copy(), img[..., 3] > 0.5
    for _ in range(steps):
        total, weight = np.zeros_like(rgb), np.zeros(a.shape, np.float32)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            m = np.roll(a, (dy, dx), (0, 1))
            total += np.roll(rgb, (dy, dx), (0, 1)) * m[..., None]
            weight += m
        new = (~a) & (weight > 0)
        rgb[new] = total[new] / weight[new][:, None]
        a = a | new
    mean = rgb[a].mean(0)
    rgb[~a] = mean
    return np.dstack([rgb, img[..., 3]])


tiles = [
    cluster('oak', 120, 0.17, 0.80, 7), cluster('round', 190, 0.105, 0.84, 9), cluster('apple', 130, 0.15, 0.80, 7), cluster('narrow', 170, 0.24, 0.74, 9),
    cluster('needle', 420, 0.20, 0.72, 11), cluster('fern', 46, 0.42, 0.52, 0), cluster('twig', 42, 0.46, 0.55, 6), bark(),
]
sheet = np.zeros((OUT * 2, OUT * 4, 4), np.float32)
for i, t in enumerate(tiles):
    t = grow(t)
    small = t.reshape(OUT, S // OUT, OUT, S // OUT, 4).mean((1, 3))
    # Row 0 is at the bottom, as the graphics card counts.
    y, x = 1 - i // 4, i % 4
    sheet[y * OUT:(y + 1) * OUT, x * OUT:(x + 1) * OUT] = small[::-1]
# Direction up in the picture is up on the card.
sheet[..., 2] = 1 - sheet[..., 2]
Image.fromarray((np.clip(sheet, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save('public/textures/leaves.png', optimize=True)
