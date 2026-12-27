"""Twelve faces for the army screen.  python art/men/faces.py  ->  public/models/faces.bin
Needs only numpy and the CC0 base described in body.py. The soldiers all have the head of the base. Here is by how much each point of that head moves to
make a farm boy, an old corporal or a boxer of it. The game lets every man mix two of them (src/render/men/faces.ts).

File: length of the header (4 bytes), header (JSON), places of the head points (3 x int16), then for every face the shifts (3 x int16) and how the normals
turn (3 x int8)."""
import json
import os
import struct
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import body  # noqa: E402


def both(**amounts):
    """The same on the left and on the right side."""
    return {f'{part}/{side}-{name.replace("_", "-")}': v for key, v in amounts.items() for part, name in [key.split('__')] for side in 'lr'}


# The base looks startled. Everybody gets heavier lids, a little weight below the eyes and a mouth at rest.
CALM = {**both(eyes__eye_height1_decr=0.35, eyes__eye_height2_decr=0.45, eyes__eye_height3_decr=0.35, eyes__eye_bag_incr=0.25), 'mouth/mouth-angles-down': 0.12}
FACES = {
    'farm boy': {'head/head-round': 0.55, 'head/head-fat-incr': 0.18, 'nose/nose-point-up': 0.55, 'nose/nose-scale-vert-decr': 0.35, 'mouth/mouth-lowerlip-volume-incr': 0.4, 'chin/chin-width-incr': 0.25, **both(cheek__cheek_volume_incr=0.6, ears__ear_wing_incr=0.7)},
    'old corporal': {'head/head-age-incr': 0.85, 'head/head-rectangular': 0.4, 'nose/nose-hump-incr': 0.5, 'nose/nose-scale-vert-incr': 0.4, 'mouth/mouth-laugh-lines-in': 0.8, 'mouth/mouth-upperlip-volume-decr': 0.6, 'eyebrows/eyebrows-trans-down': 0.4,
                     **both(eyes__eye_bag_incr=0.9, cheek__cheek_volume_decr=0.5, cheek__cheek_inner_decr=0.5)},
    'boxer': {'head/head-square': 0.75, 'nose/nose-compression-compress': 0.6, 'nose/nose-width2-incr': 0.9, 'nose/nose-curve-concave': 0.35, 'chin/chin-width-incr': 0.8, 'chin/chin-prominent-incr': 0.4, 'neck/neck-scale-horiz-incr': 0.7, 'eyebrows/eyebrows-trans-down': 0.6,
              **both(cheek__cheek_bones_incr=0.5)},
    'thin clerk': {'head/head-oval': 0.5, 'head/head-scale-horiz-decr': 0.45, 'nose/nose-scale-vert-incr': 0.5, 'nose/nose-width2-decr': 0.7, 'nose/nose-scale-depth-incr': 0.35, 'chin/chin-prominent-decr': 0.4, 'chin/chin-width-decr': 0.4, 'mouth/mouth-scale-horiz-decr': 0.4,
                   **both(cheek__cheek_volume_decr=0.7)},
    'fisherman': {'head/head-diamond': 0.6, 'nose/nose-curve-convex': 0.7, 'nose/nose-point-down': 0.5, 'nose/nose-scale-depth-incr': 0.55, 'chin/chin-cleft-incr': 0.8, 'forehead/forehead-scale-vert-decr': 0.35, 'mouth/mouth-lowerlip-volume-decr': 0.4,
                  **both(cheek__cheek_bones_incr=0.8, eyes__eye_scale_decr=0.35)},
    'miner': {'head/head-triangular': 0.55, 'head/head-fat-incr': 0.12, 'chin/chin-jaw-drop-incr': 0.4, 'chin/chin-width-incr': 0.6, 'nose/nose-volume-incr': 0.7, 'nose/nose-point-width-incr': 0.8, 'mouth/mouth-scale-horiz-incr': 0.55, 'eyebrows/eyebrows-angle-down': 0.4,
              **both(ears__ear_scale_incr=0.5)},
    'student': {'head/head-invertedtriangular': 0.7, 'forehead/forehead-scale-vert-incr': 0.5, 'nose/nose-greek-incr': 0.45, 'nose/nose-width1-decr': 0.5, 'chin/chin-triangle': 0.6, 'mouth/mouth-cupidsbow-incr': 0.5, **both(eyes__eye_scale_incr=0.2, cheek__cheek_bones_incr=0.3)},
    'sergeant': {'head/head-rectangular': 0.7, 'head/head-age-incr': 0.4, 'chin/chin-prognathism-incr': 0.5, 'chin/chin-height-incr': 0.5, 'nose/nose-hump-incr': 0.35, 'nose/nose-width3-incr': 0.4, 'mouth/mouth-angles-down': 0.5, 'mouth/mouth-upperlip-height-decr': 0.4,
                 'eyebrows/eyebrows-trans-forward': 0.6, **both(cheek__cheek_inner_decr=0.6)},
    'baker': {'head/head-round': 0.6, 'head/head-fat-incr': 0.42, 'neck/neck-double-incr': 0.6, 'nose/nose-flaring-incr': 0.6, 'nose/nose-scale-vert-decr': 0.2, 'mouth/mouth-lowerlip-volume-incr': 0.6, 'mouth/mouth-upperlip-volume-incr': 0.5, 'chin/chin-height-decr': 0.3, **both(cheek__cheek_volume_incr=0.8)},
    'shepherd': {'head/head-oval': 0.4, 'head/head-scale-vert-incr': 0.45, 'nose/nose-trans-down': 0.35, 'nose/nose-base-down': 0.5, 'nose/nose-scale-vert-incr': 0.5, 'chin/chin-height-incr': 0.6, 'mouth/mouth-trans-down': 0.3, 'eyebrows/eyebrows-angle-up': 0.5,
                 **both(eyes__eye_corner1_down=0.5, cheek__cheek_trans_down=0.5)},
    'smith': {'head/head-square': 0.4, 'head/head-scale-horiz-incr': 0.4, 'forehead/forehead-nubian-incr': 0.4, 'nose/nose-width1-incr': 0.6, 'nose/nose-point-down': 0.35, 'chin/chin-bones-incr': 0.8, 'chin/chin-cleft-incr': 0.5, 'neck/neck-scale-depth-incr': 0.5, 'eyebrows/eyebrows-trans-down': 0.4,
              **both(eyes__eye_scale_decr=0.25)},
    'hungry': {'head/head-fat-decr': 0.8, 'head/head-invertedtriangular': 0.3, 'head/head-age-incr': 0.3, 'nose/nose-scale-depth-incr': 0.4, 'nose/nose-width2-decr': 0.4, 'mouth/mouth-lowerlip-volume-decr': 0.5, 'chin/chin-width-decr': 0.3,
               **both(cheek__cheek_volume_decr=0.9, cheek__cheek_bones_incr=0.9, eyes__eye_push1_in=0.6, eyes__eye_push2_in=0.5)},
}

base = body.load()
V, faces, index = base['v'], base['faces'], base['index']
raw, _, _, _, _ = body.read_obj()
# Points of skin and eye balls from the collar up. The shoulders stay as they are, or the coat would no longer fit.
use = np.array(sorted(i for g in ('body', 'helper-l-eye', 'helper-r-eye') if g in index for i in index[g] if V[i, 2] > 1.44))
new = {int(i): k for k, i in enumerate(use)}
quads = [f for f, g in zip(faces, base['groups']) if g in ('body', 'helper-l-eye', 'helper-r-eye') and any(i in new for i in f)]


def normals(v):
    n = np.zeros_like(v)
    for f in quads:
        a, b, c = v[f[0]], v[f[1]], v[f[2]]
        d = v[f[3]] if len(f) > 3 else c
        k = np.cross(c - a, d - b) if len(f) > 3 else np.cross(b - a, c - a)
        for i in f:
            n[i] += k
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def axes(v):
    """As the game sees them: x to the right of the man, y up, he looks along -z."""
    return np.stack([-v[:, 0], v[:, 2], v[:, 1]], 1)


plain = normals(V)
# Not below the collar, and not under the helmet, which fits everybody.
fade = (np.clip((V[:, 2] - 1.46) / 0.05, 0, 1) * np.clip((1.725 - V[:, 2]) / 0.05, 0, 1))[:, None]
shifts, turns = [], []
for name, parts in FACES.items():
    d = np.zeros_like(raw)
    for target, amount in {**CALM, **parts}.items():
        amount = amount + (CALM.get(target, 0) if target in parts and target in CALM else 0)
        body.add_target(d, target, amount)
    move = np.stack([d[:, 0], -d[:, 2], d[:, 1]], 1) * 0.1 * fade
    shifts.append(axes(move)[use])
    turns.append(axes(normals(V + move) - plain)[use])
    print(name, 'moves up to', round(float(np.linalg.norm(shifts[-1], axis=1).max() * 1000), 1), 'mm')

SCALE = 0.04
header = json.dumps({'points': len(use), 'faces': list(FACES), 'scale': SCALE}).encode()
header += b' ' * (-(4 + len(header)) % 4)
q = lambda a, s: np.clip(np.round(a / s * 32767), -32767, 32767).astype('<i2').tobytes()
data = struct.pack('<I', len(header)) + header + q(axes(V)[use], 2.0) + b''.join(q(s, SCALE) for s in shifts) + b''.join(np.clip(np.round(t * 63), -127, 127).astype(np.int8).tobytes() for t in turns)
open('public/models/faces.bin', 'wb').write(data)
print(len(use), 'points,', len(data) // 1024, 'kB')
