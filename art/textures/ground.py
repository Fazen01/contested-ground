"""Surfaces of the ground and of heaps, seen from straight above. Run: python art/textures/ground.py [name ...]  ->  public/textures/<name>.webp and <name>-form.webp
Needs numpy, numba, scipy and pillow.

Nothing here is drawn: thousands of stones, bricks, slates, beams, blades and stalks are dropped one after the other onto a square that has no edge
(what leaves on one side comes in on the other). Each piece comes to rest on what already lies there. What is kept is the colour, the slope and the height
of whatever is on top. Colour: dark in the hollows, as under an overcast sky, without any sun, because the game has its own.
Form: red and green = slope to the right and up, blue = height."""
import json
import sys

import numpy as np
from numba import njit
from PIL import Image
from scipy.ndimage import gaussian_filter

N = 1024
TABLE = {}


def K(r, g, b):
    return (np.array([r, g, b]) / 255.0) ** 2.2


@njit(cache=True)
def rest(H, cx, cy, r, q):
    """Height at which a piece comes to rest: somewhere between the lowest and the highest thing below it."""
    n = H.shape[0]
    v = []
    k = max(1, int(r / 5))
    ri = max(1, int(r * 0.8))
    for y in range(-ri, ri + 1, k):
        for x in range(-ri, ri + 1, k):
            if x * x + y * y <= ri * ri:
                v.append(H[(int(cy) + y) % n, (int(cx) + x) % n])
    v = np.sort(np.array(v))
    return v[min(len(v) - 1, int(q * len(v)))]


@njit(cache=True)
def stone(H, C, W, cx, cy, r, z0, px, planes, col, grain, seed, kind):
    """A block with flat faces. planes: direction x, y, distance, steepness. All lengths in dots, heights in metres."""
    n = H.shape[0]
    R = int(r * 1.6) + 2
    for y in range(-R, R + 1):
        for x in range(-R, R + 1):
            z = 1e9
            for k in range(planes.shape[0]):
                a, b, d, s = planes[k]
                h = (d - (x * a + y * b)) * px * s
                if h < z:
                    z = h
            top = planes[0, 2] * px * planes[0, 3]
            z = min(z, planes[-1, 2])
            if z <= 0:
                continue
            i, j = (int(cy) + y) % n, (int(cx) + x) % n
            z += z0
            if z > H[i, j]:
                H[i, j] = z
                t = np.sin((x * 12.9898 + y * 78.233 + seed) * 1.0) * 43758.5453
                t = t - np.floor(t)
                u = np.sin(seed * 3.1 + (x * np.cos(seed) + y * np.sin(seed)) * 0.55 + np.sin(y * 0.21 + seed) * 1.7) * 0.5
                m = 1 + grain * ((t - 0.5) * 0.7 + u * 0.5)
                for c in range(3):
                    C[i, j, c] = col[c] * m
                W[i, j] = kind


@njit(cache=True)
def slab(H, C, W, cx, cy, hx, hy, turn, z0, thick, px, tx, ty, col, grain, seed, kind, chip):
    """Bricks, slates, boards and beams: a box, tilted, with chipped corners. grain > 0 runs along the long side."""
    n = H.shape[0]
    R = int(np.hypot(hx, hy)) + 2
    co, si = np.cos(turn), np.sin(turn)
    for y in range(-R, R + 1):
        for x in range(-R, R + 1):
            u, v = x * co + y * si, -x * si + y * co
            rag = chip * (np.sin(u * 0.9 + seed) + np.sin(v * 1.3 + seed * 2.1) + np.sin((u + v) * 2.3 + seed * 0.7)) * 0.33
            if abs(u) > hx + rag or abs(v) > hy + rag:
                continue
            if abs(u) / hx + abs(v) / hy > 1.86 - chip * 0.12 * (1 + np.sin(seed * 5)):
                continue
            z = z0 + thick + (u * tx + v * ty) * px
            i, j = (int(cy) + y) % n, (int(cx) + x) % n
            if z > H[i, j]:
                H[i, j] = z
                t = np.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453
                t = t - np.floor(t)
                f = np.sin(v * 1.9 + seed + np.sin(u * 0.05 + seed) * 2.0) * 0.5 + np.sin(v * 4.7 + seed * 3 + np.sin(u * 0.11) * 1.5) * 0.5
                m = 1 + grain * (f * 0.6 + (t - 0.5) * 0.5) + (t - 0.5) * 0.12
                for c in range(3):
                    C[i, j, c] = col[c] * m
                W[i, j] = kind


@njit(cache=True)
def blade(H, C, W, x, y, way, bend, length, z0, up, sag, wide, col, tip, kind):
    """A blade of grass, a stalk or a straw: a line that rises, bends over and gets thinner. All in dots, heights in metres."""
    n = H.shape[0]
    steps = max(2, int(length * 1.3))
    for k in range(steps):
        t = k / steps
        a = way + bend * t
        x += np.cos(a) * length / steps
        y += np.sin(a) * length / steps
        z = z0 + up * t - sag * t * t
        w = wide * (1 - t * 0.75)
        r = int(w + 0.5)
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                d = abs(-dx * np.sin(a) + dy * np.cos(a))
                if d > w * 0.5 + 0.35:
                    continue
                i, j = int(y + dy) % n, int(x + dx) % n
                if z > H[i, j]:
                    H[i, j] = z
                    m = 1 - 0.22 * (d / (w * 0.5 + 0.35)) * (1 if r else 0)
                    for c in range(3):
                        C[i, j, c] = (col[c] * (1 - t) + tip[c] * t) * m
                    W[i, j] = kind


class Sheet:
    def __init__(self, name, size, seed):
        self.name, self.size, self.px = name, size, size / N
        self.H = np.zeros((N, N))
        self.C = np.zeros((N, N, 3))
        self.W = np.zeros((N, N))
        self.rng = np.random.default_rng(seed)

    def noise(self, *waves):
        """Clouds without an edge. waves: (metres, strength)."""
        out = np.zeros((N, N))
        for size, k in waves:
            a = gaussian_filter(self.rng.standard_normal((N, N)), size / self.px * 0.35, mode='wrap')
            out += k * a / a.std()
        return out

    def ground(self, heights, *colours, mottle=((0.6, 1), (0.12, 0.6))):
        self.H += heights
        t = np.clip(0.5 + self.noise(*mottle) * 0.28, 0, 1)[..., None]
        self.C[:] = colours[0] * (1 - t) + colours[1] * t

    def place(self):
        return self.rng.uniform(0, N), self.rng.uniform(0, N)

    def stone(self, r, col, flat=1.0, grain=0.3, q=0.62, at=None, kind=1.0, sides=(5, 9)):
        g = self.rng
        x, y = at or self.place()
        R = r / self.px
        k = g.integers(*sides)
        base = g.uniform(0, 6.283)
        rows = []
        for i in range(k):
            a = base + 6.283 * (i + g.uniform(-0.3, 0.3)) / k
            rows.append((np.cos(a), np.sin(a), R * g.uniform(0.62, 1.05), g.uniform(0.7, 3.2) * flat))
        a = g.uniform(0, 6.283)
        # The upper face, leaning a little to one side.
        lean = g.uniform(0, 0.45)
        top = r * g.uniform(0.35, 0.8) * flat
        rows.append((np.cos(a), np.sin(a), top / max(lean, 0.02) / self.px, max(lean, 0.02)))
        rows.append((0.0, 0.0, 1e6, 1.0))
        p = np.array(rows)
        stone(self.H, self.C, self.W, x, y, R, rest(self.H, x, y, R, q) - r * 0.15, self.px, p, col * g.uniform(0.78, 1.2), grain, g.uniform(0, 99), kind)

    def slab(self, a, b, thick, col, tilt=0.25, grain=0.0, chip=1.0, q=0.7, at=None, kind=1.0, turn=None):
        g = self.rng
        x, y = at or self.place()
        r = min(np.hypot(a, b), max(a, b)) / self.px
        slab(self.H, self.C, self.W, x, y, a / self.px, b / self.px, g.uniform(0, 3.1416) if turn is None else turn, rest(self.H, x, y, r, q), thick, self.px,
             g.normal(0, tilt), g.normal(0, tilt), col * g.uniform(0.8, 1.18), grain, g.uniform(0, 99), kind, chip)

    def save(self, high, hollow=1.0, dust=None, much=0.0, slope=1.0):
        """high: metres that the height channel spans. hollow: how dark hollows are. dust: colour that gathers in them."""
        H, px = self.H, self.px
        deep = np.zeros((N, N))
        for r, k in ((0.012, 0.8), (0.035, 1.0), (0.1, 0.8), (0.28, 0.5)):
            s = max(r / px, 0.8)
            deep += k * np.clip((gaussian_filter(H, s, mode='wrap') - H) / (s * px), -0.4, 1.2)
        C = self.C.copy()
        if dust is not None:
            t = np.clip(deep * 0.55 + self.noise((0.5, 0.16), (0.1, 0.08)) + much - 0.3, 0, 1)[..., None]
            C = C * (1 - t) + dust * (1 + self.noise((0.03, 0.07), (0.3, 0.05)))[..., None] * t
        C *= np.clip(1 - 0.42 * hollow * np.clip(deep, -0.25, 1.7), 0.12, 1.2)[..., None]
        gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / (2 * px)
        gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) / (2 * px)
        gx, gy = np.clip(gx * slope, -2.2, 2.2), np.clip(gy * slope, -2.2, 2.2)
        l = np.sqrt(gx * gx + gy * gy + 1)
        low = np.quantile(H, 0.002)
        # Row 0 is at the top of a picture and at the bottom of a texture.
        form = np.dstack([-gx / l * 0.5 + 0.5, -gy / l * 0.5 + 0.5, np.clip((H - low) / high, 0, 1)])
        out = 'public/textures/' + self.name
        Image.fromarray((np.clip(C, 0, 1) ** (1 / 2.2) * 255 + 0.5).astype(np.uint8)[::-1]).save(out + '.webp', quality=86, method=6)
        Image.fromarray((np.clip(form, 0, 1) * 255 + 0.5).astype(np.uint8)[::-1]).save(out + '-form.webp', quality=88, method=6)
        TABLE[self.name] = [self.size, high, *(round(float(v), 4) for v in C.mean((0, 1))), round(float(np.clip(H - low, 0, high).mean()), 4)]
        print(self.name, 'mean colour', np.round(C.mean((0, 1)), 3), 'height mean', round(float(np.clip((H - low), 0, high).mean()), 3), 'of', round(float(H.max() - low), 2))
        return C, form


MASONRY = [K(158, 147, 124), K(142, 131, 110), K(124, 117, 104), K(110, 106, 99), K(168, 158, 136), K(134, 120, 98)]
BRICK = [K(138, 98, 80), K(124, 86, 70), K(150, 112, 92)]
SLATE = [K(74, 76, 80), K(88, 88, 88), K(66, 69, 75)]
TILE = [K(140, 98, 78), K(126, 88, 70)]
PLASTER = [K(196, 188, 170), K(184, 172, 148), K(176, 170, 158)]
OLD_WOOD = [K(112, 94, 72), K(86, 72, 56), K(128, 112, 90), K(46, 42, 39)]


def rubble():
    """What a stone house leaves when it falls: walls of field stone in clay and lime, some brick from chimneys, slates, tiles, laths, plaster, dust."""
    s = Sheet('rubble', 8.0, 44)
    g = s.rng
    s.ground(s.noise((1.6, 0.05), (0.5, 0.02)), K(150, 138, 116), K(128, 116, 96))
    pick = lambda c: c[g.integers(len(c))]
    for _ in range(26000):
        s.stone(g.uniform(0.008, 0.028), pick(MASONRY) if g.random() < 0.8 else pick(BRICK + PLASTER), q=0.5, sides=(4, 7))
    sizes = np.sort(0.05 * (1 - g.uniform(0, 0.988, 3300)) ** (-0.46))
    order = np.argsort(sizes * g.uniform(0.5, 1.5, len(sizes)))
    jobs = [('stone', min(sizes[i], 0.34)) for i in order]
    mixed = [('brick', 0)] * 210 + [('slate', 0)] * 820 + [('tile', 0)] * 130 + [('plaster', 0)] * 420 + [('lath', 0)] * 430 + [('board', 0)] * 46
    spots = np.sort(g.uniform(0.15, 1.0, len(mixed)))
    g.shuffle(mixed)
    for k, m in zip((spots * len(jobs)).astype(int)[::-1], mixed):
        jobs.insert(k, m)
    # Slates and laths lie in drifts, where a roof has slid down.
    drift = [(g.uniform(0, N), g.uniform(0, N), g.uniform(0.35, 0.9) / s.px) for _ in range(9)]
    near = lambda: (lambda d: (d[0] + g.normal(0, d[2]), d[1] + g.normal(0, d[2])))(drift[g.integers(len(drift))]) if g.random() < 0.72 else s.place()
    for kind, r in jobs:
        if kind == 'stone':
            s.stone(r, pick(MASONRY), flat=g.uniform(0.7, 1.1), q=g.uniform(0.45, 0.75))
        elif kind == 'brick':
            s.slab(0.11 * g.choice([1, 1, 0.6]), 0.054, 0.06, pick(BRICK), tilt=0.3, chip=1.2)
        elif kind == 'slate':
            s.slab(g.uniform(0.08, 0.17), g.uniform(0.05, 0.11), 0.012, pick(SLATE), tilt=0.22, chip=2.2, at=near(), q=0.8)
        elif kind == 'tile':
            s.slab(g.uniform(0.06, 0.13), g.uniform(0.05, 0.09), 0.02, pick(TILE), tilt=0.3, chip=1.8)
        elif kind == 'plaster':
            s.stone(g.uniform(0.05, 0.16), pick(PLASTER), flat=0.28, grain=0.1, q=0.7)
        elif kind == 'lath':
            s.slab(g.uniform(0.15, 0.7), 0.014, 0.012, pick(OLD_WOOD), tilt=0.1, grain=0.35, chip=0.5, at=near(), q=0.85)
        else:
            s.slab(g.uniform(0.3, 1.1), g.uniform(0.04, 0.08), 0.03, pick(OLD_WOOD), tilt=0.12, grain=0.5, chip=1.0, q=0.85)
    return s.save(0.7, dust=K(172, 160, 138), much=0.10)


def swirl(s, *waves):
    """Directions that change slowly from place to place: how wind, rain and feet have combed the grass."""
    return s.noise(*waves), s.noise(*waves)


def grass():
    """Pasture, bitten short: dense young grass, yellow old blades, clover, plantain, a little earth."""
    s = Sheet('grass', 5.0, 7)
    g = s.rng
    s.ground(s.noise((0.5, 0.004), (0.1, 0.002)), K(70, 80, 42), K(86, 84, 54), mottle=((0.3, 1), (0.05, 0.8)))
    wx, wy = swirl(s, (0.8, 1.0), (0.2, 0.5))
    rich, dry = s.noise((0.55, 1.0), (0.16, 0.6)), s.noise((0.7, 1.0), (0.22, 0.6))
    greens = [K(96, 116, 54), K(82, 104, 48), K(112, 126, 62), K(72, 94, 46)]
    for k in range(92000):
        x, y = s.place()
        i, j = int(y) % N, int(x) % N
        if g.random() > 0.92 + 0.22 * rich[i, j]:
            continue
        way = np.arctan2(wy[i, j], wx[i, j]) + g.normal(0, 1.1)
        old = g.random() < 0.10 + 0.10 * max(0, dry[i, j])
        col = K(168, 154, 104) if old else greens[g.integers(4)] * (1 + 0.12 * rich[i, j])
        col = col * g.uniform(0.75, 1.2)
        long = g.uniform(0.03, 0.075) * (1 + 0.25 * rich[i, j])
        blade(s.H, s.C, s.W, x, y, way, g.normal(0, 0.8), long / s.px, s.H[i, j], long * g.uniform(0.5, 0.95), long * 0.5, g.uniform(0.6, 1.3), col, col * 1.12 + (0.012, 0.012, 0.004), 1.0)
        if k % 11 == 0 and rich[i, j] > 0.3:
            # Clover: three round leaves on a stalk, all at one height.
            z = s.H[i, j] + 0.012
            c = K(78, 108, 58) * g.uniform(0.85, 1.2)
            t = g.uniform(0, 6.28)
            for q in range(3):
                a = t + q * 2.094
                blade(s.H, s.C, s.W, x, y, a, 0, 0.012 / s.px, z, 0.004, 0, 2.2, c, c * 1.15, 2.0)
        if k % 900 == 0:
            for q in range(9):
                a = q * 0.698 + g.normal(0, 0.15)
                c = K(84, 104, 58) * g.uniform(0.85, 1.15)
                blade(s.H, s.C, s.W, x, y, a, g.normal(0, 0.3), g.uniform(0.05, 0.08) / s.px, s.H[i, j] + 0.01, 0.02, 0.03, 4.0, c, c * 1.1, 3.0)
    return s.save(0.12, hollow=1.15, slope=0.6)


def meadow():
    """Long grass in June, leaning over in every direction, with seed heads, before the first cut."""
    s = Sheet('meadow', 6.0, 8)
    g = s.rng
    s.ground(s.noise((0.6, 0.02), (0.15, 0.01)), K(66, 66, 38), K(80, 74, 48))
    wx, wy = swirl(s, (1.1, 1.0), (0.35, 0.8))
    rich = s.noise((0.8, 1.0), (0.2, 0.7))
    cols = [K(118, 122, 64), K(136, 132, 78), K(98, 110, 54), K(156, 146, 96), K(86, 102, 50)]
    for k in range(64000):
        x, y = s.place()
        i, j = int(y) % N, int(x) % N
        way = np.arctan2(wy[i, j], wx[i, j]) + g.normal(0, 0.55)
        long = g.uniform(0.14, 0.42) * (1 + 0.2 * rich[i, j])
        col = cols[g.integers(5)] * g.uniform(0.7, 1.2)
        z = s.H[i, j] * 0.72
        ripe = g.random() < 0.16
        blade(s.H, s.C, s.W, x, y, way, g.normal(0, 0.6), long / s.px, z, long * g.uniform(0.35, 0.75), long * g.uniform(0.1, 0.4), g.uniform(0.7, 1.4), col * 0.8, K(186, 170, 122) if ripe else col * 1.15, 1.0)
        if ripe:
            a = way + 0.2
            blade(s.H, s.C, s.W, x + np.cos(way) * long / s.px * 0.8, y + np.sin(way) * long / s.px * 0.8, a, 0, 0.07 / s.px, z + long * 0.5, 0.02, 0.02, 2.0, K(168, 150, 104), K(190, 174, 128), 2.0)
    return s.save(0.55, hollow=0.95, slope=0.32)


def wheat():
    """Ripening wheat, drilled in rows 17 cm apart, ears bent over, some laid down by rain."""
    s = Sheet('wheat', 5.1, 9)
    g = s.rng
    s.ground(s.noise((0.4, 0.01),), K(74, 60, 36), K(98, 80, 48))
    wx, wy = swirl(s, (1.4, 1.0), (0.4, 0.45))
    lift = s.noise((1.0, 0.05), (0.25, 0.03))
    rows = 30
    for k in range(17000):
        r = g.integers(rows)
        x = ((r + 0.5) / rows * s.size + g.normal(0, 0.022)) / s.px
        y = g.uniform(0, N)
        i, j = int(y) % N, int(x) % N
        way = np.arctan2(wy[i, j] + 0.7, wx[i, j] + 0.5) + g.normal(0, 0.5)
        up = 0.62 + lift[i, j] + g.normal(0, 0.05)
        reach = g.uniform(0.05, 0.16) / s.px
        c = [K(176, 152, 84), K(190, 166, 98), K(158, 140, 78), K(146, 138, 76)][g.integers(4)] * g.uniform(0.78, 1.15)
        if k % 3 == 0:
            blade(s.H, s.C, s.W, x, y, g.uniform(0, 6.28), g.normal(0, 0.7), g.uniform(0.10, 0.24) / s.px, up * g.uniform(0.45, 0.8), 0.06, 0.12, 1.5, K(150, 138, 82) * 0.8, K(176, 158, 100), 1.0)
        blade(s.H, s.C, s.W, x, y, way, 0, reach, up - 0.12, 0.12, 0, 0.8, c * 0.75, c, 1.0)
        ex, ey = x + np.cos(way) * reach, y + np.sin(way) * reach
        blade(s.H, s.C, s.W, ex, ey, way + g.normal(0, 0.3), g.normal(0, 0.4), g.uniform(0.07, 0.10) / s.px, up, 0.02, 0.05, 2.7, c * 1.05, c * 1.25, 2.0)
    return s.save(0.9, hollow=0.8, slope=0.22)


def soil():
    """Turned earth: clods in all sizes, crumbs, small stones, roots."""
    s = Sheet('soil', 5.0, 10)
    g = s.rng
    s.ground(s.noise((0.7, 0.02), (0.15, 0.01)), K(118, 98, 70), K(98, 80, 56))
    for _ in range(15000):
        s.stone(g.uniform(0.008, 0.022), K(116, 96, 68) * g.uniform(0.8, 1.2), flat=1.1, grain=0.35, sides=(4, 7))
    sizes = np.sort(0.026 * (1 - g.uniform(0, 0.985, 2300)) ** (-0.40))
    for r in sizes[np.argsort(sizes * g.uniform(0.4, 1.6, len(sizes)))]:
        s.stone(min(r, 0.15), K(112, 92, 64) * g.uniform(0.82, 1.22), flat=0.95, grain=0.4, q=0.45, sides=(6, 11))
    for _ in range(420):
        s.stone(g.uniform(0.012, 0.035), K(150, 138, 116), flat=0.9, q=0.75)
    for _ in range(900):
        x, y = s.place()
        c = K(150, 128, 92) * g.uniform(0.7, 1.1)
        blade(s.H, s.C, s.W, x, y, g.uniform(0, 6.28), g.normal(0, 2), g.uniform(0.04, 0.16) / s.px, s.H[int(y) % N, int(x) % N] + 0.004, 0.005, 0.008, 0.7, c, c, 3.0)
    return s.save(0.28, hollow=0.95, dust=K(136, 116, 86), much=-0.10)


def gravel():
    """The surface of a country road: broken stone rolled into clay, dust, straw that fell from a cart."""
    s = Sheet('gravel', 5.0, 11)
    g = s.rng
    s.ground(s.noise((0.9, 0.004), (0.2, 0.002)), K(170, 150, 118), K(152, 132, 102), mottle=((0.8, 1), (0.1, 0.5), (0.02, 0.3)))
    cols = [K(172, 160, 136), K(150, 138, 116), K(130, 122, 108), K(186, 176, 152), K(140, 118, 94)]
    for _ in range(22000):
        s.stone(g.uniform(0.004, 0.011), cols[g.integers(5)], flat=0.7, grain=0.12, q=0.35, sides=(4, 7))
    dense = s.noise((0.6, 1.0), (0.15, 0.7))
    for _ in range(5200):
        x, y = s.place()
        if dense[int(y) % N, int(x) % N] < g.normal(0, 0.7):
            continue
        s.stone(g.uniform(0.010, 0.036) * g.uniform(0.7, 1.15), cols[g.integers(5)], flat=0.7, grain=0.16, q=0.45, at=(x, y))
    for _ in range(260):
        x, y = s.place()
        c = K(186, 168, 118) * g.uniform(0.8, 1.1)
        blade(s.H, s.C, s.W, x, y, g.uniform(0, 6.28), g.normal(0, 0.4), g.uniform(0.04, 0.16) / s.px, s.H[int(y) % N, int(x) % N] + 0.006, 0.002, 0.004, 0.8, c, c, 3.0)
    return s.save(0.06, hollow=0.9, dust=K(172, 152, 120), much=-0.06)


def litter():
    """Forest floor: brown leaves of many years, twigs, moss, ivy and a few ferns."""
    s = Sheet('litter', 5.0, 12)
    g = s.rng
    s.ground(s.noise((0.6, 0.015), (0.15, 0.01)), K(76, 62, 42), K(58, 48, 34))
    cols = [K(128, 98, 62), K(106, 80, 52), K(146, 118, 78), K(88, 68, 46), K(118, 104, 72)]
    for k in range(15000):
        c = cols[g.integers(5)]
        s.slab(g.uniform(0.018, 0.045), g.uniform(0.012, 0.026), 0.003, c, tilt=0.35, grain=0.12, chip=1.6, q=0.8)
        if k % 26 == 0:
            s.slab(g.uniform(0.05, 0.38), g.uniform(0.003, 0.008), 0.008, K(98, 84, 66), tilt=0.1, grain=0.3, chip=0.3, q=0.9)
    moss = s.noise((0.5, 1.0), (0.12, 0.5))
    for k in range(9000):
        x, y = s.place()
        i, j = int(y) % N, int(x) % N
        if moss[i, j] < 0.7:
            continue
        c = K(70, 92, 44) * g.uniform(0.75, 1.3)
        a = g.uniform(0, 6.28)
        for q in range(3):
            blade(s.H, s.C, s.W, x, y, a + (q - 1) * 0.8, 0, 0.032 / s.px, s.H[i, j] + 0.012, 0.008, 0.01, 2.6, c, c * 1.15, 2.0)
    return s.save(0.16, hollow=1.0, slope=0.7)


def straw():
    """Hay and straw, thrown on a heap: stalks in all directions, bleached above, brown below."""
    s = Sheet('straw', 3.0, 13)
    g = s.rng
    s.ground(s.noise((0.4, 0.004), (0.1, 0.003)), K(108, 88, 54), K(84, 68, 42))
    wx, wy = swirl(s, (0.5, 1.0), (0.15, 0.6))
    cols = [K(178, 158, 106), K(196, 178, 126), K(156, 138, 88), K(140, 128, 80), K(170, 160, 104)]
    for k in range(30000):
        x, y = s.place()
        i, j = int(y) % N, int(x) % N
        way = np.arctan2(wy[i, j], wx[i, j]) + g.normal(0, 0.9)
        c = cols[g.integers(5)] * g.uniform(0.65, 1.15)
        blade(s.H, s.C, s.W, x, y, way, g.normal(0, 0.5), g.uniform(0.08, 0.34) / s.px, s.H[i, j] * 0.93, g.uniform(0.0, 0.03), 0.02, g.uniform(0.9, 1.9), c, c * 1.1, 1.0)
    return s.save(0.22, hollow=0.8, slope=0.6)


ALL = {f.__name__: f for f in (rubble, grass, meadow, wheat, soil, gravel, litter, straw)}

if __name__ == '__main__':
    for name in sys.argv[1:] or ALL:
        ALL[name]()
    # What the game must know about each picture.
    path = 'src/render/ground/looks.json'
    try:
        known = json.load(open(path))
    except FileNotFoundError:
        known = {}
    known.update(TABLE)
    open(path, 'w').write('{\n' + ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in known.items()) + '\n}\n')
