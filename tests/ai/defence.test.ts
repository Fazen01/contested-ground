import { describe, expect, it } from 'vitest';
import { dist } from '../../src/shared/index.ts';
import { openGround, ridgeGround } from './grounds.ts';
import { line, play } from './play.ts';
import { LIMIT, often } from './situations.ts';

describe('defence', () => {
  it('holds its fire until the enemy is close', () => {
    const map = openGround();
    often(6, 5, (seed) => {
      let first = Infinity;
      play({ map, seed, teams: line(map, seed) }, { allied: '', axis: '' }, 10, (b) => {
        if (first < Infinity) return;
        for (const p of b.pieces) {
          if (p.side !== 'axis' || p.kind === 'mortar' || b.tick - p.fired > 10 || p.lastHit > 0) continue;
          first = Math.min(first, ...b.pieces.filter((q) => q.side === 'allied' && q.men > 0).map((q) => dist(q.at, p.at)));
        }
      });
      return first === Infinity || first < 175;
    });
  }, LIMIT);
  it('defends a ridge mostly from behind it', () => {
    const map = ridgeGround();
    often(10, 9, (seed) => {
      const own = line(map, seed).filter((x) => x.side === 'axis');
      return own.filter((x) => x.at.y < 262).length <= own.length / 2;
    });
  });
});
