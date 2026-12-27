import { expect, it } from 'vitest';
import type { OrderKind } from '../../src/shared/index.ts';
import { duel, mean, run } from './duel.ts';
import { bocage, field } from './ground.ts';

/** How close they get to a hedge where a squad is awake before anybody there has seen them. */
const found = (order: OrderKind, weather: 'fog' | 'clear'): number => mean([1, 2, 3, 4, 5, 6].map((s) => {
  const { battle, b, team } = duel(field({ lines: [bocage('h', 230)] }), s, [['usRifle', { x: 150, y: 90 }], ['usRifle', { x: 280, y: 10 }]], [['deGrenadier', { x: 150, y: 232 }], ['deRifle', { x: 20, y: 290 }]], { weather });
  battle.order('axis', { type: 'team', teams: ['de1'], order: 'hold', path: [] });
  battle.order('allied', { type: 'team', teams: ['us1'], order, path: [{ x: 150, y: 224 }] });
  let at = 0;
  run(battle, 240, () => {
    if (!at && b.known.axis.some((k) => k.team.id === 'us1' && (k.level === 'seen' || k.level === 'identified'))) at = 232 - Math.max(...team('us1').men.map((m) => m.y));
  });
  return at;
}));

it('fog is no curtain: men who creep come closer than men who walk, and both much closer than on a clear day', () => {
  const creeping = found('sneak', 'fog');
  const walking = found('move', 'fog');
  expect(creeping).toBeGreaterThan(30);
  expect(creeping).toBeLessThan(62);
  expect(walking).toBeGreaterThan(creeping);
  expect(walking).toBeLessThan(80);
  expect(found('sneak', 'clear')).toBeGreaterThan(100);
});
