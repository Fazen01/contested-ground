import { expect, it } from 'vitest';
import { lull } from '../../src/sim/lull.ts';
import { duel, run } from './duel.ts';
import { bocage, field, line } from './ground.ts';

const ditch = (id: string, y: number) => line(id, 'ditch', [{ x: 20, y }, { x: 280, y }], 1.6, 0.8);
const ground = () => field({ lines: [bocage('g', 210), ditch('a', 100), ditch('b', 126), ditch('c', 152), ditch('d', 180)] });

it('a machine gun has to stop for a new belt and a new barrel, and men who lie in front of it use that to reach the next ditch', () => {
  let went = 0;
  let further = 0;
  let barrels = 0;
  for (let s = 1; s <= 12; s++) {
    const { battle, team } = duel(ground(), s, [['usRifle', { x: 150, y: 99 }], ['usBar', { x: 130, y: 99 }]], [['deGrenadier', { x: 150, y: 213 }]]);
    battle.order('allied', { type: 'team', teams: ['us2'], order: 'fire', path: [{ x: 150, y: 211 }] });
    run(battle, 20);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 178 }] });
    let y = 0;
    let gone = -1;
    run(battle, 300, (tick) => {
      for (const e of battle.events('axis')) if (e.type === 'shout' && /^New barrel|^The barrel glows/.test(e.text)) barrels++;
      for (const e of battle.events('allied')) if (e.type === 'shout' && /barrel! Up|before he is loaded|He is loading/.test(e.text) && gone < 0) {
        gone = tick;
        y = team('us1').centre.y;
        went++;
      }
      if (gone >= 0 && tick === gone + 200 && team('us1').centre.y > y + 8) further++;
    });
  }
  expect(barrels).toBeGreaterThanOrEqual(4);
  expect(went).toBeGreaterThanOrEqual(4);
  expect(further).toBeGreaterThanOrEqual(went * 0.5);
});

it('two guns that cover each other leave no pause', () => {
  const { battle, b, team } = duel(ground(), 3, [['usRifle', { x: 150, y: 99 }]], [['deHmg', { x: 130, y: 213 }], ['deHmg', { x: 170, y: 213 }]]);
  run(battle, 5);
  const us = team('us1');
  const gunner = (id: string) => team(id).men.find((m) => m.weapon.kind === 'mmg')!;
  for (const g of [gunner('de1'), gunner('de2')]) Object.assign(g, { lastShot: b.tick - 15, aimX: us.centre.x, aimY: us.centre.y, act: 'reload', busy: 70 });
  for (const t of [team('de1'), team('de2')]) for (const m of t.men) if (m.weapon.kind !== 'mmg') m.lastShot = -9999;
  expect(lull(b, us)).toBeGreaterThan(50);
  Object.assign(gunner('de2'), { act: 'fire', busy: 0, lastShot: b.tick - 5 });
  expect(lull(b, us)).toBe(0);
});
