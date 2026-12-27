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

it('morning fog may lift in the middle of a battle, and whoever is in the open then is seen', () => {
  const battles = Array.from({ length: 16 }, (_, i) => duel(field({ lines: [bocage('h', 230)] }), i + 1, [['usRifle', { x: 150, y: 90 }]], [['deGrenadier', { x: 150, y: 232 }], ['dePlatoonHq', { x: 165, y: 234 }]], { weather: 'fog', startHour: 8 }));
  const lifts = battles.filter((d) => d.b.lift);
  // Not always, and never at the same minute.
  expect(lifts.length).toBeGreaterThan(6);
  expect(lifts.length).toBeLessThan(16);
  expect(new Set(lifts.map((d) => Math.round(d.b.lift!.from / 600))).size).toBeGreaterThan(4);
  const { battle, b } = lifts.sort((p, q) => p.b.lift!.from - q.b.lift!.from)[0]!;
  for (const side of ['allied', 'axis'] as const) battle.order(side, { type: 'team', teams: b.teams.filter((t) => t.side === side).map((t) => t.id), order: 'ambush', path: [], openFireAt: 10 });
  const seen = () => b.known.axis.some((k) => k.level === 'seen' || k.level === 'identified');
  const walk = (y: number) => battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y }] });
  walk(110);
  run(battle, b.lift!.from / 10);
  // They walked up to 120 m and lie there, and nobody knows.
  expect(seen()).toBe(false);
  expect(battle.view('axis')).toMatchObject({ weather: 'fog', mist: 1 });
  expect(battle.sight({ x: 150, y: 90 }, 1.5, { x: 150, y: 205 }).blockedBy).toBe('the fog');
  const words: string[] = [];
  run(battle, b.lift!.over / 10 + 60, () => { for (const e of battle.events('axis')) if (e.type === 'shout') words.push(e.text); });
  expect(words.join(' ')).toMatch(/fog is getting thinner.*It is clearing.*fog is gone/);
  walk(100);
  run(battle, 40);
  expect(seen()).toBe(true);
  expect(battle.view('axis').weather).not.toBe('fog');
  expect(battle.view('axis').mist).toBeUndefined();
  expect(battle.sight({ x: 150, y: 90 }, 1.5, { x: 150, y: 205 }).clear).toBeGreaterThan(0.5);
  // At night it stays.
  expect(duel(field(), 1, [['usRifle', { x: 150, y: 90 }]], [['deGrenadier', { x: 150, y: 232 }]], { weather: 'fog', startHour: 3 }).b.lift).toBeNull();
});
