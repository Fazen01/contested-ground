import type { Vec2 } from '../shared/index.ts';
import { dist, headingTo } from '../shared/index.ts';
import { whereabouts } from './deeds.ts';
import type { State, Team } from './state.ts';
import { able, drives, fit } from './state.ts';
import { turnBetween } from './see.ts';

/**
 * A tank that stands and shoots at somebody else has a side, and somewhere there is a hedge from which one sees it. The men with the rocket launcher look for that all the time. When they have found a covered way they say so, and the captain decides if it is worth three men.
 */
const TURN = 0.95;

/** Once a second for a team with a rocket launcher, and every fifteen seconds it really looks. */
export function offerHunt(b: State, t: Team): void {
  if (t.phase !== 'rest' || (t.order && t.order.kind !== 'hold' && t.order.kind !== 'ambush') || t.broken || t.ducked || t.dozes || b.withdrawing[t.side]) return;
  if (b.tick < 600 || b.tick % 150 >= 10 || b.tick - t.lastFire < 200 || b.tick - (t.told['hunt'] ?? -9999) < 3000) return;
  const man = t.men.find((m) => able(m) && m.weapon.kind === 'rocket');
  if (!man || (t.ammo[man.weapon.id] ?? 0) + man.mag <= 0) return;
  const reach = Math.min(80, man.weapon.range.effective);
  let best: { p: Vec2; v: number; far: number; behind: boolean; tank: Vec2 } | null = null;
  for (const k of b.known[t.side]) {
    const v = drives(k.team);
    // It stands there, and somebody sees it right now.
    if (!v || k.guess !== 'tank' || k.unc > 10 || b.tick - k.lastSeen > 60 || Math.abs(v.speed) > 0.3) continue;
    const d = dist(t.centre, v);
    if (d < 40 || d > 200) continue;
    const others = b.known[t.side].filter((o) => o !== k && o.lastSign >= 0 && o.unc < 25 && b.tick - o.lastSign < 3000);
    const top = v.z + v.def.size.height * 0.7;
    const spots = b.slots.near(v, reach).filter((s) => {
      const far = dist(s, v);
      return far > 25 && s.h > 0.5 && s.h <= 1.5 && s.owner === '' && Math.abs(turnBetween(v.heading, headingTo(v, s))) > TURN && !others.some((o) => dist(o, s) < 40)
        && b.world.clear(s.x, s.y, b.slots.floorHeight(s) + b.slots.eye(s), v.x, v.y, top, s.house, -1) > 0.3;
    }).map((s) => ({ s, v: dist(s, t.centre) + Math.abs(dist(s, v) - 45) * 1.5 - Math.abs(turnBetween(v.heading, headingTo(v, s))) * 20 })).sort((p, q) => p.v - q.v);
    // Neighbouring places are as good as the same one.
    const few: typeof spots = [];
    for (const s of spots) if (few.length < 3 && !few.some((o) => dist(o.s, s.s) < 15)) few.push(s);
    for (const { s } of few) {
      const way = b.nav.find(t.men[0]!, s, { limit: 60000, haste: 0.6, danger: { grid: b.danger[t.side], cols: b.dangerCols, weight: 12 }, open: 1 });
      if (!way) continue;
      const { length, seen } = along(b, way.points, [{ x: v.x, y: v.y, z: v.z + v.def.size.height }, ...others.map((o) => ({ x: o.x, y: o.y, z: b.world.ground(o.x, o.y) + 1.3 }))]);
      if (length > 200 || seen > 14 || length < 15) continue;
      const w = length + seen * 6;
      if (!best || w < best.v) best = { p: { x: s.x, y: s.y }, v: w, far: length, behind: Math.abs(turnBetween(v.heading, headingTo(v, s))) > 2.2, tank: { x: v.x, y: v.y } };
    }
  }
  if (!best) return;
  const minutes = Math.max(1, Math.round(best.far / 38));
  b.shout(t, `We could get at the tank ${whereabouts(b, best.tank)} ${best.behind ? 'from behind' : 'from the side'}. ${minutes === 1 ? 'A minute' : `${minutes} minutes`}, and hardly anybody sees us on the way`, 2, 300, 'hunt',
    { type: 'team', teams: [t.id], order: 'sneak', path: [best.p], facing: headingTo(best.p, best.tank) });
}

/** How long the way is, and how many metres of it lie in view of these. */
function along(b: State, points: Vec2[], eyes: { x: number; y: number; z: number }[]): { length: number; seen: number } {
  let length = 0;
  let seen = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const p = points[i]!;
    const q = points[i + 1]!;
    const l = dist(p, q);
    const n = Math.max(1, Math.round(l / 7));
    length += l;
    for (let j = 1; j <= n; j++) {
      const x = p.x + ((q.x - p.x) * j) / n;
      const y = p.y + ((q.y - p.y) * j) / n;
      const z = b.world.ground(x, y) + 0.8;
      if (eyes.some((e) => Math.hypot(e.x - x, e.y - y) < Math.min(260, b.sightRange) && b.world.clear(e.x, e.y, e.z, x, y, z, b.world.houseAt(e.x, e.y), b.world.houseAt(x, y)) > 0.25)) seen += l / n;
    }
  }
  return { length, seen };
}

/** Is there still somebody who could use the launcher? */
export const hunts = (t: Team): boolean => t.men.some((m) => fit(m) && m.weapon.kind === 'rocket');
