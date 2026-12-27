import { compose } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { P } from '../../src/mapgen/geometry.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * Saint-Lô, 18 July 1944. The streets are gone: see NOTES.md for sources, what is real and what is invented.
 * North is up. The Americans come from the cemetery in the east and fight through the ruins to the west.
 */

/**
 * Fallen fronts: hills of stone that fill the main street and the lanes beside it. Middle, length across and along the street, which way.
 * Each leaves a gap for one man at a time, now left, now right.
 */
const heaps: [number, number, number, number, number][] = [
  [538, 252.5, 8, 9, 84], [518, 249.6, 7, 10, 90], [497, 253.4, 7.4, 9, 90], [474, 250, 7, 11, 92], [452, 253.6, 7.6, 10, 90], [430, 249.8, 7, 9, 88], [409, 253.8, 7.6, 11, 90], [388, 251.5, 7.4, 9, 90],
  [362, 254.4, 7.6, 10, 90], [341, 251, 7, 11, 92], [319, 254.8, 7.6, 9, 90], [292, 251.4, 7.4, 11, 88], [262, 255.8, 7.4, 10, 90], [240, 252.6, 7, 11, 90], [218, 256.4, 7.4, 9, 92], [180, 253, 7, 10, 90], [158, 256, 7.4, 11, 91], [136, 251.4, 7, 9, 90], [114, 254.6, 7.6, 9, 90],
  [377.6, 274, 7, 8, 2], [372.4, 296, 7, 9, 0], [297.6, 276, 6.4, 8, 0], [292.6, 297, 6.4, 9, 2], [274.6, 216, 7, 8, 0], [279.4, 236, 7, 8, 3], [188.4, 274, 7, 8, 0], [193, 296, 7, 9, 2], [191, 212, 7, 8, 0], [195.4, 234, 7, 9, 0], [421, 217, 6.6, 7, 0], [425.4, 236, 6.6, 8, 0],
];

/** The rows behind the rows. */
const backs: [string, P[], 'left' | 'right'][] = [
  ['backA', [[112, 276], [184, 277]], 'left'], ['backB', [[202, 276], [286, 275]], 'left'], ['backC', [[306, 274], [366, 274]], 'left'], ['backD', [[386, 273], [434, 273]], 'left'],
  ['backE', [[116, 293], [182, 294]], 'left'], ['backF', [[204, 291], [284, 291]], 'left'], ['backG', [[308, 291], [364, 292]], 'left'],
  ['backH', [[112, 222], [180, 225.5]], 'left'], ['backI', [[208, 229.5], [266, 229.5]], 'left'], ['backJ', [[290, 230], [350, 232.5], [410, 233.5]], 'left'], ['backK', [[436, 226.5], [500, 228.5]], 'right'], ['backL', [[290, 222], [350, 225], [410, 226]], 'right'], ['backM', [[208, 222], [266, 222]], 'right'], ['backN', [[112, 214.5], [180, 218]], 'right'],
];

/** Stone that has spread over yards and lanes: middle and half axes. */
const rubble: [number, number, number, number][] = [
  [126, 206, 22, 9], [166, 214, 20, 9], [150, 238, 38, 8], [222, 212, 18, 10], [254, 232, 16, 12], [224, 242, 24, 7], [308, 214, 22, 9], [352, 236, 34, 8], [388, 220, 26, 10], [302, 240, 18, 9], [450, 222, 20, 8], [500, 236, 34, 8], [462, 240, 24, 7],
  [128, 268, 24, 9], [166, 284, 18, 12], [150, 306, 30, 9], [226, 270, 24, 9], [258, 286, 22, 12], [230, 304, 34, 7], [334, 270, 32, 8], [322, 296, 20, 10], [352, 306, 18, 8], [404, 268, 26, 8], [420, 286, 14, 10], [110, 312, 9, 22],
  [478, 272, 7, 6], [512, 274, 9, 5], [520, 290, 6, 8], [472, 292, 6, 6], [40, 262, 14, 5], [70, 262, 8, 8],
  [377, 282, 9, 26], [296, 288, 9, 26], [277, 226, 9, 24], [190, 288, 9, 28], [194, 224, 9, 26], [423, 226, 8, 20], [330, 187, 40, 7], [470, 194, 30, 8], [150, 177, 34, 7], [236, 184, 26, 7],
];

/**
 * The fronts of rue du Neufbourg, where they fell. Every heap lies in a gap that was wide enough for a tank: men climb over them, a Sherman does not (measured with
 * the battle rules, see `tests/maps/stlo.test.ts`).
 */
const fronts: P[] = [
  [108.5, 250.5], [108.5, 255.5], [108.5, 259.5], [127.5, 244.5], [130.5, 244.5], [134.5, 246.5], [138.5, 248.5], [153.5, 245.5], [158.5, 245.5], [162.5, 246.5],
  [165.5, 246.5], [170.5, 246.5], [175.5, 246.5], [179.5, 248.5], [181.5, 260.5], [183.5, 250.5], [185.5, 246.5], [185.5, 256.5], [185.5, 261.5], [187.5, 252.5],
  [189.5, 258.5], [191.5, 250.5], [193.5, 260.5], [195.5, 248.5], [196.5, 260.5], [199.5, 246.5], [204.5, 246.5], [237.5, 246.5], [241.5, 246.5], [244.5, 246.5],
  [266.5, 250.5], [270.5, 250.5], [271.5, 261.5], [274.5, 252.5], [275.5, 259.5], [276.5, 246.5], [278.5, 250.5], [279.5, 257.5], [282.5, 248.5], [283.5, 255.5],
  [285.5, 252.5], [288.5, 252.5], [288.5, 255.5], [288.5, 260.5], [292.5, 252.5], [292.5, 255.5], [295.5, 255.5], [297.5, 251.5], [299.5, 256.5], [301.5, 249.5],
  [320.5, 261.5], [324.5, 259.5], [331.5, 247.5], [335.5, 249.5], [338.5, 251.5], [341.5, 249.5], [344.5, 249.5], [368.5, 260.5], [373.5, 260.5], [378.5, 260.5],
  [381.5, 259.5], [384.5, 259.5], [388.5, 259.5], [400.5, 259.5], [404.5, 258.5], [410.5, 248.5], [413.5, 248.5], [417.5, 250.5], [421.5, 248.5], [425.5, 246.5],
  [428.5, 259.5], [429.5, 246.5], [432.5, 259.5], [451.5, 245.5], [453.5, 259.5], [454.5, 244.5], [457.5, 259.5], [460.5, 256.5], [463.5, 256.5], [467.5, 255.5],
  [471.5, 253.5], [473.5, 259.5], [475.5, 255.5], [478.5, 245.5], [479.5, 257.5], [482.5, 243.5], [483.5, 259.5], [488.5, 259.5], [493.5, 258.5], [496.5, 258.5],
  [499.5, 258.5], [504.5, 258.5], [509.5, 258.5], [512.5, 254.5], [515.5, 251.5], [520.5, 251.5], [520.5, 256.5], [521.5, 245.5], [524.5, 243.5], [525.5, 252.5],
  [529.5, 253.5], [532.5, 257.5], [533.5, 251.5], [537.5, 249.5], [539.5, 245.5],
];

export const plan: MapPlan = {
  id: 'stlo', name: 'Saint-Lô', width: 720, height: 640, seed: 1807, season: 'summer',
  ground: {
    step: 40, rough: 0.3,
    heights: [
      [37.0, 34.6, 32.4, 32.6, 33.5, 33.4, 33.0, 33.3, 34.0, 34.5, 34.8, 35.3, 36.3, 37.6, 38.6, 39.2, 39.1, 39.5, 40.4],
      [32.7, 30.4, 29.6, 30.9, 32.3, 33.1, 33.7, 34.3, 34.2, 33.8, 33.8, 34.2, 35.1, 36.0, 37.2, 37.8, 38.3, 39.5, 41.1],
      [29.7, 29.5, 30.8, 32.8, 34.7, 36.0, 37.2, 38.0, 37.7, 37.1, 37.2, 37.8, 38.0, 37.8, 38.5, 39.4, 40.6, 42.3, 44.1],
      [30.5, 32.4, 34.7, 36.9, 38.7, 40.0, 41.1, 41.9, 41.7, 41.6, 42.6, 44.0, 44.0, 43.0, 43.3, 44.4, 45.8, 47.0, 48.1],
      [33.8, 36.1, 38.1, 40.1, 41.4, 42.4, 43.4, 44.2, 44.2, 44.7, 46.8, 48.7, 48.7, 47.8, 48.4, 49.9, 51.2, 52.0, 52.7],
      [37.0, 38.2, 39.5, 41.2, 42.4, 43.3, 44.4, 45.3, 45.6, 46.8, 49.3, 51.2, 51.1, 50.5, 51.5, 53.2, 54.7, 55.9, 56.9],
      [38.9, 39.0, 39.9, 41.5, 42.9, 44.1, 45.3, 46.3, 47.3, 49.1, 51.3, 52.6, 52.5, 52.1, 52.9, 54.6, 56.6, 58.3, 59.5],
      [39.1, 39.4, 40.4, 42.3, 44.1, 45.4, 46.6, 47.6, 49.0, 51.1, 53.0, 54.0, 53.8, 53.6, 54.3, 56.0, 57.7, 59.0, 60.1],
      [37.2, 39.1, 41.1, 43.5, 45.5, 47.0, 48.3, 49.1, 50.2, 52.1, 54.1, 55.3, 55.1, 55.1, 56.0, 57.3, 58.3, 58.7, 59.5],
      [32.8, 37.4, 41.7, 45.0, 47.0, 48.4, 49.9, 50.7, 51.1, 52.4, 54.2, 55.5, 55.7, 56.0, 56.8, 57.8, 58.2, 58.1, 58.7],
      [27.3, 33.8, 41.2, 46.4, 48.4, 48.9, 49.8, 50.3, 50.7, 51.9, 53.9, 55.4, 55.8, 56.2, 57.0, 57.8, 58.0, 57.7, 58.3],
      [24.0, 29.7, 38.3, 45.0, 47.3, 47.4, 47.5, 47.9, 48.9, 50.7, 53.2, 55.4, 56.2, 56.4, 56.9, 57.5, 57.6, 57.4, 57.7],
      [23.7, 26.0, 32.3, 39.0, 42.1, 42.6, 42.7, 44.2, 46.7, 49.3, 52.2, 54.8, 55.9, 55.6, 55.6, 55.8, 55.7, 55.4, 55.1],
      [26.2, 24.7, 26.7, 30.8, 33.6, 34.3, 35.0, 37.7, 41.7, 45.2, 49.3, 52.9, 54.0, 53.4, 52.4, 51.2, 50.3, 50.1, 50.3],
      [31.2, 26.9, 25.2, 25.8, 26.8, 27.2, 27.7, 29.9, 32.9, 36.3, 41.9, 47.0, 49.2, 48.8, 46.4, 43.5, 42.0, 42.4, 43.6],
      [36.9, 31.9, 28.2, 26.6, 26.4, 26.2, 25.4, 25.7, 26.7, 28.4, 32.2, 37.0, 40.6, 41.3, 38.1, 34.8, 34.2, 35.4, 36.9],
      [41.9, 38.4, 35.3, 33.3, 32.4, 31.2, 29.1, 27.9, 27.5, 27.0, 27.2, 28.8, 31.7, 33.1, 31.3, 30.2, 31.8, 33.7, 34.5],
    ],
  },
  roads: [
    { id: 'bayeuxRoad', points: [[564, 240], [586, 246], [598, 249], [647, 252], [690, 254], [723, 255]], surface: 'pavedRoad', width: 6, traffic: 0.8 },
    { id: 'torigniRoad', points: [[564, 240], [583, 229], [621, 189], [659, 150], [671, 137], [723, 86]], surface: 'pavedRoad', width: 6, traffic: 0.8 },
    // The road from Isigny: down through the valley, up along the cemetery wall, to the crossroads.
    { id: 'isignyRoad', points: [[723, 566], [680, 557], [591, 534], [570, 522], [555, 508], [549, 490], [551, 462], [552, 408], [556, 318], [558, 282], [564, 240]], surface: 'pavedRoad', width: 6, traffic: 0.8 },
    // The street that carries tanks. The next one does not, not any more.
    // Rue du Neufbourg, the old main street, runs beside this one. It is not in this list, because it is not a street any more.
    { id: 'torigniStreet', points: [[564, 240], [549, 229], [525, 218], [505, 211], [485, 206], [422, 202], [278, 194], [195, 190], [100, 184], [71, 183], [-3, 179]], surface: 'pavedRoad', width: 5.6, traffic: 0.7 },
    { id: 'edgeRoad', points: [[549, 490], [541, 511], [520, 527], [500, 536], [477, 539], [448, 533], [430, 527], [367, 502], [313, 480], [290, 470], [259, 468], [234, 472], [195, 484], [166, 480], [130, 471], [113, 459], [100, 446], [87, 424], [86, 398], [88, 357], [93, 340], [96, 300], [95, 253], [97, 229], [100, 184]], surface: 'pavedRoad', width: 5.6, traffic: 0.6 },
    { id: 'marneRoad', points: [[723, 3], [704, 13], [674, 31], [648, 45], [619, 57], [576, 63], [543, 61], [485, 54], [449, 50], [392, 43], [339, 37], [278, 29], [231, 26], [195, 31], [145, 38], [81, 49], [42, 57], [-3, 69]], surface: 'pavedRoad', width: 5, traffic: 0.5 },
    { id: 'octaveStreet', points: [[71, 183], [75, 129], [78, 86], [81, 49]], surface: 'pavedRoad', width: 4.6, traffic: 0.4 },
    { id: 'noyersStreet', points: [[88, 357], [76, 351], [39, 351], [11, 348], [-3, 345]], surface: 'pavedRoad', width: 5, traffic: 0.5 },
    // The Champ de Mars.
    { id: 'marsSouth', points: [[188, 320], [214, 318], [294, 322], [350, 325], [373, 327]], surface: 'pavedRoad', width: 4.4, traffic: 0.4 },
    { id: 'marsEast', points: [[373, 327], [371, 356], [368, 415], [365, 451], [360, 484], [355, 497]], surface: 'pavedRoad', width: 4.4, traffic: 0.4 },
    { id: 'marsNorth', points: [[368, 415], [300, 417], [193, 418], [183, 411]], surface: 'pavedRoad', width: 4.4, traffic: 0.4 },
    { id: 'marsWest', points: [[183, 411], [185, 373], [188, 320]], surface: 'pavedRoad', width: 4.4, traffic: 0.4 },
    { id: 'abbeyStreet', points: [[374, 307], [393, 304], [440, 306], [463, 312], [556, 318]], surface: 'pavedRoad', width: 4.6, traffic: 0.3 },
    { id: 'verrierStreet', points: [[422, 202], [418, 155], [391, 153], [380, 145], [381, 123], [386, 97], [380, 88], [425, 93], [441, 84], [449, 50]], surface: 'dirtRoad', width: 3.6, traffic: 0.2, vehicles: false },
    { id: 'leturcStreet', points: [[195, 190], [199, 130], [200, 98], [196, 82], [209, 67], [231, 26]], surface: 'dirtRoad', width: 3.6, traffic: 0.2, vehicles: false },
    { id: 'beaucoudray', points: [[88, 357], [110, 351], [150, 338], [188, 320]], surface: 'pavedRoad', width: 4.4, traffic: 0.4 },
    // The garden lane on the southern slope.
    { id: 'courtilsLane', points: [[196, 82], [232, 64], [277, 71], [309, 77], [344, 83], [380, 88]], surface: 'track', width: 2.6, traffic: 0.2, vehicles: false },
    // The valley.
    { id: 'mesnilRoad', points: [[723, 592], [668, 585], [612, 575], [581, 578], [559, 587], [531, 611], [510, 630], [490, 634], [452, 625], [413, 611], [357, 592], [334, 584], [262, 560], [217, 549], [159, 542], [108, 520], [72, 492], [31, 465], [-3, 440]], surface: 'dirtRoad', width: 4.4, traffic: 0.5 },
    // Over the stream and up the other side.
    { id: 'roquetteRoad', points: [[357, 592], [345, 598], [334, 608], [326, 622], [324, 643]], surface: 'dirtRoad', width: 4, traffic: 0.4, hedges: 'both' },
    { id: 'montRussel', points: [[357, 592], [374, 573], [383, 556], [380, 543], [365, 527], [321, 508], [281, 492], [266, 478], [259, 468]], surface: 'dirtRoad', width: 3.4, traffic: 0.3 },
    // The avenues of the cemetery.
    { id: 'avenue', points: [[553, 372], [600, 380], [660, 390], [716, 398]], surface: 'dirtRoad', width: 2.8, traffic: 0.2, vehicles: false },
    { id: 'avenueAcross', points: [[634, 316], [630, 386], [620, 490]], surface: 'dirtRoad', width: 2.4, traffic: 0.2, vehicles: false },
  ],
  lines: [
    // The cemetery: the way in.
    { id: 'cemeteryWest', kind: 'stoneWall', straight: true, points: [[563, 296], [560, 411], [558, 480]], height: 1.7 },
    { id: 'cemeterySouth', kind: 'stoneWall', straight: true, points: [[563, 296], [574, 295], [640, 314], [720, 337]], height: 1.7 },
    { id: 'cemeteryNorth', kind: 'stoneWall', straight: true, points: [[558, 480], [568, 487], [643, 498], [714, 508]], height: 1.2 },
    { id: 'cemeteryHedge', kind: 'hedge', points: [[574, 440], [610, 446]], height: 1.6 },
    { id: 'cemeteryHedge2', kind: 'hedge', points: [[640, 350], [700, 364]], height: 1.6 },
    { id: 'eastHedge', points: [[600, 262], [640, 278], [720, 296]], height: 2.6 },
    // The abbey and the stud farm behind it: walls higher than a man.
    { id: 'studWest', kind: 'stoneWall', straight: true, points: [[382, 334], [379, 436]], height: 2.6 },
    { id: 'studSouth', kind: 'stoneWall', straight: true, points: [[382, 334], [452, 326], [541, 328]], height: 2.6 },
    { id: 'studEast', kind: 'stoneWall', straight: true, points: [[541, 328], [538, 440]], height: 2.6 },
    { id: 'studNorth', kind: 'stoneWall', straight: true, points: [[379, 436], [450, 442], [538, 440]], height: 2.6 },
    { id: 'churchyard', kind: 'stoneWall', straight: true, points: [[462, 262], [460, 300], [530, 304], [532, 266]], height: 1.2 },
    { id: 'prisonWall', kind: 'stoneWall', straight: true, points: [[27, 279], [26, 326], [60, 328], [62, 279]], height: 3.2 },
    { id: 'gardenEnd', kind: 'hedge', points: [[0, 296], [24, 298]], height: 2 },
    // Behind the houses of the main street: long garden walls from end to end.
    { id: 'longWall1', kind: 'stoneWall', straight: true, points: [[206, 226], [268, 226]], height: 1.9 },
    { id: 'longWall2', kind: 'stoneWall', straight: true, points: [[288, 226], [350, 229], [412, 230]], height: 1.9 },
    { id: 'longWall3', kind: 'stoneWall', straight: true, points: [[434, 230], [500, 232], [536, 236]], height: 1.9 },
    { id: 'longWall4', kind: 'stoneWall', straight: true, points: [[110, 218], [182, 222]], height: 1.9 },
    // The southern slope: gardens in steps, each held up by a wall.
    { id: 'step1', kind: 'stoneWall', straight: true, points: [[206, 146], [260, 142], [330, 140], [372, 136]], height: 1.3 },
    { id: 'step2', kind: 'stoneWall', straight: true, points: [[208, 112], [280, 108], [340, 110], [374, 112]], height: 1.3 },
    { id: 'step3', kind: 'stoneWall', straight: true, points: [[396, 126], [450, 130], [520, 134], [580, 130]], height: 1.3 },
    { id: 'step4', kind: 'stoneWall', straight: true, points: [[454, 92], [520, 96], [600, 98], [640, 90]], height: 1.3 },
    { id: 'step5', kind: 'stoneWall', straight: true, points: [[84, 92], [140, 84], [190, 80]], height: 1.3 },
    { id: 'gardenHedge1', kind: 'hedge', points: [[300, 78], [304, 108], [302, 140]], height: 1.8 },
    { id: 'gardenHedge2', kind: 'hedge', points: [[460, 94], [456, 130], [452, 180]], height: 1.8 },
    { id: 'gardenHedge3', kind: 'hedge', points: [[540, 96], [544, 134], [552, 180]], height: 1.8 },
    { id: 'gardenHedge4', kind: 'hedge', points: [[250, 66], [254, 110], [250, 142]], height: 1.8 },
    { id: 'southEast1', points: [[600, 98], [640, 130]], height: 2.8 },
    { id: 'southEast2', points: [[684, 120], [664, 60], [672, 34]], height: 2.8 },
    { id: 'southFields', points: [[120, 0], [128, 34]], height: 2.6 }, { id: 'southFields2', points: [[330, 0], [334, 34]], height: 2.6 }, { id: 'southFields3', points: [[520, 0], [516, 52]], height: 2.6 },
    // The northern edge: a wall above the drop.
    { id: 'edgeWall', kind: 'stoneWall', straight: true, points: [[118, 474], [160, 491], [198, 494], [236, 482], [256, 478]], height: 1.1 },
    { id: 'edgeWall2', kind: 'stoneWall', straight: true, points: [[272, 474], [310, 489], [364, 511], [430, 537], [476, 548], [520, 538]], height: 1.1 },
    { id: 'dollee', kind: 'stream', points: [[720, 628], [676, 624], [640, 632], [600, 626], [566, 640]], curved: true, width: 4, height: 1.5 },
    { id: 'dolleeWest', kind: 'stream', points: [[428, 640], [404, 634], [380, 622], [362, 610], [344, 604], [316, 604], [290, 592], [258, 590], [230, 578], [196, 578], [166, 566], [132, 566], [98, 548], [66, 528], [40, 508], [18, 480], [0, 462]], curved: true, width: 4, height: 1.5 },
    { id: 'northHedge', points: [[0, 580], [60, 584], [130, 600], [200, 604], [270, 618], [320, 624]], height: 3 },
    { id: 'northHedge2', points: [[130, 600], [126, 640]], height: 3 }, { id: 'northHedge3', points: [[270, 618], [268, 640]], height: 3 },
    { id: 'valleyHedge', points: [[570, 590], [600, 600], [660, 606], [720, 606]], height: 2.6 },
    { id: 'squareWire', kind: 'wire', straight: true, points: [[196, 344], [196, 396]] },
  ],
  streets: [
    // Rue du Neufbourg: the old main street, house against house.
    { id: 'neufN1', line: [[110, 258], [186, 260.5]], side: 'left', front: [7, 10], deep: [8, 10], between: [0.15, 0.8], empty: 0.2, damage: [0.55, 0.97], plot: 0 },
    { id: 'neufN2', line: [[198, 260.5], [272, 260]], side: 'left', front: [7, 10], deep: [8, 10], between: [0.15, 0.8], empty: 0.2, damage: [0.55, 0.97], plot: 0 },
    { id: 'neufN3', line: [[302, 259], [370, 258.5]], side: 'left', front: [7, 10], deep: [8, 10], between: [0.15, 0.8], empty: 0.2, damage: [0.55, 0.97], plot: 0 },
    { id: 'neufN4', line: [[382, 258], [456, 257.5]], side: 'left', front: [7, 10], deep: [8, 10], between: [0.15, 0.8], empty: 0.2, damage: [0.55, 0.97], plot: 0 },
    { id: 'neufN5', line: [[536, 258], [552, 252]], side: 'left', front: [7, 10], deep: [8, 10], between: [0.15, 0.8], damage: [0.6, 0.9], plot: 0 },
    { id: 'neufS1', line: [[108, 248], [184, 250.5]], side: 'right', front: [7, 10], deep: [8, 10], between: [0.15, 0.8], empty: 0.2, damage: [0.55, 0.97], plot: 0 },
    { id: 'neufS2', line: [[200, 250.5], [270, 249.5]], side: 'right', front: [7, 10], deep: [8, 10], between: [0.15, 0.8], empty: 0.2, damage: [0.55, 0.97], plot: 0 },
    { id: 'neufS3', line: [[284, 249], [416, 247]], side: 'right', front: [7, 10], deep: [8, 10], between: [0.15, 0.8], empty: 0.2, damage: [0.55, 0.97], plot: 0 },
    { id: 'neufS4', line: [[432, 246.5], [484, 246.5], [540, 246]], side: 'right', front: [7, 10], deep: [8, 9], between: [0.15, 0.8], empty: 0.2, damage: [0.55, 0.97], plot: 0 },
    // What stood in the courts behind: workshops, stables, wash-houses, wood sheds.
    ...backs.map(([id, line, side]) => ({ id, line, side, front: [5, 9] as [number, number], deep: [4.5, 6.5] as [number, number], between: [1.5, 7] as [number, number], empty: 0.3, damage: [0.4, 0.97] as [number, number], plot: 0, kinds: ['shed', 'shed', 'house', 'barn'] as ('shed' | 'house' | 'barn')[] })),
    // The street to Torigni: wider, newer, half its fronts still stand.
    { id: 'torN1', line: [[110, 190.5], [188, 195.5]], side: 'left', front: [8, 12], deep: [8, 10], between: [0.2, 2], empty: 0.22, damage: [0.45, 0.95], plot: 0 },
    { id: 'torN2', line: [[203, 196.5], [272, 200]], side: 'left', front: [8, 12], deep: [8, 10], between: [0.2, 2], empty: 0.22, damage: [0.45, 0.95], plot: 0 },
    { id: 'torN3', line: [[286, 200.5], [414, 207.5]], side: 'left', front: [8, 12], deep: [8, 10], between: [0, 2], empty: 0.22, damage: [0.45, 0.95], plot: 0 },
    { id: 'torN4', line: [[430, 209], [484, 212], [518, 222]], side: 'left', front: [8, 12], deep: [7, 8], between: [0, 2], empty: 0.22, damage: [0.45, 0.95], plot: 0 },
    { id: 'torS1', line: [[108, 177.5], [186, 183]], side: 'right', front: [8, 12], deep: [8, 10], between: [0, 3], empty: 0.22, damage: [0.45, 0.95], plot: 24 },
    { id: 'torS2', line: [[204, 184], [278, 188], [410, 195]], side: 'right', front: [8, 12], deep: [8, 10], between: [0, 3], empty: 0.22, damage: [0.45, 0.95], plot: 26 },
    { id: 'torS3', line: [[430, 196.5], [486, 200], [526, 212], [552, 224]], side: 'right', front: [8, 12], deep: [8, 10], between: [0, 4], empty: 0.22, damage: [0.45, 0.95], plot: 26 },
    // La Bascule, and the three roads that meet there.
    { id: 'bascule', line: [[596, 224], [626, 192.5], [656, 162]], side: 'left', front: [9, 12], deep: [7, 9], between: [1, 8], empty: 0.2, damage: [0.4, 0.9], plot: 24 },
    { id: 'basculeWest', line: [[578, 223.5], [616.5, 184.5], [646, 154.5]], side: 'right', front: [9, 12], deep: [7, 9], between: [2, 9], empty: 0.2, damage: [0.4, 0.9], plot: 26 },
    { id: 'bayeuxN', line: [[590, 253], [647, 257.5], [716, 260.5]], side: 'left', front: [9, 12], deep: [7, 9], between: [1, 9], empty: 0.2, damage: [0.35, 0.9], plot: 0 },
    { id: 'bayeuxS', line: [[600, 243.5], [647, 246.5], [716, 249.5]], side: 'right', front: [9, 12], deep: [7, 9], between: [1, 9], empty: 0.2, damage: [0.35, 0.9], plot: 26 },
    // Around the Champ de Mars.
    { id: 'marsS1', line: [[194, 314], [214, 312.5], [288, 316]], side: 'right', front: [8, 12], deep: [8, 9], between: [0, 2], empty: 0.2, damage: [0.4, 0.95], plot: 0 },
    { id: 'marsS2', line: [[300, 317], [366, 321]], side: 'right', front: [8, 12], deep: [8, 9], between: [0, 2], empty: 0.2, damage: [0.4, 0.95], plot: 0 },
    { id: 'marsW', line: [[178, 408], [180, 373], [183, 332]], side: 'right', front: [8, 12], deep: [8, 9], between: [0, 2], empty: 0.15, damage: [0.4, 0.95], plot: 26 },
    { id: 'marsN', line: [[208, 423], [300, 422.5], [360, 420.5]], side: 'left', front: [8, 12], deep: [8, 9], between: [0, 5], empty: 0.25, damage: [0.4, 0.95], plot: 26 },
    { id: 'laitiereE', line: [[101, 262], [101, 300], [98, 336]], side: 'right', front: [8, 12], deep: [8, 9], between: [0, 2], empty: 0.2, damage: [0.5, 0.95], plot: 0 },
    { id: 'laitiereW', line: [[90, 262], [91, 300], [88, 336]], side: 'left', front: [8, 12], deep: [8, 9], between: [0, 2], empty: 0.2, damage: [0.5, 0.95], plot: 24 },
    { id: 'noyersS', line: [[4, 342], [39, 346], [72, 346]], side: 'right', front: [8, 12], deep: [7, 9], between: [0, 3], empty: 0.2, damage: [0.4, 0.95], plot: 24 },
    { id: 'isignyWest', line: [[543, 488], [545.5, 462], [546.5, 447]], side: 'right', front: [8, 11], deep: [7, 8], between: [1, 5], empty: 0.2, damage: [0.35, 0.85], plot: 22 },
    // The lower town.
    { id: 'marneN1', line: [[90, 53], [145, 43.5], [195, 36.5], [222, 32]], side: 'left', front: [8, 12], deep: [7, 9], between: [0, 4], empty: 0.2, damage: [0.35, 0.9], plot: 26 },
    { id: 'marneN2', line: [[244, 32], [278, 34.5], [339, 42.5], [392, 48.5], [440, 54]], side: 'left', front: [8, 12], deep: [7, 9], between: [0, 6], empty: 0.25, damage: [0.35, 0.9], plot: 24 },
    { id: 'marneN3', line: [[458, 57], [543, 66.5], [576, 68.5], [619, 62.5]], side: 'left', front: [8, 12], deep: [7, 9], between: [1, 9], empty: 0.25, damage: [0.3, 0.85], plot: 24 },
    { id: 'marneS', line: [[140, 34], [195, 25.5], [231, 20.5], [278, 23.5], [324, 30]], side: 'right', front: [8, 12], deep: [7, 9], between: [1, 9], empty: 0.25, damage: [0.3, 0.85], plot: 0 },
    { id: 'octaveW', line: [[70, 168], [70, 129], [73, 90], [76, 62]], side: 'right', front: [8, 12], deep: [8, 9], between: [0, 3], empty: 0.2, damage: [0.4, 0.95], plot: 24 },
    { id: 'octaveE', line: [[78, 160], [80, 129], [82, 98]], side: 'left', front: [8, 12], deep: [8, 9], between: [0, 3], empty: 0.2, damage: [0.4, 0.95], plot: 22 },
    { id: 'valleyS', line: [[330, 578], [262, 554.5], [217, 543.5]], side: 'left', front: [8, 12], deep: [6.5, 7.5], between: [2, 10], empty: 0.2, damage: [0.3, 0.8], plot: 0 },
  ],
  villages: [[[-10, 40], [100, 40], [230, 12], [450, 40], [640, 40], [723, 100], [723, 300], [570, 292], [556, 530], [520, 534], [360, 500], [260, 480], [120, 480], [80, 420], [80, 370], [-10, 360]], [[200, 530], [340, 570], [400, 600], [400, 620], [330, 600], [200, 560]]],
  open: [
    // The Champ de Mars, the stud farm, the cemetery, the great garden in the north, the slope below the edge.
    [[186, 322], [186, 414], [366, 412], [370, 330]], [[383, 336], [380, 434], [536, 438], [540, 330]], [[564, 298], [560, 480], [714, 506], [718, 338]], [[-10, 180], [-10, 250], [94, 250], [94, 188]],
    [[100, 480], [190, 496], [260, 480], [366, 512], [470, 550], [520, 540], [560, 516], [570, 570], [500, 626], [410, 606], [340, 580], [220, 545], [110, 516], [20, 440], [70, 420]],
  ],
  divide: { largest: 4600, smallest: 1500 },
  mix: { pasture: 4.4, meadow: 2.4, orchard: 2.6, oldOrchard: 2, garden: 0.5, crops: 0.8 },
  fields: [
    { at: [500, 262], use: 'pasture', whole: true }, { at: [600, 340], use: 'pasture', whole: true }, { at: [680, 440], use: 'pasture', whole: true }, { at: [600, 460], use: 'pasture', whole: true }, { at: [600, 420], use: 'pasture', whole: true }, { at: [680, 360], use: 'pasture', whole: true }, { at: [590, 340], use: 'pasture', whole: true },
    { at: [40, 215], use: 'yard', whole: true }, { at: [12, 315], use: 'oldOrchard' }, { at: [12, 280], use: 'garden' }, { at: [460, 320], use: 'yard', whole: true }, { at: [230, 562], use: 'meadow', whole: true }, { at: [380, 612], use: 'meadow', whole: true }, { at: [560, 624], use: 'meadow', whole: true }, { at: [660, 596], use: 'meadow' }, { at: [70, 510], use: 'meadow' }, { at: [640, 272], use: 'pasture' }, { at: [500, 480], use: 'oldOrchard' }, { at: [130, 420], use: 'oldOrchard' },
    { at: [60, 460], use: 'waste' }, { at: [640, 540], use: 'pasture' }, { at: [620, 520], use: 'pasture' },
    { at: [280, 125], use: 'garden' }, { at: [230, 125], use: 'lowOrchard' }, { at: [340, 125], use: 'lowOrchard' }, { at: [500, 112], use: 'lowOrchard' },
  ],
  woods: [
    // The steep slope under the northern edge.
    { outline: [[110, 492], [160, 502], [200, 506], [240, 496], [262, 500], [330, 526], [360, 540], [350, 566], [280, 546], [214, 532], [150, 528], [112, 508]], spacing: 6.2, kinds: ['elm', 'birch', 'oak'], bushes: 2.6 },
    { outline: [[396, 540], [450, 554], [500, 552], [520, 566], [480, 600], [420, 594], [394, 570]], spacing: 6.6, kinds: ['elm', 'oak', 'birch'], bushes: 2.4 },
  ],
  patches: [
    // The whole old town is dust and stone. Weeds have had six weeks.
    { outline: [[102, 192], [190, 197], [280, 202], [420, 208], [486, 212], [520, 222], [554, 238], [554, 256], [460, 260], [456, 304], [372, 304], [372, 324], [190, 317], [102, 326]], surface: 'courtyard', soft: 1.4 },
    { outline: [[84, 168], [190, 174], [280, 180], [420, 187], [486, 191], [530, 206], [556, 224], [540, 226], [486, 203], [280, 191], [84, 181]], surface: 'courtyard', soft: 1.4 },
    ...rubble.map(([x, y, rx, ry]) => ({ outline: Array.from({ length: 9 }, (_, k): P => [x + rx * Math.cos(k * 0.7), y + ry * Math.sin(k * 0.7)]), surface: 'rubble' as const, soft: 3.5 })),
    // Where the paving of the main street still shows between the hills.
    { outline: [[100, 250], [190, 253], [280, 251], [380, 250], [480, 249.5], [552, 246], [552, 251], [480, 253.5], [380, 254], [280, 257], [190, 258], [100, 255]], surface: 'pavedRoad', soft: 1.6 },
    // The squares.
    { outline: [[556, 232], [574, 226], [588, 236], [586, 250], [566, 258], [554, 248]], surface: 'pavedRoad', soft: 0.6 },
    { outline: [[2, 196], [92, 196], [92, 246], [2, 244]], surface: 'pavedRoad', soft: 1 }, { outline: [[462, 262], [532, 266], [530, 304], [460, 300]], surface: 'courtyard', soft: 1 },
    { outline: [[30, 222], [56, 218], [62, 232], [40, 238]], surface: 'rubble', soft: 4 }, { outline: [[4, 200], [14, 200], [14, 240], [4, 240]], surface: 'grass', soft: 3 }, { outline: [[70, 200], [86, 202], [84, 222], [72, 220]], surface: 'grass', soft: 3 },
    { outline: [[186, 322], [368, 329], [364, 412], [186, 414]], surface: 'courtyard', soft: 1 }, { outline: [[210, 340], [344, 344], [342, 396], [210, 396]], surface: 'grass', soft: 3 },
    { outline: [[386, 338], [536, 332], [534, 436], [383, 432]], surface: 'courtyard', soft: 2 }, { outline: [[430, 372], [486, 372], [486, 404], [430, 404]], surface: 'grass', soft: 2 },
  ],
  harm: { wrecked: 0.72, hit: 0.14 },
  buildings: [
    ...heaps.map(([x, y, across, long, front], i) => ({ id: `fallen${i + 1}`, kind: 'ruin' as const, at: [x, y] as P, size: [long, across] as [number, number], front: front - 90, storeys: 2, damage: 0.97 })),
    { id: 'saintecroix', kind: 'church', at: [496, 283], size: [36, 13], front: 180, damage: 0.55 },
    { id: 'cornerInn', kind: 'shop', at: [546, 268], size: [13, 9], front: 90, storeys: 3, damage: 0.5 },
    { id: 'presbytery', kind: 'house', at: [446, 292], size: [12, 8], front: 270, damage: 0.6 },
    // The stud farm.
    { id: 'stable1', kind: 'barn', at: [408, 418], size: [40, 9], front: 180, walls: 'stone', roof: 'slate', damage: 0.5 },
    { id: 'stable2', kind: 'barn', at: [506, 420], size: [40, 9], front: 180, walls: 'stone', roof: 'slate', damage: 0.7 },
    { id: 'stable3', kind: 'barn', at: [398, 370], size: [40, 9], front: 90, walls: 'stone', roof: 'slate', damage: 0.65 },
    { id: 'stable4', kind: 'barn', at: [520, 370], size: [42, 9], front: 270, walls: 'stone', roof: 'slate', damage: 0.45 },
    { id: 'studHouse', kind: 'manor', at: [458, 344], size: [24, 10], front: 0, storeys: 3, damage: 0.55 },
    // The prison: thick walls, small windows. Its gate still stands today.
    { id: 'prison', kind: 'factory', at: [46, 270], size: [38, 13], front: 180, storeys: 3, walls: 'stone', roof: 'slate', damage: 0.5 },
    { id: 'school', kind: 'manor', alone: true, at: [238, 152], size: [26, 10], front: 180, storeys: 3, damage: 0.6 },
    { id: 'marketHall', kind: 'factory', at: [34, 160], size: [30, 14], front: 0, storeys: 1, walls: 'brick', roof: 'tin', damage: 0.7 },
    { id: 'garage', kind: 'factory', at: [606, 296], size: [18, 11], front: 340, storeys: 1, walls: 'brick', roof: 'tin', damage: 0.4 },
    // The great family vault, and smaller ones.
    { id: 'vault', kind: 'shed', at: [604, 398], size: [8, 6], front: 170, walls: 'stone', roof: 'slate', damage: 0.1 },
    { id: 'vault2', kind: 'shed', at: [652, 376], size: [4.5, 4], front: 10, walls: 'stone', roof: 'slate', damage: 0.3 }, { id: 'vault3', kind: 'shed', at: [644, 420], size: [4.5, 4], front: 190, walls: 'stone', roof: 'slate', damage: 0.2 }, { id: 'vault4', kind: 'shed', at: [590, 352], size: [4.5, 4], front: 80, walls: 'stone', roof: 'slate', damage: 0.6 }, { id: 'vault5', kind: 'shed', at: [686, 440], size: [4.5, 4], front: 190, walls: 'stone', roof: 'slate', damage: 0.15 },
    { id: 'tannery', kind: 'factory', at: [438, 600], size: [22, 10], front: 340, storeys: 2, walls: 'stone', roof: 'slate', damage: 0.5 },
    { id: 'valleyMill', kind: 'factory', at: [150, 580], size: [18, 9], front: 180, storeys: 2, walls: 'stone', roof: 'slate', damage: 0.4 },
    { id: 'valleyHouse', kind: 'house', at: [608, 562], size: [12, 7], front: 0, damage: 0.35 }, { id: 'valleyHouse2', kind: 'house', at: [672, 572], size: [13, 7], front: 0, damage: 0.4 },
    { id: 'southFarm', kind: 'farmhouse', at: [420, 22], size: [16, 7], front: 350, damage: 0.4 },
  ],
  gaps: [
    // The cemetery: one gate, and the holes the shells made.
    { at: [561, 372], width: 4 }, { at: [560, 440], kind: 'hole' }, { at: [562, 318], kind: 'hole' }, { at: [561, 346], kind: 'hole', width: 5 }, { at: [559, 466], kind: 'hole' }, { at: [540, 356], kind: 'hole', width: 5 }, { at: [538, 432], kind: 'hole' }, { at: [600, 303], kind: 'hole' }, { at: [662, 320], kind: 'hole' }, { at: [600, 492], kind: 'hole' }, { at: [680, 503], kind: 'hole' }, { at: [620, 495] },
    // The stud farm.
    { at: [380, 384], width: 4 }, { at: [500, 327], width: 4 }, { at: [420, 330], kind: 'hole' }, { at: [539, 400], kind: 'hole' }, { at: [460, 441], kind: 'hole' }, { at: [382, 350], kind: 'hole' },
    { at: [43, 327], width: 4 }, { at: [26, 300], kind: 'hole' }, { at: [61, 300], kind: 'hole' }, { at: [12, 297] },
    { at: [461, 280], width: 4 }, { at: [496, 303], kind: 'hole' }, { at: [531, 284] },
    // Mouse-holes in the long garden walls.
    { at: [220, 226], kind: 'hole' }, { at: [254, 226], kind: 'hole' }, { at: [306, 227], kind: 'hole' }, { at: [340, 229], kind: 'hole' }, { at: [372, 229], kind: 'hole' }, { at: [402, 230], kind: 'hole' }, { at: [450, 231], kind: 'hole' }, { at: [484, 232], kind: 'hole' }, { at: [520, 234], kind: 'hole' }, { at: [130, 219], kind: 'hole' }, { at: [166, 221], kind: 'hole' },
    { at: [230, 144] }, { at: [310, 141], kind: 'hole' }, { at: [350, 138] }, { at: [240, 110] }, { at: [324, 109], kind: 'hole' }, { at: [420, 128] }, { at: [490, 132], kind: 'hole' }, { at: [560, 132] }, { at: [480, 93] }, { at: [560, 97], kind: 'hole' }, { at: [620, 95] }, { at: [120, 86] }, { at: [170, 82], kind: 'hole' },
    { at: [303, 96] }, { at: [303, 124], kind: 'hole' }, { at: [458, 112] }, { at: [454, 160], kind: 'hole' }, { at: [542, 116] }, { at: [548, 160], kind: 'hole' }, { at: [252, 90] }, { at: [252, 128], kind: 'hole' },
    { at: [180, 493], kind: 'hole' }, { at: [330, 497], kind: 'hole' }, { at: [400, 525], kind: 'hole' }, { at: [500, 543], kind: 'hole' },
  ],
  dugIn: [
    { at: [190, 494], long: 14 }, { at: [330, 499], long: 14 }, { at: [450, 543], long: 14 }, { at: [384, 400], long: 14 }, { at: [470, 270], long: 12 }, { at: [560, 340], long: 14 }, { at: [520, 134], long: 14 },
  ],
  paths: [[[604, 380], [604, 392]], [[380, 384], [440, 388], [500, 384], [500, 327]], [[461, 280], [476, 280]], [[90, 432], [60, 440], [31, 465]]],
  rows: [
    // Plane trees around the Champ de Mars, or what is left of them.
    { line: [[196, 330], [360, 337]], kind: 'elm', every: 12 }, { line: [[198, 405], [356, 404]], kind: 'elm', every: 12 }, { line: [[196, 340], [195, 400]], kind: 'elm', every: 12 }, { line: [[358, 344], [355, 400]], kind: 'elm', every: 12 },
    { line: [[8, 204], [86, 206]], kind: 'elm', every: 13 }, { line: [[566, 380], [596, 385]], kind: 'elm', every: 10 }, { line: [[612, 386], [710, 402]], kind: 'elm', every: 14 }, { line: [[640, 330], [636, 370]], kind: 'elm', every: 13 },
    { line: [[130, 560], [240, 574], [330, 596]], kind: 'willow', every: 12 }, { line: [[610, 636], [710, 634]], kind: 'willow', every: 11 },
  ],
  trees: [
    { at: [468, 304], kind: 'elm', crown: 4.4, height: 13 }, { at: [458, 388], kind: 'elm', crown: 6, height: 16 }, { at: [446, 382], kind: 'elm', crown: 5, height: 15 }, { at: [270, 154], kind: 'elm', crown: 4.6, height: 14 },
  ],
  props: [
    ...Array.from({ length: 12 }, (_, r) => Array.from({ length: 26 }, (_, c): [string, number, number, number] => ['grave', 572 + c * 5.4 + (r % 2) * 1.3, 316 + r * 14 + c * 1.1 + (r % 3), 0]))
      .flat().filter(([, x, y], n) => (n * 7) % 11 > 3 && y > 312 + (x - 574) * 0.29 && y < 480 + (x - 570) * 0.12 && Math.abs(y - (374 + (x - 553) * 0.16)) > 3.6 && Math.abs(x - 631) > 4 && ![[604, 398], [652, 376], [644, 420], [590, 352], [686, 440]].some(([a, b]) => Math.hypot(x - a!, y - b!) < 6.5)),
    ...fronts.map(([x, y], n): [string, number, number, number] => ['rubblePile', x, y, (n * 67) % 360]),
    // Heaps of stone along both sides of the tank street. A tank gets through, a column does not turn.
    ...([[540, 219.5], [512, 219], [470, 209.5], [446, 199.5], [404, 205], [388, 196.5], [360, 203], [338, 193.5], [316, 200.5], [258, 197.5], [236, 188.5], [214, 195], [170, 185], [150, 191.5], [126, 182]] as P[]).map(([x, y]): [string, number, number] => ['rubblePile', x, y]),
    // The road block by the cemetery, pushed aside, and the gun position at the other end.
    ['logPile', 548, 344, 90], ['cart', 560, 346, 70], ['barrel', 547, 340], ['barrel', 546.4, 341.6], ['sandbags', 92, 178, 90], ['sandbags', 92, 189, 90], ['sandbags', 92, 180, 90], ['crate', 88, 176, 20], ['crate', 87, 177.6, 60],
    ['crate', 484, 298, 15], ['bench', 470, 299, 90], ['planks', 506, 273, 40], ['calvary', 524, 298, 200], ['grave', 516, 298, 0], ['grave', 513.4, 298, 0], ['grave', 510.8, 298.2, 0], ['bench', 40, 316, 0], ['handcart', 72, 214, 40],
    ['pump', 394, 312], ['bench', 210, 334, 0], ['bench', 260, 336, 0], ['bench', 330, 400, 180], ['signpost', 574, 252, 60], ['signpost', 558, 228, 200], ['calvary', 631, 392, 180], ['trough', 440, 366, 0], ['trough', 480, 410, 0], ['cart', 436, 400, 40], ['deadHorse', 470, 380, 20], ['deadHorse', 450, 398, 200],
    ['washingLine', 300, 150, 90], ['well', 268, 130], ['well', 486, 120], ['henhouse', 420, 118, 20], ['cart', 240, 330, 60], ['barrel', 226, 410], ['crate', 300, 340, 10], ['crate', 301.4, 341, 40], ['cart', 126, 255, 70], ['logPile', 424, 600, 70], ['barrel', 408, 624], ['barrel', 409, 625.6], 
    ['cart', 20, 226, 30], ['planks', 60, 230, 100], ['rubblePile', 46, 226], ['rubblePile', 36, 232], ['cart', 62, 208, 200], ['barrel', 60, 211], ['barrel', 61.2, 212], ['bench', 12, 212, 90], ['bench', 78, 214, 90], ['logPile', 74, 240, 0], ['deadHorse', 58, 206, 40], ['planks', 24, 206, 30], ['sandbags', 64, 252, 180], ['sandbags', 60, 252, 180], ['crate', 598, 404, 0], ['crate', 599.4, 405, 30], ['deadCow', 640, 530, 90], ['haystack', 60, 612], ['haystack', 80, 604], ['cart', 540, 584, 60],
  ],
  // Burnt out on 6 and 7 June, pushed aside since.
  before: { wrecks: [
    { vehicle: 'sdkfz251', at: { x: 28, y: 214 }, heading: 0.4, burnt: true }, { vehicle: 'sdkfz251', at: { x: 38, y: 207 }, heading: 1.9, burnt: true }, { vehicle: 'stug3', at: { x: 214, y: 404 }, heading: 2.4, burnt: true }, { vehicle: 'sdkfz251', at: { x: 340, y: 345 }, heading: 5.2, burnt: true },
  ] },
  shelled: [
    { at: [280, 370], radius: 90, craters: 60 }, { at: [330, 230], radius: 130, craters: 60 }, { at: [180, 230], radius: 110, craters: 50 }, { at: [480, 240], radius: 100, craters: 46 }, { at: [570, 240], radius: 60, craters: 46 }, { at: [620, 390], radius: 90, craters: 60 }, { at: [460, 390], radius: 80, craters: 34 }, { at: [50, 215], radius: 70, craters: 70 }, { at: [400, 120], radius: 150, craters: 50 }, { at: [150, 100], radius: 90, craters: 26 }, { at: [360, 560], radius: 120, craters: 40 }, { at: [620, 170], radius: 80, craters: 24 },
  ],
  places: [
    { id: 'croix', name: 'Sainte-Croix', at: [486, 276], radius: 28, value: 2 },
    { id: 'mars', name: 'The Champ de Mars', at: [300, 368], radius: 36, value: 2 },
    { id: 'neufbourg', name: 'Rue du Neufbourg', at: [380, 252], radius: 34, value: 3 },
    { id: 'studfarm', name: 'The stud farm', at: [458, 384], radius: 34, value: 2 },
    { id: 'basculePlace', name: 'La Bascule', at: [566, 242], radius: 24, value: 1 },
    { id: 'prisonGate', name: 'The prison', at: [56, 240], radius: 30, value: 1 },
    { id: 'dolleeBridge', name: 'The bridge over the Dollée', at: [342, 600], radius: 24, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'The cemetery and La Bascule', outline: [[560, 222], [600, 214], [720, 222], [720, 574], [604, 546], [566, 520], [558, 486], [558, 300]] },
    { role: 'attacker', name: 'The road in the valley', use: 'start', outline: [[604, 550], [720, 578], [720, 640], [560, 640], [560, 596], [580, 572]] },
    { role: 'defender', name: 'The town', outline: [[0, 0], [440, 0], [446, 180], [494, 206], [504, 246], [504, 310], [496, 330], [484, 440], [440, 520], [360, 500], [380, 590], [330, 590], [200, 540], [0, 430]] },
  ],
  views: [
    { name: 'far', at: [360, 320], width: 1100 }, { name: 'normal', at: [440, 260], width: 230 }, { name: 'close', at: [496, 270], width: 85 },
    { name: 'mars', at: [280, 366], width: 220 }, { name: 'bascule', at: [566, 246], width: 120 }, { name: 'cemetery', at: [630, 400], width: 190 }, { name: 'west', at: [90, 250], width: 200 }, { name: 'gardens', at: [420, 120], width: 230 }, { name: 'edge', at: [330, 540], width: 210 },
  ],
  approaches: [
    { name: 'From house to house', path: [[580, 372], [553, 372], [539, 400], [500, 398], [500, 327], [470, 311], [440, 306], [393, 304], [378, 301], [378, 284], [382.6, 276], [382, 262], [374, 256], [362, 249.4], [350, 252], [341, 255.9], [319, 249.8], [306, 253], [292, 256.5], [276, 254], [262, 250.9], [240, 257.5], [218, 251.4], [191, 255], [180, 257.9], [158, 250.9], [136, 256.3], [114, 249.5], [95, 253]],
      drawback: 'Hidden at every step and never fast. Behind each heap is the next house, and each house takes a team' },
    { name: 'The street to Torigni', path: [[590, 380], [553, 372], [556, 318], [564, 240], [525, 218], [485, 206], [422, 202], [278, 194], [195, 190], [100, 184], [60, 220]],
      drawback: 'The only straight way for tanks. One gun by the prison looks down all four hundred and fifty metres of it', vehicles: true },
    { name: 'Along the northern edge', path: [[600, 492], [600, 536], [570, 522], [541, 511], [477, 539], [430, 527], [367, 502], [360, 484], [368, 415], [280, 370]],
      drawback: 'Open road, tanks can follow, and it comes out on the Champ de Mars, which is empty and has windows on four sides', vehicles: true },
    { name: 'Up from the valley', path: [[620, 580], [559, 587], [510, 630], [452, 625], [357, 592], [383, 556], [365, 527], [321, 508], [259, 468], [240, 446], [200, 440], [194, 420], [230, 390], [280, 370]],
      drawback: 'Nobody in the town sees you coming, but the lane up is steep and narrow, and the wall at its top sees all of it' },
    { name: 'Through the gardens in the south', path: [[584, 304], [584, 262], [574, 240], [566, 226], [566, 190], [558, 152], [520, 134], [454, 112], [380, 88], [309, 77], [232, 64], [200, 98], [199, 130], [195, 190], [191, 256]],
      drawback: 'Wall after wall, each needs a hole. No one can help you there, and whoever is hit stays there' },
  ],
  longViews: [
    { name: 'The street to Torigni, seen from its end', from: [100, 184], radius: 40 },
    { name: 'The Champ de Mars', from: [280, 368], radius: 105 },
    { name: 'The northern edge over the valley', from: [300, 500], radius: 230 },
    { name: 'The gardens on the southern slope', from: [420, 110], radius: 170 },
    { name: 'The cemetery', from: [640, 400], radius: 110 },
    { name: 'The lower road', from: [40, 40], radius: 60 },
    { name: 'The meadows below the town', from: [60, 560], radius: 100 },
  ],
};

export const build = (): BattleMap => compose(plan);
