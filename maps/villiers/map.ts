import { compose } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * Villiers-Fossard, 29 June 1944. No gate leads where you want to go: see NOTES.md for sources, what is real and what is invented.
 * North is up. The Americans come from the north, over the stream. Every field is a room of its own.
 */
export const plan: MapPlan = {
  id: 'villiers', name: 'Villiers-Fossard', width: 560, height: 600, seed: 2906, season: 'summer',
  ground: {
    step: 40, base: 55, rough: 0.3,
    heights: [
      [81.6, 81.3, 83.0, 84.2, 87.9, 92.6, 96.0, 98.9, 100.6, 101.8, 103.8, 105.4, 104.8, 103.4, 103.1],
      [81.4, 79.9, 81.7, 84.4, 88.9, 92.8, 95.7, 98.7, 100.6, 102.2, 103.2, 103.4, 102.9, 101.6, 100.4],
      [80.1, 79.2, 81.0, 84.1, 88.4, 91.9, 95.2, 98.2, 100.4, 101.9, 102.1, 101.6, 101.0, 99.2, 97.5],
      [78.6, 79.9, 82.7, 85.2, 88.1, 91.3, 94.8, 97.7, 99.7, 101.0, 101.4, 100.6, 99.3, 98.0, 96.6],
      [77.5, 81.2, 85.0, 87.0, 88.6, 91.1, 94.0, 96.4, 98.2, 99.6, 100.5, 99.8, 98.4, 97.5, 96.2],
      [77.1, 81.7, 85.7, 87.6, 88.8, 90.9, 92.9, 95.0, 96.9, 97.9, 99.2, 99.5, 97.9, 96.4, 95.4],
      [75.4, 80.6, 85.0, 87.2, 88.7, 90.6, 92.2, 94.3, 96.2, 96.4, 97.3, 98.1, 96.6, 95.0, 94.0],
      [72.4, 77.3, 82.8, 85.7, 88.2, 90.0, 90.4, 91.9, 93.9, 93.9, 94.0, 94.1, 92.6, 91.6, 89.8],
      [70.9, 73.9, 79.5, 83.5, 87.1, 88.5, 88.4, 89.1, 91.2, 91.6, 90.5, 88.4, 85.7, 84.2, 82.9],
      [72.2, 72.3, 75.9, 80.6, 83.7, 83.8, 84.3, 85.4, 87.4, 87.9, 85.5, 81.1, 78.0, 76.5, 78.1],
      [74.1, 71.3, 71.8, 74.7, 75.5, 74.5, 75.3, 77.2, 79.2, 79.4, 77.3, 74.5, 73.8, 74.6, 79.0],
      [74.9, 69.9, 67.5, 68.1, 68.7, 69.1, 70.1, 70.8, 71.8, 71.6, 71.8, 73.1, 75.7, 78.4, 82.6],
      [73.2, 67.5, 64.6, 66.8, 70.7, 73.8, 75.1, 74.5, 73.8, 72.9, 73.7, 76.7, 80.6, 83.7, 86.4],
      [70.3, 65.7, 64.9, 70.0, 76.2, 80.4, 82.6, 82.3, 80.2, 77.6, 77.1, 80.0, 84.1, 87.7, 89.7],
      [66.2, 65.4, 68.3, 74.7, 80.9, 84.8, 87.0, 87.5, 86.0, 83.1, 80.9, 82.8, 86.3, 89.6, 91.3],
      [63.0, 66.7, 73.1, 78.7, 83.5, 87.1, 89.2, 90.4, 89.9, 87.7, 85.4, 85.5, 86.9, 89.2, 90.9],
    ],
    folds: [{ path: [[590, 362], [520, 392], [480, 405], [440, 419], [400, 436], [350, 446], [300, 447], [240, 441], [180, 446], [130, 458], [94, 474], [88, 496], [84, 522], [66, 546], [32, 576], [0, 612]], depth: 1.6, width: 16 }],
  },
  roads: [
    { id: 'millRoad', points: [[-3, 508], [45, 499], [80, 476], [99, 453], [130, 430], [161, 410], [208, 392], [252, 379], [272, 360], [289, 339]], surface: 'dirtRoad', width: 4, traffic: 0.6, sunken: 0.9, hedges: 'both', hedge: { height: 3.8, trees: 9 } },
    { id: 'villageStreet', points: [[289, 339], [301, 327], [313, 313], [326, 290], [337, 268]], surface: 'dirtRoad', width: 4.4, traffic: 0.6 },
    { id: 'abbeyRoad', points: [[563, 473], [533, 437], [510, 430], [492, 428], [467, 418], [423, 392], [406, 396], [375, 404], [341, 395], [308, 359], [289, 339]], surface: 'dirtRoad', width: 4, traffic: 0.5, sunken: 0.8, hedges: 'both', hedge: { height: 3.8, trees: 9 } },
    { id: 'westRoad', points: [[99, 453], [76, 400], [61, 361], [66, 340], [55, 302], [19, 250], [11, 215], [25, 169], [52, 121], [60, 98], [83, 75]], surface: 'dirtRoad', width: 3.8, traffic: 0.4, hedges: 'both', hedge: { height: 3.8, trees: 9 } },
    { id: 'southWestRoad', points: [[337, 268], [308, 259], [281, 237], [235, 199], [140, 122], [83, 75], [36, 26], [15, -3]], surface: 'dirtRoad', width: 4.4, traffic: 0.6, hedges: 'both' },
    { id: 'southRoad', points: [[337, 268], [338, 243], [330, 198], [324, 172], [332, 126], [344, 66], [338, -3]], surface: 'dirtRoad', width: 4, traffic: 0.5, hedges: 'both', hedge: { height: 3.8 } },
    { id: 'eastRoad', points: [[337, 268], [387, 272], [460, 261], [540, 250], [563, 243]], surface: 'dirtRoad', width: 4.2, traffic: 0.5, hedges: 'both' },
    // Straight down to the ford and up again. Everybody sees at once that this is the way. So did the Germans.
    { id: 'fordLane', points: [[402, 603], [380, 583], [374, 540], [362, 500], [352, 460], [347, 444], [343, 420], [341, 395]], surface: 'mud', width: 3.6, traffic: 0.4, sunken: 1.6, hedges: 'both', hedge: { height: 4.2, trees: 12 } },
    { id: 'millTrack', points: [[80, 476], [103, 489], [103, 523], [84, 552], [68, 572], [44, 603]], surface: 'track', width: 3.4, traffic: 0.4, hedges: 'right' },
    { id: 'northLane', points: [[103, 523], [160, 540], [230, 552], [300, 556], [374, 540]], surface: 'track', width: 3.4, traffic: 0.7, hedges: 'both', hedge: { height: 3.6 } },
    { id: 'northEastLane', points: [[374, 540], [430, 530], [490, 520], [563, 526]], surface: 'track', width: 3.4, traffic: 0.6, hedges: 'both', hedge: { height: 3.6 } },
    { id: 'backLane', points: [[235, 199], [222, 240], [196, 290], [180, 340], [161, 410]], surface: 'track', width: 3.2, traffic: 0.2, sunken: 0.9, hedges: 'both', hedge: { height: 4, trees: 10 }, vehicles: false },
    { id: 'orchardLane', points: [[460, 261], [452, 310], [440, 350], [423, 392]], surface: 'track', width: 3.2, traffic: 0.2, hedges: 'both', hedge: { height: 3.8 } },
  ],
  lines: [
    // The lip of the ravine, first on the American side, then on the German.
    { id: 'northLip', points: [[116, 486], [180, 492], [250, 496], [310, 492], [358, 490]], height: 3.8 },
    { id: 'northLip2', points: [[368, 486], [430, 474], [490, 462], [540, 448]], height: 3.8 },
    { id: 'southLip', points: [[222, 394], [270, 404], [312, 402], [338, 404]], height: 4.2, width: 4 },
    { id: 'inner1', points: [[170, 372], [210, 356], [262, 362]], height: 4.2 },
    { id: 'inner2', points: [[196, 290], [240, 300], [270, 324]], height: 4 },
    { id: 'inner3', points: [[346, 330], [390, 316], [448, 322]], height: 4.2 },
    { id: 'inner4', points: [[448, 340], [500, 344], [560, 330]], height: 4 },
    { id: 'inner5', points: [[64, 380], [110, 372], [168, 384]], height: 4 },
    { id: 'inner6', points: [[56, 300], [110, 292], [190, 300]], height: 4 },
    { id: 'south1', points: [[330, 196], [400, 190], [470, 196], [560, 186]], height: 3.8 },
    { id: 'south2', points: [[20, 232], [90, 226], [150, 214], [222, 232]], height: 3.8 },
    { id: 'south3', points: [[150, 128], [230, 120], [330, 126]], height: 3.8 },
    { id: 'churchWall', kind: 'stoneWall', straight: true, points: [[314, 330], [330, 372], [362, 362], [352, 326], [330, 322]], height: 1.5 },
    { id: 'farmWall', kind: 'stoneWall', straight: true, points: [[366, 306], [364, 284], [404, 286]], height: 1.7 },
    { id: 'durantWall', kind: 'stoneWall', straight: true, points: [[56, 344], [30, 348], [26, 312], [54, 308]], height: 1.6 },
    { id: 'brook', kind: 'stream', points: [[560, 372], [520, 392], [480, 405], [440, 419], [400, 436], [350, 446], [300, 447], [240, 441], [180, 446], [130, 458], [96, 472], [88, 496], [84, 522], [66, 546], [32, 576], [8, 600]], curved: true, width: 2, height: 0.7 },
  ],
  streets: [
    { id: 'upper', line: [[262, 366], [285, 338], [307, 313], [320, 290]], side: 'right', front: [8, 12], deep: [6.5, 8], between: [1, 6], empty: 0.2, damage: [0.3, 0.95], plot: 22 },
    { id: 'southWestN', line: [[318, 267.5], [305, 263.5], [278, 241], [246, 214]], side: 'right', front: [8, 13], deep: [6.5, 8], between: [2, 8], empty: 0.2, damage: [0.2, 0.8], plot: 22 },
    { id: 'southWestS', line: [[326, 260], [310, 255], [284, 233], [250, 205]], side: 'left', front: [8, 13], deep: [6.5, 8], between: [2, 10], empty: 0.25, damage: [0.2, 0.8], plot: 22 },
    { id: 'eastS', line: [[346, 264], [387, 267], [436, 260]], side: 'right', front: [9, 13], deep: [6.5, 8], between: [3, 10], empty: 0.2, damage: [0.2, 0.7], plot: 24 },
  ],
  villages: [[[262, 380], [304, 372], [364, 372], [410, 316], [444, 280], [440, 240], [344, 240], [330, 226], [296, 226], [240, 194], [224, 214], [262, 256], [286, 290], [256, 340]]],
  // Small closed fields, thick banks, and gates only towards the lanes.
  divide: { largest: 2700, smallest: 950, hedge: { width: 3.8, height: 4 } },
  openings: 'few',
  mix: { pasture: 5, meadow: 2, orchard: 3.4, oldOrchard: 2.6, wheat: 0.3, cutHay: 0.7, crops: 0.7 },
  fields: [{ at: [390, 336], use: 'oldOrchard' }, { at: [300, 424], use: 'pasture' }, { at: [250, 470], use: 'pasture' }],
  woods: [
    { outline: [[120, 470], [180, 460], [240, 456], [300, 462], [340, 458], [338, 434], [300, 430], [240, 424], [180, 428], [132, 440]], spacing: 5.4, kinds: ['willow', 'willow', 'oak', 'birch'], bushes: 3 },
    { outline: [[362, 456], [420, 440], [480, 424], [540, 398], [560, 388], [560, 360], [520, 376], [470, 388], [430, 402], [390, 420], [360, 432]], spacing: 5.4, kinds: ['willow', 'willow', 'oak', 'birch'], bushes: 3 },
  ],
  patches: [
    { outline: [[366, 284], [402, 286], [400, 312], [368, 308]], surface: 'courtyard', soft: 1.5 },
    { outline: [[30, 312], [54, 310], [54, 342], [32, 344]], surface: 'courtyard', soft: 1.5 },
    { outline: [[38, 586], [62, 568], [76, 548], [74, 532], [62, 538], [46, 560], [28, 572]], surface: 'shallowWater', soft: 1.5 },
    { outline: [[46, 504], [66, 496], [74, 510], [60, 522], [46, 518]], surface: 'courtyard', soft: 1.5 },
    { outline: [[418, 556], [446, 552], [450, 576], [422, 580]], surface: 'courtyard', soft: 2 },
  ],
  harm: { wrecked: 0.24, hit: 0.15 },
  buildings: [
    { id: 'church', kind: 'church', at: [339, 347], size: [22, 9], front: 196, damage: 0.4 },
    { id: 'mairie', kind: 'manor', alone: true, at: [350, 283], size: [14, 8], front: 200, storeys: 2, damage: 0.35 },
    { id: 'villageFarm', kind: 'farmhouse', at: [386, 306], size: [18, 7.5], front: 176, damage: 0.3 },
    { id: 'villageBarn', kind: 'barn', at: [408, 298], size: [20, 8.5], front: 268, damage: 0.45 },
    { id: 'durantFarm', kind: 'farmhouse', at: [36, 328], size: [18, 7], front: 92, damage: 0.25 },
    { id: 'durantBarn', kind: 'barn', at: [84, 334], size: [22, 8], front: 268, damage: 0.35 },
    { id: 'mill', kind: 'house', at: [58, 510], size: [14, 9], front: 150, storeys: 3, damage: 0.3 },
    { id: 'millShed', kind: 'shed', at: [40, 522], size: [8, 5], front: 80, damage: 0.2 },
    { id: 'northFarm', kind: 'farmhouse', at: [434, 584], size: [16, 7], front: 176, damage: 0.2 },
    { id: 'northBarn', kind: 'barn', at: [414, 566], size: [18, 8], front: 84, damage: 0.3 },
    { id: 'southWestFarm', kind: 'farmhouse', at: [76, 180], size: [17, 7], front: 180, damage: 0.15 },
    { id: 'southWestBarn', kind: 'barn', at: [56, 166], size: [18, 8], front: 92, damage: 0.2 },
    { id: 'southHouse', kind: 'house', at: [356, 152], size: [12, 7], front: 274, damage: 0.3 },
    { id: 'eastFarm', kind: 'farmhouse', at: [512, 274], size: [16, 7], front: 188, damage: 0.2 },
    { id: 'eastBarn', kind: 'barn', at: [532, 282], size: [16, 8], front: 98, damage: 0.3 },
  ],
  gaps: [
    // From the lanes into the rooms beside them.
    { at: [356, 484] }, { at: [368, 508] }, { at: [346, 430], kind: 'hole' }, { at: [190, 402] }, { at: [240, 386], kind: 'hole' }, { at: [430, 398], kind: 'hole' }, { at: [470, 424] }, { at: [300, 552] }, { at: [450, 522] }, { at: [180, 540] },
    { at: [188, 320] }, { at: [206, 270], kind: 'hole' }, { at: [446, 330] }, { at: [456, 290], kind: 'hole' }, { at: [70, 390] }, { at: [30, 262] }, { at: [336, 370], kind: 'hole' }, { at: [320, 326] }, { at: [366, 296], kind: 'hole' }, { at: [42, 346], kind: 'hole' },
  ],
  dugIn: [
    { at: [250, 392], long: 16 }, { at: [310, 394], long: 16 }, { at: [366, 398], long: 12 }, { at: [210, 348], long: 14 }, { at: [420, 312], long: 14 }, { at: [240, 292], long: 14 }, { at: [120, 366], long: 14 }, { at: [500, 336], long: 14 },
    { at: [400, 182], long: 14 }, { at: [100, 284], long: 14 },
  ],
  paths: [[[326, 334], [334, 338], [350, 330]], [[60, 506], [72, 492]]],
  rows: [{ line: [[80, 566], [106, 532]], kind: 'poplar', every: 6 }],
  trees: [
    { at: [322, 352], kind: 'pine', crown: 2.6, height: 10 }, { at: [346, 362], kind: 'pine', crown: 2.4, height: 9 }, { at: [382, 296], kind: 'elm', crown: 4.4, height: 14 }, { at: [44, 336], kind: 'oak', crown: 4.6, height: 13 }, { at: [36, 584], kind: 'willow' }, { at: [78, 540], kind: 'willow' }, { at: [48, 560], kind: 'willow' },
  ],
  props: [
    ...[[322, 338], [324.4, 338.4], [326.8, 338.8], [328, 362], [330.4, 362], [332.8, 361.6], [350, 356], [352.4, 355.4], [354, 340]].map(([x, y]): [string, number, number, number] => ['grave', x!, y!, 0]),
    ['calvary', 326, 260, 30], ['signpost', 343, 262, 100], ['well', 376, 296], ['cart', 392, 294, 60], ['dungHeap', 372, 290], ['well', 48, 318], ['cart', 44, 340, 100], ['dungHeap', 34, 316], ['millstone', 48, 512, 0], ['millstone', 46, 514, 0], ['cart', 68, 516, 130],
    ['deadCow', 300, 418, 30], ['deadCow', 260, 474, 120], ['deadCow', 270, 480, 200], ['deadCow', 440, 480, 60], ['haystack', 130, 566], ['haystack', 500, 560], ['crate', 428, 560, 10], ['crate', 430, 562, 50], ['crate', 428, 564, 80], ['grave', 440, 560, 0], ['grave', 442.4, 560, 0], ['grave', 444.8, 560, 0],
    ['washingLine', 420, 246, 80], ['woodpile', 84, 192, 0], ['well', 66, 174], ['sandbags', 336, 382, 0],
  ],
  shelled: [
    { at: [300, 400], radius: 90, craters: 60 }, { at: [320, 320], radius: 70, craters: 34 }, { at: [220, 370], radius: 70, craters: 24 }, { at: [420, 390], radius: 80, craters: 26 }, { at: [90, 420], radius: 60, craters: 16 }, { at: [360, 500], radius: 80, craters: 18 },
  ],
  places: [
    { id: 'church-place', name: 'The church', at: [334, 338], radius: 28, value: 2 },
    { id: 'crossroads', name: 'The crossroads', at: [337, 270], radius: 24, value: 3 },
    { id: 'durant', name: 'Hôtel Durant', at: [58, 330], radius: 32, value: 2 },
    { id: 'ford', name: 'The ford', at: [348, 446], radius: 20, value: 1 },
    { id: 'mill-place', name: 'The mill', at: [66, 502], radius: 26, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'North of the stream', outline: [[0, 540], [70, 540], [110, 512], [180, 498], [300, 500], [400, 490], [480, 474], [560, 466], [560, 600], [0, 600]] },
    { role: 'defender', name: 'The village and its fields', outline: [[0, 0], [560, 0], [560, 352], [500, 370], [430, 384], [380, 408], [340, 404], [300, 408], [230, 400], [160, 402], [90, 420], [40, 420], [0, 410]] },
    { role: 'defender', name: 'The road from Saint-Lô', outline: [[312, 0], [364, 0], [364, 24], [312, 24]] },
  ],
  views: [
    { name: 'far', at: [280, 300], width: 900 }, { name: 'normal', at: [320, 380], width: 210 }, { name: 'close', at: [330, 344], width: 80 },
    { name: 'ford', at: [350, 446], width: 120 }, { name: 'mill', at: [70, 500], width: 130 }, { name: 'durant', at: [60, 330], width: 120 }, { name: 'rooms', at: [230, 330], width: 180 },
  ],
  approaches: [
    { name: 'Down the lane and over the ford', path: [[378, 570], [374, 540], [362, 500], [352, 460], [347, 444], [343, 420], [341, 395], [334, 350]],
      drawback: 'The straight way, deep and hidden, and exactly where every German gun is laid', vehicles: true },
    { name: 'The mill road', path: [[20, 505], [45, 499], [80, 476], [99, 453], [161, 410], [208, 392], [252, 379], [289, 339]],
      drawback: 'The only firm ground for tanks, but once in it nobody can turn or leave it for two hundred metres', vehicles: true },
    { name: 'Straight through the hedges', path: [[250, 520], [250, 470], [255, 420], [240, 370], [240, 330], [280, 300], [330, 270]],
      drawback: 'Nobody expects you there, but no gate leads that way: every bank costs explosives, a tank or half a minute without cover', closed: true },
    { name: 'Around by Hôtel Durant', path: [[99, 453], [76, 400], [61, 361], [66, 340], [55, 302], [19, 250], [11, 215], [25, 169], [52, 121], [60, 98], [83, 75], [140, 122], [235, 199], [281, 237], [330, 266]],
      drawback: 'Comes into the back of the village on firm ground, but it is twice as long, starts on the mill road, and the farm must be taken first', vehicles: true },
  ],
  longViews: [
    { name: 'Over the ravine at the mill', from: [100, 480], radius: 70 },
    { name: 'From lip to lip over the ravine', from: [310, 500], radius: 90 },
    { name: 'The slope beyond the stream in the north-east', from: [500, 450], radius: 70 },
  ],
};

export const build = (): BattleMap => compose(plan);
