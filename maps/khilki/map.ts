import { compose } from '../../src/mapgen/compose.ts';
import { balka } from '../../src/mapgen/ground.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * Khilki, late afternoon of 15 February 1944. The bottom of the bowl: see NOTES.md for sources, what is real and what is invented.
 * North is up. The Soviet attack comes over the plateau in the north and along the valley from the west. In the east the road goes to Shanderovka, into the pocket.
 */
export const plan: MapPlan = {
  id: 'khilki', name: 'Khilki', width: 800, height: 800, seed: 1502, season: 'winter',
  snow: { cover: 0.5, wind: 240, frozen: true, trampled: [{ line: [[800, 316], [662, 320], [572, 346], [486, 330], [430, 300], [331, 312], [261, 371]], width: 18, much: 0.5 }] },
  ground: {
    step: 40, base: 155, rough: 0.25,
    heights: [
      [194.2, 194.9, 196.4, 198.0, 199.6, 200.9, 201.4, 201.3, 201.3, 201.5, 202.0, 202.5, 202.2, 201.0, 198.9, 196.2, 193.3, 190.3, 187.2, 183.9, 180.4],
      [195.1, 196.1, 197.6, 199.0, 200.5, 201.5, 201.5, 200.4, 198.8, 197.6, 197.4, 198.3, 199.4, 199.4, 198.0, 195.3, 192.3, 189.4, 186.6, 183.6, 180.2],
      [195.7, 196.7, 198.1, 199.3, 200.4, 201.2, 200.9, 198.8, 195.3, 192.1, 190.8, 191.9, 194.2, 195.6, 195.2, 192.9, 189.9, 187.3, 185.0, 182.6, 179.6],
      [196.3, 197.1, 198.4, 199.3, 199.8, 199.9, 198.8, 195.6, 191.0, 186.7, 184.6, 185.4, 188.2, 190.4, 190.7, 188.9, 186.5, 184.7, 183.2, 181.3, 178.7],
      [197.2, 197.7, 198.8, 199.4, 199.2, 198.0, 195.2, 190.6, 185.8, 181.9, 179.6, 179.8, 182.0, 184.2, 184.7, 183.6, 182.1, 181.4, 180.8, 179.2, 176.4],
      [198.0, 198.3, 199.0, 199.0, 197.8, 195.1, 190.5, 184.9, 180.2, 177.1, 175.3, 174.9, 176.0, 177.3, 177.7, 177.1, 176.6, 176.8, 176.5, 174.8, 172.0],
      [198.1, 198.0, 198.1, 196.8, 194.0, 189.9, 184.8, 179.5, 175.3, 172.9, 171.5, 170.9, 171.0, 171.1, 170.9, 170.5, 170.5, 170.8, 170.3, 168.7, 166.4],
      [197.5, 196.2, 195.0, 192.2, 187.6, 182.7, 178.5, 174.9, 172.1, 170.5, 169.5, 168.8, 168.2, 167.3, 166.3, 165.6, 165.4, 165.3, 164.5, 163.2, 161.8],
      [196.0, 193.0, 190.0, 186.1, 181.2, 176.8, 174.0, 172.4, 171.5, 171.0, 170.5, 169.7, 168.5, 166.8, 165.2, 164.0, 163.1, 162.2, 161.1, 160.2, 159.6],
      [193.6, 189.1, 185.1, 181.0, 177.2, 174.4, 173.5, 173.7, 174.2, 174.6, 174.5, 173.4, 171.6, 169.5, 167.6, 165.9, 164.2, 162.3, 160.6, 159.6, 159.5],
      [190.4, 185.4, 181.2, 178.1, 176.2, 175.8, 176.7, 178.1, 179.1, 179.6, 179.5, 178.4, 176.4, 174.2, 172.1, 170.0, 167.3, 164.1, 161.3, 160.0, 160.6],
      [187.0, 182.1, 178.7, 177.2, 177.7, 179.7, 181.9, 183.5, 184.1, 184.2, 184.2, 183.3, 181.5, 179.3, 177.1, 174.3, 170.4, 165.8, 162.0, 160.5, 162.0],
      [183.7, 179.4, 177.2, 177.9, 181.1, 185.0, 187.7, 188.7, 188.6, 188.4, 188.1, 187.4, 185.7, 183.4, 180.9, 177.4, 172.3, 166.7, 162.4, 161.0, 163.0],
      [180.7, 177.5, 176.8, 179.7, 185.2, 190.8, 193.7, 194.1, 193.3, 192.5, 191.8, 190.8, 188.8, 186.4, 183.5, 179.4, 173.6, 167.2, 162.7, 161.2, 163.1],
      [178.4, 176.6, 177.6, 182.0, 189.3, 196.2, 199.8, 199.8, 198.2, 196.7, 195.6, 194.1, 191.8, 189.0, 185.8, 181.2, 174.6, 167.7, 162.9, 161.4, 163.3],
      [177.7, 177.6, 179.9, 185.5, 193.6, 201.2, 205.2, 205.0, 202.8, 200.8, 199.5, 197.9, 195.5, 192.4, 188.5, 183.2, 176.2, 168.8, 163.6, 161.9, 163.9],
      [178.6, 180.3, 183.9, 190.1, 198.2, 205.3, 209.1, 209.0, 206.9, 204.9, 203.4, 201.9, 199.7, 196.4, 191.8, 185.8, 178.7, 171.2, 165.3, 162.9, 164.7],
      [180.6, 184.2, 189.0, 195.3, 202.3, 208.2, 211.4, 211.7, 210.4, 208.7, 207.0, 205.4, 203.5, 200.2, 195.0, 188.9, 182.2, 174.6, 167.7, 164.1, 164.9],
      [183.0, 188.3, 194.3, 200.3, 205.9, 210.3, 212.9, 213.5, 212.9, 211.6, 209.7, 208.0, 206.0, 202.4, 197.1, 191.5, 185.5, 178.1, 170.4, 165.3, 165.0],
      [185.0, 191.4, 198.7, 204.9, 209.5, 212.6, 214.3, 214.9, 214.6, 213.4, 211.6, 209.7, 207.3, 203.4, 198.1, 193.0, 187.8, 180.9, 173.0, 167.0, 165.5],
      [186.1, 193.0, 201.3, 208.4, 212.7, 214.9, 215.9, 216.2, 215.8, 214.7, 213.0, 211.0, 208.3, 204.2, 198.9, 193.9, 189.0, 182.5, 174.7, 168.5, 166.4],
    ],
    folds: [
      // The brook, the Borovitsa, has cut its bed into the valley.
      { path: [[70, 520], [96, 460], [150, 402], [200, 372], [252, 340], [300, 308], [352, 288], [420, 280], [480, 288], [560, 300], [640, 301], [720, 298], [810, 292]], depth: 1.2, width: 18 },
      // The edge of the nose: from here the street falls away. Whoever stands ten steps behind it is not seen from below.
      { path: [[330, 590], [400, 572], [474, 566], [530, 552], [580, 530]], depth: -1.6, width: 30 },
      // The gully that comes down from the southern rim right to the well, and the one in the wooded slope beside it.
      ...balka([[432, 66], [420, 94], [404, 112], [405, 138], [412, 158], [396, 176], [386, 192], [392, 212], [400, 226], [391, 250], [394, 268], [404, 284]], 4.2, 17, [[[458, 142], [440, 158], [414, 160]], [[356, 168], [370, 186], [386, 192]]], 110),
      ...balka([[262, 84], [250, 100], [236, 112], [234, 140], [243, 160], [228, 176], [222, 194], [233, 214], [236, 232], [226, 250], [236, 268], [246, 284], [242, 306], [252, 330]], 4.2, 17, [[[300, 146], [276, 162], [244, 162]], [[170, 188], [200, 196], [222, 196]], [[206, 262], [218, 256], [228, 252]]], 110),
      // Two more: behind the wood in the west, and in the wood in the north-east.
      ...balka([[196, 752], [176, 724], [170, 700], [154, 684], [158, 660], [152, 636], [138, 622], [142, 598], [150, 584], [136, 562], [122, 548], [124, 524], [112, 500], [102, 482], [106, 458]], 4, 17, [[[230, 650], [200, 640], [178, 646], [158, 640]], [[212, 574], [184, 566], [160, 574], [148, 580]]], 120),
      ...balka([[640, 803], [630, 776], [634, 756], [622, 738], [620, 716], [636, 700], [638, 676], [630, 654], [646, 632], [656, 616], [654, 596], [672, 574], [690, 560], [702, 528]], 3.8, 16, [[[580, 704], [604, 690], [634, 694]], [[704, 650], [686, 630], [658, 620]]], 100),
      // An old quarry for clay in the slope of the nose, behind the gardens.
      { path: [[330, 470], [346, 484], [366, 482]], depth: 3, width: 14 },
    ],
  },
  roads: [
    { id: 'noseStreet', points: [[396, 803], [416, 782], [458, 722], [466, 694], [468, 677], [471, 567], [474, 548]], surface: 'mud', width: 5.6, traffic: 0.9 },
    { id: 'steepStreet', points: [[474, 548], [440, 526], [429, 513], [401, 425], [408, 406], [429, 384], [468, 355], [486, 327]], surface: 'mud', width: 5, traffic: 0.8 },
    { id: 'longStreet', points: [[474, 548], [485, 535], [528, 515], [550, 496], [573, 451], [588, 438], [628, 417], [725, 367], [771, 337], [786, 322]], surface: 'mud', width: 4.8, traffic: 0.6 },
    { id: 'valleyRoad', points: [[-3, 558], [21, 539], [43, 524], [54, 505], [65, 482], [79, 464], [92, 455], [261, 371], [285, 355], [308, 326], [331, 312], [362, 300], [442, 299], [472, 311], [486, 327]], surface: 'mud', width: 5.6, traffic: 0.9 },
    { id: 'eastRoad', points: [[468, 355], [518, 343], [572, 345], [591, 339], [638, 325], [662, 318], [786, 322], [803, 306]], surface: 'mud', width: 5.8, traffic: 1 },
    { id: 'wellLane', points: [[486, 327], [518, 343], [572, 372], [595, 386], [628, 417]], surface: 'mud', width: 4.4, traffic: 0.6 },
    { id: 'southTrack', points: [[472, 311], [477, 284], [487, 257], [509, 219], [538, 186], [572, 158], [613, 129]], surface: 'track', width: 4, traffic: 0.5 },
    { id: 'rimTrack', points: [[-3, 252], [96, 191], [208, 107], [292, 45], [345, 18], [383, 12], [415, 19], [462, 54], [521, 71], [601, 119], [613, 129], [644, 158], [695, 199], [744, 222], [803, 231]], surface: 'track', width: 3.6, traffic: 0.5 },
    { id: 'bowlLane', points: [[79, 464], [55, 422], [38, 404], [1, 382], [-3, 380]], surface: 'track', width: 3.4, traffic: 0.4 },
    { id: 'farmLane', points: [[416, 782], [319, 737], [307, 729], [276, 709], [253, 675], [251, 652], [269, 624], [294, 611], [395, 583], [421, 561], [440, 526]], surface: 'mud', width: 4.2, traffic: 0.6 },
    { id: 'northEastRoad', points: [[789, 803], [797, 764], [794, 731], [777, 706], [739, 675], [720, 649], [711, 599], [715, 500], [731, 500], [748, 483], [768, 395], [775, 350], [786, 322]], surface: 'mud', width: 4.6, traffic: 0.5 },
    { id: 'slopeLane', points: [[715, 500], [638, 439], [628, 417]], surface: 'mud', width: 3.8, traffic: 0.4 },
  ],
  lines: [
    { id: 'brook', kind: 'stream', curved: true, points: [[62, 542], [64, 522], [76, 508], [74, 494], [88, 478], [92, 464], [108, 453], [118, 432], [142, 416], [150, 402], [178, 392], [188, 377], [222, 360], [238, 350], [250, 338], [276, 326], [298, 308], [322, 303], [334, 291], [356, 292], [376, 284], [402, 282], [420, 274], [444, 283], [458, 290], [476, 292], [496, 290], [514, 292], [530, 297], [546, 304], [574, 299], [606, 303], [622, 296], [648, 303], [690, 299], [712, 292], [732, 301], [762, 295], [776, 288], [803, 291]], width: 2.6, height: 1.5 },
    // The Soviet company that lost the village the night before had dug itself in against Shanderovka. Its trenches look east.
    { id: 'eastTrench1', kind: 'trench', straight: true, points: [[724, 346], [730, 334], [728, 326]], width: 1, height: 1.2 }, { id: 'eastTrench2', kind: 'trench', straight: true, points: [[690, 462], [698, 450], [696, 436]], width: 1, height: 1.2 },
    { id: 'eastTrench3', kind: 'trench', straight: true, points: [[668, 262], [676, 250], [672, 236]], width: 1, height: 1.2 }, { id: 'eastTrench4', kind: 'trench', straight: true, points: [[600, 560], [608, 546], [604, 532]], width: 1, height: 1.2 },
    // Only these two happen to lie right.
    { id: 'southTrench', kind: 'trench', straight: true, points: [[520, 236], [532, 244], [546, 242]], width: 1, height: 1.2 }, { id: 'churchTrench', kind: 'trench', straight: true, points: [[508, 566], [520, 574], [534, 572]], width: 1, height: 1.2 },
    { id: 'farmFence1', kind: 'fence', points: [[300, 744], [288, 790]], height: 1.3 }, { id: 'farmFence2', kind: 'fence', points: [[326, 734], [400, 768]], height: 1.3 },
    { id: 'churchFence', kind: 'fence', points: [[482, 596], [520, 598], [526, 584]], height: 1.2 },
  ],
  homesteads: [
    { id: 'noseWest', line: [[470, 596], [468, 677], [466, 694], [458, 722]], side: 'left', plot: [32, 38], deep: 44, empty: 0.12, damage: [0, 0.6] }, { id: 'noseEast', line: [[470, 610], [468, 677], [466, 694], [458, 722]], side: 'right', plot: [32, 38], deep: 42, empty: 0.12, damage: [0, 0.6] },
    { id: 'steepEast', line: [[427, 508], [401, 425], [408, 406], [429, 384], [460, 361]], side: 'left', plot: [32, 38], deep: 38, empty: 0.1, damage: [0, 0.7] }, { id: 'steepWest', line: [[427, 508], [401, 425], [408, 406], [429, 384], [466, 356]], side: 'right', plot: [32, 38], deep: 40, empty: 0.1, damage: [0, 0.7] },
    { id: 'longNorth', line: [[486, 534], [528, 515], [550, 496], [573, 451], [588, 438], [622, 420]], side: 'left', plot: [32, 38], deep: 40, empty: 0.12, damage: [0, 0.6] }, { id: 'longSouth', line: [[486, 534], [528, 515], [550, 496], [573, 451], [588, 438], [606, 428]], side: 'right', plot: [32, 38], deep: 32, empty: 0.12, damage: [0, 0.6] },
    { id: 'lowNorth', line: [[638, 412], [725, 367], [762, 343]], side: 'left', plot: [32, 38], deep: 38, empty: 0.12, damage: [0, 0.6] }, { id: 'lowSouth', line: [[636, 413], [725, 367], [738, 358]], side: 'right', plot: [32, 38], deep: 28, empty: 0.15, damage: [0, 0.6] },
    { id: 'valleyNorth', line: [[104, 449], [261, 371], [285, 355], [306, 329]], side: 'left', plot: [32, 38], deep: 42, empty: 0.1, damage: [0, 0.7] }, { id: 'valleySouth', line: [[110, 446], [261, 371], [282, 357]], side: 'right', plot: [32, 38], deep: 20, empty: 0.4, damage: [0, 0.7] },
    { id: 'bottomNorth', line: [[348, 304], [366, 300], [442, 299]], side: 'left', plot: [32, 38], deep: 40, empty: 0.05, damage: [0, 0.8] },
    { id: 'eastNorth', line: [[532, 344], [572, 345], [591, 339], [638, 325], [662, 318], [768, 321]], side: 'left', plot: [32, 38], deep: 32, empty: 0.12, damage: [0, 0.7] }, { id: 'eastSouth', line: [[526, 343], [572, 345], [591, 339], [638, 325], [662, 318], [768, 321]], side: 'right', plot: [32, 38], deep: 22, empty: 0.25, damage: [0, 0.7] },
    { id: 'wellNorth', line: [[522, 346], [572, 372], [592, 384]], side: 'left', plot: [32, 38], deep: 38, empty: 0.1, damage: [0, 0.7] },
    { id: 'neWest', line: [[715, 512], [711, 599], [720, 649], [739, 675], [770, 700]], side: 'left', plot: [33, 39], deep: 36, empty: 0.25, damage: [0, 0.5] }, { id: 'neEast', line: [[715, 508], [711, 599], [720, 649], [739, 675], [772, 702]], side: 'right', plot: [33, 39], deep: 38, empty: 0.2, damage: [0, 0.5] },
    { id: 'neLowEast', line: [[772, 380], [752, 470]], side: 'right', plot: [33, 39], deep: 30, empty: 0.2, damage: [0, 0.5] }, { id: 'neLowWest', line: [[766, 390], [746, 476]], side: 'left', plot: [33, 39], deep: 34, empty: 0.2, damage: [0, 0.5] },
    { id: 'slopeNorth', line: [[640, 446], [704, 494]], side: 'left', plot: [33, 39], deep: 34, empty: 0.2, damage: [0, 0.5] }, { id: 'slopeSouth', line: [[644, 436], [712, 490]], side: 'right', plot: [33, 39], deep: 32, empty: 0.2, damage: [0, 0.5] },
    { id: 'headNorth', line: [[6, 554], [43, 526], [56, 506], [76, 470]], side: 'left', plot: [32, 38], deep: 36, empty: 0.15, damage: [0, 0.5] }, { id: 'headSouth', line: [[2, 554], [36, 528]], side: 'right', plot: [32, 38], deep: 36, damage: [0, 0.5] }, { id: 'headLow', line: [[52, 504], [70, 470]], side: 'right', plot: [32, 38], deep: 36, damage: [0, 0.5] },
    { id: 'farmNorth', line: [[278, 621], [294, 613], [395, 585], [418, 566]], side: 'left', plot: [33, 39], deep: 36, empty: 0.3, damage: [0, 0.5] }, { id: 'farmSouth', line: [[290, 610], [395, 581], [418, 560]], side: 'right', plot: [33, 39], deep: 38, empty: 0.2, damage: [0, 0.5] },
  ],
  villages: [[[-10, -10], [-10, 810], [810, 810], [810, -10]]],
  open: [[[-10, -10], [810, -10], [810, 810], [-10, 810]]],
  divide: { largest: 0, smallest: 100 },
  mix: { meadow: 1, pasture: 1 },
  fields: [
    { at: [100, 60], use: 'cutHay', whole: true }, { at: [360, 160], use: 'pasture', whole: true }, { at: [700, 60], use: 'ploughed', whole: true }, { at: [600, 220], use: 'pasture', whole: true }, { at: [140, 300], use: 'pasture', whole: true }, { at: [240, 480], use: 'meadow', whole: true },
    { at: [380, 680], use: 'cutHay', whole: true }, { at: [560, 700], use: 'cutHay', whole: true }, { at: [340, 780], use: 'pasture', whole: true }, { at: [500, 440], use: 'meadow', whole: true }, { at: [30, 460], use: 'pasture', whole: true }, { at: [760, 600], use: 'pasture', whole: true },
  ],
  woods: [
    { outline: [[40, 804], [44, 773], [5, 741], [19, 716], [3, 691], [39, 643], [64, 643], [108, 604], [120, 610], [112, 560], [96, 500], [118, 480], [134, 516], [160, 552], [178, 530], [197, 552], [197, 581], [218, 605], [240, 580], [250, 596], [240, 660], [205, 664], [193, 691], [192, 730], [167, 763], [134, 804]], spacing: 7.4, kinds: ['oak', 'oak', 'elm', 'birch'], bushes: 2 },
    { outline: [[56, 312], [87, 298], [112, 290], [145, 281], [177, 283], [203, 268], [226, 300], [244, 326], [262, 322], [258, 280], [248, 250], [265, 210], [258, 184], [296, 144], [261, 92], [230, 100], [218, 145], [214, 190], [183, 198], [167, 212], [66, 277]], spacing: 7.4, kinds: ['oak', 'elm', 'birch'], bushes: 2.4 },
    { outline: [[384, 276], [410, 276], [412, 262], [400, 236], [414, 214], [404, 190], [424, 170], [452, 158], [448, 144], [418, 146], [424, 100], [408, 90], [390, 118], [396, 150], [372, 172], [356, 172], [374, 200], [384, 214], [372, 240]], spacing: 7.2, kinds: ['willow', 'birch', 'elm'], bushes: 3 },
    { outline: [[604, 804], [612, 760], [604, 720], [578, 706], [580, 692], [616, 684], [618, 650], [642, 612], [650, 580], [684, 548], [694, 560], [672, 596], [664, 624], [706, 634], [702, 648], [660, 640], [644, 660], [652, 694], [634, 726], [648, 756], [642, 804]], spacing: 7.4, kinds: ['oak', 'birch', 'elm'], bushes: 2.4 },
    { outline: [[244, 704], [264, 706], [298, 736], [288, 752], [246, 732]], spacing: 7, kinds: ['birch', 'birch', 'elm'], bushes: 1.6 },
  ],
  patches: [
    { outline: [[476, 330], [486, 334], [512, 344], [486, 350], [472, 350]], surface: 'mud', soft: 4 }, { outline: [[300, 746], [326, 740], [398, 772], [384, 800], [290, 800]], surface: 'courtyard', soft: 5 }, { outline: [[478, 562], [540, 556], [532, 596], [480, 596]], surface: 'courtyard', soft: 4 },
  ],
  harm: { wrecked: 0.15, hit: 0.12 },
  buildings: [
    // The old wooden church. For years it has been the grain store of the collective farm. The bell tower stands in front of it, without bells.
    { id: 'church', kind: 'barn', at: [507, 575], size: [18, 8], front: 180, walls: 'timber', roof: 'tin', damage: 0.3 }, { id: 'bellTower', kind: 'church', at: [492, 575], size: [6, 6], front: 180, storeys: 3, walls: 'timber', roof: 'tin', damage: 0.2 },
    { id: 'shop', kind: 'shop', at: [440, 324], size: [15, 8.5], front: 170, storeys: 1, walls: 'brick', roof: 'tin', damage: 0.4 },
    { id: 'cowshed1', kind: 'barn', at: [352, 778], size: [44, 9], front: 336, walls: 'brick', roof: 'thatch', damage: 0.5 }, { id: 'cowshed2', kind: 'barn', at: [316, 766], size: [34, 9], front: 78, walls: 'brick', roof: 'thatch', damage: 0.3 },
    { id: 'windmill', kind: 'shed', at: [580, 126], size: [5.4, 5.4], front: 340, storeys: 3, walls: 'timber', roof: 'tin', damage: 0.35 },
    { id: 'sheepShed', kind: 'barn', at: [150, 336], size: [16, 7], front: 20, walls: 'timber', roof: 'thatch', damage: 0.4 },
    { id: 'brookSmithy', kind: 'shed', at: [500, 306], size: [9, 6], front: 330, storeys: 1, walls: 'brick', roof: 'tin', damage: 0.4 },
  ],
  trees: [{ at: [494, 344], kind: 'poplar', crown: 2, height: 17 }, { at: [482, 346], kind: 'poplar', crown: 1.8, height: 15 }, { at: [546, 590], kind: 'oak', crown: 4.4, height: 13 }],
  rows: [
    { line: [[320, 292], [360, 280], [440, 276], [470, 280]], kind: 'willow', every: 13 }, { line: [[500, 296], [600, 306], [720, 304], [796, 298]], kind: 'willow', every: 16 }, { line: [[120, 420], [180, 376], [240, 338]], kind: 'willow', every: 17 },
    { line: [[322, 466], [344, 492], [372, 490]], kind: 'bush', every: 6 }, { line: [[454, 704], [430, 748], [404, 780]], kind: 'poplar', every: 15 }, { line: [[506, 240], [540, 200], [596, 152]], kind: 'willow', every: 11 },
  ],
  props: [
    ['well', 489, 341], ['signpost', 476, 336, 240], ['signpost', 778, 330, 90], ['cart', 503, 351, 70], ['cart', 456, 312, 90], ['woodpile', 446, 334, 80], ['crate', 482, 352, 10], ['barrel', 484, 353.6], ['well', 510, 588], ['well', 334, 750],
    ['haystack', 60, 100], ['haystack', 63.6, 102], ['haystack', 130, 60], ['haystack', 133.6, 58], ['haystack', 160, 120], ['haystack', 240, 40], ['haystack', 40, 180], ['haystack', 43.6, 182], ['haystack', 350, 60], ['haystack', 353.6, 58], ['haystack', 330, 200], ['haystack', 480, 120], ['haystack', 483.6, 118], ['haystack', 560, 60],
    ['haystack', 640, 80], ['haystack', 720, 160], ['haystack', 723.6, 158], ['haystack', 620, 220], ['haystack', 740, 262], ['haystack', 120, 330], ['haystack', 40, 340], ['haystack', 290, 250], ['haystack', 293.6, 252], ['haystack', 330, 420], ['haystack', 333.6, 418], ['haystack', 200, 460], ['haystack', 240, 520],
    ['haystack', 243.6, 522], ['haystack', 330, 540], ['haystack', 500, 420], ['haystack', 503.6, 422], ['haystack', 480, 470], ['haystack', 370, 640], ['haystack', 373.6, 642], ['haystack', 377.2, 644], ['haystack', 340, 680], ['haystack', 400, 700], ['haystack', 403.6, 702], ['haystack', 540, 640], ['haystack', 543.6, 642],
    ['haystack', 560, 740], ['haystack', 563.6, 738], ['haystack', 530, 780], ['haystack', 590, 600], ['haystack', 700, 780], ['haystack', 706, 722], ['haystack', 760, 760], ['haystack', 770, 560], ['haystack', 773.6, 562], ['haystack', 20, 460], ['haystack', 560, 390], ['haystack', 620, 500],
    ['crate', 706, 446, 40], ['barrel', 684, 246], ['cart', 640, 332, 80], ['deadHorse', 604, 344, 30], ['cart', 610, 330, 100], ['deadHorse', 300, 340, 200],
  ],
  before: {
    wrecks: [{ vehicle: 't34', at: { x: 744, y: 312 }, heading: 1.4, burnt: true }, { vehicle: 'sdkfz251', at: { x: 664, y: 330 }, heading: 4.6, burnt: true }],
    tracks: [[{ x: 800, y: 312 }, { x: 700, y: 308 }, { x: 600, y: 330 }, { x: 520, y: 330 }]],
  },
  shelled: [{ at: [490, 330], radius: 90, craters: 40 }, { at: [480, 560], radius: 70, craters: 24 }, { at: [700, 330], radius: 80, craters: 24 }, { at: [270, 370], radius: 70, craters: 14 }],
  places: [
    { id: 'well', name: 'The well', at: [488, 340], radius: 34, value: 3 },
    { id: 'nose', name: 'The church on the nose', at: [488, 566], radius: 30, value: 2 },
    { id: 'eastEnd', name: 'The road to Shanderovka', at: [776, 326], radius: 28, value: 2 },
    { id: 'valley', name: 'The street in the valley', at: [262, 372], radius: 28, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'The plateau', outline: [[284, 804], [292, 740], [420, 730], [580, 726], [596, 760], [598, 804]] },
    { role: 'attacker', use: 'start', name: 'The valley in the west', outline: [[0, 620], [0, 420], [40, 410], [66, 440], [60, 500], [40, 560], [34, 630]] },
    { role: 'defender', name: 'Khilki', home: [799, 309], outline: [[226, 440], [250, 330], [340, 250], [440, 190], [560, 190], [700, 230], [800, 260], [800, 500], [640, 520], [560, 540], [420, 540], [380, 470], [300, 420]] },
    { role: 'defender', use: 'start', name: 'The church', outline: [[436, 548], [436, 610], [540, 612], [560, 548]] },
  ],
  views: [
    { name: 'far', at: [400, 400], width: 1240 }, { name: 'normal', at: [470, 380], width: 230 }, { name: 'close', at: [482, 336], width: 85 },
    { name: 'nose', at: [480, 560], width: 180 }, { name: 'valley', at: [250, 370], width: 230 }, { name: 'rim', at: [450, 130], width: 260 }, { name: 'east', at: [730, 350], width: 230 }, { name: 'farm', at: [360, 740], width: 200 },
  ],
  approaches: [
    { name: 'Down the nose', path: [[430, 762], [458, 722], [466, 694], [471, 567], [474, 548], [440, 526], [429, 513], [401, 425], [408, 406], [429, 384], [468, 355], [480, 346]],
      drawback: 'The straight way, houses all along. But at the church the street tips over the edge, and a tank that comes over it shows its belly to everybody below', vehicles: true },
    { name: 'Along the valley', path: [[12, 546], [43, 524], [54, 505], [79, 464], [92, 455], [261, 371], [285, 355], [308, 326], [331, 312], [362, 300], [442, 299], [472, 311], [484, 330]],
      drawback: 'Level and firm, and only half of the village sees it. But it is one street wide, with the brook on one side, and the first burning tank closes it', vehicles: true },
    { name: 'Over the southern rim', path: [[30, 430], [38, 404], [44, 340], [50, 280], [70, 212], [96, 191], [208, 107], [292, 45], [345, 18], [415, 19], [462, 54], [521, 71], [601, 119], [613, 129], [572, 158], [538, 186], [509, 219], [487, 257], [477, 284], [474, 312], [486, 332]],
      drawback: 'From up there one looks into every yard. But it is a kilometre, the light goes, and at the bottom there is one small bridge', vehicles: true },
    { name: 'Down the wooded gully', path: [[30, 430], [38, 404], [44, 340], [50, 280], [70, 212], [96, 191], [208, 107], [236, 112], [234, 140], [243, 160], [228, 176], [222, 194], [233, 214], [236, 232], [226, 250], [236, 268], [246, 284], [242, 306], [252, 330], [268, 356]],
      drawback: 'Nobody sees you before you stand in the first gardens. No tank comes along, and the gully comes out at the wrong end of the village', vehicles: false },
    { name: 'Behind the nose', path: [[560, 770], [566, 700], [584, 640], [604, 600], [622, 560], [640, 520], [664, 490], [700, 494], [715, 500], [748, 483], [768, 395], [775, 350]],
      drawback: 'Over open pasture into the back of the village, and it cuts the only road by which help can come. But then you sit at the bottom of the bowl yourself, and the others are far away', vehicles: true },
    { name: 'Down the gully in the north-east', path: [[592, 780], [630, 776], [634, 756], [622, 738], [620, 716], [636, 700], [638, 676], [630, 654], [646, 632], [656, 616], [654, 596], [672, 574], [690, 560], [702, 528], [715, 500], [748, 483], [768, 395], [775, 350]],
      drawback: 'The same way for men alone, and unseen down to the first house. No tank fits in, and nobody can help you there', vehicles: false },
  ],
  longViews: [
    { name: 'The plateau', from: [540, 700], radius: 240 }, { name: 'The southern slope', from: [460, 120], radius: 330 }, { name: 'The rim in the south-west', from: [120, 120], radius: 260 }, { name: 'The slope of the nose', from: [320, 460], radius: 240 }, { name: 'The eastern slope of the nose', from: [600, 620], radius: 220 },
    { name: 'The valley in the east', from: [700, 260], radius: 230 }, { name: 'The head of the valley', from: [30, 460], radius: 200 }, { name: 'The south-east', from: [720, 100], radius: 260 },
  ],
  bare: [
    { name: 'The southern slopes', outline: [[-4, -4], [804, -4], [804, 290], [560, 290], [470, 280], [340, 280], [60, 430], [-4, 430]] }, { name: 'The plateau', outline: [[284, 804], [250, 620], [420, 590], [600, 560], [600, 804]] }, { name: 'The slope of the nose', outline: [[190, 420], [390, 330], [390, 560], [240, 600]] },
  ],
};

export const build = (): BattleMap => compose(plan);
