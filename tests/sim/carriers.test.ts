import { expect, it } from 'vitest';
import { duel, run, until } from './duel.ts';
import { bocage, field } from './ground.ts';

const crew = (seed: number) => {
  const d = duel(field({ lines: [bocage('h', 200)] }), seed, [['usMortar60', { x: 150, y: 150 }], ['usRifle', { x: 150, y: 196 }]], [['deRifle', { x: 20, y: 292 }]]);
  // Nobody shoots at anybody.
  d.battle.order('allied', { type: 'team', teams: ['us2'], order: 'ambush', path: [], openFireAt: 5 });
  d.battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 5 });
  return d;
};

it('when the shells run low two men go back for more, the others stay at the tube, and after some minutes there are shells again', () => {
  const { battle, team } = crew(1);
  const t = team('us1');
  run(battle, 125);
  expect(t.men.some((m) => m.errand)).toBe(false);
  t.ammo['m2mortar'] = 6;
  until(battle, 20, () => t.men.some((m) => m.errand?.kind === 'shells'));
  const gone = t.men.filter((m) => m.errand);
  expect(gone.length).toBe(2);
  expect(gone.some((m) => m.leads || m.weapon.kind === 'mortar')).toBe(false);
  let far = 0;
  until(battle, 600, () => {
    far = Math.max(far, ...gone.map((m) => Math.hypot(m.x - 150, m.y - 150)));
    return !t.men.some((m) => m.errand);
  });
  expect(far).toBeGreaterThan(80);
  expect(t.ammo['m2mortar']! + t.men.find((m) => m.weapon.kind === 'mortar')!.mag).toBeGreaterThanOrEqual(16);
  // The team has not wandered off after them.
  expect(Math.hypot(t.centre.x - 150, t.centre.y - 150)).toBeLessThan(15);
  for (const m of gone) expect(Math.hypot(m.x - 150, m.y - 150)).toBeLessThan(25);
});

it('a company that came with half its shells has less lying in the rear, and one with hardly any has nothing', () => {
  const trips = (share: number): number => {
    const { battle, team } = crew(2);
    const t = team('us1');
    t.start['m2mortar'] = Math.round(40 * share);
    let sent = 0;
    for (let k = 0; k < 4; k++) {
      t.ammo['m2mortar'] = 2;
      run(battle, k ? 430 : 130);
      sent = t.told['trips'] ?? 0;
    }
    return sent;
  };
  expect([trips(1), trips(0.5), trips(0.2)]).toEqual([2, 1, 0]);
});
