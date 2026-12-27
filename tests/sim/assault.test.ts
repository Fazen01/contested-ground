/** Fire and movement: the way around must pay, the way across must not. */
import { describe, expect, it } from 'vitest';
import { note } from '../../src/sim/see.ts';
import type { Team } from '../../src/sim/state.ts';
import { done, duel, run, until } from './duel.ts';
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
    until(battle, 200, () => done(team('us1')));
    const left = up(team('de1')).filter((m) => Math.abs(m.y - 202) < 25).length;
    return { taken: left === 0 && up(team('us1')).filter((m) => m.y > 193).length >= 2, lost: 6 - up(team('us1')).length };
  };

  it('straight on they lie in the field, around the side they take it', () => {
    const across = seeds.map((s) => attack(s, false));
    const around = seeds.map((s) => attack(s, true));
    // Over 40 seeds: 7 times straight on.
    expect(across.filter((r) => r.taken).length).toBeLessThan(4);
    expect(around.filter((r) => r.taken).length).toBeGreaterThan(Math.max(3, across.filter((r) => r.taken).length));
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

it('men who are running at the enemy do not turn round half way because of a new order', () => {
  const { battle, team } = duel(field({ lines: [bocage('h', 150), bocage('g', 100)] }), 3, [['usRifle', { x: 150, y: 98 }]], [['deRifle', { x: 280, y: 290 }]]);
  battle.order('allied', { type: 'team', teams: ['us1'], order: 'assault', path: [{ x: 150, y: 148 }] });
  const t = team('us1');
  run(battle, 120, () => {
    if (t.phase === 'assault' && t.tries === 2 && !t.queue.length && t.order?.kind === 'assault') {
      const reply = battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 60 }] });
      expect(reply.ok && reply.warnings.join()).toContain('when they are there');
    }
  });
  expect(t.order?.kind ?? 'none').not.toBe('assault');
  // They were at the hedge first, and are on their way back now.
  expect(team('us1').men.every((m) => m.health === 'fit')).toBe(true);
});

it('after two men fell at the same corner nobody else runs into that fire, and an order that leads there is refused until there is smoke', () => {
  const { battle, b, team } = duel(field({ lines: [bocage('h', 200)] }), 2, [['usRifle', { x: 150, y: 60 }], ['usRifle', { x: 40, y: 20 }], ['usBar', { x: 250, y: 20 }]], [['deHmg', { x: 40, y: 202 }], ['deRifle', { x: 280, y: 290 }]]);
  const t = team('us1');
  battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 15 });
  const go = () => battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 140 }] });
  expect(go().ok).toBe(true);
  run(battle, 14);
  const at = { x: 150, y: t.centre.y + 16 };
  for (let i = 0; i < 2; i++) b.fallen.push({ tick: b.tick - i * 40, x: at.x + i, y: at.y, side: 'allied', cause: 'mg42mmg', name: 'x', team: 'x' });
  // They know the gun that did it, and it is still there.
  note(b, 'allied', team('de1'), 40, 202, 6, 'suspected', true);
  for (const k of b.known.allied) k.lastFire = b.tick;
  let said = '';
  run(battle, 9, () => {
    for (const e of battle.events('allied')) if (e.type === 'shout' && /Nobody goes that way now/.test(e.text)) said = e.text;
  });
  expect(said).toContain('Two of us are lying there already');
  expect(Math.max(...t.men.map((m) => m.y))).toBeLessThan(at.y - 2);
  // Told again at once: no (after a while, men with strong nerves do it). With smoke over the place: yes.
  const reply = go();
  expect(reply.ok ? '' : reply.reason).toContain('shot at the same spot');
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) b.world.puff((Math.floor(at.y / 4) + y) * b.world.sw + Math.floor(at.x / 4) + x, 0.5);
  const again = go();
  expect(again.ok ? '' : again.reason).toBe('');
});
