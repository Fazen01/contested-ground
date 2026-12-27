import type { Nation, WeaponDef, WeaponKind } from '../../shared/index.ts';

/**
 * Where the numbers come from:
 * [TM30-451] US War Department, Handbook on German Military Forces, 1945: MG 34 100-120 rounds a minute as a light gun, about 300
 *            on its tripod, effective 600-800 yards light and 2000-2500 yards heavy. The MG 42 has the same ranges.
 * [IB44]     US Intelligence Bulletin, January 1944: MG 42 fires 1200 (US trials) to 1500 rounds a minute.
 * [75M3]     Sherman specification booklet as quoted by Wikipedia: M61 goes through 88/81/73 mm at 100/500/1000 m, flat plate.
 * [PzB]      German firing tables as commonly quoted: KwK 40 / PaK 40 about 123 mm at 500 m and 110 mm at 1000 m, flat plate.
 * [know]     Commonly published figure (field manuals FM 23-5, 23-15, 23-45, 23-85, 23-30), not looked up again here.
 * [wiki]     Wikipedia, read as search excerpts on 27 December 2026: PTRD-41 17.3 kg, 40 mm at 100 m and 30 mm at 500 m. ZiS-3 with BR-350A
 *            75/67 mm at 500/1000 m, flat plate. DP 11.5 kg, 47 rounds. SG-43 41 kg on its wheels. 45 mm M-42 15 to 20 rounds a minute.
 * [play]     Our own choice, tuned by playing. The reason is beside it.
 *
 * practicalRate [play]: rifles about half of what the manuals ask for, because frightened men look for a target first. Machine guns close to the
 * manuals (MG 42 about 150 rounds a minute on its bipod, 270 on the tripod), because time with the head down is counted separately.
 * suppression: how much one passing bullet frightens, 1 = rifle.
 */
type Short = [name: string, nation: Nation, kind: WeaponKind, min: number, effective: number, max: number, rate: number, burst: number,
  magazine: number, reload: number, setup: number, suppression: number, kg: number];

const rows: Record<string, Short> = {
  // United States
  m1: ['M1 rifle', 'us', 'semiRifle', 0, 400, 900, 10, 1, 8, 3.5, 0, 1, 4.3], // [know] 8 round clip, 16-24 aimed shots a minute
  m1Carbine: ['M1 carbine', 'us', 'semiRifle', 0, 200, 500, 11, 1, 15, 3.5, 0, 0.8, 2.6], // [know] weaker round, 300 yards
  m1903a4: ['M1903A4 sniper rifle', 'us', 'sniper', 0, 550, 1000, 5, 1, 5, 7, 0, 1.3, 4.6], // [know] loaded one round at a time under the scope
  thompson: ['Thompson submachine gun', 'us', 'smg', 0, 70, 200, 15, 4, 30, 4, 0, 0.7, 5.3], // [know]
  bar: ['BAR M1918A2', 'us', 'autoRifle', 0, 500, 1100, 18, 3, 20, 3.5, 1, 1.15, 9.5], // [know] 40-60 rounds a minute is its steady rate
  m1919a4: ['M1919A4 light machine gun', 'us', 'lmg', 0, 800, 1800, 22, 6, 250, 9, 7, 1.15, 20], // [know] 14 kg and a 6 kg tripod
  m1917a1: ['M1917A1 heavy machine gun', 'us', 'mmg', 0, 1100, 2500, 28, 8, 250, 9, 12, 1.2, 42], // [know] water cooled, very steady
  colt45: ['M1911 pistol', 'us', 'pistol', 0, 25, 60, 12, 1, 7, 3, 0, 0.5, 1.1], // [know]
  mk2: ['Mk II hand grenade', 'us', 'grenade', 4, 25, 34, 8, 1, 1, 2, 0, 1, 0.6], // [know] FM 23-30: thrown 35 yards, dangerous within 10
  m15wp: ['White phosphorus grenade', 'us', 'smokeGrenade', 4, 20, 28, 6, 1, 1, 2, 0, 1, 0.9], // [know]
  m8smoke: ['M8 smoke grenade', 'us', 'smokeGrenade', 4, 22, 30, 6, 1, 1, 2, 0, 0, 0.7], // [know] burns 2 to 3.5 minutes
  m9a1: ['M9A1 rifle grenade', 'us', 'rifleGrenade', 15, 75, 250, 4, 1, 1, 6, 0, 3, 0.6], // [know] hollow charge, about 100 mm
  bazooka: ['M9 bazooka', 'us', 'rocket', 10, 90, 350, 5, 1, 1, 9, 2, 5, 7.2], // [know] M6A3 rocket, about 100 mm
  m2mortar: ['60 mm mortar M2', 'us', 'mortar', 90, 900, 1800, 11, 1, 1, 0, 25, 6, 19], // [know] FM 23-85: 18 a minute, 1.4 kg shell
  m1mortar: ['81 mm mortar M1', 'us', 'mortar', 90, 1800, 3000, 9, 1, 1, 0, 45, 9, 62], // [know] FM 23-90: 18 a minute, 3.1 kg shell
  satchel: ['Satchel charge', 'us', 'demolition', 0, 3, 8, 1, 1, 1, 6, 0, 10, 9], // [know] FM 5-25
  m1at57: ['57 mm gun M1', 'us', 'atGun', 0, 700, 1800, 10, 1, 1, 4, 30, 6, 1140], // [know] British 6-pounder
  m3_75: ['75 mm gun M3', 'us', 'tankGun', 0, 900, 2500, 8, 1, 1, 6, 0, 9, 400], // [75M3]
  m7_76: ['3-inch gun M7', 'us', 'tankGun', 0, 1100, 2800, 7, 1, 1, 7, 0, 9, 900], // [know]
  m6_37: ['37 mm gun M6', 'us', 'tankGun', 0, 500, 1500, 12, 1, 1, 4, 0, 5, 190], // [know]
  m1919tank: ['Coaxial .30 machine gun', 'us', 'lmg', 0, 800, 1800, 20, 8, 250, 8, 0, 1.15, 14], // [know]
  m2hb: ['.50 machine gun M2', 'us', 'mmg', 0, 1200, 2500, 11, 5, 110, 9, 0, 2.2, 38], // [know]
  // Germany
  kar98k: ['Karabiner 98k', 'de', 'rifle', 0, 400, 900, 6, 1, 5, 5, 0, 1, 3.9], // [know] bolt action
  g43: ['Gewehr 43', 'de', 'semiRifle', 0, 400, 900, 9, 1, 10, 4, 0, 1, 4.4], // [know]
  k98sniper: ['Karabiner 98k with scope', 'de', 'sniper', 0, 550, 1000, 5, 1, 5, 6, 0, 1.3, 4.4], // [know]
  mp40: ['MP 40', 'de', 'smg', 0, 80, 200, 14, 4, 32, 4, 0, 0.7, 4.7], // [know]
  fg42: ['FG 42', 'de', 'autoRifle', 0, 400, 900, 17, 3, 20, 3.5, 0, 1.15, 5], // [know] rare, paratroops only
  mg42: ['MG 42 on bipod', 'de', 'lmg', 0, 550, 1500, 22, 7, 50, 6, 2, 1.25, 11.6], // [TM30-451][IB44] 50 round drum, bursts of 5-7
  mg42heavy: ['MG 42 on tripod', 'de', 'mmg', 0, 1100, 2500, 30, 9, 250, 8, 14, 1.25, 32], // [TM30-451] about 300 a minute
  p38: ['Pistole 38', 'de', 'pistol', 0, 25, 60, 12, 1, 8, 3, 0, 0.5, 1], // [know]
  stielhandgranate: ['Stick grenade 24', 'de', 'grenade', 4, 27, 36, 8, 1, 1, 2, 0, 0.9, 0.6], // [know] more blast, fewer fragments
  nebelhandgranate: ['Smoke grenade 39', 'de', 'smokeGrenade', 4, 24, 32, 6, 1, 1, 2, 0, 0, 0.85], // [know]
  gewehrgranate: ['Rifle grenade 30', 'de', 'rifleGrenade', 20, 90, 240, 4, 1, 1, 6, 0, 3, 0.3], // [know] fired from a cup on the rifle
  panzerfaust: ['Panzerfaust 30', 'de', 'rocket', 5, 30, 45, 3, 1, 1, 4, 0, 6, 5.1], // [know] 30 m, one shot each, about 200 mm
  panzerschreck: ['Panzerschreck', 'de', 'rocket', 10, 110, 180, 4, 1, 1, 10, 2, 6, 11], // [know] 150 m, about 160 mm
  grw34: ['8 cm mortar 34', 'de', 'mortar', 60, 1500, 2400, 9, 1, 1, 0, 45, 9, 62], // [know] 15-25 a minute, 3.5 kg shell
  geballte: ['3 kg charge', 'de', 'demolition', 0, 3, 8, 1, 1, 1, 6, 0, 8, 3], // [know]
  pak40: ['7.5 cm PaK 40', 'de', 'atGun', 0, 1000, 2500, 9, 1, 1, 5, 45, 9, 1425], // [PzB]
  kwk40: ['7.5 cm KwK 40', 'de', 'tankGun', 0, 1000, 2500, 8, 1, 1, 6, 0, 9, 750], // [PzB]
  kwk42: ['7.5 cm KwK 42', 'de', 'tankGun', 0, 1300, 3000, 8, 1, 1, 6, 0, 9, 1000], // [know]
  kwk36: ['8.8 cm KwK 36', 'de', 'tankGun', 0, 1500, 3500, 7, 1, 1, 7, 0, 10, 1330], // [know]
  mg34tank: ['Coaxial MG 34', 'de', 'lmg', 0, 700, 1500, 20, 7, 150, 7, 0, 1.2, 12], // [TM30-451]
  // Soviet Union
  mosin: ['Mosin-Nagant rifle', 'su', 'rifle', 0, 400, 900, 6, 1, 5, 5.5, 0, 1, 4], // [know] bolt action, a little slower to work than the 98k
  svt40: ['SVT-40 rifle', 'su', 'semiRifle', 0, 400, 900, 9, 1, 10, 4, 0, 1, 4.1], // [know]
  mosinPu: ['Mosin-Nagant with PU scope', 'su', 'sniper', 0, 550, 1000, 5, 1, 5, 7, 0, 1.3, 4.5], // [know] loaded one round at a time under the scope
  ppsh: ['PPSh-41', 'su', 'smg', 0, 90, 250, 16, 5, 71, 6, 0, 0.7, 5.4], // [know] 71 round drum, 900 a minute
  dp27: ['DP light machine gun', 'su', 'lmg', 0, 500, 1400, 17, 5, 47, 7, 2, 1.15, 11.5], // [wiki][know] about 80 rounds a minute in short bursts
  sg43: ['SG-43 machine gun', 'su', 'mmg', 0, 1000, 2400, 27, 9, 250, 8, 12, 1.25, 41], // [wiki][know] on wheels
  tt33: ['TT pistol', 'su', 'pistol', 0, 25, 60, 12, 1, 8, 3, 0, 0.5, 0.9], // [know]
  ptrd: ['PTRD anti-tank rifle', 'su', 'rifle', 0, 250, 800, 5, 1, 1, 4, 2, 1.8, 17.3], // [wiki] single shots of 14.5 mm
  f1: ['F-1 hand grenade', 'su', 'grenade', 4, 26, 35, 8, 1, 1, 2, 0, 1, 0.6], // [know] thrown from cover, heavy fragments
  rdg1: ['RDG-1 smoke grenade', 'su', 'smokeGrenade', 4, 22, 30, 6, 1, 1, 2, 0, 0, 0.5], // [know]
  rpg43: ['RPG-43 anti-tank grenade', 'su', 'rocket', 4, 13, 20, 4, 1, 1, 3, 0, 6, 1.2], // [know] thrown by hand, about 75 mm
  rm41: ['50 mm mortar', 'su', 'mortar', 60, 500, 800, 14, 1, 1, 0, 12, 5, 10], // [know] shell of 0.85 kg
  bm82: ['82 mm mortar', 'su', 'mortar', 85, 1800, 3000, 9, 1, 1, 0, 45, 9, 58], // [know] shell of 3.1 kg
  charge: ['Demolition charge', 'su', 'demolition', 0, 3, 8, 1, 1, 1, 6, 0, 10, 6], // [know]
  m42: ['45 mm gun M-42', 'su', 'atGun', 0, 600, 1500, 11, 1, 1, 3.5, 25, 6, 625], // [wiki][know] light enough to be pushed along by its crew
  zis3: ['76 mm gun ZiS-3', 'su', 'atGun', 0, 1000, 2500, 10, 1, 1, 4.5, 40, 9, 1116], // [wiki][know]
  f34: ['76 mm gun F-34', 'su', 'tankGun', 0, 900, 2500, 6, 1, 1, 7.5, 0, 9, 455], // [know] the commander aims it himself, so it is slower
  zis3su: ['76 mm gun of the SU-76', 'su', 'tankGun', 0, 1000, 2500, 8, 1, 1, 6, 0, 9, 1116], // [know]
  dtTank: ['Coaxial DT', 'su', 'lmg', 0, 700, 1400, 17, 6, 63, 7, 0, 1.15, 10], // [know] 63 round drum
};

const armourPiercing: Record<string, [at: number, mm: number][]> = {
  m9a1: [[0, 95]], bazooka: [[0, 100]], panzerfaust: [[0, 200]], panzerschreck: [[0, 160]], // [know] hollow charges do not lose with distance
  gewehrgranate: [[0, 40]], satchel: [[0, 60]], geballte: [[0, 60]], // [play] a charge breaks tracks more often than armour
  m2hb: [[0, 26], [300, 21], [800, 14]], // [know]
  m6_37: [[0, 75], [500, 62], [1000, 50]], // [know] M51 shot
  m1at57: [[0, 115], [500, 98], [1000, 82]], // [know] APC M86
  m3_75: [[100, 88], [500, 81], [1000, 73], [1500, 65]], // [75M3]
  m7_76: [[100, 125], [500, 116], [1000, 106], [1500, 97]], // [know] M62
  pak40: [[100, 135], [500, 123], [1000, 110], [1500, 97]], // [PzB]
  kwk40: [[100, 135], [500, 123], [1000, 110], [1500, 97]], // [PzB]
  kwk42: [[100, 185], [500, 168], [1000, 149], [1500, 132]], // [know]
  kwk36: [[100, 160], [500, 148], [1000, 134], [1500, 121]], // [know]
  ptrd: [[0, 42], [100, 40], [300, 35], [500, 30]], // [wiki]
  rpg43: [[0, 75]], charge: [[0, 60]], // [know]
  m42: [[100, 78], [500, 66], [1000, 54]], // [know]
  zis3: [[100, 84], [500, 75], [1000, 67], [1500, 60]], zis3su: [[100, 84], [500, 75], [1000, 67], [1500, 60]], // [wiki]
  f34: [[100, 82], [500, 73], [1000, 65], [1500, 58]], // [know] slightly slower shell than the ZiS-3
  mk2: [], stielhandgranate: [], f1: [],
};

/**
 * radius: beyond this a man in the open is almost certainly safe. fragments: expected dangerous fragments, sets the chance of a wound.
 * [play] Set so that a man lying in the open is hit half the time at about: hand grenade 2 m, 60 mm 3 m, 81 mm 4 m, 75 mm 4 m, 105 mm 7 m.
 * A standing man is hit half the time at nearly twice that. Banks, holes and folds in the ground protect far better.
 */
const blasts: Record<string, [radius: number, fragments: number]> = {
  mk2: [14, 60], stielhandgranate: [10, 44], m9a1: [8, 22], gewehrgranate: [9, 26], bazooka: [8, 24], panzerfaust: [8, 24], panzerschreck: [9, 28],
  m15wp: [8, 14], m2mortar: [22, 130], m1mortar: [30, 270], grw34: [30, 270], satchel: [14, 90], geballte: [10, 55],
  m1at57: [9, 28], m3_75: [30, 330], m7_76: [26, 220], m6_37: [8, 24], pak40: [30, 320], kwk40: [30, 320], kwk42: [30, 320],
  f1: [15, 66], rpg43: [8, 24], rm41: [17, 80], bm82: [30, 265], charge: [13, 80], m42: [11, 46], zis3: [30, 320], zis3su: [30, 320], f34: [30, 320], kwk36: [34, 400],
};

export const weapons: Record<string, WeaponDef> = Object.fromEntries(Object.entries(rows).map(([id, r]) => {
  const def: WeaponDef = {
    id, name: r[0], nation: r[1], kind: r[2], range: { min: r[3], effective: r[4], max: r[5] }, practicalRate: r[6], roundsPerBurst: r[7],
    magazine: r[8], reloadSeconds: r[9], setupSeconds: r[10], suppression: r[11], weightKg: r[12],
    penetration: (armourPiercing[id] ?? []).map(([at, mm]) => ({ at, mm })),
  };
  const b = blasts[id];
  if (b) def.blast = { radius: b[0], fragments: b[1] };
  return [id, def];
}));

/** Shells that are not carried by any team on the map. */
export const shells = {
  mortar: { radius: 30, fragments: 270 },
  howitzer: { radius: 48, fragments: 620 },
  bomb: { radius: 80, fragments: 1800 },
} as const;

/**
 * Spread of one shot in thousandths of the distance for a calm, rested, trained man with a clear target and time to aim [play]:
 * a good rifleman groups inside about 1 on the range. In combat the error is several times larger, and fear multiplies it again.
 */
export const spreadMils: Record<WeaponKind, number> = {
  rifle: 3.2, semiRifle: 3.6, sniper: 1.1, smg: 11, autoRifle: 4.6, lmg: 4, mmg: 2.6, pistol: 17, mortar: 14, rocket: 11, atGun: 0.9, infantryGun: 2,
  tankGun: 1.2, grenade: 90, smokeGrenade: 90, rifleGrenade: 22, demolition: 0, flamethrower: 40,
};

/** Metres at which an enemy can hear it in a quiet landscape. [play] */
export const loudness: Record<WeaponKind, number> = {
  rifle: 700, semiRifle: 700, sniper: 700, smg: 450, autoRifle: 750, lmg: 900, mmg: 900, pistol: 300, mortar: 500, rocket: 600, atGun: 1500,
  infantryGun: 1500, tankGun: 1500, grenade: 600, smokeGrenade: 60, rifleGrenade: 350, demolition: 1500, flamethrower: 200,
};
