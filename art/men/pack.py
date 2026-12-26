"""Writes models in the small format that src/render/men/model.ts reads: a JSON header, then plain number arrays."""
import json
import os

import numpy as np
from kit import Mesh, join, modify, nearest, normals, open_sky, take_from

SCALE = 3.0  # metres that the largest whole number stands for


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


class Pack:
    def __init__(self):
        self.header = {'scale': SCALE, 'models': {}}
        self.blob = b''

    def array(self, a):
        while len(self.blob) % 4:
            self.blob += b'\0'
        at = len(self.blob)
        self.blob += a.tobytes()
        return at

    def add(self, name, level, m, part=None, **extra):
        """part: number of the optional part for every vertex."""
        tri = triangles(m)
        n = normals(m)
        order = np.argsort(-m.v[tri].mean(1)[:, 2])  # upper triangles first, they hide the rest
        tri = tri[order]
        part = np.zeros(len(m.v), int) if part is None else part
        pos = np.concatenate([np.clip(m.v / SCALE, -1, 1) * 32767, part[:, None]], 1).round().astype('<i2')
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
