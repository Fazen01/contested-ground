import type { OrderKind, Post, Vec2 } from '../shared/index.ts';
import { clamp, dist, headingTo } from '../shared/index.ts';
import { homeOf } from './men.ts';
import { deadly } from './see.ts';
import { holeAt, placeReach, pullIntoZone } from './setup.ts';
import type { Slot } from './slots.ts';
import type { Man, State, Team } from './state.ts';
import { able, fit, manned } from './state.ts';
import { facingFor } from './teams.ts';

/**
 * Who lies where. The same choice is made when a team arrives (`settle` in `teams.ts`) and when the player only asks what a place is worth (`posts`), so what he is shown is what he gets.
 */

export const WANTS: Record<string, number> = { gunner: 2.4, marksman: 2.4, leader: 0.9, assistant: 1, rifleman: 1, engineer: 0.8, loader: 0.2, ammoBearer: 0, medic: 0, radioman: 0.1 };

interface OpenSpot { x: number; y: number; along: number; v: number; used: boolean }

export interface Choice {
  at: Vec2;
  fx: number;
  fy: number;
  /** The house they are to hold, or -1. */
  inside: number;
  scored: { s: Slot; quick: number }[];
  others: Team[];
  taken: Set<Slot>;
  given: Vec2[];
  gun: Vec2 | null;
  ground: OpenSpot[] | null;
  /** They lie well already and do not get up. */
  stay: Set<Man>;
  /** Only a look. Nothing that is worked out may stay in the memory of the battle. */
  look: boolean;
  /** They are set down there before the battle. Where they stand now does not matter. */
  fresh: boolean;
}

const isGunner = (m: Man): boolean => m.weapon.kind === 'lmg' || m.weapon.kind === 'mmg' || m.weapon.kind === 'autoRifle' || m.weapon.kind === 'sniper';
const wish = (m: Man): number => WANTS[m.weapon.kind === 'lmg' || m.weapon.kind === 'mmg' || m.weapon.kind === 'autoRifle' ? 'gunner' : m.rec.role] ?? 0.5;

/** Everything there is to choose from around a point. Sorts the men: the machine gun chooses first. */
export function choices(b: State, t: Team, at: Vec2, facing: number, men: Man[], reach: number, look = false, fresh = false): Choice {
  const fx = Math.sin(facing);
  const fy = Math.cos(facing);
  men.sort((p, q) => wish(q) - wish(p) || p.id - q.id);
  const others = b.teams.filter((o) => o !== t && o.side === t.side && !o.gone);
  const all = b.slots.near(at, reach).filter((s) => !s.owner || men.some((m) => m.rec.id === s.owner));
  const scored = all.map((s) => ({ s, quick: b.slots.score(s, at, fx, fy, 0) })).filter((x) => x.quick > -5).sort((p, q) => q.quick - p.quick).slice(0, 60);
  // Holding a house means holding all of it: the other windows are better than the grass outside.
  const inside = b.world.houseAt(at.x, at.y);
  if (inside >= 0) for (const s of all) if (s.house === inside && !scored.some((x) => x.s === s)) scored.push({ s, quick: 0 });
  const given: Vec2[] = [];
  const taken = new Set<Slot>();
  for (const o of t.men) if (!men.includes(o) && fit(o)) given.push(o.slot ?? o);
  // Riflemen who lie well for this direction already stay there. Only the gun looks for something better.
  const stay = new Set(fresh ? [] : men.filter((m) => m.inSlot && m.slot && !isGunner(m) && scored.some((x) => x.s === m.slot && x.quick > 0.45)));
  for (const m of stay) {
    taken.add(m.slot!);
    given.push(m.slot!);
  }
  return { at, fx, fy, inside, scored, others, taken, given, gun: null, ground: null, stay, look, fresh };
}

const feeds = (m: Man): boolean => m.rec.role === 'loader' || m.rec.role === 'ammoBearer';

/** The best place for this man, or null when lying in the grass is as good. from: where he comes from. */
export function slotFor(b: State, t: Team, m: Man, c: Choice, from: Vec2): Slot | null {
  const { at, fx, fy, inside, gun } = c;
  const helper = feeds(m);
  const want = isGunner(m) ? 2.4 : t.tpl.kind === 'mortar' ? 0 : WANTS[m.rec.role] ?? 0.6;
  let best: Slot | null = null;
  let top = 0.55;
  for (const { s } of c.scored) {
    if (c.taken.has(s)) continue;
    let v = b.slots.score(s, helper && gun ? gun : at, fx, fy, want, c.look);
    if (v < 0.9 && inside >= 0 && s.house === inside) v = 1.1 + (s.nx * fx + s.ny * fy) * 0.4;
    if (helper && gun) v -= Math.max(0, dist(gun, s) - 3) / 4;
    for (const g of c.given) {
      const d = dist(g, s);
      // One shell or one burst must not catch two men.
      if (d < 6) v -= (6 - d) * (helper ? 0.13 : 0.36);
    }
    if (b.fallen.length) v -= 0.45 * deadly(b, t.side, s.x, s.y, 2.5);
    // Other teams close by are a reason to look elsewhere, but not to get up from a good place.
    const mine = !c.fresh && s === m.slot && m.inSlot;
    if (!mine) for (const o of c.others) v -= Math.max(0, 17 - dist(o.centre, s)) / 12;
    if (s.house >= 0 && m.weapon.kind === 'mortar') v = -9;
    // The nearer one is taken by the nearer man, and whoever lies well already stays where he is.
    v -= Math.hypot(s.x - from.x, s.y - from.y) / 45;
    if (s.owner && !c.fresh) v += mine ? 0.55 : -0.4;
    if (v > top) {
      top = v;
      best = s;
    }
  }
  return best;
}

/** He has it. The next ones keep their distance to him. */
export function take(m: Man, c: Choice, s: Slot): void {
  c.taken.add(s);
  c.given.push(s);
  if (isGunner(m)) c.gun = s;
}

/** Nothing to hide behind that way: a loose line in the grass, close to a bank if there is one, never in full view on the wrong side of it. */
export function grassFor(b: State, m: Man, c: Choice, from: Vec2): Vec2 | null {
  c.ground ??= openGround(b, c.at, c.fx, c.fy, c.inside);
  const back = feeds(m) || m.rec.role === 'radioman' || m.rec.role === 'medic' ? 4 : 0;
  let spot: OpenSpot | null = null;
  let most = -Infinity;
  for (const p of c.ground) {
    if (p.used) continue;
    let v = p.v - Math.abs(p.along + back) / 18 - Math.hypot(p.x - from.x, p.y - from.y) / 60;
    if (v < most) continue;
    for (const g of c.given) {
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      if (d < 4) v = -9;
      else if (d < 6) v -= (6 - d) * 0.15;
    }
    if (v > most) {
      most = v;
      spot = p;
    }
  }
  if (!spot || most < -5) return null;
  spot.used = true;
  return spot;
}

/** The ground around a point when there is nothing to hide behind: folds first, then as a loose line across the way they look, not in an exact row. */
function openGround(b: State, at: Vec2, fx: number, fy: number, inside: number): OpenSpot[] {
  const w = b.world;
  const out: OpenSpot[] = [];
  const eye = w.ground(at.x, at.y) + 0.8;
  for (let i = -4; i <= 4; i++) {
    for (let k = -6; k <= 6; k++) {
      // Nobody kneels in rows and columns.
      const h = Math.imul((i + 9) * 73856093 ^ (k + 11) * 19349663 ^ (Math.round(at.x) * 83492791) ^ Math.round(at.y) * 2654435, 0x9e3779b1) >>> 0;
      const along = i * 3 + ((h & 255) / 255 - 0.5) * 2.6;
      const off = k * 3 + (((h >>> 9) & 255) / 255 - 0.5) * 2.2;
      const x = at.x + fy * off + fx * along;
      const y = at.y - fx * off + fy * along;
      if (x < 1 || y < 1 || x > w.W - 1 || y > w.H - 1) continue;
      const c = w.index(x, y);
      if (w.walk[c]! <= 0 || w.walk[c]! > 2 || w.houseAt(x, y) >= 0) continue;
      const z = w.ground(x, y);
      let v = -Math.abs(off) / 26;
      if (w.lee[c]) v += 0.55;
      // Out of view from the front while lying, but able to see over it when up.
      const px = clamp(x + fx * 40, 1, w.W - 1);
      const py = clamp(y + fy * 40, 1, w.H - 1);
      const far = w.ground(px, py) + 1.2;
      if (w.clear(x, y, z + 1.05, px, py, far) > 0.15) v += 0.45;
      if (w.clear(px, py, far, x, y, z + 0.2) < 0.3) v += 0.3;
      if (inside < 0 && w.clear(at.x, at.y, eye, x, y, z + 0.8) < 0.05) v -= 2;
      // The bank belongs between them and the enemy. Whoever lies in front of it has nothing, and the way back is a climb in full view.
      const climb = (bx: number, by: number): boolean => {
        const cost = b.nav.straight(x, y, clamp(bx, 1, w.W - 1), clamp(by, 1, w.H - 1));
        // The wall of a house is no bank: behind it a man sees nothing.
        return cost < Infinity && cost > Math.hypot(bx - x, by - y) * 2.6 + 4;
      };
      if (climb(x + fx * 5, y + fy * 5)) v += 0.4;
      else if (climb(x - fx * 5, y - fy * 5)) v -= 0.8;
      out.push({ x, y, along, v, used: false });
    }
  }
  return out;
}

/** Fire from the front against a man who looks out of here: how much of him has something solid before it. */
function coverOf(b: State, s: Slot, fx: number, fy: number): number {
  const square = s.nx === 0 && s.ny === 0 ? 1 : clamp((s.nx * fx + s.ny * fy) / 0.7, 0, 1);
  if (s.kind === 'house' && s.house >= 0) return (/timber|clay/.test(b.world.houses[s.house]!.src.walls) ? 0.6 : 0.8) * square;
  // Shoulders and helmet show, the rest is behind it.
  const shows = b.slots.eye(s) + 0.13 - s.h;
  return clamp(1 - shows / (b.slots.eye(s) + 0.13), 0, 0.95) * square;
}

/**
 * Where they would lie if they were sent there. Changes nothing, not even what the battle remembers about the places.
 * look: before the first step, where they would stand if they were set down there, looking that way (`putDown`).
 */
export function posts(b: State, t: Team, kind: OrderKind, to: Vec2, look?: number): Post[] {
  const men = t.men.filter((m) => able(m) && !m.inside && !m.guards && !m.errand && !m.solo);
  if (t.gone || t.vehicle && manned(t) || !men.length) return [];
  const placed = b.tick === 0 && look !== undefined;
  const at = placed ? pullIntoZone(b, t.side, to) : b.world.houseAt(to.x, to.y) >= 0 ? to : b.nav.free(to, 8) ?? to;
  const going = kind === 'fallBack' || dist(t.centre, at) < 3 ? null : headingTo(t.centre, at);
  const facing = placed ? look : facingFor(b, t, at, going);
  const c = choices(b, t, at, facing, men, placed ? placeReach(t) : 11 + t.men.length * 1.2, true, placed);
  // Whoever waits for an attack has scraped a hole when he lies in the open.
  const hole = placed ? holeAt(b, t.side) : 0;
  const out: Post[] = [];
  for (const m of men) {
    // They come from the last point of the way, not from where they are now.
    const s = c.stay.has(m) ? m.slot : slotFor(b, t, m, c, at);
    if (s) {
      if (!c.stay.has(m)) take(m, c, s);
      out.push({ at: { x: s.x, y: s.y }, behind: s.kind, cover: coverOf(b, s, c.fx, c.fy) });
      continue;
    }
    // No room left: he crouches somewhere between the others.
    const p: Vec2 = grassFor(b, m, c, at) ?? { x: at.x + Math.sin(out.length * 2.4) * 1.6, y: at.y + Math.cos(out.length * 2.4) * 1.6 };
    c.given.push(p);
    if (hole > 0) {
      out.push({ at: { x: p.x, y: p.y }, behind: 'hole', cover: hole / (hole + 0.35) });
      continue;
    }
    // In a fold of the ground he can lie so that nothing of him is seen.
    const px = clamp(p.x + c.fx * 40, 1, b.world.W - 1);
    const py = clamp(p.y + c.fy * 40, 1, b.world.H - 1);
    const low = b.world.clear(px, py, b.world.ground(px, py) + 1.2, p.x, p.y, b.world.ground(p.x, p.y) + 0.2) < 0.3;
    out.push({ at: { x: p.x, y: p.y }, behind: 'open', cover: low ? 0.35 : 0.05 });
  }
  return out;
}
