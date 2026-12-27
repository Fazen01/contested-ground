import { compose } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * Saint-Jean-de-Daye, 8 and 9 July 1944. The bait: see NOTES.md for sources, what is real and what is invented.
 * North is up. The Americans come from the north, through the village, onto the open plain in the south. Here tanks see far.
 */
export const plan: MapPlan = {
  id: 'daye', name: 'Saint-Jean-de-Daye', width: 720, height: 680, seed: 807, season: 'summer',
  ground: {
    step: 40, base: 15, rough: 0.25,
    heights: [
      [42.9, 43.1, 43.1, 42.7, 42.3, 42.3, 42.8, 43.4, 43.9, 44.5, 45.2, 45.6, 45.2, 44.4, 43.9, 44.1, 44.5, 44.4, 44.2],
      [42.6, 43.1, 43.0, 42.7, 42.5, 42.5, 43.0, 43.4, 43.5, 43.6, 44.0, 44.4, 44.2, 43.7, 43.2, 43.3, 43.8, 44.3, 44.4],
      [42.0, 42.6, 42.8, 42.8, 42.9, 43.1, 43.2, 43.2, 43.0, 42.7, 42.9, 43.2, 43.2, 42.7, 42.2, 42.1, 42.7, 43.5, 43.6],
      [41.6, 42.2, 42.6, 43.0, 43.4, 43.7, 43.6, 43.2, 42.7, 42.2, 42.0, 42.0, 42.0, 41.5, 41.2, 41.2, 41.9, 42.6, 42.5],
      [41.9, 42.2, 42.7, 43.2, 43.7, 44.1, 44.1, 43.5, 42.9, 42.3, 41.8, 41.4, 41.0, 40.4, 40.1, 40.4, 41.2, 41.6, 41.4],
      [42.5, 42.7, 43.1, 43.6, 43.9, 44.3, 44.4, 43.9, 43.3, 42.9, 42.2, 41.2, 40.3, 39.4, 38.8, 39.0, 39.7, 40.1, 40.2],
      [43.0, 43.3, 43.7, 44.1, 44.4, 44.6, 44.6, 44.2, 43.8, 43.4, 42.6, 41.3, 39.8, 38.5, 37.5, 37.2, 37.4, 37.8, 38.4],
      [43.0, 43.6, 44.1, 44.6, 44.9, 44.9, 44.6, 44.3, 44.0, 43.6, 43.0, 41.9, 40.1, 38.4, 37.0, 35.8, 35.2, 35.5, 36.3],
      [42.3, 43.0, 43.8, 44.6, 45.1, 44.9, 44.4, 44.2, 44.2, 44.0, 43.5, 42.7, 41.1, 39.3, 37.6, 35.7, 34.1, 33.8, 34.2],
      [41.6, 42.2, 43.2, 44.2, 44.7, 44.6, 44.2, 44.3, 44.6, 44.5, 44.1, 43.2, 41.9, 40.5, 39.0, 37.0, 34.8, 33.2, 32.1],
      [41.4, 41.9, 42.7, 43.7, 44.3, 44.4, 44.3, 44.5, 44.8, 44.7, 44.2, 43.2, 41.9, 40.9, 40.0, 38.7, 36.7, 33.6, 30.4],
      [41.4, 42.1, 42.7, 43.4, 44.0, 44.2, 44.3, 44.4, 44.5, 44.4, 43.9, 43.0, 41.6, 40.3, 39.6, 39.3, 38.3, 34.8, 29.8],
      [41.3, 42.2, 42.7, 43.1, 43.6, 43.9, 44.1, 44.1, 43.9, 43.6, 43.4, 42.8, 41.3, 39.3, 38.2, 38.3, 38.0, 35.1, 30.0],
      [41.2, 42.0, 42.5, 42.7, 43.1, 43.7, 44.0, 43.8, 43.3, 43.0, 43.0, 42.7, 41.2, 38.8, 36.8, 35.9, 35.3, 33.2, 29.4],
      [41.4, 41.7, 41.9, 42.2, 42.7, 43.3, 43.7, 43.5, 42.9, 42.6, 42.6, 42.4, 41.2, 38.7, 35.7, 33.2, 31.5, 29.7, 27.6],
      [41.7, 41.7, 41.7, 41.9, 42.3, 42.8, 43.3, 43.1, 42.6, 42.3, 42.3, 41.9, 40.7, 38.1, 34.5, 31.2, 28.6, 26.6, 25.2],
      [42.0, 42.0, 41.8, 41.6, 41.8, 42.3, 42.8, 42.8, 42.5, 42.4, 42.3, 41.6, 39.8, 36.9, 33.4, 30.1, 27.2, 24.9, 23.5],
      [42.2, 42.2, 41.9, 41.4, 41.3, 41.7, 42.1, 42.2, 42.4, 42.5, 42.4, 41.6, 39.3, 36.0, 32.7, 29.7, 26.9, 24.5, 22.7],
    ],
  },
  roads: [
    { id: 'northRoad', points: [[279, 683], [296, 649], [330, 572], [343, 545], [373, 480], [382, 461], [391, 430]], surface: 'pavedRoad', width: 5.4, traffic: 0.8, hedges: 'both', hedge: { height: 2.6 } },
    { id: 'southRoad', points: [[391, 430], [393, 405], [394, 336], [396, 258], [399, 138], [402, -3]], surface: 'pavedRoad', width: 5.4, traffic: 0.8 },
    { id: 'eastRoad', points: [[391, 430], [412, 431], [440, 437], [539, 492], [572, 514], [626, 568], [681, 614], [723, 650]], surface: 'dirtRoad', width: 4.4, traffic: 0.6, hedges: 'both', hedge: { height: 2.8 } },
    { id: 'westStreet', points: [[382, 461], [366, 451], [341, 440], [309, 435], [285, 436], [256, 442], [217, 450], [177, 448], [107, 446], [94, 432], [57, 385], [18, 334], [-3, 306]], surface: 'dirtRoad', width: 4.6, traffic: 0.6, hedges: 'both', hedge: { height: 2.8 } },
    { id: 'graignesRoad', points: [[217, 450], [201, 462], [170, 485], [150, 500], [92, 545], [59, 565], [25, 580], [-3, 588]], surface: 'dirtRoad', width: 4.2, traffic: 0.4, hedges: 'both' },
    { id: 'newStreet', points: [[256, 442], [252, 454], [224, 513], [220, 521], [279, 548], [330, 572]], surface: 'dirtRoad', width: 4, traffic: 0.4 },
    // The farm road and its fork, where the trap was.
    { id: 'forkRoad', points: [[399, 138], [360, 146], [306, 160], [262, 164]], surface: 'dirtRoad', width: 4, traffic: 0.5 },
    { id: 'forkNorth', points: [[262, 164], [226, 192], [190, 236], [150, 288], [104, 336], [57, 385]], surface: 'mud', width: 3.8, traffic: 0.4, sunken: 1.5, hedges: 'both', hedge: { height: 3.6, trees: 9 } },
    { id: 'forkSouth', points: [[262, 164], [220, 140], [176, 104], [120, 64], [60, 30], [-3, 8]], surface: 'mud', width: 3.8, traffic: 0.4, sunken: 1.5, hedges: 'both', hedge: { height: 3.6, trees: 9 } },
    { id: 'eastFarmRoad', points: [[399, 138], [460, 150], [540, 168], [606, 176], [723, 170]], surface: 'track', width: 3.4, traffic: 0.3 },
    { id: 'valleyTrack', points: [[539, 492], [552, 440], [566, 380], [580, 300], [596, 230], [606, 176]], surface: 'track', width: 3.4, traffic: 0.3, hedges: 'right', hedge: { height: 2.8 } },
  ],
  lines: [
    // North of the village.
    { id: 'startHedge', points: [[0, 620], [100, 612], [200, 604], [304, 622]], height: 3.4 },
    { id: 'startHedge2', points: [[318, 612], [420, 606], [520, 590], [620, 574]], height: 3.4 },
    { id: 'northHedge', points: [[352, 536], [430, 540], [520, 520], [558, 508]], height: 3.2 },
    { id: 'northWest', points: [[0, 510], [70, 512], [126, 516]], height: 3.4 },
    // The hedge at the southern edge of the village, and the last one before the plain.
    { id: 'lastHedge', points: [[70, 392], [130, 372], [220, 366], [310, 372], [386, 368]], height: 2.8 },
    { id: 'lastHedgeEast', points: [[400, 372], [470, 376], [560, 398]], height: 2.8 },
    // The plain: fences and ditches.
    { id: 'southGarden', kind: 'hedge', points: [[411, 92], [437, 92], [438, 54], [411, 52]], height: 1.5 },
    { id: 'plainFence1', kind: 'fence', points: [[220, 366], [232, 290], [226, 196]] },
    { id: 'plainFence2', kind: 'fence', points: [[400, 258], [480, 262], [586, 268]] },
    { id: 'plainFence3', kind: 'fence', points: [[490, 374], [486, 262], [476, 154]] },
    { id: 'plainFence4', kind: 'fence', points: [[310, 158], [320, 80], [314, 0]] },
    { id: 'roadDitch', kind: 'ditch', points: [[387, 362], [389.5, 258], [392.5, 148]], width: 1.6, height: 0.9 },
    { id: 'roadDitch2', kind: 'ditch', points: [[404, 128], [406, 60], [408, 0]], width: 1.6, height: 0.9 },
    { id: 'plainDitch', kind: 'ditch', points: [[250, 276], [310, 266], [384, 262]], width: 1.6, height: 0.8 },
    // The two sides of the trap.
    { id: 'trapHedge', points: [[270, 236], [300, 226], [340, 220]], height: 3.4 },
    { id: 'southRow', points: [[404, 96], [470, 100], [548, 96], [640, 104], [720, 96]], height: 3.2 },
    { id: 'southRow2', points: [[190, 98], [250, 88], [314, 84], [396, 90]], height: 3.2 },
    { id: 'eastRow', points: [[590, 262], [650, 270], [720, 262]], height: 3.2 },
    { id: 'churchWall', kind: 'stoneWall', straight: true, points: [[432, 448], [428, 494], [474, 506], [490, 480]], height: 1.4 },
    { id: 'forkWall', kind: 'stoneWall', straight: true, points: [[344, 158], [342, 196], [384, 198], [388, 152]], height: 1.7 },
    { id: 'eastWall', kind: 'stoneWall', straight: true, points: [[616, 184], [614, 224], [664, 226], [668, 182]], height: 1.6 },
  ],
  streets: [
    { id: 'northWestSide', line: [[334, 551], [357, 500], [372, 468]], side: 'right', front: [8, 12], deep: [7, 8.5], between: [0, 4], empty: 0.15, damage: [0.1, 0.7], plot: 24 },
    { id: 'northEastSide', line: [[347, 550], [380, 478]], side: 'left', front: [8, 12], deep: [7, 8.5], between: [0, 4], empty: 0.15, damage: [0.1, 0.7], plot: 22 },
    { id: 'westNorthSide', line: [[362, 456], [340, 446], [309, 441], [285, 442], [264, 446]], side: 'right', front: [8, 12], deep: [7, 8.5], between: [0, 4], empty: 0.15, damage: [0.1, 0.7], plot: 26 },
    { id: 'westSouthSide', line: [[378, 450], [344, 435], [309, 429], [284, 430], [256, 436], [218, 444], [180, 442], [124, 440]], side: 'left', front: [8, 13], deep: [7, 8.5], between: [1, 9], empty: 0.2, damage: [0.1, 0.7], plot: 28 },
    { id: 'southWestSide', line: [[385.5, 428], [387.5, 404], [388, 376]], side: 'right', front: [8, 12], deep: [7, 8], between: [0, 4], empty: 0.15, damage: [0.2, 0.8], plot: 22 },
    { id: 'southEastSide', line: [[397, 424], [399, 404], [399.5, 378]], side: 'left', front: [8, 12], deep: [7, 8], between: [0, 4], empty: 0.15, damage: [0.2, 0.8], plot: 22 },
  ],
  villages: [[[320, 590], [352, 566], [404, 470], [500, 510], [500, 440], [420, 408], [418, 366], [370, 366], [366, 400], [110, 410], [112, 470], [200, 480], [206, 530], [300, 570]], [[590, 160], [590, 240], [690, 240], [690, 160]]],
  // The open plain.
  open: [[[226, 362], [386, 364], [400, 368], [560, 390], [576, 300], [592, 240], [606, 180], [540, 100], [404, 100], [320, 90], [262, 150], [240, 190], [200, 236], [160, 290], [130, 330], [140, 366]], [[190, 94], [396, 86], [400, 0], [100, 0], [140, 60]], [[408, 92], [720, 92], [720, 0], [408, 0]]],
  divide: { largest: 5600, smallest: 1900 },
  mix: { pasture: 5, meadow: 2, orchard: 2.6, oldOrchard: 1.4, wheat: 1.4, cutHay: 1.2, crops: 1 },
  fields: [
    { at: [310, 320], use: 'cutHay' }, { at: [180, 320], use: 'pasture' }, { at: [320, 246], use: 'pasture' }, { at: [440, 320], use: 'wheat' }, { at: [530, 330], use: 'pasture' }, { at: [440, 210], use: 'cutHay' }, { at: [540, 210], use: 'crops' },
    { at: [350, 110], use: 'pasture' }, { at: [260, 110], use: 'cutHay' }, { at: [250, 40], use: 'wheat' }, { at: [360, 40], use: 'pasture' }, { at: [560, 50], use: 'wheat' }, { at: [460, 125], use: 'pasture' },
    { at: [478, 420], use: 'orchard' }, { at: [330, 390], use: 'orchard' }, { at: [160, 400], use: 'orchard' },
  ],
  patches: [
    { outline: [[404, 54], [436, 54], [436, 90], [404, 90]], surface: 'grass', soft: 2.5, overCrops: true }, { outline: [[422, 60], [433, 60], [433, 82], [422, 82]], surface: 'garden', soft: 0.8 },
    { outline: [[378, 440], [392, 424], [408, 428], [424, 434], [422, 446], [404, 452], [386, 456]], surface: 'pavedRoad', soft: 0.6 },
    { outline: [[346, 162], [382, 156], [380, 194], [346, 192]], surface: 'courtyard', soft: 1.5 },
    { outline: [[618, 186], [664, 186], [660, 222], [618, 220]], surface: 'courtyard', soft: 1.5 },
    // The washing pond of the village.
    { outline: [[320, 416], [334, 414], [336, 424], [322, 426]], surface: 'shallowWater', soft: 0.8 },
  ],
  harm: { wrecked: 0.1, hit: 0.12 },
  buildings: [
    { id: 'church', kind: 'church', at: [454, 477], size: [23, 9.5], front: 208, damage: 0.25 },
    { id: 'churchTower', kind: 'church', at: [438.4, 469], size: [6.4, 6.4], front: 208, storeys: 3, damage: 0.15 },
    { id: 'townHall', kind: 'manor', alone: true, at: [414, 414], size: [15, 9], front: 350, storeys: 3, damage: 0.3 },
    // The farm at the fork.
    { id: 'forkFarm', kind: 'farmhouse', at: [364, 188], size: [18, 7.5], front: 178, damage: 0.3 },
    { id: 'forkBarn', kind: 'barn', at: [350, 174], size: [16, 7.5], front: 90, damage: 0.4 },
    { id: 'eastFarm', kind: 'farmhouse', at: [640, 216], size: [18, 7.5], front: 180, damage: 0.2 },
    { id: 'eastBarn', kind: 'barn', at: [658, 200], size: [20, 8], front: 268, damage: 0.3 },
    { id: 'plainBarn', kind: 'barn', at: [470, 280], size: [14, 7.5], front: 176, damage: 0.35, walls: 'timber' },
    { id: 'southHouse', kind: 'house', at: [416, 70], size: [12, 7], front: 270, damage: 0.25 },
    { id: 'northFarm', kind: 'farmhouse', at: [460, 634], size: [17, 7], front: 180, damage: 0.1 },
    { id: 'northBarn', kind: 'barn', at: [482, 622], size: [18, 8], front: 268, damage: 0.15 },
    { id: 'westFarm', kind: 'farmhouse', at: [100, 480], size: [16, 7], front: 180, damage: 0.15 },
    { id: 'westBarn', kind: 'barn', at: [82, 466], size: [16, 8], front: 90, damage: 0.2 },
    { id: 'westHouse', kind: 'house', at: [40, 398], size: [12, 7], front: 128, damage: 0.2 },
  ],
  gaps: [
    { at: [150, 608] }, { at: [250, 612], kind: 'hole' }, { at: [380, 609] }, { at: [480, 598] }, { at: [580, 580], kind: 'hole' }, { at: [460, 536] }, { at: [40, 511] },
    { at: [180, 368] }, { at: [280, 370] }, { at: [350, 370], kind: 'hole' }, { at: [430, 374] }, { at: [520, 386] },
    // The trap opens here: two gates from the deep lanes onto the plain.
    { at: [206, 222], width: 5 }, { at: [172, 254], width: 5 }, { at: [204, 124], width: 5 }, { at: [150, 80], width: 5 }, { at: [310, 223], width: 5 },
    { at: [480, 100] }, { at: [600, 100] }, { at: [250, 88] }, { at: [360, 87], kind: 'hole' }, { at: [650, 270] }, { at: [576, 340] }, { at: [588, 268] },
    { at: [343, 180], kind: 'hole' }, { at: [366, 197], kind: 'hole' }, { at: [640, 225], kind: 'hole' }, { at: [640, 183] }, { at: [430, 470], kind: 'hole' }, { at: [452, 500], kind: 'hole' },
  ],
  dugIn: [
    { at: [270, 362], long: 16 }, { at: [350, 362], long: 14 }, { at: [450, 366], long: 16 }, { at: [530, 380], long: 14 },
    { at: [300, 218], long: 16 }, { at: [470, 92], long: 16 }, { at: [330, 78], long: 14 }, { at: [600, 256], long: 12 }, { at: [370, 206], long: 14 },
  ],
  paths: [[[364, 180], [366, 168], [362, 148]], [[440, 456], [452, 468]]],
  rows: [
    // Elms along the highway across the plain, with gaps where shells or axes took them.
    { line: [[401, 356], [402.5, 262]], kind: 'elm', every: 17 }, { line: [[405, 214], [406, 152]], kind: 'elm', every: 19 }, { line: [[336, 590], [306, 658]], kind: 'elm', every: 12 },
  ],
  trees: [
    { at: [300, 300], kind: 'oak', crown: 5, height: 13 }, { at: [530, 250], kind: 'elm', crown: 4.6, height: 14 }, { at: [180, 300], kind: 'oak', crown: 4.6, height: 12 }, { at: [560, 60], kind: 'oak', crown: 5, height: 13 }, { at: [660, 40], kind: 'elm' }, { at: [230, 50], kind: 'oak' }, { at: [522, 326], kind: 'oak', crown: 4.6, height: 12 }, { at: [486, 38], kind: 'elm', crown: 4.4, height: 13 }, { at: [610, 72], kind: 'oak', crown: 4.8, height: 12 },
    { at: [360, 178], kind: 'elm', crown: 4.2, height: 13 }, { at: [468, 492], kind: 'pine', crown: 2.6, height: 10 }, { at: [444, 490], kind: 'pine', crown: 2.4, height: 9 },
  ],
  props: [
    ...[[434, 482], [436.4, 482.8], [438.8, 483.6], [462, 492], [464.4, 493], [470, 468]].map(([x, y]): [string, number, number, number] => ['grave', x!, y!, 0]),
    ['calvary', 272, 170, 90], ['signpost', 388, 446, 30], ['signpost', 392, 132, 200], ['pump', 398, 446], ['bench', 418, 440, 200], ['well', 372, 174], ['cart', 376, 164, 60], ['dungHeap', 350, 160], ['well', 632, 200], ['cart', 646, 192, 100], ['dungHeap', 624, 212],
    ['haystack', 290, 330], ['haystack', 330, 316], ['haystack', 270, 300], ['haystack', 350, 340], ['haystack', 430, 220], ['haystack', 452, 196], ['haystack', 440, 170], ['haystack', 260, 112], ['haystack', 230, 118], ['haystack', 300, 108], ['hayWagon', 306, 336, 40],
    ['haystack', 180, 24], ['haystack', 192, 34], ['haystack', 276, 30], ['haystack', 286, 24], ['deadCow', 352, 44, 30], ['deadCow', 340, 108, 160], ['deadCow', 200, 310, 80], ['deadCow', 340, 250, 120], ['roller', 472, 214, 30], ['dungHeap', 500, 171], ['dungHeap', 524, 175], ['haystack', 474, 178],
    ['washingLine', 306, 404, 90], ['crate', 420, 630, 20], ['crate', 422, 632, 60], ['grave', 350, 600, 0], ['grave', 352.4, 600, 0], ['sandbags', 385, 368, 0],
  ],
  shelled: [
    { at: [394, 400], radius: 70, craters: 30 }, { at: [300, 200], radius: 80, craters: 22 }, { at: [394, 250], radius: 90, craters: 26 }, { at: [330, 500], radius: 90, craters: 14 }, { at: [450, 460], radius: 50, craters: 8 },
  ],
  places: [
    { id: 'crossroads', name: 'The crossroads', at: [392, 434], radius: 26, value: 2 },
    { id: 'church-place', name: 'The church', at: [450, 474], radius: 26, value: 1 },
    { id: 'fork', name: 'The fork', at: [340, 172], radius: 44, value: 3 },
    { id: 'eastFarm-place', name: 'The eastern farm', at: [642, 204], radius: 30, value: 1 },
    { id: 'southRow-place', name: 'The southern hedge', at: [400, 92], radius: 28, value: 2 },
  ],
  zones: [
    { role: 'attacker', name: 'The northern fields', outline: [[0, 624], [100, 616], [200, 608], [300, 626], [330, 612], [420, 610], [520, 594], [620, 580], [668, 610], [720, 652], [720, 680], [0, 680]] },
    { role: 'defender', name: 'The village and the plain', outline: [[0, 0], [720, 0], [720, 420], [600, 470], [520, 470], [430, 500], [380, 520], [330, 520], [250, 500], [160, 480], [80, 470], [0, 470]] },
    { role: 'defender', name: 'The road from Pont-Hébert', outline: [[372, 0], [432, 0], [432, 24], [372, 24]] },
    // Somebody has to listen into the deep lane in the west: it is the back door of the fork.
    { role: 'defender', use: 'start', name: 'The western lane', outline: [[84, 296], [140, 236], [196, 268], [150, 330], [112, 356]] },
  ],
  views: [
    { name: 'far', at: [360, 340], width: 1080 }, { name: 'normal', at: [390, 420], width: 220 }, { name: 'close', at: [400, 436], width: 80 },
    { name: 'fork', at: [310, 180], width: 190 }, { name: 'plain', at: [400, 290], width: 240 }, { name: 'church', at: [450, 474], width: 110 },
  ],
  approaches: [
    { name: 'Down the highway', path: [[320, 594], [343, 545], [373, 480], [391, 430], [394, 336], [396, 258], [399, 138], [360, 146]],
      drawback: 'The fast way, straight as a ruler: from the southern hedge a gun sees every vehicle on three hundred metres of it', vehicles: true },
    { name: 'West through the lanes', path: [[150, 640], [150, 608], [150, 560], [170, 485], [217, 450], [107, 446], [57, 385], [104, 336], [150, 288], [226, 192], [262, 164], [306, 160]],
      drawback: 'Comes out behind the fork, but it is a deep lane where the enemy waits with his own tanks, and nobody can pass a burning one', vehicles: true },
    { name: 'East through the little valley', path: [[620, 620], [626, 568], [572, 514], [539, 492], [552, 440], [566, 380], [580, 300], [596, 230], [606, 176], [540, 168], [460, 150], [399, 138]],
      drawback: 'The ground hides you half the way, but the eastern farm must be taken, and after it the plain begins', vehicles: true },
    { name: 'By the ditch beside the road', path: [[386, 372], [387, 362], [389.5, 258], [392, 170], [384, 160]],
      drawback: 'Men who crawl get from the village to the fork nearly unseen, but it is two hundred metres, and the southern hedge looks straight down the ditch at everyone who lifts himself up' },
  ],
  longViews: [
    { name: 'The plain is open on purpose', from: [400, 250], radius: 230 },
    { name: 'The southern fields', from: [400, 50], radius: 330 },
    { name: 'The church tower over the plain', from: [438.4, 469], radius: 30, eye: 12.5 },
    { name: 'The southern hedge along the highway', from: [398, 86], radius: 60, eye: 1.8 },
    { name: 'The valley in the north-east', from: [640, 480], radius: 140 },
  ],
};

export const build = (): BattleMap => compose(plan);
