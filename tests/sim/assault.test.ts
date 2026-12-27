/** Fire and movement: the way around must pay, the way across must not. */
import { describe, expect, it } from 'vitest';
import type { Team } from '../../src/sim/state.ts';
import { duel, run } from './duel.ts';
import { bocage, field, line } from './ground.ts';

const seeds = [1, 2, 3, 4, 5, 6];
const up = (t: Team) => t.men.filter((m) => (m.health === 'fit' || m.health === 'wounded') && !m.gone && m.mood !== 'surrendered');

describe('one squad attacks a squad behind a hedge, a hundred metres of field between them', () => {
  const attack = (seed: number, around: boolean): { taken: boolean; lost: number } => {
    const map = field({ lines: [bocage('h', 200), bocage('g', 100), bocage('back', 255), line('v', 'bocage', [{ x: 230, y: 100 }, { x: 230, y: 250 }], 3, 3)] });
    const { battle, team } = duel(map, seed, [['usRifle', { x: 150, y: 98 }], ['usBar', { x: 125, y: 98 }], ['usRifle', { x: 175, y: 98 }]],
      [['deGrenadier', { x: 150, y: 202 }], ['deRifle', { x: 20, y: 292 }], ['deRifle', { x: 285, y: 292 }], ['dePlatoonHq', { x: 150, y: 285 }]]);
    const go = (order: 'move' | 'fire' | 'assault', path: { x: number; y: number }[], teams = ['us1']) => battle.order('allied', { type: 'team', teams, order, path });
    battle.order('axis', { type: 'team', teams: ['de1'], order: 'hold', path: [] });
    if (around) {
      go('fire', [{ x: 150, y: 201 }], ['us2', 'us3']);
      go('move', [{ x: 234, y: 104 }, { x: 234, y: 212 }]);
      run(battle, 220);
      go('fire', [{ x: 152, y: 203 }]);
      run(battle, 60);
    }
    go('assault', [{ x: 152, y: 204 }]);
    run(battle, 200);
    const left = up(team('de1')).filter((m) => Math.abs(m.y - 202) < 25).length;
    return { taken: left === 0 && up(team('us1')).filter((m) => m.y > 193).length >= 2, lost: 6 - up(team('us1')).length };
  };

  it('straight on they lie in the field, around the side they take it', () => {
    const across = seeds.map((s) => attack(s, false));
    const around = seeds.map((s) => attack(s, true));
    expect(across.filter((r) => r.taken).length).toBeLessThan(3);
    expect(around.filter((r) => r.taken).length).toBeGreaterThan(4);
    expect(around.reduce((n, r) => n + r.lost, 0)).toBeLessThan(across.reduce((n, r) => n + r.lost, 0));
  });
});

it('a squad climbs its hedge side by side and goes on together', () => {
  for (const s of seeds.slice(0, 3)) {
    const { battle, team } = duel(field({ lines: [bocage('g', 100)] }), s, [['usRifle', { x: 150, y: 98 }]], [['deRifle', { x: 20, y: 292 }]]);
    run(battle, 5);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'assault', path: [{ x: 150, y: 210 }] });
    run(battle, 50);
    // One after the other through the same hole it took two minutes.
    expect(up(team('us1')).filter((m) => m.y > 103).length, `seed ${s}`).toBeGreaterThan(4);
  }
});

it('nobody gives himself up to a man who is out of his mind with fear himself', () => {
  for (const s of seeds) {
    const { battle, b, team } = duel(field({}), s, [['usRifle', { x: 150, y: 150 }]], [['deRifle', { x: 156, y: 156 }], ['deRifle', { x: 20, y: 292 }]]);
    team('de1').men.forEach((m, i) => { if (i) m.health = 'dead'; else Object.assign(m, { mood: 'frozen', nerve: 0.02, moodSince: 0, pinned: 0.9 }); });
    team('us1').men.forEach((m, i) => { if (i > 1) m.health = 'dead'; else Object.assign(m, { nerve: 0.05, pinned: 0.6 }); });
    run(battle, 4, () => { for (const m of team('de1').men) m.pinned = 0.9; });
    expect(b.men.filter((m) => m.side === 'allied' && m.mood === 'surrendered').length, `seed ${s}`).toBe(0);
  }
});
