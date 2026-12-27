import { compose } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * Hill 239 above the hamlet of Oktyabr, 16 February 1944. The long view: see NOTES.md for sources, what is real and what is invented.
 * North is up. The relief force comes from the hamlet and the fields in the west. Behind the top the ground falls into a deep wooded valley.
 */
export const plan: MapPlan = {
  id: 'hill239', name: 'Hill 239', width: 760, height: 720, seed: 2391, season: 'winter',
  snow: {
    cover: 0.74, wind: 60, frozen: true,
    trampled: [
      { line: [[230, 60], [320, 110], [420, 170], [500, 260], [560, 330]], width: 26, much: 0.6 }, { line: [[300, 352], [370, 404], [460, 424], [560, 410]], width: 18, much: 0.8 },
      { line: [[590, 400], [640, 340], [700, 300], [764, 280]], width: 24, much: 0.8 }, { line: [[640, 340], [650, 260], [700, 180]], width: 14, much: 0.6 }, { line: [[140, 480], [200, 500], [270, 540]], width: 8, much: 0.7 },
    ],
  },
  ground: {
    step: 40, base: 170, rough: 0.35,
    heights: [
      [174.9, 177.9, 182.1, 186.7, 191.5, 196.1, 200.9, 205.4, 209.6, 214.1, 218.6, 222.3, 225.7, 228.2, 229.8, 230.5, 230.8, 231.0, 230.9, 230.6],
      [180.4, 182.9, 186.3, 190.7, 195.3, 199.7, 203.9, 208.0, 211.7, 215.4, 219.2, 223.2, 227.1, 229.6, 231.2, 231.9, 231.9, 231.8, 231.6, 231.6],
      [185.8, 187.9, 190.8, 194.8, 198.9, 203.0, 207.1, 210.8, 214.1, 217.0, 219.5, 223.1, 227.3, 230.1, 231.8, 232.9, 233.0, 232.6, 232.5, 232.7],
      [191.0, 192.8, 195.3, 198.6, 202.2, 206.1, 209.8, 213.2, 216.5, 219.4, 221.1, 223.4, 226.9, 229.8, 231.9, 233.2, 233.4, 233.1, 233.2, 233.5],
      [193.8, 196.0, 199.0, 202.4, 205.7, 208.9, 212.1, 215.3, 218.8, 221.9, 223.7, 225.4, 227.7, 229.7, 231.3, 232.6, 233.3, 233.4, 233.7, 234.1],
      [192.1, 195.8, 200.4, 205.2, 208.7, 211.4, 214.3, 217.4, 220.8, 223.4, 225.5, 227.9, 229.9, 231.0, 231.4, 232.0, 233.0, 233.7, 234.2, 234.6],
      [187.2, 193.2, 200.1, 206.8, 211.2, 213.8, 216.2, 218.9, 221.8, 224.2, 226.5, 229.2, 231.6, 233.1, 233.4, 232.9, 232.8, 233.3, 233.9, 234.2],
      [183.1, 190.7, 199.4, 207.3, 212.9, 216.1, 218.1, 219.9, 222.2, 224.7, 227.2, 230.1, 233.3, 236.0, 237.1, 236.3, 234.4, 232.9, 232.5, 232.2],
      [182.0, 189.7, 199.0, 206.8, 213.1, 217.6, 220.1, 221.8, 223.6, 225.8, 228.2, 231.7, 236.2, 239.8, 241.3, 240.8, 238.4, 235.1, 232.6, 230.2],
      [182.7, 189.9, 198.9, 206.6, 212.8, 217.9, 221.4, 223.8, 225.7, 228.0, 230.9, 234.5, 238.8, 242.4, 243.9, 243.9, 242.3, 239.0, 234.9, 230.1],
      [185.7, 192.0, 199.9, 207.3, 213.5, 218.4, 221.8, 224.6, 227.3, 230.8, 234.4, 237.5, 240.1, 242.5, 244.1, 244.5, 243.7, 241.2, 237.0, 231.6],
      [191.1, 196.7, 203.1, 209.4, 215.1, 219.5, 222.1, 225.0, 229.2, 233.6, 237.2, 239.4, 240.5, 241.5, 242.7, 243.1, 242.5, 240.5, 236.5, 231.5],
      [196.6, 201.8, 206.8, 211.9, 216.6, 220.2, 222.4, 225.9, 231.1, 235.6, 238.4, 239.5, 239.3, 238.5, 238.4, 238.8, 238.7, 237.1, 233.6, 229.0],
      [199.9, 204.7, 209.2, 213.7, 217.8, 220.7, 223.0, 227.0, 231.6, 234.9, 236.9, 237.3, 235.4, 232.0, 229.9, 230.2, 231.2, 231.3, 229.2, 225.1],
      [200.2, 204.9, 209.5, 214.1, 218.1, 221.1, 224.4, 228.2, 230.4, 231.1, 231.9, 232.1, 229.7, 224.2, 220.0, 219.9, 221.9, 223.6, 223.2, 220.0],
      [197.5, 202.4, 207.3, 212.6, 217.3, 221.4, 225.9, 228.3, 227.3, 225.1, 224.5, 224.5, 222.4, 216.7, 211.9, 211.6, 214.3, 216.9, 217.3, 214.6],
      [193.0, 197.6, 202.5, 208.9, 215.2, 220.8, 225.3, 226.1, 222.7, 218.4, 216.2, 215.6, 213.9, 209.1, 205.0, 205.3, 208.9, 212.2, 212.8, 210.0],
      [188.0, 191.8, 195.9, 202.6, 210.1, 216.2, 220.6, 221.4, 217.8, 212.6, 208.7, 207.1, 205.9, 202.3, 199.2, 200.4, 204.5, 207.8, 208.1, 205.4],
      [184.5, 187.6, 190.8, 196.4, 202.7, 208.2, 213.1, 215.0, 212.3, 207.2, 202.0, 199.2, 198.5, 196.6, 195.2, 197.2, 200.9, 203.1, 202.7, 201.1],
    ],
    folds: [
      // The top a little sharper than in truth, so that a tank behind it shows only its turret.
      { path: [[430, 470], [520, 446], [600, 402], [690, 356]], depth: -1.6, width: 44 },
      // A dell from the south-west. Tanks in it are out of sight until two hundred metres from the top.
      { path: [[300, -20], [350, 50], [404, 120], [440, 190], [486, 244], [540, 276]], depth: 4.4, width: 36 },
      // Old field banks across the slope: just high enough for a hull.
      { path: [[330, 130], [366, 200], [392, 280], [400, 350]], depth: -1.7, width: 15 }, { path: [[476, 150], [520, 204], [566, 250]], depth: -1.6, width: 15 }, { path: [[470, 300], [486, 350], [484, 400]], depth: -1.5, width: 13 },
      { path: [[640, 190], [690, 240], [740, 262]], depth: -1.6, width: 15 }, { path: [[650, 380], [690, 420], [740, 440]], depth: -1.5, width: 14 },
      // The bottom of the valley, a dip in the meadow.
      { path: [[170, 610], [240, 650], [310, 634], [380, 646]], depth: 2.6, width: 13 },
      // Washouts: one eats its way up from the hamlet towards the top, others come out of the valley.
      { path: [[250, 430], [300, 446], [350, 440], [400, 452]], depth: 3.4, width: 12 }, { path: [[470, 600], [476, 550], [462, 510], [446, 478]], depth: 4, width: 13 }, { path: [[640, 560], [630, 510], [616, 470], [612, 440]], depth: 4, width: 13 },
    ],
  },
  roads: [
    { id: 'westLane', points: [[-3, 345], [35, 352], [73, 378], [98, 398], [119, 399], [116, 421], [121, 449], [132, 480]], surface: 'mud', width: 4.4, traffic: 0.8 },
    { id: 'northLane', points: [[-3, 562], [19, 562], [46, 557], [75, 542], [94, 525], [111, 502], [132, 480], [149, 487], [171, 498], [191, 493], [219, 453], [251, 402], [291, 348]], surface: 'mud', width: 4.4, traffic: 0.8 },
    { id: 'southLane', points: [[119, 399], [130, 368], [120, 317], [115, 283], [119, 264], [134, 229], [168, 253], [195, 268], [235, 292], [286, 323], [291, 348]], surface: 'mud', width: 4.2, traffic: 0.6 },
    { id: 'lysyankaTrack', points: [[134, 229], [115, 210], [70, 164], [11, 137], [-3, 130]], surface: 'mud', width: 4.2, traffic: 0.8 },
    // A field road worn into the slope, from the last house to the shoulder of the hill.
    { id: 'hollow', points: [[291, 348], [310, 364], [327, 379], [368, 403], [403, 422]], surface: 'mud', width: 4.4, traffic: 0.8, sunken: 1.5 },
    { id: 'hillTrack', points: [[403, 422], [443, 424], [470, 394], [504, 324], [529, 293], [570, 272], [620, 262], [660, 272]], surface: 'track', width: 3.4, traffic: 0.7 },
    { id: 'highRoad', points: [[296, -3], [352, 48], [420, 86], [484, 144], [544, 180], [604, 236], [660, 272], [716, 310], [763, 352]], surface: 'mud', width: 5.6, traffic: 0.9 },
    { id: 'woodPath', points: [[191, 493], [232, 556], [320, 606], [420, 624], [500, 594], [560, 536], [596, 470], [604, 420]], surface: 'track', width: 2.2, traffic: 0.3, vehicles: false },
    { id: 'valleyPath', points: [[420, 624], [520, 650], [620, 640], [700, 600], [763, 590]], surface: 'track', width: 2.2, traffic: 0.3, vehicles: false },
  ],
  lines: [
    // Hacked into frozen ground: short pieces, nowhere deep.
    { id: 'topTrench1', kind: 'trench', straight: true, points: [[560, 436], [552, 420], [554, 402]], width: 1, height: 1.1 }, { id: 'topTrench2', kind: 'trench', straight: true, points: [[570, 380], [580, 366], [596, 360]], width: 1, height: 1.1 },
    { id: 'topTrench3', kind: 'trench', straight: true, points: [[618, 356], [632, 346], [640, 332]], width: 1, height: 1.1 }, { id: 'backTrench', kind: 'trench', straight: true, points: [[626, 420], [642, 412], [654, 398]], width: 1, height: 1.1 },
    { id: 'cornerTrench', kind: 'trench', straight: true, points: [[410, 461], [420, 470], [433, 476]], width: 1, height: 1.1 }, { id: 'roadTrench', kind: 'trench', straight: true, points: [[634, 246], [644, 236], [646, 222]], width: 1, height: 1.1 },
    { id: 'groveTrench', kind: 'trench', straight: true, points: [[682, 126], [688, 112], [698, 104]], width: 1, height: 1.1 }, { id: 'shoulderTrench', kind: 'trench', straight: true, points: [[498, 440], [494, 424], [498, 410]], width: 1, height: 1.1 },
    { id: 'valleyTrench', kind: 'trench', straight: true, points: [[384, 550], [389, 566], [387, 582]], width: 1, height: 1.1 }, { id: 'climbTrench', kind: 'trench', straight: true, points: [[556, 508], [566, 500], [580, 498]], width: 1, height: 1.1 },
    // The yar: rain has cut it into the bottom of the valley, with walls as steep as a house. Men slide down and climb out. Nothing on tracks does.
    { id: 'yar', kind: 'ditch', points: [[418, 724], [412, 680], [420, 640], [414, 606], [420, 570], [428, 536], [446, 508], [452, 484], [446, 470]], width: 4, height: 2.8 },
    { id: 'yarArm', kind: 'ditch', points: [[446, 470], [436, 458], [418, 452], [400, 452]], width: 3.4, height: 2.2 },
    { id: 'pastureFence', kind: 'fence', points: [[282, 262], [276, 222], [240, 196], [196, 186], [152, 194]], height: 1.2 },
  ],
  homesteads: [
    { id: 'west1', line: [[8, 345], [73, 378], [114, 399]], side: 'left', plot: [28, 34], deep: 44, damage: [0, 0.5] }, { id: 'west2', line: [[8, 345], [73, 378], [110, 397]], side: 'right', plot: [28, 34], deep: 40, empty: 0.1, damage: [0, 0.5] },
    { id: 'northA', line: [[8, 562], [46, 557], [111, 502]], side: 'right', plot: [31, 36], deep: 40, empty: 0.1, damage: [0, 0.5] }, { id: 'north2', line: [[138, 484], [171, 498], [196, 490], [219, 453], [251, 402], [280, 362]], side: 'left', plot: [27, 33], deep: 42, damage: [0.1, 0.8] },
    { id: 'north3', line: [[196, 488], [219, 453], [251, 402], [286, 350]], side: 'right', plot: [27, 33], deep: 40, damage: [0.1, 0.8] }, { id: 'south1', line: [[122, 260], [136, 231], [195, 268], [286, 323]], side: 'left', plot: [28, 34], deep: 38, damage: [0.1, 0.7] },
    { id: 'south2', line: [[140, 230], [195, 266], [286, 321]], side: 'right', plot: [28, 34], deep: 36, empty: 0.2, damage: [0.1, 0.8] },
  ],
  villages: [[[-10, -10], [-10, 730], [770, 730], [770, -10]]],
  open: [[[-10, -10], [770, -10], [770, 730], [-10, 730]]],
  divide: { largest: 0, smallest: 100 },
  mix: { meadow: 1, pasture: 1 },
  fields: [
    { at: [60, 60], use: 'ploughed', whole: true }, { at: [440, 300], use: 'cutHay', whole: true }, { at: [560, 60], use: 'ploughed', whole: true }, { at: [700, 420], use: 'cutHay', whole: true }, { at: [600, 270], use: 'cutHay', whole: true },
  ],
  woods: [
    { outline: [[396, 724], [404, 670], [392, 620], [398, 566], [412, 520], [440, 494], [500, 482], [560, 470], [610, 462], [660, 470], [710, 458], [764, 420], [764, 724]], spacing: 7.4, kinds: ['oak', 'oak', 'oak', 'birch', 'elm'], bushes: 1.6 },
    { outline: [[-4, 610], [30, 600], [70, 620], [80, 660], [50, 700], [40, 724], [-4, 724]], spacing: 7.4, kinds: ['oak', 'willow', 'birch', 'elm'], bushes: 2.4 },
    { outline: [[690, 92], [728, 78], [764, 100], [764, 168], [716, 158], [694, 128]], spacing: 6.8, kinds: ['oak', 'birch', 'birch', 'elm'], bushes: 2 },
    { outline: [[-4, 250], [30, 256], [48, 290], [30, 318], [-4, 322]], spacing: 7.4, kinds: ['willow', 'willow', 'birch'], bushes: 2.6 },
  ],
  harm: { wrecked: 0.24, hit: 0.12 },
  buildings: [
    { id: 'lastHouse', kind: 'house', at: [312, 338], size: [12, 6.2], front: 320, storeys: 1, walls: 'clay', roof: 'thatch', damage: 0.6 },
    { id: 'lastBarn', kind: 'barn', at: [318, 322], size: [13, 6.5], front: 40, walls: 'clay', roof: 'thatch', damage: 0.7 },
    { id: 'roadHut', kind: 'house', at: [436, 76], size: [10, 6], front: 330, storeys: 1, walls: 'timber', roof: 'tin', damage: 0.5 },
    { id: 'fieldBarn', kind: 'barn', at: [690, 330], size: [20, 8], front: 210, walls: 'timber', roof: 'thatch', damage: 0.6 },
  ],
  trees: [{ at: [598, 408], kind: 'oak', crown: 4.4, height: 11 }, { at: [330, 60], kind: 'poplar', crown: 1.8, height: 16 }],
  rows: [
    { line: [[306, -4], [360, 40], [428, 78], [492, 136], [552, 172]], kind: 'poplar', every: 23 }, { line: [[250, 440], [300, 456], [352, 450], [398, 460]], kind: 'bush', every: 5 },
    { line: [[330, 136], [364, 204], [390, 284]], kind: 'bush', every: 11 }, { line: [[150, 520], [190, 540], [230, 590]], kind: 'bush', every: 7 }, { line: [[250, 662], [300, 646], [350, 652], [392, 652]], kind: 'bush', every: 6 },
  ],
  props: [
    // Straw of the collective farm, stacked in long rows. The best cover on the hill, and everybody knows it.
    ['haystack', 420, 236], ['haystack', 423.6, 238], ['haystack', 427.2, 240], ['haystack', 430.8, 242], ['haystack', 434.4, 244], ['haystack', 526, 330], ['haystack', 529, 333], ['haystack', 532, 336], ['haystack', 535, 339], ['haystack', 700, 390], ['haystack', 704, 391], ['haystack', 708, 392], ['haystack', 712, 393],
    ['haystack', 330, 190], ['haystack', 333.4, 188], ['haystack', 336.8, 186], ['haystack', 560, 110], ['haystack', 563.4, 112], ['haystack', 566.8, 114], ['haystack', 640, 60], ['haystack', 643, 63], ['haystack', 240, 110], ['haystack', 243, 107], ['haystack', 120, 100], ['haystack', 124, 101], ['haystack', 60, 60], ['haystack', 160, 40], ['haystack', 60, 210], ['haystack', 500, 40],
    ['haystack', 620, 180], ['haystack', 623, 177], ['haystack', 740, 220], ['haystack', 743, 223], ['haystack', 30, 460], ['haystack', 74, 480], ['haystack', 210, 330], ['haystack', 176, 400], ['haystack', 226, 380], ['haystack', 400, 20], ['haystack', 700, 30], ['haystack', 160, 150], ['haystack', 250, 180], ['haystack', 60, 430], ['haystack', 160, 340], ['haystack', 460, 330], ['haystack', 380, 90], ['haystack', 330, 468], ['haystack', 334, 470],
    ['well', 126, 408], ['signpost', 300, 14, 40], ['signpost', 652, 280, 20], ['cart', 304, 352, 60], ['cart', 262, 396, 200], ['deadHorse', 268, 390, 80], ['deadHorse', 380, 414, 20], ['crate', 632, 408, 10], ['crate', 633.4, 409, 50], ['barrel', 640, 420], ['cart', 660, 420, 120], ['logPile', 646, 428, 30], ['logPile', 392, 542, 20], ['logPile', 394, 590, 170], ['logPile', 396, 600, 60], ['haystack', 296, 622], ['haystack', 300, 560], ['haystack', 304, 561], ['haystack', 240, 640], ['haystack', 330, 680], ['haystack', 340, 520], ['woodpile', 540, 520, 40], ['sandbags', 588, 390, 200], ['sandbags', 604, 384, 160],
  ],
  // Two days of tanks before this one.
  before: {
    wrecks: [
      { vehicle: 't34', at: { x: 566, y: 352 }, heading: 4.1, burnt: true }, { vehicle: 't34', at: { x: 470, y: 268 }, heading: 4.4, burnt: true }, { vehicle: 't34', at: { x: 612, y: 296 }, heading: 3.8, burnt: true }, { vehicle: 't34', at: { x: 520, y: 408 }, heading: 4.9, burnt: true }, { vehicle: 'su76', at: { x: 700, y: 356 }, heading: 4.2, burnt: false },
      { vehicle: 'panther', at: { x: 414, y: 320 }, heading: 1.2, burnt: true }, { vehicle: 'panzer4', at: { x: 456, y: 206 }, heading: 0.9, burnt: true }, { vehicle: 'panther', at: { x: 360, y: 82 }, heading: 0.7, burnt: false }, { vehicle: 'sdkfz251', at: { x: 372, y: 388 }, heading: 1.0, burnt: true }, { vehicle: 'sdkfz251', at: { x: 318, y: 262 }, heading: 1.4, burnt: true },
    ],
    tracks: [
      [{ x: 220, y: 40 }, { x: 290, y: 90 }, { x: 350, y: 140 }, { x: 420, y: 180 }, { x: 456, y: 206 }], [{ x: 214, y: 60 }, { x: 260, y: 160 }, { x: 330, y: 240 }, { x: 390, y: 300 }, { x: 414, y: 320 }], [{ x: 764, y: 240 }, { x: 690, y: 280 }, { x: 612, y: 296 }], [{ x: 764, y: 300 }, { x: 680, y: 330 }, { x: 600, y: 330 }, { x: 540, y: 300 }, { x: 470, y: 268 }],
      [{ x: 720, y: 400 }, { x: 650, y: 390 }, { x: 590, y: 420 }, { x: 520, y: 408 }], [{ x: 700, y: 300 }, { x: 640, y: 350 }, { x: 566, y: 352 }], [{ x: 226, y: 20 }, { x: 300, y: 60 }, { x: 360, y: 82 }],
    ],
  },
  shelled: [{ at: [590, 390], radius: 90, craters: 80 }, { at: [470, 420], radius: 70, craters: 34 }, { at: [460, 260], radius: 100, craters: 44 }, { at: [300, 360], radius: 60, craters: 26 }, { at: [650, 260], radius: 60, craters: 22 }, { at: [210, 400], radius: 90, craters: 20 }],
  places: [
    { id: 'top', name: 'Hill 239', at: [598, 392], radius: 40, value: 3 },
    { id: 'corner', name: 'The corner of the wood', at: [430, 470], radius: 28, value: 2 },
    { id: 'junction', name: 'The road behind the hill', at: [656, 262], radius: 32, value: 2 },
    { id: 'valleyPost', name: 'The edge of the wood', at: [400, 572], radius: 28, value: 1 },
    { id: 'lastPlace', name: 'The last houses of Oktyabr', at: [300, 344], radius: 28, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'Oktyabr and the fields below', outline: [[0, 0], [230, 0], [250, 110], [230, 260], [256, 330], [240, 410], [184, 520], [110, 640], [0, 640]] },
    { role: 'defender', name: 'The hill', outline: [[440, 0], [760, 0], [760, 720], [370, 720], [380, 560], [424, 460], [440, 300], [440, 140]] },
  ],
  views: [
    { name: 'far', at: [380, 360], width: 1120 }, { name: 'normal', at: [540, 380], width: 230 }, { name: 'close', at: [578, 372], width: 85 },
    { name: 'hamlet', at: [210, 400], width: 210 }, { name: 'hollow', at: [350, 390], width: 130 }, { name: 'dell', at: [440, 180], width: 200 }, { name: 'wood', at: [560, 500], width: 190 },
  ],
  approaches: [
    { name: 'The hollow road', path: [[220, 440], [251, 402], [291, 348], [327, 379], [368, 403], [403, 422], [460, 424], [520, 412], [570, 396]],
      drawback: 'Hidden for a hundred metres, and then it comes out on the shoulder, in front of every gun on the top' },
    { name: 'The dell', path: [[180, 40], [280, 20], [350, 60], [404, 120], [440, 190], [486, 244], [520, 300], [560, 350], [590, 384]],
      drawback: 'The only covered way for tanks. It is long, one follows the other in it, and it ends where the wrecks are standing' },
    { name: 'Through the valley', path: [[150, 510], [191, 520], [232, 556], [320, 606], [420, 624], [500, 594], [560, 536], [596, 470], [600, 420]],
      drawback: 'Nobody on the hill sees you, but the post at the edge of the wood does, two hundred metres over open snow. No vehicle can follow, and the climb is forty metres', vehicles: false },
    { name: 'The high road', path: [[200, 20], [296, -3], [352, 48], [420, 86], [484, 144], [544, 180], [604, 236], [640, 262], [630, 320], [606, 370]],
      drawback: 'Firm ground, straight into the back of the hill, with the flank open to the grove and to everything that comes from the east' },
  ],
  longViews: [
    { name: 'The top', from: [598, 392], radius: 240, eye: 1.6 }, { name: 'The southern plateau', from: [560, 120], radius: 280 }, { name: 'The western slope', from: [340, 230], radius: 260 }, { name: 'The fields below the hamlet', from: [90, 90], radius: 260 }, { name: 'The eastern plateau', from: [700, 300], radius: 200 }, { name: 'Oktyabr', from: [120, 420], radius: 230 }, { name: 'The wood in the valley', from: [540, 640], radius: 290 }, { name: 'The meadow in the north', from: [230, 640], radius: 220 },
  ],
  bare: [{ name: 'The hill and the plateau', outline: [[-4, -4], [764, -4], [764, 470], [440, 490], [300, 400], [240, 250], [-4, 240]] }, { name: 'The fields of the hamlet', outline: [[-4, 240], [280, 240], [300, 600], [290, 724], [-4, 724]] }],
};

export const build = (): BattleMap => compose(plan);
