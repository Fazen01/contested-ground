import { describe, expect, it } from 'vitest';
import { duel, lost, mean, run } from './duel.ts';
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
      const { battle, b } = duel(map, s, [['usRifle', { x: 130, y: 98 }], ['usBar', { x: 150, y: 98 }], ['usRifle', flank ? { x: 246, y: 95 } : { x: 170, y: 98 }]], [['deGrenadier', { x: 150, y: 202 }]]);
      if (flank) {
        battle.order('allied', { type: 'team', teams: ['us3'], order: 'move', path: [{ x: 246, y: 195 }] });
        battle.order('allied', { type: 'team', teams: ['us3'], order: 'assault', path: [{ x: 160, y: 204 }], queue: true });
      } else battle.order('allied', { type: 'team', teams: ['us3'], order: 'assault', path: [{ x: 150, y: 203 }] });
      run(battle, 200);
      return lost(b, 'allied');
    };
    const around = mean(seeds(6).map((s) => attack(s, true)));
    const straight = mean(seeds(6).map((s) => attack(s, false)));
    expect(around).toBeLessThan(straight * 0.7);
  }, 20000);

  it('men behind a hedge live longer than men in the open', () => {
    const losses = (y: number) => mean(seeds(6).map((s) => {
      const { battle, b } = duel(twoHedges(), s, [['usRifle', { x: 150, y }]], [['deGrenadier', { x: 150, y: 202 }]]);
      run(battle, 150);
      return lost(b, 'allied');
    }));
    expect(losses(98)).toBeLessThan(losses(125));
  });
});

describe('sensible men', () => {
  it('an ambush waits until the enemy is close', () => {
    for (const s of seeds(5)) {
      const { battle, b, team } = duel(field({ lines: [bocage('h', 200)] }), s, [['usRifle', { x: 150, y: 40 }]], [['deGrenadier', { x: 150, y: 202 }]]);
      battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', openFireAt: 60 });
      battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 190 }] });
      let first = 0;
      run(battle, 200, () => {
        if (!first && team('de1').lastFired > 0) first = Math.min(...b.men.filter((m) => m.side === 'allied').map((m) => Math.hypot(m.x - 150, m.y - 202)));
      });
      expect(first).toBeGreaterThan(20);
      expect(first).toBeLessThan(75);
    }
  });

  it('somebody takes over the machine gun when the gunner falls', () => {
    const { battle, team } = duel(field({ lines: [bocage('h', 200)] }), 3, [['usRifle', { x: 150, y: 40 }]], [['deGrenadier', { x: 150, y: 202 }]]);
    const t = team('de1');
    const gunner = t.men.find((m) => m.weapon.kind === 'lmg')!;
    gunner.health = 'down';
    run(battle, 25);
    expect(t.men.some((m) => m !== gunner && m.weapon.kind === 'lmg')).toBe(true);
  });

  it('refuses to walk in front of a firing machine gun and says why', () => {
    const { battle } = duel(field({ lines: [bocage('h', 200), bocage('g', 60)] }), 2, [['usRifle', { x: 150, y: 58 }]], [['deGrenadier', { x: 150, y: 202 }], ['deHmg', { x: 170, y: 202 }]]);
    run(battle, 25);
    const r = battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 190 }] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/exposed|smoke|fire/i);
  });

  it('uses the windows of a house, on both floors, and nobody stands in the door', () => {
    const { b } = duel(field({ buildings: [house('b', 145, 150)] }), 1, [['usRifle', { x: 150, y: 20 }]], [['deGrenadier', { x: 150, y: 154 }]]);
    const de = b.men.filter((m) => m.side === 'axis');
    expect(de.filter((m) => m.house === 0 && m.inSlot).length).toBeGreaterThanOrEqual(3);
    expect(new Set(de.filter((m) => m.house === 0).map((m) => m.floor)).size).toBe(2);
    expect(de.every((m) => Math.hypot(m.x - 150, m.y - 150) > 0.7)).toBe(true);
  });

  it('keeps more than a metre between men', () => {
    const { battle, b } = duel(twoHedges(), 4, [['usRifle', { x: 150, y: 30 }], ['usBar', { x: 170, y: 30 }]], []);
    battle.order('allied', { type: 'team', teams: ['us1', 'us2'], order: 'move', path: [{ x: 150, y: 97 }] });
    run(battle, 120);
    const men = b.men.filter((m) => m.side === 'allied');
    for (const m of men) for (const o of men) if (m !== o) expect(Math.hypot(m.x - o.x, m.y - o.y)).toBeGreaterThan(1);
  });
});

describe('shells and charges', () => {
  it('a mortar with a spotter gets closer with every shell, without one it does not', () => {
    const error = (seen: boolean) => mean(seeds(6).map((s) => {
      const map = field({ lines: [bocage('h', 200), bocage('g', 100)] });
      const { battle } = duel(map, s, [['usMortar60', { x: 150, y: 20 }], ['usPlatoonHq', seen ? { x: 150, y: 98 } : { x: 20, y: 10 }]], [['deRifle', { x: 280, y: 290 }]]);
      const r = battle.order('allied', { type: 'team', teams: ['us1'], order: 'fire', path: [{ x: 150, y: 196 }] });
      expect(r.ok).toBe(true);
      const hits: number[] = [];
      run(battle, 200);
      for (const e of battle.events()) if (e.type === 'explosion') hits.push(Math.hypot(e.at.x - 150, e.at.y - 196));
      expect(hits.length).toBeGreaterThan(6);
      return mean(hits.slice(-6));
    }));
    expect(error(true)).toBeLessThan(14);
    expect(error(false)).toBeGreaterThan(20);
  });

  it('artillery is refused when the spotter cannot see the target', () => {
    const support = [{ id: 'bty', kind: 'howitzerBattery' as const, missions: 1, delaySeconds: 60 }];
    const { battle, b } = duel(field({ lines: [bocage('h', 200), bocage('g', 100)] }), 1, [['usPlatoonHq', { x: 150, y: 98 }], ['usRifle', { x: 180, y: 98 }], ['usBar', { x: 120, y: 98 }]], [['deRifle', { x: 150, y: 202 }], ['deRifle', { x: 20, y: 290 }], ['deRifle', { x: 280, y: 290 }]], { support });
    expect(battle.order('allied', { type: 'support', asset: 'bty', at: { x: 150, y: 230 }, spotter: 'us1', radius: 30 }).ok).toBe(false);
    expect(battle.order('allied', { type: 'support', asset: 'bty', at: { x: 150, y: 190 }, spotter: 'us1', radius: 30 }).ok).toBe(true);
    run(battle, 180);
    expect(battle.events().filter((e) => e.type === 'explosion').length).toBeGreaterThan(12);
    expect(lost(b, 'axis')).toBeGreaterThan(0);
  });

  it('engineers blow a gap that other men then use', () => {
    const { battle, b } = duel(field({ lines: [bocage('g', 100)] }), 1, [['usEngineer', { x: 150, y: 70 }]], [['deRifle', { x: 20, y: 290 }]]);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'assault', path: [{ x: 150, y: 100 }] });
    run(battle, 90);
    expect(b.world.newGaps.length).toBe(1);
    expect(lost(b, 'allied')).toBe(0);
    const way = b.nav.find({ x: 150, y: 90 }, { x: 150, y: 110 })!;
    expect(way.seconds).toBeLessThan(30);
  });

  it('smoke hides men from the gun', () => {
    const seen = (smoke: boolean) => mean(seeds(4).map((s) => {
      const { battle, b } = duel(field({ lines: [bocage('h', 200)] }), s, [['usRifle', { x: 150, y: 60 }]], [['deGrenadier', { x: 150, y: 202 }]]);
      if (smoke) for (let x = 90; x <= 210; x += 8) b.shells.push({ tick: 1, x, y: 150, up: 0, radius: 0, fragments: 0, size: 'mortar', smoke: 1, by: null, side: 'allied', weapon: '', pen: 0 });
      battle.order('allied', { type: 'team', teams: ['us1'], order: 'fast', path: [{ x: 150, y: 135 }] });
      b.wind = { x: 0.2, y: 0 };
      run(battle, 30);
      return lost(b, 'allied');
    }));
    expect(seen(true)).toBeLessThan(seen(false) * 0.5);
  });
});
