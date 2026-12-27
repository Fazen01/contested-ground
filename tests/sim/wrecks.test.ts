import { expect, it } from 'vitest';
import { vehicles } from '../../src/sim/data/vehicles.ts';
import type { MapScars } from '../../src/shared/index.ts';
import { duel, lost, run } from './duel.ts';
import { field } from './ground.ts';

const scars = (wrecks: MapScars['wrecks']): MapScars => ({ craters: [], buildings: [], gaps: [], wrecks, trenches: [], tracks: [] });
const hulk = { vehicle: 't34', at: { x: 150, y: 110 }, heading: Math.PI / 2, burnt: true };

it('a wreck of an earlier fight stops bullets, hides what is behind it, and nobody walks through it', () => {
  const { b } = duel(field({}), 1, [['usRifle', { x: 150, y: 60 }]], [['deRifle', { x: 150, y: 200 }]], { scars: scars([hulk]) });
  const w = b.world;
  expect(w.clear(150, 100, 1, 150, 120, 0.8)).toBe(0);
  expect(w.clear(158, 100, 1, 158, 120, 0.8)).toBeGreaterThan(0.8);
  const way = b.nav.find({ x: 150, y: 100 }, { x: 150, y: 120 })!;
  expect(way.points.length).toBeGreaterThan(2);
  // A tank gets past it, or shoves it aside.
  expect(b.roads.find(vehicles['sherman']!, { x: 150, y: 80 }, { x: 150, y: 140 })).not.toBeNull();
});

it('men caught in the open beside it get behind it', () => {
  let bare = 0;
  let behind = 0;
  for (let s = 1; s <= 8; s++) {
    for (const with_ of [false, true]) {
      const { battle, b } = duel(field({}), s, [['usRifle', { x: 150, y: 105 }]], [['deHmg', { x: 150, y: 285 }], ['deRifle', { x: 20, y: 290 }]], with_ ? { scars: scars([hulk]) } : {});
      battle.order('axis', { type: 'team', teams: ['de1'], order: 'fire', path: [{ x: 150, y: 105 }] });
      run(battle, 90);
      if (with_) behind += lost(b, 'allied');
      else bare += lost(b, 'allied');
    }
  }
  expect(behind).toBeLessThan(bare * 0.75);
});
