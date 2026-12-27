import type { VehicleDef } from '../../shared/index.ts';
import { svg } from './dom.ts';

/**
 * Side views of the vehicles, drawn for this game like the plates in a recognition manual. Millimetres, front to the right,
 * the ground is y = 0, so all of them can be shown at the same scale. Hulls are light, tracks and guns dark.
 */
interface Side {
  /** From the rear of the hull to the muzzle, and the height. */
  size: [length: number, height: number];
  hull: string;
  track: string;
  /** Guns and other dark parts. */
  dark: string;
  wheels: [x: number, r: number, y?: number][];
  /** Rollers, sprocket, idler. */
  small?: [x: number, y: number, r: number][];
  line: string;
}
/** A soldier of 1.75 m beside every vehicle, so that its size can be felt. */
const MAN = 'M-95 -1640 Q-100 -1760 0 -1765 Q110 -1760 112 -1650 L130 -1625 L100 -1610 Q105 -1530 50 -1500 L55 -1465 Q190 -1440 200 -1290 L210 -960 Q205 -900 165 -905 L150 -1180 L140 -900 L160 -470 L150 -70 L210 -30 L200 0 L55 0 L50 -420 L10 -780 L-40 -420 L-60 0 L-190 0 L-190 -40 L-150 -70 L-150 -470 L-140 -900 L-165 -1160 L-200 -900 Q-245 -900 -240 -960 L-215 -1290 Q-195 -1440 -60 -1465 L-60 -1510 Q-95 -1540 -95 -1610z';
const wheelRow = (from: number, to: number, n: number, r: number): [number, number][] => Array.from({ length: n }, (_, i) => [from + ((to - from) * i) / (n - 1), r]);
/** A track around idler, ground and sprocket, as an outer and an inner outline, divided by a bar. */
function track(rear: [number, number, number], front: [number, number, number], ground: [number, number], sag = 0): string {
  const loop = (t: number) => {
    const [rx, ry, rr] = rear;
    const [fx, fy, fr] = front;
    const top = (rx + fx) / 2;
    return `M${ground[0]} ${t - 0} L${ground[1]} ${t} L${fx + (fr + 60 - t) * 0.72} ${-fy + (fr + 60 - t) * 0.7} Q${fx + fr + 100 - t} ${-fy + 60} ${fx + (fr + 60 - t) * 0.9} ${-fy - (fr + 60 - t) * 0.45} Q${fx + fr * 0.45} ${-fy - fr - 60 + t} ${fx} ${-fy - fr - 60 + t} Q${top} ${-Math.max(ry + rr, fy + fr) - 60 + t + sag * 2} ${rx} ${-ry - rr - 60 + t} Q${rx - rr - 60 + t} ${-ry - rr - 40 + t} ${rx - rr - 60 + t} ${-ry} Q${rx - rr - 40 + t} ${-ry + rr * 0.7} ${ground[0]} ${t}z`;
  };
  return `${loop(0)}|${loop(75)}`;
}

const sherman = { hull: 'M330 -960 L180 -1000 L190 -1690 L760 -1880 L4200 -1880 L5230 -1200 Q5640 -1080 5700 -820 Q5700 -560 5380 -470 L900 -470 L330 -760z',
  turret: 'M1830 -1880 L1760 -2080 L1700 -2330 Q1740 -2560 2060 -2600 L3280 -2640 Q3700 -2590 3830 -2330 L3860 -2090 L3740 -1880z' };
const vvss: [number, number, number][] = [[1240, -960, 80], [2680, -960, 80], [4120, -960, 80]];
const bogies = [-330, 330].flatMap((d) => [1240, 2680, 4120].map((x): [number, number] => [x + d, 255]));

const SIDES: Record<string, Side> = {
  sherman: {
    size: [5900, 2880], hull: `${sherman.hull}${sherman.turret}M2380 -2620 v-110 h560 v110z`,
    track: track([460, 640, 270], [5060, 700, 300], [850, 4560]),
    dark: 'M3820 -2460 h230 l40 60 v240 l-40 60 h-230zM4090 -2330 L5880 -2310 v80 L4090 -2210zM2200 -2830 h900 v34 h-900zM2540 -2796 h60 v80 h-60z',
    wheels: bogies, small: [...vvss, [460, -640, 250], [5060, -700, 290]],
    line: 'M930 -300 L1050 -700 h380 l120 400 M2370 -300 L2490 -700 h380 l120 400 M3810 -300 L3930 -700 h380 l120 400 M190 -1400 H4870 M4430 -1720 h-300 M1500 -1880 V-1400 M3400 -1880 V-1400 M2800 -2300 a150 150 0 1 0 1 0 M5060 -1290 l160 -20',
  },
  shermanDozer: {
    size: [6500, 2880], hull: `${sherman.hull}${sherman.turret}M2380 -2620 v-110 h560 v110z`,
    track: track([460, 640, 270], [5060, 700, 300], [850, 4560]),
    dark: 'M3820 -2460 h230 l40 60 v240 l-40 60 h-230zM4090 -2330 L5880 -2310 v80 L4090 -2210zM6120 -1130 Q6420 -640 6240 -150 L6420 -130 Q6640 -640 6300 -1170zM2700 -560 L6260 -500 v110 L2700 -430z',
    wheels: bogies, small: [...vvss, [460, -640, 250], [5060, -700, 290]],
    line: 'M930 -300 L1050 -700 h380 l120 400 M2370 -300 L2490 -700 h380 l120 400 M3810 -300 L3930 -700 h380 l120 400 M190 -1400 H4870 M1500 -1880 V-1400 M3400 -1880 V-1400 M2800 -2300 a150 150 0 1 0 1 0 M5400 -1100 L6240 -820',
  },
  stuart: {
    size: [4850, 2580], hull: 'M160 -900 L60 -1560 L980 -1720 L3300 -1720 L4300 -1130 Q4680 -1000 4680 -760 Q4640 -540 4380 -500 L700 -500zM1500 -1720 L1380 -1960 L1420 -2240 L1700 -2340 L2960 -2340 L3220 -2150 L3240 -1880 L3120 -1720zM1960 -2340 v-120 h620 v120z',
    track: track([560, 420, 330], [4060, 760, 280], [560, 3560]),
    dark: 'M3200 -2170 h220 v260 h-220zM3420 -2070 h1130 v66 h-1130z',
    wheels: [[1400, 250], [2010, 250], [2760, 250], [3370, 250], [560, 400]], small: [[4060, -760, 270], [1150, -1000, 80], [2380, -1010, 80], [3300, -1010, 80]],
    line: 'M1400 -290 L1520 -720 h370 l120 430 M2760 -290 L2880 -720 h370 l120 430 M60 -1300 H3960 M2100 -2040 a140 140 0 1 0 1 0',
  },
  m10: {
    size: [6830, 2900], hull: 'M330 -900 L120 -1280 L560 -1960 L3900 -1960 L5300 -1160 Q5700 -1040 5720 -800 Q5700 -560 5380 -470 L900 -470zM1560 -1960 L1180 -2080 L1000 -2480 L1500 -2560 L1720 -2860 L3300 -2860 L3760 -2360 L3640 -1960z',
    track: track([460, 640, 270], [5060, 700, 300], [850, 4560]),
    dark: 'M3640 -2560 h300 l60 60 v250 l-60 60 h-300zM4000 -2440 L6800 -2410 v92 L4000 -2300zM1000 -2480 L1500 -2560 L1560 -2180 L1180 -2080z',
    wheels: bogies, small: [...vvss, [460, -640, 250], [5060, -700, 290]],
    line: 'M930 -300 L1050 -700 h380 l120 400 M2370 -300 L2490 -700 h380 l120 400 M3810 -300 L3930 -700 h380 l120 400 M120 -1280 H5060 M1720 -2860 L1960 -1960 M3300 -2860 L3100 -1960 M900 -1700 h120 M1500 -1700 h120 M2100 -1700 h120 M2700 -1700 h120 M3300 -1700 h120',
  },
  halftrack: {
    size: [6180, 2260], hull: 'M80 -1000 L60 -2060 L3560 -2060 L3900 -2240 L4180 -2240 L4420 -1700 L5700 -1520 L5820 -1380 L5820 -820 L4300 -760 L4300 -1000z',
    track: track([420, 560, 230], [2560, 620, 240], [820, 2160]),
    dark: 'M5800 -900 h260 v300 h-260zM3300 -2430 h820 v40 h-820z',
    wheels: [[1050, 170], [1350, 170], [1650, 170], [1950, 170], [5080, 490, 490]], small: [[420, -560, 220], [2560, -620, 230], [1500, -900, 80]],
    line: 'M60 -1540 H4300 M3560 -2060 V-1000 M3900 -2240 L3860 -1700 H4400 M4700 -1600 V-900 M4960 -1300 h560 M4960 -1200 h560 M4960 -1100 h560 M1700 -2060 V-1540',
  },
  panther: {
    size: [8860, 2990], hull: 'M60 -1160 L250 -1880 L760 -2060 L5080 -2060 L6680 -960 L6560 -760 L6060 -460 L700 -460 L320 -820zM1420 -2060 L1240 -2300 L1420 -2720 L1640 -2780 L3560 -2780 L3860 -2600 L3820 -2200 L3700 -2060zM1900 -2780 v-190 h560 v190z',
    track: track([560, 640, 300], [6100, 780, 400], [960, 5420]),
    dark: 'M3820 -2660 q330 20 330 230 q0 220 -330 240zM4120 -2500 L8480 -2460 v84 L4120 -2350zM8440 -2490 h140 v144 h-140zM8640 -2490 h180 v144 h-180zM8570 -2450 h80 v64 h-80z',
    wheels: wheelRow(1100, 5260, 8, 430), small: [[560, -640, 290], [6100, -780, 380]],
    line: 'M60 -1160 H6390 M4720 -2060 L6260 -1230 M1500 -2060 V-1160 M3900 -2060 V-1160 M900 -1500 h400 M2500 -2420 a150 150 0 1 0 1 0 M5560 -1540 a130 130 0 1 0 1 0',
  },
  panzer4: {
    size: [7020, 2680], hull: 'M60 -1080 L120 -1720 L1700 -1760 L1700 -1930 L4420 -1930 L4560 -1330 L5460 -1200 L5760 -900 L5480 -540 L520 -480 L160 -800zM1980 -1930 L1620 -2060 L1560 -2380 L2260 -2480 L3560 -2480 L4000 -2260 L4020 -1930zM2180 -2480 v-200 h520 v200z',
    track: track([520, 620, 250], [5180, 720, 330], [900, 4700], 20),
    dark: 'M3980 -2330 h230 v330 h-230zM4210 -2210 L6720 -2190 v80 L4210 -2070zM6690 -2230 h140 v160 h-140zM6880 -2230 h130 v160 h-130zM6820 -2190 h70 v80 h-70z',
    wheels: wheelRow(930, 4500, 8, 235), small: [[520, -620, 240], [5180, -720, 320], [1300, -1000, 110], [2350, -1000, 110], [3400, -1000, 110], [4350, -1000, 110]],
    line: 'M60 -1200 H4620 M2700 -1930 V-1200 M3900 -1930 V-1200 M4330 -1680 a120 120 0 1 0 1 0 M2560 -2230 h340 v240 h-340z M1060 -330 L1300 -500 L1540 -330 M2080 -330 L2320 -500 L2560 -330 M3100 -330 L3340 -500 L3580 -330',
  },
  stug3: {
    size: [6770, 2160], hull: 'M80 -1060 L160 -1480 L1500 -1540 L1760 -1960 L4100 -1960 L4300 -1500 L4560 -1420 L4640 -1240 L5320 -1120 L5480 -860 L5180 -500 L500 -460 L120 -800zM2140 -1960 v-190 h560 v190z',
    track: track([480, 600, 250], [4920, 680, 330], [860, 4360], 20),
    dark: 'M4160 -1840 h340 l80 80 v220 l-80 60 h-340zM4580 -1760 L6470 -1740 v80 L4580 -1630zM6440 -1780 h140 v160 h-140zM6630 -1780 h130 v160 h-130zM6570 -1740 h70 v80 h-70z',
    wheels: wheelRow(960, 4180, 6, 260), small: [[480, -600, 240], [4920, -680, 320], [1500, -960, 110], [2600, -960, 110], [3700, -960, 110]],
    line: 'M80 -1160 H4860 M1760 -1960 L1980 -1540 H4240 M2980 -1960 L3060 -1540 M960 -260 L1100 -520 M1604 -260 L1740 -520 M2248 -260 L2390 -520 M2892 -260 L3030 -520 M3536 -260 L3680 -520',
  },
  // T-34 of 1943: everything slopes, five large wheels with the track lying on them, the six-sided turret far forward.
  t34: {
    size: [6680, 2650], hull: 'M150 -560 L60 -1010 L640 -1700 L2300 -1770 L4560 -1770 L5960 -930 L5640 -520 L620 -470zM2560 -1770 L2440 -1960 L2860 -2430 L4240 -2430 L4700 -2060 L4600 -1770zM2980 -2430 v-190 h480 v190z',
    track: track([520, 620, 300], [5480, 680, 270], [1020, 5040], 90),
    dark: 'M4460 -2250 h330 l60 60 v220 l-60 60 h-330zM4850 -2130 L6680 -2110 v92 L4850 -2000zM5160 -1420 l190 114 l-40 70 l-190 -112zM700 -1640 h360 v-90 h-360z',
    wheels: [[1290, 415], [2190, 415], [3090, 415], [4130, 415], [5010, 415]], small: [[520, -620, 290], [5480, -680, 250]],
    line: 'M60 -1010 L5880 -980 M640 -1700 L1180 -1010 M2300 -1770 L2420 -1010 M4560 -1770 L4900 -1010 M3300 -2130 a120 120 0 1 0 1 0 M2860 -2430 L3040 -1770 M4240 -2430 L4120 -1770 M1240 -1560 H2080 M1240 -1470 H2080 M1240 -1380 H2080 M4700 -1500 l300 180',
  },
  // SU-76: the engine and a gun behind thin sloping plates, the crew stands in the open at the rear.
  su76: {
    size: [5000, 2100], hull: 'M90 -560 L60 -1120 L150 -2010 L1560 -2100 L2560 -1560 L2700 -1380 L4400 -1180 L4960 -760 L4700 -440 L420 -430z',
    track: track([420, 520, 210], [4540, 590, 250], [840, 4020]),
    dark: 'M2280 -1830 h420 l70 70 v230 l-70 60 h-300zM2770 -1700 L4780 -1680 v74 L2770 -1570zM4760 -1716 h70 v146 h-70zM4870 -1716 h70 v146 h-70z',
    wheels: wheelRow(960, 3900, 6, 270), small: [[420, -520, 200], [4540, -590, 240], [1500, -900, 95], [2450, -900, 95], [3400, -900, 95]],
    line: 'M60 -1120 L4460 -1130 M1560 -2100 L1700 -1130 M150 -2010 L330 -1130 M2700 -1380 L2760 -1130 M3300 -1310 h420 M3300 -1240 h420 M900 -1640 h380 M860 -2050 v-90 h260 v80',
  },
  // Tiger: a steel box with upright walls on eight rows of overlapping wheels.
  tiger: {
    size: [8450, 3000], hull: 'M100 -640 L60 -1220 L180 -1830 L5000 -1830 L5120 -1360 L6060 -1220 L6240 -940 L6020 -560 L640 -470zM1720 -1830 L1640 -2060 L1660 -2640 L1840 -2720 L3560 -2720 L3860 -2620 L3960 -2060 L3900 -1830zM1960 -2720 v-270 h560 v270zM1300 -2080 h360 v-420 h-360z',
    track: track([560, 640, 310], [5700, 760, 390], [1000, 5060]),
    dark: 'M3860 -2560 h260 l70 70 v340 l-70 70 h-220zM4190 -2400 L8080 -2360 v110 L4190 -2230zM8050 -2400 h150 v190 h-150zM8260 -2400 h180 v190 h-180zM8180 -2350 h90 v90 h-90z',
    wheels: wheelRow(1130, 4960, 8, 400), small: [[560, -640, 300], [5700, -760, 370]],
    line: 'M60 -1220 H6060 M1820 -1830 V-1220 M3700 -1830 V-1220 M300 -1560 h900 M300 -1470 h900 M2300 -2260 a150 150 0 1 0 1 0 M4900 -1610 a110 110 0 1 0 -1 0 M2100 -2900 h300 M4100 -1700 h500 v180 h-500z M1480 -2080 v-420',
  },
  sdkfz251: {
    size: [5800, 1800], hull: 'M60 -1160 L320 -1750 L2900 -1750 L3420 -1720 L3640 -1420 L5380 -1180 L5520 -900 L5220 -680 L3600 -600 L400 -600z',
    track: track([420, 560, 220], [3260, 640, 260], [760, 2900]),
    dark: 'M2600 -1990 h1000 v44 h-1000zM2900 -1950 h50 v200 h-50z',
    wheels: [...wheelRow(720, 2740, 6, 330), [4800, 460, 460]], small: [[3260, -640, 250]],
    line: 'M60 -1160 H3760 M2900 -1750 L2780 -1160 M3560 -1580 h-280 M1500 -1750 L1420 -1160 M4100 -1180 h700 M4100 -1080 h700',
  },
};

export const hasVehiclePlate = (id: string): boolean => id in SIDES;
/** `width`: how many millimetres the picture shows, so that a small tank looks small beside a large one. */
export function vehiclePlate(id: string, width = 9200): SVGSVGElement {
  const s = SIDES[id];
  if (!s) return svg('', '0 0 10 4', 'plate');
  const [length, height] = s.size;
  // Room for the man beside the longest ones.
  const across = Math.max(width, length + 1900);
  const pen = across / 420;
  const wheel = ([x, r, y]: [number, number, number?]) => `<circle cx="${x}" cy="${-(y ?? r) - (y ? 0 : 60)}" r="${r}"/>${r > 200 ? `<circle cx="${x}" cy="${-(y ?? r) - (y ? 0 : 60)}" r="${r * 0.66}"/>` : ''}<circle cx="${x}" cy="${-(y ?? r) - (y ? 0 : 60)}" r="${Math.max(26, r * 0.2)}" fill="currentColor"/>`;
  const x0 = (length - across) / 2;
  const [outer, inner] = s.track.split('|') as [string, string];
  return svg(`<g stroke="currentColor" stroke-width="${pen}" stroke-linejoin="round" stroke-linecap="round">
    <path d="${s.hull}" fill="var(--paper)"/><path d="${s.hull}" fill="currentColor" fill-opacity=".17"/>
    <path d="${s.line}" fill="none" stroke-width="${pen * 0.72}"/>
    <path d="${inner}" fill="var(--paper)" stroke="none"/><path d="${inner}" fill="currentColor" fill-opacity=".58" stroke="none"/>
    <path d="${outer}${inner}" fill="currentColor" fill-rule="evenodd" stroke-width="${pen * 0.5}"/>
    <g fill="var(--paper)">${(s.small ?? []).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>${r > 150 ? Array.from({ length: 6 }, (_, i) => `<circle cx="${x + Math.cos((i * Math.PI) / 3) * r * 0.62}" cy="${y + Math.sin((i * Math.PI) / 3) * r * 0.62}" r="${r * 0.16}" fill="currentColor" stroke="none"/>`).join('') : ''}<circle cx="${x}" cy="${y}" r="${r * 0.22}" fill="currentColor"/>`).join('')}
    ${s.wheels.map(wheel).join('')}</g>
    <path d="${s.dark}" fill="currentColor"/>
    <path transform="translate(${x0 + across * 0.045} 0)" d="${MAN}" fill="currentColor" fill-opacity=".62" stroke="none"/>
    <path d="M${x0} 20 H${x0 + across}" stroke-width="${pen * 0.8}"/></g>`, `${x0} ${-Math.max(height, 3050) - 60} ${across} ${Math.max(height, 3050) + 140}`, 'plate');
}

/** What a shell from that side must go through, with the slope counted in. */
export const throughArmour = (a: { mm: number; slope: number }): number => Math.round(a.mm / Math.cos((a.slope * Math.PI) / 180));

/** The vehicle from above, front up. The lines are as thick as the armour is hard to get through. */
export function armourPlan(v: VehicleDef): SVGSVGElement {
  const t = (a: { mm: number; slope: number }) => Math.max(3, Math.min(26, throughArmour(a) / 6.5));
  const a = v.armour;
  const w = 104;
  const l = Math.min(230, (v.size.length / Math.max(1, v.size.width)) * w);
  const [x, y] = [150 - w / 2, 160 - l / 2];
  const bar = (x1: number, y1: number, x2: number, y2: number, width: number) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke-width="${width}"/>`;
  const label = (tx: number, ty: number, n: number, anchor: string) => `<text x="${tx}" y="${ty}" text-anchor="${anchor}">${n}</text>`;
  const hull = `${bar(x, y, x + w, y, t(a.hullFront))}${bar(x, y, x, y + l, t(a.hullSide))}${bar(x + w, y, x + w, y + l, t(a.hullSide))}${bar(x, y + l, x + w, y + l, t(a.hullRear))}`;
  const tw = 60;
  const [tx, ty] = [150 - tw / 2, 160 - tw * 0.62];
  const th = tw * 1.24;
  const turret = v.turret ? `${bar(tx, ty, tx + tw, ty, t(a.turretFront))}${bar(tx, ty, tx, ty + th, t(a.turretSide))}${bar(tx + tw, ty, tx + tw, ty + th, t(a.turretSide))}${bar(tx, ty + th, tx + tw, ty + th, t(a.turretRear))}<path d="M150 ${ty}V${y - 26}" stroke-width="5"/>` : `<path d="M150 ${y + l * 0.3}V${y - 26}" stroke-width="5"/>`;
  const el = svg(`<g stroke="currentColor" stroke-linecap="square" fill="none">${hull}<g opacity=".75">${turret}</g></g><g fill="currentColor" class="figures">${label(150, y - 36, throughArmour(a.hullFront), 'middle')}${label(x - 20, 166, throughArmour(a.hullSide), 'end')}${label(x + w + 20, 166, throughArmour(a.hullSide), 'start')}${label(150, y + l + 34, throughArmour(a.hullRear), 'middle')}</g>`, '0 0 300 320', 'armour-plan');
  return el;
}

/** The same for a vehicle in a battle: north is up, hull and turret point where they point right now. */
export function liveArmour(v: VehicleDef): { el: SVGSVGElement; turn: (hull: number, turret: number) => void } {
  const t = (a: { mm: number; slope: number }) => Math.max(2.4, Math.min(15, throughArmour(a) / 9));
  const a = v.armour;
  const w = 58;
  const l = Math.min(118, (v.size.length / Math.max(1, v.size.width)) * w);
  const [x, y] = [-w / 2, -l / 2];
  const bar = (x1: number, y1: number, x2: number, y2: number, width: number) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke-width="${width}"/>`;
  const box = (x0: number, y0: number, bw: number, bh: number, f: number, s: number, r: number) => `${bar(x0, y0, x0, y0 + bh, s)}${bar(x0 + bw, y0, x0 + bw, y0 + bh, s)}${bar(x0, y0 + bh, x0 + bw, y0 + bh, r)}${bar(x0, y0, x0 + bw, y0, f)}`;
  const gun = -l / 2 - 24;
  const el = svg(`<path d="M0 -88l5 9h-10z" fill="currentColor" opacity=".55"/><circle r="80" fill="none" stroke="currentColor" stroke-width="1" opacity=".3"/><g stroke="currentColor" stroke-linecap="square" fill="none"><g class="hull">${box(x, y, w, l, t(a.hullFront), t(a.hullSide), t(a.hullRear))}</g><g class="turret">${v.turret ? `<rect x="-17" y="-20" width="34" height="42" fill="var(--paper)" stroke="none"/>${box(-17, -20, 34, 42, t(a.turretFront), t(a.turretSide), t(a.turretRear))}` : ''}<path d="M0 ${v.turret ? -24 : -l * 0.2}V${gun}" stroke-width="5"/></g></g>`, '-92 -92 184 184', 'live-armour');
  const hull = el.querySelector('.hull')!;
  const turret = el.querySelector('.turret')!;
  const deg = (r: number) => Math.round((r * 180) / Math.PI);
  return { el, turn: (h, g) => { hull.setAttribute('transform', `rotate(${deg(h)})`); turret.setAttribute('transform', `rotate(${deg(v.turret ? g : h)})`); } };
}
