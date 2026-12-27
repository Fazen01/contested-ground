import type { Man, State, Team } from './state.ts';
import { able, daringOf, leaderOf } from './state.ts';

/**
 * A machine gun does not fire for ever. The belt runs out, and after some two hundred rounds the barrel of an MG 42 glows and has to come off. Whoever lies in front of it hears that it stops,
 * and men who know their trade have waited for just that. Two guns that cover each other never leave such a gap.
 */

/** Rounds after which the barrel of an air-cooled gun is changed, and the ticks it takes a crew. The others are water cooled, or fire slower. */
export const BARREL: Record<string, { rounds: number; ticks: number }> = { mg42: { rounds: 200, ticks: 45 }, mg42heavy: { rounds: 250, ticks: 50 } };

/** How long the guns that hold this team down will be silent, in ticks, or 0. */
export function lull(b: State, t: Team): number {
  let left = Infinity;
  let rifles = 0;
  for (const e of b.men) {
    const since = b.tick - e.lastShot;
    if (since > 150 || e.side === t.side || e.team.vehicle || !able(e) || Math.hypot(e.aimX - t.centre.x, e.aimY - t.centre.y) > 35) continue;
    if (e.weapon.kind === 'lmg' || e.weapon.kind === 'mmg') {
      // It takes a second until one notices.
      if (e.act === 'reload' && e.busy >= 25 && since >= 10) left = Math.min(left, e.busy);
      else if (since < 70 || e.act !== 'reload') return 0;
    } else if (since < 60) rifles++;
  }
  if (left === Infinity || rifles > 1) return 0;
  // A tank that has them in its sights does not run out of belts.
  if (b.vehicles.some((v) => v.team.side !== t.side && v.state === 'ok' && b.tick - v.team.lastFired < 100 && v.team.men.some((m) => b.tick - m.lastShot < 100 && Math.hypot(m.aimX - t.centre.x, m.aimY - t.centre.y) < 35))) return 0;
  return left;
}

/** Their leader has heard it too. True when he gets them up. */
export function seize(b: State, t: Team, men: Man[]): boolean {
  t.told['pause'] = b.tick;
  const l = leaderOf(t);
  if (!l || !able(l) || l.pinned > 0.75 || l.mood !== 'steady') return false;
  if (!b.rngMen.chance(0.3 + 0.45 * l.rec.traits.leadership + 0.08 * l.level + 0.15 * daringOf(t))) return false;
  for (const m of men) if (m.mood === 'steady') m.pinned *= 0.5;
  b.shout(t, ['He is changing his barrel! Up, up!', 'The gun has stopped! Go, before he is loaded!', `"Now! He is loading!" ${l.rec.name} is up first`][b.tick % 3]!, 2, 25, 'lull');
  return true;
}
