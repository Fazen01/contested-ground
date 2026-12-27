import type { Vec2 } from '../shared/index.ts';
import { clamp, dist, headingTo } from '../shared/index.ts';
import { kits } from './data/kit.ts';
import { claim, dangerAt, leaveSlot, send } from './men.ts';
import { turnBetween, visibleNow } from './see.ts';
import type { Slot } from './slots.ts';
import type { Man, State, Team } from './state.ts';
import { able, fit } from './state.ts';
import { settle } from './teams.ts';

/**
 * A tank stands 150 metres away and puts one shell after the other through the windows. Whoever has nothing against it does not stay at that window. He goes where it cannot see him, best of all
 * out of the house, because every shell that comes in goes through all the rooms, and is back when it has gone or looks at something else. The place is still theirs. But while they are away from the windows nobody there shoots at the riflemen who come up beside the tank,
 * and that is what the tank is for.
 */

/** Where the gun looks from. */
function muzzle(g: Man): { x: number; y: number; z: number } {
  const v = g.team.vehicle;
  return v ? { x: v.x, y: v.y, z: v.z + 2.1 } : { x: g.x, y: g.y, z: g.z + 1 };
}

/** Does it see a man there? Behind a bank he only has to keep his head down, but a window sill stops no shell. */
function exposed(b: State, at: { x: number; y: number; z: number }, x: number, y: number, z: number, house: number, slot: boolean): boolean {
  return b.world.clear(at.x, at.y, at.z, x, y, z + (house >= 0 ? 1.1 : slot ? 0.35 : 0.7), -1, house) > 0.04;
}

/** A man on his feet out there, and a step to the left or right of it. */
function inView(b: State, at: { x: number; y: number; z: number }, x: number, y: number): boolean {
  const d = Math.hypot(x - at.x, y - at.y) || 1;
  const z = b.world.ground(x, y) + 1.6;
  return [0, -1.3, 1.3].some((k) => b.world.clear(at.x, at.y, at.z, x + ((y - at.y) / d) * k, y - ((x - at.x) / d) * k, z) > 0.04);
}

const works = (g: Man): boolean => {
  const v = g.team.vehicle;
  return !g.team.gone && (v ? (v.state === 'ok' || v.state === 'immobilised') && fit(g) : fit(g));
};

/** Somebody here can do something about a tank at this distance. */
function armed(b: State, t: Team, far: number): boolean {
  const close = (t.ammo[kits[t.tpl.nation].closeTank ?? ''] ?? 0) > 0;
  return (close && far < 45) || t.men.some((m) => able(m) && (m.weapon.kind === 'atGun' || (m.weapon.kind === 'rocket' && far < 130)));
}

/** They leave the place the gun shoots at. True if somebody went. */
export function duck(b: State, t: Team): boolean {
  const g = t.gunned;
  if (!g || t.ducked || t.vehicle || t.phase !== 'rest' || t.order?.kind === 'fire' || b.tick - g.tick > 60 || b.tick - (t.told['duck'] ?? -9999) < 500) return false;
  // The first shell may have been meant for somebody else, unless it came in through the window or has hit one of them.
  if (g.n < 2 && !g.inside && b.tick - t.lastHit > 60) return false;
  if (!works(g.by) || t.tpl.kind === 'gun' || t.tpl.kind === 'mortar') return false;
  const at = muzzle(g.by);
  if (armed(b, t, dist(at, t.centre))) return false;
  // With riflemen in front of the house the windows are worth more than the shells are bad.
  if (b.men.some((e) => e.side !== t.side && !e.inside && fit(e) && visibleNow(b, e) && dist(e, t.centre) < 50)) return false;
  const men = t.men.filter((m) => able(m) && !m.helps && !m.carries && !m.guards && m.pinned < 0.92);
  // Behind a bank it is enough to lie low until the next one has gone off.
  if (!b.men.some((e) => e.side !== t.side && !e.inside && fit(e) && visibleNow(b, e) && dist(e, t.centre) < 110)) for (const m of men) {
    if (!m.inSlot || !m.up || m.house >= 0) continue;
    m.up = false;
    m.duckUntil = b.tick + 30 + ((m.id * 7) % 30);
    if (t.holdFire) b.shout(t, `${g.by.team.vehicle ? 'A tank is' : 'A gun is'} shelling ${behindWhat(b, m)}. They only guess. Heads down, and nobody shoots`, 2, 900, 'only guess');
  }
  const out = men.filter((m) => m.hole < 0.3 && (t.gunned!.inside && m.house >= 0 || exposed(b, at, m.x, m.y, m.z, m.house, m.inSlot)));
  if (!out.length) return false;
  const place = { x: t.centre.x, y: t.centre.y };
  const from = out.map((m) => ({ x: m.x, y: m.y, z: m.z, house: m.house }));
  const given: Vec2[] = men.filter((m) => !out.includes(m)).map((m) => ({ x: m.x, y: m.y }));
  let gone = 0;
  let houses = 0;
  for (const m of out) {
    const house = m.house;
    if (!slip(b, m, at, given)) continue;
    gone++;
    if (house >= 0) houses++;
  }
  t.told['duck'] = b.tick;
  if (!gone) return false;
  t.ducked = { by: g.by, x: place.x, y: place.y, facing: t.facing, tick: b.tick, order: t.order, free: 0, from };
  t.fireAt = null;
  const what = g.by.team.vehicle ? 'The tank' : 'That gun';
  b.shout(t, houses * 2 > gone ? `${what} is shooting right through our windows! Out at the back` : `${what} has us in its sights! Out of its view`, 2, 40);
  return true;
}

/** Through a door or a window on the side where it cannot look, and down along the wall. */
function outside(b: State, m: Man, at: { x: number; y: number; z: number }, given: Vec2[]): boolean {
  const w = b.world;
  const src = w.houses[m.house]!.src;
  let best: { inner: Vec2; outer: Vec2; spot: Vec2 } | null = null;
  let top = -5;
  for (const o of src.openings) {
    if (o.storey !== 0) continue;
    const p = src.outline[o.edge]!;
    const q = src.outline[(o.edge + 1) % src.outline.length]!;
    const len = dist(p, q) || 1;
    const dx = (q.x - p.x) / len;
    const dy = (q.y - p.y) / len;
    const put = (out: number, along: number): Vec2 => ({ x: p.x + dx * (o.at + along) + dy * out, y: p.y + dy * (o.at + along) - dx * out });
    const inner = put(-0.7, 0);
    const outer = put(1.3, 0);
    const seen = (c: Vec2): boolean => !w.inside(c.x, c.y) || w.houseAt(c.x, c.y) >= 0 || inView(b, at, c.x, c.y);
    // Not on the side it looks at, and not into the neighbour's wall. For a moment one may be seen through two windows, that cannot be helped.
    const g = dist(at, outer) || 1;
    if ((dy * (at.x - outer.x) - dx * (at.y - outer.y)) / g > 0.25 || !w.inside(outer.x, outer.y) || w.walk[w.index(outer.x, outer.y)]! <= 0 || w.houseAt(outer.x, outer.y) >= 0) continue;
    for (const [out, along] of [[3.6, 0], [4.2, 2.4], [4.2, -2.4], [7, 1], [7, -2], [5, 5], [5, -5], [10, 0], [1.4, 0]] as const) {
      const spot = put(out, along);
      const v = -(dist(m, inner) + dist(outer, spot)) / 9 - (out < 3 ? 0.6 : 0) - dangerAt(b, m.side, spot.x, spot.y) * 1.2 - given.reduce((n, g) => n + Math.max(0, 2 - dist(g, spot)), 0);
      if (v <= top || seen(spot)) continue;
      const walk = w.walk[w.index(spot.x, spot.y)]!;
      if (walk <= 0 || walk > 3 || b.nav.straight(outer.x, outer.y, spot.x, spot.y) > dist(outer, spot) * 1.8 + 1) continue;
      top = v;
      best = { inner, outer, spot };
    }
  }
  if (!best) return false;
  leaveSlot(m);
  if (!send(b, m, best.inner.x, best.inner.y, 0, 'run')) return false;
  m.way.push({ ...best.outer, floor: 0 }, { ...best.spot, floor: 0 });
  given.push(best.spot);
  m.dash = true;
  m.lastCover = b.tick;
  return true;
}

/** To the nearest place that it cannot look into. */
function slip(b: State, m: Man, at: { x: number; y: number; z: number }, given: Vec2[]): boolean {
  if (m.house >= 0 && outside(b, m, at, given)) return true;
  const w = b.world;
  const room = (x: number, y: number): number => given.reduce((n, g) => n + Math.max(0, 2.4 - Math.hypot(g.x - x, g.y - y)), 0);
  let best: Slot | null = null;
  let spot: (Vec2 & { floor: number }) | null = null;
  let top = -4;
  for (const s of b.slots.near(m, 20)) {
    if (s.owner && s.owner !== m.rec.id) continue;
    const d = dist(s, m);
    const v = Math.min(1, s.h) * 0.4 + (s.house >= 0 && s.house !== m.house ? 0.8 : 0) - (s.house >= 0 && s.house === m.house ? 0.8 : 0) - d / 6 - (s.floor !== m.floor ? 0.5 : 0) - dangerAt(b, m.side, s.x, s.y) * 1.5 - room(s.x, s.y);
    if (v <= top || exposed(b, at, s.x, s.y, s.house >= 0 ? w.houses[s.house]!.base + s.floor * w.houses[s.house]!.src.storeyHeight : w.ground(s.x, s.y), s.house, s.house < 0)) continue;
    if (s.house !== m.house && b.nav.straight(m.x, m.y, s.x, s.y) > d * 2 + 6) continue;
    top = v;
    best = s;
  }
  for (let k = 0; k < 30; k++) {
    const a = (k % 10) * 0.6283 + (k > 9 ? 0.31 : 0);
    const far = 3.5 + Math.floor(k / 10) * 5;
    const x = clamp(m.x + Math.sin(a) * far, 1, w.W - 1);
    const y = clamp(m.y + Math.cos(a) * far, 1, w.H - 1);
    const house = w.houseAt(x, y);
    if (w.walk[w.index(x, y)]! <= 0 || w.walk[w.index(x, y)]! > 3 || (house >= 0 && house !== m.house) || (house < 0 && m.floor > 0)) continue;
    const v = -0.1 - (house >= 0 ? 0.8 : 0) - far / 6 - (house < 0 ? dangerAt(b, m.side, x, y) * 1.5 : 0) - room(x, y);
    if (v <= top || (house >= 0 ? exposed(b, at, x, y, m.z, house, false) : inView(b, at, x, y))) continue;
    if (house !== m.house && b.nav.straight(m.x, m.y, x, y) > far * 2 + 6) continue;
    top = v;
    best = null;
    spot = { x, y, floor: house >= 0 ? m.floor : 0 };
  }
  if (best) {
    if (!claim(b, m, best, 'run')) return false;
    given.push(best);
  } else if (spot) {
    leaveSlot(m);
    if (!send(b, m, spot.x, spot.y, spot.floor, 'run')) return false;
    given.push(spot);
  } else return false;
  m.dash = m.way.length > 0;
  m.lastCover = b.tick;
  return true;
}

/** While they are out of its sight. True as long as nothing else should move them. */
export function ducking(b: State, t: Team): boolean {
  const k = t.ducked;
  if (!k) return false;
  // Somebody has other plans for them.
  if (t.order !== k.order || t.phase !== 'rest' || t.broken || t.queue.length) {
    t.ducked = null;
    return false;
  }
  const since = b.tick - k.tick;
  const at = muzzle(k.by);
  // Whoever could not get up at first, or was thrown back by the next shell, goes now.
  if (works(k.by)) {
    const men = t.men.filter(able);
    for (const m of men) {
      if (m.way.length || m.busy > 0 || m.helps || m.carries || m.guards || m.pinned > 0.92 || (m.house < 0 && !exposed(b, at, m.x, m.y, m.z, -1, m.inSlot))) continue;
      slip(b, m, at, men.filter((o) => o !== m).map((o) => o.way[o.way.length - 1] ?? o));
    }
  }
  if (since < 150) return true;
  const silent = b.tick - Math.max(k.by.team.lastFired, t.gunned?.tick ?? -9999);
  const near = b.men.some((e) => e.side !== t.side && !e.inside && fit(e) && visibleNow(b, e) && dist(e, k) < 60);
  const what = k.by.team.vehicle ? 'The tank' : 'That gun';
  const there = works(k.by) && k.from.some((p) => exposed(b, at, p.x, p.y, p.z, p.house, false));
  const indoors = k.from.some((p) => p.house >= 0);
  const aims = Math.abs(turnBetween(k.by.team.vehicle?.turret ?? k.by.heading, headingTo(at, k))) < 0.4;
  // As long as it stands there and looks at the place, going back means that it all begins again.
  if (there && !near && (aims || silent < 300)) {
    k.free = 0;
    if (silent > 500 && since > 900) b.shout(t, `${what} is still standing there. We stay behind ${indoors ? 'the house' : 'this'} until it goes, or tell us where to go`, 2, 600, 'still there');
    return true;
  }
  // It may only have rolled back two metres. They wait a little and look around the corner first.
  k.free ||= b.tick;
  if (!near && works(k.by) && b.tick - k.free < 250) return true;
  t.ducked = null;
  t.told['duck'] = b.tick - (near ? 0 : 400);
  settle(b, t, k, k.facing, near ? 'run' : 'sneak');
  b.shout(t, near ? `Riflemen! ${indoors ? 'Back to the windows' : 'Back to our places'}` : `${!works(k.by) ? 'It has stopped' : there ? `${what} looks at somebody else now` : `${what} cannot see us any more`}. Back to our places`, near ? 2 : 1, 60);
  return false;
}

/** Does the gun they hide from look right at this wounded man? Then nobody can get to him, and somebody says so once. */
export function watched(b: State, w: Man): boolean {
  const k = w.team.ducked;
  if (!k || !works(k.by) || !exposed(b, muzzle(k.by), w.x, w.y, w.z, w.house, w.inSlot)) return false;
  if (b.tick - k.tick > 100) b.shout(w.team, `${w.rec.name} is still ${w.house >= 0 ? 'in there' : 'lying out there'}. As long as ${k.by.team.vehicle ? 'the tank' : 'that gun'} looks at him nobody gets to him`, 2, 240, 'watched');
  return true;
}

/** What he lies behind, in a word. */
function behindWhat(b: State, m: Man): string {
  if (m.house >= 0) return 'our house';
  const l = b.world.lineNear(m, 2.5);
  const kind = l ? b.map.lines[l.line]?.kind : undefined;
  return kind === 'bocage' || kind === 'hedge' ? 'our hedge' : kind === 'stoneWall' ? 'our wall' : 'the ground around us';
}
