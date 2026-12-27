"""Small tools for building models with Blender: shapes, cloth, light in hollows, previews. Everything is metres, z up."""
import math

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


class Mesh:
    """Vertices, faces, one material number and one paint colour per vertex, bone weights per vertex (or None)."""

    def __init__(self, v, f, mat=0, w=None, paint=None, bone=None, hard=False):
        self.v = np.asarray(v, float).reshape(-1, 3)
        self.f = [tuple(int(i) for i in q) for q in f]
        self.mat = np.full(len(self.v), mat, int) if np.isscalar(mat) else np.asarray(mat)
        self.w = w
        self.paint = np.ones((len(self.v), 3)) if paint is None else np.asarray(paint, float)
        self.bone = bone
        self.hard = hard

    def copy(self):
        return Mesh(self.v.copy(), list(self.f), self.mat.copy(), None if self.w is None else self.w.copy(), self.paint.copy(), self.bone, self.hard)

    def move(self, offset):
        self.v = self.v + np.asarray(offset)
        return self

    def turn(self, axis, degrees, around=(0, 0, 0)):
        self.v = (self.v - around) @ rot(axis, degrees).T + around
        return self

    def scale(self, s, around=(0, 0, 0)):
        self.v = (self.v - around) * np.asarray(s) + around
        return self

    def flip(self):
        self.f = [q[::-1] for q in self.f]
        return self

    def mirror(self):
        m = self.copy()
        m.v[:, 0] *= -1
        return m.flip()

    def tint(self, *rgb):
        self.paint = self.paint * np.array(rgb)
        return self


def rot(axis, degrees):
    a = np.asarray({'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}.get(axis, axis) if isinstance(axis, str) else axis, float)
    a = a / np.linalg.norm(a)
    t = math.radians(degrees)
    k = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + math.sin(t) * k + (1 - math.cos(t)) * k @ k


def join(parts):
    v, f, mat, paint, n = [], [], [], [], 0
    for p in parts:
        v.append(p.v)
        f += [tuple(i + n for i in q) for q in p.f]
        mat.append(p.mat)
        paint.append(p.paint)
        n += len(p.v)
    w = np.concatenate([p.w for p in parts]) if all(p.w is not None for p in parts) else None
    return Mesh(np.concatenate(v), f, np.concatenate(mat), w, np.concatenate(paint))


# ------------------------------------------------------------------ shapes

def box(size, mat=0, bevel=0.0, taper=1.0, **k):
    """Box around the origin. With a bevel the edges are cut, which catches the light like real pressed or sewn things."""
    x, y, z = (s / 2 for s in size)
    if bevel <= 0:
        v = [(sx * x * (taper if sz > 0 else 1), sy * y * (taper if sz > 0 else 1), sz * z) for sz in (-1, 1) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        return Mesh(v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat, **k)
    b = min(bevel, x * 0.9, y * 0.9, z * 0.9)
    v, f = [], []
    levels = [(-z, b), (-z + b, 0), (z - b, 0), (z, b)]
    for h, inset in levels:
        t = 1 + (taper - 1) * (h + z) / (2 * z)
        for px, py in ((-x + b, -y), (x - b, -y), (x, -y + b), (x, y - b), (x - b, y), (-x + b, y), (-x, y - b), (-x, -y + b)):
            qx = np.sign(px) * max(abs(px) - inset, 0) if inset else px
            qy = np.sign(py) * max(abs(py) - inset, 0) if inset else py
            v.append((qx * t, qy * t, h))
    for l in range(3):
        for i in range(8):
            j = (i + 1) % 8
            f.append((l * 8 + i, l * 8 + j, l * 8 + 8 + j, l * 8 + 8 + i))
    f.append(tuple(range(7, -1, -1)))
    f.append(tuple(range(24, 32)))
    return Mesh(v, f, mat, **k)


def lathe(profile, sides=16, mat=0, axis='z', close=True, **k):
    """Turned shape. Profile: list of (radius, height)."""
    v, f = [], []
    for r, h in profile:
        for i in range(sides):
            a = 2 * math.pi * i / sides
            v.append((math.cos(a) * r, math.sin(a) * r, h))
    n = len(profile)
    for l in range(n - 1):
        for i in range(sides):
            j = (i + 1) % sides
            f.append((l * sides + i, l * sides + j, (l + 1) * sides + j, (l + 1) * sides + i))
    if close:
        f.append(tuple(range(sides - 1, -1, -1)))
        f.append(tuple((n - 1) * sides + i for i in range(sides)))
    m = Mesh(v, f, mat, **k)
    if axis == 'y':
        m.v = m.v[:, [0, 2, 1]] * [1, 1, -1]
    if axis == 'x':
        m.v = np.stack([m.v[:, 2], m.v[:, 1], -m.v[:, 0]], 1)
    return m


def tube(path, radius, sides=8, mat=0, flat=1.0, up=(0, 0, 1), close=True, **k):
    """Round (or flattened) bar along a path. Radius may be a list."""
    p = np.asarray(path, float)
    r = np.full(len(p), radius) if np.isscalar(radius) else np.asarray(radius, float)
    v, f = [], []
    side0 = None
    for i in range(len(p)):
        d = p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]
        d /= np.linalg.norm(d) + 1e-12
        s = np.cross(d, up) if side0 is None else side0 - d * np.dot(side0, d)
        if np.linalg.norm(s) < 1e-6:
            s = np.cross(d, (1, 0, 0))
        s /= np.linalg.norm(s)
        side0 = s
        u = np.cross(s, d)
        for q in range(sides):
            a = 2 * math.pi * q / sides
            v.append(p[i] + s * math.cos(a) * r[i] + u * math.sin(a) * r[i] * flat)
    for l in range(len(p) - 1):
        for i in range(sides):
            j = (i + 1) % sides
            f.append((l * sides + i, l * sides + j, (l + 1) * sides + j, (l + 1) * sides + i))
    if close:
        f.append(tuple(range(sides - 1, -1, -1)))
        f.append(tuple((len(p) - 1) * sides + i for i in range(sides)))
    # Side by side the faces run clockwise, so turn them outwards.
    return Mesh(v, f, mat, **k).flip()


def plate(outline, thick, mat=0, axis='x', bevel=0.0, **k):
    """Flat shape with a thickness. Outline is counter-clockwise in (y, z) for axis x, in (x, y) for axis z."""
    o = np.asarray(outline, float)
    n = len(o)
    c = o.mean(0)
    rings = [(-thick / 2, 1.0), (thick / 2, 1.0)]
    v = []
    if bevel > 0:
        rings = [(-thick / 2, 0), (-thick / 2 + bevel, 1), (thick / 2 - bevel, 1), (thick / 2, 0)]
    for h, s in rings:
        q = o if (bevel <= 0 or s == 1) else o + (c - o) / np.maximum(np.linalg.norm(c - o, axis=1, keepdims=True), 1e-6) * bevel
        for a, b in q:
            v.append((h, a, b) if axis == 'x' else (a, b, h))
    f = []
    for l in range(len(rings) - 1):
        for i in range(n):
            j = (i + 1) % n
            f.append((l * n + i, l * n + j, (l + 1) * n + j, (l + 1) * n + i))
    f.append(tuple(range(n - 1, -1, -1)))
    f.append(tuple((len(rings) - 1) * n + i for i in range(n)))
    return Mesh(v, f, mat, **k)


# ------------------------------------------------------------------ Blender

def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def to_object(m, name='part', smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(m.v.tolist(), [], m.f)
    me.validate()
    me.update()
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def from_object(o, mat=0, evaluated=True):
    if evaluated:
        me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    else:
        me = o.data
    v = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', v)
    return Mesh(v.reshape(-1, 3), [tuple(p.vertices) for p in me.polygons], mat)


def drop(o):
    bpy.data.objects.remove(o, do_unlink=True)


def modify(m, kind, **settings):
    """Runs one Blender modifier and returns the result."""
    o = to_object(m)
    x = o.modifiers.new('x', kind)
    for k, v in settings.items():
        setattr(x, k, v)
    r = from_object(o, 0)
    drop(o)
    if len(r.v) == len(m.v):
        r.mat, r.w, r.paint, r.bone = m.mat, m.w, m.paint, m.bone
    return r


def nearest(source, points, k=1):
    from scipy.spatial import cKDTree
    return cKDTree(source).query(points, k=k)


def take_from(m, source, k=4):
    """Copies weights from the closest points of another mesh."""
    d, i = nearest(source.v, m.v, k)
    q = 1 / np.maximum(d, 1e-4) ** 2
    q /= q.sum(1, keepdims=True)
    m.w = (source.w[i] * q[..., None]).sum(1)
    return m


def neighbours(m):
    from scipy.sparse import coo_matrix
    a, b = [], []
    for q in m.f:
        for i in range(len(q)):
            a.append(q[i])
            b.append(q[(i + 1) % len(q)])
    n = len(m.v)
    g = coo_matrix((np.ones(len(a)), (a, b)), (n, n)).tocsr()
    g = ((g + g.T) > 0).astype(float)
    d = np.asarray(g.sum(1)).ravel()
    return g, np.maximum(d, 1)


def smooth(m, rounds=3, amount=0.5, keep=None):
    g, d = neighbours(m)
    for _ in range(rounds):
        t = (g @ m.v) / d[:, None]
        k = amount if keep is None else (amount * (1 - keep))[:, None]
        m.v = m.v + (t - m.v) * k
    return m


def normals(m):
    n = np.zeros_like(m.v)
    for q in m.f:
        p = m.v[list(q)]
        c = np.zeros(3)
        for i in range(1, len(q) - 1):
            c += np.cross(p[i] - p[0], p[i + 1] - p[0])
        for i in q:
            n[i] += c
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def tree(m):
    return BVHTree.FromPolygons([tuple(p) for p in m.v], m.f)


def open_sky(m, rays=40, reach=0.4, seed=1, extra=None):
    """How much light reaches each vertex, 0 to 1."""
    n = normals(m)
    t = tree(join([Mesh(m.v, m.f)] + ([Mesh(extra.v, extra.f)] if extra else [])))
    rng = np.random.default_rng(seed)
    u = rng.uniform(size=(rays, 2))
    r, a = np.sqrt(u[:, 0]), 2 * np.pi * u[:, 1]
    local = np.stack([r * np.cos(a), r * np.sin(a), np.sqrt(1 - u[:, 0])], 1)
    out = np.empty(len(m.v))
    for i in range(len(m.v)):
        nz = n[i]
        x = np.cross(nz, (0, 0, 1) if abs(nz[2]) < 0.9 else (1, 0, 0))
        x /= np.linalg.norm(x) + 1e-12
        y = np.cross(nz, x)
        dirs = local @ np.stack([x, y, nz])
        o = Vector(m.v[i] + nz * 0.0025)
        s = 0.0
        for d in dirs:
            hit = t.ray_cast(o, Vector(d), reach)
            s += 1.0 if hit[0] is None else min(1.0, hit[3] / reach) * 0.75
        out[i] = s / rays
    return out


def seen_only(m, rays=26, reach=9.0, seed=3, axle=None):
    """Leaves out every face that nobody can see from anywhere, because other parts cover it.
    axle: for every vertex (y, z) of the axle it turns around, or nan. A face of a wheel stays if it can be seen in any position."""
    t = tree(m)
    rng = np.random.default_rng(seed)
    d = rng.normal(size=(rays, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    keep = []
    for q in m.f:
        p = m.v[list(q)]
        # From the whole outline: the first corner of a bevelled plate may be a tiny one, or point inwards.
        e = p - p[0]
        n = np.cross(e, np.roll(e, -1, 0)).sum(0)
        l = np.linalg.norm(n)
        if l < 1e-12:
            continue
        n /= l
        # Large plates are often a little twisted, so their middle may lie behind themselves.
        off = n * max(0.0015, 0.05 * math.sqrt(l / 2))
        ways = [(p.mean(0) + off, n)]
        if l > 0.02:
            # The middle of a large plate may be covered, like the deck below a turret, while its corners are not.
            ways += [(w * 0.88 + p.mean(0) * 0.12 + n * 0.02, n) for w in list(p) + [(a + b) / 2 for a, b in zip(p, np.roll(p, -1, 0))]]
        if axle is not None and not np.isnan(axle[q[0], 0]):
            o = np.array([0.0, *axle[q[0]]])
            ways = [((ways[0][0] - o) @ rot('x', a).T + o, n @ rot('x', a).T) for a in range(0, 360, 45)]
        if any(t.ray_cast(Vector(c1), Vector(r if r @ n1 > 0 else -r), reach)[0] is None for c1, n1 in ways for r in d):
            keep.append(q)
    r = Mesh(m.v, keep, m.mat, m.w, m.paint, m.bone, m.hard)
    if hasattr(m, 'ao'):
        r.ao = m.ao
    return r


def drape(m, body, pins, frames=26, bigger=0.10, stiff=8.0, thick=0.004, gravity=0.5, quality=6):
    """Lets cloth fall over a body. bigger = how much more cloth than body there is, which is what makes folds."""
    scene = bpy.context.scene
    scene.frame_set(1)
    c = to_object(body, 'body')
    c.modifiers.new('hit', 'COLLISION')
    c.collision.thickness_outer = thick
    c.collision.cloth_friction = 12
    o = to_object(m, 'cloth')
    g = o.vertex_groups.new(name='pin')
    for i, w in enumerate(pins):
        if w > 0.01:
            g.add([i], float(w), 'REPLACE')
    x = o.modifiers.new('cloth', 'CLOTH')
    s = x.settings
    s.quality = quality
    s.mass = 0.25
    s.tension_stiffness = s.compression_stiffness = 14
    s.shear_stiffness = 6
    s.bending_stiffness = stiff
    s.tension_damping = s.compression_damping = 12
    s.air_damping = 3
    s.vertex_group_mass = 'pin'
    s.pin_stiffness = 1
    s.shrink_min = -bigger
    s.effector_weights.gravity = gravity
    x.collision_settings.use_collision = True
    x.collision_settings.distance_min = thick
    x.collision_settings.collision_quality = 3
    x.collision_settings.use_self_collision = False
    x.point_cache.frame_start = 1
    x.point_cache.frame_end = frames
    for f in range(1, frames + 1):
        scene.frame_set(f)
    r = from_object(o)
    drop(o)
    drop(c)
    scene.frame_set(1)
    r.mat, r.w, r.paint, r.bone = m.mat, m.w, m.paint, m.bone
    return r


def picture(meshes, path, colours, look=((0.9, -3.4, 1.7), (0, 0, 0.92)), size=(900, 1100), lens=70, samples=24, sun=(0.9, 0.25, 0.7)):
    """Quick studio picture. colours: material number to (r, g, b), as seen on a photo."""
    scene = bpy.context.scene
    mats = {}
    for m in meshes:
        o = to_object(m)
        a = o.data.color_attributes.new('c', 'FLOAT_COLOR', 'POINT')
        base = np.array([colours.get(int(k), (0.5, 0.5, 0.5)) for k in m.mat]) ** 2.2 * m.paint
        a.data.foreach_set('color', np.concatenate([base, np.ones((len(base), 1))], 1).ravel())
        if 'x' not in mats:
            t = bpy.data.materials.new('x')
            t.use_nodes = True
            n = t.node_tree.nodes
            at = n.new('ShaderNodeVertexColor')
            at.layer_name = 'c'
            bs = n['Principled BSDF']
            bs.inputs['Roughness'].default_value = 0.8
            t.node_tree.links.new(at.outputs[0], bs.inputs['Base Color'])
            mats['x'] = t
        o.data.materials.append(mats['x'])
        if m.hard:
            o.data.polygons.foreach_set('use_smooth', [False] * len(o.data.polygons))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.data.lens = lens
    cam.location = look[0]
    cam.rotation_euler = (Vector(look[1]) - Vector(look[0])).to_track_quat('-Z', 'Y').to_euler()
    light = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    light.data.energy = 4.2
    light.data.angle = 0.03
    light.rotation_euler = sun
    scene.collection.objects.link(light)
    scene.world = bpy.data.worlds.new('w')
    scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = (0.42, 0.5, 0.62, 1)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value = 0.55
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.view_settings.view_transform = 'Standard'
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
