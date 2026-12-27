import { compose } from '../../src/mapgen/compose.ts';
import { balka } from '../../src/mapgen/ground.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * Zhurzhintsy, morning of 17 February 1944. The battery: see NOTES.md for sources, what is real and what is invented.
 * North is up. The men of the pocket come through the hollow in the south-east. Field guns stand on the spur above it, and others are in the village behind them already.
 */
export const plan: MapPlan = {
  id: 'zhurzhintsy', name: 'Zhurzhintsy', width: 760, height: 720, seed: 1717, season: 'winter',
  snow: {
    cover: 0.84, wind: 70, frozen: true,
    trampled: [
      // Thousands have gone through the hollow since the night, from the north-east to the south-west.
      { line: [[770, 250], [706, 214], [650, 178], [580, 160], [490, 150], [400, 142], [300, 156], [180, 170], [60, 172], [-10, 160]], width: 44, much: 1.7 }, { line: [[650, 178], [640, 110], [650, 40], [640, -10]], width: 24, much: 1 },
      // The battery: from the street to the guns, from the guns to the shells, and where the horses stood.
      { line: [[448, 330], [424, 338], [396, 352], [366, 356], [340, 332]], width: 13, much: 1.2 }, { line: [[388, 352], [390, 326], [388, 296]], width: 8, much: 1.3 }, { line: [[366, 354], [330, 330], [292, 314], [272, 304]], width: 7, much: 0.9 }, { line: [[424, 340], [448, 348], [470, 350]], width: 6, much: 0.9 },
      { line: [[350, 376], [372, 386], [400, 384], [416, 368]], width: 16, much: 1.1 }, { line: [[396, 380], [400, 410], [384, 438], [371, 470]], width: 6, much: 0.8 },
    ],
  },
  ground: {
    step: 40, base: 200, rough: 0.25,
    heights: [
      [242.5, 243.2, 243.5, 243.0, 242.2, 241.6, 241.3, 240.7, 239.4, 237.7, 235.8, 233.4, 230.9, 228.8, 226.6, 223.9, 220.7, 217.0, 211.9, 206.3],
      [241.2, 241.7, 241.7, 240.9, 239.8, 238.6, 237.4, 236.1, 234.3, 231.9, 229.1, 226.0, 223.4, 222.1, 221.1, 218.7, 214.7, 210.1, 205.6, 202.2],
      [238.1, 237.6, 237.1, 236.3, 235.0, 233.4, 231.7, 230.2, 228.3, 225.8, 222.7, 219.3, 216.5, 215.4, 214.8, 212.8, 208.9, 204.8, 202.1, 201.9],
      [234.0, 232.0, 230.6, 229.5, 228.4, 227.0, 225.8, 224.5, 222.8, 220.9, 218.5, 215.3, 212.2, 210.5, 209.8, 208.1, 205.5, 203.6, 203.5, 205.9],
      [230.8, 228.3, 226.4, 225.1, 224.0, 223.2, 222.3, 221.0, 219.6, 218.9, 218.0, 215.3, 211.9, 209.8, 208.6, 207.0, 205.8, 206.4, 208.9, 212.6],
      [230.4, 229.0, 227.6, 226.4, 225.6, 225.0, 224.0, 222.5, 221.5, 221.5, 221.4, 219.2, 216.0, 213.7, 211.8, 209.3, 208.2, 210.3, 214.7, 219.3],
      [233.0, 233.0, 232.6, 231.9, 231.3, 230.7, 229.9, 228.7, 227.7, 227.5, 227.0, 224.9, 222.2, 220.1, 217.4, 213.5, 211.0, 213.0, 218.5, 224.0],
      [237.1, 237.6, 237.7, 237.2, 236.7, 236.2, 235.7, 235.0, 234.2, 233.4, 232.2, 230.2, 228.0, 225.9, 222.8, 218.0, 214.2, 215.5, 221.2, 227.2],
      [240.9, 241.2, 241.1, 240.7, 240.0, 239.5, 239.2, 238.8, 238.2, 237.1, 235.6, 234.0, 231.9, 229.1, 225.5, 221.0, 217.8, 219.4, 224.7, 230.0],
      [243.6, 243.5, 243.1, 242.6, 241.9, 241.3, 240.9, 240.4, 239.7, 238.7, 237.5, 236.2, 233.7, 229.6, 225.1, 222.0, 221.5, 224.5, 229.3, 233.3],
      [244.9, 244.6, 244.0, 243.4, 242.7, 242.2, 241.6, 240.8, 239.8, 239.1, 238.4, 237.0, 233.7, 228.8, 224.8, 223.8, 226.0, 230.0, 234.2, 236.8],
      [245.3, 245.1, 244.5, 243.8, 243.3, 242.9, 242.3, 241.2, 240.0, 239.2, 238.5, 236.7, 233.4, 229.6, 227.7, 228.8, 231.7, 235.1, 238.0, 239.5],
      [245.3, 245.4, 245.2, 244.7, 244.0, 243.7, 243.3, 242.1, 240.6, 239.4, 238.3, 236.5, 234.4, 232.9, 233.3, 235.1, 237.2, 238.9, 240.4, 241.0],
      [245.2, 245.7, 246.1, 245.8, 245.2, 244.7, 244.1, 242.9, 241.4, 240.0, 238.7, 237.7, 237.4, 237.8, 238.6, 239.7, 240.6, 241.1, 241.5, 241.6],
      [245.1, 245.9, 246.5, 246.6, 246.0, 245.2, 244.3, 243.3, 242.2, 241.1, 240.3, 240.3, 240.9, 241.6, 241.7, 241.7, 241.9, 242.0, 242.1, 242.1],
      [244.8, 245.6, 246.4, 246.6, 246.2, 245.4, 244.5, 243.6, 242.9, 242.2, 242.1, 242.7, 243.2, 243.1, 242.7, 242.4, 242.4, 242.5, 242.7, 242.4],
      [244.6, 245.4, 246.2, 246.5, 246.2, 245.7, 245.0, 244.2, 243.5, 243.1, 243.2, 243.7, 243.7, 243.3, 242.9, 242.9, 243.0, 243.0, 242.8, 242.1],
      [244.7, 245.3, 245.9, 246.2, 246.1, 245.9, 245.6, 245.1, 244.5, 244.0, 243.9, 243.9, 243.7, 243.4, 243.4, 243.5, 243.2, 242.5, 241.8, 240.6],
      [244.9, 245.3, 245.7, 245.8, 245.9, 245.9, 246.0, 245.9, 245.6, 245.1, 244.5, 244.0, 243.7, 243.6, 243.6, 243.3, 242.3, 241.0, 239.6, 238.1],
    ],
    folds: [
      // The eastern ravine goes up behind the gardens, its last arm nearly to the street.
      ...balka([[486, 478], [508, 462], [520, 436], [544, 420], [552, 392], [572, 372], [576, 344], [594, 324], [598, 292], [612, 268], [612, 232], [628, 204]], 4, 17, [[[470, 402], [494, 410], [520, 402], [548, 402]], [[646, 372], [626, 356], [606, 326]]], 100),
      // Washouts in the slope below the battery. The first ends between two houses.
      ...balka([[330, 306], [334, 286], [322, 264], [330, 240], [350, 222], [352, 196], [372, 178], [378, 156]], 3.8, 15, [[[290, 262], [308, 250], [328, 246]]], 80),
      ...balka([[474, 296], [492, 280], [496, 258], [518, 242], [530, 218], [556, 206], [574, 184]], 3.4, 14, [], 80),
      ...balka([[150, 300], [146, 276], [160, 254], [156, 230], [172, 206], [170, 186]], 3.2, 14, [[[110, 252], [130, 244], [154, 240]]], 70),
      // Where the gardens end the ground falls away. Whoever stands ten steps behind the edge sees the hollow, but not the slope.
      { path: [[60, 322], [160, 312], [260, 300], [350, 296], [430, 284], [468, 306], [474, 360], [450, 410]], depth: -1.3, width: 22 },
      // The bed of the brook in the bottom of the hollow, dry in winter.
      { path: [[-10, 152], [90, 160], [190, 164], [300, 158], [400, 146], [490, 140], [560, 146], [640, 150], [700, 118], [770, 60]], depth: 1.1, width: 16 },
    ],
  },
  roads: [
    { id: 'spurStreet', points: [[-3, 418], [12, 412], [17, 406], [34, 384], [61, 356], [73, 350], [128, 338], [231, 335], [289, 316], [359, 316], [452, 292]], surface: 'mud', width: 5, traffic: 0.8 },
    { id: 'eastStreet', points: [[452, 292], [453, 370], [441, 394], [371, 471], [316, 541]], surface: 'mud', width: 5, traffic: 0.8 },
    { id: 'northStreet', points: [[48, 521], [78, 496], [115, 519], [184, 534], [288, 530], [316, 541]], surface: 'mud', width: 5, traffic: 0.7 },
    { id: 'khilkiRoad', points: [[316, 541], [448, 648], [525, 716], [530, 723]], surface: 'mud', width: 5.6, traffic: 1 },
    { id: 'farStreet', points: [[448, 648], [511, 601], [598, 572], [690, 555], [753, 531], [763, 526]], surface: 'mud', width: 4.8, traffic: 0.6 },
    { id: 'farLane', points: [[690, 555], [706, 668], [712, 723]], surface: 'mud', width: 4.2, traffic: 0.4 },
    { id: 'mainRoad', points: [[-3, 446], [48, 521], [187, 723]], surface: 'mud', width: 6, traffic: 1 },
    // The way down into the hollow, for the hay.
    { id: 'hollowTrack', points: [[452, 292], [486, 262], [520, 262], [560, 238], [584, 206], [588, 170], [560, 146], [520, 116], [500, 60], [496, -3]], surface: 'track', width: 3.4, traffic: 0.5 },
    { id: 'gardenTrack', points: [[371, 471], [320, 440], [282, 396], [262, 360], [256, 332]], surface: 'track', width: 3, traffic: 0.4 },
  ],
  lines: [
    // The gunners have dug where they stand. Two trenches look into the hollow, one into the ravine, one up the street, and nobody has got round to the west.
    { id: 'southTrench', kind: 'trench', straight: true, points: [[376, 296], [388, 290], [402, 290]], width: 1, height: 1.1 }, { id: 'southTrench2', kind: 'trench', straight: true, points: [[262, 304], [274, 298], [288, 300]], width: 1, height: 1.1 },
    { id: 'ravineTrench', kind: 'trench', straight: true, points: [[468, 366], [474, 354], [472, 340]], width: 1, height: 1.1 }, { id: 'churchTrench', kind: 'trench', straight: true, points: [[332, 566], [344, 558], [348, 546]], width: 1, height: 1.1 },
    { id: 'innerTrench', kind: 'trench', straight: true, points: [[352, 398], [364, 404], [376, 398]], width: 1, height: 1.1 },
    { id: 'churchFence', kind: 'fence', points: [[262, 548], [260, 582], [300, 588], [322, 572]], height: 1.2 },
  ],
  homesteads: [
    { id: 'spurNorth', line: [[78, 353], [128, 341], [231, 338], [289, 319], [336, 319]], side: 'left', plot: [32, 38], deep: 42, empty: 0.12, damage: [0, 0.6] }, { id: 'spurNorth2', line: [[410, 306], [446, 296]], side: 'left', plot: [32, 38], deep: 36, damage: [0, 0.6] },
    { id: 'spurSouth', line: [[78, 347], [128, 335], [231, 332], [262, 323]], side: 'right', plot: [32, 38], deep: 30, empty: 0.2, damage: [0, 0.6] },
    { id: 'eastIn', line: [[450, 372], [438, 392], [369, 468], [322, 528]], side: 'left', plot: [32, 38], deep: 40, empty: 0.12, damage: [0, 0.6] }, { id: 'eastOut', line: [[456, 316], [456, 371], [444, 397], [374, 474], [330, 530]], side: 'right', plot: [32, 38], deep: 38, empty: 0.12, damage: [0, 0.6] },
    { id: 'northIn', line: [[86, 500], [115, 516], [184, 531], [270, 528]], side: 'right', plot: [32, 38], deep: 42, empty: 0.12, damage: [0, 0.6] }, { id: 'northOut', line: [[80, 502], [115, 522], [184, 537], [240, 534]], side: 'left', plot: [32, 38], deep: 42, empty: 0.12, damage: [0, 0.6] },
    { id: 'khilkiWest', line: [[340, 564], [448, 652], [520, 716]], side: 'left', plot: [32, 38], deep: 42, empty: 0.12, damage: [0, 0.7] }, { id: 'khilkiEast', line: [[334, 552], [440, 636]], side: 'right', plot: [32, 38], deep: 40, empty: 0.12, damage: [0, 0.7] },
    { id: 'farSouth', line: [[460, 636], [511, 598], [598, 569], [680, 554]], side: 'right', plot: [32, 38], deep: 40, empty: 0.15, damage: [0, 0.6] }, { id: 'farNorth', line: [[466, 640], [511, 604], [598, 575], [680, 560]], side: 'left', plot: [32, 38], deep: 40, empty: 0.15, damage: [0, 0.6] },
    { id: 'laneWest', line: [[694, 576], [703, 668], [708, 712]], side: 'left', plot: [33, 39], deep: 38, empty: 0.2, damage: [0, 0.5] }, { id: 'farEast', line: [[694, 549], [748, 529]], side: 'right', plot: [33, 39], deep: 36, damage: [0, 0.5] },
    { id: 'mainWest', line: [[4, 460], [46, 524], [120, 632], [176, 712]], side: 'left', plot: [32, 38], deep: 38, empty: 0.15, damage: [0, 0.5] }, { id: 'mainEast', line: [[60, 532], [124, 626], [182, 710]], side: 'right', plot: [32, 38], deep: 40, empty: 0.15, damage: [0, 0.5] },
  ],
  villages: [[[-10, -10], [-10, 730], [770, 730], [770, -10]]],
  open: [[[-10, -10], [770, -10], [770, 730], [-10, 730]]],
  divide: { largest: 0, smallest: 100 },
  mix: { meadow: 1, pasture: 1 },
  fields: [
    { at: [250, 430], use: 'meadow', whole: true }, { at: [560, 480], use: 'cutHay', whole: true }, { at: [220, 240], use: 'pasture', whole: true }, { at: [680, 400], use: 'cutHay', whole: true }, { at: [40, 80], use: 'ploughed', whole: true }, { at: [420, 40], use: 'pasture', whole: true }, { at: [600, 660], use: 'ploughed', whole: true },
    { at: [300, 660], use: 'pasture', whole: true }, { at: [20, 640], use: 'cutHay', whole: true },
  ],
  woods: [
    // Both woods in the south stand there today.
    { outline: [[56, 126], [76, 72], [120, 56], [212, 48], [200, 10], [240, -4], [310, -4], [336, 60], [344, 112], [326, 138], [280, 146], [220, 150], [120, 148]], spacing: 7.2, kinds: ['oak', 'oak', 'elm', 'birch'], bushes: 2 },
    { outline: [[472, -4], [474, 58], [520, 66], [516, 92], [514, 108], [600, 118], [640, 104], [700, 62], [764, 20], [764, -4]], spacing: 7.2, kinds: ['oak', 'elm', 'birch'], bushes: 2 },
    { outline: [[556, 398], [580, 372], [582, 340], [604, 318], [608, 286], [622, 262], [636, 268], [622, 306], [612, 336], [600, 372], [572, 412]], spacing: 7.6, kinds: ['willow', 'birch', 'elm'], bushes: 3 },
  ],
  patches: [
    { outline: [[374, 338], [396, 334], [402, 350], [384, 358], [370, 350]], surface: 'mud', soft: 6 }, { outline: [[380, 288], [396, 286], [398, 298], [382, 300]], surface: 'mud', soft: 3 },
  ],
  harm: { wrecked: 0.26, hit: 0.14 },
  buildings: [
    // Brick, 1832. The largest house far and wide.
    { id: 'church', kind: 'church', at: [292, 562], size: [24, 12], front: 186, walls: 'brick', roof: 'tin', damage: 0.35 },
    { id: 'school', kind: 'house', at: [222, 410], size: [22, 9], front: 140, storeys: 1, walls: 'brick', roof: 'tin', damage: 0.3 },
    { id: 'spurBarn', kind: 'barn', at: [372, 336], size: [16, 7], front: 190, walls: 'timber', roof: 'thatch', damage: 0.5 },
    { id: 'hollowBarn', kind: 'barn', at: [470, 178], size: [15, 7], front: 20, walls: 'timber', roof: 'thatch', damage: 0.5 },
  ],
  trees: [{ at: [326, 578], kind: 'poplar', crown: 2, height: 17 }, { at: [270, 580], kind: 'poplar', crown: 1.8, height: 16 }, { at: [464, 284], kind: 'oak', crown: 4.2, height: 12 }],
  rows: [
    { line: [[492, 470], [514, 446], [536, 426]], kind: 'bush', every: 6 }, { line: [[340, 300], [342, 272], [336, 246], [362, 222], [364, 196]], kind: 'bush', every: 6 }, { line: [[294, 270], [310, 258]], kind: 'bush', every: 5 }, { line: [[486, 292], [506, 268], [530, 238], [562, 216]], kind: 'bush', every: 6 },
    { line: [[140, 296], [138, 270], [148, 248], [146, 220]], kind: 'bush', every: 6 }, { line: [[60, 176], [180, 182], [300, 176]], kind: 'willow', every: 21 }, { line: [[420, 160], [500, 156], [560, 164], [640, 170]], kind: 'willow', every: 24 }, { line: [[640, 366], [620, 350]], kind: 'bush', every: 5 },
    { line: [[336, 552], [440, 636]], kind: 'poplar', every: 30 },
  ],
  props: [
    // The battery: what is left of its shells, its limbers, its horses.
    ['crate', 386, 306, 20], ['crate', 387.4, 307, 50], ['crate', 268, 312, 10], ['crate', 269.6, 311, 60], ['crate', 440, 318, 30], ['crate', 441.4, 319.4, 80], ['cart', 392, 372, 40], ['cart', 400, 380, 70], ['cart', 356, 372, 300], ['deadHorse', 404, 366, 30], ['deadHorse', 384, 384, 200], ['deadHorse', 350, 384, 100], ['logPile', 420, 334, 60], ['barrel', 376, 346],
    ['well', 330, 484], ['signpost', 330, 532, 40], ['well', 300, 336], ['cart', 470, 660, 200], ['deadHorse', 420, 616, 60], ['cart', 566, 590, 80],
    // What the others have left in the hollow.
    ['cart', 690, 208, 240], ['cart', 640, 182, 250], ['deadHorse', 646, 188, 100], ['cart', 604, 172, 270], ['hayWagon', 560, 170, 260], ['cart', 530, 160, 280], ['deadHorse', 524, 152, 20], ['cart', 496, 160, 260], ['crate', 500, 166, 30], ['cart', 440, 152, 270], ['deadHorse', 432, 158, 200], ['crate', 560, 158, 10], ['barrel', 610, 180], ['cart', 380, 136, 280],
    ['cart', 330, 158, 265], ['deadHorse', 322, 150, 80], ['cart', 240, 170, 275], ['cart', 150, 176, 260], ['deadHorse', 142, 168, 300], ['cart', 720, 232, 230], ['cart', 716, 150, 200], ['deadHorse', 708, 142, 60], ['crate', 400, 150, 60], ['barrel', 402, 152],
    ['haystack', 250, 470], ['haystack', 253.6, 472], ['haystack', 216, 456], ['haystack', 300, 412], ['haystack', 180, 440], ['haystack', 183.6, 441], ['haystack', 160, 400], ['haystack', 112, 428], ['haystack', 115.6, 430], ['haystack', 280, 460], ['haystack', 330, 366], ['haystack', 420, 210], ['haystack', 423.6, 212], ['haystack', 250, 236], ['haystack', 210, 270], ['haystack', 90, 220], ['haystack', 93.6, 222], ['haystack', 400, 250],
    ['haystack', 60, 280], ['haystack', 430, 80], ['haystack', 433.6, 78], ['haystack', 400, 30], ['haystack', 40, 40], ['haystack', 20, 200], ['haystack', 26, 366], ['haystack', 46, 430], ['haystack', 49.6, 432], ['haystack', 540, 500], ['haystack', 543.6, 502], ['haystack', 600, 520], ['haystack', 610, 460], ['haystack', 613.6, 458], ['haystack', 660, 420], ['haystack', 700, 480], ['haystack', 680, 340], ['haystack', 683.6, 342], ['haystack', 730, 420], ['haystack', 740, 340], ['haystack', 700, 290],
    ['haystack', 440, 480], ['haystack', 470, 520], ['haystack', 473.6, 522], ['haystack', 420, 540], ['haystack', 580, 640], ['haystack', 552, 684], ['haystack', 583.6, 642], ['haystack', 640, 680], ['haystack', 640, 620], ['haystack', 360, 680], ['haystack', 300, 640], ['haystack', 303.6, 642], ['haystack', 226, 640], ['haystack', 240, 680], ['haystack', 420, 700], ['haystack', 20, 600], ['haystack', 60, 680], ['haystack', 63.6, 678], ['haystack', 740, 640],
  ],
  before: {
    wrecks: [
      { vehicle: 't34', at: { x: 414, y: 626 }, heading: 0.9, burnt: true }, { vehicle: 'sdkfz251', at: { x: 556, y: 182 }, heading: 4.5, burnt: true }, { vehicle: 'stug3', at: { x: 676, y: 218 }, heading: 4.1, burnt: false }, { vehicle: 'sdkfz251', at: { x: 470, y: 144 }, heading: 4.8, burnt: false },
    ],
  },
  shelled: [{ at: [560, 170], radius: 110, craters: 70 }, { at: [400, 160], radius: 90, craters: 36 }, { at: [400, 330], radius: 80, craters: 40 }, { at: [430, 620], radius: 80, craters: 24 }, { at: [220, 160], radius: 90, craters: 20 }, { at: [310, 520], radius: 60, craters: 14 }],
  places: [
    { id: 'battery', name: 'The battery', at: [386, 346], radius: 34, value: 3 },
    { id: 'churchFork', name: 'The church', at: [308, 544], radius: 28, value: 2 },
    { id: 'spur', name: 'The corner above the hollow', at: [452, 304], radius: 26, value: 2 },
    { id: 'westEnd', name: 'The street to the west', at: [96, 346], radius: 28, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'The houses in the north-east', home: [759, 600], outline: [[404, 634], [430, 584], [456, 534], [522, 484], [570, 496], [680, 520], [758, 500], [758, 718], [470, 718]] },
    { role: 'attacker', use: 'start', name: 'The hollow', outline: [[80, 60], [340, 60], [344, 110], [430, 100], [516, 90], [520, 112], [600, 122], [644, 110], [758, 40], [758, 0], [300, 0], [80, 30]] },
    { role: 'defender', name: 'The ring', home: [1, 440], outline: [[200, 330], [240, 290], [350, 282], [440, 276], [482, 300], [484, 372], [460, 412], [400, 470], [330, 510], [250, 510], [196, 440]] },
    { role: 'defender', use: 'start', name: 'The church', outline: [[250, 516], [334, 516], [356, 546], [330, 592], [258, 592]] },
  ],
  views: [
    { name: 'far', at: [380, 360], width: 1120 }, { name: 'normal', at: [410, 340], width: 230 }, { name: 'close', at: [388, 336], width: 85 },
    { name: 'hollow', at: [560, 180], width: 230 }, { name: 'ravine', at: [560, 380], width: 200 }, { name: 'church', at: [310, 545], width: 160 }, { name: 'northEast', at: [560, 600], width: 220 }, { name: 'west', at: [140, 340], width: 200 },
  ],
  approaches: [
    { name: 'Straight up out of the hollow', path: [[600, 160], [540, 180], [490, 206], [450, 236], [430, 264], [420, 296], [404, 330]],
      drawback: 'The shortest way, thirty metres up through deep snow, and the guns look down it. Only who crawls is hidden on the lower half of the slope, and nobody on the last steps' },
    { name: 'Up the washout', path: [[400, 140], [378, 156], [372, 178], [352, 196], [350, 222], [330, 240], [322, 264], [334, 286], [332, 306], [350, 330]],
      drawback: 'Hidden nearly all the way. But it is one man wide, the snow in it is a metre deep, and it ends between two houses' },
    { name: 'Up the eastern ravine', path: [[660, 200], [628, 204], [612, 232], [612, 268], [598, 292], [594, 324], [576, 344], [572, 372], [552, 392], [544, 420], [520, 436], [508, 462], [486, 478], [440, 470], [400, 438], [388, 380]],
      drawback: 'It leads behind the guns, and nobody sees you before you stand in the field. Then come eighty metres without anything in front of the back windows of the eastern street' },
    { name: 'Down the street from the north-east', path: [[640, 566], [598, 572], [511, 601], [448, 648], [380, 594], [316, 541], [336, 510], [371, 471], [400, 436], [392, 380]],
      drawback: 'Houses all the way, and the guns look in the other direction. But the street runs straight at the church, and those in the hollow cannot help you' },
    { name: 'Around the west, to close the ring', path: [[260, 150], [170, 186], [172, 206], [156, 230], [160, 254], [146, 276], [150, 300], [140, 338], [170, 390], [230, 440], [300, 400], [360, 366]],
      drawback: 'Nobody has dug there, and it is their only way out. But it is far, and until you arrive the others fight alone' },
  ],
  longViews: [
    { name: 'Down into the hollow', from: [440, 200], radius: 330 }, { name: 'Over the eastern fields', from: [620, 440], radius: 220 }, { name: 'The slope in the south', from: [420, 60], radius: 200 }, { name: 'The common inside the ring', from: [280, 420], radius: 160 }, { name: 'The fields in the north', from: [330, 660], radius: 170 },
    { name: 'The slope in the west', from: [80, 230], radius: 200 }, { name: 'The north-east', from: [640, 650], radius: 170 }, { name: 'The west', from: [30, 600], radius: 170 }, { name: 'The east', from: [720, 340], radius: 170 },
  ],
  bare: [
    { name: 'The slope below the battery', outline: [[-4, 180], [700, 180], [640, 260], [520, 300], [300, 290], [60, 330], [-4, 330]] }, { name: 'The eastern fields', outline: [[480, 420], [600, 400], [640, 260], [764, 260], [764, 520], [600, 550], [480, 600], [420, 560]] },
  ],
};

export const build = (): BattleMap => compose(plan);
