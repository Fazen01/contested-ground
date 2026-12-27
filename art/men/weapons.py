"""Hand weapons.  python art/men/weapons.py [picture]   ->  public/models/weapons.bin
The barrel points along +y, up is +z, and the right hand holds the weapon at the origin. Sizes from the usual published lengths."""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403
from pack import Pack, skin_over, thin  # noqa: E402

STEEL, WOOD, LEATHER, HELMET, PACK, WEB = 9, 10, 11, 8, 12, 7
DARK = (0.75, 0.78, 0.82)
fresh()


def bar(y0, y1, r0, r1=None, z=0.0, x=0.0, mat=STEEL, sides=10):
    return lathe([(r0, y0), (r1 or r0, y1)], sides, mat).turn('x', -90).move((x, 0, z)) if False else tube([(x, y0, z), (x, y1, z)], [r0, r1 or r0], sides, mat, up=(0, 0, 1))


def side(points, thick, mat=WOOD, bevel=0.006, x=0.0):
    """Shape seen from the side: list of (y, z)."""
    m = plate(points, thick, mat, 'x', bevel)
    return m.move((x, 0, 0))


def rifle(length, butt, stock_end, barrel, muzzle, left, mag=None, bolt=False, hand_guard=True, scope=False, grip_drop=0.0, wood=(1, 1, 1), sling=True):
    """length: whole weapon. butt: metres behind the hand. stock_end: where the wood stops."""
    y1 = length - butt
    s = [side([(-butt, -0.092), (-butt + 0.02, -0.103), (-butt + 0.12, -0.093), (-0.10, -0.052), (-0.04, -0.034 - grip_drop), (0.02, -0.030), (0.10, -0.034), (stock_end * 0.6, -0.022), (stock_end, -0.014),
               (stock_end, 0.012), (0.18, 0.016), (0.06, 0.014), (0.02, 0.006), (-0.04, -0.002), (-0.10, -0.004), (-butt + 0.02, 0.008), (-butt, 0.006)], 0.044).tint(*wood),
         box((0.046, 0.012, 0.115), STEEL, 0.003).move((0, -butt - 0.004, -0.044)),
         box((0.036, 0.20, 0.034), STEEL, 0.006).move((0, 0.125, 0.018)),
         bar(0.2, y1, barrel, muzzle, 0.018),
         box((0.004, 0.012, 0.022), STEEL).move((0, y1 - 0.03, 0.04)),
         box((0.022, 0.018, 0.02), STEEL, 0.003).move((0, 0.05, 0.043)),
         tube([(0, 0.0, -0.034), (0, 0.022, -0.066), (0, 0.07, -0.066), (0, 0.092, -0.036)], 0.004, 5, STEEL)]
    if hand_guard:
        s.append(bar(0.23, stock_end + 0.02, 0.019, 0.016, 0.018, mat=WOOD).tint(*wood))
    if bolt:
        s += [tube([(0.01, 0.045, 0.02), (0.05, 0.04, 0.008), (0.062, 0.038, -0.018)], 0.006, 6, STEEL).tint(1.5, 1.5, 1.5), lathe([(0.0, -0.01), (0.01, -0.006), (0.01, 0.006), (0, 0.01)], 8, STEEL).move((0.062, 0.038, -0.022)).tint(1.5, 1.5, 1.5)]
    if mag:
        s.append(box((0.026, mag[0], mag[1]), STEEL, 0.004).move((0, 0.12, -0.03 - mag[1] / 2)))
    if scope:
        s += [bar(-0.06, 0.24, 0.013, z=0.078), bar(0.2, 0.26, 0.013, 0.019, 0.078), bar(-0.10, -0.05, 0.018, 0.013, 0.078)] + [box((0.012, 0.014, 0.05), STEEL).move((0, y, 0.05)) for y in (0.02, 0.15)]
    if sling:
        s.append(tube([(0.012, -butt + 0.10, -0.098), (0.03, -0.05, -0.115), (0.02, stock_end * 0.5, -0.082), (0.004, stock_end * 0.85, -0.024)], 0.011, 5, LEATHER if wood[0] < 1 else WEB, flat=0.18, up=(1, 0, 0)))
    return join(s), dict(left=[0, left, -0.028], butt=[0, -butt, -0.045], muzzle=[0, y1, 0.018])


def bipod(y, z, spread, length, back=0.0, r=0.008):
    return [tube([(0, y, z), (s * spread, y + back, z - length)], r, 6, STEEL) for s in (-1, 1)] + [box((0.03, 0.05, 0.012), STEEL).move((s * spread, y + back, z - length)) for s in (-1, 1)]


W = {}
G = (0.92, 0.80, 0.72)
W['m1'] = rifle(1.10, 0.355, 0.45, 0.0085, 0.0085, 0.36)
W['m1Carbine'] = rifle(0.905, 0.325, 0.30, 0.0075, 0.0075, 0.29, mag=(0.032, 0.075))
W['m1903a4'] = rifle(1.10, 0.35, 0.55, 0.008, 0.007, 0.36, bolt=True, scope=True)
W['kar98k'] = rifle(1.11, 0.355, 0.56, 0.0085, 0.0075, 0.36, bolt=True, wood=G)
W['k98sniper'] = rifle(1.11, 0.355, 0.56, 0.0085, 0.0075, 0.36, bolt=True, wood=G, scope=True)
W['g43'] = rifle(1.13, 0.36, 0.48, 0.0085, 0.0075, 0.36, mag=(0.05, 0.075), wood=G)

# Thompson M1A1.
W['thompson'] = join([
    side([(-0.31, -0.115), (-0.30, -0.13), (-0.09, -0.065), (-0.035, -0.028), (-0.035, 0.0), (-0.09, -0.012), (-0.31, -0.028)], 0.04), box((0.042, 0.29, 0.052), STEEL, 0.006).move((0, 0.10, 0.016)),
    side([(-0.022, -0.012), (0.012, -0.012), (0.0, -0.105), (-0.036, -0.10)], 0.032), bar(0.24, 0.50, 0.0115, 0.0105, 0.022), box((0.036, 0.17, 0.034), WOOD, 0.01).move((0, 0.335, -0.006)),
    box((0.022, 0.032, 0.225), STEEL, 0.004).move((0, 0.135, -0.12)), box((0.004, 0.01, 0.02), STEEL).move((0, 0.48, 0.042)), tube([(0, 0.012, -0.02), (0, 0.03, -0.045), (0, 0.07, -0.045), (0, 0.085, -0.012)], 0.004, 5, STEEL),
]), dict(left=[0, 0.33, -0.022], butt=[0, -0.31, -0.07], muzzle=[0, 0.5, 0.022])
# BAR with folded bipod.
W['bar'] = join([
    side([(-0.37, -0.10), (-0.36, -0.115), (-0.12, -0.075), (-0.04, -0.035), (-0.04, 0.0), (-0.12, -0.008), (-0.37, 0.005)], 0.045), box((0.04, 0.30, 0.075), STEEL, 0.006).move((0, 0.125, 0.004)),
    side([(-0.03, -0.02), (0.008, -0.02), (-0.004, -0.10), (-0.04, -0.095)], 0.034), box((0.05, 0.24, 0.05), WOOD, 0.012).move((0, 0.39, 0.0)), bar(0.27, 0.80, 0.0105, 0.0095, 0.025), bar(0.72, 0.84, 0.014, 0.014, 0.025),
    bar(0.3, 0.7, 0.007, z=-0.012), box((0.024, 0.065, 0.15), STEEL, 0.004).move((0, 0.16, -0.10)), box((0.004, 0.012, 0.03), STEEL).move((0, 0.72, 0.05)),
] + [tube([(s * 0.012, 0.73, 0.01), (s * 0.02, 0.50, -0.045)], 0.007, 5, STEEL) for s in (-1, 1)]), dict(left=[0, 0.36, -0.034], butt=[0, -0.37, -0.045], muzzle=[0, 0.84, 0.025])
W['fg42'] = join([
    side([(-0.33, -0.09), (-0.32, -0.10), (-0.1, -0.05), (-0.04, -0.02), (-0.04, 0.01), (-0.33, 0.005)], 0.04).tint(*G), box((0.036, 0.28, 0.055), STEEL, 0.006).move((0, 0.1, 0.01)), side([(-0.02, -0.02), (0.012, -0.02), (-0.02, -0.11), (-0.05, -0.10)], 0.03, STEEL),
    box((0.042, 0.18, 0.04), WOOD, 0.01).move((0, 0.31, 0.01)).tint(*G), bar(0.24, 0.64, 0.009, 0.013, 0.018), box((0.15, 0.028, 0.055), STEEL, 0.004).move((-0.1, 0.10, 0.01)),
] + bipod(0.40, 0.0, 0.02, 0.03, -0.22)), dict(left=[0, 0.30, -0.018], butt=[0, -0.33, -0.045], muzzle=[0, 0.64, 0.018])
# MP 40, stock unfolded.
W['mp40'] = join([
    bar(-0.05, 0.22, 0.019, z=0.022), bar(0.22, 0.42, 0.011, 0.010, 0.022), box((0.034, 0.24, 0.03), LEATHER, 0.008).move((0, 0.09, -0.006)), side([(-0.028, -0.01), (0.008, -0.01), (-0.018, -0.105), (-0.05, -0.095)], 0.03, LEATHER),
    box((0.022, 0.036, 0.24), STEEL, 0.004).move((0, 0.155, -0.125)), box((0.036, 0.05, 0.05), STEEL, 0.004).move((0, 0.155, -0.015)), box((0.004, 0.012, 0.024), STEEL).move((0, 0.40, 0.045)),
    tube([(0.017, -0.05, 0.0), (0.017, -0.28, -0.045)], 0.006, 6, STEEL), tube([(-0.017, -0.05, 0.0), (-0.017, -0.28, -0.045)], 0.006, 6, STEEL), box((0.05, 0.016, 0.10), STEEL, 0.004).move((0, -0.285, -0.06)),
]), dict(left=[0, 0.155, -0.085], butt=[0, -0.29, -0.055], muzzle=[0, 0.42, 0.022])


def mg42(on_tripod):
    holes = [box((0.006, 0.05, 0.016), LEATHER).move((s * 0.0255, 0.30 + k * 0.075, 0.024)).tint(0.4, 0.4, 0.4) for s in (-1, 1) for k in range(6)]
    p = [side([(-0.38, -0.07), (-0.37, -0.085), (-0.15, -0.05), (-0.10, -0.02), (-0.10, 0.035), (-0.15, 0.03), (-0.38, 0.045)], 0.045, WOOD).tint(0.45, 0.36, 0.32), box((0.055, 0.34, 0.075), STEEL, 0.008).move((0, 0.06, 0.02)),
         side([(-0.02, -0.018), (0.014, -0.018), (-0.01, -0.105), (-0.042, -0.095)], 0.03, LEATHER), box((0.05, 0.56, 0.062), STEEL, 0.014).move((0, 0.49, 0.022)), bar(0.76, 0.84, 0.017, 0.022, 0.022),
         box((0.004, 0.012, 0.03), STEEL).move((0, 0.70, 0.066)), box((0.02, 0.02, 0.02), STEEL).move((0, 0.18, 0.066))] + holes
    if on_tripod:
        top = (0, 0.12, -0.02)
        p += [box((0.07, 0.42, 0.05), HELMET, 0.008).move((0, 0.10, -0.055)).tint(0.8, 0.85, 0.8)]
        p += [tube([(0, 0.24, -0.08), (0, 0.72, -0.37)], 0.017, 6, HELMET), tube([(0, 0.02, -0.08), (0.34, -0.34, -0.37)], 0.017, 6, HELMET), tube([(0, 0.02, -0.08), (-0.34, -0.34, -0.37)], 0.017, 6, HELMET), tube([(0.2, -0.18, -0.24), (-0.2, -0.18, -0.24)], 0.010, 5, HELMET)]
        p += [box((0.10, 0.22, 0.17), HELMET, 0.01).move((-0.24, 0.12, -0.28)).tint(0.9, 0.95, 0.85), tube([(-0.03, 0.12, 0.0), (-0.10, 0.12, -0.02), (-0.17, 0.12, -0.10), (-0.20, 0.12, -0.2)], 0.026, 6, STEEL, flat=0.25, up=(0, 1, 0)).tint(2.0, 1.5, 0.8)]
    else:
        p += bipod(0.70, -0.004, 0.12, 0.26, 0.04) + [lathe([(0.048, -0.03), (0.055, -0.026), (0.055, 0.026), (0.048, 0.03)], 14, HELMET, 'y').move((-0.085, 0.12, -0.012))]
    return join(p), dict(left=[-0.02 if not on_tripod else 0.0, -0.16, -0.045], butt=[0, -0.38, -0.02], muzzle=[0, 0.84, 0.022], ground=0.37 if on_tripod else 0.264, rest=[0, 0.70, 0])


W['mg42'] = mg42(False)
W['mg42heavy'] = mg42(True)


def browning(water):
    s = [box((0.06, 0.30, 0.12), STEEL, 0.006).move((0, 0.18, 0.01)), side([(-0.045, 0.01), (0.03, 0.01), (0.03, -0.02), (0.0, -0.035), (-0.012, -0.11), (-0.045, -0.105)], 0.03, LEATHER)]
    if water:
        s += [bar(0.33, 0.93, 0.043, z=0.02), bar(0.93, 0.98, 0.028, 0.02, 0.02), bar(0.98, 1.02, 0.011, z=0.02)]
    else:
        s += [bar(0.33, 0.78, 0.024, z=0.02), bar(0.78, 0.86, 0.012, z=0.02)] + [box((0.006, 0.02, 0.02), LEATHER).move((q * 0.0235, 0.38 + k * 0.05, 0.02)).tint(0.4, 0.4, 0.4) for q in (-1, 1) for k in range(8)]
    h = 0.33 if water else 0.24
    s += [lathe([(0.03, -0.12), (0.022, -0.05)], 10, HELMET).move((0, 0.22, 0))]
    for a, l in ((0, 0.62), (145, 0.55), (-145, 0.55)):
        e = rot('z', a) @ np.array([0, l, 0])
        s.append(tube([(0, 0.22, -0.10), (e[0], 0.22 + e[1], -h)], 0.017, 6, HELMET))
    s += [box((0.11, 0.26, 0.17), HELMET, 0.008).move((-0.23, 0.18, -h + 0.09)), tube([(-0.03, 0.18, 0.03), (-0.10, 0.18, 0.03), (-0.17, 0.18, -0.03), (-0.21, 0.18, -h + 0.16)], 0.027, 6, WEB, flat=0.25, up=(0, 1, 0)).tint(1.2, 1.15, 0.9)]
    m = 1.02 if water else 0.86
    return join(s), dict(left=[-0.06, 0.02, -0.05], butt=[0, -0.05, 0], muzzle=[0, m, 0.02], ground=h)


W['m1919a4'] = browning(False)
W['m1917a1'] = browning(True)


def pistol(long):
    return join([box((0.026, long, 0.032), STEEL, 0.004).move((0, long / 2 - 0.045, 0.03)), side([(-0.045, 0.018), (0.0, 0.018), (-0.012, -0.085), (-0.055, -0.08)], 0.028, LEATHER), tube([(0, 0.0, 0.01), (0, 0.02, -0.02), (0, 0.045, -0.015), (0, 0.05, 0.012)], 0.003, 5, STEEL)]), \
        dict(left=[0, -0.02, -0.06], butt=[0, -0.05, 0], muzzle=[0, long - 0.045, 0.034], pistol=True)


W['colt45'] = pistol(0.215)
W['p38'] = pistol(0.21)
W['bazooka'] = join([bar(-0.62, 0.92, 0.034, z=0.075, mat=HELMET, sides=14), bar(0.90, 0.95, 0.036, 0.055, 0.075, mat=HELMET, sides=14), bar(-0.66, -0.60, 0.05, 0.034, 0.075, mat=HELMET, sides=14), side([(-0.03, 0.04), (0.012, 0.04), (0.0, -0.075), (-0.04, -0.07)], 0.03, WOOD),
                    side([(-0.30, 0.045), (-0.18, 0.045), (-0.18, 0.01), (-0.24, -0.065), (-0.31, -0.06)], 0.03, WOOD), side([(0.17, 0.045), (0.215, 0.045), (0.205, -0.055), (0.17, -0.055)], 0.03, WOOD), box((0.05, 0.02, 0.06), STEEL).move((-0.045, 0.30, 0.09))]), \
    dict(left=[0, 0.19, -0.01], butt=[0, -0.25, 0.04], muzzle=[0, 0.95, 0.075], back=[0, -0.66, 0.075], shoulder=0.075)
shield = plate([(-0.17, -0.11), (0.17, -0.11), (0.17, 0.27), (0.10, 0.30), (-0.17, 0.30)], 0.004, HELMET, 'z').turn('x', 90).move((0.0, 0.22, 0.06))
W['panzerschreck'] = join([bar(-0.80, 0.84, 0.046, z=0.085, mat=HELMET, sides=14), side([(-0.03, 0.04), (0.012, 0.04), (0.0, -0.075), (-0.04, -0.07)], 0.03, STEEL), side([(-0.32, 0.04), (-0.24, 0.04), (-0.24, -0.02), (-0.30, -0.06)], 0.05, LEATHER), side([(0.17, 0.04), (0.20, 0.04), (0.19, -0.06), (0.16, -0.06)], 0.026, STEEL),
                          shield, tube([(-0.05, -0.80, 0.085), (0, -0.86, 0.085), (0.05, -0.80, 0.085)], 0.005, 5, HELMET)]), dict(left=[0, 0.18, -0.01], butt=[0, -0.28, 0.02], muzzle=[0, 0.84, 0.085], back=[0, -0.82, 0.085], shoulder=0.085)
W['panzerfaust'] = join([bar(-0.42, 0.40, 0.022, z=0.05, mat=PACK, sides=10), lathe([(0.022, 0.38), (0.04, 0.43), (0.072, 0.50), (0.075, 0.56), (0.05, 0.63), (0.02, 0.655), (0.0, 0.66)], 14, PACK, 'y', close=False).move((0, 0, 0.05)), box((0.012, 0.10, 0.03), STEEL).move((0, 0.13, 0.085))]), \
    dict(left=[0, 0.22, 0.02], butt=[0, -0.3, 0.03], muzzle=[0, 0.66, 0.05], back=[0, -0.42, 0.05], shoulder=0.05)
# lathe with axis y points backwards, so turn the war head round.
W['stielhandgranate'] = join([tube([(0, 0, -0.10), (0, 0, 0.13)], [0.014, 0.012], 8, WOOD), lathe([(0.03, 0.12), (0.033, 0.125), (0.033, 0.20), (0.028, 0.207)], 12, HELMET)]), dict(left=[0, 0, 0], butt=[0, 0, -0.1], muzzle=[0, 0, 0.2], thrown=True)
W['nebelhandgranate'] = W['stielhandgranate'][0].copy(), dict(W['stielhandgranate'][1])
W['mk2'] = join([lathe([(0.012, -0.045), (0.024, -0.035), (0.029, -0.01), (0.029, 0.015), (0.022, 0.035), (0.012, 0.042), (0.011, 0.056)], 10, HELMET), box((0.012, 0.006, 0.07), STEEL).move((0.02, 0, 0.022)).turn('y', -10)]), dict(left=[0, 0, 0], butt=[0, 0, 0], muzzle=[0, 0, 0.05], thrown=True)
W['m8smoke'] = join([lathe([(0.028, -0.06), (0.031, -0.055), (0.031, 0.055), (0.026, 0.06)], 12, PACK), lathe([(0.008, 0.06), (0.008, 0.08)], 8, STEEL)]), dict(left=[0, 0, 0], butt=[0, 0, 0], muzzle=[0, 0, 0.05], thrown=True)
W['m15wp'] = W['m8smoke'][0].copy(), dict(W['m8smoke'][1])
W['satchel'] = join([box((0.30, 0.10, 0.24), PACK, 0.02).move((0, 0, -0.17)), tube([(-0.12, 0, -0.06), (-0.06, 0, 0.0), (0.06, 0, 0.0), (0.12, 0, -0.06)], 0.012, 6, WEB, flat=0.3)]), dict(left=[0, 0, 0], butt=[0, 0, 0], muzzle=[0, 0, 0], thrown=True)
W['geballte'] = join([box((0.17, 0.08, 0.19), HELMET, 0.008).move((0, 0, -0.12)), tube([(-0.06, 0, -0.03), (-0.05, 0, 0.0), (0.05, 0, 0.0), (0.06, 0, -0.03)], 0.007, 6, STEEL)]), dict(left=[0, 0, 0], butt=[0, 0, 0], muzzle=[0, 0, 0], thrown=True)
# Things men carry.
W['ammoBox'] = join([box((0.09, 0.27, 0.18), HELMET, 0.006).move((0, 0, -0.11)), tube([(0, -0.06, -0.02), (0, -0.05, 0.0), (0, 0.05, 0.0), (0, 0.06, -0.02)], 0.006, 6, STEEL)]), dict(left=[0, 0, 0], butt=[0, 0, 0], muzzle=[0, 0, 0], thrown=True)


def mortar(calibre, tube_len, legs, plate_size, german):
    lean = math.radians(62)
    d = np.array([0, math.cos(lean), math.sin(lean)])
    s = [tube([d * 0.02, d * tube_len], [calibre * 0.62, calibre * 0.60], 14, HELMET), lathe([(calibre * 0.52, 0), (calibre * 0.52, 0.004)], 14, LEATHER).turn('x', -28).move(d * (tube_len + 0.001)).tint(0.3, 0.3, 0.3), tube([d * -0.03, d * 0.05], calibre * 0.75, 10, HELMET)]
    top = d * tube_len * 0.68
    s += [tube([top, (q * legs, top[1] + 0.30, 0.0)], 0.014, 6, HELMET) for q in (-1, 1)] + [tube([(-legs * 0.55, top[1] + 0.16, top[2] * 0.45), (legs * 0.55, top[1] + 0.16, top[2] * 0.45)], 0.010, 5, HELMET), box((0.10, 0.05, 0.06), HELMET, 0.008).move(top + [0, 0.03, 0])]
    s += [(lathe([(plate_size / 2, -0.03), (plate_size / 2, 0.0), (plate_size / 4, 0.02)], 18, HELMET) if german else box((plate_size, plate_size * 0.72, 0.035), HELMET, 0.01).move((0, 0, -0.015)))]
    s += [box((0.05, 0.03, 0.09), STEEL, 0.004).move(top + [-0.09, 0, 0.05])]
    return join(s), dict(left=[0, 0, 0], butt=[0, 0, 0], muzzle=(d * tube_len).round(3).tolist(), ground=0.0, mortar=True)


W['m2mortar'] = mortar(0.068, 0.73, 0.22, 0.40, False)
W['m1mortar'] = mortar(0.088, 1.26, 0.32, 0.62, False)
W['grw34'] = mortar(0.088, 1.14, 0.34, 0.50, True)

if len(sys.argv) > 1 and sys.argv[1] == 'picture':
    show, y = [], 0
    for i, (k, (m, info)) in enumerate(W.items()):
        c = m.copy()
        c.v = c.v[:, [1, 0, 2]] * [1, -1, 1]
        c.move(((i % 3) * 2.0 - 2.0, 0, 2.2 - (i // 3) * 0.46))
        show.append(c)
    picture(show, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shots/weapons.png'), {STEEL: (.27, .28, .30), WOOD: (.45, .29, .17), LEATHER: (.2, .15, .12), HELMET: (.33, .35, .27), PACK: (.48, .44, .30), WEB: (.52, .50, .35)},
            ((0.2, -9.5, 0.9), (0.25, 0, 0.45)), (1300, 900), 60, 10, sun=(0.7, -0.35, 0.3))
    sys.exit()

out = Pack()
for name, (m, info) in W.items():
    m.ao = open_sky(m, 24, 0.12)
    n = sum(len(q) - 2 for q in m.f)
    out.add(name, 0, thin(m, 1), sharp=40, hold=info)
    out.add(name, 1, thin(m, min(1, 190 / n)), sharp=50)
    out.add(name, 2, thin(m, min(1, 46 / n)), sharp=60)
out.write(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/models/weapons.bin'))
