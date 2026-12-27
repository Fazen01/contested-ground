import { expect, it } from 'vitest';
import type { Vec2 } from '../../src/shared/index.ts';
import { duel, run } from './duel.ts';
import { bocage, field } from './ground.ts';

it('a team says when somebody it sees passes from its front to its side, and on which side', () => {
  const heard = (path: Vec2[]): string[] => {
    const { battle } = duel(field({ lines: [bocage('h', 200, 120, 180)] }), 2, [['usRifle', { x: 150, y: 100 }]], [['deGrenadier', { x: 150, y: 202 }, Math.PI]]);
    battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 12, facing: Math.PI });
    run(battle, 3);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'fast', path });
    const out: string[] = [];
    run(battle, 90, () => { for (const e of battle.events('axis')) if (e.type === 'shout' && /going around us/.test(e.text)) out.push(e.text); });
    return out;
  };
  // The Germans look south. West is to their right.
  expect(heard([{ x: 80, y: 130 }, { x: 60, y: 215 }]).join()).toMatch(/on the right! They are to the (south-)?west already/);
  expect(heard([{ x: 220, y: 130 }, { x: 240, y: 215 }]).join()).toMatch(/on the left! They are to the (south-)?east already/);
  expect(heard([{ x: 150, y: 60 }])).toEqual([]);
});
