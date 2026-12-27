import { expect, it } from 'vitest';
import { duel, run } from './duel.ts';
import { bocage, field } from './ground.ts';

it('a sniper picks his men, his friend with the submachine gun keeps quiet, and nobody sees him for a good while', () => {
  let hit = 0;
  let leaders = 0;
  let told = 0;
  let early = 0;
  for (let s = 1; s <= 10; s++) {
    const { battle, b, team } = duel(field({ lines: [bocage('h', 260), bocage('g', 60)] }), s, [['usRifle', { x: 150, y: 58 }], ['usPlatoonHq', { x: 135, y: 52 }]], [['deSniper', { x: 150, y: 262 }]]);
    battle.order('axis', { type: 'team', teams: ['de1'], order: 'hold', path: [] });
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 180 }] });
    run(battle, 130, (tick) => {
      for (const e of battle.events('allied')) if (e.type === 'shout' && /^Sniper! /.test(e.text)) told++;
      if (tick < 900 && b.known.allied.some((k) => k.level === 'seen' || k.level === 'identified')) early = Math.max(early, 0) + (tick % 900 === 899 ? 1 : 0);
    });
    const down = b.men.filter((m) => m.side === 'allied' && (m.health === 'dead' || m.health === 'down'));
    hit += down.length;
    leaders += down.filter((m) => m.rec.role === 'leader').length;
    expect(team('de1').men.find((m) => m.weapon.kind === 'smg')!.shots).toBe(0);
  }
  expect(hit).toBeGreaterThanOrEqual(6);
  expect(leaders / hit).toBeGreaterThan(0.17);
  expect(told).toBeGreaterThan(2);
  expect(early).toBeLessThanOrEqual(3);
});
