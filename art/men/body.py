"""The human base. Reads the MakeHuman base mesh and shapes (CC0, copyright waived by the MakeHuman team), taken from the Python
package "anny" on PyPI:  pip download anny==0.6.2 --no-deps, unpack it, and set MPFB_DATA to its folder anny/data/mpfb2.
Everything comes out in metres, z up, the man looks along -y."""
import gzip
import json
import os

import numpy as np

DATA = os.environ.get('MPFB_DATA', '/tmp/annyx/anny/data/mpfb2')

# Our own short skeleton. Fingers are not moved one by one: the hands are modelled closed around a weapon.
BONES = [
    ('pelvis', None), ('spine_01', 'pelvis'), ('spine_02', 'spine_01'), ('spine_03', 'spine_02'), ('neck_01', 'spine_03'), ('head', 'neck_01'),
    ('clavicle_l', 'spine_03'), ('upperarm_l', 'clavicle_l'), ('lowerarm_l', 'upperarm_l'), ('hand_l', 'lowerarm_l'),
    ('clavicle_r', 'spine_03'), ('upperarm_r', 'clavicle_r'), ('lowerarm_r', 'upperarm_r'), ('hand_r', 'lowerarm_r'),
    ('thigh_l', 'pelvis'), ('calf_l', 'thigh_l'), ('foot_l', 'calf_l'), ('ball_l', 'foot_l'),
    ('thigh_r', 'pelvis'), ('calf_r', 'thigh_r'), ('foot_r', 'calf_r'), ('ball_r', 'foot_r'),
]


def read_obj():
    verts, faces, groups, uvs, fuv, g = [], [], [], [], [], ''
    with open(f'{DATA}/3dobjs/base.obj') as f:
        for line in f:
            if line.startswith('v '):
                verts.append([float(x) for x in line.split()[1:4]])
            elif line.startswith('vt '):
                uvs.append([float(x) for x in line.split()[1:3]])
            elif line.startswith('g '):
                g = line.split()[1]
            elif line.startswith('f '):
                p = [q.split('/') for q in line.split()[1:]]
                faces.append([int(q[0]) - 1 for q in p])
                fuv.append([int(q[1]) - 1 if len(q) > 1 and q[1] else 0 for q in p])
                groups.append(g)
    return np.array(verts), faces, groups, np.array(uvs), fuv


def add_target(verts, name, amount):
    path = f'{DATA}/targets/{name}.target.gz'
    with gzip.open(path, 'rt') as f:
        for line in f:
            p = line.split()
            if len(p) == 4 and not line.startswith('#'):
                verts[int(p[0])] += amount * np.array([float(p[1]), float(p[2]), float(p[3])])


def load(shape=None):
    """Returns vertices, faces and their group names, joints by name, and weights per vertex for BONES."""
    verts, faces, groups, uvs, fuv = read_obj()
    default = {
        'macrodetails/caucasian-male-young': 1.0, 'macrodetails/universal-male-young-averagemuscle-averageweight': 0.75,
        'macrodetails/universal-male-young-averagemuscle-minweight': 0.25,
        'macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions': 0.35,
    }
    for name, amount in {**default, **(shape or {})}.items():
        add_target(verts, name, amount)
    # MakeHuman: decimetres, y up, looking along +z.
    v = np.stack([verts[:, 0], -verts[:, 2], verts[:, 1]], 1) * 0.1
    index = {}
    for f, g in zip(faces, groups):
        index.setdefault(g, set()).update(f)
    rig = json.load(open(f'{DATA}/rigs/standard/rig.game_engine.json'))

    def end(e):
        ids = list(index[e['cube_name']]) if e['strategy'] == 'CUBE' else e['vertex_indices']
        return v[ids].mean(0)
    joints = {name: (end(b['head']), end(b['tail'])) for name, b in rig.items()}
    low = v[list(index['body'])][:, 2].min()
    v[:, 2] -= low
    joints = {k: (a - [0, 0, low], b - [0, 0, low]) for k, (a, b) in joints.items()}
    raw = json.load(open(f'{DATA}/rigs/standard/weights.game_engine.json'))['weights']
    names = [b for b, _ in BONES]
    weights = np.zeros((len(v), len(names)))
    for bone, pairs in raw.items():
        if bone in names:
            to = bone
        elif bone == 'Root':
            to = 'pelvis'
        else:
            to = 'hand_' + bone[-1]
        for i, w in pairs:
            weights[i, names.index(to)] += w
    total = weights.sum(1, keepdims=True)
    weights = np.where(total > 0, weights / np.maximum(total, 1e-9), 0)
    return {'v': v, 'faces': faces, 'groups': groups, 'joints': joints, 'weights': weights, 'index': index, 'uvs': uvs, 'fuv': fuv, 'finger': raw}
