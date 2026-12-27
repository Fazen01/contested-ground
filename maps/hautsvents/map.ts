import { compose } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * Les Hauts-Vents, 10 and 11 July 1944. Easy to take, hard to hold: see NOTES.md for sources, what is real and what is invented.
 * North is up. The Americans come from the north. Behind the bare top lies a higher ridge that looks down on it.
 */
export const plan: MapPlan = {
  id: 'hautsvents', name: 'Les Hauts-Vents', width: 680, height: 680, seed: 9107, season: 'summer',
  ground: {
    step: 40, base: 15, rough: 0.3,
    heights: [
      [45.2, 46.9, 46.5, 45.8, 46.3, 48.3, 52.3, 58.0, 64.0, 68.0, 69.6, 71.3, 73.3, 74.4, 74.5, 73.9, 73.6, 73.8],
      [46.7, 48.4, 49.0, 48.9, 48.8, 49.4, 51.7, 56.4, 62.5, 66.6, 67.7, 68.4, 70.1, 71.8, 73.0, 73.5, 73.5, 73.2],
      [46.0, 48.3, 49.8, 50.4, 50.6, 51.0, 52.1, 54.9, 59.5, 62.7, 63.4, 64.2, 66.8, 69.9, 71.9, 73.0, 73.1, 72.5],
      [45.1, 47.9, 49.5, 50.4, 51.1, 51.5, 51.8, 53.2, 55.9, 58.0, 59.3, 61.3, 65.0, 69.0, 71.3, 72.4, 72.5, 71.7],
      [43.9, 47.0, 48.8, 49.4, 49.8, 50.1, 50.6, 52.2, 55.1, 57.6, 59.3, 61.5, 64.7, 68.1, 70.7, 72.0, 72.0, 71.3],
      [41.9, 45.6, 47.5, 47.7, 47.3, 47.5, 49.1, 52.0, 56.1, 59.8, 61.9, 63.4, 65.2, 67.5, 70.0, 71.4, 71.4, 70.9],
      [39.7, 43.5, 45.6, 45.8, 45.0, 45.5, 48.4, 52.1, 56.1, 60.2, 63.2, 64.4, 65.2, 66.7, 68.3, 69.3, 69.8, 70.2],
      [37.5, 40.8, 42.8, 43.5, 43.3, 44.4, 47.9, 51.6, 54.9, 58.8, 62.3, 63.6, 64.0, 64.9, 65.7, 66.5, 67.6, 69.1],
      [35.2, 37.6, 39.1, 40.5, 41.4, 43.3, 46.5, 49.8, 53.2, 57.0, 60.0, 61.3, 61.8, 62.6, 63.4, 64.5, 66.0, 67.9],
      [32.1, 33.8, 35.2, 37.0, 39.2, 42.0, 45.3, 48.2, 51.4, 54.8, 57.1, 58.3, 59.1, 59.9, 61.3, 63.2, 65.2, 67.2],
      [28.5, 30.1, 31.8, 34.0, 36.9, 40.7, 44.4, 47.1, 49.6, 52.4, 54.2, 55.4, 56.4, 57.6, 59.6, 62.2, 64.5, 66.3],
      [25.7, 27.3, 29.2, 31.8, 35.0, 38.9, 42.3, 44.9, 47.6, 50.2, 51.8, 53.0, 54.5, 56.2, 58.3, 60.7, 62.9, 64.7],
      [23.8, 25.3, 27.3, 30.0, 33.1, 36.3, 39.3, 42.1, 45.2, 47.9, 49.8, 51.3, 53.1, 55.1, 57.1, 59.2, 60.9, 62.0],
      [22.7, 24.4, 26.7, 29.1, 31.6, 34.4, 37.3, 40.3, 43.1, 45.5, 47.7, 49.7, 51.7, 53.8, 55.8, 57.4, 58.1, 58.3],
      [22.4, 24.2, 26.6, 28.8, 31.0, 33.7, 36.5, 39.2, 41.3, 43.0, 45.0, 47.4, 49.6, 52.0, 53.8, 54.5, 54.4, 54.7],
      [22.2, 24.0, 26.3, 28.6, 31.1, 33.9, 36.2, 38.2, 39.9, 41.3, 42.7, 44.7, 47.2, 49.6, 51.0, 51.1, 51.0, 52.0],
      [22.5, 24.4, 26.5, 28.7, 31.4, 33.8, 35.6, 37.1, 38.4, 39.6, 41.1, 42.9, 44.9, 47.0, 48.6, 48.9, 49.0, 50.2],
      [22.9, 25.0, 26.8, 28.5, 30.6, 32.7, 34.5, 35.9, 36.6, 37.6, 39.4, 41.2, 42.9, 45.4, 47.9, 48.9, 49.2, 49.8],
    ],
    // The old quarry in the bare top.
    folds: [{ path: [[492, 302], [504, 310], [517, 320]], depth: 9, width: 16 }],
  },
  roads: [
    { id: 'sunkenRoad', points: [[591, 683], [592, 666], [602, 586], [611, 541], [607, 486], [606, 437], [603, 412], [593, 386], [580, 368]], surface: 'mud', width: 3.8, traffic: 0.6, sunken: 1.5, hedges: 'both', hedge: { height: 4, trees: 12 } },
    { id: 'crestRoad', points: [[580, 368], [565, 350], [507, 284], [459, 249]], surface: 'dirtRoad', width: 4, traffic: 0.5 },
    { id: 'manorRoad', points: [[56, 698], [75, 681], [120, 649], [165, 618], [227, 561], [263, 518], [291, 475], [317, 436], [339, 408], [373, 370], [386, 356]], surface: 'dirtRoad', width: 4.2, traffic: 0.5, hedges: 'both' },
    { id: 'hamletRoad', points: [[386, 356], [399, 344], [423, 319], [442, 280], [459, 249]], surface: 'dirtRoad', width: 4.2, traffic: 0.5 },
    { id: 'southRoad', points: [[459, 249], [469, 235], [495, 206], [541, 157], [577, 134], [574, 100]], surface: 'dirtRoad', width: 4.4, traffic: 0.6 },
    { id: 'ridgeRoad', points: [[574, 100], [569, 40], [564, -3]], surface: 'dirtRoad', width: 4.4, traffic: 0.6, hedges: 'both' },
    { id: 'eastRoad', points: [[577, 134], [610, 126], [643, 117], [683, 107]], surface: 'dirtRoad', width: 4.2, traffic: 0.4, hedges: 'right' },
    { id: 'moatRoad', points: [[459, 249], [445, 238], [433, 216], [410, 173], [391, 158], [343, 147], [251, 155], [86, 161], [-3, 165]], surface: 'dirtRoad', width: 4, traffic: 0.4, hedges: 'both' },
    { id: 'ladyLane', points: [[86, 161], [84, 226], [96, 246], [116, 259], [151, 268], [185, 278], [192, 309], [191, 356], [201, 369], [263, 410], [317, 436]], surface: 'track', width: 3.4, traffic: 0.3, hedges: 'both' },
  ],
  lines: [
    // The northern slope, hedge above hedge. The Americans start behind the lowest.
    { id: 'startHedge', points: [[232, 556], [300, 540], [400, 528], [500, 520], [606, 524]], height: 3.4 },
    { id: 'startHedge2', points: [[614, 520], [680, 512]], height: 3.4 },
    { id: 'slopeHedge1', points: [[292, 472], [360, 462], [440, 456], [520, 452], [602, 456]], height: 3.4 },
    { id: 'slopeHedge2', points: [[346, 402], [420, 408], [500, 404], [598, 404]], height: 3.2 },
    { id: 'eastSlope', points: [[610, 446], [680, 440]], height: 3.4 },
    // The rim: the last hedge before the bare top.
    { id: 'rim', points: [[396, 350], [440, 356], [500, 364], [560, 372], [582, 374]], height: 2.6, trees: 2 },
    { id: 'rimEast', points: [[596, 384], [640, 376], [680, 380]], height: 2.8 },
    // On the bare top only fences.
    { id: 'topFence1', kind: 'fence', straight: true, points: [[507, 284], [560, 262], [620, 250], [680, 244]] },
    { id: 'topFence2', kind: 'fence', straight: true, points: [[560, 262], [541, 157]] },
    { id: 'topFence3', kind: 'fence', straight: true, points: [[459, 249], [440, 300], [452, 356]] },
    // The saddle and the higher ridge in the south.
    { id: 'saddleHedge', kind: 'fence', points: [[412, 172], [460, 128], [520, 112]] },
    { id: 'ridgeHedge', points: [[330, 94], [400, 76], [480, 62], [568, 56]], height: 2.4, trees: 3 },
    { id: 'ridgeHedge2', points: [[576, 58], [630, 62], [680, 56]], height: 3 },
    { id: 'eastEdge', points: [[680, 330], [646, 300], [640, 240], [652, 180], [648, 120]], height: 3.2 },
    // The west slope and the moated manor.
    { id: 'westHedge1', points: [[196, 300], [260, 296], [330, 300], [398, 344]], height: 3.4 },
    { id: 'westHedge2', points: [[120, 380], [190, 366]], height: 3.4 },
    { id: 'westHedge3', points: [[0, 420], [80, 430], [160, 452], [288, 478]], height: 3.6 },
    { id: 'manorWall', kind: 'stoneWall', straight: true, points: [[30, 224], [28, 296], [78, 300]], height: 1.8 },
    { id: 'hamletWall1', kind: 'stoneWall', straight: true, points: [[352, 372], [344, 354], [366, 336]], height: 1.4 },
    { id: 'hamletWall2', kind: 'stoneWall', straight: true, points: [[398, 382], [420, 392], [432, 372]], height: 1.5 },
    { id: 'southFarmWall', kind: 'stoneWall', straight: true, points: [[536, 96], [534, 126], [548, 130]], height: 1.3 },
  ],
  villages: [[[330, 380], [392, 408], [440, 380], [440, 300], [400, 296], [350, 330]]],
  // The bare top.
  open: [[[404, 344], [452, 352], [560, 366], [600, 380], [676, 372], [676, 330], [642, 300], [636, 240], [648, 180], [644, 126], [580, 140], [572, 112], [520, 116], [460, 134], [420, 172], [440, 216], [456, 250]]],
  divide: { largest: 5200, smallest: 1800 },
  mix: { pasture: 5, meadow: 2.4, orchard: 2.2, oldOrchard: 1.2, wheat: 1.2, cutHay: 1, crops: 0.8 },
  fields: [
    { at: [480, 320], use: 'pasture' }, { at: [600, 320], use: 'wheat' }, { at: [600, 200], use: 'cutHay' }, { at: [500, 250], use: 'pasture' }, { at: [480, 170], use: 'meadow' }, { at: [424, 330], use: 'pasture' },
    { at: [360, 240], use: 'pasture' }, { at: [500, 88], use: 'pasture', whole: true }, { at: [400, 384], use: 'oldOrchard' },
  ],
  woods: [
    { outline: [[300, 192], [348, 178], [392, 184], [414, 218], [404, 252], [368, 266], [326, 238]], spacing: 5.2, kinds: ['oak', 'oak', 'birch', 'elm'], bushes: 2.4 },
  ],
  patches: [
    { outline: [[486, 298], [498, 298], [512, 308], [522, 318], [518, 328], [504, 320], [490, 310]], surface: 'rubble', soft: 2.5 },
    { outline: [[356, 368], [366, 344], [386, 346], [380, 362], [368, 376]], surface: 'courtyard', soft: 2 },
    { outline: [[540, 98], [566, 98], [564, 116], [542, 116]], surface: 'courtyard', soft: 2 },
    // The manor and its moat.
    { outline: [[34, 232], [74, 232], [74, 290], [34, 290]], surface: 'courtyard', soft: 1.5 },
    { outline: [[16, 214], [22, 214], [22, 304], [16, 304]], surface: 'shallowWater', soft: 1 }, { outline: [[16, 304], [78, 310], [78, 316], [16, 311]], surface: 'shallowWater', soft: 1 },
    { outline: [[16, 208], [70, 208], [70, 214], [16, 214]], surface: 'shallowWater', soft: 1 },
    { outline: [[576, 506], [596, 508], [594, 540], [574, 538]], surface: 'courtyard', soft: 2 },
  ],
  harm: { wrecked: 0.18, hit: 0.16 },
  buildings: [
    // The old windmill that gave the place its name. Only the tower still stands.
    { id: 'windmill', kind: 'ruin', at: [486, 246], size: [6.5, 6.5], front: 140, storeys: 3, walls: 'stone', damage: 0.35 },
    { id: 'crossHouse', kind: 'house', at: [437, 260], size: [11, 7], front: 62, damage: 0.6 },
    { id: 'hamletFarm', kind: 'farmhouse', at: [360, 357], size: [16, 7], front: 116, damage: 0.4 },
    { id: 'hamletBarn', kind: 'barn', at: [382, 380], size: [17, 8], front: 226, damage: 0.55 },
    { id: 'hamletHouse', kind: 'house', at: [412, 366], size: [12, 7], front: 222, damage: 0.5 },
    { id: 'hamletBarn2', kind: 'barn', at: [386, 326], size: [15, 7.5], front: 46, damage: 0.5 },
    { id: 'hamletRuin', kind: 'ruin', at: [420, 296], size: [10, 6.5], front: 62, damage: 0.9 },
    { id: 'manor', kind: 'manor', at: [54, 278], size: [24, 9.5], front: 180, damage: 0.2 },
    { id: 'manorBarn', kind: 'barn', at: [40, 250], size: [26, 8], front: 90, damage: 0.25 },
    { id: 'manorStable', kind: 'barn', at: [62, 226], size: [20, 7], front: 0, damage: 0.2 },
    { id: 'southFarm', kind: 'farmhouse', at: [552, 118], size: [16, 7], front: 190, damage: 0.35 },
    { id: 'southBarn', kind: 'barn', at: [560, 96], size: [12, 7], front: 280, damage: 0.45 },
    { id: 'heathFarm', kind: 'farmhouse', at: [584, 548], size: [16, 7], front: 180, damage: 0.2 },
    { id: 'heathBarn', kind: 'barn', at: [570, 522], size: [19, 8], front: 90, damage: 0.25 },
    { id: 'heathHouse', kind: 'house', at: [628, 492], size: [12, 7], front: 276, damage: 0.3 },
    { id: 'chalkHouse', kind: 'house', at: [344, 426], size: [12, 7], front: 326, damage: 0.3 },
  ],
  gaps: [
    { at: [380, 531] }, { at: [470, 522] }, { at: [560, 522], kind: 'hole' }, { at: [330, 466] }, { at: [420, 458], kind: 'hole' }, { at: [500, 453] }, { at: [560, 454], kind: 'hole' },
    { at: [390, 405], kind: 'hole' }, { at: [460, 406] }, { at: [550, 404] }, { at: [430, 354], kind: 'hole' }, { at: [480, 361] }, { at: [530, 368], kind: 'hole' }, { at: [620, 380] },
    { at: [430, 70] }, { at: [530, 59], kind: 'hole' }, { at: [620, 61] }, { at: [642, 260] }, { at: [650, 180], kind: 'hole' },
    // Tanks can leave the sunken road in two places only.
    { at: [606, 470], width: 4.6 }, { at: [600, 470], width: 4.6 }, { at: [598, 396], width: 4.6 }, { at: [416, 186] }, { at: [352, 344], kind: 'hole' },
  ],
  dugIn: [
    // On the slope before the top, then on the higher ridge behind it.
    { at: [370, 398], long: 14 }, { at: [470, 398], long: 16 }, { at: [560, 398], long: 14 }, { at: [470, 354], long: 16 }, { at: [640, 370], long: 14 },
    { at: [420, 66], long: 16 }, { at: [500, 54], long: 18 }, { at: [630, 54], long: 16 }, { at: [648, 250], long: 14 },
    { at: [504, 70], long: 16 }, { at: [440, 80], long: 14 },
  ],
  paths: [[[478, 244], [462, 252]], [[504, 286], [500, 300]], [[446, 330], [470, 280], [484, 252]]],
  rows: [{ line: [[30, 172], [240, 162]], kind: 'elm', every: 13 }],
  trees: [
    { at: [466, 238], kind: 'deadTree', crown: 3.4, height: 9 }, { at: [372, 366], kind: 'elm', crown: 4.2, height: 13 }, { at: [50, 236], kind: 'oak', crown: 5, height: 14 }, { at: [482, 300], kind: 'bush' }, { at: [496, 324], kind: 'bush' }, { at: [526, 326], kind: 'bush' }, { at: [512, 330], kind: 'bush' }, { at: [578, 534], kind: 'elm' },
  ],
  props: [
    ['calvary', 452, 240, 40], ['signpost', 466, 254, 70], ['millstone', 478, 252, 20], ['rubblePile', 480, 238], ['rubblePile', 442, 270], ['cart', 500, 312, 40], ['logPile', 510, 320, 100],
    ['well', 374, 356], ['cart', 368, 370, 130], ['dungHeap', 392, 366], ['well', 546, 106], ['trough', 552, 102, 0], ['well', 62, 256], ['cart', 66, 244, 40], ['dungHeap', 52, 240], ['boat', 19, 260, 0],
    ['deadCow', 470, 326, 20], ['deadCow', 482, 332, 160], ['deadCow', 600, 210, 90], ['deadCow', 430, 440, 60], ['haystack', 610, 180], ['haystack', 590, 228], ['haystack', 624, 214], ['haystack', 300, 610], ['haystack', 312, 604],
    ['grave', 566, 556, 0], ['grave', 568.4, 556, 0], ['crate', 590, 516, 10], ['crate', 588, 518, 50], ['washingLine', 640, 500, 20], ['sandbags', 470, 262, 20], ['sandbags', 660, 236, 270],
  ],
  shelled: [
    { at: [480, 260], radius: 120, craters: 130 }, { at: [600, 420], radius: 70, craters: 40 }, { at: [400, 360], radius: 60, craters: 26 }, { at: [470, 440], radius: 90, craters: 30 }, { at: [500, 70], radius: 90, craters: 34 }, { at: [640, 230], radius: 60, craters: 18 },
  ],
  places: [
    { id: 'crossroads', name: 'The crossroads', at: [462, 250], radius: 28, value: 3 },
    { id: 'mill-place', name: 'The windmill', at: [486, 246], radius: 14, value: 1 },
    { id: 'quarry', name: 'The old quarry', at: [504, 311], radius: 20, value: 2 },
    { id: 'hamlet', name: 'The hamlet', at: [388, 354], radius: 30, value: 2 },
    { id: 'southRidge', name: 'The southern ridge', at: [540, 64], radius: 34, value: 2 },
    { id: 'manor-place', name: 'The moated manor', at: [54, 256], radius: 32, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'The northern slope', outline: [[0, 480], [120, 490], [220, 540], [300, 546], [400, 534], [500, 526], [600, 530], [680, 518], [680, 680], [0, 680]] },
    { role: 'defender', name: 'The hill', outline: [[0, 0], [680, 0], [680, 376], [600, 396], [500, 400], [420, 404], [346, 398], [300, 330], [200, 296], [100, 340], [0, 350]] },
    { role: 'defender', name: 'The road from the south', outline: [[540, 0], [600, 0], [600, 26], [540, 26]] },
  ],
  views: [
    { name: 'far', at: [340, 340], width: 1040 }, { name: 'normal', at: [490, 280], width: 220 }, { name: 'close', at: [482, 256], width: 80 },
    { name: 'quarry', at: [508, 308], width: 100 }, { name: 'manor', at: [60, 258], width: 130 }, { name: 'hamlet', at: [390, 350], width: 130 }, { name: 'sunken', at: [600, 440], width: 140 }, { name: 'ridge', at: [520, 90], width: 170 },
  ],
  approaches: [
    { name: 'The sunken road', path: [[600, 600], [611, 541], [607, 486], [606, 437], [593, 386], [565, 350], [507, 284], [462, 250]],
      drawback: 'The way for tanks, but one behind the other, and it ends on the bare top, two hundred metres from any cover', vehicles: true },
    { name: 'Up the manor road through the hamlet', path: [[250, 536], [291, 475], [317, 436], [339, 408], [373, 370], [399, 344], [442, 280], [459, 252]],
      drawback: 'Houses carry you to within a hundred metres, but they are the first thing the mortars in the south know by heart', vehicles: true },
    { name: 'Around the west slope and through the wood', path: [[200, 500], [170, 440], [192, 340], [188, 290], [270, 250], [330, 215], [400, 214], [445, 240]],
      drawback: 'Out of sight until the last fifty metres, but long and steep, no gun can follow, and a tank only at a crawl between the trees' },
    { name: 'Hedge by hedge between the roads', path: [[470, 540], [470, 522], [500, 453], [460, 406], [480, 361], [504, 312]],
      drawback: 'Straight to the quarry with cover all the way to the rim, but every hedge on it was dug in' },
  ],
  longViews: [
    { name: 'The southern ridge over the bare top', from: [500, 68], radius: 95, eye: 1.6 },
    { name: 'The windmill over everything', from: [486, 246], radius: 25, eye: 6.6 },
    { name: 'The eastern hedge over the bare top', from: [634, 250], radius: 45, eye: 1.6 },
    { name: 'The bare top itself', from: [530, 250], radius: 180 },
    { name: 'The slope down to the valley in the west', from: [150, 520], radius: 170 },
    { name: 'The slope below the wood', from: [280, 230], radius: 110 },
  ],
};

export const build = (): BattleMap => compose(plan);
