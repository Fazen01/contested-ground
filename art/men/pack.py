"""Writes models in the small format that src/render/men/model.ts reads: a JSON header, then plain number arrays."""
import json
import os

import numpy as np
from kit import Mesh, join, modify, nearest, normals, open_sky, take_from

SCALE = 3.0  # metres that the largest whole number stands for. Vehicles need more: Pack(7)


def triangles(m):
    t = []
    for q in m.f:
        for i in range(1, len(q) - 1):
            t.append((q[0], q[i], q[i + 1]))
    return np.array(t, np.uint32)


def thin(m, ratio):
    """Fewer triangles, same looks: material, paint and weights come from the closest original point."""
    t = Mesh(m.v, [tuple(x) for x in triangles(m)])
    r = modify(t, 'DECIMATE', ratio=max(min(ratio, 1), 0.002)) if ratio < 1 else t
    _, i = nearest(m.v, r.v)
    r.mat, r.paint = m.mat[i], m.paint[i]
    r.ao = m.ao[i] if hasattr(m, 'ao') else np.ones(len(r.v))
    if m.w is not None:
        take_from(r, m, 3)
    return r


def skin_over(m, voxel, triangles_wanted, swell=0.0, shape=None):
    """One closed skin around many parts. Good for small pictures: nothing hidden inside, nothing flickers."""
    shape = shape or m
    r = modify(Mesh(shape.v, shape.f), 'REMESH', mode='VOXEL', voxel_size=voxel)
    if swell:
        r.v = r.v + normals(r) * swell
    n = len(triangles(r))
    r = modify(r, 'DECIMATE', ratio=min(1, triangles_wanted / n))
    _, i = nearest(m.v, r.v)
    r.mat, r.paint = m.mat[i], m.paint[i]
    d, k = nearest(m.v, r.v, 12)
    r.ao = m.ao[k].mean(1)
    if m.w is not None:
        take_from(r, m, 6)
    return r


def crease(m, degrees):
    """Splits points where faces meet at a sharp angle, so that plates look flat and edges catch the light. Returns mesh and normals."""
    tri = triangles(m)
    p = m.v[tri]
    fn = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    area = np.linalg.norm(fn, axis=1)
    keep = area > 1e-12
    tri, fn, area = tri[keep], fn[keep], area[keep]
    un = fn / area[:, None]
    around = [[] for _ in range(len(m.v))]
    for f, t in enumerate(tri):
        for i in t:
            around[i].append(f)
    limit = np.cos(np.radians(degrees))
    made, src, nor, out = {}, [], [], np.empty_like(tri)
    for f, t in enumerate(tri):
        for c, i in enumerate(t):
            fs = np.array(around[i])
            n = fn[fs[un[fs] @ un[f] > limit]].sum(0)
            n /= np.linalg.norm(n) + 1e-12
            key = (int(i), *np.round(n * 24).astype(int))
            if key not in made:
                made[key] = len(src)
                src.append(i)
                nor.append(n)
            out[f, c] = made[key]
    src = np.array(src)
    r = Mesh(m.v[src], [tuple(x) for x in out], m.mat[src], None if m.w is None else m.w[src], m.paint[src])
    r.ao = m.ao[src] if hasattr(m, 'ao') else np.ones(len(src))
    return r, np.array(nor), src


class Pack:
    def __init__(self, scale=SCALE):
        self.scale = scale
        self.header = {'scale': scale, 'models': {}}
        self.blob = b''

    def array(self, a):
        while len(self.blob) % 4:
            self.blob += b'\0'
        at = len(self.blob)
        self.blob += a.tobytes()
        return at

    def add(self, name, level, m, part=None, sharp=0, **extra):
        """part: number of the optional part for every vertex."""
        n = None
        if sharp:
            m, n, src = crease(m, sharp)
            part = None if part is None else part[src]
        tri = triangles(m)
        n = normals(m) if n is None else n
        order = np.argsort(-m.v[tri].mean(1)[:, 2])  # upper triangles first, they hide the rest
        tri = tri[order]
        part = np.zeros(len(m.v), int) if part is None else part
        # Never cut quietly: the long guns lost their muzzles here once.
        assert np.abs(m.v).max() <= self.scale, f'{name} reaches {np.abs(m.v).max():.2f} m, the file only {self.scale} m'
        pos = np.concatenate([m.v / self.scale * 32767, part[:, None]], 1).round().astype('<i2')
        nor = np.concatenate([n * 127, m.mat[:, None]], 1).round().astype('i1')
        ao = getattr(m, 'ao', np.ones(len(m.v)))
        paint = np.concatenate([np.sqrt(np.clip(m.paint, 0, 4) / 4) * 255, np.clip(ao, 0, 1)[:, None] * 255], 1).round().astype('u1')
        e = {'points': len(m.v), 'triangles': len(tri), 'pos': self.array(pos), 'nor': self.array(nor), 'paint': self.array(paint)}
        if m.w is not None:
            best = np.argsort(-m.w, 1)[:, :4]
            w = np.take_along_axis(m.w, best, 1)
            w = w / np.maximum(w.sum(1, keepdims=True), 1e-9) * 255
            w = np.floor(w)
            w[:, 0] += 255 - w.sum(1)
            e['bone'] = self.array(best.astype('u1'))
            e['weight'] = self.array(w.astype('u1'))
        e['index'] = self.array(tri.astype('<u2') if len(m.v) < 65536 else tri.astype('<u4'))
        e['wide'] = len(m.v) >= 65536
        e.update(extra)
        self.header['models'].setdefault(name, {'levels': []})['levels'].append(e)
        print(f'{name} level {level}: {len(m.v)} points, {len(tri)} triangles')

    def write(self, path):
        head = json.dumps(self.header, separators=(',', ':')).encode()
        head += b' ' * (-len(head) % 4)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'wb') as f:
            f.write(len(head).to_bytes(4, 'little') + head + self.blob)
        print(path, (len(head) + len(self.blob)) // 1024, 'KB')
