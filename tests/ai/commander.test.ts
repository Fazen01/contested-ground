import { describe, expect, it } from 'vitest';
import { route } from '../../src/ai/paths.ts';
import { Terrain } from '../../src/ai/terrain.ts';
import { dist } from '../../src/shared/index.ts';
import { bocageGround, ground, laneGround, openGround, ridgeGround } from './grounds.ts';
import type { DrillTeam } from './drill.ts';
import { line, play } from './play.ts';

describe('reading the ground', () => {
  it('knows that a hedge bank hides the field behind it, and that a gate does not', () => {
    const t = new Terrain(laneGround());
    expect(t.sees({ x: 260, y: 30 }, { x: 260, y: 100 })).toBeLessThan(0.05);
    expect(t.sees({ x: 200, y: 30 }, { x: 200, y: 100 })).toBeGreaterThan(0.8);
    expect(t.sees({ x: 260, y: 60 }, { x: 260, y: 200 })).toBeGreaterThan(0.8);
  });
  it('knows that the dark and the fog hide what an open field does not, until a flare burns', () => {
    const t = new Terrain(openGround());
    const [a, b] = [{ x: 200, y: 66 }, { x: 200, y: 174 }];
    t.light(12, 'clear');
    expect(t.sees(a, b)).toBeGreaterThan(0.5);
    t.light(7, 'fog');
    expect(t.sees(a, b)).toBe(0);
    t.light(23, 'clear');
    expect(t.sees(a, b)).toBe(0);
    expect(t.sees(a, { x: 200, y: 96 })).toBeGreaterThan(0.5);
    t.light(23, 'clear', [{ at: b, radius: 110 }]);
    expect(t.sees(a, b)).toBeGreaterThan(0.5);
  });
  it('finds the tree trunk over the river, but does not send a company over it', () => {
    // A river from edge to edge. At x = 100 a trunk one metre wide, at x = 300 a ford.
    const map = ground({ id: 'river', fields: [['deepWater', 0, 190, 400, 210], ['grass', 100, 188, 101, 212], ['shallowWater', 292, 188, 308, 212]], places: [['mill', 110, 330]] });
    const t = new Terrain(map);
    const alone = route(t, t.index({ x: 100, y: 150 }), t.index({ x: 100, y: 250 }), (i) => t.walk[i]!)!;
    expect(alone.length * 4).toBeLessThan(130);
    const men = Array.from({ length: 6 }, (_, k): DrillTeam => ({ id: `r${k}`, side: 'allied', kind: 'rifle', at: { x: 90 + k * 12, y: 40 } }));
    const { officers } = play({ map, seed: 2, teams: [...men, { id: 'x', side: 'axis', kind: 'rifle', at: { x: 30, y: 390 } }] }, { allied: 'steady' }, 0.3);
    const way = officers.allied!.attack!.main.course!.way.map((c) => t.centre(c));
    expect(way.filter((p) => Math.abs(p.y - 200) < 10).every((p) => p.x > 280)).toBe(true);
  });
  it('knows that a ridge hides what is behind it', () => {
    const t = new Terrain(ridgeGround());
    expect(t.sees({ x: 200, y: 70 }, { x: 200, y: 330 })).toBeLessThan(0.05);
    expect(t.sees({ x: 200, y: 235 }, { x: 200, y: 90 })).toBeGreaterThan(0.8);
  });
});

describe('the commander', () => {
  it('fights the same battle again from the same start', () => {
    const go = () => play({ map: bocageGround(), seed: 4, teams: line(bocageGround(), 4) }, { allied: '', axis: '' }, 6).battle.checksum();
    expect(go()).toBe(go());
  }, 30000);
  it('places a defence with depth: nobody on top of each other, something held back', () => {
    const map = bocageGround();
    for (let seed = 1; seed <= 5; seed++) {
      const own = line(map, seed).filter((x) => x.side === 'axis');
      expect(own.length).toBe(8);
      own.forEach((a, i) => own.slice(i + 1).forEach((b) => expect(dist(a.at, b.at)).toBeGreaterThan(8)));
      const north = own.map((x) => x.at.y).sort((a, b) => a - b);
      expect(north[north.length - 1]! - north[0]!).toBeGreaterThan(70);
    }
  });
});
