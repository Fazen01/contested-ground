import { vi } from 'vitest';
import type { BattleMap, BattleSetup, ForceSetup, Side, SupportAsset, Vec2 } from '../../src/shared/index.ts';
import { createRng } from '../../src/shared/index.ts';
import { RealBattle } from '../../src/sim/battle.ts';
import { sim } from '../../src/sim/index.ts';
import type { State, Team } from '../../src/sim/state.ts';
import { box } from './ground.ts';

// These tests play many small battles. On a busy machine that takes longer than the usual five seconds.
if (process.env['VITEST']) vi.setConfig({ testTimeout: 40000 });

export type Who = [template: string, at: Vec2, facing?: number];

/** A small fight with teams exactly where the test wants them. Allied teams are us1, us2..., German teams de1, de2... */
export function duel(map: BattleMap, seed: number, us: Who[], de: Who[], more: Partial<BattleSetup> & { support?: SupportAsset[]; digIn?: number; ownZones?: boolean } = {}): { battle: RealBattle; b: State; team: (id: string) => Team } {
  const all = box(0, 0, map.width, map.height);
  if (!more.ownZones) map.zones = [{ role: 'attacker', name: 'all', outline: all }, { role: 'defender', name: 'all', outline: all }];
  const rng = createRng(seed);
  const { support, digIn, ownZones: _, ...rest } = more;
  const force = (list: Who[], p: string): ForceSetup => ({
    teams: list.map((x, i) => sim.raiseTeam(x[0], `${p}${i + 1}`, rng.fork(`${p}${i}`))), reserves: [], support: p === 'us' ? support ?? [] : [], morale: 0.8,
    placement: Object.fromEntries(list.map((x, i) => [`${p}${i + 1}`, { at: x[1], facing: x[2] ?? (p === 'us' ? 0 : Math.PI) }])), digIn: p === 'de' ? digIn ?? 0 : 0,
  });
  const battle = new RealBattle({ seed, map, startHour: 9, weather: 'clear', minutes: 60, attacker: 'allied', forces: { allied: force(us, 'us'), axis: force(de, 'de') }, ...rest });
  const b = battle.state;
  return { battle, b, team: (id) => b.teams.find((t) => t.id === id)! };
}

export const lost = (b: State, side: Side): number => b.men.filter((m) => m.side === side && (m.health === 'dead' || m.health === 'down')).length;

export function run(battle: RealBattle, seconds: number, each?: (tick: number) => void): void {
  for (let i = 0; i < seconds * 10 && !battle.result(); i++) {
    battle.step();
    each?.(battle.tick);
  }
}

/** Runs until it is decided, and at most so many seconds. */
export function until(battle: RealBattle, seconds: number, decided: () => boolean): void {
  for (let i = 0; i < seconds * 10 && !battle.result(); i++) {
    battle.step();
    if (i % 10 === 0 && decided()) return;
  }
}

/** Their order is carried out or given up, or nobody is left who could. */
export const done = (t: Team): boolean => t.gone || (!t.order && !t.queue.length) || !t.men.some((m) => !m.gone && (m.health === 'fit' || m.health === 'wounded'));

export const mean = (n: number[]): number => n.reduce((a, x) => a + x, 0) / Math.max(1, n.length);

/** For what is asked thousands of times in a loop: `expect` takes longer than the battle itself. */
export function sure(ok: boolean, what: () => string): void {
  if (!ok) throw new Error(what());
}
