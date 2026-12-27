import type { VehicleDef } from '../../shared/index.ts';

type Plate = [mm: number, slope: number];
const armour = (hullFront: Plate, hullSide: Plate, hullRear: Plate, turretFront: Plate, turretSide: Plate, turretRear: Plate, top: Plate): VehicleDef['armour'] => {
  const p = ([mm, slope]: Plate) => ({ mm, slope });
  return { hullFront: p(hullFront), hullSide: p(hullSide), hullRear: p(hullRear), turretFront: p(turretFront), turretSide: p(turretSide), turretRear: p(turretRear), top: p(top) };
};

/**
 * Sizes, speeds and armour are the commonly published figures (US TM 9 manuals and TM-E 30-451, not looked up again here).
 * carries: men on the back deck of a tank [play], or seats in a half-track.
 * Field speeds are lower than the books: nobody drove at top speed in Norman fields.
 */
export const vehicles: Record<string, VehicleDef> = {
  sherman: { id: 'sherman', name: 'M4A1 Sherman', nation: 'us', kind: 'tank', size: { length: 5.9, width: 2.62, height: 2.74 },
    speed: { road: 30, field: 14, reverse: 5 }, turnRadius: 9.4, canPivot: false, turret: { degreesPerSecond: 24 },
    armour: armour([51, 56], [38, 0], [38, 10], [80, 20], [51, 5], [51, 0], [19, 83]),
    guns: ['m3_75', 'm1919tank', 'm1919tank'], carries: 8, hedgeCutter: false },
  shermanDozer: { id: 'shermanDozer', name: 'M4 Sherman with dozer blade', nation: 'us', kind: 'tank', size: { length: 6.9, width: 3.1, height: 2.74 },
    speed: { road: 24, field: 11, reverse: 5 }, turnRadius: 9.4, canPivot: false, turret: { degreesPerSecond: 24 },
    armour: armour([51, 56], [38, 0], [38, 10], [80, 20], [51, 5], [51, 0], [19, 83]),
    guns: ['m3_75', 'm1919tank', 'm1919tank'], carries: 6, hedgeCutter: true },
  stuart: { id: 'stuart', name: 'M5A1 Stuart', nation: 'us', kind: 'tank', size: { length: 4.84, width: 2.29, height: 2.57 },
    speed: { road: 40, field: 20, reverse: 7 }, turnRadius: 6.4, canPivot: false, turret: { degreesPerSecond: 24 },
    armour: armour([29, 48], [28, 0], [25, 49], [44, 10], [32, 0], [32, 0], [13, 85]),
    guns: ['m6_37', 'm1919tank', 'm1919tank'], carries: 5, hedgeCutter: false },
  m10: { id: 'm10', name: 'M10 tank destroyer', nation: 'us', kind: 'tankDestroyer', size: { length: 5.97, width: 3.05, height: 2.9 },
    speed: { road: 30, field: 15, reverse: 5 }, turnRadius: 9.4, canPivot: false, turret: { degreesPerSecond: 4 },
    armour: armour([38, 55], [19, 38], [19, 38], [57, 45], [25, 25], [25, 0], [0, 0]),
    guns: ['m7_76'], carries: 0, hedgeCutter: false },
  halftrack: { id: 'halftrack', name: 'M3 half-track', nation: 'us', kind: 'halftrack', size: { length: 6.2, width: 2.22, height: 2.26 },
    speed: { road: 45, field: 16, reverse: 8 }, turnRadius: 9, canPivot: false, turret: { degreesPerSecond: 60 },
    armour: armour([12, 25], [6, 0], [6, 0], [6, 0], [6, 0], [6, 0], [0, 0]),
    guns: ['m2hb'], carries: 10, hedgeCutter: false },
  panther: { id: 'panther', name: 'Panther', nation: 'de', kind: 'tank', size: { length: 6.87, width: 3.27, height: 2.99 },
    speed: { road: 33, field: 16, reverse: 4 }, turnRadius: 5, canPivot: true, turret: { degreesPerSecond: 16 },
    armour: armour([80, 55], [45, 35], [40, 30], [105, 12], [45, 25], [45, 25], [16, 84]),
    guns: ['kwk42', 'mg34tank', 'mg34tank'], carries: 8, hedgeCutter: false },
  panzer4: { id: 'panzer4', name: 'Panzer IV', nation: 'de', kind: 'tank', size: { length: 5.92, width: 2.88, height: 2.68 },
    speed: { road: 28, field: 14, reverse: 6 }, turnRadius: 6, canPivot: false, turret: { degreesPerSecond: 14 },
    armour: armour([80, 10], [30, 0], [20, 10], [50, 11], [30, 25], [30, 15], [11, 85]),
    guns: ['kwk40', 'mg34tank', 'mg34tank'], carries: 7, hedgeCutter: false },
  stug3: { id: 'stug3', name: 'StuG III', nation: 'de', kind: 'assaultGun', size: { length: 5.5, width: 2.95, height: 2.16 },
    speed: { road: 28, field: 14, reverse: 6 }, turnRadius: 6, canPivot: false, turret: null,
    armour: armour([80, 12], [30, 0], [50, 10], [80, 12], [30, 11], [30, 0], [11, 80]),
    guns: ['kwk40', 'mg34tank'], carries: 7, hedgeCutter: false },
  sdkfz251: { id: 'sdkfz251', name: 'Sd.Kfz. 251 half-track', nation: 'de', kind: 'halftrack', size: { length: 5.8, width: 2.1, height: 1.75 },
    speed: { road: 40, field: 16, reverse: 8 }, turnRadius: 5.5, canPivot: false, turret: null,
    armour: armour([14, 21], [8, 35], [8, 31], [14, 21], [8, 35], [8, 31], [0, 0]),
    guns: ['mg42'], carries: 10, hedgeCutter: false },
  tiger: { id: 'tiger', name: 'Tiger', nation: 'de', kind: 'tank', size: { length: 6.32, width: 3.56, height: 3 },
    speed: { road: 28, field: 13, reverse: 4 }, turnRadius: 5, canPivot: true, turret: { degreesPerSecond: 6 },
    armour: armour([100, 9], [80, 0], [80, 9], [110, 5], [80, 0], [80, 0], [25, 90]),
    guns: ['kwk36', 'mg34tank', 'mg34tank'], carries: 10, hedgeCutter: false },
  t34: { id: 't34', name: 'T-34', nation: 'su', kind: 'tank', size: { length: 5.92, width: 3, height: 2.6 },
    speed: { road: 38, field: 20, reverse: 6 }, turnRadius: 7.7, canPivot: false, turret: { degreesPerSecond: 25 },
    armour: armour([45, 60], [45, 38], [45, 47], [60, 30], [52, 20], [52, 18], [20, 85]),
    guns: ['f34', 'dtTank', 'dtTank'], carries: 10, hedgeCutter: false },
  su76: { id: 'su76', name: 'SU-76', nation: 'su', kind: 'assaultGun', size: { length: 5, width: 2.74, height: 2.1 },
    speed: { road: 35, field: 17, reverse: 6 }, turnRadius: 6, canPivot: false, turret: null,
    armour: armour([28, 40], [15, 0], [15, 0], [25, 27], [12, 25], [10, 0], [0, 0]),
    guns: ['zis3su'], carries: 0, hedgeCutter: false },
};
