import { compose } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * Saint-Fromond, 7 July 1944. The river divides your company: see NOTES.md for sources, what is real and what is invented.
 * North is up. The Americans come from the east. Their first boats have already landed on the west bank, north of the village.
 */
export const plan: MapPlan = {
  id: 'fromond', name: 'Saint-Fromond bridge', width: 680, height: 560, seed: 707, season: 'summer',
  ground: {
    step: 40, rough: 0.18,
    heights: [
      [17.7, 16.5, 14.3, 12.2, 10.4, 8.4, 6.8, 5.1, 3.2, 1.8, 1.9, 3.5, 4.3, 3.4, 2.8, 2.6, 2.7, 3.1],
      [18.4, 16.9, 15.4, 13.7, 11.5, 9.1, 7.3, 5.7, 4.4, 3.5, 2.9, 3.5, 4.3, 4.1, 3.8, 3.6, 3.4, 3.7],
      [18.4, 16.5, 15.1, 13.7, 12.0, 10.1, 8.1, 5.9, 4.5, 4.1, 3.8, 3.9, 4.1, 4.2, 4.3, 4.0, 3.4, 3.3],
      [17.3, 16.2, 14.9, 13.5, 11.9, 10.4, 8.5, 6.0, 4.1, 3.8, 4.1, 4.4, 4.2, 4.2, 4.3, 3.7, 2.6, 2.4],
      [15.1, 15.0, 14.2, 13.1, 11.5, 10.1, 8.3, 6.0, 4.1, 3.4, 3.6, 3.9, 3.7, 3.9, 4.2, 3.5, 2.4, 2.1],
      [12.8, 13.0, 12.8, 12.1, 10.7, 9.2, 7.6, 5.8, 4.3, 3.3, 2.9, 2.8, 2.9, 3.9, 4.9, 4.4, 3.4, 2.9],
      [10.8, 11.2, 11.0, 10.5, 9.2, 8.0, 6.9, 5.4, 4.3, 3.3, 2.3, 1.9, 2.2, 3.6, 4.9, 4.4, 3.5, 3.4],
      [8.7, 9.2, 9.2, 8.4, 7.1, 6.5, 5.7, 4.6, 4.0, 3.2, 2.0, 1.9, 1.7, 2.4, 3.8, 3.9, 3.0, 3.1],
      [7.0, 7.6, 8.1, 7.3, 5.9, 5.1, 4.1, 3.3, 3.3, 2.9, 1.8, 1.9, 1.7, 1.8, 3.1, 3.9, 3.1, 2.6],
      [5.3, 5.6, 6.3, 6.5, 5.4, 4.1, 2.8, 2.2, 2.4, 2.2, 1.8, 1.9, 1.8, 1.8, 2.8, 3.8, 3.0, 2.2],
      [4.5, 4.1, 4.7, 5.0, 4.2, 3.3, 2.3, 1.8, 1.9, 1.8, 1.8, 2.2, 2.2, 1.8, 2.2, 2.8, 2.0, 1.9],
      [4.6, 4.2, 3.9, 3.3, 3.0, 2.9, 2.2, 1.8, 1.9, 1.7, 1.8, 2.1, 2.1, 1.8, 1.9, 1.8, 1.8, 1.9],
      [4.3, 4.2, 3.4, 2.7, 2.6, 2.5, 2.1, 1.9, 1.9, 1.7, 1.8, 1.9, 1.7, 1.8, 1.9, 1.8, 1.8, 2.1],
      [3.5, 3.7, 3.2, 3.0, 2.6, 1.9, 1.7, 2.0, 1.9, 1.7, 1.8, 1.9, 1.7, 1.8, 1.9, 1.8, 1.8, 1.9],
      [3.2, 3.7, 3.2, 2.8, 2.2, 1.9, 1.7, 2.3, 1.9, 1.7, 1.8, 1.9, 1.7, 1.8, 1.9, 1.8, 1.8, 2.3],
    ],
  },
  rivers: [
    { id: 'vire', points: [[456, -12], [453, 4], [470, 26], [492, 49], [502, 70], [499, 92], [478, 110], [449, 121], [409, 128], [368, 132], [346, 143], [336, 160], [335, 198], [338, 228], [343, 266], [340, 295], [318, 340], [297, 369], [286, 401], [283, 432], [272, 465], [244, 494], [193, 509], [150, 520], [115, 544], [83, 575], [41, 622], [14, 662]],
      width: 17.5, level: 0, bank: 5, trees: 5 },
  ],
  bridges: [
    { id: 'stoneBridge', from: [364, 161], to: [308, 160], width: 7, kind: 'stone', rise: 1.3 },
    { id: 'footbridge', from: [302, 424], to: [266, 417], width: 2.4, kind: 'footbridge' },
    // A river barge that sank across the bend. Men can climb over it one by one.
    { id: 'bargeWreck', from: [418, 144], to: [411, 111], width: 3, kind: 'wreck' },
  ],
  roads: [
    { id: 'airelRoad', points: [[281, 163], [296, 161], [336, 160.5], [371, 161], [397, 159], [450, 138], [535, 92], [626, 43], [684, 12]], surface: 'pavedRoad', width: 5, traffic: 0.6 },
    { id: 'mainStreet', points: [[281, 163], [265, 158], [205, 151], [185, 146], [156, 130], [133, 110], [104, 86], [73, 69], [33, 57], [-3, 49]], surface: 'pavedRoad', width: 5, traffic: 0.6, hedges: 'both' },
    { id: 'tileRoad', points: [[281, 163], [249, 183], [145, 216], [81, 238], [11, 266], [-3, 272]], surface: 'dirtRoad', width: 4.4, traffic: 0.6, hedges: 'both' },
    { id: 'churchRoad', points: [[281, 163], [279, 146], [276, 131], [272, 83], [267, 51], [257, 17], [246, -3]], surface: 'dirtRoad', width: 4.2, traffic: 0.4, hedges: 'both' },
    { id: 'quayStreet', points: [[281, 163], [286, 187], [292, 240], [296, 255]], surface: 'dirtRoad', width: 4.4, traffic: 0.5 },
    { id: 'towpath', points: [[296, 255], [318, 264], [322, 290], [303, 330], [280, 360], [269, 382], [264, 410], [262, 438], [250, 466], [230, 480], [174, 494], [128, 508], [96, 536], [62, 572]], surface: 'track', width: 2.2, traffic: 0.2, vehicles: false },
    { id: 'backLane', points: [[145, 216], [180, 234], [227, 250], [260, 247], [292, 240]], surface: 'track', width: 3.4, traffic: 0.4, hedges: 'left' },
    { id: 'dykeTrack', points: [[397, 159], [401, 188], [428, 201], [463, 223], [483, 250], [506, 270], [520, 301], [527, 346], [518, 378], [498, 403], [486, 430], [464, 492], [455, 535], [452, 562]], surface: 'track', width: 3.4, traffic: 0.8, hedges: 'both', hedge: { height: 3.8, trees: 9 } },
    { id: 'fieldTrack', points: [[527, 346], [580, 352], [630, 344], [682, 350]], surface: 'track', width: 3.4, traffic: 0.8, hedges: 'left' },
    { id: 'tileYardLane', points: [[70, 243], [72, 256], [84, 262]], surface: 'track', width: 3.4, traffic: 0.4 },
  ],
  lines: [
    // West bank: the first hedge behind the landing, then two more in depth.
    { id: 'firstHedge', points: [[298, 270], [284, 318], [255, 366], [244, 412], [237, 452], [214, 478]], height: 4.4 },
    { id: 'secondHedge', points: [[222, 252], [204, 318], [182, 388], [168, 466], [160, 494]], height: 3.6 },
    { id: 'thirdHedge', points: [[140, 222], [130, 300], [106, 380], [95, 460], [84, 540]], height: 3.6 },
    { id: 'gardenHedge', points: [[252, 288], [230, 283], [214, 282]], height: 2.2 },
    // South of the village: gardens, then the low meadow to the river.
    { id: 'southHedge', points: [[276, 88], [300, 84], [330, 92], [345, 112]], kind: 'hedge', height: 1.8 },
    { id: 'southHedge2', points: [[270, 52], [312, 44], [352, 20], [366, 0]], height: 3 },
    // Behind the houses of the eastern bank.
    { id: 'eastGardens', points: [[402, 196], [436, 186], [470, 172], [508, 150], [540, 104]], height: 3.2 },
    { id: 'eastHedge', points: [[508, 150], [560, 200], [600, 262], [604, 306], [618, 346]], height: 3.8 },
    { id: 'eastHedge2', points: [[486, 430], [560, 442], [620, 436], [680, 448]], height: 3 },
    // Drains across the flood meadow: the only cover between the last hedge and the river.
    { id: 'drain1', kind: 'ditch', points: [[496, 268], [452, 274], [404, 290], [352, 296]], width: 1.8, height: 0.9 },
    { id: 'drain2', kind: 'ditch', points: [[504, 392], [450, 398], [392, 392], [346, 404], [300, 398]], width: 1.8, height: 0.9 },
    { id: 'drain3', kind: 'ditch', points: [[462, 488], [410, 500], [350, 492], [290, 488]], width: 1.8, height: 0.9 },
    { id: 'drain4', kind: 'ditch', points: [[424, 300], [418, 350], [428, 394]], width: 1.4, height: 0.7 },
    { id: 'drain5', kind: 'ditch', points: [[384, 398], [376, 446], [384, 494]], width: 1.4, height: 0.7 },
    { id: 'southDrain', kind: 'ditch', points: [[414, 106], [380, 92], [346, 62], [308, 56]], width: 1.6, height: 0.8 },
    // The tannery and the tile works.
    { id: 'tanneryWall', kind: 'stoneWall', straight: true, points: [[300, 244], [301, 232], [319, 231]], height: 1.6 },
    { id: 'tileWall', kind: 'stoneWall', straight: true, points: [[44, 250], [40, 286], [104, 296]], height: 1.5 },
    { id: 'wireLanding', kind: 'wire', straight: true, points: [[242, 376], [234, 412], [228, 446]] },
  ],
  streets: [
    { id: 'quayWest', line: [[281, 180], [282.5, 190], [287, 236]], side: 'left', front: [7, 11], deep: [7, 8], between: [0, 1.5], empty: 0.12, damage: [0.3, 0.9], plot: 26 },
    { id: 'mainNorth', line: [[262, 161.5], [205, 155], [183, 150], [153, 134], [136, 118]], side: 'right', front: [7, 11], deep: [6.5, 8], between: [0, 2], empty: 0.15, damage: [0.2, 0.9], plot: 24 },
    { id: 'mainSouth', line: [[272, 154.5], [206, 147], [187, 142], [160, 127]], side: 'left', front: [7, 12], deep: [6.5, 8], between: [0, 2.5], empty: 0.15, damage: [0.3, 0.95], plot: 26 },
    { id: 'churchEast', line: [[283, 148], [281, 131], [278, 96]], side: 'left', front: [8, 12], deep: [6.5, 7.5], between: [2, 7], empty: 0.2, damage: [0.2, 0.7], plot: 24 },
    { id: 'pontNorth', line: [[404, 161.5], [452, 142.5], [492, 120]], side: 'left', front: [7, 11], deep: [6.5, 8], between: [0, 4], empty: 0.15, damage: [0.1, 0.7], plot: 24 },
    { id: 'pontSouth', line: [[372, 156], [396, 154.5]], side: 'right', front: [7, 9], deep: [6, 7], between: [0, 1], damage: [0.3, 0.8] },
  ],
  villages: [[[300, 270], [214, 262], [120, 226], [118, 90], [270, 80], [360, 84], [360, 190], [300, 200]], [[355, 140], [520, 80], [540, 120], [400, 190], [355, 180]]],
  divide: { largest: 5600, smallest: 1900 },
  mix: { pasture: 5, meadow: 3, orchard: 2.4, oldOrchard: 1.2, wheat: 0.7, cutHay: 1.2, crops: 0.6 },
  // The flood meadows on both sides of the river have no hedges, only drains.
  open: [[[348, 170], [396, 170], [470, 240], [512, 300], [520, 346], [490, 420], [456, 500], [452, 560], [180, 560], [250, 505], [292, 440], [300, 385], [345, 300]], [[290, 60], [345, 100], [410, 112], [470, 104], [494, 72], [470, 36], [446, 0], [372, 0], [330, 40]]],
  fields: [
    { at: [420, 240], use: 'meadow' }, { at: [380, 350], use: 'cutHay' }, { at: [470, 340], use: 'pasture' }, { at: [340, 440], use: 'meadow' }, { at: [430, 440], use: 'cutHay' }, { at: [380, 530], use: 'pasture' },
    { at: [380, 60], use: 'pasture' }, { at: [236, 330], use: 'orchard' }, { at: [268, 345], use: 'meadow', whole: true },
  ],
  patches: [
    { outline: [[272, 152], [292, 154], [294, 172], [280, 176], [270, 168]], surface: 'pavedRoad', soft: 0.5 },
    { outline: [[300, 178], [324, 176], [326, 226], [302, 228]], surface: 'courtyard', soft: 2 },
    { outline: [[302, 234], [324, 233], [328, 258], [304, 256]], surface: 'courtyard', soft: 1.5 },
    { outline: [[46, 252], [104, 254], [102, 292], [44, 284]], surface: 'courtyard', soft: 3 },
    // Clay pit of the tile works, full of water.
    { outline: [[118, 262], [128, 270], [126, 292], [116, 296], [108, 284], [110, 268]], surface: 'shallowWater', soft: 2 },
    // Wet hollows in the flood meadow.
    { outline: [[370, 330], [396, 322], [404, 350], [380, 366]], surface: 'marsh', soft: 6 },
    { outline: [[330, 448], [356, 436], [368, 466], [340, 476]], surface: 'marsh', soft: 6 },
    { outline: [[390, 34], [430, 20], [440, 60], [400, 76]], surface: 'marsh', soft: 6 },
    // Where the boats came ashore.
    { outline: [[270, 392], [274, 392], [272, 446], [264, 446]], surface: 'mud', soft: 2 },
    { outline: [[297, 384], [306, 384], [302, 440], [296, 440]], surface: 'mud', soft: 2 },
  ],
  harm: { wrecked: 0.25, hit: 0.16 },
  buildings: [
    // The house that looks along the bridge.
    { id: 'bridgeHouse', kind: 'house', at: [299, 149], size: [11, 8], front: 0, storeys: 3, damage: 0.35 },
    { id: 'quayStore', kind: 'factory', at: [306, 190], size: [16, 9], front: 270, storeys: 2, damage: 0.5 },
    { id: 'quayStore2', kind: 'barn', at: [308, 213], size: [15, 8], front: 270, damage: 0.4 },
    { id: 'tanneryHouse', kind: 'factory', at: [313, 246], size: [17, 9], front: 195, storeys: 2, damage: 0.4 },
    { id: 'tileKiln', kind: 'factory', at: [62, 274], size: [26, 12], front: 170, storeys: 2, damage: 0.25 },
    { id: 'tileShed1', kind: 'barn', at: [94, 283], size: [22, 7], front: 172, damage: 0.3, walls: 'timber' },
    { id: 'tileShed2', kind: 'barn', at: [104, 254], size: [10, 5], front: 90, damage: 0.2 },
    { id: 'fieldFarm', kind: 'farmhouse', at: [168, 268], size: [16, 7], front: 170, damage: 0.35 },
    { id: 'fieldBarn', kind: 'barn', at: [186, 262], size: [13, 7], front: 262, damage: 0.5 },
    { id: 'eastFarm', kind: 'farmhouse', at: [590, 380], size: [17, 7], front: 180, damage: 0.1 },
    { id: 'eastBarn', kind: 'barn', at: [614, 374], size: [18, 8], front: 268 },
    { id: 'eastShed', kind: 'shed', at: [570, 372], size: [8, 5], front: 92 },
    { id: 'pontInn', kind: 'shop', at: [383, 170], size: [13, 8], front: 180, storeys: 3, damage: 0.4 },
    { id: 'hayBarn', kind: 'barn', at: [446, 232], size: [12, 7], front: 320, damage: 0.3, walls: 'timber' },
  ],
  gaps: [
    { at: [259, 358], kind: 'hole' }, { at: [244, 410], kind: 'hole' }, { at: [239, 440], kind: 'hole' }, { at: [277, 330] }, { at: [196, 344] }, { at: [175, 424] },
    { at: [514, 290] }, { at: [522, 360] }, { at: [480, 446] }, { at: [512, 392] }, { at: [554, 350] }, { at: [462, 500] }, { at: [474, 236], kind: 'hole' }, { at: [448, 211] }, { at: [452, 180], kind: 'hole' }, { at: [500, 400], kind: 'hole' },
  ],
  dugIn: [
    { at: [236, 418], long: 14 }, { at: [256, 346], long: 14 }, { at: [180, 360], long: 14 }, { at: [292, 80], long: 12 }, { at: [118, 330], long: 12 },
  ],
  paths: [[[418, 160], [416, 146]], [[409, 108], [380, 96], [340, 96]], [[446, 238], [420, 262], [380, 300], [340, 380], [308, 422]]],
  rows: [
    { line: [[568, 80], [676, 22]], kind: 'poplar', every: 9 },
    { line: [[100, 74], [40, 50]], kind: 'elm', every: 11 },
  ],
  trees: [
    { at: [288, 138], kind: 'elm', crown: 4.4, height: 14 }, { at: [398, 330], kind: 'willow' }, { at: [352, 466], kind: 'willow' }, { at: [430, 420], kind: 'oak', crown: 5, height: 12 }, { at: [452, 330], kind: 'willow' },
  ],
  props: [
    ['barge', 414.5, 127.5, 11], ['footbridge', 284, 420.5, 78], ['boat', 268, 398, 80], ['boat', 268, 405, 95], ['boat', 266, 428, 70], ['boat', 264, 436, 110], ['boat', 300, 392, 80], ['boat', 299, 436, 100], ['boat', 298, 444, 60],
    ['haystack', 14, 540], ['haystack', 640, 536], ['haystack', 652, 530], ['haystack', 400, 312], ['haystack', 452, 306], ['haystack', 474, 350], ['haystack', 420, 372], ['haystack', 452, 432], ['haystack', 404, 452], ['haystack', 358, 370],
    ['hayWagon', 462, 330, 40], ['deadCow', 380, 420, 20], ['deadCow', 372, 428, 140], ['deadCow', 330, 72, 60],
    ['barrel', 308, 236], ['barrel', 309.4, 236.6], ['barrel', 322, 240], ['logPile', 306, 226, 90], ['cart', 312, 202, 200], ['planks', 318, 182, 0],
    ['woodpile', 78, 284, 0], ['cart', 92, 269, 120], ['rubblePile', 272, 176], ['rubblePile', 288, 155], ['pump', 274, 156], ['signpost', 289, 169, 45],
    ['well', 178, 256], ['dungHeap', 176, 262], ['calvary', 141, 222, 200], ['washingLine', 598, 390, 90], ['trough', 602, 376, 0], ['well', 584, 390], ['crate', 574, 382, 10], ['crate', 576, 383, 50], ['grave', 552, 340, 0], ['grave', 554.4, 340, 0],
  ],
  shelled: [
    { at: [235, 400], radius: 80, craters: 55 }, { at: [270, 200], radius: 75, craters: 45 }, { at: [190, 330], radius: 95, craters: 40 }, { at: [330, 170], radius: 55, craters: 22 }, { at: [330, 420], radius: 90, craters: 20 },
    { at: [80, 270], radius: 70, craters: 18 }, { at: [220, 130], radius: 60, craters: 18 },
  ],
  places: [
    { id: 'bridge', name: 'The stone bridge', at: [326, 160], radius: 24, value: 2 },
    { id: 'square', name: 'The crossroads', at: [274, 164], radius: 24, value: 3 },
    { id: 'tannery', name: 'The tannery', at: [310, 240], radius: 24, value: 2 },
    { id: 'tileworks', name: 'The tile works', at: [74, 266], radius: 32, value: 2 },
    { id: 'landing', name: 'The landing', at: [252, 420], radius: 24, value: 1 },
    { id: 'pont', name: 'Village du Pont', at: [418, 154], radius: 28, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'The landing', outline: [[256, 384], [274, 382], [275, 406], [271, 440], [246, 488], [150, 512], [104, 540], [92, 500], [166, 478], [172, 430], [238, 412]] },
    { role: 'attacker', name: 'East bank', use: 'start', outline: [[488, 254], [510, 300], [518, 346], [512, 384], [492, 416], [472, 480], [458, 530], [454, 560], [680, 560], [680, 16], [604, 58], [566, 110], [544, 180]] },
    { role: 'defender', name: 'West bank', outline: [[0, 0], [440, 0], [444, 14], [480, 56], [486, 88], [440, 108], [366, 120], [326, 140], [321, 240], [306, 282], [262, 302], [200, 322], [176, 356], [118, 386], [92, 420], [0, 430]] },
  ],
  views: [
    { name: 'far', at: [340, 280], width: 900 }, { name: 'normal', at: [330, 210], width: 220 }, { name: 'close', at: [318, 166], width: 80 },
    { name: 'landing', at: [270, 415], width: 150 }, { name: 'tileworks', at: [80, 265], width: 130 }, { name: 'pont', at: [430, 150], width: 140 }, { name: 'main', at: [215, 155], width: 130 },
  ],
  approaches: [
    { name: 'From the landing along the river', path: [[258, 420], [262, 380], [286, 345], [306, 300], [306, 262], [292, 236], [285, 180]],
      drawback: 'Shortest way to the bridge from behind, but the tannery fires along it and the river is at your back' },
    { name: 'From the landing through the fields', path: [[245, 420], [205, 400], [195, 345], [190, 290], [200, 245], [205, 200], [260, 168]],
      drawback: 'Hedges hide you, but it is slow, and the reserve at the tile works sees it and strikes at your side' },
    { name: 'Straight over the bridge', path: [[430, 150], [396, 159], [364, 161], [308, 160], [284, 163]],
      drawback: 'The only way for tanks, but fifty metres without any cover into the house at the end', vehicles: true },
    { name: 'Over the sunk barge', path: [[430, 153], [418, 147], [418, 144], [411, 111], [408, 106], [370, 90], [320, 62], [300, 100], [284, 130]],
      drawback: 'Takes the bridge guards from the side, but one man at a time, and then a wet meadow in view of the gardens' },
  ],
  longViews: [
    { name: 'The farm over the fields in the west', from: [168, 268], radius: 30, eye: 4.5 },
    { name: 'The tannery along the towpath and over the flood meadow', from: [312, 262], radius: 26, eye: 4.5 },
    { name: 'The bridge house along the road to Airel', from: [299, 156], radius: 24, eye: 4.5 },
    { name: 'The flood meadow is open on purpose', from: [390, 390], radius: 185 },
    { name: 'Across the river from the northern fields', from: [290, 530], radius: 100 },
    { name: 'The meadow in the southern bend', from: [400, 60], radius: 90 },
    { name: 'The orchard slope south of the main street, over the valley', from: [120, 105], radius: 62 },
    { name: 'The gardens above the southern meadow', from: [250, 92], radius: 62 },
    { name: 'The road to Airel, straight and open', from: [560, 78], radius: 50 },
    { name: 'The river itself', from: [330, 240], radius: 60 },
  ],
};

export const build = (): BattleMap => compose(plan);
