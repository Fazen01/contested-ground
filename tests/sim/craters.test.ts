import { expect, it } from 'vitest';
import type { LineKind } from '../../src/shared/index.ts';
import { burst } from '../../src/sim/fire.ts';
import type { Shell } from '../../src/sim/state.ts';
import { duel } from './duel.ts';
import { field, line } from './ground.ts';

const on = (kind: LineKind) => duel(field({ lines: [line('l', kind, [{ x: 0, y: 150 }, { x: 300, y: 150 }], kind === 'bocage' ? 3 : kind === 'hedge' ? 1.2 : 0.5, kind === 'bocage' ? 3 : 1.4)] }), 1, [['usRifle', { x: 30, y: 30 }]], [['deRifle', { x: 280, y: 280 }]]);
/** So many shells in the same place, and what they have opened. */
const open = (kind: LineKind, size: Shell['size'], shells: number, dig?: number): number => {
  const { battle, b } = on(kind);
  for (let i = 0; i < shells; i++) burst(b, { tick: b.tick, x: 150 + (i % 2), y: 150.6, up: 0, radius: 40, fragments: 100, size, smoke: 0, by: null, side: 'allied', weapon: '', pen: 0, ...(dig ? { dig } : {}) });
  const e = battle.events().find((x) => x.type === 'lineBroken');
  if (e?.type !== 'lineBroken') {
    expect(b.world.newGaps.length).toBe(0);
    return 0;
  }
  // Now one can walk and look through.
  expect(b.nav.straight(150, 144, 150, 156)).toBeLessThan(30);
  expect(b.world.clear(150, 130, b.world.ground(150, 130) + 1.6, 150, 170, b.world.ground(150, 170) + 1.2)).toBeGreaterThan(0.5);
  return e.to - e.from;
};

it('no hedge stands over the hole of a heavy shell, but the bank of a bocage takes a second one, and mortar shells open none', () => {
  for (const kind of ['fence', 'hedge', 'stoneWall'] as const) expect(open(kind, 'heavy', 1), kind).toBeGreaterThan(2.5);
  expect(open('bocage', 'heavy', 1)).toBe(0);
  expect(open('bocage', 'heavy', 2)).toBeGreaterThan(2.5);
  // A bomb needs only one, and it leaves room for a tank.
  expect(open('bocage', 'heavy', 1, 3.2)).toBeGreaterThan(5);
  expect(open('bocage', 'mortar', 20)).toBe(0);
  expect(open('hedge', 'mortar', 3)).toBe(0);
  expect(open('stoneWall', 'shell', 1)).toBe(0);
  expect(open('stoneWall', 'shell', 2)).toBeGreaterThan(1.5);
  expect(open('bocage', 'shell', 5)).toBe(0);
});
