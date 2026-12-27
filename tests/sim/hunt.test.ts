import { expect, it } from 'vitest';
import { note } from '../../src/sim/see.ts';
import { duel, run } from './duel.ts';
import { field, line } from './ground.ts';

/** A tank looks south at a squad. A hedge runs past its side, and three men with a bazooka lie at the end of it. */
const flank = (seed: number, hedge = true) => {
  const lines = hedge ? [line('side', 'bocage', [{ x: 100, y: 90 }, { x: 100, y: 270 }], 3, 1.6)] : [];
  const d = duel(field({ lines }), seed, [['usBazooka', { x: 92, y: 100 }], ['usRifle', { x: 160, y: 30 }]], [['dePanzer4', { x: 160, y: 200 }, Math.PI]]);
  d.battle.order('allied', { type: 'team', teams: ['us1', 'us2'], order: 'ambush', path: [], openFireAt: 5 });
  d.battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 5, facing: Math.PI });
  const watch = () => {
    if (d.b.tick % 20 === 0) Object.assign(note(d.b, 'allied', d.team('de1'), 160, 200, 4, 'identified', true)!, { guess: 'tank' });
    return d.battle.events('allied').flatMap((e) => (e.type === 'shout' && e.offer ? [{ text: e.text, offer: e.offer }] : []));
  };
  return { ...d, watch };
};

it('three men with a bazooka find the covered way to the side of a tank, propose it, and hit it from there', () => {
  let hit = 0;
  for (const seed of [1, 2, 3, 4]) {
    const { battle, b, team, watch } = flank(seed);
    let taken = 0;
    run(battle, 420, () => {
      for (const { text, offer } of watch()) {
        if (!/^We could get at the tank/.test(text) || taken) continue;
        taken++;
        expect(text).toMatch(/from the side|from behind/);
        expect(battle.order('allied', offer).ok).toBe(true);
      }
    });
    expect(taken, `seed ${seed}`).toBe(1);
    expect(team('us1').men.reduce((a, m) => a + m.shots, 0), `seed ${seed}`).toBeGreaterThan(0);
    if (b.vehicles[0]!.state !== 'ok') hit++;
  }
  expect(hit).toBeGreaterThanOrEqual(2);
});

it('they say nothing when the way lies in front of it', () => {
  const { battle, watch } = flank(1, false);
  const said: string[] = [];
  run(battle, 200, () => { said.push(...watch().map((x) => x.text)); });
  expect(said).toEqual([]);
});
