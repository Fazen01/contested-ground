import { compose } from '../../src/mapgen/compose.ts';
import { balka } from '../../src/mapgen/ground.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * Lysyanka, 13 February 1944. A bridge for the men, a ford for the tanks: see NOTES.md for sources, what is real and what is invented.
 * North is up. The Germans hold the low village west of the river. The town stands on the high bank in the east.
 */
export const plan: MapPlan = {
  id: 'lysyanka', name: 'Lysyanka', width: 760, height: 780, seed: 1312, season: 'winter',
  snow: {
    cover: 0.62, wind: 300,
    trampled: [
      // A column of tanks came in during the night, and everybody looked for a way over since.
      { line: [[262, 20], [287, 61], [339, 124], [396, 144]], width: 20, much: 1.5 }, { line: [[339, 124], [360, 180], [366, 260], [362, 360], [372, 460], [394, 528]], width: 15, much: 0.9 }, { line: [[260, 577], [331, 581], [396, 534]], width: 16, much: 1.1 }, { line: [[290, 60], [360, 66], [440, 50]], width: 13, much: 0.9 },
      { line: [[446, 158], [508, 195], [574, 245]], width: 13, much: 0.9 }, { line: [[600, 268], [664, 340], [648, 430], [630, 500]], width: 12, much: 0.8 },
    ],
  },
  ground: {
    step: 40, base: 120, rough: 0.25,
    heights: [
      [156.2, 155.5, 155.0, 153.9, 152.2, 149.7, 148.5, 149.7, 150.5, 149.9, 149.1, 149.2, 147.9, 145.4, 143.7, 143.5, 144.6, 147.7, 149.6, 151.5],
      [158.5, 157.2, 156.0, 154.4, 152.9, 151.5, 149.8, 149.7, 149.9, 149.0, 148.2, 145.9, 143.5, 143.5, 145.0, 146.7, 147.8, 151.1, 154.0, 155.6],
      [160.2, 158.4, 156.3, 154.4, 152.5, 151.3, 150.6, 149.4, 148.2, 147.0, 146.8, 143.5, 144.3, 145.2, 148.1, 151.0, 153.3, 154.4, 155.9, 157.7],
      [160.1, 158.8, 156.7, 155.0, 153.0, 151.5, 150.7, 149.3, 147.2, 146.2, 144.9, 143.8, 143.4, 145.7, 150.5, 154.5, 156.4, 157.2, 157.7, 158.3],
      [160.0, 158.4, 157.1, 155.6, 153.3, 151.6, 150.8, 150.7, 148.5, 147.4, 143.5, 145.6, 145.0, 147.3, 152.3, 156.2, 158.3, 159.2, 159.1, 159.2],
      [160.5, 158.4, 157.4, 155.4, 152.5, 151.7, 151.6, 151.8, 150.5, 147.5, 143.5, 147.4, 148.8, 149.8, 153.5, 157.4, 158.9, 159.7, 160.4, 160.6],
      [161.2, 159.3, 157.1, 154.6, 152.4, 152.3, 152.4, 151.5, 149.9, 145.9, 143.5, 148.0, 152.0, 153.7, 155.0, 157.5, 158.5, 159.2, 160.5, 160.0],
      [161.9, 160.6, 158.2, 155.6, 153.9, 152.7, 150.9, 149.1, 147.2, 143.7, 143.5, 147.7, 153.1, 156.0, 156.7, 157.6, 158.1, 158.8, 159.6, 158.5],
      [162.1, 160.9, 159.1, 156.2, 154.1, 152.3, 149.0, 147.4, 145.6, 143.2, 143.9, 149.0, 153.2, 156.4, 157.9, 158.0, 158.5, 158.9, 158.8, 157.6],
      [160.9, 159.9, 158.7, 155.8, 154.0, 151.7, 147.6, 146.4, 145.4, 144.6, 143.5, 149.9, 153.9, 157.0, 158.3, 158.3, 158.7, 159.1, 158.9, 157.8],
      [159.9, 159.9, 158.3, 154.2, 151.2, 149.0, 146.9, 145.4, 144.4, 144.3, 143.5, 149.1, 154.3, 157.9, 159.6, 159.9, 159.6, 159.7, 159.6, 158.2],
      [159.4, 159.5, 157.0, 152.1, 149.1, 147.4, 146.2, 145.5, 144.0, 143.2, 143.5, 147.6, 153.6, 157.8, 160.0, 160.7, 160.7, 160.3, 160.2, 159.2],
      [158.4, 157.3, 153.9, 150.2, 148.6, 146.3, 144.7, 144.5, 143.4, 141.9, 142.7, 145.8, 152.0, 156.8, 159.4, 160.1, 160.6, 161.1, 161.5, 160.7],
      [155.1, 152.6, 149.4, 148.0, 147.0, 145.5, 144.2, 143.5, 142.5, 141.6, 141.6, 144.2, 150.0, 154.1, 157.9, 160.3, 161.1, 162.1, 162.5, 161.4],
      [153.7, 150.9, 148.1, 146.7, 146.0, 145.1, 144.7, 143.3, 142.7, 142.8, 142.5, 143.9, 147.1, 151.4, 156.5, 160.4, 162.2, 162.5, 161.9, 160.4],
      [153.3, 150.2, 147.6, 145.7, 145.3, 145.1, 145.3, 144.0, 143.0, 142.5, 142.8, 143.9, 146.2, 150.6, 157.4, 161.2, 161.8, 160.9, 160.2, 159.4],
      [152.5, 149.3, 146.9, 145.6, 145.7, 145.6, 145.8, 144.3, 142.9, 142.1, 142.1, 143.3, 147.1, 151.5, 157.7, 161.3, 161.1, 160.5, 160.7, 160.5],
      [151.0, 148.0, 147.1, 146.6, 146.6, 146.6, 145.7, 143.7, 142.0, 141.9, 142.2, 144.6, 149.0, 152.7, 156.9, 160.4, 161.4, 161.7, 161.7, 161.1],
      [149.5, 147.5, 147.0, 146.3, 146.5, 147.2, 146.2, 143.6, 142.0, 142.4, 142.7, 146.6, 151.4, 154.1, 157.3, 160.7, 162.2, 162.1, 161.0, 160.0],
      [148.8, 148.1, 147.0, 146.2, 146.8, 147.8, 147.0, 144.2, 141.9, 142.4, 142.8, 147.5, 153.0, 155.5, 157.9, 160.8, 162.9, 162.4, 160.9, 159.9],
    ],
    folds: [
      // The castle hill. Of the castle nothing is left but the shape of the ground: a flat top, and a bank along the side of the river.
      { path: [[520, 494], [524, 516]], depth: -4.6, width: 58 },
      { path: [[508, 540], [497, 524], [494, 504], [502, 486]], depth: -1.2, width: 7 },
      // The edge of the high bank. Whoever stands ten steps behind it sees the meadow, but not the water below him.
      { path: [[478, 214], [470, 270], [468, 330], [474, 390], [476, 436]], depth: -1.8, width: 30 },
      { path: [[470, 590], [472, 640], [466, 690], [470, 750]], depth: -1.6, width: 30 },
      // Potters have dug their clay here for three hundred years.
      ...balka([[556, 432], [536, 446], [512, 440], [490, 452], [466, 450], [442, 462]], 3.4, 13, [[[520, 412], [508, 426], [498, 444]]], 70),
      // The rain has washed out a second one below the last street in the north.
      ...balka([[512, 640], [494, 628], [474, 634], [452, 622], [430, 626]], 2.8, 12, [], 60),
      // Wheels and cattle have cut the banks down at both fords.
      { path: [[384, 543], [400, 534], [410, 530]], depth: 1.4, width: 13 }, { path: [[430, 531], [440, 531.5], [452, 532]], depth: 2.1, width: 14 }, { path: [[424, 47], [436, 50], [446, 55]], depth: 1.2, width: 12 }, { path: [[464, 76], [474, 84], [488, 92]], depth: 1.2, width: 12 },
      // An old arm of the river in the meadow.
      { path: [[350, 600], [330, 540], [338, 480], [352, 430], [346, 380]], depth: 1.1, width: 13 },
    ],
  },
  rivers: [
    // In flood, two metres deep, with ice floes in it.
    { id: 'tikich', points: [[368, 812], [378, 780], [390, 744], [396, 712], [402, 670], [408, 620], [414, 575], [421, 532], [416, 500], [408, 468], [398, 441], [391, 405], [387, 370], [383, 330], [382, 295], [386, 256], [393, 228], [401, 196], [412, 160], [424, 118], [440, 78], [470, 52], [505, 34], [535, 22], [574, 12], [640, -24]],
      width: 17, level: 140.6, bank: 5, trees: 4, kinds: ['willow', 'willow', 'bush', 'poplar'] },
  ],
  bridges: [
    // Blown up in front of the first tank.
    { id: 'roadBridge', from: [397, 149], to: [429, 158], width: 6.4, kind: 'ruined' },
    { id: 'castleFord', from: [408, 530], to: [435, 531], width: 9, kind: 'wreck' },
    { id: 'cattleFord', from: [446, 55], to: [464, 77], width: 8, kind: 'wreck' },
    // The floes have jammed in the bend and frozen together. They carry men.
    { id: 'iceJam', from: [384, 712], to: [410, 717], width: 13, kind: 'floes' },
  ],
  roads: [
    { id: 'highway', points: [[242, -3], [266, 23], [287, 61], [306, 93], [326, 115], [339, 124], [366, 135], [397, 149]], surface: 'pavedRoad', width: 6, traffic: 1 },
    { id: 'bridgeRoad', points: [[429, 158], [459, 165], [488, 181], [508, 195], [574, 245], [598, 264], [624, 290], [659, 332], [670, 345], [659, 390], [650, 427], [633, 496], [613, 590], [595, 669], [573, 735], [562, 783]], surface: 'pavedRoad', width: 6, traffic: 0.9 },
    // The west: a village of its own, down in the meadows.
    { id: 'gogolStreet', points: [[326, 115], [300, 112], [284, 116], [294, 155], [299, 198], [280, 306], [263, 399], [259, 446], [269, 522], [260, 577], [238, 690], [218, 783]], surface: 'mud', width: 4.8, traffic: 0.8 },
    { id: 'cossackStreet', points: [[287, 61], [266, 106], [255, 141], [212, 300], [214, 372], [206, 439], [193, 570], [171, 610], [148, 639], [115, 646], [78, 765], [70, 783]], surface: 'mud', width: 4.8, traffic: 0.6 },
    { id: 'crossLane', points: [[206, 439], [259, 446]], surface: 'mud', width: 3.8, traffic: 0.4 }, { id: 'crossLane2', points: [[193, 570], [260, 577]], surface: 'mud', width: 3.8, traffic: 0.5 },
    { id: 'mirrorStreet', points: [[266, 106], [209, 103], [168, 113], [99, 143], [74, 164], [64, 290], [48, 353], [25, 452], [-3, 545]], surface: 'mud', width: 4.8, traffic: 0.6 },
    // Down to the water, through it, and up the other side under the castle hill. Women have carried their washing here.
    { id: 'fordLane', points: [[260, 577], [305, 578], [331, 581], [366, 557], [386, 541], [408, 530]], surface: 'mud', width: 4, traffic: 0.7 },
    { id: 'washLane', points: [[435, 531], [456, 532], [471, 536], [484, 549], [498, 555], [543, 553], [549, 546], [548, 519], [549, 494], [557, 481], [574, 481], [603, 489], [633, 496]], surface: 'mud', width: 4.2, traffic: 0.6 },
    { id: 'cattleTrack', points: [[287, 61], [330, 66], [372, 54], [410, 46], [446, 55]], surface: 'mud', width: 3.8, traffic: 0.6 },
    { id: 'gardenTrack', points: [[464, 77], [488, 94], [520, 116], [548, 132], [564, 130]], surface: 'mud', width: 3.8, traffic: 0.5 },
    // The town.
    { id: 'tyutStreet', points: [[574, 245], [572, 261], [563, 359], [560, 382], [554, 470], [557, 481]], surface: 'mud', width: 4.4, traffic: 0.6 },
    { id: 'southLane', points: [[508, 195], [518, 172], [534, 143], [564, 130], [625, 129], [667, 137], [713, 148], [708, 238], [698, 330], [676, 350]], surface: 'mud', width: 4.4, traffic: 0.5 },
    { id: 'southLane2', points: [[713, 148], [727, 79], [730, 33], [726, -3]], surface: 'mud', width: 4, traffic: 0.4 },
    { id: 'castleStreet', points: [[595, 669], [535, 674], [512, 697], [482, 713], [478, 728], [484, 761], [499, 772], [522, 782]], surface: 'mud', width: 4.2, traffic: 0.5 },
    { id: 'eastLane', points: [[633, 496], [700, 508], [763, 512]], surface: 'mud', width: 4.4, traffic: 0.5 },
    { id: 'eastLane2', points: [[670, 345], [720, 340], [763, 330]], surface: 'mud', width: 4.4, traffic: 0.6 },
  ],
  lines: [
    { id: 'castleTrench', kind: 'trench', straight: true, points: [[506, 532], [502, 516], [504, 500]], width: 1, height: 1.1 }, { id: 'bluffTrench', kind: 'trench', straight: true, points: [[476, 344], [472, 328], [474, 312]], width: 1, height: 1.1 },
    { id: 'bridgeTrench', kind: 'trench', straight: true, points: [[466, 200], [470, 188], [464, 178]], width: 1, height: 1.1 }, { id: 'southTrench', kind: 'trench', straight: true, points: [[552, 146], [566, 150], [580, 146]], width: 1, height: 1.1 },
    { id: 'northTrench', kind: 'trench', straight: true, points: [[472, 700], [468, 712], [472, 726]], width: 1, height: 1.1 },
    { id: 'churchWall', kind: 'stoneWall', straight: true, points: [[646, 566], [642, 614], [686, 620], [694, 574], [668, 568]], height: 1.2 },
    // The tanner's yard: a wall higher than a man between his store and the gardens.
    { id: 'tannerWall', kind: 'stoneWall', straight: true, points: [[569.5, 559], [571, 568], [570, 580]], height: 2.6 },
    { id: 'meadowDitch', kind: 'ditch', points: [[346, 192], [338, 260], [328, 340], [312, 420], [314, 500], [320, 556]], width: 1.8, height: 0.9 }, { id: 'meadowDitch2', kind: 'ditch', points: [[328, 340], [350, 336], [372, 334]], width: 1.4, height: 0.7 },
    { id: 'meadowDitch3', kind: 'ditch', points: [[300, 610], [306, 690], [298, 776]], width: 1.6, height: 0.8 },
  ],
  streets: [
    // The main street of a small country town: shops, offices, a chemist, houses of brick and clay under tin.
    { id: 'mainW1', line: [[532, 219], [571, 249], [595, 268], [620, 293], [654, 332]], side: 'left', front: [9, 14], deep: [7, 9], between: [2, 9], empty: 0.12, damage: [0.1, 0.9], plot: 24, walls: ['brick', 'clay', 'clay'], roofs: ['tin', 'tin', 'tile'], single: 0.6, kinds: ['house', 'house', 'shop'] },
    { id: 'mainE1', line: [[520, 198], [577, 241], [602, 261], [628, 287], [656, 320]], side: 'right', front: [9, 14], deep: [7, 9], between: [2, 9], empty: 0.12, damage: [0.1, 0.9], plot: 24, walls: ['brick', 'clay', 'clay'], roofs: ['tin', 'tin', 'tile'], single: 0.6, kinds: ['house', 'house', 'shop'] },
    { id: 'mainW2', line: [[662, 358], [653, 390], [645, 426], [632, 480]], side: 'left', front: [9, 14], deep: [7, 9], between: [2, 7], empty: 0.12, damage: [0.1, 0.9], plot: 26, walls: ['brick', 'brick', 'clay'], roofs: ['tin', 'tin', 'tile'], single: 0.4, kinds: ['house', 'shop', 'house'] },
    { id: 'mainE2', line: [[676, 358], [665, 390], [656, 428], [642, 484]], side: 'right', front: [9, 14], deep: [7, 9], between: [2, 7], empty: 0.12, damage: [0.1, 0.9], plot: 26, walls: ['brick', 'brick', 'clay'], roofs: ['tin', 'tin', 'tile'], single: 0.4, kinds: ['house', 'shop', 'house'] },
    { id: 'mainW3', line: [[625, 508], [607, 588], [590, 658]], side: 'left', front: [9, 14], deep: [7, 9], between: [3, 10], empty: 0.12, damage: [0.1, 0.8], plot: 26, walls: ['brick', 'clay', 'clay'], roofs: ['tin', 'tin', 'thatch'], single: 0.7, kinds: ['house', 'house', 'shop'] },
    // Around the market.
    { id: 'marketN', line: [[660, 518], [700, 524], [756, 527]], side: 'left', front: [9, 13], deep: [7, 9], between: [0.6, 5], empty: 0.1, damage: [0.1, 0.8], plot: 20, walls: ['brick', 'brick', 'clay'], roofs: ['tin', 'tin', 'tile'], single: 0.4, kinds: ['shop', 'house', 'shop'] },
    { id: 'marketS', line: [[692, 498], [722, 502], [756, 504]], side: 'right', front: [9, 13], deep: [7, 9], between: [1, 6], empty: 0.1, damage: [0.1, 0.8], plot: 22, walls: ['brick', 'clay', 'clay'], roofs: ['tin', 'tin', 'thatch'], single: 0.6 },
    { id: 'mainE4', line: [[640, 520], [630, 560]], side: 'right', front: [9, 12], deep: [7, 8.5], between: [0.6, 3], damage: [0.1, 0.8], plot: 0, walls: ['brick', 'brick', 'clay'], roofs: ['tin'], single: 0.3, kinds: ['shop', 'house'] },
    { id: 'mainE5', line: [[613, 628], [604, 664]], side: 'right', front: [9, 13], deep: [7, 8.5], between: [1, 5], damage: [0.1, 0.8], plot: 0, walls: ['brick', 'clay'], roofs: ['tin', 'thatch'], single: 0.6 },
    { id: 'mainE3', line: [[600, 676], [580, 736], [570, 774]], side: 'right', front: [9, 14], deep: [7, 9], between: [3, 10], empty: 0.12, damage: [0.1, 0.7], plot: 26, walls: ['brick', 'clay', 'clay'], roofs: ['tin', 'tin', 'thatch'], single: 0.7 },
  ],
  homesteads: [
    { id: 'gogolE', line: [[300, 160], [304, 198], [285, 306], [268, 399], [264, 440]], side: 'right', plot: [27, 35], deep: 36, empty: 0.2, damage: [0, 0.6] }, { id: 'gogolE2', line: [[266, 456], [275, 522], [269, 566]], side: 'right', plot: [27, 35], deep: 34, empty: 0.15, damage: [0, 0.6] },
    { id: 'gogolW', line: [[290, 166], [293, 198], [274, 306], [257, 399], [254, 436]], side: 'left', plot: [27, 35], deep: 32, empty: 0.2, damage: [0, 0.6] }, { id: 'gogolN', line: [[262, 592], [243, 690], [226, 770]], side: 'right', plot: [28, 36], deep: 36, empty: 0.2, damage: [0, 0.5] }, { id: 'gogolN2', line: [[250, 594], [232, 690], [216, 764]], side: 'left', plot: [28, 36], deep: 36, empty: 0.2, damage: [0, 0.5] },
    { id: 'cossackW', line: [[258, 112], [248, 141], [206, 300], [208, 372], [200, 430], [187, 566], [168, 602]], side: 'left', plot: [28, 36], deep: 38, empty: 0.2, damage: [0, 0.5] }, { id: 'cossackN', line: [[142, 646], [122, 660], [90, 760]], side: 'right', plot: [28, 36], deep: 36, empty: 0.2, damage: [0, 0.4] },
    { id: 'mirrorE', line: [[82, 170], [70, 290], [54, 353], [32, 450]], side: 'right', plot: [28, 36], deep: 36, empty: 0.2, damage: [0, 0.4] }, { id: 'mirrorW', line: [[68, 170], [58, 290], [46, 340]], side: 'left', plot: [28, 36], deep: 34, empty: 0.2, damage: [0, 0.4] },
    // On the high bank.
    { id: 'tyutW', line: [[566, 268], [557, 359], [554, 382], [550, 420]], side: 'left', plot: [27, 34], deep: 38, empty: 0.15, damage: [0, 0.7] }, { id: 'tyutE', line: [[578, 270], [569, 359], [566, 382], [560, 440]], side: 'right', plot: [27, 34], deep: 32, empty: 0.15, damage: [0, 0.7] },
    { id: 'castleS', line: [[482, 706], [512, 690], [535, 668], [584, 663]], side: 'right', plot: [27, 34], deep: 32, empty: 0.1, damage: [0, 0.6] }, { id: 'castleN', line: [[490, 716], [514, 703], [537, 680], [582, 675]], side: 'left', plot: [27, 34], deep: 34, empty: 0.1, damage: [0, 0.6] },
    { id: 'southS', line: [[572, 123], [625, 123], [667, 131], [706, 141]], side: 'right', plot: [28, 35], deep: 36, empty: 0.15, damage: [0, 0.6] }, { id: 'southN', line: [[592, 136], [625, 136], [667, 143], [700, 151]], side: 'left', plot: [28, 35], deep: 34, empty: 0.15, damage: [0, 0.6] },
    { id: 'southE', line: [[719, 156], [714, 238], [704, 318]], side: 'left', plot: [28, 35], deep: 36, empty: 0.15, damage: [0, 0.5] }, { id: 'washN', line: [[500, 562], [540, 560], [600, 576]], side: 'left', plot: [28, 34], deep: 34, empty: 0.1, damage: [0, 0.7] },
  ],
  villages: [[[-10, -10], [-10, 790], [770, 790], [770, -10]]],
  open: [[[-10, -10], [770, -10], [770, 790], [-10, 790]]],
  divide: { largest: 0, smallest: 100 },
  mix: { meadow: 1, pasture: 1 },
  fields: [
    { at: [345, 300], use: 'meadow', whole: true }, { at: [350, 680], use: 'meadow', whole: true }, { at: [140, 40], use: 'ploughed', whole: true }, { at: [130, 300], use: 'pasture', whole: true }, { at: [500, 300], use: 'pasture', whole: true }, { at: [620, 40], use: 'pasture', whole: true }, { at: [720, 620], use: 'cutHay', whole: true },
    { at: [100, 560], use: 'cutHay', whole: true }, { at: [740, 420], use: 'ploughed', whole: true }, { at: [450, 740], use: 'pasture', whole: true },
  ],
  woods: [
    // Willows and alders where the river turns, and what is left of the count's park on the edge.
    { outline: [[430, 640], [446, 640], [444, 690], [428, 690]], spacing: 7.4, kinds: ['willow', 'willow', 'birch'], bushes: 3 }, { outline: [[424, 330], [440, 320], [450, 380], [444, 420], [426, 410]], spacing: 8, kinds: ['willow', 'elm', 'birch'], bushes: 3 },
    { outline: [[584, 292], [606, 300], [636, 338], [630, 372], [596, 378], [584, 340]], spacing: 8, kinds: ['oak', 'elm', 'elm', 'birch'], bushes: 0.8 },
    { outline: [[340, 752], [366, 740], [372, 784], [338, 784]], spacing: 7.4, kinds: ['willow', 'willow', 'birch'], bushes: 3 },
  ],
  patches: [
    { outline: [[612, 476], [650, 480], [690, 492], [690, 514], [652, 514], [620, 516], [604, 500]], surface: 'courtyard', soft: 3 }, { outline: [[336, 440], [350, 436], [346, 480], [334, 520], [324, 500]], surface: 'marsh', soft: 5 }, { outline: [[340, 380], [356, 376], [362, 420], [348, 424]], surface: 'reeds', soft: 4 },
    { outline: [[326, 560], [344, 566], [354, 600], [338, 604]], surface: 'reeds', soft: 4 }, { outline: [[436, 160], [470, 156], [476, 178], [446, 184]], surface: 'mud', soft: 4 }, { outline: [[360, 126], [394, 138], [390, 160], [356, 148]], surface: 'mud', soft: 4 },
  ],
  harm: { wrecked: 0.2, hit: 0.18 },
  buildings: [
    { id: 'church', kind: 'church', at: [668, 594], size: [24, 12], front: 270, walls: 'brick', roof: 'tin', damage: 0.3 },
    // A steam mill of brick, four floors above the bridge.
    { id: 'steamMill', kind: 'factory', at: [468, 222], size: [22, 13], front: 200, storeys: 3, walls: 'brick', roof: 'tin', damage: 0.35, alone: true }, { id: 'millStore', kind: 'barn', at: [496, 240], size: [20, 8], front: 290, walls: 'brick', roof: 'tin', damage: 0.5 },
    { id: 'school', kind: 'manor', at: [596, 434], size: [28, 10], front: 90, storeys: 2, walls: 'brick', roof: 'tin', damage: 0.4, alone: true }, { id: 'office', kind: 'manor', at: [606, 520], size: [20, 10], front: 10, storeys: 2, walls: 'brick', roof: 'tin', damage: 0.3, alone: true },
    // The cowsheds of the collective farm.
    { id: 'cowshed', kind: 'barn', at: [44, 512], size: [36, 9], front: 70, walls: 'clay', roof: 'thatch', damage: 0.3 }, { id: 'cowshed2', kind: 'barn', at: [76, 536], size: [30, 9], front: 78, walls: 'clay', roof: 'thatch', damage: 0.5 },
    { id: 'potter', kind: 'house', at: [528, 420], size: [11, 6], front: 200, storeys: 1, walls: 'clay', roof: 'thatch', damage: 0.3 }, { id: 'kiln', kind: 'shed', at: [512, 408], size: [6, 5], front: 160, storeys: 1, walls: 'brick', roof: 'tin', damage: 0.4 },
    { id: 'ferryHut', kind: 'house', at: [366, 578], size: [9, 6], front: 200, storeys: 1, walls: 'clay', roof: 'thatch', damage: 0.6 }, { id: 'hayBarn', kind: 'barn', at: [350, 244], size: [15, 7], front: 100, walls: 'timber', roof: 'thatch', damage: 0.6 }, { id: 'hayBarn2', kind: 'barn', at: [340, 680], size: [15, 7], front: 80, walls: 'timber', roof: 'thatch', damage: 0.5 },
    // The tanner's store for hides stands across the end of the washing lane: from the other bank nobody looks into the gardens of the main street.
    { id: 'tollHouse', kind: 'house', at: [362, 156], size: [11, 7], front: 340, storeys: 1, walls: 'brick', roof: 'tin', damage: 0.6 }, { id: 'hideStore', kind: 'factory', at: [568, 544], size: [27, 9], front: 268, storeys: 2, walls: 'brick', roof: 'tin', damage: 0.25, alone: true }, { id: 'southBarn', kind: 'barn', at: [500, 122], size: [15, 7], front: 150, walls: 'timber', roof: 'thatch', damage: 0.4 },
  ],
  trees: [{ at: [508, 512], kind: 'oak', crown: 4.4, height: 12 }, { at: [530, 500], kind: 'elm', crown: 4, height: 13 }, { at: [648, 560], kind: 'poplar', crown: 2, height: 18 }, { at: [690, 566], kind: 'poplar', crown: 2, height: 17 }],
  rows: [
    { line: [[260, 30], [300, 98], [336, 130]], kind: 'poplar', every: 17 }, { line: [[470, 176], [504, 200], [560, 242]], kind: 'poplar', every: 19 }, { line: [[374, 180], [366, 260], [364, 340], [372, 400], [388, 460]], kind: 'willow', every: 24 }, { line: [[380, 600], [372, 680]], kind: 'willow', every: 19 },
    { line: [[484, 230], [478, 300], [480, 380], [484, 430]], kind: 'bush', every: 8 }, { line: [[482, 590], [484, 650]], kind: 'bush', every: 8 }, { line: [[500, 470], [482, 478], [470, 500]], kind: 'bush', every: 6 }, { line: [[560, 452], [536, 458], [512, 454]], kind: 'bush', every: 6 },
    { line: [[500, 70], [560, 80], [640, 74]], kind: 'bush', every: 11 },
  ],
  props: [
    // At the bridge: what stood on it, and what they threw away.
    ['cart', 378, 148, 70], ['cart', 384, 138, 60], ['deadHorse', 380, 132, 20], ['crate', 350, 142, 20], ['crate', 351.6, 143, 60], ['barrel', 440, 168], ['sandbags', 448, 172, 70], ['sandbags', 450, 152, 80], ['cart', 452, 150, 250], ['planks', 392, 156, 30], ['planks', 434, 150, 80], ['rubblePile', 410, 150.6], ['rubblePile', 414.6, 156], ['rubblePile', 417, 152.6], ['logPile', 440, 142, 20], ['signpost', 346, 134, 60],
    ['cart', 396, 544, 120], ['planks', 402, 520, 20], ['signpost', 270, 584, 90], ['well', 252, 454], ['well', 200, 300], ['well', 566, 420], ['well', 556, 688], ['well', 640, 146], ['cart', 540, 236, 40], ['cart', 588, 252, 220], ['deadHorse', 590, 264, 60], ['cart', 640, 452, 10], ['barrel', 618, 486], ['barrel', 619.4, 487], ['crate', 620, 480, 30], ['bench', 640, 476, 90], ['pump', 664, 496], ['cart', 672, 512, 80], ['cart', 680, 495, 110], ['planks', 660, 512, 10], ['planks', 668, 497, 100], ['crate', 676, 511, 20], ['crate', 677.4, 510, 60], ['barrel', 684, 510], ['deadHorse', 656, 494, 40], ['signpost', 644, 508, 30], 
    ['haystack', 340, 290], ['haystack', 343.6, 292], ['haystack', 346, 350], ['haystack', 330, 420], ['haystack', 352, 500], ['haystack', 355.6, 498], ['haystack', 360, 640], ['haystack', 324, 640], ['haystack', 327.6, 642], ['haystack', 340, 716], ['haystack', 312, 740], ['haystack', 376, 220], ['haystack', 374, 300],
    ['haystack', 140, 180], ['haystack', 150, 146], ['haystack', 153.6, 148], ['haystack', 186, 136], ['haystack', 160, 220], ['haystack', 163.6, 222], ['haystack', 130, 260], ['haystack', 150, 330], ['haystack', 120, 380], ['haystack', 123.6, 382], ['haystack', 150, 430], ['haystack', 110, 480], ['haystack', 140, 540], ['haystack', 90, 560], ['haystack', 93.6, 562], ['haystack', 60, 620], ['haystack', 40, 700], ['haystack', 180, 700], ['haystack', 160, 740],
    ['haystack', 60, 40], ['haystack', 730, 505], ['haystack', 242, 503], ['haystack', 84, 116], ['haystack', 87.6, 118], ['haystack', 40, 150], ['haystack', 63.6, 42], ['haystack', 120, 70], ['haystack', 190, 50], ['haystack', 30, 100], ['haystack', 440, 260], ['haystack', 500, 290], ['haystack', 503.6, 292], ['haystack', 510, 350], ['haystack', 440, 590], ['haystack', 520, 610], ['haystack', 560, 620], ['haystack', 440, 740], ['haystack', 530, 60], ['haystack', 533.6, 58], ['haystack', 590, 50], ['haystack', 660, 60], ['haystack', 690, 30], ['haystack', 610, 90],
    ['haystack', 620, 190], ['haystack', 650, 220], ['haystack', 740, 260], ['haystack', 728, 306], ['haystack', 731.6, 304], ['haystack', 730, 420], ['haystack', 733.6, 418], ['haystack', 720, 560], ['haystack', 740, 620], ['haystack', 700, 660], ['haystack', 703.6, 662], ['haystack', 660, 700], ['haystack', 720, 720], ['haystack', 640, 750], ['haystack', 743.6, 622], ['haystack', 700, 450], ['haystack', 540, 720], ['haystack', 540, 750],
  ],
  before: {
    wrecks: [
      { vehicle: 't34', at: { x: 456, y: 186 }, heading: 4.4, burnt: true }, { vehicle: 'panther', at: { x: 356, y: 118 }, heading: 1.2, burnt: false }, { vehicle: 't34', at: { x: 240, y: 460 }, heading: 2.2, burnt: true }, { vehicle: 't34', at: { x: 648, y: 412 }, heading: 3.3, burnt: true },
    ],
  },
  shelled: [{ at: [430, 160], radius: 90, craters: 70 }, { at: [330, 130], radius: 60, craters: 30 }, { at: [430, 530], radius: 80, craters: 44 }, { at: [520, 510], radius: 50, craters: 26 }, { at: [600, 280], radius: 70, craters: 34 }, { at: [640, 470], radius: 70, craters: 34 }, { at: [350, 360], radius: 110, craters: 40 }, { at: [470, 330], radius: 60, craters: 24 }],
  places: [
    { id: 'mainStreet', name: 'The crossroads in the town', at: [606, 492], radius: 34, value: 3 },
    { id: 'castle', name: 'The castle hill', at: [520, 508], radius: 32, value: 2 },
    { id: 'mill', name: 'The steam mill at the bridge', at: [466, 204], radius: 30, value: 2 },
    { id: 'southEnd', name: 'The fork above the bridge', at: [574, 246], radius: 28, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'The village in the meadows', home: [1, 400], outline: [[0, 60], [240, 0], [330, 0], [340, 110], [330, 170], [316, 300], [304, 420], [312, 540], [304, 620], [270, 779], [0, 779]] },
    { role: 'defender', name: 'The town on the high bank', home: [759, 510], outline: [[452, 110], [600, 60], [759, 60], [759, 640], [620, 700], [560, 779], [470, 779], [452, 700], [446, 600], [456, 500], [452, 400], [446, 300], [440, 200]] },
    { role: 'defender', use: 'start', name: 'The steam mill', outline: [[442, 170], [474, 160], [520, 196], [516, 250], [470, 260], [444, 230]] },
  ],
  views: [
    { name: 'far', at: [380, 390], width: 1220 }, { name: 'normal', at: [470, 520], width: 230 }, { name: 'close', at: [414, 154], width: 85 },
    { name: 'bridge', at: [430, 180], width: 200 }, { name: 'town', at: [620, 440], width: 220 }, { name: 'west', at: [250, 400], width: 220 }, { name: 'jam', at: [430, 700], width: 190 }, { name: 'south', at: [520, 100], width: 210 },
  ],
  approaches: [
    { name: 'Over the broken bridge', path: [[310, 104], [339, 124], [366, 135], [397, 149], [429, 158], [459, 168], [488, 181], [508, 195], [574, 245], [600, 268], [624, 290], [659, 332], [664, 356], [656, 400], [642, 460], [634, 488]],
      drawback: 'The shortest way over the water, for men only, one after the other from girder to girder. The steam mill stands forty metres behind it and has windows on three floors', vehicles: false },
    { name: 'Through the ford under the castle hill', path: [[262, 577], [305, 578], [331, 581], [366, 557], [386, 541], [408, 530], [435, 531], [456, 532], [471, 536], [484, 549], [498, 555], [543, 553], [549, 546], [548, 519], [549, 494], [557, 481], [574, 481], [603, 489], [630, 495]],
      drawback: 'The way for tanks. The lane up is one tank wide, with the castle hill on its right and gardens on its left, and whoever sits up there looks down on the thin steel on top', vehicles: true },
    { name: 'Through the cattle ford in the south', path: [[287, 61], [330, 66], [372, 54], [410, 46], [446, 55], [464, 77], [488, 94], [520, 116], [548, 132], [564, 130], [625, 129], [667, 137], [713, 148], [710, 200], [698, 330], [676, 350], [659, 390], [640, 460]],
      drawback: 'The second way for tanks, and the long one: around the whole southern end of the town, garden by garden. The mill sees the ford from the side', vehicles: true },
    { name: 'Over the ice jam', path: [[300, 690], [340, 704], [384, 712], [410, 717], [436, 716], [462, 700], [482, 690], [512, 676], [540, 640], [556, 600], [580, 540], [612, 500]],
      drawback: 'Floes that have frozen together carry a man, not two abreast and no tank. Behind them comes a bare slope, and at its top a trench', vehicles: false },
    { name: 'From the ford up the potters\' ravine', path: [[366, 557], [386, 541], [408, 530], [435, 531], [438, 500], [440, 472], [466, 450], [490, 452], [512, 440], [536, 446], [552, 440], [580, 460], [610, 484]],
      drawback: 'For men who have come through the ford behind a tank: sixty metres along the water, then unseen between clay banks up to the first gardens. But the tank is alone from there on' },
  ],
  longViews: [
    { name: 'The meadow in the west', from: [340, 320], radius: 330 }, { name: 'The meadow in the north', from: [340, 680], radius: 260 }, { name: 'The high bank', from: [490, 320], radius: 260 }, { name: 'The south', from: [600, 60], radius: 260 }, { name: 'The common between the western streets', from: [130, 330], radius: 260 }, { name: 'The south-west', from: [120, 50], radius: 260 },
    { name: 'The north-east', from: [700, 660], radius: 220 }, { name: 'The east', from: [720, 420], radius: 220 }, { name: 'The slope in the north', from: [450, 700], radius: 230 }, { name: 'The fields behind the main street', from: [660, 220], radius: 180 },
  ],
  bare: [
    { name: 'The meadows along the river', outline: [[300, -4], [440, -4], [440, 784], [280, 784], [320, 560], [306, 420], [330, 180]] }, { name: 'The slope of the high bank', outline: [[400, 160], [500, 200], [500, 440], [480, 600], [480, 784], [400, 784], [430, 500], [395, 400]] },
    { name: 'The south', outline: [[440, -4], [764, -4], [764, 100], [500, 130]] },
  ],
};

export const build = (): BattleMap => compose(plan);
