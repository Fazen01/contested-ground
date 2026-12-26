import { describe, expect, it } from 'vitest';
import { Terrain } from '../../src/ai/terrain.ts';
import { dist } from '../../src/shared/index.ts';
import { bocageGround, laneGround, ridgeGround } from './grounds.ts';
import { line, play } from './play.ts';

describe('reading the ground', () => {
  it('knows that a hedge bank hides the field behind it, and that a gate does not', () => {
    const t = new Terrain(laneGround());
    expect(t.sees({ x: 260, y: 30 }, { x: 260, y: 100 })).toBeLessThan(0.05);
    expect(t.sees({ x: 200, y: 30 }, { x: 200, y: 100 })).toBeGreaterThan(0.8);
    expect(t.sees({ x: 260, y: 60 }, { x: 260, y: 200 })).toBeGreaterThan(0.8);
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
