import { compose } from '../../src/mapgen/compose.ts';
import { length, pointAt, vecs } from '../../src/mapgen/geometry.ts';
import type { P } from '../../src/mapgen/geometry.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import { createRng } from '../../src/shared/index.ts';
import type { BattleMap } from '../../src/shared/index.ts';

const rng = createRng(1602);

/** A column that stands: carts one behind the other, some pushed aside, here and there a dead horse, a crate, a gap where somebody gave up. */
function column(line: P[], aside: number, every = 6.4): NonNullable<MapPlan['props']> {
  const way = vecs(line);
  const out: NonNullable<MapPlan['props']> = [];
  for (let s = rng.range(0, every); s < length(way); s += every * rng.range(0.85, 1.35)) {
    if (rng.chance(0.13)) continue;
    const { at, dir } = pointAt(way, s);
    const off = aside + rng.range(-0.7, 0.7);
    const [x, y] = [+(at.x - dir.y * off).toFixed(1), +(at.y + dir.x * off).toFixed(1)];
    const heading = Math.round((Math.atan2(dir.x, dir.y) * 180) / Math.PI + rng.range(-16, 16) + 360) % 360;
    out.push([rng.chance(0.14) ? 'hayWagon' : 'cart', x, y, heading]);
    if (rng.chance(0.22)) out.push(['deadHorse', +(x + dir.x * 3 + rng.range(-1, 1)).toFixed(1), +(y + dir.y * 3 + rng.range(-1, 1)).toFixed(1), Math.round(rng.range(0, 360))]);
    if (rng.chance(0.3)) out.push([rng.pick(['crate', 'crate', 'barrel', 'planks']), +(x - dir.y * rng.range(1.4, 2.4) * Math.sign(aside || 1)).toFixed(1), +(y + dir.x * rng.range(1.4, 2.4) * Math.sign(aside || 1)).toFixed(1), Math.round(rng.range(0, 360))]);
  }
  return out;
}

/**
 * Shanderovka, dusk of 16 February 1944. The full street: see NOTES.md for sources, what is real and what is invented.
 * North is up. The Soviet attack comes from the heights in the south. In the north-west, outside the map, begins the way out to Lysyanka.
 */
export const plan: MapPlan = {
  id: 'shanderovka', name: 'Shanderovka', width: 760, height: 720, seed: 1603, season: 'winter',
  snow: {
    cover: 0.72, wind: 50, frozen: true,
    // The whole pocket has been walking through this village for days.
    trampled: [
      { line: [[444, -4], [426, 31], [376, 97], [345, 139], [310, 201], [266, 298], [225, 402], [166, 479], [153, 497]], width: 36, much: 1.7 }, { line: [[176, 470], [153, 497], [124, 488], [23, 484], [-4, 484]], width: 46, much: 1.8 },
      { line: [[153, 515], [133, 575], [109, 646], [88, 720]], width: 30, much: 1.4 }, { line: [[143, 548], [200, 585], [255, 620], [323, 588], [391, 612], [523, 664]], width: 20, much: 0.8 }, { line: [[605, 460], [523, 664]], width: 20, much: 0.7 }, { line: [[475, 420], [540, 500], [500, 600]], width: 60, much: 0.8 },
      { line: [[60, 440], [70, 380], [120, 340]], width: 30, much: 0.6 },
    ],
  },
  ground: {
    step: 40, base: 140, rough: 0.3,
    heights: [
      [193.8, 189.8, 186.9, 184.0, 179.4, 173.6, 167.6, 161.9, 157.5, 154.1, 151.8, 151.3, 151.0, 150.6, 151.3, 153.8, 157.9, 162.5, 165.3, 166.1],
      [190.6, 187.1, 184.3, 181.1, 177.0, 172.3, 166.1, 159.8, 155.5, 152.3, 150.2, 149.5, 149.3, 149.1, 149.9, 153.2, 158.7, 163.9, 166.6, 167.5],
      [187.0, 183.9, 181.0, 177.5, 173.9, 170.1, 164.3, 158.2, 154.1, 151.0, 148.6, 147.5, 147.3, 147.8, 149.0, 152.8, 159.0, 164.0, 166.3, 167.4],
      [183.2, 180.3, 177.7, 174.4, 170.5, 166.4, 161.8, 157.2, 153.9, 151.0, 148.5, 147.0, 146.6, 147.2, 148.6, 151.9, 157.5, 162.1, 164.7, 166.1],
      [179.5, 176.7, 174.8, 172.3, 168.1, 163.2, 159.0, 155.8, 153.8, 151.6, 149.5, 147.9, 146.8, 147.0, 148.4, 151.1, 155.0, 159.1, 162.3, 164.3],
      [176.2, 173.9, 172.6, 170.6, 166.5, 161.3, 157.1, 154.3, 152.9, 151.5, 150.0, 148.5, 147.1, 147.7, 150.6, 153.4, 155.2, 157.7, 160.7, 163.1],
      [172.1, 170.4, 169.8, 168.5, 164.7, 159.8, 155.8, 152.9, 151.4, 150.3, 149.2, 148.1, 147.4, 149.3, 153.8, 156.7, 157.2, 158.3, 160.5, 162.5],
      [167.7, 166.0, 165.9, 165.3, 162.2, 157.9, 154.4, 151.9, 150.2, 148.7, 147.6, 147.4, 148.5, 151.4, 155.7, 158.1, 158.3, 158.8, 160.1, 161.1],
      [165.3, 163.2, 162.5, 161.7, 159.2, 155.8, 153.0, 150.7, 148.9, 147.3, 146.5, 147.8, 150.7, 153.9, 157.0, 158.9, 158.9, 158.8, 159.2, 159.2],
      [163.6, 161.5, 160.0, 158.7, 156.8, 154.5, 152.0, 149.3, 147.0, 145.8, 146.2, 148.9, 152.9, 156.0, 158.0, 159.3, 159.2, 158.3, 158.0, 157.3],
      [161.3, 159.6, 158.2, 156.9, 155.3, 153.6, 151.1, 147.8, 145.4, 145.0, 146.4, 149.5, 153.4, 156.0, 157.4, 158.7, 158.7, 157.6, 156.9, 155.9],
      [159.3, 158.0, 156.8, 155.9, 154.6, 152.8, 150.4, 147.2, 144.8, 144.8, 146.7, 149.7, 152.6, 154.4, 155.8, 157.1, 157.1, 156.1, 155.5, 154.5],
      [157.5, 156.4, 155.2, 154.9, 154.3, 152.5, 150.3, 147.6, 145.0, 144.6, 146.8, 150.0, 152.0, 153.0, 154.1, 155.1, 154.9, 154.0, 153.4, 152.6],
      [156.0, 155.1, 154.1, 154.3, 154.1, 152.4, 150.2, 147.7, 145.4, 144.8, 146.9, 150.0, 151.4, 151.9, 152.7, 153.3, 153.0, 152.2, 151.7, 151.1],
      [155.1, 154.2, 153.4, 153.7, 153.7, 152.1, 150.0, 147.8, 145.9, 145.6, 147.2, 149.6, 150.7, 150.9, 151.4, 151.6, 151.4, 151.0, 150.6, 150.1],
      [154.3, 153.5, 152.9, 152.9, 152.8, 151.7, 150.0, 147.9, 146.0, 145.6, 147.0, 149.0, 150.1, 150.4, 150.3, 150.0, 150.0, 149.9, 149.5, 149.1],
      [153.7, 153.1, 152.7, 152.2, 151.4, 150.3, 148.8, 147.0, 145.2, 144.8, 146.4, 148.5, 149.3, 149.6, 149.3, 148.7, 148.7, 148.7, 148.4, 147.9],
      [152.8, 152.7, 152.2, 151.0, 149.6, 148.1, 146.5, 145.0, 143.9, 144.2, 146.3, 148.0, 148.1, 148.2, 148.1, 147.7, 147.7, 147.8, 147.4, 146.9],
      [151.3, 151.8, 151.5, 149.9, 147.9, 146.3, 144.5, 142.8, 142.1, 143.4, 146.0, 147.2, 147.0, 146.9, 147.2, 147.4, 147.4, 147.4, 147.1, 146.6],
    ],
    folds: [
      // The brook has cut itself in above and below the ponds.
      { path: [[569, -20], [559, 33], [545, 100]], depth: 1.6, width: 20 }, { path: [[362, 600], [351, 676], [339, 740]], depth: 1.4, width: 16 },
      // Washouts in the slope of the south-western hill, and an old sand pit.
      { path: [[150, 60], [176, 110], [214, 146], [262, 166]], depth: 3.6, width: 13 }, { path: [[40, 200], [62, 256], [60, 310], [82, 352]], depth: 3.4, width: 13 }, { path: [[140, 236], [156, 262], [168, 292]], depth: 3, width: 16 },
      // The bank above the ponds in the east.
      { path: [[590, 60], [570, 160], [548, 250], [510, 330]], depth: -1.5, width: 22 },
    ],
  },
  roads: [
    { id: 'southStreet', points: [[446, -3], [426, 31], [397, 71], [376, 97], [345, 139], [310, 201]], surface: 'mud', width: 5.6, traffic: 1 },
    // From here on nothing moves any more.
    { id: 'fullStreet', points: [[310, 201], [266, 298], [225, 402], [195, 445], [166, 479], [153, 497]], surface: 'mud', width: 7, traffic: 1, vehicles: false },
    { id: 'westRoad', points: [[153, 497], [124, 488], [83, 485], [23, 484], [-3, 484]], surface: 'mud', width: 6.4, traffic: 1 },
    { id: 'northRoad', points: [[153, 497], [149, 527], [133, 575], [109, 646], [102, 664], [88, 723]], surface: 'mud', width: 5.4, traffic: 0.9 },
    { id: 'schoolLane', points: [[83, 485], [80, 556], [77, 622], [109, 646]], surface: 'mud', width: 4, traffic: 0.6 },
    { id: 'damRoad', points: [[143, 548], [200, 585], [255, 620], [290, 604], [323, 590], [360, 598], [391, 612], [460, 640], [523, 664]], surface: 'mud', width: 4.8, traffic: 0.8 },
    { id: 'eastStreet', points: [[494, 723], [523, 664], [564, 562], [605, 460], [613, 435], [625, 419], [700, 324], [763, 245]], surface: 'mud', width: 4.8, traffic: 0.7 },
    { id: 'eastLane', points: [[625, 419], [700, 446], [763, 468]], surface: 'mud', width: 4, traffic: 0.4 },
    { id: 'pondTrack', points: [[376, 97], [412, 88], [436, 106], [446, 140], [428, 200], [422, 246], [436, 280], [463, 306], [472, 336], [462, 372], [475, 416], [540, 436], [605, 460]], surface: 'track', width: 3.8, traffic: 0.6 },
    { id: 'hillTrack', points: [[118, -3], [128, 70], [112, 150], [104, 240], [112, 330], [100, 400], [97, 440], [92, 484]], surface: 'track', width: 3.6, traffic: 0.5 },
    { id: 'eastTrack', points: [[640, -3], [652, 90], [690, 190], [700, 324]], surface: 'track', width: 3.4, traffic: 0.4 },
  ],
  lines: [
    { id: 'brookSouth', kind: 'stream', points: [[569, -4], [559, 33], [545, 100], [536, 130]], width: 2.6, height: 0.9 },
    { id: 'brookMiddle', kind: 'stream', points: [[470, 288], [452, 304], [440, 322]], width: 2.6, height: 0.9 },
    { id: 'brookNorth', kind: 'stream', points: [[362, 590], [363, 606], [351, 676], [340, 724]], width: 2.8, height: 0.9 },
    { id: 'yardFence1', kind: 'fence', points: [[592, 470], [566, 540], [522, 646]], height: 1.4 }, { id: 'yardFence2', kind: 'fence', points: [[480, 432], [450, 508], [412, 606]], height: 1.4 },
    { id: 'crossTrench1', kind: 'trench', straight: true, points: [[108, 462], [120, 456], [134, 460]], width: 1, height: 1.2 }, { id: 'crossTrench2', kind: 'trench', straight: true, points: [[56, 446], [68, 440], [80, 444]], width: 1, height: 1.2 },
    { id: 'streetTrench', kind: 'trench', straight: true, points: [[284, 226], [296, 218], [308, 222]], width: 1, height: 1.2 }, { id: 'hillTrench', kind: 'trench', straight: true, points: [[128, 302], [142, 298], [154, 304]], width: 1, height: 1.2 },
    { id: 'damTrench', kind: 'trench', straight: true, points: [[318, 606], [322, 618], [318, 630]], width: 1, height: 1.2 }, { id: 'farmTrench', kind: 'trench', straight: true, points: [[482, 410], [496, 404], [510, 408]], width: 1, height: 1.2 },
  ],
  homesteads: [
    { id: 'southWest', line: [[356, 124], [345, 139], [310, 201], [288, 250]], side: 'left', plot: [32, 38], deep: 46, damage: [0.2, 0.95] }, { id: 'southEast', line: [[344, 140], [310, 201], [288, 250]], side: 'right', plot: [31, 36], deep: 44, damage: [0.2, 0.95] },
    { id: 'fullWest', line: [[284, 258], [266, 298], [225, 402], [195, 445], [178, 465]], side: 'left', plot: [31, 37], deep: 48, damage: [0, 0.9] }, { id: 'fullEast', line: [[284, 258], [266, 298], [225, 402], [195, 445], [172, 474]], side: 'right', plot: [31, 37], deep: 48, empty: 0.06, damage: [0, 0.9] },
    { id: 'westSouth', line: [[6, 479], [80, 480]], side: 'right', plot: [31, 37], deep: 40, damage: [0, 0.7] }, { id: 'westNorth', line: [[4, 489], [76, 490]], side: 'left', plot: [32, 38], deep: 42, damage: [0, 0.7] },
    { id: 'northWest', line: [[149, 527], [133, 575], [112, 636]], side: 'left', plot: [32, 37], deep: 36, empty: 0.1, damage: [0, 0.6] }, { id: 'northEast', line: [[128, 592], [109, 646], [92, 708]], side: 'right', plot: [32, 38], deep: 44, damage: [0, 0.6] },
    { id: 'damSouth', line: [[166, 562], [200, 585], [255, 620], [300, 600]], side: 'right', plot: [32, 38], deep: 44, damage: [0, 0.7] }, { id: 'damNorth', line: [[154, 556], [200, 585], [255, 620], [318, 592]], side: 'left', plot: [32, 38], deep: 44, damage: [0, 0.7] },
    { id: 'eastWest', line: [[640, 398], [700, 324], [758, 250]], side: 'right', plot: [33, 39], deep: 44, empty: 0.15, damage: [0, 0.6] }, { id: 'eastEast', line: [[634, 410], [700, 324], [738, 276]], side: 'left', plot: [33, 39], deep: 42, empty: 0.15, damage: [0, 0.6] },
    { id: 'eastNorth', line: [[608, 470], [564, 562], [526, 656]], side: 'right', plot: [33, 39], deep: 44, damage: [0, 0.5] }, { id: 'farNorth', line: [[400, 618], [460, 642], [514, 662]], side: 'left', plot: [32, 38], deep: 44, empty: 0.15, damage: [0, 0.5] },
  ],
  villages: [[[-10, -10], [-10, 730], [770, 730], [770, -10]]],
  open: [[[-10, -10], [770, -10], [770, 730], [-10, 730]]],
  divide: { largest: 0, smallest: 100 },
  mix: { meadow: 1, pasture: 1 },
  fields: [
    { at: [60, 60], use: 'cutHay', whole: true }, { at: [220, 60], use: 'cutHay', whole: true }, { at: [500, 40], use: 'pasture', whole: true }, { at: [640, 250], use: 'cutHay', whole: true }, { at: [720, 60], use: 'ploughed', whole: true }, { at: [260, 460], use: 'meadow', whole: true }, { at: [40, 640], use: 'pasture', whole: true },
  ],
  woods: [
    { outline: [[-4, 0], [24, 4], [30, 60], [20, 126], [-4, 134]], spacing: 6.8, kinds: ['oak', 'birch', 'elm'], bushes: 2 },
    { outline: [[372, 612], [388, 624], [382, 664], [368, 724], [328, 724], [340, 660], [346, 610]], spacing: 7, kinds: ['willow', 'willow', 'poplar'], bushes: 2.6 },
    { outline: [[384, 104], [406, 98], [424, 122], [434, 150], [416, 220], [404, 258], [392, 250], [402, 190]], spacing: 7.4, kinds: ['willow', 'willow', 'birch'], bushes: 2.6 },
    { outline: [[560, 0], [600, 0], [606, 60], [596, 104], [576, 96], [570, 40]], spacing: 7.4, kinds: ['willow', 'birch', 'poplar'], bushes: 2.4 },
    { outline: [[180, -4], [250, -4], [262, 20], [236, 44], [196, 30]], spacing: 7, kinds: ['oak', 'oak', 'birch', 'elm'], bushes: 1.8 },
  ],
  patches: [
    // Three ponds, one below the other. The ice carries men, not tanks.
    { outline: [[485, 300], [514, 268], [537, 220], [550, 142], [510, 128], [468, 124], [462, 151], [446, 214], [440, 262], [456, 286]], surface: 'ice', soft: 3 },
    { outline: [[457, 318], [440, 308], [424, 290], [396, 264], [378, 288], [393, 311], [389, 336], [404, 350], [384, 420], [390, 442], [415, 448], [440, 400]], surface: 'ice', soft: 3 },
    { outline: [[406, 474], [376, 460], [344, 494], [318, 520], [330, 560], [348, 586], [374, 588], [390, 540]], surface: 'ice', soft: 3 },
    { outline: [[480, 440], [588, 478], [522, 640], [420, 604]], surface: 'courtyard', soft: 5 },
  ],
  harm: { wrecked: 0.36, hit: 0.14 },
  buildings: [
    { id: 'cowshed1', kind: 'barn', at: [478, 566], size: [46, 9], front: 248, walls: 'brick', roof: 'thatch', damage: 0.4 }, { id: 'cowshed2', kind: 'barn', at: [506, 498], size: [44, 9], front: 158, walls: 'brick', roof: 'thatch', damage: 0.8 }, { id: 'cowshed3', kind: 'barn', at: [536, 570], size: [40, 9], front: 248, walls: 'brick', roof: 'tin', damage: 0.3 },
    { id: 'farmOffice', kind: 'house', at: [572, 498], size: [13, 8], front: 248, storeys: 1, walls: 'brick', roof: 'tin', damage: 0.2 },
    { id: 'school', kind: 'house', at: [44, 556], size: [26, 11], front: 90, storeys: 1, walls: 'brick', roof: 'tin', damage: 0.2 },
    { id: 'church', kind: 'church', at: [196, 524], size: [22, 11], front: 270, walls: 'brick', roof: 'tin', damage: 0.6 },
    { id: 'shop', kind: 'shop', at: [128, 514], size: [15, 9], front: 180, storeys: 2, walls: 'brick', roof: 'tin', damage: 0.5 },
    { id: 'pondMill', kind: 'barn', at: [340, 612], size: [11, 8], front: 180, walls: 'timber', roof: 'tin', damage: 0.5 },
    { id: 'hillBarn', kind: 'barn', at: [204, 214], size: [17, 7], front: 60, walls: 'timber', roof: 'thatch', damage: 0.6 },
  ],
  rows: [
    { line: [[150, 66], [180, 116], [218, 152], [262, 172]], kind: 'bush', every: 5 }, { line: [[36, 206], [56, 256], [54, 310], [76, 352]], kind: 'bush', every: 5 }, { line: [[594, 110], [578, 170], [556, 250], [520, 330]], kind: 'bush', every: 7 },
    { line: [[380, 460], [420, 460], [462, 430]], kind: 'willow', every: 9 }, { line: [[366, 254], [376, 292], [386, 336], [378, 400], [370, 452], [330, 500], [306, 526]], kind: 'willow', every: 15 }, { line: [[372, 270], [384, 330], [374, 410], [350, 474]], kind: 'bush', every: 8 }, { line: [[374, 262], [386, 326], [377, 404], [352, 470]], kind: 'willow', every: 11 }, { line: [[-4, 494], [70, 495]], kind: 'poplar', every: 17 }, { line: [[660, 90], [698, 190], [708, 300]], kind: 'bush', every: 9 },
  ],
  props: [
    ...column([[300, 222], [266, 298], [225, 402], [195, 445], [164, 482]], -1.8), ...column([[288, 246], [266, 298], [225, 402], [195, 445], [172, 470]], 1.8), ...column([[72, 485], [23, 484], [3, 484]], 6.4, 7.5), ...column([[134, 491], [98, 487]], 6.6, 8),
    ...column([[520, 520], [500, 570], [470, 600]], 0, 9), ...column([[60, 520], [58, 580]], 0, 8),
    ['haystack', 60, 160], ['haystack', 64, 162], ['haystack', 68, 164], ['haystack', 220, 100], ['haystack', 224, 98], ['haystack', 228, 96], ['haystack', 176, 180], ['haystack', 180, 183], ['haystack', 40, 380], ['haystack', 44, 383], ['haystack', 150, 400], ['haystack', 300, 60], ['haystack', 303, 57], ['haystack', 340, 40],
    ['haystack', 620, 180], ['haystack', 624, 181], ['haystack', 628, 182], ['haystack', 640, 300], ['haystack', 643, 303], ['haystack', 560, 380], ['haystack', 564, 381], ['haystack', 730, 120], ['haystack', 734, 122], ['haystack', 516, 338], ['haystack', 560, 300], ['haystack', 700, 520], ['haystack', 704, 523], ['haystack', 716, 470], ['haystack', 640, 660], ['haystack', 650, 600], ['haystack', 654, 602], ['haystack', 720, 640], ['haystack', 730, 590], ['haystack', 734, 592], ['haystack', 440, 690], ['haystack', 444, 691],
    ['haystack', 416, 580], ['haystack', 220, 680], ['haystack', 224, 681], ['haystack', 40, 690], ['haystack', 34, 634], ['haystack', 30, 637], ['haystack', 290, 520], ['haystack', 294, 522], ['haystack', 70, 60], ['haystack', 74, 57], ['haystack', 160, 20], ['haystack', 500, 60], ['haystack', 660, 30], ['haystack', 602, 254], ['haystack', 606, 256], ['haystack', 740, 20], ['haystack', 24, 260], ['haystack', 370, 536], ['haystack', 374, 538], ['haystack', 437, 378], ['haystack', 441, 380], ['haystack', 688, 685], ['haystack', 692, 687], ['haystack', 640, 520], ['haystack', 330, 420], ['haystack', 334, 421], ['haystack', 346, 350], ['boat', 376, 436, 40], ['boat', 372, 440, 60], ['haystack', 420, 520], ['haystack', 424, 522], ['haystack', 256, 540],
    ['sandbags', 158, 466, 160], ['sandbags', 164, 470, 170], ['cart', 122, 474, 80], ['cart', 130, 478, 95], ['cart', 112, 470, 20], ['well', 176, 512], ['well', 536, 536], ['signpost', 160, 504, 250], ['signpost', 146, 506, 20], ['woodpile', 60, 566, 0], ['woodpile', 340, 624, 90], ['crate', 60, 548], ['crate', 61.4, 549, 30], ['dungHeap', 470, 520], ['dungHeap', 536, 600], ['logPile', 318, 580, 40],
  ],
  before: {
    wrecks: [
      { vehicle: 'sdkfz251', at: { x: 243, y: 356 }, heading: 5.9, burnt: false }, { vehicle: 'sdkfz251', at: { x: 208, y: 428 }, heading: 5.7, burnt: true }, { vehicle: 'stug3', at: { x: 294, y: 236 }, heading: 5.9, burnt: false }, { vehicle: 'sdkfz251', at: { x: 40, y: 489 }, heading: 4.7, burnt: false },
      { vehicle: 't34', at: { x: 116, y: 214 }, heading: 0.1, burnt: true }, { vehicle: 't34', at: { x: 430, y: 236 }, heading: 6.2, burnt: true },
    ],
  },
  shelled: [{ at: [160, 480], radius: 90, craters: 60 }, { at: [240, 370], radius: 90, craters: 44 }, { at: [500, 540], radius: 80, craters: 34 }, { at: [330, 170], radius: 70, craters: 26 }, { at: [90, 300], radius: 100, craters: 24 }, { at: [600, 400], radius: 90, craters: 16 }, { at: [250, 610], radius: 60, craters: 18 }],
  places: [
    { id: 'crossroads', name: 'The crossroads', at: [152, 494], radius: 36, value: 3 },
    { id: 'street', name: 'The full street', at: [246, 350], radius: 32, value: 2 },
    { id: 'dam', name: 'The dam', at: [352, 598], radius: 28, value: 1 },
    { id: 'farm', name: 'The collective farm', at: [504, 540], radius: 40, value: 2 },
    { id: 'hillFoot', name: 'The foot of the hill', at: [108, 320], radius: 30, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'The heights in the south', outline: [[0, 0], [760, 0], [760, 160], [640, 150], [540, 116], [440, 110], [340, 130], [230, 120], [120, 130], [0, 140]] },
    { role: 'defender', name: 'Shanderovka', outline: [[0, 280], [120, 250], [260, 210], [330, 190], [420, 260], [560, 280], [700, 260], [760, 240], [760, 720], [0, 720]] },
  ],
  views: [
    { name: 'far', at: [380, 360], width: 1120 }, { name: 'normal', at: [200, 430], width: 230 }, { name: 'close', at: [238, 366], width: 85 },
    { name: 'crossroads', at: [150, 500], width: 130 }, { name: 'ponds', at: [430, 300], width: 230 }, { name: 'farm', at: [500, 545], width: 200 }, { name: 'hill', at: [110, 200], width: 230 },
  ],
  approaches: [
    { name: 'Along the full street', path: [[410, 50], [376, 97], [345, 139], [310, 201], [266, 298], [225, 402], [195, 445], [166, 479]],
      drawback: 'Cover at every step, from cart to cart, and so has everybody who waits there. A tank can only creep through the gardens beside it', vehicles: false },
    { name: 'Down the hill', path: [[126, 60], [112, 150], [104, 240], [112, 330], [100, 400], [96, 440], [93, 480], [124, 488], [146, 495]],
      drawback: 'Two hundred seconds for a tank, straight at the crossroads. But the slope is bare, and the whole west of the village watches it' },
    { name: 'Over the ponds', path: [[430, 60], [436, 106], [446, 140], [450, 240], [436, 290], [410, 330], [400, 420], [384, 450], [340, 500], [270, 510], [200, 500]],
      drawback: 'To the backs of the houses, where nobody has a window. On the ice there is no hole to lie down in, and it does not carry a tank', vehicles: false },
    { name: 'Over the farm and the dam', path: [[640, 60], [652, 90], [690, 190], [700, 324], [625, 419], [613, 435], [605, 460], [564, 562], [523, 664], [460, 640], [391, 612], [360, 598], [323, 590], [290, 604], [255, 620], [200, 585], [143, 548], [150, 520]],
      drawback: 'Firm for tanks all the way, but a kilometre long. The brick sheds of the farm lie beside it, and at the end there is one dam, five metres wide' },
  ],
  longViews: [
    { name: 'The hill in the south-west', from: [120, 170], radius: 220 }, { name: 'The heights in the south', from: [400, 40], radius: 420 }, { name: 'The ponds', from: [440, 330], radius: 230 }, { name: 'The fields in the east', from: [660, 180], radius: 230 }, { name: 'The gardens in the north', from: [240, 690], radius: 260 }, { name: 'The north-east', from: [650, 580], radius: 260 }, { name: 'The meadow by the third pond', from: [280, 490], radius: 110 },
  ],
  bare: [{ name: 'The slopes in the south', outline: [[-4, -4], [764, -4], [764, 240], [560, 260], [340, 120], [250, 220], [110, 420], [-4, 440]] }, { name: 'The first pond', outline: [[440, 120], [556, 120], [556, 310], [440, 310]] }],
};

export const build = (): BattleMap => compose(plan);
