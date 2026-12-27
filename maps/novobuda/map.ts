import { compose } from '../../src/mapgen/compose.ts';
import { balka } from '../../src/mapgen/ground.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * Novo-Buda, night of 11 to 12 February 1944. Snow, a ravine, more snow: see NOTES.md for sources, what is real and what is invented.
 * North is up. The Germans come out of the dark in the east. The village lies on both sides of a deep ravine.
 */
export const plan: MapPlan = {
  id: 'novobuda', name: 'Novo-Buda', width: 720, height: 640, seed: 1202, season: 'winter',
  snow: { cover: 0.66, wind: 300, frozen: true },
  ground: {
    step: 40, base: 200, rough: 0.2,
    heights: [
      [239.0, 238.9, 238.8, 238.2, 236.6, 233.8, 230.2, 226.1, 222.1, 220.1, 221.5, 226.0, 231.1, 234.7, 236.3, 236.7, 237.2, 238.2, 239.3],
      [239.1, 238.8, 238.4, 237.5, 235.5, 232.6, 229.0, 225.2, 222.0, 221.1, 223.3, 227.8, 232.5, 235.8, 237.4, 237.9, 238.2, 238.9, 239.9],
      [239.4, 239.0, 238.3, 236.7, 234.1, 230.9, 227.5, 224.3, 222.4, 222.7, 225.4, 229.6, 233.8, 236.9, 238.4, 238.8, 238.9, 239.3, 240.2],
      [239.6, 239.2, 238.2, 236.0, 232.9, 229.4, 226.2, 224.0, 223.6, 225.4, 228.4, 232.0, 235.6, 238.1, 239.3, 239.5, 239.5, 239.7, 240.2],
      [239.8, 239.2, 237.8, 235.3, 232.0, 228.5, 225.5, 224.2, 225.4, 228.6, 232.1, 235.3, 237.9, 239.6, 240.2, 240.2, 240.2, 240.2, 240.3],
      [239.7, 238.7, 237.1, 234.5, 231.2, 227.8, 225.1, 224.5, 227.0, 231.4, 235.4, 238.3, 240.1, 241.0, 241.2, 241.1, 241.0, 240.9, 240.7],
      [239.5, 238.4, 236.7, 234.1, 230.8, 227.5, 225.0, 225.1, 228.4, 233.4, 237.6, 240.2, 241.5, 241.9, 242.0, 242.0, 241.8, 241.5, 241.2],
      [239.4, 238.7, 237.4, 234.8, 231.4, 228.0, 225.8, 226.3, 229.7, 234.5, 238.5, 240.9, 242.0, 242.3, 242.4, 242.5, 242.1, 241.7, 241.4],
      [239.6, 239.4, 238.5, 236.4, 233.0, 229.4, 227.1, 227.5, 230.6, 235.0, 238.8, 241.1, 242.1, 242.4, 242.6, 242.6, 242.3, 241.9, 241.8],
      [239.9, 240.0, 239.4, 237.6, 234.6, 231.0, 228.4, 228.5, 231.5, 235.6, 239.1, 241.2, 242.1, 242.5, 242.7, 242.8, 242.7, 242.6, 242.5],
      [240.3, 240.2, 239.6, 238.1, 235.5, 232.1, 229.6, 229.7, 232.6, 236.4, 239.5, 241.2, 242.1, 242.4, 242.5, 242.6, 242.8, 243.0, 243.1],
      [240.5, 240.5, 239.7, 238.3, 236.0, 233.0, 230.7, 230.9, 233.7, 237.2, 239.8, 241.2, 241.8, 242.0, 242.0, 242.2, 242.6, 243.0, 243.1],
      [240.5, 240.7, 240.1, 238.8, 236.7, 234.0, 231.9, 232.0, 234.5, 237.5, 239.8, 241.0, 241.5, 241.6, 241.5, 241.7, 242.3, 242.8, 242.9],
      [240.5, 240.9, 240.5, 239.4, 237.5, 235.1, 233.2, 233.1, 235.0, 237.6, 239.5, 240.6, 241.1, 241.2, 241.2, 241.5, 242.1, 242.7, 242.8],
      [240.0, 240.6, 240.4, 239.4, 237.8, 235.8, 234.1, 233.8, 235.3, 237.6, 239.5, 240.5, 241.0, 241.0, 241.0, 241.3, 242.0, 242.6, 242.7],
      [239.2, 239.8, 239.6, 238.8, 237.4, 235.8, 234.4, 234.0, 235.2, 237.3, 239.4, 240.6, 241.0, 240.9, 240.8, 241.1, 241.8, 242.3, 242.4],
      [238.2, 238.7, 238.5, 237.7, 236.5, 235.4, 234.4, 234.0, 235.0, 237.0, 239.1, 240.5, 241.0, 240.8, 240.5, 240.8, 241.4, 241.7, 241.6],
    ],
    // The ground falls away to the east, so that the last stretch to the village goes uphill. The real plateau is flatter.
    folds: [
      { path: [[748, -60], [742, 200], [752, 420], [744, 700]], depth: 6.5, width: 130 },
      // Side gullies that rain has cut into the slopes. They go up almost to the gardens.
      ...balka([[412, 458], [390, 446], [368, 456], [346, 444], [322, 448], [300, 440], [284, 444]], 3, 12, [[[384, 482], [372, 468], [362, 456]], [[352, 420], [340, 434], [332, 446]]]),
      ...balka([[466, 88], [446, 74], [422, 82], [402, 70], [380, 78], [352, 66]], 3.2, 13, [[[424, 110], [416, 96], [410, 78]], [[440, 48], [428, 62], [416, 76]]]),
      ...balka([[208, 418], [224, 430], [240, 424], [254, 430], [268, 428]], 2.6, 11, []),
      ...balka([[438, 236], [416, 248], [396, 238], [372, 246], [352, 234], [328, 240], [306, 228], [286, 232]], 3.2, 13, [[[412, 276], [400, 262], [392, 242]], [[362, 208], [354, 220], [346, 234]]]),
      ...balka([[450, 164], [428, 152], [404, 160], [382, 148], [360, 154], [340, 140]], 2.8, 12, [[[404, 186], [398, 174], [392, 156]]]),
      // The pit where the village has always dug the clay for its houses.
      { path: [[334, 312], [346, 324], [362, 326], [372, 318]], depth: 2.8, width: 12 },
      // An old balk between two fields.
      { path: [[600, 640], [604, 520], [598, 420], [602, 300], [596, 180], [604, 60], [600, 0]], depth: -0.55, width: 4.5 },
    ],
  },
  roads: [
    { id: 'eastStreet', points: [[474, 643], [470, 590], [467, 551], [467, 452], [475, 397], [493, 327], [500, 265], [495, 167], [507, 13], [503, -3]], surface: 'mud', width: 5, traffic: 0.7 },
    { id: 'westStreet', points: [[210, 643], [198, 589], [191, 456], [179, 324], [166, 281], [145, 242]], surface: 'mud', width: 4.6, traffic: 0.6 },
    { id: 'southWestStreet', points: [[145, 242], [178, 178], [275, 1], [276, -3]], surface: 'mud', width: 4.2, traffic: 0.4 },
    { id: 'highRoad', points: [[77, 643], [73, 576], [59, 426], [56, 390], [52, 325], [57, 248], [61, 236], [75, 159], [134, -3]], surface: 'mud', width: 5.4, traffic: 0.8 },
    { id: 'councilRoad', points: [[61, 236], [100, 231], [145, 242]], surface: 'mud', width: 4.6, traffic: 0.6 },
    // Over the ravine on a dam of earth: the short way for anything with an engine.
    { id: 'damRoad', points: [[166, 281], [190, 304], [218, 325], [258, 346], [271, 351], [322, 367], [374, 385], [412, 394], [475, 397]], surface: 'mud', width: 4.6, traffic: 0.6 },
    { id: 'headRoad', points: [[467, 551], [400, 557], [304, 569], [250, 584], [198, 589]], surface: 'mud', width: 4, traffic: 0.4 },
    { id: 'sukhinyTrack', points: [[493, 327], [560, 336], [640, 352], [723, 360]], surface: 'track', width: 3.6, traffic: 0.4 },
    { id: 'fieldTrack', points: [[470, 590], [540, 612], [604, 636], [612, 643]], surface: 'track', width: 3.2, traffic: 0.2 },
    // The dam of the pond. Men and cows.
    { id: 'pondDam', points: [[186, 164], [215, 150], [247, 156], [289, 185], [340, 196], [400, 186], [460, 176], [495, 167]], surface: 'track', width: 2, traffic: 0.2, vehicles: false },
    { id: 'kolkhozYard', points: [[52, 325], [28, 330], [26, 390], [56, 390]], surface: 'mud', width: 4.4, traffic: 0.5 },
  ],
  lines: [
    { id: 'brook', kind: 'stream', points: [[268, 640], [272, 622], [268, 606], [278, 592], [276, 572], [284, 556], [277, 536], [283, 518], [274, 500], [280, 480], [270, 462], [277, 444], [269, 426], [275, 408], [266, 390], [272, 374], [269, 362]], curved: true, width: 1.8, height: 0.8 },
    { id: 'brook2', kind: 'stream', points: [[263, 338], [258, 326], [266, 312], [259, 298], [267, 286], [264, 274]], curved: true, width: 1.8, height: 0.8 },
    { id: 'brook3', kind: 'stream', points: [[270, 166], [287, 150], [301, 134], [322, 105], [338, 75], [345, 62], [381, 16], [396, 0]], curved: true, width: 2, height: 0.9 },
    // Trenches of those who hold the village: behind the last gardens in the east, and on the western rim.
    { id: 'eastTrench1', kind: 'trench', straight: true, points: [[562, 226], [558, 246], [564, 264]], width: 1, height: 1.2 },
    { id: 'eastTrench2', kind: 'trench', straight: true, points: [[552, 372], [556, 392], [549, 410]], width: 1, height: 1.2 },
    { id: 'eastTrench3', kind: 'trench', straight: true, points: [[546, 508], [550, 528], [543, 544]], width: 1, height: 1.2 },
    { id: 'southTrench', kind: 'trench', straight: true, points: [[548, 92], [552, 110], [546, 126]], width: 1, height: 1.2 },
    { id: 'rimTrench1', kind: 'trench', straight: true, points: [[214, 356], [218, 376], [212, 394]], width: 1, height: 1.2 },
    { id: 'rimTrench2', kind: 'trench', straight: true, points: [[212, 250], [206, 266], [210, 282]], width: 1, height: 1.2 },
    // Old balks between the fields: a hand's breadth of earth with dry weeds, and snow behind them.
    { id: 'wireEast', kind: 'wire', straight: true, points: [[584, 214], [580, 250], [586, 284]] },
    { id: 'farmFence', kind: 'fence', points: [[4, 286], [44, 284]], height: 1.3 }, { id: 'farmFence2', kind: 'fence', points: [[4, 440], [46, 438]], height: 1.3 },
    { id: 'councilWall', kind: 'fence', points: [[80, 222], [80, 196], [118, 196], [120, 222]], height: 1.2 },
  ],
  homesteads: [
    { id: 'eastOut1', line: [[504, 20], [497, 165]], side: 'right', plot: [27, 36], deep: 52, empty: 0.12, damage: [0, 0.5] },
    { id: 'eastOut2', line: [[498.5, 180], [503, 262], [497, 318]], side: 'right', plot: [26, 34], deep: 54, empty: 0.08, damage: [0, 0.5] },
    { id: 'eastOut3', line: [[493, 342], [479, 398], [471, 452], [471, 546]], side: 'right', plot: [26, 36], deep: 54, empty: 0.12, damage: [0, 0.5] },
    { id: 'eastOut4', line: [[474, 604], [478, 640]], side: 'right', plot: [28, 34], deep: 46, damage: [0, 0.4] },
    { id: 'eastIn1', line: [[500, 20], [491, 160]], side: 'left', plot: [27, 36], deep: 44, empty: 0.2, damage: [0, 0.5] },
    { id: 'eastIn2', line: [[491, 184], [496, 262], [489, 322], [474, 384]], side: 'left', plot: [26, 34], deep: 50, empty: 0.12, damage: [0, 0.5] },
    { id: 'eastIn3', line: [[465, 412], [463, 452], [463, 544]], side: 'left', plot: [26, 34], deep: 52, empty: 0.15, damage: [0, 0.5] },
    { id: 'head', line: [[312, 573], [400, 561.5], [456, 556.5]], side: 'left', plot: [27, 36], deep: 46, empty: 0.2, damage: [0, 0.4] },
    { id: 'westOut1', line: [[162, 285], [175, 324], [187, 456], [194, 589], [205, 636]], side: 'left', plot: [27, 36], deep: 52, empty: 0.14, damage: [0, 0.5] },
    { id: 'westIn1', line: [[186, 344], [195, 456], [201, 576]], side: 'right', plot: [27, 36], deep: 38, empty: 0.2, damage: [0, 0.5] },
    { id: 'south1', line: [[152, 238], [182, 180], [272, 20]], side: 'left', plot: [27, 36], deep: 42, empty: 0.25, damage: [0, 0.45] },
    { id: 'south2', line: [[142, 236], [174, 176], [262, 14]], side: 'right', plot: [27, 36], deep: 42, empty: 0.25, damage: [0, 0.45] },
    { id: 'high1', line: [[63, 432], [78, 576], [81, 636]], side: 'right', plot: [30, 40], deep: 44, empty: 0.3, damage: [0, 0.4] },
    { id: 'high2', line: [[56, 228], [70, 158], [128, 0]], side: 'right', plot: [30, 42], deep: 46, empty: 0.35, damage: [0, 0.4] },
  ],
  villages: [[[-10, -10], [-10, 650], [330, 650], [540, 650], [560, -10]]],
  open: [[[-10, -10], [730, -10], [730, 650], [-10, 650]]],
  divide: { largest: 0, smallest: 100 },
  mix: { pasture: 3, ploughed: 1 },
  fields: [{ at: [660, 480], use: 'ploughed', whole: true }, { at: [640, 200], use: 'cutHay', whole: true }, { at: [580, 480], use: 'cutHay', whole: true }, { at: [330, 280], use: 'pasture', whole: true }, { at: [330, 500], use: 'pasture', whole: true }, { at: [330, 230], use: 'pasture', whole: true }, { at: [420, 100], use: 'pasture', whole: true }, { at: [230, 100], use: 'pasture', whole: true }, { at: [120, 420], use: 'ploughed', whole: true }, { at: [30, 560], use: 'cutHay', whole: true }, { at: [30, 120], use: 'ploughed', whole: true }],
  woods: [
    // Willow and blackthorn in the bottom, a small oak wood where the ravine begins.
    { outline: [[250, 480], [262, 420], [262, 372], [282, 376], [288, 420], [296, 470], [300, 520], [292, 556], [262, 552], [252, 520]], spacing: 8, kinds: ['willow', 'willow', 'birch'], bushes: 3.4 },
    { outline: [[286, 150], [318, 96], [336, 60], [372, 14], [392, 0], [410, 0], [396, 28], [360, 66], [346, 104], [318, 150], [300, 170]], spacing: 8, kinds: ['willow', 'willow', 'birch', 'oak'], bushes: 3.2 },
    { outline: [[244, 640], [250, 606], [284, 600], [330, 590], [346, 612], [336, 640]], spacing: 6.4, kinds: ['oak', 'oak', 'birch', 'elm'], bushes: 2 },
  ],
  patches: [
    { outline: [[242, 199], [252, 275], [273, 273], [291, 194], [285, 182], [252, 162]], surface: 'shallowWater', soft: 2 },
    { outline: [[256, 268], [280, 270], [276, 332], [254, 330]], surface: 'marsh', soft: 4 }, { outline: [[258, 366], [288, 372], [292, 440], [260, 430]], surface: 'marsh', soft: 5 }, { outline: [[290, 130], [322, 86], [342, 92], [316, 146]], surface: 'marsh', soft: 5 },
    { outline: [[4, 292], [50, 292], [54, 430], [4, 434]], surface: 'courtyard', soft: 3 }, { outline: [[84, 200], [116, 200], [118, 240], [82, 240]], surface: 'courtyard', soft: 2 },
    { outline: [[480, 330], [506, 326], [500, 352], [476, 402], [462, 400]], surface: 'courtyard', soft: 2 },
  ],
  harm: { wrecked: 0.07, hit: 0.09 },
  buildings: [
    // The collective farm: two long cowsheds. The tanks stand between them.
    { id: 'cowshed1', kind: 'barn', at: [14, 326], size: [46, 8.5], front: 90, walls: 'clay', roof: 'thatch', damage: 0.1 },
    { id: 'cowshed2', kind: 'barn', at: [14, 396], size: [46, 8.5], front: 90, walls: 'clay', roof: 'thatch', damage: 0.3 },
    { id: 'granary', kind: 'barn', at: [42, 358], size: [12, 7], front: 270, walls: 'timber', roof: 'tin', damage: 0.1 },
    // The village council in a former landlord's house, the only one of brick.
    { id: 'council', kind: 'manor', at: [100, 212], size: [20, 9], front: 0, storeys: 1, walls: 'brick', roof: 'tin', damage: 0.15 },
    { id: 'windmill', kind: 'shed', at: [586, 452], size: [5.4, 5.4], front: 80, storeys: 3, walls: 'timber', roof: 'tin', damage: 0.35 },
    { id: 'watermill', kind: 'barn', at: [238, 146], size: [10, 6], front: 330, walls: 'timber', roof: 'thatch', damage: 0.4 },
  ],
  dugIn: [],
  trees: [
    { at: [90, 246], kind: 'poplar', crown: 1.8, height: 17 }, { at: [112, 246], kind: 'poplar', crown: 1.8, height: 16 }, { at: [516, 424], kind: 'elm', crown: 3.4, height: 12 },
    { at: [262, 292], kind: 'willow', crown: 3, height: 8 }, { at: [250, 316], kind: 'willow', crown: 2.6, height: 7 }, { at: [280, 212], kind: 'willow', crown: 2.8, height: 8 }, { at: [246, 240], kind: 'willow', crown: 2.8, height: 8 },
  ],
  rows: [
    { line: [[300, 300], [326, 330], [318, 352]], kind: 'bush', every: 6 }, { line: [[408, 468], [388, 456], [368, 466]], kind: 'bush', every: 6 }, { line: [[344, 454], [322, 458], [302, 450]], kind: 'bush', every: 6 }, { line: [[462, 98], [444, 84], [424, 92]], kind: 'bush', every: 6 }, { line: [[402, 80], [380, 88], [356, 76]], kind: 'bush', every: 6 }, { line: [[604, 620], [607, 520], [601, 420], [605, 300], [599, 180]], kind: 'bush', every: 21 },
    { line: [[434, 247], [416, 258], [398, 249]], kind: 'bush', every: 6 }, { line: [[372, 256], [352, 245], [328, 250], [308, 238]], kind: 'bush', every: 6 }, { line: [[446, 174], [428, 163], [404, 170]], kind: 'bush', every: 7 }, { line: [[330, 520], [380, 500], [420, 520]], kind: 'bush', every: 9 },
    { line: [[330, 200], [352, 150], [372, 100]], kind: 'bush', every: 7 }, { line: [[306, 230], [322, 262]], kind: 'bush', every: 7 },
  ],
  props: [
    // Long ricks of straw out in the snow, the only thing between the dark and the gardens.
    ['haystack', 640, 282, 0], ['haystack', 641, 286, 0], ['haystack', 642, 290, 0], ['haystack', 643, 294, 0], ['haystack', 628, 470, 0], ['haystack', 632, 471, 0], ['haystack', 636, 472, 0], ['haystack', 640, 473, 0], ['haystack', 652, 130, 0], ['haystack', 653, 134, 0], ['haystack', 654, 138, 0], ['haystack', 114, 84, 0], ['haystack', 146, 50, 0], ['haystack', 148, 54, 0], ['haystack', 150, 58, 0], ['haystack', 24, 90, 0], ['haystack', 25, 94, 0], ['haystack', 120, 480, 0], ['haystack', 122, 484, 0], ['haystack', 36, 606, 0], ['haystack', 40, 607, 0], ['haystack', 24, 540, 0], ['haystack', 28, 541, 0], ['haystack', 130, 350, 0], ['haystack', 132, 354, 0],
    ['cart', 473, 383, 20], ['haystack', 40, 30], ['cart', 40, 300, 100], ['cart', 32, 420, 200], ['barrel', 36, 344], ['barrel', 37.4, 345], ['barrel', 36.4, 346.4], ['crate', 30, 352, 20], ['crate', 31.4, 353, 60], ['crate', 30.6, 354.4, 10], ['trough', 26, 306, 0], ['trough', 26, 312, 0], ['dungHeap', 8, 362], ['dungHeap', 30, 438],
    ['sandbags', 104, 224, 0], ['bench', 92, 222, 0], ['signpost', 66, 242, 40], ['signpost', 484, 392, 300], ['boat', 250, 190, 40], ['well', 479, 420], ['well', 152, 262], ['well', 366, 374], ['haystack', 352, 508, 0], ['haystack', 356, 509, 0], ['deadHorse', 610, 356, 60], ['deadHorse', 208, 330, 200], ['cart', 516, 304, 80], ['millstone', 232, 154, 0],
  ],
  shelled: [{ at: [500, 330], radius: 110, craters: 26 }, { at: [180, 300], radius: 110, craters: 20 }, { at: [600, 340], radius: 100, craters: 18 }, { at: [60, 330], radius: 90, craters: 16 }],
  places: [
    { id: 'eastEnd', name: 'The eastern street', at: [492, 330], radius: 34, value: 2 },
    { id: 'dam', name: 'The dam', at: [266, 350], radius: 24, value: 2 },
    { id: 'westEnd', name: 'The western street', at: [180, 318], radius: 32, value: 3 },
    { id: 'kolkhoz', name: 'The collective farm', at: [32, 360], radius: 34, value: 1 },
    { id: 'windmillPlace', name: 'The windmill', at: [586, 452], radius: 18, value: 1 },
    { id: 'headPlace', name: 'The head of the ravine', at: [304, 569], radius: 28, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'Out in the snow', outline: [[668, 0], [720, 0], [720, 640], [664, 640], [672, 480], [676, 320], [670, 160]] },
    { role: 'defender', name: 'The western village', outline: [[0, 0], [392, 0], [392, 640], [0, 640]] },
    // Two halves of the eastern street, each with men of its own. They sleep, and the snow begins behind their gardens.
    { role: 'defender', use: 'start', name: 'The eastern street, south', outline: [[424, 0], [572, 0], [572, 200], [575, 300], [424, 300]] },
    { role: 'defender', use: 'start', name: 'The eastern street, north', outline: [[424, 336], [576, 336], [566, 480], [560, 640], [424, 640]] },
  ],
  views: [
    { name: 'far', at: [360, 320], width: 1040 }, { name: 'normal', at: [500, 330], width: 220 }, { name: 'close', at: [500, 372], width: 85 },
    { name: 'dam', at: [262, 340], width: 170 }, { name: 'snow', at: [610, 330], width: 220 }, { name: 'west', at: [180, 330], width: 190 }, { name: 'farm', at: [50, 350], width: 170 }, { name: 'pond', at: [270, 220], width: 180 },
  ],
  approaches: [
    { name: 'Straight over the snow, then the dam', path: [[694, 356], [640, 352], [560, 336], [493, 327], [475, 397], [412, 394], [322, 367], [271, 351], [218, 325], [180, 310]],
      drawback: 'The short way for guns and tanks. Two hundred metres without a bush, and then a dam one cart wide with a trench above its end', vehicles: true },
    { name: 'Around the head of the ravine', path: [[690, 600], [604, 590], [540, 584], [470, 575], [420, 554], [304, 569], [250, 584], [200, 580], [194, 500], [189, 440], [182, 350]],
      drawback: 'Level ground all the way and no climb, but twice as long, and the western street wakes up house by house' },
    { name: 'Down one slope and up the other', path: [[690, 180], [600, 180], [540, 172], [495, 172], [440, 214], [370, 250], [300, 290], [268, 304], [236, 306], [196, 303]],
      drawback: 'Short, but fifteen metres down through deep snow, over a frozen bog, and fifteen metres up towards the muzzles' },
    { name: 'Up the ravine from the south', path: [[694, 40], [600, 30], [540, 16], [507, 8], [440, 30], [385, 24], [330, 104], [286, 160], [262, 160], [247, 156], [214, 151], [192, 186], [164, 262]],
      drawback: 'Hidden from both streets for most of the way. But it is the longest, and in the bottom one more shot from the rim is one too many' },
  ],
  longViews: [
    { name: 'Down the ravine, along the brook', from: [290, 90], radius: 190 },
    { name: 'The northern slope of the ravine', from: [330, 560], radius: 130 },
    { name: 'The snow in the east', from: [620, 320], radius: 330 },
    { name: 'From rim to rim over the ravine', from: [300, 300], radius: 190 },
    { name: 'The high road on the plateau', from: [60, 320], radius: 330 },
    { name: 'Along the eastern gardens', from: [540, 320], radius: 330 },
  ],
  bare: [{ name: 'The snow in the east', outline: [[560, -5], [725, -5], [725, 645], [552, 645]] }],
};

export const build = (): BattleMap => compose(plan);
