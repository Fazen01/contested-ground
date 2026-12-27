"""Leaf clusters for trees and hedges. Run: python art/textures/leaves.py  ->  public/textures/leaves.png
One picture, 4 x 2 tiles. Red = brightness, green and blue = direction the leaf faces, alpha = shape.
Colour comes later from the kind of tree, so one picture serves them all."""
import numpy as np
from PIL import Image

S = 768            # drawn size of a tile
OUT = 384          # saved size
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


def leaf(img, kind, cx, cy, turn, l, light, curl=0.75):
    """Paints one leaf: brightness with a vein in the middle, and the way each half faces."""
    tilt = rng.uniform(0.5, 1.0)
    face = rng.uniform(0, 2 * np.pi)
    x0, x1 = int(max(cx - l, 0)), int(min(cx + l + 1, S))
    y0, y1 = int(max(cy - l, 0)), int(min(cy + l + 1, S))
    if x1 <= x0 or y1 <= y0:
        return
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    dx, dy = xx - cx, yy - cy
    u = (dx * np.cos(turn) + dy * np.sin(turn)) / l + 0.35
    v = (-dx * np.sin(turn) + dy * np.cos(turn)) / (l * tilt)
    inside, w = shape(kind, u, v)
    if not inside.any():
        return
    side = np.clip(v / np.maximum(w, 1e-3), -1, 1)
    light = light + rng.normal(0, 0.065)
    light = light * (1 - 0.16 * np.exp(-(v / 0.04) ** 2)) + 0.07 * side - 0.08 * np.abs(side) ** 3 + 0.05 * (u - 0.5)
    lean = np.sqrt(1 - tilt ** 2)
    nx = np.cos(face) * lean * curl - np.sin(turn) * side * 0.32
    ny = np.sin(face) * lean * curl + np.cos(turn) * side * 0.32
    part = img[y0:y1, x0:x1]
    for c, value in ((0, light), (1, nx * 0.5 + 0.5), (2, ny * 0.5 + 0.5), (3, 1.0)):
        part[..., c] = np.where(inside, value, part[..., c])


def blank():
    img = np.zeros((S, S, 4), np.float32)
    img[..., 1:3] = 0.5
    return img


def cluster(kind, count, length, spread, clump):
    """Loose leaves around a middle."""
    img = blank()
    twigs = rng.uniform(0, 2 * np.pi, clump)
    for depth in np.linspace(0, 1, count):
        # Low leaves reach far out and are dark, high leaves sit in the middle and are light.
        r = spread * S * 0.5 * np.sqrt(rng.uniform(0, 1)) * (1.0 - 0.28 * depth)
        a = rng.choice(twigs) + rng.normal(0, 0.42) if clump and rng.uniform() < 0.75 else rng.uniform(0, 2 * np.pi)
        leaf(img, kind, S / 2 + np.cos(a) * r, S / 2 + np.sin(a) * r, a + rng.normal(0, 0.75), length * S * rng.uniform(0.72, 1.25), 0.30 + 0.55 * depth)
    return img


def sprays(kind, count, length, reach, stem, leaves, angle=0.85):
    """Twigs with leaves on both sides, one above the other, as at the end of a real branch. length = one leaf, stem = one twig."""
    img = blank()
    for depth in np.linspace(0, 1, count):
        r = reach * S * 0.5 * np.sqrt(rng.uniform(0, 1)) * (1.0 - 0.35 * depth)
        a = rng.uniform(0, 2 * np.pi)
        x, y = S / 2 + np.cos(a) * r, S / 2 + np.sin(a) * r
        way = a + rng.normal(0, 0.7)
        bend = rng.normal(0, 0.5)
        l = stem * S * rng.uniform(0.7, 1.2)
        x, y = x - np.cos(way) * l * 0.5, y - np.sin(way) * l * 0.5
        base = 0.21 + 0.50 * depth + rng.normal(0, 0.07)
        for k in range(leaves):
            t = (k + 0.5) / leaves
            w = way + bend * (t - 0.5)
            px, py = x + np.cos(w) * l * t, y + np.sin(w) * l * t
            q = 1 if k % 2 else -1
            grown = length * S * rng.uniform(0.75, 1.2) * (1.0 - 0.35 * abs(t - 0.45))
            leaf(img, kind, px + np.cos(w + q * angle) * grown * 0.35, py + np.sin(w + q * angle) * grown * 0.35, w + q * angle * rng.uniform(0.7, 1.2), grown, base + 0.16 * t)
        leaf(img, kind, x + np.cos(w) * l, y + np.sin(w) * l, w, length * S, base + 0.18)
    return img


def twigs(stems, spread):
    """Bare wood: stems from the middle that fork again and again, thinner every time."""
    img = blank()
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)

    def grow_one(x, y, way, length, thick, depth, light):
        n = max(3, int(length / 14))
        for _ in range(n):
            step = length / n
            way += rng.normal(0, 0.13)
            x1, y1 = x + np.cos(way) * step, y + np.sin(way) * step
            a0, a1 = int(max(min(x, x1) - thick - 2, 0)), int(min(max(x, x1) + thick + 3, S))
            b0, b1 = int(max(min(y, y1) - thick - 2, 0)), int(min(max(y, y1) + thick + 3, S))
            if a1 > a0 and b1 > b0:
                dx, dy = xx[b0:b1, a0:a1] - x, yy[b0:b1, a0:a1] - y
                t = np.clip((dx * (x1 - x) + dy * (y1 - y)) / (step * step), 0, 1)
                off = (-(dx) * np.sin(way) + dy * np.cos(way))
                d = np.hypot(dx - t * (x1 - x), dy - t * (y1 - y))
                inside = d < thick
                side = np.clip(off / thick, -1, 1)
                part = img[b0:b1, a0:a1]
                for c, value in ((0, light + 0.16 * side), (1, -np.sin(way) * side * 0.45 + 0.5), (2, np.cos(way) * side * 0.45 + 0.5), (3, 1.0)):
                    part[..., c] = np.where(inside, value, part[..., c])
            x, y = x1, y1
            thick = max(thick * 0.965, 1.5)
            if depth > 0 and rng.uniform() < 0.47:
                grow_one(x, y, way + rng.choice((-1, 1)) * rng.uniform(0.45, 0.95), length * rng.uniform(0.34, 0.62), max(thick * 0.62, 1.5), depth - 1, light + rng.normal(0, 0.05))

    for k in range(stems):
        a = 2 * np.pi * (k + rng.uniform(-0.3, 0.3)) / stems
        r = S * 0.05
        grow_one(S / 2 + np.cos(a) * r, S / 2 + np.sin(a) * r, a + rng.normal(0, 0.3), S * 0.5 * spread * rng.uniform(0.75, 1.0), 4.6, 3, 0.50 + rng.normal(0, 0.06))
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
    sprays('oak', 74, 0.088, 0.80, 0.21, 9), sprays('round', 96, 0.060, 0.84, 0.19, 10), sprays('apple', 84, 0.080, 0.80, 0.19, 9), sprays('narrow', 74, 0.125, 0.78, 0.25, 13, 0.6),
    cluster('needle', 900, 0.125, 0.78, 13), cluster('fern', 60, 0.36, 0.56, 0), twigs(9, 0.84), bark(),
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
