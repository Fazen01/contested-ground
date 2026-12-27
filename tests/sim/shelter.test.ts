import { expect, it } from 'vitest';
import { duel, lost, run, until } from './duel.ts';
import { field, house } from './ground.ts';

/** A tank 110 metres away shoots into the house, and they have nothing against it. */
const shelled = (seed: number, who = 'usBar') => duel(field({ buildings: [house('b', 145, 150)] }), seed, [[who, { x: 150, y: 154 }, Math.PI]], [['dePanzer4', { x: 150, y: 40 }, 0]]);

it('men in a house that a tank shoots at get out at the back, stay there while it looks, and come back when it is gone', () => {
  let down = 0;
  let returned = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const { battle, b, team } = shelled(seed);
    const t = team('us1');
    until(battle, 90, () => t.ducked !== null);
    expect(t.ducked, `seed ${seed}`).not.toBe(null);
    run(battle, 60);
    down += lost(b, 'allied');
    const men = t.men.filter((m) => m.health === 'fit' && !m.gone);
    if (t.gone || t.broken || men.length < 3) continue;
    const tank = b.vehicles[0]!;
    const seen = men.filter((m) => b.world.clear(tank.x, tank.y, tank.z + 2.1, m.x, m.y, m.z + 0.7, -1, m.house) > 0.04).length;
    expect(seen, `seed ${seed}`).toBeLessThanOrEqual(1);
    tank.state = 'knockedOut';
    run(battle, 40);
    expect(t.ducked).toBe(null);
    if (men.filter((m) => m.house === 0).length >= 2) returned++;
  }
  // Before, two or three of five were lost in this first minute and a half, and all of them in five.
  expect(down).toBeLessThan(13);
  expect(returned).toBeGreaterThanOrEqual(2);
});

it('a bazooka team does not run from a tank that it can hit', () => {
  const { battle, team } = shelled(3, 'usBazooka');
  let ducked = false;
  run(battle, 60, () => {
    ducked ||= team('us1').ducked !== null;
  });
  expect(ducked).toBe(false);
});
