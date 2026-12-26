import { describe, expect, it } from 'vitest';
import type { DrillTeam } from './drill.ts';
import { bocageGround, laneGround, openGround } from './grounds.ts';
import { play } from './play.ts';
import { LIMIT, gunAt, often, platoon, riflesAt, shielded } from './situations.ts';

const lane = laneGround();
const open = openGround();
const bocage = bocageGround();

describe('attack', () => {
  it('uses the sunken lane or smoke instead of the open field in front of a machine gun', () => {
    often(10, 9, (seed) => {
      const crossed = new Map<string, boolean>();
      play({ map: lane, seed, teams: [...platoon(125, 45), gunAt(230, 302), riflesAt(190, 302, 'x')] }, { allied: '' }, 18, (b) => {
        const gun = b.pieces.find((p) => p.id === 'gun')!;
        for (const p of b.pieces) {
          if (p.side !== 'allied' || p.men === 0 || p.at.y < 160 || crossed.has(p.id)) continue;
          crossed.set(p.id, b.t.sees(gun.at, p.at) < 0.3 || shielded(b, gun.at, p.at) || gun.men === 0 || gun.pinned > 0.6);
        }
      });
      const all = [...crossed.values()];
      return all.length >= 2 && all.filter(Boolean).length >= all.length * 0.7;
    });
  }, LIMIT);

  it('lays smoke or silences the guns before it crosses open ground without cover', () => {
    often(10, 8, (seed) => {
      const crossed = new Map<string, boolean>();
      play({ map: open, seed, teams: [...platoon(200, 175), gunAt(200, 302), gunAt(290, 302, 'gun2')] }, { allied: '' }, 18, (b) => {
        const guns = b.pieces.filter((p) => p.side === 'axis' && p.men > 0 && p.pinned < 0.6);
        for (const p of b.pieces) {
          if (p.side !== 'allied' || p.men === 0 || p.at.y < 215 || crossed.has(p.id)) continue;
          crossed.set(p.id, guns.filter((g) => b.t.sees(g.at, p.at) > 0.3 && !shielded(b, g.at, p.at)).length < 2);
        }
      });
      return [...crossed.values()].filter(Boolean).length >= crossed.size * 0.6;
    });
  }, LIMIT);

  it('gives up before the company is destroyed', () => {
    often(10, 9, (seed) => {
      const few: DrillTeam[] = [riflesAt(180, 175, 'r1', 'allied'), riflesAt(220, 175, 'r2', 'allied')];
      const wall = [120, 160, 200, 240, 280].map((x, i) => gunAt(x, 302, `gun${i}`));
      const { battle, result } = play({ map: open, seed, teams: [...few, ...wall] }, { allied: '' }, 30);
      return battle.pieces.filter((p) => p.side === 'allied').reduce((a, p) => a + p.men, 0) >= 4 && result?.winner !== 'allied';
    });
  }, LIMIT);

  it('cannot tell where hidden enemies are', () => {
    const go = (x: number) => JSON.stringify(play({ map: bocage, seed: 5, teams: [...platoon(250, 45), gunAt(x, 402)] }, { allied: 'steady' }, 3).battle.orders);
    expect(go(100)).toBe(go(380));
  }, LIMIT);
});
