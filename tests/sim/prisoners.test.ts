/** Men who gave up, and what they tell. */
import { expect, it } from 'vitest';
import { duel, run } from './duel.ts';
import { bocage, field } from './ground.ts';

it('a prisoner is led away, and half of them tell where their friends are, as far as they knew', () => {
  let led = 0;
  let guards = 0;
  let told = 0;
  let marks = 0;
  for (let s = 1; s <= 14; s++) {
    const map = field({ lines: [bocage('h', 150), bocage('back', 270)] });
    const { battle, b, team } = duel(map, s, [['usRifle', { x: 150, y: 146 }], ['usPlatoonHq', { x: 140, y: 120 }]], [['deRifle', { x: 150, y: 158 }], ['deHmg', { x: 180, y: 272 }], ['deRifle', { x: 20, y: 292 }], ['deRifle', { x: 285, y: 292 }]]);
    // One frightened man with his hands up, the others are not there any more.
    team('de1').men.forEach((m, i) => { if (i === 1) Object.assign(m, { mood: 'surrendered', moodSince: 0 }); else m.health = 'dead'; });
    battle.order('axis', { type: 'team', teams: ['de2', 'de3', 'de4'], order: 'ambush', path: [], openFireAt: 20 });
    const said: string[] = [];
    run(battle, 200, () => { for (const e of battle.events('allied')) if (e.type === 'shout') said.push(e.text); });
    const p = team('de1').men[1]!;
    // Now and then a stray bullet finds him. Then his guard is free again.
    if (p.health === 'down' || p.health === 'dead') expect(b.men.some((m) => m.guards === p)).toBe(false);
    else if (p.sent) led++;
    guards += team('us1').men.filter((m) => m.notes.includes('brought in a prisoner') && (m.health === 'down' || m.health === 'dead')).length;
    const talk = said.find((x) => x.startsWith('A prisoner talks'));
    if (!talk) continue;
    told++;
    expect(talk).toMatch(/a machine gun (at Goal|\d+ metres to the north)/);
    const k = b.known.allied.find((x) => x.team === team('de2'));
    if (k && k.guess === 'machineGun' && Math.hypot(k.x - 180, k.y - 272) < 25) marks++;
  }
  // Nobody walks out into the fire to fetch him: he comes over, waits behind the hedge, and goes to the rear.
  expect(led).toBeGreaterThan(7);
  expect(guards).toBeLessThan(3);
  expect(told).toBeGreaterThan(2);
  expect(told).toBeLessThan(13);
  expect(marks).toBe(told);
});

it('one man watches several prisoners, and the others go on fighting', () => {
  const map = field({ lines: [bocage('h', 150), bocage('back', 270)] });
  const { battle, b, team } = duel(map, 3, [['usRifle', { x: 150, y: 146 }]], [['deRifle', { x: 150, y: 158 }], ['deRifle', { x: 20, y: 292 }], ['deRifle', { x: 285, y: 292 }], ['deRifle', { x: 100, y: 292 }]]);
  for (const m of team('de1').men.slice(0, 4)) Object.assign(m, { mood: 'surrendered', moodSince: 0 });
  let most = 0;
  run(battle, 60, () => { most = Math.max(most, b.men.filter((m) => m.guards).length); });
  expect(most).toBe(1);
  run(battle, 100);
  expect(team('de1').men.filter((m) => m.sent).length).toBeGreaterThan(2);
  expect(b.men.some((m) => m.guards)).toBe(false);
});
