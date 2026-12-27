import type { ForceSetup, Rng, Side, SupportAsset } from '../shared/index.ts';
import { sim } from '../sim/index.ts';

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
