import { expect, it } from 'vitest';
import { sparks } from '../../src/sim/burning.ts';
import { duel, run, until } from './duel.ts';
import { field } from './ground.ts';

/** A bog of reeds, 100 m square, with a lane cut through it from south to north. */
const bog = () => field({ surface: (x, y) => (x > 100 && x < 200 && y > 100 && y < 200 && Math.abs(x - 150) > 3 ? 'reeds' : 'grass') });

it('in reeds nobody sees further than a few steps, not even standing men, but along the lane that was cut one sees everything', () => {
  const { b } = duel(bog(), 1, [['usRifle', { x: 20, y: 20 }]], [['deRifle', { x: 280, y: 280 }]]);
  const w = b.world;
  const see = (ax: number, ay: number, x: number, y: number): number => w.clear(ax, ay, w.ground(ax, ay) + 1.6, x, y, w.ground(x, y) + 1.5);
  expect(see(120, 150, 124, 150)).toBeGreaterThan(0.2);
  expect(see(110, 150, 140, 150)).toBeLessThan(0.05);
  expect(see(50, 150, 125, 150)).toBeLessThan(0.05);
  expect(see(150, 80, 150, 230)).toBeGreaterThan(0.8);
});

it('men get through reeds, slowly, tanks go around them, and reeds burn', () => {
  const { battle, b, team } = duel(bog(), 1, [['usRifle', { x: 120, y: 90 }], ['usSherman', { x: 170, y: 80 }]], [['deRifle', { x: 285, y: 292 }], ['deRifle', { x: 20, y: 292 }], ['deRifle', { x: 292, y: 270 }]]);
  // Three teams far off that keep quiet, so that the battle goes on.
  battle.order('axis', { type: 'team', teams: ['de1', 'de2', 'de3'], order: 'ambush', path: [], openFireAt: 10 });
  expect(battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 120, y: 215 }] }).ok).toBe(true);
  expect(battle.order('allied', { type: 'team', teams: ['us2'], order: 'move', path: [{ x: 170, y: 225 }] }).ok).toBe(true);
  let inside = 0;
  run(battle, 270, () => {
    if (b.world.surfaceAt(b.vehicles[0]!.x, b.vehicles[0]!.y) === 'reeds') inside++;
  });
  expect(team('us1').centre.y).toBeGreaterThan(200);
  expect(b.vehicles[0]!.y).toBeGreaterThan(200);
  expect(inside).toBeLessThan(120);
  const dry = duel(bog(), 1, [['usRifle', { x: 20, y: 20 }]], [['deRifle', { x: 280, y: 280 }]]);
  for (let i = 0; i < 300; i++) sparks(dry.b, 130, 130, 1);
  until(dry.battle, 120, () => dry.b.world.surfaceAt(130, 130) === 'marsh');
  expect(dry.b.world.surfaceAt(130, 130)).toBe('marsh');
});
