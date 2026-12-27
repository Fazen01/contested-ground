import type { Side } from '../shared/index.ts';
import { dist, headingTo } from '../shared/index.ts';
import type { Known, State, Team } from './state.ts';
import { SIDES, able } from './state.ts';
import { compass } from './words.ts';

/** What a sergeant sees coming: men who were in front of him a minute ago and are now at his side. On the map a mark only slides a little. */

interface Trail { tick: number; x: number; y: number }
interface Watch {
  trails: Map<Known, Trail[]>;
  last: Record<Side, number>;
}
const kept = new WeakMap<State, Watch>();

const turn = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Every two seconds. */
export function watchFlanks(b: State): void {
  let w = kept.get(b);
  if (!w) kept.set(b, (w = { trails: new Map(), last: { allied: -9999, axis: -9999 } }));
  for (const side of SIDES) {
    for (const k of b.known[side]) {
      if (k.lastSign < 0 || b.tick - k.lastSign > 50 || k.unc > 22 || k.level === 'sound') continue;
      const trail = w.trails.get(k) ?? [];
      if (!trail.length) w.trails.set(k, trail);
      trail.push({ tick: b.tick, x: k.x, y: k.y });
      while (trail.length && b.tick - trail[0]!.tick > 750) trail.shift();
      if (b.tick - w.last[side] < 900) continue;
      const old = trail[0]!;
      if (b.tick - old.tick < 150 || Math.hypot(k.x - old.x, k.y - old.y) < 30) continue;
      const t = goesAround(b, side, k, old);
      if (!t) continue;
      w.last[side] = b.tick;
      trail.length = 0;
      const right = turn(headingTo(t.centre, old), headingTo(t.centre, k)) > 0;
      const tank = k.guess === 'tank';
      b.shout(t, `${tank ? 'The tank is' : 'They are'} going around us on the ${right ? 'right' : 'left'}! ${tank ? 'It is' : 'They are'} to the ${compass(headingTo(t.centre, k))} already`, 2, 60, 'around');
    }
  }
}

/** The team that sees them pass from its front to its side, if there is one. */
function goesAround(b: State, side: Side, k: Known, old: Trail): Team | null {
  let best: Team | null = null;
  let bestD = 170;
  for (const t of b.teams) {
    if (t.side !== side || t.gone || t.vehicle || t.broken || t.dozes || (t.phase !== 'rest' && t.phase !== 'settling') || t.men.filter(able).length < 2) continue;
    const d = dist(t.centre, k);
    if (d > bestD || d < 20 || d > dist(t.centre, old) + 15) continue;
    const front = Math.abs(turn(t.facing, headingTo(t.centre, old)));
    const now = Math.abs(turn(t.facing, headingTo(t.centre, k)));
    if (front > 0.9 || now < 1.1 || now - front < 0.6) continue;
    // Not when others of ours lie there anyway and look at them.
    if (b.teams.some((o) => o !== t && o.side === side && !o.gone && o.men.some(able) && dist(o.centre, k) < d * 0.7)) continue;
    bestD = d;
    best = t;
  }
  return best;
}
