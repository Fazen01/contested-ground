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
ALWAYS, P_HELMET, P_PACK, P_MEDIC, P_RADIO, P_LEADER, P_BELT, P_BANDAGE, P_SLING, P_CAP, P_FUR, P_CAPE, P_DRUM = range(13)
CACHE = os.environ.get('CLOTH_CACHE', '/tmp/clothcache')

nation = sys.argv[1]
US = nation == 'us'
SU = nation == 'su'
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


def cloth(name, m, bigger, stiff, off, seconds=22, gravity=0.5, calm=0):
    os.makedirs(CACHE, exist_ok=True)
    path = f'{CACHE}/{nation}-{name}-{bigger}-{stiff}-{off}-{seconds}-{gravity}-{calm}-{len(m.v)}.npy'
    if os.path.exists(path):
        m.v = np.load(path)
        return m
    m.v = m.v + normals(m) * off
    g, d = neighbours(m)
    pin = np.zeros(len(m.v))
    pin[rim_of(m)] = 1
    for _ in range(3):
        pin = np.maximum(pin, (g @ pin) / d)
    m = drape(m, tights, pin, frames=seconds, bigger=bigger, stiff=stiff, gravity=gravity)
    if calm:
        # Thick cloth has no crumples of a few millimetres.
        free = (1 - pin)[:, None]
        for _ in range(calm):
            m.v = m.v + ((g @ m.v) / d[:, None] - m.v) * 0.5 * free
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
jacket = cloth('jacket', divide(part_of('helper-tights', lambda c, f: c[2] > hem or is_arm(f), V), 2), *((0.095, 22, 0.020) if US else (0.045, 9, 0.021) if SU else (0.085, 18, 0.017)), 22 if SU else 40, 0.5 if SU else 0.8, 0 if SU else 6)
jacket.mat[:] = JACKET
trousers = cloth('trousers', divide(part_of('helper-tights', lambda c, f: 0.10 < c[2] < 1.03 and not is_arm(f), V), 2), 0.10, 6 if SU else 3, 0.012 if US else 0.021 if SU else 0.011)
trousers.mat[:] = TROUSERS

# Trousers must stay inside leggings, boots and jacket.
skin = part_of('body', lambda c, f: True, V)
skin_tree = tree(skin)
tuck = np.maximum(np.clip((0.425 - trousers.v[:, 2]) / 0.03, 0, 1), np.clip((trousers.v[:, 2] - hem + 0.004) / 0.02, 0, 1))
for i in np.nonzero(tuck > 0)[0]:
    loc, nor, _, dist = skin_tree.find_nearest(Vector(trousers.v[i]))
    if loc is not None:
        trousers.v[i] = trousers.v[i] * (1 - tuck[i]) + (np.array(loc) + np.array(nor) * 0.005) * tuck[i]

# Above leggings and boots the cloth bags out all around, and hides the shape of knee and calf.
for side in 'lr':
    knee, ankle, hip = J['calf_' + side][0], J['foot_' + side][0], J['thigh_' + side][0]
    mine = (trousers.v[:, 0] > 0) == (knee[0] > 0)
    z = trousers.v[:, 2]
    axis = np.stack([np.interp(z, [ankle[2], knee[2], hip[2]], [ankle[k], knee[k], hip[k]]) for k in (0, 1)], 1)
    out = trousers.v[:, :2] - axis
    r = np.linalg.norm(out, axis=1, keepdims=True)
    a = np.arctan2(out[:, 0], -out[:, 1])
    bag = np.clip((z - 0.428) / 0.030, 0, 1) * np.clip((0.76 - z) / 0.26, 0, 1)
    more = (0.017 + 0.004 * np.sin(a * 3 + z * 60) + 0.003 * np.sin(a * 5 - z * 35)) * bag * mine
    trousers.v[:, :2] += out / np.maximum(r, 1e-6) * more[:, None]
    # It hangs over the edge a little.
    trousers.v[:, 2] -= 0.012 * np.exp(-((z - 0.455) / 0.018) ** 2) * mine

# The neck of the jacket ends where the collar begins.
def cut(m, keep):
    ids = np.cumsum(keep) - 1
    m.f = [tuple(ids[i] for i in q) for q in m.f if all(keep[i] for i in q)]
    m.v, m.mat, m.paint, m.w = m.v[keep], m.mat[keep], m.paint[keep], m.w[keep]
    return m


# Round the neck itself: a wider hole would leave the collar lying on the shoulders like a plate.
cut(jacket, ~(((jacket.v[:, 0] / 0.081) ** 2 + ((jacket.v[:, 1] + 0.020) / 0.076) ** 2 < 1) & (jacket.v[:, 2] > 1.38) | (jacket.v[:, 2] > 1.535) & (np.abs(jacket.v[:, 0]) < 0.12)))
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
        # The edges dip into the cloth, and there is no underside: its dark normals would show along the seams.
        # Two points on each side of the top keep it flat: with one the light would run around it as around a hose.
        for a, h in ((-1, -1.2), (-0.93, 0.9), (-0.78, 1), (0.78, 1), (0.93, 0.9), (1, -1.2)):
            v.append(p[i] + side * a * wide / 2 + out * (h * thick))
    for i in range(n - 1):
        for k in range(5):
            f.append((i * 6 + k, i * 6 + k + 1, i * 6 + 7 + k, i * 6 + 6 + k))
    m = Mesh(v, f, mat)
    if np.dot(normals(m)[8], up[1]) < 0:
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


def taut(points, out=0.004, centre=(0, 0.01), rounds=60):
    """Like cling, but the strap is pulled tight: it goes straight from ridge to ridge and does not follow the folds between them."""
    q, u = cling(points, out=out, centre=centre)
    s_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
    t = np.linspace(0, s_[-1], max(24, int(s_[-1] / 0.018)))
    q = np.stack([np.interp(t, s_, q[:, k]) for k in range(3)], 1)
    for _ in range(rounds):
        q[1:-1] = q[1:-1] + ((q[:-2] + q[2:]) / 2 - q[1:-1]) * 0.8
        for i in range(len(q)):
            loc, nor, _, _ = shell.find_nearest(Vector(q[i]))
            loc, n = np.array(loc), np.array(nor)
            o = q[i] - [centre[0], centre[1], q[i][2]]
            if np.dot(n, o) < 0 and abs(n[2]) < 0.7 or abs(n[2]) >= 0.7 and n[2] < 0:
                n = -n
            deep = np.dot(q[i] - loc, n)
            if deep < out:
                q[i] = q[i] + n * (out - deep)
    _, u = cling(q, out=out, centre=centre)
    for _ in range(6):
        u[1:-1] = (u[:-2] + u[1:-1] * 2 + u[2:]) / 4
    return q, u / np.linalg.norm(u, axis=1, keepdims=True)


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


# The shirt below it, open at the neck.
shirt = part_of('body', lambda c, f: 1.40 < c[2] < 1.486 + 0.30 * (c[1] + 0.01) and abs(c[0]) < 0.115 and not is_arm(f), V)
shirt = divide(shirt, 1)
shirt.v = shirt.v + normals(shirt) * 0.006
shirt.mat[:] = TROUSERS
put(shirt).tint(*((0.92, 0.88, 0.80) if US else (0.80, 0.82, 0.78)))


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
    # The stand hugs the neck, the fall lies over it and on the shoulders, with a point on each side in front.
    r_in = np.linalg.norm(flat, axis=1, keepdims=True)
    hug = np.minimum(r_in, 0.069)
    foot = pts + out * 0.001 - [0, 0, 0.008]
    top = pts - out * (r_in - hug) + [0, 0, height]
    # Behind it stands higher than at the throat.
    top[:, 2] += 0.010 * (0.5 - 0.5 * np.cos(a))
    rows = [foot, (foot + top) / 2 - out * 0.001, top, top + out * 0.005 + [0, 0, 0.002], top + out * 0.011 - [0, 0, 0.003], top + out * (0.013 + spread * 0.5) - [0, 0, fall * 0.55]]
    last = top + out * (0.015 + spread) - [0, 0, fall]
    last = last + front[:, None] * (out * 0.010 - [0, 0, 0.034]) + np.stack([np.sign(np.sin(a)) * front * 0.020, 0 * a, 0 * a], 1)
    rows.append(last)
    # Never below the cloth of the shoulders.
    for r in rows[3:]:
        for i in range(n + 1):
            hit = shell.ray_cast(Vector((r[i, 0], r[i, 1], 1.7)), Vector((0, 0, -1)))
            if hit[0] is not None and hit[0][2] > 1.30:
                r[i, 2] = max(r[i, 2], hit[0][2] + 0.007)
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
    p, u = taut(pts, out=0.002, rounds=24)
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
def around_leg(z0, z1, off, mat, side, rows=9, sag=0.0, ankle=0.0):
    leg = part_of('body', lambda c, f: z0 < c[2] < z1 and (c[0] > 0) == (side == 'l') and not is_arm(f), V)
    m = divide(leg, 1)
    # Stiff canvas or leather goes straight down over the thin part above the foot.
    m.v = m.v + normals(m) * (off + ankle * np.clip((0.30 - m.v[:, 2]) / 0.14, 0, 1))[:, None]
    z = m.v[:, 2]
    m.v = m.v + normals(m) * (sag * np.sin(z * 70 + m.v[:, 0] * 30) * 0.5)[:, None]
    m.mat[:] = mat
    return put(m)


def boot(side, top, laced):
    """Upper of stout leather, a welted sole that stands out all around, a heel, a cap over the toes, laces up the instep."""
    foot = part_of('body', lambda c, f: c[2] < top and (c[0] > 0) == (side == 'l'), V)
    # A leather shoe closes over the toes: remesh the swollen foot into one smooth body.
    m = Mesh(foot.v + normals(foot) * 0.009, foot.f)
    m = modify(m, 'SOLIDIFY', thickness=0.02, offset=-1)
    m = modify(m, 'REMESH', mode='VOXEL', voxel_size=0.007)
    smooth(m, 14, 0.5)
    m.v = m.v + normals(m) * 0.008
    # Its own direction: feet point a little outwards.
    low = m.v[m.v[:, 2] < 0.05][:, :2]
    mid = (low.max(0) + low.min(0)) / 2
    way = np.linalg.svd(low - low.mean(0), full_matrices=False)[2][0]
    way = way if way[1] < 0 else -way
    side_ = np.array([-way[1], way[0]])
    a, b = (low - mid) @ way, (low - mid) @ side_
    a0, a1 = a.min(), a.max()
    long = a1 - a0
    t = ((m.v[:, :2] - mid) @ way - a0) / long
    # Room for the toes: the cap is as high as it is wide.
    box_ = np.clip((t - 0.72) / 0.16, 0, 1) * np.clip((1.0 - t) / 0.05, 0, 1)
    m.v[:, 2] += box_ * np.clip((m.v[:, 2] - 0.02) / 0.03, 0, 1) * 0.010
    m.v[:, 2] = np.maximum(m.v[:, 2], 0.020)
    m = modify(m, 'DECIMATE', ratio=0.40)
    m.mat = np.full(len(m.v), BOOTS)
    m.paint = np.ones((len(m.v), 3))
    t = ((m.v[:, :2] - mid) @ way - a0) / long
    # Seam of the toe cap, and dirt that stays above the welt.
    m.paint *= (1 - 0.42 * np.exp(-((t - 0.745) / 0.012) ** 2))[:, None]
    m.paint *= np.where(m.v[:, 2] < 0.034, 0.72, 1.0)[:, None]
    take_from(m, foot, 4)
    put(m)
    # Sole and heel, cut along the outline.
    n = 14
    edge = []
    for k in range(n + 1):
        q = (k / n)
        near = np.abs((a - a0) / long - q) < 0.045
        lo, hi = (b[near].min(), b[near].max()) if near.any() else (0, 0)
        w = 1.0 if 0.04 < q < 0.96 else 0.72
        c = (lo + hi) / 2
        edge.append((a0 + long * q, c + (lo - c) * w - 0.004, c + (hi - c) * w + 0.004))
    ring = [(x, y0) for x, y0, _ in edge] + [(x, y1) for x, _, y1 in reversed(edge)]
    ring = [(mid + way * (x + (0.005 if x > mid[0] * 0 + a1 - 0.01 else -0.004 if x < a0 + 0.01 else 0)) + side_ * y) for x, y in ring]
    def slab(points, z0, z1, tone):
        k = len(points)
        v = [(p[0], p[1], z0) for p in points] + [(p[0], p[1], z1) for p in points]
        f = [tuple(range(k - 1, -1, -1)), tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)]
        o = Mesh(v, f, BOOTS)
        if ((o.v - o.v.mean(0)) * normals(o)).sum() < 0:
            o.flip()
        o.paint = np.ones((len(o.v), 3)) * tone
        take_from(o, foot, 4)
        put(o)
    slab(ring, 0.012, 0.025, 0.46)
    along = lambda p: (np.dot(p - mid, way) - a0) / long
    slab([p for p in ring if along(p) < 0.29], 0.0, 0.012, 0.36)
    slab([p for p in ring if along(p) > 0.44], 0.004, 0.012, 0.40)
    if not laced:
        return
    # Tongue and laces, from above the cap to where the legging begins.
    skin_ = tree(m)
    rows = []
    for q in np.linspace(0.66, 0.40, 7):
        o = mid + way * (a0 + long * q)
        hit = skin_.ray_cast(Vector((o[0], o[1], 0.4)), Vector((0, 0, -1)))
        if hit[0] is not None:
            rows.append((np.array(hit[0]), np.array(hit[1])))
    for k, (p, nn) in enumerate(rows):
        e = np.array([side_[0], side_[1], 0])
        pts = []
        for x in np.linspace(-0.021, 0.021, 5):
            hit = skin_.ray_cast(Vector(p + e * x + nn * 0.05), Vector(-nn))
            pts.append(np.array(hit[0]) + nn * 0.001 if hit[0] is not None else p + e * x)
        strip(pts, 0.0065, 0.0035, LEATHER, np.tile(nn, (5, 1)), like=m).tint(0.55, 0.55, 0.55)


for s in 'lr':
    if US:
        boot(s, 0.16, True)
        leg = around_leg(0.105, 0.44, 0.023, LEGGINGS, s, sag=0.003, ankle=0.007)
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
        # Marching boots: leather for the Germans, rubbered canvas for the Russians. The thaw of 1944 made felt boots useless.
        boot(s, 0.17, False)
        around_leg(0.11, 0.40, 0.024, BOOTS, s, sag=0.0045, ankle=0.007).tint(1.05, 1.05, 1.05)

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
    rim = lambda k, dz: lambda a: (0.1165 + blend(a, 0.006, 0.0125, 0.010) * k ** 1.5, blend(a, 0.136 + 0.029 * k ** 1.4, 0.13, 0.140 + 0.014 * k ** 1.5), low(a) + 0.016 - blend(a, 0.017, 0.020, 0.020) * k + dz)  # noqa: E731
    rows += [rim(0.12, 0), rim(0.38, 0), rim(0.72, 0), rim(1.0, 0), rim(1.0, -0.003), rim(0.8, -0.001), lambda a: (0.106, blend(a, 0.124, 0.118, 0.128), low(a) + 0.03)]
elif SU:
    # SSh-40: a plain round dome with a short sloping brim all around and six rivets.
    low = lambda a: blend(a, ey[2] + 0.036, ey[2] + 0.004, ey[2] - 0.010)  # noqa: E731
    def dome(t):
        return lambda a: (0.1120 * math.sin(t) ** 0.84, blend(a, 0.130, 0.124, 0.134) * math.sin(t) ** 0.84, low(a) + 0.016 + (ztop - 0.002 - low(a) - 0.016) * max(math.cos(t), 0) ** 0.86)
    rows = [dome(0)] + [dome(t) for t in (0.13, 0.28, 0.46, 0.66, 0.86, 1.05, 1.22, 1.38, 1.50)]
    rim = lambda k, dz: lambda a: (0.1120 + 0.0165 * k, blend(a, 0.130, 0.124, 0.134) + blend(a, 0.021, 0.0165, 0.017) * k, low(a) + 0.016 - 0.020 * k + dz)  # noqa: E731
    rows += [rim(0.10, 0), rim(0.35, 0), rim(0.70, 0), rim(1.0, 0), rim(1.0, -0.003), rim(0.8, -0.001), lambda a: (0.103, blend(a, 0.120, 0.114, 0.124), low(a) + 0.03)]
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
if SU:
    for k in range(6):
        a = math.radians(30 + 60 * k)
        d = Vector((math.sin(a), -math.cos(a), 0))
        hit = tree(hat).ray_cast(Vector(C + [0, 0, ey[2] + 0.036]) + d * 0.3, -d)
        if hit[0] is not None:
            put(lathe([(0.0055, -0.003), (0.0055, 0.003), (0.003, 0.005)], 8, HELMET).turn('y', 90).turn('z', math.degrees(a) - 90).move(np.array(hit[0])), P_HELMET, 'head')
elif not US:
    for s in (-1, 1):
        hit = tree(hat).ray_cast(Vector(C + [s * 0.3, -0.055, ey[2] + 0.075]), Vector((-s, 0, 0)))
        put(lathe([(0.0065, -0.003), (0.0065, 0.004), (0.004, 0.006)], 8, HELMET).turn('y', 90 * s).move(np.array(hit[0])), P_HELMET, 'head')
# Chin strap.
jaw = [(-0.098, 0.02, 0.012), (-0.080, -0.012, -0.045), (-0.052, -0.038, -0.093), (-0.02, -0.052, -0.112), (0.02, -0.052, -0.112), (0.052, -0.038, -0.093), (0.080, -0.012, -0.045), (0.098, 0.02, 0.012)]
put(tube([np.array([x, ey[1] + 0.045 + y, ey[2] + z]) for x, y, z in jaw], 0.0075, 6, WEB if US or SU else LEATHER, flat=0.28), P_HELMET, 'head').tint(0.8, 0.8, 0.8)

# What men wear in tanks instead: the ribbed helmet of the Americans, the padded one of the Russians, the soft field cap with a peak of the Germans.
if US or SU:
    wide = lambda a, k: (0.106 * k, blend(a, 0.122, 0.116, 0.126) * k)  # noqa: E731
    edge = lambda a: blend(a, ey[2] + 0.044, ey[2] + 0.040, ey[2] + 0.010)  # noqa: E731
    def shell_row(t):
        return lambda a: (*wide(a, math.sin(t) ** 0.8), edge(a) + (TOP + 0.024 - edge(a)) * max(math.cos(t), 0) ** 0.8)
    cap = helmet([shell_row(0)] + [shell_row(t) for t in (0.18, 0.4, 0.65, 0.9, 1.12, 1.32, 1.48)] + [lambda a: (*wide(a, 1.03), edge(a) - 0.002), lambda a: (*wide(a, 1.02), edge(a) - 0.010), lambda a: (*wide(a, 0.93), edge(a))])
    put(cap, P_CAP, 'head')
    top_tree = tree(cap)
    if SU:
        cap.mat[:] = LEATHER
        cap.paint[:] = 0.75
    for x in (-0.062, -0.031, 0.0, 0.031, 0.062) if US else (-0.055, 0.0, 0.055):
        ribs = []
        for t in np.linspace(-1.12, 1.12, 13):
            d = np.array([0, math.sin(t), math.cos(t)])
            o = np.array([x, C[1], ey[2] + 0.055])
            hit = top_tree.ray_cast(Vector(o + d * 0.3), Vector(-d), 0.3)
            if hit[0] is not None:
                ribs.append(np.array(hit[0]) + d * 0.002)
        put(tube(ribs, 0.0075 if US else 0.013, 6 if US else 8, HELMET if US else LEATHER, flat=0.7), P_CAP, 'head').tint(*((0.92, 0.92, 0.9) if US else (0.85, 0.85, 0.85)))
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

if SU:
    # Ushanka: grey fur turned up in front and at the sides, flaps tied together on top.
    low = lambda a: blend(a, ey[2] + 0.052, ey[2] + 0.030, ey[2] + 0.002)  # noqa: E731
    size = lambda a, k: (0.0945 * k, blend(a, 0.112, 0.104, 0.115) * k)  # noqa: E731
    cap = helmet([lambda a: (0, 0, TOP + 0.024)] + [(lambda k, dz: lambda a: (*size(a, k), TOP + dz))(k, dz) for k, dz in ((0.35, 0.023), (0.70, 0.017), (0.94, 0.004), (1.05, -0.018))] + [lambda a: (*size(a, 1.09), low(a) + 0.050), lambda a: (*size(a, 1.0), low(a) + 0.004)])
    cap.mat[:] = JACKET
    put(cap, P_FUR, 'head').tint(0.86, 0.88, 0.84)
    fur = helmet([lambda a: (*size(a, 1.02), low(a) + 0.052 + 0.018 * max(math.cos(a), 0) ** 3 + 0.010 * abs(math.sin(a)) ** 3)] + [(lambda k, dz: lambda a: (*size(a, k + 0.012 * math.sin(a * 23) * math.sin(a * 7 + dz * 300)), low(a) + dz + (0.018 * max(math.cos(a), 0) ** 3 + 0.010 * abs(math.sin(a)) ** 3) * dz / 0.052))(k, dz) for k, dz in ((1.08, 0.060), (1.14, 0.054), (1.18, 0.036), (1.18, 0.014), (1.13, -0.006), (1.0, -0.010))])
    # An open ring: without the fan of the first row it does not close over the head.
    fur.f = [q for q in fur.f if 0 not in q]
    fur.mat[:] = CANTEEN
    n_ = len(fur.v)
    fur.paint = np.ones((n_, 3)) * (0.9 + 0.22 * np.random.default_rng(3).random(n_))[:, None]
    put(fur, P_FUR, 'head')
    put(tube([C + [s_ * 0.030, 0.012, TOP + 0.030] for s_ in (-1, 0, 1)], 0.0035, 5, WEB), P_FUR, 'head')
    o = C + [0, -0.4, low(0.0) + 0.040]
    hit = tree(fur).ray_cast(Vector(o), Vector((0, 1, 0)))
    if hit[0] is not None:
        v = [(0, 0, 0.003)] + [(math.sin(math.pi * k / 5) * (0.0135 if k % 2 == 0 else 0.0056), math.cos(math.pi * k / 5) * (0.0135 if k % 2 == 0 else 0.0056), 0) for k in range(10)]
        put(Mesh(v, [(0, 1 + (k + 1) % 10, 1 + k) for k in range(10)], BADGE).turn('x', 90).move(np.array(hit[0]) + [0, -0.004, 0]), P_FUR, 'head')

# ------------------------------------------------------------------ gear


def skirt_of(levels, flare, wave, thick):
    """The lower part of a tunic or jacket, hanging over the hips."""
    hips = tree(trousers)
    top = round_at(WAIST - 0.004, shell, 0.002, 64, 6)
    v, f = [], []
    for l, z in enumerate(levels):
        q = round_at(max(z, 0.90), hips, 0.0, 64, 14)
        c = np.array([0, 0.005, 0])
        r = np.linalg.norm((q - c)[:, :2], axis=1)
        r0 = np.linalg.norm((top - c)[:, :2], axis=1)
        k = l / (len(levels) - 1)
        a = np.arange(64) * 2 * np.pi / 64
        r = np.maximum(r + 0.010, r0) + flare * k + wave * k * (np.sin(a * 9 + 1) + 0.6 * np.sin(a * 14 + k * 2))
        if l == 0:
            r = r0
        for i in range(64):
            v.append((math.sin(a[i]) * r[i], 0.005 - math.cos(a[i]) * r[i], z + (wave * math.sin(a[i] * 5) if l == len(levels) - 1 else 0)))
    for l in range(len(levels) - 1):
        for i in range(64):
            j = (i + 1) % 64
            f.append((l * 64 + i, l * 64 + 64 + i, l * 64 + 64 + j, l * 64 + j))
    sk = Mesh(v, f, JACKET)
    sk = modify(sk, 'SOLIDIFY', thickness=thick, offset=-1)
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
    return put(sk)


if SU:
    # Telogreika, the quilted jacket. The quilting itself is drawn by the shader.
    collar(0.034, 0.030, 0.026, JACKET).tint(0.93, 0.93, 0.92)
    front_line(0.010, WAIST + 0.026, 1.480, 0.050, JACKET, 0.005, (0.90, 0.90, 0.88))
    for z in np.linspace(1.10, 1.42, 4):
        hit = shell.ray_cast(Vector((0.012, -0.5, z)), Vector((0, 1, 0)))
        put(lathe([(0.0105, 0), (0.0105, 0.004), (0.006, 0.006)], 8, WOOD).turn('x', 90).move(np.array(hit[0]) + [0, -0.006, 0]), like=jacket).tint(0.6, 0.6, 0.6)
    skirt_of([WAIST - 0.004, 0.99, 0.955, 0.92, 0.888, 0.862], 0.014, 0.002, 0.014)
    line, _ = belt(WAIST, 0.042, 0.006, LEATHER)
    on_belt(box((0.050, 0.006, 0.050), STEEL, 0.002).tint(1.4, 1.2, 0.8), 0, line, 0, 0.008)
    for s in (-1, 1):
        for k in range(2):
            on_belt(box((0.058, 0.040, 0.070), LEATHER, 0.008), s * (28 + k * 19), line, 0.004, 0.024)
            on_belt(box((0.059, 0.012, 0.034), LEATHER, 0.004).tint(1.35, 1.3, 1.25), s * (28 + k * 19), line, -0.014, 0.041)
    can = lathe([(0.02, -0.095), (0.054, -0.085), (0.064, -0.03), (0.064, 0.03), (0.048, 0.070), (0.022, 0.085), (0.018, 0.10)], 14, PACK).scale((1, 0.62, 1))
    on_belt(can.tint(0.85, 0.9, 0.75), 214, line, 0.105, 0.055)
    spade = join([tube([(0, 0, 0.0), (0, 0, -0.36)], 0.014, 8, WOOD), plate([(-0.075, 0), (0.075, 0), (0.075, 0.18), (-0.075, 0.18)], 0.02, PACK, 'z', 0.004).turn('x', 90).move((0, 0, -0.02))])
    on_belt(spade.turn('x', 7), 122, line, 0.10, 0.062)
    on_belt(box((0.13, 0.06, 0.13), PACK, 0.02).tint(0.9, 0.95, 0.8), 160, line, 0.075, 0.035)
    # Round pouch for a drum.
    on_belt(join([lathe([(0.076, -0.030), (0.084, -0.022), (0.084, 0.022), (0.076, 0.030)], 18, PACK, 'y'), box((0.10, 0.066, 0.05), PACK, 0.012).move((0, 0, 0.062))]).tint(0.92, 0.96, 0.82), 72, line, 0.075, 0.045, P_DRUM)
    # Veshmeshok: a plain sack, tied shut with its own straps.
    v_, f_ = [], []
    for l, (z, wx, wy) in enumerate(((0.0, 0.05, 0.035), (0.012, 0.125, 0.062), (0.06, 0.158, 0.082), (0.16, 0.162, 0.086), (0.26, 0.142, 0.074), (0.32, 0.085, 0.048), (0.345, 0.030, 0.022), (0.362, 0.046, 0.034), (0.385, 0.060, 0.042))):
        for i in range(20):
            a = 2 * math.pi * i / 20
            q_ = 1 + 0.05 * math.sin(a * 5 + l) * (1 if 0 < l < 6 else 3)
            v_.append((math.cos(a) * wx * q_, 0.195 + math.sin(a) * wy * q_, 1.10 + z))
        if l:
            f_ += [((l - 1) * 20 + i, (l - 1) * 20 + (i + 1) % 20, l * 20 + (i + 1) % 20, l * 20 + i) for i in range(20)]
    f_ += [tuple(range(19, -1, -1)), tuple(160 + i for i in range(20))]
    put(Mesh(v_, f_, PACK), P_PACK, 'spine_03').tint(0.95, 0.97, 0.88)
    for s in (-1, 1):
        front = [(s * 0.115, 0.14, 1.115), (s * 0.150, 0.09, 1.12), (s * 0.168, 0.03, 1.14), (s * 0.166, -0.03, 1.175), (s * 0.150, -0.08, 1.22), (s * 0.132, -0.12, 1.28), (s * 0.120, -0.13, 1.34), (s * 0.115, -0.12, 1.41)]
        top2 = [(s * 0.112, y, 1.48) for y in (-0.08, -0.04, 0.0, 0.04, 0.08)]
        back = [(s * 0.088, 0.13, 1.45), (s * 0.055, 0.15, 1.44)]
        q, u = cling(front + top2 + back, out=0.004)
        strip(q, 0.030, 0.004, WEB, u, part=P_PACK)
    # Plash-palatka: the tent sheet worn as a cape, tied at the neck and open in front.
    n_, up_, down_ = 61, 7, 8
    ang_ = [math.radians(20) + (2 * math.pi - math.radians(40)) * i / (n_ - 1) for i in range(n_)]
    edge_, tops_ = [], []
    for a in ang_:
        # Over the shoulders the sheet lies on the jacket, as far out as they carry it.
        path_ = []
        for r in np.arange(0.070, 0.262, 0.008):
            hit = shell.ray_cast(Vector((math.sin(a) * r, 0.012 - math.cos(a) * r, 1.8)), Vector((0, 0, -1)))
            if hit[0] is None or hit[0][2] < 1.33 or (path_ and hit[0][2] < path_[-1][1] - 0.035):
                if path_:
                    break
                continue  # still above the opening for the neck
            path_.append((r, hit[0][2]))
        if not path_:
            path_ = [(0.070, 1.47)]
        edge_.append(path_[-1][0] + 0.016)
        tops_.append(path_)
    edge_ = np.array(edge_)
    for _ in range(6):
        edge_[1:-1] = (edge_[:-2] + edge_[1:-1] * 2 + edge_[2:]) / 4
    grid = np.zeros((up_ + down_, n_, 3))
    for i, a in enumerate(ang_):
        rr, zz_ = np.array(tops_[i]).T
        d_ = np.array([math.sin(a), -math.cos(a)])
        for l in range(up_):
            r = 0.068 + (edge_[i] - 0.068) * l / (up_ - 1)
            z = np.interp(r, rr, zz_) + 0.014 - max(r - rr[-1], 0) * 1.2
            grid[l, i] = [d_[0] * r, 0.012 + d_[1] * r, z]
        z0 = grid[up_ - 1, i, 2]
        for l in range(down_):
            k = (l + 1) / down_
            fold = (math.sin(a * 11 + 0.8 * math.sin(a * 3)) * 0.020 + math.sin(a * 17 + 2) * 0.008) * k
            wide_ = edge_[i] + (0.050 + 0.085 * max(-math.cos(a), 0) + 0.045 * abs(math.sin(a))) * k ** 0.8 + fold
            hem_ = 0.55 - 0.09 * (0.5 + 0.5 * math.cos(a * 4))
            # In front the sheet falls open.
            back_a = a + (0.30 * k if a < math.pi else -0.30 * k) * max(0, math.cos(a)) ** 0.5
            grid[up_ + l, i] = [math.sin(back_a) * wide_, 0.012 - math.cos(back_a) * wide_, z0 - 0.012 + (hem_ - z0) * k]
    for _ in range(5):
        g_ = grid.copy()
        g_[1:-1, 1:-1] = (grid[:-2, 1:-1] + grid[2:, 1:-1] + grid[1:-1, :-2] + grid[1:-1, 2:] + 4 * grid[1:-1, 1:-1]) / 8
        grid = g_
    v_ = grid.reshape(-1, 3)
    f_ = [(l * n_ + i, l * n_ + i + 1, (l + 1) * n_ + i + 1, (l + 1) * n_ + i) for l in range(up_ + down_ - 1) for i in range(n_ - 1)]
    cape = Mesh(v_, f_, PACK)
    if ((cape.v - [0, 0, 1.0]) * normals(cape))[:, :2].sum() < 0:
        cape.flip()
    cape = modify(cape, 'SOLIDIFY', thickness=0.006, offset=0)
    cape.mat = np.full(len(cape.v), PACK)
    cape.paint = np.ones((len(cape.v), 3)) * np.array([0.72, 0.80, 0.62])
    cape.w = np.zeros((len(cape.v), len(names)))
    zz = cape.v[:, 2]
    def share(bone, z0, z1):
        cape.w[:, names.index(bone)] += np.clip(1 - np.abs(zz - z0) / z1, 0, 1)
    share('spine_03', 1.42, 0.24)
    share('spine_02', 1.18, 0.20)
    share('pelvis', 0.90, 0.28)
    low_ = np.clip((0.86 - zz) / 0.30, 0, 1) * 0.55
    for s, side_ in (('l', 1), ('r', -1)):
        cape.w[:, names.index('thigh_' + s)] += low_ * np.clip(0.5 + side_ * cape.v[:, 0] * 4, 0, 1)
    # On the shoulders it goes with the jacket, so that a raised arm lifts it.
    up_w = take_from(Mesh(cape.v, cape.f), jacket, 8).w * np.clip((zz - 1.28) / 0.10, 0, 1)[:, None] * 1.4
    cape.w += up_w
    cape.w /= cape.w.sum(1, keepdims=True)
    put(cape, P_CAPE)
    q, u = cling([(-0.060, -0.10, 1.44), (-0.02, -0.12, 1.42), (0.02, -0.12, 1.42), (0.060, -0.10, 1.44)], out=0.016)
    put(tube(q, 0.005, 6, WEB), P_CAPE, 'spine_03')
elif US:
    collar(0.034, 0.036, 0.034, JACKET).tint(0.92, 0.91, 0.88)
    # The field jacket of 1941: a flap with buttons over the zip, slanting pockets, loops on the shoulders.
    # In two pieces, so that the buckle of the belt lies on top.
    front_line(0.004, WAIST + 0.034, 1.480, 0.046, JACKET, 0.0055, (0.95, 0.95, 0.94))
    front_line(0.004, hem + 0.012, WAIST - 0.034, 0.046, JACKET, 0.004, (0.95, 0.95, 0.94))
    for z in np.linspace(1.085, 1.415, 5):
        hit = shell.ray_cast(Vector((0.010, -0.5, z)), Vector((0, 1, 0)))
        put(lathe([(0.0095, 0), (0.0095, 0.004), (0.0055, 0.006)], 8, WOOD).turn('x', 90).move(np.array(hit[0]) + [0, -0.0065, 0]), like=jacket).tint(0.55, 0.62, 0.62)
    for s in (-1, 1):
        q, u = taut([(s * (0.082 + 0.048 * t), -0.13, 1.080 + 0.125 * t) for t in np.linspace(0, 1, 9)], out=0.003, rounds=10)
        strip(q, 0.024, 0.0045, JACKET, u).tint(0.88, 0.88, 0.87)
        q, u = over([(s * x, 0.000) for x in np.linspace(0.095, 0.178, 7)])
        strip(q, 0.044, 0.0045, JACKET, u).tint(0.93, 0.93, 0.92)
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
        q, u = taut(front + top + back, out=0.004)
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
    collar(0.038, 0.040, 0.034, BADGE)
    front_line(0.0, WAIST + 0.028, 1.480, 0.04, JACKET, 0.0035, (0.92, 0.92, 0.92))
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
        q, u = taut(front + top2 + back, out=0.004)
        # Over the breast pockets.
        lift = np.where((q[:, 2] > 1.19) & (q[:, 2] < 1.36) & (q[:, 1] < 0), 0.0135, 0)
        for _ in range(4):
            lift[1:-1] = np.maximum(lift[1:-1], (lift[:-2] + lift[2:]) / 2)
        q = q + u * lift[:, None]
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
put(case.tint(1.6, 1.2, 0.9) if US or SU else case.tint(1.5, 1.4, 1.3), P_LEADER, 'pelvis')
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
strip(q, 0.030, 0.0035, WEB if US or SU else LEATHER, u, part=P_SLING).tint(0.8, 0.82, 0.74)
# Belt of machine gun ammunition over the shoulder.
pts = [(-0.10 + 0.20 * t, -0.14, 1.44 - 0.40 * t) for t in np.linspace(0, 1, 12)] + [(0.13 - 0.02 * k, 0.05 + 0.04 * k, 1.05 + 0.04 * k) for k in range(1, 3)] + \
      [(0.09 - 0.19 * t, 0.15, 1.12 + 0.33 * t) for t in np.linspace(0, 1, 12)] + [(-0.105, 0.05, 1.5), (-0.105, 0.0, 1.5), (-0.105, -0.05, 1.5)]
q, u = cling(pts, out=0.004)
b = strip(q, 0.056, 0.010, STEEL, u, part=P_BELT)
b.paint = b.paint * np.where((np.arange(len(b.v)) // 6 % 2)[:, None] > 0, [2.6, 1.9, 0.9], [1.6, 1.2, 0.7])

print('parts', len(parts), 'points', sum(len(p.v) for p in parts))
if len(sys.argv) > 2 and sys.argv[2] == 'picture':
    show = [p for p in parts if p.part in ([ALWAYS] + ([int(k) for k in os.environ['SHOW'].split(',')] if 'SHOW' in os.environ else [P_HELMET, P_PACK]))]
    look = {
        'us': {SKIN: (.80, .62, .52), HAIR: (.30, .22, .15), EYE: (1, 1, 1), JACKET: (.56, .52, .39), TROUSERS: (.38, .34, .24), LEGGINGS: (.50, .47, .34), BOOTS: (.33, .21, .14), WEB: (.52, .50, .35), HELMET: (.29, .30, .20),
               STEEL: (.25, .25, .25), WOOD: (.42, .30, .19), LEATHER: (.33, .22, .14), PACK: (.46, .45, .31), CANTEEN: (.4, .4, .3), BADGE: (.5, .1, .1), WHITE: (.9, .9, .87)},
        'de': {SKIN: (.80, .62, .52), HAIR: (.36, .28, .18), EYE: (1, 1, 1), JACKET: (.36, .40, .34), TROUSERS: (.34, .36, .33), LEGGINGS: (.4, .4, .33), BOOTS: (.15, .13, .12), WEB: (.4, .4, .3), HELMET: (.27, .30, .26),
               STEEL: (.45, .45, .43), WOOD: (.42, .30, .19), LEATHER: (.14, .11, .09), PACK: (.42, .42, .32), CANTEEN: (.33, .23, .15), BADGE: (.22, .28, .23), WHITE: (.9, .9, .87)},
        'su': {SKIN: (.80, .62, .52), HAIR: (.36, .28, .18), EYE: (1, 1, 1), JACKET: (.47, .44, .33), TROUSERS: (.42, .39, .29), LEGGINGS: (.4, .4, .33), BOOTS: (.17, .15, .13), WEB: (.52, .47, .35), HELMET: (.26, .29, .19),
               STEEL: (.3, .3, .3), WOOD: (.46, .30, .18), LEATHER: (.24, .16, .11), PACK: (.46, .45, .31), CANTEEN: (.46, .44, .41), BADGE: (.62, .10, .08), WHITE: (.9, .9, .87)},
    }[nation]
    view = sys.argv[3] if len(sys.argv) > 3 else 'front'
    looks = {'front': ((1.1, -3.6, 1.7), (0, 0, 0.90)), 'back': ((-1.6, 3.4, 1.9), (0, 0, 0.92)), 'top': ((0.2, -1.3, 5.2), (0, 0, 1.0)), 'face': ((0.35, -1.15, 1.72), (0, 0, 1.58)), 'side': ((3.4, -0.6, 1.4), (0, 0, 0.92))}
    picture(show, f'/home/user/contested-ground/shots/{nation}-{view}{os.environ.get("SHOW", "").replace(",", "_")}.png', look, looks[view], (640, 900), 70 if view != 'top' else 60, 14, sun=(0.9, 0.25, 0.7) if view != 'back' else (-0.8, 0.3, 0.5))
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


def each(which):
    """Every piece thinned by itself: thinned together, a strap would take the colour of the cloth below it and a collar would melt into the coat."""
    done, at = [], 0
    for p in [p for p in parts if p.part == which]:
        q = Mesh(p.v, p.f, p.mat, p.w, p.paint)
        q.ao = groups[which].ao[at:at + len(p.v)]
        at += len(p.v)
        many = sum(len(f) - 2 for f in p.f)
        done.append(thin(q, 1 if many < 260 else max(0.36, 260 / many) if many > 1800 else 0.62))
    j = join([Mesh(m.v, m.f, m.mat, m.w, m.paint) for m in done])
    j.ao = np.concatenate([m.ao for m in done])
    return j


extra = [k for k in groups if k != ALWAYS]
solid = join([closed(p) for p in parts if p.part == ALWAYS])
solid = Mesh(solid.v, solid.f)
level(0, each(ALWAYS), [(k, each(k)) for k in extra])
level(1, skin_over(groups[ALWAYS], 0.010, 2300, shape=solid), [(k, thin(groups[k], min(1, {P_HELMET: 260, P_PACK: 190}.get(k, 150) / max(1, len(groups[k].f) * 2)))) for k in extra])
level(2, skin_over(groups[ALWAYS], 0.016, 760, 0.002, shape=solid), [(k, thin(groups[k], min(1, {P_HELMET: 90, P_PACK: 50}.get(k, 36) / max(1, len(groups[k].f) * 2)))) for k in extra])
level(3, skin_over(groups[ALWAYS], 0.026, 240, 0.006, shape=solid), [(k, thin(groups[k], min(1, {P_HELMET: 36, P_PACK: 20}.get(k, 12) / max(1, len(groups[k].f) * 2)))) for k in extra if k in (P_HELMET, P_PACK, P_RADIO, P_MEDIC, P_BANDAGE, P_CAP, P_FUR, P_CAPE)])
out.write(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'models', f'men-{nation}.bin'))
