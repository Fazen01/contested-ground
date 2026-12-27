import type { ForceSetup, Rng, Side, SupportAsset, Weather } from '../shared/index.ts';
import { sim } from '../sim/index.ts';
import { GERMAN_ATTACK } from './plan.ts';

/**
 * What a company brings to one battle map: the men who are there, not the paper strength. An attack was given twice the men and most
 * of the shells. The defenders had more machine guns, mortars that knew every field, and time to dig.
 */
export const COMPANIES = {
  usAssault: ['usPlatoonHq', 'usPlatoonHq', 'usRifle', 'usBar', 'usRifle', 'usBar', 'usRifle', 'usBar', 'usRifle', 'usScout', 'usEngineer', 'usMg', 'usMg', 'usHmg', 'usMortar60', 'usMortar60'],
  usDefence: ['usPlatoonHq', 'usRifle', 'usBar', 'usRifle', 'usBar', 'usRifle', 'usMg', 'usHmg', 'usBazooka', 'usMortar60', 'usMortar60'],
  deDefence: ['dePlatoonHq', 'deGrenadier', 'deGrenadier', 'deRifle', 'deGrenadier', 'deRifle', 'deScout', 'deHmg', 'dePanzerschreck', 'deMortar80'],
  /** 3rd Parachute Division: few, well armed, a month in the same holes. */
  deParas: ['dePlatoonHq', 'deFallschirm', 'deFallschirm', 'deRifle', 'deFallschirm', 'deScout', 'deHmg', 'dePanzerschreck', 'deMortar80'],
  /** Panzer Lehr Division: armoured infantry with two machine guns in every squad. */
  deAssault: ['dePlatoonHq', 'dePlatoonHq', 'dePzGrenadier', 'deRifle', 'dePzGrenadier', 'deRifle', 'deGrenadier', 'deRifle', 'deGrenadier', 'deScout', 'dePioneer', 'deHmg', 'deHmg', 'deMortar80', 'deGrenadier', 'deMortar80'],
  usArmour: ['usPlatoonHq', 'usPlatoonHq', 'usSherman', 'usRifle', 'usBar', 'usRifle', 'usBar', 'usRifle', 'usBar', 'usEngineer', 'usSherman', 'usScout', 'usMg', 'usBazooka', 'usMortar60', 'usRifle'],
  deArmour: ['dePlatoonHq', 'dePlatoonHq', 'dePanzer4', 'dePzGrenadier', 'deRifle', 'dePzGrenadier', 'deRifle', 'deGrenadier', 'deScout', 'dePanzer4', 'dePioneer', 'deHmg', 'deMortar80', 'deRifle'],
  deGuns: ['dePlatoonHq', 'deGrenadier', 'deGrenadier', 'dePak40', 'deGrenadier', 'deRifle', 'deScout', 'deHmg', 'dePanzerschreck', 'deMortar80'],
  /** One tank behind a gate instead of the gun: the trap at the crossroads. */
  deTank: ['dePlatoonHq', 'deGrenadier', 'deGrenadier', 'dePanzer4', 'deGrenadier', 'deRifle', 'deScout', 'deHmg', 'dePanzerschreck', 'deMortar80'],
  /** Red Army, February 1944: rifles and submachine guns mixed, anti-tank rifles, hardly any trenches in the frozen mud. */
  suDefence: ['suPlatoonHq', 'suRifle', 'suSmg', 'suRifle', 'suSmg', 'suRifle', 'suMg', 'suMg', 'suAtr', 'suMortar50', 'suMortar82'],
  /** Novo-Buda, at half past four in the morning: the first line was surprised, and there was not much behind it. */
  suOutpost: ['suPlatoonHq', 'suRifle', 'suMg', 'suSmg', 'suRifle', 'suRifle', 'suMg', 'suAtr', 'suMortar82'],
  /** On the bank of the Gniloy Tikich, 17 February 1944. */
  suRiver: ['suPlatoonHq', 'suRifle', 'suMg', 'suRifle', 'suGun45', 'suAtr', 'suMortar50'],
  /** Out of the pocket: many men, no shells. */
  dePocket: ['dePlatoonHq', 'dePlatoonHq', 'deGrenadier', 'deRifle', 'deGrenadier', 'deRifle', 'deGrenadier', 'deRifle', 'deGrenadier', 'deScout', 'dePioneer', 'deHmg', 'deGrenadier', 'deRifle', 'deRifle', 'deHmg'],
  suAssault: ['suPlatoonHq', 'suPlatoonHq', 'suT34', 'suRifle', 'suSmg', 'suRifle', 'suSmg', 'suRifle', 'suSmg', 'suSapper', 'suT34', 'suScout', 'suMg', 'suMg', 'suMortar82', 'suRifle'],
  /** Hill 239: T-34 of the 5th Guards Tank Army with a few riflemen, against the last tanks of the relief force. */
  suHill: ['suPlatoonHq', 'suRifle', 'suMg', 'suT34', 'suSmg', 'suAtr', 'suMg', 'suT34', 'suSmg'],
  deRelief: ['dePlatoonHq', 'dePlatoonHq', 'dePanther', 'dePzGrenadier', 'deRifle', 'dePzGrenadier', 'dePanther', 'deRifle', 'deGrenadier', 'deScout', 'dePanzer4', 'dePioneer', 'deHmg', 'deMortar80', 'deRifle'],
  /** Shanderovka, the last village of the pocket. */
  deVillage: ['dePlatoonHq', 'deGrenadier', 'deRifle', 'deStug3', 'deGrenadier', 'deHmg', 'dePanzerschreck', 'deRifle'],
  /** Khilki, 15 February: the last reserves of a regiment and two assault guns. */
  deReserve: ['dePlatoonHq', 'deGrenadier', 'deRifle', 'deStug3', 'deGrenadier', 'deRifle', 'deHmg', 'deStug3', 'deRifle', 'deHmg'],
  /** Pochapintsy, 17 February, before it is light: two tanks beside the road, and the column that runs into them. */
  suRoad: ['suPlatoonHq', 'suT34', 'suRifle', 'suMg', 'suT34', 'suRifle', 'suGun45', 'suMg'],
  deColumn: ['dePlatoonHq', 'dePlatoonHq', 'deGrenadier', 'deRifle', 'deGrenadier', 'deRifle', 'deGrenadier', 'deRifle', 'dePanzerschreck', 'deScout', 'dePioneer', 'deHmg', 'deGrenadier', 'deRifle', 'dePanzerschreck', 'deHmg'],
  /** Komarovka, 15 February, before it is light: many submachine gunners for the reeds, one tank for the causeway. */
  suBog: ['suPlatoonHq', 'suPlatoonHq', 'suT34', 'suRifle', 'suSmg', 'suRifle', 'suSmg', 'suRifle', 'suSmg', 'suSapper', 'suScout', 'suMg', 'suMg', 'suMortar82', 'suRifle', 'suSmg'],
  deBog: ['dePlatoonHq', 'deGrenadier', 'deRifle', 'deHmg', 'deRifle', 'dePak40', 'deRifle', 'deHmg'],
  /** The airfield of Korsun, 13 February, in the fog: two T-34 and two mortars for a kilometre of open ground, and those who still guard it. */
  suField: ['suPlatoonHq', 'suPlatoonHq', 'suT34', 'suRifle', 'suSmg', 'suRifle', 'suSmg', 'suRifle', 'suSmg', 'suSapper', 'suT34', 'suScout', 'suMg', 'suMg', 'suMortar82', 'suMortar82', 'suRifle'],
  deField: ['dePlatoonHq', 'deRifle', 'deHmg', 'deRifle', 'dePak40', 'deRifle', 'deHmg'],
  /** Lysyanka, 13 February, in the afternoon: two Panthers for the ford, armoured infantry for the broken bridge, and a town that nobody expected to defend already. */
  deTown: ['dePlatoonHq', 'dePlatoonHq', 'dePanther', 'dePzGrenadier', 'dePzGrenadier', 'dePioneer', 'dePzGrenadier', 'dePanther', 'dePzGrenadier', 'deHmg', 'deScout', 'deHmg', 'deMortar80', 'dePzGrenadier'],
  suTown: ['suPlatoonHq', 'suRifle', 'suMg', 'suT34', 'suSmg', 'suRifle', 'suZis3', 'suMg', 'suAtr'],
  /** Zhurzhintsy, 17 February: a battery that has to defend itself, with drivers and clerks in the line. */
  suBattery: ['suPlatoonHq', 'suZis3', 'suRifle', 'suZis3', 'suMg', 'suRifle', 'suSmg'],
  /** Armoured infantry on the open steppe: their half-tracks take them to the last cover. */
  deHalftracks: ['dePlatoonHq', 'dePlatoonHq', 'deSdkfz251', 'dePzGrenadier', 'dePzGrenadier', 'deRifle', 'deSdkfz251', 'dePzGrenadier', 'deRifle', 'dePzGrenadier', 'deScout', 'dePioneer', 'deHmg', 'deRifle', 'deMortar80'],
  /** What still has fuel in the pocket, and riflemen around it. */
  dePocketGuns: ['dePlatoonHq', 'deStug3', 'deGrenadier', 'deRifle', 'deGrenadier', 'deStug3', 'deRifle', 'dePioneer', 'deHmg', 'deRifle', 'deScout', 'deMortar80'],
  /** Heavy tanks with little infantry: strong on the open snow, helpless in a village at night. */
  deHeavy: ['dePlatoonHq', 'deTiger', 'dePanther', 'dePzGrenadier', 'dePzGrenadier', 'dePanther', 'dePzGrenadier', 'deScout', 'dePioneer', 'deHmg'],
} as const;
export type Company = keyof typeof COMPANIES;

export const BATTERIES: Record<Company, Omit<SupportAsset, 'id'>[]> = {
  usAssault: [{ kind: 'howitzerBattery', missions: 2, delaySeconds: 90 }, { kind: 'smokeBarrage', missions: 2, delaySeconds: 70 }],
  usDefence: [{ kind: 'howitzerBattery', missions: 1, delaySeconds: 100 }],
  deDefence: [],
  deParas: [],
  deAssault: [{ kind: 'mortarBattery', missions: 2, delaySeconds: 90 }, { kind: 'howitzerBattery', missions: 1, delaySeconds: 110 }],
  usArmour: [{ kind: 'howitzerBattery', missions: 1, delaySeconds: 90 }, { kind: 'smokeBarrage', missions: 1, delaySeconds: 70 }],
  deArmour: [{ kind: 'mortarBattery', missions: 1, delaySeconds: 90 }],
  deGuns: [],
  deTank: [],
  suDefence: [],
  suOutpost: [],
  suRoad: [],
  deColumn: [],
  suRiver: [],
  dePocket: [],
  suHill: [],
  deVillage: [],
  deReserve: [],
  dePocketGuns: [],
  deHalftracks: [{ kind: 'mortarBattery', missions: 1, delaySeconds: 90 }],
  deHeavy: [],
  deRelief: [{ kind: 'mortarBattery', missions: 1, delaySeconds: 100 }],
  suAssault: [{ kind: 'howitzerBattery', missions: 1, delaySeconds: 120 }],
  suBog: [{ kind: 'howitzerBattery', missions: 2, delaySeconds: 110 }, { kind: 'smokeBarrage', missions: 1, delaySeconds: 80 }],
  deBog: [],
  suBattery: [],
  suField: [{ kind: 'howitzerBattery', missions: 2, delaySeconds: 110 }],
  deField: [],
  deTown: [{ kind: 'airStrike', missions: 1, delaySeconds: 240 }],
  suTown: [],
};

export function company(kind: Company, prefix: string, rng: Rng, morale = 0.8, digIn = 0): ForceSetup {
  return {
    teams: COMPANIES[kind].map((t, i) => sim.raiseTeam(t, `${prefix}${i + 1}`, rng.fork(`${prefix}${i}`))),
    reserves: [], support: BATTERIES[kind].map((a, i) => ({ ...a, id: `${prefix}-support${i + 1}` })), morale, digIn,
  };
}

/** A fair fight between an attacking company with its artillery and a weaker one that knows the ground. */
export function assault(attacker: Side, rng: Rng, armour = false): Record<Side, ForceSetup> {
  if (armour) {
    return attacker === 'allied'
      ? { allied: company('usArmour', 'us', rng), axis: company('deGuns', 'de', rng, 0.8, 0.5) }
      : { allied: company('usDefence', 'us', rng, 0.8, 0.5), axis: company('deArmour', 'de', rng) };
  }
  return attacker === 'allied'
    ? { allied: company('usAssault', 'us', rng), axis: company('deDefence', 'de', rng, 0.8, 0.5) }
    : { allied: company('usDefence', 'us', rng, 0.8, 0.5), axis: company('deAssault', 'de', rng) };
}

/** Where the Americans had tanks with them, by the sources of the maps: 3rd Armored Division, 741st Tank Battalion, Task Force C, General Sebree's task force. */
const WITH_TANKS = ['hautsvents', 'hill192', 'villiers', 'stlo', 'hill122'];

/** Who attacked on this map in reality, and with what. The Germans came with tanks, or not at all. */
export function matchFor(map: string, rng: Rng, armour = WITH_TANKS.includes(map)): { attacker: Side; forces: Record<Side, ForceSetup>; hour?: number; weather?: Weather } {
  // A night in the snow before the breakout from the Korsun pocket.
  if (map === 'novobuda') return { attacker: 'axis', forces: { allied: company('suOutpost', 'su', rng, 0.8, 0.3), axis: company('deAssault', 'de', rng) }, hour: 4.5 };
  if (map === 'tikich') return { attacker: 'axis', forces: { allied: company('suRiver', 'su', rng, 0.8, 0.3), axis: company('dePocket', 'de', rng) }, hour: 7 };
  // The Red Army goes for the village at dusk, on the evening of the breakout.
  if (map === 'shanderovka') return { attacker: 'allied', forces: { allied: company('suAssault', 'su', rng), axis: company('deVillage', 'de', rng, 0.8, 0.3) }, hour: 17.5 };
  if (map === 'khilki') return { attacker: 'allied', forces: { allied: company('suAssault', 'su', rng), axis: company('deReserve', 'de', rng, 0.8, 0.3) }, hour: 16.25 };
  if (map === 'pochapintsy') return { attacker: 'axis', forces: { allied: company('suRoad', 'su', rng, 0.8, 0.3), axis: company('deColumn', 'de', rng) }, hour: 6 };
  if (map === 'komarovka') return { attacker: 'allied', forces: { allied: company('suBog', 'su', rng), axis: company('deBog', 'de', rng, 0.8, 0.3) }, hour: 6.92 };
  if (map === 'airfield') return { attacker: 'allied', forces: { allied: company('suField', 'su', rng), axis: company('deField', 'de', rng, 0.8, 0.3) }, hour: 8, weather: 'fog' };
  if (map === 'lysyanka') return { attacker: 'axis', forces: { allied: company('suTown', 'su', rng, 0.8, 0.3), axis: company('deTown', 'de', rng) }, hour: 14, weather: 'overcast' };
  // The guns have been firing into the hollow since four o'clock, so nobody up there is asleep.
  if (map === 'zhurzhintsy') return { attacker: 'axis', forces: { allied: { ...company('suBattery', 'su', rng, 0.8, 0.3), standTo: true }, axis: company('dePocket', 'de', rng) }, hour: 6.42, weather: 'snow' };
  // Fifteen kilometres short of the pocket, in the morning before the breakout.
  if (map === 'hill239') return { attacker: 'axis', forces: { allied: company('suHill', 'su', rng, 0.8, 0.3), axis: company('deRelief', 'de', rng) }, hour: 10 };
  const attacker: Side = GERMAN_ATTACK.includes(map) ? 'axis' : 'allied';
  const forces = assault(attacker, rng, armour || attacker === 'axis');
  if (map === 'daye' && armour) forces.axis = company('deTank', 'de', rng.fork('tank'), 0.8, 0.5);
  // Uphill, over open ground, and well dug in: nobody went for that hill with less than two platoons of riflemen behind the tanks.
  if (map === 'hill122' && armour) forces.allied.teams.push(sim.raiseTeam('usRifle', 'us17', rng.fork('hill')), sim.raiseTeam('usBar', 'us18', rng.fork('hill bar')));
  return { attacker, forces };
}
