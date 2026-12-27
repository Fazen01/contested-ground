"""Builds the American and German infantryman.  python art/men/soldier.py us|de [picture]
Needs Blender as a Python package (pip install bpy==5.3.1) and scipy, and the CC0 base described in body.py.
Result: public/models/men-us.bin and men-de.bin, read by src/render/men/model.ts."""
import json
import math
import os
import sys
import time

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import body  # noqa: E402
from kit import *  # noqa: E402,F403
from mathutils import Vector  # noqa: E402

SKIN, HAIR, EYE, JACKET, TROUSERS, LEGGINGS, BOOTS, WEB, HELMET, STEEL, WOOD, LEATHER, PACK, CANTEEN, BADGE, WHITE = range(16)
# Optional parts, switched on and off for each man in the game.
ALWAYS, P_HELMET, P_PACK, P_MEDIC, P_RADIO, P_LEADER, P_BELT, P_BANDAGE, P_SLING, P_CAP = range(10)
CACHE = os.environ.get('CLOTH_CACHE', '/tmp/clothcache')

nation = sys.argv[1]
US = nation == 'us'
names = [n for n, _ in body.BONES]
fresh()
base = body.load({'macrodetails/universal-male-young-averagemuscle-averageweight': 0.8} if US else {})
V, W, J = base['v'], base['weights'], base['joints']
FINGERS = ['index', 'middle', 'ring', 'pinky', 'thumb']


# ------------------------------------------------------------------ hands closed around a weapon
def curl_hands():
    raw = base['finger']
    for side in 'lr':
        wrist = J['hand_' + side][0]
        a, b = J['index_01_' + side][0], J['pinky_01_' + side][0]
        palm = np.cross(a - wrist, b - wrist)
        palm /= np.linalg.norm(palm)
        if side == 'l':
            palm = -palm
        # The palm side is where the thumb bends to.
        across = (b - a) / np.linalg.norm(b - a)
        for finger in FINGERS:
            chain = [f'{finger}_0{k}_{side}' for k in (1, 2, 3)]
            angles = {'thumb': (18, 22, 26), 'index': (42, 58, 34) if side == 'l' else (30, 46, 26)}.get(finger, (56, 72, 44))
            m = [np.eye(4)]
            for bone, angle in zip(chain, angles):
                head, tail = J[bone]
                d = (tail - head) / np.linalg.norm(tail - head)
                hinge = np.cross(d, palm) if finger != 'thumb' else across * (1 if side == 'l' else 1)
                hinge /= np.linalg.norm(hinge)
                r = np.eye(4)
                r[:3, :3] = rot(hinge, angle if finger != 'thumb' else -angle * (1 if side == 'l' else 1) * 0.6)
                r[:3, 3] = head - r[:3, :3] @ head
                m.append(m[-1] @ r)
            for bone, q in zip(chain, m[1:]):
                for i, w in raw[bone]:
                    if i in moved:
                        moved[i] += w * ((q[:3, :3] @ V[i] + q[:3, 3]) - V[i])


moved = {i: np.zeros(3) for i in base['index']['body']}
curl_hands()
B = V.copy()
for i, d in moved.items():
    B[i] = V[i] + d


def part_of(group, keep, points):
    ids, faces = {}, []
    for f, g in zip(base['faces'], base['groups']):
        if g == group and keep(points[f].mean(0), f):
            faces.append(tuple(ids.setdefault(i, len(ids)) for i in f))
    order = sorted(ids, key=ids.get)
    m = Mesh(points[order], faces, 0, W[order])
    m.ids = np.array(order)
    return m


arm_ids = [names.index(n) for n in names if any(k in n for k in ('arm', 'clav', 'hand'))]
is_arm = lambda f: W[f][:, arm_ids].sum(1).mean() > 0.5  # noqa: E731
tights = part_of('helper-tights', lambda c, f: True, V)


def divide(m, n):
    r = modify(m, 'SUBSURF', levels=n)
    return take_from(r, m)


def rim_of(m):
    count = {}
    for q in m.f:
        for i in range(len(q)):
            e = tuple(sorted((q[i], q[(i + 1) % len(q)])))
            count[e] = count.get(e, 0) + 1
    return sorted({i for e, c in count.items() if c == 1 for i in e})


def cloth(name, m, bigger, stiff, off, seconds=22):
    os.makedirs(CACHE, exist_ok=True)
    path = f'{CACHE}/{nation}-{name}-{bigger}-{stiff}-{off}-{seconds}-{len(m.v)}.npy'
    if os.path.exists(path):
        m.v = np.load(path)
        return m
    m.v = m.v + normals(m) * off
    g, d = neighbours(m)
    pin = np.zeros(len(m.v))
    pin[rim_of(m)] = 1
    for _ in range(3):
        pin = np.maximum(pin, (g @ pin) / d)
    m = drape(m, tights, pin, frames=seconds, bigger=bigger, stiff=stiff)
    np.save(path, m.v)
    return m


parts = []  # (mesh, optional part number)


def put(m, part=ALWAYS, bone=None, like=None):
    """bone: moves stiffly with one bone. like: moves with the cloth below it."""
    if bone:
        m.w = np.zeros((len(m.v), len(names)))
        m.w[:, names.index(bone)] = 1
    elif like is not None:
        take_from(m, like, 6)
    m.part = part
    parts.append(m)
    return m


# ------------------------------------------------------------------ uniform
hem = 0.945 if US else 0.93
jacket = cloth('jacket', divide(part_of('helper-tights', lambda c, f: c[2] > hem or is_arm(f), V), 2), 0.085 if US else 0.07, 3 if US else 5, 0.012)
jacket.mat[:] = JACKET
trousers = cloth('trousers', divide(part_of('helper-tights', lambda c, f: 0.10 < c[2] < 1.03 and not is_arm(f), V), 2), 0.10, 3, 0.012 if US else 0.011)
trousers.mat[:] = TROUSERS

# Trousers must stay inside leggings, boots and jacket.
skin = part_of('body', lambda c, f: True, V)
skin_tree = tree(skin)
tuck = np.maximum(np.clip((0.425 - trousers.v[:, 2]) / 0.03, 0, 1), np.clip((trousers.v[:, 2] - hem + 0.004) / 0.02, 0, 1))
for i in np.nonzero(tuck > 0)[0]:
    loc, nor, _, dist = skin_tree.find_nearest(Vector(trousers.v[i]))
    if loc is not None:
        trousers.v[i] = trousers.v[i] * (1 - tuck[i]) + (np.array(loc) + np.array(nor) * 0.005) * tuck[i]

# The neck of the jacket ends where the collar begins.
def cut(m, keep):
    ids = np.cumsum(keep) - 1
    m.f = [tuple(ids[i] for i in q) for q in m.f if all(keep[i] for i in q)]
    m.v, m.mat, m.paint, m.w = m.v[keep], m.mat[keep], m.paint[keep], m.w[keep]
    return m


neck_line = 1.474 + 0.30 * (jacket.v[:, 1] + 0.01)
cut(jacket, ~((np.abs(jacket.v[:, 0]) < 0.12) & (jacket.v[:, 2] > neck_line)))
WAIST = 1.035
shell = tree(jacket)


def round_at(z, thing, out=0.0, n=64, smooth_by=5):
    """Outline of the body at a height: points for n directions, starting at the front and going to the man's left (+x)."""
    c = np.array([0, 0.005, z])
    r = []
    for k in range(n):
        a = 2 * math.pi * k / n
        d = np.array([math.sin(a), -math.cos(a), 0])
        hit = thing.ray_cast(Vector(c + d * 0.42), Vector(-d), 0.42)
        r.append(np.linalg.norm(np.array(hit[0]) - c) if hit[0] is not None else 0.14)
    r = np.array(r)
    r = np.minimum(r, 0.21)
    for _ in range(smooth_by):
        r = (np.roll(r, 1) + r * 2 + np.roll(r, -1)) / 4
    a = 2 * np.pi * np.arange(n) / n
    return c + np.stack([np.sin(a), -np.cos(a), 0 * a], 1) * (r + out)[:, None]


# The belt pulls the cloth in.
line = round_at(WAIST, shell, -0.006)
radius = np.linalg.norm(line[:, :2] - [0, 0.005], axis=1)
flat = jacket.v[:, :2] - [0, 0.005]
ang = (np.arctan2(flat[:, 0], -flat[:, 1]) / (2 * np.pi)) % 1 * 64
near = radius[np.floor(ang).astype(int) % 64]
body_part = W.shape[1] and (jacket.w[:, arm_ids].sum(1) < 0.5)
pull = np.exp(-((jacket.v[:, 2] - WAIST) / 0.035) ** 2) * body_part
length = np.linalg.norm(flat, axis=1)
want = np.minimum(length, near - 0.006)
flat *= (1 + (want / np.maximum(length, 1e-6) - 1) * pull)[:, None]
jacket.v[:, :2] = flat + [0, 0.005]
shell = tree(jacket)
put(jacket)
put(trousers)


def strip(points, wide, thick, mat, up=None, like=None, part=ALWAYS, wave=0.0):
    """A sewn band that lies on the body. up: direction across the band for each point."""
    p = np.asarray(points, float)
    n = len(p)
    v, f = [], []
    for i in range(n):
        d = p[min(i + 1, n - 1)] - p[max(i - 1, 0)]
        d /= np.linalg.norm(d) + 1e-9
        out = up[i] / np.linalg.norm(up[i])
        side = np.cross(d, out)
        side /= np.linalg.norm(side) + 1e-9
        for a, h in ((-1, 0), (-0.86, 1), (0.86, 1), (1, 0)):
            v.append(p[i] + side * a * wide / 2 + out * (h * thick))
    for i in range(n - 1):
        for k in range(3):
            f.append((i * 4 + k, i * 4 + k + 1, i * 4 + 5 + k, i * 4 + 4 + k))
        f.append((i * 4 + 3, i * 4, i * 4 + 4, i * 4 + 7))
    f += [(3, 2, 1, 0), (n * 4 - 4, n * 4 - 3, n * 4 - 2, n * 4 - 1)]
    m = Mesh(v, f, mat)
    if np.dot(normals(m)[1], up[0]) < 0:
        m.flip()
    return put(m, part, like=like if like is not None else jacket)


def cling(points, thing=None, out=0.004, centre=(0, 0.01)):
    """Moves points onto the cloth, seen from outside. Returns points and outward directions."""
    ps, us = [], []
    for p in np.asarray(points, float):
        loc, nor, _, _ = (thing or shell).find_nearest(Vector(p))
        n = np.array(nor)
        if np.dot(n, p - np.array([centre[0], centre[1], p[2]])) < 0 and abs(n[2]) < 0.7:
            n = -n
        if abs(n[2]) >= 0.7 and n[2] < 0:
            n = -n
        ps.append(np.array(loc) + n * out)
        us.append(n)
    ps, us = np.array(ps), np.array(us)
    for _ in range(3):
        us[1:-1] = (us[:-2] + us[1:-1] * 2 + us[2:]) / 4
    return ps, us / np.linalg.norm(us, axis=1, keepdims=True)


def belt(z, wide, thick, mat, out=0.004):
    line = round_at(z, shell, out, smooth_by=8)
    line = np.concatenate([line, line[:1]])
    c = np.array([0, 0.005, z])
    ups = (line - c) / np.linalg.norm(line - c, axis=1, keepdims=True)
    strip(line, wide, thick, mat, ups)
    return line, ups


def on_belt(m, degrees, line, down=0.0, out=0.0, part=ALWAYS, tilt=0.0):
    """Hangs a thing on the belt. 0 = front, 90 = his left. The thing is built with its outer side towards -y."""
    k = (degrees % 360) / 360 * (len(line) - 1)
    i = int(k)
    p = line[i] + (line[(i + 1) % len(line)] - line[i]) * (k - i)
    if tilt:
        m.turn('x', tilt)
    m.turn('z', degrees).move(p + rot('z', degrees) @ np.array([0, -out, 0]) + [0, 0, -down])
    like = jacket if abs(down) < 0.03 else trousers
    m.w = np.tile(take_from(Mesh([p], [], 0), jacket, 12).w, (len(m.v), 1))
    m.w[:, names.index('pelvis')] += 0.6
    m.w /= m.w.sum(1, keepdims=True)
    m.part = part
    parts.append(m)
    return m


# Collar: grows out of the neck of the jacket, stands up and folds down.
def collar(height, fall, spread, mat):
    ids = [i for i in rim_of(jacket) if jacket.v[i, 2] > 1.38 and abs(jacket.v[i, 0]) < 0.13]
    loop = jacket.v[ids]
    c = loop.mean(0)
    ang = np.arctan2(loop[:, 0] - c[0], -(loop[:, 1] - c[1]))
    order = np.argsort(ang)
    n = 44
    q = np.linspace(-math.pi, math.pi, n + 1) + math.pi
    q = (q + math.pi) % (2 * math.pi) - math.pi
    a = np.radians(13) + (2 * math.pi - math.radians(26)) * np.arange(n + 1) / n
    aa = (a + math.pi) % (2 * math.pi) - math.pi
    pts = np.stack([np.interp(aa, ang[order], loop[order, k], period=2 * math.pi) for k in range(3)], 1)
    for _ in range(4):
        pts[1:-1] = (pts[:-2] + 2 * pts[1:-1] + pts[2:]) / 4
    flat = pts - [c[0], c[1], 0]
    flat[:, 2] = 0
    out = flat / np.linalg.norm(flat, axis=1, keepdims=True)
    front = (0.5 + 0.5 * np.cos(a)) ** 5
    # The stand hugs the neck, the fall lies over it.
    neck = np.array([0, 0.012, 0])
    r_in = np.linalg.norm(flat, axis=1, keepdims=True)
    hug = np.minimum(r_in, 0.071)
    foot = pts - out * 0.003 - [0, 0, 0.010]
    top = pts - out * (r_in - hug) * 0.85 + [0, 0, height]
    rows = [foot, (foot + top) / 2 - out * 0.002, top, top + out * 0.008 - [0, 0, 0.001], top + out * (0.012 + spread * 0.55) - [0, 0, fall * 0.5]]
    last = top + out * (0.014 + spread) - [0, 0, fall]
    last = last + front[:, None] * (out * 0.012 - [0, 0, 0.030]) + np.stack([np.sign(np.sin(a)) * front * 0.016, 0 * a, 0 * a], 1)
    rows.append(last)
    # Never below the cloth of the shoulders.
    for r in rows[3:]:
        for i in range(n + 1):
            hit = shell.ray_cast(Vector((r[i, 0], r[i, 1], 1.7)), Vector((0, 0, -1)))
            if hit[0] is not None and hit[0][2] > 1.30:
                r[i, 2] = max(r[i, 2], hit[0][2] + 0.005)
    v = np.concatenate(rows)
    f = [(l * (n + 1) + i, l * (n + 1) + i + 1, (l + 1) * (n + 1) + i + 1, (l + 1) * (n + 1) + i) for l in range(len(rows) - 1) for i in range(n)]
    m = modify(Mesh(v, f, mat), 'SOLIDIFY', thickness=0.004, offset=0)
    m.mat = np.full(len(m.v), mat)
    m.paint = np.ones((len(m.v), 3))
    return put(m, like=jacket)


def over(points, out=0.003):
    """Lays points on the shoulders, seen from above."""
    ps, us = [], []
    for x, y in points:
        hit = shell.ray_cast(Vector((x, y, 1.8)), Vector((0, 0, -1)))
        n = np.array(hit[1]) if hit[0] is not None else np.array([0, 0, 1.0])
        n = n if n[2] > 0 else -n
        ps.append((np.array(hit[0]) if hit[0] is not None else np.array([x, y, 1.45])) + n * out)
        us.append(n)
    return np.array(ps), np.array(us)


def front_line(x, z0, z1, wide, mat, thick=0.003, tint=None):
    zs = np.linspace(z0, z1, 14)
    pts = []
    for z in zs:
        hit = shell.ray_cast(Vector((x, -0.5, z)), Vector((0, 1, 0)))
        pts.append(hit[0] if hit[0] is not None else (x, -0.12, z))
    p, u = cling(pts, out=0.001)
    m = strip(p, wide, thick, mat, u)
    if tint:
        m.tint(*tint)
    return m


def patch(x, z, w, h, mat, back=False, thick=0.010, tint=None, flap=True):
    """Pocket sewn on the cloth."""
    s = 1 if back else -1
    def place(m, lift):
        out = []
        for px, py, pz in m.v:
            hit = shell.ray_cast(Vector((x + px, s * 0.5, z + pz)), Vector((0, -s, 0)))
            y = hit[0][1] if hit[0] is not None else s * 0.12
            out.append((x + px, y + s * (lift - py * 1.0), z + pz))
        m.v = np.array(out)
        return m
    def slab(w, h, t, dz=0):
        nx, nz = 7, 7
        v, f = [], []
        for j in range(nz):
            for i in range(nx):
                e = min(i, nx - 1 - i, j, nz - 1 - j)
                v.append(((i / (nx - 1) - 0.5) * w, -(0 if e == 0 else t), (j / (nz - 1) - 0.5) * h + dz))
        for j in range(nz - 1):
            for i in range(nx - 1):
                q = j * nx + i
                f.append((q, q + 1, q + nx + 1, q + nx) if not back else (q, q + nx, q + nx + 1, q + 1))
        return Mesh(v, f, mat)
    m = place(slab(w, h, thick), -0.002)
    put(m, like=jacket)
    if flap:
        put(place(slab(w * 1.06, h * 0.34, thick * 0.45, h * 0.36), thick * 0.9), like=jacket).tint(0.94, 0.94, 0.94)
    if tint:
        m.tint(*tint)


# ------------------------------------------------------------------ legs
def around_leg(z0, z1, off, mat, side, rows=9, sag=0.0):
    leg = part_of('body', lambda c, f: z0 < c[2] < z1 and (c[0] > 0) == (side == 'l') and not is_arm(f), V)
    m = divide(leg, 1)
    m.v = m.v + normals(m) * off
    z = m.v[:, 2]
    m.v = m.v + normals(m) * (sag * np.sin(z * 70 + m.v[:, 0] * 30) * 0.5)[:, None]
    m.mat[:] = mat
    return put(m)


def boot(side, top, sole=0.026):
    foot = part_of('body', lambda c, f: c[2] < top and (c[0] > 0) == (side == 'l'), V)
    # A leather shoe closes over the toes: remesh the swollen foot into one smooth body.
    m = Mesh(foot.v + normals(foot) * 0.009, foot.f)
    toe = foot.v[:, 1].min()
    m = modify(m, 'SOLIDIFY', thickness=0.02, offset=-1)
    m = modify(m, 'REMESH', mode='VOXEL', voxel_size=0.008)
    smooth(m, 14, 0.5)
    m.v = m.v + normals(m) * 0.007
    front = np.clip((toe + 0.09 - m.v[:, 1]) / 0.09, 0, 1)
    m.v[:, 2] = np.maximum(m.v[:, 2], 0.0) + front * 0.006
    m.v[:, 2] = np.where(m.v[:, 2] < 0.012, 0.012, m.v[:, 2])
    m = modify(m, 'DECIMATE', ratio=0.42)
    m.mat = np.full(len(m.v), BOOTS)
    m.paint = np.ones((len(m.v), 3))
    low = m.v[:, 2] < 0.03
    m.paint[low] *= 0.45
    m.v[:, 2] -= np.where(low, 0.012, 0)
    # Sole edge stands out a little.
    n = normals(m)
    m.v[low, :2] += n[low, :2] * 0.004
    take_from(m, foot, 4)
    put(m)


for s in 'lr':
    if US:
        boot(s, 0.16)
        leg = around_leg(0.10, 0.44, 0.017, LEGGINGS, s, sag=0.0015)
        x = J['calf_' + s][0][0]
        # Laces on the outer side.
        sign = 1 if s == 'l' else -1
        lace = []
        t = tree(leg)
        for z in np.linspace(0.13, 0.42, 9):
            c = J['foot_' + s][0] + (J['calf_' + s][0] - J['foot_' + s][0]) * ((z - 0.07) / 0.44)
            hit = t.ray_cast(Vector((c[0] + sign * 0.2, c[1] - 0.02, z)), Vector((-sign, 0, 0)))
            if hit[0] is not None:
                lace.append(np.array(hit[0]) + [sign * 0.002, 0, 0])
        strip(lace, 0.022, 0.004, LEGGINGS, np.tile([sign, 0, 0], (len(lace), 1)), like=leg).tint(0.62, 0.62, 0.6)
    else:
        boot(s, 0.17)
        around_leg(0.11, 0.40, 0.020, BOOTS, s, sag=0.0025).tint(1.05, 1.05, 1.05)

# ------------------------------------------------------------------ head and hands
head = part_of('body', lambda c, f: c[2] > 1.44 and not is_arm(f), V)
hands = part_of('body', lambda c, f: W[f][:, [names.index('hand_l'), names.index('hand_r')]].sum(1).mean() > 0.42, B)
hands.paint[:] = np.array([0.93, 0.86, 0.83])
put(hands)
eyes = [part_of(g, lambda c, f: True, V) for g in ('helper-l-eye', 'helper-r-eye')]
for e in eyes:
    c = e.v.mean(0)
    d = np.linalg.norm((e.v - c)[:, [0, 2]], axis=1)
    ahead = e.v[:, 1] < c[1]
    e.mat[:] = EYE
    e.paint = np.where((ahead & (d < 0.0066))[:, None], [0.13, 0.15, 0.16], [0.86, 0.82, 0.78])
    e.paint[ahead & (d < 0.003)] = 0.02
    put(e, bone='head')
# Face: painted by place. Eyes sit at the middle of the eye balls.
ey = np.mean([e.v.mean(0) for e in eyes], 0)
p = head.v
paint = np.ones((len(p), 3))
near_front = p[:, 1] < ey[1] + 0.02


def spot(x, z, rx, rz, colour, amount, power=2.0, both=True):
    global paint
    dx = (np.abs(p[:, 0]) - x) / rx if both else (p[:, 0] - x) / rx
    k = np.exp(-(np.abs(dx) ** power + np.abs((p[:, 2] - ey[2] - z) / rz) ** power)) * amount * near_front
    paint = paint * (1 - k[:, None]) + np.array(colour) * k[:, None]


spot(0.036, -0.040, 0.026, 0.020, (1.0, 0.70, 0.62), 0.55)          # cheeks
spot(0.0, -0.034, 0.013, 0.022, (1.0, 0.72, 0.64), 0.45, both=False)  # nose
spot(0.032, 0.0185, 0.021, 0.0052, (0.26, 0.20, 0.15), 0.92, 4)       # brows
spot(0.0315, -0.004, 0.021, 0.013, (0.66, 0.52, 0.48), 0.55)        # eye sockets
spot(0.0, -0.0705, 0.024, 0.0062, (0.80, 0.46, 0.42), 0.8, 3, both=False)  # lips
spot(0.0, -0.0712, 0.026, 0.0013, (0.34, 0.18, 0.16), 0.8, 3, both=False)
stubble = np.clip((ey[2] - 0.048 - p[:, 2]) / 0.03, 0, 1) * np.clip((p[:, 2] - ey[2] + 0.145) / 0.03, 0, 1) * (p[:, 1] < ey[1] + 0.075)
paint *= 1 - stubble[:, None] * np.array([0.24, 0.20, 0.16]) * (0.9 if US else 1.0)
rng = np.random.default_rng(7)
paint *= rng.normal(1, 0.025, (len(p), 1))
head.paint = paint
hairline = (p[:, 2] > ey[2] + 0.062) | ((p[:, 1] > ey[1] + 0.085) & (p[:, 2] > ey[2] - 0.055))
head.mat = np.where(hairline, HAIR, SKIN)
head.v = head.v + normals(head) * (hairline * 0.004)[:, None]
put(head)

# ------------------------------------------------------------------ helmets
TOP = V[list(base['index']['body'])][:, 2].max()
C = np.array([0.0, ey[1] + 0.092, 0.0])


def helmet(rows, n=44):
    v, f = [], []
    v.append(C + [0, 0, rows[0](0.0)[2]])
    for row in rows[1:]:
        for i in range(n):
            a = 2 * math.pi * i / n
            rx, ry, z = row(a)
            v.append(C + [math.sin(a) * rx, -math.cos(a) * ry, z])
    for i in range(n):
        f.append((0, 1 + i, 1 + (i + 1) % n))
    for l in range(len(rows) - 2):
        for i in range(n):
            j = (i + 1) % n
            q = 1 + l * n
            f.append((q + i, q + n + i, q + n + j, q + j))
    m = Mesh(v, f, HELMET)
    # Outside must face out.
    if (normals(m)[1:n + 1, 2]).mean() < 0:
        m.flip()
    return m


def blend(a, front, side, back):
    c = math.cos(a)
    return side + (front - side) * max(c, 0) ** 1.6 + (back - side) * max(-c, 0) ** 1.6


ztop = TOP + 0.036
if US:
    # M1: deep and round, almost straight sides, a soft lip and a small visor.
    low = lambda a: blend(a, ey[2] + 0.030, ey[2] - 0.006, ey[2] - 0.012)  # noqa: E731
    def dome(t):
        return lambda a: (0.1165 * math.sin(t) ** 0.80, blend(a, 0.136, 0.13, 0.140) * math.sin(t) ** 0.80, low(a) + 0.016 + (ztop - low(a) - 0.016) * max(math.cos(t), 0) ** 0.80)
    rows = [dome(0)] + [dome(t) for t in (0.13, 0.28, 0.46, 0.66, 0.86, 1.05, 1.22, 1.38, 1.50)]
    rim = lambda k, dz: lambda a: (0.1165 + blend(a, 0.004, 0.0075, 0.006) * k, blend(a, 0.136 + 0.020 * k, 0.13, 0.140 + 0.008 * k), low(a) + 0.016 - 0.018 * k + dz)  # noqa: E731
    rows += [rim(0.12, 0), rim(0.38, 0), rim(0.72, 0), rim(1.0, 0), rim(1.0, -0.003), rim(0.8, -0.001), lambda a: (0.106, blend(a, 0.124, 0.118, 0.128), low(a) + 0.03)]
else:
    # M42: lower crown, a clear ridge, then the skirt that flares over ears and neck.
    ridge = ey[2] + 0.046
    def dome(t):
        return lambda a: (0.110 * math.sin(t) ** 0.76, blend(a, 0.127, 0.120, 0.130) * math.sin(t) ** 0.76,
                          (r := blend(a, ey[2] + 0.040, ridge, ridge - 0.004)) + (ztop - 0.006 - r) * max(math.cos(t), 0) ** 0.86)
    rows = [dome(0)] + [dome(t) for t in (0.15, 0.33, 0.54, 0.76, 0.98, 1.18, 1.35, 1.49)]
    def skirt(k, dz=0.0, inside=0.0):
        return lambda a: (0.110 + blend(a, 0.004, 0.036, 0.020) * k ** 0.85 - inside, blend(a, 0.127 + 0.026 * k, 0.120, 0.130 + 0.046 * k ** 0.9) - inside,
                          blend(a, ey[2] + 0.040 - 0.017 * k, ridge - 0.064 * k ** 1.2, ridge - 0.004 - 0.082 * k ** 1.15) + dz)
    rows += [skirt(0.06), skirt(0.22), skirt(0.45), skirt(0.72), skirt(0.94), skirt(1.0), skirt(1.0, -0.004, 0.002), skirt(0.85, -0.001, 0.008), lambda a: (0.100, blend(a, 0.114, 0.108, 0.118), ridge)]
hat = helmet(rows)
hat.v = hat.v @ rot('x', 0).T
put(hat, P_HELMET, 'head')
if not US:
    for s in (-1, 1):
        hit = tree(hat).ray_cast(Vector(C + [s * 0.3, -0.055, ey[2] + 0.075]), Vector((-s, 0, 0)))
        put(lathe([(0.0065, -0.003), (0.0065, 0.004), (0.004, 0.006)], 8, HELMET).turn('y', 90 * s).move(np.array(hit[0])), P_HELMET, 'head')
# Chin strap.
jaw = [(-0.098, 0.02, 0.012), (-0.080, -0.012, -0.045), (-0.052, -0.038, -0.093), (-0.02, -0.052, -0.112), (0.02, -0.052, -0.112), (0.052, -0.038, -0.093), (0.080, -0.012, -0.045), (0.098, 0.02, 0.012)]
put(tube([np.array([x, ey[1] + 0.045 + y, ey[2] + z]) for x, y, z in jaw], 0.0075, 6, LEATHER if not US else WEB, flat=0.28), P_HELMET, 'head').tint(0.8, 0.8, 0.8)

# What men wear in tanks instead: the ribbed helmet of the Americans, the soft field cap with a peak of the Germans.
if US:
    wide = lambda a, k: (0.106 * k, blend(a, 0.122, 0.116, 0.126) * k)  # noqa: E731
    edge = lambda a: blend(a, ey[2] + 0.044, ey[2] + 0.040, ey[2] + 0.010)  # noqa: E731
    def shell_row(t):
        return lambda a: (*wide(a, math.sin(t) ** 0.8), edge(a) + (TOP + 0.024 - edge(a)) * max(math.cos(t), 0) ** 0.8)
    cap = helmet([shell_row(0)] + [shell_row(t) for t in (0.18, 0.4, 0.65, 0.9, 1.12, 1.32, 1.48)] + [lambda a: (*wide(a, 1.03), edge(a) - 0.002), lambda a: (*wide(a, 1.02), edge(a) - 0.010), lambda a: (*wide(a, 0.93), edge(a))])
    put(cap, P_CAP, 'head')
    top_tree = tree(cap)
    for x in (-0.062, -0.031, 0.0, 0.031, 0.062):
        ribs = []
        for t in np.linspace(-1.12, 1.12, 13):
            d = np.array([0, math.sin(t), math.cos(t)])
            o = np.array([x, C[1], ey[2] + 0.055])
            hit = top_tree.ray_cast(Vector(o + d * 0.3), Vector(-d), 0.3)
            if hit[0] is not None:
                ribs.append(np.array(hit[0]) + d * 0.002)
        put(tube(ribs, 0.0075, 6, HELMET, flat=0.7), P_CAP, 'head').tint(0.92, 0.92, 0.9)
    for s in (-1, 1):
        put(lathe([(0.046, -0.010), (0.049, 0.0), (0.047, 0.012), (0.030, 0.020), (0.012, 0.021)], 14, LEATHER).turn('y', 90 * s).move((s * 0.092, ey[1] + 0.088, ey[2] - 0.012)), P_CAP, 'head')
        # Goggles pushed up on the forehead.
        put(lathe([(0.027, -0.012), (0.030, 0.0), (0.028, 0.010)], 12, LEATHER, close=False).turn('x', 72).move((s * 0.032, ey[1] - 0.040, ey[2] + 0.078)), P_CAP, 'head')
        put(lathe([(0.0265, 0), (0.018, 0.004), (0.002, 0.005)], 12, EYE, close=False).turn('x', 72).move((s * 0.032, ey[1] - 0.046, ey[2] + 0.079)).tint(0.16, 0.17, 0.16), P_CAP, 'head')
    put(tube([np.array([x, ey[1] + 0.045 + y, ey[2] + z]) for x, y, z in jaw], 0.0085, 6, LEATHER, flat=0.28), P_CAP, 'head')
else:
    low = lambda a: blend(a, ey[2] + 0.050, ey[2] + 0.046, ey[2] + 0.024)  # noqa: E731
    size = lambda a, k: (0.0925 * k, blend(a, 0.110, 0.104, 0.113) * k)  # noqa: E731
    cap = helmet([lambda a: (0, 0, TOP + 0.012), lambda a: (*size(a, 0.35), TOP + 0.013), lambda a: (*size(a, 0.70), TOP + 0.017), lambda a: (*size(a, 0.88), TOP + 0.014 + 0.006 * math.cos(a)), lambda a: (*size(a, 0.955), TOP + 0.001),
                  lambda a: (*size(a, 1.005), low(a) + 0.048 - 0.012 * max(math.cos(a), 0)), lambda a: (*size(a, 1.065), low(a) + 0.046 - 0.012 * max(math.cos(a), 0)), lambda a: (*size(a, 1.07), low(a) + 0.022), lambda a: (*size(a, 1.06), low(a)), lambda a: (*size(a, 0.99), low(a) + 0.004)])
    cap.mat[:] = JACKET
    put(cap, P_CAP, 'head')
    pv, pf = [], []
    for i in range(15):
        a = math.radians(-66 + 132 * i / 14)
        out = 0.050 * math.cos(a * 1.36) ** 0.7 if abs(a * 1.36) < math.pi / 2 else 0
        for k, (e, dz) in enumerate(((0.0, 0.010), (0.55, 0.004), (1.0, -0.010))):
            rx, ry = size(a, 1.03)
            pv.append(C + [math.sin(a) * (rx + out * e * 0.6), -math.cos(a) * (ry + out * e), low(a) + dz])
        if i:
            for k in range(2):
                q = (i - 1) * 3 + k
                pf.append((q, q + 3, q + 4, q + 1))
    peak = modify(Mesh(pv, pf, JACKET), 'SOLIDIFY', thickness=0.005, offset=0)
    peak.mat = np.full(len(peak.v), JACKET)
    peak.paint = np.ones((len(peak.v), 3))
    put(peak, P_CAP, 'head')
    # Eagle and cockade.
    for z, r in ((0.058, 0.007), (0.040, 0.005)):
        o = C + [0, -0.3, low(0.0) + z - 0.018]
        hit = tree(cap).ray_cast(Vector(o), Vector((0, 1, 0)))
        if hit[0] is not None:
            put(lathe([(r, 0), (r * 0.8, 0.003), (0.001, 0.004)], 8, WHITE).turn('x', 90).move(np.array(hit[0])), P_CAP, 'head').tint(0.7, 0.7, 0.72)

# ------------------------------------------------------------------ gear
if US:
    collar(0.036, 0.030, 0.026, JACKET)
    front_line(0.0, hem + 0.012, 1.455, 0.034, JACKET, 0.0035, (0.93, 0.93, 0.93))
    for s in (-1, 1):
        front_line(s * 0.088, 1.075, 1.19, 0.018, JACKET, 0.004, (0.82, 0.82, 0.82))
    line, _ = belt(WAIST, 0.055, 0.006, WEB)
    for k in range(10):
        a = 22 + k * 19 if k < 5 else -(22 + (k - 5) * 19)
        on_belt(box((0.052, 0.024, 0.074), WEB, 0.008), a, line, 0.0, 0.017)
        on_belt(box((0.053, 0.012, 0.030), WEB, 0.005).tint(0.9, 0.9, 0.88), a, line, -0.024, 0.026)
    on_belt(box((0.045, 0.004, 0.035), STEEL, 0.001), 0, line, 0, 0.010)
    # Canteen, first aid pouch, entrenching tool.
    c = box((0.125, 0.062, 0.165), WEB, 0.026).tint(0.98, 0.96, 0.9)
    on_belt(c, 222, line, 0.10, 0.036)
    on_belt(lathe([(0.017, 0), (0.017, 0.022), (0.013, 0.027)], 10, STEEL), 222, line, 0.022, 0.036)
    on_belt(box((0.105, 0.03, 0.075), WEB, 0.01), 145, line, 0.07, 0.022)
    shovel = join([tube([(0, 0, 0.06), (0, 0, -0.30)], 0.013, 8, WOOD), plate([(-0.075, -0.02), (0.075, -0.02), (0.08, 0.12), (0.04, 0.19), (0, 0.215), (-0.04, 0.19), (-0.08, 0.12)], 0.03, WEB, 'z', 0.008).turn('x', 90).turn('z', 180).move((0, 0, 0.04))])
    on_belt(shovel, 118, line, 0.11, 0.03)
    # Suspenders over the shoulders to the belt.
    for s in (-1, 1):
        front = [(s * 0.105, -0.13, z) for z in np.linspace(WAIST + 0.02, 1.33, 8)]
        top = [(s * (0.105 - 0.012 * k), y, 1.47) for k, y in enumerate((-0.085, -0.045, -0.005, 0.035, 0.075))]
        back = [(s * (0.055 + 0.03 * (1 - k)), 0.14, z) for k, z in zip(np.linspace(0, 1, 8), np.linspace(1.36, WAIST + 0.02, 8))]
        q, u = cling(front + top + back, out=0.002)
        strip(q, 0.036, 0.004, WEB, u)
    # Haversack.
    pack = box((0.27, 0.12, 0.33), PACK, 0.035, 0.94)
    pack = divide(Mesh(pack.v, pack.f, PACK, np.zeros((len(pack.v), len(names)))), 1)
    pack.mat = np.full(len(pack.v), PACK)
    pack.v[:, 1] += 0.008 * np.sin(pack.v[:, 0] * 31) * np.cos(pack.v[:, 2] * 27)
    put(pack.move((0, 0.196, 1.265)), P_PACK, 'spine_03')
    put(box((0.17, 0.05, 0.15), PACK, 0.016).move((0, 0.268, 1.30)).tint(0.92, 0.92, 0.9), P_PACK, 'spine_03')
    for x in (-0.085, 0.085):
        put(tube([(x, 0.255, 1.42), (x, 0.262, 1.30), (x, 0.262, 1.16), (x, 0.24, 1.10)], 0.011, 4, WEB, flat=0.3), P_PACK, 'spine_03')
    roll = lathe([(0.055, -0.17), (0.062, -0.16), (0.064, 0), (0.062, 0.16), (0.055, 0.17)], 12, PACK, 'x').move((0, 0.205, 1.465))
    put(roll.tint(0.86, 0.88, 0.84), P_PACK, 'spine_03')
else:
    collar(0.040, 0.034, 0.022, BADGE)
    front_line(0.0, 0.94, 1.455, 0.04, JACKET, 0.0035, (0.92, 0.92, 0.92))
    for z in np.linspace(1.08, 1.43, 5):
        hit = shell.ray_cast(Vector((0.005, -0.5, z)), Vector((0, 1, 0)))
        put(lathe([(0.009, 0), (0.009, 0.004), (0.005, 0.006)], 8, STEEL).turn('x', 90).move(np.array(hit[0]) + [0, -0.004, 0]), like=jacket)
    for s in (-1, 1):
        patch(s * 0.088, 1.265, 0.115, 0.135, JACKET)
    # The skirt of the tunic hangs over the hips.
    rows = []
    hips = tree(trousers)
    top = round_at(WAIST - 0.004, shell, 0.002, 64, 6)
    v, f = [], []
    cz = [WAIST - 0.004, 0.99, 0.95, 0.91, 0.87, 0.835, 0.80]
    ring0 = None
    for l, z in enumerate(cz):
        q = round_at(max(z, 0.90), hips, 0.0, 64, 14)
        c = np.array([0, 0.005, 0])
        flat = q - c
        r = np.linalg.norm(flat[:, :2], axis=1)
        r0 = np.linalg.norm((top - c)[:, :2], axis=1)
        k = l / (len(cz) - 1)
        a = np.arange(64) * 2 * np.pi / 64
        r = np.maximum(r + 0.010, r0) + 0.026 * k + 0.0065 * k * (np.sin(a * 9 + 1) + 0.6 * np.sin(a * 14 + k * 2))
        if l == 0:
            r = r0
        slit = 1.0
        for i in range(64):
            v.append((math.sin(a[i]) * r[i], 0.005 - math.cos(a[i]) * r[i], z + (0.006 * math.sin(a[i] * 5) if l == len(cz) - 1 else 0)))
    for l in range(len(cz) - 1):
        for i in range(64):
            j = (i + 1) % 64
            f.append((l * 64 + i, l * 64 + 64 + i, l * 64 + 64 + j, l * 64 + j))
    sk = Mesh(v, f, JACKET)
    sk = modify(sk, 'SOLIDIFY', thickness=0.005, offset=-1)
    sk = modify(sk, 'SUBSURF', levels=1)
    sk.mat = np.full(len(sk.v), JACKET)
    sk.paint = np.ones((len(sk.v), 3))
    take_from(sk, trousers, 24)
    # Cloth follows the hips more than the legs.
    pel = names.index('pelvis')
    k = np.clip((WAIST - sk.v[:, 2]) / 0.26, 0, 1)[:, None]
    keep = np.zeros_like(sk.w)
    keep[:, pel] = 1
    sk.w = sk.w * (0.72 * k) + keep * (1 - 0.72 * k)
    put(sk)
    st = tree(sk)
    for s in (-1, 1):
        for back in (False,):
            pk = box((0.125, 0.014, 0.135), JACKET, 0.006)
            hit = st.ray_cast(Vector((s * 0.105, -0.5, 0.905)), Vector((0, 1, 0)))
            pk.turn('z', s * 22).move(np.array(hit[0]) + [0, 0.0, 0])
            put(pk, like=sk).tint(0.95, 0.95, 0.95)
    line, _ = belt(WAIST, 0.046, 0.005, LEATHER)
    on_belt(box((0.062, 0.006, 0.048), STEEL, 0.002), 0, line, 0, 0.007)
    for s in (-1, 1):
        for k in range(3):
            on_belt(box((0.046, 0.032, 0.066), LEATHER, 0.007), s * (27 + k * 15), line, 0.004, 0.020)
            on_belt(box((0.047, 0.012, 0.030), LEATHER, 0.004).tint(1.35, 1.3, 1.25), s * (27 + k * 15), line, -0.016, 0.033)
    # Bread bag, canteen in brown felt, gas mask tin, bayonet, small spade.
    bag = box((0.21, 0.055, 0.19), PACK, 0.018)
    on_belt(bag, 212, line, 0.115, 0.03)
    can = lathe([(0.02, -0.095), (0.056, -0.08), (0.066, -0.03), (0.066, 0.03), (0.05, 0.075), (0.022, 0.092), (0.018, 0.11)], 14, CANTEEN).scale((1, 0.62, 1))
    on_belt(can, 222, line, 0.10, 0.08)
    on_belt(lathe([(0.026, 0), (0.024, 0.045), (0.02, 0.05)], 10, STEEL), 222, line, 0.0, 0.08)
    tin = lathe([(0.060, -0.135), (0.063, -0.13), (0.063, 0.09), (0.066, 0.092), (0.066, 0.13), (0.055, 0.138)], 16, HELMET, 'x')
    for k in range(5):
        pass
    tin.turn('y', 14)
    on_belt(tin.tint(0.85, 0.88, 0.86), 178, line, 0.045, 0.085)
    spade = join([tube([(0, 0, 0.0), (0, 0, -0.42)], 0.014, 8, WOOD), plate([(-0.075, 0), (0.075, 0), (0.075, 0.16), (0.03, 0.2), (-0.03, 0.2), (-0.075, 0.16)], 0.02, LEATHER, 'z', 0.004).turn('x', 90).move((0, 0, -0.02)).turn('z', 0)])
    on_belt(spade, 118, line, 0.10, 0.03)
    # Leather braces: two over the shoulders, one down the back.
    for s in (-1, 1):
        front = [(s * (0.085 + 0.012 * k), -0.13, z) for k, z in zip(np.linspace(0, 1, 14), np.linspace(WAIST + 0.03, 1.36, 14))]
        top2 = [(s * (0.098 - 0.012 * k), y, 1.47) for k, y in enumerate((-0.085, -0.045, -0.005, 0.035, 0.075))]
        back = [(s * 0.045 * (1 - k) + s * 0.006, 0.14, z) for k, z in zip(np.linspace(0, 1, 5), np.linspace(1.36, 1.24, 5))]
        q, u = cling(front + top2 + back, out=0.002)
        lift = np.where((q[:, 2] > 1.19) & (q[:, 2] < 1.345) & (q[:, 1] < 0), 0.013, 0)
        for _ in range(3):
            lift[1:-1] = np.maximum(lift[1:-1], (lift[:-2] + lift[2:]) / 2)
        q = q + u * lift[:, None]
        q[1:-1] = (q[:-2] + q[1:-1] + q[2:]) / 3
        strip(q, 0.028, 0.0035, LEATHER, u)
    q, u = cling([(0, 0.14, z) for z in np.linspace(1.245, WAIST + 0.02, 8)], out=0.003)
    strip(q, 0.032, 0.0035, LEATHER, u)
    # Shoulder straps.
    for s in (-1, 1):
        q, u = over([(s * x, 0.004) for x in np.linspace(0.085, 0.175, 7)])
        strip(q, 0.045, 0.004, BADGE, u).tint(0.9, 0.9, 0.9)
    # Shelter quarter rolled below the braces, mess tin on top.
    roll = lathe([(0.05, -0.15), (0.058, -0.14), (0.06, 0), (0.058, 0.14), (0.05, 0.15)], 12, PACK, 'x').move((0, 0.185, 1.205))
    put(roll, P_PACK, 'spine_02')
    for x in (-0.07, 0.07):
        put(lathe([(0.0625, -0.011), (0.0625, 0.011)], 12, LEATHER, 'x').move((x, 0.185, 1.205)), P_PACK, 'spine_02')
    mess = lathe([(0.05, -0.08), (0.056, -0.075), (0.058, 0.04), (0.06, 0.042), (0.06, 0.07), (0.05, 0.08)], 14, HELMET).scale((1.35, 0.75, 1))
    put(mess.move((0, 0.19, 1.34)).tint(0.9, 0.95, 0.88), P_PACK, 'spine_03')

# Hair for men who lost the helmet is the head itself. Medic: arm band, bags. Leader: field glasses, map case.
for s in 'lr':
    a, b = J['upperarm_' + s][0], J['lowerarm_' + s][0]
    if s == 'l':
        d = (b - a) / np.linalg.norm(b - a)
        ring = []
        side = np.cross(d, (0, 1, 0))
        side /= np.linalg.norm(side)
        up2 = np.cross(side, d)
        for h in (0.40, 0.50, 0.62, 0.72):
            for i in range(20):
                q = 2 * math.pi * i / 20
                e = side * math.cos(q) + up2 * math.sin(q)
                o = a + (b - a) * h
                hit = shell.ray_cast(Vector(o + e * 0.12), Vector(-e), 0.12)
                r = np.linalg.norm(np.array(hit[0]) - o) if hit[0] is not None else 0.055
                ring.append(o + e * (r + 0.005))
        f = [(l * 20 + i, l * 20 + (i + 1) % 20, l * 20 + 20 + (i + 1) % 20, l * 20 + 20 + i) for l in range(3) for i in range(20)]
        band = Mesh(ring, f, WHITE)
        if np.dot(normals(band)[0], ring[0] - (a + (b - a) * 0.4)) < 0:
            band.flip()
        # Red cross on the outside.
        cx = a + (b - a) * 0.56
        put(band, P_MEDIC, like=jacket)
        out = np.array([0.8, -0.1, 0.6])
        out -= d * np.dot(out, d)
        out /= np.linalg.norm(out)
        sd = np.cross(d, out)
        for w, h in ((0.046, 0.016), (0.016, 0.046)):
            v = [cx + out * 0.074 + d * x * h / 2 + sd * y * w / 2 for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            cr = Mesh(v, [(0, 1, 2, 3)], BADGE)
            cr.mat[:] = WHITE
            cr.paint[:] = (0.75, 0.05, 0.05)
            if np.dot(normals(cr)[0], out) < 0:
                cr.flip()
            put(cr, P_MEDIC, like=jacket)
# Field dressings: round the head below the helmet, and on the right arm.
def dressing(points, wide, bone):
    pts = np.array(points)
    c = pts.mean(0)
    v, f = [], []
    n = len(pts)
    axis = np.cross(pts[1] - c, pts[0] - c)
    axis /= np.linalg.norm(axis)
    for l, (h, r) in enumerate(((-0.5, 0.96), (-0.3, 1.02), (0.3, 1.03), (0.5, 0.97))):
        for q in pts:
            v.append(c + (q - c) * r + axis * h * wide)
    for l in range(3):
        for i in range(n):
            j = (i + 1) % n
            f.append((l * n + i, l * n + j, (l + 1) * n + j, (l + 1) * n + i))
    m = Mesh(v, f, WHITE)
    if ((m.v - c) * normals(m)).sum() < 0:
        m.flip()
    front = np.arctan2(m.v[:, 0] - c[0], -(m.v[:, 1] - c[1]))
    stain = np.exp(-((front - 0.7) / 0.35) ** 2)
    m.paint = np.ones((len(v), 3)) * (0.86 + 0.08 * np.sin(np.arange(len(v)) * 2.1))[:, None]
    m.paint = m.paint * (1 - stain[:, None]) + np.array([0.30, 0.035, 0.03]) * stain[:, None]
    return put(m, P_BANDAGE, bone)


head_tree = tree(head)
ring = []
for i in range(26):
    a = 2 * math.pi * i / 26
    d = np.array([math.sin(a), -math.cos(a), 0])
    z = ey[2] + 0.030 - 0.012 * math.cos(a)
    o = np.array([0, ey[1] + 0.088, z])
    hit = head_tree.ray_cast(Vector(o + d * 0.2), Vector(-d), 0.2)
    ring.append((np.array(hit[0]) if hit[0] is not None else o + d * 0.09) + d * 0.006)
dressing(ring, 0.040, 'head')
a, b = J['lowerarm_r'][0], J['hand_r'][0]
d = (b - a) / np.linalg.norm(b - a)
sd = np.cross(d, (0, 1, 0))
sd /= np.linalg.norm(sd)
u2 = np.cross(sd, d)
ring = []
for i in range(18):
    q = 2 * math.pi * i / 18
    e = sd * math.cos(q) + u2 * math.sin(q)
    o = a + (b - a) * 0.42
    hit = shell.ray_cast(Vector(o + e * 0.12), Vector(-e), 0.12)
    ring.append(o + e * ((np.linalg.norm(np.array(hit[0]) - o) if hit[0] is not None else 0.05) + 0.006))
dressing(ring, 0.085, 'lowerarm_r')
for s in (-1, 1):
    k = box((0.20, 0.11, 0.24), PACK, 0.03)
    k.turn('z', 90).move((s * 0.215, 0.02, 0.93))
    put(k, P_MEDIC, 'pelvis')
for q0, q1 in (((-0.12, -0.10), (0.18, 0.02)), ((0.12, -0.10), (-0.18, 0.02))):
    pts = [(q0[0] + (q1[0] - q0[0]) * t, -0.13, 1.40 - 0.36 * t) for t in np.linspace(0, 1, 8)]
    p2, u2 = cling(pts, out=0.006)
    strip(p2, 0.038, 0.004, WEB, u2, part=P_MEDIC)
glasses = join([lathe([(0.022, -0.055), (0.024, -0.02), (0.017, 0.0), (0.017, 0.045), (0.021, 0.05)], 10, LEATHER).move((x, 0, 0)) for x in (-0.032, 0.032)] + [box((0.05, 0.018, 0.03), LEATHER, 0.004)])
hit = shell.ray_cast(Vector((0.01, -0.5, 1.23)), Vector((0, 1, 0)))
put(glasses.turn('x', 8).move(np.array(hit[0]) + [0, -0.026, 0]), P_LEADER, 'spine_03')
for s in (-1, 1):
    p2, u2 = cling([(s * (0.035 + 0.045 * t), -0.13, 1.27 + 0.19 * t) for t in np.linspace(0, 1, 6)], out=0.004)
    strip(p2, 0.013, 0.003, LEATHER, u2, part=P_LEADER)
case = box((0.24, 0.03, 0.19), LEATHER, 0.01).turn('z', 100).move((0.205 if US else 0.225, 0.03, 0.87))
put(case.tint(1.6, 1.2, 0.9) if US else case.tint(1.5, 1.4, 1.3), P_LEADER, 'pelvis')
# Radio on the back (SCR-300 for the Americans, a Dora set for the Germans).
if US:
    put(box((0.29, 0.15, 0.40), PACK, 0.012).move((0, 0.215, 1.27)).tint(0.72, 0.78, 0.62), P_RADIO, 'spine_03')
    put(tube([(-0.10, 0.21, 1.46), (-0.10, 0.21, 1.72), (-0.11, 0.23, 2.2)], [0.007, 0.004, 0.002], 5, STEEL), P_RADIO, 'spine_03')
else:
    put(box((0.33, 0.17, 0.36), PACK, 0.01).move((0, 0.225, 1.26)).tint(0.8, 0.86, 0.8), P_RADIO, 'spine_03')
    put(tube([(0.12, 0.22, 1.44), (0.12, 0.22, 1.7), (0.13, 0.24, 2.05)], [0.007, 0.004, 0.002], 5, STEEL), P_RADIO, 'spine_03')
# Sling of a rifle that hangs on the right shoulder. The hand holds it in front.
sx = float(np.sign(J['lowerarm_r'][0][0]))
q, u = cling([(sx * (0.172 - 0.018 * t), -0.13, 1.13 + 0.28 * t) for t in np.linspace(0, 1, 9)] + [(sx * 0.152, y, 1.50) for y in (-0.08, -0.04, 0.0, 0.04, 0.08)] + [(sx * (0.152 + 0.02 * t), 0.15, 1.42 - 0.22 * t) for t in np.linspace(0, 1, 7)], out=0.008)
q[1:-1] = (q[:-2] + q[1:-1] + q[2:]) / 3
strip(q, 0.030, 0.0035, WEB if US else LEATHER, u, part=P_SLING).tint(0.8, 0.82, 0.74)
# Belt of machine gun ammunition over the shoulder.
pts = [(-0.10 + 0.20 * t, -0.14, 1.44 - 0.40 * t) for t in np.linspace(0, 1, 12)] + [(0.13 - 0.02 * k, 0.05 + 0.04 * k, 1.05 + 0.04 * k) for k in range(1, 3)] + \
      [(0.09 - 0.19 * t, 0.15, 1.12 + 0.33 * t) for t in np.linspace(0, 1, 12)] + [(-0.105, 0.05, 1.5), (-0.105, 0.0, 1.5), (-0.105, -0.05, 1.5)]
q, u = cling(pts, out=0.004)
b = strip(q, 0.056, 0.010, STEEL, u, part=P_BELT)
b.paint = b.paint * np.where((np.arange(len(b.v)) // 4 % 2)[:, None] > 0, [2.6, 1.9, 0.9], [1.6, 1.2, 0.7])

print('parts', len(parts), 'points', sum(len(p.v) for p in parts))
if len(sys.argv) > 2 and sys.argv[2] == 'picture':
    show = [p for p in parts if p.part in (ALWAYS, P_HELMET, P_PACK)]
    look = {
        'us': {SKIN: (.80, .62, .52), HAIR: (.30, .22, .15), EYE: (1, 1, 1), JACKET: (.56, .52, .39), TROUSERS: (.38, .34, .24), LEGGINGS: (.50, .47, .34), BOOTS: (.33, .21, .14), WEB: (.52, .50, .35), HELMET: (.29, .30, .20),
               STEEL: (.25, .25, .25), WOOD: (.42, .30, .19), LEATHER: (.33, .22, .14), PACK: (.46, .45, .31), CANTEEN: (.4, .4, .3), BADGE: (.5, .1, .1), WHITE: (.9, .9, .87)},
        'de': {SKIN: (.80, .62, .52), HAIR: (.36, .28, .18), EYE: (1, 1, 1), JACKET: (.36, .40, .34), TROUSERS: (.34, .36, .33), LEGGINGS: (.4, .4, .33), BOOTS: (.15, .13, .12), WEB: (.4, .4, .3), HELMET: (.27, .30, .26),
               STEEL: (.45, .45, .43), WOOD: (.42, .30, .19), LEATHER: (.14, .11, .09), PACK: (.42, .42, .32), CANTEEN: (.33, .23, .15), BADGE: (.22, .28, .23), WHITE: (.9, .9, .87)},
    }[nation]
    view = sys.argv[3] if len(sys.argv) > 3 else 'front'
    looks = {'front': ((1.1, -3.6, 1.7), (0, 0, 0.90)), 'back': ((-1.6, 3.4, 1.9), (0, 0, 0.92)), 'top': ((0.2, -1.3, 5.2), (0, 0, 1.0)), 'face': ((0.35, -1.15, 1.72), (0, 0, 1.58)), 'side': ((3.4, -0.6, 1.4), (0, 0, 0.92))}
    picture(show, f'/home/user/contested-ground/shots/{nation}-{view}.png', look, looks[view], (640, 900), 70 if view != 'top' else 60, 14, sun=(0.9, 0.25, 0.7) if view != 'back' else (-0.8, 0.3, 0.5))
    sys.exit()

# ------------------------------------------------------------------ export
from pack import Pack, skin_over, thin  # noqa: E402

out = Pack()
grips = {}
for side in 'lr':
    a, b, wrist = J['index_01_' + side][0], J['pinky_01_' + side][0], J['hand_' + side][0]
    palm = np.cross(a - wrist, b - wrist) * (-1 if side == 'l' else 1)
    palm /= np.linalg.norm(palm)
    knuckle = J['middle_01_' + side][0]
    along = (knuckle - wrist) / np.linalg.norm(knuckle - wrist)
    grips[side] = {'at': (knuckle - along * 0.012 + palm * 0.030).round(4).tolist(), 'axis': ((a - b) / np.linalg.norm(a - b)).round(4).tolist(), 'palm': palm.round(4).tolist()}
out.header['bones'] = [{'name': n, 'parent': names.index(p) if p else -1, 'at': J[n][0].round(4).tolist(), 'to': J[n][1].round(4).tolist()} for n, p in body.BONES]
out.header['grips'] = grips
out.header['eye'] = ey.round(4).tolist()

for p in parts:
    if p.w is None:
        take_from(p, jacket)
everything = join([Mesh(p.v, p.f, p.mat, p.w, p.paint) for p in parts])
part_ids = np.concatenate([np.full(len(p.v), p.part) for p in parts])
plain = join([Mesh(p.v, p.f, p.mat, p.w, p.paint) for p in parts if p.part in (ALWAYS, P_HELMET)])


def closed(m):
    """Puts a lid on every open end, so that the small versions are solid."""
    after = {}
    count = {}
    for q in m.f:
        for i in range(len(q)):
            a, b = q[i], q[(i + 1) % len(q)]
            count[(a, b)] = 1
    for a, b in count:
        if (b, a) not in count:
            after.setdefault(b, []).append(a)
    v, f = [p for p in m.v], list(m.f)
    used = set()
    for start in list(after):
        if start in used:
            continue
        loop, i = [], start
        while i in after and i not in used:
            used.add(i)
            loop.append(i)
            i = after[i][0]
        if len(loop) > 5:
            v.append(m.v[loop].mean(0))
            f += [(loop[k], loop[(k + 1) % len(loop)], len(v) - 1) for k in range(len(loop))]
    return Mesh(v, f)


def group(which):
    ps = [p for p in parts if p.part == which]
    m = join([Mesh(p.v, p.f, p.mat, p.w, p.paint) for p in ps])
    return m


groups = {k: group(k) for k in sorted({p.part for p in parts})}
# Light in the hollows, once on the full model.
block = join([groups[ALWAYS], groups[P_HELMET]])
block = thin(block, 0.12)
for k, m in groups.items():
    keep = m
    m.ao = np.ones(len(m.v))
    small = thin(m, min(1, 9000 / max(len(m.v), 1))) if len(m.v) > 9000 else m
    sky = open_sky(small, 32, 0.35, extra=block)
    if small is m:
        m.ao = sky
    else:
        d, i = nearest(small.v, m.v, 4)
        m.ao = sky[i].mean(1)


def level(n, body_mesh, others):
    ms = [body_mesh] + [m for _, m in others]
    j = join([Mesh(m.v, m.f, m.mat, m.w, m.paint) for m in ms])
    j.ao = np.concatenate([m.ao for m in ms])
    ids = np.concatenate([np.zeros(len(body_mesh.v), int)] + [np.full(len(m.v), k) for k, m in others])
    out.add('man', n, j, ids)


extra = [k for k in groups if k != ALWAYS]
solid = join([closed(p) for p in parts if p.part == ALWAYS])
solid = Mesh(solid.v, solid.f)
level(0, thin(groups[ALWAYS], 0.40), [(k, thin(groups[k], 0.75)) for k in extra])
level(1, skin_over(groups[ALWAYS], 0.010, 2300, shape=solid), [(k, thin(groups[k], min(1, {P_HELMET: 260, P_PACK: 190}.get(k, 150) / max(1, len(groups[k].f) * 2)))) for k in extra])
level(2, skin_over(groups[ALWAYS], 0.016, 760, 0.002, shape=solid), [(k, thin(groups[k], min(1, {P_HELMET: 90, P_PACK: 50}.get(k, 36) / max(1, len(groups[k].f) * 2)))) for k in extra])
level(3, skin_over(groups[ALWAYS], 0.026, 240, 0.006, shape=solid), [(k, thin(groups[k], min(1, {P_HELMET: 36, P_PACK: 20}.get(k, 12) / max(1, len(groups[k].f) * 2)))) for k in extra if k in (P_HELMET, P_PACK, P_RADIO, P_MEDIC, P_BANDAGE, P_CAP)])
out.write(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'models', f'men-{nation}.bin'))
