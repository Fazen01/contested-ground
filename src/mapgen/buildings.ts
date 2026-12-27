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

export function raiseBuilding(plan: BuildingPlan, id: string, rng: Rng): Building {
  const n = NORMAL[plan.kind];
  const [long, deep] = plan.size;
  const damage = plan.damage ?? 0;
  const storeys = plan.storeys ?? n.storeys;
  const outline = rectangle(vec(plan.at), long, deep, (plan.front * Math.PI) / 180);
  const openings: Building['openings'] = [];
  const put = (edge: number, at: number, width: number, storey: number, kind: 'door' | 'window' | 'breach'): void => {
    const len = edge % 2 === 0 ? long : deep;
    if (at - width / 2 < 0.5 || at + width / 2 > len - 0.5) return;
    if (openings.some((o) => o.edge === edge && o.storey === storey && Math.abs(o.at - at) < (o.width + width) / 2 + 0.5)) return;
    openings.push({ edge, at: +at.toFixed(2), width, storey, kind });
  };
  const living = ['farmhouse', 'house', 'shop', 'manor'].includes(plan.kind) || (plan.kind === 'ruin' && deep < 8.5);
  if (living) {
    const door = long * rng.range(0.4, 0.6);
    put(0, door, 1.1, 0, 'door');
    if (long > 15) put(0, door + (rng.chance(0.5) ? 1 : -1) * long * 0.3, 1.1, 0, 'door');
    if (deep > 5.5) put(2, long - door + rng.range(-2, 2), 1, 0, 'door');
    const every = rng.range(2.9, 3.5);
    for (let s = 0; s < storeys; s++) {
      for (let a = every * 0.6; a < long - 1; a += every) {
        put(0, a, 1, s, 'window');
        if (rng.chance(0.55)) put(2, a + rng.range(-0.4, 0.4), 0.9, s, 'window');
      }
      if (rng.chance(s === storeys - 1 ? 0.85 : 0.4)) put(1, deep / 2, 0.8, s, 'window');
      if (rng.chance(s === storeys - 1 ? 0.85 : 0.4)) put(3, deep / 2, 0.8, s, 'window');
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
    const edge = rng.int(0, 3);
    const w = rng.range(1.2, 2.6);
    put(edge, rng.range(1.5, (edge % 2 === 0 ? long : deep) - 1.5), +w.toFixed(1), 0, 'breach');
  }
  const innerWalls: Building['innerWalls'] = [];
  const rooms = living ? Math.max(1, Math.round(long / 5.5)) : plan.kind === 'barn' && long > 14 ? 2 : 1;
  const [a, b, c, d] = outline as [Vec2, Vec2, Vec2, Vec2];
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
  return {
    id, kind: plan.kind, outline, storeys, storeyHeight: plan.kind === 'church' && storeys > 1 ? 5.5 : n.h, walls: plan.walls ?? n.walls,
    roof: damage > 0.75 ? 'none' : (plan.roof ?? n.roof), openings, innerWalls, damage,
  };
}
