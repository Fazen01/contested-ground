import { compose } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * Hill 122, 15 to 18 July 1944. The top is always one edge further: see NOTES.md for sources, what is real and what is invented.
 * North is up. The Americans come from Emélie in the north-east. Behind the last edge in the south lies Saint-Lô.
 */
export const plan: MapPlan = {
  id: 'hill122', name: 'Hill 122', width: 720, height: 720, seed: 122, season: 'summer',
  ground: {
    step: 40, base: 90, rough: 0.25,
    heights: [
      [108.7, 110.1, 111.6, 112.2, 111.1, 108.8, 106.7, 104.9, 103.6, 102.7, 102.9, 103.1, 103.6, 104.1, 102.8, 101.5, 101.5, 103.0, 105.2],
      [111.0, 111.8, 112.3, 112.5, 112.5, 110.6, 107.5, 105.5, 104.7, 104.4, 105.3, 106.3, 106.5, 106.5, 105.1, 103.7, 103.4, 103.8, 105.6],
      [112.7, 113.3, 113.4, 113.3, 114.1, 112.8, 109.2, 106.8, 105.9, 105.6, 107.2, 109.4, 109.8, 110.1, 108.5, 106.6, 105.5, 103.9, 104.9],
      [114.6, 114.6, 114.6, 114.9, 116.0, 115.2, 111.9, 109.5, 108.4, 108.0, 109.7, 112.4, 113.7, 114.6, 113.1, 110.2, 107.4, 104.6, 104.8],
      [115.8, 115.3, 115.3, 116.1, 117.2, 117.3, 114.9, 112.5, 111.3, 110.7, 112.3, 115.4, 117.5, 117.9, 116.4, 113.0, 109.8, 107.2, 106.3],
      [116.2, 115.6, 115.8, 116.7, 118.0, 119.0, 117.3, 114.7, 113.4, 113.0, 114.2, 117.2, 119.3, 119.0, 117.4, 114.6, 111.8, 109.6, 107.8],
      [117.1, 116.6, 116.9, 117.7, 119.1, 120.4, 119.4, 117.3, 115.7, 115.4, 116.0, 118.0, 120.1, 119.6, 117.6, 115.5, 113.1, 111.0, 109.2],
      [117.7, 117.6, 118.0, 118.7, 120.1, 121.1, 120.8, 120.1, 118.8, 117.8, 117.5, 118.7, 120.4, 120.0, 117.7, 116.3, 115.0, 113.0, 111.0],
      [118.2, 118.4, 118.7, 119.4, 121.2, 121.8, 121.4, 121.4, 120.9, 119.4, 118.8, 119.4, 120.0, 119.7, 118.5, 117.4, 116.9, 115.3, 112.9],
      [118.4, 118.7, 118.6, 119.0, 120.9, 121.9, 121.7, 121.9, 121.7, 120.5, 120.1, 120.0, 119.7, 120.1, 120.1, 119.2, 119.1, 118.1, 115.6],
      [117.6, 118.0, 117.6, 117.6, 119.3, 120.7, 120.8, 121.3, 121.6, 121.2, 121.3, 121.1, 120.5, 120.8, 121.5, 121.4, 121.3, 120.6, 119.0],
      [116.1, 117.0, 116.5, 116.4, 117.4, 118.4, 118.9, 119.7, 120.3, 120.9, 121.7, 121.8, 121.4, 121.7, 122.6, 122.9, 122.6, 122.0, 121.4],
      [115.1, 116.5, 115.8, 115.3, 115.8, 116.9, 118.0, 118.9, 119.3, 120.3, 121.0, 121.1, 121.4, 122.0, 122.7, 123.3, 123.2, 122.9, 123.1],
      [114.1, 115.3, 114.4, 113.6, 113.9, 115.3, 117.0, 118.1, 119.0, 119.9, 120.0, 119.6, 119.7, 120.5, 121.5, 122.6, 123.3, 123.7, 124.4],
      [112.6, 113.3, 112.4, 111.7, 112.2, 113.7, 115.2, 116.2, 117.1, 118.2, 118.8, 119.0, 118.7, 119.1, 120.5, 121.7, 122.8, 123.9, 125.0],
      [109.6, 110.1, 110.2, 110.4, 111.2, 112.4, 113.4, 113.7, 114.1, 115.9, 118.6, 120.0, 119.2, 118.4, 119.7, 120.9, 121.8, 123.3, 124.4],
      [106.0, 106.7, 107.9, 108.6, 109.5, 110.7, 111.4, 111.5, 112.2, 114.2, 117.6, 119.1, 118.1, 117.1, 118.4, 120.0, 121.0, 122.4, 123.4],
      [103.3, 103.8, 105.2, 106.2, 107.4, 108.7, 108.8, 109.2, 110.8, 111.9, 113.3, 114.2, 114.6, 115.0, 117.0, 119.3, 120.2, 121.0, 122.1],
      [101.2, 101.1, 102.5, 104.5, 106.3, 106.8, 106.5, 107.2, 108.8, 109.0, 108.8, 109.3, 111.1, 112.9, 115.1, 117.8, 118.9, 119.2, 120.5],
    ],
    // Four edges across the way, each hiding what is behind it. The real hill is a flight of low plateaus. Here the steps are sharper.
    folds: [
      { path: [[330, 720], [380, 640], [440, 560], [520, 500], [610, 460], [720, 430]], depth: -3, width: 30 },
      { path: [[180, 660], [240, 580], [310, 500], [390, 430], [480, 372], [590, 330], [700, 310]], depth: -3.2, width: 30 },
      { path: [[40, 540], [110, 460], [190, 390], [280, 330], [380, 280], [490, 240], [600, 200]], depth: -3.2, width: 30 },
      { path: [[20, 330], [110, 270], [210, 220], [320, 180], [430, 150], [540, 110]], depth: -2.6, width: 30 },
    ],
  },
  roads: [
    // The road from Emélie to Saint-Lô, over all four edges.
    { id: 'emelieRoad', points: [[664, 723], [646, 692], [587, 608], [523, 527], [477, 473], [458, 448], [421, 395], [404, 373], [372, 323], [362, 301], [340, 226], [310, 124], [299, 99], [275, 53], [263, 27], [254, -3]], surface: 'dirtRoad', width: 4.6, traffic: 0.7, hedges: 'both' },
    { id: 'westFork', points: [[421, 395], [416, 404], [390, 492], [357, 604], [334, 689], [324, 723]], surface: 'dirtRoad', width: 4, traffic: 0.4, hedges: 'both', hedge: { height: 3.6 } },
    { id: 'northFork', points: [[523, 527], [518, 538], [504, 611], [492, 687], [484, 723]], surface: 'track', width: 3.4, traffic: 0.4, hedges: 'both' },
    { id: 'eastRoad', points: [[477, 473], [554, 420], [579, 423], [602, 421], [649, 386], [706, 350], [723, 338]], surface: 'dirtRoad', width: 4, traffic: 0.4, hedges: 'both' },
    // The good woman's lane, sunken, along the second plateau towards the west.
    { id: 'goodWomanLane', points: [[-3, 234], [46, 246], [92, 243], [128, 205], [159, 183], [194, 164], [250, 140], [310, 124]], surface: 'mud', width: 3.6, traffic: 0.3, sunken: 1.3, hedges: 'both', hedge: { height: 3.6, trees: 10 } },
    { id: 'valetteRoad', points: [[-3, 574], [48, 577], [128, 579], [216, 589], [290, 600], [357, 604]], surface: 'dirtRoad', width: 3.8, traffic: 0.4, hedges: 'both' },
    { id: 'eastPath', points: [[579, 423], [569, 409], [509, 294], [466, 210], [439, 121], [430, 66], [410, 31], [401, -3]], surface: 'mud', width: 3, traffic: 0.2, sunken: 1.2, hedges: 'both', hedge: { height: 3.6, trees: 10 }, vehicles: false },
  ],
  lines: [
    // Hedges run along the foot of the edges, on the far side as the attacker comes: he looks over the edge and stands in front of them.
    { id: 'edge1Hedge', points: [[352, 560], [410, 508], [464, 462]], height: 3.2 },
    { id: 'edge1HedgeEast', points: [[490, 452], [560, 410]], height: 3.2 },
    { id: 'edge2Hedge', points: [[160, 610], [210, 530], [280, 450], [352, 390], [398, 366]], height: 3.4 },
    { id: 'edge2HedgeEast', points: [[414, 358], [480, 320], [520, 306]], height: 3.4 },
    { id: 'edge2HedgeFar', points: [[530, 304], [610, 278], [720, 256]], height: 3.4 },
    { id: 'edge3Hedge', points: [[0, 506], [70, 424], [150, 352], [240, 292], [350, 246]], height: 3.4 },
    { id: 'edge3HedgeEast', points: [[352, 246], [420, 210], [462, 196]], height: 3.4 },
    { id: 'edge3HedgeFar', points: [[472, 190], [560, 152], [640, 130], [720, 120]], height: 3.4 },
    { id: 'edge4Hedge', points: [[118, 210], [80, 236]], height: 3 },
    { id: 'southHedge', points: [[190, 150], [240, 100], [286, 74]], height: 3 },
    { id: 'southHedge2', points: [[300, 78], [370, 84], [432, 80]], height: 3 },
    // Across the plateaus: only a few hedges, so that the edges decide what one sees.
    { id: 'cross1', points: [[352, 560], [300, 512], [262, 470]], height: 3.2 },
    { id: 'cross2', points: [[300, 432], [262, 372], [226, 302]], height: 3.2 },
    { id: 'cross3', points: [[150, 352], [118, 290], [96, 246]], height: 3.2 },
    { id: 'cross4', points: [[452, 340], [424, 280], [398, 222]], height: 3.2 },
    { id: 'startHedge', points: [[506, 604], [560, 560], [620, 520], [720, 490]], height: 3.4 },
    { id: 'startHedge2', points: [[364, 640], [440, 634], [498, 640]], height: 3.4 },
    { id: 'farmWall', kind: 'stoneWall', straight: true, points: [[380, 352], [352, 368], [324, 352], [330, 322], [356, 308]], height: 1.7 },
    { id: 'valetteWall', kind: 'stoneWall', straight: true, points: [[166, 588], [164, 552], [206, 550], [208, 580]], height: 1.6 },
    { id: 'chapelWall', kind: 'stoneWall', straight: true, points: [[318, 118], [324, 150], [348, 144], [342, 110]], height: 1.3 },
    { id: 'wire2', kind: 'wire', straight: true, points: [[250, 498], [300, 450], [350, 406]] },
    { id: 'wire3', kind: 'wire', straight: true, points: [[160, 362], [240, 308]] },
  ],
  villages: [[[328, 300], [326, 370], [390, 380], [398, 300]]],
  // The plateaus themselves.
  open: [[[356, 556], [420, 600], [500, 540], [474, 476], [560, 414], [590, 400], [572, 330], [640, 270], [620, 200], [480, 192], [440, 130], [300, 170], [200, 190], [130, 214], [96, 246], [120, 300], [150, 352], [230, 300], [264, 372], [300, 432], [262, 470], [300, 512]]],
  divide: { largest: 5200, smallest: 1800 },
  mix: { pasture: 5, meadow: 2, orchard: 2.6, oldOrchard: 1.4, wheat: 1.6, cutHay: 1.2, crops: 1 },
  fields: [
    // Open tops between the edges and the hedges behind them.
    { at: [430, 540], use: 'pasture' }, { at: [340, 480], use: 'cutHay' }, { at: [260, 400], use: 'pasture' }, { at: [300, 280], use: 'wheat' }, { at: [220, 260], use: 'pasture' }, { at: [440, 280], use: 'cutHay' }, { at: [540, 250], use: 'pasture' }, { at: [560, 370], use: 'wheat' },
    { at: [250, 190], use: 'pasture' }, { at: [380, 190], use: 'meadow' },
  ],
  woods: [
    { outline: [[180, 40], [210, 30], [232, 60], [236, 100], [206, 128], [184, 100]], spacing: 5, kinds: ['oak', 'birch', 'oak'], bushes: 2 },
  ],
  patches: [
    // Grass inside the walls of the farm, corn outside.
    { outline: [[380, 350], [352, 366], [326, 351], [331, 323], [356, 309], [376, 328]], surface: 'grass', soft: 1, overCrops: true },
    { outline: [[334, 330], [352, 312], [368, 340], [350, 354]], surface: 'courtyard', soft: 1.5 },
    { outline: [[168, 556], [204, 554], [204, 578], [168, 580]], surface: 'courtyard', soft: 1.5 },
    { outline: [[628, 634], [648, 632], [656, 660], [640, 664]], surface: 'courtyard', soft: 2 },
    { outline: [[294, 652], [312, 654], [312, 680], [296, 682]], surface: 'shallowWater', soft: 1.5 },
  ],
  harm: { wrecked: 0.1, hit: 0.15 },
  buildings: [
    { id: 'crestFarm', kind: 'farmhouse', at: [358, 332], size: [17, 7], front: 236, damage: 0.45 },
    { id: 'crestBarn', kind: 'barn', at: [338, 346], size: [18, 8], front: 128, damage: 0.55 },
    { id: 'chapel', kind: 'church', at: [334, 130], size: [13, 7], front: 254, damage: 0.4 },
    { id: 'valetteHouse', kind: 'farmhouse', at: [186, 570], size: [17, 7], front: 180, damage: 0.25 },
    { id: 'valetteBarn', kind: 'barn', at: [174, 556], size: [14, 7], front: 4, damage: 0.3 },
    { id: 'emelieFarm', kind: 'farmhouse', at: [642, 652], size: [17, 7], front: 238, damage: 0.4 },
    { id: 'emelieBarn', kind: 'barn', at: [606, 648], size: [18, 8], front: 118, damage: 0.5 },
    { id: 'emelieHouse', kind: 'house', at: [566, 596], size: [12, 7], front: 128, damage: 0.45 },
    { id: 'southHouse', kind: 'house', at: [286, 36], size: [12, 7], front: 292, damage: 0.4 },
    { id: 'southHouse2', kind: 'house', at: [250, 60], size: [11, 7], front: 112, damage: 0.5 },
    { id: 'westHouse', kind: 'house', at: [62, 262], size: [12, 7], front: 192, damage: 0.3 },
    { id: 'eastFarm', kind: 'farmhouse', at: [668, 400], size: [16, 7], front: 208, damage: 0.3 },
    { id: 'eastBarn', kind: 'barn', at: [690, 386], size: [16, 8], front: 300, damage: 0.4 },
  ],
  gaps: [
    { at: [380, 534] }, { at: [430, 490], kind: 'hole' }, { at: [530, 428] }, { at: [240, 494] }, { at: [310, 424], kind: 'hole' }, { at: [380, 374], kind: 'hole' }, { at: [450, 337] }, { at: [570, 291] }, { at: [660, 268], kind: 'hole' },
    { at: [110, 388] }, { at: [200, 318], kind: 'hole' }, { at: [300, 266] }, { at: [390, 226], kind: 'hole' }, { at: [520, 170] }, { at: [660, 126] }, { at: [240, 104] }, { at: [400, 82] },
    { at: [560, 560] }, { at: [660, 508] }, { at: [430, 635] }, { at: [340, 346], kind: 'hole' }, { at: [336, 338], kind: 'hole' }, { at: [330, 147], kind: 'hole' },
  ],
  dugIn: [
    // Behind the hedges behind the edges.
    { at: [400, 504], long: 14 }, { at: [520, 420], long: 12 }, { at: [250, 470], long: 16 }, { at: [326, 398], long: 16 }, { at: [470, 316], long: 14 }, { at: [600, 270], long: 14 },
    { at: [100, 382], long: 14 }, { at: [200, 306], long: 16 }, { at: [300, 256], long: 14 }, { at: [410, 206], long: 14 }, { at: [560, 144], long: 14 },
  ],
  paths: [[[352, 322], [344, 334], [342, 342]], [[318, 128], [326, 128]]],
  rows: [{ line: [[296, 88], [262, 20]], kind: 'elm', every: 12 }, { line: [[600, 618], [640, 676]], kind: 'elm', every: 12 }],
  trees: [
    { at: [346, 326], kind: 'elm', crown: 4.4, height: 14 }, { at: [330, 142], kind: 'pine', crown: 2.6, height: 10 }, { at: [192, 562], kind: 'oak', crown: 4.6, height: 13 }, { at: [300, 300], kind: 'deadTree', crown: 3, height: 9 }, { at: [250, 236], kind: 'oak', crown: 4.4, height: 12 }, { at: [470, 560], kind: 'oak', crown: 4.6, height: 12 },
  ],
  props: [
    ['calvary', 432, 404, 220], ['signpost', 428, 390, 40], ['well', 344, 324], ['cart', 356, 346, 60], ['dungHeap', 334, 334], ['well', 184, 556], ['dungHeap', 200, 560], ['cart', 634, 640, 30], ['rubblePile', 578, 588],
    ['deadCow', 436, 548, 30], ['deadCow', 446, 540, 160], ['deadCow', 250, 396, 80], ['deadCow', 540, 256, 200], ['haystack', 346, 480], ['haystack', 360, 466], ['haystack', 436, 290], ['haystack', 452, 276], ['roller', 230, 250, 20],
    ['grave', 324, 146, 0], ['grave', 326.4, 146.6, 0], ['grave', 338, 118, 0], ['crate', 520, 640, 10], ['crate', 522, 642, 50], ['sandbags', 414, 362, 40], ['sandbags', 372, 286, 40], ['washingLine', 74, 274, 100], ['cart', 292, 62, 200], ['deadHorse', 448, 424, 40],
  ],
  shelled: [
    { at: [400, 470], radius: 100, craters: 60 }, { at: [340, 340], radius: 100, craters: 70 }, { at: [250, 280], radius: 90, craters: 44 }, { at: [560, 580], radius: 80, craters: 34 }, { at: [500, 330], radius: 80, craters: 28 }, { at: [330, 150], radius: 70, craters: 24 },
  ],
  places: [
    { id: 'crossroads', name: 'The three-way fork', at: [424, 398], radius: 26, value: 1 },
    { id: 'crest', name: 'The crest farm', at: [350, 334], radius: 30, value: 3 },
    { id: 'chapel-place', name: 'The chapel over the town', at: [326, 136], radius: 28, value: 2 },
    { id: 'valette', name: 'La Valette', at: [186, 566], radius: 28, value: 1 },
    { id: 'eastFarm-place', name: 'The eastern farm', at: [676, 392], radius: 28, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'Emélie', outline: [[326, 720], [338, 664], [372, 624], [430, 596], [484, 566], [526, 536], [572, 516], [630, 492], [720, 470], [720, 720]] },
    { role: 'defender', name: 'The hill', outline: [[0, 0], [720, 0], [720, 330], [650, 374], [600, 408], [554, 412], [480, 452], [410, 496], [350, 548], [310, 584], [200, 580], [100, 560], [0, 560]] },
    { role: 'defender', name: 'The road from Saint-Lô', outline: [[226, 0], [290, 0], [290, 24], [226, 24]] },
  ],
  views: [
    { name: 'far', at: [360, 360], width: 1140 }, { name: 'normal', at: [380, 380], width: 220 }, { name: 'close', at: [350, 334], width: 80 },
    { name: 'chapel', at: [320, 120], width: 130 }, { name: 'edge', at: [420, 510], width: 180 }, { name: 'emelie', at: [600, 620], width: 150 },
  ],
  approaches: [
    { name: 'Down the road from Emélie', path: [[587, 608], [523, 527], [477, 473], [421, 395], [404, 373], [372, 323]],
      drawback: 'The only quick way for tanks. On every edge a tank shows its belly and roof to a gun behind the next hedge', vehicles: true },
    { name: 'Edge by edge over the fields', path: [[500, 610], [470, 560], [430, 520], [400, 480], [350, 440], [320, 400], [340, 360]],
      drawback: 'Infantry can crawl up to each edge unseen, but beyond it lies the hedge with the enemy at forty metres, and there are four of them' },
    { name: 'The western fork and la Valette', path: [[480, 660], [440, 634], [370, 620], [357, 604], [290, 600], [216, 589], [150, 575], [180, 520], [220, 440], [280, 380], [330, 350]],
      drawback: 'Around the first two edges, but long, and la Valette must be taken on the way' },
    { name: 'The sunken path in the east', path: [[600, 540], [570, 470], [579, 423], [569, 409], [509, 294], [440, 290], [390, 310]],
      drawback: 'Hidden from the farm all the way down, but the path ends behind the enemy, where nobody can help' },
  ],
  longViews: [
    { name: 'The last edge, over Saint-Lô', from: [320, 170], radius: 70, eye: 1.6 },
    { name: 'Along the plateaus, from side to side', from: [500, 250], radius: 80 },
    { name: 'The southern slope', from: [420, 60], radius: 160 },
    { name: 'The north-western slope', from: [120, 640], radius: 170 },
    { name: 'The south-east', from: [650, 90], radius: 130 },
  ],
};

export const build = (): BattleMap => compose(plan);
