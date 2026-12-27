import { compose } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * The river Gniloy Tikich, morning of 17 February 1944. The other bank: see NOTES.md for sources, what is real and what is invented.
 * North is up. The men of the pocket come down the long slope in the north-east. Beyond the river, in the west, runs the road to Lysyanka.
 */
export const plan: MapPlan = {
  id: 'tikich', name: 'The Gniloy Tikich', width: 720, height: 640, seed: 1702, season: 'winter',
  snow: { cover: 0.84, wind: 40, frozen: true,
    // Down the slope to the carts, along the bank to the north and south in search of a better place, and away over the meadow.
    trampled: [
      { line: [[723, 524], [660, 503], [600, 474], [540, 456], [470, 455], [410, 448], [376, 436]], width: 30 }, { line: [[376, 438], [350, 452], [322, 470], [306, 500]], width: 13, much: 0.8 }, { line: [[380, 428], [414, 396], [440, 340], [430, 276], [404, 258]], width: 11, much: 0.75 },
      { line: [[350, 405], [320, 380], [280, 366], [220, 358], [128, 332]], width: 14, much: 0.7 }, { line: [[690, 505], [672, 440], [686, 396], [668, 300], [650, 200], [600, 134], [552, 114]], width: 12, much: 0.7 }, { line: [[518, 106], [470, 102], [400, 100]], width: 11, much: 0.6 },
      { line: [[316, 268], [324, 250], [318, 226], [290, 214], [240, 220]], width: 6, much: 0.6 },
    ],
  },
  ground: {
    step: 40, base: 130, rough: 0.25,
    heights: [
      [146.8, 147.1, 147.6, 147.9, 147.7, 146.9, 145.8, 145.5, 145.9, 146.3, 146.5, 146.8, 147.0, 145.9, 144.0, 143.8, 145.8, 147.9, 148.6],
      [147.9, 147.9, 148.0, 148.0, 148.0, 147.5, 146.5, 145.8, 146.0, 146.4, 146.5, 146.1, 145.4, 143.9, 142.6, 143.7, 146.6, 148.5, 148.6],
      [149.3, 148.7, 148.2, 147.8, 147.6, 147.5, 147.1, 146.2, 145.8, 145.8, 145.2, 144.1, 143.1, 142.0, 141.9, 144.1, 147.0, 148.6, 149.0],
      [149.6, 148.8, 147.9, 147.4, 147.1, 147.3, 147.5, 147.2, 146.5, 145.7, 144.2, 142.4, 141.2, 140.8, 141.7, 144.2, 146.8, 148.6, 150.3],
      [149.0, 148.4, 147.6, 147.2, 147.1, 147.2, 147.7, 147.9, 147.4, 146.2, 144.0, 141.5, 140.3, 140.7, 142.5, 144.9, 146.9, 148.8, 151.9],
      [147.8, 147.9, 147.8, 147.8, 147.7, 147.5, 147.8, 147.9, 147.4, 146.1, 143.8, 141.4, 140.7, 142.2, 144.6, 146.8, 148.2, 150.0, 153.3],
      [146.8, 147.5, 148.2, 148.6, 148.5, 148.1, 147.8, 147.5, 146.6, 145.1, 143.0, 141.7, 142.5, 145.1, 147.8, 149.4, 150.7, 152.5, 155.2],
      [146.3, 147.4, 148.5, 149.2, 149.1, 148.5, 147.8, 146.8, 145.3, 143.6, 142.2, 142.5, 145.0, 148.2, 150.2, 151.2, 152.8, 155.3, 157.5],
      [146.4, 147.6, 148.9, 149.4, 149.2, 148.7, 147.6, 145.9, 143.8, 142.2, 141.6, 143.3, 146.8, 149.8, 150.9, 151.8, 154.2, 157.3, 159.3],
      [146.5, 147.5, 148.6, 149.0, 149.1, 148.6, 147.1, 144.7, 142.6, 141.4, 141.5, 143.9, 147.5, 150.1, 151.2, 152.4, 155.1, 158.3, 160.7],
      [146.2, 146.7, 147.6, 148.2, 148.5, 148.1, 146.1, 143.5, 141.6, 141.1, 142.2, 145.1, 148.6, 150.9, 152.1, 153.3, 155.7, 159.0, 162.1],
      [146.0, 146.2, 146.9, 147.5, 147.9, 147.2, 144.9, 142.4, 141.0, 141.4, 143.8, 147.6, 150.8, 152.7, 153.7, 154.4, 156.3, 159.7, 164.0],
      [146.5, 146.6, 147.2, 147.7, 147.9, 146.7, 144.1, 141.8, 140.8, 142.0, 145.7, 150.1, 153.1, 154.7, 155.3, 155.7, 157.4, 161.1, 166.0],
      [146.9, 147.0, 147.7, 148.4, 148.1, 146.2, 143.3, 141.4, 141.2, 143.2, 147.3, 151.7, 154.5, 155.9, 156.6, 157.5, 159.9, 164.1, 168.2],
      [146.9, 146.6, 147.4, 148.3, 147.8, 145.4, 142.7, 141.8, 142.8, 145.4, 149.3, 152.9, 155.2, 156.4, 157.3, 159.5, 163.3, 167.4, 170.0],
      [146.6, 145.8, 146.4, 147.3, 146.7, 144.5, 143.0, 143.7, 145.8, 148.4, 151.1, 153.4, 155.0, 156.0, 157.5, 160.9, 165.6, 169.0, 170.1],
      [146.7, 145.5, 145.5, 145.9, 144.9, 143.5, 143.8, 146.0, 148.8, 150.6, 151.6, 152.5, 153.6, 154.9, 157.4, 161.9, 166.6, 169.1, 169.8],
    ],
    // The road in the west runs on a low bank, out of reach of the floods. Two heights in the east are a little sharper than in truth.
    folds: [
      { path: [[52, -20], [66, 60], [90, 150], [116, 240], [124, 330], [106, 420], [60, 500], [-20, 566]], depth: -1.3, width: 9 },
      { path: [[660, 120], [640, 180], [660, 236]], depth: -5, width: 60 }, { path: [[470, 610], [510, 590], [560, 600]], depth: -2.5, width: 50 },
      // The lip of the terrace: from the river nobody sees what stands behind it.
      { path: [[440, 580], [486, 516], [520, 440], [540, 370], [560, 300], [590, 230]], depth: -2.4, width: 62 },
      // The cattle once drank here.
      { path: [[348, 247], [366, 250.6], [372, 251.4]], depth: 3.6, width: 8 }, { path: [[384, 253], [389, 253.5], [402, 258]], depth: 1.6, width: 7 },
      // Two ravines come down the slope, washed out by rain. Whoever finds them walks unseen to the water. A third, short one between them.
      { path: [[610, 566], [560, 540], [520, 528], [486, 506], [452, 502], [420, 476], [392, 462]], depth: 4.6, width: 13 },
      { path: [[712, 366], [660, 348], [606, 342], [562, 314], [524, 318], [486, 288], [452, 294], [428, 268], [404, 263]], depth: 4.6, width: 13 },
      { path: [[600, 420], [560, 402], [510, 398], [468, 378]], depth: 2.8, width: 10 },
      // Old arms of the river in the meadow, full of reeds and rotten ice.
      { path: [[336, 372], [290, 346], [262, 316], [256, 280], [276, 250]], depth: 1.5, width: 10 },
      { path: [[240, 480], [206, 452], [190, 416], [208, 388]], depth: 1.4, width: 9 },
      { path: [[420, 128], [370, 150], [340, 176], [300, 190]], depth: 1.4, width: 9 },
      // Wheels and hooves have cut the banks down on both sides of the ford.
      { path: [[530, 108], [552, 114], [566, 119], [578, 124]], depth: 1.7, width: 13 }, { path: [[536, 110], [518, 106], [504, 104], [492, 104]], depth: 1.4, width: 13 },
    ],
  },
  rivers: [
    { id: 'tikich', points: [[238, 656], [229, 630], [220, 588], [207, 540], [213, 525], [240, 523], [270, 526], [285, 512], [284, 483], [301, 461], [320, 434], [343, 434], [360, 425], [385, 402], [410, 372], [419, 330], [414, 306], [385, 301], [370, 287], [376, 268], [381, 228], [403, 182], [443, 142], [475, 145], [505, 151], [527, 142], [541, 87], [567, 55], [598, 10], [612, -16]],
      width: 15, level: 138.8, bank: 5, trees: 6, kinds: ['willow', 'willow', 'bush', 'poplar'] },
  ],
  bridges: [
    { id: 'millDam', from: [232, 574], to: [202, 580], width: 4.2, kind: 'stone', rise: 0.2 },
    // Carts, limbers and a sunken tractor, driven into the water on purpose, one behind the other.
    { id: 'carts', from: [372, 434], to: [352, 408], width: 6, kind: 'wreck' },
    // A willow that fell across the water years ago.
    { id: 'willow', from: [389, 253.5], to: [366, 250.6], width: 1.8, kind: 'footbridge' },
    // Broken ice over gravel. Horses reach the ground here, and tanks.
    { id: 'ford', from: [552, 114], to: [518, 106], width: 11, kind: 'wreck' },
  ],
  roads: [
    { id: 'lysyankaRoad', points: [[-3, 553], [60, 500], [106, 420], [124, 330], [116, 240], [90, 150], [66, 60], [54, -3]], surface: 'mud', width: 5.4, traffic: 0.9 },
    { id: 'millRoad', points: [[60, 500], [110, 540], [160, 572], [202, 580], [232, 574], [262, 578], [300, 604], [330, 643]], surface: 'mud', width: 3.8, traffic: 0.5, vehicles: false },
    { id: 'fordRoad', points: [[90, 150], [180, 130], [300, 112], [420, 100], [500, 104], [518, 106], [552, 114], [600, 130], [660, 180], [723, 214]], surface: 'mud', width: 4.4, traffic: 0.6 },
    { id: 'slopeTrack', points: [[723, 520], [660, 500], [600, 470], [540, 452], [470, 452], [410, 446], [372, 434]], surface: 'track', width: 3.4, traffic: 0.9 },
    { id: 'southTrack', points: [[690, 510], [676, 450], [690, 396], [672, 300], [664, 240], [652, 176]], surface: 'track', width: 3.4, traffic: 0.6 },
    { id: 'bankPath', points: [[300, 604], [318, 540], [330, 492], [372, 434], [420, 400], [446, 330], [428, 262], [440, 200], [500, 176], [552, 156], [600, 130]], surface: 'track', width: 2.2, traffic: 0.3, vehicles: false },
    { id: 'meadowPath', points: [[352, 408], [300, 390], [220, 360], [124, 330]], surface: 'track', width: 2.6, traffic: 0.6, vehicles: false },
    { id: 'willowPath', points: [[366, 250.6], [346, 246], [300, 236], [210, 240], [116, 240]], surface: 'track', width: 2, traffic: 0.2, vehicles: false },
  ],
  lines: [
    // Trenches: along the bank of the road, on the spur in the bend, above the ford, above the mill.
    { id: 'roadTrench1', kind: 'trench', straight: true, points: [[127, 362], [131, 344], [130, 318]], width: 1, height: 1.2 },
    { id: 'roadTrench2', kind: 'trench', straight: true, points: [[119, 224], [114, 206], [107, 190]], width: 1, height: 1.2 },
    { id: 'roadTrench3', kind: 'trench', straight: true, points: [[104, 440], [94, 456], [82, 474]], width: 1, height: 1.2 },
    { id: 'heightTrench1', kind: 'trench', straight: true, points: [[630, 216], [646, 226], [664, 226]], width: 1, height: 1.2 },
    { id: 'heightTrench2', kind: 'trench', straight: true, points: [[604, 176], [610, 192], [622, 204]], width: 1, height: 1.2 },
    { id: 'spurTrench1', kind: 'trench', straight: true, points: [[318, 274], [330, 266], [336, 252]], width: 1, height: 1.2 },
    { id: 'spurTrench2', kind: 'trench', straight: true, points: [[322, 232], [326, 216], [320, 202]], width: 1, height: 1.2 },
    { id: 'spurTrench4', kind: 'trench', straight: true, points: [[300, 288], [306, 298], [318, 302]], width: 1, height: 1.2 },
    { id: 'millTrench', kind: 'trench', straight: true, points: [[338, 566], [330, 580], [334, 596]], width: 1, height: 1.2 },
    { id: 'meadowDitch1', kind: 'ditch', points: [[172, 560], [168, 470], [176, 380], [170, 300], [160, 200], [150, 146]], width: 1.6, height: 0.8 }, { id: 'meadowDitch2', kind: 'ditch', points: [[146, 128], [130, 60], [126, 0]], width: 1.6, height: 0.8 },
    { id: 'southDitch', kind: 'ditch', points: [[250, 104], [262, 50], [254, 0]], width: 1.6, height: 0.8 }, { id: 'southDitch2', kind: 'ditch', points: [[400, 90], [410, 40], [404, 0]], width: 1.6, height: 0.8 },
    { id: 'millFence', kind: 'fence', points: [[240, 590], [268, 592], [286, 606]], height: 1.2 },
  ],
  homesteads: [
    { id: 'roadWest1', line: [[118, 246], [127, 330], [113, 396]], side: 'left', plot: [27, 36], deep: 48, empty: 0.25, damage: [0, 0.5] },
    { id: 'millEast', line: [[250, 580], [296, 608], [318, 640]], side: 'right', plot: [27, 34], deep: 40, damage: [0, 0.5] },
    { id: 'millWest', line: [[110, 546], [160, 577], [196, 584]], side: 'left', plot: [28, 34], deep: 40, empty: 0.1, damage: [0, 0.4] },
  ],
  villages: [[[-10, -10], [-10, 650], [730, 650], [730, -10]]],
  open: [[[-10, -10], [730, -10], [730, 650], [-10, 650]]],
  divide: { largest: 0, smallest: 100 },
  mix: { meadow: 3, pasture: 1 },
  fields: [
    { at: [240, 300], use: 'meadow', whole: true }, { at: [220, 60], use: 'meadow', whole: true }, { at: [330, 50], use: 'pasture', whole: true }, { at: [480, 60], use: 'meadow', whole: true }, { at: [30, 300], use: 'ploughed', whole: true }, { at: [30, 80], use: 'cutHay', whole: true },
    { at: [560, 500], use: 'pasture', whole: true }, { at: [660, 420], use: 'cutHay', whole: true }, { at: [660, 60], use: 'ploughed', whole: true }, { at: [420, 560], use: 'pasture', whole: true },
  ],
  woods: [
    // Oak wood on the north-eastern height, from where they come, and another on the edge in the south-east.
    { outline: [[596, 644], [610, 624], [652, 608], [690, 586], [724, 572], [724, 644]], spacing: 6.6, kinds: ['oak', 'oak', 'birch', 'elm'], bushes: 1.8 },
    { outline: [[684, 330], [700, 290], [724, 270], [724, 352], [700, 350]], spacing: 6.6, kinds: ['oak', 'birch', 'elm'], bushes: 1.8 },
    { outline: [[624, 0], [648, 40], [690, 60], [724, 56], [724, -4], [630, -4]], spacing: 6.6, kinds: ['oak', 'oak', 'birch', 'elm'], bushes: 1.8 },
    // Willows and alders at the bends.
    { outline: [[428, 336], [436, 322], [441, 336], [434, 366], [424, 384], [418, 380]], spacing: 7.5, kinds: ['willow', 'willow', 'birch'], bushes: 3.2 },
    { outline: [[228, 512], [262, 512], [268, 480], [246, 460], [224, 476]], spacing: 7.5, kinds: ['willow', 'willow', 'birch'], bushes: 3.2 },
    { outline: [[376, 312], [402, 312], [408, 340], [398, 358], [384, 350]], spacing: 7.5, kinds: ['willow', 'willow', 'birch'], bushes: 3.2 },
    { outline: [[440, 122], [500, 132], [512, 118], [496, 112], [450, 110]], spacing: 7.5, kinds: ['willow', 'willow', 'birch'], bushes: 3 },
  ],
  patches: [
    { outline: [[250, 320], [280, 344], [326, 372], [318, 384], [270, 356], [244, 326]], surface: 'marsh', soft: 5 }, { outline: [[246, 280], [270, 246], [286, 250], [262, 288]], surface: 'marsh', soft: 5 },
    { outline: [[186, 396], [212, 380], [220, 398], [200, 424], [184, 420]], surface: 'marsh', soft: 5 }, { outline: [[336, 168], [370, 144], [382, 156], [344, 182]], surface: 'marsh', soft: 5 },
    { outline: [[240, 582], [270, 586], [268, 606], [242, 604]], surface: 'courtyard', soft: 2 },
  ],
  harm: { wrecked: 0.12, hit: 0.12 },
  buildings: [
    { id: 'watermill', kind: 'factory', at: [244, 560], size: [15, 9], front: 250, storeys: 2, walls: 'brick', roof: 'tin', damage: 0.4 },
    { id: 'millStore', kind: 'barn', at: [266, 562], size: [13, 7], front: 180, walls: 'timber', roof: 'thatch', damage: 0.3 },
    { id: 'ferryHouse', kind: 'house', at: [314, 409], size: [11, 6], front: 330, storeys: 1, walls: 'clay', roof: 'thatch', damage: 0.6 },
    { id: 'herdHut', kind: 'house', at: [304, 222], size: [10, 6], front: 60, storeys: 1, walls: 'clay', roof: 'thatch', damage: 0.3 },
    { id: 'cowshed', kind: 'barn', at: [294, 206], size: [14, 6.5], front: 330, walls: 'clay', roof: 'thatch', damage: 0.4 },
    { id: 'hayBarn', kind: 'barn', at: [232, 214], size: [13, 6.5], front: 100, walls: 'timber', roof: 'thatch', damage: 0.4 },
    { id: 'hayBarn2', kind: 'barn', at: [500, 330], size: [12, 6.5], front: 200, walls: 'timber', roof: 'thatch', damage: 0.7 },
    { id: 'forester', kind: 'house', at: [668, 160], size: [12, 6.4], front: 300, storeys: 1, walls: 'timber', roof: 'tin', damage: 0.2 },
  ],
  trees: [{ at: [390, 262], kind: 'willow', crown: 3.6, height: 10 }, { at: [398, 246], kind: 'willow', crown: 3.2, height: 9 }, { at: [138, 336], kind: 'poplar', crown: 1.8, height: 17 }, { at: [136, 318], kind: 'poplar', crown: 1.8, height: 16 }],
  rows: [
    { line: [[136, 470], [132, 420], [142, 370]], kind: 'poplar', every: 13 }, { line: [[130, 236], [106, 150], [80, 60]], kind: 'poplar', every: 14 },
    { line: [[596, 566], [536, 542], [480, 526], [430, 496]], kind: 'bush', every: 6 }, { line: [[694, 362], [650, 336], [608, 334], [564, 306], [526, 310], [488, 280], [458, 284]], kind: 'bush', every: 5 }, { line: [[408, 274], [420, 280], [432, 292], [444, 304]], kind: 'bush', every: 2.6 }, { line: [[408, 254], [418, 257], [432, 262], [446, 280]], kind: 'bush', every: 2.6 }, { line: [[560, 412], [500, 400]], kind: 'bush', every: 7 },
    { line: [[452, 640], [446, 610], [434, 590]], kind: 'bush', every: 4 }, { line: [[20, 420], [44, 340], [40, 250], [20, 180]], kind: 'bush', every: 8 },
    { line: [[288, 356], [256, 318], [250, 276]], kind: 'bush', every: 6 }, { line: [[212, 460], [186, 420]], kind: 'bush', every: 6 }, { line: [[366, 156], [338, 180], [304, 194]], kind: 'bush', every: 6 },
  ],
  props: [
    // What an army leaves behind when it reaches a river.
    ['fallenTree', 378, 252.1, 263],
    ['cart', 368.4, 431.6, 215], ['hayWagon', 361.6, 416.4, 20], ['cart', 366.8, 424.4, 120], ['cart', 357.6, 416.8, 200], ['cart', 353.8, 413.2, 300], ['planks', 363.8, 423.8, 35], ['deadHorse', 369.8, 426.6, 70],
    ['cart', 384, 452, 30], ['cart', 392, 444, 120], ['cart', 402, 458, 200], ['cart', 418, 452, 80], ['cart', 432, 462, 10], ['cart', 446, 445, 260], ['hayWagon', 466, 460, 100], ['cart', 490, 458, 70], ['cart', 520, 458, 300], ['cart', 556, 462, 60], ['cart', 610, 480, 80], ['cart', 640, 494, 200],
    ['deadHorse', 396, 436, 40], ['deadHorse', 410, 440, 220], ['deadHorse', 438, 440, 100], ['deadHorse', 478, 446, 300], ['deadHorse', 540, 462, 20], ['deadHorse', 590, 472, 160], ['deadHorse', 566, 124, 60], ['deadHorse', 506, 98, 200],
    ['crate', 388, 460, 20], ['crate', 389.6, 461, 50], ['crate', 424, 446, 10], ['barrel', 426, 468], ['barrel', 458, 442], ['crate', 504, 460, 70], ['logPile', 376, 446, 40], ['planks', 366, 446, 70], ['planks', 344, 402, 20],
    ['haystack', 312, 260], ['haystack', 308, 266], ['woodpile', 298, 230, 20], ['sandbags', 332.6, 262, 60], ['haystack', 220, 206], ['haystack', 214, 212], ['haystack', 262, 420], ['haystack', 268, 424], ['haystack', 160, 270], ['haystack', 316, 330], ['haystack', 88, 514], ['haystack', 364, 520], ['haystack', 470, 560], ['haystack', 476, 562], ['haystack', 640, 400], ['haystack', 646, 402], ['haystack', 652, 404], ['haystack', 560, 260], ['haystack', 566, 258], ['haystack', 632, 98], ['haystack', 638, 94], ['haystack', 470, 60], ['haystack', 330, 60], ['haystack', 336, 58], ['haystack', 200, 60], ['haystack', 44, 140], ['haystack', 38, 144], ['haystack', 30, 80], ['haystack', 24, 200], ['haystack', 50, 384], ['haystack', 56, 380], ['haystack', 30, 330], ['haystack', 74, 270], ['haystack', 40, 540], ['haystack', 46, 536], ['haystack', 24, 610], ['haystack', 200, 170], ['haystack', 300, 166],
    ['millstone', 256, 569, 0], ['boat', 226, 548, 30], ['well', 150, 330], ['signpost', 98, 158, 60], ['signpost', 118, 344, 100], ['sandbags', 132, 326, 90], ['well', 662, 148], ['woodpile', 676, 166, 20], ['cart', 536, 126, 40],
  ],
  shelled: [{ at: [390, 440], radius: 80, craters: 60 }, { at: [500, 450], radius: 100, craters: 40 }, { at: [600, 480], radius: 90, craters: 26 }, { at: [280, 380], radius: 90, craters: 26 }, { at: [530, 120], radius: 70, craters: 26 }, { at: [460, 260], radius: 80, craters: 20 }, { at: [250, 570], radius: 60, craters: 16 }],
  places: [
    { id: 'road', name: 'The road to Lysyanka', at: [122, 328], radius: 34, value: 2 },
    { id: 'cartsPlace', name: 'The carts in the river', at: [362, 421], radius: 26, value: 2 },
    { id: 'millPlace', name: 'The mill dam', at: [222, 572], radius: 28, value: 1 },
    { id: 'fordPlace', name: 'The ford', at: [535, 110], radius: 26, value: 1 },
    { id: 'spurPlace', name: 'The spur in the bend', at: [322, 240], radius: 34, value: 3 },
  ],
  zones: [
    { role: 'attacker', name: 'Behind the lip of the terrace', outline: [[560, 640], [570, 580], [590, 510], [610, 440], [640, 390], [724, 380], [724, 640]] },
    { role: 'defender', name: 'The river and the road', outline: [[0, 0], [720, 0], [720, 240], [600, 260], [480, 240], [440, 320], [430, 380], [380, 410], [330, 480], [320, 520], [380, 580], [380, 640], [0, 640]] },
  ],
  views: [
    { name: 'far', at: [360, 320], width: 1040 }, { name: 'normal', at: [390, 420], width: 220 }, { name: 'close', at: [364, 424], width: 85 },
    { name: 'mill', at: [236, 566], width: 160 }, { name: 'ford', at: [540, 112], width: 170 }, { name: 'road', at: [130, 320], width: 180 }, { name: 'willow', at: [376, 254], width: 130 }, { name: 'slope', at: [560, 470], width: 220 },
  ],
  approaches: [
    { name: 'Down the slope to the carts', path: [[660, 556], [600, 500], [540, 470], [470, 460], [410, 446], [372, 434], [352, 408], [330, 390], [306, 340], [312, 290], [322, 250]],
      drawback: 'Everybody runs here, so every shell falls here. One man at a time climbs over the carts, and from the spur they are seen until the last step' },
    { name: 'Down the ravine to the willow', path: [[690, 520], [700, 440], [700, 372], [650, 344], [606, 342], [562, 314], [524, 318], [486, 288], [452, 294], [428, 268], [402, 260], [389, 253.5], [366, 250.6], [340, 246]],
      drawback: 'Unseen all the way to the water. But the ravine begins far out, a single tree trunk carries one man after the other, and the southern height is close' },
    { name: 'The mill dam', path: [[640, 600], [560, 610], [470, 610], [390, 600], [330, 575], [262, 578], [232, 574], [202, 580], [186, 540], [176, 470], [190, 410], [240, 340], [280, 280], [310, 250]],
      drawback: 'The only firm way over. Therefore they sit in the mill, in the houses, and in the trench above them' },
    { name: 'The ford, for whatever still has an engine', path: [[720, 520], [700, 440], [690, 400], [672, 300], [640, 246], [610, 160], [560, 118], [518, 106], [440, 104], [380, 130], [340, 190], [324, 226]],
      drawback: 'Tanks can pass, but it is twice as far, and the last three hundred metres are a white meadow under the spur', vehicles: true },
  ],
  longViews: [
    { name: 'The slope to the river', from: [560, 420], radius: 230 },
    { name: 'The meadow in the west', from: [240, 300], radius: 260 },
    { name: 'The height above the ford', from: [620, 150], radius: 160 },
    { name: 'The northern bank and the mill', from: [340, 600], radius: 260 },
    { name: 'The meadow in the south', from: [330, 60], radius: 280 },
    { name: 'The fields west of the road', from: [30, 300], radius: 330 },
  ],
  bare: [
    { name: 'The slope', outline: [[420, 250], [724, 230], [724, 644], [380, 644], [380, 460]] },
    { name: 'The fields west of the road', outline: [[-4, -4], [60, -4], [110, 240], [120, 340], [40, 500], [-4, 560]] },
    { name: 'The meadow', outline: [[130, -4], [540, -4], [500, 110], [380, 300], [340, 420], [180, 470], [130, 330]] },
  ],
};

export const build = (): BattleMap => compose(plan);
