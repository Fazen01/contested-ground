import { describe, expect, it } from 'vitest';
import type { BattleSetup } from '../../src/shared/index.ts';
import { bail } from '../../src/sim/vehicles.ts';
import { duel, run } from './duel.ts';
import { bocage, field } from './ground.ts';

const small = (seed: number) => duel(field({ lines: [bocage('h', 200), bocage('g', 100)] }), seed,
  [['usRifle', { x: 130, y: 98 }], ['usBar', { x: 150, y: 98 }], ['usRifle', { x: 170, y: 98 }], ['usPlatoonHq', { x: 150, y: 80 }]],
  [['deGrenadier', { x: 150, y: 202 }], ['deRifle', { x: 180, y: 202 }]]);

describe('how battles end', () => {
  it('a beaten side pulls out long before the last man, and the story is told', () => {
    const { battle, b } = small(3);
    battle.order('allied', { type: 'team', teams: ['us1', 'us2', 'us3'], order: 'fire', path: [{ x: 150, y: 201 }] });
    // Rifles alone would shoot from hedge to hedge all day.
    run(battle, 120);
    battle.order('allied', { type: 'team', teams: ['us1', 'us3'], order: 'assault', path: [{ x: 150, y: 203 }] });
    run(battle, 1380);
    const r = battle.result()!;
    expect(r).not.toBeNull();
    // Either side can lose this one. Whoever does leaves with men who could still walk.
    expect(r.winner).not.toBe('none');
    expect(r.summary.length).toBeGreaterThan(20);
    expect(b.men.filter((m) => m.side !== r.winner && m.health !== 'dead').length).toBeGreaterThan(2);
    expect(r.highlights.length).toBeGreaterThan(1);
    const men = [...r.teams.allied, ...r.teams.axis].flatMap((t) => t.soldiers);
    expect(men.some((m) => m.history.length > 0)).toBe(true);
    expect(men.filter((m) => m.health === 'dead').length).toBe(r.losses.allied.dead + r.losses.axis.dead);
  });

  it('never changes the setup it was given', () => {
    const { battle, b } = small(4);
    const before = JSON.stringify((b.setup as BattleSetup).forces);
    run(battle, 60);
    expect(JSON.stringify((b.setup as BattleSetup).forces)).toBe(before);
  });

  it('withdrawing in order brings most men home', () => {
    let home = 0;
    let all = 0;
    for (let s = 1; s <= 4; s++) {
      const { battle, b } = small(s);
      run(battle, 40);
      battle.order('axis', { type: 'withdraw' });
      const men = b.men.filter((m) => m.side === 'axis' && m.health !== 'dead' && m.health !== 'down');
      all += men.length;
      run(battle, 240);
      home += men.filter((m) => (m.health === 'fit' || m.health === 'wounded') && !m.captured).length;
    }
    expect(home / all).toBeGreaterThan(0.6);
  });

  it('those who are on their way out turn around when the others run too, but not when their commander has called them back', () => {
    const stays = (called: boolean): boolean => {
      const { battle, b } = duel(field({ lines: [bocage('h', 200)] }), 4, [['usRifle', { x: 130, y: 90 }], ['usBar', { x: 150, y: 90 }], ['usRifle', { x: 170, y: 90 }]], [['deGrenadier', { x: 130, y: 202 }], ['deRifle', { x: 150, y: 202 }], ['deRifle', { x: 170, y: 202 }]]);
      run(battle, 20);
      if (called) battle.order('axis', { type: 'withdraw' });
      else b.withdrawing.axis = b.tick;
      run(battle, 12);
      b.withdrawing.allied = b.tick;
      let shouted = false;
      run(battle, 40, () => {
        for (const e of battle.events('axis')) if (e.type === 'shout' && e.text.includes('running too')) shouted = true;
      });
      expect(shouted).toBe(!b.withdrawing.axis);
      return shouted;
    };
    expect(stays(false)).toBe(true);
    expect(stays(true)).toBe(false);
  });

  it('when everybody goes, a crew without a tank goes too, and one whose track is broken leaves it behind', () => {
    const { battle, b, team } = duel(field({}), 2, [['usSherman', { x: 100, y: 60 }], ['usSherman', { x: 200, y: 60 }], ['usRifle', { x: 150, y: 50 }]], [['deRifle', { x: 150, y: 290 }]]);
    const [first, second] = b.vehicles;
    bail(b, first!, 'burning');
    second!.state = 'immobilised';
    // The Germans hold out as long as this takes.
    for (const m of team('de1').men) Object.assign(m, { x: 290, y: 295, slot: null, inSlot: false });
    battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 5 });
    run(battle, 60);
    battle.order('allied', { type: 'withdraw' });
    const told: string[] = [];
    run(battle, 120, () => {
      for (const e of battle.events('allied')) if (e.type === 'shout') told.push(e.text);
    });
    expect(told.filter((x) => /is lost|cannot move/.test(x))).toEqual([]);
    expect(second!.state).toBe('abandoned');
    for (const id of ['us1', 'us2']) expect(team(id).gone || team(id).centre.y < 45, id).toBe(true);
  });

  it('a truce ends it when both agree', () => {
    const { battle } = small(5);
    run(battle, 20);
    expect(battle.order('allied', { type: 'offerTruce' }).ok).toBe(true);
    expect(battle.view('axis').truceOffered).toBe(true);
    battle.order('axis', { type: 'answerTruce', accept: true });
    expect(battle.result()?.how).toBe('truce');
  });

  it('reserves arrive at their zone', () => {
    const { battle, b } = duel(field(), 1, [['usRifle', { x: 150, y: 20 }]], [['deRifle', { x: 20, y: 290 }]]);
    b.map.zones.push({ role: 'attacker', name: 'west road', outline: [{ x: 0, y: 40 }, { x: 20, y: 40 }, { x: 20, y: 60 }, { x: 0, y: 60 }] });
    const team = structuredClone(b.setup.forces.allied.teams[0]!);
    team.id = 'late';
    team.soldiers.forEach((m, i) => (m.id = `late-${i}`));
    b.setup.forces.allied.reserves.push({ teams: [team], afterMinutes: 0.5, zone: 'west road' });
    run(battle, 40);
    const t = b.teams.find((x) => x.id === 'late')!;
    expect(Math.hypot(t.centre.x - 10, t.centre.y - 50)).toBeLessThan(15);
  });
});

it('a side does not hear of an enemy in an empty place at night, only of what it can notice', () => {
  const map = () => field({ lines: [bocage('h', 200)] });
  const taken = (hour: number, guard: { x: number; y: number }): number => {
    // The only place of the made-up ground lies at 150, 260.
    const { battle } = duel(map(), 1, [['usRifle', { x: 150, y: 262 }], ['usRifle', { x: 30, y: 20 }]], [['deRifle', guard], ['deRifle', { x: 280, y: 20 }]], { startHour: hour });
    // Before the first shot he knows where his own men stand, and the others know nothing of it.
    expect(battle.view('allied').places[0]!.holder).toBe('allied');
    expect(battle.view('axis').places[0]!.holder).toBe('axis');
    let told = 0;
    run(battle, 20, () => {
      told += battle.events('axis').filter((e) => e.type === 'placeTaken').length;
    });
    expect(battle.view('allied').places[0]!.holder).toBe('allied');
    return told;
  };
  expect(taken(1, { x: 20, y: 40 })).toBe(0);
  // What everybody could see before it began is no news, but from then on he knows it.
  expect(taken(12, { x: 150, y: 150 })).toBe(0);
});

it('nobody looks at the clock while an attack is still going in', () => {
  const last = (order: boolean): number => {
    const { battle } = duel(field({}), 4, [['usRifle', { x: 100, y: 180 }], ['usRifle', { x: 150, y: 180 }], ['usRifle', { x: 200, y: 180 }]], [['deRifle', { x: 20, y: 10 }], ['deRifle', { x: 285, y: 10 }]], { minutes: 2, weather: 'fog' });
    run(battle, 100);
    // The goal of this field is at (150, 260).
    if (order) battle.order('allied', { type: 'team', teams: ['us1', 'us2', 'us3'], order: 'sneak', path: [{ x: 150, y: 250 }] });
    run(battle, 150);
    return battle.tick;
  };
  const quiet = last(false);
  expect(quiet).toBeLessThan(1230);
  expect(last(true)).toBeGreaterThan(quiet + 200);
});

it('whoever keeps his place against a patrol has not taken it', () => {
  const { battle, team } = duel(field({}), 3, [['usRifle', { x: 150, y: 60 }]], [['deRifle', { x: 150, y: 262 }]]);
  let told = 0;
  const count = (): void => {
    told += battle.events('axis').filter((e) => e.type === 'placeTaken').length;
  };
  run(battle, 15, count);
  // They come in, are seen, and are gone again a few seconds later. Twice.
  const well = { way: [], health: 'fit', mood: 'steady', gone: false, solo: null, errand: null };
  let fought = false;
  for (let k = 0; k < 2; k++) {
    run(battle, 10, () => {
      team('us1').men.forEach((m, i) => Object.assign(m, { x: 146 + i, y: 248, ...well }));
      for (const m of team('de1').men) Object.assign(m, well);
      if (battle.view('axis').places[0]!.holder === 'disputed') fought = true;
      count();
    });
    team('us1').men.forEach((m, i) => Object.assign(m, { x: 20 + i, y: 20, way: [] }));
    run(battle, 10, count);
  }
  expect(fought).toBe(true);
  expect(battle.view('axis').places[0]!.holder).toBe('axis');
  expect(told).toBe(0);
});
