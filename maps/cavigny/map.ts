import { compose } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * Cavigny, 9 July 1944. Under the apple trees: see NOTES.md for sources, what is real and what is invented.
 * North is up. The Americans come from the north between the hill road and the river. The branches hang down to a man's chest.
 */
export const plan: MapPlan = {
  id: 'cavigny', name: 'Cavigny', width: 720, height: 600, seed: 907, season: 'summer',
  ground: {
    step: 40, rough: 0.3,
    heights: [
      [33.2, 32.7, 31.3, 30.4, 30.2, 30.1, 29.1, 28.1, 27.4, 26.3, 24.4, 21.9, 18.6, 13.4, 8.3, 5.8, 6.6, 10.8, 17.5],
      [34.3, 33.6, 32.1, 31.0, 30.8, 30.8, 30.0, 29.0, 27.9, 26.4, 24.4, 21.7, 18.4, 13.4, 8.6, 6.1, 6.3, 10.3, 17.4],
      [34.4, 33.7, 32.8, 31.9, 31.4, 31.1, 30.5, 29.9, 28.8, 27.1, 25.1, 22.7, 19.8, 15.1, 10.7, 7.8, 6.8, 9.7, 15.7],
      [35.0, 34.6, 34.1, 33.3, 32.6, 31.6, 30.6, 30.2, 29.6, 28.5, 27.0, 25.1, 22.7, 18.9, 14.4, 9.9, 7.0, 8.1, 12.2],
      [35.8, 35.3, 34.7, 33.8, 33.0, 31.8, 30.3, 29.7, 29.5, 29.1, 28.3, 26.9, 25.2, 23.1, 19.1, 12.5, 7.0, 6.5, 9.2],
      [35.6, 35.1, 34.3, 33.3, 32.4, 31.1, 29.8, 29.1, 28.9, 28.7, 28.1, 27.1, 26.1, 25.2, 22.7, 15.8, 8.1, 5.7, 8.0],
      [34.7, 34.2, 33.2, 32.1, 31.0, 29.8, 28.9, 28.5, 28.2, 28.0, 27.2, 26.2, 25.7, 25.8, 25.1, 19.1, 9.9, 5.8, 7.6],
      [32.8, 32.5, 31.4, 30.2, 29.3, 28.1, 27.6, 27.5, 27.3, 27.0, 26.3, 25.3, 24.6, 24.8, 24.9, 19.9, 10.3, 5.3, 6.5],
      [30.5, 30.1, 28.6, 27.5, 26.8, 25.8, 25.8, 26.0, 25.5, 25.1, 24.5, 23.8, 22.7, 22.2, 21.8, 17.4, 8.8, 4.0, 4.8],
      [27.7, 27.2, 25.5, 23.9, 22.7, 21.9, 22.8, 23.5, 22.9, 22.3, 21.9, 21.6, 20.9, 20.1, 18.8, 14.8, 8.3, 3.9, 3.6],
      [25.4, 25.9, 24.8, 22.2, 19.0, 17.7, 19.0, 20.6, 20.4, 19.7, 19.8, 19.7, 19.2, 18.3, 16.3, 13.1, 8.2, 4.3, 3.2],
      [27.1, 28.9, 28.4, 24.2, 19.6, 17.7, 17.9, 18.4, 18.3, 17.8, 18.0, 17.6, 16.7, 15.5, 13.7, 11.5, 8.0, 4.9, 3.8],
      [31.8, 33.4, 32.7, 28.4, 24.5, 22.3, 20.4, 18.6, 17.3, 16.4, 15.7, 14.9, 14.0, 12.7, 11.6, 10.4, 8.0, 5.5, 4.5],
      [35.6, 35.6, 34.6, 32.5, 30.6, 28.1, 24.7, 21.3, 18.4, 16.1, 14.2, 13.1, 12.0, 10.6, 9.8, 9.2, 7.3, 5.0, 4.2],
      [36.9, 35.6, 35.6, 35.8, 35.0, 32.3, 29.0, 25.8, 22.3, 19.2, 16.6, 14.5, 12.5, 10.1, 8.6, 8.1, 6.7, 4.6, 4.1],
      [37.9, 37.0, 37.6, 37.9, 37.2, 34.8, 32.2, 30.0, 27.5, 24.8, 22.0, 18.7, 15.2, 11.4, 8.9, 8.2, 7.1, 4.9, 4.2],
    ],
  },
  rivers: [
    { id: 'vire', points: [[620, -14], [642, 31], [649, 54], [664, 110], [677, 142], [700, 188], [712, 224], [718, 262], [709, 287], [692, 301], [658, 324], [651, 349], [660, 375], [678, 398], [692, 431], [704, 470], [716, 520], [730, 580], [738, 620]],
      width: 17, level: 1.2, bank: 6, trees: 6 },
  ],
  roads: [
    { id: 'villageRoad', points: [[-3, 266], [20, 259], [52, 252], [80, 250], [93, 248], [102, 235], [102, 219], [95, 197], [79, 149], [59, 98], [38, 66], [7, 13], [-3, -4]], surface: 'pavedRoad', width: 4.8, traffic: 0.6, hedges: 'both' },
    // The long lane through the orchards, from the village to the manor on the river.
    { id: 'orchardLane', points: [[93, 248], [111, 256], [144, 258], [189, 249], [209, 245], [241, 251], [310, 281], [383, 313], [457, 348], [501, 370], [533, 399], [562, 409], [580, 402], [596, 382]], surface: 'dirtRoad', width: 3.8, traffic: 0.5, hedges: 'both', hedge: { height: 2.8 } },
    { id: 'riverRoad', points: [[596, 382], [606, 349], [606, 305], [609, 265], [608, 215], [586, 144], [561, 110], [518, 95], [500, 77], [497, 48], [493, 13], [491, -3]], surface: 'dirtRoad', width: 3.8, traffic: 0.5, hedges: 'both', hedge: { height: 3.2 } },
    { id: 'terraceLane', points: [[562, 409], [566, 440], [552, 480], [548, 530], [540, 603]], surface: 'dirtRoad', width: 3.8, traffic: 0.6, hedges: 'both' },
    { id: 'hillLane', points: [[209, 245], [214, 290], [196, 350], [200, 410], [216, 450], [236, 500], [230, 560], [222, 603]], surface: 'dirtRoad', width: 3.8, traffic: 0.6, sunken: 0.8, hedges: 'both', hedge: { height: 3.6, trees: 9 } },
    { id: 'pressLane', points: [[383, 313], [392, 250], [404, 190], [396, 120], [408, 50], [402, -3]], surface: 'track', width: 3.4, traffic: 0.3, hedges: 'both' },
    { id: 'northTrack', points: [[230, 560], [320, 548], [420, 552], [548, 530]], surface: 'track', width: 3.4, traffic: 0.7, hedges: 'both' },
  ],
  lines: [
    // North of the brook.
    { id: 'startHedge', points: [[0, 508], [80, 500], [160, 506], [232, 496]], height: 3.4 },
    { id: 'startHedge2', points: [[242, 500], [330, 494], [430, 500], [546, 492]], height: 3.4 },
    { id: 'startHedge3', points: [[556, 494], [620, 496], [690, 484]], height: 3.2 },
    // South of the brook the orchards begin.
    { id: 'orchardEdge', points: [[0, 396], [90, 390], [194, 380]], height: 3.4 },
    { id: 'orchardEdge2', points: [[206, 392], [290, 398], [380, 402], [470, 410], [530, 404]], height: 3.4 },
    { id: 'orchardMid', points: [[214, 306], [290, 330], [350, 340], [420, 334]], height: 3 },
    { id: 'orchardWest', points: [[0, 330], [60, 326], [130, 318], [206, 308]], height: 3 },
    { id: 'spine1', points: [[290, 398], [286, 330], [300, 280]], height: 3 },
    { id: 'spine2', points: [[470, 410], [462, 356]], height: 3 },
    // Behind the lane.
    { id: 'south1', points: [[106, 200], [190, 194], [290, 206], [396, 200]], height: 3.4 },
    { id: 'south2', points: [[410, 196], [500, 204], [606, 214]], height: 3.4 },
    { id: 'south3', points: [[78, 110], [180, 104], [290, 112], [394, 106]], height: 3.4 },
    { id: 'south4', points: [[402, 110], [470, 104], [512, 96]], height: 3.2 },
    { id: 'meadowDitch', kind: 'ditch', points: [[504, 52], [560, 58], [634, 40]], width: 1.5, height: 0.7 },
    { id: 'manorWall', kind: 'stoneWall', straight: true, points: [[572, 414], [570, 474], [616, 478], [630, 440], [624, 384], [604, 378]], height: 2 },
    { id: 'churchWall', kind: 'stoneWall', straight: true, points: [[56, 258], [54, 292], [96, 294], [100, 260]], height: 1.4 },
    { id: 'pressWall', kind: 'stoneWall', straight: true, points: [[364, 310], [356, 330], [362, 352], [400, 358], [414, 330]], height: 1.6 },
    { id: 'brook', kind: 'stream', points: [[110, 446], [170, 428], [216, 426], [300, 442], [400, 458], [500, 474], [600, 484], [690, 462]], curved: true, width: 1.8, height: 0.7 },
  ],
  streets: [
    { id: 'villageSouth', line: [[4, 254.5], [48, 246.5], [84, 243.5]], side: 'right', front: [8, 13], deep: [6.5, 8], between: [1, 7], empty: 0.15, damage: [0.1, 0.6], plot: 24 },
    { id: 'villageEast', line: [[114, 262], [144, 264], [184, 256]], side: 'left', front: [9, 14], deep: [6.5, 7.5], between: [3, 10], empty: 0.2, damage: [0.1, 0.6], plot: 26 },
    { id: 'villageLow', line: [[96, 216], [89, 194], [76, 156]], side: 'right', front: [9, 13], deep: [6.5, 7.5], between: [4, 12], empty: 0.25, damage: [0.1, 0.5], plot: 24 },
  ],
  villages: [[[0, 224], [80, 224], [70, 150], [110, 150], [114, 238], [196, 236], [190, 292], [110, 300], [50, 300], [0, 284]], [[352, 296], [346, 350], [404, 360], [420, 326], [396, 290]]],
  // The river meadows.
  open: [[[610, 210], [640, 200], [694, 200], [706, 260], [690, 292], [640, 326], [642, 350], [660, 390], [686, 440], [694, 478], [620, 494], [632, 440], [626, 384], [612, 340], [614, 270]]],
  divide: { largest: 5200, smallest: 1900, hedge: { height: 3 } },
  mix: { lowOrchard: 3, orchard: 1.4, oldOrchard: 2.2, pasture: 2.8, meadow: 1.6, cutHay: 0.9, crops: 0.8, wheat: 0.6 },
  fields: [
    // Around the village the cows stand, the orchards begin behind.
    { at: [100, 300], use: 'pasture' }, { at: [130, 80], use: 'pasture' }, { at: [198, 84], use: 'meadow' }, { at: [313, 28], use: 'pasture' }, { at: [146, 167], use: 'pasture' },
    // The heart of the orchards: low branches.
    { at: [262, 362], use: 'lowOrchard' }, { at: [318, 376], use: 'lowOrchard' }, { at: [430, 380], use: 'lowOrchard' }, { at: [500, 392], use: 'lowOrchard' }, { at: [250, 290], use: 'lowOrchard' }, { at: [330, 312], use: 'lowOrchard' }, { at: [440, 290], use: 'lowOrchard' }, { at: [540, 330], use: 'lowOrchard' },
    { at: [110, 360], use: 'lowOrchard' }, { at: [300, 230], use: 'lowOrchard' }, { at: [500, 250], use: 'oldOrchard' }, { at: [160, 220], use: 'orchard' },
    // Glades. Whoever crosses one is seen from all sides.
    { at: [160, 350], use: 'pasture' }, { at: [350, 260], use: 'pasture' }, { at: [480, 320], use: 'pasture' }, { at: [570, 300], use: 'pasture' },
    // The bottom of the little valley.
    { at: [100, 430], use: 'meadow' }, { at: [300, 420], use: 'meadow' }, { at: [300, 470], use: 'pasture' }, { at: [430, 430], use: 'meadow' }, { at: [430, 480], use: 'pasture' }, { at: [660, 240], use: 'meadow' }, { at: [660, 460], use: 'pasture' },
    { at: [100, 550], use: 'wheat' }, { at: [380, 520], use: 'pasture' }, { at: [380, 575], use: 'cutHay' },
  ],
  woods: [
    // The far bank, all along the river.
    { outline: [[624, 0], [642, 31], [649, 54], [664, 110], [677, 142], [700, 188], [712, 224], [718, 262], [709, 287], [692, 301], [658, 324], [651, 349], [660, 375], [678, 398], [692, 431], [704, 470], [716, 520], [720, 540], [720, 0]], spacing: 5.2, kinds: ['willow', 'oak', 'birch', 'willow'], bushes: 2 },
    { outline: [[614, 206], [596, 146], [570, 104], [586, 100], [620, 130], [648, 184], [640, 206]], spacing: 5, kinds: ['oak', 'birch', 'elm'], bushes: 2.4 },
  ],
  patches: [
    { outline: [[576, 418], [614, 414], [622, 440], [610, 470], [578, 468]], surface: 'courtyard', soft: 2 },
    { outline: [[368, 318], [402, 326], [394, 346], [364, 338]], surface: 'courtyard', soft: 1.5 },
    { outline: [[86, 240], [102, 240], [104, 256], [90, 258]], surface: 'pavedRoad', soft: 0.6 },
    { outline: [[150, 440], [180, 430], [200, 432], [196, 444], [160, 452]], surface: 'marsh', soft: 4 },
    { outline: [[640, 458], [676, 448], [688, 466], [650, 480]], surface: 'marsh', soft: 5 },
  ],
  harm: { wrecked: 0.05, hit: 0.1 },
  buildings: [
    { id: 'church', kind: 'church', at: [76, 278], size: [24, 9], front: 182, damage: 0.2 },
    { id: 'townHall', kind: 'manor', alone: true, at: [118, 236], size: [13, 8], front: 270, storeys: 2, damage: 0.2 },
    // The cider press in the middle of the orchards.
    { id: 'press', kind: 'barn', at: [378, 344], size: [22, 9], front: 206, walls: 'stone', damage: 0.3 },
    { id: 'pressHouse', kind: 'farmhouse', at: [402, 338], size: [14, 7], front: 118, damage: 0.35 },
    // The manor on the river.
    { id: 'manor', kind: 'manor', at: [610, 428], size: [24, 9], front: 258, damage: 0.25 },
    { id: 'manorBarn', kind: 'barn', at: [592, 464], size: [30, 9], front: 176, damage: 0.35 },
    { id: 'manorStable', kind: 'barn', at: [582, 432], size: [22, 8], front: 92, damage: 0.3 },
    { id: 'southFarm', kind: 'farmhouse', at: [426, 72], size: [16, 7], front: 268, damage: 0.15 },
    { id: 'southBarn', kind: 'barn', at: [440, 90], size: [18, 8], front: 180, damage: 0.2 },
    { id: 'northFarm', kind: 'farmhouse', at: [262, 576], size: [16, 7], front: 260, damage: 0.15 },
    { id: 'northBarn', kind: 'barn', at: [280, 566], size: [18, 8], front: 176, damage: 0.2 },
    { id: 'valleyHouse', kind: 'house', at: [180, 448], size: [12, 7], front: 100, damage: 0.35 },
    { id: 'ferryHouse', kind: 'house', at: [634, 290], size: [11, 7], front: 272, damage: 0.3 },
  ],
  gaps: [
    { at: [60, 502] }, { at: [232, 530] }, { at: [188, 505] }, { at: [180, 504], kind: 'hole' }, { at: [290, 497] }, { at: [380, 498] }, { at: [480, 497], kind: 'hole' }, { at: [600, 496] },
    { at: [60, 393] }, { at: [150, 386], kind: 'hole' }, { at: [250, 396] }, { at: [340, 400], kind: 'hole' }, { at: [430, 406] }, { at: [320, 336], kind: 'hole' }, { at: [250, 318] }, { at: [100, 322] }, { at: [288, 360], kind: 'hole' }, { at: [466, 380], kind: 'hole' },
    { at: [150, 198] }, { at: [340, 203] }, { at: [460, 201] }, { at: [560, 209], kind: 'hole' }, { at: [230, 108] }, { at: [350, 109], kind: 'hole' },
    { at: [571, 446], width: 4 }, { at: [600, 477] }, { at: [627, 420], kind: 'hole' }, { at: [376, 350], kind: 'hole' }, { at: [360, 326], kind: 'hole' }, { at: [98, 276] }, { at: [55, 276], kind: 'hole' },
  ],
  dugIn: [
    { at: [120, 384], long: 14 }, { at: [260, 390], long: 16 }, { at: [360, 394], long: 16 }, { at: [500, 400], long: 14 },
    { at: [250, 312], long: 14 }, { at: [330, 330], long: 14 }, { at: [180, 306], long: 12 }, { at: [330, 198], long: 14 }, { at: [470, 196], long: 14 },
  ],
  paths: [[[376, 334], [390, 326], [398, 330]], [[594, 440], [600, 456]], [[600, 392], [640, 360], [650, 350]]],
  rows: [{ line: [[634, 220], [660, 286]], kind: 'poplar', every: 8 }, { line: [[520, 60], [626, 34]], kind: 'willow', every: 13 }],
  trees: [
    { at: [600, 446], kind: 'oak', crown: 5, height: 14 }, { at: [384, 330], kind: 'elm', crown: 4.2, height: 13 }, { at: [92, 286], kind: 'pine', crown: 2.6, height: 10 }, { at: [62, 288], kind: 'pine', crown: 2.4, height: 9 },
  ],
  props: [
    ['ciderPress', 372, 332, 26], ['barrel', 366, 336], ['barrel', 367.2, 337.2], ['barrel', 368, 335], ['barrel', 391, 333], ['cart', 392, 322, 110], ['millstone', 382, 322, 0], ['dungHeap', 398, 350],
    ['well', 604, 446], ['cart', 590, 442, 30], ['dungHeap', 580, 454], ['trough', 602, 414, 0], ['logPile', 616, 452, 80], ['boat', 648, 338, 40], ['boat', 646, 342, 60],
    ...[[62, 270], [65, 270], [68, 269.6], [84, 288], [87, 288], [90, 270], [93, 270.4]].map(([x, y]): [string, number, number, number] => ['grave', x!, y!, 0]),
    ['calvary', 204, 238, 200], ['signpost', 90, 260, 0], ['signpost', 216, 238, 60], ['ladder', 262, 356, 0], ['ladder', 336, 366, 0], ['crate', 264, 358, 20], ['crate', 338, 368, 60], ['cart', 446, 376, 70],
    ['deadCow', 160, 356, 30], ['deadCow', 350, 266, 120], ['deadCow', 300, 470, 200], ['deadCow', 660, 250, 70], ['haystack', 380, 580], ['haystack', 410, 574], ['haystack', 640, 236], ['haystack', 652, 556], ['haystack', 640, 548], ['well', 272, 560], ['washingLine', 190, 446, 20],
  ],
  shelled: [
    { at: [300, 400], radius: 80, craters: 16 }, { at: [590, 430], radius: 60, craters: 18 }, { at: [380, 330], radius: 50, craters: 12 }, { at: [100, 260], radius: 70, craters: 14 }, { at: [200, 400], radius: 60, craters: 12 },
  ],
  places: [
    { id: 'press-place', name: 'The cider press', at: [384, 330], radius: 28, value: 3 },
    { id: 'village', name: 'The church', at: [86, 262], radius: 30, value: 2 },
    { id: 'manor-place', name: 'The manor on the river', at: [596, 432], radius: 34, value: 2 },
    { id: 'fork', name: 'The fork in the lane', at: [210, 250], radius: 22, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'North of the brook', outline: [[0, 530], [150, 522], [236, 512], [330, 510], [450, 514], [546, 520], [640, 540], [700, 560], [706, 600], [0, 600]] },
    { role: 'defender', name: 'The orchards', outline: [[0, 0], [610, 0], [634, 54], [650, 112], [680, 180], [696, 240], [690, 280], [640, 314], [636, 350], [656, 400], [660, 440], [612, 466], [560, 464], [524, 404], [400, 396], [290, 392], [200, 376], [90, 384], [0, 390]] },
  ],
  views: [
    { name: 'far', at: [360, 300], width: 1060 }, { name: 'normal', at: [330, 350], width: 220 }, { name: 'close', at: [384, 334], width: 80 },
    { name: 'manor', at: [600, 430], width: 140 }, { name: 'church', at: [80, 262], width: 130 }, { name: 'river', at: [640, 330], width: 180 },
  ],
  approaches: [
    { name: 'Straight through the orchards', path: [[340, 520], [340, 494], [340, 440], [340, 400], [330, 370], [326, 336], [360, 326]],
      drawback: 'Shortest and hidden from every window, but a man who walks sees nine metres, and a man who kneels and waits sees thirty' },
    { name: 'The terrace and the manor', path: [[548, 530], [552, 480], [566, 440], [562, 409], [533, 399], [501, 370], [457, 348], [400, 322]],
      drawback: 'Firm ground for tanks, but the manor with its high wall must fall first, and then the lane is a tunnel of hedges', vehicles: true },
    { name: 'The hill lane to the fork', path: [[236, 500], [216, 450], [200, 410], [196, 350], [214, 290], [209, 245], [241, 251], [310, 281], [370, 308]],
      drawback: 'Deep and good for tanks, comes at the press from behind, but it passes between the village and the orchards, and both can close it', vehicles: true },
    { name: 'Along the river meadows', path: [[640, 540], [640, 500], [664, 440], [646, 380], [634, 330], [612, 300], [570, 290], [480, 300], [410, 318]],
      drawback: 'Around the manor in the dead ground below the terrace, but flat and open, and nobody can help from the other side of the wall' },
  ],
  longViews: [
    { name: 'The valley of the brook', from: [330, 450], radius: 130 },
    { name: 'The river meadows', from: [660, 340], radius: 170 },
    { name: 'The slope north of the brook', from: [180, 500], radius: 120 },
    { name: 'Across the pastures by the press lane', from: [364, 560], radius: 60 },
  ],
};

export const build = (): BattleMap => compose(plan);
