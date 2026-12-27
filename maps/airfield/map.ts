import { compose } from '../../src/mapgen/compose.ts';
import { balka } from '../../src/mapgen/ground.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * The airfield of Korsun, morning of 13 February 1944. The only firm ground: see NOTES.md for sources, what is real and what is invented.
 * North is up. It thaws. The Red Army comes from the road in the east. The last Germans leave from the western end of the runway, to the south-west.
 */
export const plan: MapPlan = {
  id: 'airfield', name: 'Korsun airfield', width: 780, height: 720, seed: 1302, season: 'thaw',
  snow: { cover: 0.12, wind: 250, wet: 0.86, trampled: [{ line: [[176, 352], [120, 340], [70, 300], [30, 260], [-10, 226]], width: 22, much: 1.2 }] },
  ground: {
    step: 40, base: 130, rough: 0.2,
    heights: [
      [145.8, 146.7, 147.6, 148.9, 150.7, 152.3, 152.4, 151.0, 149.3, 148.6, 148.8, 149.3, 149.2, 148.6, 148.0, 147.6, 147.4, 147.0, 146.3, 145.7],
      [146.5, 147.4, 148.2, 149.4, 150.8, 151.6, 151.0, 149.6, 148.2, 147.5, 147.6, 148.1, 148.4, 148.3, 147.9, 147.5, 147.3, 146.9, 146.4, 146.0],
      [146.8, 147.8, 148.9, 150.0, 150.6, 150.3, 149.5, 148.7, 147.8, 147.2, 147.2, 147.9, 148.3, 148.4, 148.3, 148.0, 147.6, 147.1, 146.6, 146.2],
      [147.1, 148.0, 149.6, 150.6, 150.3, 149.3, 148.8, 148.7, 148.5, 148.1, 148.0, 148.3, 148.6, 148.6, 148.6, 148.5, 148.3, 148.0, 147.5, 146.7],
      [147.3, 148.3, 149.9, 150.8, 150.1, 148.9, 148.6, 149.1, 149.2, 148.9, 148.7, 148.8, 148.6, 148.2, 148.0, 148.2, 148.5, 148.7, 148.5, 147.4],
      [147.6, 148.2, 149.3, 150.0, 149.5, 148.6, 148.5, 148.8, 148.9, 148.8, 148.9, 149.0, 148.7, 147.9, 147.3, 147.5, 148.1, 148.7, 148.8, 147.9],
      [147.7, 147.6, 147.9, 148.5, 148.7, 148.3, 148.1, 148.1, 148.1, 148.1, 148.6, 149.1, 148.9, 148.0, 147.2, 147.2, 147.7, 148.3, 148.4, 147.9],
      [147.5, 146.8, 146.5, 147.2, 148.1, 148.3, 148.1, 147.9, 147.7, 147.8, 148.4, 149.0, 149.0, 148.1, 147.3, 147.3, 147.7, 148.0, 147.9, 147.8],
      [147.3, 146.5, 146.1, 146.8, 148.0, 148.8, 148.9, 148.4, 148.0, 148.0, 148.5, 148.9, 148.8, 148.0, 147.3, 147.3, 147.7, 148.0, 148.0, 148.1],
      [147.3, 146.8, 147.0, 147.6, 148.6, 149.5, 149.7, 149.1, 148.4, 148.4, 148.7, 148.8, 148.6, 148.0, 147.5, 147.4, 147.8, 148.3, 148.5, 148.9],
      [147.2, 147.3, 148.1, 148.7, 149.2, 149.8, 149.9, 149.3, 148.7, 148.6, 148.6, 148.5, 148.3, 148.0, 147.7, 147.8, 148.2, 148.7, 149.3, 149.8],
      [146.9, 147.5, 148.6, 149.1, 149.3, 149.5, 149.5, 149.1, 148.7, 148.5, 148.2, 148.0, 147.8, 147.8, 147.9, 148.2, 148.6, 149.2, 149.9, 150.5],
      [146.2, 147.1, 148.2, 148.7, 148.9, 149.1, 148.9, 148.6, 148.4, 148.1, 147.6, 147.4, 147.5, 147.8, 148.1, 148.5, 148.9, 149.6, 150.4, 150.8],
      [144.3, 145.8, 147.1, 147.9, 148.3, 148.5, 148.4, 148.2, 148.1, 147.7, 147.1, 147.1, 147.6, 148.2, 148.6, 148.9, 149.3, 150.1, 151.0, 151.0],
      [141.4, 143.5, 145.5, 146.9, 147.7, 148.0, 148.0, 147.9, 147.7, 147.6, 147.4, 147.5, 148.0, 148.8, 149.3, 149.6, 149.9, 150.6, 151.3, 151.1],
      [138.4, 140.5, 143.4, 145.8, 147.0, 147.3, 147.3, 147.2, 147.1, 147.7, 148.3, 148.5, 148.7, 149.3, 149.9, 150.3, 150.6, 150.9, 151.3, 151.1],
      [136.5, 138.0, 141.4, 144.7, 146.3, 146.5, 146.2, 146.1, 146.5, 147.8, 149.0, 149.5, 149.6, 149.9, 150.4, 150.9, 151.1, 151.1, 150.9, 150.6],
      [136.0, 137.0, 140.2, 143.8, 145.6, 145.7, 145.3, 145.3, 146.1, 147.6, 149.1, 149.9, 150.4, 150.9, 151.3, 151.5, 151.4, 150.9, 150.2, 149.8],
      [136.0, 136.7, 139.3, 142.5, 144.5, 144.8, 144.4, 144.6, 145.6, 147.1, 148.5, 149.8, 150.9, 151.9, 152.4, 152.2, 151.5, 150.6, 149.7, 149.5],
    ],
    folds: [
      // What the ploughs have pushed off the runway since January: dirty snow, frozen hard, with earth and cinders in it, as high as a man's chest.
      { path: [[189.3, 344.2], [228.6, 336.6], [266.8, 324.6], [306.2, 317.2], [337.1, 309]], depth: -1.25, width: 4.6 },
      { path: [[364.3, 302.5], [403.6, 294.8], [441.9, 282.8], [481.3, 275.4], [519.6, 263.8], [527.8, 263.5]], depth: -1.25, width: 4.6 },
      { path: [[553.1, 257.4], [592.3, 249.8], [630.6, 237.8], [670, 230.4], [708.3, 218.8], [730.1, 215.2]], depth: -1.25, width: 4.6 },
      { path: [[183.3, 293.2], [222.6, 285.6], [260.8, 273.6], [300.2, 266.2], [338.5, 254.6], [373.9, 247.7]], depth: -1.25, width: 4.6 },
      { path: [[408.9, 239.4], [448.2, 231.7], [486.5, 219.7], [525.8, 212.4], [564.2, 200.8], [582.1, 198.1]], depth: -1.25, width: 4.6 },
      { path: [[619, 189.3], [658.3, 181.6], [694.9, 171.2]], depth: -1.25, width: 4.6 },
      // The gully in the north-west, where the farm lies.
      ...balka([[250, 560], [214, 574], [186, 562], [150, 580], [120, 576], [92, 600], [64, 610], [40, 640], [18, 660]], 2.8, 15, [[[170, 640], [150, 616], [124, 590]]], 90),
      // Wide hollows in which the water stands.
      { path: [[300, 470], [380, 440], [470, 424], [560, 380]], depth: 0.7, width: 34 }, { path: [[360, 60], [430, 100], [520, 70]], depth: 0.8, width: 36 }, { path: [[640, 300], [690, 330], [740, 300]], depth: 0.6, width: 30 },
      { path: [[436, 502], [488, 514]], depth: 0.8, width: 44 }, { path: [[316, 544], [344, 536]], depth: 0.7, width: 38 }, { path: [[414, 60], [458, 68]], depth: 0.8, width: 42 }, { path: [[248, 92], [276, 80]], depth: 0.7, width: 38 },
    ],
  },
  roads: [
    { id: 'highway', points: [[570, 723], [634, 679], [717, 582], [783, 491]], surface: 'mud', width: 6.6, traffic: 1 },
    { id: 'fieldRoad', points: [[776, 501], [766, 430], [772, 350], [764, 292], [752, 250], [740, 214], [724, 192]], surface: 'mud', width: 5, traffic: 0.8 },
    // Where the aircraft have rolled.
    { id: 'runway', points: [[724, 192], [640, 211], [540, 234], [440, 258], [340, 282], [240, 306], [164, 314]], surface: 'track', width: 7, traffic: 0.7 },
    { id: 'townRoad', points: [[164, 314], [128, 290], [93, 269], [180, 148], [302, -3]], surface: 'mud', width: 5, traffic: 0.9 },
    { id: 'westRoad', points: [[93, 269], [64, 251], [30, 244], [-3, 226]], surface: 'mud', width: 5.4, traffic: 1 },
    { id: 'eastTrack', points: [[724, 192], [700, 160], [688, 110], [688, 94], [675, 72], [667, 54], [672, 23], [661, -3]], surface: 'track', width: 3.4, traffic: 0.4 },
    { id: 'farmTrack', points: [[164, 314], [142, 344], [118, 376], [120, 420], [112, 470], [84, 520], [60, 570], [40, 612], [20, 690]], surface: 'track', width: 3.2, traffic: 0.4 },
  ],
  lines: [
    // A drain as old as the field. In the thaw it stands half full.
    { id: 'drain', kind: 'ditch', points: [[640, 452], [560, 446], [480, 458], [400, 452], [320, 466], [262, 458], [214, 440]], width: 2.6, height: 1.15 },
    { id: 'drainSouth', kind: 'ditch', points: [[560, 60], [470, 92], [380, 96], [300, 130], [240, 146], [196, 150]], width: 2.2, height: 1.1 },
    // From the pond in the wood to the barracks: it brought the water for the horses before there were lorries.
    { id: 'oldDitch', kind: 'ditch', points: [[36, 530], [50, 500], [64, 470], [66, 440], [60, 408], [66, 384], [74, 366]], width: 2.4, height: 1.2 },
    { id: 'runwayTrench', kind: 'trench', straight: true, points: [[214, 294], [220, 306], [226, 296]], width: 1, height: 1.1 }, { id: 'northTrench', kind: 'trench', straight: true, points: [[262, 372], [272, 384], [288, 384]], width: 1, height: 1.1 },
    { id: 'southTrench', kind: 'trench', straight: true, points: [[262, 236], [272, 226], [286, 226]], width: 1, height: 1.1 }, { id: 'flakPit', kind: 'trench', straight: true, points: [[352, 330], [362, 338], [374, 334]], width: 1, height: 1.1 },
    { id: 'drainTrench', kind: 'trench', straight: true, points: [[196, 436], [206, 446], [218, 452]], width: 1, height: 1.1 },
    { id: 'yardFence', kind: 'fence', points: [[60, 330], [70, 400], [120, 424], [200, 414]], height: 1.4 }, { id: 'yardWire', kind: 'wire', straight: true, points: [[236, 340], [240, 372], [236, 404]] },
  ],
  villages: [[[-10, -10], [-10, 730], [790, 730], [790, -10]]],
  open: [[[-10, -10], [790, -10], [790, 730], [-10, 730]]],
  divide: { largest: 0, smallest: 100 },
  mix: { meadow: 1, pasture: 1 },
  fields: [
    { at: [420, 560], use: 'ploughed', whole: true }, { at: [450, 40], use: 'pasture', whole: true }, { at: [60, 120], use: 'ploughed', whole: true }, { at: [740, 640], use: 'pasture', whole: true }, { at: [740, 100], use: 'cutHay', whole: true }, { at: [40, 480], use: 'pasture', whole: true },
  ],
  woods: [
    { outline: [[-4, 500], [30, 512], [66, 548], [84, 600], [80, 636], [54, 628], [44, 604], [16, 592], [-4, 600]], spacing: 7.4, kinds: ['oak', 'elm', 'birch'], bushes: 2 },
    { outline: [[756, 600], [782, 566], [782, 660], [760, 640]], spacing: 7.4, kinds: ['oak', 'birch'], bushes: 2 },
  ],
  patches: [
    // Rolled, strewn with cinders and straw every night, and still softer every morning.
    { outline: [[155.4, 305.5], [209.2, 294.4], [262.1, 278.9], [316, 268.1], [369, 253], [423.1, 242.9], [476.2, 228.4], [530.3, 218], [583.1, 202.2], [636.9, 191.1], [690.3, 177.9], [725.4, 169.5], [734.6, 208.5], [699.6, 216.8], [646.2, 230], [592.3, 241.1], [539.6, 256.9], [485.5, 267.3], [432.4, 281.9], [378.3, 291.9], [325.3, 307], [271.4, 317.8], [218.5, 333.3], [164.6, 344.5]], surface: 'track', soft: 1.6 },
    { outline: [[189.9, 346.7], [229.2, 339.1], [267.4, 327.1], [306.8, 319.7], [337.7, 311.5], [336.5, 306.5], [305.6, 314.7], [266.2, 322.1], [228, 334.1], [188.7, 341.7]], surface: 'deepSnow', soft: 1.3 },
    { outline: [[364.9, 305], [404.2, 297.3], [442.5, 285.3], [481.9, 277.9], [520.2, 266.3], [528.4, 266], [527.2, 261], [519, 261.3], [480.7, 272.9], [441.3, 280.3], [403, 292.3], [363.7, 300]], surface: 'deepSnow', soft: 1.3 },
    { outline: [[553.7, 259.9], [592.9, 252.3], [631.2, 240.3], [670.6, 232.9], [708.9, 221.3], [730.7, 217.7], [729.5, 212.7], [707.7, 216.3], [669.4, 227.9], [630, 235.3], [591.7, 247.3], [552.5, 254.9]], surface: 'deepSnow', soft: 1.3 },
    { outline: [[183.9, 295.7], [223.2, 288.1], [261.4, 276.1], [300.8, 268.7], [339.1, 257.1], [374.5, 250.2], [373.3, 245.2], [337.9, 252.1], [299.6, 263.7], [260.2, 271.1], [222, 283.1], [182.7, 290.7]], surface: 'deepSnow', soft: 1.3 },
    { outline: [[409.5, 241.9], [448.8, 234.2], [487.1, 222.2], [526.4, 214.9], [564.8, 203.3], [582.7, 200.6], [581.5, 195.6], [563.6, 198.3], [525.2, 209.9], [485.9, 217.2], [447.6, 229.2], [408.3, 236.9]], surface: 'deepSnow', soft: 1.3 },
    { outline: [[619.6, 191.8], [658.9, 184.1], [695.5, 173.7], [694.3, 168.7], [657.7, 179.1], [618.4, 186.8]], surface: 'deepSnow', soft: 1.3 },
    // Taxiways and stands, where they are today.
    { outline: [[492, 226], [504, 224], [540, 172], [604, 154], [654, 142], [688, 138], [706, 176], [716, 172], [700, 122], [640, 128], [596, 140], [528, 160]], surface: 'track', soft: 1.6 },
    { outline: [[516, 138], [588, 118], [596, 146], [538, 166], [524, 172]], surface: 'track', soft: 2 }, { outline: [[642, 134], [636, 110], [668, 102], [676, 108], [690, 138], [652, 142]], surface: 'track', soft: 2 },
    // The loading place.
    { outline: [[120, 318], [160, 306], [176, 344], [200, 352], [198, 402], [132, 408], [112, 372]], surface: 'courtyard', soft: 4 },
    // Saucers in the plateau, where the water has nowhere to go: sedge and reeds from last year.
    { outline: [[495.3, 514.7], [482.1, 517.6], [474.4, 521.9], [459.5, 520.4], [442.4, 517.3], [438.5, 509.1], [430.9, 501.7], [442.0, 498.5], [448.1, 492.4], [464.8, 494.2], [475.9, 501.4], [488.8, 506.8]], surface: 'reeds', soft: 5 },
    { outline: [[349.8, 533.9], [346.6, 540.4], [341.3, 546.0], [333.8, 552.3], [325.1, 549.4], [316.2, 549.9], [314.9, 544.7], [314.1, 539.6], [319.6, 534.5], [326.2, 527.6], [335.4, 529.7], [346.8, 527.9]], surface: 'reeds', soft: 5 },
    { outline: [[464.5, 68.3], [455.5, 72.5], [447.0, 75.9], [434.5, 73.7], [421.1, 72.6], [410.9, 66.8], [405.4, 59.4], [413.6, 54.3], [426.7, 54.0], [438.1, 50.3], [451.0, 55.3], [459.5, 61.4]], surface: 'reeds', soft: 5 },
    { outline: [[282.0, 77.5], [277.9, 84.5], [276.8, 91.6], [266.0, 95.5], [257.4, 96.6], [249.8, 96.4], [241.3, 94.8], [244.7, 87.6], [249.5, 81.3], [258.6, 78.1], [266.9, 74.8], [277.6, 72.6]], surface: 'reeds', soft: 5 },
    { outline: [[572.0, 412.7], [566.7, 414.9], [559.3, 413.7], [551.5, 412.2], [545.6, 406.6], [540.5, 400.8], [543.5, 397.2], [547.3, 395.1], [551.7, 391.5], [560.8, 395.2], [565.2, 401.7], [573.1, 407.5]], surface: 'reeds', soft: 5 },
    { outline: [[300, 460], [360, 440], [390, 446], [350, 462]], surface: 'shallowWater', soft: 4 }, { outline: [[430, 96], [470, 84], [500, 92], [462, 108]], surface: 'shallowWater', soft: 4 },
  ],
  harm: { wrecked: 0.25, hit: 0.3 },
  buildings: [
    { id: 'storeA', kind: 'barn', at: [146, 392], size: [30, 9], front: 170, walls: 'brick', roof: 'tin', damage: 0.3 }, { id: 'storeB', kind: 'barn', at: [186, 382], size: [24, 9], front: 262, walls: 'timber', roof: 'tin', damage: 0.5 },
    { id: 'barrack1', kind: 'house', at: [92, 352], size: [20, 7], front: 100, storeys: 1, walls: 'timber', roof: 'tin', damage: 0.3 }, { id: 'barrack2', kind: 'house', at: [84, 384], size: [20, 7], front: 96, storeys: 1, walls: 'timber', roof: 'tin', damage: 0.7 },
    { id: 'controlHut', kind: 'house', at: [232, 356], size: [8, 7], front: 190, storeys: 2, walls: 'timber', roof: 'tin', damage: 0.2, alone: true },
    { id: 'workshop', kind: 'barn', at: [120, 246], size: [22, 10], front: 36, walls: 'brick', roof: 'tin', damage: 0.4 },
    { id: 'pumpHouse', kind: 'shed', at: [470, 206], size: [6, 5], front: 14, storeys: 1, walls: 'brick', roof: 'tin', damage: 0.3 },
    { id: 'guardHut', kind: 'shed', at: [736, 244], size: [5, 4], front: 200, storeys: 1, walls: 'timber', roof: 'tin', damage: 0.4 },
    { id: 'farmHouse', kind: 'house', at: [34, 668], size: [13, 6.5], front: 110, storeys: 1, walls: 'clay', roof: 'thatch', damage: 0.3 }, { id: 'farmBarn', kind: 'barn', at: [14, 644], size: [26, 8], front: 90, walls: 'brick', roof: 'thatch', damage: 0.5 },
  ],
  trees: [{ at: [106, 408], kind: 'poplar', crown: 2, height: 17 }, { at: [118, 412], kind: 'poplar', crown: 1.8, height: 15 }],
  rows: [
    { line: [[586, 706], [640, 664], [714, 574], [776, 488]], kind: 'poplar', every: 22 }, { line: [[600, 723], [650, 684], [726, 594], [782, 514]], kind: 'poplar', every: 26 }, { line: [[88, 262], [174, 142], [290, 0]], kind: 'poplar', every: 27 },
    { line: [[640, 458], [560, 452], [480, 464], [400, 458], [320, 472], [262, 464]], kind: 'bush', every: 17 }, { line: [[560, 54], [470, 86], [380, 90], [300, 124]], kind: 'bush', every: 15 }, { line: [[244, 566], [190, 570], [150, 588], [96, 608]], kind: 'bush', every: 6 },
  ],
  props: [
    ['ju52', 313.1, 320.3, 205], ['ju52Part', 310.6, 314.9], ['ju52Part', 315.6, 325.7], ['ju52Burnt', 397.9, 262.1, 80], ['ju52Part', 403.8, 263.1], ['ju52Part', 392, 261.1], ['ju52', 489.8, 285.4, 160], ['ju52Part', 491.9, 279.8], ['ju52Part', 487.7, 291], ['ju52Burnt', 564.5, 219.2, 300], ['ju52Part', 559.3, 222.2], ['ju52Part', 569.7, 216.2], ['ju52', 561.9, 165.4, 20], ['ju52Part', 564, 171], ['ju52Part', 559.8, 159.8], ['ju52Burnt', 614.6, 136.3, 330], ['ju52Part', 611.6, 141.5], ['ju52Part', 617.6, 131.1], ['ju52', 669, 131.6, 40], ['ju52Part', 672.9, 136.2], ['ju52Part', 665.1, 127], ['ju52', 718.4, 226.7, 190], ['ju52Part', 717.4, 220.8], ['ju52Part', 719.4, 232.6],
    // Fuel, and what the parachutes brought.
    ['barrel', 452, 196], ['barrel', 453.4, 196.8], ['barrel', 454.4, 195.6], ['barrel', 451, 198], ['barrel', 452.6, 198.8], ['barrel', 446, 188], ['barrel', 447.2, 189], ['barrel', 460, 188], ['barrel', 461.2, 187], ['barrel', 462.2, 188.4], ['barrel', 482, 190], ['barrel', 483.4, 190.6], ['crate', 440, 200, 20], ['crate', 441.6, 201, 50],
    ['crate', 196, 340, 10], ['crate', 197.6, 339.4, 40], ['crate', 199, 341, 70], ['crate', 158, 372, 20], ['crate', 159.6, 371, 60], ['crate', 390, 480, 30], ['crate', 512, 300, 60], ['crate', 610, 408, 10], ['crate', 330, 160, 80], ['crate', 420, 520, 30], ['crate', 560, 540, 45], ['crate', 660, 470, 15],
    ['sandbags', 350, 326, 80], ['sandbags', 351, 341, 150], ['sandbags', 364, 345, 180], ['sandbags', 377, 341, 210], ['sandbags', 379, 328, 270], ['sandbags', 238, 288, 100], ['sandbags', 239, 284, 100],
    // Sledges and carts that brought the last ones. Their horses are gone, or not.
    ['cart', 150, 346, 80], ['cart', 140, 340, 100], ['cart', 132, 330, 60], ['cart', 108, 312, 40], ['cart', 88, 284, 50], ['cart', 58, 262, 70], ['deadHorse', 116, 316, 200], ['deadHorse', 70, 268, 60], ['cart', 32, 250, 80], ['hayWagon', 182, 350, 160], ['cart', 700, 330, 20], ['cart', 176, 420, 260],
    ['signpost', 98, 274, 120], ['signpost', 772, 484, 40], ['logPile', 128, 262, 40], ['planks', 206, 372, 20], ['planks', 208, 376, 60], ['barrel', 226, 350], ['barrel', 134, 256], ['barrel', 135, 257.4], ['well', 60, 660],
  ],
  before: {
    wrecks: [{ vehicle: 'sdkfz251', at: { x: 206, y: 322 }, heading: 1.8, burnt: true }, { vehicle: 't34', at: { x: 612, y: 280 }, heading: 4.6, burnt: true }],
  },
  shelled: [
    // From the air, for two weeks: bombs in rows across the field.
    { at: [440, 256], radius: 170, craters: 60 }, { at: [260, 300], radius: 100, craters: 40 }, { at: [560, 150], radius: 110, craters: 40 }, { at: [150, 370], radius: 80, craters: 24 }, { at: [420, 420], radius: 130, craters: 44 }, { at: [600, 380], radius: 120, craters: 40 }, { at: [340, 160], radius: 120, craters: 40 }, { at: [200, 200], radius: 100, craters: 22 },
  ],
  places: [
    { id: 'loading', name: 'The loading place', at: [168, 350], radius: 36, value: 3 },
    { id: 'control', name: 'The control hut', at: [240, 348], radius: 24, value: 2 },
    { id: 'fuel', name: 'The fuel dump', at: [462, 196], radius: 26, value: 2 },
    { id: 'wayOut', name: 'The road to the south-west', at: [70, 256], radius: 26, value: 1 },
  ],
  zones: [
    { role: 'attacker', name: 'The eastern end of the runway', home: [779, 400], outline: [[634, 440], [640, 380], [650, 300], [640, 230], [636, 160], [600, 100], [590, 20], [779, 20], [779, 460]] },
    { role: 'defender', name: 'The western end', home: [1, 228], outline: [[60, 220], [200, 184], [330, 206], [400, 220], [410, 330], [390, 400], [300, 470], [200, 470], [80, 430], [56, 340]] },
  ],
  views: [
    { name: 'far', at: [390, 360], width: 1140 }, { name: 'normal', at: [430, 262], width: 230 }, { name: 'close', at: [406, 262], width: 85 },
    { name: 'west', at: [180, 340], width: 200 }, { name: 'stands', at: [590, 150], width: 200 }, { name: 'drain', at: [400, 450], width: 200 }, { name: 'east', at: [690, 230], width: 220 }, { name: 'gully', at: [110, 590], width: 220 },
  ],
  approaches: [
    { name: 'Down the runway', path: [[760, 278], [740, 214], [724, 192], [640, 210], [540, 234], [440, 258], [340, 282], [240, 306], [180, 330]],
      drawback: 'The only firm ground far and wide. A tank needs a minute and a half, everywhere else ten. That is why every barrel at the other end looks down it', vehicles: true },
    { name: 'Behind the northern bank', path: [[752, 330], [700, 250], [660, 244], [580, 262], [480, 286], [380, 310], [300, 330], [262, 344], [220, 350]],
      drawback: 'Nobody on the runway sees you behind the frozen snow. But you wade through mud, and at each gap you must cross an open taxiway' },
    { name: 'Along the drain', path: [[740, 470], [640, 452], [560, 446], [480, 458], [400, 452], [320, 466], [262, 458], [214, 440], [190, 410], [176, 372]],
      drawback: 'It leads unseen as far as the stores. The water is up to your knees and has ice on it, and at its end lies a trench' },
    { name: 'Between the wrecks', path: [[760, 120], [690, 118], [640, 122], [560, 142], [500, 180], [440, 196], [360, 210], [290, 236], [230, 270], [190, 310]],
      drawback: 'Aircraft, drums and crates to hide behind. But fuel burns, and behind the last wreck come two hundred metres of nothing' },
    { name: 'Through the gully in the north-west', path: [[720, 530], [640, 580], [540, 600], [420, 600], [320, 580], [250, 560], [214, 574], [150, 580], [92, 600], [60, 560], [36, 530], [50, 500], [64, 470], [66, 440], [60, 408], [66, 384], [100, 372], [140, 364]],
      drawback: 'To the back of the stores, where the last carts leave. It is a good kilometre through mud and water, and until you arrive the others have been fighting for a quarter of an hour' },
  ],
  longViews: [
    { name: 'The runway', from: [440, 258], radius: 330 }, { name: 'The field in the north', from: [440, 400], radius: 330 }, { name: 'The field in the south', from: [420, 120], radius: 330 }, { name: 'The ploughed land', from: [420, 600], radius: 330 }, { name: 'The east', from: [720, 400], radius: 260 }, { name: 'The west', from: [40, 160], radius: 220 }, { name: 'The north-west', from: [60, 480], radius: 220 },
  ],
  bare: [{ name: 'The airfield', outline: [[-4, -4], [784, -4], [784, 724], [-4, 724]] }],
};

export const build = (): BattleMap => compose(plan);
