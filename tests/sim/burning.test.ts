import { describe, expect, it } from 'vitest';
import { sparks } from '../../src/sim/burning.ts';
import { duel, lost, run } from './duel.ts';
import { field, house } from './ground.ts';

const wheat = () => field({ surface: (x, y) => (x > 100 && x < 200 && y > 100 && y < 200 ? 'wheat' : 'grass') });
const light = (b: Parameters<typeof sparks>[0], x: number, y: number): void => {
  for (let i = 0; i < 200 && !b.blaze.field.size; i++) sparks(b, x, y, 1);
};

describe('fire', () => {
  it('runs through ripe wheat with the wind, stops at the grass, and leaves bare ground', () => {
    const { battle, b } = duel(wheat(), 1, [['usRifle', { x: 20, y: 20 }]], [['deRifle', { x: 280, y: 20 }]]);
    b.wind = { x: 1.4, y: 0 };
    light(b, 130, 150);
    let east = 0;
    let west = 300;
    run(battle, 150, () => {
      for (const f of battle.view('allied').fires ?? []) {
        expect(f.at.x > 96 && f.at.x < 204 && f.at.y > 96 && f.at.y < 204).toBe(true);
        east = Math.max(east, f.at.x);
        west = Math.min(west, f.at.x);
      }
    });
    expect(east - 130).toBeGreaterThan((130 - west) * 1.5);
    expect(b.world.surfaceAt(131, 150)).toBe('stubble');
  });

  it('drives men out of the wheat, most of them alive', () => {
    let burnt = 0;
    let still = 0;
    for (let s = 1; s <= 8; s++) {
      const { battle, b, team } = duel(wheat(), s, [['usRifle', { x: 150, y: 150 }]], [['deRifle', { x: 280, y: 20 }], ['deRifle', { x: 20, y: 20 }]]);
      b.wind = { x: 1.2, y: 0 };
      light(b, 134, 150);
      run(battle, 120);
      burnt += lost(b, 'allied');
      still += team('us1').men.filter((m) => m.health === 'fit' && b.blaze.field.has(Math.floor(m.y / 4) * b.world.sw + Math.floor(m.x / 4))).length;
    }
    expect(still).toBeLessThanOrEqual(1);
    expect(burnt / 8).toBeLessThan(2.6);
  });

  it('does not burn in the rain', () => {
    const { b } = duel(wheat(), 3, [['usRifle', { x: 20, y: 20 }]], [['deRifle', { x: 280, y: 20 }]], { weather: 'rain' });
    light(b, 150, 150);
    expect(b.blaze.field.size).toBe(0);
  });

  it('a burning house has to be left', () => {
    const { battle, b, team } = duel(field({ buildings: [{ ...house('b', 145, 150), roof: 'thatch' }] }), 1, [['usRifle', { x: 20, y: 20 }]], [['deGrenadier', { x: 150, y: 154 }]]);
    b.blaze.houses.set(0, 6000);
    run(battle, 100);
    expect(team('de1').men.filter((m) => m.health === 'fit' && m.house === 0).length).toBe(0);
  });
});
