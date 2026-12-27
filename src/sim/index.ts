import type { BattleMap, BattleSetup, ForceSetup, SimModule } from '../shared/index.ts';
import { createRng } from '../shared/index.ts';
import { RealBattle } from './battle.ts';
import { templates } from './data/templates.ts';
import { vehicles } from './data/vehicles.ts';
import { weapons } from './data/weapons.ts';
import { raiseTeam } from './raise.ts';

/**
 * The Soviet side and the Tiger belong to the second campaign. Turned on when every weapon had a sound and every team a picture (27 December).
 * Set to false, they disappear from the lists again, and nothing else changes.
 */
const SECOND_CAMPAIGN = true;
const known = <T extends { id: string; nation: string }>(all: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(all).filter(([, x]) => SECOND_CAMPAIGN || (x.nation !== 'su' && !['kwk36', 'tiger', 'deTiger'].includes(x.id))));

export const sim: SimModule = { createBattle: (setup) => new RealBattle(setup), weapons: known(weapons), vehicles: known(vehicles), templates: known(templates), raiseTeam };

/** What a company brings when nobody has chosen. The first few give a sensible small force. */
const US = ['usRifle', 'usBar', 'usMg', 'usPlatoonHq', 'usRifle', 'usBar', 'usMortar60', 'usRifle', 'usBazooka', 'usBar', 'usMg', 'usEngineer', 'usRifle', 'usCompanyHq'];
const DE = ['deGrenadier', 'deHmg', 'deRifle', 'dePlatoonHq', 'deGrenadier', 'deMortar80', 'deGrenadier', 'dePanzerschreck', 'deRifle', 'deScout', 'deHmg', 'deGrenadier'];

/** Quick battle for tests, self-play and the first screen. */
/** How light it is, 0 to 1. The screens tell with it when it will be light or dark. */
export { daylight } from './state.ts';
/** What kind of leader a man is: 'careful', 'steady' or 'bold'. It decides how his team behaves under fire (see `daringOf`). */
export { characterOf } from './state.ts';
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
