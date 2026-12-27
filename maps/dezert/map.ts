import { compose } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * Le Dézert, 11 July 1944. Three lanes and two guns: see NOTES.md for sources, what is real and what is invented.
 * North is up. The Germans come from the south before dawn, tanks first. The Americans hold the village on the highway.
 */
export const plan: MapPlan = {
  id: 'dezert', name: 'Le Dézert', width: 680, height: 600, seed: 1107, season: 'summer',
  ground: {
    step: 40, rough: 0.3,
    heights: [
      [22.0, 22.2, 22.0, 22.0, 22.2, 21.9, 21.0, 20.0, 18.9, 17.7, 17.1, 16.4, 15.1, 13.4, 12.3, 12.0, 12.3, 12.9],
      [23.8, 24.2, 24.2, 23.9, 23.6, 23.8, 23.4, 22.3, 20.7, 19.4, 18.8, 17.7, 16.1, 14.3, 13.0, 12.6, 12.7, 13.4],
      [25.8, 26.6, 26.6, 26.2, 25.7, 25.7, 25.4, 24.2, 22.6, 21.4, 20.9, 19.5, 17.3, 15.3, 14.1, 14.0, 14.1, 14.4],
      [28.0, 28.9, 29.0, 28.6, 28.3, 28.2, 27.8, 26.5, 25.1, 23.9, 22.9, 21.5, 19.4, 17.4, 16.0, 15.5, 14.9, 14.7],
      [30.1, 30.8, 31.1, 31.2, 30.9, 30.8, 30.4, 29.0, 27.6, 26.3, 24.8, 23.1, 21.6, 20.0, 18.1, 16.6, 15.2, 14.2],
      [31.2, 31.9, 32.7, 33.2, 32.8, 32.4, 31.8, 30.4, 28.8, 27.6, 26.5, 24.9, 23.6, 22.3, 20.4, 18.7, 17.1, 15.4],
      [30.7, 32.2, 33.6, 33.9, 33.3, 32.6, 32.2, 31.2, 29.7, 28.7, 28.1, 27.0, 25.6, 24.3, 23.2, 22.5, 21.1, 18.8],
      [30.0, 32.1, 33.8, 33.7, 32.6, 32.2, 32.5, 32.0, 30.8, 30.0, 29.6, 28.7, 27.3, 26.0, 25.8, 26.1, 25.1, 22.5],
      [30.2, 31.8, 32.9, 32.7, 31.8, 31.7, 32.3, 32.3, 31.5, 30.8, 30.3, 29.5, 28.1, 26.8, 27.2, 27.9, 27.6, 25.7],
      [30.0, 31.0, 31.3, 31.0, 30.6, 30.5, 31.2, 31.8, 31.4, 31.0, 30.5, 29.8, 28.5, 27.5, 27.6, 28.5, 28.6, 28.0],
      [28.7, 29.4, 29.8, 29.6, 29.4, 29.3, 30.0, 30.9, 31.2, 31.5, 31.4, 30.7, 29.8, 28.9, 28.6, 29.3, 29.7, 29.9],
      [27.9, 28.0, 28.5, 28.9, 29.1, 29.2, 29.7, 30.5, 31.3, 32.1, 32.4, 32.2, 31.9, 31.1, 30.3, 30.6, 31.1, 31.2],
      [27.6, 27.4, 27.5, 28.3, 29.3, 29.8, 30.3, 30.5, 31.3, 32.3, 32.9, 33.5, 33.8, 33.5, 32.6, 32.3, 32.6, 32.6],
      [27.4, 27.2, 27.3, 28.2, 29.4, 30.3, 30.8, 30.9, 31.4, 32.5, 33.4, 34.4, 35.0, 35.4, 34.9, 34.3, 34.8, 35.0],
      [28.2, 27.8, 27.9, 29.0, 30.3, 31.4, 31.8, 31.7, 32.0, 32.9, 34.2, 35.2, 35.9, 36.8, 36.8, 36.6, 37.3, 37.5],
      [29.1, 28.9, 29.2, 30.3, 31.8, 33.0, 33.0, 32.5, 32.5, 33.4, 34.9, 35.9, 36.8, 38.0, 38.2, 38.6, 39.5, 39.5],
    ],
    folds: [{ path: [[500, -30], [528, 12], [562, 57], [618, 104], [654, 138], [700, 192]], depth: 1.4, width: 26 }],
  },
  roads: [
    { id: 'highway', points: [[-3, 57], [104, 129], [200, 193], [293, 255], [353, 290], [392, 313], [422, 328], [483, 358], [538, 379], [628, 414], [683, 437]], surface: 'pavedRoad', width: 5.4, traffic: 0.8, hedges: 'both', hedge: { height: 2.6 } },
    { id: 'southRoad', points: [[104, 129], [126, 84], [151, 34], [166, -3]], surface: 'dirtRoad', width: 4.4, traffic: 0.6, hedges: 'both' },
    { id: 'westStreet', points: [[104, 129], [88, 177], [81, 249], [76, 280], [63, 310], [65, 330], [75, 351], [58, 368], [32, 408], [11, 425], [-3, 427]], surface: 'dirtRoad', width: 4.2, traffic: 0.4, hedges: 'both' },
    { id: 'gardenStreet', points: [[75, 351], [140, 349], [212, 345], [263, 347], [288, 349], [353, 337], [379, 328], [392, 313]], surface: 'dirtRoad', width: 4.2, traffic: 0.4, hedges: 'both' },
    { id: 'churchRoad', points: [[422, 328], [416, 362], [418, 386], [442, 472], [454, 515], [456, 546], [461, 603]], surface: 'dirtRoad', width: 4.6, traffic: 0.8, hedges: 'both' },
    { id: 'middleLane', points: [[372, -3], [366, 60], [380, 120], [392, 180], [388, 238], [378, 282], [376, 304]], surface: 'mud', width: 4, traffic: 0.3, sunken: 1.4, hedges: 'both', hedge: { height: 4, trees: 11 } },
    { id: 'eastLane', points: [[606, -3], [590, 60], [572, 128], [576, 200], [557, 262], [552, 330], [546, 382]], surface: 'mud', width: 4, traffic: 0.3, sunken: 1.1, hedges: 'both', hedge: { height: 3.8, trees: 10 } },
    { id: 'gapLane', points: [[21, 418], [44, 470], [110, 520], [200, 530], [300, 520], [380, 522], [454, 515]], surface: 'track', width: 3.4, traffic: 0.2, hedges: 'both' },
    { id: 'forgeStreet', points: [[628, 414], [633, 381], [639, 340], [650, 325], [683, 326]], surface: 'dirtRoad', width: 4.2, traffic: 0.5, hedges: 'both' },
    { id: 'backLane', points: [[416, 366], [474, 385], [530, 398], [536, 379]], surface: 'track', width: 3.2, traffic: 0.4 },
  ],
  lines: [
    // South: where the Germans form up, then the fields between the lanes.
    { id: 'formUp', points: [[0, 74], [60, 70], [122, 80]], height: 3.4 },
    { id: 'formUp2', points: [[140, 78], [240, 98], [364, 96]], height: 3.6 },
    { id: 'formUp3', points: [[378, 100], [470, 96], [578, 92]], height: 3.4 },
    // The American outpost hedge and main hedge.
    { id: 'outposts', points: [[104, 160], [150, 168], [205, 190]], height: 3.4 },
    { id: 'outposts2', points: [[232, 212], [310, 192], [386, 188]], height: 3.6 },
    { id: 'outposts3', points: [[398, 190], [480, 186], [570, 190]], height: 3.6 },
    { id: 'mainHedge', points: [[394, 246], [470, 256], [552, 268]], height: 3.8 },
    { id: 'mainHedge2', points: [[312, 262], [350, 250], [384, 252]], height: 3.6 },
    { id: 'eastFields', points: [[574, 196], [630, 210], [680, 204]], height: 3.4 },
    { id: 'eastFields2', points: [[554, 300], [600, 306], [644, 326]], height: 3.4 },
    // The gap in the west and north-west.
    { id: 'gapHedge1', points: [[0, 252], [40, 256], [80, 252]], height: 3 },
    { id: 'gapHedge2', points: [[84, 236], [160, 240], [250, 230]], height: 3.6 },
    { id: 'gapHedge3', points: [[60, 440], [150, 436], [240, 430], [330, 436], [428, 424]], height: 3.6 },
    { id: 'northHedge', points: [[446, 486], [530, 480], [610, 490], [680, 482]], height: 3.4 },
    { id: 'churchWall', kind: 'stoneWall', straight: true, points: [[372, 346], [374, 382], [410, 386], [410, 352]], height: 1.4 },
    { id: 'churchWall2', kind: 'stoneWall', straight: true, points: [[372, 346], [396, 342], [408, 346]], height: 1.4 },
    { id: 'forgeWall', kind: 'stoneWall', straight: true, points: [[644, 352], [672, 350], [674, 386], [646, 392]], height: 1.6 },
    { id: 'brook', kind: 'stream', points: [[494, 0], [527, 12], [562, 57], [606, 95], [644, 127], [680, 172]], curved: true, width: 1.8, height: 0.6 },
    { id: 'wireSouth', kind: 'wire', straight: true, points: [[300, 176], [372, 172]] },
  ],
  streets: [
    { id: 'highNorth', line: [[298, 263], [350.8, 293.9], [379, 310.5]], side: 'left', front: [8, 13], deep: [7, 8.5], between: [1, 6], empty: 0.2, damage: [0.1, 0.7], plot: 26 },
    { id: 'highSouth', line: [[298, 253], [355, 286], [372, 296.2]], side: 'right', front: [8, 13], deep: [7, 8.5], between: [1, 7], empty: 0.25, damage: [0.1, 0.7], plot: 26 },
    { id: 'highSouth2', line: [[384, 303.5], [394, 309], [424, 324], [485, 354], [534, 372.5]], side: 'right', front: [7, 12], deep: [7, 8.5], between: [0, 3], empty: 0.15, damage: [0.1, 0.8], plot: 28 },
    { id: 'highNorth2', line: [[428, 335], [481, 361.8], [529, 380]], side: 'left', front: [7, 12], deep: [7, 8], between: [0, 3], empty: 0.15, damage: [0.1, 0.7], plot: 17 },
    { id: 'highEast', line: [[562, 392.6], [620, 415]], side: 'left', front: [8, 13], deep: [7, 8], between: [2, 8], empty: 0.25, damage: [0.1, 0.6], plot: 26 },
    { id: 'gardenNorth', line: [[350, 341.5], [290, 353], [262, 350.5], [214, 348.5]], side: 'right', front: [9, 14], deep: [6.5, 7.5], between: [4, 12], empty: 0.2, damage: [0.1, 0.5], plot: 28 },
    { id: 'westHouses', line: [[92.5, 182], [86, 249]], side: 'right', front: [10, 15], deep: [6.5, 7.5], between: [6, 16], empty: 0.2, damage: [0.1, 0.5], plot: 26 },
  ],
  villages: [[[290, 236], [292, 290], [210, 350], [350, 366], [372, 392], [424, 392], [540, 412], [640, 440], [652, 330], [612, 390], [545, 350], [420, 296], [300, 232]]],
  divide: { largest: 5200, smallest: 1800 },
  mix: { pasture: 5, meadow: 2.6, orchard: 2.4, oldOrchard: 1.4, wheat: 1, cutHay: 1, crops: 0.8 },
  fields: [
    { at: [620, 60], use: 'meadow' }, { at: [540, 60], use: 'meadow' }, { at: [640, 170], use: 'pasture' }, { at: [330, 130], use: 'pasture' }, { at: [460, 140], use: 'cutHay' },
    { at: [170, 120], use: 'pasture' }, { at: [270, 150], use: 'pasture' }, { at: [40, 180], use: 'wheat' },
  ],
  patches: [
    { outline: [[384, 316], [396, 314], [414, 324], [418, 334], [412, 342], [396, 340], [388, 330]], surface: 'pavedRoad', soft: 0.6 },
    { outline: [[646, 354], [670, 352], [672, 384], [648, 388]], surface: 'courtyard', soft: 1.5 },
    { outline: [[128, 372], [160, 370], [162, 398], [130, 400]], surface: 'courtyard', soft: 2 },
    { outline: [[250, 552], [282, 552], [284, 576], [252, 578]], surface: 'courtyard', soft: 2 },
    { outline: [[578, 60], [600, 64], [606, 86], [584, 84]], surface: 'marsh', soft: 4 },
    { outline: [[610, 90], [650, 110], [664, 150], [630, 140]], surface: 'marsh', soft: 6 },
    { outline: [[504, 8], [530, 4], [556, 40], [536, 44]], surface: 'marsh', soft: 5 },
  ],
  harm: { wrecked: 0.13, hit: 0.13 },
  buildings: [
    { id: 'church', kind: 'church', at: [391, 364], size: [24, 9], front: 172, damage: 0.2 },
    { id: 'townHall', kind: 'manor', alone: true, at: [361, 344.5], size: [13, 8], front: 199, storeys: 3, damage: 0.2 },
    { id: 'forge', kind: 'factory', at: [660, 382], size: [16, 8], front: 170, storeys: 1, damage: 0.3 },
    { id: 'forgeHouse', kind: 'house', at: [656, 360], size: [13, 7], front: 175, damage: 0.2 },
    { id: 'westFarm', kind: 'farmhouse', at: [145, 366], size: [17, 7], front: 0, damage: 0.15 },
    { id: 'westBarn', kind: 'barn', at: [168, 384], size: [20, 8.5], front: 272, damage: 0.2 },
    { id: 'westStable', kind: 'barn', at: [146, 404], size: [18, 7], front: 178 },
    { id: 'crossInn', kind: 'house', at: [121, 152], size: [11, 8], front: 146, storeys: 2, damage: 0.4 },
    { id: 'laneBarn', kind: 'barn', at: [410, 226], size: [16, 8], front: 268, damage: 0.35 },
    { id: 'northFarm', kind: 'farmhouse', at: [266, 580], size: [17, 7], front: 180 },
    { id: 'northBarn', kind: 'barn', at: [244, 562], size: [18, 8], front: 90 },
    { id: 'southFarm', kind: 'farmhouse', at: [246, 48], size: [16, 7], front: 176, damage: 0.2 },
    { id: 'southBarn', kind: 'barn', at: [266, 36], size: [18, 8], front: 268, damage: 0.2 },
    { id: 'brookBarn', kind: 'barn', at: [632, 236], size: [14, 7], front: 230, damage: 0.4 },
  ],
  gaps: [
    { at: [60, 71] }, { at: [200, 90] }, { at: [310, 97] }, { at: [430, 98] }, { at: [520, 94] },
    // Gates where a gun can look into a lane from the side.
    { at: [380, 206], width: 4.4 }, { at: [396, 212], width: 4.4 }, { at: [570, 214], width: 4.4 }, { at: [560, 246], width: 4.4 }, { at: [260, 238], width: 4.4 }, { at: [180, 174], width: 4.4 },
    { at: [160, 170] }, { at: [330, 190], kind: 'hole' }, { at: [440, 188] }, { at: [520, 187], kind: 'hole' }, { at: [430, 250] }, { at: [510, 262] }, { at: [336, 254] },
    { at: [140, 239] }, { at: [200, 435] }, { at: [380, 430] }, { at: [560, 482] }, { at: [391, 384], kind: 'hole' }, { at: [409, 370] },
  ],
  dugIn: [
    { at: [350, 194], long: 16 }, { at: [440, 192], long: 16 }, { at: [530, 192], long: 14 }, { at: [430, 256], long: 16 }, { at: [500, 266], long: 16 }, { at: [336, 260], long: 14 }, { at: [180, 184], long: 12 },
    { at: [200, 442], long: 12 }, { at: [624, 214], long: 12 },
  ],
  paths: [[[404, 336], [402, 350], [391, 356]], [[145, 372], [152, 386], [146, 398]]],
  rows: [
    { line: [[112, 141], [196, 197]], kind: 'elm', every: 13 }, { line: [[210, 207], [290, 260]], kind: 'elm', every: 14 }, { line: [[600, 108], [660, 164]], kind: 'poplar', every: 8 },
  ],
  trees: [
    { at: [400, 334], kind: 'elm', crown: 4.4, height: 14 }, { at: [380, 376], kind: 'pine', crown: 2.6, height: 9 }, { at: [404, 380], kind: 'pine', crown: 2.4, height: 9 }, { at: [150, 386], kind: 'oak', crown: 5, height: 13 },
    { at: [540, 30], kind: 'willow' }, { at: [598, 84], kind: 'willow' }, { at: [626, 122], kind: 'willow' }, { at: [660, 152], kind: 'willow' },
  ],
  props: [
    ...[[380, 352], [383, 352], [386, 351.5], [378, 380], [381, 380.4], [384, 380.8], [387, 381.2], [396, 381.6], [399, 382]].map(([x, y]): [string, number, number, number] => ['grave', x!, y!, 0]),
    ['calvary', 112, 122, 300], ['signpost', 98, 136, 60], ['pump', 402, 340], ['bench', 394, 334, 160], ['cart', 654, 372, 20], ['logPile', 668, 366, 80], ['barrel', 648, 374], ['barrel', 649, 375.2],
    ['well', 156, 380], ['dungHeap', 136, 388], ['cart', 134, 378, 90], ['hayWagon', 262, 568, 60], ['well', 256, 570], ['haystack', 300, 566], ['haystack', 308, 572], ['well', 252, 38], ['dungHeap', 256, 30],
    ['deadCow', 320, 150, 40], ['deadCow', 330, 158, 200], ['deadCow', 460, 130, 90], ['haystack', 470, 150], ['haystack', 500, 140], ['haystack', 640, 190], ['washingLine', 300, 378, 60],
    ['crate', 430, 470, 20], ['crate', 432, 472, 50], ['crate', 430, 474, 80], ['grave', 470, 520, 0], ['grave', 472.4, 520, 0], ['sandbags', 402, 214, 90], ['sandbags', 424, 336, 120],
  ],
  shelled: [
    { at: [390, 230], radius: 85, craters: 34 }, { at: [120, 140], radius: 70, craters: 26 }, { at: [560, 200], radius: 80, craters: 24 }, { at: [420, 330], radius: 70, craters: 14 }, { at: [240, 210], radius: 80, craters: 18 }, { at: [460, 500], radius: 60, craters: 10 },
  ],
  places: [
    { id: 'square', name: 'The church square', at: [406, 328], radius: 26, value: 3 },
    { id: 'westCrossing', name: 'The western crossroads', at: [106, 134], radius: 24, value: 2 },
    { id: 'forge-place', name: 'The forge', at: [636, 392], radius: 28, value: 2 },
    { id: 'supply', name: 'The supply road', at: [450, 506], radius: 26, value: 2 },
    { id: 'laneHead', name: 'The middle lane', at: [390, 226], radius: 24, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'South of the brook', outline: [[0, 0], [680, 0], [680, 60], [600, 62], [570, 80], [470, 86], [364, 86], [240, 86], [128, 70], [60, 60], [0, 62]] },
    { role: 'defender', name: 'Le Dézert', outline: [[0, 210], [76, 206], [112, 170], [152, 178], [214, 200], [310, 196], [386, 192], [480, 190], [572, 194], [630, 214], [680, 208], [680, 600], [0, 600]] },
  ],
  views: [
    { name: 'far', at: [340, 300], width: 1000 }, { name: 'normal', at: [410, 290], width: 220 }, { name: 'close', at: [404, 334], width: 80 },
    { name: 'lane', at: [386, 200], width: 120 }, { name: 'cross', at: [110, 140], width: 130 }, { name: 'forge', at: [630, 380], width: 130 }, { name: 'ford', at: [600, 80], width: 130 },
  ],
  approaches: [
    { name: 'Up the highway from the western crossroads', path: [[151, 34], [104, 129], [200, 193], [293, 255], [353, 290], [392, 313]],
      drawback: 'Fast, but three hundred metres of straight road: a gun at the first houses sees every tank on it', vehicles: true },
    { name: 'The middle lane', path: [[366, 60], [380, 120], [392, 180], [388, 238], [378, 282], [390, 310]],
      drawback: 'Hidden and shortest, but no tank can turn in it, and the first one that burns closes it', vehicles: true },
    { name: 'Over the ford and up the eastern lane', path: [[596, 40], [572, 128], [576, 200], [557, 262], [552, 330], [546, 378], [480, 356]],
      drawback: 'Comes in at the weak end of the village, but the brook is wet ground, and the way back is the same ford', vehicles: true },
    { name: 'Through the gap to the supply road', path: [[126, 84], [104, 129], [88, 177], [81, 249], [63, 310], [75, 351], [58, 368], [32, 408], [21, 418], [44, 470], [110, 520], [200, 530], [300, 520], [380, 522], [454, 515]],
      drawback: 'Nobody guards it, but it is three times as long, and the tanks end up alone behind the village without infantry', vehicles: true },
  ],
  longViews: [
    { name: 'The first houses along the highway to the west', from: [296, 256], radius: 26, eye: 1.8 },
    { name: 'The highway is straight', from: [150, 162], radius: 75 },
    { name: 'The town hall over the roofs', from: [361, 344.5], radius: 22, eye: 6.5 },
    { name: 'The brook meadows', from: [630, 110], radius: 80 },
  ],
};

export const build = (): BattleMap => compose(plan);
