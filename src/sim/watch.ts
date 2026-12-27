import { dist } from '../shared/index.ts';
import type { Man, State, Team } from './state.ts';
import { SIDES, able, enemyOf, fit } from './state.ts';

/**
 * The night watch. Before a night attack most of the defenders sleep beside their weapons, and two men of every team listen. Whoever comes
 * without a sound finds sleeping men. The first shot, an engine close by, or a sentry who sees something wakes the village, house by house.
 */

/** Darker than this and they sleep. */
const NIGHT = 0.3;

export function postWatch(b: State): void {
  // Men sleep in the hours before dawn. In the first dark of the evening everybody is still up.
  const hour = ((b.setup.startHour % 24) + 24) % 24;
  if (b.light >= NIGHT || (hour > 9 && hour < 22)) return;
  const side = enemyOf(b.setup.attacker);
  if (b.setup.forces[side].standTo) return;
  for (const t of b.teams) {
    if (t.side !== side || t.vehicle || t.men.length < 2) continue;
    // Scouts are out in front to listen, and somebody is always up at a headquarters.
    const up = t.tpl.kind === 'scout' ? t.men.length : t.men.length > 3 ? 2 : 1;
    const men = t.men.filter((m) => !m.leads);
    // Another pair in every team, so that it is not always the same role.
    const first = (t.men[0]!.id * 7) % Math.max(1, men.length);
    const awake = new Set<Man>();
    for (let k = 0; k < up && k < men.length; k++) awake.add(men[(first + k) % men.length]!);
    if (up >= t.men.length) continue;
    t.dozes = true;
    for (const m of t.men) m.rests = !awake.has(m);
  }
}

/** Something happened that this team notices after some time. */
export function stir(b: State, t: Team, ticks: number): void {
  if (!t.dozes) return;
  t.wakeAt = Math.min(t.wakeAt || Infinity, b.tick + ticks);
}

/** Somebody made a noise that carries: a shot, a shell, a grenade. */
export function noise(b: State, x: number, y: number, reach: number): void {
  if (!b.sleepers) return;
  for (const t of b.teams) {
    if (!t.dozes) continue;
    const d = Math.hypot(t.centre.x - x, t.centre.y - y);
    if (d < reach) stir(b, t, Math.round(12 + d / 5));
  }
}

/** In the dark, and nobody has noticed them yet: not a shot, no running, until they are seen. */
export function unseen(b: State, t: Team): boolean {
  return b.light < NIGHT && b.tick - Math.max(t.lastFire, t.lastFired) > 300 && !t.men.some((m) => fit(m) && m.known >= 1);
}

/** Up, boots on, to the weapons. That takes a man five to fifteen seconds, and the crew of a mortar half a minute before it can fire. ordered: nobody shot, they were told to get up and are tired for it. */
export function rouse(b: State, t: Team, ordered = false): void {
  if (!t.dozes) return;
  t.dozes = false;
  t.wakeAt = 0;
  if (!ordered) t.woke = b.tick;
  for (const m of t.men) {
    if (!m.rests) continue;
    m.rests = false;
    if (!fit(m)) continue;
    m.busy = Math.max(m.busy, b.rngMen.int(50, 150) * (t.tpl.kind === 'mortar' || t.tpl.kind === 'gun' ? 4 : 1));
    m.up = false;
    if (ordered) m.tired = Math.max(m.tired, 0.3);
    else {
      // Out of his sleep into a fight: for half a minute he hardly knows where he is.
      m.pinned = Math.max(m.pinned, 0.55);
      m.nerve = Math.max(0.1, m.nerve - 0.1);
    }
  }
  if (!ordered) b.shout(t, 'Alarm! Everybody up', 3, 60);
}

/** Just out of their sleep they shoot wide: 1 = wide awake. */
export const drowsy = (b: State, t: Team): number => 1 + 0.9 * Math.max(0, 1 - (b.tick - t.woke) / 350);

/** Once a second for a team that sleeps. True as long as it does. */
export function nightWatch(b: State, t: Team): boolean {
  if (!t.dozes) return false;
  if (b.tick - Math.max(t.lastFire, t.lastFired, t.lastHit) < 15) stir(b, t, 10);
  if (t.wakeAt && b.tick >= t.wakeAt) {
    rouse(b, t);
    // Feet run past the next house, somebody shouts.
    for (const o of b.teams) if (o !== t && o.side === t.side && o.dozes && dist(o.centre, t.centre) < 70) stir(b, o, 40 + Math.round(dist(o.centre, t.centre)));
    return false;
  }
  const up = t.men.filter((m) => able(m) && !m.rests).length;
  // Nobody listens any more.
  if (!up && !t.men.some((m) => able(m))) return false;
  t.status = { text: up === 0 ? 'Asleep, and nobody on watch' : `${up === 1 ? 'One man' : `${up} men`} on watch, the others sleep`, tone: 'calm' };
  return true;
}

/** A few seconds into the night both commanders say what it means. */
export function nightReport(b: State): void {
  if (!b.sleepers) return;
  for (const side of SIDES) {
    const t = b.teams.find((x) => x.side === side && !x.gone && x.tpl.kind === 'platoonHq') ?? b.teams.find((x) => x.side === side && !x.gone);
    if (t) b.shout(t, side === b.setup.attacker ? 'Most of them are asleep. If we creep, or go straight to the assault, nobody fires until they see us' : 'Two men of every team are on watch. The others sleep, until somebody wakes them', 2);
  }
}
