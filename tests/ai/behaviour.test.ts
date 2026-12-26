import { describe, expect, it } from 'vitest';
import { offLine } from '../../src/ai/mind.ts';
import type { Side, Vec2 } from '../../src/shared/index.ts';
import { dist } from '../../src/shared/index.ts';
import type { Drill, DrillTeam } from './drill.ts';
import { bocageGround, laneGround, openGround, ridgeGround } from './grounds.ts';
import { line, play } from './play.ts';

/**
 * Small situations with a clear right answer (REALISM.md, section 4). Each is fought several times with different
 * commanders and different luck; the right answer must come almost every time.
 */
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const often = (good: (seed: number) => boolean, needed: number): void => {
  const bad = SEEDS.filter((s) => !good(s));
  expect(bad.length, `wrong in battles ${bad.join(', ')}`).toBeLessThanOrEqual(SEEDS.length - needed);
};
const platoon = (x: number, y: number): DrillTeam[] => [
  { id: 'hq', side: 'allied', kind: 'platoonHq', at: { x, y } },
  ...[-60, -35, 35, 60].map((d, i): DrillTeam => ({ id: `r${i + 1}`, side: 'allied', kind: 'rifle', at: { x: x + d, y } })),
  { id: 'mg', side: 'allied', kind: 'machineGun', at: { x: x + 15, y } },
];
const gunAt = (x: number, y: number, id = 'gun'): DrillTeam => ({ id, side: 'axis', kind: 'machineGun', at: { x, y }, facing: Math.PI, order: 'hold' });
const shielded = (b: Drill, from: Vec2, to: Vec2): boolean => b.smoke.some((c) => offLine(c.at, from, to) < c.radius);
const orders = (b: Drill, side: Side) => b.orders.flatMap((o) => (o.side === side && o.order.type === 'team' ? [{ tick: o.tick, ...o.order }] : []));

describe('attack', () => {
  it('uses the sunken lane or smoke instead of the open field in front of a machine gun', () => {
    often((seed) => {
      const crossed = new Map<string, boolean>();
      play({ map: laneGround(), seed, teams: [...platoon(200, 45), gunAt(230, 302), { id: 'x', side: 'axis', kind: 'rifle', at: { x: 190, y: 302 }, order: 'hold' }] }, { allied: '' }, 18, (b) => {
        const gun = b.pieces.find((p) => p.id === 'gun')!;
        for (const p of b.pieces) {
          if (p.side !== 'allied' || p.men === 0 || p.at.y < 160 || crossed.has(p.id)) continue;
          crossed.set(p.id, b.t.sees(gun.at, p.at) < 0.3 || shielded(b, gun.at, p.at) || gun.men === 0 || gun.pinned > 0.6);
        }
      });
      const all = [...crossed.values()];
      return all.length >= 2 && all.filter(Boolean).length >= all.length * 0.7;
    }, 9);
  });

  it('lays smoke or silences the gun before it crosses open ground without cover', () => {
    often((seed) => {
      const crossed = new Map<string, boolean>();
      play({ map: openGround(), seed, teams: [...platoon(200, 175), gunAt(200, 302), gunAt(290, 302, 'gun2')] }, { allied: '' }, 18, (b) => {
        const guns = b.pieces.filter((p) => p.side === 'axis' && p.men > 0 && p.pinned < 0.6);
        for (const p of b.pieces) {
          if (p.side !== 'allied' || p.men === 0 || p.at.y < 215 || crossed.has(p.id)) continue;
          const open = guns.filter((g) => b.t.sees(g.at, p.at) > 0.3 && !shielded(b, g.at, p.at));
          crossed.set(p.id, open.length < 2);
        }
      });
      return [...crossed.values()].filter(Boolean).length >= crossed.size * 0.6;
    }, 8);
  });

  it('never sends men into the same killing ground twice', () => {
    often((seed) => {
      const { battle } = play({ map: bocageGround(), seed, teams: line(bocageGround(), seed) }, { allied: '', axis: '' }, 25);
      const lost = battle.losses.filter((l) => l.side === 'allied');
      // Three or more men lost in one place, and minutes later three more in the same place.
      return !lost.some((a) => {
        const here = lost.filter((l) => dist(l.at, a.at) < 25);
        const first = here.filter((l) => l.tick < a.tick + 900 && l.tick >= a.tick);
        const later = here.filter((l) => l.tick > a.tick + 2400);
        return first.length >= 3 && later.length >= 3;
      });
    }, 9);
  });

  it('sends scouts ahead of the main body', () => {
    often((seed) => {
      let ahead: boolean | null = null;
      play({ map: bocageGround(), seed, teams: line(bocageGround(), seed) }, { allied: '', axis: '' }, 6, (b, o) => {
        const a = o.allied!.attack;
        if (ahead !== null || !a?.main.course) return;
        const cost = a.main.course.field.cost;
        const at = (ids: string[]) => Math.min(...b.pieces.filter((p) => ids.includes(p.id) && p.men > 0).map((p) => cost[b.t.index(p.at)]!));
        if (at(a.main.teams) < cost[a.main.course.way[Math.min(a.main.course.way.length - 1, 14)]!]!) ahead = at(a.scouts.teams) <= at(a.main.teams) + 6;
      });
      return ahead !== false;
    }, 8);
  });

  it('gives up before the company is destroyed', () => {
    often((seed) => {
      const few: DrillTeam[] = [{ id: 'r1', side: 'allied', kind: 'rifle', at: { x: 180, y: 175 } }, { id: 'r2', side: 'allied', kind: 'rifle', at: { x: 220, y: 175 } }];
      const wall = [120, 160, 200, 240, 280].map((x, i) => gunAt(x, 302, `gun${i}`));
      const { battle, result } = play({ map: openGround(), seed, teams: [...few, ...wall] }, { allied: '' }, 30);
      return (battle.pieces.filter((p) => p.side === 'allied').reduce((a, p) => a + p.men, 0) >= 4) && result?.winner !== 'allied';
    }, 9);
  });
});

describe('defence', () => {
  it('holds its fire until the enemy is close', () => {
    often((seed) => {
      let first = Infinity;
      play({ map: openGround(), seed, teams: line(openGround(), seed) }, { allied: '', axis: '' }, 14, (b) => {
        if (first < Infinity) return;
        for (const p of b.pieces) {
          if (p.side !== 'axis' || p.kind === 'mortar' || b.tick - p.fired > 10 || p.lastHit > 0) continue;
          first = Math.min(first, ...b.pieces.filter((q) => q.side === 'allied' && q.men > 0).map((q) => dist(q.at, p.at)));
        }
      });
      return first === Infinity || first < 175;
    }, 9);
  });

  it('defends a ridge mostly from behind it', () => {
    often((seed) => {
      const map = ridgeGround();
      const own = line(map, seed).filter((x) => x.side === 'axis');
      const seen = own.filter((x) => x.at.y < 262);
      return seen.length <= own.length / 2;
    }, 9);
  });

  it('hits back soon after losing ground', () => {
    often((seed) => {
      const map = bocageGround();
      const teams = line(map, seed);
      let broken = -1;
      let answer = -1;
      play({ map, seed, teams }, { allied: '', axis: '' }, 25, (b, o) => {
        const d = o.axis!.defence;
        if (!d || !o.axis!.mind) return;
        const cost = o.axis!.mind.ground.toGoal.cost;
        const posts = d.posts.filter((p) => p.duty === 'line');
        const depth = posts.reduce((a, p) => a + cost[p.cell]!, 0) / Math.max(1, posts.length);
        if (broken < 0 && o.axis!.mind.beliefs.tracks.some((t) => !t.beaten && t.sure > 0.5 && cost[b.t.index(t.at)]! < depth - 15)) broken = b.tick;
        if (broken >= 0 && answer < 0 && d.strike) answer = b.tick;
      });
      return broken < 0 || (answer >= 0 && answer - broken < 900);
    }, 7);
  });

  it('moves a machine gun that has been firing from the same place', () => {
    often((seed) => {
      const { battle } = play({ map: bocageGround(), seed, teams: line(bocageGround(), seed) }, { allied: '', axis: '' }, 25);
      const fired = battle.pieces.filter((p) => p.side === 'axis' && p.kind === 'machineGun' && p.fired > 0);
      return fired.length === 0 || orders(battle, 'axis').some((o) => fired.some((p) => o.teams.includes(p.id)) && (o.order === 'move' || o.order === 'fallBack'));
    }, 8);
  });
});

describe('fair play', () => {
  it('cannot tell where hidden enemies are', () => {
    const go = (x: number) => {
      const p = play({ map: bocageGround(), seed: 5, teams: [...platoon(250, 45), gunAt(x, 402)] }, { allied: 'steady' }, 3);
      return JSON.stringify(p.battle.orders);
    };
    expect(go(100)).toBe(go(380));
  });
});
