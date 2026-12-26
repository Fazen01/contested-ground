import { Officer, deploy } from '../../src/ai/commander.ts';
import type { BattleMap, BattleResult, Side, TeamKind, TeamRecord, TeamTemplate } from '../../src/shared/index.ts';
import { createRng } from '../../src/shared/index.ts';
import { Drill, drillSetup } from './drill.ts';
import type { DrillSetup, DrillTeam } from './drill.ts';

export interface Played { battle: Drill; officers: Partial<Record<Side, Officer>>; result: BattleResult | null }

/** Lets one or two officers fight on the drill field. A side without an officer stays where it is and shoots. */
export function play(d: DrillSetup, sides: Partial<Record<Side, string>>, maxMinutes = 40, each?: (b: Drill, o: Played['officers']) => void): Played {
  const battle = new Drill(d);
  const setup = drillSetup(d);
  const officers: Partial<Record<Side, Officer>> = {};
  for (const side of ['allied', 'axis'] as Side[]) {
    const style = sides[side];
    if (style !== undefined) officers[side] = new Officer(side, setup, createRng(d.seed * 31 + (side === 'allied' ? 1 : 2)), style || undefined);
  }
  while (!battle.result() && battle.tick < maxMinutes * 600) {
    if (battle.tick % 10 === 0) {
      for (const side of ['allied', 'axis'] as Side[]) officers[side]?.think(battle.view(side)).forEach((o) => battle.order(side, o));
      each?.(battle, officers);
    }
    battle.step();
  }
  return { battle, officers, result: battle.result() };
}

export const COMPANY: TeamKind[] = ['platoonHq', 'rifle', 'rifle', 'rifle', 'rifle', 'rifle', 'rifle', 'scout', 'machineGun', 'machineGun', 'mortar'];
export const GARRISON: TeamKind[] = ['platoonHq', 'rifle', 'rifle', 'rifle', 'rifle', 'machineGun', 'machineGun', 'mortar'];

/** Teams on both sides, placed by the commanders themselves. */
export function line(map: BattleMap, seed: number, attackers = COMPANY, defenders = GARRISON, styles: Partial<Record<Side, string>> = {}): DrillTeam[] {
  const templates = Object.fromEntries([...new Set([...attackers, ...defenders])].map((k) => [k, { kind: k } as TeamTemplate]));
  const setup = { seed, map, startHour: 9, weather: 'clear' as const, minutes: 30, attacker: 'allied' as Side };
  const make = (side: Side, kinds: TeamKind[], p: string): DrillTeam[] => {
    const teams = kinds.map((k, i) => ({ id: `${p}${i + 1}-${k}`, template: k, soldiers: [], ammo: {}, fatigue: 0, cohesion: 1 }) as TeamRecord);
    const at = deploy(side, setup, teams, templates, createRng(seed * 7 + p.length), styles[side]);
    return teams.flatMap((t, i) => (at[t.id] ? [{ id: t.id, side, kind: kinds[i]!, at: at[t.id]!.at, facing: at[t.id]!.facing }] : []));
  };
  return [...make('allied', attackers, 'a'), ...make('axis', defenders, 'gx')];
}
