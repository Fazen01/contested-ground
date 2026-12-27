import { compose } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * The Martinville ridge, 15 July 1944. One ridge, three kinds of battle: see NOTES.md for sources, what is real and what is invented.
 * North is up. The Americans come from the east and fight along the ridge to the west: open slopes in the south, a deep road on the crest, thick hedges in the north.
 */
export const plan: MapPlan = {
  id: 'martinville', name: 'Martinville ridge', width: 800, height: 720, seed: 1507, season: 'summer',
  ground: {
    step: 40, base: 90, rough: 0.3,
    heights: [
      [130.0, 129.1, 128.0, 126.7, 125.2, 123.3, 121.8, 120.6, 119.0, 116.8, 114.6, 112.8, 111.8, 110.6, 107.9, 104.9, 102.8, 102.0, 103.3, 105.5, 106.7],
      [132.9, 132.4, 131.3, 129.9, 128.5, 127.1, 126.0, 125.0, 123.4, 121.3, 119.9, 119.7, 119.4, 117.8, 113.8, 109.9, 107.4, 106.4, 107.0, 107.6, 107.7],
      [134.5, 134.1, 133.5, 132.6, 131.5, 130.8, 130.7, 129.9, 127.8, 125.9, 125.0, 125.5, 126.1, 124.7, 120.5, 116.4, 113.2, 111.7, 112.4, 113.4, 113.6],
      [134.4, 134.6, 135.2, 135.1, 134.3, 134.1, 134.8, 135.1, 133.5, 131.6, 130.2, 130.0, 130.1, 129.1, 126.5, 123.4, 119.7, 117.0, 118.0, 119.9, 120.1],
      [133.7, 134.6, 136.1, 136.7, 136.4, 136.4, 137.8, 139.3, 138.8, 137.0, 135.3, 134.6, 134.0, 132.2, 130.3, 128.3, 124.5, 120.6, 121.7, 125.0, 125.9],
      [133.2, 134.6, 136.4, 137.1, 137.3, 138.3, 140.0, 141.4, 141.5, 140.2, 138.7, 138.2, 137.6, 135.8, 133.7, 131.5, 128.1, 123.8, 124.7, 129.2, 131.4],
      [132.1, 134.3, 136.2, 137.1, 138.0, 139.8, 141.2, 142.1, 142.6, 141.8, 140.6, 140.1, 139.7, 138.8, 137.3, 135.2, 132.1, 128.2, 128.2, 132.2, 134.9],
      [129.7, 133.1, 135.4, 136.7, 138.1, 139.8, 141.0, 142.4, 143.2, 142.6, 142.0, 141.6, 141.2, 140.8, 140.1, 138.9, 136.3, 132.6, 131.5, 134.1, 137.1],
      [126.4, 131.1, 133.7, 135.3, 137.0, 138.4, 140.0, 142.1, 143.0, 143.0, 143.3, 143.2, 142.5, 142.0, 141.7, 141.1, 139.3, 136.6, 135.0, 136.6, 139.3],
      [123.2, 128.6, 131.8, 133.9, 135.8, 137.2, 139.0, 140.8, 141.9, 142.8, 143.7, 144.0, 143.4, 142.7, 142.4, 142.2, 141.6, 140.7, 140.0, 140.4, 141.8],
      [119.9, 124.2, 128.3, 131.1, 133.5, 135.7, 137.7, 138.9, 140.0, 141.4, 142.6, 143.3, 143.6, 143.6, 143.5, 143.4, 143.3, 143.5, 143.7, 143.7, 144.1],
      [118.0, 119.2, 121.9, 125.1, 129.1, 133.1, 135.4, 136.0, 137.1, 139.0, 140.1, 141.0, 142.4, 144.0, 144.7, 144.5, 144.5, 145.1, 145.5, 145.5, 145.7],
      [116.5, 115.7, 115.6, 118.0, 123.5, 129.2, 131.7, 132.3, 133.4, 135.4, 136.8, 137.9, 139.3, 141.4, 143.4, 144.4, 145.2, 146.1, 146.7, 146.9, 147.0],
      [114.3, 112.8, 111.4, 113.4, 119.3, 125.1, 127.5, 127.9, 128.8, 130.9, 133.2, 134.9, 135.6, 136.9, 139.8, 142.6, 144.6, 146.0, 147.1, 147.7, 147.6],
      [111.8, 110.1, 108.7, 111.2, 117.0, 121.8, 122.8, 122.6, 123.9, 126.3, 129.1, 131.4, 131.9, 132.8, 135.8, 139.4, 142.2, 143.8, 145.2, 145.9, 145.8],
      [108.5, 107.2, 106.8, 110.2, 115.3, 118.6, 118.1, 116.7, 118.2, 121.3, 124.8, 127.2, 127.8, 129.1, 132.0, 135.0, 137.6, 139.4, 140.5, 140.9, 141.6],
      [104.2, 104.4, 105.6, 109.1, 113.0, 115.3, 114.3, 111.8, 112.5, 116.0, 119.8, 122.4, 123.2, 125.2, 128.1, 129.6, 131.9, 133.9, 134.1, 134.1, 135.9],
      [100.3, 102.6, 104.9, 107.5, 110.5, 112.2, 111.6, 108.9, 108.0, 110.6, 114.0, 115.6, 116.1, 118.4, 120.6, 121.6, 124.6, 127.4, 127.8, 128.7, 132.1],
      [94.4, 97.9, 101.1, 103.8, 106.9, 109.0, 109.3, 107.0, 104.5, 106.0, 109.0, 108.6, 107.4, 109.4, 112.3, 115.5, 120.0, 123.4, 125.2, 128.1, 132.6],
    ],
  },
  roads: [
    // The three ways: on the crest, on the northern side, on the southern side.
    { id: 'crestRoadEast', points: [[803, 484], [759, 477], [743, 475], [692, 468], [640, 456], [588, 446], [548, 441]], surface: 'dirtRoad', width: 4.2, traffic: 0.7, hedges: 'both', hedge: { height: 2.8 } },
    { id: 'crestRoadMiddle', points: [[548, 441], [512, 435], [424, 418], [375, 403], [320, 374], [269, 347]], surface: 'mud', width: 4, traffic: 0.7, sunken: 1.3, hedges: 'both', hedge: { height: 3.6, trees: 11 } },
    { id: 'crestRoadWest', points: [[269, 347], [190, 297], [149, 271], [100, 240], [48, 203], [0, 169], [-4, 166]], surface: 'dirtRoad', width: 4.2, traffic: 0.6, hedges: 'both', hedge: { height: 2.8 } },
    { id: 'northLane', points: [[803, 617], [736, 585], [684, 576], [646, 560], [596, 539], [567, 525], [532, 502], [510, 480], [500, 460], [498, 433]], surface: 'track', width: 3, traffic: 0.3, sunken: 0.9, hedges: 'both', hedge: { height: 3.4, trees: 10 }, vehicles: false },
    { id: 'southLane', points: [[759, 477], [745, 450], [712, 405], [676, 358], [641, 312], [634, 240], [633, 177], [608, 163], [581, 152], [497, 109], [450, 88], [404, 68]], surface: 'track', width: 3.4, traffic: 0.4 },
    { id: 'slopeLane', points: [[269, 347], [300, 286], [343, 201], [356, 152], [360, 100], [363, 62]], surface: 'track', width: 3.4, traffic: 0.3, sunken: 0.8, hedges: 'both', hedge: { height: 3.6, trees: 9 } },
    { id: 'crossRoadNorth', points: [[-3, 436], [22, 385], [42, 343], [72, 292], [100, 240]], surface: 'dirtRoad', width: 4, traffic: 0.5, hedges: 'both' },
    { id: 'crossRoadSouth', points: [[100, 240], [155, 144], [179, 97], [212, 46], [228, 29], [242, -3]], surface: 'dirtRoad', width: 4, traffic: 0.5, hedges: 'both' },
    { id: 'lowerLane', points: [[228, 29], [260, 36], [297, 41], [326, 51], [363, 60], [404, 68]], surface: 'dirtRoad', width: 3.8, traffic: 0.4 },
    { id: 'farmTrack', points: [[608, 163], [614, 110], [624, 66], [640, 50], [655, 46]], surface: 'track', width: 3.2, traffic: 0.3 },
    { id: 'spurTrack', points: [[190, 297], [214, 350], [228, 420], [229, 474], [212, 537], [206, 609], [198, 640]], surface: 'track', width: 3.2, traffic: 0.2, hedges: 'left' },
  ],
  lines: [
    // The fields lie across the ridge, so the attack meets one hedge after the other.
    { id: 'startSouth', points: [[700, 462], [704, 420], [716, 330], [712, 240], [724, 150]], height: 3 },
    { id: 'startNorth', points: [[694, 474], [690, 530], [692, 572]], height: 3.2 },
    { id: 'startNorth2', points: [[688, 580], [700, 650], [690, 720]], height: 3.2 },
    { id: 'southHedge1', kind: 'hedge', points: [[606, 442], [600, 370], [606, 300], [596, 220], [590, 166]], height: 1.2, width: 1.3, trees: 0.6 },
    { id: 'southHedge2', kind: 'fence', points: [[500, 428], [506, 350], [494, 270], [480, 190], [474, 104]] },
    { id: 'southDitch', kind: 'ditch', points: [[504, 410], [510, 350], [498, 270], [484, 190]], width: 1.6, height: 0.8 },
    { id: 'southHedge3', kind: 'hedge', points: [[400, 405], [410, 330], [392, 250], [384, 160], [376, 78]], height: 1.3, width: 1.3, trees: 0.8 },
    { id: 'southHedge4', points: [[196, 292], [220, 220], [240, 150], [262, 44]], height: 3.2 },
    { id: 'northHedge1', points: [[612, 456], [616, 500], [606, 536]], height: 3.6 },
    { id: 'northHedge1b', points: [[600, 548], [606, 620], [590, 720]], height: 3.4 },
    { id: 'northHedge2', points: [[516, 444], [522, 484]], height: 3.6 },
    { id: 'northHedge2b', points: [[508, 490], [500, 570], [488, 680], [494, 720]], height: 3.6 },
    { id: 'northHedge3', points: [[396, 414], [386, 480], [394, 560], [376, 680]], height: 3.6 },
    { id: 'northHedge4', points: [[300, 370], [290, 440], [306, 520], [300, 660]], height: 3.6 },
    { id: 'northHedge5', points: [[150, 278], [140, 360], [124, 440], [118, 530], [100, 640]], height: 3.4 },
    // Along the slopes.
    { id: 'southContour1', points: [[704, 262], [660, 268], [644, 268]], height: 2.6 },
    { id: 'southContour2', kind: 'fence', points: [[600, 330], [550, 326], [504, 336]] },
    { id: 'southContour3', kind: 'fence', points: [[494, 268], [440, 256], [392, 250], [332, 238]] },
    { id: 'northContour1', points: [[690, 640], [640, 632], [604, 628]], height: 3.2 },
    { id: 'northContour2', points: [[504, 560], [450, 566], [394, 558], [304, 520]], height: 3.4 },
    { id: 'browTrench1', kind: 'trench', straight: true, points: [[428, 206], [444, 209]] },
    { id: 'browTrench2', kind: 'trench', straight: true, points: [[500, 206], [516, 208]] },
    { id: 'farmWall', kind: 'stoneWall', straight: true, points: [[436, 432], [434, 456], [486, 462], [488, 440]], height: 1.6 },
    { id: 'martinWall1', kind: 'stoneWall', straight: true, points: [[606, 452], [610, 478], [604, 496]], height: 1.5 },
    { id: 'martinWall2', kind: 'stoneWall', straight: true, points: [[546, 432], [544, 412], [594, 416], [597, 438]], height: 1.5 },
    { id: 'longBarnWall', kind: 'stoneWall', straight: true, points: [[164, 440], [166, 408], [180, 400]], height: 1.6 },
    { id: 'brook', kind: 'stream', points: [[684, 0], [690, 60], [684, 130], [690, 200], [688, 244]], curved: true, width: 1.2, height: 0.5 },
  ],
  streets: [
    { id: 'lower', line: [[244, 38], [297, 46], [325, 56], [360, 64.5]], side: 'left', front: [9, 14], deep: [6.5, 7.5], between: [4, 12], empty: 0.15, damage: [0.1, 0.6], plot: 24 },
    { id: 'lowerS', line: [[296, 36], [327, 46], [364, 55], [402, 62.5]], side: 'right', front: [9, 14], deep: [6.5, 7.5], between: [6, 16], empty: 0.25, damage: [0.1, 0.6], plot: 22 },
  ],
  villages: [[[538, 408], [536, 456], [550, 490], [606, 504], [644, 480], [642, 440], [604, 410]], [[430, 424], [430, 464], [490, 466], [492, 436]], [[232, 16], [236, 60], [320, 76], [410, 86], [412, 52], [330, 28]]],
  // The southern face: no hedge banks between the crest and the foot of the slope.
  open: [[[278, 338], [380, 396], [500, 424], [600, 438], [700, 456], [704, 420], [700, 390], [640, 310], [630, 180], [500, 114], [410, 76], [372, 74], [362, 150], [348, 210], [306, 290]]],
  divide: { largest: 5400, smallest: 1800 },
  mix: { pasture: 5, meadow: 2.4, orchard: 2.4, oldOrchard: 1.4, wheat: 1.2, cutHay: 1, crops: 0.8 },
  fields: [
    // The southern face: open fields, one orchard.
    { at: [650, 400], use: 'cutHay' }, { at: [560, 380], use: 'orchard' }, { at: [550, 270], use: 'wheat' }, { at: [450, 340], use: 'pasture' }, { at: [440, 180], use: 'cutHay' }, { at: [540, 190], use: 'pasture' },
    { at: [350, 320], use: 'meadow' }, { at: [372, 200], use: 'pasture' }, { at: [280, 190], use: 'wheat' }, { at: [670, 180], use: 'pasture' },
    { at: [650, 500], use: 'pasture' }, { at: [560, 490], use: 'oldOrchard' }, { at: [340, 450], use: 'pasture' }, { at: [250, 470], use: 'pasture' },
  ],
  woods: [
    { outline: [[16, 720], [30, 690], [70, 668], [140, 690], [230, 686], [296, 664], [330, 690], [380, 694], [430, 712], [430, 720]], spacing: 5, kinds: ['oak', 'birch', 'oak', 'willow'], bushes: 2.4 },
    { outline: [[676, 200], [700, 206], [706, 150], [700, 60], [712, 0], [676, 0], [680, 70], [672, 140]], spacing: 5, kinds: ['willow', 'willow', 'oak', 'birch'], bushes: 2.6 },
  ],
  patches: [
    { outline: [[552, 456], [604, 456], [602, 480], [576, 484], [554, 478]], surface: 'courtyard', soft: 1.5 },
    { outline: [[552, 416], [592, 420], [592, 434], [552, 432]], surface: 'courtyard', soft: 1.5 },
    { outline: [[438, 432], [482, 440], [482, 458], [438, 454]], surface: 'courtyard', soft: 1.5 },
    { outline: [[172, 424], [206, 414], [214, 430], [180, 446]], surface: 'courtyard', soft: 2 },
    { outline: [[158, 38], [204, 42], [196, 72], [160, 74]], surface: 'courtyard', soft: 2 },
    { outline: [[624, 18], [660, 24], [664, 60], [634, 54]], surface: 'courtyard', soft: 2 },
    { outline: [[20, 576], [54, 562], [58, 586], [28, 600]], surface: 'courtyard', soft: 2 },
  ],
  harm: { wrecked: 0.22, hit: 0.15 },
  buildings: [
    // Martinville: a handful of farms at the bend of the road.
    { id: 'martinFarm', kind: 'farmhouse', at: [590, 459], size: [17, 7], front: 190, damage: 0.45 },
    { id: 'martinBarn', kind: 'barn', at: [561, 468], size: [18, 8], front: 100, damage: 0.6 },
    { id: 'martinHouse', kind: 'house', at: [592, 488], size: [13, 7], front: 170, damage: 0.35 },
    { id: 'martinSouth', kind: 'farmhouse', at: [568, 432], size: [15, 7], front: 8, damage: 0.7 },
    { id: 'martinSouthBarn', kind: 'barn', at: [588, 424], size: [13, 7], front: 280, damage: 0.5 },
    { id: 'martinEast', kind: 'house', at: [628, 465], size: [12, 7], front: 190, damage: 0.4 },
    // The farm in the middle of the ridge.
    { id: 'crestFarm', kind: 'farmhouse', at: [470, 444], size: [16, 7], front: 190, damage: 0.35 },
    { id: 'crestBarn', kind: 'barn', at: [445, 443], size: [18, 8], front: 102, damage: 0.4 },
    // A field barn on the brow of the southern slope. From here one sees the whole open shoulder.
    { id: 'browBarn', kind: 'barn', at: [452, 188], size: [13, 7], front: 4, damage: 0.45 },
    // The long barn on the northern spur.
    { id: 'longBarn', kind: 'barn', at: [196, 440], size: [30, 9], front: 335, storeys: 2, damage: 0.25 },
    { id: 'longBarnHouse', kind: 'farmhouse', at: [184, 414], size: [15, 7], front: 330, damage: 0.3 },
    { id: 'southFarm1', kind: 'manor', at: [172, 34], size: [20, 8], front: 6, damage: 0.15 },
    { id: 'southFarm2', kind: 'barn', at: [156, 58], size: [20, 8], front: 94, damage: 0.2 },
    { id: 'southFarm3', kind: 'barn', at: [172, 78], size: [16, 7], front: 184, damage: 0.2 },
    { id: 'valleyFarm', kind: 'farmhouse', at: [640, 20], size: [17, 7], front: 8, damage: 0.2 },
    { id: 'valleyBarn', kind: 'barn', at: [668, 44], size: [20, 8], front: 280, damage: 0.3 },
    { id: 'westHouse', kind: 'house', at: [58, 366], size: [13, 7.5], front: 242, damage: 0.2 },
    { id: 'westHouse2', kind: 'house', at: [150, 296], size: [12, 7], front: 148, damage: 0.35 },
    { id: 'northFarm', kind: 'farmhouse', at: [30, 594], size: [16, 7], front: 160, damage: 0.2 },
    { id: 'northFarmBarn', kind: 'barn', at: [56, 568], size: [18, 8], front: 250, damage: 0.2 },
    { id: 'eastHouse', kind: 'house', at: [726, 488], size: [13, 7], front: 188, damage: 0.25 },
    { id: 'eastFarm', kind: 'farmhouse', at: [776, 690], size: [16, 7], front: 180, damage: 0.15 },
    { id: 'eastFarmBarn', kind: 'barn', at: [756, 706], size: [18, 8], front: 92, damage: 0.2 },
  ],
  gaps: [
    // Across the ridge: only a few places, and everybody knows them.
    { at: [660, 462] }, { at: [660, 454] }, { at: [536, 446], kind: 'hole' }, { at: [536, 434], kind: 'hole' }, { at: [410, 420], kind: 'hole' }, { at: [412, 408], kind: 'hole' }, { at: [330, 384] }, { at: [336, 376] }, { at: [226, 326] }, { at: [232, 318] },
    { at: [604, 400] }, { at: [602, 250], kind: 'hole' }, { at: [504, 390], kind: 'hole' }, { at: [484, 210] }, { at: [405, 360], kind: 'hole' }, { at: [388, 200] }, { at: [230, 190] },
    { at: [614, 510], kind: 'hole' }, { at: [604, 590] }, { at: [509, 462], kind: 'hole' }, { at: [502, 540] }, { at: [388, 460] }, { at: [388, 600], kind: 'hole' }, { at: [294, 410] }, { at: [304, 580] }, { at: [132, 400] },
    { at: [712, 300] }, { at: [702, 440], kind: 'hole' }, { at: [691, 510] }, { at: [696, 620] }, { at: [576, 418], kind: 'hole' }, { at: [606, 466], kind: 'hole' }, { at: [460, 460], kind: 'hole' },
  ],
  dugIn: [
    { at: [600, 400], long: 14 }, { at: [600, 270], long: 14 }, { at: [608, 512], long: 12 }, { at: [596, 600], long: 14 },
    { at: [498, 380], long: 16 }, { at: [604, 260], long: 14 }, { at: [500, 530], long: 14 },
    { at: [402, 330], long: 14 }, { at: [384, 520], long: 14 }, { at: [292, 480], long: 14 }, { at: [234, 190], long: 14 }, { at: [394, 320], long: 14 }, { at: [380, 150], long: 14 }, { at: [134, 330], long: 14 },
  ],
  paths: [[[578, 476], [584, 484], [600, 500]], [[560, 420], [570, 424], [584, 418]], [[456, 454], [470, 450]]],
  rows: [{ line: [[40, 196], [92, 234]], kind: 'elm', every: 11 }, { line: [[760, 484], [796, 490]], kind: 'elm', every: 10 }],
  trees: [
    { at: [580, 474], kind: 'elm', crown: 4.4, height: 13 }, { at: [456, 452], kind: 'oak', crown: 4.6, height: 13 }, { at: [206, 420], kind: 'elm', crown: 4.4, height: 14 }, { at: [180, 56], kind: 'oak', crown: 5, height: 14 }, { at: [650, 36], kind: 'elm' },
  ],
  props: [
    ['calvary', 108, 248, 120], ['signpost', 92, 230, 40], ['cart', 572, 462, 60], ['cart', 536, 452, 80], ['deadHorse', 520, 443, 100], ['deadHorse', 656, 464, 80], ['deadHorse', 352, 402, 70], ['cart', 336, 370, 60],
    ['well', 576, 466], ['dungHeap', 554, 482], ['trough', 580, 426, 0], ['woodpile', 602, 474, 0], ['well', 462, 451], ['dungHeap', 478, 454], ['cart', 188, 428, 140], ['logPile', 206, 430, 60], ['well', 176, 52], ['cart', 190, 64, 30],
    ['deadCow', 660, 390, 30], ['deadCow', 668, 400, 160], ['deadCow', 446, 330, 90], ['deadCow', 250, 460, 10], ['haystack', 660, 380], ['haystack', 440, 190], ['haystack', 420, 210], ['haystack', 700, 380], ['hayWagon', 640, 400, 100],
    ['grave', 720, 500, 0], ['grave', 722.4, 500, 0], ['grave', 724.8, 500, 0], ['crate', 738, 496, 10], ['crate', 740, 497, 50], ['washingLine', 320, 74, 100], ['sandbags', 544, 447, 270], ['sandbags', 434, 427, 260], ['dungHeap', 648, 32], ['cart', 40, 580, 60],
  ],
  shelled: [
    { at: [580, 440], radius: 90, craters: 70 }, { at: [480, 420], radius: 80, craters: 46 }, { at: [640, 330], radius: 90, craters: 36 }, { at: [560, 560], radius: 90, craters: 30 }, { at: [380, 380], radius: 90, craters: 30 }, { at: [480, 190], radius: 70, craters: 18 }, { at: [180, 300], radius: 90, craters: 20 },
  ],
  places: [
    { id: 'crossroads', name: 'The western crossroads', at: [104, 244], radius: 30, value: 1 },
    { id: 'martinville-place', name: 'Martinville', at: [580, 452], radius: 36, value: 2 },
    { id: 'crestFarm-place', name: 'The crest farm', at: [460, 438], radius: 32, value: 3 },
    { id: 'brow', name: 'The brow', at: [456, 202], radius: 28, value: 2 },
    { id: 'longBarn-place', name: 'The long barn', at: [194, 428], radius: 28, value: 1 },
    { id: 'lowerHamlet', name: 'The lower hamlet', at: [330, 50], radius: 36, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'The eastern ridge', outline: [[722, 130], [800, 100], [800, 720], [696, 720], [704, 650], [694, 580], [696, 530], [702, 470], [710, 420], [722, 330], [718, 240]] },
    { role: 'defender', name: 'The ridge to Saint-Lô', outline: [[0, 0], [560, 0], [588, 100], [586, 160], [592, 220], [602, 300], [596, 370], [602, 440], [612, 480], [602, 536], [596, 560], [602, 620], [586, 720], [0, 720]] },
    { role: 'defender', name: 'The road from Saint-Lô', outline: [[0, 130], [28, 150], [28, 220], [0, 200]] },
  ],
  views: [
    { name: 'far', at: [400, 360], width: 1180 }, { name: 'normal', at: [540, 420], width: 220 }, { name: 'close', at: [578, 456], width: 80 },
    { name: 'crossroads', at: [110, 244], width: 130 }, { name: 'barn', at: [200, 440], width: 130 }, { name: 'hamlet', at: [330, 60], width: 150 }, { name: 'south', at: [600, 280], width: 220 }, { name: 'north', at: [560, 560], width: 200 },
  ],
  approaches: [
    { name: 'The road on the crest', path: [[743, 475], [692, 468], [588, 446], [512, 435], [424, 418], [375, 403], [269, 347], [190, 297], [104, 244]],
      drawback: 'The best way for tanks, and deep enough to hide in, but every bend has its gun and both slopes can shell it', vehicles: true },
    { name: 'The overgrown north', path: [[736, 585], [684, 576], [596, 539], [532, 502], [510, 480], [450, 490], [340, 470], [250, 420], [200, 330], [150, 290]],
      drawback: 'Nobody sees you, but you see nobody: behind every hedge a machine gun can wait at twenty metres, and a tank has to find its way from gate to gate' },
    { name: 'The open south', path: [[712, 405], [676, 358], [641, 312], [560, 300], [500, 300], [440, 300], [340, 290], [240, 270], [150, 230]],
      drawback: 'Room to spread out and to use tanks, but the posts on the brow, by the field barn, see every man on it', vehicles: true },
    { name: 'Down through the valley to the lower hamlet', path: [[700, 200], [640, 170], [581, 152], [497, 109], [404, 68], [330, 50], [230, 60], [170, 120], [110, 232]],
      drawback: 'Comes up under the brow, where its posts cannot see, but it leads away from the ridge, and the way back up is steep and open' },
  ],
  longViews: [
    { name: 'The brow over the open slope', from: [466, 200], radius: 60, eye: 1.2 },
    { name: 'The lower hamlet up the open slope', from: [372, 72], radius: 60, eye: 4.2 },
    { name: 'The southern face is open', from: [530, 290], radius: 210 },
    { name: 'The southern slope in the west', from: [240, 180], radius: 130 },
    { name: 'Down into the northern valley', from: [260, 590], radius: 160 },
    { name: 'The valley head in the south-east', from: [700, 200], radius: 110 },
  ],
};

export const build = (): BattleMap => compose(plan);
