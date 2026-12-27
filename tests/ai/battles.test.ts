import { describe, expect, it } from 'vitest';
import { dist } from '../../src/shared/index.ts';
import { bocageGround } from './grounds.ts';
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
  /** Machine guns of the defender: seconds from their first shot to their last. */
  fired: Map<string, number>;
}
const bocage = bocageGround();
const told = new Map<number, Story>();
function story(seed: number): Story {
  const known = told.get(seed);
  if (known) return known;
  const s = { scoutsAhead: null as boolean | null, lostGround: -1, struck: -1, fired: new Map<string, number>() };
  const first = new Map<string, number>();
  const p = play({ map: bocage, seed, teams: line(bocage, seed) }, { allied: '', axis: '' }, 20, (b, o) => {
    const a = o.allied!.attack;
    if (s.scoutsAhead === null && a?.main.course) {
      const cost = a.main.course.ahead;
      const nearest = (ids: string[]) => Math.min(...b.pieces.filter((q) => ids.includes(q.id) && q.men > 0).map((q) => cost[b.t.index(q.at)]!));
      if (nearest(a.main.teams) < cost[a.main.course.way[Math.min(a.main.course.way.length - 1, 16)]!]!) s.scoutsAhead = nearest(a.scouts.teams) <= nearest(a.main.teams) + 6;
    }
    for (const q of b.pieces) {
      if (q.side !== 'axis' || q.kind !== 'machineGun' || q.fired <= 0) continue;
      if (!first.has(q.id)) first.set(q.id, q.fired);
      s.fired.set(q.id, (q.fired - first.get(q.id)!) / 10);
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
    often(5, 4, (seed) => {
      const lost = story(seed).battle.losses.filter((l) => l.side === 'allied');
      // Three or more men lost in one place, and minutes later three more in the same place.
      return !lost.some((a) => {
        const here = lost.filter((l) => dist(l.at, a.at) < 25);
        return here.filter((l) => l.tick < a.tick + 900 && l.tick >= a.tick).length >= 3 && here.filter((l) => l.tick > a.tick + 2100).length >= 3;
      });
    });
  }, LIMIT);
  it('sends scouts ahead of the main body', () => {
    often(5, 4, (seed) => story(seed).scoutsAhead !== false);
  }, LIMIT);
  it('answers soon after losing ground', () => {
    often(5, 4, (seed) => {
      const s = story(seed);
      return s.lostGround < 0 || (s.struck >= 0 && s.struck - s.lostGround < 90) || s.battle.tick / 10 - s.lostGround < 90;
    });
  }, LIMIT);
  it('moves a machine gun that has been firing from the same place', () => {
    often(6, 4, (seed) => {
      // A gun that has fired two bursts is not known yet. One that has been at it for two minutes is.
      const { battle, fired } = story(seed);
      const known = [...fired].filter(([, seconds]) => seconds > 120).map(([id]) => id);
      return known.length === 0 || teamOrders(battle, 'axis').some((o) => known.some((id) => o.teams.includes(id)) && (o.order === 'move' || o.order === 'fallBack'));
    });
  }, LIMIT);
  it('is beaten only after a fight, and leaves men for tomorrow', () => {
    for (const seed of [1, 2, 3, 4]) {
      const { result, battle } = story(seed);
      if (result?.winner !== 'allied') continue;
      const left = battle.pieces.filter((p) => p.side === 'axis').reduce((a, p) => a + Math.max(0, p.men), 0);
      expect(left).toBeGreaterThan(6);
    }
  }, LIMIT);
  it('lets an order stand: no team gets a new word every few seconds', () => {
    often(5, 4, (seed) => {
      const { battle } = story(seed);
      const per = new Map<string, number[]>();
      for (const side of ['allied', 'axis'] as const) for (const o of teamOrders(battle, side)) for (const t of o.teams) per.set(t, [...(per.get(t) ?? []), o.tick]);
      // Six orders within one minute, counted once per team and minute.
      let pestered = 0;
      for (const ticks of per.values()) for (let k = 5; k < ticks.length; k++) {
        if (ticks[k]! - ticks[k - 5]! >= 600) continue;
        pestered++;
        k += 5;
      }
      return pestered <= 6;
    });
  }, LIMIT);
});
