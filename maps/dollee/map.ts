import { compose } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * The Dollée valley, 18 July 1944. The stream is the only trench: see NOTES.md for sources, what is real and what is invented.
 * North is up. The Americans come down the bare northern slope. On the terrace in the south stands Saint-Lô.
 */
/** The hay of the northern height stands in heaps. They are all there is to hide behind on the brow. */
const hay: [string, number, number][] = [[30, 452], [60, 458], [124, 456], [150, 470], [168, 448], [196, 472], [206, 446], [236, 462], [248, 440], [282, 452], [300, 436], [344, 444], [362, 430], [392, 446], [410, 428], [230, 392], [280, 376], [340, 380], [470, 380], [520, 412], [548, 388], [536, 350], [628, 306], [664, 312], [690, 300], [582, 300], [100, 366], [86, 330]]
  .map(([x, y]) => ['haystack', x!, y!]);

export const plan: MapPlan = {
  id: 'dollee', name: 'The Dollée valley', width: 720, height: 600, seed: 1807, season: 'summer',
  ground: {
    step: 40, base: 20, rough: 0.25,
    heights: [
      [49.6, 51.8, 54.4, 56.0, 56.3, 56.6, 57.2, 57.7, 57.6, 57.5, 58.1, 59.0, 60.2, 61.6, 62.2, 62.3, 63.3, 63.8, 63.5],
      [48.0, 50.6, 53.6, 55.7, 55.9, 55.6, 55.8, 56.0, 55.8, 55.4, 55.1, 54.9, 55.5, 57.0, 57.7, 58.0, 59.9, 61.0, 60.9],
      [43.5, 47.2, 51.4, 54.0, 53.9, 53.0, 52.0, 50.9, 50.2, 50.4, 50.4, 50.1, 50.8, 52.4, 53.0, 53.5, 55.3, 56.4, 57.1],
      [34.2, 38.7, 44.8, 48.7, 49.5, 48.1, 45.1, 42.6, 42.1, 43.1, 44.1, 44.2, 44.9, 45.8, 45.9, 47.1, 49.4, 50.9, 53.2],
      [26.9, 29.7, 34.4, 39.0, 41.6, 40.4, 36.3, 34.0, 34.5, 36.0, 37.3, 37.6, 38.1, 38.3, 38.3, 39.8, 42.4, 44.7, 48.0],
      [27.1, 26.7, 27.4, 29.9, 32.8, 32.5, 30.1, 30.3, 32.5, 33.9, 34.2, 34.2, 35.1, 35.9, 36.0, 36.5, 37.5, 38.7, 40.6],
      [31.8, 29.6, 27.4, 27.0, 28.5, 30.2, 32.2, 35.8, 39.2, 40.5, 40.0, 39.4, 40.2, 41.1, 41.3, 40.9, 39.5, 37.9, 36.7],
      [37.2, 34.7, 31.4, 30.0, 31.8, 36.2, 41.9, 47.7, 51.3, 52.7, 52.8, 51.9, 51.1, 51.1, 52.0, 51.8, 49.6, 46.0, 41.4],
      [42.5, 41.6, 38.6, 37.5, 40.6, 46.0, 52.5, 59.4, 63.7, 65.4, 66.2, 65.6, 63.7, 62.9, 64.0, 64.7, 63.1, 57.9, 49.9],
      [47.5, 49.3, 47.9, 47.4, 50.8, 56.0, 62.2, 69.1, 73.9, 76.1, 76.8, 76.4, 74.6, 73.5, 74.3, 75.3, 74.2, 67.4, 57.3],
      [52.8, 56.2, 56.4, 56.6, 59.7, 64.9, 70.9, 76.5, 80.4, 82.7, 83.3, 83.0, 81.8, 80.9, 81.4, 82.2, 80.8, 73.9, 64.5],
      [57.6, 61.9, 62.7, 63.3, 66.0, 70.7, 76.0, 80.5, 83.4, 85.1, 85.9, 86.1, 85.7, 85.3, 85.7, 85.9, 84.0, 78.7, 72.3],
      [58.1, 63.6, 65.7, 67.1, 69.6, 73.2, 77.4, 81.5, 84.3, 85.8, 86.9, 87.6, 87.8, 87.9, 88.3, 88.0, 86.0, 82.5, 78.7],
      [55.5, 61.9, 66.3, 69.0, 71.5, 74.4, 77.9, 81.7, 84.6, 86.4, 87.8, 88.8, 89.2, 89.4, 89.9, 89.6, 87.9, 85.4, 82.5],
      [55.0, 60.1, 66.0, 70.2, 73.2, 75.8, 79.0, 82.7, 85.3, 87.0, 88.8, 90.1, 90.4, 90.5, 91.1, 90.9, 89.5, 87.5, 85.2],
      [57.9, 58.8, 64.5, 70.5, 74.7, 77.8, 80.5, 83.6, 85.7, 87.3, 89.3, 90.6, 91.1, 91.7, 92.6, 92.2, 90.9, 89.3, 87.7],
    ],
  },
  roads: [
    // The highway from Isigny. It crosses the stream in the east and climbs along the southern slope, side on to nobody and in view of everybody.
    { id: 'isignyRoad', points: [[723, 288], [696, 269], [652, 262], [612, 241], [595, 229], [562, 204], [516, 174], [486, 153], [464, 144], [378, 126], [342, 117], [252, 95], [236, 87], [217, 76], [211, 58], [212, 38], [214, -3]], surface: 'pavedRoad', width: 5.4, traffic: 0.8 },
    { id: 'verdunRoad', points: [[-3, 50], [18, 57], [92, 87], [121, 97], [148, 99], [181, 88], [203, 74], [211, 58]], surface: 'pavedRoad', width: 5, traffic: 0.6 },
    // The road at the foot of the southern slope, from the mill to the highway.
    { id: 'mesnilRoad', points: [[-3, 146], [27, 155], [75, 172], [114, 185], [152, 195], [185, 180], [202, 163], [221, 148], [243, 139], [310, 141], [368, 152], [430, 153], [463, 160], [486, 153]], surface: 'dirtRoad', width: 4, traffic: 0.5 },
    { id: 'roquetteLane', points: [[178, 603], [166, 583], [151, 557], [131, 518], [105, 474], [96, 439], [90, 420]], surface: 'dirtRoad', width: 3.8, traffic: 0.5, sunken: 1.2, hedges: 'both', hedge: { height: 3.6, trees: 9 } },
    // Where the slope begins, the banks end. From here on the lane is only a white line down a green hill.
    { id: 'roquetteOpen', points: [[90, 420], [82, 397], [66, 335], [58, 307], [35, 261], [1, 220], [-3, 217]], surface: 'dirtRoad', width: 3.6, traffic: 0.5 },
    { id: 'costilsLane', points: [[131, 518], [178, 504], [227, 494], [318, 466], [367, 465], [430, 460], [478, 462], [489, 589], [492, 603]], surface: 'dirtRoad', width: 3.8, traffic: 0.6, hedges: 'both' },
    { id: 'millLane', points: [[82, 397], [98, 340], [106, 290], [110, 246], [114, 185]], surface: 'dirtRoad', width: 3.6, traffic: 0.4 },
    { id: 'acresLane', points: [[430, 460], [430, 410], [432, 365], [440, 344], [470, 310], [482, 280], [480, 244], [500, 226], [536, 217], [566, 216], [586, 222]], surface: 'track', width: 3.4, traffic: 0.4 },
    // The avenues of the cemetery.
    { id: 'avenue', points: [[222, 14], [262, 22], [330, 24], [420, 38], [502, 60]], surface: 'dirtRoad', width: 2.6, traffic: 0.2, vehicles: false },
    { id: 'avenueAcross', points: [[372, 31], [368, 68]], surface: 'dirtRoad', width: 2.2, traffic: 0.2, vehicles: false },
    { id: 'sheepPath', points: [[318, 466], [322, 390], [312, 310], [318, 240], [314, 180], [310, 141]], surface: 'track', width: 2, traffic: 0.2, vehicles: false },
  ],
  lines: [
    // The northern slope: bare from the brow down to the water. The last hedges stand along the lane, too far back to look into the valley.
    { id: 'browFence', kind: 'fence', points: [[0, 440], [50, 436], [88, 440]] },
    { id: 'browFence2', kind: 'fence', points: [[104, 440], [180, 432], [250, 424], [318, 420]] },
    { id: 'browFence3', kind: 'fence', points: [[326, 420], [380, 414], [426, 412]] },
    { id: 'browHedge', points: [[436, 404], [476, 408]], height: 3 },
    { id: 'topHedge4', points: [[596, 404], [640, 398], [720, 392]], height: 3.4 },
    { id: 'topHedge5', points: [[484, 470], [530, 452], [580, 430], [596, 404]], height: 3.4 },
    { id: 'slopeFence0', kind: 'fence', points: [[0, 346], [40, 340], [62, 338]] },
    { id: 'slopeFence1', kind: 'fence', points: [[94, 352], [180, 342], [260, 336], [314, 332]] },
    { id: 'slopeFence2', kind: 'fence', points: [[314, 332], [380, 326], [444, 336]] },
    { id: 'slopeFence3', kind: 'fence', points: [[200, 426], [208, 340], [196, 262]] },
    { id: 'slopeHedge', points: [[596, 404], [604, 366], [602, 330], [640, 330], [720, 336]], height: 2.6 },
    { id: 'slopeHedge3', points: [[640, 330], [652, 300], [648, 272]], height: 2.4 },
    { id: 'slopeFence4', kind: 'fence', points: [[640, 330], [646, 296], [652, 270]] },
    // The water: the stream in the north, the mill race in the south, and wet meadows between them.
    { id: 'dollee', kind: 'stream', points: [[720, 209], [704, 213], [689, 204], [668, 203], [650, 191], [628, 192], [612, 180], [594, 178], [574, 190], [554, 192], [540, 204], [524, 201], [508, 211], [492, 203], [476, 214], [462, 211], [446, 225], [429, 224], [412, 234], [396, 223], [378, 230], [362, 219], [342, 226], [324, 214], [304, 214], [292, 201], [276, 212], [260, 211], [244, 224], [224, 219], [208, 233], [190, 234], [178, 250], [158, 248], [146, 257], [128, 249], [108, 249], [90, 233], [74, 226], [62, 206], [44, 200], [30, 182], [14, 180], [0, 170]], curved: true, width: 4, height: 1.8 },
    { id: 'millRace', kind: 'stream', points: [[510, 184], [455, 176], [379, 174], [324, 165], [290, 156], [250, 156], [218, 172], [197, 190], [172, 210], [150, 232], [136, 250]], curved: true, width: 2.4, height: 1 },
    { id: 'drain1', kind: 'ditch', points: [[400, 176], [406, 226]], width: 1.4, height: 0.7 },
    { id: 'drain2', kind: 'ditch', points: [[286, 156], [282, 206]], width: 1.4, height: 0.7 },
    // The terrace: a hedge half-way, then the wall of the cemetery along the edge. It holds the ground up: breast high from within, more than a man from below.
    { id: 'terraceHedge', points: [[40, 118], [100, 128], [160, 128], [206, 112]], height: 2.8 },
    { id: 'cemeteryNorth', kind: 'stoneWall', straight: true, points: [[226, 53], [305, 62], [376, 72], [470, 84], [488, 88]], height: 1.15 },
    // Hedges of box and yew. The northern height looks down into the cemetery, and they are what hides a man there.
    { id: 'yew1', kind: 'hedge', straight: true, points: [[288, 26.5], [330, 28], [366, 34]], height: 2.1, trees: 0 }, { id: 'yew2', kind: 'hedge', straight: true, points: [[378, 36], [420, 42], [486, 58]], height: 2.1, trees: 0 },
    { id: 'yew3', kind: 'hedge', straight: true, points: [[240, 42], [286, 47], [362, 55]], height: 2.1, trees: 0 }, { id: 'yew4', kind: 'hedge', straight: true, points: [[376, 57], [430, 65], [478, 72]], height: 2.1, trees: 0 },
    { id: 'yew5', kind: 'hedge', straight: true, points: [[288, 11], [360, 13], [440, 22], [496, 36]], height: 2.1, trees: 0 },
    { id: 'cemeteryWest', kind: 'stoneWall', straight: true, points: [[223.5, 22], [223.5, 0]], height: 1.9 },
    { id: 'cemeteryEast', kind: 'stoneWall', straight: true, points: [[488, 88], [508, 42], [510, 0]], height: 1.9 },
    { id: 'eastTerrace', points: [[500, 98], [560, 110], [640, 126], [720, 140]], height: 3 },
    { id: 'eastTerrace2', points: [[512, 44], [600, 54], [720, 62]], height: 3 },
    { id: 'wireBottom', kind: 'wire', straight: true, points: [[240, 132], [310, 134], [372, 144]] },
    { id: 'wireBottom2', kind: 'wire', straight: true, points: [[120, 164], [70, 154], [30, 140]] },
  ],
  streets: [
    { id: 'verdunNorth', line: [[14, 62], [90, 92.5], [120, 103], [150, 105], [184, 93]], side: 'left', front: [8, 12], deep: [7, 8.5], between: [0, 4], empty: 0.15, damage: [0.2, 0.8], plot: 0 },
    { id: 'verdunSouth', line: [[18, 51], [93, 81], [122, 91], [148, 93], [180, 82]], side: 'right', front: [8, 12], deep: [7, 8.5], between: [0, 3], empty: 0.12, damage: [0.2, 0.8], plot: 24 },
    // These backs stand against the cemetery. Without them the northern height would look straight into the street.
    { id: 'gateEast', line: [[215.2, 50], [215, 22]], side: 'left', front: [8, 10], deep: [6, 7], between: [0.2, 1], damage: [0.45, 0.8], plot: 0 },
    { id: 'gateWest', line: [[206, 50], [207, 30], [209, 4]], side: 'right', front: [8, 11], deep: [7, 8.5], between: [0, 2], empty: 0.1, damage: [0.25, 0.8], plot: 0 },
  ],
  villages: [[[-10, 30], [-10, 110], [120, 130], [216, 120], [216, -10], [-10, -10]], [[60, 160], [60, 210], [150, 230], [160, 170], [100, 150]]],
  // The bare slope and the bottom of the valley.
  open: [[[0, 470], [92, 470], [104, 480], [178, 498], [318, 460], [426, 454], [484, 458], [530, 446], [580, 424], [594, 400], [598, 326], [724, 332], [724, 292], [700, 276], [650, 266], [598, 240], [560, 200], [486, 150], [400, 130], [260, 96], [214, 120], [40, 120], [0, 140], [0, 210]], [[500, 92], [720, 136], [720, 260], [600, 226]],
    // The cemetery is one place, from wall to wall.
    [[222, 0], [222, 36], [226, 54], [376, 74], [488, 90], [510, 44], [512, 0]]],
  divide: { largest: 5400, smallest: 1900 },
  mix: { pasture: 5, meadow: 2, orchard: 2.8, oldOrchard: 1.6, wheat: 1.4, cutHay: 1, crops: 0.8 },
  fields: [
    { at: [200, 460], use: 'cutHay' }, { at: [370, 440], use: 'cutHay' }, { at: [500, 430], use: 'pasture' }, { at: [40, 456], use: 'cutHay' }, { at: [150, 390], use: 'pasture' }, { at: [84, 320], use: 'pasture' }, { at: [260, 380], use: 'pasture' }, { at: [380, 370], use: 'pasture' }, { at: [560, 360], use: 'pasture' }, { at: [150, 300], use: 'pasture' }, { at: [260, 280], use: 'pasture' }, { at: [400, 280], use: 'meadow' }, { at: [520, 270], use: 'pasture' },
    { at: [40, 178], use: 'meadow' }, { at: [350, 196], use: 'meadow' }, { at: [230, 200], use: 'meadow' }, { at: [450, 192], use: 'meadow' }, { at: [640, 170], use: 'pasture' }, { at: [330, 100], use: 'pasture' }, { at: [300, 44], use: 'pasture', whole: true }, { at: [430, 60], use: 'pasture', whole: true }, { at: [420, 104], use: 'pasture' }, { at: [250, 80], use: 'pasture' }, { at: [260, 115], use: 'pasture' }, { at: [300, 124], use: 'cutHay' }, { at: [430, 142], use: 'pasture' }, { at: [600, 170], use: 'pasture' }, { at: [600, 80], use: 'pasture' }, { at: [560, 130], use: 'pasture' }, { at: [70, 135], use: 'orchard' },
  ],
  woods: [
    // What the shells have left of the wood on the southern slope.
    { outline: [[150, 176], [176, 160], [206, 140], [214, 122], [196, 118], [160, 134], [130, 136], [118, 160]], spacing: 5.4, kinds: ['oak', 'birch', 'elm'], bushes: 2.4 },
  ],
  patches: [
    // The mill pond, and ground that never dries.
    { outline: [[212, 204], [232, 202], [260, 198], [276, 190], [276, 180], [244, 176], [232, 184]], surface: 'shallowWater', soft: 2 },
    { outline: [[330, 180], [372, 182], [388, 206], [350, 214], [326, 204]], surface: 'marsh', soft: 7 }, { outline: [[420, 186], [470, 184], [488, 198], [440, 214]], surface: 'marsh', soft: 6 },
    { outline: [[176, 214], [200, 200], [206, 218], [180, 230]], surface: 'marsh', soft: 4 }, { outline: [[590, 186], [650, 200], [690, 212], [640, 226], [600, 210]], surface: 'marsh', soft: 5 },
    { outline: [[78, 178], [128, 194], [122, 218], [84, 206]], surface: 'courtyard', soft: 2 },
    { outline: [[404, 474], [450, 474], [450, 504], [406, 502]], surface: 'courtyard', soft: 2 },
    { outline: [[200, 40], [220, 40], [222, 74], [206, 80]], surface: 'pavedRoad', soft: 0.8 },
    { outline: [[30, 20], [90, 40], [150, 60], [150, 20], [60, 0]], surface: 'rubble', soft: 8 },
  ],
  harm: { wrecked: 0.26, hit: 0.16 },
  buildings: [
    // The cat's mill.
    { id: 'mill', kind: 'factory', at: [96, 208], size: [22, 10], front: 164, storeys: 3, walls: 'stone', roof: 'slate', damage: 0.45 },
    { id: 'millHouse', kind: 'farmhouse', at: [88, 184], size: [14, 7], front: 344, damage: 0.5 },
    { id: 'vault', kind: 'shed', at: [268, 35], size: [6.5, 5], front: 190, walls: 'stone', roof: 'slate', damage: 0.1 },
    { id: 'vault2', kind: 'shed', at: [326, 34], size: [4, 4], front: 190, walls: 'stone', roof: 'slate', damage: 0.3 }, { id: 'vault3', kind: 'shed', at: [398, 45], size: [4, 4], front: 190, walls: 'stone', roof: 'slate', damage: 0.15 }, { id: 'vault4', kind: 'shed', at: [446, 34], size: [4.5, 4], front: 10, walls: 'stone', roof: 'slate', damage: 0.5 },
    { id: 'cornerInn', kind: 'shop', at: [219.6, 63.5], size: [13, 7], front: 276, storeys: 3, damage: 0.5 },
    { id: 'gateHouse', kind: 'house', at: [232, 26], size: [10, 7], front: 272, damage: 0.55 },
    { id: 'costilsFarm', kind: 'farmhouse', at: [428, 508], size: [18, 7.5], front: 180, damage: 0.2 },
    { id: 'costilsBarn', kind: 'barn', at: [398, 490], size: [20, 8.5], front: 90, damage: 0.3 },
    { id: 'oakHouse', kind: 'house', at: [152, 530], size: [12, 7], front: 250, damage: 0.3 },
    { id: 'oakHouse2', kind: 'house', at: [108, 508], size: [12, 7], front: 70, damage: 0.35 },
    { id: 'roadHouse', kind: 'house', at: [614, 256], size: [12, 7], front: 160, damage: 0.5 },
    { id: 'eastFarm', kind: 'farmhouse', at: [660, 100], size: [16, 7], front: 350, damage: 0.35 },
    { id: 'eastBarn', kind: 'barn', at: [682, 94], size: [18, 8], front: 260, damage: 0.45 },
    { id: 'slopeBarn', kind: 'barn', at: [250, 352], size: [13, 7], front: 176, damage: 0.6, walls: 'timber' },
  ],
  gaps: [
    { at: [680, 334] }, { at: [530, 452] }, { at: [576, 432], kind: 'hole' }, { at: [604, 360] }, { at: [660, 397], kind: 'hole' },
    // The cemetery wall: one gate, and what shells have done to it.
    { at: [222, 14], width: 4 }, { at: [290, 60], kind: 'hole' }, { at: [350, 68], kind: 'hole' }, { at: [430, 79], kind: 'hole' }, { at: [500, 60], width: 3.6 }, { at: [80, 125], kind: 'hole' }, { at: [180, 121] }, { at: [560, 110] }, { at: [650, 128], kind: 'hole' }, { at: [600, 54] },
    { at: [84, 370] }, { at: [70, 330], kind: 'hole' },
  ],
  dugIn: [
    // The terrace.
    { at: [270, 52], long: 16 }, { at: [330, 60], long: 16 }, { at: [410, 70], long: 16 }, { at: [130, 122], long: 16 }, { at: [70, 118], long: 14 }, { at: [530, 98], long: 16 }, { at: [600, 112], long: 14 },
    // Outposts at the foot of the northern slope would be cut off, so there is only one, at the lane.
    { at: [608, 336], long: 12 },
  ],
  paths: [[[96, 196], [100, 188]], [[290, 23], [292, 56]]],
  rows: [
    // Alder and bramble on the banks, thick in some places, eaten down to nothing in others.
    { line: [[446, 219], [412, 228], [380, 224], [344, 220]], kind: 'bush', every: 6 }, { line: [[276, 217], [244, 230], [210, 238], [182, 254]], kind: 'bush', every: 6 }, { line: [[136, 245], [106, 243], [76, 219], [54, 196]], kind: 'bush', every: 5 }, { line: [[520, 208], [492, 210], [470, 219]], kind: 'bush', every: 7 }, { line: [[700, 218], [660, 206], [622, 197]], kind: 'bush', every: 7 },
    { line: [[182, 243], [152, 254], [120, 254]], kind: 'willow', every: 10 }, { line: [[496, 180], [440, 180]], kind: 'bush', every: 7 },
    // Pollard willows along the water, the only thing in the bottom that stands higher than a man.
    { line: [[318, 210], [366, 216], [424, 222], [462, 204]], kind: 'willow', every: 11 }, { line: [[212, 220], [258, 208]], kind: 'willow', every: 9 }, { line: [[30, 178], [60, 204]], kind: 'willow', every: 9 }, { line: [[600, 174], [690, 200]], kind: 'willow', every: 12 },
    { line: [[380, 132], [470, 150]], kind: 'elm', every: 14 },
    { line: [[244, 10], [320, 18], [480, 30]], kind: 'elm', every: 15 },
  ],
  trees: [
    // Thorn and single trees on the bare slopes: enough to crawl to, never enough for a squad.
    { at: [226, 306], kind: 'bush', crown: 2.2, height: 4 }, { at: [170, 372], kind: 'bush', crown: 2.4, height: 4 }, { at: [120, 356], kind: 'bush', crown: 2, height: 4 }, { at: [356, 344], kind: 'bush', crown: 2.2, height: 4 }, { at: [410, 252], kind: 'bush', crown: 2.2, height: 4 }, { at: [520, 296], kind: 'bush', crown: 2.2, height: 4 },
    { at: [296, 100], kind: 'bush', crown: 2.2, height: 4 }, { at: [390, 104], kind: 'bush', crown: 2.4, height: 4 }, { at: [560, 150], kind: 'bush', crown: 2.2, height: 4 }, { at: [502, 266], kind: 'bush', crown: 2.4, height: 4 }, { at: [454, 262], kind: 'bush', crown: 2, height: 3 }, { at: [620, 160], kind: 'oak', crown: 4.6, height: 12 },
    { at: [110, 194], kind: 'elm', crown: 4.4, height: 14 }, { at: [136, 512], kind: 'oak', crown: 6, height: 15 }, { at: [414, 494], kind: 'elm' }, { at: [380, 300], kind: 'oak', crown: 4.6, height: 12 }, { at: [180, 310], kind: 'oak', crown: 4.2, height: 11 },
  ],
  props: [
    // The rows of the cemetery.
    ...Array.from({ length: 8 }, (_, r) => Array.from({ length: 36 }, (_, c): [string, number, number, number] => ['grave', 284 + c * 5.6 + (r % 2) * 1.2, (r < 3 ? 4 : 13) + r * 6 + c * 0.75 * (r < 3 ? 0.8 : 1), 0]))
      .flat().filter(([, x, y], n) => (n * 7) % 10 > 2 && y > 2 && Math.abs(y - (24 + Math.max(0, x - 330) * 0.21)) > 3.4 && Math.abs(x - 370) > 3.5 && y < 48 + (x - 226) * 0.13 && ![[326, 34], [398, 45], [446, 34]].some(([a, b]) => Math.hypot(x - a!, y - b!) < 5)),
    ['calvary', 377, 38, 180], ['sandbags', 230, 92, 60], ['sandbags', 226, 72, 60], ['cart', 224, 98, 40], ['millstone', 104, 197, 0], ['cart', 78, 192, 100], ['barrel', 82, 196], ['planks', 84, 200, 20], ['signpost', 494, 146, 60],
    ['deadCow', 250, 300, 30], ['deadCow', 262, 292, 160], ['deadCow', 400, 270, 80], ['deadCow', 350, 194, 200], ['deadCow', 640, 164, 40], ['haystack', 360, 292], ['haystack', 150, 260], ['haystack', 498, 272], ['haystack', 520, 284], ['haystack', 130, 312], ['haystack', 44, 290], ['haystack', 28, 312], ['haystack', 40, 376], ['cart', 58, 288, 200], ['haystack', 146, 368], ...hay,
    ['well', 418, 486], ['dungHeap', 444, 480], ['cart', 436, 492, 30], ['crate', 340, 480, 10], ['crate', 342, 482, 50], ['grave', 356, 484, 0], ['grave', 358.4, 484, 0], ['well', 668, 86], ['deadHorse', 300, 112, 60], ['cart', 306, 116, 70],
  ],
  shelled: [
    { at: [350, 70], radius: 100, craters: 80 }, { at: [120, 90], radius: 90, craters: 60 }, { at: [100, 200], radius: 60, craters: 26 }, { at: [330, 180], radius: 110, craters: 40 }, { at: [540, 160], radius: 90, craters: 34 }, { at: [260, 330], radius: 100, craters: 26 }, { at: [420, 300], radius: 90, craters: 20 }, { at: [600, 110], radius: 70, craters: 20 },
  ],
  places: [
    { id: 'cemetery', name: 'The cemetery', at: [300, 36], radius: 34, value: 2 },
    { id: 'gate', name: 'The first street', at: [150, 98], radius: 34, value: 3 },
    { id: 'mill-place', name: "The cat's mill", at: [98, 198], radius: 28, value: 2 },
    { id: 'bridge', name: 'The highway bridge', at: [556, 198], radius: 30, value: 2 },
  ],
  zones: [
    { role: 'attacker', name: 'The northern height', outline: [[0, 478], [96, 476], [126, 502], [180, 508], [250, 490], [320, 470], [430, 464], [484, 474], [534, 460], [560, 470], [570, 600], [0, 600]] },
    { role: 'defender', name: 'The terrace and the bottom', outline: [[0, 0], [720, 0], [720, 200], [560, 210], [430, 240], [320, 230], [200, 244], [130, 264], [60, 230], [0, 190]] },
  ],
  views: [
    { name: 'far', at: [360, 300], width: 1060 }, { name: 'normal', at: [330, 170], width: 230 }, { name: 'close', at: [100, 198], width: 80 },
    { name: 'cemetery', at: [330, 50], width: 160 }, { name: 'bridge', at: [560, 200], width: 150 }, { name: 'gate', at: [190, 70], width: 130 }, { name: 'slope', at: [300, 340], width: 220 },
  ],
  approaches: [
    { name: 'Down to the mill and up the wood', path: [[118, 500], [96, 439], [82, 397], [98, 340], [106, 290], [110, 246], [114, 185], [150, 160], [178, 122], [172, 98], [150, 98]],
      drawback: 'The deep lane ends where the slope begins. The mill below is a fortress, and behind it the ground is as steep as stairs' },
    { name: 'The highway', path: [[720, 286], [652, 262], [595, 229], [516, 174], [464, 144], [342, 117], [236, 87], [216, 78], [181, 88], [150, 98]],
      drawback: 'The quick way for tanks, and the way it really went. For three hundred metres it climbs along the slope with the cemetery wall above it', vehicles: true },
    { name: 'Straight over the bottom', path: [[318, 490], [318, 466], [300, 400], [300, 340], [312, 300], [318, 240], [314, 180], [310, 141], [300, 100], [290, 60]],
      drawback: 'Shortest, and there is nothing between you and the wall except two streams and one rotten barn' },
    { name: 'In the bed of the stream', path: [[640, 420], [624, 370], [622, 330], [606, 290], [588, 240], [562, 212], [524, 207], [462, 213], [429, 230], [366, 225], [317, 218], [262, 214], [212, 227], [150, 254], [110, 246]],
      drawback: 'In the water nobody on the terrace sees you, from the bridge to the mill, but it is slow, cold work, and mortars know the stream' },
  ],
  longViews: [
    { name: 'The cemetery wall over the whole valley', from: [350, 58], radius: 120, eye: 1.6 },
    { name: 'The bare slope and the bottom', from: [300, 260], radius: 200 },
    { name: 'The eastern slope and the highway', from: [620, 260], radius: 160 },
    { name: 'The western slope and the mill', from: [90, 280], radius: 170 },
    { name: 'The terrace east of the cemetery', from: [580, 110], radius: 130 },
    { name: 'The northern height', from: [300, 500], radius: 200 },
    { name: 'The brow in the east', from: [510, 390], radius: 80 },
    { name: 'The western houses over the valley', from: [60, 110], radius: 70 },
  ],
};

export const build = (): BattleMap => compose(plan);
