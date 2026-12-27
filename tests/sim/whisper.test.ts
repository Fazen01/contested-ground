import { expect, it } from 'vitest';
import type { Order } from '../../src/shared/index.ts';
import { duel, run } from './duel.ts';
import { field, line } from './ground.ts';

it('two teams on both sides of a wall hear each other whisper after a while. Grenades go over it, and some come back', () => {
  let heard = 0;
  let hit = 0;
  let own = 0;
  let answers = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { battle, team } = duel(field({ lines: [line('w', 'stoneWall', [{ x: 0, y: 200 }, { x: 300, y: 200 }], 0.6, 3.2)] }), seed, [['usRifle', { x: 150, y: 194 }]], [['deRifle', { x: 150, y: 206 }]]);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'ambush', path: [], openFireAt: 40 });
    battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 40 });
    let offer: Order | undefined;
    for (let s = 0; s < 500 && !offer; s++) run(battle, 1, () => {
      for (const e of battle.events('allied')) if (e.type === 'shout' && e.text.includes('whispering in German on the other side of the wall')) offer = e.offer;
    });
    if (!offer) continue;
    heard++;
    expect(battle.order('allied', offer).ok).toBe(true);
    const words: string[] = [];
    run(battle, 60, () => { for (const e of battle.events('axis')) if (e.type === 'shout') words.push(e.text); });
    expect(words.some((w) => w.startsWith('Grenades! They are on the other side of the wall'))).toBe(true);
    if (words.some((w) => w.startsWith('Back to them!'))) answers++;
    const lost = (id: string): number => team(id).men.filter((m) => m.health !== 'fit').length;
    hit += lost('de1');
    own += lost('us1');
  }
  expect(heard).toBeGreaterThanOrEqual(4);
  expect(answers).toBeGreaterThanOrEqual(3);
  // Who throws first has the better of it.
  expect(hit).toBeGreaterThan(own);
});
