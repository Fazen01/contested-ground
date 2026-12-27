import { expect, it } from 'vitest';
import { duel, run } from './duel.ts';
import { bocage, field, house } from './ground.ts';

const village = () => field({ lines: [bocage('h', 200), bocage('g', 140)], buildings: [house('a', 60, 100), house('b', 145, 100), house('c', 230, 100)] });
const talk = /cellar|attic|dust on his table/;

it('who takes a house with people in it hears where the Germans have dug in, and the Germans hear nothing', () => {
  let told = 0;
  for (const seed of [1, 2, 3, 4]) {
    const { battle, b, team } = duel(village(), seed, [['usRifle', { x: 65, y: 104 }], ['usRifle', { x: 150, y: 104 }], ['usRifle', { x: 235, y: 104 }]], [['deHmg', { x: 150, y: 203 }]]);
    battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 10 });
    expect(b.folk.length).toBe(2);
    expect(battle.view('axis').hearths?.length).toBe(2);
    const words: string[] = [];
    run(battle, 60, () => { for (const e of battle.events('allied')) if (e.type === 'shout' && talk.test(e.text)) words.push(e.text); });
    expect(words.length).toBeGreaterThan(0);
    const k = b.known.allied.find((x) => x.team.id === 'de1');
    if (!/a machine gun \d+ metres/.test(words.join())) continue;
    told++;
    expect(k?.guess).toBe('machineGun');
    expect(Math.hypot(k!.x - team('de1').centre.x, k!.y - team('de1').centre.y)).toBeLessThan(25);
  }
  expect(told).toBeGreaterThanOrEqual(3);
  const { battle } = duel(village(), 1, [['usRifle', { x: 20, y: 20 }]], [['deRifle', { x: 65, y: 104 }], ['deRifle', { x: 150, y: 104 }], ['deRifle', { x: 235, y: 104 }]]);
  const words: string[] = [];
  run(battle, 40, () => { for (const e of battle.events('axis')) if (e.type === 'shout' && talk.test(e.text)) words.push(e.text); });
  expect(words.join()).toContain('has seen nobody');
});
