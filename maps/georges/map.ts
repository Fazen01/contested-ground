import { compose } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * Saint-Georges-d'Elle, June and July 1944. There is no front line: see NOTES.md for sources, what is real and what is invented.
 * North is up. The Americans hold the north of the village, the Germans the south, and each side has men behind the other.
 */
export const plan: MapPlan = {
  id: 'georges', name: "Saint-Georges-d'Elle", width: 560, height: 540, seed: 1106, season: 'summer',
  ground: {
    step: 40, base: 100, rough: 0.25,
    heights: [
      [130.3, 128.8, 127.1, 124.2, 120.1, 116.4, 114.6, 115.9, 118.4, 120.4, 121.8, 120.6, 115.6, 109.7, 108.0],
      [128.7, 127.4, 126.8, 125.3, 121.4, 116.3, 112.2, 111.5, 112.6, 113.0, 114.5, 115.6, 112.6, 107.3, 103.2],
      [124.8, 124.1, 123.7, 123.1, 120.2, 116.6, 114.1, 113.9, 114.0, 112.6, 111.2, 110.5, 108.0, 104.7, 101.2],
      [122.7, 122.0, 121.0, 120.9, 119.7, 119.1, 119.7, 120.2, 119.7, 117.8, 115.0, 112.3, 109.1, 106.5, 104.1],
      [125.4, 124.6, 123.4, 123.5, 123.4, 124.2, 125.6, 125.5, 124.1, 122.4, 119.9, 117.4, 114.5, 112.0, 109.9],
      [128.9, 128.5, 127.9, 128.0, 128.3, 128.2, 127.9, 127.3, 126.3, 125.2, 123.4, 121.1, 118.6, 116.5, 114.3],
      [131.3, 131.7, 131.4, 131.1, 131.0, 130.1, 128.8, 127.9, 127.5, 127.0, 126.2, 123.8, 121.0, 118.9, 116.9],
      [133.4, 133.8, 133.3, 132.5, 131.7, 130.9, 129.8, 129.0, 128.6, 128.1, 127.6, 125.0, 122.4, 120.6, 118.8],
      [134.4, 134.4, 133.5, 132.4, 131.3, 130.8, 130.2, 129.7, 129.1, 128.3, 127.5, 125.5, 123.8, 122.2, 119.7],
      [134.1, 133.9, 132.9, 131.9, 131.0, 130.4, 129.6, 129.1, 128.7, 128.0, 127.4, 126.1, 124.8, 123.1, 119.9],
      [133.4, 133.5, 132.9, 131.6, 130.6, 129.7, 128.6, 128.0, 127.9, 127.4, 126.6, 125.6, 124.5, 122.8, 120.0],
      [133.0, 132.7, 132.5, 131.3, 130.1, 128.9, 127.5, 126.8, 126.9, 126.7, 125.7, 124.8, 124.4, 122.9, 120.4],
      [133.0, 131.7, 131.3, 131.0, 129.3, 127.3, 125.8, 125.2, 125.2, 125.6, 125.5, 124.4, 124.0, 123.2, 120.9],
      [132.1, 130.7, 130.4, 130.4, 128.2, 125.3, 124.3, 123.7, 123.6, 124.6, 125.1, 123.7, 122.7, 121.8, 120.1],
    ],
    // The long steep gully south of the village.
    folds: [{ path: [[-30, 122], [60, 118], [120, 116], [172, 104], [212, 78], [248, 56], [284, 50], [324, 60], [372, 74], [424, 80], [482, 76], [590, 62]], depth: 3.6, width: 36 }],
  },
  roads: [
    { id: 'westRoad', points: [[238, 404], [219, 400], [163, 382], [127, 371], [53, 347], [-3, 338]], surface: 'dirtRoad', width: 4.6, traffic: 0.7, hedges: 'both' },
    { id: 'eastRoad', points: [[238, 404], [252, 403], [293, 406], [370, 410], [403, 412], [462, 420], [508, 416], [537, 409], [563, 403]], surface: 'dirtRoad', width: 4.6, traffic: 0.6, hedges: 'both' },
    { id: 'northRoad', points: [[238, 404], [246, 416], [286, 443], [287, 458], [273, 494], [252, 543]], surface: 'dirtRoad', width: 4.4, traffic: 0.7, hedges: 'both' },
    { id: 'millRoad', points: [[287, 450], [334, 468], [391, 489], [454, 525], [480, 543]], surface: 'dirtRoad', width: 4, traffic: 0.4, hedges: 'both' },
    { id: 'southRoad', points: [[238, 404], [245, 380], [259, 327], [270, 287], [279, 264], [293, 229], [303, 177], [307, 107], [304, 88], [290, 60], [252, 19], [230, -3]], surface: 'dirtRoad', width: 4.4, traffic: 0.6, hedges: 'both' },
    { id: 'washLane', points: [[127, 371], [126, 336], [118, 276], [123, 212], [112, 158], [118, 124]], surface: 'mud', width: 3, traffic: 0.2, sunken: 1.3, hedges: 'both', hedge: { height: 3.6, trees: 10 }, vehicles: false },
    { id: 'orchardLane', points: [[444, 418], [440, 372], [430, 304], [398, 248], [352, 222], [294, 226]], surface: 'track', width: 3.2, traffic: 0.3, hedges: 'left' },
    { id: 'farmLane', points: [[163, 382], [156, 418], [140, 440]], surface: 'track', width: 3.2, traffic: 0.5 },
  ],
  lines: [
    // The churchyard: a wall as high as a man's chest around graves and yews.
    { id: 'churchWallNorth', kind: 'stoneWall', straight: true, points: [[251, 412], [288, 437], [299, 441], [310, 432], [317, 412]], height: 1.4 },
    { id: 'churchWallSouth', kind: 'stoneWall', straight: true, points: [[251, 412], [262, 409], [317, 412]], height: 1.4 },
    // Down the slope behind the village.
    { id: 'slopeHedge1', points: [[0, 292], [60, 294], [119, 288]], height: 3.4 },
    { id: 'slopeHedge1b', points: [[119, 288], [184, 300], [232, 306]], height: 3 },
    { id: 'slopeHedge2', points: [[0, 216], [70, 212], [122, 214], [200, 224], [290, 236]], height: 3.4 },
    { id: 'lipHedge', points: [[0, 162], [60, 158], [114, 154], [180, 150], [240, 128], [306, 124]], height: 3 },
    { id: 'eastSlope1', points: [[316, 330], [360, 326], [432, 316], [500, 322], [560, 310]], height: 3.2 },
    { id: 'eastSlope2', points: [[300, 192], [352, 196], [430, 210], [500, 204], [560, 196]], height: 3.4 },
    { id: 'eastLip', points: [[307, 122], [360, 120], [430, 130], [500, 124], [560, 114]], height: 3 },
    // The far bank of the gully, with the German main position.
    { id: 'farBank', points: [[0, 66], [90, 70], [168, 58], [218, 22]], height: 3.6 },
    { id: 'farBankEast', points: [[272, 32], [330, 22], [384, 36], [450, 42], [560, 26]], height: 3.6 },
    { id: 'schoolWall', kind: 'stoneWall', straight: true, points: [[332, 372], [366, 370], [374, 402]], height: 1.6 },
    { id: 'schoolWall2', kind: 'stoneWall', straight: true, points: [[332, 372], [330, 380]], height: 1.6 },
    { id: 'maitrerieWall', kind: 'stoneWall', straight: true, points: [[462, 412], [458, 372], [506, 368], [510, 404]], height: 1.8 },
    { id: 'northFarmWall', kind: 'stoneWall', straight: true, points: [[106, 440], [104, 470], [150, 474]], height: 1.5 },
    { id: 'brook', kind: 'stream', points: [[0, 122], [60, 118], [120, 116], [172, 104], [212, 78], [248, 56], [284, 50], [324, 60], [372, 74], [424, 80], [482, 76], [560, 64]], curved: true, width: 1.6, height: 0.6 },
    { id: 'wire1', kind: 'wire', straight: true, points: [[140, 142], [196, 138], [236, 118]] },
    { id: 'wire2', kind: 'wire', straight: true, points: [[326, 112], [372, 110], [420, 118]] },
  ],
  streets: [
    { id: 'westNorth', line: [[228, 406], [214, 403], [172, 389.5]], side: 'right', front: [8, 13], deep: [6.5, 8], between: [1, 6], empty: 0.2, damage: [0.35, 0.95], plot: 27 },
    { id: 'westNorth2', line: [[148, 382], [127, 375.5], [92, 364]], side: 'right', front: [9, 14], deep: [6.5, 7.5], between: [3, 9], empty: 0.2, damage: [0.3, 0.9], plot: 26 },
    { id: 'westSouth', line: [[230, 397.5], [218, 395.5], [163, 378], [138, 370]], side: 'left', front: [8, 13], deep: [6.5, 8], between: [1, 6], empty: 0.2, damage: [0.35, 0.95], plot: 28 },
    { id: 'eastSouth', line: [[254, 399.5], [293, 402], [326, 404]], side: 'right', front: [8, 12], deep: [6.5, 8], between: [0.5, 5], empty: 0.15, damage: [0.4, 0.95], plot: 26 },
    { id: 'eastNorth', line: [[324, 411.5], [370, 414], [403, 416], [430, 419]], side: 'left', front: [8, 13], deep: [6.5, 8], between: [2, 8], empty: 0.2, damage: [0.3, 0.85], plot: 24 },
    { id: 'southWest', line: [[242.5, 372], [255, 326], [266, 285]], side: 'right', front: [8, 12], deep: [6.5, 7.5], between: [1, 8], empty: 0.2, damage: [0.3, 0.9], plot: 24 },
    { id: 'southEast', line: [[251, 370], [263, 327], [274, 288]], side: 'left', front: [8, 12], deep: [6.5, 7.5], between: [1, 8], empty: 0.25, damage: [0.3, 0.9], plot: 26 },
  ],
  villages: [[[76, 330], [76, 400], [176, 440], [250, 470], [330, 470], [440, 450], [440, 384], [330, 360], [300, 268], [240, 268], [215, 340]]],
  open: [[[310, 380], [330, 376], [330, 345], [300, 330], [290, 370]]],
  divide: { largest: 4800, smallest: 1600 },
  mix: { pasture: 5, meadow: 3, orchard: 1.9, oldOrchard: 1.2, wheat: 1.1, cutHay: 1.2, crops: 1 },
  fields: [
    { at: [40, 185], use: 'pasture' }, { at: [160, 190], use: 'meadow' }, { at: [250, 170], use: 'pasture' }, { at: [360, 160], use: 'cutHay' }, { at: [470, 160], use: 'pasture' },
    { at: [170, 262], use: 'oldOrchard' }, { at: [360, 280], use: 'oldOrchard' },
  ],
  woods: [
    { outline: [[0, 100], [60, 97], [116, 97], [160, 88], [196, 66], [216, 84], [184, 118], [124, 131], [60, 134], [0, 138]], spacing: 4.6, kinds: ['willow', 'birch', 'willow', 'oak'], bushes: 3 },
    { outline: [[326, 44], [400, 58], [474, 58], [560, 46], [560, 78], [474, 94], [400, 98], [330, 78]], spacing: 4.8, kinds: ['willow', 'birch', 'willow', 'oak'], bushes: 3 },
  ],
  patches: [
    { outline: [[228, 396], [248, 396], [250, 410], [240, 414], [228, 408]], surface: 'courtyard', soft: 1 },
    { outline: [[334, 376], [364, 374], [368, 392], [336, 390]], surface: 'courtyard', soft: 1.5 },
    { outline: [[464, 376], [502, 374], [504, 404], [466, 408]], surface: 'courtyard', soft: 2 },
    { outline: [[110, 446], [146, 444], [148, 468], [110, 466]], surface: 'courtyard', soft: 2 },
    { outline: [[306, 136], [334, 134], [336, 160], [308, 162]], surface: 'courtyard', soft: 2 },
    { outline: [[126, 122], [138, 118], [142, 126], [130, 131]], surface: 'shallowWater', soft: 1.5 },
    { outline: [[196, 92], [232, 70], [262, 58], [268, 68], [238, 86], [206, 104]], surface: 'marsh', soft: 4 },
  ],
  harm: { wrecked: 0.46, hit: 0.16 },
  buildings: [
    { id: 'church', kind: 'church', at: [291, 422.5], size: [22, 9], front: 176, damage: 0.45 },
    { id: 'churchTower', kind: 'church', at: [275.6, 421.6], size: [6.4, 6.4], front: 176, storeys: 3, damage: 0.3 },
    { id: 'school', kind: 'manor', alone: true, at: [350, 397], size: [20, 8.5], front: 184, damage: 0.35 },
    { id: 'maitrerieHouse', kind: 'farmhouse', at: [484, 398], size: [18, 7.5], front: 186, damage: 0.3 },
    { id: 'maitrerieBarn', kind: 'barn', at: [466, 390], size: [17, 8], front: 92, damage: 0.45 },
    { id: 'maitrerieStable', kind: 'barn', at: [486, 374], size: [22, 7], front: 4, damage: 0.4 },
    { id: 'northFarmBarn', kind: 'barn', at: [130, 464], size: [24, 9], front: 176, damage: 0.2 },
    { id: 'northFarmHouse', kind: 'farmhouse', at: [112, 450], size: [15, 7], front: 88, damage: 0.35 },
    { id: 'southFarmHouse', kind: 'farmhouse', at: [321, 166], size: [16, 7], front: 178, damage: 0.4 },
    { id: 'southFarmBarn', kind: 'barn', at: [336, 148], size: [16, 8], front: 270, damage: 0.45 },
    { id: 'lastHouse', kind: 'house', at: [277, 218], size: [11, 7], front: 108, damage: 0.35 },
    { id: 'bendHouse', kind: 'house', at: [295, 262], size: [12, 7.5], front: 292, storeys: 3, damage: 0.4 },
    { id: 'washHouse', kind: 'shed', at: [134, 134], size: [8, 4.5], front: 190, damage: 0.2 },
    { id: 'farHouse', kind: 'farmhouse', at: [268, 11], size: [14, 7], front: 320, damage: 0.35 },
  ],
  gaps: [
    // Mouse-holes and gates.
    { at: [270, 426], kind: 'hole' }, { at: [313, 424], kind: 'hole' }, { at: [262, 409.5] }, { at: [300, 411.4], kind: 'hole' },
    { at: [352, 371], kind: 'hole' }, { at: [372, 392], kind: 'hole' }, { at: [331, 376], kind: 'hole' }, { at: [482, 370], kind: 'hole' }, { at: [460, 396] }, { at: [508, 392], kind: 'hole' },
    { at: [160, 298] }, { at: [40, 294] }, { at: [240, 230] }, { at: [80, 212], kind: 'hole' }, { at: [250, 126], kind: 'hole' }, { at: [84, 156] }, { at: [400, 205] }, { at: [360, 120] }, { at: [470, 127], kind: 'hole' },
    { at: [130, 65], kind: 'hole' }, { at: [350, 28], kind: 'hole' }, { at: [106, 456] },
  ],
  dugIn: [
    { at: [60, 62], long: 18 }, { at: [130, 60], long: 16 }, { at: [350, 22], long: 18 }, { at: [430, 34], long: 16 },
    { at: [210, 219], long: 14 }, { at: [380, 198], long: 14 }, { at: [180, 144], long: 14 },
  ],
  paths: [[[240, 396], [236, 380], [222, 352], [200, 318]], [[126, 376], [124, 392], [118, 440]], [[350, 392], [348, 374], [344, 340]]],
  rows: [{ line: [[60, 356], [6, 344]], kind: 'elm', every: 11 }, { line: [[470, 426], [548, 412]], kind: 'poplar', every: 8 }],
  trees: [
    { at: [258, 414.5], kind: 'pine', crown: 2.4, height: 9 }, { at: [306, 419], kind: 'pine', crown: 2.6, height: 9 }, { at: [296, 435], kind: 'pine', crown: 2.2, height: 8 },
    { at: [232, 412], kind: 'elm', crown: 4.2, height: 14 }, { at: [342, 384], kind: 'elm', crown: 4.4, height: 13 }, { at: [358, 382], kind: 'elm', crown: 4, height: 13 }, { at: [494, 386], kind: 'oak', crown: 4.6, height: 13 },
  ],
  props: [
    ...[[262, 413], [265, 413.5], [268, 414], [296, 415], [299, 415.4], [302, 415.8], [305, 416.2], [262, 415.5], [265, 416], [306, 420], [292, 434], [289, 433], [286, 432]].map(([x, y]): [string, number, number, number] => ['grave', x!, y!, 0]),
    ['calvary', 309, 427, 270], ['well', 236, 392], ['rubblePile', 312, 270],
    ['signpost', 233, 398, 90], ['pump', 356, 386], ['bench', 346, 390, 180], ['deadCow', 170, 178, 30], ['deadCow', 178, 184, 200], ['deadCow', 372, 158, 90], ['cart', 478, 388, 120], ['dungHeap', 498, 382], ['trough', 474, 404, 0], ['well', 490, 404],
    ['dungHeap', 142, 452], ['cart', 124, 454, 60], ['woodpile', 324, 156, 0], ['well', 316, 154], ['washingLine', 300, 280, 20], ['haystack', 40, 180], ['haystack', 520, 230], ['sandbags', 257, 408, 20], ['sandbags', 288, 300, 0],
    ['grave', 160, 452, 90], ['grave', 160, 454.4, 90], ['crate', 140, 456, 10],
  ],
  shelled: [
    { at: [250, 380], radius: 90, craters: 60 }, { at: [170, 170], radius: 80, craters: 46 }, { at: [350, 150], radius: 80, craters: 40 }, { at: [120, 330], radius: 70, craters: 26 }, { at: [380, 330], radius: 80, craters: 26 },
    { at: [80, 80], radius: 70, craters: 22 }, { at: [380, 40], radius: 70, craters: 20 },
  ],
  places: [
    { id: 'church-place', name: 'The church', at: [288, 414], radius: 28, value: 2 },
    { id: 'crossroads', name: 'The crossroads', at: [240, 402], radius: 16, value: 2 },
    { id: 'school-place', name: 'The school', at: [350, 386], radius: 22, value: 1 },
    { id: 'southHouses', name: 'The southern houses', at: [272, 288], radius: 30, value: 2 },
    { id: 'southFarm', name: 'The farm above the gully', at: [318, 156], radius: 28, value: 3 },
    { id: 'maitrerie', name: 'La Maitrerie', at: [484, 386], radius: 26, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'The northern half', outline: [[0, 372], [60, 382], [92, 400], [130, 414], [170, 427], [210, 440], [240, 452], [282, 468], [330, 478], [390, 462], [440, 460], [560, 454], [560, 540], [0, 540]] },
    { role: 'attacker', name: 'Cut off in the school', use: 'start', outline: [[332, 372], [366, 370], [374, 403], [334, 404]] },
    { role: 'defender', name: 'The southern half', outline: [[0, 0], [560, 0], [560, 384], [508, 392], [456, 410], [452, 368], [388, 350], [330, 342], [318, 364], [266, 372], [236, 372], [214, 358], [165, 342], [120, 322], [60, 314], [0, 308]] },
    { role: 'defender', name: 'The church', use: 'start', outline: [[252, 412], [262, 410], [317, 413], [310, 431], [299, 440], [288, 436]] },
  ],
  views: [
    { name: 'far', at: [280, 270], width: 800 }, { name: 'normal', at: [270, 380], width: 200 }, { name: 'close', at: [284, 420], width: 80 },
    { name: 'south', at: [290, 250], width: 160 }, { name: 'gully', at: [180, 120], width: 180 }, { name: 'maitrerie', at: [484, 390], width: 110 },
  ],
  approaches: [
    { name: 'Over the churchyard wall', path: [[300, 462], [289, 446], [284, 433], [280, 415]],
      drawback: 'Twenty metres of road, then graves and a wall, all under the windows of the church' },
    { name: 'Down the main road to the crossroads', path: [[150, 392], [180, 388], [216, 400], [240, 403], [262, 408]],
      drawback: 'A tank can come, but the road is straight and every southern garden can hold a rocket', vehicles: true },
    { name: 'From garden to garden', path: [[176, 392], [180, 366], [204, 350], [226, 330], [250, 300], [262, 262]],
      drawback: 'Hidden and close, but wall by wall it eats men, grenades and time' },
    { name: 'Down the wash-house lane and up behind them', path: [[118, 380], [127, 366], [118, 276], [123, 214], [150, 200], [240, 205], [290, 200]],
      drawback: 'The sunken lane is unseen from the village, but its lower end is swept from the far bank of the gully' },
    { name: 'Out of the school', path: [[350, 380], [346, 366], [320, 330], [292, 300], [280, 270]],
      drawback: 'Strikes the southern houses from behind, but only the few men who are already there can do it' },
  ],
  longViews: [
    { name: 'The church tower over the roofs', from: [275.6, 421.6], radius: 24, eye: 12.5 },
    { name: 'The far bank over the slope below the village', from: [130, 60], radius: 95, eye: 1.6 },
    { name: 'The far bank in the east', from: [390, 30], radius: 75, eye: 1.6 },
    { name: 'The slope faces the far bank', from: [170, 190], radius: 70 },
  ],
};

export const build = (): BattleMap => compose(plan);
