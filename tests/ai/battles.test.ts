import { describe, expect, it } from 'vitest';
import { dist } from '../../src/shared/index.ts';
import { bocageGround, openGround, ridgeGround } from './grounds.ts';
import type { Played } from './play.ts';
import { line, play } from './play.ts';
import { LIMIT, often, teamOrders } from './situations.ts';

/** Whole battles, computer against computer, read once and asked several questions. */
interface Story extends Played {
  /** Were the scouts in front when the main body had come some way? */
  scoutsAhead: boolean | null;
  /** Seconds from the first enemy behind the main line to the first counter-attack. */
  lostGround: number;
  struck: number;
}
const bocage = bocageGround();
const told = new Map<number, Story>();
function story(seed: number): Story {
  const known = told.get(seed);
  if (known) return known;
  const s = { scoutsAhead: null as boolean | null, lostGround: -1, struck: -1 };
  const p = play({ map: bocage, seed, teams: line(bocage, seed) }, { allied: '', axis: '' }, 25, (b, o) => {
    const a = o.allied!.attack;
    if (s.scoutsAhead === null && a?.main.course) {
      const cost = a.main.course.field.cost;
      const nearest = (ids: string[]) => Math.min(...b.pieces.filter((q) => ids.includes(q.id) && q.men > 0).map((q) => cost[b.t.index(q.at)]!));
      if (nearest(a.main.teams) < cost[a.main.course.way[Math.min(a.main.course.way.length - 1, 16)]!]!) s.scoutsAhead = nearest(a.scouts.teams) <= nearest(a.main.teams) + 6;
    }
    const d = o.axis!.defence;
    const m = o.axis!.mind;
    if (!d || !m) return;
    const cost = m.ground.toGoal.cost;
    const posts = d.posts.filter((q) => q.duty === 'line');
    const depth = posts.reduce((x, q) => x + cost[q.cell]!, 0) / Math.max(1, posts.length);
    if (s.lostGround < 0 && m.beliefs.tracks.some((t) => !t.beaten && t.sure > 0.5 && cost[b.t.index(t.at)]! < depth - 15)) s.lostGround = b.tick / 10;
    if (s.lostGround >= 0 && s.struck < 0 && (d.strike || d.posts.every((q) => q.duty !== 'reserve'))) s.struck = b.tick / 10;
  });
  const out = { ...p, ...s };
  told.set(seed, out);
  return out;
}

describe('whole battles in the hedgerows', () => {
  it('never sends men into the same killing ground twice', () => {
    often(8, 7, (seed) => {
      const lost = story(seed).battle.losses.filter((l) => l.side === 'allied');
      // Three or more men lost in one place, and minutes later three more in the same place.
      return !lost.some((a) => {
        const here = lost.filter((l) => dist(l.at, a.at) < 25);
        return here.filter((l) => l.tick < a.tick + 900 && l.tick >= a.tick).length >= 3 && here.filter((l) => l.tick > a.tick + 2400).length >= 3;
      });
    });
  }, LIMIT);
  it('sends scouts ahead of the main body', () => {
    often(8, 7, (seed) => story(seed).scoutsAhead !== false);
  }, LIMIT);
  it('answers soon after losing ground', () => {
    often(8, 7, (seed) => {
      const s = story(seed);
      return s.lostGround < 0 || (s.struck >= 0 && s.struck - s.lostGround < 90) || s.battle.tick / 10 - s.lostGround < 90;
    });
  }, LIMIT);
  it('moves a machine gun that has been firing from the same place', () => {
    often(8, 6, (seed) => {
      const { battle } = story(seed);
      const fired = battle.pieces.filter((p) => p.side === 'axis' && p.kind === 'machineGun' && p.fired > 0);
      return fired.length === 0 || teamOrders(battle, 'axis').some((o) => fired.some((p) => o.teams.includes(p.id)) && (o.order === 'move' || o.order === 'fallBack'));
    });
  }, LIMIT);
});

describe('defence', () => {
  it('holds its fire until the enemy is close', () => {
    const map = openGround();
    often(8, 7, (seed) => {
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
  it('is beaten only after a fight, and leaves men for tomorrow', () => {
    for (const seed of [1, 2, 3, 4]) {
      const { result, battle } = story(seed);
      if (result?.winner !== 'allied') continue;
      const left = battle.pieces.filter((p) => p.side === 'axis').reduce((a, p) => a + Math.max(0, p.men), 0);
      expect(left).toBeGreaterThan(6);
    }
  }, LIMIT);
});
