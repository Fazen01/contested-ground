/** What men hear: steps in the dark, and a shell on its way. */
import { expect, it } from 'vitest';
import type { OrderKind } from '../../src/shared/index.ts';
import { duel, run } from './duel.ts';
import { field, line } from './ground.ts';

/** Metres between the two when the listeners first know of somebody by ear alone. A wall between them hides everything else. */
const heardAt = (seed: number, order: OrderKind, more: { startHour?: number; weather?: 'clear' | 'rain' }): number => {
  const map = field({ lines: [line('w', 'stoneWall', [{ x: 0, y: 200 }, { x: 300, y: 200 }], 0.6, 3.2)] });
  const { battle, b, team } = duel(map, seed, [['usRifle', { x: 150, y: 110 }]], [['deRifle', { x: 150, y: 206 }], ['deRifle', { x: 20, y: 290 }]], more);
  battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 5 });
  battle.order('allied', { type: 'team', teams: ['us1'], order, path: [{ x: 150, y: 190 }] });
  let at = 0;
  run(battle, 260, () => {
    if (at || !b.known.axis.some((k) => k.team === team('us1') && k.level === 'sound' && k.lastFire < 0)) return;
    at = Math.min(...team('us1').men.flatMap((m) => team('de1').men.map((o) => Math.hypot(m.x - o.x, m.y - o.y))));
  });
  return at;
};
const mean = (n: number[]): number => n.reduce((a, x) => a + x, 0) / n.length;

it('at night walking men are heard through a wall, creeping men hardly, and in the rain nobody', () => {
  const seeds = [1, 2, 3, 4, 5];
  const walk = mean(seeds.map((s) => heardAt(s, 'move', { startHour: 1 })));
  const creep = mean(seeds.map((s) => heardAt(s, 'sneak', { startHour: 1 })));
  expect(walk).toBeGreaterThan(17);
  expect(walk).toBeLessThan(32);
  expect(creep).toBeLessThan(11);
  expect(mean(seeds.map((s) => heardAt(s, 'move', { startHour: 12 })))).toBeLessThan(walk * 0.75);
  expect(heardAt(1, 'move', { startHour: 1, weather: 'rain' })).toBe(0);
});

it('a heavy shell is heard a second before it lands, a mortar shell half a second', () => {
  const { battle } = duel(field({}), 2, [['usPlatoonHq', { x: 150, y: 60 }], ['usMortar60', { x: 150, y: 20 }]], [['deRifle', { x: 150, y: 210 }]], { support: [{ id: 'bty', kind: 'howitzerBattery', missions: 1, delaySeconds: 30 }] });
  battle.order('allied', { type: 'support', asset: 'bty', at: { x: 150, y: 230 }, spotter: 'us1', radius: 30 });
  battle.order('allied', { type: 'team', teams: ['us2'], order: 'fire', path: [{ x: 150, y: 210 }] });
  const coming: { at: { x: number; y: number }; when: number; size: string }[] = [];
  let matched = 0;
  run(battle, 150, () => {
    for (const e of battle.events('axis')) {
      if (e.type === 'incoming') coming.push({ at: e.at, when: e.tick + e.ticks, size: e.size });
      if (e.type === 'explosion' && coming.some((c) => Math.abs(c.when - e.tick) <= 1 && Math.hypot(c.at.x - e.at.x, c.at.y - e.at.y) < 1)) matched++;
    }
  });
  expect(coming.some((c) => c.size === 'heavy')).toBe(true);
  expect(coming.some((c) => c.size === 'mortar')).toBe(true);
  expect(matched).toBeGreaterThan(coming.length * 0.9);
});
