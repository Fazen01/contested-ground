import { expect } from 'vitest';
import { offLine } from '../../src/ai/mind.ts';
import type { Side, Vec2 } from '../../src/shared/index.ts';
import type { Drill, DrillTeam } from './drill.ts';

/**
 * Small situations with a clear right answer (REALISM.md, section 4). Each is fought several times with different
 * commanders and different luck; the right answer must come almost every time.
 */
export const LIMIT = 60000;
export function often(battles: number, needed: number, good: (seed: number) => boolean): void {
  const bad = Array.from({ length: battles }, (_, i) => i + 1).filter((s) => !good(s));
  expect(bad.length, `wrong in battles ${bad.join(', ')}`).toBeLessThanOrEqual(battles - needed);
}
export const platoon = (x: number, y: number): DrillTeam[] => [
  { id: 'hq', side: 'allied', kind: 'platoonHq', at: { x: x - 12, y } },
  ...[-60, -35, 35, 60].map((d, i): DrillTeam => ({ id: `r${i + 1}`, side: 'allied', kind: 'rifle', at: { x: x + d, y } })),
  { id: 'mg', side: 'allied', kind: 'machineGun', at: { x: x + 15, y } },
];
export const gunAt = (x: number, y: number, id = 'gun'): DrillTeam => ({ id, side: 'axis', kind: 'machineGun', at: { x, y }, facing: Math.PI, order: 'hold' });
export const riflesAt = (x: number, y: number, id: string, side: Side = 'axis'): DrillTeam => ({ id, side, kind: 'rifle', at: { x, y }, order: 'hold' });
export const shielded = (b: Drill, from: Vec2, to: Vec2): boolean => b.smoke.some((c) => offLine(c.at, from, to) < c.radius);
export const teamOrders = (b: Drill, side: Side) => b.orders.flatMap((o) => (o.side === side && o.order.type === 'team' ? [{ tick: o.tick, ...o.order }] : []));
