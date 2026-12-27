import { compose } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * Komarovka, morning of 15 February 1944. The reeds: see NOTES.md for sources, what is real and what is invented.
 * North is up. The Soviet attack comes from the road in the west, over the frozen bog of the Borovitsa. The village lies on the dry ground in the south-east.
 */
export const plan: MapPlan = {
  id: 'komarovka', name: 'Komarovka', width: 800, height: 760, seed: 1503, season: 'winter',
  snow: { cover: 0.72, wind: 320, frozen: true, trampled: [{ line: [[128, 464], [188, 421], [266, 366], [313, 301], [399, 274], [469, 257], [560, 244]], width: 14, much: 0.6 }] },
  ground: {
    step: 40, base: 140, rough: 0.22,
    heights: [
      [159.0, 157.7, 156.6, 156.1, 155.7, 155.3, 155.3, 156.0, 157.0, 158.0, 159.1, 160.0, 160.8, 161.2, 161.1, 161.3, 162.3, 164.0, 166.0, 168.1, 170.0],
      [157.9, 157.0, 155.9, 155.2, 154.9, 154.8, 155.2, 155.9, 156.7, 157.7, 159.1, 160.4, 161.3, 161.5, 161.4, 161.6, 162.8, 164.5, 166.3, 167.8, 169.1],
      [157.1, 156.3, 155.2, 154.4, 154.2, 154.4, 154.9, 155.7, 156.6, 157.7, 159.1, 160.4, 161.1, 161.3, 161.4, 162.1, 163.4, 164.8, 166.0, 167.0, 167.7],
      [157.0, 156.0, 154.8, 153.9, 153.7, 154.0, 154.5, 155.4, 156.5, 157.8, 159.1, 160.1, 160.5, 160.8, 161.4, 162.6, 163.8, 164.7, 165.2, 165.7, 165.8],
      [157.6, 156.2, 154.6, 153.5, 153.1, 153.4, 154.0, 155.0, 156.3, 157.6, 158.7, 159.6, 160.0, 160.6, 161.7, 162.9, 163.8, 164.2, 164.2, 164.3, 163.7],
      [158.0, 156.3, 154.3, 152.9, 152.4, 152.7, 153.4, 154.6, 155.9, 157.1, 158.1, 159.0, 159.8, 160.7, 161.8, 162.8, 163.3, 163.4, 163.2, 162.6, 161.2],
      [158.0, 156.2, 154.1, 152.5, 151.9, 152.1, 152.9, 154.1, 155.4, 156.4, 157.2, 158.2, 159.3, 160.4, 161.4, 162.2, 162.5, 162.4, 161.8, 160.4, 158.4],
      [157.9, 156.1, 154.1, 152.5, 151.7, 151.7, 152.5, 153.6, 154.6, 155.3, 155.8, 156.7, 158.1, 159.5, 160.6, 161.2, 161.4, 160.9, 159.7, 157.9, 156.0],
      [157.9, 156.2, 154.3, 152.7, 151.8, 151.7, 152.2, 152.8, 153.3, 153.6, 153.7, 154.4, 156.0, 157.7, 159.1, 160.1, 160.1, 159.3, 157.9, 156.3, 155.1],
      [158.3, 156.6, 154.7, 153.1, 152.1, 151.9, 152.0, 152.0, 151.9, 151.9, 151.7, 152.1, 153.5, 155.3, 157.0, 158.3, 158.3, 157.5, 156.6, 155.9, 155.7],
      [158.9, 157.2, 155.6, 154.2, 153.2, 152.6, 152.1, 151.5, 151.3, 151.1, 150.6, 150.5, 151.3, 152.7, 154.5, 155.9, 156.1, 155.7, 155.6, 155.9, 156.5],
      [160.0, 158.2, 156.8, 155.7, 154.8, 153.8, 152.7, 151.8, 151.5, 151.0, 150.2, 149.7, 149.9, 150.7, 152.2, 153.6, 154.2, 154.4, 155.1, 156.1, 157.3],
      [161.6, 159.6, 158.3, 157.2, 156.3, 155.3, 153.9, 152.7, 152.0, 151.4, 150.4, 149.6, 149.1, 149.4, 150.5, 152.0, 153.2, 154.2, 155.6, 157.1, 158.4],
      [163.7, 161.5, 159.8, 158.5, 157.4, 156.4, 155.2, 153.9, 152.8, 151.9, 151.0, 150.0, 149.1, 148.7, 149.5, 151.0, 152.6, 154.4, 156.5, 158.2, 159.4],
      [165.9, 163.4, 161.4, 159.5, 157.9, 156.9, 156.1, 154.9, 153.4, 152.2, 151.3, 150.4, 149.3, 148.7, 149.2, 150.3, 151.9, 154.1, 156.6, 158.5, 159.7],
      [167.6, 164.7, 162.4, 160.4, 158.5, 157.3, 156.5, 155.3, 153.6, 152.1, 151.2, 150.4, 149.6, 149.1, 149.4, 150.2, 151.3, 153.2, 155.7, 158.0, 159.3],
      [168.4, 165.2, 162.8, 160.9, 159.2, 157.9, 156.9, 155.6, 153.8, 152.0, 150.9, 150.3, 149.8, 149.5, 149.7, 150.1, 150.6, 151.8, 154.1, 156.8, 158.6],
      [168.4, 165.2, 162.9, 161.3, 159.8, 158.4, 157.2, 156.0, 154.3, 152.5, 151.2, 150.5, 150.0, 149.6, 149.7, 149.8, 149.8, 150.2, 152.0, 154.8, 157.3],
      [168.2, 165.2, 163.2, 161.8, 160.3, 158.8, 157.5, 156.5, 155.2, 153.5, 151.8, 150.8, 150.0, 149.5, 149.3, 149.2, 148.9, 148.7, 149.9, 152.6, 155.6],
      [168.0, 165.6, 163.8, 162.3, 160.8, 159.2, 157.9, 157.0, 155.9, 154.2, 152.2, 150.8, 149.8, 149.4, 149.3, 149.1, 148.5, 148.1, 148.7, 151.0, 154.1],
    ],
    folds: [
      // The bed of the Borovitsa.
      { path: [[-10, 58], [40, 56], [74, 58], [96, 130], [112, 186], [134, 236], [136, 321], [146, 353], [165, 370], [193, 400], [212, 415], [294, 433], [388, 526], [528, 634], [590, 670], [618, 780]], depth: 0.9, width: 20 },
      // The causeway: earth, brushwood and stones, a man's height above the bog.
      { path: [[146, 450], [188, 421], [222, 398], [266, 366], [284, 344]], depth: -1.7, width: 9 },
      // Where the dry ground of the village begins, there is a step that high water has cut.
      { path: [[300, 330], [352, 372], [420, 404], [500, 406], [566, 424], [622, 470], [660, 540], [690, 620]], depth: -1.2, width: 24 },
    ],
  },
  roads: [
    { id: 'mainRoad', points: [[-3, 247], [31, 337], [47, 370], [68, 395], [110, 442], [128, 464], [179, 523], [229, 567], [246, 588], [254, 604], [268, 648], [283, 702], [303, 763]], surface: 'mud', width: 6.4, traffic: 1 },
    { id: 'causeway', points: [[128, 464], [149, 448], [188, 421], [222, 398], [266, 366], [281, 349], [301, 310], [313, 301], [334, 296], [377, 285], [399, 274], [421, 253]], surface: 'mud', width: 5, traffic: 1 },
    { id: 'middleStreet', points: [[421, 253], [435, 253], [469, 257], [488, 258], [507, 254], [543, 243], [559, 243], [576, 246], [592, 253]], surface: 'mud', width: 5.4, traffic: 0.9 },
    { id: 'farmStreet', points: [[592, 253], [608, 282], [618, 298], [632, 309], [669, 324], [709, 344], [729, 357], [761, 387], [803, 417]], surface: 'mud', width: 5, traffic: 0.7 },
    { id: 'westStreet', points: [[421, 253], [410, 224], [402, 207], [400, 192], [405, 158], [404, 123], [429, 104], [473, 66], [498, 49], [525, 33], [573, 0]], surface: 'mud', width: 4.8, traffic: 0.6 },
    { id: 'eastStreet', points: [[592, 253], [597, 246], [612, 216], [626, 190], [644, 169], [636, 152], [615, 101], [593, 49], [573, 0], [566, -3]], surface: 'mud', width: 4.8, traffic: 0.6 },
    { id: 'southEastLane', points: [[644, 169], [671, 144], [709, 95], [783, 23], [803, 1]], surface: 'mud', width: 4.4, traffic: 0.4 },
    { id: 'gardenLane', points: [[729, 357], [725, 340], [729, 317], [736, 248], [746, 232], [781, 212], [803, 190]], surface: 'mud', width: 4, traffic: 0.4 },
    // Where the sledges come out of the bog with the reed.
    { id: 'reedTrack', points: [[507, 254], [500, 300], [508, 350], [520, 396], [512, 440]], surface: 'track', width: 3.4, traffic: 0.6 },
    { id: 'meadowTrack', points: [[254, 604], [280, 614], [306, 610]], surface: 'track', width: 3, traffic: 0.4 },
  ],
  lines: [
    { id: 'borovitsa', kind: 'stream', curved: true, points: [[-3, 58], [18, 50], [40, 58], [58, 50], [74, 62], [78, 86], [94, 108], [92, 132], [108, 152], [108, 180], [124, 200], [128, 232], [140, 256], [132, 284], [140, 310], [136, 334], [150, 354], [164, 366], [178, 390], [203, 411], [226, 412], [248, 430], [276, 424], [296, 438], [318, 446], [330, 470], [352, 484], [360, 508], [386, 522], [402, 546], [430, 556], [446, 580], [474, 590], [492, 612], [520, 624], [540, 646], [572, 652], [588, 672], [590, 700], [606, 722], [608, 763]], width: 3, height: 1.4 },
    // One trench at the head of each lane. From each of them one sees its own lane and hardly anything else.
    { id: 'edgeTrench1', kind: 'trench', straight: true, points: [[463, 400], [474, 408], [487, 408]], width: 1, height: 1.2 }, { id: 'edgeTrench2', kind: 'trench', straight: true, points: [[526, 412], [536, 418], [548, 418]], width: 1, height: 1.2 },
    { id: 'edgeTrench3', kind: 'trench', straight: true, points: [[554, 422], [562, 428], [574, 430]], width: 1, height: 1.2 }, { id: 'edgeTrench4', kind: 'trench', straight: true, points: [[590, 466], [598, 480], [602, 494]], width: 1, height: 1.2 },
    { id: 'causewayTrench', kind: 'trench', straight: true, points: [[306, 346], [312, 333], [324, 326]], width: 1, height: 1.2 },
    { id: 'southTrench', kind: 'trench', straight: true, points: [[372, 170], [366, 156], [370, 142]], width: 1, height: 1.2 },
    { id: 'farmFence', kind: 'fence', points: [[640, 430], [706, 408], [742, 430]], height: 1.3 }, { id: 'farmFence2', kind: 'fence', points: [[742, 440], [752, 530], [700, 560]], height: 1.3 },
  ],
  homesteads: [
    { id: 'causewayNorth', line: [[320, 304], [334, 298], [377, 287], [399, 276], [418, 258]], side: 'left', plot: [32, 38], deep: 40, damage: [0, 0.6] }, { id: 'causewaySouth', line: [[316, 298], [334, 293], [377, 282], [396, 272]], side: 'right', plot: [32, 38], deep: 36, empty: 0.15, damage: [0, 0.6] },
    { id: 'middleNorth', line: [[432, 256], [469, 260], [488, 261]], side: 'left', plot: [32, 38], deep: 44, damage: [0, 0.6] }, { id: 'middleNorth2', line: [[522, 252], [543, 246], [576, 249]], side: 'left', plot: [32, 38], deep: 44, damage: [0, 0.6] }, { id: 'middleSouth', line: [[430, 250], [469, 254], [507, 251], [543, 240], [584, 245]], side: 'right', plot: [32, 38], deep: 42, empty: 0.08, damage: [0, 0.6] },
    { id: 'farmWest', line: [[600, 270], [618, 298], [632, 309], [669, 324], [709, 344]], side: 'left', plot: [32, 38], deep: 42, empty: 0.1, damage: [0, 0.6] }, { id: 'farmEast', line: [[604, 262], [618, 288], [632, 303], [669, 318], [716, 342]], side: 'right', plot: [32, 38], deep: 40, empty: 0.1, damage: [0, 0.6] },
    { id: 'westIn', line: [[412, 236], [400, 200], [404, 158], [402, 130]], side: 'left', plot: [32, 38], deep: 38, empty: 0.15, damage: [0, 0.6] }, { id: 'westOut', line: [[408, 230], [398, 196], [402, 158], [402, 128]], side: 'right', plot: [32, 38], deep: 40, empty: 0.15, damage: [0, 0.6] },
    { id: 'southIn', line: [[430, 106], [473, 69], [525, 36], [562, 10]], side: 'left', plot: [32, 38], deep: 40, empty: 0.15, damage: [0, 0.5] }, { id: 'southOut', line: [[424, 102], [473, 63], [525, 30], [556, 8]], side: 'right', plot: [32, 38], deep: 40, empty: 0.2, damage: [0, 0.5] },
    { id: 'eastIn', line: [[632, 150], [613, 101], [591, 49], [580, 20]], side: 'right', plot: [32, 38], deep: 38, empty: 0.15, damage: [0, 0.5] }, { id: 'eastOut', line: [[620, 214], [640, 182]], side: 'left', plot: [32, 38], deep: 38, damage: [0, 0.5] }, { id: 'eastLow', line: [[640, 146], [619, 101], [597, 49], [584, 20]], side: 'left', plot: [32, 38], deep: 38, empty: 0.15, damage: [0, 0.5] },
    { id: 'laneNorth', line: [[660, 160], [709, 99], [760, 50]], side: 'left', plot: [33, 39], deep: 38, empty: 0.2, damage: [0, 0.4] }, { id: 'laneSouth', line: [[666, 142], [709, 91], [756, 46]], side: 'right', plot: [33, 39], deep: 36, empty: 0.2, damage: [0, 0.4] },
    { id: 'gardenEast', line: [[732, 318], [739, 250], [760, 226]], side: 'right', plot: [33, 39], deep: 38, empty: 0.2, damage: [0, 0.5] }, { id: 'gardenWest', line: [[726, 314], [733, 250], [744, 230]], side: 'left', plot: [33, 39], deep: 38, empty: 0.2, damage: [0, 0.5] },
    // The hamlet on the road in the west.
    { id: 'roadWest', line: [[10, 290], [47, 374], [66, 398], [108, 445], [122, 462]], side: 'left', plot: [32, 38], deep: 40, empty: 0.15, damage: [0, 0.6] }, { id: 'roadEast', line: [[14, 284], [51, 367], [70, 390], [112, 437]], side: 'right', plot: [32, 38], deep: 36, empty: 0.2, damage: [0, 0.6] },
    { id: 'roadNorthWest', line: [[136, 480], [177, 526], [227, 570], [250, 604], [264, 648], [278, 700]], side: 'left', plot: [32, 38], deep: 40, empty: 0.25, damage: [0, 0.5] },
  ],
  villages: [[[-10, -10], [-10, 770], [810, 770], [810, -10]]],
  open: [[[-10, -10], [810, -10], [810, 770], [-10, 770]]],
  divide: { largest: 0, smallest: 100 },
  mix: { meadow: 1, pasture: 1 },
  fields: [
    { at: [60, 640], use: 'ploughed', whole: true }, { at: [240, 160], use: 'meadow', whole: true }, { at: [300, 640], use: 'cutHay', whole: true }, { at: [740, 660], use: 'pasture', whole: true }, { at: [760, 480], use: 'pasture', whole: true }, { at: [520, 150], use: 'pasture', whole: true },
  ],
  woods: [
    { outline: [[60, 30], [92, 44], [100, 90], [120, 130], [140, 176], [120, 178], [96, 140], [78, 100], [56, 62]], spacing: 8, kinds: ['willow', 'willow', 'elm'], bushes: 3 },
    { outline: [[690, 700], [740, 690], [790, 720], [790, 764], [700, 764]], spacing: 7.6, kinds: ['birch', 'willow', 'elm'], bushes: 2 },
    // Islands in the bog, a hand's breadth higher than the rest: alder and willow.
    { outline: [[420, 498], [442, 494], [452, 510], [440, 528], [418, 520]], spacing: 6.4, kinds: ['willow', 'birch'], bushes: 6 }, { outline: [[496, 640], [514, 632], [524, 650], [512, 672], [494, 664]], spacing: 6.4, kinds: ['willow', 'willow', 'birch'], bushes: 6 },
    { outline: [[342, 612], [356, 604], [372, 620], [362, 638], [346, 632]], spacing: 6.8, kinds: ['willow', 'birch'], bushes: 5 }, { outline: [[580, 700], [594, 690], [602, 712], [590, 730], [576, 720]], spacing: 6.8, kinds: ['willow', 'birch'], bushes: 5 }, { outline: [[176, 330], [190, 322], [200, 338], [188, 354], [174, 346]], spacing: 6.6, kinds: ['willow'], bushes: 6 },
  ],
  patches: [
    // The reeds: one large bed in the north, a narrow one along the stream in the south-west.
    { outline: [[232, 424], [262, 398], [296, 382], [336, 398], [380, 424], [430, 436], [486, 436], [530, 444], [566, 466], [592, 506], [612, 556], [640, 610], [664, 668], [684, 790], [352, 790], [340, 720], [326, 676], [308, 634], [296, 590], [286, 540], [266, 500], [244, 470]], surface: 'reeds', soft: 7 },
    { outline: [[128, 214], [158, 214], [186, 262], [206, 310], [232, 348], [204, 380], [176, 400], [150, 396], [122, 370], [112, 320], [116, 262]], surface: 'reeds', soft: 7 },
    // Lanes that the village has cut into it this winter, from the edge outwards. Now they are fields of fire.
    { outline: [[458, 418], [474, 412], [420, 494], [376, 556], [338, 604], [326, 596], [364, 546], [408, 486]], surface: 'marsh', soft: 1.5 },
    { outline: [[526, 424], [541, 428], [500, 522], [464, 602], [446, 646], [432, 640], [450, 596], [486, 516]], surface: 'marsh', soft: 1.5 },
    { outline: [[555, 434], [570, 438], [558, 540], [548, 620], [538, 700], [528, 790], [514, 790], [524, 698], [534, 618], [544, 538]], surface: 'marsh', soft: 1.5 },
    { outline: [[593, 490], [607, 490], [618, 590], [634, 668], [652, 790], [637, 790], [620, 670], [604, 592]], surface: 'marsh', soft: 1.5 },
    // The way of the sledges from lane to lane, and a clearing where the sheaves dry.
    { outline: [[376, 540], [390, 536], [436, 570], [462, 578], [540, 584], [606, 586], [606, 596], [538, 594], [456, 590], [428, 582]], surface: 'marsh', soft: 1.5 },
    { outline: [[452, 566], [476, 560], [494, 580], [480, 606], [456, 604]], surface: 'marsh', soft: 2 },
    { outline: [[160, 262], [172, 266], [150, 330], [140, 372], [128, 366], [140, 322]], surface: 'marsh', soft: 1.5 },
    { outline: [[640, 440], [706, 416], [736, 440], [746, 524], [700, 550], [660, 520]], surface: 'courtyard', soft: 5 },
  ],
  harm: { wrecked: 0.13, hit: 0.11 },
  buildings: [
    { id: 'church', kind: 'church', at: [578, 274], size: [20, 10], front: 180, walls: 'brick', roof: 'tin', damage: 0.3 },
    { id: 'cowshed1', kind: 'barn', at: [700, 452], size: [44, 9], front: 66, walls: 'brick', roof: 'thatch', damage: 0.3 }, { id: 'cowshed2', kind: 'barn', at: [722, 500], size: [40, 9], front: 260, walls: 'brick', roof: 'thatch', damage: 0.5 }, { id: 'farmOffice', kind: 'house', at: [664, 440], size: [13, 7], front: 200, storeys: 1, walls: 'brick', roof: 'tin', damage: 0.2 },
    // Half way over the causeway stands the hut of the man who looked after the sluice.
    { id: 'sluiceHut', kind: 'house', at: [214, 392], size: [8.5, 5.5], front: 35, storeys: 1, walls: 'clay', roof: 'thatch', damage: 0.3 },
    { id: 'reedBarn', kind: 'barn', at: [484, 368], size: [18, 8], front: 80, walls: 'timber', roof: 'thatch', damage: 0.2 },
    { id: 'meadowBarn', kind: 'barn', at: [282, 628], size: [13, 7], front: 140, walls: 'timber', roof: 'thatch', damage: 0.3 },
  ],
  trees: [{ at: [596, 268], kind: 'poplar', crown: 2, height: 17 }, { at: [562, 262], kind: 'poplar', crown: 1.8, height: 15 }],
  rows: [
    // Willows hold the causeway together.
    { line: [[152, 440], [190, 414], [226, 389], [268, 358]], kind: 'willow', every: 12 }, { line: [[158, 452], [194, 427], [230, 404], [272, 373]], kind: 'willow', every: 17 },
    { line: [[300, 336], [350, 378], [418, 410]], kind: 'bush', every: 13 }, { line: [[628, 486], [660, 546], [688, 620]], kind: 'bush', every: 12 }, { line: [[330, 480], [366, 520], [440, 590]], kind: 'bush', every: 21 }, { line: [[250, 480], [276, 530], [286, 590], [300, 640], [318, 690], [334, 750]], kind: 'bush', every: 4 }, { line: [[262, 520], [280, 570], [292, 620], [316, 700]], kind: 'willow', every: 24 },
    { line: [[4, 262], [44, 354], [120, 446]], kind: 'poplar', every: 26 }, { line: [[184, 520], [250, 586], [286, 690]], kind: 'poplar', every: 24 }, { line: [[250, 110], [270, 180], [300, 250]], kind: 'willow', every: 19 },
  ],
  props: [
    // Reed in sheaves, set up to dry like tents.
    ['haystack', 414, 482], ['haystack', 404, 530], ['haystack', 364, 560], ['haystack', 520, 478], ['haystack', 482, 538], ['haystack', 452, 616], ['haystack', 563, 500], ['haystack', 541, 562], ['haystack', 530, 622], ['haystack', 390, 640], ['haystack', 617, 566], ['haystack', 613, 626], ['haystack', 460, 580], ['haystack', 468, 594], ['haystack', 476, 578],
    ['haystack', 496, 392], ['haystack', 499.6, 390], ['haystack', 503.2, 388], ['haystack', 470, 380], ['haystack', 466.4, 381],
    ['haystack', 60, 560], ['haystack', 63.6, 562], ['haystack', 40, 660], ['haystack', 120, 620], ['haystack', 123.6, 618], ['haystack', 180, 680], ['haystack', 200, 610], ['haystack', 340, 700], ['haystack', 343.6, 698], ['haystack', 300, 580], ['haystack', 30, 480], ['haystack', 110, 730],
    ['haystack', 40, 160], ['haystack', 43.6, 162], ['haystack', 60, 220], ['haystack', 190, 120], ['haystack', 230, 200], ['haystack', 233.6, 202], ['haystack', 280, 90], ['haystack', 283.6, 88], ['haystack', 320, 190], ['haystack', 200, 30], ['haystack', 340, 40], ['haystack', 310, 140], ['haystack', 150, 60],
    ['haystack', 520, 140], ['haystack', 523.6, 142], ['haystack', 690, 220], ['haystack', 700, 620], ['haystack', 740, 600], ['haystack', 743.6, 602], ['haystack', 780, 560], ['haystack', 760, 392], ['haystack', 700, 660], ['haystack', 770, 660], ['haystack', 780, 320], ['haystack', 768, 160], ['haystack', 771.6, 158], ['haystack', 786, 252], ['haystack', 764, 196], ['haystack', 440, 340], ['haystack', 560, 370], ['haystack', 563.6, 372], ['haystack', 640, 380],
    ['well', 604, 246], ['signpost', 134, 476, 120], ['signpost', 416, 262, 270], ['cart', 512, 382, 20], ['cart', 522, 428, 340], ['cart', 392, 540, 40], ['deadHorse', 246, 392, 60], ['cart', 262, 380, 300], ['cart', 160, 455, 120], ['crate', 466, 398, 20], ['crate', 548, 410, 60], ['barrel', 324, 322], ['logPile', 312, 312, 30],
  ],
  before: {
    wrecks: [{ vehicle: 't34', at: { x: 256, y: 374 }, heading: 2.3, burnt: true }, { vehicle: 'sdkfz251', at: { x: 452, y: 262 }, heading: 1.5, burnt: true }],
  },
  shelled: [{ at: [300, 330], radius: 80, craters: 34 }, { at: [500, 380], radius: 90, craters: 30 }, { at: [420, 260], radius: 70, craters: 22 }, { at: [620, 440], radius: 80, craters: 20 }, { at: [220, 400], radius: 60, craters: 16 }],
  places: [
    { id: 'middle', name: 'The middle of the village', at: [500, 262], radius: 36, value: 3 },
    { id: 'causewayEnd', name: 'The end of the causeway', at: [306, 310], radius: 28, value: 2 },
    { id: 'reedLanding', name: 'The landing for the reed', at: [508, 396], radius: 30, value: 2 },
    { id: 'farm', name: 'The collective farm', at: [698, 474], radius: 36, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'The road in the west', outline: [[0, 240], [30, 330], [70, 390], [130, 462], [186, 520], [262, 570], [292, 640], [324, 764], [0, 764]] },
    { role: 'defender', name: 'Komarovka', home: [799, 200], outline: [[296, 318], [340, 372], [420, 404], [500, 406], [566, 424], [622, 470], [700, 560], [800, 560], [800, 200], [640, 150], [440, 100], [340, 130], [330, 250]] },
  ],
  views: [
    { name: 'far', at: [400, 380], width: 1180 }, { name: 'normal', at: [480, 480], width: 230 }, { name: 'close', at: [512, 410], width: 85 },
    { name: 'causeway', at: [220, 400], width: 160 }, { name: 'reeds', at: [450, 560], width: 180 }, { name: 'village', at: [520, 260], width: 220 }, { name: 'farm', at: [690, 470], width: 190 }, { name: 'west', at: [150, 500], width: 220 },
  ],
  approaches: [
    { name: 'Over the causeway', path: [[90, 420], [128, 464], [149, 448], [188, 421], [222, 398], [266, 366], [281, 349], [301, 310], [313, 301], [334, 296], [377, 285], [399, 274], [421, 253], [469, 257]],
      drawback: 'The only way for tanks. Two hundred metres long, five metres wide, a man-high dam with willows, and everybody knows about it. The first burning tank closes it', vehicles: true },
    { name: 'Straight through the reeds', path: [[270, 610], [306, 612], [344, 596], [392, 604], [424, 560], [452, 548], [470, 500], [500, 490], [524, 480], [528, 452], [516, 412], [506, 350], [500, 290], [500, 268]],
      drawback: 'Nobody sees you, and you see nobody, not even your own men. Every hundred steps you must cross a lane, and at its end sits a machine gun', vehicles: false },
    { name: 'Around the bog in the north-east', path: [[290, 720], [410, 744], [480, 736], [532, 730], [580, 726], [640, 716], [690, 660], [700, 600], [690, 560], [672, 500], [650, 420], [640, 330], [600, 268], [540, 250]],
      drawback: 'Behind the reeds to the farm, where nobody expects you. But half a kilometre longer, and the last piece goes up a bare slope', vehicles: false },
    { name: 'Over the stream in the south', path: [[14, 250], [60, 230], [100, 236], [150, 236], [200, 190], [260, 170], [330, 160], [380, 180], [404, 200], [421, 253], [460, 260]],
      drawback: 'Hidden among the willows as far as the stream. Then come two hundred metres of flat meadow, and the houses of the western street look at it', vehicles: false },
  ],
  longViews: [
    { name: 'Over the reeds to the road', from: [540, 420], radius: 330 }, { name: 'The meadow in the south', from: [270, 170], radius: 240 }, { name: 'The slope in the north-west', from: [160, 640], radius: 230 }, { name: 'The north-east', from: [720, 620], radius: 210 }, { name: 'The common in the village', from: [530, 150], radius: 160 },
    { name: 'The gardens in the south-east', from: [740, 140], radius: 180 }, { name: 'The western fields', from: [60, 180], radius: 180 }, { name: 'Down the road in the west', from: [14, 420], radius: 60 }, { name: 'Down the road from the junction', from: [100, 390], radius: 60 },
  ],
  bare: [
    { name: 'The bog', outline: [[232, 424], [296, 382], [430, 430], [566, 460], [640, 610], [690, 764], [420, 764], [300, 560]] }, { name: 'The meadow in the south', outline: [[-4, -4], [420, -4], [380, 240], [280, 320], [130, 210], [-4, 220]] }, { name: 'The fields in the north-west', outline: [[-4, 420], [100, 470], [240, 600], [300, 764], [-4, 764]] },
    { name: 'The north-east', outline: [[640, 560], [804, 480], [804, 764], [690, 764]] },
  ],
};

export const build = (): BattleMap => compose(plan);
