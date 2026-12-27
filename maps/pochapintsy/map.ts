import { compose } from '../../src/mapgen/compose.ts';
import type { P } from '../../src/mapgen/geometry.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/** A gully as rain cuts it: a winding bed, and short arms that grow shallower uphill. */
function balka(bed: P[], depth: number, width: number, arms: P[][]): { path: P[]; depth: number; width: number }[] {
  return [{ path: bed, depth, width }, ...arms.map((path) => ({ path, depth: depth * 0.62, width: width * 0.68 }))];
}

/**
 * The road from Zhurzhintsy to Pochapintsy, 17 February 1944, before dawn. Before the light: see NOTES.md for sources, what is real and what is invented.
 * North is up. The men of the pocket come out of the wood in the north. The ravine in the south leads down to the river.
 */
export const plan: MapPlan = {
  id: 'pochapintsy', name: 'Pochapintsy', width: 760, height: 800, seed: 1744, season: 'winter',
  snow: {
    cover: 0.93, wind: 20, frozen: true,
    trampled: [
      // Hundreds went this way in the night, straight across. Everybody after them follows the trail, and the tanks know it by now.
      { line: [[424, 760], [404, 690], [384, 600], [366, 500], [352, 408], [368, 330], [400, 250], [412, 170], [404, 60], [396, -4]], width: 32, much: 1.9 },
      { line: [[60, 612], [190, 520], [300, 440], [380, 384], [440, 350]], width: 17, much: 0.9 },
      // A few were cleverer and went down the washout. A trail for one man behind the other, and beside it the snow is a metre deep.
      { line: [[400, 712], [372, 652], [352, 630], [347, 602], [320, 576], [313, 542], [290, 514], [295, 482], [288, 446], [294, 410], [303, 366], [328, 347], [336, 320], [362, 299], [371, 270], [397, 246]], width: 7, much: 1.5 }, { line: [[352, 408], [300, 440], [250, 420], [220, 340]], width: 12, much: 0.6 },
    ],
  },
  ground: {
    step: 40, base: 185, rough: 0.3,
    heights: [
      [194.6, 191.9, 190.9, 189.9, 191.8, 196.2, 198.4, 197.7, 195.5, 194.3, 197.0, 203.2, 211.1, 219.0, 224.1, 226.0, 227.4, 227.7, 227.0, 227.3],
      [194.8, 195.4, 196.0, 195.9, 198.0, 202.3, 204.7, 204.7, 202.4, 198.3, 197.7, 202.3, 208.9, 216.2, 222.4, 225.8, 227.4, 227.4, 226.8, 227.0],
      [198.5, 200.2, 201.7, 202.5, 204.3, 208.1, 211.0, 211.8, 209.5, 203.8, 200.4, 203.8, 209.8, 215.5, 221.3, 225.0, 226.8, 227.0, 227.1, 227.2],
      [202.8, 204.9, 206.6, 208.0, 210.3, 213.8, 217.0, 218.0, 215.8, 210.1, 204.5, 204.9, 210.2, 216.1, 221.7, 225.1, 226.6, 227.1, 227.3, 227.1],
      [207.2, 210.3, 212.3, 213.8, 216.0, 218.7, 221.4, 222.4, 220.8, 215.9, 209.9, 207.7, 211.9, 218.5, 223.7, 226.4, 227.3, 227.2, 226.6, 225.5],
      [211.4, 214.9, 217.2, 218.7, 220.2, 222.3, 224.3, 225.3, 224.2, 220.5, 215.9, 214.1, 217.6, 223.2, 226.6, 228.0, 228.2, 226.9, 225.0, 223.4],
      [214.9, 218.2, 220.1, 221.4, 223.0, 224.8, 226.3, 227.3, 226.6, 223.9, 221.4, 221.6, 224.8, 227.6, 228.7, 228.7, 228.1, 226.0, 223.6, 221.8],
      [217.8, 221.1, 223.0, 223.8, 224.9, 226.2, 227.5, 228.6, 228.3, 227.3, 226.8, 227.9, 229.7, 229.9, 229.2, 228.4, 227.0, 224.8, 222.6, 220.3],
      [220.4, 223.5, 225.2, 225.8, 226.7, 227.8, 228.5, 228.8, 228.9, 229.7, 230.5, 231.0, 231.3, 230.2, 228.9, 227.9, 226.0, 223.9, 221.7, 218.6],
      [222.5, 224.9, 226.2, 226.9, 227.8, 228.9, 229.1, 228.8, 229.3, 230.6, 231.2, 231.1, 230.9, 229.8, 228.3, 226.9, 225.1, 222.9, 220.3, 216.9],
      [224.4, 226.0, 226.8, 227.4, 228.0, 228.8, 229.1, 229.2, 230.0, 230.8, 230.5, 229.7, 229.5, 228.6, 226.6, 224.7, 223.0, 221.0, 219.1, 217.0],
      [225.8, 226.8, 227.0, 227.6, 228.4, 229.0, 229.6, 230.3, 230.5, 230.0, 229.1, 228.0, 227.4, 226.8, 225.2, 223.2, 221.6, 220.7, 219.9, 219.3],
      [227.2, 228.0, 227.8, 228.2, 229.4, 230.0, 230.1, 230.7, 230.8, 229.6, 228.2, 227.1, 226.2, 225.5, 225.0, 224.2, 223.0, 222.5, 221.9, 221.2],
      [228.7, 229.6, 229.5, 229.8, 230.6, 230.6, 229.9, 230.3, 230.8, 230.2, 228.6, 227.2, 226.0, 224.9, 225.1, 225.5, 225.0, 224.5, 223.4, 222.8],
      [230.1, 231.3, 231.6, 231.6, 231.2, 230.4, 229.6, 229.8, 230.3, 230.2, 229.3, 227.9, 226.7, 225.9, 226.3, 226.9, 226.5, 225.9, 224.9, 224.6],
      [231.7, 233.0, 232.8, 231.8, 230.8, 230.4, 230.0, 229.6, 229.6, 229.7, 229.7, 228.7, 227.5, 227.1, 227.5, 227.8, 227.3, 226.7, 226.5, 226.2],
      [232.9, 232.9, 231.6, 230.8, 230.8, 231.2, 231.2, 230.6, 230.3, 230.2, 229.9, 229.2, 228.3, 227.6, 227.6, 227.6, 227.3, 227.2, 227.5, 227.2],
      [232.6, 231.5, 230.6, 230.9, 231.3, 231.3, 231.3, 231.1, 231.2, 231.1, 230.4, 229.9, 229.1, 228.1, 227.8, 227.5, 227.2, 227.2, 227.3, 226.5],
      [232.2, 231.2, 230.9, 231.5, 231.4, 230.5, 230.2, 230.3, 230.6, 230.8, 230.7, 230.6, 229.7, 228.1, 227.6, 227.4, 227.3, 227.3, 226.4, 225.0],
      [232.0, 231.6, 231.6, 231.8, 230.8, 229.6, 229.4, 229.8, 230.1, 230.4, 231.1, 231.2, 229.6, 227.1, 226.0, 226.0, 226.5, 226.3, 224.4, 222.5],
      [231.6, 231.3, 231.1, 230.7, 229.7, 229.3, 229.6, 229.9, 230.0, 230.3, 230.9, 229.8, 226.3, 223.4, 222.6, 223.1, 223.0, 220.8, 217.5, 215.9],
    ],
    folds: [
      // A washout, deeper than in truth: it begins ninety metres below the wood, passes under the road in a sag, and runs on into the ravine.
      ...balka([[372, 652], [352, 630], [347, 602], [320, 576], [313, 542], [290, 514], [295, 482], [287, 454]], 2.9, 15, [[[266, 552], [286, 540], [302, 522]], [[356, 556], [334, 562], [316, 560]]]),
      { path: [[291, 500], [288, 446], [287, 412], [300, 390]], depth: 2.5, width: 17 },
      ...balka([[288, 416], [302, 392], [303, 366], [328, 347], [336, 320], [362, 299], [371, 270], [397, 246], [406, 214], [425, 176]], 4.2, 16, [[[258, 366], [280, 376], [300, 374]], [[384, 338], [366, 318], [344, 318]], [[436, 276], [420, 256], [400, 246]]]),
      // Behind the gardens of the southern row the ground breaks off.
      { path: [[470, 292], [520, 240], [560, 190], [590, 130], [604, 60]], depth: -1.6, width: 24 },
      // The plateau is not quite level: long swells, hardly a metre high.
      { path: [[40, 760], [130, 690], [230, 640], [300, 640]], depth: -1.2, width: 40 }, { path: [[430, 620], [470, 560], [500, 520]], depth: -1.1, width: 34 }, { path: [[120, 420], [200, 380], [262, 330]], depth: -1.3, width: 34 },
      // Two gullies in the western slope.
      ...balka([[76, 344], [94, 306], [88, 268], [116, 232], [124, 190], [158, 160], [170, 128], [204, 108]], 3.4, 13, [[[46, 276], [70, 262], [92, 260]], [[158, 236], [140, 220], [120, 214]], [[196, 172], [178, 160], [160, 158]]]),
      ...balka([[208, 308], [224, 276], [246, 250], [244, 216], [272, 186], [282, 154], [316, 130], [344, 98]], 3.2, 12, [[[186, 250], [212, 240], [238, 238]], [[296, 232], [278, 212], [262, 198]]]),
    ],
  },
  roads: [
    { id: 'highRoad', points: [[-3, 651], [175, 526], [232, 486], [288, 446], [317, 426], [359, 397], [406, 367], [433, 347]], surface: 'mud', width: 6, traffic: 1 },
    { id: 'southRow', points: [[433, 347], [449, 337], [537, 281], [646, 212], [661, 198], [689, 165], [763, 134]], surface: 'mud', width: 5, traffic: 0.8 },
    { id: 'northRow', points: [[406, 367], [424, 360], [444, 361], [475, 382], [492, 403], [577, 514], [621, 571], [636, 583]], surface: 'mud', width: 5, traffic: 0.8 },
    { id: 'eastRow', points: [[636, 583], [651, 586], [690, 589], [763, 595]], surface: 'mud', width: 4.6, traffic: 0.5 },
    { id: 'woodLane', points: [[636, 583], [637, 592], [687, 657], [612, 710], [542, 760]], surface: 'mud', width: 4.2, traffic: 0.5 },
    { id: 'bakay', points: [[492, 403], [560, 386], [635, 368], [657, 363], [707, 413]], surface: 'mud', width: 3.8, traffic: 0.4 },
    { id: 'middleLane', points: [[577, 514], [616, 498], [646, 490], [763, 474]], surface: 'mud', width: 4, traffic: 0.4 },
    { id: 'fieldTrack', points: [[359, 397], [347, 328], [334, 266], [323, 226], [304, 169], [287, 129], [250, 60], [240, -3]], surface: 'track', width: 3.2, traffic: 0.3 },
    { id: 'woodTrack', points: [[542, 760], [500, 772], [440, 752], [400, 720], [330, 742], [230, 790], [190, 803]], surface: 'track', width: 2.6, traffic: 0.4, vehicles: false },
    { id: 'ravinePath', points: [[424, 200], [418, 150], [404, 90], [396, 40], [390, -3]], surface: 'track', width: 2.4, traffic: 0.8, vehicles: false },
  ],
  lines: [
    // Dug by the crews of the tanks, for themselves and for the few riflemen who came with them.
    { id: 'roadTrench1', kind: 'trench', straight: true, points: [[118, 584], [132, 576], [146, 562]], width: 1, height: 1.1 }, { id: 'roadTrench2', kind: 'trench', straight: true, points: [[222, 512], [236, 504], [248, 492]], width: 1, height: 1.1 },
    { id: 'roadTrench3', kind: 'trench', straight: true, points: [[336, 432], [350, 424], [360, 414]], width: 1, height: 1.1 }, { id: 'sagTrench', kind: 'trench', straight: true, points: [[262, 424], [270, 412], [282, 406]], width: 1, height: 1.1 },
    { id: 'ravineTrench', kind: 'trench', straight: true, points: [[372, 262], [384, 254], [398, 256]], width: 1, height: 1.1 }, { id: 'westTrench', kind: 'trench', straight: true, points: [[196, 356], [208, 348], [222, 350]], width: 1, height: 1.1 },
    { id: 'gardenTrench', kind: 'trench', straight: true, points: [[482, 270], [492, 262], [504, 262]], width: 1, height: 1.1 }, { id: 'northTrench', kind: 'trench', straight: true, points: [[506, 498], [516, 508], [522, 522]], width: 1, height: 1.1 },
    { id: 'pastureFence', kind: 'fence', points: [[600, 610], [560, 636], [566, 690]], height: 1.2 },
  ],
  homesteads: [
    { id: 'southWest', line: [[458, 331], [537, 281], [646, 212], [689, 165], [752, 139]], side: 'right', plot: [32, 38], deep: 40, empty: 0.12, damage: [0, 0.6] }, { id: 'southEast', line: [[462, 329], [537, 281], [646, 212], [689, 165], [752, 139]], side: 'left', plot: [32, 38], deep: 42, empty: 0.12, damage: [0, 0.6] },
    { id: 'northWest', line: [[486, 396], [577, 514], [621, 571]], side: 'left', plot: [32, 38], deep: 42, empty: 0.1, damage: [0, 0.6] }, { id: 'northEast', line: [[504, 418], [577, 514], [621, 571]], side: 'right', plot: [32, 38], deep: 40, empty: 0.1, damage: [0, 0.6] },
    { id: 'eastNorth', line: [[650, 586], [690, 589], [752, 594]], side: 'left', plot: [32, 38], deep: 40, damage: [0, 0.4] }, { id: 'eastSouth', line: [[650, 586], [690, 589], [752, 594]], side: 'right', plot: [32, 38], deep: 38, empty: 0.2, damage: [0, 0.4] },
    { id: 'woodWest', line: [[664, 673], [612, 710], [552, 752]], side: 'left', plot: [32, 38], deep: 38, empty: 0.15, damage: [0, 0.5] }, { id: 'woodEast', line: [[660, 676], [612, 710], [552, 752]], side: 'right', plot: [32, 38], deep: 40, empty: 0.15, damage: [0, 0.5] },
    { id: 'bakayNorth', line: [[526, 395], [635, 368], [655, 364]], side: 'left', plot: [32, 38], deep: 38, empty: 0.2, damage: [0, 0.5] }, { id: 'bakaySouth', line: [[508, 399], [635, 368], [655, 364]], side: 'right', plot: [32, 38], deep: 38, empty: 0.2, damage: [0, 0.5] },
    { id: 'middleNorth', line: [[596, 506], [646, 490], [752, 476]], side: 'left', plot: [32, 38], deep: 36, empty: 0.2, damage: [0, 0.4] }, { id: 'middleSouth', line: [[590, 508], [646, 490], [752, 476]], side: 'right', plot: [32, 38], deep: 38, empty: 0.2, damage: [0, 0.4] },
  ],
  villages: [[[-10, -10], [-10, 810], [770, 810], [770, -10]]],
  open: [[[-10, -10], [770, -10], [770, 810], [-10, 810]]],
  divide: { largest: 0, smallest: 100 },
  mix: { meadow: 1, pasture: 1 },
  fields: [
    { at: [120, 700], use: 'cutHay', whole: true }, { at: [120, 440], use: 'ploughed', whole: true }, { at: [420, 560], use: 'cutHay', whole: true }, { at: [480, 180], use: 'pasture', whole: true }, { at: [700, 60], use: 'cutHay', whole: true }, { at: [700, 720], use: 'pasture', whole: true }, { at: [700, 300], use: 'meadow', whole: true },
  ],
  woods: [
    { outline: [[180, 804], [247, 790], [317, 762], [366, 744], [400, 730], [412, 748], [431, 776], [450, 784], [492, 776], [548, 772], [570, 804]], spacing: 7, kinds: ['oak', 'oak', 'birch', 'elm'], bushes: 2 },
    { outline: [[368, -4], [376, 60], [384, 110], [398, 150], [420, 176], [440, 168], [440, 120], [428, 70], [424, -4]], spacing: 7.6, kinds: ['willow', 'willow', 'birch', 'elm'], bushes: 3 },
    { outline: [[-4, -4], [120, -4], [104, 24], [50, 34], [-4, 40]], spacing: 7, kinds: ['oak', 'birch', 'elm'], bushes: 2 },
    { outline: [[548, 96], [566, 110], [560, 160], [530, 206], [508, 222], [500, 208], [528, 160]], spacing: 8, kinds: ['birch', 'elm', 'willow'], bushes: 2.6 },
  ],
  buildings: [
    { id: 'roadHouse', kind: 'house', at: [404, 392], size: [14, 7.5], front: 215, storeys: 1, walls: 'brick', roof: 'tin', damage: 0.3 },
    { id: 'roadStable', kind: 'barn', at: [424, 404], size: [17, 7.5], front: 125, walls: 'brick', roof: 'thatch', damage: 0.5 },
    { id: 'hayBarn', kind: 'barn', at: [184, 300], size: [15, 7], front: 160, walls: 'timber', roof: 'thatch', damage: 0.5 },
    { id: 'fieldHut', kind: 'house', at: [96, 640], size: [9, 5.6], front: 215, storeys: 1, walls: 'timber', roof: 'tin', damage: 0.6 },
  ],
  trees: [{ at: [386, 402], kind: 'poplar', crown: 1.8, height: 17 }, { at: [394, 408], kind: 'poplar', crown: 1.8, height: 16 }, { at: [236, 560], kind: 'oak', crown: 4.4, height: 12 }],
  rows: [
    // Poplars along the road, half of them cut down for the stoves.
    { line: [[8, 651], [178, 532], [290, 454]], kind: 'poplar', every: 27 }, { line: [[312, 422], [352, 394], [396, 364]], kind: 'poplar', every: 24 },
    { line: [[380, 648], [362, 626], [356, 598], [330, 572]], kind: 'bush', every: 6 }, { line: [[304, 548], [280, 516], [284, 486]], kind: 'bush', every: 7 }, { line: [[264, 558], [288, 546]], kind: 'bush', every: 5 }, { line: [[292, 398], [294, 366], [318, 340], [328, 314]], kind: 'bush', every: 6 }, { line: [[372, 304], [382, 276], [404, 254]], kind: 'bush', every: 6 },
    { line: [[84, 340], [104, 304], [98, 270], [126, 236]], kind: 'bush', every: 6 }, { line: [[112, 190], [148, 152], [162, 122]], kind: 'bush', every: 7 }, { line: [[48, 284], [72, 270]], kind: 'bush', every: 5 }, { line: [[218, 306], [234, 280], [256, 252]], kind: 'bush', every: 6 }, { line: [[234, 212], [262, 180], [274, 148]], kind: 'bush', every: 7 }, { line: [[298, 240], [282, 220]], kind: 'bush', every: 5 },
    { line: [[446, 306], [500, 254], [540, 206]], kind: 'bush', every: 8 },
  ],
  props: [
    // Straw of the collective farm, in long stacks. In the dark each of them could be a tank.
    ['haystack', 470, 640], ['haystack', 473.6, 638], ['haystack', 477.2, 636], ['haystack', 480.8, 634], ['haystack', 330, 690], ['haystack', 333.6, 691], ['haystack', 337.2, 692], ['haystack', 230, 660], ['haystack', 233.6, 658], ['haystack', 237.2, 656], ['haystack', 240.8, 654], ['haystack', 420, 520], ['haystack', 423.6, 522], ['haystack', 427.2, 524],
    ['haystack', 130, 720], ['haystack', 133.6, 721], ['haystack', 60, 700], ['haystack', 63.6, 698], ['haystack', 210, 590], ['haystack', 213.6, 592], ['haystack', 350, 540], ['haystack', 353.6, 541], ['haystack', 450, 460], ['haystack', 453.6, 462], ['haystack', 40, 540], ['haystack', 43.6, 538], ['haystack', 110, 480], ['haystack', 113.6, 478], ['haystack', 60, 420], ['haystack', 160, 420], ['haystack', 163.6, 421],
    ['haystack', 230, 400], ['haystack', 30, 340], ['haystack', 130, 340], ['haystack', 133.6, 338], ['haystack', 30, 240], ['haystack', 160, 240], ['haystack', 60, 160], ['haystack', 280, 60], ['haystack', 200, 40], ['haystack', 520, 40], ['haystack', 523.6, 42], ['haystack', 640, 60], ['haystack', 643.6, 58], ['haystack', 720, 40], ['haystack', 600, 260], ['haystack', 700, 260], ['haystack', 703.6, 262], ['haystack', 712, 338], ['haystack', 715.6, 340],
    ['haystack', 620, 322], ['haystack', 610, 430], ['haystack', 700, 540], ['haystack', 740, 700], ['haystack', 700, 760], ['haystack', 520, 700], ['haystack', 523.6, 698], ['haystack', 560, 600], ['haystack', 727, 392], ['haystack', 730.6, 394], ['haystack', 669, 304], ['haystack', 672.6, 306], ['haystack', 676, 410], ['haystack', 679.6, 412],
    // What the first ones left behind at the road.
    ['cart', 380, 588, 190], ['cart', 372, 540, 170], ['cart', 362, 470, 200], ['cart', 356, 446, 80], ['deadHorse', 384, 570, 20], ['deadHorse', 360, 456, 200], ['deadHorse', 366, 430, 100], ['deadHorse', 350, 386, 300], ['cart', 366, 366, 160], ['cart', 402, 236, 190], ['deadHorse', 398, 226, 40], ['crate', 364, 474, 10], ['crate', 376, 544, 40], ['barrel', 358, 440],
    ['crate', 244, 482, 30], ['crate', 245.4, 483, 60], ['barrel', 236, 474], ['barrel', 160, 540], ['crate', 158, 542, 20], ['logPile', 226, 496, 40], ['logPile', 340, 414, 30], ['signpost', 420, 352, 130], ['well', 470, 362], ['cart', 412, 410, 40], ['woodpile', 392, 398, 30],
  ],
  before: {
    wrecks: [
      { vehicle: 't34', at: { x: 330, y: 420 }, heading: 4.0, burnt: true }, { vehicle: 'sdkfz251', at: { x: 390, y: 620 }, heading: 3.4, burnt: true },
    ],
    tracks: [
      [{ x: 40, y: 628 }, { x: 120, y: 580 }, { x: 180, y: 540 }, { x: 236, y: 500 }], [{ x: 236, y: 500 }, { x: 260, y: 520 }, { x: 320, y: 500 }, { x: 370, y: 440 }], [{ x: 430, y: 380 }, { x: 440, y: 440 }, { x: 400, y: 500 }, { x: 350, y: 520 }],
    ],
  },
  shelled: [{ at: [370, 460], radius: 80, craters: 44 }, { at: [390, 600], radius: 80, craters: 26 }, { at: [400, 260], radius: 60, craters: 16 }, { at: [520, 400], radius: 90, craters: 16 }],
  places: [
    { id: 'ravine', name: 'The head of the ravine', at: [366, 300], radius: 38, value: 3 },
    { id: 'sag', name: 'The sag in the road', at: [288, 446], radius: 26, value: 2 },
    { id: 'fork', name: 'The fork in the road', at: [414, 368], radius: 30, value: 2 },
    { id: 'roadWest', name: 'The road to Zhurzhintsy', at: [150, 548], radius: 30, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'The wood', outline: [[150, 800], [180, 772], [320, 734], [400, 704], [440, 740], [560, 742], [610, 800]] },
    { role: 'defender', name: 'The road and the ravine', outline: [[204, 372], [300, 300], [400, 280], [470, 230], [640, 150], [760, 90], [760, 560], [640, 560], [560, 480], [480, 470], [380, 470], [280, 520], [226, 540]] },
    // A post of its own on the road, half way to the next village. It guards the open side.
    { role: 'defender', use: 'start', name: 'The road to Zhurzhintsy', outline: [[70, 610], [60, 560], [70, 440], [120, 400], [176, 400], [186, 552], [130, 610]] },
  ],
  views: [
    { name: 'far', at: [380, 400], width: 1180 }, { name: 'normal', at: [370, 430], width: 230 }, { name: 'close', at: [404, 384], width: 85 },
    { name: 'sag', at: [290, 446], width: 150 }, { name: 'ravine', at: [420, 200], width: 220 }, { name: 'village', at: [560, 480], width: 230 }, { name: 'wood', at: [420, 720], width: 230 },
  ],
  approaches: [
    { name: 'On the trail of the others', path: [[420, 736], [404, 690], [384, 600], [366, 500], [352, 408], [368, 330], [366, 310]],
      drawback: 'The shortest way, trodden and firm. But every tank on the road has its gun on this trail, and once it is light nobody lives on it' },
    { name: 'Down the washout to the sag', path: [[400, 716], [372, 652], [352, 630], [347, 602], [320, 576], [313, 542], [290, 514], [295, 482], [288, 446], [302, 392], [303, 366], [328, 347], [336, 320], [356, 304]],
      drawback: 'Hidden from the plateau all the way, and it even passes the road. That is why a machine gun sits at its end' },
    { name: 'Through the village', path: [[552, 752], [612, 710], [687, 657], [637, 592], [577, 514], [492, 403], [444, 361], [449, 337], [420, 320], [384, 302]],
      drawback: 'Cover from house to house, and a tank is afraid of streets. But in the houses they are asleep, and one dog is enough' },
    { name: 'Around the west', path: [[200, 780], [120, 700], [80, 604], [60, 500], [66, 352], [92, 306], [88, 268], [116, 232], [124, 190], [158, 160], [204, 108], [300, 110], [380, 150], [406, 214], [397, 246], [371, 280]],
      drawback: 'Nobody waits there. It is twice as far, and the light does not wait' },
  ],
  longViews: [
    { name: 'The plateau in the north', from: [240, 640], radius: 330 }, { name: 'The plateau in the west', from: [120, 440], radius: 300 }, { name: 'The western slope', from: [170, 170], radius: 280 }, { name: 'The ravine', from: [450, 170], radius: 200 }, { name: 'The fields in the south-east', from: [660, 60], radius: 220 },
    { name: 'The gardens', from: [640, 330], radius: 200 }, { name: 'The north-east', from: [680, 720], radius: 200 }, { name: 'The gardens in the north', from: [660, 540], radius: 160 },
  ],
  bare: [
    { name: 'The plateau', outline: [[-4, -4], [360, -4], [360, 120], [440, 260], [440, 480], [520, 560], [600, 640], [540, 770], [-4, 804]] }, { name: 'The eastern slope', outline: [[430, -4], [764, -4], [764, 120], [640, 190], [470, 300], [430, 200]] },
  ],
};

export const build = (): BattleMap => compose(plan);
