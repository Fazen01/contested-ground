import { compose } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * Pont-Hébert, 14 July 1944. The town is a stage: see NOTES.md for sources, what is real and what is invented.
 * North is up. The Americans come from the high ground in the north-west and fight downhill to the ruined bridge.
 */
export const plan: MapPlan = {
  id: 'ponthebert', name: 'Pont-Hébert', width: 640, height: 640, seed: 1407, season: 'summer',
  ground: {
    step: 40, rough: 0.3,
    heights: [
      [47.9, 45.2, 42.7, 39.3, 35.1, 30.6, 24.6, 16.7, 9.3, 7.4, 8.3, 12.0, 14.9, 17.0, 19.3, 25.1, 32.4],
      [50.4, 48.4, 45.7, 42.5, 38.6, 34.9, 30.6, 23.1, 13.5, 7.4, 7.7, 9.1, 11.7, 16.1, 21.4, 27.8, 33.9],
      [52.9, 51.3, 48.2, 45.2, 41.6, 37.3, 33.4, 27.7, 18.2, 10.2, 7.7, 8.2, 10.0, 16.0, 23.2, 29.1, 33.7],
      [54.4, 52.6, 50.1, 47.5, 43.7, 39.3, 35.2, 31.0, 23.4, 14.8, 9.0, 8.2, 9.3, 14.2, 20.8, 27.6, 32.7],
      [54.4, 52.7, 51.0, 48.3, 44.7, 41.0, 36.9, 33.0, 27.4, 19.2, 11.7, 9.2, 9.2, 10.7, 15.6, 24.0, 30.5],
      [53.3, 51.7, 50.1, 47.8, 45.3, 42.2, 38.3, 33.4, 28.4, 21.5, 13.8, 10.3, 8.5, 8.1, 11.5, 18.6, 26.5],
      [52.1, 50.8, 48.9, 46.8, 45.0, 42.3, 38.3, 32.0, 25.2, 18.8, 13.4, 11.0, 8.6, 7.8, 8.5, 13.0, 20.7],
      [51.0, 49.9, 47.6, 45.3, 43.3, 40.0, 34.6, 27.9, 22.9, 17.2, 12.5, 11.6, 10.1, 8.0, 7.8, 9.6, 14.8],
      [48.2, 46.7, 44.5, 41.8, 38.6, 34.5, 29.4, 26.7, 27.3, 22.3, 15.5, 14.4, 13.1, 10.0, 7.8, 7.8, 9.8],
      [43.5, 41.8, 40.0, 37.8, 35.5, 32.5, 30.2, 30.5, 32.1, 28.7, 22.9, 20.4, 16.9, 12.1, 8.3, 7.7, 8.0],
      [41.9, 40.4, 38.7, 38.3, 38.4, 37.1, 35.5, 34.5, 34.2, 32.4, 28.5, 24.9, 20.0, 14.2, 9.6, 7.8, 8.1],
      [45.9, 44.8, 43.1, 42.4, 42.9, 42.3, 40.3, 37.8, 36.0, 33.9, 30.1, 25.4, 20.8, 16.3, 12.3, 9.1, 8.2],
      [50.1, 49.7, 47.7, 46.0, 45.7, 45.2, 42.8, 40.2, 37.9, 35.1, 30.9, 25.7, 22.6, 20.0, 16.1, 10.7, 7.9],
      [51.7, 52.0, 50.0, 47.7, 46.6, 45.5, 43.1, 41.3, 39.2, 36.2, 33.0, 30.1, 27.8, 24.9, 20.2, 13.7, 8.8],
      [51.6, 51.8, 50.8, 48.8, 46.9, 44.7, 42.5, 41.4, 40.6, 38.5, 36.4, 35.0, 32.9, 29.8, 24.8, 18.3, 12.3],
      [51.9, 51.4, 50.8, 49.1, 46.8, 44.8, 43.6, 42.8, 43.0, 42.0, 39.7, 38.3, 36.7, 33.3, 28.0, 21.7, 15.4],
      [53.1, 52.1, 51.4, 49.6, 47.0, 45.3, 45.0, 44.5, 43.8, 42.8, 41.3, 39.5, 37.5, 34.3, 29.7, 23.9, 18.0],
    ],
    // The bank that carries the railway along the river.
    folds: [{ path: [[424, -30], [444, 12], [500, 86], [556, 158], [604, 236], [642, 318], [672, 380]], depth: -2.6, width: 9 }],
  },
  rivers: [
    { id: 'vire', points: [[362, -14], [364, 34], [371, 54], [387, 73], [422, 102], [435, 124], [441, 152], [446, 186], [458, 208], [476, 229], [500, 246], [552, 262], [587, 298], [616, 342], [634, 380], [645, 440], [654, 500]],
      width: 18, level: 4.8, bank: 6, trees: 6 },
  ],
  bridges: [{ id: 'ruinedBridge', from: [434, 216], to: [470, 175], width: 7, kind: 'ruined' }],
  roads: [
    { id: 'mainStreet', points: [[-3, 386], [13, 381], [65, 366], [131, 349], [184, 339], [216, 328], [261, 300], [293, 286], [315, 278], [342, 272], [370, 272], [386, 268], [404, 255], [420, 237], [429, 223]], surface: 'pavedRoad', width: 5, traffic: 0.6, hedges: 'both' },
    { id: 'romanRoad', points: [[128, 485], [139, 470], [172, 415], [196, 384], [219, 364], [245, 338], [280, 304], [293, 286]], surface: 'dirtRoad', width: 4, traffic: 0.4, hedges: 'both' },
    { id: 'townHallStreet', points: [[128, 485], [106, 495], [52, 521], [0, 544], [-4, 546]], surface: 'pavedRoad', width: 4.8, traffic: 0.5, hedges: 'both' },
    { id: 'northRoad', points: [[128, 485], [106, 519], [97, 545], [79, 600], [72, 643]], surface: 'pavedRoad', width: 5, traffic: 0.8, hedges: 'both' },
    { id: 'riverRoadNorth', points: [[429, 223], [434, 240], [451, 269], [472, 300], [492, 333], [508, 361], [516, 392], [512, 420], [519, 447], [551, 486], [604, 557], [632, 606], [652, 643]], surface: 'dirtRoad', width: 4.4, traffic: 0.5, hedges: 'both', hedge: { height: 2.4 } },
    { id: 'riverRoadSouth', points: [[429, 223], [416, 201], [389, 160], [358, 112], [342, 86], [300, 24], [284, -3]], surface: 'dirtRoad', width: 4.4, traffic: 0.5, hedges: 'both', hedge: { height: 2.4 } },
    { id: 'eastBankRoad', points: [[472, 173], [480, 159], [493, 124], [500, 88], [502, 68], [520, 45], [571, 5], [580, -4]], surface: 'pavedRoad', width: 5, traffic: 0.6 },
    { id: 'vengerieRoad', points: [[502, 68], [516, 70], [534, 96], [562, 136], [587, 179], [611, 222], [632, 268], [644, 286]], surface: 'dirtRoad', width: 4, traffic: 0.4, hedges: 'right' },
    { id: 'eastHillLane', points: [[562, 136], [584, 115], [643, 76]], surface: 'track', width: 3.2, traffic: 0.3, hedges: 'both' },
    { id: 'costilsLane', points: [[100, 356], [101, 295], [106, 226], [112, 166], [156, 176], [194, 172], [234, 156], [284, 128], [322, 118], [357, 111]], surface: 'track', width: 3.2, traffic: 0.3, hedges: 'both' },
    { id: 'terraceLane', points: [[219, 364], [262, 366], [304, 352], [354, 362], [430, 364], [478, 351], [492, 333]], surface: 'track', width: 3.2, traffic: 0.3, hedges: 'left' },
    // The break-neck steps, from the terrace down to the main street.
    { id: 'steps', points: [[307, 350], [305, 327], [297, 315], [287, 303]], surface: 'pavedRoad', width: 2.2, traffic: 0.2, vehicles: false },
    { id: 'towpathEast', points: [[362, -3], [372, 28], [396, 62], [436, 94], [452, 128], [462, 164], [468, 172]], surface: 'track', width: 2, traffic: 0.2, vehicles: false },
  ],
  lines: [
    // The front on the high ground.
    { id: 'startHedge', points: [[0, 498], [50, 486], [104, 474], [131, 470]], height: 3.2 },
    { id: 'startHedge2', points: [[150, 462], [226, 470], [326, 458], [420, 462], [512, 452]], height: 3.2 },
    { id: 'outpostHedge', points: [[0, 440], [60, 436], [120, 426], [162, 430]], height: 3.4 },
    { id: 'outpostHedge2', points: [[176, 420], [240, 418], [330, 408], [430, 412], [508, 404]], height: 3.2 },
    // Fields on the plateau in the south-west, and the edge where the slope begins.
    { id: 'plateau1', points: [[0, 300], [52, 302], [98, 298]], height: 3.4 },
    { id: 'plateau2', points: [[0, 214], [60, 220], [104, 224]], height: 3.4 },
    { id: 'plateau3', points: [[0, 120], [60, 124], [110, 164]], height: 3.4 },
    { id: 'edge1', points: [[104, 296], [160, 290], [214, 270], [262, 262], [300, 276]], height: 3.6 },
    { id: 'edge2', points: [[108, 228], [170, 232], [238, 222], [300, 216], [352, 226], [392, 236]], height: 3 },
    { id: 'southEdge', points: [[116, 160], [150, 100], [200, 60], [226, 0]], height: 3.4 },
    { id: 'southTerrace', points: [[200, 60], [262, 66], [318, 62]], height: 3 },
    // Terrace walls below the steps.
    // Around the station: the yard, and the stationmaster's paddock beside it.
    { id: 'stationHedge', points: [[399, 63], [420, 51], [439, 41]], height: 2.6 }, { id: 'stationHedge2', points: [[415, 53], [413, 28], [418, 1]], height: 2.6 }, { id: 'eastHedge', points: [[468, 46], [500, 38], [530, 44]], height: 2.8 },
    { id: 'terraceWall1', kind: 'stoneWall', straight: true, points: [[312, 322], [350, 318], [392, 322], [440, 316]], height: 1.6 },
    { id: 'terraceWall2', kind: 'stoneWall', straight: true, points: [[330, 342], [380, 344], [436, 342]], height: 1.4 },
    { id: 'churchWall', kind: 'stoneWall', straight: true, points: [[412, 268], [416, 283], [436, 286], [444, 279]], height: 1.3 },
    // The eastern bank.
    { id: 'railway', kind: 'railway', points: [[430, -2], [444, 14], [500, 86], [556, 158], [604, 236], [640, 316]], curved: true, overRoads: true, width: 4, height: 0.4 },
    { id: 'eastHedge1', points: [[534, 0], [560, 50], [596, 104]], height: 3.2 },
    { id: 'eastHedge2', points: [[600, 176], [622, 166], [640, 168]], height: 3.4 },
    { id: 'stationWall', kind: 'stoneWall', straight: true, points: [[430, 46], [448, 74], [466, 88]], height: 1.4 },
  ],
  streets: [
    { id: 'romanWest', line: [[134.5, 470], [168.5, 414], [184, 393]], side: 'right', front: [8, 12], deep: [6.5, 8], between: [1, 5], empty: 0.2, damage: [0.3, 0.9], plot: 24 },
    { id: 'romanEast', line: [[143, 471], [175.5, 417], [199, 387.5]], side: 'left', front: [8, 12], deep: [6.5, 8], between: [1, 5], empty: 0.25, damage: [0.3, 0.9], plot: 24 },
    { id: 'townHallNorth', line: [[82, 510.5], [54, 524.5], [14, 543]], side: 'right', front: [8, 13], deep: [7, 8.5], between: [0, 4], empty: 0.15, damage: [0.2, 0.7], plot: 26 },
    { id: 'townHallSouth', line: [[120, 484.5], [104, 491], [50, 517], [10, 535]], side: 'left', front: [8, 12], deep: [6.5, 8], between: [1, 6], empty: 0.2, damage: [0.2, 0.8], plot: 24 },
    { id: 'mainUpperNorth', line: [[190, 342.5], [217.5, 332.5], [262, 304.5]], side: 'left', front: [7, 11], deep: [6.5, 8], between: [0, 3], empty: 0.2, damage: [0.4, 0.95], plot: 18 },
    { id: 'mainUpperSouth', line: [[186, 334.5], [213, 324], [259, 295.5], [286, 284]], side: 'right', front: [7, 11], deep: [7, 8.5], between: [0, 2], empty: 0.15, damage: [0.4, 0.95], plot: 22 },
    { id: 'mainLowerNorth', line: [[300, 288.5], [317, 282.5], [343, 276.5], [370, 276.5], [388, 272]], side: 'left', front: [7, 10], deep: [7, 8.5], between: [0, 1], empty: 0.1, damage: [0.4, 0.95], plot: 20 },
    { id: 'mainLowerSouth', line: [[296, 279.5], [314, 273.5], [342, 267.5], [369, 267.5], [383, 264], [400, 251]], side: 'right', front: [7, 10], deep: [7, 8.5], between: [0, 1], empty: 0.12, damage: [0.4, 0.95], plot: 22 },
    // Around the square between the church and the bridge.
    { id: 'squareSouth', line: [[401, 250], [417, 232.5], [423.5, 219]], side: 'right', front: [7, 9], deep: [7, 8.5], between: [0, 1], empty: 0.1, damage: [0.45, 0.95], plot: 0 },
    { id: 'squareEast', line: [[453, 263], [474, 296]], side: 'right', front: [7, 10], deep: [7, 8], between: [0, 1.5], empty: 0.15, damage: [0.4, 0.9], plot: 16 },
    { id: 'squareWest', line: [[452.5, 279], [464, 297]], side: 'left', front: [7, 9], deep: [6.5, 7.5], between: [0, 1], damage: [0.4, 0.9], plot: 16 },
    { id: 'riverNorthWest', line: [[470, 306], [488, 334], [503, 360]], side: 'left', front: [8, 12], deep: [6.5, 7.5], between: [1, 6], empty: 0.2, damage: [0.3, 0.8], plot: 20 },
    { id: 'riverSouthWest', line: [[412, 203], [385, 162], [366, 132]], side: 'right', front: [8, 12], deep: [6.5, 8], between: [1, 5], empty: 0.2, damage: [0.3, 0.85], plot: 20 },
    { id: 'eastBank', line: [[484.5, 160], [497, 124], [499.5, 110]], side: 'left', front: [8, 12], deep: [7, 8.5], between: [0, 3], empty: 0.15, damage: [0.3, 0.8], plot: 0 },
    { id: 'eastBankWest', line: [[476, 156], [488.5, 122], [495, 90]], side: 'right', front: [8, 11], deep: [7, 8], between: [0, 4], empty: 0.2, damage: [0.3, 0.85], plot: 0 },
  ],
  villages: [
    [[30, 500], [140, 455], [210, 370], [180, 350], [180, 310], [300, 250], [380, 235], [350, 120], [400, 120], [452, 200], [520, 360], [480, 370], [440, 300], [300, 320], [210, 400], [140, 500], [30, 560]],
    [[455, 170], [470, 90], [470, 40], [530, 40], [530, 90], [500, 170]],
  ],
  open: [[[372, 0], [396, 40], [448, 90], [466, 80], [430, 10], [420, 0]], [[520, 270], [548, 290], [600, 350], [630, 440], [636, 520], [596, 520], [540, 440], [530, 380]]],
  divide: { largest: 5000, smallest: 1700 },
  mix: { pasture: 5, meadow: 2.4, orchard: 2.8, oldOrchard: 1.6, wheat: 0.9, cutHay: 1, crops: 0.9 },
  fields: [
    { at: [560, 330], use: 'meadow' }, { at: [600, 420], use: 'pasture' }, { at: [410, 40], use: 'pasture' }, { at: [380, 300], use: 'oldOrchard' }, { at: [402, 292], use: 'garden', whole: true }, { at: [360, 334], use: 'oldOrchard' },
    { at: [240, 440], use: 'pasture' }, { at: [370, 436], use: 'cutHay' }, { at: [60, 460], use: 'pasture' },
  ],
  patches: [
    { outline: [[404, 262], [416, 252], [440, 258], [446, 262], [450, 256], [438, 244], [436, 226], [424, 228], [408, 248]], surface: 'pavedRoad', soft: 0.6 },
    { outline: [[472, 176], [486, 166], [492, 150], [478, 150]], surface: 'pavedRoad', soft: 0.5 },
    { outline: [[436, 48], [452, 56], [470, 76], [464, 86], [448, 72]], surface: 'courtyard', soft: 2 },
    { outline: [[112, 470], [128, 474], [126, 482], [110, 484]], surface: 'courtyard', soft: 1 },
    { outline: [[418, 268], [440, 270], [442, 278], [420, 280]], surface: 'courtyard', soft: 1.5 },
  ],
  harm: { wrecked: 0.38, hit: 0.16 },
  buildings: [
    { id: 'church', kind: 'church', at: [429, 263], size: [22, 9.5], front: 166, damage: 0.35 },
    { id: 'townHall', kind: 'manor', alone: true, at: [95, 510], size: [16, 9], front: 208, storeys: 3, damage: 0.3 },
    { id: 'cornerHouse', kind: 'house', at: [278, 318], size: [12, 8], front: 138, storeys: 3, damage: 0.4 },
    { id: 'bridgeInn', kind: 'shop', at: [444, 236], size: [12, 8], front: 246, storeys: 3, damage: 0.45 },
    { id: 'station', kind: 'house', at: [465, 60], size: [18, 8], front: 126, storeys: 2, damage: 0.35, walls: 'brick' },
    { id: 'goodsShed', kind: 'barn', at: [450, 40], size: [16, 8], front: 126, damage: 0.4, walls: 'brick' },
    { id: 'eastFarm', kind: 'farmhouse', at: [604, 84], size: [16, 7], front: 330, damage: 0.25 },
    { id: 'eastBarn', kind: 'barn', at: [622, 74], size: [15, 8], front: 330, damage: 0.3 },
    { id: 'plateauFarm', kind: 'farmhouse', at: [60, 262], size: [17, 7], front: 178, damage: 0.3 },
    { id: 'plateauBarn', kind: 'barn', at: [78, 250], size: [18, 8], front: 268, damage: 0.4 },
    { id: 'southFarm', kind: 'farmhouse', at: [172, 128], size: [16, 7], front: 140, damage: 0.3 },
    { id: 'northFarm', kind: 'farmhouse', at: [330, 560], size: [17, 7], front: 180, damage: 0.15 },
    { id: 'northBarn', kind: 'barn', at: [350, 548], size: [18, 8], front: 270 },
    { id: 'riverHouse', kind: 'house', at: [536, 440], size: [11, 7], front: 300, damage: 0.4 },
  ],
  gaps: [
    { at: [80, 479] }, { at: [200, 467] }, { at: [370, 460] }, { at: [470, 456], kind: 'hole' }, { at: [40, 437], kind: 'hole' }, { at: [280, 413] }, { at: [380, 410], kind: 'hole' }, { at: [470, 408] },
    { at: [350, 318], kind: 'hole' }, { at: [410, 319] }, { at: [380, 344], kind: 'hole' }, { at: [330, 342] }, { at: [424, 284] }, { at: [270, 218] }, { at: [180, 286] }, { at: [330, 222], kind: 'hole' }, { at: [452, 50] },
  ],
  dugIn: [
    // The far bank: under the railway and on the hill behind it.
    { at: [610, 172], long: 14 }, { at: [548, 26], long: 14 }, { at: [582, 82], long: 12 },
    // Behind the edge of the plateau, and in front of the upper street.
    { at: [250, 258], long: 16 }, { at: [180, 226], long: 14 }, { at: [90, 424], long: 14 }, { at: [300, 406], long: 14 }, { at: [400, 406], long: 14 },
  ],
  paths: [[[250, 340], [262, 366]], [[418, 262], [406, 258]], [[366, 360], [360, 344], [364, 320], [350, 292]]],
  rows: [
    { line: [[70, 372], [180, 347]], kind: 'elm', every: 12 }, { line: [[524, 50], [574, 12]], kind: 'elm', every: 10 }, { line: [[470, 100], [456, 78]], kind: 'poplar', every: 6 },
  ],
  trees: [
    { at: [436, 276], kind: 'elm', crown: 4.6, height: 14 }, { at: [118, 478], kind: 'elm', crown: 4.4, height: 13 }, { at: [70, 252], kind: 'oak', crown: 4.8, height: 13 }, { at: [488, 36], kind: 'elm', crown: 4, height: 12 },
  ],
  props: [
    ['rubblePile', 436, 212], ['rubblePile', 466, 172], ['rubblePile', 412, 258], ['pump', 429, 246], ['signpost', 436, 230, 40], ['bench', 122, 478, 120],
    ...[[416, 276], [419, 277], [422, 278], [425, 279], [443, 274]].map(([x, y]): [string, number, number, number] => ['grave', x!, y!, 0]),
    ['crate', 452, 64, 30], ['crate', 453.6, 65.4, 60], ['barrel', 447, 59], ['barrel', 446, 58], ['logPile', 460, 78, 36], ['planks', 440, 53, 120],
    ['well', 66, 250], ['cart', 72, 244, 20], ['dungHeap', 66, 240], ['well', 336, 550], ['cart', 334, 540, 90], ['dungHeap', 340, 536], ['haystack', 300, 556], ['haystack', 290, 550],
    ['washingLine', 180, 372, 30], ['deadCow', 200, 444, 30], ['deadCow', 340, 432, 120], ['deadCow', 350, 440, 200], ['haystack', 560, 330], ['haystack', 580, 380], ['cart', 612, 92, 300], ['woodpile', 598, 94, 60],
    ['sandbags', 480, 176, 45], ['sandbags', 562, 146, 40], ['boat', 452, 160, 10],
  ],
  shelled: [
    { at: [300, 290], radius: 100, craters: 55 }, { at: [430, 230], radius: 65, craters: 45 }, { at: [490, 130], radius: 70, craters: 36 }, { at: [280, 430], radius: 110, craters: 50 }, { at: [90, 440], radius: 70, craters: 30 },
    { at: [580, 110], radius: 80, craters: 40 }, { at: [480, 380], radius: 80, craters: 26 }, { at: [180, 220], radius: 90, craters: 24 },
  ],
  places: [
    { id: 'bridge', name: 'The ruined bridge', at: [430, 226], radius: 24, value: 3 },
    { id: 'church-place', name: 'The church', at: [428, 266], radius: 22, value: 2 },
    { id: 'steps-place', name: 'The break-neck steps', at: [292, 298], radius: 24, value: 2 },
    { id: 'upperTown', name: 'The upper town', at: [122, 486], radius: 28, value: 1 },
    { id: 'edge', name: 'The edge of the plateau', at: [232, 246], radius: 28, value: 1 },
    { id: 'station-place', name: 'The station', at: [474, 64], radius: 28, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'The high ground', outline: [[0, 518], [40, 508], [84, 488], [112, 482], [130, 492], [150, 500], [240, 504], [330, 500], [420, 502], [520, 496], [562, 532], [612, 590], [640, 640], [0, 640]] },
    { role: 'defender', name: 'The town and the slope', outline: [[0, 0], [270, 0], [330, 84], [384, 168], [418, 212], [446, 246], [500, 338], [508, 388], [430, 394], [330, 392], [240, 402], [176, 402], [120, 410], [60, 420], [0, 424]] },
    { role: 'defender', name: 'The far bank', use: 'start', outline: [[400, 0], [640, 0], [640, 330], [600, 268], [560, 230], [500, 212], [476, 180], [462, 130], [440, 84], [404, 44]] },
  ],
  views: [
    { name: 'far', at: [320, 320], width: 960 }, { name: 'normal', at: [400, 250], width: 210 }, { name: 'close', at: [430, 246], width: 80 },
    { name: 'steps', at: [290, 306], width: 130 }, { name: 'upper', at: [120, 490], width: 150 }, { name: 'east', at: [500, 110], width: 170 }, { name: 'plateau', at: [110, 230], width: 180 },
  ],
  approaches: [
    { name: 'Down the Roman road and the steps', path: [[128, 500], [139, 470], [172, 415], [219, 364], [262, 366], [304, 352], [305, 327], [297, 315], [287, 303], [293, 287], [342, 272]],
      drawback: 'Houses give cover all the way, but the steps are narrow and every man comes out at the same corner' },
    { name: 'The main street', path: [[76, 480], [60, 440], [65, 366], [131, 349], [216, 328], [293, 286], [342, 272], [386, 268], [420, 237]],
      drawback: 'The quick way for tanks from the west, but the guns on the far bank see it turn by turn', vehicles: true },
    { name: 'The river road from the north', path: [[556, 500], [519, 447], [512, 420], [516, 392], [508, 361], [492, 333], [472, 300], [451, 269], [434, 240]],
      drawback: 'Flat and quick, not seen from the upper street, but side on to the far bank at a hundred metres', vehicles: true },
    { name: 'Around the plateau and up the river road', path: [[20, 470], [24, 330], [90, 230], [150, 176], [234, 156], [322, 118], [357, 111], [389, 160], [416, 201]],
      drawback: 'Hidden behind the edge for most of the way, but the longest, and it takes the men far from help' },
  ],
  longViews: [
    { name: 'The hill on the far bank, over the whole town', from: [610, 172], radius: 45, eye: 1.6 },
    { name: 'The hill in the south-east, up the slope', from: [575, 60], radius: 60, eye: 1.6 },
    { name: 'The railway bank', from: [540, 140], radius: 50, eye: 1.6 },
    { name: 'The eastern slope faces the town', from: [600, 210], radius: 105 },
    { name: 'The station over the southern slope', from: [465, 60], radius: 45, eye: 4.4 },
    { name: 'The slope is the stage: it looks at the far bank and the far bank at it', from: [340, 200], radius: 150 },
    { name: 'The river meadows in the north', from: [580, 400], radius: 110 },
    { name: 'The upper town looks over the valley', from: [420, 480], radius: 150 },
  ],
};

export const build = (): BattleMap => compose(plan);
