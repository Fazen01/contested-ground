import { describe, expect, it } from 'vitest';
import { duel, lost, mean, run } from './duel.ts';
import { bocage, field, line } from './ground.ts';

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
