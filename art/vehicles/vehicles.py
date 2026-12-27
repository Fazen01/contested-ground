"""Tanks, half-tracks and guns.  python art/vehicles/vehicles.py [east] [name ...] [picture]   ->  public/models/vehicles.bin or vehicles-east.bin
Forward is +y, up is +z, the ground is z = 0. Sizes from the usual published dimensions. Parts: 0 hull, 1 turret, 2 gun,
3 to 66 track links, 70 and more wheels."""
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'men'))
from kit import *  # noqa: E402,F403
from pack import Pack, skin_over, thin  # noqa: E402

PAINT, STEEL, WOOD, RUBBER, TRACK, CANVAS, DARK, STAR, PACKS, GLASS, INSIDE, RUST, PLATE = 8, 9, 10, 11, 6, 12, 2, 15, 7, 1, 3, 4, 13  # PLATE: painted, but without Zimmerit
HULL, TURRET, GUN = 0, 1, 2
fresh()


def loft(sections, mat=PAINT, cap=True):
    """Skin over outlines with the same number of points: list of (points as (x, y, z))."""
    n = len(sections[0])
    v = [p for s in sections for p in s]
    f = []
    for l in range(len(sections) - 1):
        for i in range(n):
            j = (i + 1) % n
            f.append((l * n + i, l * n + j, (l + 1) * n + j, (l + 1) * n + i))
    if cap:
        f.append(tuple(range(n - 1, -1, -1)))
        f.append(tuple((len(sections) - 1) * n + i for i in range(n)))
    m = Mesh(v, f, mat)
    c = m.v.mean(0)
    nn = normals(m)
    if ((m.v - c) * nn).sum() < 0:
        m.flip()
    return m


def rounded(w, l, r, n=4, taper_front=0.0, cy=0.0):
    """Outline of a rectangle with round corners, seen from above."""
    pts = []
    for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            x = sx * (w / 2 - r) + math.cos(a) * r
            y = sy * (l / 2 - r) + math.sin(a) * r
            pts.append((x * (1 - taper_front * max(y / (l / 2), 0)), y + cy))
    return pts


def rise(outline, levels, mat=PAINT):
    """Outline pulled upwards: levels = list of (z, scale x, scale y, shift y)."""
    o = np.array(outline)
    c = o.mean(0)
    return loft([[((x - c[0]) * sx + c[0], (y - c[1]) * sy + c[1] + dy, z) for x, y in o] for z, sx, sy, dy in levels], mat)


def cross_hull(stations, mat=PAINT):
    """Hull from slices along y: list of (y, half width low, half width high, z low, z high, corner)."""
    s = []
    for y, wl, wh, z0, z1, r in stations:
        s.append([(-wl + r * 0.5, y, z0), (wl - r * 0.5, y, z0), (wl, y, z0 + r * 0.5), (wh, y, z1 - r), (wh - r * 0.35, y, z1 - r * 0.35), (wh - r, y, z1),
                  (-wh + r, y, z1), (-wh + r * 0.35, y, z1 - r * 0.35), (-wh, y, z1 - r), (-wl, y, z0 + r * 0.5)])
    return loft(s, mat)


AXLES, STEP = [], [0.0]


def turning(pieces, y, z, r):
    """Marks pieces that turn around an axle. Parts from 70 on are wheels, 3 to 66 are track links with their direction of travel."""
    if [y, z, r] not in AXLES:
        AXLES.append([y, z, r])
    for p in pieces:
        p.part = 70 + AXLES.index([y, z, r])
    return pieces


def wheel(x, y, z, r, w, holes=0, hub=0.35, tyre=True, dish=0.4):
    s = 1 if x > 0 else -1
    p = [(r * 0.98, -w / 2), (r, -w / 2 + 0.01), (r, w / 2 - 0.01), (r * 0.98, w / 2)]
    m = [lathe(p, 18, RUBBER if tyre else TRACK, 'x').move((x, y, z))]
    m.append(lathe([(r * 0.86, -0.004), (r * 0.85, 0.014), (r * 0.80, 0.014), (r * 0.78, 0.002), (r * hub, 0.012 - w * dish * 0.4), (r * hub, 0.03), (r * hub * 0.72, 0.05), (r * hub * 0.5, 0.05), (r * hub * 0.46, 0.066), (0.01, 0.07)], 18, PAINT, 'z', close=False).turn('y', 90 * s).move((x + s * w / 2, y, z)))
    nuts = 8 if r > 0.3 else 6 if r > 0.16 else 0
    for k in range(nuts):
        a = 2 * math.pi * k / nuts
        m.append(lathe([(0.013, 0), (0.011, 0.014)], 6, STEEL).turn('y', 90 * s).move((x + s * (w / 2 + 0.048), y + math.cos(a) * r * hub * 0.6, z + math.sin(a) * r * hub * 0.6)))
    for k in range(holes):
        a = 2 * math.pi * k / holes
        m.append(lathe([(r * 0.12, 0), (r * 0.12, 0.004)], 8, DARK).turn('y', 90 * s).move((x + s * (w / 2 + 0.008), y + math.cos(a) * r * 0.6, z + math.sin(a) * r * 0.6)))
    return turning(m, y, z, r)


def loop(points, step):
    """Even steps along a closed way around the wheels, in (y, z)."""
    p = np.array(points + [points[0]], float)
    d = np.linalg.norm(np.diff(p, axis=0), axis=1)
    total = d.sum()
    n = int(round(total / step))
    out = []
    for k in range(n):
        s = total * k / n
        i = 0
        while s > d[i]:
            s -= d[i]
            i += 1
        t = (p[i + 1] - p[i]) / d[i]
        out.append((p[i] + t * s, t))
    STEP[0] = total / n
    return out


def arc(cy, cz, r, a0, a1, n=6):
    return [(cy + math.cos(math.radians(a0 + (a1 - a0) * k / n)) * r, cz + math.sin(math.radians(a0 + (a1 - a0) * k / n)) * r) for k in range(n + 1)]


def track(x, wide, way, step=0.15, thick=0.05, horn=True):
    """Every link: a plate, a rib across, the two pin joints, and the guide tooth on the inside."""
    m = []
    for (y, z), (ty, tz) in loop(way, step):
        a = math.degrees(math.atan2(tz, ty))
        l = [box((wide, step * 0.84, thick * 0.8), TRACK).tint(0.95, 0.92, 0.88), box((wide * 0.97, step * 0.2, thick * 1.75), TRACK).tint(1.3, 1.2, 1.1)]
        l += [box((wide * 0.2, step * 1.04, thick), TRACK).move((q * wide * 0.33, 0, 0)).tint(1.05, 1.0, 0.95) for q in (-1, 1)]
        if horn:
            l.append(box((0.035, step * 0.34, 0.085), TRACK, taper=0.6).move((0, 0, thick * 0.5 + 0.035)).tint(1.2, 1.1, 1.0))
        m.append(join(l).turn('x', a).move((x, y, z)))
        m[-1].part = 3 + int(round(a / 360 * 64)) % 64
    return m


def hatch(x, y, z, r, open_=False):
    p = [lathe([(r * 1.1, 0), (r * 1.1, 0.012), (r * 1.02, 0.014), (r, 0.032), (r * 0.9, 0.045), (0.01, 0.05)], 20, PAINT, close=False), box((r * 0.5, 0.07, 0.05), PAINT, 0.01).move((0, -r * 1.05, 0.022)), tube([(-0.05, r * 0.55, 0.046), (-0.045, r * 0.55, 0.075), (0.045, r * 0.55, 0.075), (0.05, r * 0.55, 0.046)], 0.008, 5, PAINT)] if r > 0.05 else [lathe([(r, 0), (r, 0.03), (0.01, 0.05)], 8, PAINT, close=False)]
    if open_:
        p = [lathe([(r, 0), (r, 0.05), (r * 0.86, 0.05), (r * 0.86, -0.12), (0.01, -0.12)], 14, DARK, close=False), lathe([(r * 0.95, 0), (r * 0.95, 0.03), (0.01, 0.035)], 14, PAINT, close=False).turn('x', 78).move((0, -r, r * 0.95))]
    return join(p).move((x, y, z))


def grille(x, y, z, w, l, n, along='x'):
    m = [box((w, l, 0.02), DARK).move((x, y, z))]
    for k in range(n):
        t = (k + 0.5) / n - 0.5
        m.append(box((w, l / n * 0.5, 0.03), PAINT).move((x, y + t * l, z + 0.008)) if along == 'x' else box((w / n * 0.5, l, 0.03), PAINT).move((x + t * w, y, z + 0.008)))
    return m


def bars(w, r=0.028):
    return tube(w, r, 6, PAINT)


def barrel(y0, y1, r0, r1, z, brake=None, x=0.0):
    p = [tube([(x, y0, z), (x, y0 + (y1 - y0) * 0.35, z), (x, y1, z)], [r0, (r0 + r1) / 2 * 1.02, r1], 12, PLATE), lathe([(r1 * 0.72, 0), (r1 * 0.72, 0.004)], 10, DARK).turn('x', -90).move((x, y1 + 0.002, z))]
    if brake:
        # Two flared rings, and between them the openings through which the gas escapes to both sides. A web above and below holds them together.
        l, r = brake
        ring = lambda a, b, k0, k1: lathe([(r1 * 0.9, a), (r * k0, a), (r * k1, (a * 0.45 + b * 0.55)), (r * k1, b), (r1 * 0.8, b)], 14, PLATE, close=False).turn('x', -90).move((x, y1 - l, z))
        p += [ring(0.0, l * 0.13, 0.72, 0.80), ring(l * 0.33, l * 0.55, 0.78, 1.0), ring(l * 0.78, l * 1.0, 0.74, 0.94), tube([(x, y1 - l * 0.9, z), (x, y1 - l * 0.1, z)], r1 * 0.92, 10, PLATE)]
        p += [box((r * 0.95, l * 0.94, r * 0.3), PLATE, 0.008).move((x, y1 - l * 0.5, z + q * r * 0.66)) for q in (-1, 1)]
    return p


def bevelled(m, width=0.013):
    """Cuts the edges of armour plates. The narrow cut faces are rubbed bright, which is what draws the shape of a real tank."""
    coat = int(m.mat[0])
    if np.any(m.mat != coat) or coat not in (PAINT, PLATE) or np.ptp(m.v, axis=0).max() < 0.42 or len(m.f) > 90:
        return [m]
    r = modify(Mesh(m.v, m.f, coat), 'BEVEL', width=width, segments=1, limit_method='ANGLE', angle_limit=math.radians(28))
    wide, thin_ = [], []
    for q in r.f:
        p = r.v[list(q)]
        area = np.linalg.norm(sum(np.cross(p[i] - p[0], p[i + 1] - p[0]) for i in range(1, len(q) - 1))) / 2
        edge = sum(np.linalg.norm(p[i] - p[i - 1]) for i in range(len(q)))
        (thin_ if area < edge * width * 0.75 else wide).append(q)
    out = [Mesh(r.v, wide, coat, None, np.ones((len(r.v), 3)) * m.paint.mean(0))]
    if thin_:
        out.append(Mesh(r.v, thin_, coat, None, np.ones((len(r.v), 3)) * m.paint.mean(0) * 1.22))
    for o in out:
        used = sorted({i for q in o.f for i in q})
        back = {i: k for k, i in enumerate(used)}
        o.v, o.mat, o.paint = o.v[used], o.mat[used], o.paint[used]
        o.f = [tuple(back[i] for i in q) for q in o.f]
    return out


def bolts(points, r=0.014, axis='z', up=1):
    m = []
    for x, y, z in points:
        b = lathe([(r, 0), (r, r * 0.8), (r * 0.6, r * 1.1)], 6, PAINT)
        m.append((b.turn('y', 90 * up) if axis == 'x' else b.turn('x', -90 * up) if axis == 'y' else b).move((x, y, z)))
    return m


def cable(path, r=0.017):
    """Steel tow rope with an eye at each end."""
    p = np.array(path, float)
    t = np.linspace(0, len(p) - 1, (len(p) - 1) * 5 + 1)
    c = np.stack([np.interp(t, range(len(p)), p[:, k]) for k in range(3)], 1)
    for _ in range(3):
        c[1:-1] = (c[:-2] + c[1:-1] * 2 + c[2:]) / 4
    m = [tube(c, r, 7, STEEL).tint(1.05, 0.95, 0.85)]
    for e, q in ((c[0], c[1]), (c[-1], c[-2])):
        d = (e - q) / np.linalg.norm(e - q)
        s_ = np.cross(d, (0, 0, 1))
        s_ /= np.linalg.norm(s_) + 1e-9
        m.append(tube([e, e + d * 0.05 + s_ * 0.035, e + d * 0.12 + s_ * 0.035, e + d * 0.16, e + d * 0.12 - s_ * 0.035, e + d * 0.05 - s_ * 0.035, e], r * 0.85, 6, STEEL))
    return m


def links(x, y, z, count, wide, step=0.15, face=None):
    """Spare track links on the armour. face: turns the row from lying flat."""
    m = []
    for k in range(count):
        o = (k - (count - 1) / 2) * step
        l = [box((wide, step * 0.86, 0.045), TRACK).tint(1.1, 0.95, 0.85), box((wide * 0.96, 0.03, 0.075), TRACK).tint(1.35, 1.15, 1.0), box((0.05, 0.05, 0.11), TRACK).move((0, 0, 0.03))]
        l += [box((0.045, step * 1.02, 0.05), TRACK).move((q * wide * 0.36, 0, 0)) for q in (-1, 1)]
        m.append(join(l).move((0, o, 0)))
    j = join(m)
    if face:
        for axis, deg in face:
            j.turn(axis, deg)
    return [j.move((x, y, z))]


def shovel(x, y, z, l=1.05):
    return [tube([(x, y - l / 2, z), (x, y + l * 0.28, z)], 0.017, 7, WOOD), tube([(x, y + l * 0.26, z), (x, y + l * 0.36, z)], 0.02, 7, STEEL), box((0.17, l * 0.24, 0.012), STEEL, 0.004).move((x, y + l * 0.42, z)), box((0.13, 0.03, 0.03), WOOD, 0.008).move((x, y - l / 2, z))] + clamps(x, y, z, l * 0.6)


def axe(x, y, z, l=0.8):
    return [tube([(x, y - l / 2, z), (x, y + l / 2, z)], 0.016, 7, WOOD), box((0.19, 0.075, 0.03), STEEL, 0.008).move((x + 0.05, y + l * 0.44, z))] + clamps(x, y, z, l * 0.5)


def crowbar(x, y, z, l=1.5):
    return [tube([(x, y - l / 2, z), (x, y + l / 2 - 0.06, z), (x + 0.02, y + l / 2, z + 0.03)], 0.013, 6, STEEL).tint(1.2, 1.1, 1.0)] + clamps(x, y, z, l * 0.6)


def clamps(x, y, z, l):
    return [box((0.055, 0.028, 0.045), PAINT, 0.004).move((x, y + q * l / 2, z)) for q in (-1, 1)]


def lamp(x, y, z, r=0.075, guard=True):
    m = [lathe([(r * 0.45, -0.09), (r * 0.9, -0.05), (r, 0.0), (r * 0.93, 0.012)], 12, PAINT, 'y').turn('z', 180).move((x, y, z)), lathe([(r * 0.88, 0), (r * 0.7, 0.012), (0.01, 0.018)], 12, GLASS, close=False).turn('x', -90).move((x, y + 0.004, z)), tube([(x, y - 0.03, z - r), (x, y - 0.03, z - r - 0.06)], 0.012, 5, PAINT)]
    if guard:
        m += [tube([(x + q * r * 1.35, y - 0.05, z - r * 1.3), (x + q * r * 1.35, y + 0.05, z + r * 0.7), (x + q * r * 0.4, y + 0.02, z + r * 1.6), (x + q * r * 0.4, y - 0.1, z + r * 1.6)], 0.008, 5, PAINT) for q in (-1, 1)]
    return m


def hooks(points):
    """Rings for lifting."""
    return [tube([(x - 0.045, y, z), (x - 0.04, y, z + 0.055), (x, y, z + 0.075), (x + 0.04, y, z + 0.055), (x + 0.045, y, z)], 0.012, 6, PAINT) for x, y, z in points]


def scope(x, y, z, a=0):
    """Hooded periscope on a hatch or roof."""
    return [box((0.17, 0.11, 0.07), PAINT, 0.012).turn('z', a).move((x, y, z + 0.035)), box((0.13, 0.012, 0.035), GLASS).turn('z', a).move((x - math.sin(math.radians(a)) * 0.057, y + math.cos(math.radians(a)) * 0.057, z + 0.04)).tint(0.35, 0.4, 0.45)]


def jerrycan(x, y, z, a=0):
    c = [box((0.165, 0.345, 0.43), PACKS, 0.03).move((0, 0, 0.215))] + [box((0.172, 0.24, 0.02), PACKS).turn('x', q * 42).move((0, 0, 0.21)) for q in (-1, 1)]
    c += [tube([(k * 0.05, -0.09, 0.425), (k * 0.05, -0.08, 0.47), (k * 0.05, 0.06, 0.47), (k * 0.05, 0.07, 0.425)], 0.009, 5, PACKS) for k in (-1, 0, 1)] + [lathe([(0.035, 0), (0.035, 0.035), (0.01, 0.04)], 8, PACKS).move((0, 0.125, 0.425))]
    return join(c).turn('z', a).move((x, y, z)).tint(0.8, 0.85, 0.75)


def bundle(x, y, z, l, r, a=0, tone=1.0):
    m = lathe([(r * 0.6, -l / 2), (r, -l / 2 + 0.03), (r * 1.03, 0), (r, l / 2 - 0.03), (r * 0.6, l / 2)], 10, CANVAS, 'x').turn('z', a).move((x, y, z + r * 0.9))
    return m.tint(tone, tone, tone)


def shell(x, y, z, l=0.62, r=0.046, up=True):
    """A round for the gun: brass case, painted nose."""
    m = [lathe([(r * 1.08, 0), (r * 1.08, 0.012), (r, 0.018), (r * 0.94, l * 0.62), (r * 0.80, l * 0.68)], 10, STEEL).tint(3.4, 2.5, 1.1), lathe([(r * 0.78, l * 0.66), (r * 0.78, l * 0.80), (r * 0.5, l * 0.93), (0.006, l)], 10, PACKS).tint(0.55, 0.6, 0.5)]
    return [(q if up else q.turn('x', -90)).move((x, y, z)) for q in m]


def stow(x0, x1, y, z, seed, deep=0.34):
    """What a crew lives out of: bedrolls, crates, packs, cans, a helmet, lashed down side by side and never the same way twice."""
    rng = np.random.default_rng(seed)
    m, x = [], x0
    while x < x1 - 0.16:
        kind = rng.choice(['roll', 'crate', 'pack', 'can', 'ammo', 'roll', 'helmet'])
        a, t = rng.uniform(-7, 7), rng.uniform(0.8, 1.15)
        if kind == 'roll':
            l = min(rng.uniform(0.5, 0.8), x1 - x)
            m += [bundle(x + l / 2, y + rng.uniform(-0.05, 0.05), z, l * 0.96, rng.uniform(0.10, 0.14), a, t)] + [tube([(x + l * k, y - 0.13, z + 0.02), (x + l * k, y - 0.11, z + 0.21), (x + l * k, y + 0.11, z + 0.21), (x + l * k, y + 0.13, z + 0.02)], 0.009, 4, CANVAS).tint(0.55, 0.5, 0.42) for k in (0.25, 0.75)]
        elif kind == 'crate':
            l = 0.44
            m += [box((0.42, deep * 0.8, 0.24), WOOD, 0.008).tint(t, t, t).turn('z', a).move((x + l / 2, y, z + 0.12))] + [box((0.03, deep * 0.84, 0.26), WOOD, 0.004).tint(t * 0.72, t * 0.72, t * 0.72).turn('z', a).move((x + l / 2 + q, y, z + 0.12)) for q in (-0.13, 0.13)]
        elif kind == 'pack':
            l = 0.36
            m += [box((0.32, deep * 0.72, 0.20), PACKS, 0.05).tint(t, t, t * 0.9).turn('z', a).move((x + l / 2, y, z + 0.10)), box((0.15, 0.06, 0.12), PACKS, 0.02).tint(t * 0.85, t * 0.85, t * 0.8).turn('z', a).move((x + l / 2, y - deep * 0.42, z + 0.08))]
        elif kind == 'can':
            l = 0.20
            m += [jerrycan(x + l / 2, y, z, a)]
        elif kind == 'ammo':
            l = 0.24
            m += [box((0.17, 0.30, 0.19), PACKS, 0.008).tint(t * 0.8, t * 0.85, t * 0.7).turn('z', a).move((x + l / 2, y, z + 0.095)), box((0.03, 0.14, 0.02), STEEL, 0.004).turn('z', a).move((x + l / 2, y, z + 0.20))]
        else:
            l = 0.30
            m += [lathe([(0.125, 0), (0.122, 0.05), (0.105, 0.11), (0.06, 0.155), (0.01, 0.165)], 14, PAINT, close=False).scale((1, 1.12, 1)).move((x + l / 2, y, z))]
        x += l + 0.02
    return m


def bosses(points, n, r=0.034):
    """Conical studs on the armour of the M10, for extra plates that never came."""
    n = np.array(n, float) / np.linalg.norm(n)
    m = []
    for p in points:
        c = lathe([(r, 0), (r * 0.92, 0.022), (r * 0.62, 0.030), (0.006, 0.031)], 8, PAINT, close=False)
        a = np.cross((0, 0, 1), n)
        if np.linalg.norm(a) > 1e-6:
            c.turn('x', 0)
            tilt = math.degrees(math.acos(n[2]))
            c.turn('y', tilt).turn('z', math.degrees(math.atan2(n[1], n[0])))
        m.append(c.move(p))
    return m


def star(x, y, z, r, n=(0, 0, 1)):
    v = [(math.sin(math.pi * k / 5) * (r if k % 2 == 0 else r * 0.40), math.cos(math.pi * k / 5) * (r if k % 2 == 0 else r * 0.40), 0) for k in range(10)]
    m = Mesh([(0, 0, 0)] + v, [(0, 1 + (k + 1) % 10, 1 + k) for k in range(10)], STAR)
    if n[0]:
        m.turn('z', 90).turn('y', 90 * n[0])
    return m.move((x, y, z))


def cross(x, y, z, r, side):
    m = join([box((0.012, r * 2, r * 0.55), STAR), box((0.012, r * 0.55, r * 2), STAR), box((0.016, r * 1.8, r * 0.36), DARK), box((0.016, r * 0.36, r * 1.8), DARK)])
    return m.move((x + side * 0.004, y, z))


def guard(s, inner, outer, back, front, z, flap=0.45, tail=0.0):
    """Track guard. It starts at the side of the hull: seen from above there is no ground between the two."""
    w, x = outer - inner, s * (inner + outer) / 2
    m = [box((w, front - back, 0.03), PAINT).move((x, (front + back) / 2, z)), box((w, flap, 0.03), PAINT).turn('x', -28).move((x, front + flap * 0.44, z - flap * 0.235))]
    if tail:
        m.append(box((w, tail, 0.03), PAINT).turn('x', 24).move((x, back - tail * 0.455, z - tail * 0.2)))
    return m


V = {}


def sherman(dozer=False):
    h, t, g = [], [], []
    # Cast upper hull of the M4A1: all corners round.
    h.append(cross_hull([(2.72, 0.80, 0.80, 0.62, 1.02, 0.10), (2.55, 0.80, 0.98, 0.50, 1.22, 0.14), (2.25, 0.80, 1.22, 0.45, 1.42, 0.18), (1.75, 0.80, 1.28, 0.43, 1.74, 0.22), (1.2, 0.80, 1.30, 0.43, 1.93, 0.22),
                         (-0.9, 0.80, 1.30, 0.43, 1.93, 0.22), (-1.7, 0.80, 1.28, 0.43, 1.86, 0.22), (-2.5, 0.80, 1.24, 0.46, 1.74, 0.2), (-2.86, 0.80, 1.16, 0.62, 1.62, 0.16)]))
    h.append(box((1.6, 5.2, 0.62), PAINT, 0.05).move((0, -0.05, 0.75)))
    h.append(lathe([(0.34, -0.82), (0.36, -0.5), (0.36, 0.5), (0.34, 0.82)], 12, PAINT, 'x').move((0, 2.46, 0.78)))
    for s in (-1, 1):
        ys = [1.72, 1.16, 0.38, -0.18, -0.96, -1.52]
        for y in ys:
            h += wheel(s * 1.06, y, 0.30, 0.255, 0.24, 6, 0.3)
        for y in (1.44, 0.10, -1.24):
            h.append(box((0.18, 0.5, 0.36), PAINT, 0.04).move((s * 1.0, y, 0.55)))
            h += wheel(s * 1.04, y - 0.05, 0.86, 0.1, 0.18, 0, 0.5, False)
        h += wheel(s * 1.06, 2.36, 0.72, 0.31, 0.2, 8, 0.4, False)
        h += wheel(s * 1.06, -2.28, 0.60, 0.27, 0.2, 6, 0.3, False)
        way = arc(2.36, 0.72, 0.36, 95, -55) + [(1.75, 0.03), (-1.55, 0.03)] + arc(-2.28, 0.60, 0.32, -65, -265) + [(-1.2, 0.99), (0.1, 0.98), (1.4, 0.99)]
        h += track(s * 1.06, 0.42, way, 0.152)
        h += [box((0.52, 0.62, 0.02), PAINT).turn('x', -16).move((s * 1.04, 2.50, 1.13)), box((0.10, 0.5, 0.02), PAINT).move((s * 1.27, 2.0, 1.21))]
        h.append(star(s * 1.312, 0.2, 1.42, 0.20, (s, 0, 0)))
    h += [hatch(0.52, 1.62, 1.80, 0.26), hatch(-0.52, 1.62, 1.80, 0.26)]
    h += [lathe([(0.12, 0), (0.09, 0.06), (0.01, 0.09)], 10, PAINT, close=False).turn('x', -40).move((0.5, 2.12, 1.52)), tube([(0.5, 2.15, 1.55), (0.5, 2.45, 1.57)], 0.016, 6, STEEL)]
    h += grille(0, -1.34, 1.905, 1.3, 0.44, 5)
    h += [box((0.66, 0.66, 0.03), PAINT, 0.008).turn('x', 8.5).move((q * 0.34, -2.02, 1.82)) for q in (-1, 1)] + [box((0.07, 0.05, 0.03), PAINT, 0.006).move((q * 0.62, -1.68, 1.872)) for q in (-1, 1)]
    h += [star(0, -2.05, 1.838, 0.24).turn('x', 8.5, (0, -2.05, 1.838))]
    h += [box((0.20, 1.1, 0.10), PAINT, 0.02).move((s * 1.1, -1.2, 1.94)) for s in (-1, 1)]
    h += [box((1.5, 0.34, 0.24), CANVAS, 0.07).move((-0.15, -2.88, 1.74))] + stow(-1.02, 1.04, -2.56, 1.74, 4) + stow(-0.62, 0.5, -2.92, 1.86, 9, 0.28)
    h += links(0.0, 2.17, 1.60, 4, 0.42, 0.152, (('x', -52),))
    for s in (-1, 1):
        h += lamp(s * 0.86, 2.44, 1.42, 0.085) + hooks([(s * 0.95, 1.72, 1.74), (s * 0.95, -2.35, 1.76)]) + scope(s * 0.52, 1.70, 1.86)
        h += [tube([(s * 0.62, 2.76, 0.82), (s * 0.62, 2.92, 0.80), (s * 0.62, 2.95, 0.70), (s * 0.62, 2.80, 0.66)], 0.028, 8, STEEL), box((0.09, 0.10, 0.22), PAINT, 0.015).move((s * 0.62, 2.76, 0.76))]
        h += [tube([(s * 1.27, y, 1.60), (s * 1.31, y, 1.62), (s * 1.31, y - 0.3, 1.62), (s * 1.27, y - 0.3, 1.60)], 0.010, 5, PAINT) for y in (0.9, -1.2)]
    h += [q.turn('x', 40, (0, 2.46, 0.78)) for q in bolts([(x, 2.82, 0.78) for x in np.linspace(-0.74, 0.74, 11)], 0.022, 'y')] + [q.turn('x', -38, (0, 2.46, 0.78)) for q in bolts([(x, 2.82, 0.78) for x in np.linspace(-0.74, 0.74, 11)], 0.022, 'y')]
    h += cable([(-1.24, 1.5, 1.74), (-1.29, 0.8, 1.70), (-1.30, 0.0, 1.66), (-1.28, -0.9, 1.68), (-1.22, -1.8, 1.72), (-1.0, -2.3, 1.82)]) + shovel(1.12, -0.15, 1.965, 1.05) + axe(0.98, 0.35, 1.955) + crowbar(-1.02, 0.1, 1.965, 1.5)
    # Turret.
    o = rounded(1.62, 1.9, 0.62, 5, 0.10)
    t.append(rise(o, [(1.94, 0.90, 0.92, 0), (2.02, 1.0, 1.0, 0), (2.30, 0.98, 0.98, -0.02), (2.50, 0.86, 0.88, -0.05), (2.57, 0.70, 0.74, -0.07)]))
    t.append(box((1.05, 0.62, 0.42), PAINT, 0.13).move((0, -1.02, 2.28)))
    t += [hatch(0.36, -0.22, 2.55, 0.31, True), hatch(-0.42, -0.18, 2.55, 0.24), lathe([(0.10, 0), (0.09, 0.09), (0.05, 0.12)], 10, PAINT).move((-0.35, 0.38, 2.53)), box((0.14, 0.10, 0.12), PAINT, 0.02).move((0.36, 0.42, 2.57)), lathe([(0.05, 0), (0.05, 0.16)], 8, PAINT).move((0, -0.62, 2.54))]
    t += [box((0.09, 0.62, 0.12), STEEL, 0.01).move((0.36, -0.62, 2.80)), tube([(0.36, -0.95, 2.82), (0.36, -1.85, 2.82)], 0.025, 8, STEEL), tube([(0.36, -0.62, 2.55), (0.36, -0.62, 2.78)], 0.03, 6, STEEL)]
    t += [star(0, 0.18, 2.578, 0.0001), star(0.80, 0.0, 2.24, 0.22, (1, 0, 0)), star(-0.80, 0.0, 2.24, 0.22, (-1, 0, 0)), bundle(0, -1.42, 2.12, 0.95, 0.12, 0, 0.95), tube([(-0.62, -0.75, 2.4), (-0.64, -0.8, 3.9)], [0.012, 0.004], 5, STEEL)]
    t += hooks([(0.62, 0.55, 2.44), (-0.62, 0.55, 2.44), (0.5, -0.95, 2.48), (-0.5, -0.95, 2.48)]) + scope(-0.42, -0.10, 2.60) + scope(0.30, 0.10, 2.57) + [lathe([(0.055, 0), (0.05, 0.07), (0.02, 0.1)], 8, PAINT).move((-0.62, -0.75, 2.36)), box((0.26, 0.16, 0.17), PACKS, 0.02).move((0.20, -0.62, 2.78))]
    g += bolts([(x, 1.045, z) for x in (-0.44, -0.3, 0.3, 0.44) for z in (2.06, 2.38)], 0.018, 'y')
    g += [box((1.02, 0.24, 0.46), PAINT, 0.09).move((0, 0.92, 2.22)), box((0.44, 0.42, 0.34), PAINT, 0.07).move((0, 1.12, 2.22))] + barrel(1.1, 3.0, 0.085, 0.062, 2.22)
    g += [tube([(0.26, 1.0, 2.2), (0.26, 1.24, 2.2)], 0.022, 6, STEEL)]
    info = dict(pivot=[0, 0.28, 0], turret=True, muzzle=[0, 3.28, 2.22], length=5.84, width=2.62, hatch=[0.36, -0.22, 2.55], gauge=2.1, belt=0.42, cast=True)
    if dozer:
        for s in (-1, 1):
            h.append(tube([(s * 1.42, 0.2, 0.55), (s * 1.42, 3.2, 0.5)], 0.085, 6, PAINT))
        blade = []
        for k in range(8):
            a = math.radians(-38 + k * 11)
            blade.append((3.62 - math.cos(a) * 0.55, 0.62 + math.sin(a) * 0.80))
        for (y0, z0), (y1, z1) in zip(blade, blade[1:]):
            h.append(Mesh([(-1.57, y0, z0), (1.57, y0, z0), (1.57, y1, z1), (-1.57, y1, z1), (-1.57, y0 - 0.05, z0), (1.57, y0 - 0.05, z0), (1.57, y1 - 0.05, z1), (-1.57, y1 - 0.05, z1)],
                          [(1, 0, 3, 2), (4, 5, 6, 7), (0, 4, 7, 3), (5, 1, 2, 6), (3, 7, 6, 2), (4, 0, 1, 5)], STEEL).tint(1.4, 1.35, 1.25))
        info['length'] = 6.9
    return h, t, g, info


V['sherman'] = lambda: sherman()
V['shermanDozer'] = lambda: sherman(True)


def stuart():
    h, t, g = [], [], []
    h.append(cross_hull([(2.28, 0.72, 0.72, 0.60, 0.95, 0.06), (2.08, 0.72, 0.90, 0.46, 1.14, 0.06), (1.28, 0.72, 1.08, 0.42, 1.66, 0.05), (-0.6, 0.72, 1.12, 0.42, 1.70, 0.05), (-1.1, 0.72, 1.12, 0.42, 1.84, 0.06), (-2.05, 0.72, 1.1, 0.46, 1.80, 0.06), (-2.32, 0.72, 1.06, 0.72, 1.62, 0.06)]))
    for s in (-1, 1):
        for y in (1.18, 0.66, -0.22, -0.74):
            h += wheel(s * 0.96, y, 0.28, 0.25, 0.22, 5, 0.3)
        h += wheel(s * 0.96, 1.86, 0.70, 0.28, 0.18, 6, 0.4, False) + wheel(s * 0.96, -1.72, 0.42, 0.38, 0.2, 6, 0.3)
        way = arc(1.86, 0.70, 0.33, 95, -55) + [(1.2, 0.03), (-1.55, 0.03)] + arc(-1.72, 0.44, 0.42, -80, -262) + [(-0.6, 0.90), (0.8, 0.94)]
        h += track(s * 0.96, 0.30, way, 0.14)
        h += [box((0.14, 1.5, 0.4), PAINT, 0.03).move((s * 0.94, 0.92, 0.55)), star(s * 1.128, -0.3, 1.32, 0.18, (s, 0, 0)), box((0.42, 0.5, 0.03), PAINT).move((s * 0.91, 2.05, 1.06))]
    h += [hatch(0.4, 1.1, 1.66, 0.2), hatch(-0.4, 1.1, 1.66, 0.2)] + grille(0, -1.6, 1.835, 1.4, 0.8, 8)
    h += stow(-0.92, 0.92, -2.12, 1.80, 12) + [star(0, -1.02, 1.83, 0.0001)] + shovel(0.98, 0.1, 1.72, 0.95) + axe(-0.98, -0.2, 1.72)
    o = rounded(1.28, 1.35, 0.42, 4, 0.12)
    t.append(rise(o, [(1.70, 0.94, 0.94, 0), (1.80, 1, 1, 0), (2.18, 0.94, 0.95, 0), (2.24, 0.88, 0.9, 0)]))
    t += [box((0.95, 0.55, 0.36), PAINT, 0.07).move((0, -0.82, 2.0)), hatch(0.26, -0.12, 2.23, 0.25, True), hatch(-0.28, -0.12, 2.23, 0.23), box((0.10, 0.10, 0.12), PAINT).move((0.28, 0.32, 2.27)), star(0, 0.36, 2.262, 0.17), bundle(0, -1.15, 1.9, 0.8, 0.10)]
    t += [box((0.07, 0.4, 0.09), STEEL).move((0.62, -0.2, 2.34)), tube([(0.62, 0.0, 2.35), (0.62, 0.55, 2.35)], 0.018, 6, STEEL)]
    g += [box((0.66, 0.2, 0.34), PAINT, 0.06).move((0, 0.68, 1.99))] + barrel(0.72, 1.98, 0.052, 0.036, 1.99) + [tube([(0.2, 0.7, 1.99), (0.2, 0.96, 1.99)], 0.018, 6, STEEL)]
    return h, t, g, dict(pivot=[0, 0.05, 0], turret=True, muzzle=[0, 2.03, 1.99], length=4.84, width=2.29, hatch=[0.26, -0.12, 2.24], gauge=1.92, belt=0.30)


V['stuart'] = stuart


def m10():
    h, t, g = [], [], []
    h.append(cross_hull([(2.78, 0.82, 0.82, 0.62, 1.02, 0.08), (2.55, 0.82, 1.1, 0.5, 1.2, 0.05), (1.45, 0.82, 1.18, 0.44, 1.74, 0.04), (-1.1, 0.82, 1.16, 0.44, 1.76, 0.04), (-2.45, 0.82, 1.14, 0.46, 1.72, 0.04), (-2.9, 0.82, 1.2, 0.66, 1.58, 0.04)]))
    for s in (-1, 1):
        # Side armour leans out over the tracks.
        q = [(s * 1.52, 1.9, 1.02), (s * 1.18, 1.35, 1.745), (s * 1.16, -2.4, 1.735), (s * 1.52, -2.7, 1.02)]
        h.append(Mesh(q + [(s * 0.9, 1.35, 1.70), (s * 0.9, -2.4, 1.69)], [(0, 1, 2, 3), (1, 4, 5, 2)] if s > 0 else [(3, 2, 1, 0), (2, 5, 4, 1)], PAINT))
        h.append(box((0.62, 4.4, 0.03), PAINT).move((s * 1.2, -0.4, 1.03)))
        for a, b, c in ((q[0], q[1], (s * 0.9, 1.9, 1.02)), (q[3], q[2], (s * 0.9, -2.7, 1.02))):
            h.append(modify(Mesh([a, b, c, (s * 0.9, b[1], b[2])], [(0, 1, 3, 2)], PAINT), 'SOLIDIFY', thickness=0.02, offset=0))
            h[-1].mat, h[-1].paint = np.full(len(h[-1].v), PAINT), np.ones((len(h[-1].v), 3))
        h += [box((0.55, 0.62, 0.02), PAINT).turn('x', -16).move((s * 1.06, 2.52, 1.12)), box((0.55, 0.45, 0.02), PAINT).move((s * 1.06, 2.05, 1.20))]
        for y in [1.72, 1.16, 0.38, -0.18, -0.96, -1.52]:
            h += wheel(s * 1.06, y, 0.30, 0.255, 0.24, 6, 0.3)
        h += wheel(s * 1.06, 2.36, 0.72, 0.31, 0.2, 8, 0.4, False) + wheel(s * 1.06, -2.28, 0.60, 0.27, 0.2, 6, 0.3, False)
        way = arc(2.36, 0.72, 0.36, 95, -55) + [(1.75, 0.03), (-1.55, 0.03)] + arc(-2.28, 0.60, 0.32, -65, -265) + [(-1.2, 0.99), (0.1, 0.98), (1.4, 0.99)]
        h += track(s * 1.06, 0.42, way, 0.152)
        h += [box((0.14, 0.5, 0.36), PAINT, 0.04).move((s * 1.0, y, 0.55)) for y in (1.44, 0.10, -1.24)]
        h.append(star(s * 1.365, -0.5, 1.38, 0.0001, (s, 0, 0)))
    h += [hatch(0.45, 1.5, 1.73, 0.24), hatch(-0.45, 1.5, 1.73, 0.24)] + grille(0, -1.95, 1.755, 1.5, 0.8, 8) + [star(0, 2.05, 1.49, 0.0001)]
    h += stow(-1.08, 1.08, -2.62, 1.66, 21) + [bundle(-1.0, 0.6, 1.72, 0.9, 0.10, 90, 0.95), bundle(1.02, -0.9, 1.72, 0.8, 0.11, 90, 1.08)] + shovel(1.05, 0.9, 1.765, 1.0) + crowbar(-1.05, -0.9, 1.765, 1.5)
    for s in (-1, 1):
        # Along the leaning sides and the front plate.
        n_ = (s * 0.725, 0, 0.36)
        h += bosses([(s * (1.52 - 0.34 * u), y, 1.02 + 0.725 * u) for u in (0.22, 0.80) for y in np.linspace(1.15, -2.2, 6)], n_)
    h += bosses([(x, y, z) for x in (-0.85, -0.28, 0.28, 0.85) for y, z in ((2.36, 1.31), (1.68, 1.65))], (0, 0.44, 0.9))
    # Turret without a roof: a ring of plates, empty inside.
    out = [(-0.66, 1.02), (0.66, 1.02), (0.98, 0.35), (0.98, -0.95), (0.80, -1.42), (-0.80, -1.42), (-0.98, -0.95), (-0.98, 0.35)]
    n = len(out)
    v, f = [], []
    for z, k in ((1.78, 0.90), (2.42, 1.0), (2.42, 0.94), (1.82, 0.84)):
        v += [(x * k, y * k, z) for x, y in out]
    for l in range(3):
        f += [(l * n + i, l * n + (i + 1) % n, (l + 1) * n + (i + 1) % n, (l + 1) * n + i) for i in range(n)]
    f.append(tuple(3 * n + i for i in range(n - 1, -1, -1)))
    ring = Mesh(v, f, PAINT)
    ring.flip()
    ring.mat = np.where(np.arange(len(v)) >= 3 * n, INSIDE, PAINT)
    t.append(ring)
    # Counterweights at the back. Inside: rounds ready along the rear wall, seats for the gunner and the commander, radio, boxes of belts, a pack.
    t += [box((0.72, 0.36, 0.40), PAINT, 0.09).move((s * 0.42, -1.55, 2.2)) for s in (-1, 1)]
    t += [q for k in range(6) for q in shell(-0.50 + k * 0.105, -1.10, 1.84)] + [box((0.68, 0.03, 0.05), PAINT).move((-0.24, -1.04, 2.02))]
    t += [q for x, y in ((-0.48, 0.02), (0.40, -0.62)) for q in (lathe([(0.17, 0), (0.17, 0.05), (0.01, 0.06)], 14, CANVAS, close=False).move((x, y, 2.0)).tint(0.45, 0.42, 0.36), tube([(x, y, 1.80), (x, y, 2.0)], 0.03, 6, STEEL))]
    t += [box((0.20, 0.44, 0.24), INSIDE, 0.012).move((0.68, -0.18, 2.06)), box((0.17, 0.28, 0.18), PACKS, 0.008).move((0.62, 0.36, 1.90)), box((0.17, 0.28, 0.18), PACKS, 0.008).move((0.42, 0.42, 1.90)).tint(0.85, 0.85, 0.8), box((0.30, 0.22, 0.18), PACKS, 0.05).move((-0.66, -0.62, 1.92))]
    t += [tube([(-0.32 + math.cos(k * 0.5236) * 0.10, 0.52, 2.10 + math.sin(k * 0.5236) * 0.10) for k in range(13)], 0.010, 5, STEEL), box((0.10, 0.30, 0.12), DARK, 0.01).move((-0.30, 0.66, 2.24))]
    for s in (-1, 1):
        t += bosses([(s * 0.985, y, z) for y in (0.1, -0.7) for z in (1.96, 2.28)], (s, 0, 0.1), 0.03)
    t += [jerrycan(0.42, -1.80, 2.0, 0)]
    t += [box((0.09, 0.62, 0.12), STEEL, 0.01).move((0.0, -1.55, 2.62)), tube([(0, -1.85, 2.64), (0, -2.75, 2.64)], 0.025, 8, STEEL), tube([(0, -1.5, 2.38), (0, -1.5, 2.6)], 0.03, 6, STEEL), star(0.985, -0.3, 2.12, 0.22, (1, 0, 0)), star(-0.985, -0.3, 2.12, 0.22, (-1, 0, 0))]
    g += [box((0.9, 0.18, 0.55), PAINT, 0.05).move((0, 1.0, 2.12)), box((0.27, 0.36, 0.30), STEEL, 0.03).move((0, -0.02, 2.13)), lathe([(0.10, -0.42), (0.10, 0.42)], 12, STEEL, 'y').move((0, 0.55, 2.13)), lathe([(0.055, -0.40), (0.055, 0.40)], 10, PAINT, 'y').move((0, 0.45, 2.30)), box((0.016, 0.62, 0.30), INSIDE).move((-0.20, -0.18, 2.12)), box((0.016, 0.62, 0.30), INSIDE).move((0.20, -0.18, 2.12)), box((0.42, 0.016, 0.26), INSIDE).move((0, -0.50, 2.08)), box((0.10, 0.10, 0.08), STEEL, 0.02).move((0.12, -0.10, 2.30)), box((0.44, 0.4, 0.4), PAINT, 0.08).move((0, 1.2, 2.12))] + barrel(1.2, 3.78, 0.10, 0.065, 2.12)
    return h, t, g, dict(pivot=[0, 0.12, 0], turret=True, muzzle=[0, 3.82, 2.12], length=5.97, width=3.05, hatch=[0.35, -0.75, 2.30], gauge=2.12, belt=0.42)


V['m10'] = m10


def panther():
    h, t, g = [], [], []
    # Sloped glacis, upper sides leaning in.
    prof = [(3.30, 1.02), (2.92, 0.62), (2.4, 0.56), (-2.9, 0.56), (-3.38, 1.0), (-3.12, 1.90), (1.98, 1.90)]
    s1 = [(-0.93, y, z) for y, z in prof[:5]]
    h.append(Mesh([(-0.93, y, z) for y, z in prof[:5]] + [(0.93, y, z) for y, z in prof[:5]], [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (0, 5, 6, 1), (1, 6, 7, 2), (2, 7, 8, 3), (3, 8, 9, 4)], PAINT))
    lo, hi = 1.61, 1.02
    v = [(-lo, 3.28, 1.04), (lo, 3.28, 1.04), (lo, -3.36, 1.04), (-lo, -3.36, 1.04), (-hi, 1.95, 1.90), (hi, 1.95, 1.90), (hi, -3.12, 1.90), (-hi, -3.12, 1.90)]
    up = Mesh(v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], PAINT)
    if ((up.v - up.v.mean(0)) * normals(up)).sum() < 0:
        up.flip()
    h.append(up)
    for s in (-1, 1):
        for i, y in enumerate((2.18, 1.62, 1.06, 0.50, -0.06, -0.62, -1.18, -1.74)):
            h += wheel(s * (1.42 if i % 2 else 1.22), y, 0.46, 0.43, 0.11, 0, 0.42, True, 0.2)
        h += wheel(s * 1.32, 2.76, 0.62, 0.36, 0.28, 0, 0.4, False) + wheel(s * 1.32, -2.62, 0.62, 0.32, 0.24, 0, 0.35, False)
        way = arc(2.76, 0.62, 0.41, 95, -50) + [(2.2, 0.035), (-1.9, 0.035)] + arc(-2.62, 0.62, 0.38, -62, -262) + [(-1.6, 0.96), (0.4, 0.92), (1.9, 0.97)]
        h += track(s * 1.31, 0.66, way, 0.15, 0.06)
        # Side skirts in plates, no two hanging quite alike, and the mudguard in front.
        for k in range(5):
            h.append(box((0.012, 1.08, 0.40 + 0.01 * (k % 2)), PLATE).turn('x', (k * 37 % 5 - 2) * 0.45).turn('y', s * ((k * 53 % 7) - 3) * 0.7).move((s * 1.655, 2.02 - k * 1.11, 0.97)).tint(0.95 + 0.03 * (k % 3), 0.95, 0.95))
            h += bolts([(s * 1.662, 2.02 - k * 1.11 + e, 1.12) for e in (-0.42, 0.0, 0.42)], 0.016, 'x', s)
        h += [box((0.70, 0.62, 0.022), PAINT).turn('x', -14).move((s * 1.32, 3.02, 1.03)), box((0.62, 6.0, 0.03), PAINT).move((s * 1.33, -0.25, 1.03))]
        side = lambda z: 1.61 - (z - 1.04) * 0.686
        h += hooks([(s * 0.86, 1.72, 1.90), (s * 0.86, -2.9, 1.90)]) + scope(s * 0.52, 1.92, 1.895) + [tube([(s * 0.70, 3.18, 1.02), (s * 0.70, 3.40, 1.0), (s * 0.70, 3.42, 0.86), (s * 0.70, 3.2, 0.82)], 0.032, 8, STEEL)]
        h += [tube([(s * 0.38, -3.32, 1.25), (s * 0.38, -3.48, 1.4), (s * 0.38, -3.5, 1.95)], 0.055, 8, RUST), box((0.42, 0.24, 0.42), PAINT, 0.03).move((s * 0.95, -3.45, 1.5))]
        h += links(s * (side(1.46) + 0.035), -2.45, 1.46, 5, 0.60, 0.152, (('y', s * 55.5),))
        h += bolts([(s * (side(1.12) + 0.004), y, 1.12) for y in np.linspace(-3.0, 2.8, 12)], 0.013, 'x', s)
    h += [hatch(0.52, 1.68, 1.905, 0.27), hatch(-0.52, 1.68, 1.905, 0.27), lathe([(0.13, 0), (0.10, 0.07), (0.01, 0.1)], 10, PAINT, close=False).turn('x', -55).move((0.45, 2.55, 1.52)), tube([(0.45, 2.6, 1.55), (0.45, 2.9, 1.57)], 0.02, 6, STEEL)]
    # Engine deck: one large hatch with two hooded vents in the middle. On each side a round fan between two grilles.
    h += [box((0.86, 0.98, 0.035), PAINT, 0.01).move((0, -1.86, 1.915)), box((0.62, 0.36, 0.03), PAINT, 0.01).move((0, -2.72, 1.912))]
    h += [q for x in (-0.22, 0.22) for q in (lathe([(0.13, 0), (0.13, 0.06), (0.10, 0.085), (0.01, 0.09)], 14, PAINT, close=False).move((x, -1.62, 1.93)), tube([(x - 0.06, -2.14, 1.93), (x - 0.06, -2.14, 1.98), (x + 0.06, -2.14, 1.98), (x + 0.06, -2.14, 1.93)], 0.009, 5, PAINT))]
    h += [lathe([(0.075, 0), (0.075, 0.035), (0.01, 0.045)], 10, PAINT, close=False).move((x, -2.72, 1.92)) for x in (-0.18, 0.2)]
    for s in (-1, 1):
        h += [q for y in (-1.50, -2.66) for q in grille(s * 0.72, y, 1.905, 0.50, 0.40, 5)]
        h += [lathe([(0.30, 0), (0.30, 0.035), (0.265, 0.04), (0.265, 0.012), (0.01, 0.012)], 22, PAINT, close=False).move((s * 0.72, -2.08, 1.90)), lathe([(0.262, 0), (0.01, 0.001)], 22, DARK, close=False).move((s * 0.72, -2.08, 1.914)), lathe([(0.09, 0), (0.09, 0.03), (0.01, 0.035)], 12, PAINT, close=False).move((s * 0.72, -2.08, 1.914))]
        h += [box((0.52, 0.022, 0.018), PAINT).turn('z', a).move((s * 0.72, -2.08, 1.934)) for a in (0, 45, 90, 135)]
    h += [lathe([(0.055, -1.32), (0.085, -1.31), (0.085, 1.31), (0.055, 1.32)], 14, PAINT, 'y').move((-1.30, 0.55, 1.62)).tint(0.96, 0.95, 0.92)] + [lathe([(0.092, -0.02), (0.092, 0.02)], 14, PAINT, 'y').move((-1.30, 0.55 + q, 1.62)) for q in (-1.05, 0.0, 1.05)]
    h += cable([(1.34, 1.9, 1.50), (1.36, 1.2, 1.47), (1.37, 0.4, 1.44), (1.36, -0.5, 1.46), (1.33, -1.5, 1.50)]) + shovel(1.255, 0.75, 1.64, 1.05) + axe(1.24, -0.55, 1.66) + crowbar(1.42, 0.2, 1.36, 1.6) + lamp(-1.05, 2.72, 1.36, 0.08, False)
    h += [bundle(0.0, -3.0, 1.9, 1.5, 0.11, 0, 0.9), box((0.36, 0.22, 0.24), WOOD, 0.012).move((0.0, -3.44, 1.12)), jerrycan(-0.55, -2.95, 1.90, 90)] + bolts([(x, y, 1.93) for x in (-0.39, 0.39) for y in np.linspace(-2.28, -1.44, 5)], 0.013)
    out = [(-0.60, 1.14), (0.60, 1.14), (1.02, -0.72), (0.88, -1.22), (-0.88, -1.22), (-1.02, -0.72)]
    t.append(rise(out, [(1.93, 1.0, 1.0, 0), (2.62, 0.78, 0.93, -0.03)]))
    t += [lathe([(0.32, 0), (0.32, 0.18), (0.26, 0.24), (0.24, 0.24), (0.22, 0.08), (0.01, 0.08)], 14, PAINT, close=False).move((-0.36, -0.52, 2.62)), hatch(-0.36, -0.95, 2.80, 0.0001), lathe([(0.13, 0), (0.13, 0.05), (0.05, 0.07)], 10, PAINT).move((0.3, 0.32, 2.62)), lathe([(0.10, 0), (0.10, 0.06)], 10, DARK).move((0.0, -0.95, 2.62)), lathe([(0.2, 0), (0.2, 0.02)], 12, PAINT).turn('x', 90).move((0, -1.24, 2.28))]
    t += [cross(0.90, -0.2, 2.26, 0.15, 1).turn('y', -17, (0.90, -0.2, 2.26)), cross(-0.90, -0.2, 2.26, 0.15, -1).turn('y', 17, (-0.90, -0.2, 2.26))]
    t += links(-1.0, -0.62, 2.26, 3, 0.60, 0.152, (('y', -73),)) + links(1.0, -0.62, 2.26, 3, 0.60, 0.152, (('y', 73),))
    t += [q for a in range(0, 360, 51) for q in scope(-0.36 - math.sin(math.radians(a)) * 0.27, -0.52 + math.cos(math.radians(a)) * 0.27, 2.80, a)] + hooks([(0.62, 0.72, 2.60), (-0.62, 0.72, 2.60), (0.0, -1.05, 2.62)])
    t += [tube([(-0.36 + math.cos(k * 0.449) * 0.40, -0.52 + math.sin(k * 0.449) * 0.40, 2.98) for k in range(15)], 0.012, 5, PAINT)]
    g += bolts([(x, 1.32, z) for x in (-0.24, 0.24) for z in (2.14, 2.40)], 0.018, 'y') + [lathe([(0.028, 0), (0.028, 0.004)], 8, DARK).turn('x', -90).move((0.42, 1.452, 2.27)), lathe([(0.17, 0), (0.17, 0.03), (0.13, 0.05)], 14, PAINT).turn('x', -90).move((0, 1.43, 2.27))]
    g += [lathe([(0.30, -0.50), (0.31, -0.45), (0.31, 0.45), (0.30, 0.50)], 14, PAINT, 'x').move((0, 1.14, 2.27))] + barrel(1.3, 5.28, 0.105, 0.062, 2.27, (0.42, 0.115))
    return h, t, g, dict(pivot=[0, 0.42, 0], turret=True, muzzle=[0, 5.32, 2.27], length=6.87, width=3.27, hatch=[-0.36, -0.52, 2.80], gauge=2.62, belt=0.66, axis=True, paste=True)


V['panther'] = panther


def panzer_running(h, xs, r, front, back, wide, top, gauge):
    for s in (-1, 1):
        for y in xs:
            h += wheel(s * gauge, y, r + 0.05, r, 0.18, 0, 0.42)
        h += wheel(s * gauge, front[0], front[1], front[2], 0.2, 7, 0.4, False) + wheel(s * gauge, back[0], back[1], back[2], 0.18, 6, 0.3, False)
        for y in top:
            h += wheel(s * gauge, y, 0.86, 0.10, 0.16, 0, 0.5)
        way = arc(front[0], front[1], front[2] + 0.05, 95, -55) + [(xs[0], 0.03), (xs[-1], 0.03)] + arc(back[0], back[1], back[2] + 0.05, -65, -265) + [(y, 0.98) for y in reversed(top)]
        h += track(s * gauge, wide, way, 0.12)


def panzer4():
    h, t, g = [], [], []
    h.append(cross_hull([(2.86, 0.88, 0.88, 0.60, 0.98, 0.05), (2.62, 0.88, 0.88, 0.45, 1.12, 0.04), (1.62, 0.88, 0.88, 0.42, 1.24, 0.04), (-2.6, 0.88, 0.88, 0.42, 1.24, 0.04), (-2.92, 0.88, 0.88, 0.62, 1.2, 0.04)]))
    h.append(box((2.56, 2.55, 0.56), PAINT, 0.02).move((0, 0.32, 1.40)))
    h.append(box((2.50, 1.95, 0.50), PAINT, 0.03).move((0, -1.88, 1.38)))
    panzer_running(h, (1.98, 1.50, 1.0, 0.52, 0.02, -0.46, -0.96, -1.44), 0.235, (2.52, 0.66, 0.33), (-2.38, 0.54, 0.29), 0.40, (1.6, 0.5, -0.6, -1.6), 1.20)
    for s in (-1, 1):
        h += guard(s, 0.87, 1.42, -2.75, 2.72, 1.06)
        for k in range(5):
            y = 2.0 - k * 0.98
            h.append(box((0.016, 0.94, 0.88), PLATE).turn('x', (k * 37 % 5 - 2) * 0.5).move((s * 1.64, y, 1.05)).tint(0.97 + 0.02 * (k % 3), 0.97, 0.97))
        h.append(tube([(s * 1.60, 2.4, 1.5), (s * 1.60, -2.4, 1.5)], 0.015, 5, PAINT))
        h += [q for q in grille(s * 1.02, -1.75, 1.635, 0.32, 1.1, 8)]
    h += [hatch(-0.6, 1.25, 1.685, 0.24), hatch(0.6, 1.25, 1.685, 0.24), lathe([(0.13, 0), (0.11, 0.07), (0.01, 0.1)], 10, PAINT, close=False).turn('x', -90).move((0.62, 1.62, 1.44)), tube([(0.62, 1.68, 1.44), (0.62, 1.95, 1.45)], 0.018, 6, STEEL)]
    h += [box((0.9, 0.6, 0.03), PAINT, 0.01).move((-0.3, -1.6, 1.645)), box((0.7, 0.6, 0.03), PAINT, 0.01).move((0.5, -2.3, 1.645)), lathe([(0.16, -0.75), (0.17, -0.72), (0.17, 0.72), (0.16, 0.75)], 12, RUST, 'x').move((0, -3.02, 0.98))]
    h += [tube([(-1.12, 1.4, 1.12), (-1.12, -0.6, 1.12)], 0.03, 6, WOOD), bundle(0.1, -2.72, 1.63, 1.7, 0.12, 0, 0.95), jerrycan(0.95, -2.62, 1.62)]
    h += links(0.0, 2.28, 1.215, 6, 0.38, 0.125, (('z', 90), ('x', -8))) + links(0.0, 2.83, 0.80, 7, 0.36, 0.125, (('z', 90), ('x', -72)))
    h += lamp(-1.18, 2.55, 1.20, 0.08, False) + hooks([(0.8, 1.42, 1.68), (-0.8, 1.42, 1.68)]) + scope(-0.6, 1.45, 1.68) + scope(0.6, 1.45, 1.68)
    h += cable([(-1.24, -1.0, 1.10), (-1.22, -1.8, 1.10), (-1.2, -2.5, 1.12), (-0.9, -2.8, 1.25), (0.0, -2.86, 1.30), (0.9, -2.8, 1.25)]) + shovel(1.20, 1.55, 1.10, 1.0) + axe(1.32, 0.3, 1.10) + crowbar(-1.32, 0.9, 1.10, 1.5) + [box((0.22, 0.24, 0.16), WOOD, 0.01).move((1.22, -0.55, 1.15)), lathe([(0.075, -0.2), (0.08, -0.18), (0.08, 0.18), (0.075, 0.2)], 10, PAINT, 'y').move((-1.18, 1.95, 1.16))]
    h += bolts([(s * 1.285, y, z) for s in (-1, 1) for y in np.linspace(-0.8, 1.5, 9) for z in (1.18, 1.62)], 0.013, 'x') + bolts([(x, 1.60, z) for x in np.linspace(-1.15, 1.15, 10) for z in (1.18, 1.62)], 0.013, 'y')
    out = [(-0.62, 1.02), (0.62, 1.02), (0.92, 0.30), (0.92, -0.62), (0.70, -1.05), (-0.70, -1.05), (-0.92, -0.62), (-0.92, 0.30)]
    t.append(rise(out, [(1.68, 1, 1, 0), (2.24, 0.84, 0.93, -0.02), (2.27, 0.8, 0.9, -0.03)]))
    t += [q for a in range(0, 360, 72) for q in scope(math.sin(math.radians(a)) * 0.27, -0.62 + math.cos(math.radians(a)) * 0.27, 2.44, -a)] + hooks([(0.55, 0.75, 2.24), (-0.55, 0.75, 2.24)]) + bolts([(q * 1.19, y, z) for q in (-1, 1) for y in (-0.7, -0.3, 0.1) for z in (1.76, 2.2)], 0.014, 'x')
    skirt = [(-1.02, 0.72), (-1.18, 0.2), (-1.18, -0.85), (-0.86, -1.52), (0.86, -1.52), (1.18, -0.85), (1.18, 0.2), (1.02, 0.72)]
    for (x0, y0), (x1, y1) in zip(skirt, skirt[1:]):
        l = math.hypot(x1 - x0, y1 - y0)
        t.append(box((l * 0.99, 0.015, 0.56), PLATE).turn('z', math.degrees(math.atan2(y1 - y0, x1 - x0))).move(((x0 + x1) / 2, (y0 + y1) / 2, 1.98)))
    t += [lathe([(0.32, 0), (0.32, 0.22), (0.27, 0.27), (0.24, 0.27), (0.22, 0.10), (0.01, 0.10)], 14, PAINT, close=False).move((0, -0.62, 2.24)), lathe([(0.13, 0), (0.12, 0.08), (0.04, 0.1)], 10, PAINT).move((0.05, 0.35, 2.26)), box((0.8, 0.4, 0.4), PAINT, 0.04).move((0, -1.25, 1.98)), cross(1.19, -0.3, 2.0, 0.15, 1), cross(-1.19, -0.3, 2.0, 0.15, -1)]
    g += [box((0.62, 0.34, 0.40), PAINT, 0.05).move((0, 1.05, 1.98))] + barrel(1.15, 4.06, 0.088, 0.058, 1.98, (0.36, 0.105)) + [tube([(0.24, 1.1, 1.98), (0.24, 1.38, 1.98)], 0.018, 6, STEEL)]
    # The turret sits a little left of the middle, to clear the drive shaft.
    for m in t + g:
        m.move((-0.066, 0, 0))
    return h, t, g, dict(pivot=[-0.066, 0.12, 0], turret=True, muzzle=[-0.066, 4.1, 1.98], length=5.92, width=2.88, hatch=[-0.066, -0.62, 2.46], gauge=2.40, belt=0.40, axis=True, paste=True)


V['panzer4'] = panzer4


def stug3():
    h, t, g = [], [], []
    h.append(cross_hull([(2.72, 0.86, 0.86, 0.58, 0.92, 0.05), (2.45, 0.86, 0.86, 0.42, 1.10, 0.04), (1.35, 0.86, 0.86, 0.39, 1.26, 0.04), (-2.4, 0.86, 0.86, 0.39, 1.34, 0.04), (-2.72, 0.86, 0.86, 0.6, 1.2, 0.04)]))
    panzer_running(h, (1.55, 0.98, 0.41, -0.16, -0.73, -1.30), 0.26, (2.22, 0.66, 0.31), (-2.12, 0.56, 0.30), 0.40, (1.1, 0.0, -1.1), 1.24)
    # Low fighting room with leaning sides.
    v = [(-1.22, 1.28, 1.22), (1.22, 1.28, 1.22), (1.22, -0.98, 1.22), (-1.22, -0.98, 1.22), (-0.92, 0.95, 1.90), (0.92, 0.95, 1.90), (0.92, -0.92, 1.94), (-0.92, -0.92, 1.94)]
    room = Mesh(v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], PAINT)
    if ((room.v - room.v.mean(0)) * normals(room)).sum() < 0:
        room.flip()
    h += [room, box((2.3, 1.5, 0.26), PAINT, 0.04).move((0, -1.72, 1.42))]
    for s in (-1, 1):
        h += guard(s, 0.85, 1.46, -2.5, 2.46, 1.06, 0.45, 0.28)
        for k in range(4):
            h.append(box((0.016, 0.96, 0.80), PLATE).turn('x', (k * 23 % 5 - 2) * 0.6).move((s * 1.52, 1.4 - k * 1.0, 1.02)))
        # Closed hatches on the engine deck, each in two leaves, the front ones with armoured hoods over their vents.
        h += [box((0.36, 0.66, 0.035), PAINT, 0.008).move((s * (0.36 + q * 0.185), -1.42, 1.558)) for q in (-1, 1)] + [box((0.46, 0.30, 0.11), PAINT, 0.03).move((s * 0.36, -1.40, 1.62)), box((0.40, 0.02, 0.05), DARK).move((s * 0.36, -1.555, 1.615))]
        h += [box((0.30, 0.50, 0.035), PAINT, 0.008).move((s * (0.36 + q * 0.155), -2.12, 1.558)) for q in (-1, 1)] + [box((0.05, 0.09, 0.03), PAINT, 0.006).move((s * (0.36 + q * e), y, 1.585)) for q in (-1, 1) for y, e in ((-1.22, 0.36), (-1.62, 0.36), (-1.98, 0.30), (-2.26, 0.30))]
        h += [tube([(s * 0.36 + q * 0.10, -2.02, 1.575), (s * 0.36 + q * 0.10, -2.02, 1.61), (s * 0.36 + q * 0.10, -2.14, 1.61), (s * 0.36 + q * 0.10, -2.14, 1.575)], 0.008, 5, PAINT) for q in (-1, 1)]
        h += [box((0.3, 0.9, 0.24), PAINT, 0.04).move((s * 1.2, -1.5, 1.22))]
    h += [lathe([(0.30, 0), (0.30, 0.16), (0.25, 0.21), (0.22, 0.21), (0.2, 0.06), (0.01, 0.06)], 14, PAINT, close=False).move((-0.45, -0.45, 1.92)), hatch(0.42, -0.5, 1.93, 0.25), box((0.02, 0.55, 0.34), PAINT).move((0.42, 0.02, 2.08)), box((0.5, 0.02, 0.34), PAINT).move((0.42, 0.05, 2.1)), box((0.07, 0.5, 0.09), STEEL).move((0.42, -0.02, 2.12)), tube([(0.42, 0.2, 2.13), (0.42, 0.75, 2.13)], 0.017, 6, STEEL), lathe([(0.10, 0), (0.10, 0.04)], 10, DARK).move((0.0, -0.1, 1.93))]
    h += [box((1.3, 0.12, 0.05), WOOD).move((0, -2.44, 1.58)), bundle(-0.1, -2.62, 1.36, 1.5, 0.13, 0, 0.92), jerrycan(0.98, -2.3, 1.55), jerrycan(-0.95, -1.15, 1.52, 90), lathe([(0.15, -0.6), (0.15, 0.6)], 10, RUST, 'x').move((0, -2.85, 0.95)), cross(1.10, 0.2, 1.5, 0.13, 1).turn('y', -24, (1.1, 0.2, 1.5)), cross(-1.10, 0.2, 1.5, 0.13, -1).turn('y', 24, (-1.1, 0.2, 1.5))]
    h += links(0.0, 1.95, 1.225, 8, 0.36, 0.125, (('z', 90), ('x', -10))) + lamp(0.0, 2.36, 1.24, 0.08, False) + hooks([(0.75, 0.7, 1.90), (-0.75, 0.7, 1.90)])
    h += [q for a in range(0, 360, 51) for q in scope(-0.45 - math.sin(math.radians(a)) * 0.25, -0.45 + math.cos(math.radians(a)) * 0.25, 2.08, a)]
    h += cable([(1.28, 0.6, 1.12), (1.27, -0.4, 1.10), (1.24, -1.5, 1.12), (1.1, -2.3, 1.30), (0.3, -2.62, 1.34)]) + shovel(-1.24, 1.5, 1.10, 1.0) + axe(-1.36, 0.4, 1.10) + crowbar(1.36, 1.0, 1.10, 1.5) + bolts([(x, 1.30, 1.36) for x in np.linspace(-1.05, 1.05, 10)], 0.014, 'y')
    g += [box((0.56, 0.5, 0.44), PAINT, 0.10).move((0.12, 1.22, 1.55))] + barrel(1.3, 4.05, 0.086, 0.058, 1.55, (0.36, 0.105), 0.12)
    return h, t, g, dict(pivot=[0.12, 1.0, 0], turret=False, muzzle=[0.12, 4.08, 1.55], length=5.4, width=2.95, hatch=[-0.45, -0.45, 2.10], gauge=2.48, belt=0.40, axis=True, paste=True)


V['stug3'] = stug3


def tyre(x, y, z, r, w):
    s = 1 if x > 0 else -1
    m = [lathe([(r * 0.86, -w / 2), (r, -w * 0.32), (r, w * 0.32), (r * 0.86, w / 2)], 18, RUBBER, 'x').move((x, y, z)), lathe([(r * 0.56, 0), (r * 0.5, 0.02), (r * 0.2, -0.02), (r * 0.18, 0.05), (0.01, 0.05)], 12, PAINT, 'z', close=False).turn('y', 90 * s).move((x + s * w / 2, y, z))]
    m += [lathe([(0.016, 0), (0.014, 0.018)], 6, STEEL).turn('y', 90 * s).move((x + s * (w / 2 + 0.012), y + math.cos(a) * r * 0.36, z + math.sin(a) * r * 0.36)) for a in (k * math.pi / 3 for k in range(6))]
    return turning(m, y, z, r)


def halftrack():
    h, t, g = [], [], []
    h += [box((0.92, 1.5, 0.66), PAINT, 0.05, 0.94).move((0, 2.0, 1.22)), box((0.9, 5.6, 0.22), PAINT).move((0, 0.2, 0.75))]
    h += grille(0, 2.2, 1.555, 0.5, 0.7, 6)
    for k in range(7):
        h.append(box((0.8, 0.02, 0.05), PAINT).turn('x', 25).move((0, 2.77, 0.98 + k * 0.08)))
    h += [lathe([(0.13, -0.8), (0.14, -0.78), (0.14, 0.78), (0.13, 0.8)], 12, STEEL, 'x').move((0, 3.08, 0.72))]
    for s in (-1, 1):
        h += tyre(s * 0.84, 2.18, 0.45, 0.45, 0.24)
        f = [(s * 0.86, y, z) for y, z in ((2.82, 0.92), (2.62, 1.06), (2.2, 1.10), (1.8, 1.02), (1.35, 0.72))]
        for a, b in zip(f, f[1:]):
            q = [(x, y, z) for x, y, z in ((s * 0.44, a[1], a[2]), (s * 1.06, a[1], a[2]), (s * 1.06, b[1], b[2]), (s * 0.44, b[1], b[2]))][::s]
            h.append(modify(Mesh(q, [(0, 1, 2, 3)], PAINT), 'SOLIDIFY', thickness=0.02))
            h[-1].mat[:] = PAINT
        h.append(lathe([(0.10, 0), (0.09, 0.05), (0.01, 0.06)], 10, GLASS, close=False).turn('x', -90).move((s * 0.62, 2.9, 1.18)))
        # Bogie.
        for y in (-0.75, -1.05, -1.45, -1.75):
            h += wheel(s * 0.86, y, 0.22, 0.17, 0.26, 0, 0.4)
        h += wheel(s * 0.86, -0.28, 0.56, 0.24, 0.2, 5, 0.4, False) + wheel(s * 0.86, -2.25, 0.46, 0.26, 0.22, 5, 0.4, False)
        way = arc(-0.28, 0.56, 0.27, 95, -60) + [(-0.7, 0.03), (-1.8, 0.03)] + arc(-2.25, 0.46, 0.29, -65, -265)
        h += track(s * 0.86, 0.30, way, 0.13)
        # Side plates, open at the top.
        h += [box((0.03, 3.25, 0.98), PAINT).move((s * 1.04, -1.12, 1.55)), box((0.03, 0.95, 0.74), PAINT).move((s * 0.98, 0.98, 1.42)), box((0.34, 2.9, 0.03), INSIDE).move((s * 0.80, -1.2, 1.28))]
        for k in range(5):
            h.append(box((0.24, 0.34, 0.2), CANVAS, 0.05).move((s * 1.17, -0.1 - k * 0.55, 1.5 + (k % 2) * 0.05)).tint(0.9 + 0.05 * (k % 3), 0.9, 0.88))
    h += [box((2.1, 0.03, 0.98), PAINT).move((0, -2.75, 1.55)), box((2.05, 3.2, 0.03), INSIDE).move((0, -1.1, 1.05)), box((1.95, 0.03, 0.5), PAINT).turn('x', 18).move((0, 1.45, 1.92)), box((1.9, 0.5, 0.3), INSIDE, 0.05).move((0, 0.55, 1.25)), bundle(-0.2, -2.35, 1.07, 1.1, 0.16), jerrycan(1.12, 0.95, 1.05, 0), jerrycan(-1.12, 0.95, 1.05, 0)]
    h += stow(-0.55, 0.6, -1.75, 1.07, 33) + stow(-0.5, 0.55, -0.95, 1.07, 35) + stow(-0.98, 0.98, -2.92, 1.42, 38, 0.26) + [box((2.0, 0.30, 0.03), PAINT).move((0, -2.92, 1.40))]
    # The cab: fire wall behind the bonnet, floor, two seats, the wheel.
    h += [box((1.95, 0.03, 0.72), PAINT).move((0, 1.44, 1.38)), box((1.95, 1.0, 0.03), INSIDE).move((0, 0.96, 1.03)), box((1.9, 0.16, 0.05), INSIDE, 0.01).move((0, 1.36, 1.66))]
    h += [q for s in (-1, 1) for q in (box((0.52, 0.46, 0.14), CANVAS, 0.04).move((s * 0.52, 0.86, 1.22)).tint(0.62, 0.6, 0.55), box((0.52, 0.12, 0.5), CANVAS, 0.04).turn('x', 8).move((s * 0.52, 0.6, 1.48)).tint(0.62, 0.6, 0.55))]
    h += [tube([(-0.52 + math.cos(k * 0.5236) * 0.19, 1.16 + math.sin(k * 0.5236) * 0.165, 1.52 + math.sin(k * 0.5236) * 0.095) for k in range(13)], 0.013, 6, DARK), tube([(-0.52, 1.16, 1.52), (-0.52, 1.40, 1.25)], 0.02, 6, DARK)]
    h += [star(0, 2.62, 1.575, 0.0001), star(1.058, -1.0, 1.6, 0.24, (1, 0, 0)), star(-1.058, -1.0, 1.6, 0.24, (-1, 0, 0)), star(0, 1.68, 1.562, 0.24)]
    # Ring mount with the .50.
    t += [lathe([(0.52, 0), (0.55, 0), (0.55, 0.05), (0.52, 0.05), (0.52, 0)], 20, PAINT, close=False).move((0, 0, 2.14)), box((0.10, 0.70, 0.13), STEEL, 0.01).move((0, 0.42, 2.32)), tube([(0, 0.75, 2.34), (0, 1.7, 2.34)], 0.027, 8, STEEL), box((0.16, 0.3, 0.2), PACKS, 0.01).move((-0.18, 0.42, 2.28))]
    t = [m.move((0.35, 0.55, 0)) for m in t]
    return h, t, g, dict(pivot=[0.35, 0.55, 0], turret=True, muzzle=[0.35, 2.25, 2.34], length=6.2, width=2.22, hatch=[0.35, 0.45, 2.05], gauge=1.72, belt=0.30, wheels=True)


V['halftrack'] = halftrack


def sdkfz251():
    h, t, g = [], [], []
    # Long nose, body like a coffin: widest in the middle, open on top.
    h.append(loft([[(-0.45, 2.88, 0.75), (0.45, 2.88, 0.75), (0.62, 2.88, 0.98), (0.42, 2.88, 1.12), (-0.42, 2.88, 1.12), (-0.62, 2.88, 0.98)],
                   [(-0.55, 1.2, 0.62), (0.55, 1.2, 0.62), (0.92, 1.2, 1.12), (0.56, 1.2, 1.50), (-0.56, 1.2, 1.50), (-0.92, 1.2, 1.12)]]))
    n = [(-0.72, 0.62), (-1.02, 1.12), (-0.74, 1.76)]
    for s in (-1, 1):
        for (x0, z0), (x1, z1) in zip(n, n[1:]):
            q = [(s * -x0 * -1 * 1.0, 0, 0)]
            a = [(s * abs(x0), 1.2, z0), (s * abs(x0), -2.6, z0), (s * abs(x1), -2.75 if z1 < 1.5 else -2.5, z1), (s * abs(x1), 1.2 if z1 < 1.5 else 0.72, z1)]
            m = modify(Mesh(a, [(0, 1, 2, 3)] if s < 0 else [(3, 2, 1, 0)], PAINT), 'SOLIDIFY', thickness=0.03, offset=-1)
            m.mat[:] = PAINT
            h.append(m)
        for i, y in enumerate((-0.35, -0.72, -1.09, -1.46, -1.83, -2.2)):
            h += wheel(s * (0.90 if i % 2 else 0.78), y, 0.33, 0.29, 0.10, 0, 0.4)
        h += wheel(s * 0.84, 0.28, 0.55, 0.27, 0.2, 0, 0.4, False) + wheel(s * 0.84, -2.55, 0.42, 0.26, 0.2, 0, 0.4, False)
        way = arc(0.28, 0.55, 0.30, 95, -60) + [(-0.35, 0.03), (-2.2, 0.03)] + arc(-2.55, 0.42, 0.30, -65, -265) + [(-1.2, 0.68)]
        h += track(s * 0.84, 0.28, way, 0.13)
        h += tyre(s * 0.80, 2.22, 0.47, 0.47, 0.22) + [box((0.30, 1.1, 0.025), PAINT, 0.01).move((s * 0.82, 2.2, 0.98)), box((0.36, 3.4, 0.28), PAINT, 0.03).move((s * 0.92, -0.9, 0.82))]
        h += [box((0.34, 2.4, 0.05), WOOD).move((s * 0.60, -1.2, 1.05)), cross(s * 0.985, -0.6, 1.3, 0.12, s).turn('y', s * -24, (s * 0.985, -0.6, 1.3))]
    h += [box((1.4, 3.7, 0.03), INSIDE).move((0, -0.75, 0.78)), Mesh([(-0.74, -2.5, 1.76), (0.74, -2.5, 1.76), (1.0, -2.75, 1.12), (0.72, -2.6, 0.62), (-0.72, -2.6, 0.62), (-1.0, -2.75, 1.12)], [(0, 1, 2, 3, 4, 5)], PAINT)]
    h += [box((1.5, 0.75, 0.03), PAINT).move((0, 0.82, 1.76)), Mesh([(-0.74, 0.9, 1.76), (0.74, 0.9, 1.76), (0.9, 1.22, 1.4), (-0.9, 1.22, 1.4)], [(0, 3, 2, 1)], PAINT), box((0.42, 0.7, 0.03), PAINT).turn('x', -13).move((0.22, 2.0, 1.36)), box((0.42, 0.7, 0.03), PAINT).turn('x', -13).move((-0.24, 2.0, 1.36))]
    h += [bundle(0.0, -2.3, 1.1, 1.2, 0.13, 0, 0.9)] + stow(-0.40, 0.42, -0.55, 0.80, 41) + stow(-0.40, 0.42, -1.35, 0.80, 44) + stow(-0.38, 0.36, -1.95, 0.80, 47)
    t += [Mesh([(-0.34, 0.16, 1.78), (0, 0.34, 1.78), (0.34, 0.16, 1.78), (0.34, 0.12, 2.12), (0, 0.30, 2.12), (-0.34, 0.12, 2.12)], [(0, 1, 4, 5), (1, 2, 3, 4)], PAINT), box((0.06, 0.6, 0.08), STEEL, 0.01).move((0, 0.1, 1.98)), tube([(0, 0.4, 1.99), (0, 0.95, 1.99)], 0.02, 8, STEEL)]
    t = [m.move((0, 0.62, 0)) for m in t]
    return h, t, g, dict(pivot=[0, 0.62, 0], turret=True, muzzle=[0, 1.6, 1.99], length=5.8, width=2.1, hatch=[0, 0.30, 1.86], gauge=1.68, belt=0.28, wheels=True, axis=True)


V['sdkfz251'] = sdkfz251


def field_gun(german):
    h, t, g = [], [], []
    r = 0.47 if german else 0.41
    x = 0.86 if german else 0.78
    for s in (-1, 1):
        h += tyre(s * x, 0.05, r, r, 0.20)
        # Trails spread wide, spades dug in.
        end = (s * (1.15 if german else 1.0), -3.0 if german else -2.7, 0.16)
        h += [tube([(s * 0.3, -0.1, 0.58), end], [0.075, 0.06], 6, PAINT), box((0.42, 0.06, 0.34), PAINT, 0.01).turn('z', s * 18).move((end[0], end[1] - 0.05, 0.12))]
    h.append(tube([(-x, 0.05, r), (x, 0.05, r)], 0.055, 8, PAINT))
    if german:
        for dy in (0.42, 0.47):
            t.append(loft([[(-1.0, dy, 0.42), (1.0, dy, 0.42), (1.0, dy + 0.02, 0.42), (-1.0, dy + 0.02, 0.42)], [(-1.0, dy - 0.12, 1.0), (1.0, dy - 0.12, 1.0), (1.0, dy - 0.10, 1.0), (-1.0, dy - 0.10, 1.0)], [(-0.72, dy - 0.28, 1.28), (0.72, dy - 0.28, 1.28), (0.72, dy - 0.26, 1.28), (-0.72, dy - 0.26, 1.28)]]))
    else:
        t.append(loft([[(-0.95, 0.36, 0.36), (0.95, 0.36, 0.36), (0.95, 0.375, 0.36), (-0.95, 0.375, 0.36)], [(-0.95, 0.30, 0.85), (0.95, 0.30, 0.85), (0.95, 0.315, 0.85), (-0.95, 0.315, 0.85)], [(-0.55, 0.24, 1.1), (0.55, 0.24, 1.1), (0.55, 0.255, 1.1), (-0.55, 0.255, 1.1)]]))
    z = 0.92 if german else 0.76
    g += [box((0.26, 0.55, 0.26), STEEL, 0.03).move((0, -0.62, z)), box((0.30, 1.1, 0.16), PAINT, 0.03).move((0, 0.0, z - 0.17)), tube([(0, -0.4, z), (0, 0.6, z)], 0.09, 10, PAINT)]
    g += barrel(0.4, 2.55 if german else 2.05, 0.085 if german else 0.065, 0.056 if german else 0.042, z, (0.34, 0.10) if german else None)
    h += [box((0.75, 0.32, 0.24), WOOD, 0.01).move((1.75, -1.7, 0.13)).tint(1.1, 1.1, 1.0), box((0.75, 0.32, 0.24), WOOD, 0.01).turn('z', 12).move((1.8, -2.15, 0.13))] + [tube([(1.3, -2.4 - k * 0.12, 0.05), (1.75, -2.45 - k * 0.12, 0.05)], 0.042, 8, STEEL).tint(3.0, 2.2, 1.0) for k in range(3)]
    return h, t, g, dict(pivot=[0, 0.0, 0], turret=True, muzzle=[0, 2.6 if german else 2.1, z], length=3.6, width=2.0, gun=True, axis=german)


V['pak40'] = lambda: field_gun(True)
V['m1at57'] = lambda: field_gun(False)

# ------------------------------------------------------------------ Eastern front, in a file of their own
EAST = {}


def flat_hull(points, mat=PAINT):
    """Closed body from eight corners: four below (front right, front left, back left, back right) and four above."""
    m = Mesh(points, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat)
    if ((m.v - m.v.mean(0)) * normals(m)).sum() < 0:
        m.flip()
    return m


def drum(x, y, z, l=0.9, r=0.19):
    """Outside fuel drum with its straps."""
    p = [lathe([(r * 0.93, -l / 2), (r, -l / 2 + 0.02), (r, l / 2 - 0.02), (r * 0.93, l / 2)], 16, PLATE, 'y').move((x, y, z))]
    return p + [lathe([(r * 1.03, -0.025), (r * 1.03, 0.025)], 16, PLATE, 'y').move((x, y + q * l * 0.3, z)).tint(0.9, 0.9, 0.9) for q in (-1, 1)]


def t34():
    h, t, g = [], [], []
    # Pointed nose, everything sloped, tracks half hidden below the sponsons.
    h.append(flat_hull([(0.88, 2.62, 0.62), (-0.88, 2.62, 0.62), (-0.88, -2.55, 0.42), (0.88, -2.55, 0.42), (0.88, 2.95, 0.98), (-0.88, 2.95, 0.98), (-0.88, -2.95, 1.0), (0.88, -2.95, 1.0)]))
    h.append(flat_hull([(1.47, 2.93, 0.99), (-1.47, 2.93, 0.99), (-1.47, -2.93, 0.99), (1.47, -2.93, 0.99), (1.02, 1.62, 1.57), (-1.02, 1.62, 1.57), (-1.02, -2.05, 1.57), (1.02, -2.05, 1.57)]))
    for s in (-1, 1):
        for i, y in enumerate((1.86, 0.98, 0.02, -0.88, -1.76)):
            h += wheel(s * 1.24, y, 0.45, 0.41, 0.34, 6, 0.34, True, 0.5)
        h += wheel(s * 1.24, 2.56, 0.70, 0.31, 0.26, 6, 0.4, False) + wheel(s * 1.24, -2.50, 0.62, 0.34, 0.26, 6, 0.4, False)
        # No return rollers: the track lies on the wheels and sags between them.
        way = arc(2.56, 0.70, 0.36, 95, -55) + [(1.86, 0.03), (-1.76, 0.03)] + arc(-2.50, 0.62, 0.39, -65, -262) + [(-1.76, 0.92), (-1.32, 0.88), (-0.88, 0.91), (-0.42, 0.86), (0.02, 0.91), (0.5, 0.86), (0.98, 0.91), (1.42, 0.88), (1.86, 0.93)]
        h += track(s * 1.24, 0.50, way, 0.172)
        h += [box((0.54, 0.50, 0.022), PAINT).turn('x', -24).move((s * 1.23, 3.08, 0.99)), box((0.54, 0.40, 0.022), PAINT).turn('x', 22).move((s * 1.23, -3.06, 1.0))]
        h += drum(s * 1.30, -1.65, 1.42, 0.92, 0.18)
        h += [tube([(s * 1.30, 0.95, 1.33), (s * 1.38, 0.95, 1.40), (s * 1.38, 0.35, 1.40), (s * 1.30, 0.35, 1.33)], 0.014, 6, PAINT), tube([(s * 1.24, -0.35, 1.38), (s * 1.31, -0.35, 1.46), (s * 1.31, -0.90, 1.46), (s * 1.24, -0.90, 1.38)], 0.014, 6, PAINT)]
        h += [tube([(s * 0.45, 2.93, 0.92), (s * 0.45, 3.08, 0.90), (s * 0.45, 3.08, 0.78), (s * 0.45, 2.90, 0.76)], 0.032, 8, STEEL)]
        # Exhausts through armoured cowls in the back plate.
        h += [lathe([(0.11, -0.10), (0.11, 0.05), (0.07, 0.09)], 12, PAINT, 'y').move((s * 0.52, -2.62, 1.30)), tube([(s * 0.52, -2.62, 1.30), (s * 0.52, -2.92, 1.24)], 0.055, 10, RUST)]
    # Driver's hatch in the front plate with two hoods, ball mount beside it.
    slope = math.degrees(math.atan2(0.58, 1.31))
    h += [q.turn('x', -slope).move((-0.36, 2.24, 1.31)) for q in (box((0.60, 0.62, 0.06), PAINT, 0.02), box((0.15, 0.12, 0.07), PAINT, 0.02).move((-0.14, 0.12, 0.06)), box((0.15, 0.12, 0.07), PAINT, 0.02).move((0.14, 0.12, 0.06)))]
    h += [lathe([(0.17, 0), (0.15, 0.08), (0.09, 0.14), (0.01, 0.16)], 14, PAINT, close=False).turn('x', -40).move((0.42, 2.26, 1.32)), tube([(0.42, 2.34, 1.40), (0.42, 2.72, 1.42)], 0.018, 8, STEEL)]
    h += lamp(-1.05, 2.12, 1.36, 0.08, False) + links(0.72, 2.45, 1.21, 1, 0.42, 0.17, (('x', -slope),)) + links(0.0, 2.72, 1.10, 2, 0.46, 0.17, (('z', 90), ('x', -slope)))
    # Engine deck: raised middle, louvres, round transmission hatch in the back plate.
    h += [box((1.5, 1.05, 0.07), PAINT, 0.02).move((0, -0.98, 1.60)), box((0.62, 0.80, 0.05), PAINT, 0.015).move((0, -0.98, 1.655))] + grille(0, -1.80, 1.585, 1.75, 0.50, 6) + grille(0.60, -0.98, 1.64, 0.32, 0.8, 7) + grille(-0.60, -0.98, 1.64, 0.32, 0.8, 7)
    back = math.degrees(math.atan2(0.57, 0.88))
    h += [q.turn('x', back).move((0, -2.50, 1.29)) for q in ([lathe([(0.27, 0), (0.27, 0.03), (0.24, 0.045), (0.01, 0.05)], 18, PAINT, close=False).turn('z', 0)] + bolts([(math.cos(k) * 0.245, math.sin(k) * 0.245, 0.03) for k in np.linspace(0, 2 * math.pi, 9)[:-1]], 0.016))]
    h += cable([(1.16, 1.5, 1.38), (1.20, 0.6, 1.36), (1.21, -0.3, 1.36), (1.16, -1.0, 1.46)]) + shovel(-1.12, 0.95, 1.47, 1.0) + crowbar(-1.20, -0.2, 1.38, 1.3) + [box((0.26, 0.62, 0.16), PLATE, 0.015).move((-1.18, 1.85, 1.16)), box((1.35, 0.42, 0.20), CANVAS, 0.07).move((0, -2.28, 1.62)), bundle(0.0, -2.0, 1.63, 0.9, 0.11, 4, 1.05)]
    # Six sided cast turret with two round hatches.
    out = [(-0.42, 1.08), (0.42, 1.08), (0.98, 0.38), (0.94, -0.62), (0.60, -1.12), (-0.60, -1.12), (-0.94, -0.62), (-0.98, 0.38)]
    t.append(rise(out, [(1.60, 0.93, 0.93, 0), (1.66, 1.0, 1.0, 0), (2.16, 0.86, 0.90, -0.03), (2.24, 0.78, 0.83, -0.04)]))
    t += [hatch(0.36, -0.30, 2.24, 0.30), hatch(-0.36, -0.30, 2.24, 0.30, True)] + scope(0.40, 0.42, 2.23) + scope(-0.40, 0.42, 2.23) + [lathe([(0.17, 0), (0.16, 0.07), (0.10, 0.11), (0.01, 0.12)], 14, PAINT, close=False).move((0.0, -0.80, 2.23)), tube([(0.62, -0.62, 2.12), (0.63, -0.66, 3.5)], [0.011, 0.004], 5, STEEL)]
    t += [tube([(q * 0.90, 0.32, 1.98), (q * 0.99, 0.30, 2.04), (q * 0.97, -0.38, 2.04), (q * 0.88, -0.38, 1.98)], 0.014, 6, PAINT) for q in (-1, 1)] + hooks([(0.55, 0.55, 2.22), (-0.55, 0.55, 2.22), (0.0, -0.98, 2.22)])
    # Tactical number painted by hand.
    for q in (-1, 1):
        for k, seg in enumerate(((0, 1, 0, 0.13), (0, -1, 0, 0.13), (1, 0, 0.05, 0))):
            pass
    g += [lathe([(0.24, -0.27), (0.25, -0.24), (0.25, 0.24), (0.24, 0.27)], 14, PAINT, 'x').move((0, 1.05, 1.95)), box((0.36, 0.52, 0.30), PAINT, 0.09).move((0, 1.28, 1.95))] + barrel(1.4, 3.62, 0.080, 0.058, 1.95) + [tube([(0.20, 1.1, 1.95), (0.20, 1.52, 1.95)], 0.017, 8, STEEL)]
    return h, t, g, dict(pivot=[0, 0.42, 0], turret=True, muzzle=[0, 3.64, 1.95], length=6.1, width=3.0, hatch=[-0.36, -0.30, 2.24], gauge=2.45, belt=0.50, cast=True, red=True)


EAST['t34'] = t34


def su76():
    h, t, g = [], [], []
    h.append(cross_hull([(2.45, 0.78, 0.78, 0.55, 0.82, 0.04), (2.10, 0.78, 0.78, 0.40, 1.04, 0.03), (1.25, 0.78, 0.78, 0.36, 1.16, 0.03), (-2.05, 0.78, 0.78, 0.36, 1.16, 0.03), (-2.42, 0.78, 0.78, 0.62, 1.10, 0.03)]))
    h.append(flat_hull([(1.32, 1.42, 1.02), (-1.32, 1.42, 1.02), (-1.32, -2.38, 1.02), (1.32, -2.38, 1.02), (1.20, 0.62, 1.42), (-1.20, 0.62, 1.42), (-1.20, -2.30, 1.42), (1.20, -2.30, 1.42)]))
    for s in (-1, 1):
        for y in (1.55, 0.93, 0.31, -0.31, -0.93, -1.55):
            h += wheel(s * 1.10, y, 0.31, 0.275, 0.17, 5, 0.34)
        h += wheel(s * 1.10, 2.18, 0.56, 0.27, 0.16, 8, 0.4, False) + wheel(s * 1.10, -2.12, 0.42, 0.275, 0.16, 5, 0.34)
        for y in (1.1, 0.0, -1.1):
            h += wheel(s * 1.08, y, 0.80, 0.09, 0.14, 0, 0.5, False)
        way = arc(2.18, 0.56, 0.31, 95, -55) + [(1.55, 0.03), (-1.6, 0.03)] + arc(-2.12, 0.42, 0.32, -70, -262) + [(-1.1, 0.91), (0.0, 0.91), (1.1, 0.90)]
        h += track(s * 1.10, 0.30, way, 0.112, 0.04)
        h += guard(s, 0.77, 1.30, -2.4, 2.24, 1.01, 0.42)
        # Side plates of the fighting room, leaning inwards, open at the top and the back.
        q = [(s * 1.31, 0.72, 1.05), (s * 1.30, -2.36, 1.05), (s * 1.06, -2.20, 2.02), (s * 1.02, 0.03, 2.07), (s * 1.285, 0.64, 1.39)]
        p = Mesh(q, [(0, 1, 2, 3, 4)] if s > 0 else [(4, 3, 2, 1, 0)], PAINT)
        p = modify(p, 'SOLIDIFY', thickness=0.022, offset=-1)
        p.mat = np.full(len(p.v), PAINT)
        p.paint = np.ones((len(p.v), 3))
        h.append(p)
        h += [box((0.24, 0.9, 0.14), PLATE, 0.015).move((s * 1.12, 1.2, 1.10)), tube([(s * 1.22, -0.5, 1.45), (s * 1.30, -0.5, 1.52), (s * 1.27, -1.3, 1.52), (s * 1.20, -1.3, 1.45)], 0.013, 6, PAINT)]
    # Front plate of the room, low back wall, floor.
    front = modify(Mesh([(-1.28, 0.62, 1.40), (1.28, 0.62, 1.40), (1.02, 0.04, 2.06), (-1.02, 0.04, 2.06)], [(0, 1, 2, 3)], PAINT), 'SOLIDIFY', thickness=0.03, offset=-1)
    front.mat, front.paint = np.full(len(front.v), PAINT), np.ones((len(front.v), 3))
    h += [front, box((2.2, 0.03, 0.55), PAINT).move((0, -2.33, 1.36)), box((2.1, 2.7, 0.03), INSIDE).move((0, -0.95, 1.12)), tube([(-1.02, 0.02, 2.06), (-1.06, -2.2, 2.02), (1.06, -2.2, 2.02), (1.02, 0.02, 2.06)], 0.018, 6, PAINT)]
    h += [box((0.42, 0.55, 0.62), INSIDE, 0.02).move((0.72, -1.65, 1.42)), box((0.40, 0.45, 0.35), INSIDE, 0.04).move((-0.55, -0.25, 1.30)), box((0.40, 0.45, 0.30), INSIDE, 0.04).move((0.55, -0.35, 1.28)), box((0.9, 0.4, 0.26), WOOD, 0.012).move((-0.45, -1.95, 1.27)), bundle(0.15, -1.35, 1.14, 0.9, 0.13, 25)]
    h += [hatch(-0.30, 1.52, 1.10, 0.27)] + grille(0.45, 1.25, 1.17, 0.5, 0.7, 6) + lamp(-0.62, 2.02, 1.12, 0.075, False) + links(0.30, 2.02, 1.02, 3, 0.28, 0.115, (('z', 90), ('x', -14))) + cable([(-0.75, -2.42, 1.0), (-0.3, -2.46, 0.86), (0.3, -2.46, 0.86), (0.75, -2.42, 1.0)]) + shovel(-1.12, -0.6, 1.05, 0.95)
    h += [q for s in (-1, 1) for q in [tube([(s * 0.42, 2.44, 0.76), (s * 0.42, 2.56, 0.74), (s * 0.42, 2.56, 0.64), (s * 0.42, 2.42, 0.62)], 0.026, 8, STEEL)]] + bolts([(x, 0.56, 1.50) for x in np.linspace(-1.1, 1.1, 8)], 0.014, 'y')
    h += [q for k in range(7) for q in shell(0.98, -0.55 - k * 0.105, 1.14, 0.60, 0.043)] + [box((0.05, 0.78, 0.05), PAINT).move((0.91, -0.86, 1.42))]
    # The field gun with its cradle, box shaped mantlet.
    g += [box((0.62, 0.46, 0.52), PAINT, 0.06).move((0.02, 0.62, 1.62)), box((0.28, 0.95, 0.22), PAINT, 0.04).move((0.02, 1.15, 1.50)), box((0.24, 0.75, 0.24), STEEL, 0.03).move((0.02, -0.35, 1.64))] + barrel(0.8, 2.72, 0.078, 0.052, 1.64, (0.34, 0.095), 0.02)
    return h, t, g, dict(pivot=[0.02, 0.6, 0], turret=False, muzzle=[0.02, 2.75, 1.64], length=5.0, width=2.72, hatch=[-0.55, -0.9, 2.05], gauge=2.20, belt=0.30, red=True)


EAST['su76'] = su76


def tiger():
    h, t, g = [], [], []
    h.append(box((1.86, 5.75, 0.62), PAINT, 0.02).move((0, -0.05, 0.78)))
    h.append(cross_hull([(3.10, 0.93, 0.93, 0.62, 0.98, 0.03), (2.86, 0.93, 0.93, 0.47, 1.10, 0.03), (2.60, 0.93, 0.93, 0.47, 1.10, 0.03)]))
    # Upright box: that is what makes it a Tiger.
    h += [box((3.14, 5.0, 0.72), PAINT, 0.02).move((0, -0.58, 1.44)), box((3.14, 0.10, 0.62), PAINT, 0.015).turn('x', -9).move((0, 1.98, 1.42))]
    h.append(flat_hull([(0.93, 3.02, 0.99), (-0.93, 3.02, 0.99), (-0.93, 1.90, 1.02), (0.93, 1.90, 1.02), (0.93, 2.94, 1.08), (-0.93, 2.94, 1.08), (-0.93, 1.90, 1.20), (0.93, 1.90, 1.20)]))
    for s in (-1, 1):
        for i, y in enumerate((2.02, 1.50, 0.98, 0.46, -0.06, -0.58, -1.10, -1.62)):
            h += wheel(s * (1.56 if i % 2 else 1.28), y, 0.44, 0.40, 0.14, 0, 0.42, True, 0.2)
        h += wheel(s * 1.415, 2.62, 0.72, 0.40, 0.34, 0, 0.4, False) + wheel(s * 1.415, -2.42, 0.62, 0.30, 0.30, 0, 0.35, False)
        way = arc(2.62, 0.72, 0.45, 95, -50) + [(2.05, 0.035), (-1.75, 0.035)] + arc(-2.42, 0.62, 0.36, -62, -262) + [(-1.4, 0.95), (0.4, 0.92), (1.8, 0.97)]
        h += track(s * 1.415, 0.725, way, 0.13, 0.06)
        for k in range(4):
            h.append(box((0.235, 1.18, 0.014), PLATE).turn('x', (k * 31 % 5 - 2) * 0.5).turn('y', s * (9 + k * 17 % 5)).move((s * 1.68, 1.35 - k * 1.21, 1.09)).tint(0.95 + 0.03 * (k % 3), 0.95, 0.95))
        h += [box((0.86, 0.72, 0.022), PLATE).turn('x', -12).move((s * 1.355, 2.60, 1.20)), tube([(s * 0.66, 3.02, 0.86), (s * 0.66, 3.24, 0.84), (s * 0.66, 3.24, 0.70), (s * 0.66, 3.0, 0.68)], 0.034, 8, STEEL)]
        # Exhausts in their shields, air cleaners.
        h += [lathe([(0.17, 0), (0.17, 0.72), (0.12, 0.78)], 14, RUST).move((s * 0.42, -3.24, 0.98)), box((0.44, 0.03, 0.66), PLATE, 0.01).move((s * 0.42, -3.45, 1.34)), box((0.03, 0.24, 0.66), PLATE).move((s * 0.64, -3.33, 1.34))]
        h += hooks([(s * 1.42, 1.5, 1.80), (s * 1.42, -2.8, 1.80)]) + scope(s * 0.78, 1.62, 1.82, -s * 20) + [hatch(s * 0.78, 1.28, 1.80, 0.25)]
    h += [lathe([(0.15, 0), (0.12, 0.08), (0.01, 0.12)], 12, PAINT, close=False).turn('x', -90).move((0.72, 2.03, 1.44)), tube([(0.72, 2.1, 1.44), (0.72, 2.42, 1.45)], 0.02, 8, STEEL), box((0.42, 0.06, 0.16), PAINT, 0.02).move((-0.72, 2.03, 1.50)), box((0.34, 0.075, 0.03), DARK).move((-0.72, 2.03, 1.50))]
    h += grille(-0.98, -1.95, 1.805, 0.62, 0.95, 7) + grille(0.98, -1.95, 1.805, 0.62, 0.95, 7) + grille(-0.98, -2.78, 1.805, 0.62, 0.42, 4) + grille(0.98, -2.78, 1.805, 0.62, 0.42, 4) + [box((0.98, 1.05, 0.04), PAINT, 0.012).move((0, -2.12, 1.82))]
    h += lamp(0.0, 2.55, 1.24, 0.08, False) + links(0.0, 2.98, 0.86, 6, 0.40, 0.13, (('z', 90), ('x', -80))) + cable([(-1.40, 1.6, 1.82), (-1.46, 0.6, 1.82), (-1.46, -0.6, 1.82), (-1.40, -1.4, 1.82)], 0.020) + cable([(1.40, 1.6, 1.82), (1.46, 0.6, 1.82), (1.46, -0.6, 1.82), (1.40, -1.4, 1.82)], 0.020) + shovel(0.0, 1.45, 1.82, 1.0) + crowbar(1.30, -0.2, 1.82, 1.7) + axe(-1.30, 0.0, 1.82)
    h += [box((0.40, 0.30, 0.34), WOOD, 0.012).move((0.0, -3.30, 1.02)), jerrycan(1.0, -3.0, 1.81, 90)] + bolts([(s * 1.575, y, z) for s in (-1, 1) for y in np.linspace(-2.9, 1.7, 12) for z in (1.18, 1.72)], 0.014, 'x')
    # Horseshoe turret: flat front, one bent plate round the back.
    out = [(-0.80, 1.02), (0.80, 1.02), (1.02, 0.55)] + [(math.cos(a) * 1.05, -0.15 + math.sin(a) * 1.05) for a in np.linspace(0, -math.pi, 11)] + [(-1.02, 0.55)]
    t.append(rise(out, [(1.82, 1.0, 1.0, 0), (2.60, 0.985, 0.985, 0), (2.64, 0.95, 0.95, 0)]))
    t += [lathe([(0.36, 0), (0.36, 0.26), (0.31, 0.32), (0.28, 0.32), (0.26, 0.10), (0.01, 0.10)], 18, PAINT, close=False).move((-0.46, -0.32, 2.64)), hatch(0.50, 0.05, 2.64, 0.26), lathe([(0.14, 0), (0.14, 0.05), (0.05, 0.07)], 12, PAINT).move((0.0, 0.55, 2.64)), lathe([(0.17, 0), (0.17, 0.09), (0.13, 0.12)], 14, PAINT).move((0.28, -0.72, 2.64))]
    t += [q for a in range(0, 360, 60) for q in scope(-0.46 - math.sin(math.radians(a)) * 0.31, -0.32 + math.cos(math.radians(a)) * 0.31, 2.90, a)] + hooks([(0.85, 0.75, 2.58), (-0.85, 0.75, 2.58)])
    t += [box((1.35, 0.42, 0.42), PLATE, 0.05).move((0, -1.42, 2.22)), cross(1.052, -0.1, 2.24, 0.17, 1), cross(-1.052, -0.1, 2.24, 0.17, -1)] + links(1.06, 0.36, 2.22, 2, 0.62, 0.15, (('y', 90),)) + links(-1.06, 0.36, 2.22, 2, 0.62, 0.15, (('y', -90),))
    t += [lathe([(0.055, 0), (0.05, 0.16)], 8, PLATE).turn('x', -35).move((q * 0.88, 0.95 - k * 0.12, 2.40)) for q in (-1, 1) for k in range(3)]
    g += [box((1.62, 0.20, 0.66), PAINT, 0.07).move((0, 1.13, 2.20)), box((0.62, 0.30, 0.44), PAINT, 0.08).move((0.0, 1.30, 2.20)), lathe([(0.21, 0), (0.19, 0.42), (0.16, 0.46)], 16, PAINT).turn('x', -90).move((0, 1.40, 2.20))] + barrel(1.7, 5.29, 0.118, 0.078, 2.20, (0.52, 0.145)) + [tube([(0.46, 1.2, 2.20), (0.46, 1.46, 2.20)], 0.02, 8, STEEL), lathe([(0.03, 0), (0.03, 0.004)], 8, DARK).turn('x', -90).move((-0.46, 1.235, 2.24)), lathe([(0.03, 0), (0.03, 0.004)], 8, DARK).turn('x', -90).move((-0.56, 1.235, 2.24))]
    return h, t, g, dict(pivot=[0, 0.02, 0], turret=True, muzzle=[0, 5.32, 2.20], length=6.32, width=3.56, hatch=[-0.46, -0.32, 2.80], gauge=2.83, belt=0.725, axis=True, paste=True)


EAST['tiger'] = tiger


def field_gun_east(big):
    h, t, g = [], [], []
    r, x = (0.46, 0.76) if big else (0.44, 0.72)
    for s in (-1, 1):
        # Pressed wheels with rubber tyres.
        h += tyre(s * x, 0.0, r, r, 0.17)
        end = (s * (0.95 if big else 0.85), -2.55 if big else -2.25, 0.14)
        h += [tube([(s * 0.26, -0.1, 0.55), end], [0.07, 0.055], 8, PAINT), box((0.36, 0.05, 0.30), PAINT, 0.01).turn('z', s * 18).move((end[0], end[1] - 0.05, 0.12))]
    h.append(tube([(-x, 0.0, r), (x, 0.0, r)], 0.05, 8, PAINT))
    w, top, z = (0.80, 1.36, 0.88) if big else (0.78, 1.16, 0.70)
    # Shield in two halves with the folding lower flap; the upper edge of the ZiS-3 is wavy to hide it in grass.
    n = 13
    up_ = [(-w + 2 * w * i / (n - 1), top - 0.05 + (0.05 * math.sin(i * 1.7) if big else 0.0) - 0.10 * abs(i / (n - 1) * 2 - 1) ** 3) for i in range(n)]
    v = [(px, 0.34 - (pz - 0.4) * 0.20 + d, pz) for d in (0.0, 0.012) for px, pz in [(-w, 0.36), (w, 0.36)] + up_[::-1]]
    k = n + 2
    m = Mesh(v, [tuple(range(k)), tuple(range(2 * k - 1, k - 1, -1))] + [(i, k + i, k + (i + 1) % k, (i + 1) % k) for i in range(k)], PAINT)
    if ((m.v - m.v.mean(0)) * normals(m)).sum() < 0:
        m.flip()
    t += [m, box((w * 1.6, 0.015, 0.24), PAINT).turn('x', 14).move((0, 0.36, 0.24)), box((0.10, 0.04, 0.16), DARK).move((-0.22, 0.24, z + 0.14))]
    g += [box((0.24, 0.55, 0.24), STEEL, 0.03).move((0, -0.55, z)), box((0.26, 1.35, 0.14), PAINT, 0.03).move((0, 0.25, z - 0.15)), box((0.20, 0.9, 0.12), PAINT, 0.04).move((0, 0.35, z + 0.13)), tube([(0, -0.35, z), (0, 0.6, z)], 0.08, 12, PAINT)]
    g += barrel(0.5, 2.72 if big else 2.62, 0.075 if big else 0.052, 0.052 if big else 0.034, z, (0.34, 0.095) if big else None)
    h += [box((0.78, 0.34, 0.24), WOOD, 0.01).move((1.65, -1.6, 0.13)).tint(1.05, 1.08, 0.9), box((0.78, 0.34, 0.24), WOOD, 0.01).turn('z', 10).move((1.70, -2.02, 0.13)).tint(1.05, 1.08, 0.9)] + [tube([(1.2, -2.3 - q * 0.12, 0.05), (1.62, -2.36 - q * 0.12, 0.05)], 0.040, 8, STEEL).tint(3.0, 2.2, 1.0) for q in range(3)]
    return h, t, g, dict(pivot=[0, 0.0, 0], turret=True, muzzle=[0, 2.8 if big else 2.66, z], length=3.6, width=1.9, gun=True, red=True)


EAST['zis3'] = lambda: field_gun_east(True)
EAST['m42'] = lambda: field_gun_east(False)
FILE = 'vehicles.bin'
if 'east' in sys.argv:
    sys.argv.remove('east')
    V, FILE = EAST, 'vehicles-east.bin'

args = [a for a in sys.argv[1:] if a != 'picture']
want = args or list(V)
LOOK = {PAINT: (.36, .37, .25), PLATE: (.36, .37, .25), STEEL: (.24, .24, .25), WOOD: (.45, .33, .2), RUBBER: (.13, .13, .13), TRACK: (.26, .23, .20), CANVAS: (.44, .42, .30), DARK: (.05, .05, .05), STAR: (.85, .85, .82), PACKS: (.38, .39, .27), GLASS: (.8, .8, .7), INSIDE: (.30, .31, .22), RUST: (.36, .24, .17)}
GER = {**LOOK, PAINT: (.60, .52, .36), PLATE: (.60, .52, .36), PACKS: (.45, .42, .30), INSIDE: (.45, .40, .30)}
if 'picture' in sys.argv:
    name = want[0]
    h, t, g, info = V[name]()
    show = [Mesh(q.v, q.f, q.mat, None, q.paint) for m in h + t + g for q in bevelled(m)]
    m = join(show)
    m.move((0, 0, 0))
    picture([m], os.path.join(HERE, f'../../shots/v-{name}.png'), GER if info.get('axis') else LOOK, ((5.6, 8.0, 5.8), (0, 0.4, 0.9)), (760, 560), 46, 12, sun=(0.7, 0.2, 1.2))
    sys.exit()

out = Pack(7.0)
for name in want:
    AXLES.clear()
    STEP[0] = 0.0
    h, t, g, info = V[name]()
    info.update(axles=[list(a) for a in AXLES], step=STEP[0])

    def cut(m):
        q = bevelled(m)
        for x in q:
            x.part = getattr(m, 'part', 0)
        return q
    fine = {p: [q for m in l for q in cut(m)] for p, l in ((HULL, h), (TURRET, t), (GUN, g))}
    ms = fine[HULL] + fine[TURRET] + fine[GUN]
    ids = np.concatenate([np.full(len(m.v), m.part or p) for p, l in fine.items() for m in l])
    kind = np.concatenate([np.full(len(m.v), p) for p, l in fine.items() for m in l])
    m = join([Mesh(x.v, x.f, x.mat, None, x.paint) for x in ms])
    m.ao = open_sky(m, 20, 0.7)
    axle = np.array([AXLES[i - 70][:2] if i >= 70 else (np.nan, np.nan) for i in ids], float)
    out.add(name, 0, thin(seen_only(m, axle=axle), 1), ids, sharp=32, hold=info)
    # Lower levels: every part thinned by itself, so that turret and gun stay separate.
    for lvl, goal in ((1, 1500), (2, 420)):
        pieces, pid = [], []
        for p, l in ((HULL, h), (TURRET, t), (GUN, g)):
            if not l:
                continue
            q = join([Mesh(x.v, x.f, x.mat, None, x.paint) for x in l])
            q.ao = m.ao[kind == p][nearest(m.v[kind == p], q.v)[1]]
            share = {HULL: 0.62, TURRET: 0.28, GUN: 0.10}[p]
            q = skin_over(q, 0.035 if lvl == 1 else 0.07, int(goal * share), 0.0) if p != GUN else thin(q, min(1, goal * share / sum(len(f) - 2 for f in q.f)))
            pieces.append(q)
            pid.append(np.full(len(q.v), p))
        j = join([Mesh(x.v, x.f, x.mat, None, x.paint) for x in pieces])
        j.ao = np.concatenate([x.ao for x in pieces])
        out.add(name, lvl, j, np.concatenate(pid), sharp=36)
out.write(os.path.join(HERE, '../../public/models', FILE if not args else f'vehicles-{want[0]}.bin'))
