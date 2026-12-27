import type { Building, Rng, Vec2 } from '../shared/index.ts';

import { dist, rectangle, vec } from './geometry.ts';
import type { BuildingPlan } from './plan.ts';

/** Normal looks of each kind of house in Normandy. */
const NORMAL: Record<Building['kind'], { storeys: number; h: number; walls: Building['walls']; roof: Building['roof'] }> = {
  farmhouse: { storeys: 2, h: 2.7, walls: 'stone', roof: 'slate' }, barn: { storeys: 1, h: 4, walls: 'stone', roof: 'tile' },
  house: { storeys: 2, h: 2.7, walls: 'stone', roof: 'slate' }, shop: { storeys: 2, h: 3, walls: 'stone', roof: 'slate' },
  church: { storeys: 1, h: 7.5, walls: 'stone', roof: 'slate' }, shed: { storeys: 1, h: 2.4, walls: 'timber', roof: 'tile' },
  manor: { storeys: 2, h: 3.3, walls: 'stone', roof: 'slate' }, factory: { storeys: 2, h: 3.8, walls: 'brick', roof: 'tin' },
  ruin: { storeys: 1, h: 2.6, walls: 'stone', roof: 'none' }, bunker: { storeys: 1, h: 2.2, walls: 'concrete', roof: 'none' },
};

/** The ground a house stands on: one rectangle, or two if it has a wing. */
export function boxesOf(b: Pick<BuildingPlan, 'at' | 'size' | 'front' | 'wing'>, room = 0): Vec2[][] {
  const heading = (b.front * Math.PI) / 180;
  const [long, deep] = b.size;
  const main = rectangle(vec(b.at), long + room * 2, deep + room * 2, heading);
  if (!b.wing) return [main];
  // Seen from the street, the left end is where the first corner lies.
  const u = (b.wing.end === 'left' ? 1 : -1) * (long / 2 - b.wing.long / 2);
  const v = -(deep / 2 + b.wing.deep / 2);
  const at = { x: b.at[0] + u * Math.cos(heading) + v * Math.sin(heading), y: b.at[1] - u * Math.sin(heading) + v * Math.cos(heading) };
  return [main, rectangle(at, b.wing.long + room * 2, b.wing.deep + room * 2, heading)];
}

/** One outline around house and wing, in the same direction as a plain house: 0 is always the front. */
function withWing([a, b, c, d]: Vec2[], [, , w2, w3]: Vec2[], end: 'left' | 'right'): Vec2[] {
  const inner = (from: Vec2, to: Vec2, far: number): Vec2 => ({ x: from.x + ((to.x - from.x) * far) / dist(from, to), y: from.y + ((to.y - from.y) * far) / dist(from, to) });
  const wide = dist(w2!, w3!);
  // rectangle() begins at the left corner of the front (seen from the street) and goes along it.
  return end === 'left' ? [a!, b!, c!, inner(d!, c!, wide), w2!, w3!] : [a!, b!, w2!, w3!, inner(c!, d!, wide), d!];
}

export function raiseBuilding(plan: BuildingPlan, id: string, rng: Rng): Building {
  const n = NORMAL[plan.kind];
  const [long, deep] = plan.size;
  const damage = plan.damage ?? 0;
  const storeys = plan.storeys ?? n.storeys;
  const corners = rectangle(vec(plan.at), long, deep, (plan.front * Math.PI) / 180);
  const outline = plan.wing ? withWing(corners, boxesOf(plan)[1]!, plan.wing.end) : corners;
  const n0 = outline.length;
  const lengths = outline.map((p, i) => dist(p, outline[(i + 1) % n0]!));
  /** The back of the main house, and its two ends. */
  const back = plan.wing?.end === 'right' ? 4 : 2;
  const [endA, endB] = [1, n0 - 1];
  const openings: Building['openings'] = [];
  const put = (edge: number, at: number, width: number, storey: number, kind: 'door' | 'window' | 'breach'): void => {
    const len = lengths[edge]!;
    if (at - width / 2 < 0.5 || at + width / 2 > len - 0.5) return;
    if (openings.some((o) => o.edge === edge && o.storey === storey && Math.abs(o.at - at) < (o.width + width) / 2 + 0.5)) return;
    openings.push({ edge, at: +at.toFixed(2), width, storey, kind });
  };
  const living = ['farmhouse', 'house', 'shop', 'manor'].includes(plan.kind) || (plan.kind === 'ruin' && deep < 8.5);
  if (living) {
    const door = long * rng.range(0.4, 0.6);
    put(0, door, 1.1, 0, 'door');
    if (long > 15) put(0, door + (rng.chance(0.5) ? 1 : -1) * long * 0.3, 1.1, 0, 'door');
    if (deep > 5.5) put(back, lengths[back]! - Math.min(door, lengths[back]! - 1.2) + rng.range(-2, 2), 1, 0, 'door');
    const every = rng.range(2.9, 3.5);
    for (let s = 0; s < storeys; s++) {
      for (let a = every * 0.6; a < long - 1; a += every) {
        put(0, a, 1, s, 'window');
        if (rng.chance(0.55)) put(back, a + rng.range(-0.4, 0.4), 0.9, s, 'window');
      }
      if (rng.chance(s === storeys - 1 ? 0.85 : 0.4)) put(endA, deep / 2, 0.8, s, 'window');
      if (rng.chance(s === storeys - 1 ? 0.85 : 0.4)) put(endB, deep / 2, 0.8, s, 'window');
      if (plan.wing) {
        // The wing looks into the yard, and with its gable down the garden.
        put(3, lengths[3]! / 2, s === 0 ? 1 : 0.9, s, s === 0 ? 'door' : 'window');
        if (rng.chance(0.8)) put(plan.wing.end === 'right' ? 2 : 4, plan.wing.long / 2, 0.9, s, 'window');
      }
    }
  } else if (plan.kind === 'barn' || plan.kind === 'factory' || plan.kind === 'ruin') {
    put(0, long * rng.range(0.35, 0.65), 3, 0, 'door');
    put(2, long * rng.range(0.3, 0.7), rng.chance(0.4) ? 2.8 : 1.1, 0, 'door');
    for (let a = 2; a < long - 1; a += rng.range(3.5, 5.5)) {
      if (rng.chance(0.6)) put(0, a, 0.5, 0, 'window');
      if (rng.chance(0.6)) put(2, a, 0.5, 0, 'window');
    }
    put(1, deep / 2, 0.8, 0, 'window');
    put(3, deep / 2, 0.8, 0, 'window');
  } else if (plan.kind === 'church') {
    put(1, deep / 2, 2, 0, 'door');
    put(2, long * 0.8, 1, 0, 'door');
    for (let a = 3.5; a < long - 2; a += 4) {
      put(0, a, 1.1, 0, 'window');
      put(2, a, 1.1, 0, 'window');
    }
    // A church of several floors is its tower. Under the roof hang the bells, and there is an opening on every side: the best place to look from in the whole village.
    if (storeys > 1) for (const edge of [0, 1, 2, 3]) put(edge, (edge % 2 === 0 ? long : deep) / 2, 1.2, storeys - 1, 'window');
  } else if (plan.kind === 'bunker') {
    put(2, long / 2, 0.9, 0, 'door');
    put(0, long / 2, 1.4, 0, 'window');
  } else {
    put(0, long / 2, 1.2, 0, 'door');
    if (rng.chance(0.5)) put(2, long / 2, 0.6, 0, 'window');
  }
  // Shell holes in the walls of damaged houses: new ways in.
  for (let k = 0; k < Math.round(damage * 5); k++) {
    const edge = rng.int(0, n0 - 1);
    const w = rng.range(1.2, 2.6);
    put(edge, rng.range(1.5, lengths[edge]! - 1.5), +w.toFixed(1), 0, 'breach');
  }
  const innerWalls: Building['innerWalls'] = [];
  const rooms = living ? Math.max(1, Math.round(long / 5.5)) : plan.kind === 'barn' && long > 14 ? 2 : 1;
  const [a, b, c, d] = corners as [Vec2, Vec2, Vec2, Vec2];
  for (let k = 1; k < rooms; k++) {
    let t = k / rooms + rng.range(-0.05, 0.05);
    // Not through a door or window.
    for (const o of openings) {
      if (o.edge === 0 && Math.abs(o.at - t * long) < o.width / 2 + 0.3) t = (o.at + o.width / 2 + 0.4) / long;
    }
    if (t < 0.12 || t > 0.88 || damage > 0.8) continue;
    const from = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    const to = { x: d.x + (c.x - d.x) * t, y: d.y + (c.y - d.y) * t };
    innerWalls.push({ a: from, b: to, doorAt: +(dist(from, to) * rng.range(0.3, 0.7)).toFixed(2) });
  }
  if (plan.wing && damage <= 0.8) {
    // Between house and wing: from the end wall to the inner corner.
    const from = plan.wing.end === 'right' ? c : d;
    const inner = plan.wing.end === 'right' ? outline[4]! : outline[3]!;
    innerWalls.push({ a: from, b: inner, doorAt: +(dist(from, inner) * 0.5).toFixed(2) });
  }
  return {
    id, kind: plan.kind, outline, storeys, storeyHeight: plan.kind === 'church' && storeys > 1 ? 5.5 : n.h, walls: plan.walls ?? n.walls,
    roof: damage > 0.75 ? 'none' : (plan.roof ?? n.roof), openings, innerWalls, damage, ...(plan.burnt ? { burnt: true } : {}),
  };
}
