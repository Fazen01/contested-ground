import type { BattleMap, BattleSetup, ForceSetup, SimModule } from '../shared/index.ts';
import { createRng } from '../shared/index.ts';
import { RealBattle } from './battle.ts';
import { templates } from './data/templates.ts';
import { vehicles } from './data/vehicles.ts';
import { weapons } from './data/weapons.ts';
import { raiseTeam } from './raise.ts';

export const sim: SimModule = { createBattle: (setup) => new RealBattle(setup), weapons, vehicles, templates, raiseTeam };

/** What a company brings when nobody has chosen. The first few give a sensible small force. */
const US = ['usRifle', 'usBar', 'usMg', 'usPlatoonHq', 'usRifle', 'usBar', 'usMortar60', 'usRifle', 'usBazooka', 'usBar', 'usMg', 'usEngineer', 'usRifle', 'usCompanyHq'];
const DE = ['deGrenadier', 'deHmg', 'deRifle', 'dePlatoonHq', 'deGrenadier', 'deMortar80', 'deGrenadier', 'dePanzerschreck', 'deRifle', 'deScout', 'deHmg', 'deGrenadier'];

/** Quick battle for tests, self-play and the first screen. */
export function quickSetup(map: BattleMap, seed: number, teamsPerSide = 4): BattleSetup {
  const rng = createRng(seed);
  const force = (list: string[], prefix: string, count: number): ForceSetup => ({
    teams: Array.from({ length: count }, (_, i) => raiseTeam(list[i % list.length]!, `${prefix}${i + 1}`, rng.fork(`${prefix}${i}`))), reserves: [], support: [], morale: 0.8,
  });
  return {
    seed, map, startHour: 6, weather: 'clear', minutes: 30, attacker: 'allied',
    forces: { allied: force(US, 'us', teamsPerSide), axis: force(DE, 'de', Math.max(1, Math.round(teamsPerSide * 0.7))) },
  };
}
