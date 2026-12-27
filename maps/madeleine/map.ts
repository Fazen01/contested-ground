import { compose } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * La Madeleine, 16 July 1944. The island: see NOTES.md for sources, what is real and what is invented.
 * North is up. An American battalion is cut off around the crossroads in the middle. The Germans can come from anywhere.
 */
export const plan: MapPlan = {
  id: 'madeleine', name: 'La Madeleine', width: 560, height: 560, seed: 1607, season: 'summer',
  ground: {
    step: 40, base: 45, rough: 0.3,
    heights: [
      [80.2, 80.8, 81.8, 83.5, 84.9, 85.9, 87.3, 88.3, 88.4, 88.8, 90.0, 91.4, 92.5, 92.6, 92.5],
      [80.6, 81.4, 82.6, 84.5, 85.9, 86.6, 87.4, 88.0, 88.2, 89.1, 90.7, 92.0, 92.6, 92.5, 91.7],
      [80.6, 81.6, 82.9, 84.4, 85.7, 86.5, 87.1, 87.4, 87.8, 89.4, 91.8, 93.1, 93.1, 92.6, 91.6],
      [80.6, 81.6, 83.0, 84.0, 84.7, 85.4, 85.9, 86.3, 87.0, 89.1, 91.8, 93.0, 92.5, 91.7, 90.9],
      [81.1, 81.6, 82.6, 83.4, 83.5, 83.7, 84.0, 84.8, 85.9, 87.3, 88.9, 89.8, 89.9, 89.4, 88.6],
      [81.2, 81.0, 81.3, 82.1, 82.5, 82.7, 82.8, 83.6, 84.6, 84.6, 84.4, 85.3, 86.8, 86.8, 85.6],
      [79.6, 79.4, 79.6, 80.5, 81.7, 82.2, 82.0, 82.2, 83.1, 82.8, 82.1, 82.7, 83.8, 83.5, 82.3],
      [76.4, 76.9, 77.6, 78.6, 79.6, 80.1, 80.3, 80.8, 81.8, 82.2, 82.0, 81.6, 80.4, 78.8, 77.6],
      [72.6, 73.7, 75.0, 75.8, 76.3, 76.9, 78.0, 79.3, 80.6, 81.3, 81.1, 79.7, 76.9, 73.5, 71.7],
      [69.1, 70.8, 72.4, 73.5, 74.6, 75.4, 76.2, 77.4, 78.5, 79.1, 78.5, 76.7, 73.3, 68.7, 66.2],
      [66.2, 68.7, 70.6, 72.2, 74.0, 74.3, 73.5, 73.9, 75.2, 75.4, 74.1, 72.3, 68.9, 64.3, 61.7],
      [62.8, 66.4, 68.9, 70.9, 72.7, 72.5, 70.2, 69.0, 69.8, 69.5, 67.6, 65.4, 62.6, 59.7, 58.1],
      [59.0, 63.6, 66.8, 68.6, 70.1, 70.0, 67.4, 64.7, 63.2, 62.1, 60.6, 58.3, 56.4, 56.0, 56.3],
      [57.0, 61.7, 64.2, 65.0, 66.1, 66.1, 64.1, 61.0, 57.6, 56.3, 56.6, 56.2, 56.2, 57.3, 58.9],
      [56.7, 59.8, 60.9, 60.0, 59.7, 59.3, 58.1, 56.7, 55.5, 56.0, 58.2, 60.6, 63.0, 64.9, 66.5],
    ],
  },
  roads: [
    { id: 'ridgeRoad', points: [[-3, 249], [58, 260], [118, 270], [179, 276], [237, 291], [270, 306]], surface: 'mud', width: 3.8, traffic: 0.4, sunken: 1.2, hedges: 'both', hedge: { height: 3.8, trees: 11 } },
    { id: 'eastRoad', points: [[270, 306], [300, 298], [343, 298], [413, 295], [446, 291], [514, 265], [563, 252]], surface: 'dirtRoad', width: 4, traffic: 0.6, hedges: 'both' },
    { id: 'southRoad', points: [[270, 306], [286, 284], [318, 230], [339, 183], [347, 126], [350, 43]], surface: 'dirtRoad', width: 4.2, traffic: 0.5, hedges: 'both' },
    { id: 'southRoad2', points: [[350, 43], [351, 12], [349, -3]], surface: 'dirtRoad', width: 4.2, traffic: 0.4, hedges: 'both' },
    { id: 'highway', points: [[-3, 25], [104, 30], [191, 34], [280, 38], [350, 43], [444, 47], [563, 53]], surface: 'pavedRoad', width: 6, traffic: 0.8, hedges: 'both', hedge: { height: 2.4, trees: 9 } },
    { id: 'valleyRoad', points: [[270, 306], [255, 334], [235, 375], [219, 397], [165, 456], [145, 478], [130, 500], [123, 518], [128, 536], [146, 551], [178, 557], [200, 563]], surface: 'dirtRoad', width: 4, traffic: 0.4, hedges: 'both' },
    { id: 'woodTrack', points: [[262, 324], [280, 344], [302, 351], [332, 353], [374, 366], [426, 405], [484, 419], [563, 446]], surface: 'track', width: 3, traffic: 0.2, hedges: 'right', vehicles: false },
    { id: 'chapelLane', points: [[104, 30], [131, 76], [155, 107], [166, 128], [180, 168], [184, 220], [179, 276]], surface: 'track', width: 3.2, traffic: 0.3, hedges: 'both' },
  ],
  lines: [
    // The outer ring around the island: hedges with few holes, drawn as one line by those who had to hold it.
    { id: 'ringWest', points: [[204, 280], [192, 232], [206, 214]], height: 3.6 },
    { id: 'ringWest2', points: [[204, 288], [200, 334], [226, 385]], height: 3.8 },
    { id: 'ringSouth', points: [[206, 214], [262, 206], [326, 214]], height: 3.4 },
    { id: 'ringSouth2', points: [[330, 212], [392, 220], [440, 232]], height: 3.4 },
    { id: 'ringEast', points: [[440, 232], [450, 262], [446, 288]], height: 3 },
    { id: 'ringEast2', points: [[448, 294], [452, 350], [440, 412]], height: 3 },
    { id: 'ringNorth', points: [[222, 393], [290, 398], [356, 392], [402, 384]], height: 3.8 },
    // Spokes: they part the ring into rooms, each open to one side.
    { id: 'spokeSouthWest', points: [[262, 206], [256, 250], [240, 288]], height: 3.2 },
    { id: 'spokeSouthEast', points: [[392, 220], [384, 262], [388, 294]], height: 3.2 },
    { id: 'spokeNorth', points: [[318, 352], [312, 398]], height: 3 },
    { id: 'spokeNorthEast', points: [[384, 300], [380, 366]], height: 3.2 },
    // Farther out.
    { id: 'wheatNorth', points: [[352, 132], [430, 140], [500, 130], [560, 138]], height: 2.8 },
    { id: 'chapelHedge', points: [[186, 160], [250, 150], [342, 144]], height: 3 },
    { id: 'westHedge', points: [[0, 160], [80, 166], [176, 154]], height: 3.4 },
    { id: 'westHedge2', points: [[0, 350], [70, 352], [150, 360], [204, 352]], height: 3.6 },
    { id: 'eastHedge', points: [[496, 270], [500, 200], [504, 134]], height: 3.4 },
    { id: 'eastHedge2', points: [[500, 272], [506, 340], [500, 424]], height: 3.4 },
    // Walls of the hamlet.
    { id: 'highwayFence', kind: 'fence', points: [[192, 44], [191, 76], [222, 80], [257, 78], [256, 46]], height: 1.2 },
    { id: 'yardWall1', kind: 'stoneWall', straight: true, points: [[284, 304], [286, 332]], height: 1.6 },
    { id: 'yardWall2', kind: 'stoneWall', straight: true, points: [[324, 303], [326, 340]], height: 1.6 },
    { id: 'yardWall3', kind: 'stoneWall', straight: true, points: [[292, 290], [330, 292], [334, 262], [308, 256]], height: 1.5 },
    { id: 'chapelWall', kind: 'stoneWall', straight: true, points: [[176, 156], [204, 152], [200, 122], [172, 126]], height: 1.2 },
    { id: 'brook', kind: 'stream', points: [[294, 560], [325, 556], [346, 546], [413, 512], [438, 492], [486, 480], [560, 474]], curved: true, width: 2.2, height: 0.7 },
  ],
  villages: [[[262, 282], [292, 272], [336, 254], [340, 344], [276, 340], [256, 312]]],
  divide: { largest: 5400, smallest: 1700 },
  mix: { pasture: 5, meadow: 2.4, orchard: 2.6, oldOrchard: 1.6, wheat: 1.2, cutHay: 1, crops: 0.8 },
  fields: [
    // South: large fields of standing wheat towards the highway.
    { at: [420, 92], use: 'wheat', whole: true }, { at: [270, 92], use: 'wheat', whole: true }, { at: [450, 180], use: 'cutHay', whole: true }, { at: [270, 180], use: 'pasture', whole: true },
    { at: [230, 240], use: 'orchard' }, { at: [352, 252], use: 'oldOrchard' }, { at: [420, 260], use: 'pasture' }, { at: [350, 330], use: 'orchard' }, { at: [416, 330], use: 'meadow' }, { at: [232, 330], use: 'oldOrchard' },
    { at: [270, 368], use: 'pasture' }, { at: [350, 376], use: 'crops' }, { at: [100, 220], use: 'oldOrchard' }, { at: [100, 310], use: 'orchard' },
  ],
  woods: [
    { outline: [[380, 392], [430, 414], [486, 428], [560, 454], [560, 470], [486, 474], [436, 486], [404, 508], [346, 538], [304, 540], [296, 516], [270, 484], [260, 444], [300, 430], [350, 432], [366, 408]], spacing: 5.4, kinds: ['oak', 'oak', 'birch', 'elm'], bushes: 2.2 },
    { outline: [[150, 530], [206, 540], [268, 528], [272, 548], [230, 558], [170, 548]], spacing: 5, kinds: ['oak', 'willow', 'birch'], bushes: 2 },
  ],
  patches: [
    // The farm at the highway: a yard between house and barn, and grass around it.
    { outline: [[192, 40], [254, 42], [256, 78], [192, 78]], surface: 'grass', soft: 3, overCrops: true }, { outline: [[210, 57], [239, 56], [238, 72], [214, 74]], surface: 'courtyard', soft: 1.5 },
    { outline: [[288, 306], [322, 306], [322, 334], [290, 332]], surface: 'courtyard', soft: 1.5 },
    { outline: [[298, 262], [330, 266], [326, 288], [296, 286]], surface: 'courtyard', soft: 1.5 },
    { outline: [[258, 296], [270, 298], [280, 308], [270, 318], [258, 312]], surface: 'courtyard', soft: 1.5 },
    { outline: [[28, 116], [58, 114], [60, 142], [30, 144]], surface: 'courtyard', soft: 2 },
    { outline: [[476, 206], [494, 206], [492, 236], [474, 234]], surface: 'courtyard', soft: 2 },
  ],
  harm: { wrecked: 0.08, hit: 0.13 },
  buildings: [
    // La Madeleine: a few farmhouses at the crossroads. The largest one is the aid station.
    { id: 'aidStation', kind: 'farmhouse', at: [306, 340], size: [19, 7.5], front: 182, damage: 0.3 },
    { id: 'madeleineBarn', kind: 'barn', at: [331, 322], size: [18, 8], front: 270, damage: 0.45 },
    { id: 'madeleineHouse', kind: 'house', at: [246, 316], size: [11, 7], front: 128, damage: 0.4 },
    { id: 'southHouse', kind: 'farmhouse', at: [280, 257], size: [16, 7], front: 14, damage: 0.35 },
    { id: 'southBarn', kind: 'barn', at: [342, 276], size: [17, 8], front: 268, damage: 0.55 },
    { id: 'chapel', kind: 'church', at: [188, 139], size: [15, 7.5], front: 184, storeys: 1, damage: 0.35 },
    { id: 'highwayFarm', kind: 'farmhouse', at: [222, 52], size: [17, 7], front: 178, damage: 0.3 },
    { id: 'highwayBarn', kind: 'barn', at: [244, 60], size: [18, 8], front: 268, damage: 0.35 },
    { id: 'eastFarm', kind: 'farmhouse', at: [484, 242], size: [16, 7], front: 182, damage: 0.25 },
    { id: 'eastBarn', kind: 'barn', at: [470, 220], size: [18, 8], front: 90, damage: 0.35 },
    { id: 'westFarm', kind: 'farmhouse', at: [44, 150], size: [16, 7], front: 180, damage: 0.2 },
    { id: 'westBarn', kind: 'barn', at: [64, 130], size: [18, 8], front: 270, damage: 0.3 },
    { id: 'valleyMill', kind: 'house', at: [156, 534], size: [12, 8], front: 200, storeys: 3, damage: 0.2 },
  ],
  gaps: [
    // The ring has few openings, and everybody inside knows them.
    { at: [198, 250], kind: 'hole' }, { at: [205, 330] }, { at: [240, 208] }, { at: [300, 210], kind: 'hole' }, { at: [366, 216], kind: 'hole' }, { at: [420, 227] }, { at: [448, 252], kind: 'hole' }, { at: [452, 330] }, { at: [260, 396] }, { at: [340, 395], kind: 'hole' },
    { at: [256, 240] }, { at: [387, 270], kind: 'hole' }, { at: [315, 380], kind: 'hole' }, { at: [382, 336], kind: 'hole' },
    { at: [285, 320] }, { at: [310, 291] }, { at: [325, 336], kind: 'hole' }, { at: [202, 140], kind: 'hole' },
    { at: [280, 147] }, { at: [430, 140] }, { at: [530, 134], kind: 'hole' }, { at: [502, 230] }, { at: [504, 350], kind: 'hole' }, { at: [110, 356] }, { at: [40, 163] },
  ],
  dugIn: [
    // The holes of the island, one group in every room.
    { at: [202, 240], long: 14 }, { at: [208, 316], long: 14 }, { at: [234, 216], long: 14 }, { at: [296, 220], long: 14 }, { at: [410, 232], long: 14 }, { at: [444, 270], long: 12 }, { at: [446, 340], long: 14 }, { at: [280, 392], long: 16 }, { at: [370, 384], long: 14 },
    // Where the Germans closed the way back.
    { at: [506, 240], long: 12 }, { at: [510, 330], long: 12 },
  ],
  paths: [[[300, 322], [286, 336], [268, 316]], [[306, 334], [320, 316], [306, 300]], [[176, 140], [186, 150]]],
  rows: [{ line: [[20, 20], [180, 28]], kind: 'elm', every: 12 }, { line: [[370, 38], [548, 46]], kind: 'elm', every: 12 }],
  trees: [
    { at: [300, 316], kind: 'elm', crown: 4.6, height: 14 }, { at: [258, 302], kind: 'oak', crown: 4.8, height: 13 }, { at: [198, 130], kind: 'pine', crown: 2.6, height: 9 }, { at: [480, 214], kind: 'oak', crown: 4.4, height: 12 },
  ],
  props: [
    ['well', 312, 318], ['cart', 294, 310, 40], ['woodpile', 316, 330, 90], ['crate', 298, 330, 10], ['crate', 300, 331, 50], ['dungHeap', 322, 312], ['trough', 322, 270, 0], ['well', 316, 274], ['cart', 322, 284, 110],
    ['calvary', 264, 312, 130], ['signpost', 278, 302, 200],
    ...[[270, 344], [272.5, 344.4], [275, 344.8], [277.5, 345.2], [280, 345.6], [270, 348], [272.5, 348.4]].map(([x, y]): [string, number, number, number] => ['grave', x!, y!, 0]),
    ...[[180, 150], [183, 150.4], [186, 150.8]].map(([x, y]): [string, number, number, number] => ['grave', x!, y!, 0]),
    ['deadCow', 280, 176, 30], ['deadCow', 292, 184, 150], ['deadCow', 440, 190, 90], ['deadCow', 236, 246, 70], ['haystack', 470, 176], ['haystack', 420, 170], ['haystack', 520, 180],
    ['cart', 230, 62, 90], ['well', 236, 46], ['dungHeap', 48, 124], ['well', 40, 136], ['cart', 486, 226, 180], ['sandbags', 272, 290, 220], ['sandbags', 262, 332, 330], ['washingLine', 490, 256, 90],
  ],
  shelled: [
    { at: [300, 300], radius: 110, craters: 80 }, { at: [220, 230], radius: 60, craters: 24 }, { at: [420, 260], radius: 70, craters: 24 }, { at: [280, 390], radius: 60, craters: 22 }, { at: [188, 140], radius: 50, craters: 14 }, { at: [470, 260], radius: 60, craters: 14 },
  ],
  places: [
    { id: 'crossroads', name: 'La Madeleine', at: [276, 304], radius: 28, value: 3 },
    { id: 'aid', name: 'The aid station', at: [306, 326], radius: 20, value: 2 },
    { id: 'eastGate', name: 'The way back', at: [448, 291], radius: 26, value: 2 },
    { id: 'chapel-place', name: 'The chapel', at: [186, 138], radius: 22, value: 1 },
    { id: 'woodEdge', name: 'The edge of the wood', at: [350, 418], radius: 28, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'From Saint-Lô', outline: [[0, 60], [100, 66], [128, 120], [140, 180], [128, 262], [130, 340], [110, 420], [60, 450], [0, 450]] },
    { role: 'attacker', name: 'South of the highway', use: 'start', outline: [[170, 0], [560, 0], [560, 118], [440, 124], [352, 122], [250, 128], [212, 96], [170, 60]] },
    { role: 'attacker', name: 'The valley', use: 'start', outline: [[130, 500], [250, 492], [330, 486], [440, 474], [560, 480], [560, 560], [130, 560]] },
    { role: 'defender', name: 'The island', outline: [[204, 286], [196, 234], [208, 218], [262, 210], [326, 218], [392, 224], [436, 236], [446, 264], [446, 290], [448, 350], [436, 392], [400, 380], [356, 388], [290, 394], [230, 388], [204, 334]] },
    { role: 'defender', name: 'The road from Martinville', outline: [[534, 226], [560, 222], [560, 286], [534, 292]] },
  ],
  views: [
    { name: 'far', at: [280, 280], width: 840 }, { name: 'normal', at: [300, 300], width: 210 }, { name: 'close', at: [300, 316], width: 80 },
    { name: 'chapel', at: [190, 150], width: 120 }, { name: 'wood', at: [370, 420], width: 150 }, { name: 'west', at: [190, 280], width: 130 }, { name: 'wheat', at: [350, 110], width: 180 },
  ],
  approaches: [
    { name: 'The old ridge road', path: [[60, 260], [118, 270], [179, 276], [237, 291], [268, 304]],
      drawback: 'Deep and hidden, straight into the heart of the island, but one gun at its end closes it', vehicles: true },
    { name: 'From the highway over the wheat', path: [[350, 60], [347, 126], [339, 183], [318, 230], [286, 284]],
      drawback: 'The road for tanks and guns, but the last hundred and fifty metres are open and seen from every hedge of the ring', vehicles: true },
    { name: 'Up through the wood', path: [[400, 520], [380, 470], [352, 430], [340, 396], [330, 360]],
      drawback: 'Trees hide you to the last fifty metres, but it is steep, no gun can follow, and the northern hedge is the strongest' },
    { name: 'Close the ring in the east', path: [[540, 100], [512, 150], [510, 200], [507, 262], [470, 286], [448, 291]],
      drawback: 'Takes away the way back and the hope, but whoever stands there has the relief in his back' },
  ],
  longViews: [
    { name: 'The southern hedge over the wheat', from: [330, 200], radius: 75, eye: 1.6 },
    { name: 'The wheat fields towards the highway', from: [370, 95], radius: 130 },
    { name: 'The northern hedge towards the wood', from: [290, 391], radius: 40, eye: 1.6 },
    { name: 'The edge of the valley', from: [120, 420], radius: 110 },
    { name: 'Clearings and meadows in the valley', from: [300, 480], radius: 80 },
    { name: 'The brook meadows in the north-east', from: [520, 500], radius: 80 },
  ],
};

export const build = (): BattleMap => compose(plan);
