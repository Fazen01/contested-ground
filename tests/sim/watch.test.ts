import { describe, expect, it } from 'vitest';
import { RealBattle } from '../../src/sim/battle.ts';
import type { OrderKind } from '../../src/shared/index.ts';
import { duel, run, until } from './duel.ts';
import { bocage, field } from './ground.ts';

/** Sleeping defenders, and men who come through the dark. */
const spare: [string, { x: number; y: number }][] = [['usRifle', { x: 30, y: 10 }], ['usRifle', { x: 60, y: 10 }]];
const night = (seed: number, startHour = 1) =>
  duel(field({ lines: [bocage('h', 200)] }), seed, [['usRifle', { x: 140, y: 80 }], ['usRifle', { x: 165, y: 80 }], ...spare], [['deGrenadier', { x: 150, y: 202 }], ['deRifle', { x: 285, y: 290 }]], { startHour });

describe('the night watch', () => {
  it('two men of a team listen and the others sleep, but only at night and only on the side that is attacked', () => {
    const { battle, b, team } = night(1);
    run(battle, 5);
    expect(team('de1').men.filter((m) => !m.rests).length).toBe(2);
    expect(b.men.filter((m) => m.side === 'allied').some((m) => m.rests)).toBe(false);
    expect(battle.view('axis').own[0]!.status.text).toBe('2 men on watch, the others sleep');
    expect(battle.view('axis').own[0]!.soldiers.filter((s) => s.asleep).length).toBe(team('de1').men.length - 2);
    expect(night(1, 12).b.men.some((m) => m.rests)).toBe(false);
  });

  it('a shot wakes them, an order does too, being told to stay does not', () => {
    const { battle, team } = night(2);
    battle.order('axis', { type: 'team', teams: ['de1', 'de2'], order: 'hold' });
    run(battle, 20);
    expect(team('de1').dozes && team('de2').dozes).toBe(true);
    battle.order('axis', { type: 'team', teams: ['de2'], order: 'move', path: [{ x: 270, y: 280 }] });
    expect(team('de2').dozes).toBe(false);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'fire', path: [{ x: 150, y: 140 }] });
    run(battle, 30);
    expect(team('de1').men.every((m) => !m.rests)).toBe(true);
  });

  it('whoever creeps gets much closer than whoever is seen by day', () => {
    const noticed = (order: OrderKind, seed: number): number => {
      const { battle, b, team } = night(seed);
      battle.order('allied', { type: 'team', teams: ['us1', 'us2'], order, path: [{ x: 150, y: 194 }] });
      let near = 0;
      run(battle, 200, () => {
        if (!near && !team('de1').dozes) near = Math.min(...b.men.filter((m) => m.side === 'allied').map((m) => Math.hypot(m.x - 150, m.y - 202)));
      });
      return near;
    };
    for (const s of [1, 2, 3]) {
      const near = noticed('sneak', s);
      expect(near).toBeGreaterThan(10);
      expect(near).toBeLessThan(55);
    }
  });

  it('an assault in the dark goes without a shot until they are seen, and takes sleeping men prisoner', () => {
    let early = 0;
    let taken = 0;
    for (const s of [1, 2, 3, 4, 5, 6]) {
      const { battle, b, team } = night(s);
      battle.order('allied', { type: 'team', teams: ['us1', 'us2'], order: 'assault', path: [{ x: 150, y: 203 }] });
      run(battle, 240, () => {
        if (team('de1').dozes && !team('de1').wakeAt) early += b.men.filter((m) => m.side === 'allied' && m.lastShot === battle.tick).length;
      });
      taken += team('de1').men.filter((m) => m.mood === 'surrendered').length;
    }
    expect(early).toBe(0);
    expect(taken).toBeGreaterThan(2);
  });
});

it('nobody sleeps when it has only just become dark', () => {
  for (const [hour, asleep] of [[4, true], [23, true], [18.5, false]] as const) {
    const map = field({ lines: [bocage('h', 200)] });
    map.season = 'winter';
    const { b } = duel(map, 1, [['suRifle', { x: 150, y: 40 }]], [['deRifle', { x: 150, y: 202 }]], { startHour: hour });
    expect(b.men.some((m) => m.rests), `at ${hour}`).toBe(asleep);
  }
});

it('nobody sleeps when the whole place stands to', () => {
  const { b } = duel(field(), 1, [['usRifle', { x: 150, y: 20 }]], [['deGrenadier', { x: 150, y: 202 }]], { startHour: 4 });
  expect(b.teams.some((t) => t.dozes)).toBe(true);
  const { state } = new RealBattle({ ...b.setup, forces: { ...b.setup.forces, axis: { ...b.setup.forces.axis, standTo: true } } });
  expect(state.teams.some((t) => t.dozes)).toBe(false);
});

it('when the first squad goes in, the one beside it stops creeping and comes too', () => {
  for (const seed of [1, 2, 3]) {
    const { battle, team } = duel(field({ lines: [bocage('h', 200)] }), seed, [['usRifle', { x: 130, y: 110 }], ['usRifle', { x: 175, y: 95 }]], [['deRifle', { x: 150, y: 203 }, Math.PI]], { startHour: 1 });
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'assault', path: [{ x: 145, y: 203 }] });
    battle.order('allied', { type: 'team', teams: ['us2'], order: 'assault', path: [{ x: 160, y: 203 }] });
    const t = team('us2');
    const rushes = (x: typeof t): boolean => x.phase === 'assault' && x.tries >= 2;
    until(battle, 300, () => rushes(team('us1')) || rushes(t));
    expect(rushes(team('us1')) || rushes(t), `seed ${seed}`).toBe(true);
    const other = rushes(team('us1')) ? t : team('us1');
    let came = rushes(other) ? 0 : -1;
    const from = battle.tick;
    run(battle, 40, (tick) => {
      if (came < 0 && (rushes(other) || other.men.some((m) => m.way.length && m.gait === 'run'))) came = tick - from;
    });
    expect(came, `seed ${seed}`).toBeGreaterThanOrEqual(0);
    expect(came).toBeLessThan(80);
  }
});
