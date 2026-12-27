import { expect, it } from 'vitest';
import type { Post } from '../../src/shared/index.ts';
import { duel, mean, run } from './duel.ts';
import { bocage, field, house } from './ground.ts';

const ground = () => field({ lines: [bocage('h', 200)], buildings: [house('b', 230, 120)] });
const squad = (seed: number) => duel(ground(), seed, [['usRifle', { x: 150, y: 40 }]], [['deRifle', { x: 20, y: 292 }]]);
const covered = (l: Post[]): number => l.filter((p) => p.cover >= 0.45 && p.behind !== 'open').length;

it('before they go one is told what they would lie behind: a bank, the windows of a house, or nothing', () => {
  const { battle } = squad(1);
  const bank = battle.posts('us1', 'move', { x: 150, y: 197 });
  expect(bank.length).toBe(6);
  expect(covered(bank)).toBeGreaterThanOrEqual(5);
  expect(bank.filter((p) => p.behind === 'bank').length).toBeGreaterThanOrEqual(5);
  // On this side of it, with the enemy over there.
  for (const p of bank) if (p.behind === 'bank') expect(p.at.y).toBeLessThan(200);
  const inside = battle.posts('us1', 'move', { x: 234, y: 124 });
  expect(inside.filter((p) => p.behind === 'house').length).toBeGreaterThanOrEqual(3);
  const grass = battle.posts('us1', 'move', { x: 60, y: 120 });
  expect(grass.length).toBe(6);
  expect(covered(grass)).toBe(0);
  // Nobody lies on top of another, and nobody far away from the place.
  for (const l of [bank, grass]) l.forEach((p, i) => {
    for (const q of l.slice(i + 1)) expect(Math.hypot(p.at.x - q.at.x, p.at.y - q.at.y)).toBeGreaterThan(0.5);
  });
});

it('what is shown is what one gets', () => {
  const off: number[] = [];
  const more: number[] = [];
  for (const seed of [1, 2, 3, 4]) {
    for (const to of [{ x: 150, y: 197 }, { x: 60, y: 120 }]) {
      const { battle, team } = squad(seed);
      const shown = battle.posts('us1', 'move', to);
      battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [to] });
      run(battle, 190);
      const men = team('us1').men.filter((m) => m.health === 'fit');
      expect(team('us1').order).toBe(null);
      more.push(men.filter((m) => m.inSlot).length - shown.filter((p) => p.behind !== 'open').length);
      off.push(mean(shown.map((p) => Math.min(...men.map((m) => Math.hypot(m.x - p.at.x, m.y - p.at.y))))));
    }
  }
  expect(Math.abs(mean(more))).toBeLessThan(1);
  expect(mean(off)).toBeLessThan(3);
});

it('asking changes nothing', () => {
  const play = (ask: boolean): number => {
    const { battle } = squad(7);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 197 }] });
    run(battle, 120, (tick) => {
      if (ask && tick % 5 === 0) battle.posts('us1', 'move', { x: 40 + (tick % 220), y: 60 + (tick % 170) });
    });
    return battle.checksum();
  };
  expect(play(true)).toBe(play(false));
});

it('before the battle it shows exactly where they stand when they are set down, and a defender keeps his holes wherever he is put', () => {
  for (const seed of [1, 2, 3]) {
    const { battle, team } = duel(ground(), seed, [['usRifle', { x: 150, y: 40 }]], [['deRifle', { x: 20, y: 292 }], ['deHmg', { x: 100, y: 280 }]], { digIn: 0.8 });
    expect(battle.posts.length).toBe(4);
    const t = team('de1');
    for (const [at, facing] of [[{ x: 150, y: 203 }, Math.PI], [{ x: 60, y: 250 }, Math.PI], [{ x: 234, y: 124 }, 0], [{ x: 200, y: 260 }, 2]] as const) {
      const shown = battle.posts('de1', 'move', at, facing);
      expect(battle.order('axis', { type: 'place', team: 'de1', at, facing }).ok).toBe(true);
      expect(shown.length).toBe(t.men.length);
      for (const p of shown) {
        const m = t.men.reduce((a, c) => (Math.hypot(c.x - p.at.x, c.y - p.at.y) < Math.hypot(a.x - p.at.x, a.y - p.at.y) ? c : a));
        if (p.behind !== 'house') expect(Math.hypot(m.x - p.at.x, m.y - p.at.y), `seed ${seed} at ${at.x},${at.y}`).toBeLessThan(1);
      }
      expect(shown.filter((p) => p.behind === 'hole').length).toBe(t.men.filter((m) => m.hole > 0.5).length);
      for (const m of t.men) if (!m.inSlot && m.house < 0) expect(m.hole).toBeGreaterThan(0.5);
    }
  }
});

it('a trench goes along when the team is put somewhere else', () => {
  const { battle, b, team } = duel(ground(), 1, [['usRifle', { x: 150, y: 40 }]], [['deRifle', { x: 60, y: 250 }]], { digIn: 0.8 });
  const before = b.scars.trenches.length;
  expect(before).toBeGreaterThan(0);
  battle.order('axis', { type: 'place', team: 'de1', at: { x: 200, y: 260 }, facing: Math.PI });
  battle.order('axis', { type: 'place', team: 'de1', at: { x: 90, y: 255 }, facing: Math.PI });
  expect(b.scars.trenches.length).toBeLessThanOrEqual(team('de1').men.length);
  for (const l of b.scars.trenches) expect(Math.min(...team('de1').men.map((m) => Math.hypot(m.x - l[0]!.x, m.y - l[0]!.y)))).toBeLessThan(3);
});
