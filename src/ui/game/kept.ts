import type { Nation, Side } from '../../shared/index.ts';
import { sim } from '../../sim/index.ts';
import { MAX_TEAMS, pointsFor, templatesAt } from './forces.ts';
import { nationOn } from './places.ts';

/** The force the player took along the last time, for every army, task and size. Only which teams and where, the men are new each time. */
export type Slip = [template: string, platoon: number][];
const KEY = 'contested-ground.forces';
const nameOf = (nation: Nation, attack: boolean, points: number): string => `${nation}-${attack ? 'attack' : 'defend'}-${points}`;
const all = (): Record<string, Slip> => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Slip>; } catch { return {}; }
};
/** Null when there is none, when the rules have changed so that it no longer fits, or when one of the teams was never at this place. */
export function keptForce(map: string, side: Side, attack: boolean, points: number): Slip | null {
  const slip = all()[nameOf(nationOn(map, side), attack, points)];
  const there = templatesAt(map, side);
  return slip && fits(slip, pointsFor(map, points, attack)) && slip.every(([id]) => there.some((t) => t.id === id)) ? slip : null;
}
export function fits(slip: Slip, budget: number): boolean {
  return Array.isArray(slip) && slip.length > 0 && slip.length <= MAX_TEAMS && slip.every(([id, p]) => sim.templates[id] && p >= 0 && p <= 3) && slip.reduce((n, [id]) => n + sim.templates[id]!.cost, 0) <= budget;
}
export function keepForce(nation: Nation, attack: boolean, points: number, slip: Slip): void {
  try { localStorage.setItem(KEY, JSON.stringify({ ...all(), [nameOf(nation, attack, points)]: slip })); } catch { /* Then the officers choose again. */ }
}
