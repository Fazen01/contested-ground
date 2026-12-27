import type { Nation } from '../../shared/index.ts';
import { sim } from '../../sim/index.ts';
import { MAX_TEAMS, pointsFor, wasThere } from './forces.ts';

/** The force the player took along the last time, for every army, task and size. Only which teams and where, the men are new each time. */
export type Slip = [template: string, platoon: number][];
const KEY = 'contested-ground.forces';
const nameOf = (nation: Nation, attack: boolean, points: number): string => `${nation}-${attack ? 'attack' : 'defend'}-${points}`;
const all = (): Record<string, Slip> => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Slip>; } catch { return {}; }
};
/** Null when there is none, or when the rules have changed so that it no longer fits. */
export function keptForce(nation: Nation, attack: boolean, points: number, against: Nation): Slip | null {
  const slip = all()[nameOf(nation, attack, points)];
  return slip && fits(slip, pointsFor(points, attack)) && slip.every(([id]) => wasThere(id, against)) ? slip : null;
}
export function fits(slip: Slip, budget: number): boolean {
  return Array.isArray(slip) && slip.length > 0 && slip.length <= MAX_TEAMS && slip.every(([id, p]) => sim.templates[id] && p >= 0 && p <= 3) && slip.reduce((n, [id]) => n + sim.templates[id]!.cost, 0) <= budget;
}
export function keepForce(nation: Nation, attack: boolean, points: number, slip: Slip): void {
  try { localStorage.setItem(KEY, JSON.stringify({ ...all(), [nameOf(nation, attack, points)]: slip })); } catch { /* Then the officers choose again. */ }
}
