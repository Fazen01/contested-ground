import { describe, expect, it } from 'vitest';
import { done, duel, lost, mean, run, until } from './duel.ts';
import { bocage, field, house, line } from './ground.ts';

/** Behaviour that a player expects, measured over many small fights. */
const seeds = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);
const twoHedges = () => field({ lines: [bocage('h', 200), bocage('g', 100)] });

describe('fire and movement', () => {
  it('one machine gun stops men who walk over open ground, but does not wipe them out at once', () => {
    const r = seeds(8).map((s) => {
      const { battle, b, team } = duel(field({ lines: [bocage('h', 200)] }), s, [['usRifle', { x: 150, y: 60 }]], [['deGrenadier', { x: 150, y: 202 }]]);
      battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 190 }] });
      run(battle, 60);
      const first = lost(b, 'allied');
      run(battle, 120);
      return { first, there: team('us1').centre.y > 170 && team('us1').men.some((m) => m.health === 'fit') };
    });
    expect(mean(r.map((x) => x.first))).toBeLessThan(3);
    expect(r.filter((x) => x.there).length).toBeLessThanOrEqual(1);
  });

  it('three teams pin one squad much more than one team does', () => {
    const pinned = (count: number) => mean(seeds(6).map((s) => {
      const us = ([['usRifle', { x: 130, y: 98 }], ['usBar', { x: 150, y: 98 }], ['usRifle', { x: 170, y: 98 }]] as const).slice(0, count).map((x) => [...x] as [string, { x: number; y: number }]);
      const { battle, b } = duel(twoHedges(), s, us, [['deGrenadier', { x: 150, y: 202 }]]);
      const p: number[] = [];
      run(battle, 90, (t) => {
        if (t > 200 && t % 20 === 0) p.push(mean(b.men.filter((m) => m.side === 'axis' && m.health === 'fit').map((m) => m.pinned)));
      });
      return mean(p);
    }));
    expect(pinned(3)).toBeGreaterThan(pinned(1) * 1.8);
  });

  it('going around through a covered lane beats going straight across', () => {
    const attack = (s: number, flank: boolean) => {
      const map = field({ lines: [bocage('h', 200), bocage('g', 100), line('v', 'bocage', [{ x: 240, y: 100 }, { x: 240, y: 200 }], 3, 3)] });
      const { battle, b, team } = duel(map, s, [['usRifle', { x: 130, y: 98 }], ['usBar', { x: 150, y: 98 }], ['usRifle', flank ? { x: 246, y: 95 } : { x: 170, y: 98 }]], [['deGrenadier', { x: 150, y: 202 }]]);
      if (flank) {
        battle.order('allied', { type: 'team', teams: ['us3'], order: 'move', path: [{ x: 246, y: 195 }] });
        battle.order('allied', { type: 'team', teams: ['us3'], order: 'assault', path: [{ x: 160, y: 204 }], queue: true });
      } else battle.order('allied', { type: 'team', teams: ['us3'], order: 'assault', path: [{ x: 150, y: 203 }] });
      until(battle, 200, () => done(team('us3')));
      return lost(b, 'allied');
    };
    const around = mean(seeds(6).map((s) => attack(s, true)));
    const straight = mean(seeds(6).map((s) => attack(s, false)));
    expect(around).toBeLessThan(straight * 0.7);
  }, 20000);

  it('covering teams shoot past friends who stand in the line of fire', () => {
    const { battle, team } = duel(twoHedges(), 3, [['usBar', { x: 150, y: 98 }], ['usRifle', { x: 150, y: 125 }]], [['deRifle', { x: 20, y: 280 }]]);
    const friends = team('us2').men;
    // They stand up in a row across the line of fire.
    const hold = () => friends.forEach((m, i) => Object.assign(m, { x: 147.6 + i * 0.8, y: 125, pose: 'stand', way: [], inSlot: false }));
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'fire', path: [{ x: 150, y: 201 }] });
    run(battle, 60, hold);
    expect(team('us1').men.reduce((n, m) => n + m.shots, 0)).toBeGreaterThan(20);
    expect(friends.every((m) => m.health === 'fit')).toBe(true);
    expect(battle.tick - team('us1').shifted).toBeLessThan(100);
  });

  it('a lined up order shows in the view, and one that leads nowhere is refused at once', () => {
    const { battle } = duel(field({ surface: (_, y) => (y > 200 && y < 215 ? 'deepWater' : 'grass') }), 1, [['usRifle', { x: 150, y: 98 }]], [['deRifle', { x: 20, y: 280 }]]);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 120 }] });
    expect(battle.order('allied', { type: 'team', teams: ['us1'], order: 'hold', path: [{ x: 160, y: 130 }], facing: 1, queue: true }).ok).toBe(true);
    const later = battle.view('allied').own.find((t) => t.id === 'us1')!.later;
    expect(later).toEqual([{ order: 'hold', path: [{ x: 160, y: 130 }], facing: 1 }]);
    expect(battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 160, y: 250 }], queue: true }).ok).toBe(false);
  });

  it('an assault after covering fire and mortar shells costs far less than one without', () => {
    const attack = (s: number, prepared: boolean) => {
      const map = field({ lines: [bocage('h', 200), bocage('g', 100, 0, 300, [{ from: 148, to: 152, kind: 'gate' }])] });
      const { battle, b, team } = duel(map, s, [['usRifle', { x: 130, y: 98 }], ['usBar', { x: 170, y: 98 }], ['usRifle', { x: 150, y: 92 }], ['usMortar60', { x: 150, y: 20 }]], [['deGrenadier', { x: 150, y: 202 }]]);
      if (prepared) {
        battle.order('allied', { type: 'team', teams: ['us1', 'us2'], order: 'fire', path: [{ x: 150, y: 201 }] });
        battle.order('allied', { type: 'team', teams: ['us4'], order: 'fire', path: [{ x: 150, y: 203 }] });
        run(battle, 110);
      }
      battle.order('allied', { type: 'team', teams: ['us3'], order: 'assault', path: [{ x: 150, y: 203 }] });
      const before = lost(b, 'allied');
      until(battle, 200, () => done(team('us3')));
      return { lost: lost(b, 'allied') - before, there: team('us3').men.some((m) => m.health === 'fit' && m.y > 185) };
    };
    // Over 40 seeds: 1.2 men lost and 33 times there, against 4.6 men and 19 times.
    const ready = seeds(9).map((s) => attack(s, true));
    const rash = seeds(9).map((s) => attack(s, false));
    expect(mean(ready.map((r) => r.lost))).toBeLessThan(mean(rash.map((r) => r.lost)) * 0.6);
    expect(ready.filter((r) => r.there).length).toBeGreaterThanOrEqual(rash.filter((r) => r.there).length);
  });

  it('a man who has gone stiff gives up when they stand over him', () => {
    const { battle, team } = duel(field(), 2, [['usRifle', { x: 150, y: 150 }]], [['deRifle', { x: 150, y: 153 }], ['deRifle', { x: 40, y: 290 }]]);
    const alone = team('de1').men[0]!;
    team('de1').men.forEach((m, i) => { if (i) m.gone = true; });
    Object.assign(alone, { mood: 'frozen', moodSince: 0, nerve: 0.1, pinned: 0.5, x: 150, y: 153, up: false });
    team('us1').men.forEach((m, i) => Object.assign(m, { x: 147 + i, y: 149.5, way: [], mag: 0 }));
    run(battle, 8);
    expect(alone.mood === 'surrendered' || alone.health !== 'fit').toBe(true);
  });

  it('men behind a hedge live longer than men in the open', () => {
    const losses = (y: number) => mean(seeds(6).map((s) => {
      const { battle, b } = duel(twoHedges(), s, [['usRifle', { x: 150, y }]], [['deGrenadier', { x: 150, y: 202 }]]);
      run(battle, 150);
      return lost(b, 'allied');
    }));
    expect(losses(98)).toBeLessThan(losses(125));
  });
});

it('rifles from hedge to hedge keep heads down, but they do not win the fight alone', () => {
  const hits: number[] = [];
  const pinned: number[] = [];
  for (const s of [1, 2, 3, 4]) {
    const { battle, b } = duel(field({ lines: [bocage('h', 200), bocage('g', 120)] }), s, [['usRifle', { x: 130, y: 118 }], ['usBar', { x: 165, y: 118 }]], [['deRifle', { x: 150, y: 202 }]], { digIn: 0.9 });
    battle.order('allied', { type: 'team', teams: ['us1', 'us2'], order: 'fire', path: [{ x: 150, y: 201 }] });
    run(battle, 180, (t) => {
      if (t % 20 === 0) pinned.push(mean(b.men.filter((m) => m.side === 'axis' && m.health === 'fit').map((m) => m.pinned)));
    });
    hits.push(b.men.filter((m) => m.side === 'axis' && m.health !== 'fit').length);
  }
  expect(mean(hits)).toBeLessThan(2);
  expect(mean(pinned)).toBeGreaterThan(0.2);
});

it('smoke in the middle of the field comes with a warning when own men fire through there', () => {
  const { battle } = duel(twoHedges(), 1, [['usRifle', { x: 150, y: 92 }], ['usBar', { x: 160, y: 98 }]], [['deGrenadier', { x: 150, y: 202 }]]);
  battle.order('allied', { type: 'team', teams: ['us2'], order: 'fire', path: [{ x: 150, y: 201 }] });
  run(battle, 20);
  const r = battle.order('allied', { type: 'team', teams: ['us1'], order: 'smoke', path: [{ x: 156, y: 130 }] });
  expect(r.ok && r.warnings.some((x) => /our own men who fire/.test(x))).toBe(true);
  const side = battle.order('allied', { type: 'team', teams: ['us1'], order: 'smoke', path: [{ x: 120, y: 120 }] });
  expect(side.ok && side.warnings.length === 0).toBe(true);
});

it('two stone houses are no worse to defend than a hedge, and the attack on them needs covering fire', () => {
  const attack = (cover: boolean) => seeds(8).map((s) => {
    const map = field({ lines: [bocage('g', 100)], buildings: [house('b', 137, 198), house('c', 153, 198)] });
    const { battle, b, team } = duel(map, s, [['usRifle', { x: 150, y: 98 }], ['usRifle', { x: 130, y: 98 }], ['usBar', { x: 165, y: 98 }]], [['deGrenadier', { x: 150, y: 202 }]]);
    if (cover) battle.order('allied', { type: 'team', teams: ['us2', 'us3'], order: 'fire', path: [{ x: 150, y: 200 }] });
    run(battle, cover ? 80 : 2);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'assault', path: [{ x: 150, y: 202 }] });
    run(battle, 260);
    const left = team('de1').men.filter((m) => (m.health === 'fit' || m.health === 'wounded') && m.mood !== 'surrendered' && !m.gone && m.y > 180).length;
    return { taken: left === 0, lost: lost(b, 'allied') };
  });
  const bare = attack(false);
  const covered = attack(true);
  expect(bare.filter((x) => x.taken).length).toBeLessThanOrEqual(3);
  expect(covered.filter((x) => x.taken).length).toBeGreaterThan(bare.filter((x) => x.taken).length);
  expect(mean(covered.map((x) => x.lost))).toBeLessThan(mean(bare.map((x) => x.lost)));
});

it('without an order nobody shoots through two hedges at a noise, with an order they do', () => {
  const rounds = (middle: boolean, order: boolean) => mean(seeds(4).map((s) => {
    const lines = [bocage('h', 200), bocage('g', 100), ...(middle ? [bocage('m', 150)] : [])];
    const { battle, b, team } = duel(field({ lines }), s, [['usRifle', { x: 150, y: 98 }]], [['deRifle', { x: 150, y: 202 }]]);
    battle.order('axis', { type: 'team', teams: ['de1'], order: 'fire', path: [{ x: 150, y: 99 }] });
    run(battle, 25);
    battle.order('axis', { type: 'team', teams: ['de1'], order: 'cancel', path: [] });
    if (order) battle.order('allied', { type: 'team', teams: ['us1'], order: 'fire', path: [{ x: 150, y: 201 }] });
    const before = b.men.filter((m) => m.side === 'allied').reduce((n, m) => n + m.shots, 0);
    run(battle, 40);
    return team('us1').men.reduce((n, m) => n + m.shots, 0) - before;
  }));
  const free = rounds(false, false);
  expect(rounds(true, false)).toBeLessThan(free * 0.4);
  expect(rounds(true, true)).toBeGreaterThan(20);
});
