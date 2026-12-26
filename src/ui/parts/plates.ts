import { svg } from './dom.ts';

/**
 * Side views of the weapons, drawn for this game in the manner of a field manual: wood in half tone, steel in black.
 * Units are millimetres, the bore is y = 0, the butt is at x = 0 and the muzzle points right, so sizes compare truthfully.
 */
interface Plate { box: [x: number, y: number, w: number, h: number]; wood?: string; iron: string; line?: string }
const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`;
const disc = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

const garand: Plate = {
  box: [-10, -60, 1130, 230],
  wood: 'M2 34 L250 6 Q300 2 338 2 L338 62 Q322 98 296 96 Q276 86 246 98 L22 164 Q8 166 7 154 Z M342 6 L520 6 L520 -12 L742 -11 L742 40 L520 52 L342 58 Z M752 -10 L888 -9 L888 24 L752 38 Z',
  iron: `${rect(0, 30, 8, 134)}M340 -16 L372 -22 L520 -14 L520 6 L340 6z${rect(346, -40, 24, 24)}${rect(888, -8, 215, 16)}${rect(912, 8, 140, 17)}M1042 -8 l6 -30 h8 l8 30z${rect(742, -13, 10, 56)}`,
  line: 'M372 60 Q376 90 408 88 L442 86 Q452 74 450 56 M402 60 q-8 12 -2 22 M530 18 L880 12',
};
const carbine: Plate = {
  box: [-10, -60, 925, 270],
  wood: 'M2 36 L210 8 Q258 2 286 2 L300 60 Q284 88 262 84 Q240 74 214 84 L18 142 Q6 142 5 130 Z M288 4 L420 4 L420 -8 L640 -7 L640 30 L420 44 L300 50 Z',
  iron: `M288 -14 L420 -12 L420 4 L288 4z${rect(292, -34, 18, 20)}${rect(640, -7, 264, 14)}${rect(648, 8, 60, 12)}M868 -7 l5 -26 h8 l5 26zM382 44 L432 40 L444 122 L396 128z${rect(0, 34, 6, 108)}`,
  line: 'M308 52 Q312 78 340 76 L372 74 Q380 64 378 46 M336 52 q-6 10 -1 18',
};
const mauser: Plate = {
  box: [-10, -70, 1130, 230],
  wood: 'M2 40 L236 10 Q290 2 330 2 L334 58 Q312 92 288 88 Q264 78 238 92 L20 158 Q6 158 6 146 Z M332 4 L560 4 L560 -11 L700 -11 L700 34 L560 48 L470 56 L334 58 Z M708 -10 L888 -8 L888 22 L708 34 Z',
  iron: `${rect(0, 38, 7, 120)}M332 -10 L520 -14 L560 -10 L560 4 L332 4z${rect(888, -7, 222, 14)}${rect(888, 9, 98, 7)}${rect(700, -13, 8, 50)}${rect(868, -10, 20, 36)}M1078 -7 l4 -20 h12 l4 20zM566 -11 L600 -30 L632 -28 L640 -11zM352 -2 L330 34 Q324 48 336 50 Q346 50 344 38 L366 4zM430 56 h64 v8 h-64z`,
  line: 'M372 60 Q376 88 404 86 L430 84 Q438 74 436 58 M400 60 q-6 12 0 20',
};
const scoped = (p: Plate, x: number, length: number): Plate => ({ ...p, box: [p.box[0], -110, p.box[2], p.box[3] + 45],
  iron: `${p.iron}M${x} -78 h${length * 0.2} l12 8 h${length * 0.5} l14 -10 h${length * 0.2} v36 h${-length * 0.2} l-14 -10 h${-length * 0.5} l-12 8 h${-length * 0.2}z${rect(x + length * 0.3, -52, 14, 42)}${rect(x + length * 0.66, -52, 14, 42)}${rect(x + length * 0.45, -88, 18, 14)}` });
const barrelGun = (bore: number, length: number, brake: boolean): Plate => ({
  box: [-20, -120, length + 40, 240],
  iron: `M0 -78 Q90 -84 150 -58 L176 -34 L176 34 L150 58 Q90 84 0 78zM176 ${-bore * 0.62} L${length} ${-bore * 0.42} L${length} ${bore * 0.42} L176 ${bore * 0.62}z${brake ? `M${length - 150} -46 h52 l10 10 h24 l8 -10 h40 v92 h-40 l-8 -10 h-24 l-10 10 h-52z` : ''}`,
  line: 'M40 -70 V70 M96 -72 V72',
});
const wheeled = (length: number, shield: number, brake: boolean): Plate => ({
  box: [-1500, -720, length + 1560, 1500],
  iron: `M-320 -62 L-40 -72 L-40 -40 L${length} -30 L${length} 30 L-40 48 L-320 60z${brake ? `M${length - 190} -62 h170 v124 h-170z` : ''}M-60 ${-shield} L-10 ${-shield - 40} L60 ${shield * 0.72} L-10 ${shield}zM-300 120 L-1420 640 L-1480 610 L-1460 560 L-260 40z`,
  line: `${disc(-120, 330, 330)}${disc(-120, 330, 230)}${disc(-120, 330, 48)}M-120 100V560M-350 330H110M-282 168L42 492M42 168L-282 492`,
});
const tube = (length: number, wide: number, base: number): Plate => {
  // The tube leans 60 degrees, on its plate, held by two legs.
  const c = Math.cos(1.08);
  const s = Math.sin(1.08);
  const at = (l: number, o: number) => `${(l * c - o * s).toFixed(0)} ${(-l * s - o * c).toFixed(0)}`;
  return {
    box: [-base, -length * s - 60, length * c + base + 420, length * s + 130],
    iron: `M${at(0, wide)} L${at(length, wide)} L${at(length, -wide)} L${at(0, -wide)}zM${at(length - 30, wide + 12)} L${at(length, wide + 12)} L${at(length, -wide - 12)} L${at(length - 30, -wide - 12)}zM${-base + 20} 10 h${base * 1.5} l24 30 h${-base * 1.5 - 60}z${disc(0, 0, wide * 1.3)}M${at(length * 0.62, wide + 14)} L${at(length * 0.72, wide + 14)} L${at(length * 0.72, -wide - 26)} L${at(length * 0.62, -wide - 26)}z`,
    line: `M${at(length * 0.67, -wide - 20)} L${(length * c * 0.67 + 230).toFixed(0)} 40 M${at(length * 0.67, -wide - 20)} L${(length * c * 0.67 + 120).toFixed(0)} 40 M${(length * c * 0.67 + 90).toFixed(0)} 40 h190 M${at(length * 0.3, -wide)} L${(length * c * 0.67 + 140).toFixed(0)} -60`,
  };
};

const PLATES: Record<string, Plate> = {
  m1: garand,
  m1Carbine: carbine,
  m1903a4: scoped({ ...mauser, wood: mauser.wood!.replace('L700 34 L560 48', 'L700 36 L560 50') }, 330, 280),
  kar98k: mauser,
  k98sniper: scoped(mauser, 330, 270),
  g43: {
    box: [-10, -60, 1150, 270],
    wood: 'M2 38 L240 8 Q292 2 330 2 L334 58 Q314 92 290 90 Q264 80 238 94 L20 160 Q6 160 6 148 Z M334 6 L540 6 L540 -14 L860 -10 L860 26 L540 48 L336 56 Z',
    iron: `${rect(0, 36, 7, 124)}M330 -26 L540 -24 L540 6 L330 6z${rect(860, -7, 270, 14)}M1090 -7 l4 -28 h10 l4 28zM420 52 L486 48 L490 122 L426 126zM560 -14 L590 -32 L618 -30 L624 -14z`,
    line: 'M356 58 Q360 86 390 84 L412 82 Q420 72 418 54 M386 58 q-6 12 0 20 M350 -12 H520',
  },
  thompson: {
    box: [-10, -60, 835, 300],
    wood: 'M2 60 L176 10 L210 8 L214 48 L196 52 L24 166 Q8 170 7 158 Z M302 48 L352 48 Q344 84 352 120 Q350 136 334 134 L306 126 Q296 118 300 100 Z M560 16 L728 14 L728 46 Q640 60 566 50 Z',
    iron: `${rect(0, 58, 8, 108)}M206 -22 L560 -22 L560 22 L520 26 L520 50 L212 50 L206 30z${rect(560, -14, 190, 24)}${rect(750, -8, 34, 16)}${rect(784, -11, 28, 22)}M790 -11 l3 -20 h8 l3 20zM214 -22 h30 v-20 h-14zM428 50 h62 v132 h-62z${rect(360, -34, 20, 12)}`,
    line: 'M356 52 Q358 84 388 82 L418 80 M384 52 q-5 12 0 20 M570 -14 V10 M590 -14 V10 M610 -14 V10 M630 -14 V10 M650 -14 V10 M670 -14 V10 M690 -14 V10 M710 -14 V10 M440 66 H480 M440 160 H480',
  },
  mp40: {
    box: [-10, -60, 850, 320],
    wood: 'M286 46 L330 46 Q322 86 334 132 Q332 146 318 144 L292 138 Q282 128 286 106 Z',
    iron: 'M250 -20 L560 -20 L560 20 L520 26 L250 40zM560 -10 h258 v20 h-258zM770 -10 l4 -26 h12 l4 26zM804 10 h14 v18 h-22 zM474 22 h40 v206 h-40zM462 22 h62 v34 h-62zM300 -34 h16 v14 h-16zM340 20 L560 20 L556 34 L340 44z',
    line: 'M256 22 L18 60 M256 34 L24 76 M10 46 L30 150 M4 48 q-6 10 4 16 l18 86 q10 8 12 -4 L18 48 z M338 46 Q340 78 368 76 L398 74 Q406 62 404 40 M366 46 q-5 12 0 20 M482 70 V214 M506 70 V214',
  },
  bar: {
    box: [-10, -70, 1240, 330],
    wood: 'M2 26 L250 4 L300 4 L306 40 Q300 54 282 54 L262 60 L22 142 Q8 144 6 132 Z M318 48 L360 48 Q352 86 362 126 Q360 140 344 138 L322 132 Q312 122 316 100 Z M600 8 L824 6 L824 48 Q720 62 606 50 Z',
    iron: `${rect(0, 24, 8, 118)}M296 -24 L600 -26 L600 48 L306 48z${rect(600, -10, 610, 20)}${rect(824, 14, 190, 16)}${rect(1140, -14, 74, 28)}M1090 -10 l4 -30 h12 l4 30zM462 48 h74 l8 116 h-74z${rect(330, -46, 22, 22)}`,
    line: 'M366 50 Q368 82 398 80 L436 78 Q446 66 444 48 M396 50 q-6 12 0 20 M1100 12 L1050 232 M1104 12 L1130 232 M1034 232 h34 M1116 232 h34 M320 0 H580 M480 64 V150 M514 64 L520 150',
  },
  fg42: {
    box: [-10, -110, 1000, 330],
    wood: 'M2 0 Q4 -20 30 -20 L210 -20 L230 26 Q120 34 40 90 Q14 96 10 70 Z',
    iron: `M226 -24 L560 -24 L560 28 L230 30z${rect(560, -9, 410, 18)}${rect(560, 14, 180, 14)}M930 -13 h40 v26 h-40zM860 -9 l4 -34 h10 l4 34zM258 30 L300 30 Q300 84 326 120 L290 136 Q264 90 258 30zM440 -20 h60 v26 h-60z${rect(300, -44, 14, 20)}M560 -20 L700 -18 L700 34 L560 40z`,
    line: 'M310 32 Q314 62 344 60 L372 58 M760 10 L700 200 M764 10 L800 200 M684 200 h34 M784 200 h34 M580 -10 H690 M580 6 H690 M580 22 H690',
  },
  mg42: {
    box: [-10, -80, 1250, 340],
    wood: 'M2 -22 Q110 -14 210 -24 L228 34 Q160 30 110 74 Q60 108 14 98 Q2 94 2 80 Z M352 42 L392 42 Q384 84 398 126 Q396 140 380 138 L356 132 Q346 122 350 100 Z',
    iron: `M212 -30 L620 -32 L620 38 L560 44 L230 44z${rect(620, -26, 480, 48)}${rect(1100, -14, 60, 28)}M1160 -20 l60 -8 v56 l-60 -8zM560 -46 h40 v14 h-40zM1050 -26 l6 -28 h10 l4 28zM470 -40 h110 v10 h-110z`,
    line: 'M396 46 Q400 78 430 76 L458 74 Q466 62 464 46 M426 46 q-6 12 0 20 M1050 24 L980 236 M1054 24 L1100 236 M960 236 h40 M1080 236 h40 M650 -14 h40 M720 -14 h40 M790 -14 h40 M860 -14 h40 M930 -14 h40 M1000 -14 h40 M650 8 h40 M720 8 h40 M790 8 h40 M860 8 h40 M930 8 h40 M1000 8 h40',
  },
  m1919a4: {
    box: [-10, -90, 1110, 520],
    iron: `M60 -52 L420 -52 L420 60 L60 60z${rect(420, -30, 440, 60)}${rect(860, -14, 190, 28)}${rect(20, -20, 40, 34)}M24 14 h34 v74 l-20 8 l-16 -10zM400 -72 h12 v20 h-12zM960 -14 l4 -22 h8 l4 22zM300 60 h80 v40 h-80z`,
    line: 'M340 100 L300 150 L60 400 M330 140 L480 400 M340 130 L640 400 M36 400 h50 M456 400 h50 M616 400 h50 M100 -20 H380 M460 -12 h26 M510 -12 h26 M560 -12 h26 M610 -12 h26 M660 -12 h26 M710 -12 h26 M760 -12 h26 M810 -12 h26 M460 12 h26 M510 12 h26 M560 12 h26 M610 12 h26 M660 12 h26 M710 12 h26 M760 12 h26 M810 12 h26',
  },
  m1917a1: {
    box: [-10, -100, 1110, 560],
    iron: `M50 -60 L400 -60 L400 64 L50 64z${rect(400, -46, 560, 92)}${rect(960, -14, 60, 28)}M22 -26 h30 v36 h-30zM18 10 h40 v80 l-22 8 l-18 -12zM380 -84 h14 v24 h-14zM900 -46 l4 -22 h10 l4 22zM270 64 h110 v60 h-110zM880 46 h26 v26 h-26z`,
    line: 'M330 124 L300 190 L30 430 M340 190 L450 430 M350 170 L660 430 M6 430 h50 M426 430 h50 M636 430 h50 M440 -46 V46 M930 -46 V46 M90 -24 H360 M90 24 H360',
  },
  m2hb: {
    box: [-20, -110, 1700, 260],
    iron: `M60 -66 L640 -66 L640 66 L60 66z${rect(640, -44, 330, 88)}${rect(970, -26, 660, 52)}M10 -40 h50 v80 h-50zM920 -44 l4 -30 h12 l4 30zM600 -92 h16 v26 h-16z`,
    line: 'M100 -20 H600 M100 28 H600 M700 0 h40 M770 0 h40 M840 0 h40 M910 0 h30 M1000 0 H1620',
  },
  colt45: { box: [-10, -60, 240, 200], wood: 'M22 24 L74 24 L58 118 L8 112 Z', iron: 'M4 -18 L206 -18 L214 -10 L214 14 L96 18 L92 26 L20 26 L4 6zM8 112 L58 118 L57 124 L6 118zM196 -18 v-8 h10 v8zM14 -18 v-8 h12 v8z', line: 'M78 26 Q80 54 104 52 L112 20 M96 24 q-4 10 0 16 M20 -14 V8 M28 -14 V8 M36 -14 V8 M44 -14 V8' },
  p38: { box: [-10, -60, 240, 200], wood: 'M20 22 L70 22 L52 112 L4 104 Z', iron: 'M6 -16 L128 -16 L130 -8 L212 -7 L212 7 L130 9 L96 16 L92 24 L20 24 L6 8zM4 104 L52 112 L51 118 L2 110zM200 -7 v-12 h9 v12zM10 -16 v-8 h12 v8z', line: 'M76 24 Q78 52 102 50 L110 16 M94 22 q-4 10 0 16 M22 -12 V6 M30 -12 V6 M38 -12 V6' },
  mk2: { box: [-20, -70, 150, 150], iron: 'M22 0 Q22 -36 48 -44 L48 -56 L74 -56 L74 -44 Q100 -36 100 0 Q100 46 61 50 Q22 46 22 0zM48 -62 h38 l18 22 l14 40 h-9 l-14 -34 l-14 -16 h-33z', line: 'M26 -16 H96 M22 6 H100 M30 28 H92 M44 -42 V46 M61 -44 V50 M78 -42 V46' },
  m8smoke: { box: [-20, -80, 150, 170], iron: 'M30 -44 h62 v112 h-62zM46 -62 h28 v18 h-28zM46 -68 h42 l18 22 v54 h-9 v-48 l-12 -18 h-39z', line: 'M30 -20 H92 M30 40 H92' },
  stielhandgranate: { box: [-10, -50, 385, 100], wood: 'M4 -9 Q0 -9 0 0 Q0 9 4 9 L268 13 L268 -13 Z', iron: 'M268 -31 h84 q12 0 12 12 v38 q0 12 -12 12 h-84zM-2 -12 h22 v24 h-22z', line: 'M280 -31 V31' },
  m9a1: { box: [-10, -50, 300, 100], iron: 'M0 -26 h10 l10 16 h94 l14 -22 h84 q34 6 46 32 q-12 26 -46 32 h-84 l-14 -22 h-94 l-10 16 h-10z', line: 'M30 -10 V10 M128 -32 V32' },
  bazooka: { box: [-20, -90, 1590, 300], wood: 'M470 40 h50 l-10 108 q-30 10 -52 -4z', iron: `${rect(0, -32, 1550, 64)}${rect(0, -44, 40, 88)}${rect(764, -40, 40, 80)}M300 32 h26 l-30 120 h120 v18 h-150zM640 -56 h70 v24 h-70zM520 32 h40 v16 h-40z`, line: 'M526 50 Q530 84 560 82 L590 34 M1530 -44 V44' },
  panzerschreck: { box: [-20, -230, 1700, 480], wood: 'M600 48 h46 l-8 110 q-30 8 -48 -4z', iron: `${rect(0, -44, 1640, 88)}M1010 -200 h26 v360 h-26zM420 44 h24 l-60 130 h100 v18 h-130zM0 -58 h36 v116 h-36z`, line: 'M650 50 Q654 90 690 88 L720 46 M1240 44 q30 60 90 40 M960 -200 h120 v210 h-120z' },
  panzerfaust: { box: [-10, -100, 1070, 200], iron: 'M0 -22 h760 v44 h-760zM760 -22 L800 -22 L812 -70 L920 -74 Q1010 -50 1040 0 Q1010 50 920 74 L812 70 L800 22 L760 22zM560 -40 h70 v18 h-70zM420 -52 h10 v30 h-10z', line: 'M640 -22 V22 M860 -72 V72' },
  m2mortar: tube(726, 34, 150), m1mortar: tube(1260, 46, 230), grw34: tube(1143, 46, 240),
  satchel: { box: [-20, -150, 380, 330], wood: 'M10 0 h320 v160 h-320z', iron: 'M0 -6 h340 v52 q-170 40 -340 0z', line: 'M60 0 Q170 -220 280 0 M150 40 v24 h40 v-24' },
  m1at57: wheeled(2400, 560, false), pak40: wheeled(3100, 620, true),
  m3_75: barrelGun(75, 2300, false), m7_76: barrelGun(76, 3000, false), m6_37: barrelGun(40, 1500, false), kwk40: barrelGun(75, 2900, true), kwk42: barrelGun(80, 4200, true),
};
const SAME: Record<string, string> = { mg42heavy: 'mg42tripod', m1919tank: 'm2hb', mg34tank: 'm2hb', m15wp: 'm8smoke', nebelhandgranate: 'stielhandgranate', gewehrgranate: 'm9a1', geballte: 'satchel' };
PLATES['mg42tripod'] = { ...PLATES['mg42']!, box: [-10, -80, 1250, 560], line: PLATES['mg42']!.line!.replace(/M1050 24.*?M1080 236 h40/, 'M430 60 L600 60 L640 150 L420 150 z M450 150 L150 440 M600 150 L560 440 M620 150 L960 440 M120 440 h60 M530 440 h60 M930 440 h60') };

/** The drawing of a weapon, or an empty one when nobody has drawn it yet. */
export function plate(id: string): SVGSVGElement {
  const p = PLATES[SAME[id] ?? id];
  if (!p) return svg('', '0 0 10 4', 'plate');
  const pen = Math.max(4, p.box[2] / 210);
  return svg(`<g stroke-linejoin="round" stroke-linecap="round">${p.wood ? `<path d="${p.wood}" fill="currentColor" fill-opacity=".34" stroke="currentColor" stroke-width="${pen * 0.7}"/>` : ''}<path d="${p.iron}" fill="currentColor"/>${
    p.line ? `<path d="${p.line}" fill="none" stroke="currentColor" stroke-width="${pen}"/>` : ''}</g>`, p.box.join(' '), 'plate');
}
/** True length in millimetres, for showing weapons beside each other at the same scale. */
export const plateLength = (id: string): number => PLATES[SAME[id] ?? id]?.box[2] ?? 0;
