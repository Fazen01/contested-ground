import { compose } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * Hill 192, 11 July 1944. The hill looks at you: see NOTES.md for sources, what is real and what is invented.
 * North is up. The Americans start in the north and climb towards the south-east.
 */
export const plan: MapPlan = {
  id: 'hill192', name: 'Hill 192', width: 720, height: 760, seed: 192, season: 'summer',
  ground: {
    step: 40, base: 135, rough: 0.35,
    heights: [
      [172.5, 173.4, 175.3, 177.9, 180.1, 181.9, 183.8, 186.1, 187.9, 188.6, 188.5, 187.8, 187.0, 186.3, 185.1, 183.7, 182.8, 181.9, 180.6],
      [171.4, 172.3, 174.0, 176.2, 178.0, 179.6, 181.8, 184.5, 186.9, 188.2, 188.8, 188.8, 188.4, 188.1, 187.4, 186.4, 185.5, 184.8, 184.2],
      [170.0, 171.0, 172.4, 173.7, 175.1, 176.7, 179.1, 182.2, 185.3, 187.5, 188.7, 189.4, 189.7, 189.7, 189.2, 188.4, 187.8, 187.6, 187.5],
      [168.3, 169.0, 169.6, 170.3, 171.6, 173.2, 175.4, 178.8, 182.8, 185.9, 187.8, 189.3, 190.7, 191.0, 190.3, 189.6, 189.7, 190.2, 190.5],
      [166.4, 166.7, 166.8, 167.4, 168.7, 170.0, 171.9, 175.4, 180.1, 183.8, 186.2, 188.6, 190.9, 191.7, 190.9, 190.4, 191.1, 191.9, 192.6],
      [164.3, 164.3, 164.3, 164.9, 166.1, 167.3, 169.3, 173.0, 177.9, 181.8, 184.5, 187.4, 190.3, 191.4, 191.1, 191.0, 191.6, 192.2, 192.7],
      [161.8, 161.7, 161.4, 161.8, 162.9, 164.2, 166.7, 170.8, 175.5, 179.6, 182.6, 185.4, 187.8, 189.1, 189.8, 190.3, 190.9, 191.3, 191.2],
      [158.4, 158.4, 157.8, 158.0, 159.2, 160.9, 163.9, 168.3, 172.9, 176.8, 180.0, 182.6, 184.4, 185.9, 187.3, 188.5, 189.6, 190.1, 189.9],
      [155.1, 155.2, 154.3, 154.3, 155.8, 158.1, 161.5, 165.9, 170.0, 173.6, 176.7, 179.3, 181.2, 183.2, 185.3, 186.9, 188.1, 188.9, 188.8],
      [152.5, 152.6, 151.7, 151.8, 153.7, 156.4, 159.9, 163.9, 167.4, 170.5, 173.3, 176.0, 178.4, 181.1, 183.8, 185.9, 187.0, 187.3, 187.1],
      [149.8, 150.4, 150.5, 151.5, 153.7, 156.0, 159.0, 162.6, 165.8, 168.4, 170.9, 173.3, 175.9, 178.9, 182.1, 184.8, 185.7, 185.3, 185.0],
      [147.2, 148.9, 150.8, 152.7, 154.8, 156.6, 158.7, 161.8, 165.0, 167.2, 169.0, 171.1, 173.6, 176.4, 179.3, 182.0, 182.9, 182.7, 182.7],
      [145.4, 148.5, 151.4, 153.6, 155.6, 157.1, 158.7, 161.0, 163.7, 165.5, 166.7, 168.4, 170.6, 172.6, 174.8, 177.1, 178.5, 179.1, 179.9],
      [144.9, 148.5, 151.3, 153.2, 154.9, 156.5, 157.9, 159.6, 161.6, 163.3, 164.4, 165.4, 166.8, 168.1, 169.8, 171.9, 173.7, 175.1, 176.7],
      [145.4, 148.4, 150.6, 152.3, 153.7, 155.0, 156.3, 157.6, 159.2, 161.2, 162.5, 162.5, 162.8, 163.9, 165.9, 167.9, 169.5, 170.8, 172.1],
      [145.9, 148.1, 150.0, 151.8, 152.8, 153.5, 154.3, 155.2, 156.4, 158.5, 159.8, 159.1, 158.7, 160.1, 162.4, 164.1, 164.6, 164.6, 165.1],
      [145.4, 147.6, 149.3, 150.9, 151.6, 151.6, 151.6, 151.7, 152.5, 154.3, 155.6, 155.0, 154.6, 155.7, 157.7, 158.7, 158.1, 156.8, 156.9],
      [143.5, 146.3, 147.8, 149.1, 149.6, 149.1, 148.1, 147.5, 148.0, 149.6, 150.9, 150.9, 150.5, 150.9, 152.2, 152.5, 151.1, 149.5, 149.5],
      [140.4, 143.8, 145.7, 146.9, 147.2, 146.5, 145.3, 144.3, 144.3, 145.4, 146.6, 147.1, 146.6, 146.3, 146.8, 146.9, 145.9, 144.6, 144.2],
      [137.2, 140.9, 143.1, 144.5, 144.7, 144.0, 143.0, 141.9, 141.1, 141.2, 142.1, 142.8, 142.5, 142.0, 142.1, 142.4, 142.5, 141.8, 140.8],
    ],
    folds: [
      // The draw that leads up to Cloville, and the wet fold from Cloville up to the small wood.
      { path: [[70, 650], [98, 565], [122, 505], [120, 445], [104, 398]], depth: 2.6, width: 34 },
      { path: [[395, 268], [332, 270], [272, 292], [216, 326], [168, 340], [110, 338], [40, 344]], depth: 3.4, width: 36 },
    ],
  },
  roads: [
    { id: 'parcRoad', points: [[157, 762], [125, 715], [64, 602], [46, 548], [40, 500], [38, 462], [46, 430], [94, 383]], surface: 'dirtRoad', width: 4, traffic: 0.7, hedges: 'both' },
    { id: 'westRoad', points: [[46, 430], [22, 436], [-2, 440]], surface: 'dirtRoad', width: 3.6, traffic: 0.4, hedges: 'both' },
    { id: 'georgesRoad', points: [[94, 383], [119, 381], [221, 391], [328, 406], [371, 418], [481, 447], [523, 468], [586, 499], [603, 519], [610, 545], [611, 565], [622, 577], [645, 580], [722, 583]], surface: 'dirtRoad', width: 4.2, traffic: 0.6, hedges: 'both', hedge: { height: 2.3 } },
    { id: 'soulaireRoad', points: [[94, 383], [86, 370], [68, 352], [64, 330], [80, 285], [94, 236], [88, 185], [83, 137], [78, 80], [79, 43], [94, -2]], surface: 'dirtRoad', width: 4, traffic: 0.7, hedges: 'both', hedge: { height: 2.4 } },
    { id: 'hollowLane', points: [[603, 519], [611, 500], [614, 470], [615, 448], [610, 424], [596, 410], [583, 398], [577, 378], [570, 350], [563, 322]], surface: 'mud', width: 3.4, traffic: 0.3, sunken: 1.5, hedges: 'both', hedge: { width: 3.6, height: 3.8, trees: 11 } },
    { id: 'crestTrack', points: [[563, 322], [554, 280], [548, 235], [538, 190], [518, 130], [505, 62], [500, -2]], surface: 'track', width: 3.2, traffic: 0.3, hedges: 'right' },
    { id: 'northTrack', points: [[101, 670], [150, 664], [205, 660], [290, 668], [345, 655], [430, 662], [520, 668], [590, 650], [634, 620], [645, 580]], surface: 'track', width: 3.4, traffic: 0.8, hedges: 'left' },
    { id: 'middleLane', points: [[345, 655], [340, 610], [346, 560], [343, 500], [350, 455], [348, 411]], surface: 'track', width: 3.2, traffic: 0.4, sunken: 0.8, hedges: 'both' },
    { id: 'parcYardLane', points: [[131, 725], [150, 717], [176, 716]], surface: 'track', width: 3.2, traffic: 0.6 },
    { id: 'tailleLane', points: [[588, 501], [578, 478], [571, 456], [562, 436]], surface: 'track', width: 3.2, traffic: 0.4 },
    { id: 'carosserieLane', points: [[634, 620], [660, 640], [690, 656]], surface: 'track', width: 3.2, traffic: 0.5 },
  ],
  lines: [
    // North of the road: the American front hedge and the German outpost hedge, with no man's land between them.
    { id: 'startHedge', points: [[62, 590], [140, 577], [232, 592], [338, 584], [432, 598], [530, 612], [640, 598]] },
    { id: 'outpostHedge', points: [[42, 505], [112, 500], [188, 479], [252, 494], [342, 505], [430, 522], [520, 536], [607, 548]], height: 3 },
    { id: 'cornerHedge', points: [[188, 479], [199, 432], [204, 392]], height: 4.2, width: 3.8 },
    { id: 'drawHedge', points: [[112, 500], [98, 452], [92, 400]], height: 3.4 },
    // Up the hill. They follow the contours, as the fields do.
    { id: 'firstHedge', points: [[70, 312], [160, 318], [232, 332]], height: 3.5 },
    { id: 'firstHedgeEast', points: [[232, 332], [302, 352], [366, 412]], height: 3.4 },
    { id: 'secondHedge', points: [[94, 215], [170, 238], [246, 262]], height: 3.5 },
    { id: 'secondHedgeEast', points: [[246, 262], [330, 312], [440, 372], [530, 398], [596, 412]], height: 2.6 },
    { id: 'fourFieldsHedge', points: [[452, 438], [440, 372], [424, 292]], height: 4 },
    { id: 'thirdHedge', points: [[86, 130], [160, 150], [240, 182], [322, 232], [372, 276], [424, 290], [492, 322], [568, 342]], height: 2.5 },
    { id: 'crestHedge', points: [[80, 58], [170, 70], [262, 104], [345, 158], [424, 200], [500, 238], [550, 254]], height: 3.6, trees: 3 },
    { id: 'backHedge', points: [[196, 0], [300, 42], [400, 94], [470, 128], [518, 134]] },
    // Around la Taille, the farm on the shoulder.
    { id: 'tailleWest', points: [[522, 466], [516, 430], [512, 394]], height: 3 },
    { id: 'tailleGarden', kind: 'stoneWall', straight: true, points: [[540, 477], [543, 458], [560, 461], [566, 470]], height: 1.4 },
    { id: 'tailleYard', kind: 'stoneWall', straight: true, points: [[539, 419], [536, 412], [577, 418]], height: 1.6 },
    // Around the big wood behind the top.
    { id: 'woodNorth', points: [[540, 172], [590, 166], [650, 196], [720, 228]], trees: 8 },
    { id: 'woodSouth', points: [[590, 166], [655, 110], [720, 62]], trees: 8 },
    { id: 'eastHedge', points: [[612, 440], [660, 430], [720, 446]] },
    { id: 'eastHedge2', points: [[572, 340], [640, 330], [720, 338]] },
    // Yards and gardens in Cloville. Walls and house fronts at the street instead of hedge banks.
    { id: 'clovilleWall1', kind: 'stoneWall', straight: true, points: [[106, 386], [105, 426], [134, 427]], height: 1.5 },
    { id: 'clovilleWall2', kind: 'stoneWall', straight: true, points: [[153, 389], [153, 416]], height: 1.3 },
    { id: 'clovilleWall3', kind: 'stoneWall', straight: true, points: [[108, 385], [134, 387.5]], height: 1.2 },
    { id: 'clovilleWall4', kind: 'stoneWall', straight: true, points: [[153, 389.5], [187, 392.8]], height: 1.2 },
    { id: 'clovilleWall5', kind: 'stoneWall', straight: true, points: [[181, 426], [198, 424], [199, 414]], height: 1.6 },
    { id: 'clovilleGarden', kind: 'hedge', points: [[104, 374], [106, 352], [131, 349]], height: 1.6, trees: 0 },
    { id: 'clovilleWall6', kind: 'stoneWall', straight: true, points: [[106, 376], [133, 377.5]], height: 1.1 },
    { id: 'clovilleWall7', kind: 'stoneWall', straight: true, points: [[187, 381], [196, 380], [194, 356], [176, 345]], height: 1.4 },
    // Water from the spring under the small wood.
    { id: 'brook', kind: 'stream', points: [[318, 274], [272, 291], [216, 325], [168, 339], [118, 341], [66, 341], [30, 346], [0, 352]], curved: true, width: 1.4, height: 0.5 },
  ],
  divide: { largest: 5200, smallest: 1700 },
  mix: { pasture: 5, meadow: 2, orchard: 2.6, oldOrchard: 1.4, wheat: 1.2, cutHay: 1, crops: 0.8 },
  fields: [
    { at: [528, 440], use: 'pasture', whole: true },
    { at: [490, 205], use: 'wheat' },
    { at: [470, 270], use: 'pasture' },
    { at: [300, 262], use: 'meadow' }, { at: [330, 300], use: 'pasture' }, { at: [270, 312], use: 'meadow' }, { at: [140, 330], use: 'pasture' }, { at: [40, 330], use: 'oldOrchard' }, { at: [40, 364], use: 'meadow' },
    { at: [160, 460], use: 'pasture' }, { at: [230, 530], use: 'pasture' }, { at: [230, 570], use: 'cutHay' },
    { at: [440, 230], use: 'pasture', whole: true },
  ],
  woods: [
    { outline: [[356, 226], [392, 206], [428, 226], [420, 262], [378, 262]], spacing: 5.2, kinds: ['oak', 'oak', 'birch', 'elm'], bushes: 2 },
    { outline: [[592, 166], [650, 194], [720, 226], [720, 64], [656, 112]], spacing: 6, kinds: ['oak', 'oak', 'elm', 'birch'], bushes: 1.6 },
  ],
  villages: [[[101, 380], [100, 432], [204, 432], [208, 396], [202, 340], [100, 340]]],
  patches: [
    { outline: [[656, 684], [656, 650], [684, 644], [720, 646], [722, 690], [690, 694]], surface: 'grass', soft: 2, overCrops: true },
    // Cloville: yards, a pond, gardens.
    { outline: [[117, 388], [151, 391], [151, 413], [132, 413], [117, 412]], surface: 'courtyard', soft: 1.5 },
    { outline: [[156, 392], [188, 395], [188, 414], [157, 415]], surface: 'courtyard', soft: 1.5 },
    { outline: [[146, 379], [172, 381], [164, 366], [162, 346], [148, 346]], surface: 'courtyard', soft: 2 },
    { outline: [[107, 353], [130, 351], [130, 372], [106, 372]], surface: 'garden' },
    { outline: [[172, 346], [192, 357], [189, 370], [172, 368]], surface: 'garden' },
    { outline: [[96, 336], [104, 332], [112, 336], [111, 343], [101, 345]], surface: 'shallowWater', soft: 1 },
    { outline: [[226, 312], [262, 290], [318, 266], [322, 278], [272, 303], [232, 326]], surface: 'marsh', soft: 5 },
    // La Taille.
    { outline: [[543, 422], [580, 426], [578, 439], [562, 440], [541, 437]], surface: 'courtyard', soft: 2 },
    { outline: [[544, 459], [560, 462], [566, 471], [564, 482], [541, 476]], surface: 'garden' },
    // Le Parc and la Carosserie.
    { outline: [[170, 700], [200, 698], [204, 730], [172, 730]], surface: 'courtyard', soft: 3 },
    { outline: [[676, 650], [706, 648], [706, 668], [680, 668]], surface: 'courtyard', soft: 3 },
  ],
  harm: { wrecked: 0.25, hit: 0.15 },
  buildings: [
    { id: 'cloville1', kind: 'farmhouse', at: [124, 419], size: [17, 7], front: 178, damage: 0.4 },
    { id: 'cloville2', kind: 'house', at: [143, 391.5], size: [10, 6.5], front: 176, damage: 0.85 },
    { id: 'cloville3', kind: 'barn', at: [170, 421], size: [19, 8], front: 174, damage: 0.5 },
    { id: 'cloville4', kind: 'house', at: [193, 404], size: [14, 7], front: 266, damage: 0.35 },
    { id: 'cloville5', kind: 'house', at: [180, 378], size: [10, 6.5], front: 354, damage: 0.65 },
    { id: 'cloville6', kind: 'barn', at: [140, 361], size: [16, 7.5], front: 90, damage: 0.7 },
    { id: 'cloville7', kind: 'farmhouse', at: [168, 356], size: [16, 7], front: 270, damage: 0.35 },
    { id: 'cloville8', kind: 'ruin', at: [221, 402], size: [9, 6], front: 172, damage: 0.9 },
    { id: 'cloville9', kind: 'barn', at: [111, 402], size: [13, 6.5], front: 90, damage: 0.55 },
    { id: 'cloville10', kind: 'shed', at: [158, 401], size: [6, 4], front: 92, damage: 0.3 },
    { id: 'middleBarn', kind: 'barn', at: [369, 440], size: [13, 7], front: 280, damage: 0.55 },
    // The tall house on the shoulder: from its loft you see the whole north slope.
    { id: 'tailleHouse', kind: 'farmhouse', at: [552, 447], size: [16, 7.5], front: 184, storeys: 3, damage: 0.3 },
    { id: 'tailleBarn', kind: 'barn', at: [584, 430], size: [15, 7.5], front: 276, damage: 0.4 },
    { id: 'tailleShed', kind: 'shed', at: [542, 429], size: [8, 5], front: 96, damage: 0.2 },
    { id: 'hut', kind: 'ruin', at: [554, 224], size: [5.5, 5], front: 270, damage: 0.8 },
    { id: 'parcHouse', kind: 'manor', at: [187, 737], size: [21, 8], front: 182, damage: 0.1 },
    { id: 'parcBarn', kind: 'barn', at: [211, 714], size: [25, 9], front: 268 },
    { id: 'parcStable', kind: 'barn', at: [186, 692], size: [18, 7], front: 2 },
    { id: 'parcShed', kind: 'shed', at: [162, 733], size: [8, 5], front: 120 },
    { id: 'carosserieHouse', kind: 'farmhouse', at: [694, 676], size: [18, 7], front: 176, damage: 0.15 },
    { id: 'carosserieBarn', kind: 'barn', at: [670, 664], size: [17, 8], front: 88, damage: 0.35 },
    { id: 'carosserieShed', kind: 'shed', at: [711, 658], size: [8, 5], front: 270 },
    { id: 'soulaireHouse', kind: 'house', at: [104, 34], size: [12, 7], front: 270, damage: 0.2 },
    { id: 'soulaireBarn', kind: 'barn', at: [122, 46], size: [15, 7], front: 200, damage: 0.3 },
  ],
  gaps: [
    // Gates of the yards in Cloville.
    { at: [122, 386.5] }, { at: [172, 391.5] }, { at: [118, 377], kind: 'hole' }, { at: [153, 403], kind: 'hole' }, { at: [105, 416], kind: 'hole' }, { at: [195, 366], kind: 'hole' },
    // Ways out of the start hedge and into the outpost line.
    { at: [150, 578] }, { at: [285, 588] }, { at: [470, 603] }, { at: [575, 607], kind: 'hole' }, { at: [392, 592], kind: 'hole' },
    { at: [76, 503] }, { at: [300, 500] }, { at: [470, 529] }, { at: [560, 541], kind: 'hole' }, { at: [222, 487], kind: 'hole' },
    // Out of the hollow lane, only one way half-way up.
    { at: [606, 436], kind: 'hole' }, { at: [564, 412], kind: 'hole' },
  ],
  dugIn: [
    // Outposts and Kraut Corner.
    { at: [176, 477], long: 16 }, { at: [206, 478], long: 14 }, { at: [190, 452], long: 12 }, { at: [330, 499], long: 12 }, { at: [452, 521], long: 14 }, { at: [560, 536], long: 12 },
    // The four fields.
    { at: [447, 352], long: 14 }, { at: [470, 376], long: 16 }, { at: [410, 351], long: 14 },
    // Dodge Woods looks over the wet fold.
    { at: [366, 266], long: 14 }, { at: [398, 279], long: 14 },
    // La Taille, and the head of the hollow lane.
    { at: [536, 394], long: 14 }, { at: [553, 332], long: 12 },
    // Behind the top.
    { at: [470, 221], long: 16 }, { at: [430, 105], long: 16 }, { at: [560, 164], long: 14 },
  ],
  paths: [
    [[176, 716], [186, 706], [200, 712]], [[136, 384], [134, 398], [126, 412]], [[170, 390], [172, 402], [170, 414]], [[158, 383], [156, 370], [161, 358]],
  ],
  rows: [
    { line: [[148, 742], [142, 728]], kind: 'poplar', every: 4 },
    { line: [[219, 736], [222, 700]], kind: 'elm', every: 9 },
  ],
  trees: [
    { at: [557, 428], kind: 'elm', crown: 4.6, height: 15 }, { at: [186, 716], kind: 'oak', crown: 5.4, height: 14 }, { at: [146, 408], kind: 'elm', crown: 4, height: 13 },
    { at: [544, 238], kind: 'oak', crown: 5, height: 13 }, { at: [104, 330], kind: 'willow' }, { at: [250, 312], kind: 'willow' }, { at: [292, 288], kind: 'willow' }, { at: [270, 285], kind: 'willow' },
  ],
  props: [
    ['calvary', 101, 392, 200], ['cart', 140, 402, 60], ['well', 127, 401], ['dungHeap', 178, 402], ['trough', 184, 412, 90], ['rubblePile', 151, 392], ['rubblePile', 141, 397], ['rubblePile', 216, 396], ['rubblePile', 187, 374],
    ['washingLine', 118, 364, 100], ['ciderPress', 154, 362, 0], ['deadCow', 262, 540, 40], ['deadCow', 271, 533, 160], ['deadCow', 420, 560, 200], ['deadCow', 296, 330, 80],
    ['well', 566, 430], ['cart', 550, 428, 130], ['woodpile', 574, 422, 0], ['dungHeap', 572, 437],
    ['haystack', 24, 738], ['haystack', 700, 738], ['haystack', 16, 14], ['haystack', 520, 262], ['hayWagon', 232, 636, 80], ['haystack', 226, 646], ['cart', 182, 724, 30], ['trough', 196, 706, 0], ['woodpile', 170, 742, 90], ['well', 192, 726],
    ['crate', 178, 708, 10], ['crate', 180, 709, 40], ['grave', 160, 700, 90], ['grave', 160, 702.4, 90], ['grave', 160, 704.8, 90],
    ['cart', 699, 664, 250], ['dungHeap', 703, 652], ['grave', 514, 178, 0], ['grave', 516.5, 178, 0], ['signpost', 97, 377, 45], ['signpost', 606, 516, 200],
    ['roller', 330, 180, 30], ['ladder', 300, 700, 0], ['sandbags', 556, 260, 0], ['calvary', 551.5, 212, 270],
  ],
  shelled: [
    { at: [200, 520], radius: 95, craters: 75 }, { at: [345, 540], radius: 110, craters: 60 }, { at: [530, 520], radius: 110, craters: 75 }, { at: [440, 385], radius: 85, craters: 55 },
    { at: [150, 395], radius: 75, craters: 34 }, { at: [500, 260], radius: 110, craters: 50 }, { at: [394, 240], radius: 65, craters: 26 }, { at: [250, 300], radius: 90, craters: 20 },
  ],
  places: [
    { id: 'crest', name: 'The top', at: [500, 215], radius: 32, value: 3 },
    { id: 'taille', name: 'La Taille farm', at: [560, 440], radius: 32, value: 2 },
    { id: 'cloville', name: 'Cloville', at: [150, 388], radius: 40, value: 2 },
    { id: 'smallWood', name: 'Dodge Woods', at: [394, 240], radius: 32, value: 2 },
    { id: 'fourFields', name: 'The four fields', at: [440, 372], radius: 26, value: 1 },
    { id: 'krautCorner', name: 'Kraut Corner', at: [190, 472], radius: 24, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'North fields', outline: [[0, 596], [64, 594], [140, 583], [232, 598], [338, 590], [432, 604], [530, 618], [640, 606], [720, 606], [720, 760], [0, 760]] },
    { role: 'defender', name: 'The hill', outline: [[0, 0], [720, 0], [720, 540], [607, 544], [520, 532], [430, 518], [342, 501], [252, 490], [188, 475], [112, 496], [0, 500]] },
    { role: 'attacker', name: 'Le Parc road', outline: [[112, 720], [176, 720], [176, 760], [112, 760]] },
    { role: 'attacker', name: 'La Carosserie', outline: [[650, 700], [720, 700], [720, 760], [650, 760]] },
    { role: 'defender', name: 'Le Soulaire road', outline: [[60, 0], [140, 0], [140, 26], [60, 26]] },
    { role: 'defender', name: 'Track from the highway', outline: [[470, 0], [540, 0], [540, 26], [470, 26]] },
  ],
  views: [
    { name: 'far', at: [360, 380], width: 1100 }, { name: 'normal', at: [470, 400], width: 200 }, { name: 'close', at: [560, 440], width: 80 },
    { name: 'cloville', at: [150, 388], width: 130 }, { name: 'corner', at: [190, 500], width: 150 }, { name: 'lane', at: [600, 440], width: 130 },
    { name: 'top', at: [500, 230], width: 200 }, { name: 'parc', at: [190, 710], width: 130 }, { name: 'fold', at: [270, 300], width: 160 },
  ],
  approaches: [
    { name: 'The draw to Cloville', path: [[105, 610], [120, 540], [122, 490], [116, 446], [102, 416], [94, 384], [68, 352], [64, 330], [80, 285], [94, 236], [150, 200], [330, 225]],
      drawback: 'Hidden from the farm on the shoulder, but Kraut Corner fires into its side, the rubble of Cloville costs time, and tanks must take the open road beside it' },
    { name: 'The middle, field by field', path: [[343, 580], [346, 500], [348, 412], [400, 390], [440, 330], [470, 260]],
      drawback: 'Shortest, and tanks can follow, but the loft of la Taille sees every field and the four fields support each other' },
    { name: 'The hollow lane', path: [[620, 590], [611, 545], [612, 490], [612, 440], [580, 390], [563, 322], [548, 240]],
      drawback: 'Nobody on the hill sees into it, but it is a tunnel: one machine gun at its head closes it, and there is one way out' },
    { name: 'Up the wet fold', path: [[190, 350], [240, 322], [300, 290], [345, 262]],
      drawback: 'From Cloville men can climb unseen from the shoulder, but the ground is wet, a tank is slow there, and Dodge Woods looks straight down it' },
  ],
  longViews: [
    { name: 'The loft of la Taille over the north slope', from: [552, 447], radius: 60, eye: 6.5 },
    { name: 'Dodge Woods over the west slope', from: [372, 247], radius: 30, eye: 1.6 },
    { name: 'The upper west slope over Cloville', from: [290, 215], radius: 95 },
    { name: 'The brook meadow, seen from the whole west slope', from: [20, 356], radius: 34 },
    { name: 'The road from le Soulaire into Cloville and the draw behind it', from: [92, 246], radius: 30 },
  ],
};

export const build = (): BattleMap => compose(plan);
